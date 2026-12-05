import { Search } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { useFamily } from '../auth';
import { CATEGORIES, type Ticket } from '../types';

export interface FilterState {
  who: string; // 'all' | 'me' | 'none' | email
  category: string; // '' = all
  q: string;
}

export function useFilters(): [FilterState, (patch: Partial<FilterState>) => void] {
  const [params, setParams] = useSearchParams();
  const state = { who: params.get('who') ?? 'all', category: params.get('cat') ?? '', q: params.get('q') ?? '' };
  const update = (patch: Partial<FilterState>) => {
    const next = { ...state, ...patch };
    const p = new URLSearchParams();
    if (next.who !== 'all') p.set('who', next.who);
    if (next.category) p.set('cat', next.category);
    if (next.q) p.set('q', next.q);
    setParams(p, { replace: true });
  };
  return [state, update];
}

export function applyFilters(tickets: Ticket[], f: FilterState, myEmail: string) {
  const q = f.q.trim().toLowerCase();
  return tickets.filter((t) => {
    if (f.who === 'me' && t.assignee !== myEmail) return false;
    if (f.who === 'none' && t.assignee) return false;
    if (!['all', 'me', 'none'].includes(f.who) && t.assignee !== f.who) return false;
    if (f.category && t.category !== f.category) return false;
    if (q && !`${t.key} ${t.title} ${t.description} ${t.lastComment?.text ?? ''}`.toLowerCase().includes(q)) return false;
    return true;
  });
}

export function FilterBar({ value, onChange }: { value: FilterState; onChange: (p: Partial<FilterState>) => void }) {
  const { me, members } = useFamily();
  const chips = [
    { id: 'all', label: 'Everyone' },
    { id: 'me', label: 'Me' },
    ...members.filter((m) => m.email !== me.email).map((m) => ({ id: m.email, label: m.name })),
    { id: 'none', label: 'Unassigned' },
  ];
  return (
    <div className="filters">
      <div className="chips" role="group" aria-label="Assigned to">
        {chips.map((c) => (
          <button
            key={c.id}
            className={value.who === c.id ? 'chip on' : 'chip'}
            aria-pressed={value.who === c.id}
            onClick={() => onChange({ who: c.id })}
          >
            {c.label}
          </button>
        ))}
      </div>
      <div className="filter-row">
        <label className="search">
          <Search size={16} aria-hidden />
          <input
            type="search"
            placeholder="Search tickets"
            value={value.q}
            onChange={(e) => onChange({ q: e.target.value })}
          />
        </label>
        <select aria-label="Category" value={value.category} onChange={(e) => onChange({ category: e.target.value })}>
          <option value="">All categories</option>
          {CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </div>
    </div>
  );
}
