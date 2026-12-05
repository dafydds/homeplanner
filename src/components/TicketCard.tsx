import { Bell, CalendarDays, MapPin, MessageSquare } from 'lucide-react';
import { Link } from 'react-router';
import { useFamily } from '../auth';
import { updateTicket } from '../data';
import { canEdit } from '../permissions';
import { STATUSES, type Status, type Ticket } from '../types';
import { fmtDate, isOverdue, isoDate, tsDate } from '../util';
import { Avatar, useName } from './Avatar';

export function TicketCard({ ticket, showStatusPicker }: { ticket: Ticket; showStatusPicker?: boolean }) {
  const { me } = useFamily();
  const name = useName();
  const reminder = tsDate(ticket.reminderAt);
  const overdue = isOverdue(ticket);
  const editable = canEdit(ticket, me);

  return (
    <div className={`card prio-${ticket.priority}`}>
      <Link to={`/t/${ticket.id}`} className="card-link" draggable={false}>
        <div className="card-top">
          <span className="meta">
            {ticket.key} · {ticket.category}
          </span>
          <Avatar email={ticket.assignee} />
        </div>
        <div className="card-title">{ticket.title}</div>
        {ticket.lastComment && (
          <div className="card-comment">
            <MessageSquare size={12} aria-hidden /> “{ticket.lastComment.text}” · {name(ticket.lastComment.author)},{' '}
            {fmtDate(tsDate(ticket.lastComment.at), true)}
          </div>
        )}
        <div className="card-badges">
          {ticket.dueDate && (
            <span className={overdue ? 'badge danger' : 'badge'}>
              <CalendarDays size={12} aria-hidden /> {overdue ? 'Overdue ' : 'Due '}
              {fmtDate(isoDate(ticket.dueDate), true)}
            </span>
          )}
          {reminder && ticket.status !== 'done' && (
            <span className="badge warning">
              <Bell size={12} aria-hidden /> {fmtDate(reminder, true)}
            </span>
          )}
          {ticket.location && (
            <span className="badge">
              <MapPin size={12} aria-hidden /> Map
            </span>
          )}
        </div>
      </Link>
      {showStatusPicker && editable && (
        <select
          className="card-status"
          aria-label="Move to"
          value={ticket.status}
          onChange={(e) => updateTicket(ticket, { status: e.target.value as Status }, me.email)}
        >
          {STATUSES.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}
