// Date tests (calendar days, DST) run in the time zone the users are in, on any machine.
process.env['TZ'] = 'Europe/Belgrade';
if (new Date(2026, 0, 1).getTimezoneOffset() !== -60) {
  throw new Error('Tests must run in Europe/Belgrade, but setting TZ had no effect.');
}
