import { describe, expect, it } from 'vitest';
import { Timestamp } from 'firebase-admin/firestore';
import { eventId, buildEvent, httpStatus } from './calendar.js';
import { assignmentRecipients, commentRecipients, reminderRecipients } from './recipients.js';
import { assignedEmail, commentEmail, nameLookup, reminderEmail } from './templates.js';
import type { Member, Ticket } from './types.js';

const members = new Map<string, Member>([
  ['daf@x.com', { email: 'daf@x.com', name: 'Daf', role: 'parent' }],
  ['zoe@x.com', { email: 'zoe@x.com', name: 'Zoe', role: 'parent' }],
  ['dyfan@x.com', { email: 'dyfan@x.com', name: 'Dyfan', role: 'child', notifyEmail: false }],
  ['gwydion@x.com', { email: 'gwydion@x.com', name: 'Gwydion', role: 'child' }],
]);

const t = (over: Partial<Ticket> = {}): Ticket => ({
  id: 'abcXYZ123', key: 'HOME-1', title: 'Get quote from painter', description: '', status: 'waiting',
  priority: 'medium', category: 'House', assignee: 'daf@x.com', createdBy: 'zoe@x.com', updatedBy: 'zoe@x.com',
  dueDate: null, reminderAt: Timestamp.fromDate(new Date('2026-12-14T09:00:00Z')), reminderSent: false,
  links: [], location: { address: '12 High St' }, lastComment: { text: 'Painter said he would phone.', author: 'daf@x.com' },
  ...over,
});
const ctx = { appUrl: 'https://home.example/', timeZone: 'Europe/London', name: nameLookup(members) };

describe('who gets emailed', () => {
  it('emails a new assignee', () => {
    expect(assignmentRecipients(null, t(), members)).toEqual(['daf@x.com']);
  });
  it("doesn't email you when you assign yourself", () => {
    expect(assignmentRecipients(null, t({ updatedBy: 'daf@x.com', createdBy: 'daf@x.com' }), members)).toEqual([]);
  });
  it("doesn't email when the assignee didn't change", () => {
    expect(assignmentRecipients(t(), t({ status: 'done' }), members)).toEqual([]);
  });
  it('respects people who turned email off', () => {
    expect(assignmentRecipients(null, t({ assignee: 'dyfan@x.com' }), members)).toEqual([]);
  });
  it('emails assignee, creator and earlier commenters, not the author', () => {
    expect(commentRecipients(t(), 'zoe@x.com', ['gwydion@x.com', 'zoe@x.com'], members).sort()).toEqual([
      'daf@x.com',
      'gwydion@x.com',
    ]);
  });
  it('sends reminders to the creator when nobody is assigned', () => {
    expect(reminderRecipients(t({ assignee: null }), members)).toEqual(['zoe@x.com']);
    expect(reminderRecipients(t(), members)).toEqual(['daf@x.com']);
  });
});

describe('email content', () => {
  it('links to the ticket and names who did it', () => {
    const e = assignedEmail(ctx, t());
    expect(e.subject).toBe('Zoe assigned you HOME-1: Get quote from painter');
    expect(e.text).toContain('https://home.example/t/abcXYZ123');
    expect(e.text).toContain('Reminder: Mon, 14 Dec 2026, 09:00');
  });
  it('escapes HTML in user text', () => {
    const e = commentEmail(ctx, t({ title: '<b>hi</b>' }), 'daf@x.com', '<script>x</script>');
    expect(e.html).not.toContain('<script>');
    expect(e.html).toContain('&lt;script&gt;');
  });
  it('builds a reminder email', () => {
    expect(reminderEmail(ctx, t()).subject).toBe('Reminder: HOME-1 Get quote from painter');
  });
});

describe('calendar events', () => {
  it('uses a valid, stable base32hex event id', () => {
    const id = eventId('abcXYZ123');
    expect(id).toMatch(/^[a-v0-9]{5,1024}$/);
    expect(eventId('abcXYZ123')).toBe(id);
  });
  it('puts the assignee and address on the event', () => {
    const ev = buildEvent(t(), 'Daf', 'https://home.example', 'Europe/London');
    expect(ev.summary).toBe('Get quote from painter (Daf)');
    expect(ev.location).toBe('12 High St');
    expect(ev.start?.dateTime).toBe('2026-12-14T09:00:00.000Z');
  });
});

describe('httpStatus', () => {
  it('reads gaxios-style errors', () => {
    expect(httpStatus({ code: '404' })).toBe(404);
    expect(httpStatus({ status: 410 })).toBe(410);
    expect(httpStatus({ code: 'ECONNRESET', response: { status: 404 } })).toBe(404);
    expect(httpStatus({ code: 'ECONNRESET' })).toBeUndefined();
  });
});
