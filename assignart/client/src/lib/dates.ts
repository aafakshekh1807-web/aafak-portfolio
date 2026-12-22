const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', ...o });
const dt = f({ day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }), d = f({ day: 'numeric', month: 'short', year: 'numeric' }), long = f({ weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });
type D = string | Date;
export const dateTime = (v: D) => dt.format(new Date(v));
export const dateOnly = (v: D) => d.format(new Date(v));
export const longDate = (v: D) => long.format(new Date(v));
/** "2026-01-05T18:00" typed in the form always means Indian time, whatever the device is set to. */
export const istToIso = (local: string) => (/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(local) ? new Date(`${local.slice(0, 16)}:00+05:30`).toISOString() : '');
export const toIstLocal = (v: D) => new Date(new Date(v).getTime() + 5.5 * 3_600_000).toISOString().slice(0, 16);
export const bytes = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);
