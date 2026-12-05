import { useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { Timestamp } from 'firebase/firestore';
import { useFamily } from '../auth';
import { AddLink, LinkList } from '../components/LinksEditor';
import { createTicket } from '../data';
import { CATEGORIES, PRIORITIES, STATUSES, type Priority, type Status, type TicketLink } from '../types';
import { normaliseLink, defaultLinkLabel } from '../util';

export function NewTicket() {
  const { me, members } = useFamily();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const shared = normaliseLink(params.get('url') ?? '');

  const [title, setTitle] = useState(params.get('title') ?? '');
  const [description, setDescription] = useState(params.get('text') ?? '');
  const [assignee, setAssignee] = useState<string>(me.email);
  const [status, setStatus] = useState<Status>('todo');
  const [priority, setPriority] = useState<Priority>('medium');
  const [category, setCategory] = useState<string>('House');
  const [dueDate, setDueDate] = useState('');
  const [reminder, setReminder] = useState('');
  const [address, setAddress] = useState('');
  const [links, setLinks] = useState<TicketLink[]>(
    shared ? [{ ...shared, label: defaultLinkLabel(shared.url, shared.type) }] : [],
  );
  const [more, setMore] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Give the ticket a title');
      return;
    }
    setSaving(true);
    try {
      const id = await createTicket(
        {
          title: title.trim(),
          description: description.trim(),
          assignee: assignee || null,
          status,
          priority,
          category,
          dueDate: dueDate || null,
          reminderAt: reminder ? Timestamp.fromDate(new Date(reminder)) : null,
          location: address.trim() ? { address: address.trim() } : null,
          links,
        },
        me.email,
      );
      nav(`/t/${id}`, { replace: true });
    } catch (err) {
      setError(`Couldn't save. ${navigator.onLine ? (err as Error).message : 'You look to be offline.'}`);
      setSaving(false);
    }
  };

  return (
    <form className="form-page" onSubmit={submit}>
      <h1>New ticket</h1>
      <label>
        Title
        <input
          autoFocus
          value={title}
          maxLength={200}
          placeholder="Get quote from painter"
          onChange={(e) => {
            setTitle(e.target.value);
            setError('');
          }}
        />
      </label>
      <div className="grid2">
        <label>
          Assign to
          <select value={assignee} onChange={(e) => setAssignee(e.target.value)}>
            <option value="">Unassigned</option>
            {members.map((m) => (
              <option key={m.email} value={m.email}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Status
          <select value={status} onChange={(e) => setStatus(e.target.value as Status)}>
            {STATUSES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Category
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          Priority
          <select value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
            {PRIORITIES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Due date
          <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
        </label>
        <label>
          Reminder
          <input type="datetime-local" value={reminder} onChange={(e) => setReminder(e.target.value)} />
        </label>
      </div>

      {!more ? (
        <button type="button" className="link-btn" onClick={() => setMore(true)}>
          Add description, address or links
        </button>
      ) : (
        <>
          <label>
            Description
            <textarea rows={4} value={description} onChange={(e) => setDescription(e.target.value)} />
          </label>
          <label>
            Address
            <input placeholder="12 High Street, Cardiff" value={address} onChange={(e) => setAddress(e.target.value)} />
          </label>
          <div className="field">
            <span className="field-label">Links</span>
            <LinkList links={links} onRemove={(i) => setLinks(links.filter((_, j) => j !== i))} />
            <AddLink onAdd={(l) => setLinks([...links, l])} />
          </div>
        </>
      )}

      {error && <p className="field-error">{error}</p>}
      <div className="actions">
        <button type="button" onClick={() => nav(-1)}>
          Cancel
        </button>
        <button type="submit" className="primary" disabled={saving}>
          {saving ? 'Saving…' : 'Create ticket'}
        </button>
      </div>
    </form>
  );
}
