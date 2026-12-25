export const WINS = 3;
export const ROUNDS = 7;

/** Counts rounds and knockouts until someone has won. */
export class Match {
  rounds = 0;
  private rows: { id: number; wins: number; kos: number }[];

  constructor(ids: number[]) {
    this.rows = ids.map((id) => ({ id, wins: 0, kos: 0 }));
  }
  round(winner: number | null, kos: Map<number, number>) {
    this.rounds++;
    for (const r of this.rows) {
      if (r.id === winner) r.wins++;
      r.kos += kos.get(r.id) ?? 0;
    }
  }
  wins(id: number) {
    return this.rows.find((r) => r.id === id)?.wins ?? 0;
  }
  get done() {
    return this.rounds >= ROUNDS || this.rows.some((r) => r.wins >= WINS);
  }
  table() {
    return [...this.rows].sort((a, b) => b.wins - a.wins || b.kos - a.kos);
  }
}
