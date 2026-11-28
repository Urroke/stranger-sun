export const TZ = 'America/Vancouver';
export const DAY_START = 8 * 60;
export const DAY_END = 20 * 60;

const fmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

export function nowLocal() {
  const p = {};
  for (const x of fmt.formatToParts(new Date())) p[x.type] = x.value;
  return { date: `${p.year}-${p.month}-${p.day}`, min: +p.hour * 60 + +p.minute };
}

export function addDays(d, n) {
  const t = new Date(d + 'T00:00:00Z');
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}

/** 0 = Monday … 6 = Sunday */
export const weekday = (d) => (new Date(d + 'T00:00:00Z').getUTCDay() + 6) % 7;
export const mondayOf = (d) => addDays(d, -weekday(d));

export const WD_SHORT = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
export const WD_LONG = ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'];
const MONTHS_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
export const MONTHS = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];

export const dm = (d) => `${d.slice(8, 10)}.${d.slice(5, 7)}`;
export const shortDate = (d) => `${WD_SHORT[weekday(d)]} ${dm(d)}`;
export const longDate = (d) => `${WD_LONG[weekday(d)]}, ${+d.slice(8, 10)} ${MONTHS_GEN[+d.slice(5, 7) - 1]}`;

export const hm = (min) => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
export const durText = (m) => (m >= 60 ? `${Math.floor(m / 60)} ч${m % 60 ? ` ${m % 60} мин` : ''}` : `${m} мин`);

export const isPastAt = (date, min, now) => date < now.date || (date === now.date && min <= now.min);

/** Busy intervals of a day as the current viewer sees them. */
export function dayBusy(day, isAdmin, excludeRef) {
  if (!day) return [];
  const lessons = day.lessons
    .filter((l) => l.status !== 'cancelled' && l.ref !== excludeRef)
    .map((l) => ({ start: l.start, end: l.start + l.duration }));
  if (isAdmin) {
    return [
      ...day.template.map((t) => ({ start: t.start, end: t.end })),
      ...day.blocks.map((b) => ({ start: b.start, end: b.end })),
      ...lessons,
    ];
  }
  return [...day.busy, ...lessons];
}

/** Free (bookable) intervals within 08:00–20:00, from now on. */
export function freeIntervals(day, isAdmin, date, now, excludeRef) {
  if (!day || date < now.date) return [];
  let lo = DAY_START;
  if (date === now.date) lo = Math.max(lo, Math.ceil((now.min + 1) / 15) * 15);
  const busy = dayBusy(day, isAdmin, excludeRef).sort((a, b) => a.start - b.start);
  const out = [];
  let cur = lo;
  for (const b of busy) {
    if (b.end <= cur) continue;
    if (b.start > cur) out.push({ start: cur, end: Math.min(b.start, DAY_END) });
    cur = Math.max(cur, b.end);
    if (cur >= DAY_END) break;
  }
  if (cur < DAY_END) out.push({ start: cur, end: DAY_END });
  return out.filter((x) => x.end - x.start >= 15);
}

export const hasFree = (free, min = 60) => free.some((x) => x.end - x.start >= min);
