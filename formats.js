// Shared list of preset formats, used by both extension.js and prefs.js.
// Each entry: { id, label, format } where `format` is a GLib.DateTime format string.
// All presets include seconds (%S).
export const PRESETS = [
    { id: '24h',            label: '24-hour',                   format: '%H:%M:%S' },
    { id: '12h',            label: '12-hour (AM/PM)',           format: '%I:%M:%S %p' },
    { id: 'iso',            label: 'ISO date + time',           format: '%Y-%m-%d %H:%M:%S' },
    { id: 'day-24h',        label: 'Weekday + 24-hour',         format: '%a %H:%M:%S' },
    { id: 'fullday-12h',    label: 'Full weekday + 12-hour',    format: '%A %I:%M:%S %p' },
    { id: 'date-24h',       label: 'Date (D/M/Y) + 24-hour',    format: '%d/%m/%Y %H:%M:%S' },
    { id: 'usdate-12h',     label: 'Date (M/D/Y) + 12-hour',    format: '%m/%d/%Y %I:%M:%S %p' },
    { id: 'month-24h',      label: 'Month day + 24-hour',       format: '%b %d  %H:%M:%S' },
    { id: 'daymonth-12h',   label: 'Weekday, month + 12-hour',  format: '%a %b %d  %I:%M:%S %p' },
    { id: 'tz-24h',         label: '24-hour + timezone',        format: '%H:%M:%S %Z' },
    { id: 'verbose',        label: 'Verbose (full date)',       format: '%A, %d %B %Y  %H:%M:%S' },
    { id: 'compact-12h',    label: 'Compact 12-hour',           format: '%l:%M:%S %p' },
];

// Stable id used in the dropdown to mean "use the custom format string".
export const CUSTOM_ID = 'custom';
