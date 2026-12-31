/** Keep the final real observation of each Monday–Sunday week, plus the
 * original starting observation. Never invent a Sunday/future valuation. */
export function weeklyChartPoints<T extends { date: string }>(points: readonly T[]): T[] {
  if (!points.length) return [];
  const weeks = new Map<number, T>();
  const ordered = [...points].sort((a, b) => a.date.localeCompare(b.date));
  for (const point of ordered) {
    const date = new Date(`${point.date}T00:00:00Z`);
    const monday = date.getTime() - ((date.getUTCDay() + 6) % 7) * 86400000;
    weeks.set(monday, point);
  }
  const sampled = [...weeks.values()];
  return sampled[0].date === ordered[0].date ? sampled : [ordered[0], ...sampled];
}
