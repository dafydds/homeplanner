import { useState } from 'react';
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { useFamily } from '../auth';
import { applyFilters, FilterBar, useFilters } from '../components/Filters';
import { TicketCard } from '../components/TicketCard';
import { updateTicket, useTickets } from '../data';
import { useMediaQuery } from '../hooks';
import { canEdit } from '../permissions';
import { STATUSES, type Status, type Ticket } from '../types';
import { tsDate } from '../util';

const DONE_DAYS = 30;

function Draggable({ ticket, disabled }: { ticket: Ticket; disabled: boolean }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: ticket.id, disabled });
  return (
    <div ref={setNodeRef} {...listeners} {...attributes} className={isDragging ? 'dragging' : undefined}>
      <TicketCard ticket={ticket} />
    </div>
  );
}

function Column({ status, label, tickets, myEditable }: {
  status: Status; label: string; tickets: Ticket[]; myEditable: (t: Ticket) => boolean;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  return (
    <section ref={setNodeRef} className={isOver ? 'column over' : 'column'} aria-label={label}>
      <h2>
        {label} <span className="count">{tickets.length}</span>
      </h2>
      {tickets.map((t) => (
        <Draggable key={t.id} ticket={t} disabled={!myEditable(t)} />
      ))}
      {tickets.length === 0 && <p className="empty">Nothing here</p>}
    </section>
  );
}

export function Board() {
  const { me } = useFamily();
  const { tickets, error } = useTickets();
  const [filters, setFilters] = useFilters();
  const narrow = useMediaQuery('(max-width: 719px)');
  const [tab, setTab] = useState<Status>('todo');
  const [dragId, setDragId] = useState<string | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
  );

  if (error) return <p className="error">Couldn't load tickets: {error}</p>;
  if (!tickets) return <p className="loading">Loading…</p>;

  const cutoff = Date.now() - DONE_DAYS * 86_400_000;
  const visible = applyFilters(tickets, filters, me.email);
  const byStatus = (s: Status) =>
    visible.filter(
      (t) => t.status === s && (s !== 'done' || (tsDate(t.updatedAt)?.getTime() ?? Date.now()) > cutoff),
    );
  const editable = (t: Ticket) => canEdit(t, me);

  const onDragEnd = (e: DragEndEvent) => {
    setDragId(null);
    const t = tickets.find((x) => x.id === e.active.id);
    const to = e.over?.id as Status | undefined;
    if (t && to && to !== t.status) updateTicket(t, { status: to }, me.email);
  };

  return (
    <div className="board-page">
      <FilterBar value={filters} onChange={setFilters} />
      {narrow ? (
        <>
          <div className="tabs" role="tablist">
            {STATUSES.map((s) => (
              <button
                key={s.id}
                role="tab"
                aria-selected={tab === s.id}
                className={tab === s.id ? 'tab on' : 'tab'}
                onClick={() => setTab(s.id)}
              >
                {s.label} <span className="count">{byStatus(s.id).length}</span>
              </button>
            ))}
          </div>
          <div className="column single">
            {byStatus(tab).map((t) => (
              <TicketCard key={t.id} ticket={t} showStatusPicker />
            ))}
            {byStatus(tab).length === 0 && <p className="empty">Nothing here</p>}
          </div>
        </>
      ) : (
        <DndContext
          sensors={sensors}
          onDragStart={(e) => setDragId(String(e.active.id))}
          onDragCancel={() => setDragId(null)}
          onDragEnd={onDragEnd}
        >
          <div className="board">
            {STATUSES.map((s) => (
              <Column key={s.id} status={s.id} label={s.label} tickets={byStatus(s.id)} myEditable={editable} />
            ))}
          </div>
          <DragOverlay>
            {dragId ? <TicketCard ticket={tickets.find((t) => t.id === dragId)!} /> : null}
          </DragOverlay>
        </DndContext>
      )}
      <p className="hint">Done shows the last {DONE_DAYS} days. Older tickets are under All.</p>
    </div>
  );
}
