# Going live

These are the one-off steps to put Home Planner on a real Firebase project so the family can use it. Allow about 45 minutes. The steps marked **(you)** need your Google account in a browser; I can run the terminal steps for you once those are done.

Replace `<project-id>` throughout with your Firebase project ID (for example `homeplanner-steele`).

## 1. Firebase project (you)

1. Go to https://console.firebase.google.com → **Create a project** and name it something like `homeplanner-steele`. Google Analytics isn't needed.
2. **Upgrade to Blaze** (pay as you go). It's needed for Cloud Functions and costs about £0 at family scale. Then in Google Cloud console go to **Billing → Budgets & alerts** and create a **£2 monthly budget** with email alerts.
3. **Build → Authentication → Get started → Sign-in method → Google → Enable.** Set the support email to your own address.
4. **Build → Firestore Database → Create database**, choosing **Standard edition**, location **europe-west2 (London)** and **production mode**. The region matters because the functions are set to run in europe-west2.
5. **Project settings (cog) → Your apps → Web (</>)**. Register an app called "Home Planner" without Hosting setup, then copy the config values.

## 2. App config (you, or paste me the values)

Copy `.env.example` to `.env.production.local` and fill in the values from step 1.5. These are public identifiers rather than secrets, but the file is still gitignored.

## 3. Family Gmail account for notifications (you)

1. Create a Gmail account to send notifications from, for example `homeplanner.steele@gmail.com`.
2. Turn on **2-Step Verification** for it (Google Account → Security).
3. Create an **App password** at https://myaccount.google.com/apppasswords, named "Home Planner". Copy the 16-character password.

## 4. Shared "Home Planner" calendar (you)

While signed in to the family Gmail account:

1. In Google Calendar, go to **Other calendars → + → Create new calendar**, name it "Home Planner", and set the time zone to London.
2. Open the calendar's settings, then **Integrate calendar → Calendar ID**, and copy it. It looks like `abc123…@group.calendar.google.com`.
3. Under **Share with specific people**, add each family member's Gmail with **See all event details**.
4. Also add the Cloud Functions service account with **Make changes to events**. The address is `<project-number>-compute@developer.gserviceaccount.com`; the project number is in Firebase **Project settings → General**.
5. In Google Cloud console, for your project, enable the **Google Calendar API** (APIs & Services → Library).

The service account can't send invitations from a personal Gmail account, so reminders are events on the shared calendar. Each family member adds that calendar in Settings → "Add it to your Google Calendar", then sets its default notification to **0 minutes before** so their phone buzzes.

## 5. Function settings (terminal)

Create `functions/.env.<project-id>` (gitignored, because it holds family email addresses):

```
APP_URL=https://<project-id>.web.app
GMAIL_USER=homeplanner.steele@gmail.com
CALENDAR_ID=abc123…@group.calendar.google.com
```

Add `VITE_CALENDAR_ID=` with the same calendar ID to `.env.production.local`. Then store the app password as a secret, which prompts you to paste it:

```bash
firebase functions:secrets:set GMAIL_APP_PASSWORD --project <project-id>
```

## 6. Deploy (terminal)

```bash
firebase login
firebase use --add                      # choose <project-id>, alias "prod"
npm run build
firebase deploy --project <project-id>  # rules, indexes, functions, hosting
```

The first functions deploy takes a few minutes and may ask to enable some Google Cloud APIs. Answer yes.

## 7. Add the first parent (you)

Nobody can sign in until they're on the family list. In **Firestore Database → Start collection**:

- Collection ID: `members`
- Document ID: your Google email in lowercase, for example `daf.steele@gmail.com`
- Fields: `name` (string) `Daf`, `role` (string) `parent`, `colour` (string) `teal`, `notifyEmail` (boolean) `true`

Then open `https://<project-id>.web.app`, sign in, and add Zoe and the children in **Settings → Family**.

## 8. Phones and Family Link (you)

- On each Android phone, open `https://<project-id>.web.app` in Chrome and choose **⋮ → Add to home screen / Install app**.
- In Family Link, for each child: allow **Sign in with Google** for third-party apps if it's blocked. If Chrome is set to "Only allow approved sites", add `<project-id>.web.app` and `<project-id>.firebaseapp.com`.
- Try Gwydion's account first, because it's likely the most restricted.

## Checking it works

- Assign a ticket to someone else. They should get an email within a minute.
- Set a reminder a few minutes ahead. The event appears in the Home Planner calendar straight away. The reminder email arrives within 15 minutes of the time, because the reminder job runs every 15 minutes.
- Logs: Firebase console → **Functions → Logs**.
