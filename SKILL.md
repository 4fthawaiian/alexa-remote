---
name: alexa-remote
description: Control Amazon Alexa devices from the terminal — send TTS announcements, list devices, control volume/playback, and manage notifications via alexa-remote2. Requires one-time Amazon login via browser proxy.
---

# Alexa Remote

Control your Amazon Echo/Alexa devices directly from the command line using `alexa-remote2`.

## Setup (One Time)

The helper script is at `alexa.js` in this skill directory. First, authenticate with Amazon:

```bash
cd ~/.agents/skills/alexa-remote
node alexa.js auth [bind-ip] [page] [lang]
```

This starts a proxy server. By default it listens on `0.0.0.0:3001` with `amazon.com` and `en-US`. Pass options to customize:

```bash
# e.g. bind to your VPN IP, US English
node alexa.js auth 10.8.0.2 amazon.com en-US

# e.g. UK Amazon
node alexa.js auth 192.168.1.50 amazon.co.uk en-GB
```

Open the shown URL in a browser on another machine, log into your Amazon account (complete any 2FA/captcha if prompted), and the proxy will capture the cookie automatically. Credentials are saved to `credentials.json`.

## Usage

### List Devices
```bash
cd ~/.agents/skills/alexa-remote
node alexa.js devices
```
This prints each device's name and serial number. Use the serial (or a partial name match) for other commands.

### Send TTS (Text-to-Speech) to a Device
```bash
node alexa.js speak <serial-or-name> "Your message here"
```
Example: `node alexa.js speak "G1224K..." "Dinner is ready!"`
You can use a partial name instead of the full serial: `node alexa.js speak "kitchen" "Hello from pi!"`

### Tell Alexa to Do Something (Voice Command)
```bash
node alexa.js say <serial-or-name> "what you'd tell Alexa"
```
Example: `node alexa.js say "master" "play paradise fm 101.9"`
Example: `node alexa.js say "kitchen" "what's the weather"`
This sends a text command that Alexa speaks and executes — like talking to the device.
It also supports partial name matching.

### Announce to All Devices
```bash
node alexa.js announce "Attention everyone! The meeting starts in 5 minutes."
```

### Control Playback
```bash
node alexa.js command <serial> play
node alexa.js command <serial> pause
node alexa.js command <serial> next
node alexa.js command <serial> previous
node alexa.js command <serial> deviceStop
```

### Set Volume
```bash
node alexa.js command <serial> volume 50
```

### Toggle Shuffle/Repeat
```bash
node alexa.js command <serial> shuffle true
node alexa.js command <serial> repeat false
```

### Do Not Disturb
```bash
node alexa.js command <serial> doNotDisturb true     # Enable
node alexa.js command <serial> doNotDisturb false    # Disable
node alexa.js command <serial> doNotDisturb 3600     # For 1 hour
node alexa.js command <serial> doNotDisturb 22:00    # Until 10 PM
```

### Check Status
```bash
node alexa.js status
```

## Notes

- Credentials expire after ~14 days. Re-run `node alexa.js auth` to refresh.
- The proxy server approach mimics the Alexa mobile app login flow.
- If you get "device not found", run `node alexa.js devices` to list your devices.
- The `speak` command supports partial name matching (e.g., "kitchen" matches "Kitchen Echo").
