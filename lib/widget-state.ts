import { finaleCompletion, isFinaleLocked } from "@/lib/finale";
import { buildRoundPairStandings } from "@/lib/roundPairStandings";

type Player = { id: number; name: string };
type Pair = { pairNumber?: number; pair_number?: number; player1_id?: number | null; player2_id?: number | null; player1?: string; player2?: string; pairName?: string };
type Group = { id?: number; groupNumber?: number; group_number?: number; players?: { id?: number; player_id?: number }[]; pairs?: Pair[] };
type Round = { id?: number; roundNumber?: number; round_number?: number; date?: string; course?: string; courseName?: string; format?: string; groups?: Group[]; holes?: { hole?: number; hole_number?: number; number?: number }[] };
export type WidgetTournament = {
  slug: string; name: string; players: Player[]; rounds: Round[];
  finale_enabled?: boolean; finale_hide_holes?: number; finale_revealed_at?: string | null;
};
export type WidgetScore = { round_number: number; group_number?: number; pair_number?: number; player_id?: number; hole_number: number; gross_score?: number | null; points?: number; score_type?: string; updated_at?: string };
export type WidgetBonus = { round_number: number; winner_player_name?: string; points?: number };
export type WidgetRow = { position: number; name: string; points: number };
export type WidgetState = {
  mode: "upcoming" | "live" | "results" | "awaiting" | "idle";
  eventName: string; detail: string; daysUntil: number | null;
  rows: WidgetRow[]; destination: string;
};

const dayMs = 86_400_000;
const roundNumber = (round: Round, index: number) => Number(round.roundNumber ?? round.round_number ?? round.id ?? index + 1);
const groupNumber = (group: Group, index: number) => Number(group.groupNumber ?? group.group_number ?? group.id ?? index + 1);
const scrambleRound = (round: Round) => ["scramble", "scramblePairs"].includes(round.format ?? "");
const dates = (tournament: WidgetTournament) => tournament.rounds.map(r => r.date ?? "").filter(value => validDate(value)).sort();

function validDate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
}
export function londonDay(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const part = (type: string) => parts.find(p => p.type === type)?.value ?? "";
  return [part("year"), part("month"), part("day")].join("-");
}
function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(to) - Date.parse(from)) / dayMs);
}
function displayDate(date: string) {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", day: "numeric", month: "short" }).format(new Date(date));
}
function base(mode: WidgetState["mode"], eventName: string, detail: string, rows: WidgetRow[] = [], daysUntil: number | null = null, destination = "/live-centre"): WidgetState {
  return { mode, eventName, detail, daysUntil, rows, destination };
}
export function publishedArchive(): WidgetState {
  // The site's published home-page result, not a speculative result from an
  // inactive/test tournament. Used until another finale is published.
  return base("results", "Worsley Park", "27–28 Sep 2026",
    [{ position: 1, name: "Paul", points: 83 }], null, "/events/worsley-park-2026/weekend-review");
}

// An active event with a future date must never expose scores entered for testing.
export function upcomingState(tournament: WidgetTournament, today: string): WidgetState | null {
  const start = dates(tournament)[0];
  if (!start) return base("idle", tournament.name, "Dates to be confirmed", [], null, "/");
  if (start > today) return base("upcoming", tournament.name,
    displayDate(start) + (dates(tournament).at(-1) !== start ? " – " + displayDate(dates(tournament).at(-1)!) : ""),
    [], daysBetween(today, start), "/live-centre");
  return null;
}

function dedupe(rows: WidgetScore[], kind: "individual" | "pair") {
  const map = new Map<string, WidgetScore>();
  for (const row of rows) {
    if (row.gross_score == null || !Number.isFinite(Number(row.points))) continue;
    if (!Number.isInteger(Number(row.hole_number)) || Number(row.hole_number) < 1 || Number(row.hole_number) > 18) continue;
    const key = kind === "individual"
      ? [row.round_number, row.player_id, row.hole_number].join(":")
      : [row.round_number, row.group_number, row.pair_number, row.hole_number].join(":");
    const previous = map.get(key);
    if (!previous || String(row.updated_at ?? "") >= String(previous.updated_at ?? "")) map.set(key, row);
  }
  return [...map.values()];
}

function buildStandings(tournament: WidgetTournament, scores: WidgetScore[], scrambles: WidgetScore[], bonuses: WidgetBonus[], currentRound: Round, currentNumber: number) {
  // Match the Live Centre's pair-only board for single-round scrambles.
  if (tournament.rounds.length === 1 && scrambleRound(currentRound)) {
    return buildRoundPairStandings(currentRound, scrambles, tournament.players)
      .filter(row => row.through > 0)
      .slice(0, 3)
      .map(({ position, label, points }) => ({ position, name: label, points }));
  }
  const rows = new Map(tournament.players.map(player => [Number(player.id), { name: player.name, points: 0, through: 0, scored: false }]));
  function add(id: number, points: number, progress: number, scored: boolean) {
    const row = rows.get(id);
    if (!row) return;
    row.points += Number.isFinite(points) ? points : 0;
    row.through = Math.max(row.through, progress);
    row.scored ||= scored;
  }
  for (const score of scores) {
    add(Number(score.player_id), Number(score.points), Number(score.round_number) === currentNumber ? Number(score.hole_number) : 0, true);
  }
  for (const score of scrambles) {
    const round = tournament.rounds.find((r, i) => roundNumber(r, i) === Number(score.round_number));
    const group = round?.groups?.find((g, i) => groupNumber(g, i) === Number(score.group_number));
    const pair = group?.pairs?.find((p, i) => Number(p.pairNumber ?? p.pair_number ?? i + 1) === Number(score.pair_number));
    for (const id of new Set([Number(pair?.player1_id), Number(pair?.player2_id)].filter(Boolean))) {
      add(id, Number(score.points), Number(score.round_number) === currentNumber ? Number(score.hole_number) : 0, true);
    }
  }
  for (const bonus of bonuses) {
    const player = tournament.players.find(p => p.name === bonus.winner_player_name);
    if (player) add(Number(player.id), Number(bonus.points ?? 0), 0, true);
  }
  const ordered = [...rows.values()].filter(row => row.scored)
    .sort((a,b) => b.points - a.points || b.through - a.through || a.name.localeCompare(b.name));
  return ordered.slice(0,3).map(row => ({ name: row.name, points: row.points, position: ordered.findIndex(r => r.points === row.points) + 1 }));
}

export function buildWidgetState(tournament: WidgetTournament, rawScores: WidgetScore[], rawScrambles: WidgetScore[], bonuses: WidgetBonus[], now = new Date()): WidgetState {
  const today = londonDay(now);
  const upcoming = upcomingState(tournament, today);
  if (upcoming) return upcoming;
  const schedule = dates(tournament);
  const lastDate = schedule.at(-1)!;
  const playedRounds = tournament.rounds.filter(r => r.date && r.date <= today);
  const allowed = new Set(playedRounds.map(r => roundNumber(r, tournament.rounds.indexOf(r))));
  const scores = dedupe(rawScores.filter(s => allowed.has(Number(s.round_number)) && s.score_type === "stableford" && s.player_id != null), "individual");
  const scrambles = dedupe(rawScrambles.filter(s => allowed.has(Number(s.round_number))), "pair");
  const visibleBonuses = bonuses.filter(b => allowed.has(Number(b.round_number)));
  const revealed = tournament.finale_revealed_at;
  const revealTime = revealed ? Date.parse(revealed) : NaN;
  // Keep the home-screen widget spoiler-free on ceremony day, even after the
  // ceremony is launched. A complete result may be shown the following day.
  if (revealed && (!Number.isFinite(revealTime) || londonDay(new Date(revealTime)) >= today)) {
    return base("awaiting", tournament.name, "Results ready · open ceremony");
  }
  // Safer than showing frozen or blurred totals: suppress the entire podium.
  if (isFinaleLocked(tournament, rawScores, rawScrambles)) {
    return base("awaiting", tournament.name, "Finale locked · no spoilers");
  }
  const current = [...playedRounds].sort((a,b) => roundNumber(b, tournament.rounds.indexOf(b)) - roundNumber(a, tournament.rounds.indexOf(a)))[0];
  if (!current) return base("idle", tournament.name, "Open Swift Tees for details");
  const number = roundNumber(current, tournament.rounds.indexOf(current));
  const complete = finaleCompletion(tournament, scores, scrambles).ready;
  const rows = buildStandings(tournament, scores, scrambles, visibleBonuses, current, number);
  if (rows.length > 0 && (complete || revealed) && (!tournament.finale_enabled || revealed)) {
    return base("results", tournament.name, "Final standings", rows);
  }
  if (today > lastDate) return base("awaiting", tournament.name, "Open Live Centre for results");
  if (!rows.length) return base("upcoming", tournament.name, "Round " + number + " · today", [], 0);
  const progress = Math.max(0, ...[...scores, ...scrambles].filter(s => Number(s.round_number) === number).map(s => Number(s.hole_number)));
  return base("live", tournament.name, "Round " + number + (progress ? " · Thru " + progress : " · Starting"), rows);
}
