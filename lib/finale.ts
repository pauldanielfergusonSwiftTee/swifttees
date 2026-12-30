type FinaleTournament = {
  slug?: string;
  finale_enabled?: boolean;
  finale_hide_holes?: number;
  finale_revealed_at?: string | null;
  rounds?: any[];
};

export function finaleHideHoles(tournament: FinaleTournament | null | undefined): number {
  const n = Number(tournament?.finale_hide_holes ?? 3);
  return [1, 2, 3].includes(n) ? n : 3;
}

export function finaleFreezeAfter(tournament: FinaleTournament | null | undefined) {
  return 18 - finaleHideHoles(tournament);
}

export function finalRoundNumber(tournament: FinaleTournament | null | undefined) {
  return Math.max(0, ...(tournament?.rounds ?? []).map((round, index) =>
    Number(round.roundNumber ?? round.round_number ?? round.id ?? index + 1) || 0
  ));
}

export function hasFinaleStarted(tournament: FinaleTournament | null | undefined, ...scoreLists: any[][]) {
  if (!tournament?.finale_enabled) return false;
  const final = finalRoundNumber(tournament);
  return final > 0 && scoreLists.some((scores) => scores.some((score) =>
    Number(score.round_number) === final && Number(score.hole_number) >= finaleFreezeAfter(tournament)
  ));
}

export function isFinaleLocked(tournament: FinaleTournament | null | undefined, ...scoreLists: any[][]) {
  return Boolean(tournament?.finale_enabled && !tournament.finale_revealed_at && hasFinaleStarted(tournament, ...scoreLists));
}

// A frozen board always uses the last permitted hole of each scorecard.
// Groups catching up can still fill those visible holes; none of the hidden holes count.
export function visibleFinaleScores<T extends {round_number?: unknown; hole_number?: unknown; hole?: unknown}>(
  tournament: FinaleTournament | null | undefined, rows: T[], locked: boolean
): T[] {
  if (!locked) return rows;
  const final = finalRoundNumber(tournament);
  const cutoff = finaleFreezeAfter(tournament);
  return rows.filter((row) => Number(row.round_number) !== final || Number(row.hole_number ?? row.hole) <= cutoff);
}

export function finaleCompletion(tournament: FinaleTournament, scores: any[], scrambles: any[]) {
  let expected = 0;
  let completed = 0;
  for (const [roundIndex, round] of (tournament.rounds ?? []).entries()) {
    const roundNumber = Number(round.roundNumber ?? round.round_number ?? round.id ?? roundIndex + 1);
    const scramble = ["scramble", "scramblePairs"].includes(round.format);
    const holes = (round.holes?.length ? round.holes.map((h: any) => Number(h.hole ?? h.hole_number ?? h.number)) : Array.from({length:18}, (_,i) => i+1)).filter((h: number) => h >= 1 && h <= 18);
    for (const [groupIndex, group] of (round.groups ?? []).entries()) {
      const groupNumber = Number(group.groupNumber ?? group.group_number ?? group.id ?? groupIndex + 1);
      const units = scramble
        ? (group.pairs ?? []).filter((p: any) => p.player1_id || p.player2_id).map((p: any, i: number) => Number(p.pairNumber ?? p.pair_number ?? i + 1))
        : (group.players ?? []).map((p: any) => Number(p.player_id ?? p.id)).filter(Boolean);
      for (const unit of new Set<number>(units)) {
        expected += holes.length;
        completed += holes.filter((hole: number) => (scramble ? scrambles : scores).some((s) =>
          Number(s.round_number) === roundNumber &&
          Number(s.group_number) === groupNumber &&
          Number(scramble ? s.pair_number : s.player_id) === unit &&
          Number(s.hole_number) === hole &&
          s.gross_score != null
        )).length;
      }
    }
  }
  return { expected, completed, ready: expected > 0 && completed === expected };
}

export type FinaleEntry = { name: string; points: number; detail?: string };
export function finalePodium(rows: FinaleEntry[]) {
  const ordered = [...rows].sort((a,b) => b.points - a.points);
  const places = [...new Set(ordered.map((row) => row.points))].slice(0,3);
  return places.map((points) => ({ place: ordered.findIndex((row) => row.points === points) + 1, points, entries: ordered.filter((row) => row.points === points) })).filter((group) => group.place <= 3);
}
