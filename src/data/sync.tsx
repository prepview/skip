import { createContext, use, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { useAuth } from './auth';
import { useDays, type RemoteDay } from './days';
import { useSettings, type Settings } from './settings';
import { supabase } from './supabase';

type SyncValue = {
  status: 'off' | 'idle' | 'syncing' | 'error';
  /** Runs a sync now and resolves when it has finished, whether or not it succeeded. */
  syncNow: () => Promise<void>;
};

const SyncContext = createContext<SyncValue | null>(null);

/** Settings that travel between devices. Bookkeeping fields stay on the device. */
function shared(settings: Settings): Omit<Settings, 'owner' | 'updatedAt'> {
  const { owner: _owner, updatedAt: _updatedAt, ...rest } = settings;
  return rest;
}

/**
 * Keeps the device and the account in step. The device stays the working copy, so the app is
 * fully usable offline; changes are sent when a connection is available and the newer copy of
 * each day wins.
 */
export function SyncProvider({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const days = useDays();
  const settings = useSettings();
  const [status, setStatus] = useState<Exclude<SyncValue['status'], 'off'>>('idle');
  const busy = useRef(false);
  const userId = auth.session?.user.id ?? null;
  const loaded = auth.ready && days.ready && settings.ready;

  // Decide what the data already on this device means for the account that just signed in.
  useEffect(() => {
    if (!loaded || !userId || settings.owner === userId) return;
    if (settings.owner) {
      // The device holds another account's log. It must never be uploaded into this one.
      days.wipe();
      settings.reset();
    } else {
      // The app was used without an account: that log now becomes this account's.
      days.markAllPending();
    }
    settings.update({ owner: userId });
  }, [loaded, userId, settings.owner]); // eslint-disable-line react-hooks/exhaustive-deps -- runs once per sign-in

  const run = async () => {
    if (busy.current || !loaded || !userId || settings.owner !== userId) return;
    busy.current = true;
    setStatus('syncing');
    try {
      const pulled = await supabase.from('days').select('day, entry, deleted, updated_at');
      if (pulled.error) throw pulled.error;
      const remote = pulled.data as RemoteDay[];
      days.applyRemote(remote);

      // Send local changes, except where the server already has a newer version of that day.
      const sent = { ...days.pending };
      const serverTime = new Map(remote.map((row) => [row.day, Date.parse(row.updated_at)]));
      const rows = Object.entries(sent)
        .filter(([day, stamp]) => Date.parse(stamp) > (serverTime.get(day) ?? 0))
        .map(([day, stamp]) => ({
          user_id: userId,
          day,
          entry: days.days[day] ?? null,
          deleted: !days.days[day],
          updated_at: stamp,
        }));
      if (rows.length) {
        const pushed = await supabase.from('days').upsert(rows);
        if (pushed.error) throw pushed.error;
      }
      days.confirmSynced(sent);

      const profile = await supabase.from('profiles').select('settings, updated_at').maybeSingle();
      if (profile.error) throw profile.error;
      const local = settings.updatedAt ? Date.parse(settings.updatedAt) : 0;
      const server = profile.data ? Date.parse(profile.data.updated_at) : 0;
      const serverHasSettings = !!profile.data && Object.keys(profile.data.settings ?? {}).length > 0;
      if (serverHasSettings && server > local) {
        settings.replace({ ...(profile.data!.settings as Partial<Settings>), updatedAt: profile.data!.updated_at, owner: userId });
      } else if (local > server || (local > 0 && !serverHasSettings)) {
        const saved = await supabase
          .from('profiles')
          .upsert({ user_id: userId, settings: shared(settings), updated_at: settings.updatedAt });
        if (saved.error) throw saved.error;
      }
      setStatus('idle');
    } catch {
      // Offline or a server error: the changes stay marked as unsynced and go out on the next run.
      setStatus('error');
    } finally {
      busy.current = false;
    }
  };

  // Timers and app-state listeners call the newest version of run, which sees current data.
  const latest = useRef(run);
  useEffect(() => {
    latest.current = run;
  });

  // Sync shortly after sign-in and after any change, and again whenever the app comes back to the front.
  const pendingCount = Object.keys(days.pending).length;
  useEffect(() => {
    if (!loaded || !userId) return;
    const timer = setTimeout(() => latest.current(), 1200);
    return () => clearTimeout(timer);
  }, [loaded, userId, settings.owner, pendingCount, settings.updatedAt]);

  useEffect(() => {
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') latest.current();
    });
    return () => listener.remove();
  }, []);

  const value = useMemo<SyncValue>(
    () => ({ status: userId ? status : 'off', syncNow: () => latest.current() }),
    [status, userId],
  );
  return <SyncContext value={value}>{children}</SyncContext>;
}

export function useSync(): SyncValue {
  const value = use(SyncContext);
  if (!value) throw new Error('useSync must be used inside SyncProvider');
  return value;
}
