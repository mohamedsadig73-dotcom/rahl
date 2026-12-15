/** Calendar dates as local 'YYYY-MM-DD' strings (the format stored in the state). */
export const ymd = (d: Date): string => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
export const today = (now: Date = new Date()): string => ymd(now);
/** whole days from a to b (noon-anchored, so DST changes do not shift the count) */
export const dayDiff = (a: string, b: string): number => Math.round((+new Date(b + 'T12:00') - +new Date(a + 'T12:00')) / 864e5);
export const addDays = (d: string, n: number): string => { const x = new Date(d + 'T12:00'); x.setDate(x.getDate() + n); return ymd(x); };
