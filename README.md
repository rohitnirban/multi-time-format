# Multi Time Format

A GNOME Shell extension that overrides the top-bar clock with **10+ time formats** — all showing seconds — plus a built-in stopwatch and a live notification indicator.

![GNOME Shell](https://img.shields.io/badge/GNOME%20Shell-45–50-blue)
![License](https://img.shields.io/badge/license-GPL--2.0--or--later-green)

## Features

- **12 built-in formats**, all with seconds (24h, 12h, ISO, weekday + time, full date, timezone, and more).
- **Custom format** field — write your own `strftime`-style string (`%H:%M:%S`, `%A`, `%b`, etc.).
- **Live preview** of every format in the preferences window.
- **Stopwatch** built into the clock — press and hold to switch, click to start/pause.
- **Notification indicator** — shows the app icons and total count of pending notifications, left of the clock.
- Cleanly restores the stock clock when disabled.

## Interactions (on the top-bar clock)

| Gesture | Clock mode | Stopwatch mode |
|---------|------------|----------------|
| **Left click** | Open calendar + notifications (default) | Start ⇄ Pause |
| **Right click** | Open settings | Open settings |
| **Press & hold** (~0.5s) | Switch to stopwatch | Switch back to clock |

## Installation

### From extensions.gnome.org
Search for **"Multi Time Format"** (once approved) and toggle it on.

### Manual
```bash
git clone https://github.com/rohitnirban/multi-time-format.git
cd multi-time-format
glib-compile-schemas schemas/
cp -r . ~/.local/share/gnome-shell/extensions/multi-time-format@rohitnirban.com
# Log out / log back in (Wayland), then:
gnome-extensions enable multi-time-format@rohitnirban.com
```

## Custom format codes

`%H` 24-hour · `%I` 12-hour · `%M` minute · `%S` second · `%p` AM/PM ·
`%a`/`%A` weekday · `%b`/`%B` month · `%d` day · `%m` month-number · `%Y` year · `%Z` timezone

## Development

The extension targets GNOME 45+ (ESM modules). Key files:

- `extension.js` — panel clock, gestures, stopwatch, notification indicator
- `prefs.js` — preferences window (Adwaita)
- `formats.js` — the shared list of presets
- `schemas/` — GSettings schema

## License

[GPL-2.0-or-later](LICENSE) © Rohit Yadav
