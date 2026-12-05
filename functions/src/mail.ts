import nodemailer, { type Transporter } from 'nodemailer';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { GMAIL_APP_PASSWORD, GMAIL_USER, isEmulator } from './config.js';
import type { Email } from './templates.js';

let transport: Transporter | null = null;

function password() {
  try {
    return GMAIL_APP_PASSWORD.value();
  } catch {
    return '';
  }
}

/**
 * Sends through the family Gmail account. Without credentials (e.g. locally) the
 * email is logged instead, and in the emulator it's also saved to /devOutbox so
 * you can read it in the emulator UI.
 */
export async function sendMail(to: string[], email: Email) {
  if (!to.length) return;
  const user = GMAIL_USER.value();
  const pass = password();

  if (isEmulator) {
    await getFirestore().collection('devOutbox').add({ to, ...email, at: FieldValue.serverTimestamp() });
  }
  if (!user || !pass) {
    logger.info('Email not sent (no Gmail credentials configured)', { to, subject: email.subject });
    return;
  }
  transport ??= nodemailer.createTransport({ service: 'gmail', auth: { user, pass } });
  await transport.sendMail({ from: `"Home Planner" <${user}>`, to, ...email });
  logger.info('Email sent', { to, subject: email.subject });
}
