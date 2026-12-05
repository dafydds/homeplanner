# Home Planner — design plan

"JIRA for the home": tickets for household jobs, assigned to family members, with status, comments, links, Google Maps addresses, reminders, Gmail notifications and Google Calendar events.

## Family

| Person  | Role   | Age | Notes |
|---------|--------|-----|-------|
| Daf     | Parent | —   | Admin (manages family list, settings) |
| Zoe     | Parent | —   | Admin |
| Dyfan   | Child  | 14  | Family Link supervised |
| Branwen | Child  | 12  | Family Link supervised |
| Gwydion | Child  | 9   | Family Link supervised |

Everyone can create and assign tickets. Children can edit tickets they created or that are assigned to them; only parents can delete tickets or change family settings.

## Platform

- **Installable web app (PWA)** built with React + TypeScript + Vite. Installed from Chrome on Android ("Add to Home screen" / install prompt); also runs in the browser on the Mac.
- Layouts: phone (single column, swipeable Kanban columns), tablet and laptop (all columns side by side).
- **Firebase** (Blaze plan with a budget alert):
  - Hosting: `https://<project>.web.app`
  - Authentication: Google sign-in only
  - Firestore: real-time database
  - Cloud Functions: notifications, reminders, Calendar sync
  - Cloud Messaging: push notifications on Android
- **Access control**: Firestore security rules only allow signed-in users whose email is in the `members` collection. The URL is public; the data is not.

## Data model (Firestore)

```
members/{email}
  name, role: "parent" | "child", colour, avatarInitials,
  notifyEmail: bool, notifyPush: bool, fcmTokens: string[]

tickets/{ticketId}
  key: "HOME-42"               # human-friendly number
  title, description
  status: "todo" | "in_progress" | "waiting" | "done"
  priority: "low" | "medium" | "high"
  category: "house" | "garden" | "car" | "money" | "school" | "chores" | ...
  assignee: email | null
  createdBy: email
  createdAt, updatedAt
  dueDate: date | null
  reminderAt: timestamp | null
  reminderSent: bool
  calendarEventId: string | null
  links: [{ label, url, type: "web" | "maps" | "phone" | "email" }]
  location: { address, placeId?, lat?, lng? } | null
  lastComment: { text, author, at }   # denormalised for the card
  recurrence: null | { every: n, unit: "day"|"week"|"month"|"year" }   # phase 3
  attachments: [{ name, storagePath, contentType }]                    # phase 3
  points: number | null                                                # phase 3 (kids' chores)

tickets/{ticketId}/comments/{commentId}
  text, author, createdAt

tickets/{ticketId}/history/{eventId}
  type: "created" | "status" | "assignee" | "reminder" | ...
  from, to, by, at

counters/tickets            # next ticket number
```

## Screens

1. **Sign in**: "Sign in with Google". A non-family account sees "This app is for the Steele family only".
2. **Board (Kanban)**: To do / In progress / Waiting / Done. Cards show key, title, assignee avatar, reminder date and last comment. Drag (or tap → status menu on phone) to move.
   - Filter bar: assignee chips (Everyone, Me, Daf, Zoe, Dyfan, Branwen, Gwydion), category, "has reminder", search.
3. **Other views**: My tasks (list), Upcoming (by reminder/due date), Done archive.
4. **Ticket detail**: status, assignee, priority, category, due date, reminder, links (web / Google Maps / phone), comments and history.
5. **Create ticket**: quick add (title + assignee) with an option to expand to the full form. Share target: share a web page or Maps location from another Android app into a new ticket.
6. **Settings**: family members and roles (parents only), notification preferences.

## Notifications and Google integration

| Event | Email | Push | Calendar |
|-------|-------|------|----------|
| Ticket assigned to you | ✓ | ✓ | — |
| Comment on your ticket | ✓ | ✓ | — |
| Status changed on a ticket you created | — | ✓ | — |
| Reminder due | ✓ | ✓ | Event at the reminder time with a Google Calendar popup notification |
| Daily digest (optional) | ✓ | — | — |

- **Email**: sent from a dedicated family Gmail account (e.g. `homeplanner.steele@gmail.com`) using an app password and Nodemailer in Cloud Functions. Emails link straight to the ticket.
- **Calendar**: a shared "Home Planner" Google Calendar owned by the family account and shared with each member. Setting a reminder creates or updates an event titled with the assignee's name. Clearing the reminder or completing the ticket removes the event. A service account can't invite guests from a personal Gmail account, so each member adds the shared calendar once and sets its default notification.
- **Reminders**: a scheduled function runs every 15 minutes, finds tickets where `reminderAt <= now` and the reminder hasn't been sent, then sends the email and push notification.
- **Maps**: an address field with an "Open in Google Maps" link (free). Phase 3 option: Places autocomplete.

## Family Link considerations

- In Family Link, a parent may need to allow each child to sign in to Home Planner with Google (third-party app access). We'll test this with Gwydion's account first because it's the most restricted.
- If Chrome site filtering is set to "Only allow approved sites", add the app's `web.app` domain to the allowed list.
- Children get notifications through Chrome push on their phones; their Gmail is optional.

## Phases

### Phase 1: core
- Firebase project, hosting, Google sign-in, family allowlist, security rules
- Ticket create/edit, statuses, assignee, priority, category, links, Maps address
- Kanban board with filters, My tasks view, ticket detail with comments and history
- Installable PWA with Android icon
- Local development with Firebase emulators, plus seed data

### Phase 2: reminders and Google
- Reminder date/time on tickets
- Cloud Functions: assignment, comment and reminder emails
- Google Calendar sync for reminders
- Notification preferences per member

### Phase 3: extras
- Android push notifications (FCM)
- Recurring tickets (bins, boiler service, MOT)
- Photo and PDF attachments (quotes, receipts) in Firebase Storage
- Kid mode: simpler view, chore points and a weekly leaderboard
- Share-to-app from Android, Places autocomplete, daily digest email

## Setup steps you do (with guidance)

1. Create a Firebase project in the Firebase console and upgrade to Blaze with a budget alert.
2. Create the family Gmail account and an app password for it.
3. Create the shared "Home Planner" calendar and share it with the service account and family.
4. Approve children's sign-in in Family Link.
