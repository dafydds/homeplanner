import { useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
  type DocumentSnapshot,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { db } from './firebase';
import type { Comment, HistoryEvent, Member, Ticket } from './types';

const opts = { serverTimestamps: 'estimate' } as const;
const toTicket = (d: QueryDocumentSnapshot | DocumentSnapshot) => ({ id: d.id, ...d.data(opts) }) as Ticket;

export function useTickets() {
  const [tickets, setTickets] = useState<Ticket[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(
    () =>
      onSnapshot(
        query(collection(db, 'tickets'), orderBy('updatedAt', 'desc')),
        (s) => setTickets(s.docs.map(toTicket)),
        (e) => setError(e.message),
      ),
    [],
  );
  return { tickets, error };
}

export function useTicket(id: string | undefined) {
  const [ticket, setTicket] = useState<Ticket | null | undefined>(undefined);
  useEffect(() => {
    if (!id) return;
    return onSnapshot(doc(db, 'tickets', id), (d) => setTicket(d.exists() ? toTicket(d) : null));
  }, [id]);
  return ticket;
}

function useSub<T>(path: string[] | null, field: string) {
  const [items, setItems] = useState<T[]>([]);
  const key = path?.join('/');
  useEffect(() => {
    if (!path) return;
    const [first, ...rest] = path;
    return onSnapshot(query(collection(db, first, ...rest), orderBy(field, 'asc')), (s) =>
      setItems(s.docs.map((d) => ({ id: d.id, ...d.data(opts) }) as T)),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, field]);
  return items;
}
export const useComments = (id: string | undefined) =>
  useSub<Comment>(id ? ['tickets', id, 'comments'] : null, 'createdAt');
export const useHistory = (id: string | undefined) =>
  useSub<HistoryEvent>(id ? ['tickets', id, 'history'] : null, 'at');

export type TicketInput = Pick<
  Ticket,
  'title' | 'description' | 'status' | 'priority' | 'category' | 'assignee' | 'dueDate' | 'reminderAt' | 'links' | 'location'
>;

export async function createTicket(input: TicketInput, me: string): Promise<string> {
  const ref = doc(collection(db, 'tickets'));
  const counter = doc(db, 'counters', 'tickets');
  await runTransaction(db, async (tx) => {
    const c = await tx.get(counter);
    const next = c.exists() ? (c.data().next as number) + 1 : 1;
    tx.set(counter, { next });
    tx.set(ref, {
      ...input,
      key: `HOME-${next}`,
      createdBy: me,
      updatedBy: me,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      reminderSent: false,
      lastComment: null,
    });
    tx.set(doc(collection(ref, 'history')), { type: 'created', from: null, to: input.title, by: me, at: serverTimestamp() });
  });
  return ref.id;
}

const tracked: { field: keyof TicketInput; type: HistoryEvent['type'] }[] = [
  { field: 'status', type: 'status' },
  { field: 'assignee', type: 'assignee' },
  { field: 'dueDate', type: 'due' },
  { field: 'reminderAt', type: 'reminder' },
  { field: 'priority', type: 'priority' },
  { field: 'title', type: 'title' },
];
const sameTime = (a: Timestamp | null, b: Timestamp | null) => (a?.toMillis() ?? null) === (b?.toMillis() ?? null);
const histValue = (v: unknown) =>
  v == null ? null : v instanceof Timestamp ? v.toDate().toISOString() : String(v);

export async function updateTicket(ticket: Ticket, changes: Partial<TicketInput>, me: string) {
  const ref = doc(db, 'tickets', ticket.id);
  const batch = writeBatch(db);
  const patch: Record<string, unknown> = { ...changes, updatedAt: serverTimestamp(), updatedBy: me };
  // A new reminder time needs sending again; otherwise leave the flag alone.
  if ('reminderAt' in changes && !sameTime(changes.reminderAt ?? null, ticket.reminderAt)) patch.reminderSent = false;
  batch.update(ref, patch);
  for (const { field, type } of tracked) {
    if (!(field in changes)) continue;
    const from = histValue(ticket[field]);
    const to = histValue(changes[field]);
    if (from === to) continue;
    batch.set(doc(collection(ref, 'history')), { type, from, to, by: me, at: serverTimestamp() });
  }
  await batch.commit();
}

export async function addComment(ticket: Ticket, text: string, me: string) {
  const ref = doc(db, 'tickets', ticket.id);
  const batch = writeBatch(db);
  batch.set(doc(collection(ref, 'comments')), { text, author: me, createdAt: serverTimestamp() });
  batch.update(ref, {
    lastComment: { text, author: me, at: serverTimestamp() },
    updatedAt: serverTimestamp(),
    updatedBy: me,
  });
  await batch.commit();
}

export const deleteComment = (ticketId: string, commentId: string) =>
  deleteDoc(doc(db, 'tickets', ticketId, 'comments', commentId));

export const deleteTicket = (id: string) => deleteDoc(doc(db, 'tickets', id));

export function saveMember(m: Member) {
  const { email, ...rest } = m;
  return setDoc(doc(db, 'members', email.trim().toLowerCase()), rest, { merge: true });
}
export const removeMember = (email: string) => deleteDoc(doc(db, 'members', email));

export const setNotifyEmail = (email: string, on: boolean) => updateDoc(doc(db, 'members', email), { notifyEmail: on });
