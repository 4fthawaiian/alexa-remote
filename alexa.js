#!/usr/bin/env node
/**
 * alexa-remote2 CLI helper for pi skill
 * Controls Amazon Alexa devices from the command line.
 *
 * Usage:
 *   node alexa.js auth                   # First-time auth (starts proxy)
 *   node alexa.js devices                # List all devices
 *   node alexa.js speak <serial> <msg>   # Send TTS to a specific device
 *   node alexa.js announce <msg>         # Send TTS to all devices
 *   node alexa.js command <serial> <cmd> [val]  # Send command (volume, play, pause, etc.)
 *   node alexa.js status                 # Check credentials status
 */

const Alexa = require('alexa-remote2');
const path = require('path');
const fs = require('fs');

const CREDENTIALS_PATH = path.join(__dirname, 'credentials.json');

function loadCredentials() {
    try {
        if (fs.existsSync(CREDENTIALS_PATH)) {
            return JSON.parse(fs.readFileSync(CREDENTIALS_PATH, 'utf-8'));
        }
    } catch (e) {
        console.error('Error loading credentials:', e.message);
    }
    return null;
}

function saveCredentials(data) {
    const dir = path.dirname(CREDENTIALS_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(CREDENTIALS_PATH, JSON.stringify(data, null, 2), 'utf-8');
    console.log('Credentials saved to', CREDENTIALS_PATH);
}

// --- Commands ---

async function cmdAuth(bindIp, amazonPage, acceptLanguage) {
    const alexa = new Alexa();
    const host = bindIp || '0.0.0.0';
    const page = amazonPage || 'amazon.com';
    const lang = acceptLanguage || 'en-US';
    console.log('\n🔐 Alexa Authentication');
    console.log('======================');
    if (host === '0.0.0.0') {
        console.log('Proxy listening on all interfaces (0.0.0.0:3001)');
        console.log('Open http://<YOUR_SERVER_IP>:3001 in your browser');
    } else {
        console.log(`Open http://${host}:3001 in your browser`);
    }
    console.log(`Amazon: ${page}  |  Language: ${lang}`);
    console.log('2. Log in with your Amazon account');
    console.log('3. Complete any 2FA/captcha if prompted');
    console.log('4. After login, the proxy will capture the cookie\n');

    return new Promise((resolve, reject) => {
        alexa.on('cookie', (cookie, csrf, macDms) => {
            const credentialData = {
                cookie: cookie,
                csrf: csrf,
                macDms: macDms,
                cookieData: alexa.cookieData,  // includes formerRegistrationData
                amazonPage: page,
                updatedAt: new Date().toISOString()
            };
            saveCredentials(credentialData);
            console.log('✅ Authentication successful!');
            resolve();
        });

        alexa.init({
            proxyOnly: true,
            proxyOwnIp: host,
            proxyPort: 3001,
            amazonPage: page,
            acceptLanguage: lang,
            amazonPageProxyLanguage: 'en_US',
            proxyLogLevel: 'info',
            logger: console.log,
        }, (err) => {
            if (err && !err.message?.includes('Please open')) {
                console.error('❌ Auth failed:', err.message || err);
                reject(err);
            }
            // "Please open..." message is expected — proxy is running, waiting for login
        });
    });
}

async function cmdStatus() {
    const creds = loadCredentials();
    if (!creds) {
        console.log('❌ No credentials found. Run: node alexa.js auth');
        return;
    }
    console.log('✅ Credentials found');
    console.log('   Cookie:', creds.cookie ? creds.cookie.substring(0, 40) + '...' : 'N/A');
    console.log('   CSRF:', creds.csrf || 'N/A');
    console.log('   Amazon page:', creds.amazonPage || 'unknown');
    console.log('   Last updated:', creds.updatedAt || 'unknown');
    console.log('   Has cookieData:', !!creds.cookieData);
    console.log('\nTo reconnect or refresh credentials, run: node alexa.js auth');
}

async function withAlexa(action) {
    const creds = loadCredentials();
    if (!creds) {
        console.error('❌ No credentials found. Run: node alexa.js auth');
        process.exit(1);
    }

    const alexa = new Alexa();

    return new Promise((resolve, reject) => {
        const cookieConfig = creds.cookieData || creds.cookie || {};
        const amazonPage = creds.amazonPage || 'amazon.com';

        alexa.init({
            cookie: cookieConfig,
            cookieRefreshInterval: 0,
            logger: null,
            amazonPage: amazonPage,
            alexaServiceHost: `alexa.${amazonPage}`,
        }, async (err) => {
            if (err) {
                console.error('❌ Init failed:', err.message || err);
                reject(err);
                return;
            }
            try {
                await action(alexa);
                resolve();
            } catch (e) {
                console.error('❌ Action failed:', e.message || e);
                reject(e);
            }
        });
    });
}

async function cmdDevices() {
    await withAlexa(async (alexa) => {
        const serialNumbers = Object.keys(alexa.serialNumbers);
        if (serialNumbers.length === 0) {
            console.log('No Alexa devices found.');
            return;
        }
        console.log(`\n📋 Alexa Devices (${serialNumbers.length} found):`);
        console.log('====================================');
        for (const serial of serialNumbers) {
            const device = alexa.find(serial);
            const name = device ? (device.accountName || device._name || 'Unknown') : serial;
            const desc = device ? (device.deviceType || device.deviceTypeFriendlyName || '') : '';
            console.log(`  📍 ${name}`);
            console.log(`     Serial: ${serial}`);
            if (desc) console.log(`     Type:   ${desc}`);
            console.log('');
        }
    });
}

async function cmdSpeak(serial, message) {
    if (!serial) throw new Error('Device serial is required');
    if (!message) throw new Error('Message is required');

    await withAlexa(async (alexa) => {
        // First verify the device exists
        const device = alexa.find(serial);
        if (!device) {
            // Maybe it's a name? Try to find by name
            const devices = Object.keys(alexa.serialNumbers);
            let found = false;
            for (const s of devices) {
                const d = alexa.find(s);
                const name = d ? (d.accountName || d._name || '') : '';
                if (name.toLowerCase().includes(serial.toLowerCase())) {
                    console.log(`  Found device "${name}" by partial name match`);
                    alexa.sendSequenceCommand(s, 'speak', message, (err) => {
                        if (err) throw err;
                        console.log(`✅ "${message}" sent to "${name}"`);
                    });
                    found = true;
                    break;
                }
            }
            if (!found) {
                console.error(`❌ Device not found: ${serial}`);
                console.log('Available devices:');
                for (const s of devices) {
                    const d = alexa.find(s);
                    const name = d ? (d.accountName || d._name || s) : s;
                    console.log(`  ${name} (${s})`);
                }
            }
            return;
        }
        const name = device.accountName || device._name || serial;
        alexa.sendSequenceCommand(serial, 'speak', message, (err) => {
            if (err) {
                console.error(`❌ Failed to send message:`, err.message || err);
                return;
            }
            console.log(`✅ "${message}" sent to "${name}"`);
        });
    });
}

async function cmdAnnounce(message) {
    if (!message) throw new Error('Message is required');

    await withAlexa(async (alexa) => {
        const serialNumbers = Object.keys(alexa.serialNumbers);
        if (serialNumbers.length === 0) {
            console.log('No Alexa devices found.');
            return;
        }
        console.log(`📢 Announcing to ${serialNumbers.length} device(s)...`);
        let completed = 0;
        let errors = 0;

        for (const serial of serialNumbers) {
            const device = alexa.find(serial);
            const name = device ? (device.accountName || device._name || serial) : serial;

            alexa.sendSequenceCommand(serial, 'speak', message, (err) => {
                if (err) {
                    console.error(`  ❌ ${name}: ${err.message || err}`);
                    errors++;
                } else {
                    console.log(`  ✅ ${name}`);
                }
                completed++;
                if (completed === serialNumbers.length) {
                    console.log(`\n✅ Announcement complete. ${serialNumbers.length - errors}/${serialNumbers.length} succeeded.`);
                }
            });
        }
    });
}

async function cmdSay(serial, text) {
    if (!serial) throw new Error('Device serial/name is required');
    if (!text) throw new Error('Text is required');

    await withAlexa(async (alexa) => {
        const device = alexa.find(serial);
        if (!device) {
            // Try partial name match
            const devices = Object.keys(alexa.serialNumbers);
            let found = false;
            for (const s of devices) {
                const d = alexa.find(s);
                const name = d ? (d.accountName || d._name || '') : '';
                if (name.toLowerCase().includes(serial.toLowerCase())) {
                    console.log(`  Found device "${name}" by partial name match`);
                    alexa.sendSequenceCommand(s, 'textCommand', text.toLowerCase(), (err) => {
                        if (err) console.error('❌ Failed:', err.message || err);
                        else console.log(`✅ Alexa told on "${name}": "${text}"`);
                    });
                    found = true;
                    break;
                }
            }
            if (!found) {
                console.error('❌ Device not found:', serial);
            }
            return;
        }
        const name = device.accountName || device._name || serial;
        alexa.sendSequenceCommand(serial, 'textCommand', text.toLowerCase(), (err) => {
            if (err) console.error('❌ Failed:', err.message || err);
            else console.log(`✅ Alexa told on "${name}": "${text}"`);
        });
    });
}

async function cmdCommand(serial, command, value) {
    if (!serial) throw new Error('Device serial is required');
    if (!command) throw new Error('Command is required');

    const validCommands = [
        'volume',        // 0-100
        'play',          // no value
        'pause',         // no value
        'next',          // no value
        'previous',      // no value
        'shuffle',       // true/false
        'repeat',        // true/false
        'doNotDisturb',  // true/false or seconds or "HH:MM"
        'deviceStop',    // no value
        'textCommand',   // send text command (Alexa speaks it)
    ];

    if (!validCommands.includes(command)) {
        console.error(`❌ Unknown command: ${command}`);
        console.log('Valid commands:', validCommands.join(', '));
        return;
    }

    await withAlexa(async (alexa) => {
        const device = alexa.find(serial);
        if (!device) {
            console.error(`❌ Device not found: ${serial}`);
            return;
        }
        const name = device.accountName || device._name || serial;

        if (command === 'volume' && value !== undefined) {
            alexa.sendCommand(serial, 'volume', parseInt(value), (err) => {
                if (err) console.error(`❌ Volume failed:`, err.message || err);
                else console.log(`✅ Volume set to ${value} on "${name}"`);
            });
        } else if (['play', 'pause', 'next', 'previous', 'deviceStop', 'textCommand'].includes(command)) {
            alexa.sendSequenceCommand(serial, command, value || '', (err) => {
                if (err) console.error(`❌ ${command} failed:`, err.message || err);
                else console.log(`✅ ${command} sent to "${name}"`);
            });
        } else if (['shuffle', 'repeat', 'doNotDisturb'].includes(command)) {
            alexa.sendSequenceCommand(serial, command, value || '', (err) => {
                if (err) console.error(`❌ ${command} failed:`, err.message || err);
                else console.log(`✅ ${command} ${value || ''} sent to "${name}"`);
            });
        } else {
            alexa.sendCommand(serial, command, value, (err) => {
                if (err) console.error(`❌ Command failed:`, err.message || err);
                else console.log(`✅ ${command} sent to "${name}"`);
            });
        }
    });
}

// --- Main ---

async function main() {
    const args = process.argv.slice(2);
    const cmd = args[0];

    if (!cmd || cmd === 'help' || cmd === '--help' || cmd === '-h') {
        console.log(`
🧞 Alexa Remote — Pi Skill
===========================
Usage:
  node alexa.js auth [bind-ip] [page] [lang]  First-time auth (default: 0.0.0.0 amazon.com en-US)
  node alexa.js status                     Check credentials
  node alexa.js devices                    List Alexa devices
  node alexa.js speak <serial|name> <msg>  Send TTS to device
  node alexa.js say <serial|name> <text>   Tell Alexa to do/say something
  node alexa.js announce <msg>             TTS to all devices
  node alexa.js command <serial> <cmd> [val]  Send command

Commands for 'command':
  volume <0-100>       Set volume
  play                 Resume playback
  pause                Pause playback
  next                 Next track
  previous             Previous track
  shuffle <true/false> Toggle shuffle
  repeat <true/false>  Toggle repeat
  deviceStop           Stop playback
  doNotDisturb <val>   true/false, seconds, or HH:MM
  textCommand <text>   Tell Alexa to do/say something
`);
        return;
    }

    try {
        switch (cmd) {
            case 'auth':
                await cmdAuth(args[1], args[2], args[3]);
                break;
            case 'status':
                await cmdStatus();
                break;
            case 'devices':
                await cmdDevices();
                break;
            case 'say':
                await cmdSay(args[1], args.slice(2).join(' '));
                break;
            case 'speak':
                await cmdSpeak(args[1], args.slice(2).join(' '));
                break;
            case 'announce':
                await cmdAnnounce(args.slice(1).join(' '));
                break;
            case 'command':
                // For textCommand, pass all remaining args as the text value
                if (args[2] === 'textCommand') {
                    const text = args.slice(3).join(' ');
                    await cmdCommand(args[1], args[2], text);
                } else {
                    await cmdCommand(args[1], args[2], args[3]);
                }
                break;
            default:
                console.error(`Unknown command: ${cmd}`);
                process.exit(1);
        }
    } catch (e) {
        console.error('Error:', e.message || e);
        process.exit(1);
    }
}

main();
