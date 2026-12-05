import { useState, type FormEvent } from 'react';
import { useAuth, useFamily } from '../auth';
import { Avatar } from '../components/Avatar';
import { removeMember, saveMember, setNotifyEmail } from '../data';
import { usingEmulators } from '../firebase';
import { COLOURS, type Colour, type Member, type Role } from '../types';

const calendarId = import.meta.env.VITE_CALENDAR_ID as string | undefined;

export function Settings() {
  const { signOut } = useAuth();
  const { me, members } = useFamily();
  const isParent = me.role === 'parent';

  return (
    <div className="list-page">
      <h1>Settings</h1>
      <section className="me-card">
        <Avatar email={me.email} size={40} />
        <div>
          <strong>{me.name}</strong>
          <div className="meta">
            {me.email} · {me.role === 'parent' ? 'Parent' : 'Child'}
          </div>
        </div>
        <button onClick={signOut}>Sign out</button>
      </section>

      <section>
        <h2>Notifications</h2>
        <label className="toggle">
          <input
            type="checkbox"
            checked={me.notifyEmail !== false}
            onChange={(e) => setNotifyEmail(me.email, e.target.checked)}
          />
          <span>
            Email me when I'm assigned a ticket, someone comments on my tickets, or a reminder is due
            <span className="meta"> · sent to {me.email}</span>
          </span>
        </label>
        {calendarId && (
          <p className="hint">
            Reminders also go in the shared Home Planner calendar.{' '}
            <a href={`https://calendar.google.com/calendar/r?cid=${encodeURIComponent(calendarId)}`} target="_blank" rel="noopener noreferrer">
              Add it to your Google Calendar
            </a>
            , then in Google Calendar set its default notification to “0 minutes before” so your phone buzzes.
          </p>
        )}
      </section>

      <section>
        <h2>Family</h2>
        <ul className="members">
          {members.map((m) => (
            <MemberRow key={m.email} m={m} editable={isParent} isMe={m.email === me.email} />
          ))}
        </ul>
        {isParent ? <AddMember /> : <p className="hint">Ask Mum or Dad to change who's in the family.</p>}
      </section>

      <section>
        <h2>Install on Android</h2>
        <p className="hint">
          In Chrome, open the ⋮ menu and choose <em>Add to home screen</em> (or <em>Install app</em>). Home Planner then
          opens full screen like any other app.
        </p>
      </section>
      {usingEmulators && <p className="hint">Running against local Firebase emulators.</p>}
    </div>
  );
}

function MemberRow({ m, editable, isMe }: { m: Member; editable: boolean; isMe: boolean }) {
  return (
    <li>
      <Avatar email={m.email} size={32} />
      <div className="grow">
        <strong>{m.name}</strong>
        <div className="meta">{m.email}</div>
      </div>
      {editable ? (
        <>
          <select
            aria-label={`${m.name}'s role`}
            value={m.role}
            disabled={isMe}
            onChange={(e) => saveMember({ ...m, role: e.target.value as Role })}
          >
            <option value="parent">Parent</option>
            <option value="child">Child</option>
          </select>
          <select
            aria-label={`${m.name}'s colour`}
            value={m.colour}
            onChange={(e) => saveMember({ ...m, colour: e.target.value as Colour })}
          >
            {COLOURS.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          {!isMe && (
            <button
              className="link-btn danger"
              onClick={() => confirm(`Remove ${m.name} from Home Planner? They'll lose access.`) && removeMember(m.email)}
            >
              Remove
            </button>
          )}
        </>
      ) : (
        <span className="meta">{m.role === 'parent' ? 'Parent' : 'Child'}</span>
      )}
    </li>
  );
}

function AddMember() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Role>('child');
  const [error, setError] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError('Enter a name');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError('Enter their Google account email');
    try {
      await saveMember({ name: name.trim(), email: email.trim().toLowerCase(), role, colour: 'gray', notifyEmail: true });
      setName('');
      setEmail('');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <form className="add-member" onSubmit={submit}>
      <input placeholder="Name" value={name} onChange={(e) => (setName(e.target.value), setError(''))} />
      <input
        placeholder="name@gmail.com"
        type="email"
        value={email}
        onChange={(e) => (setEmail(e.target.value), setError(''))}
      />
      <select value={role} onChange={(e) => setRole(e.target.value as Role)} aria-label="Role">
        <option value="child">Child</option>
        <option value="parent">Parent</option>
      </select>
      <button type="submit">Add</button>
      {error && <p className="field-error">{error}</p>}
    </form>
  );
}
