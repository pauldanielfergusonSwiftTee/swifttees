"use client";
import {useEffect,useState} from "react";
import type {JourneyBoard} from "@/lib/finale-journey";

export default function FinaleJourney({boards}:{boards:JourneyBoard[]}) {
  const [boardIndex,setBoardIndex]=useState(0);
  const [step,setStep]=useState(0);
  const [playing,setPlaying]=useState(false);
  const board=boards[boardIndex]??boards[0];
  const max=Math.max(0,(board?.steps.length??1)-1);
  const index=Math.min(step,max);
  const current=board?.steps[index];
  useEffect(()=>{
    if(!playing)return;
    if(index>=max){setPlaying(false);return;}
    const timer=window.setTimeout(()=>setStep(i=>Math.min(max,i+1)),950);
    return ()=>window.clearTimeout(timer);
  },[playing,index,max]);
  if(!board||!current)return <p className="py-3 text-sm text-emerald-100">No recorded score progression.</p>;
  const rowHeight=46;
  return <div className="finale-rise overflow-hidden rounded-2xl border border-[#e8cc88]/40 bg-white/5 p-3 text-left">
    <div className="flex items-start justify-between gap-2">
      <div><p className="text-[10px] font-black uppercase tracking-widest text-[#e8cc88]">The leaderboard journey</p><h3 className="mt-1 text-lg font-black">How the lead changed</h3></div>
      <span className="rounded-lg bg-[#f4d785] px-2 py-1.5 text-xs font-black text-green-950">{current.label}</span>
    </div>
    {boards.length>1&&<div role="group" aria-label="Journey leaderboard" className="mt-2 grid grid-cols-2 gap-1 rounded-lg bg-black/15 p-1">{boards.map((b,i)=><button type="button" key={b.label} aria-pressed={i===boardIndex} onClick={()=>{setBoardIndex(i);setPlaying(false);}} className={`rounded-md py-2 text-xs font-bold ${i===boardIndex?"bg-[#f4d785] text-green-950":"text-white"}`}>{b.label}</button>)}</div>}
    <div className="mt-3 grid grid-cols-[32px_minmax(0,1fr)_56px] items-center gap-1 border-b border-white/15 pb-1 text-[10px] font-bold uppercase tracking-wide text-emerald-100/80"><span className="text-center">#</span><span>{board.label==="Pairs"?"Pair":board.label==="Teams"?"Team":"Player"}</span><span className="pr-1 text-right">Points</span></div>
    <div className="relative overflow-hidden" style={{height:current.rows.length*rowHeight}} role="list" aria-label="Leaderboard at selected hole">
      {current.rows.map((row,i)=><div key={row.id} role="listitem" className={`absolute inset-x-0 top-0 grid grid-cols-[32px_minmax(0,1fr)_56px] items-center gap-1 rounded-lg border-b border-white/10 px-0.5 transition-transform duration-500 ease-in-out motion-reduce:transition-none ${row.position===1?"bg-[#f4d785]/15":"bg-[#133a2a]"}`} style={{height:rowHeight-3,transform:`translateY(${i*rowHeight}px)`}}>
        <span className="text-center text-xs font-black tabular-nums text-[#f4d785]">{row.position??"–"}</span>
        <div className="min-w-0"><span className="block truncate text-sm font-black" title={row.name}>{row.name}</span>{row.movement!==0&&<span className={`text-[10px] font-bold ${row.movement>0?"text-emerald-300":"text-red-300"}`}>{row.movement>0?"▲ "+row.movement:"▼ "+Math.abs(row.movement)} {Math.abs(row.movement)===1?"place":"places"}</span>}</div>
        <span className="pr-1 text-right text-lg font-black tabular-nums">{row.position===null?"–":row.points}</span>
      </div>)}
    </div>
    <div className="mt-2 rounded-xl bg-black/15 p-2">
      <div className="flex justify-between text-[10px] font-semibold text-emerald-100"><span>Start</span><span>{index} / {max} holes</span><span>Finish</span></div>
      <input type="range" min={0} max={max} step={1} value={index} aria-label="Replay through holes" aria-valuetext={current.label} onChange={event=>{setPlaying(false);setStep(Number(event.target.value));}} className="my-2 h-7 w-full accent-[#f4d785]"/>
      <div className="grid grid-cols-[1fr_1.5fr_1fr] gap-1.5"><button type="button" disabled={index===0} onClick={()=>{setPlaying(false);setStep(i=>Math.max(0,i-1));}} className="rounded-lg border border-white/25 py-2 text-xs font-bold disabled:opacity-30">‹ Hole</button><button type="button" onClick={()=>{if(playing){setPlaying(false);return;}if(index>=max)setStep(0);setPlaying(true);}} className="rounded-lg bg-[#f4d785] py-2 text-sm font-black text-green-950">{playing?"Ⅱ Pause":index===max?"↻ Replay":"▶ Play"}</button><button type="button" disabled={index===max} onClick={()=>{setPlaying(false);setStep(i=>Math.min(max,i+1));}} className="rounded-lg border border-white/25 py-2 text-xs font-bold disabled:opacity-30">Hole ›</button></div>
    </div>
    <p className="mt-2 text-[10px] leading-snug text-emerald-100/75">Positions compare everyone through the same hole, not the time their scores were entered.</p>
  </div>;
}
