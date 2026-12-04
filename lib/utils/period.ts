export function browserTimezone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
}

export function validTimezone(timezone: string) {
  try {
    new Intl.DateTimeFormat('id-ID', { timeZone: timezone });
    return true;
  } catch {
    return false;
  }
}

export function calendarFormatter(timezone: string) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' });
}

export function calendarDate(date: Date, timezone: string) {
  return calendarFormatter(timezone).format(date);
}

export function shiftDate(date: string, days: number) {
  const utc = new Date(date + 'T00:00:00Z');
  utc.setUTCDate(utc.getUTCDate() + days);
  return utc.toISOString().slice(0, 10);
}

// Find the first instant on or after the local date, including DST gaps.
export function dateBoundary(date: string, timezone: string) {
  const format = calendarFormatter(timezone);
  const midnight = Date.parse(date + 'T00:00:00Z');
  const span = 36 * 60 * 60 * 1000;
  let low = midnight - span;
  let high = midnight + span;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (format.format(new Date(mid)) < date) low = mid + 1;
    else high = mid;
  }
  return new Date(low).toISOString();
}

export const monthPattern = /^(?:19\d\d|2\d{3})-(?:0[1-9]|1[0-2])$/;

export function monthRange(month: string, timezone: string) {
  const first = month + '-01';
  const next = new Date(first + 'T00:00:00Z');
  next.setUTCMonth(next.getUTCMonth() + 1);
  const nextDate = next.toISOString().slice(0, 10);
  return { first, nextDate, from: dateBoundary(first, timezone), before: dateBoundary(nextDate, timezone) };
}
