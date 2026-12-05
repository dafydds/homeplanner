import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc, Timestamp, updateDoc } from 'firebase/firestore';

let env: RulesTestEnvironment;
const PARENT = 'daf@example.com';
const CHILD = 'gwydion@example.com';
const OTHER_CHILD = 'branwen@example.com';

const as = (email: string, verified = true) =>
  env.authenticatedContext(email, { email, email_verified: verified }).firestore();

const ticket = (over: Record<string, unknown> = {}) => ({
  title: 'Paint hall', description: '', status: 'todo', priority: 'medium', category: 'House',
  assignee: null, createdBy: PARENT, updatedBy: PARENT, links: [], location: null, dueDate: null, reminderAt: null,
  reminderSent: false, lastComment: null, key: 'HOME-1', createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  ...over,
});

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-homeplanner-rules',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  });
});
afterAll(() => env.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'members', PARENT), { name: 'Daf', role: 'parent', colour: 'teal' });
    await setDoc(doc(db, 'members', CHILD), { name: 'Gwydion', role: 'child', colour: 'amber' });
    await setDoc(doc(db, 'members', OTHER_CHILD), { name: 'Branwen', role: 'child', colour: 'purple' });
    await setDoc(doc(db, 'tickets', 't1'), ticket({ assignee: OTHER_CHILD }));
    await setDoc(doc(db, 'counters', 'tickets'), { next: 1 });
  });
});

describe('outsiders', () => {
  it('cannot read anything when signed out', async () => {
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'tickets', 't1')));
  });
  it('cannot read with a Google account not on the family list', async () => {
    await assertFails(getDoc(doc(as('stranger@example.com'), 'tickets', 't1')));
    await assertFails(getDoc(doc(as('stranger@example.com'), 'members', PARENT)));
  });
  it('cannot read with an unverified email', async () => {
    await assertFails(getDoc(doc(as(PARENT, false), 'tickets', 't1')));
  });
  it('cannot add themselves as a member', async () => {
    await assertFails(setDoc(doc(as('stranger@example.com'), 'members', 'stranger@example.com'), { name: 'X', role: 'parent' }));
  });
});

describe('family members', () => {
  it('can read tickets', async () => {
    await assertSucceeds(getDoc(doc(as(CHILD), 'tickets', 't1')));
  });
  it('can create a ticket and assign it to anyone in the family', async () => {
    await assertSucceeds(setDoc(doc(as(CHILD), 'tickets', 't2'), ticket({ createdBy: CHILD, updatedBy: CHILD, assignee: PARENT })));
  });
  it('cannot create a ticket pretending to be someone else', async () => {
    await assertFails(setDoc(doc(as(CHILD), 'tickets', 't2'), ticket({ createdBy: PARENT })));
  });
  it('cannot assign to someone outside the family', async () => {
    await assertFails(setDoc(doc(as(CHILD), 'tickets', 't2'), ticket({ createdBy: CHILD, updatedBy: CHILD, assignee: 'x@example.com' })));
  });
  it('rejects an invalid status', async () => {
    await assertFails(setDoc(doc(as(PARENT), 'tickets', 't2'), ticket({ status: 'nope' })));
  });
  it('assignee can change status', async () => {
    await assertSucceeds(updateDoc(doc(as(OTHER_CHILD), 'tickets', 't1'), { status: 'done', updatedBy: OTHER_CHILD }));
  });
  it("a child can't edit someone else's ticket", async () => {
    await assertFails(updateDoc(doc(as(CHILD), 'tickets', 't1'), { status: 'done', updatedBy: CHILD }));
  });
  it('anyone can comment and refresh the last-comment preview', async () => {
    const db = as(CHILD);
    await assertSucceeds(setDoc(doc(db, 'tickets', 't1', 'comments', 'c1'), { text: 'hi', author: CHILD, createdAt: serverTimestamp() }));
    await assertSucceeds(updateDoc(doc(db, 'tickets', 't1'), { lastComment: { text: 'hi', author: CHILD, at: serverTimestamp() }, updatedAt: serverTimestamp(), updatedBy: CHILD }));
  });
  it("can't comment as someone else", async () => {
    await assertFails(setDoc(doc(as(CHILD), 'tickets', 't1', 'comments', 'c1'), { text: 'hi', author: PARENT }));
  });
  it("can't record someone else as the last editor", async () => {
    await assertFails(updateDoc(doc(as(OTHER_CHILD), 'tickets', 't1'), { status: 'done', updatedBy: PARENT }));
  });
  it("can't mark a reminder as already sent", async () => {
    const at = Timestamp.fromDate(new Date('2030-01-01'));
    await assertFails(updateDoc(doc(as(PARENT), 'tickets', 't1'), { reminderAt: at, reminderSent: true, updatedBy: PARENT }));
    await assertSucceeds(updateDoc(doc(as(PARENT), 'tickets', 't1'), { reminderAt: at, reminderSent: false, updatedBy: PARENT }));
  });
  it('only parents can delete tickets', async () => {
    await assertFails(deleteDoc(doc(as(OTHER_CHILD), 'tickets', 't1')));
    await assertSucceeds(deleteDoc(doc(as(PARENT), 'tickets', 't1')));
  });
  it('the ticket counter only goes up by one', async () => {
    await assertFails(setDoc(doc(as(CHILD), 'counters', 'tickets'), { next: 5 }));
    await assertSucceeds(setDoc(doc(as(CHILD), 'counters', 'tickets'), { next: 2 }));
  });
});

describe('managing the family', () => {
  it('parents can add members', async () => {
    await assertSucceeds(setDoc(doc(as(PARENT), 'members', 'zoe@example.com'), { name: 'Zoe', role: 'parent', colour: 'pink' }));
  });
  it("children can't add members or promote themselves", async () => {
    await assertFails(setDoc(doc(as(CHILD), 'members', 'friend@example.com'), { name: 'Friend', role: 'child' }));
    await assertFails(updateDoc(doc(as(CHILD), 'members', CHILD), { role: 'parent' }));
  });
  it('children can change their own notification settings', async () => {
    await assertSucceeds(updateDoc(doc(as(CHILD), 'members', CHILD), { notifyEmail: false }));
  });
});
