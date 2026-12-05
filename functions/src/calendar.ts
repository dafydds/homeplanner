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

/** HTTP status from a googleapis (gaxios) error; `code` can be a string, so check every place it may be. */
export function httpStatus(e: unknown): number | undefined {
  const err = e as { status?: unknown; code?: unknown; response?: { status?: unknown } };
  for (const v of [err.response?.status, err.status, err.code]) {
    const n = Number(v);
    if (Number.isInteger(n) && n >= 100 && n < 600) return n;
  }
  return undefined;
}
const status = httpStatus;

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
    if (status(e) !== 404) throw new Error(`Calendar update failed (${status(e)}): ${(e as Error).message}`);
    try {
      await cal().events.insert({ calendarId, requestBody });
    } catch (e2) {
      const hint =
        status(e2) === 404
          ? ' Check the calendar is shared with the Cloud Functions service account ("Make changes to events") and CALENDAR_ID is right.'
          : '';
      throw new Error(`Calendar insert failed (${status(e2)}): ${(e2 as Error).message}.${hint}`);
    }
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
