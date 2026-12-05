import type { Timestamp } from 'firebase-admin/firestore';

export type Status = 'todo' | 'in_progress' | 'waiting' | 'done';

export interface Member {
  email: string;
  name: string;
  role: 'parent' | 'child';
  notifyEmail?: boolean;
}

export interface Ticket {
  id: string;
  key: string;
  title: string;
  description: string;
  status: Status;
  priority: 'low' | 'medium' | 'high';
  category: string;
  assignee: string | null;
  createdBy: string;
  updatedBy?: string;
  dueDate: string | null;
  reminderAt: Timestamp | null;
  reminderSent: boolean;
  links: { label: string; url: string; type: string }[];
  location: { address: string } | null;
  lastComment: { text: string; author: string } | null;
}

export const STATUS_LABEL: Record<Status, string> = {
  todo: 'To do',
  in_progress: 'In progress',
  waiting: 'Waiting',
  done: 'Done',
};
