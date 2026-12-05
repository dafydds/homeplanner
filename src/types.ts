import type { Timestamp } from 'firebase/firestore';

export type Status = 'todo' | 'in_progress' | 'waiting' | 'done';
export type Priority = 'low' | 'medium' | 'high';
export type Role = 'parent' | 'child';

export const STATUSES: { id: Status; label: string }[] = [
  { id: 'todo', label: 'To do' },
  { id: 'in_progress', label: 'In progress' },
  { id: 'waiting', label: 'Waiting' },
  { id: 'done', label: 'Done' },
];
export const statusLabel = (s: Status) => STATUSES.find((x) => x.id === s)?.label ?? s;

export const PRIORITIES: { id: Priority; label: string }[] = [
  { id: 'low', label: 'Low' },
  { id: 'medium', label: 'Medium' },
  { id: 'high', label: 'High' },
];

export const CATEGORIES = [
  'House', 'Garden', 'Car', 'Money', 'School', 'Chores', 'Health', 'Shopping', 'Holidays', 'Other',
] as const;

export const COLOURS = ['teal', 'pink', 'blue', 'purple', 'amber', 'coral', 'green', 'gray'] as const;
export type Colour = (typeof COLOURS)[number];

export interface Member {
  email: string;
  name: string;
  role: Role;
  colour: Colour;
  notifyEmail?: boolean;
  notifyPush?: boolean;
}

export type LinkType = 'web' | 'maps' | 'phone' | 'email';
export interface TicketLink {
  label: string;
  url: string;
  type: LinkType;
}

export interface Ticket {
  id: string;
  key: string;
  title: string;
  description: string;
  status: Status;
  priority: Priority;
  category: string;
  assignee: string | null;
  createdBy: string;
  updatedBy?: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
  dueDate: string | null; // yyyy-mm-dd
  reminderAt: Timestamp | null;
  reminderSent: boolean;
  links: TicketLink[];
  location: { address: string } | null;
  lastComment: { text: string; author: string; at: Timestamp | null } | null;
}

export interface Comment {
  id: string;
  text: string;
  author: string;
  createdAt: Timestamp | null;
}

export interface HistoryEvent {
  id: string;
  type: 'created' | 'status' | 'assignee' | 'reminder' | 'due' | 'title' | 'priority';
  from: string | null;
  to: string | null;
  by: string;
  at: Timestamp | null;
}
