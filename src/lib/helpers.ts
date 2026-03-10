import { dateStr } from "./dateUtils";

export { todayStr, dateStr } from "./dateUtils";

export function getWeekNumber(date: Date = new Date()): number {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + 4 - (d.getDay() || 7));
  const yearStart = new Date(d.getFullYear(), 0, 1);
  return Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

export function getRotationPeriodNumber(date: Date = new Date()): number {
  const d = new Date(date);
  d.setDate(d.getDate() - 2);
  return getWeekNumber(d);
}

export function getCurrentRotationIndex(startWeek = 1): number {
  return ((getRotationPeriodNumber() - startWeek) % 3 + 3) % 3;
}

export function getRotationPeriodStart(): Date {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const dow = today.getDay();
  const daysSinceWed = (dow + 7 - 3) % 7;
  const wed = new Date(today);
  wed.setDate(today.getDate() - daysSinceWed);
  return wed;
}

export function getRotationPeriodEnd(): Date {
  const start = getRotationPeriodStart();
  const tue = new Date(start);
  tue.setDate(start.getDate() + 6);
  return tue;
}

// Week = Wed–Tue rotation period
export function getWeekDates(): Date[] {
  const start = getRotationPeriodStart();
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return d;
  });
}

export function getWeekEnd(): string {
  return dateStr(getRotationPeriodEnd());
}
