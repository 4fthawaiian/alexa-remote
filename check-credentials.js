#!/usr/bin/env node
/**
 * Check Alexa credentials expiry and send push notification via ntfy.sh
 * if they're about to expire.
 *
 * Run daily via cron: 0 9 * * * node /path/to/check-alexa-cred.js
 */

const fs = require('fs');
const path = require('path');

const CRED_PATH = path.join(process.env.HOME, '.agents/skills/alexa-remote/credentials.json');
const NTFY_SCRIPT = path.join(process.env.HOME, '.agents/skills/ntfy-reminder/ntfy.js');

try {
    if (!fs.existsSync(CRED_PATH)) {
        console.log('No credentials file found.');
        process.exit(1);
    }

    const creds = JSON.parse(fs.readFileSync(CRED_PATH, 'utf-8'));
    if (!creds.updatedAt) {
        console.log('No updatedAt in credentials.');
        process.exit(1);
    }

    const updated = new Date(creds.updatedAt).getTime();
    const daysLeft = (updated + 14 * 86400000 - Date.now()) / 86400000;

    console.log(`Credentials: ${daysLeft.toFixed(1)} days until expiry.`);

    if (daysLeft < 0) {
        // Already expired
        const { execSync } = require('child_process');
        execSync(`node "${NTFY_SCRIPT}" "bot_reminders_bem" "⚠️ Alexa Credentials Expired" "Your Alexa credentials have expired! Run: alexa-remote auth" --priority 5 --tags error,urgent`, { stdio: 'inherit' });
    } else if (daysLeft < 3) {
        const { execSync } = require('child_process');
        execSync(`node "${NTFY_SCRIPT}" "bot_reminders_bem" "⚠️ Alexa Credentials Expiring Soon" "Your Alexa credentials expire in ${Math.ceil(daysLeft)} days. Re-run: alexa-remote auth" --priority 4 --tags warning`, { stdio: 'inherit' });
    }
} catch (e) {
    console.error('Credential check failed:', e.message);
    process.exit(1);
}
