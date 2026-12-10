# Launch checklist

Open items before Skip goes live. Tick them off here as they are done.

## Accounts

- [x] GitHub repository
- [x] Apple Developer Program
- [x] Supabase project (EU, Ireland)
- [ ] Expo account at expo.dev, for building the iPhone app
- [ ] A domain (for example skipthedrink.com), for the email sender and the legal pages

## Sign-up and password-reset emails

These were never tested end to end: Supabase rejected the test address, so everything after the email step was tested with pre-confirmed accounts.

- [ ] In Supabase, Authentication → Emails → Templates: put the six-digit code in "Confirm signup" and "Reset password":

  ```
  <h2>Your Skip code</h2>
  <p>Enter this code in the app: <strong>{{ .Token }}</strong></p>
  ```

- [ ] Connect a real email sender (for example Resend) under Authentication → Emails → SMTP Settings. The built-in sender is for testing only.
- [ ] Test sign-up with a real email address, start to finish.
- [ ] Test password reset with a real email address, start to finish.

## iPhone

- [ ] First build to TestFlight
- [ ] Test on a real phone: photos, the daily reminder, light theme, small and large screens
- [ ] One to two weeks of daily use

## Before going public

- [ ] Fill in the placeholders in `docs/legal` and have a lawyer read both documents
- [ ] Host the privacy policy and terms on a public web page
- [ ] Trademark check on the name "Skip"
- [ ] Sources and a clinical check for the Journey health text
- [ ] Refine the app icon
- [ ] Store description, keywords and screenshots
- [ ] Apple's privacy questionnaire and age rating (17+)
