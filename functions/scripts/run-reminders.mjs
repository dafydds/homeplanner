// Run the reminder job once against the local emulator (the scheduler doesn't run locally).
//   node scripts/run-reminders.mjs [ISO time to pretend it is]
process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8080';
process.env.GCLOUD_PROJECT ??= 'demo-homeplanner';
process.env.FUNCTIONS_EMULATOR = 'true';
const { Timestamp } = await import('firebase-admin/firestore');
const { runDueReminders } = await import('../lib/index.js');
const now = process.argv[2] ? Timestamp.fromDate(new Date(process.argv[2])) : Timestamp.now();
console.log(`Reminders sent: ${await runDueReminders(now)}`);
process.exit(0);
