import type { Timestamp } from 'firebase/firestore';
import type { LinkType, Ticket } from './types';

const dateFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const shortFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
const timeFmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' });

export function fmtDate(d: Date | null | undefined, short = false) {
  if (!d) return '';
  if (short && d.getFullYear() === new Date().getFullYear()) return shortFmt.format(d);
  return dateFmt.format(d);
}
export function fmtDateTime(d: Date | null | undefined) {
  if (!d) return '';
  return `${dateFmt.format(d)}, ${timeFmt.format(d)}`;
}
export const tsDate = (t: Timestamp | null | undefined) => (t ? t.toDate() : null);
export const isoDate = (s: string | null) => (s ? new Date(`${s}T00:00:00`) : null);

/** yyyy-mm-ddThh:mm in local time, for <input type="datetime-local"> */
export function toLocalInput(d: Date | null) {
  if (!d) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function mapsUrl(address: string) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}

/** Turn whatever someone pastes (URL, phone number, email, Maps link) into a link. */
export function normaliseLink(raw: string): { url: string; type: LinkType } | null {
  const v = raw.trim();
  if (!v) return null;
  if (/^(mailto:)?[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(v)) {
    return { url: v.startsWith('mailto:') ? v : `mailto:${v}`, type: 'email' };
  }
  if (/^(tel:)?\+?[\d\s()-]{7,}$/.test(v)) {
    return { url: v.startsWith('tel:') ? v : `tel:${v.replace(/[\s()-]/g, '')}`, type: 'phone' };
  }
  const url = /^https?:\/\//i.test(v) ? v : `https://${v}`;
  try {
    const u = new URL(url);
    const isMaps =
      u.hostname === 'maps.app.goo.gl' ||
      u.hostname.startsWith('maps.google.') ||
      (/(^|\.)google\.[a-z.]+$/.test(u.hostname) && u.pathname.startsWith('/maps'));
    return { url: u.toString(), type: isMaps ? 'maps' : 'web' };
  } catch {
    return null;
  }
}

export function defaultLinkLabel(url: string, type: LinkType) {
  if (type === 'phone') return url.replace(/^tel:/, '');
  if (type === 'email') return url.replace(/^mailto:/, '');
  if (type === 'maps') return 'Google Maps';
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

export function isOverdue(t: Ticket) {
  if (t.status === 'done' || !t.dueDate) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return isoDate(t.dueDate)! < today;
}
