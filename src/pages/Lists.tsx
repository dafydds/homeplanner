import { useFamily } from '../auth';
import { applyFilters, FilterBar, useFilters } from '../components/Filters';
import { TicketCard } from '../components/TicketCard';
import { useTickets } from '../data';
import { STATUSES, type Ticket } from '../types';
import { isoDate, tsDate } from '../util';

type Mode = 'mine' | 'upcoming' | 'all';

const nextDate = (t: Ticket) => {
  const dates = [isoDate(t.dueDate), tsDate(t.reminderAt)].filter(Boolean) as Date[];
  return dates.length ? Math.min(...dates.map((d) => d.getTime())) : Infinity;
};

export function Lists({ mode }: { mode: Mode }) {
  const { me } = useFamily();
  const { tickets, error } = useTickets();
  const [filters, setFilters] = useFilters();
  if (error) return <p className="error">Couldn't load tickets: {error}</p>;
  if (!tickets) return <p className="loading">Loading…</p>;

  if (mode === 'mine') {
    const mine = tickets.filter((t) => t.assignee === me.email && t.status !== 'done');
    return (
      <div className="list-page">
        <h1>Your tasks</h1>
        {mine.length === 0 && <p className="empty">Nothing assigned to you. Nice.</p>}
        {STATUSES.filter((s) => s.id !== 'done').map((s) => {
          const group = mine.filter((t) => t.status === s.id);
          return group.length ? (
            <section key={s.id}>
              <h2>
                {s.label} <span className="count">{group.length}</span>
              </h2>
              {group.map((t) => (
                <TicketCard key={t.id} ticket={t} showStatusPicker />
              ))}
            </section>
          ) : null;
        })}
      </div>
    );
  }

  if (mode === 'upcoming') {
    const list = applyFilters(tickets, filters, me.email)
      .filter((t) => t.status !== 'done' && nextDate(t) !== Infinity)
      .sort((a, b) => nextDate(a) - nextDate(b));
    return (
      <div className="list-page">
        <h1>Upcoming</h1>
        <FilterBar value={filters} onChange={setFilters} />
        {list.length === 0 && <p className="empty">No due dates or reminders set.</p>}
        {list.map((t) => (
          <TicketCard key={t.id} ticket={t} showStatusPicker />
        ))}
      </div>
    );
  }

  const list = applyFilters(tickets, filters, me.email);
  return (
    <div className="list-page">
      <h1>All tickets</h1>
      <FilterBar value={filters} onChange={setFilters} />
      {list.length === 0 && <p className="empty">No tickets match.</p>}
      {list.map((t) => (
        <TicketCard key={t.id} ticket={t} showStatusPicker />
      ))}
    </div>
  );
}
