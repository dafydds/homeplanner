// Seed family members (and, for the emulator, sample tickets).
//
//   npm run seed                 -> local emulator, family.json (or family.example.json) + sample tickets
//   npm run seed -- --prod <projectId>
//                                -> real Firestore, members only. Needs a service account key:
//                                   GOOGLE_APPLICATION_CREDENTIALS=/path/key.json
import { existsSync, readFileSync } from 'node:fs';
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getFirestore, FieldValue, Timestamp } from 'firebase-admin/firestore';

const args = process.argv.slice(2);
const prodIdx = args.indexOf('--prod');
const prod = prodIdx !== -1;

if (prod) {
  const projectId = args[prodIdx + 1];
  if (!projectId) throw new Error('Usage: npm run seed -- --prod <projectId>');
  initializeApp({ credential: applicationDefault(), projectId });
} else {
  process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8080';
  initializeApp({ projectId: 'demo-homeplanner' });
}
const db = getFirestore();

const file = existsSync('family.json') ? 'family.json' : 'family.example.json';
const family = JSON.parse(readFileSync(file, 'utf8'));
console.log(`Seeding ${family.length} members from ${file} into ${prod ? 'PRODUCTION' : 'the emulator'}`);

for (const m of family) {
  const { email, ...rest } = m;
  await db.doc(`members/${email.toLowerCase()}`).set({ notifyEmail: true, notifyPush: true, ...rest }, { merge: true });
}

if (!prod) {
  const existing = await db.collection('tickets').limit(1).get();
  if (!existing.empty) {
    console.log('Tickets already exist, skipping sample tickets.');
    process.exit(0);
  }
  const [daf, zoe, dyfan, branwen, gwydion] = family.map((m) => m.email.toLowerCase());
  const day = 86_400_000;
  const at = (offsetDays) => Timestamp.fromMillis(Date.now() + offsetDays * day);
  const iso = (offsetDays) => new Date(Date.now() + offsetDays * day).toISOString().slice(0, 10);
  const samples = [
    {
      title: 'Get quote from painter', status: 'waiting', priority: 'medium', category: 'House',
      assignee: daf, createdBy: daf, reminderAt: Timestamp.fromDate(new Date('2026-12-14T09:00:00')),
      description: 'Hallway, stairs and landing. Ask about the front door too.',
      location: { address: '12 High Street, Cardiff' },
      links: [
        { label: 'Painter reviews', url: 'https://www.checkatrade.com', type: 'web' },
        { label: '07700 900123', url: 'tel:07700900123', type: 'phone' },
      ],
      comment: { by: daf, text: 'Painter said he would phone.', at: Timestamp.fromDate(new Date('2026-11-14T18:30:00')) },
    },
    { title: 'Book MOT for the car', status: 'todo', priority: 'high', category: 'Car', assignee: zoe, createdBy: zoe, dueDate: iso(10) },
    { title: 'Return school trip consent form', status: 'in_progress', priority: 'high', category: 'School', assignee: branwen, createdBy: zoe, dueDate: iso(-1) },
    { title: 'Tidy bedroom', status: 'todo', priority: 'low', category: 'Chores', assignee: gwydion, createdBy: daf },
    { title: 'Mow the lawn one last time', status: 'todo', priority: 'low', category: 'Garden', assignee: dyfan, createdBy: daf,
      comment: { by: dyfan, text: 'Will do Saturday if it’s dry', at: at(-1) } },
    { title: 'Renew home insurance', status: 'in_progress', priority: 'medium', category: 'Money', assignee: daf, createdBy: zoe, dueDate: iso(20), reminderAt: at(14) },
    { title: 'Order Christmas tree', status: 'done', priority: 'medium', category: 'Holidays', assignee: zoe, createdBy: zoe },
    { title: 'Fix wobbly kitchen chair', status: 'todo', priority: 'low', category: 'House', assignee: null, createdBy: branwen },
  ];
  let n = 0;
  for (const s of samples) {
    n += 1;
    const { comment, ...t } = s;
    const ref = db.collection('tickets').doc();
    await ref.set({
      description: '', dueDate: null, reminderAt: null, links: [], location: null,
      ...t,
      key: `HOME-${n}`,
      reminderSent: false,
      createdAt: at(-20 + n),
      updatedAt: at(-10 + n),
      lastComment: comment ? { text: comment.text, author: comment.by, at: comment.at } : null,
    });
    await ref.collection('history').add({ type: 'created', from: null, to: t.title, by: t.createdBy, at: at(-20 + n) });
    if (comment) await ref.collection('comments').add({ text: comment.text, author: comment.by, createdAt: comment.at });
  }
  await db.doc('counters/tickets').set({ next: n });
  console.log(`Added ${n} sample tickets.`);
}
process.exit(0);
