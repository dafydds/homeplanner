import { defineSecret, defineString } from 'firebase-functions/params';

export const APP_URL = defineString('APP_URL', { default: 'http://localhost:5173' });
export const TIME_ZONE = defineString('TIME_ZONE', { default: 'Europe/London' });
export const GMAIL_USER = defineString('GMAIL_USER', { default: '' });
export const CALENDAR_ID = defineString('CALENDAR_ID', { default: '' });
export const GMAIL_APP_PASSWORD = defineSecret('GMAIL_APP_PASSWORD');

export const isEmulator = process.env.FUNCTIONS_EMULATOR === 'true';

/** Param values, falling back to defaults when read outside the Functions runtime. */
export const appUrl = () => APP_URL.value() || 'http://localhost:5173';
export const timeZone = () => TIME_ZONE.value() || 'Europe/London';
