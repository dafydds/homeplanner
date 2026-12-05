import { STATUS_LABEL, type Member, type Ticket } from './types.js';

export interface Email {
  subject: string;
  text: string;
  html: string;
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function fmtWhen(d: Date, timeZone: string) {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone, weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  }).format(d);
}

interface Ctx {
  appUrl: string;
  timeZone: string;
  name: (email: string | null) => string;
}

export function nameLookup(members: Map<string, Member>) {
  return (email: string | null) => (email ? (members.get(email)?.name ?? email) : 'Nobody');
}

function layout(ctx: Ctx, t: Ticket, intro: string, extraHtml = '', extraText = '') {
  const url = `${ctx.appUrl.replace(/\/$/, '')}/t/${t.id}`;
  const rows: [string, string][] = [
    ['Status', STATUS_LABEL[t.status]],
    ['Assigned to', ctx.name(t.assignee)],
  ];
  if (t.dueDate) rows.push(['Due', t.dueDate.split('-').reverse().join('/')]);
  if (t.reminderAt) rows.push(['Reminder', fmtWhen(t.reminderAt.toDate(), ctx.timeZone)]);
  if (t.location) rows.push(['Address', t.location.address]);
  if (t.lastComment) rows.push(['Last comment', `${t.lastComment.text} (${ctx.name(t.lastComment.author)})`]);

  const html = `<div style="font-family:system-ui,-apple-system,Roboto,sans-serif;max-width:560px;color:#1f1e1b">
<p style="margin:0 0 12px">${esc(intro)}</p>
${extraHtml}
<div style="border:1px solid #ddd;border-radius:10px;padding:14px 16px;margin:12px 0">
<div style="font-size:12px;color:#888">${esc(t.key)} · ${esc(t.category)}</div>
<div style="font-size:18px;font-weight:600;margin:4px 0 10px">${esc(t.title)}</div>
<table style="font-size:14px;border-collapse:collapse">${rows
    .map(([k, v]) => `<tr><td style="color:#666;padding:2px 12px 2px 0;vertical-align:top">${esc(k)}</td><td>${esc(v)}</td></tr>`)
    .join('')}</table>
</div>
<a href="${esc(url)}" style="display:inline-block;background:#0f6e56;color:#fff;text-decoration:none;padding:10px 18px;border-radius:8px">Open ${esc(t.key)}</a>
<p style="font-size:12px;color:#888;margin-top:20px">Home Planner · you can turn these emails off in Settings.</p>
</div>`;
  const text = [intro, ...(extraText ? [extraText] : []), '', `${t.key}: ${t.title}`, ...rows.map(([k, v]) => `${k}: ${v}`), '', url].join('\n');
  return { html, text };
}

export function assignedEmail(ctx: Ctx, t: Ticket): Email {
  const by = ctx.name(t.updatedBy ?? t.createdBy);
  return { subject: `${by} assigned you ${t.key}: ${t.title}`, ...layout(ctx, t, `${by} assigned you a job.`) };
}

export function commentEmail(ctx: Ctx, t: Ticket, author: string, text: string): Email {
  const who = ctx.name(author);
  const quote = `<blockquote style="margin:0;padding:8px 12px;border-left:3px solid #0f6e56;background:#f6f5f1;white-space:pre-wrap">${esc(text)}</blockquote>`;
  return {
    subject: `${who} commented on ${t.key}: ${t.title}`,
    ...layout(ctx, t, `${who} commented:`, quote, `"${text}"`),
  };
}

export function reminderEmail(ctx: Ctx, t: Ticket): Email {
  return { subject: `Reminder: ${t.key} ${t.title}`, ...layout(ctx, t, `Reminder for ${t.key}.`) };
}
