"use client";
import { useState } from "react";
import Link from "next/link";
import GpsShotTracker from "@/components/GpsShotTracker";

export default function ShotTrackerPage(){
  const [courseDraft,setCourseDraft]=useState("");
  const [playerDraft,setPlayerDraft]=useState("");
  const [session,setSession]=useState<{course:string;players:{id:string;name:string}[];key:string}|null>(null);
  const [hole,setHole]=useState(1);
  return <main className="mx-auto min-h-screen max-w-lg space-y-3 bg-[#f5f8f3] px-3 pb-36 pt-5 text-slate-900">
    <Link href="/more" className="text-sm font-bold text-emerald-800">‹ More</Link>
    <header><p className="text-xs font-bold uppercase tracking-widest text-emerald-700">Swift Tees</p><h1 className="text-3xl font-black text-emerald-950">Shot tracker</h1><p className="text-sm text-slate-600">Measure drives and nearest-pin shots on any course. No map required.</p></header>
    <Link href="/live-scoring-v2" className="flex min-h-12 items-center justify-between rounded-2xl bg-emerald-900 px-4 py-3 font-black text-white"><span>🏆 Track shots in a live event</span><span>›</span></Link>
    {!session?<form className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4" onSubmit={e=>{
      e.preventDefault();
      const names=Array.from(new Map(playerDraft.split(/[,\n]/).map(n=>n.trim()).filter(Boolean).slice(0,30).map(n=>[n.toLowerCase(),n])).values());
      if(!courseDraft.trim()||!names.length)return;
      const today=new Intl.DateTimeFormat("en-CA",{year:"numeric",month:"2-digit",day:"2-digit",timeZone:"Europe/London"}).format(new Date());
      setSession({course:courseDraft.trim(),players:names.map(name=>({id:name.toLowerCase(),name})),key:today+":"+courseDraft.trim().toLowerCase()});
    }}>
      <h2 className="text-lg font-black text-emerald-950">Casual round / practice</h2>
      <label className="block text-sm font-bold text-slate-600">Course<input required maxLength={100} className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 px-3 text-base text-slate-900" placeholder="e.g. Shaw Hill" value={courseDraft} onChange={e=>setCourseDraft(e.target.value)}/></label>
      <label className="block text-sm font-bold text-slate-600">Players (separated by commas)<input required maxLength={500} className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 px-3 text-base text-slate-900" placeholder="Paul, Adam, Stu" value={playerDraft} onChange={e=>setPlayerDraft(e.target.value)}/></label>
      <button className="min-h-12 w-full rounded-xl bg-emerald-800 font-black text-white" type="submit">Start / resume today’s session</button>
      <p className="text-xs text-slate-500">Practice measurements are stored only on this phone. Event measurements are shared when entered via Scorecards.</p>
    </form>:<>
      <div className="flex items-center justify-between gap-2 rounded-2xl border bg-white p-3"><div><p className="font-bold text-emerald-950">{session.course}</p><button type="button" onClick={()=>{setSession(null);setHole(1);}} className="text-xs font-bold text-emerald-700">Change course / players</button></div><label className="flex items-center gap-2 text-sm font-bold">Hole<select className="min-h-11 rounded-xl border px-3" value={hole} onChange={e=>setHole(Number(e.target.value))}>{Array.from({length:18},(_,i)=><option key={i+1}>{i+1}</option>)}</select></label></div>
      <GpsShotTracker key={session.key+":"+hole} course={session.course} round={1} hole={hole} players={session.players} practiceKey={session.key}/>
    </>}
  </main>;
}
