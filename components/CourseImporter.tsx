"use client";
import {useEffect,useState} from "react";
import type {CourseDefinition,CourseHole} from "@/lib/courses";
import type {CourseSearchResult} from "@/lib/course-import";

async function call(action:string,extra:Record<string,unknown>={}){
  const response=await fetch("/api/course-library",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,...extra}),cache:"no-store"});
  const data=await response.json();
  if(!response.ok)throw Error(data.error??"Course library unavailable.");
  return data;
}
export default function CourseImporter({onLibrary,onSelect}:{onLibrary:(courses:CourseDefinition[])=>void;onSelect:(course:CourseDefinition)=>void}){
  const [open,setOpen]=useState(false);
  const [unlocked,setUnlocked]=useState(false);
  const [configured,setConfigured]=useState(false);
  const [password,setPassword]=useState("");
  const [query,setQuery]=useState("");
  const [results,setResults]=useState<CourseSearchResult[]>([]);
  const [tees,setTees]=useState<CourseDefinition[]>([]);
  const [draft,setDraft]=useState<CourseDefinition|null>(null);
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  const [saved,setSaved]=useState<CourseDefinition[]>([]);
  function sync(data:any){const courses=data.courses??[];setSaved(courses);onLibrary(courses);setConfigured(Boolean(data.configured));setUnlocked(true);}
  useEffect(()=>{let active=true;call("list").then(data=>{if(active)sync(data);}).catch(()=>{});return()=>{active=false;};},[]);
  async function run(fn:()=>Promise<void>){if(busy)return;setBusy(true);setMessage("");try{await fn();}catch(error){const msg=error instanceof Error?error.message:"Could not complete request.";setMessage(msg);if(msg.includes("Unlock the course library"))setUnlocked(false);}finally{setBusy(false);}}
  const button="rounded-lg bg-green-800 px-3 py-2 text-sm font-bold text-white disabled:opacity-50";
  const input="min-w-0 rounded-lg border border-slate-300 bg-white px-2 py-2 text-base text-green-950";
  function edit(index:number,field:keyof Omit<CourseHole,"hole">,value:string){setDraft(prev=>prev?{...prev,holes:prev.holes.map((h,i)=>i===index?{...h,[field]:Number(value)}:h)}:null);}
  return <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50 p-2">
    <button type="button" aria-expanded={open} className="flex w-full items-center justify-between gap-2 rounded-lg px-1 py-1 text-left text-sm font-bold text-green-800" onClick={()=>setOpen(v=>!v)}><span>＋ Import or find a saved course</span><span>{open?"−":"+"}</span></button>
    {open&&<div className="mt-2 space-y-2">
      {!unlocked?<div className="space-y-2"><p className="text-xs text-slate-600">Unlock with your Swift Tees admin password.</p><div className="flex gap-1"><input type="password" aria-label="Admin password" placeholder="Admin password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} className={input+" w-full"}/><button type="button" className={button} disabled={busy||!password} onClick={()=>run(async()=>{const data=await call("unlock",{password});setPassword("");sync(data);})}>Unlock</button></div></div>:<>
        {saved.length>0&&<div className="space-y-1"><p className="text-xs font-bold text-slate-600">Saved imported courses</p>{saved.map(course=><button key={course.id} type="button" onClick={()=>{onSelect(course);setOpen(false);}} className="flex w-full items-center justify-between rounded-lg border border-slate-200 bg-white p-2 text-left text-sm font-bold text-green-950"><span>{course.shortName}</span><span className="text-xs text-green-700">Use</span></button>)}</div>}
        {!configured?<p className="rounded-lg bg-amber-50 px-2 py-2 text-xs font-semibold text-amber-900">Search is not connected yet. Add the free GolfCourseAPI key in Vercel; existing courses still work.</p>:<>
          <div className="flex gap-1"><input aria-label="Search golf courses" placeholder="e.g. Shaw Hill" value={query} onChange={e=>setQuery(e.target.value)} className={input+" w-full"} onKeyDown={e=>{if(e.key==="Enter"&&query.trim().length>=3){e.preventDefault();run(async()=>{setTees([]);setDraft(null);setResults((await call("search",{query})).results);});}}}/><button type="button" className={button} disabled={busy||query.trim().length<3} onClick={()=>run(async()=>{setTees([]);setDraft(null);const data=await call("search",{query});setResults(data.results);if(!data.results.length)setMessage("No courses found. Try the club name.");})}>Search</button></div>
          {results.map(result=><button type="button" key={result.id} disabled={busy} onClick={()=>run(async()=>{setDraft(null);const data=await call("details",{id:result.id});setTees(data.tees);if(!data.tees.length)setMessage("No complete 18-hole tees found for this course.");})} className="block w-full rounded-lg border border-slate-200 bg-white p-2 text-left"><span className="block text-sm font-bold text-green-950">{result.name}</span><span className="text-xs text-slate-500">{[result.club,result.location].filter(Boolean).join(" · ")}</span></button>)}
          {tees.length>0&&<div><label className="text-xs font-bold text-slate-600">Choose tee</label><select value={draft?.id??""} onChange={e=>setDraft(tees.find(t=>t.id===e.target.value)??null)} className={input+" mt-1 w-full"}><option value="">Select tee</option>{tees.map(t=><option key={t.id} value={t.id}>{t.teeName} ({t.teeGroup}) · {t.yards} yds</option>)}</select></div>}
          {draft&&<div className="space-y-2 rounded-lg border border-emerald-200 bg-white p-2">
            <h4 className="text-sm font-black text-green-950">{draft.name} · {draft.teeName}</h4>
            <p className="text-xs text-slate-600">Par {draft.holes.reduce((a,h)=>a+h.par,0)} · {draft.holes.reduce((a,h)=>a+h.yards,0)} yards{draft.slopeRating?" · Slope "+draft.slopeRating:""}{draft.courseRating?" · Rating "+draft.courseRating:""}. Check the scorecard and correct any errors before saving.</p>
            <div className="grid grid-cols-[30px_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)] gap-1 text-center text-xs font-bold text-slate-600"><span>Hole</span><span>Par</span><span>Yards</span><span>SI</span>{draft.holes.map((h,i)=><div key={i} className="contents"><span className="self-center">{h.hole}</span>{(["par","yards","strokeIndex"] as const).map(field=><input key={field} aria-label={"Hole "+h.hole+" "+field} type="number" inputMode="numeric" value={h[field]||""} onChange={e=>edit(i,field,e.target.value)} className="min-w-0 w-full rounded border border-slate-300 bg-slate-50 px-0.5 py-1.5 text-center text-base text-green-950"/>)}</div>)}</div>
            <button type="button" disabled={busy} className={button+" w-full"} onClick={()=>run(async()=>{const data=await call("save",{course:draft});setSaved(data.courses);onLibrary(data.courses);onSelect(data.course);setMessage(data.existing?"Already saved — using existing scorecard.":"Course saved and selected.");setOpen(false);})}>Confirm &amp; save course</button>
          </div>}
        </>}
      </>}
      {busy&&<p role="status" className="text-xs text-slate-600">Working…</p>}
    </div>}
    {message&&<p role="status" className="mt-1 text-xs font-semibold text-slate-700">{message}</p>}
  </div>;
}
