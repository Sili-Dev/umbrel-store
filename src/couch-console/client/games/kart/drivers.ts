/** Who drives next: those who drove least, in the order they came. */
export function pickDrivers(players: { id: number }[], counts: Map<number, number>, max: number) {
  return players
    .map((p, i) => ({ id: p.id, i, n: counts.get(p.id) ?? 0 }))
    .sort((a, b) => a.n - b.n || a.i - b.i)
    .slice(0, max)
    .map((p) => p.id);
}
