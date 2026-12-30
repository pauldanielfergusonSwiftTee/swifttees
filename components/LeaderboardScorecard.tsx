import type { ReactNode } from "react";

type HoleCard = { hole: number; par: number; gross: number | null; points: number | null; bonus: number; locked: boolean };
export type LeaderboardRoundCard = { number: number; course: string; holes: HoleCard[]; scorePoints: number; bonusPoints: number; gross: number };

export function buildLeaderboardScorecard(round: any, rows: any[], bonuses: any[], cutoff: number): LeaderboardRoundCard {
  // Only permitted score rows are passed in. Independently mask the cutoff as a second safeguard.
  const holes = Array.from({length:18}, (_,i): HoleCard => {
    const hole = i+1;
    const par = Number(round.holes?.find((h:any) => Number(h.hole ?? h.hole_number ?? h.number) === hole)?.par ?? 0);
    if (hole > cutoff) return {hole, par, gross:null, points:null, bonus:0, locked:true};
    const matching = rows.filter((r) => Number(r.hole_number) === hole && r.gross_score != null);
    const score = matching.sort((a,b) => String(b.updated_at ?? "").localeCompare(String(a.updated_at ?? "")))[0];
    const bonus = bonuses.filter(b => Number(b.hole_number ?? b.hole) === hole).reduce((sum,b) => sum + Number(b.points ?? 0),0);
    return {hole,par,gross:score ? Number(score.gross_score) : null,points:score ? Number(score.points ?? 0) : null,bonus,locked:false};
  });
  return {
    number:Number(round.roundNumber ?? round.round_number ?? round.id),
    course:String(round.courseName ?? round.course ?? "Round"),
    holes,
    scorePoints:holes.reduce((sum,h) => sum+(h.points ?? 0),0),
    bonusPoints:holes.reduce((sum,h) => sum+h.bonus,0),
    gross:holes.reduce((sum,h) => sum+(h.gross ?? 0),0)
  };
}

function Cell({children, className=""}:{children:ReactNode;className?:string}) {
  return <div className={`flex min-w-0 items-center justify-center rounded-md py-1 text-[11px] font-semibold tabular-nums ${className}`}>{children}</div>;
}

export default function LeaderboardScorecard({rounds}:{rounds:LeaderboardRoundCard[]}) {
  if (!rounds.length) return <p className="py-3 text-center text-xs text-slate-500">Scorecard will appear when available.</p>;
  return <div className="space-y-2">
    {rounds.map((round) => <section key={round.number} className="rounded-xl border border-green-950/10 bg-white p-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="min-w-0 text-xs font-black text-green-950">Round {round.number} · {round.course}</h3>
        <span className="shrink-0 text-xs font-black text-green-800">{round.scorePoints + round.bonusPoints} pts</span>
      </div>
      {[round.holes.slice(0,9),round.holes.slice(9)].map((holes,index) => <div key={index} className="mt-2 grid grid-cols-[40px_repeat(9,minmax(0,1fr))] gap-[2px]" aria-label={index===0 ? "Front nine":"Back nine"}>
        <Cell className="text-slate-500">Hole</Cell>{holes.map(h => <Cell key={h.hole} className="bg-slate-100 text-slate-600">{h.hole}</Cell>)}
        <Cell className="text-slate-500">Par</Cell>{holes.map(h => <Cell key={h.hole} className="text-slate-500">{h.par || "–"}</Cell>)}
        <Cell className="text-slate-500">Shots</Cell>{holes.map(h => <Cell key={h.hole} className={h.locked ? "bg-red-50 text-red-700" : h.gross == null ? "bg-slate-50 text-slate-400" : h.gross > 0 && h.par > 0 && h.gross < h.par ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-800"}>{h.locked ? <span aria-label="Hidden score">•</span> : h.gross ?? "–"}</Cell>)}
        <Cell className="text-green-800">Pts</Cell>{holes.map(h => <Cell key={h.hole} className={h.locked ? "bg-red-50 text-red-700" : h.points == null && !h.bonus ? "text-slate-400" : "bg-green-50 text-green-900"}>{h.locked ? <span aria-label="Hidden points">•</span> : h.points != null || h.bonus ? (h.points ?? 0)+h.bonus : "–"}</Cell>)}
      </div>)}
      <div className="mt-2 flex flex-wrap gap-x-2 text-[10px] font-medium text-slate-500"><span>{round.gross} gross shots</span><span>· {round.scorePoints} scoring pts</span>{round.bonusPoints>0 && <span>· +{round.bonusPoints} bonus pts</span>}</div>
      {round.holes.some(h=>h.locked) && <p className="mt-1 text-[10px] font-black text-red-700">🔒 Final holes hidden until reveal.</p>}
    </section>)}
  </div>;
}
