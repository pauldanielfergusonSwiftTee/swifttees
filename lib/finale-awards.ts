export type CeremonyAward = {
  id: string;
  title: string;
  icon: string;
  winner: string;
  detail: string;
};

type Shot = { key?:string; name: string; round: number; hole: number; gross: number; par: number };
type RoundCard = { number: number; holes: {hole:number; gross:number|null; points:number|null; bonus:number}[] };
type Candidate = { name:string; points:number; cards:RoundCard[] };

function competitionAward(bonuses: any[], kind: "nearest" | "longest"): CeremonyAward | null {
  const matches = bonuses.filter((b) => {
    const type = String(b.bonus_type ?? "").toLowerCase();
    return b.winner_player_name && (kind === "nearest" ? type.includes("nearest") || type.includes("closest") || type.includes("ctp") : type.includes("longest"));
  });
  if (!matches.length) return null;
  const winners = new Map<string, Map<string, {round:number;hole:number}>>();
  for (const b of matches) {
    const name = String(b.winner_player_name).trim();
    if (!name) continue;
    const holes = winners.get(name) ?? new Map<string,{round:number;hole:number}>();
    const hole = Number(b.hole_number ?? b.hole ?? 0);
    const round = Number(b.round_number ?? 0);
    if (hole > 0) holes.set(round+":"+hole,{round,hole});
    else holes.set("unknown",{round,hole:0});
    winners.set(name, holes);
  }
  if (!winners.size) return null;
  const multiRound = new Set(matches.map(b=>Number(b.round_number ?? 0))).size > 1 || matches.some(b=>Number(b.round_number ?? 0)>1);
  const locations = (holes:Map<string,{round:number;hole:number}>) => [...holes.values()].filter(h=>h.hole>0).sort((a,b)=>a.round-b.round||a.hole-b.hole).map(h=>multiRound?"R"+h.round+" H"+h.hole:String(h.hole));
  if (kind === "nearest") {
    const most = Math.max(...[...winners.values()].map(holes=>holes.size));
    const leaders = [...winners.entries()].filter(([,holes])=>holes.size===most);
    const holes = leaders.length===1 ? locations(leaders[0][1]) : [];
    return {id:kind,title:"Nearest the pin",icon:"🎯",winner:leaders.map(([name])=>name).join(" & "),
      detail:most+" "+(most===1?"win":"wins")+(leaders.length>1?" each":holes.length?" · "+(holes.length===1?"Hole ":"Holes ")+holes.join(", "):"")};
  }
  const all = [...winners.entries()];
  return {id:kind,title:"Longest drive",icon:"🚀",winner:all.map(([name])=>name).join(" / "),
    detail:all.length===1 ? (()=>{const holes=locations(all[0][1]);return holes.length?(holes.length===1?"Hole ":"Holes ")+holes.join(", "):"Longest drive winner";})() : all.map(([name,holes])=>{const list=locations(holes);return name+(list.length?" · "+list.join(", "):"");}).join(" | ")};
}

function bestHoleAward(shots: Shot[]): CeremonyAward | null {
  const eligible = shots.filter(s => s.name && s.gross > 0 && s.par > 0 && s.gross < s.par);
  if (!eligible.length) return null;
  const ace = eligible.some(s => s.gross === 1);
  const best = Math.min(...eligible.filter(s => !ace || s.gross === 1).map(s => s.gross-s.par));
  const unique = new Map<string,Shot>();
  for(const s of eligible.filter(s => (!ace || s.gross === 1) && s.gross-s.par === best)) unique.set(s.name+":"+s.round+":"+s.hole,s);
  const winners = [...unique.values()];
  // Only celebrate a truly distinctive hole; a long list of equal scores dilutes the award.
  if (winners.length > 2) return null;
  const names = [...new Set(winners.map(s => s.name))];
  const achievement = ace ? "Hole in one" : best <= -3 ? "Albatross" : best === -2 ? "Eagle" : "Birdie";
  const multiRound = shots.some(s=>s.round>1);
  const location = (s:Shot) => (multiRound?"Round "+s.round+" · ":"")+"Hole "+s.hole;
  const details=names.length===1 ? winners.map(location).join(" & ") : winners.map(s=>s.name+": "+location(s)).join(" | ");
  return {id:"best-hole",title:"Best hole",icon:ace ? "⛳" : best <= -2 ? "🦅" : "🐦",winner:names.join(" / "),
    detail:achievement+" · "+details};
}

export function formatFinaleDates(dates: string[]): string {
  const keys = [...new Set(dates.map(value=>String(value ?? "").slice(0,10)).filter(s=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s))))].sort();
  if (!keys.length) return "";
  const format = (key:string) => new Date(key+"T12:00:00Z").toLocaleDateString("en-GB",{day:"numeric",month:"long",year:"numeric",timeZone:"UTC"});
  return keys.length===1 ? format(keys[0]) : format(keys[0])+" – "+format(keys[keys.length-1]);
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

export type FinaleStat = {label:string;count:number;icon:string};
export function buildFinaleStats(shots:Shot[]):FinaleStat[] {
  const unique=new Map<string,Shot>();
  for(const shot of shots) unique.set(shot.key??shot.name+":"+shot.round+":"+shot.hole,shot);
  const counts={aces:0,albatross:0,eagles:0,birdies:0,pars:0,bogeys:0,double:0};
  for(const shot of unique.values()){
    if(!Number.isFinite(shot.gross)||!Number.isFinite(shot.par)||shot.gross<=0||shot.par<=0)continue;
    const relative=shot.gross-shot.par;
    if(shot.gross===1)counts.aces++;
    else if(relative<=-3)counts.albatross++;
    else if(relative===-2)counts.eagles++;
    else if(relative===-1)counts.birdies++;
    else if(relative===0)counts.pars++;
    else if(relative===1)counts.bogeys++;
    else counts.double++;
  }
  return [
    {label:"Aces",count:counts.aces,icon:"⛳"},
    {label:"Albatrosses",count:counts.albatross,icon:"✨"},
    {label:"Eagles",count:counts.eagles,icon:"🦅"},
    {label:"Birdies",count:counts.birdies,icon:"🐦"},
    {label:"Pars",count:counts.pars,icon:"✓"},
    {label:"Bogeys",count:counts.bogeys,icon:""},
    {label:"Double+",count:counts.double,icon:""},
  ].filter(stat=>stat.count>0);
}
