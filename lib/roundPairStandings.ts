export type RoundPairStanding = {
  key: string;
  label: string;
  members: string;
  points: number;
  through: number;
  gross: number;
  position: number;
};

// Each scramble score belongs to one round/group/pair/hole, not to both players.
export function buildRoundPairStandings(
  round: any,
  scores: any[],
  players: { id: number; name: string }[]
): RoundPairStanding[] {
  if (!round || !["scramble", "scramblePairs"].includes(round.format)) return [];

  const roundNumber = Number(round.roundNumber ?? round.round_number ?? round.id);
  const byPlayerId = new Map(players.map((player) => [Number(player.id), player.name]));
  const rows: Omit<RoundPairStanding, "position">[] = [];

  for (const [groupIndex, group] of (round.groups ?? []).entries()) {
    const groupNumber = Number(group.groupNumber ?? group.group_number ?? group.id ?? groupIndex + 1);
    for (const [pairIndex, pair] of (group.pairs ?? []).entries()) {
      const pairNumber = Number(pair.pairNumber ?? pair.pair_number ?? pairIndex + 1);
      const members = [
        byPlayerId.get(Number(pair.player1_id)) ?? pair.player1,
        byPlayerId.get(Number(pair.player2_id)) ?? pair.player2,
      ].filter((name) => typeof name === "string" && name.trim()).join(" & ");
      if (!members) continue;

      const label = typeof pair.pairName === "string" && pair.pairName.trim()
        ? pair.pairName.trim()
        : members;
      const holes = new Map<number, any>();
      for (const score of scores) {
        if (Number(score.round_number) !== roundNumber ||
            Number(score.group_number) !== groupNumber ||
            Number(score.pair_number) !== pairNumber) continue;
        const hole = Number(score.hole_number);
        if (!Number.isInteger(hole) || hole < 1 || hole > 18) continue;
        const previous = holes.get(hole);
        if (!previous || String(score.updated_at ?? "") >= String(previous.updated_at ?? "")) {
          holes.set(hole, score);
        }
      }
      const scored = [...holes.values()];
      rows.push({
        key: `${roundNumber}-${groupNumber}-${pairNumber}`,
        label,
        members,
        points: scored.reduce((total, score) => total + (Number(score.points) || 0), 0),
        gross: scored.reduce((total, score) => total + (Number(score.gross_score) || 0), 0),
        through: scored.length,
      });
    }
  }

  rows.sort((a, b) => b.points - a.points || b.through - a.through);
  return rows.map((row, index) => ({
    ...row,
    position: rows.findIndex((candidate) => candidate.points === row.points) + 1 || index + 1,
  }));
}
