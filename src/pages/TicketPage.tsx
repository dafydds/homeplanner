import { useState, type FormEvent } from 'react';
import { ArrowLeft, MapPin, Pencil, Send, Trash2 } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router';
import { Timestamp } from 'firebase/firestore';
import { useFamily } from '../auth';
import { Avatar, useName } from '../components/Avatar';
import { AddLink, LinkList } from '../components/LinksEditor';
import {
  addComment,
  deleteComment,
  deleteTicket,
  updateTicket,
  useComments,
  useHistory,
  useTicket,
  type TicketInput,
} from '../data';
import { canDelete, canEdit } from '../permissions';
import {
  CATEGORIES,
  PRIORITIES,
  STATUSES,
  statusLabel,
  type HistoryEvent,
  type Priority,
  type Status,
  type Ticket,
} from '../types';
import { fmtDate, fmtDateTime, isoDate, mapsUrl, toLocalInput, tsDate } from '../util';

export function TicketPage() {
  const { id } = useParams();
  const ticket = useTicket(id);
  if (ticket === undefined) return <p className="loading">Loading…</p>;
  if (ticket === null)
    return (
      <div className="list-page">
        <p className="empty">That ticket doesn't exist any more.</p>
        <Link to="/">Back to the board</Link>
      </div>
    );
  return <TicketView ticket={ticket} />;
}

function TicketView({ ticket }: { ticket: Ticket }) {
  const { me, members } = useFamily();
  const nav = useNavigate();
  const editable = canEdit(ticket, me);
  const [error, setError] = useState('');
  const save = (changes: Partial<TicketInput>) =>
    updateTicket(ticket, changes, me.email).catch((e: Error) => setError(`Couldn't save: ${e.message}`));

  const [editingText, setEditingText] = useState(false);
  const [title, setTitle] = useState(ticket.title);
  const [description, setDescription] = useState(ticket.description);
  const [address, setAddress] = useState(ticket.location?.address ?? '');

  const remove = async () => {
    if (!confirm(`Delete ${ticket.key} “${ticket.title}”? This can't be undone.`)) return;
    await deleteTicket(ticket.id);
    nav('/', { replace: true });
  };

  return (
    <article className="ticket-page">
      <div className="ticket-head">
        <button className="icon-btn" aria-label="Back" onClick={() => (history.length > 1 ? nav(-1) : nav('/'))}>
          <ArrowLeft size={20} />
        </button>
        <span className="meta">
          {ticket.key} · created by {members.find((m) => m.email === ticket.createdBy)?.name ?? ticket.createdBy},{' '}
          {fmtDate(tsDate(ticket.createdAt))}
        </span>
        {canDelete(ticket, me) && (
          <button className="icon-btn danger" aria-label="Delete ticket" onClick={remove}>
            <Trash2 size={18} />
          </button>
        )}
      </div>

      {editingText ? (
        <div className="edit-text">
          <input value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} aria-label="Title" />
          <textarea
            rows={5}
            value={description}
            placeholder="Details"
            onChange={(e) => setDescription(e.target.value)}
            aria-label="Description"
          />
          <div className="actions">
            <button
              onClick={() => {
                setTitle(ticket.title);
                setDescription(ticket.description);
                setEditingText(false);
              }}
            >
              Cancel
            </button>
            <button
              className="primary"
              onClick={async () => {
                if (!title.trim()) return setError('Title can’t be empty');
                await save({ title: title.trim(), description: description.trim() });
                setEditingText(false);
              }}
            >
              Save
            </button>
          </div>
        </div>
      ) : (
        <>
          <h1 className="ticket-title">
            {ticket.title}
            {editable && (
              <button className="icon-btn" aria-label="Edit title and description" onClick={() => {
                  setTitle(ticket.title);
                  setDescription(ticket.description);
                  setEditingText(true);
                }}>
                <Pencil size={16} />
              </button>
            )}
          </h1>
          {ticket.description && <p className="description">{ticket.description}</p>}
        </>
      )}

      {!editable && <p className="hint">Only {ticket.assignee ? 'the assignee, ' : ''}the creator or a parent can edit this ticket. You can still comment.</p>}
      {error && <p className="field-error">{error}</p>}

      <div className="fields">
        <label>
          Status
          <select
            className={`status-${ticket.status}`}
            disabled={!editable}
            value={ticket.status}
            onChange={(e) => save({ status: e.target.value as Status })}
          >
            {STATUSES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Assigned to
          <span className="with-avatar">
            <Avatar email={ticket.assignee} />
            <select disabled={!editable} value={ticket.assignee ?? ''} onChange={(e) => save({ assignee: e.target.value || null })}>
              <option value="">Unassigned</option>
              {members.map((m) => (
                <option key={m.email} value={m.email}>
                  {m.name}
                </option>
              ))}
            </select>
          </span>
        </label>
        <label>
          Priority
          <select disabled={!editable} value={ticket.priority} onChange={(e) => save({ priority: e.target.value as Priority })}>
            {PRIORITIES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Category
          <select disabled={!editable} value={ticket.category} onChange={(e) => save({ category: e.target.value })}>
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          Due date
          <input
            type="date"
            disabled={!editable}
            value={ticket.dueDate ?? ''}
            onChange={(e) => save({ dueDate: e.target.value || null })}
          />
        </label>
        <label>
          Reminder
          <input
            type="datetime-local"
            disabled={!editable}
            defaultValue={toLocalInput(tsDate(ticket.reminderAt))}
            key={ticket.reminderAt?.toMillis() ?? 'none'}
            onBlur={(e) => {
              const v = e.target.value;
              const current = toLocalInput(tsDate(ticket.reminderAt));
              if (v !== current) save({ reminderAt: v ? Timestamp.fromDate(new Date(v)) : null });
            }}
          />
        </label>
      </div>

      <section>
        <h2>Address</h2>
        {ticket.location && (
          <a className="map-link" href={mapsUrl(ticket.location.address)} target="_blank" rel="noopener noreferrer">
            <MapPin size={16} aria-hidden /> {ticket.location.address} · open in Google Maps
          </a>
        )}
        {editable && (
          <form
            className="inline-form"
            onSubmit={(e) => {
              e.preventDefault();
              save({ location: address.trim() ? { address: address.trim() } : null });
            }}
          >
            <input placeholder="Add an address" value={address} onChange={(e) => setAddress(e.target.value)} />
            <button type="submit" disabled={address.trim() === (ticket.location?.address ?? '')}>
              {ticket.location && !address.trim() ? 'Remove' : 'Save'}
            </button>
          </form>
        )}
      </section>

      <section>
        <h2>Links</h2>
        <LinkList
          links={ticket.links}
          onRemove={editable ? (i) => save({ links: ticket.links.filter((_, j) => j !== i) }) : undefined}
        />
        {editable && <AddLink onAdd={(l) => save({ links: [...ticket.links, l] })} />}
        {!editable && !ticket.links.length && <p className="empty">No links</p>}
      </section>

      <Comments ticket={ticket} />
      <History ticketId={ticket.id} />
    </article>
  );
}

function Comments({ ticket }: { ticket: Ticket }) {
  const { me } = useFamily();
  const name = useName();
  const comments = useComments(ticket.id);
  const [text, setText] = useState('');
  const [error, setError] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    setText('');
    try {
      await addComment(ticket, t, me.email);
    } catch (err) {
      setText(t);
      setError(`Couldn't post: ${(err as Error).message}`);
    }
  };

  return (
    <section>
      <h2>Comments</h2>
      <ul className="comments">
        {comments.map((c) => (
          <li key={c.id}>
            <Avatar email={c.author} />
            <div>
              <div className="meta">
                <strong>{name(c.author)}</strong> {fmtDateTime(tsDate(c.createdAt))}
                {(c.author === me.email || me.role === 'parent') && (
                  <button
                    className="link-btn small"
                    onClick={() => confirm('Delete this comment?') && deleteComment(ticket.id, c.id)}
                  >
                    Delete
                  </button>
                )}
              </div>
              <p>{c.text}</p>
            </div>
          </li>
        ))}
      </ul>
      <form className="comment-form" onSubmit={submit}>
        <textarea
          rows={2}
          placeholder="Add a comment"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setError('');
          }}
        />
        <button type="submit" className="primary" aria-label="Post comment" disabled={!text.trim()}>
          <Send size={16} />
        </button>
      </form>
      {error && <p className="field-error">{error}</p>}
    </section>
  );
}

function History({ ticketId }: { ticketId: string }) {
  const events = useHistory(ticketId);
  const name = useName();
  const [open, setOpen] = useState(false);
  if (!events.length) return null;

  const describe = (e: HistoryEvent) => {
    const who = name(e.by);
    switch (e.type) {
      case 'created':
        return `${who} created the ticket`;
      case 'status':
        return `${who} changed status ${statusLabel(e.from as Status)} → ${statusLabel(e.to as Status)}`;
      case 'assignee':
        return `${who} assigned it to ${name(e.to)}`;
      case 'due':
        return e.to ? `${who} set the due date to ${fmtDate(isoDate(e.to))}` : `${who} removed the due date`;
      case 'reminder':
        return e.to ? `${who} set a reminder for ${fmtDateTime(new Date(e.to))}` : `${who} removed the reminder`;
      case 'priority':
        return `${who} changed priority to ${e.to}`;
      case 'title':
        return `${who} renamed it to “${e.to}”`;
    }
  };
  const shown = open ? [...events].reverse() : [...events].reverse().slice(0, 3);

  return (
    <section>
      <h2>History</h2>
      <ul className="history">
        {shown.map((e) => (
          <li key={e.id}>
            {describe(e)} · <span className="meta">{fmtDateTime(tsDate(e.at))}</span>
          </li>
        ))}
      </ul>
      {events.length > 3 && (
        <button className="link-btn" onClick={() => setOpen(!open)}>
          {open ? 'Show less' : `Show all ${events.length}`}
        </button>
      )}
    </section>
  );
}
