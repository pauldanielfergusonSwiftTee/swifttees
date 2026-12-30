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

function shotStyle(h: HoleCard) {
  if (h.locked) return "bg-red-50 text-red-700";
  if (h.gross == null) return "text-slate-400";
  if (h.gross === 0 || !h.par) return "bg-slate-100 text-slate-800";
  const relative = h.gross - h.par;
  if (relative <= -2) return "bg-emerald-700 text-white";
  if (relative === -1) return "bg-emerald-100 text-emerald-900";
  if (relative === 0) return "bg-slate-100 text-slate-800";
  return "bg-amber-100 text-amber-900";
}

function hiddenCell(label: string) {
  return <span aria-label={label} className="text-red-700 select-none">●</span>;
}

export function HiddenPoints() {
  return <span role="img" aria-label="Points hidden until reveal" className="inline-block rounded bg-red-100 px-1.5 text-red-800"><span aria-hidden="true" className="select-none font-black tracking-widest blur-[3px]">•••</span></span>;
}

function NineScorecard({holes, index, hidePoints}:{holes:HoleCard[];index:number;hidePoints:boolean}) {
  const played = holes.filter(h => h.gross !== null).length;
  const points = holes.reduce((sum,h) => sum + (h.points ?? 0) + h.bonus,0);
  const gross = holes.reduce((sum,h) => sum + (h.gross ?? 0),0);
  const hasPoints = holes.some(h => h.points !== null || h.bonus > 0);
  const locked = holes.some(h => h.locked);
  return <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
    <div className="flex items-center justify-between gap-2 bg-slate-50 px-2 py-2">
      <h4 className="text-xs font-black text-slate-800">{index === 0 ? "Front 9" : "Back 9"}</h4>
      <div className="flex items-center gap-1.5 text-[10px] font-semibold">
        {played > 0 || hasPoints ? <>
          <span className="text-slate-600">{gross} shots</span>
          <span className="rounded bg-green-100 px-1.5 py-0.5 font-black text-green-900">{hidePoints ? <HiddenPoints/> : `${points} pts`}</span>
        </> : <span className="text-slate-500">{locked ? "Finale locked" : "Not started"}</span>}
      </div>
    </div>
    <table className="w-full table-fixed border-collapse text-center tabular-nums" aria-label={index===0 ? "Front nine scorecard" : "Back nine scorecard"}>
      <thead className="bg-[#145044] text-white">
        <tr>
          <th scope="col" className="w-[43px] border-r border-white/15 px-1 py-2 text-left text-[10px] font-black uppercase tracking-wide">Hole</th>
          {holes.map(h => <th key={h.hole} scope="col" className="border-l border-white/15 py-2 text-xs font-black">{h.hole}</th>)}
        </tr>
      </thead>
      <tbody>
        <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
          <th scope="row" className="border-r border-slate-200 px-1 py-1.5 text-left text-[10px] font-semibold">Par</th>
          {holes.map(h => <td key={h.hole} className="border-l border-slate-200/70 py-1.5 text-[11px] font-medium">{h.par || "–"}</td>)}
        </tr>
        <tr className="border-b border-slate-200">
          <th scope="row" className="border-r border-slate-200 px-1 py-2 text-left text-[10px] font-bold text-slate-700">Shots</th>
          {holes.map(h => <td key={h.hole} className="border-l border-slate-200/70 p-[2px]"><span className={`flex h-7 items-center justify-center rounded-[4px] text-[13px] font-bold ${shotStyle(h)}`}>{h.locked ? hiddenCell("Hidden score") : h.gross ?? "–"}</span></td>)}
        </tr>
        <tr className="border-t-2 border-green-800 bg-green-50 text-green-950">
          <th scope="row" className="border-r border-green-800 bg-green-800 px-1 py-2.5 text-left text-[10px] font-black text-white">Points</th>
          {holes.map(h => <td key={h.hole} className={`border-l border-green-200/80 py-2.5 text-sm font-black ${h.locked ? "bg-red-50 text-red-700" : h.points == null && !h.bonus ? "text-slate-400" : "text-green-950"}`}>{h.locked ? hiddenCell("Hidden points") : h.points != null || h.bonus ? hidePoints ? <HiddenPoints/> : (h.points ?? 0)+h.bonus : "–"}</td>)}
        </tr>
      </tbody>
    </table>
  </div>;
}

export default function LeaderboardScorecard({rounds,hidePoints=false}:{rounds:LeaderboardRoundCard[];hidePoints?:boolean}) {
  if (!rounds.length) return <p className="py-3 text-center text-xs text-slate-500">Scorecard will appear when available.</p>;
  return <div className="space-y-3">
    {rounds.map((round) => <section key={round.number} className="overflow-hidden rounded-xl border border-green-950/15 bg-white shadow-sm">
      <div className="flex items-center justify-between gap-2 bg-[#f4f8f3] px-3 py-2.5">
        <div className="min-w-0">
          <h3 className="text-xs font-black text-green-950">Round {round.number} · {round.course}</h3>
          <p className="mt-1 text-[11px] text-slate-600">{round.gross} gross shots{!hidePoints && round.bonusPoints > 0 ? ` · +${round.bonusPoints} bonus pts` : ""}</p>
        </div>
        <div className="shrink-0 rounded-lg bg-green-800 px-2.5 py-1.5 text-center text-white">
          <p className="text-lg font-black leading-none tabular-nums">{hidePoints ? <HiddenPoints/> : round.scorePoints + round.bonusPoints}</p>
          <p className="mt-0.5 text-[9px] font-bold uppercase tracking-wide">Points</p>
        </div>
      </div>
      <div className="space-y-2 p-2">
        {[round.holes.slice(0,9),round.holes.slice(9)].map((holes,index) => <NineScorecard key={index} holes={holes} index={index} hidePoints={hidePoints}/>)}
        {round.holes.some(h=>h.gross !== null && h.gross > 0 && h.par > 0) && <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 py-1 text-[10px] font-semibold text-slate-600" aria-label="Gross score colour key">
          <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-emerald-700"/>Eagle+</span>
          <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-emerald-100 border border-emerald-300"/>Birdie</span>
          <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm border border-slate-300 bg-slate-100"/>Par</span>
          <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-amber-100 border border-amber-300"/>Over par</span>
        </div>}
        {round.holes.some(h=>h.locked) && <p className="rounded-md bg-red-50 p-2 text-[10px] font-black text-red-700">🔒 Final holes hidden until reveal.</p>}
      </div>
    </section>)}
  </div>;
}
