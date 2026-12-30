import type { LeaderboardRoundCard } from "@/components/LeaderboardScorecard";

export type JourneyUnit = {id:string;name:string;points:number;cards:LeaderboardRoundCard[];team?:string};
export type JourneyRow = {id:string;name:string;points:number;position:number|null;movement:number};
export type JourneyStep = {label:string;rows:JourneyRow[]};
export type JourneyBoard = {label:string;steps:JourneyStep[]};

export function buildFinaleJourney(units:JourneyUnit[], rounds:number[], pairEvent:boolean, withTeams:boolean):JourneyBoard[] {
  const orderedRounds=[...new Set(rounds.filter(Number.isFinite))].sort((a,b)=>a-b);
  if(!orderedRounds.length||!units.length)return [];
  const checkpoints=orderedRounds.flatMap(round=>Array.from({length:18},(_,i)=>({round,hole:i+1})));
  const labels=["Tee off",...checkpoints.map(({round,hole},i)=>(orderedRounds.length>1?"R"+round+" · ":"")+"Hole "+hole+(i===checkpoints.length-1?" · Finish":""))];
  const unitRuns=units.map(unit=>{
    let total=0;
    let started=false;
    const points=[0];
    const played=[false];
    checkpoints.forEach(({round,hole},i)=>{
      const h=unit.cards.find(card=>card.number===round)?.holes.find(h=>h.hole===hole);
      if(h && !h.locked){
        total+=(h.points??0)+h.bonus;
        if(h.gross!==null||h.bonus>0)started=true;
      }
      // The final checkpoint uses the official standings, including any scoring adjustments.
      points.push(i===checkpoints.length-1?unit.points:total);
      played.push(started||(i===checkpoints.length-1&&unit.points!==0));
    });
    return {unit,points,played};
  });
  type Run = {id:string;name:string;points:number[];played:boolean[]};
  function makeBoard(label:string,runs:Run[]):JourneyBoard {
    let previous=new Map<string,number|null>();
    const steps=labels.map((label,i)=>{
      const ordered=runs.map(run=>({id:run.id,name:run.name,points:run.points[i],started:run.played[i]}))
        .sort((a,b)=>Number(b.started)-Number(a.started)||b.points-a.points||a.name.localeCompare(b.name));
      const rows=ordered.map(row=>{
        const position=row.started?1+ordered.filter(other=>other.started&&other.points>row.points).length:null;
        const prior=previous.get(row.id);
        return {id:row.id,name:row.name,points:row.points,position,movement:prior!=null&&position!=null?prior-position:0};
      });
      previous=new Map(rows.map(row=>[row.id,row.position]));
      return {label,rows};
    });
    return {label,steps};
  }
  const boards=[makeBoard(pairEvent?"Pairs":"Individuals",unitRuns.map(run=>({id:run.unit.id,name:run.unit.name,points:run.points,played:run.played})))];
  if(withTeams&&!pairEvent){
    const grouped=new Map<string,Run>();
    for(const run of unitRuns){
      const team=run.unit.team||"No Team";
      const existing=grouped.get(team)??{id:team,name:team,points:labels.map(()=>0),played:labels.map(()=>false)};
      run.points.forEach((points,i)=>{existing.points[i]+=points;existing.played[i]=existing.played[i]||run.played[i];});
      grouped.set(team,existing);
    }
    if(grouped.size>1)boards.unshift(makeBoard("Teams",[...grouped.values()]));
  }
  return boards;
}
