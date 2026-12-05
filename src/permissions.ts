import type { Member, Ticket } from './types';

export const canEdit = (t: Ticket, me: Member) =>
  me.role === 'parent' || t.createdBy === me.email || t.assignee === me.email;
export const canDelete = (_t: Ticket, me: Member) => me.role === 'parent';
