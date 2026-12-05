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

## Going live (Firebase)

1. Create a project at https://console.firebase.google.com and add a **Web app**.
2. **Authentication → Sign-in method**: enable **Google**.
3. **Firestore Database**: create it in `europe-west2` (London).
4. Copy `.env.example` to `.env.production.local` and fill it in from the web app config.
5. Deploy:
   ```bash
   firebase login
   firebase use --add            # pick the project, alias "prod"
   npm run build
   firebase deploy --only firestore:rules,hosting
   ```
6. Add the family: download a service account key (**Project settings → Service accounts**), then run:
   ```bash
   GOOGLE_APPLICATION_CREDENTIALS=~/keys/homeplanner.json npm run seed -- --prod <project-id>
   ```
   This adds members only, with no sample tickets. Keep the key out of the repo.
7. On each Android phone, open `https://<project-id>.web.app` in Chrome and choose **⋮ → Add to home screen**.

### Family Link
- Children's Google accounts may need a parent to allow "Sign in with Google" to third-party apps in Family Link.
- If Chrome is set to "Only allow approved sites", add `<project-id>.web.app` and `<project-id>.firebaseapp.com` to the allowed list.
