import { addDays, dayDiff } from '../../core/date';

export interface Khatmah { start: string; from: number; days: number; read: number[]; log?: Record<string, number>; time?: string; [k: string]: unknown }
export interface KhatmahStat { total: number; done: number; left: number; next: number; todayDone: number; target: number; daysLeft: number; finished: boolean; endDate: string }

/** Progress of a khatma plan on the given day. Today's target spreads the pages left (plus those read today) over the days left. */
export function khStat(k: Khatmah | null | undefined, t: string): KhatmahStat | null {
  if (!k) return null;
  const read = new Set(k.read), total = 605 - k.from;
  let done = 0;
  for (let p = k.from; p <= 604; p++) if (read.has(p)) done++;
  let next = k.from;
  while (next <= 604 && read.has(next)) next++;
  const todayDone = (k.log && k.log[t]) || 0;
  const left = total - done, daysLeft = Math.max(1, k.days - dayDiff(k.start, t)), target = Math.max(1, Math.ceil((left + todayDone) / daysLeft));
  return { total, done, left, next, todayDone, target, daysLeft, finished: left === 0, endDate: addDays(k.start, k.days - 1) };
}

/** Marks page p as read today. Returns true if the plan changed. */
export function khRead(k: Khatmah | null | undefined, p: number, t: string): boolean {
  if (!k || p < k.from || k.read.includes(p)) return false;
  k.read.push(p);
  k.log = k.log || {};
  k.log[t] = (k.log[t] || 0) + 1;
  return true;
}

/** Google Calendar link for a daily 20-minute reminder starting on day t at time 'HH:MM'. */
export function gcalUrl(title: string, days: number, time: string, details: string, t: string, tz: string): string {
  const [h, m] = time.split(':');
  const d = t.replace(/-/g, '');
  const st0 = `${d}T${h}${m}00`;
  const e = new Date(`${t}T${time}`);
  e.setMinutes(e.getMinutes() + 20);
  const en = `${d}T${String(e.getHours()).padStart(2, '0')}${String(e.getMinutes()).padStart(2, '0')}00`;
  return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(title) + '&dates=' + st0 + '/' + en +
    '&ctz=' + encodeURIComponent(tz) + '&recur=' + encodeURIComponent('RRULE:FREQ=DAILY;COUNT=' + days) + '&details=' + encodeURIComponent(details);
}

/** iCalendar text for the same daily reminder (with an alarm at start time). */
export function icsText(title: string, days: number, time: string, details: string, t: string, now: Date): string {
  const [h, m] = time.split(':');
  const d = t.replace(/-/g, '');
  const uid = now.getTime() + '@rahl';
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Rahl//AR', 'BEGIN:VEVENT', 'UID:' + uid,
    'DTSTAMP:' + now.toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z', 'DTSTART:' + d + 'T' + h + m + '00', 'DURATION:PT20M',
    'RRULE:FREQ=DAILY;COUNT=' + days, 'SUMMARY:' + title, 'DESCRIPTION:' + details.replace(/\n/g, '\\n'),
    'BEGIN:VALARM', 'TRIGGER:PT0M', 'ACTION:DISPLAY', 'DESCRIPTION:' + title, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
}
