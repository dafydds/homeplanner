import { useState } from 'react';
import { Globe, Mail, MapPin, Phone, Plus, X } from 'lucide-react';
import type { LinkType, TicketLink } from '../types';
import { defaultLinkLabel, normaliseLink } from '../util';

export const linkIcon: Record<LinkType, typeof Globe> = { web: Globe, maps: MapPin, phone: Phone, email: Mail };

export function LinkList({ links, onRemove }: { links: TicketLink[]; onRemove?: (i: number) => void }) {
  if (!links.length) return null;
  return (
    <ul className="links">
      {links.map((l, i) => {
        const Icon = linkIcon[l.type];
        return (
          <li key={`${l.url}-${i}`}>
            <a href={l.url} target="_blank" rel="noopener noreferrer">
              <Icon size={16} aria-hidden /> {l.label}
            </a>
            {onRemove && (
              <button className="icon-btn" aria-label={`Remove ${l.label}`} onClick={() => onRemove(i)}>
                <X size={16} />
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function AddLink({ onAdd }: { onAdd: (l: TicketLink) => void }) {
  const [url, setUrl] = useState('');
  const [label, setLabel] = useState('');
  const [err, setErr] = useState('');
  const add = () => {
    const n = normaliseLink(url);
    if (!n) {
      setErr('Enter a web address, Google Maps link, phone number or email');
      return;
    }
    onAdd({ ...n, label: label.trim() || defaultLinkLabel(n.url, n.type) });
    setUrl('');
    setLabel('');
    setErr('');
  };
  return (
    <div className="add-link">
      <input
        placeholder="Link, Maps link, phone or email"
        value={url}
        onChange={(e) => {
          setUrl(e.target.value);
          setErr('');
        }}
        onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), add())}
      />
      <input placeholder="Label (optional)" value={label} onChange={(e) => setLabel(e.target.value)} />
      <button type="button" onClick={add}>
        <Plus size={16} aria-hidden /> Add link
      </button>
      {err && <p className="field-error">{err}</p>}
    </div>
  );
}
