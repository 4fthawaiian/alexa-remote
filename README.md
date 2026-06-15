# Alexa Remote

Control your Amazon Echo/Alexa devices from the command line — TTS announcements, playback control, volume, voice commands, and more. Powered by [`alexa-remote2`](https://github.com/Apollon77/alexa-remote).

## Features

- **🗣️ Talk to Alexa** — Send any voice command as text (`say`)
- **📢 TTS Announcements** — Speak to a single device or all devices at once
- **🎵 Playback Control** — Play, pause, skip, stop, volume, shuffle, repeat
- **🔇 Do Not Disturb** — Toggle or schedule DND
- **📋 Device Discovery** — List all devices, multi-room groups, and app registrations

## Quick Start

```bash
# Install
npm install alexa-remote2

# Start auth proxy (one-time)
node alexa.js auth

# Browse to http://<your-ip>:3001, sign in with Amazon → done!
```

Then:

```bash
# List your Alexa devices
node alexa.js devices

# Send a voice command
node alexa.js say master "play some music"

# Announce something
node alexa.js announce "Dinner is ready!"

# Control playback
node alexa.js command master play
node alexa.js command master pause
node alexa.js command master volume 30
```

## Authentication

The `auth` command starts a proxy server that mimics the Alexa mobile app login flow:

```bash
node alexa.js auth [bind-ip] [amazon-page] [accept-language]
```

Defaults: `0.0.0.0 amazon.com en-US`

### Examples

```bash
# Default (US Amazon)
node alexa.js auth

# Custom bind IP for VPN/proxy
node alexa.js auth 10.8.0.2

# Australian Amazon
node alexa.js auth 10.8.0.2 amazon.com.au en-US

# UK Amazon
node alexa.js auth 192.168.1.50 amazon.co.uk en-GB
```

Open the shown URL in a browser (on any machine that can reach the server), log in with your Amazon account, complete any 2FA/captcha, and the proxy captures the cookie automatically. Credentials are saved to `credentials.json`.

> **Note:** Credentials expire after ~14 days. Re-run `node alexa.js auth` to refresh.

## Usage

### Devices

```bash
node alexa.js devices
```

Lists every device with its name, serial number, and type. Commands accept either the full serial number or a **partial name match** (e.g., `"kitchen"` matches `"Kitchen Show"`).

### Voice Commands (`say`)

Send Alexa any command you'd normally speak:

```bash
node alexa.js say master "play paradise fm 101.9"
node alexa.js say kitchen "what's the weather"
node alexa.js say master "set volume to 50"
node alexa.js say upstairs "stop"
```

Alexa hears the text as if you spoke it — she'll talk back and execute the action.

### TTS Announcements

```bash
# Single device
node alexa.js speak master "Dinner is ready!"

# All devices
node alexa.js announce "The meeting starts in 5 minutes"
```

### Playback Commands

```bash
node alexa.js command <device> play         # Resume
node alexa.js command <device> pause        # Pause
node alexa.js command <device> next         # Next track
node alexa.js command <device> previous     # Previous track
node alexa.js command <device> deviceStop   # Stop
```

### Volume

```bash
node alexa.js command <device> volume 50    # 0–100
```

### Shuffle / Repeat

```bash
node alexa.js command <device> shuffle true
node alexa.js command <device> repeat false
```

### Do Not Disturb

```bash
node alexa.js command <device> doNotDisturb true    # On
node alexa.js command <device> doNotDisturb false   # Off
node alexa.js command <device> doNotDisturb 3600    # For 1 hour
node alexa.js command <device> doNotDisturb 22:00   # Until 10 PM
```

### Status

```bash
node alexa.js status
```

Shows whether credentials are loaded, last refresh time, and which Amazon page is configured.

## CLI Reference

```
Usage: node alexa.js <command> [args]

Commands:
  auth [ip] [page] [lang]   Authenticate with Amazon (starts proxy)
  status                    Check credentials status
  devices                   List all Alexa devices
  speak <device> <msg>      Send TTS announcement
  say <device> <text>       Send voice command to Alexa
  announce <msg>            TTS to all devices
  command <device> <cmd>    Send playback/volume/dnd command
```

## Requirements

- Node.js 14+
- An Amazon account with Alexa devices registered
- Network access from a browser to the server running auth (for initial setup)

## How It Works

This is a thin CLI wrapper around [`alexa-remote2`](https://github.com/Apollon77/alexa-remote2), a Node.js library that uses the same internal API as the Alexa mobile app. The one-time auth proxy captures session cookies after you log in via a browser, then subsequent commands authenticate using those cookies.

## License

MIT
