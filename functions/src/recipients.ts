import type { Member, Ticket } from './types.js';

const wantsEmail = (m: Member | undefined): m is Member => !!m && m.notifyEmail !== false;

function pick(emails: (string | null | undefined)[], members: Map<string, Member>, exclude?: string | null) {
  const out = new Set<string>();
  for (const e of emails) {
    if (!e || e === exclude) continue;
    if (wantsEmail(members.get(e))) out.add(e);
  }
  return [...out];
}

/** The new assignee, unless they assigned it to themselves. */
export function assignmentRecipients(before: Ticket | null, after: Ticket, members: Map<string, Member>) {
  if (!after.assignee || after.assignee === before?.assignee) return [];
  const actor = after.updatedBy ?? after.createdBy;
  return pick([after.assignee], members, actor);
}

/** Assignee, creator and anyone else who has commented, minus the comment's author. */
export function commentRecipients(ticket: Ticket, author: string, previousCommenters: string[], members: Map<string, Member>) {
  return pick([ticket.assignee, ticket.createdBy, ...previousCommenters], members, author);
}

/** The assignee, or the creator when nobody is assigned. Always sent, even to the person who set it. */
export function reminderRecipients(ticket: Ticket, members: Map<string, Member>) {
  return pick([ticket.assignee ?? ticket.createdBy], members);
}
