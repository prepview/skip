# Skip

A calm tracker for drinking less. iOS first, built with Expo (React Native) so Android can follow from the same code.

## Status

Stages 1 to 4 of the v1 build. The app has been tested in a browser only; it has not yet run on an iPhone.

- Today screen with one-tap logging, the alcohol-free streak and the week strip.
- Day logging: drink types with regional serving sizes (Europe, UK, US), a photo, mood, occasion tags and a note. Totals are shown in local units and grams of pure alcohol.
- Calendar with month and year views, coloured by how heavy each day was.
- Stats: streaks, monthly totals, an average week, the heaviest weekday and average amounts.
- Dark, light and system themes.
- English only in version 1. All text is read from `src/i18n/locales/en.json`, so other languages can be added later without changing screens.
- First-run questions that set a weekly goal, planned drinking days and a daily reminder.
- Week planner, planned days on the week strip and a "week on plan" marker beside the streak.
- Journey: short entries on what tends to change, opened by the longest alcohol-free run and never closed again. The health text is a draft and has not been clinically reviewed.
- Optional email accounts on Supabase: sign up with a six-digit email code, sign in, password reset, sync between devices, sign out and in-app account deletion. Without an account everything stays on the device.

## Run it

```bash
npm install
```

```bash
npx expo start
```

Press `w` for the browser preview, or scan the QR code with Expo Go on a phone.

## Check it

```bash
npx tsc --noEmit
```

## Layout

- `src/app` holds the screens (Expo Router). `(tabs)` is the four-tab area; `profile.tsx` opens on top of it.
- `src/components` holds shared pieces such as the tab bar icons, the sunrise backdrop and the week strip.
- `src/theme` holds colour and type tokens and the theme setting.
- `src/i18n` holds the language setup and the English text.
- `supabase/migrations` holds the database set-up that was applied to the Supabase project.
- `docs/legal` holds the draft privacy policy and terms of use. Both need legal review before publication.
- `src/data` holds on-device storage, the day log, drink sizes and the statistics maths.
