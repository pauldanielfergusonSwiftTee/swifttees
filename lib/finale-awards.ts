export type CeremonyAward = {
  id: string;
  title: string;
  icon: string;
  winner: string;
  detail: string;
};

type Shot = { name: string; round: number; hole: number; gross: number; par: number };
type RoundCard = { number: number; holes: {hole:number; gross:number|null; points:number|null; bonus:number}[] };
type Candidate = { name:string; points:number; cards:RoundCard[] };

function competitionAward(bonuses: any[], kind: "nearest" | "longest"): CeremonyAward | null {
  const matches = bonuses.filter((b) => {
    const type = String(b.bonus_type ?? "").toLowerCase();
    return b.winner_player_name && (kind === "nearest" ? type.includes("nearest") || type.includes("closest") : type.includes("longest"));
  });
  if (!matches.length) return null;
  const winners = new Map<string, Set<string>>();
  for (const b of matches) {
    const name = String(b.winner_player_name);
    const holes = winners.get(name) ?? new Set<string>();
    const hole = Number(b.hole_number ?? b.hole ?? 0);
    const round = Number(b.round_number ?? 0);
    if (hole > 0) holes.add((round > 0 ? "R" + round + " · " : "") + "H" + hole);
    winners.set(name, holes);
  }
  return {
    id:kind, title:kind === "nearest" ? "Nearest the pin" : "Longest drive", icon:kind === "nearest" ? "🎯" : "🚀",
    winner:[...winners.keys()].join(" / "),
    detail:[...winners.entries()].map(([name,holes]) => name + (holes.size ? " · " + [...holes].join(", ") : "")).join(" | "),
  };
}

function bestHoleAward(shots: Shot[]): CeremonyAward | null {
  const eligible = shots.filter(s => s.name && s.gross > 0 && s.par > 0 && s.gross < s.par);
  if (!eligible.length) return null;
  // A hole in one is the premier achievement; otherwise rank by gross score relative to par.
  const ace = eligible.some(s => s.gross === 1);
  const best = Math.min(...eligible.filter(s => !ace || s.gross === 1).map(s => s.gross-s.par));
  const winners = eligible.filter(s => (!ace || s.gross === 1) && s.gross-s.par === best);
  const names = [...new Set(winners.map(s => s.name))];
  const achievement = ace ? "Hole in one" : best <= -3 ? "Albatross" : best === -2 ? "Eagle" : "Birdie";
  const locations = [...new Set(winners.map(s => "R" + s.round + " H" + s.hole))];
  return {id:"best-hole",title:"Best hole",icon:ace ? "⛳" : best <= -2 ? "🦅" : "🐦",winner:names.join(" / "),
    detail:achievement + " · " + (ace ? "" : Math.abs(best) + " under par · ") + locations.slice(0,6).join(", ") + (locations.length > 6 ? " +" + (locations.length-6) + " more" : "")};
}

export function comebackAward(candidates: Candidate[], expectedRounds: number): CeremonyAward | null {
  // Compare equal progress, not the order groups happened to submit scores.
  const eligible = candidates.filter(c => c.cards.length === expectedRounds && c.cards.every(r => r.holes.length === 18 && r.holes.every(h => h.gross !== null)));
  if (eligible.length < 2) return null;
  const halfway = Math.floor(expectedRounds*18/2);
  const rows = eligible.map(c => ({
    name:c.name, final:c.points,
    mid:[...c.cards].sort((a,b)=>a.number-b.number).flatMap(r=>[...r.holes].sort((a,b)=>a.hole-b.hole)).slice(0,halfway).reduce((sum,h)=>sum+(h.points ?? 0)+h.bonus,0)
  }));
  const gains = rows.map(row => {
    const from = 1 + rows.filter(r=>r.mid > row.mid).length;
    const to = 1 + rows.filter(r=>r.final > row.final).length;
    return {...row,from,to,gain:from-to};
  });
  const biggest = Math.max(...gains.map(r=>r.gain));
  if (biggest <= 0) return null;
  const winners = gains.filter(r=>r.gain===biggest);
  return {id:"comeback",title:"Biggest comeback",icon:"🔥",winner:winners.map(r=>r.name).join(" / "),detail:"+"+biggest+" "+(biggest===1?"place":"places")+" since halfway · "+winners.map(r=>r.name+" "+r.from+" → "+r.to).join(" | ")};
}

export function buildFinaleAwards(bonuses: any[], shots: Shot[], candidates: Candidate[], expectedRounds: number): CeremonyAward[] {
  return [competitionAward(bonuses,"nearest"),competitionAward(bonuses,"longest"),bestHoleAward(shots),comebackAward(candidates,expectedRounds)].filter((a): a is CeremonyAward => a !== null);
}
