"use client";

import { useEffect, useState } from "react";
import { finalePodium, type FinaleEntry } from "@/lib/finale";
import type { CeremonyAward } from "@/lib/finale-awards";

type Presentation = CeremonyAward[];
type Frame = { kind:"countdown"; count:number; duration:number } | { kind:"teaser"|"winner"; award:CeremonyAward; duration:number } | {kind:"summary";duration:0};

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

function makeFrames(presentation:Presentation):Frame[] {
  const frames:Frame[] = [3,2,1].map(count=>({kind:"countdown" as const,count,duration:900}));
  for (const award of presentation) {
    const champion = award.id==="place-1";
    frames.push({kind:"teaser",award,duration:champion?3000:1800},{kind:"winner",award,duration:0});
  }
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

async function createWinnersGraphic(eventName:string, eventDate:string, category:string, presentation:Presentation):Promise<Blob|null> {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) return null;
  const ctx:CanvasRenderingContext2D = context;
  const width = 1080;
  const champion = presentation.find(a=>a.id==="place-1");
  const others = [...presentation.filter(a=>a.id==="place-2"),...presentation.filter(a=>a.id==="place-3"),...presentation.filter(a=>!a.id.startsWith("place-"))];
  const gold = "#f4d785", muted="#c4d9c5", white="#ffffff";
  ctx.font="bold 52px Arial";
  const titleLines=wrapText(ctx,eventName,920);
  ctx.font="bold 66px Arial";
  const championLines=wrapText(ctx,champion?.winner ?? "No results",900);
  const layouts=others.map(award=>{
    ctx.font="bold 36px Arial";
    const names=wrapText(ctx,award.winner,850);
    ctx.font="27px Arial";
    const details=wrapText(ctx,award.detail,850);
    return {award,names,details,height:76+names.length*45+details.length*34};
  });
  canvas.width=width;
  canvas.height=455+(eventDate?44:0)+titleLines.length*61+championLines.length*80+layouts.reduce((sum,r)=>sum+r.height+16,0)+145;
  const height=canvas.height;
  const gradient=ctx.createLinearGradient(0,0,width,height);
  gradient.addColorStop(0,"#224b35");gradient.addColorStop(.5,"#0a2d22");gradient.addColorStop(1,"#071f18");
  ctx.fillStyle=gradient;ctx.fillRect(0,0,width,height);
  ctx.strokeStyle="#bfa35e";ctx.lineWidth=3;ctx.strokeRect(27,27,width-54,height-54);
  ctx.strokeStyle="#bfa35e66";ctx.lineWidth=1;ctx.strokeRect(41,41,width-82,height-82);
  ctx.textAlign="center";
  function draw(text:string,y:number,font:string,color:string,x=width/2){ctx.font=font;ctx.fillStyle=color;ctx.fillText(text,x,y);}
  draw("S W I F T   T E E S",100,"bold 29px Arial",gold);
  let y=167;
  for(const line of titleLines){draw(line,y,"bold 52px Arial",white);y+=61;}
  if(eventDate){draw(eventDate,y,"bold 31px Arial",gold);y+=44;}
  draw(category,y,"29px Arial",muted);y+=50;
  ctx.strokeStyle="#bfa35e";ctx.beginPath();ctx.moveTo(100,y);ctx.lineTo(980,y);ctx.stroke();y+=57;
  draw(champion?.icon ?? "🏆",y,"60px Arial",gold);y+=45;
  draw((champion?.title??"Final results").toUpperCase(),y,"bold 27px Arial",gold);y+=78;
  for(const name of championLines){draw(name,y,"bold 66px Arial",white);y+=80;}
  if(champion){draw(champion.detail,y-15,"bold 42px Arial",gold);y+=22;}
  y+=25;
  for(const {award,names,details,height:rowHeight} of layouts){
    ctx.fillStyle="#ffffff0c";ctx.fillRect(75,y-12,930,rowHeight);
    ctx.textAlign="left";
    draw(award.icon+"  "+award.title.toUpperCase(),y+31,"bold 25px Arial",gold,100);
    let lineY=y+74;
    for(const name of names){draw(name,lineY,"bold 36px Arial",white,100);lineY+=45;}
    for(const detail of details){draw(detail,lineY-4,"27px Arial",muted,100);lineY+=34;}
    y+=rowHeight+16;
  }
  ctx.textAlign="center";
  draw("FINAL RESULTS  ·  SWIFTTEES.CO.UK",height-62,"bold 24px Arial",gold);
  return new Promise(resolve=>canvas.toBlob(resolve,"image/png"));
}

export default function FinaleReveal({eventName, eventDate="", entries, awards=[], category, teamEntries, onComplete, onReplay}: {
  eventName:string;
  eventDate?:string;
  entries:FinaleEntry[];
  awards?:CeremonyAward[];
  category:string;
  teamEntries?:FinaleEntry[];
  onComplete:()=>void;
  onReplay:()=>void;
}) {
  const [presentation,setPresentation]=useState<Presentation>(()=>makePresentation(awards,entries,teamEntries??[]));
  const [frameIndex,setFrameIndex]=useState(0);
  const [graphic,setGraphic]=useState<Blob|null>(null);
  const [shareMessage,setShareMessage]=useState("");
  const frames=makeFrames(presentation);
  const frame=frames[Math.min(frameIndex,frames.length-1)];
  const finished=frame.kind==="summary";
  const champion=presentation.find(a=>a.id==="place-1");
  const shown=frame.kind==="teaser"||frame.kind==="winner"?frame.award:null;
  const awardIndex=shown ? presentation.findIndex(a=>a.id===shown.id)+1 : 0;

  useEffect(()=>{
    if(finished){onComplete();return;}
    // Hold every result until the viewer chooses to continue. Only countdowns and teasers advance themselves.
    if(frame.kind==="winner")return;
    if(window.matchMedia("(prefers-reduced-motion: reduce)").matches){
      const nextWinner=frames.findIndex((f,i)=>i>frameIndex&&f.kind==="winner");
      setFrameIndex(nextWinner>=0?nextWinner:frames.length-1);return;
    }
    const timer=window.setTimeout(()=>setFrameIndex(i=>i+1),frame.duration);
    return ()=>window.clearTimeout(timer);
  },[finished,frameIndex,frame.kind,frame.duration,frames.length,onComplete]);

  useEffect(()=>{
    if(!finished)return;
    let active=true;
    createWinnersGraphic(eventName,eventDate,category,presentation).then(blob=>{if(active)setGraphic(blob);}).catch(()=>{if(active)setShareMessage("Could not create graphic. Please replay and try again.");});
    return ()=>{active=false;};
  },[finished,eventName,eventDate,category,presentation]);

  function replay(){
    onReplay();setPresentation(makePresentation(awards,entries,teamEntries??[]));setGraphic(null);setShareMessage("");setFrameIndex(0);
  }
  function saveGraphic(){
    if(!graphic)return;
    const url=URL.createObjectURL(graphic);
    const link=document.createElement("a");
    link.href=url;link.download="swift-tees-winners.png";document.body.appendChild(link);link.click();link.remove();
    window.setTimeout(()=>URL.revokeObjectURL(url),30000);
    setShareMessage("Graphic ready to save or share.");
  }
  async function shareGraphic(){
    if(!graphic)return;
    const file=new File([graphic],"swift-tees-winners.png",{type:"image/png"});
    if(navigator.share && navigator.canShare?.({files:[file]})){
      try{await navigator.share({files:[file],title:eventName+" · Swift Tees winners"});setShareMessage("Graphic shared.");}
      catch(error){if(!(error instanceof DOMException && error.name==="AbortError")){setShareMessage("Sharing unavailable here. Use Save graphic instead.");}}
    }else{saveGraphic();setShareMessage("Save the graphic, then attach it in your WhatsApp group.");}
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
      {!finished && <div className="mt-4 flex gap-1" aria-label={awardIndex ? `Award ${awardIndex} of ${presentation.length}` : "Ceremony starting"}>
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
        {finished && <div className="finale-rise space-y-2">
          {champion && <div className="rounded-2xl border border-[#f4d785] bg-gradient-to-b from-[#31533a] to-[#102f25] px-4 py-5">
            <div className="text-6xl">🏆</div>
            <p className="mt-2 text-xs font-black uppercase tracking-widest text-[#f4d785]">{champion.title}</p>
            <h3 className="mt-2 break-words text-3xl font-black">{champion.winner}</h3>
            <p className="mt-2 text-3xl font-black text-[#f4d785]">{champion.detail}</p>
          </div>}
          {!champion && <p className="py-3 text-sm text-emerald-100">No eligible podium results.</p>}
          <div className="grid gap-2 sm:grid-cols-2">
            {[...presentation.filter(a=>a.id==="place-2"),...presentation.filter(a=>a.id==="place-3"),...presentation.filter(a=>!a.id.startsWith("place-"))].map(award=><div key={award.id} className="flex items-start gap-2 rounded-xl border border-white/15 bg-white/5 p-3 text-left">
              <span className="text-xl">{award.icon}</span>
              <div className="min-w-0"><p className="text-[10px] font-black uppercase tracking-wide text-[#e8cc88]">{award.title}</p>
              <p className="mt-1 break-words text-sm font-black">{award.winner}</p><p className="mt-0.5 break-words text-[11px] text-emerald-100/80">{award.detail}</p></div>
            </div>)}
          </div>
          <div className="mt-4 grid gap-2">
            <button type="button" disabled={!graphic} onClick={shareGraphic} className="rounded-xl bg-[#f4d785] px-4 py-3 text-sm font-black text-green-950 disabled:opacity-50">Share winners graphic</button>
            <div className="grid grid-cols-2 gap-2"><button type="button" disabled={!graphic} onClick={saveGraphic} className="rounded-xl border border-white/25 px-3 py-2.5 text-xs font-bold disabled:opacity-50">Save graphic</button><button type="button" onClick={replay} className="rounded-xl border border-white/25 px-3 py-2.5 text-xs font-bold">Replay ceremony</button></div>
            {shareMessage && <p role="status" className="text-xs text-emerald-100">{shareMessage}</p>}
          </div>
        </div>}
      </div>
      {!finished && <div className="mt-4 space-y-2">
        {frame.kind==="winner" && <button type="button" className="w-full rounded-xl bg-[#f4d785] px-4 py-3 text-sm font-black text-green-950 shadow-md" onClick={()=>setFrameIndex(i=>Math.min(i+1,frames.length-1))}>{frameIndex===frames.length-2?"View final results →":"Next award →"}</button>}
        <button type="button" className="rounded-full px-3 py-2 text-xs font-bold text-emerald-100/80" onClick={()=>setFrameIndex(frames.length-1)}>Skip to results</button>
      </div>}
    </div>
  </section>;
}
