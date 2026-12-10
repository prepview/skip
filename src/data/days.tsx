import { createContext, use, useEffect, useMemo, useState, type ReactNode } from 'react';

import type { DrinkLine } from './drinks';
import { readJson, writeJson } from './storage';

export type DayStatus = 'sober' | 'drink';
export type Mood = 'great' | 'good' | 'okay' | 'rough';
export type Tag = 'social' | 'food' | 'celebration' | 'stress' | 'habit' | 'bored';

export const moods: readonly Mood[] = ['great', 'good', 'okay', 'rough'];
export const tags: readonly Tag[] = ['social', 'food', 'celebration', 'stress', 'habit', 'bored'];

export type DayEntry = {
  status: DayStatus;
  drinks?: DrinkLine[];
  mood?: Mood;
  tags?: Tag[];
  note?: string;
  /** File name of the day's photo, resolved through data/photos. */
  photo?: string;
};
export type DayMap = Record<string, DayEntry>;

const KEY = 'skip.days.v1';
const PENDING_KEY = 'skip.days.pending.v1';

/** Days changed on this device and not yet confirmed by the server, with the time of the change. */
export type PendingMap = Record<string, string>;

/** A day as the server holds it. A deleted day arrives as a tombstone. */
export type RemoteDay = { day: string; entry: DayEntry | null; deleted: boolean; updated_at: string };

/** Local calendar date as YYYY-MM-DD. Never uses UTC, so a late-night log lands on the right day. */
export function dateKey(date: Date): string {
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${m}-${d}`;
}

/** Turns a YYYY-MM-DD key back into a local date. Returns null for anything malformed. */
export function parseKey(key: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return dateKey(date) === key ? date : null;
}

export function addDays(date: Date, amount: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + amount);
  return next;
}

/** Monday-first week containing the given date. */
export function weekOf(date: Date): Date[] {
  const mondayOffset = (date.getDay() + 6) % 7;
  const monday = addDays(date, -mondayOffset);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

/**
 * Consecutive alcohol-free days ending today. If today is not logged yet the
 * count runs up to yesterday, so the streak does not drop to zero overnight.
 */
export function soberStreak(days: DayMap, today: Date): number {
  let cursor = days[dateKey(today)] ? today : addDays(today, -1);
  let count = 0;
  while (days[dateKey(cursor)]?.status === 'sober') {
    count += 1;
    cursor = addDays(cursor, -1);
  }
  return count;
}

type DaysValue = {
  ready: boolean;
  days: DayMap;
  pending: PendingMap;
  setDay: (key: string, entry: DayEntry | null) => void;
  /** Drops pending marks the server has confirmed, unless the day changed again since. */
  confirmSynced: (sent: PendingMap) => void;
  /** Applies days from the server, except where this device has a newer unsynced change. */
  applyRemote: (rows: RemoteDay[]) => void;
  /** Marks every local day as unsynced, used when a guest's log is first attached to an account. */
  markAllPending: () => void;
  /** Removes the whole log from this device. */
  wipe: () => void;
};

const DaysContext = createContext<DaysValue | null>(null);

export function DaysProvider({ children }: { children: ReactNode }) {
  const [days, setDays] = useState<DayMap>({});
  const [pending, setPending] = useState<PendingMap>({});
  const [ready, setReady] = useState(false);

  useEffect(() => {
    Promise.all([readJson<DayMap>(KEY, {}), readJson<PendingMap>(PENDING_KEY, {})]).then(([storedDays, storedPending]) => {
      setDays(storedDays);
      setPending(storedPending);
      setReady(true);
    });
  }, []);

  const value = useMemo<DaysValue>(() => {
    const saveDays = (next: DayMap) => {
      writeJson(KEY, next);
      return next;
    };
    const savePending = (next: PendingMap) => {
      writeJson(PENDING_KEY, next);
      return next;
    };
    return {
      ready,
      days,
      pending,
      setDay: (key, entry) => {
        setDays((current) => {
          const next = { ...current };
          if (entry) next[key] = entry;
          else delete next[key];
          return saveDays(next);
        });
        setPending((current) => savePending({ ...current, [key]: new Date().toISOString() }));
      },
      confirmSynced: (sent) => {
        setPending((current) => {
          const next = { ...current };
          for (const [key, stamp] of Object.entries(sent)) if (next[key] === stamp) delete next[key];
          return savePending(next);
        });
      },
      applyRemote: (rows) => {
        setDays((current) => {
          const next = { ...current };
          for (const row of rows) {
            const local = pending[row.day];
            // Compared as times, not text: the device and the server format timestamps differently.
            if (local && Date.parse(local) > Date.parse(row.updated_at)) continue;
            if (row.deleted || !row.entry) delete next[row.day];
            else next[row.day] = row.entry;
          }
          return saveDays(next);
        });
      },
      markAllPending: () => {
        const stamp = new Date().toISOString();
        setPending((current) => {
          const next = { ...current };
          for (const key of Object.keys(days)) next[key] ??= stamp;
          return savePending(next);
        });
      },
      wipe: () => {
        setDays(saveDays({}));
        setPending(savePending({}));
      },
    };
  }, [days, pending, ready]);

  return <DaysContext value={value}>{children}</DaysContext>;
}

export function useDays(): DaysValue {
  const value = use(DaysContext);
  if (!value) throw new Error('useDays must be used inside DaysProvider');
  return value;
}
