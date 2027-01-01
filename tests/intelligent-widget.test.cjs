const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

function loadModule(file, mocks = {}) {
  const source = fs.readFileSync(path.join(__dirname, "..", file), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2017, esModuleInterop: true },
  });
  const module = { exports: {} };
  new Function("require", "module", "exports", outputText)(
    id => {
      if (!(id in mocks)) throw new Error("Unexpected import: " + id);
      return mocks[id];
    }, module, module.exports
  );
  return module.exports;
}
const widget = loadModule("lib/widget-state.ts", {
  "@/lib/finale": loadModule("lib/finale.ts"),
  "@/lib/roundPairStandings": loadModule("lib/roundPairStandings.ts"),
});
const players = [{ id: 1, name: "A" }, { id: 2, name: "B" }];
const individual = {
  slug: "fixture", name: "Fixture", players,
  rounds: [{ roundNumber: 1, date: "2027-01-05", format: "stableford", groups: [
    { groupNumber: 1, players: [{ player_id: 1 }, { player_id: 2 }] },
  ] }],
};
const now = day => new Date(day + "T12:00:00Z");
const row = (player, hole, points, round = 1) => ({
  round_number: round, group_number: 1, player_id: player, hole_number: hole,
  gross_score: 4, points, score_type: "stableford",
});
const complete = players.flatMap(p => Array.from({ length: 18 }, (_, i) => row(p.id, i + 1, p.id === 1 ? 2 : 1)));

test("future event is a countdown and ignores stored test scores", () => {
  const s = widget.buildWidgetState(individual, [row(1, 1, 99)], [], [], now("2027-01-01"));
  assert.equal(s.mode, "upcoming");
  assert.equal(s.daysUntil, 4);
  assert.deepEqual(s.rows, []);
});

test("event date is calculated in London, not host timezone", () => {
  assert.equal(widget.londonDay(new Date("2027-07-04T23:15:00Z")), "2027-07-05");
});

test("live individual standings include bonuses and tied positions", () => {
  const s = widget.buildWidgetState(individual,
    [row(1, 1, 1), row(2, 1, 3)], [], [{ round_number: 1, winner_player_name: "A", points: 2 }], now("2027-01-05"));
  assert.equal(s.mode, "live");
  assert.deepEqual(s.rows.map(r => [r.position, r.name, r.points]), [[1, "A", 3], [1, "B", 3]]);
});

test("future round scores and duplicate scores never inflate live standings", () => {
  const mixed = { ...individual, rounds: [...individual.rounds, { ...individual.rounds[0], roundNumber: 2, date: "2027-01-06" }] };
  const s = widget.buildWidgetState(mixed,
    [{ ...row(1, 1, 10), updated_at: "2027-01-05T09:00:00Z" },
     { ...row(1, 1, 2), updated_at: "2027-01-05T10:00:00Z" },
     row(1, 1, 99, 2)], [], [], now("2027-01-05"));
  assert.equal(s.rows[0].points, 2);
});

test("single-round scramble leaderboard counts pair scores once", () => {
  const pairEvent = { ...individual, rounds: [{ ...individual.rounds[0], format: "scramblePairs", groups: [
    { groupNumber: 1, pairs: [{ pairNumber: 1, player1_id: 1, player2_id: 2, pairName: "Pair AB" }] },
  ] }] };
  const s = widget.buildWidgetState(pairEvent, [],
    [{ round_number: 1, group_number: 1, pair_number: 1, hole_number: 1, gross_score: 4, points: 3 }], [], now("2027-01-05"));
  assert.equal(s.mode, "live");
  assert.deepEqual(s.rows, [{ position: 1, name: "Pair AB", points: 3 }]);
});

test("mixed scramble and individual points are credited to each pair member", () => {
  const mixed = { ...individual, rounds: [
    { ...individual.rounds[0], format: "scramble", groups: [{ groupNumber: 1, pairs: [{ pairNumber: 1, player1_id: 1, player2_id: 2 }] }] },
    { ...individual.rounds[0], roundNumber: 2, date: "2027-01-06" },
  ] };
  const s = widget.buildWidgetState(mixed, [row(1, 1, 2, 2)], [
    { round_number: 1, group_number: 1, pair_number: 1, hole_number: 1, gross_score: 4, points: 3 },
  ], [], now("2027-01-06"));
  assert.equal(s.mode, "live");
  assert.deepEqual(s.rows.map(r => r.points), [5, 3]);
});

test("locked finale never exposes podium or points", () => {
  const locked = { ...individual, finale_enabled: true, finale_hide_holes: 3 };
  const s = widget.buildWidgetState(locked, [row(1, 15, 2), row(1, 18, 99)], [], [], now("2027-01-05"));
  assert.equal(s.mode, "awaiting");
  assert.deepEqual(s.rows, []);
});

test("completed normal event publishes final results", () => {
  const s = widget.buildWidgetState(individual, complete, [], [], now("2027-01-05"));
  assert.equal(s.mode, "results");
  assert.equal(s.rows[0].points, 36);
});

test("ceremony day remains spoiler-free, results appear next London day", () => {
  const revealed = { ...individual, finale_enabled: true, finale_revealed_at: "2027-01-05T10:00:00Z" };
  assert.deepEqual(widget.buildWidgetState(revealed, complete, [], [], now("2027-01-05")).rows, []);
  assert.equal(widget.buildWidgetState(revealed, complete, [], [], now("2027-01-06")).mode, "results");
});

test("past incomplete event does not claim to be live", () => {
  assert.equal(widget.buildWidgetState(individual, [row(1, 1, 2)], [], [], now("2027-01-06")).mode, "awaiting");
});

test("published archive fallback is explicit, not invented live scores", () => {
  const s = widget.publishedArchive();
  assert.equal(s.mode, "results");
  assert.equal(s.eventName, "Worsley Park");
  assert.equal(s.rows[0].points, 83);
});
