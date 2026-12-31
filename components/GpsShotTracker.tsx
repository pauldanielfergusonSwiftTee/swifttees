"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";

type Kind = "drive" | "ctp";
type Fix = { lat: number; lon: number; accuracy: number };
type Player = { id: string; name: string };
type Shot = { id: string; player_id: string | number; player_name: string; hole_number: number; round_number: number; kind: Kind; distance_m: number | string; method: "gps" | "manual"; uncertainty_m: number | string | null; created_at: string };
type Props = {
  eventSlug?: string;
  round: number;
  hole: number;
  course: string;
  players: Player[];
  practiceKey?: string;
  bonusKind?: Kind;
  onPickWinner?: (id: string) => void;
};
const button = "min-h-11 rounded-xl border border-emerald-200 bg-white px-3 py-2 text-sm font-bold text-emerald-950 disabled:opacity-50";
const primary = "min-h-11 rounded-xl bg-emerald-800 px-3 py-2 text-sm font-black text-white disabled:opacity-50";
const field = "min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900";
const rad = (n: number) => n * Math.PI / 180;
export function distanceMeters(a: Fix, b: Fix) {
  const x = Math.sin(rad(b.lat-a.lat)/2)**2 + Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(rad(b.lon-a.lon)/2)**2;
  return 6371000 * 2 * Math.asin(Math.sqrt(Math.max(0,Math.min(1,x))));
}
function formatDistance(m: number | string, kind: Kind) {
  return kind === "drive" ? Math.round(Number(m)/0.9144)+" yds" : (Number(m)/0.3048).toFixed(1)+" ft";
}
function latestShots(rows: Shot[]) {
  const latest = new Map<string,Shot>();
  [...rows].sort((a,b)=>b.created_at.localeCompare(a.created_at)||b.id.localeCompare(a.id)).forEach(r=>{
    const key=[r.round_number,r.hole_number,r.kind,r.player_id].join(":");
    if (!latest.has(key)) latest.set(key,r);
  });
  return [...latest.values()];
}
export default function GpsShotTracker({eventSlug, round, hole, course, players, practiceKey, bonusKind, onPickWinner}: Props) {
  const [kind,setKind] = useState<Kind>(bonusKind ?? "drive");
  const [player,setPlayer] = useState(players[0]?.id ?? "");
  const [anchors,setAnchors] = useState<Partial<Record<Kind,Fix>>>({});
  const [ball,setBall] = useState<Fix|null>(null);
  const [manual,setManual] = useState("");
  const [method,setMethod] = useState<"gps"|"manual">("gps");
  const [busy,setBusy] = useState(false);
  const [saving,setSaving] = useState(false);
  const [loading,setLoading] = useState(true);
  const [message,setMessage] = useState("");
  const [error,setError] = useState("");
  const [rows,setRows] = useState<Shot[]>([]);
  const alive = useRef(true);
  const lock = useRef(false);
  const saveLock = useRef(false);
  const storage = "swifttees-gps-shots-v1:"+ (practiceKey ?? course.toLowerCase());
  const anchor = anchors[kind];
  const measurement = method==="manual" ? (manual.trim()==="" ? NaN : Number(manual)*(kind==="drive"?0.9144:0.3048)) : anchor && ball ? distanceMeters(anchor,ball) : NaN;
  const uncertainty = method==="gps" && anchor && ball ? anchor.accuracy+ball.accuracy : null;
  const legal = Number.isFinite(measurement) && measurement >= 0 && measurement <= (kind==="drive"?700:100);
  const selected = players.find(p=>p.id===player);
  const refresh = useCallback(async()=>{
    try {
      if(eventSlug){
        const {data,error:err}=await supabase.from("gps_shot_measurements").select("*").eq("event_slug",eventSlug).order("created_at",{ascending:false}).limit(5000);
        if(err) throw err;
        if(alive.current) setRows((data??[]) as Shot[]);
      } else {
        const data=JSON.parse(localStorage.getItem(storage)??"[]");
        if(alive.current) setRows(Array.isArray(data)?data:[]);
      }
    }catch(e){if(alive.current)setError("Could not load measurements. "+(e instanceof Error?e.message:"Check your connection."));}
    finally{if(alive.current)setLoading(false);}
  },[eventSlug,storage]);
  useEffect(()=>{
    alive.current=true;
    void refresh();
    const id=eventSlug?window.setInterval(()=>void refresh(),12000):undefined;
    return()=>{alive.current=false;if(id!==undefined) window.clearInterval(id);};
  },[eventSlug,refresh]);
  function switchKind(next:Kind){setKind(next);setBall(null);setManual("");setMessage("");setError("");setMethod("gps");}
  function choosePlayer(next:string){setPlayer(next);setBall(null);setManual("");setMessage("");setError("");}
  function mark(which:"anchor"|"ball"){
    if(lock.current||saving) return;
    if(!navigator.geolocation){setError("GPS is unavailable. Use manual entry.");return;}
    lock.current=true;setBusy(true);setError("");setMessage("");
    navigator.geolocation.getCurrentPosition(pos=>{
      lock.current=false;
      if(!alive.current)return;
      setBusy(false);
      const {latitude:lat,longitude:lon,accuracy}=pos.coords;
      if(!Number.isFinite(accuracy)||accuracy<0||accuracy>10||Date.now()-pos.timestamp>30000){setError("GPS accuracy is too low. Wait outdoors for a better fix, or enter the distance manually.");return;}
      const fix={lat,lon,accuracy};
      if(which==="anchor"){setAnchors(a=>({...a,[kind]:fix}));setBall(null);setMessage((kind==="drive"?"Tee":"Pin")+" position marked. ±"+Math.ceil(accuracy)+" m.");}
      else{setBall(fix);setMessage("Ball marked. Check the measurement before saving.");}
    },err=>{
      lock.current=false;
      if(!alive.current)return;
      setBusy(false);setError(err.code===1?"Location permission denied. Enable precise location or use manual entry.":"GPS could not get a fix. Try again outdoors or enter manually.");
    },{enableHighAccuracy:true,maximumAge:0,timeout:20000});
  }
  async function save(){
    if(!legal||!selected||saveLock.current||busy)return;
    saveLock.current=true;setSaving(true);setError("");setMessage("");
    const entry: Shot={id:crypto.randomUUID(),player_id:eventSlug?Number(selected.id):selected.id,player_name:selected.name,round_number:round,hole_number:hole,kind,distance_m:Math.round(measurement*1000)/1000,method,uncertainty_m:uncertainty===null?null:Math.round(uncertainty*100)/100,created_at:new Date().toISOString()};
    try{
      if(eventSlug){
        const {created_at: _date,...payload}=entry;
        const {error:err}=await supabase.from("gps_shot_measurements").insert({...payload,event_slug:eventSlug});
        if(err)throw err;
      }else{
        const old=JSON.parse(localStorage.getItem(storage)??"[]");
        localStorage.setItem(storage,JSON.stringify([entry,...(Array.isArray(old)?old:[])]));
      }
      if(!alive.current)return;
      setRows(old=>[entry,...old]);setBall(null);setManual("");setMessage("Saved "+selected.name+" · "+formatDistance(entry.distance_m,kind));
      void refresh();
    }catch(e){if(alive.current)setError("Not saved. "+(e instanceof Error?e.message:"Check your connection and try again."));}
    finally{saveLock.current=false;if(alive.current)setSaving(false);}
  }
  const relevant=latestShots(rows).filter(r=>r.round_number===round&&r.hole_number===hole&&r.kind===kind).sort((a,b)=>kind==="drive"?Number(b.distance_m)-Number(a.distance_m):Number(a.distance_m)-Number(b.distance_m));
  const best=latestShots(rows).filter(r=>r.kind==="drive"&&String(r.player_id)===player).reduce<number>((m,r)=>Math.max(m,Number(r.distance_m)),0);
  const winner=relevant[0];
  const uncertain=kind==="ctp" && relevant.some(r=>r.method==="gps");
  return (
    <div className="space-y-3 rounded-2xl border border-emerald-200 bg-[#f5f8f3] p-3 text-slate-900">
      <div className="flex items-center justify-between gap-2"><div><h3 className="text-base font-black text-emerald-950">GPS shot tracker</h3><p className="text-xs text-slate-600">{course || "Any course"} · Hole {hole}</p></div><span className="rounded-full bg-emerald-100 px-2 py-1 text-[10px] font-bold text-emerald-900">{eventSlug?"Event shared":"On this phone"}</span></div>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" disabled={busy||saving} aria-pressed={kind==="drive"} className={kind==="drive"?primary:button} onClick={()=>switchKind("drive")}>🚀 Longest drive</button>
        <button type="button" disabled={busy||saving} aria-pressed={kind==="ctp"} className={kind==="ctp"?primary:button} onClick={()=>switchKind("ctp")}>🎯 Nearest pin</button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className={method==="gps"?primary:button} aria-pressed={method==="gps"} disabled={busy||saving} onClick={()=>{setMethod("gps");setManual("");setError("");}}>GPS marks</button>
        <button type="button" className={method==="manual"?primary:button} aria-pressed={method==="manual"} disabled={busy||saving} onClick={()=>{setMethod("manual");setBall(null);setError("");}}>Manual distance</button>
      </div>
      {kind==="ctp"&&<p className="rounded-xl bg-amber-50 p-2 text-xs font-medium text-amber-900">For close results, use a tape or rangefinder and enter the measured feet. Phone GPS is only an estimate.</p>}
      {method==="gps"&&<button type="button" disabled={busy||saving} className={button+" w-full"} onClick={()=>mark("anchor")}>{anchor?"✓ "+(kind==="drive"?"Tee":"Pin")+" marked (±"+Math.ceil(anchor.accuracy)+" m) · Re-mark":"1. Mark "+(kind==="drive"?"tee position":"actual pin")}</button>}
      <label className="block text-xs font-bold text-slate-600">Player<select className={field+" mt-1"} value={player} disabled={busy||saving} onChange={e=>choosePlayer(e.target.value)}><option value="">Choose player</option>{players.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
      {method==="gps"?<button type="button" className={primary+" w-full"} disabled={!anchor||!selected||busy||saving} onClick={()=>mark("ball")}>{busy?"Getting GPS fix…":ball?"✓ Ball marked · Re-mark":"2. Mark ball position"}</button>:<label className="block text-xs font-bold text-slate-600">Distance ({kind==="drive"?"yards":"feet"})<input className={field+" mt-1"} type="number" inputMode="decimal" min="0" step="any" value={manual} disabled={saving} onChange={e=>setManual(e.target.value)} placeholder={kind==="drive"?"e.g. 245":"e.g. 6.5"}/></label>}
      <div className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2"><div><p className="text-xs font-bold text-slate-500">Measured distance</p><p className="text-2xl font-black text-emerald-950">{legal?formatDistance(measurement,kind):"—"}</p>{uncertainty!==null&&<p className="text-[11px] text-slate-500">GPS uncertainty up to ~{Math.ceil(uncertainty)} m</p>}</div><button type="button" className={primary} disabled={!legal||!selected||busy||saving} onClick={()=>void save()}>{saving?"Saving…":"Save shot"}</button></div>
      {error&&<p role="alert" className="rounded-xl bg-red-50 p-2 text-sm text-red-800">{error}</p>}
      {message&&<p role="status" className="text-xs font-bold text-emerald-800">{message}</p>}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between px-3 py-2"><h4 className="text-sm font-black text-emerald-950">Hole {hole} · {kind==="drive"?"Drives":"Nearest pin"}</h4><button type="button" className="min-h-9 text-xs font-bold text-emerald-800" onClick={()=>void refresh()}>Refresh</button></div>
        {loading?<p className="p-3 text-xs text-slate-500">Loading measurements…</p>:relevant.length===0?<p className="p-3 text-xs text-slate-500">No shots recorded yet.</p>:relevant.map((r,i)=><div key={r.id} className={"flex items-center gap-2 border-t border-slate-100 px-3 py-2 "+(i===0?"bg-emerald-50":"")}><span className="w-5 text-xs font-bold text-slate-500">{i+1}</span><div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{r.player_name}</p><p className="text-[10px] text-slate-500">{r.method==="manual"?"Manual":"GPS estimate ±"+Math.ceil(Number(r.uncertainty_m))+" m"}</p></div><strong className="text-sm text-emerald-950">{formatDistance(r.distance_m,kind)}</strong></div>)}
      </div>
      {best>0&&<p className="text-xs text-slate-600">{selected?.name} · Best saved drive {eventSlug?"this event":"this practice session"}: <strong>{formatDistance(best,"drive")}</strong></p>}
      {winner&&bonusKind===kind&&onPickWinner&&<div className="rounded-xl bg-amber-50 p-2"><p className="text-xs text-amber-900">{uncertain?"Check close GPS results manually. ":""}Confirm after all groups have finished; the selection is applied when you save the scorecard.</p><button type="button" className={button+" mt-2 w-full"} disabled={busy||saving} onClick={()=>{if(window.confirm("Select "+winner.player_name+" as the bonus winner? Save the scorecard to confirm the award.")){onPickWinner?.(String(winner.player_id));setMessage("Winner selected. Save the hole to award the bonus.");}}}>Select {winner.player_name} as bonus winner</button></div>}
      <p className="text-[10px] leading-4 text-slate-500">Straight-line distance; not slope adjusted. Mark only when stationary. GPS coordinates stay on this device. Re-saving replaces the displayed result for that player and hole.</p>
    </div>
  );
}
