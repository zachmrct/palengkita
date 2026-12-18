/** Local calendar dates for the weekly schedule. */
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const pad = (n: number) => String(n).padStart(2, '0');

/** 'YYYY-MM-DD' in the phone's time zone (`toISOString` would give yesterday before 8 AM in Manila). */
export const dateKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export type Day = { key: string; date: number; month: string; weekday: string; isToday: boolean };

/** Monday to Sunday of the week containing `today`. */
export function weekOf(today = new Date()): Day[] {
  const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - ((today.getDay() + 6) % 7));
  return WEEKDAYS.map((weekday, i) => {
    const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
    return {
      key: dateKey(d),
      date: d.getDate(),
      month: MONTHS[d.getMonth()]!,
      weekday,
      isToday: dateKey(d) === dateKey(today),
    };
  });
}

/** 'DECEMBER 14–20, 2026', or 'NOVEMBER 30 – DECEMBER 6, 2026'. */
export function weekLabel(week: Day[]) {
  const first = week[0]!;
  const last = week[6]!;
  const range =
    first.month === last.month
      ? `${first.month} ${first.date}–${last.date}`
      : `${first.month} ${first.date} – ${last.month} ${last.date}`;
  return `${range}, ${last.key.slice(0, 4)}`.toUpperCase();
}
