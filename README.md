# Home Planner

"JIRA for the home": a family Kanban board for household jobs, installable on Android phones and tablets. Built with React, Vite and Firebase. See [docs/PLAN.md](docs/PLAN.md) for the design and the phase plan.

## Run it locally

Needs Node, Java 21 (`brew install openjdk@21`) and the Firebase CLI (`npm i -g firebase-tools`).

```bash
npm install
export PATH=/opt/homebrew/opt/openjdk@21/bin:$PATH   # once per terminal, or add to ~/.zshrc
npm run emulators      # terminal 1: local Auth + Firestore, data kept in .emulator-data/
npm run seed           # terminal 2: family members + sample tickets
npm run dev            # terminal 2: http://localhost:5173
```

When you sign in locally, the emulator shows a fake Google account picker. Choose **Add new account** and use an email from `family.example.json`, such as `daf@example.com`. To try the app on your Android phone on the same Wi-Fi network, open `http://<your-mac-ip>:5173`.

The emulator UI is at http://localhost:4000.

## Tests

```bash
npm run test:rules     # security rules: outsiders blocked, kids' permissions, etc.
npm run typecheck
```

## Family list

Copy `family.example.json` to `family.json` (it's gitignored) and put in the real Google account emails. `npm run seed` uses `family.json` when it exists. After the first parent is set up, parents can add or remove people in **Settings** in the app.

## Notifications (phase 2)

Cloud Functions in `functions/` send emails from a family Gmail account when a ticket is assigned, when someone comments, and when a reminder is due (checked every 15 minutes). They also keep reminders in a shared "Home Planner" Google Calendar, and clean up comments and history when a ticket is deleted.

Locally there are no Gmail credentials, so emails aren't sent. They're logged and saved to the `devOutbox` collection, which you can read in the emulator UI. The reminder schedule doesn't run in the emulator; trigger it with:

```bash
node functions/scripts/run-reminders.mjs              # as of now
node functions/scripts/run-reminders.mjs 2026-12-15T10:00:00Z
```

```bash
npm run test:functions   # who gets emailed, email content, calendar event shape
```

## Going live

Follow [docs/GO-LIVE.md](docs/GO-LIVE.md).

### Family Link
- Children's Google accounts may need a parent to allow "Sign in with Google" to third-party apps in Family Link.
- If Chrome is set to "Only allow approved sites", add `<project-id>.web.app` and `<project-id>.firebaseapp.com` to the allowed list.
