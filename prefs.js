import Adw from 'gi://Adw';
import Gtk from 'gi://Gtk';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';

import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

import {PRESETS, CUSTOM_ID} from './formats.js';

export default class MultiTimeFormatPrefs extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();

        const page = new Adw.PreferencesPage({
            title: 'Format',
            icon_name: 'preferences-system-time-symbolic',
        });
        const group = new Adw.PreferencesGroup({
            title: 'Clock format',
            description: 'Choose a preset or write a custom format. All presets include seconds.',
        });
        page.add(group);

        // Build the dropdown: every preset rendered with a live sample, plus Custom.
        const now = GLib.DateTime.new_now_local();
        const ids = [...PRESETS.map(p => p.id), CUSTOM_ID];
        const labels = [
            ...PRESETS.map(p => `${p.label}   —   ${now.format(p.format)}`),
            'Custom format…',
        ];

        const model = new Gtk.StringList();
        labels.forEach(l => model.append(l));

        const presetRow = new Adw.ComboRow({
            title: 'Preset',
            model,
            selected: Math.max(0, ids.indexOf(settings.get_string('preset'))),
        });
        group.add(presetRow);

        // Custom format entry, only relevant when "Custom" is picked.
        const customRow = new Adw.EntryRow({
            title: 'Custom format string',
            text: settings.get_string('custom-format'),
        });
        group.add(customRow);

        // A live preview of whatever is currently selected.
        const previewRow = new Adw.ActionRow({title: 'Preview'});
        const previewLabel = new Gtk.Label({
            label: '',
            css_classes: ['title-2'],
            xalign: 1,
        });
        previewRow.add_suffix(previewLabel);
        group.add(previewRow);

        const helpGroup = new Adw.PreferencesGroup({
            title: 'Custom format codes',
            description:
                '%H 24-hour · %I 12-hour · %M minute · %S second · %p AM/PM · ' +
                '%a/%A weekday · %b/%B month · %d day · %m month-num · %Y year · %Z timezone',
        });
        page.add(helpGroup);

        const refreshPreview = () => {
            const id = ids[presetRow.selected];
            const fmt = id === CUSTOM_ID
                ? (customRow.text || '%H:%M:%S')
                : PRESETS.find(p => p.id === id).format;
            previewLabel.set_label(GLib.DateTime.new_now_local().format(fmt) ?? '');
            customRow.set_sensitive(id === CUSTOM_ID);
        };

        presetRow.connect('notify::selected', () => {
            settings.set_string('preset', ids[presetRow.selected]);
            refreshPreview();
        });
        customRow.connect('changed', () => {
            settings.set_string('custom-format', customRow.text);
            refreshPreview();
        });

        refreshPreview();
        window.add(page);
    }
}
