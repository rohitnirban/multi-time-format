import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import St from 'gi://St';
import Clutter from 'gi://Clutter';

import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import {PRESETS, CUSTOM_ID} from './formats.js';

const MODE_CLOCK = 'clock';
const MODE_STOPWATCH = 'stopwatch';

export default class MultiTimeFormatExtension extends Extension {
    enable() {
        this._settings = this.getSettings();

        // The built-in clock lives inside the date menu in the top bar.
        this._dateMenu = Main.panel.statusArea.dateMenu;
        this._clockDisplay = this._dateMenu._clockDisplay;

        // Hide the stock clock label rather than fighting GnomeDesktop.WallClock
        // for control of its text.
        this._origVisible = this._clockDisplay.visible;
        this._clockDisplay.hide();

        // Our own label, dropped in right next to the original. Reactive so it
        // can receive click / long-press gestures.
        this._label = new St.Label({
            yAlign: Clutter.ActorAlign.CENTER,
            style_class: 'clock',
            reactive: true,
            track_hover: true,
        });
        this._clockDisplay.get_parent().insert_child_below(this._label, this._clockDisplay);

        // Notification indicator: app icons followed by the total count, placed
        // just left of the clock. Driven by Main.messageTray's sources.
        this._notifBox = new St.BoxLayout({
            style_class: 'mtf-notif-box',
            yAlign: Clutter.ActorAlign.CENTER,
        });
        this._label.get_parent().insert_child_below(this._notifBox, this._label);

        this._messageTray = Main.messageTray;
        this._messageTray.connectObject(
            'source-added', (_tray, source) => this._onSourceAdded(source),
            'source-removed', () => this._updateNotifications(),
            this);
        for (const source of this._messageTray.getSources())
            this._onSourceAdded(source);
        this._updateNotifications();

        // Gesture detection: a press starts a hold timer. If the timer fires
        // before release it's a long-press; otherwise release is a short click.
        // (Clutter.ClickAction was removed in newer Mutter, so we use raw events.)
        this._longPressed = false;
        this._pressId = this._label.connect('button-press-event', (_a, event) => this._onPress(event));
        this._releaseId = this._label.connect('button-release-event', () => this._onRelease());
        this._leaveId = this._label.connect('leave-event', () => this._cancelPressTimer());

        // Stopwatch state (time tracked in microseconds via the monotonic clock).
        this._mode = MODE_CLOCK;
        this._swRunning = false;
        this._swAccumulated = 0;
        this._swStartedAt = 0;

        // React to preference changes immediately.
        this._settingsChangedId = this._settings.connect('changed', () => this._render());

        // Tick every second for the clock; the stopwatch adds a faster timer
        // only while it is actually running.
        this._render();
        this._startClockTimer();
    }

    disable() {
        this._stopClockTimer();
        this._stopStopwatchTimer();
        this._cancelPressTimer();

        if (this._settingsChangedId) {
            this._settings.disconnect(this._settingsChangedId);
            this._settingsChangedId = null;
        }
        if (this._messageTray) {
            this._messageTray.disconnectObject(this);
            for (const source of this._messageTray.getSources())
                source.disconnectObject(this);
            this._messageTray = null;
        }
        if (this._notifBox) {
            this._notifBox.destroy();
            this._notifBox = null;
        }
        if (this._label) {
            if (this._pressId)
                this._label.disconnect(this._pressId);
            if (this._releaseId)
                this._label.disconnect(this._releaseId);
            if (this._leaveId)
                this._label.disconnect(this._leaveId);
            this._pressId = this._releaseId = this._leaveId = null;
        }
        if (this._label) {
            this._label.destroy();
            this._label = null;
        }
        // Restore the stock clock.
        if (this._clockDisplay && this._origVisible)
            this._clockDisplay.show();

        this._clockDisplay = null;
        this._dateMenu = null;
        this._settings = null;
    }

    // --- Notification indicator -------------------------------------------

    _onSourceAdded(source) {
        // Recompute whenever this source's notification count changes or it dies.
        source.connectObject(
            'notify::count', () => this._updateNotifications(),
            'destroy', () => this._updateNotifications(),
            this);
        this._updateNotifications();
    }

    _updateNotifications() {
        if (!this._notifBox)
            return;
        this._notifBox.destroy_all_children();

        const sources = this._messageTray.getSources();
        let total = 0;
        const active = [];
        for (const s of sources) {
            const count = s.count ?? 0;
            if (count > 0) {
                total += count;
                active.push(s);
            }
        }

        if (total === 0) {
            this._notifBox.hide();
            return;
        }
        this._notifBox.show();

        // App icons first (cap the number so the panel doesn't overflow)...
        const MAX_ICONS = 4;
        for (const s of active.slice(0, MAX_ICONS)) {
            const gicon = s.icon ?? new Gio.ThemedIcon({name: 'dialog-information-symbolic'});
            this._notifBox.add_child(new St.Icon({
                gicon,
                style_class: 'mtf-notif-icon',
                icon_size: 16,
                yAlign: Clutter.ActorAlign.CENTER,
            }));
        }
        // ...then the total count.
        this._notifBox.add_child(new St.Label({
            text: String(total),
            style_class: 'mtf-notif-count',
            yAlign: Clutter.ActorAlign.CENTER,
        }));
    }

    // --- Gesture handlers -------------------------------------------------

    _onPress(event) {
        const button = event.get_button();

        // Right-click opens the preferences page (formats, etc.).
        if (button === Clutter.BUTTON_SECONDARY) {
            this.openPreferences();
            return Clutter.EVENT_STOP;
        }
        // Only the left button drives click / long-press; ignore the rest.
        if (button !== Clutter.BUTTON_PRIMARY)
            return Clutter.EVENT_PROPAGATE;

        this._longPressed = false;
        this._cancelPressTimer();
        // ~500 ms hold counts as a long-press.
        this._pressTimerId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 500, () => {
            this._pressTimerId = null;
            this._longPressed = true;
            this._toggleMode();
            return GLib.SOURCE_REMOVE;
        });
        return Clutter.EVENT_STOP;
    }

    _onRelease() {
        // Released before the hold timer fired → it was a short click.
        if (this._pressTimerId) {
            this._cancelPressTimer();
            if (!this._longPressed)
                this._onClicked();
        }
        this._longPressed = false;
        return Clutter.EVENT_STOP;
    }

    _cancelPressTimer() {
        if (this._pressTimerId) {
            GLib.Source.remove(this._pressTimerId);
            this._pressTimerId = null;
        }
        return Clutter.EVENT_PROPAGATE;
    }

    _onClicked() {
        if (this._mode === MODE_STOPWATCH) {
            // Short click toggles the stopwatch; the calendar stays out of the way.
            if (this._swRunning)
                this._pauseStopwatch();
            else
                this._startStopwatch();
            return;
        }
        // Clock mode: behave like the default clock — open the calendar and
        // notifications popup (that popup *is* the date menu's own menu).
        this._dateMenu?.menu.toggle();
    }

    _toggleMode() {
        if (this._mode === MODE_CLOCK) {
            // Enter a fresh stopwatch, paused at zero.
            this._mode = MODE_STOPWATCH;
            this._swRunning = false;
            this._swAccumulated = 0;
            this._swStartedAt = 0;
            this._stopStopwatchTimer();
        } else {
            // Back to the clock; discard the stopwatch.
            this._mode = MODE_CLOCK;
            this._swRunning = false;
            this._stopStopwatchTimer();
        }
        this._render();
    }

    // --- Stopwatch --------------------------------------------------------

    _startStopwatch() {
        this._swRunning = true;
        this._swStartedAt = GLib.get_monotonic_time();
        this._startStopwatchTimer();
        this._render();
    }

    _pauseStopwatch() {
        this._swAccumulated += GLib.get_monotonic_time() - this._swStartedAt;
        this._swRunning = false;
        this._stopStopwatchTimer();
        this._render();
    }

    _elapsedMicros() {
        let micros = this._swAccumulated;
        if (this._swRunning)
            micros += GLib.get_monotonic_time() - this._swStartedAt;
        return micros;
    }

    _formatStopwatch() {
        const totalMs = Math.floor(this._elapsedMicros() / 1000);
        const tenths = Math.floor((totalMs % 1000) / 100);
        const totalSec = Math.floor(totalMs / 1000);
        const s = totalSec % 60;
        const m = Math.floor(totalSec / 60) % 60;
        const h = Math.floor(totalSec / 3600);
        const pad = (n) => n.toString().padStart(2, '0');
        if (h > 0)
            return `⏱ ${pad(h)}:${pad(m)}:${pad(s)}`;
        return `⏱ ${pad(m)}:${pad(s)}.${tenths}`;
    }

    // --- Timers -----------------------------------------------------------

    _startClockTimer() {
        this._clockTimerId = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, 1, () => {
            if (this._mode === MODE_CLOCK)
                this._render();
            return GLib.SOURCE_CONTINUE;
        });
    }

    _stopClockTimer() {
        if (this._clockTimerId) {
            GLib.Source.remove(this._clockTimerId);
            this._clockTimerId = null;
        }
    }

    _startStopwatchTimer() {
        if (this._swTimerId)
            return;
        // 100 ms so the tenths digit updates smoothly.
        this._swTimerId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 100, () => {
            this._render();
            return GLib.SOURCE_CONTINUE;
        });
    }

    _stopStopwatchTimer() {
        if (this._swTimerId) {
            GLib.Source.remove(this._swTimerId);
            this._swTimerId = null;
        }
    }

    // --- Rendering --------------------------------------------------------

    _currentFormat() {
        const preset = this._settings.get_string('preset');
        if (preset === CUSTOM_ID) {
            const custom = this._settings.get_string('custom-format');
            return custom && custom.length > 0 ? custom : '%H:%M:%S';
        }
        const match = PRESETS.find(p => p.id === preset);
        return match ? match.format : '%H:%M:%S';
    }

    _render() {
        if (!this._label)
            return;

        if (this._mode === MODE_STOPWATCH) {
            // Idle at zero: invite the user to start.
            if (!this._swRunning && this._swAccumulated === 0)
                this._label.set_text('⏱ Start');
            else
                this._label.set_text(this._formatStopwatch());
            return;
        }

        const now = GLib.DateTime.new_now_local();
        this._label.set_text(now.format(this._currentFormat()) ?? '');
    }
}
