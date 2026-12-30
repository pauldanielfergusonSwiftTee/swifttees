"use client";

import { useEffect, useState } from "react";
import { finalePodium, type FinaleEntry } from "@/lib/finale";
import type { CeremonyAward, FinaleStat } from "@/lib/finale-awards";

import FinaleJourney from "@/components/FinaleJourney";
import type { JourneyBoard } from "@/lib/finale-journey";

type Presentation = CeremonyAward[];
type Frame = { kind:"countdown"; count:number; duration:number } | { kind:"teaser"|"winner"; award:CeremonyAward; duration:number } | {kind:"journey"|"summary";duration:0};

function makePresentation(awards:CeremonyAward[], entries:FinaleEntry[], teamEntries:FinaleEntry[]):Presentation {
  const podium = finalePodium(entries);
  const team = finalePodium(teamEntries)[0];
  const ceremony = [...awards];
  // Team trophy is a separate award, not a substitute for individual champions.
  if (team) ceremony.push({id:"team",title:"Team champions",icon:"🤝",winner:team.entries.map(e=>e.name).join(" / "),detail:team.points+" pts"});
  for (const place of [...podium].reverse()) {
    ceremony.push({id:"place-"+place.place,title:place.place===1 ? (place.entries.length>1 ? "Joint champions" : "Tournament champions") : place.place===2 ? "Runner-up" : "Third place",
      icon:place.place===1?"🏆":place.place===2?"🥈":"🥉",winner:place.entries.map(e=>e.name).join(" / "),detail:place.points+" pts"});
  }
  return ceremony;
}

function makeFrames(presentation:Presentation,hasJourney:boolean):Frame[] {
  const frames:Frame[] = [3,2,1].map(count=>({kind:"countdown" as const,count,duration:900}));
  for (const award of presentation) {
    const champion = award.id==="place-1";
    frames.push({kind:"teaser",award,duration:champion?3000:1800},{kind:"winner",award,duration:0});
  }
  if(hasJourney)frames.push({kind:"journey",duration:0});
  frames.push({kind:"summary",duration:0});
  return frames;
}

function wrapText(ctx:CanvasRenderingContext2D,text:string,maxWidth:number) {
  const lines:string[] = [];
  for (const word of text.split(/\s+/)) {
    const last = lines[lines.length-1];
    if (last && ctx.measureText(last+" "+word).width <= maxWidth) lines[lines.length-1] = last+" "+word;
    else if (ctx.measureText(word).width <= maxWidth) lines.push(word);
    else {
      let chunk="";
      for (const char of word) {
        if (chunk && ctx.measureText(chunk+char).width>maxWidth) {lines.push(chunk);chunk=char;} else chunk+=char;
      }
      if (chunk) lines.push(chunk);
    }
  }
  return lines;
}

function rankedEntries(entries:FinaleEntry[]) {
  const sorted=[...entries].sort((a,b)=>b.points-a.points);
  return sorted.map(entry=>{
    const rank=sorted.findIndex(other=>other.points===entry.points)+1;
    const tied=sorted.filter(other=>other.points===entry.points).length>1;
    return {...entry,rank,position:tied?"T"+rank:String(rank)};
  });
}

async function createWinnersGraphic(eventName:string,eventDate:string,category:string,presentation:Presentation,entries:FinaleEntry[],stats:FinaleStat[]):Promise<Blob|null> {
  const canvas=document.createElement("canvas");
  const context=canvas.getContext("2d");
  if(!context)return null;
  const ctx:CanvasRenderingContext2D=context;
  const width=1080;
  const gold="#f4d785",muted="#c4d9c5",white="#ffffff";
  const champion=presentation.find(a=>a.id==="place-1");
  const awards=presentation.filter(a=>!a.id.startsWith("place-"));
  ctx.font="bold 47px Arial";
  const titleLines=wrapText(ctx,eventName,920);
  ctx.font="bold 48px Arial";
  const championLines=wrapText(ctx,champion?.winner??"No results",880);
  const rows=rankedEntries(entries).map(row=>{
    ctx.font="bold 32px Arial";
    const names=wrapText(ctx,row.name,695);
    return {row,names,height:Math.max(55,18+names.length*36)};
  });
  const awardRows=awards.map(award=>{
    ctx.font="bold 31px Arial";
    const names=wrapText(ctx,award.winner,575);
    ctx.font="26px Arial";
    const details=wrapText(ctx,award.detail,575);
    return {award,names,details,height:Math.max(62,15+names.length*35+details.length*29)};
  });
  const statColumns=Math.max(1,Math.min(5,stats.length));
  const statRows=Math.ceil(stats.length/statColumns);
  const headerHeight=138+titleLines.length*53+(eventDate?38:0);
  const championHeight=95+championLines.length*53;
  const tableHeight=rows.length?92+rows.reduce((sum,r)=>sum+r.height,0):0;
  const awardsHeight=awardRows.length?57+awardRows.reduce((sum,r)=>sum+r.height,0):0;
  const statsHeight=stats.length?57+statRows*80:0;
  canvas.width=width;
  canvas.height=headerHeight+championHeight+tableHeight+awardsHeight+statsHeight+105;
  const height=canvas.height;
  const gradient=ctx.createLinearGradient(0,0,width,height);
  gradient.addColorStop(0,"#224b35");gradient.addColorStop(.5,"#0a2d22");gradient.addColorStop(1,"#071f18");
  ctx.fillStyle=gradient;ctx.fillRect(0,0,width,height);
  ctx.strokeStyle="#bfa35e";ctx.lineWidth=3;ctx.strokeRect(24,24,width-48,height-48);
  ctx.textAlign="center";
  function draw(text:string,y:number,font:string,color:string,x=width/2){ctx.font=font;ctx.fillStyle=color;ctx.fillText(text,x,y);}
  draw("S W I F T   T E E S",69,"bold 26px Arial",gold);
  let y=120;
  for(const line of titleLines){draw(line,y,"bold 47px Arial",white);y+=53;}
  if(eventDate){draw(eventDate,y-3,"bold 29px Arial",gold);y+=38;}
  draw(category,y-4,"27px Arial",muted);
  y=headerHeight;
  ctx.fillStyle="#ffffff0d";ctx.fillRect(65,y,950,championHeight-10);
  draw("🏆  "+(champion?.title??"Final results").toUpperCase(),y+34,"bold 25px Arial",gold);
  let nameY=y+86;
  for(const line of championLines){draw(line,nameY,"bold 48px Arial",white);nameY+=53;}
  if(champion)draw(champion.detail,nameY-11,"bold 34px Arial",gold);
  y+=championHeight;
  ctx.textAlign="left";
  if(rows.length){
    draw("FINAL POINTS TABLE",y+32,"bold 27px Arial",gold,75);
    y+=48;
    ctx.fillStyle="#ffffff12";ctx.fillRect(65,y,950,38);
    draw("#",y+27,"bold 23px Arial",muted,88);
    draw(category.startsWith("Scramble")?"PAIR":"PLAYER",y+27,"bold 23px Arial",muted,170);
    ctx.textAlign="right";draw("PTS",y+27,"bold 23px Arial",muted,988);ctx.textAlign="left";
    y+=38;
    rows.forEach(({row,names,height:rh},index)=>{
      ctx.fillStyle=row.rank===1?"#f4d7851f":index%2===0?"#ffffff07":"#ffffff0e";ctx.fillRect(65,y,950,rh);
      draw(row.position,y+36,"bold 29px Arial",gold,88);
      names.forEach((name,i)=>draw(name,y+36+i*36,"bold 32px Arial",white,170));
      ctx.textAlign="right";draw(String(row.points),y+36,"bold 34px Arial",row.rank===1?gold:white,988);ctx.textAlign="left";
      y+=rh;
    });
    y+=6;
  }
  if(awardRows.length){
    draw("ON THE DAY",y+32,"bold 27px Arial",gold,75);y+=50;
    for(const {award,names,details,height:rh} of awardRows){
      ctx.fillStyle="#ffffff0a";ctx.fillRect(65,y,950,rh-3);
      draw(award.icon+" "+award.title,y+32,"bold 25px Arial",gold,84);
      let lineY=y+33;
      for(const name of names){draw(name,lineY,"bold 31px Arial",white,410);lineY+=35;}
      for(const detail of details){draw(detail,lineY-4,"26px Arial",muted,410);lineY+=29;}
      y+=rh;
    }
    y+=7;
  }
  if(stats.length){
    draw("EVENT HIGHLIGHTS",y+32,"bold 27px Arial",gold,75);y+=50;
    const cellWidth=950/statColumns;
    ctx.textAlign="center";
    stats.forEach((stat,i)=>{
      const x=65+(i%statColumns)*cellWidth;
      const cellY=y+Math.floor(i/statColumns)*80;
      ctx.fillStyle="#ffffff0b";ctx.fillRect(x+2,cellY+2,cellWidth-4,76);
      draw(String(stat.count),cellY+36,"bold 36px Arial",gold,x+cellWidth/2);
      draw(stat.label,cellY+63,"23px Arial",muted,x+cellWidth/2);
    });
  }
  ctx.textAlign="center";
  draw("FINAL RESULTS  ·  SWIFTTEES.CO.UK",height-47,"bold 23px Arial",gold);
  return new Promise(resolve=>canvas.toBlob(resolve,"image/png"));
}

export default function FinaleReveal({eventName, eventDate="", entries, standingsEntries, awards=[], stats=[], journey=[], category, teamEntries, onComplete, onReplay}: {
  eventName:string;
  eventDate?:string;
  entries:FinaleEntry[];
  standingsEntries?:FinaleEntry[];
  awards?:CeremonyAward[];
  stats?:FinaleStat[];
  journey?:JourneyBoard[];
  category:string;
  teamEntries?:FinaleEntry[];
  onComplete:()=>void;
  onReplay:()=>void;
}) {
  const [presentation,setPresentation]=useState<Presentation>(()=>makePresentation(awards,entries,teamEntries??[]));
  const [finalEntries,setFinalEntries]=useState<FinaleEntry[]>(()=>[...(standingsEntries??entries)]);
  const [finalStats,setFinalStats]=useState<FinaleStat[]>(()=>[...stats]);
  const [finalJourney,setFinalJourney]=useState<JourneyBoard[]>(()=>journey);
  const [frameIndex,setFrameIndex]=useState(0);
  const [graphic,setGraphic]=useState<Blob|null>(null);
  const [graphicUrl,setGraphicUrl]=useState("");
  const [previewOpen,setPreviewOpen]=useState(false);
  const [shareMessage,setShareMessage]=useState("");
  const frames=makeFrames(presentation,finalJourney.length>0);
  const frame=frames[Math.min(frameIndex,frames.length-1)];
  const finished=frame.kind==="summary";
  const champion=presentation.find(a=>a.id==="place-1");
  const shown=frame.kind==="teaser"||frame.kind==="winner"?frame.award:null;
  const awardIndex=shown ? presentation.findIndex(a=>a.id===shown.id)+1 : 0;

  useEffect(()=>{
    if(finished){onComplete();return;}
    // Hold every result until the viewer chooses to continue. Only countdowns and teasers advance themselves.
    if(frame.kind==="winner"||frame.kind==="journey")return;
    if(window.matchMedia("(prefers-reduced-motion: reduce)").matches){
      const nextWinner=frames.findIndex((f,i)=>i>frameIndex&&(f.kind==="winner"||f.kind==="journey"));
      setFrameIndex(nextWinner>=0?nextWinner:frames.length-1);return;
    }
    const timer=window.setTimeout(()=>setFrameIndex(i=>i+1),frame.duration);
    return ()=>window.clearTimeout(timer);
  },[finished,frameIndex,frame.kind,frame.duration,frames.length,onComplete]);

  useEffect(()=>{
    if(!finished)return;
    let active=true;
    createWinnersGraphic(eventName,eventDate,category,presentation,finalEntries,finalStats).then(blob=>{if(active)setGraphic(blob);}).catch(()=>{if(active)setShareMessage("Could not create graphic. Please replay and try again.");});
    return ()=>{active=false;};
  },[finished,eventName,eventDate,category,presentation,finalEntries,finalStats]);

  useEffect(()=>{
    if(!graphic){setGraphicUrl("");return;}
    const url=URL.createObjectURL(graphic);
    setGraphicUrl(url);
    return ()=>URL.revokeObjectURL(url);
  },[graphic]);

  function replay(){
    onReplay();setPresentation(makePresentation(awards,entries,teamEntries??[]));setFinalEntries([...(standingsEntries??entries)]);setFinalStats([...stats]);setFinalJourney(journey);setGraphic(null);setPreviewOpen(false);setShareMessage("");setFrameIndex(0);
  }
  function isAppleMobile(){
    return /iPhone|iPad|iPod/i.test(navigator.userAgent) || (/Macintosh/i.test(navigator.userAgent)&&navigator.maxTouchPoints>1);
  }
  function showGraphicPreview(message:string){
    setPreviewOpen(true);
    setShareMessage(message);
  }
  function downloadGraphic(){
    if(!graphic)return;
    const url=URL.createObjectURL(graphic);
    const link=document.createElement("a");
    link.href=url;link.download="swift-tees-winners.png";document.body.appendChild(link);link.click();link.remove();
    window.setTimeout(()=>URL.revokeObjectURL(url),30000);
    setShareMessage("Download requested. Check your Downloads folder.");
  }
  async function saveGraphic(){
    if(!graphic)return;
    if(!isAppleMobile()){downloadGraphic();return;}
    // iOS downloads normally go to Files, not Photos. Offer the native image share
    // sheet and leave an inline image available for the long-press fallback.
    showGraphicPreview("Choose Save Image in the share menu, or press and hold the preview and choose Save to Photos.");
    const file=new File([graphic],"swift-tees-winners.png",{type:"image/png"});
    try{
      if(navigator.share && navigator.canShare?.({files:[file]})){
        await navigator.share({files:[file]});
      }
    }catch(error){
      if(!(error instanceof DOMException && error.name==="AbortError")){
        setShareMessage("Press and hold the image below, then choose Save to Photos or Save Image.");
      }
    }
  }
  async function shareGraphic(){
    if(!graphic)return;
    const file=new File([graphic],"swift-tees-winners.png",{type:"image/png"});
    try{
      if(navigator.share && navigator.canShare?.({files:[file]})){
        await navigator.share({files:[file]});
        setShareMessage("Share menu closed.");
        return;
      }
    }catch(error){
      if(error instanceof DOMException && error.name==="AbortError")return;
    }
    if(isAppleMobile()){
      showGraphicPreview("Press and hold the image to save it to Photos, then attach it in WhatsApp.");
    }else{
      downloadGraphic();
      setShareMessage("Download requested. Attach the image in your WhatsApp group.");
    }
  }

  return <section aria-label="Swift Tees awards ceremony" className="relative isolate mb-4 overflow-hidden rounded-3xl border border-[#bfa35e]/50 bg-[#0b2b21] px-4 py-5 text-center text-white shadow-xl">
      <style>{`
        @keyframes finale-rise { from { opacity:0; transform:translateY(18px) scale(.94); } to { opacity:1; transform:translateY(0) scale(1); } }
        @keyframes finale-gold { 0% { transform:scale(.65) rotate(-8deg); opacity:0; } 65% { transform:scale(1.12) rotate(2deg); opacity:1; } 100% { transform:scale(1) rotate(0); opacity:1; } }
        @keyframes finale-confetti { 0% { transform: translateY(-30px) rotate(0deg); opacity:0; } 12% {opacity:1;} 100% { transform:translateY(540px) rotate(680deg); opacity:0; } }
        @keyframes finale-shine { 0% { transform:translateX(-100%); } 100% { transform:translateX(100%); } }
        .finale-rise{animation:finale-rise .55s cubic-bezier(.2,.75,.25,1) both}
        .finale-trophy{animation:finale-gold .8s cubic-bezier(.2,.8,.2,1) both}
        .finale-confetti{animation:finale-confetti 3.2s linear both}
        .finale-shine{animation:finale-shine 2s ease-in-out infinite}
        @media(prefers-reduced-motion:reduce){.finale-rise,.finale-trophy,.finale-confetti,.finale-shine{animation:none!important}}
      `}</style>

    <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_#477449_0%,_transparent_65%)] opacity-60"/>
    <div className="relative">
      <p className="text-[10px] font-black uppercase tracking-[.3em] text-[#e8cc88]">Swift Tees · Awards night</p>
      <h2 className="mt-2 text-xl font-black tracking-tight">{eventName}</h2>
      {eventDate && <p className="mt-1 text-sm font-bold text-[#f4d785]">{eventDate}</p>}
      <p className="mt-1 text-xs font-semibold text-emerald-100/70">{category}</p>
      {!finished && frame.kind!=="journey" && <div className="mt-4 flex gap-1" aria-label={awardIndex ? `Award ${awardIndex} of ${presentation.length}` : "Ceremony starting"}>
        {presentation.map((award,i)=><span key={award.id} className={`h-1 flex-1 rounded-full ${i<awardIndex?"bg-[#f4d785]":"bg-white/15"}`}/>)}
      </div>}
      <div aria-live="polite" className="relative mt-3">
        {frame.kind==="countdown" && <div className="flex min-h-[300px] flex-col items-center justify-center">
          <div key={frame.count} className="finale-trophy text-8xl font-black tabular-nums text-[#f4d785]">{frame.count}</div>
          <p className="mt-4 text-xs font-black uppercase tracking-[.25em] text-emerald-100">The results are in</p>
        </div>}
        {frame.kind==="teaser" && <div key={frame.award.id+"-teaser"} className="finale-rise relative flex min-h-[300px] flex-col items-center justify-center overflow-hidden rounded-2xl border border-[#e8cc88]/40 bg-white/5 p-5">
          <div aria-hidden="true" className="finale-shine absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/10 to-transparent"/>
          <p className="text-[10px] font-bold uppercase tracking-[.25em] text-[#f4d785]">Award {awardIndex} of {presentation.length}</p>
          <div className="finale-trophy my-4 text-6xl">{frame.award.icon}</div>
          <h3 className="text-2xl font-black">{frame.award.title}</h3>
          <p className="mt-5 text-xs font-black uppercase tracking-[.18em] text-[#f4d785]">And the winner is…</p>
          <div className="mt-3 flex gap-2" aria-hidden="true">{[0,1,2].map(i=><span key={i} className="h-2 w-2 animate-pulse rounded-full bg-[#f4d785]" style={{animationDelay:`${i*.2}s`}}/>)}</div>
        </div>}
        {frame.kind==="winner" && <div key={frame.award.id+"-winner"} className={`finale-rise relative flex min-h-[300px] flex-col items-center justify-center overflow-hidden rounded-2xl border px-4 py-6 shadow-lg ${frame.award.id==="place-1"?"border-[#f4d785] bg-gradient-to-b from-[#31533a] to-[#102f25]":"border-[#e8cc88]/35 bg-white/5"}`}>
          {frame.award.id==="place-1" && <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">{Array.from({length:48},(_,i)=><span key={i} className="finale-confetti absolute block rounded-sm" style={{left:`${(i*37)%101}%`,top:"-16px",width:i%3===0?4:7,height:i%2===0?10:6,background:["#f4d785","#ffffff","#41d19a","#bfa35e"][i%4],animationDelay:`${(i%12)*.09}s`}}/>)}</div>}
          <div className="relative">
            <div className="finale-trophy text-6xl leading-none">{frame.award.icon}</div>
            <p className="mt-3 text-[11px] font-black uppercase tracking-[.18em] text-[#f4d785]">{frame.award.title}</p>
            <h3 className="mt-3 break-words text-3xl font-black leading-tight tracking-tight">{frame.award.winner}</h3>
            <p className={`mt-3 font-bold text-[#f4d785] ${frame.award.id.startsWith("place-")?"text-3xl":"text-sm"}`}>{frame.award.detail}</p>
          </div>
        </div>}
        {frame.kind==="journey" && <FinaleJourney boards={finalJourney}/>}
        {finished && <div className="finale-rise space-y-2">
          {champion && <div className="rounded-xl border border-[#f4d785] bg-gradient-to-b from-[#31533a] to-[#102f25] px-3 py-3">
            <p className="text-[10px] font-black uppercase tracking-wider text-[#f4d785]">🏆 {champion.title}</p>
            <div className="mt-1 flex flex-wrap items-center justify-center gap-x-3 gap-y-0.5"><h3 className="break-words text-xl font-black">{champion.winner}</h3><p className="text-lg font-black text-[#f4d785]">{champion.detail}</p></div>
          </div>}
          {!champion && <p className="py-3 text-sm text-emerald-100">No eligible podium results.</p>}
          {finalEntries.length>0 && <div className="overflow-hidden rounded-xl border border-white/15 bg-white/5 text-left">
            <h3 className="border-b border-white/10 px-3 py-2 text-xs font-black uppercase tracking-wide text-[#f4d785]">Final points table</h3>
            <table className="w-full table-fixed text-xs"><thead className="bg-white/5 text-emerald-100/70"><tr><th className="w-10 py-1.5 text-center">#</th><th className="py-1.5 text-left">{category.startsWith("Scramble")?"Pair":"Player"}</th><th className="w-12 py-1.5 pr-3 text-right">Pts</th></tr></thead><tbody>
              {rankedEntries(finalEntries).map((row,i)=><tr key={i} className={`border-t border-white/10 ${row.rank===1?"bg-[#f4d785]/10":""}`}><td className="py-1.5 text-center font-bold text-[#f4d785]">{row.position}</td><td className="break-words py-1.5 pr-1 font-semibold">{row.name}</td><td className="py-1.5 pr-3 text-right font-black tabular-nums">{row.points}</td></tr>)}
            </tbody></table>
          </div>}
          {presentation.some(a=>!a.id.startsWith("place-")) && <div className="divide-y divide-white/10 overflow-hidden rounded-xl border border-white/15 bg-white/5 text-left">
            <h3 className="px-3 py-2 text-xs font-black uppercase tracking-wide text-[#f4d785]">On the day</h3>
            {presentation.filter(a=>!a.id.startsWith("place-")).map(award=><div key={award.id} className="flex items-center gap-2 px-3 py-2">
              <span className="shrink-0 text-lg">{award.icon}</span>
              <div className="min-w-0 flex-1"><p className="text-[10px] font-bold uppercase text-[#e8cc88]">{award.title}</p><p className="break-words text-xs font-black">{award.winner} <span className="font-medium text-emerald-100/80">· {award.detail}</span></p></div>
            </div>)}
          </div>}
          {finalStats.length>0 && <div className="rounded-xl border border-white/15 bg-white/5 p-2">
            <h3 className="mb-1.5 text-left text-xs font-black uppercase tracking-wide text-[#f4d785]">Event highlights</h3>
            <div className="grid gap-0.5 sm:gap-1" style={{gridTemplateColumns:`repeat(${Math.min(5,finalStats.length)},minmax(0,1fr))`}}>{finalStats.map(stat=><div key={stat.label} className="min-w-0 rounded-md bg-white/5 px-0.5 py-1.5"><p className="flex flex-wrap items-center justify-center gap-0.5 text-base font-black leading-none text-[#f4d785]">{stat.icon && <span className="text-[10px]">{stat.icon}</span>}{stat.count}</p><p className="mt-1 text-[9px] font-semibold leading-tight text-emerald-100/80 sm:text-[10px]">{stat.label}</p></div>)}</div>
          </div>}
          <div className="mt-4 grid gap-2">
            <button type="button" disabled={!graphic} onClick={shareGraphic} className="rounded-xl bg-[#f4d785] px-4 py-3 text-sm font-black text-green-950 disabled:opacity-50">Share winners graphic</button>
            <div className="grid grid-cols-2 gap-2"><button type="button" disabled={!graphic} onClick={saveGraphic} className="rounded-xl border border-white/25 px-3 py-2.5 text-xs font-bold disabled:opacity-50">Save graphic</button><button type="button" onClick={replay} className="rounded-xl border border-white/25 px-3 py-2.5 text-xs font-bold">Replay ceremony</button></div>
            {finalJourney.length>0 && <button type="button" onClick={()=>{onReplay();setFrameIndex(frames.findIndex(f=>f.kind==="journey"));}} className="rounded-xl border border-white/25 px-3 py-2.5 text-xs font-bold">Watch leaderboard journey</button>}
            {shareMessage && <p role="status" className="text-xs text-emerald-100">{shareMessage}</p>}
            {previewOpen && graphicUrl && <div className="rounded-xl border border-white/20 bg-black/15 p-2">
              <div className="mb-2 flex items-center justify-between gap-2 text-left"><p className="text-xs font-semibold">Press and hold image to save</p><button type="button" onClick={()=>setPreviewOpen(false)} className="rounded-md border border-white/20 px-2 py-1.5 text-xs font-bold">Close</button></div>
              <img src={graphicUrl} alt={`${eventName} winners and final standings graphic`} className="mx-auto h-auto w-full rounded-md" style={{WebkitTouchCallout:"default",userSelect:"auto"}}/>
              <a href={graphicUrl} target="_blank" rel="noopener noreferrer" className="mt-2 block py-2 text-xs font-bold underline">Open full image</a>
            </div>}
          </div>
        </div>}
      </div>
      {!finished && <div className="mt-4 space-y-2">
        {(frame.kind==="winner"||frame.kind==="journey") && <button type="button" className="w-full rounded-xl bg-[#f4d785] px-4 py-3 text-sm font-black text-green-950 shadow-md" onClick={()=>setFrameIndex(i=>Math.min(i+1,frames.length-1))}>{frames[frameIndex+1]?.kind==="journey"?"Watch leaderboard journey →":frameIndex===frames.length-2?"View final results →":"Next award →"}</button>}
        <button type="button" className="rounded-full px-3 py-2 text-xs font-bold text-emerald-100/80" onClick={()=>setFrameIndex(frames.length-1)}>Skip to results</button>
      </div>}
    </div>
  </section>;
}
