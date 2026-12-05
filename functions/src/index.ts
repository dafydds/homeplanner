import { initializeApp } from 'firebase-admin/app';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { onDocumentCreated, onDocumentWritten } from 'firebase-functions/firestore';
import { onSchedule } from 'firebase-functions/scheduler';
import { setGlobalOptions } from 'firebase-functions';
import { deleteEvent, upsertEvent } from './calendar.js';
import { appUrl, GMAIL_APP_PASSWORD, timeZone } from './config.js';
import { sendMail } from './mail.js';
import { assignmentRecipients, commentRecipients, reminderRecipients } from './recipients.js';
import { assignedEmail, commentEmail, nameLookup, reminderEmail } from './templates.js';
import type { Member, Ticket } from './types.js';

initializeApp();
setGlobalOptions({ region: 'europe-west2', maxInstances: 2 });
const db = getFirestore();

async function loadMembers() {
  const snap = await db.collection('members').get();
  return new Map(snap.docs.map((d) => [d.id, { ...(d.data() as Omit<Member, 'email'>), email: d.id }]));
}
const ctxFor = (members: Map<string, Member>) => ({
  appUrl: appUrl(),
  timeZone: timeZone(),
  name: nameLookup(members),
});

const sameTime = (a: Timestamp | null | undefined, b: Timestamp | null | undefined) =>
  (a?.toMillis() ?? null) === (b?.toMillis() ?? null);

/** Fields that appear on the calendar event. */
function calendarChanged(before: Ticket | null, after: Ticket) {
  return (
    !before ||
    !sameTime(before.reminderAt, after.reminderAt) ||
    before.title !== after.title ||
    before.assignee !== after.assignee ||
    before.status !== after.status ||
    before.location?.address !== after.location?.address ||
    before.lastComment?.text !== after.lastComment?.text ||
    before.description !== after.description
  );
}

export const onTicketWritten = onDocumentWritten(
  { document: 'tickets/{ticketId}', secrets: [GMAIL_APP_PASSWORD] },
  async (event) => {
    const id = event.params.ticketId;
    const beforeSnap = event.data?.before;
    const afterSnap = event.data?.after;
    const before = beforeSnap?.exists ? ({ id, ...beforeSnap.data() } as Ticket) : null;
    const after = afterSnap?.exists ? ({ id, ...afterSnap.data() } as Ticket) : null;

    if (!after) {
      // Ticket deleted: remove its comments/history and its calendar event.
      await Promise.all([db.recursiveDelete(db.doc(`tickets/${id}`)), deleteEvent(id)]);
      logger.info('Ticket deleted and cleaned up', { id });
      return;
    }

    const members = await loadMembers();
    const ctx = ctxFor(members);
    const work: Promise<unknown>[] = [];

    const assignTo = assignmentRecipients(before, after, members);
    if (assignTo.length) work.push(sendMail(assignTo, assignedEmail(ctx, after)));

    if (calendarChanged(before, after)) {
      const wanted = !!after.reminderAt && after.status !== 'done';
      if (wanted) work.push(upsertEvent(after, ctx.name(after.assignee), ctx.appUrl));
      else if (before?.reminderAt) work.push(deleteEvent(id));
    }

    const results = await Promise.allSettled(work);
    for (const r of results) if (r.status === 'rejected') logger.error('Ticket side effect failed', { id, err: String(r.reason) });
  },
);

export const onCommentCreated = onDocumentCreated(
  { document: 'tickets/{ticketId}/comments/{commentId}', secrets: [GMAIL_APP_PASSWORD] },
  async (event) => {
    const comment = event.data?.data() as { text: string; author: string } | undefined;
    if (!comment) return;
    const ticketRef = db.doc(`tickets/${event.params.ticketId}`);
    const [ticketSnap, earlier, members] = await Promise.all([
      ticketRef.get(),
      ticketRef.collection('comments').select('author').get(),
      loadMembers(),
    ]);
    if (!ticketSnap.exists) return;
    const ticket = { id: ticketSnap.id, ...ticketSnap.data() } as Ticket;
    const to = commentRecipients(ticket, comment.author, earlier.docs.map((d) => d.get('author')), members);
    await sendMail(to, commentEmail(ctxFor(members), ticket, comment.author, comment.text));
  },
);

/** Finds reminders that are due, emails them and marks them sent. */
export async function runDueReminders(now = Timestamp.now()) {
  const due = await db
    .collection('tickets')
    .where('reminderSent', '==', false)
    .where('reminderAt', '<=', now)
    .get();
  if (due.empty) return 0;
  const members = await loadMembers();
  const ctx = ctxFor(members);
  let sent = 0;
  for (const doc of due.docs) {
    const t = { id: doc.id, ...doc.data() } as Ticket;
    try {
      if (t.status !== 'done') {
        await sendMail(reminderRecipients(t, members), reminderEmail(ctx, t));
        sent += 1;
      }
      await doc.ref.update({ reminderSent: true });
    } catch (e) {
      logger.error('Reminder failed', { ticket: t.key, err: String(e) });
    }
  }
  return sent;
}

export const sendDueReminders = onSchedule(
  { schedule: 'every 15 minutes', timeZone: 'Europe/London', secrets: [GMAIL_APP_PASSWORD] },
  async () => {
    const n = await runDueReminders();
    if (n) logger.info(`Sent ${n} reminder(s)`);
  },
);
