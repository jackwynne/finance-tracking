import { date } from './portfolioMath';

export function reportMonths(through: string) {
  const end = new Date(date(through));
  const year = end.getUTCFullYear();
  const month = end.getUTCMonth();
  return Array.from({ length: 12 }, (_, i) => ({
    from: new Date(Date.UTC(year, month + i - 11, 1)).toISOString().slice(0, 10),
    to: i === 11 ? through : new Date(Date.UTC(year, month + i - 10, 0)).toISOString().slice(0, 10),
  }));
}
