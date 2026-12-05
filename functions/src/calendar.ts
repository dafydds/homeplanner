import { auth, calendar, type calendar_v3 } from '@googleapis/calendar';
import { logger } from 'firebase-functions';
import { CALENDAR_ID, timeZone } from './config.js';
import { STATUS_LABEL, type Ticket } from './types.js';

let client: calendar_v3.Calendar | null = null;
function cal() {
  client ??= calendar({
    version: 'v3',
    auth: new auth.GoogleAuth({ scopes: ['https://www.googleapis.com/auth/calendar.events'] }),
  });
  return client;
}

/** Calendar event IDs must be base32hex (0-9, a-v), so hex-encode the ticket ID to get a stable ID. */
export const eventId = (ticketId: string) => `hp${Buffer.from(ticketId, 'utf8').toString('hex')}`;

const status = (e: unknown) => (e as { code?: number; status?: number }).code ?? (e as { status?: number }).status;

export function buildEvent(t: Ticket, assigneeName: string, appUrl: string, timeZone: string): calendar_v3.Schema$Event {
  const start = t.reminderAt!.toDate();
  const end = new Date(start.getTime() + 30 * 60_000);
  const url = `${appUrl.replace(/\/$/, '')}/t/${t.id}`;
  return {
    id: eventId(t.id),
    status: 'confirmed',
    summary: `${t.title} (${assigneeName})`,
    description: [
      `${t.key} · ${STATUS_LABEL[t.status]} · assigned to ${assigneeName}`,
      t.lastComment ? `Last comment: ${t.lastComment.text}` : '',
      t.description,
      url,
    ]
      .filter(Boolean)
      .join('\n\n'),
    location: t.location?.address,
    start: { dateTime: start.toISOString(), timeZone },
    end: { dateTime: end.toISOString(), timeZone },
    source: { title: `Home Planner ${t.key}`, url },
    reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 0 }] },
    extendedProperties: { private: { ticketId: t.id } },
  };
}

export async function upsertEvent(t: Ticket, assigneeName: string, appUrl: string) {
  const calendarId = CALENDAR_ID.value();
  if (!calendarId) return logger.debug('Calendar sync skipped (CALENDAR_ID not set)', { ticket: t.key });
  const requestBody = buildEvent(t, assigneeName, appUrl, timeZone());
  try {
    // update also revives an event that was previously cancelled (deleted IDs can't be re-inserted)
    await cal().events.update({ calendarId, eventId: requestBody.id!, requestBody });
  } catch (e) {
    if (status(e) !== 404) throw e;
    await cal().events.insert({ calendarId, requestBody });
  }
  logger.info('Calendar event saved', { ticket: t.key });
}

export async function deleteEvent(ticketId: string) {
  const calendarId = CALENDAR_ID.value();
  if (!calendarId) return;
  try {
    await cal().events.delete({ calendarId, eventId: eventId(ticketId) });
    logger.info('Calendar event deleted', { ticketId });
  } catch (e) {
    if (![404, 410].includes(status(e) ?? 0)) throw e;
  }
}
