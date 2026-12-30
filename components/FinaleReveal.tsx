"use client";

import { useEffect, useState } from "react";
import { finalePodium, type FinaleEntry } from "@/lib/finale";

export default function FinaleReveal({ eventName, entries, category, teamEntries, onComplete, onReplay }: {
  eventName: string;
  entries: FinaleEntry[];
  category: string;
  teamEntries?: FinaleEntry[];
  onComplete: () => void;
  onReplay: () => void;
}) {
  const [stage, setStage] = useState(0);
  const [cycle, setCycle] = useState(0);
  const podium = finalePodium(entries);
  const winners = podium[0];
  const runnersUp = podium.slice(1).reverse();
  const teams = finalePodium(teamEntries ?? [])[0];

  useEffect(() => {
    setStage(0);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setStage(5);
      onComplete();
      return;
    }
    const times = [900, 1800, 2700, 4100, 6000];
    const timers = times.map((ms, i) => window.setTimeout(() => {
      setStage(i + 1);
      if (i === 4) onComplete();
    }, ms));
    return () => timers.forEach(window.clearTimeout);
  }, [cycle, onComplete]);

  return (
    <section aria-label="Swift Tees winner reveal" className="relative isolate mb-4 overflow-hidden rounded-3xl border border-[#bfa35e]/50 bg-[#0b2b21] px-5 py-6 text-center text-white shadow-xl">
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
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_#477449_0%,_transparent_65%)] opacity-60" />
      <div className="relative">
        <p className="text-[10px] font-black uppercase tracking-[.35em] text-[#e8cc88]">Swift Tees · The Finale</p>
        <h2 className="mt-2 text-xl font-black tracking-tight">{eventName}</h2>
        <p className="mt-1 text-xs font-semibold text-emerald-100/70">{category}</p>
        {stage < 3 ? (
          <div className="flex min-h-[250px] flex-col items-center justify-center" aria-live="polite">
            <div key={stage} className="finale-trophy text-7xl font-black tabular-nums text-[#f4d785]">{3-stage}</div>
            <p className="mt-4 text-xs font-black uppercase tracking-[.25em] text-emerald-100">The results are in</p>
          </div>
        ) : (
          <div className="relative mt-5" aria-live="polite">
            {runnersUp.length > 0 && (
              <div className="grid gap-2 sm:grid-cols-2">
                {runnersUp.map((group) => (
                  <div key={group.place} className="finale-rise rounded-2xl border border-white/15 bg-white/5 p-3">
                    <div className="text-[10px] font-black uppercase tracking-widest text-emerald-100/70">{group.place === 3 ? "Third place" : "Runner-up"}</div>
                    <div className="mt-1 text-sm font-bold">{group.entries.map((entry) => entry.name).join(" / ")}</div>
                    <div className="mt-1 text-xl font-black tabular-nums">{group.points} <span className="text-xs font-medium">pts</span></div>
                  </div>
                ))}
              </div>
            )}
            {stage < 4 ? (
              <div className="mt-3 flex min-h-[180px] flex-col items-center justify-center overflow-hidden rounded-2xl border border-[#e8cc88]/40 bg-white/5">
                <div className="text-4xl">🏆</div>
                <p className="mt-2 text-xs font-black tracking-[.25em] text-[#e8cc88]">AND THE WINNER IS...</p>
              </div>
            ) : winners ? (
              <div className="finale-rise relative mt-3 overflow-hidden rounded-2xl border border-[#f4d785] bg-gradient-to-b from-[#31533a] to-[#102f25] px-4 py-5 shadow-lg">
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
                  {Array.from({length:36}, (_,i) => <span key={i} className="finale-confetti absolute block rounded-sm" style={{left:`${(i*37)%101}%`, top:"-16px", width:i%3===0?4:7, height:i%2===0?10:6, background:["#f4d785","#ffffff","#41d19a","#bfa35e"][i%4], animationDelay:`${(i%12)*.09}s`}} />)}
                  <div className="finale-shine absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/10 to-transparent" />
                </div>
                <div className="relative">
                  <div className="finale-trophy text-6xl leading-none">🏆</div>
                  <p className="mt-3 text-[11px] font-black uppercase tracking-[.3em] text-[#f4d785]">{winners.entries.length > 1 ? "Joint champions" : "Champions"}</p>
                  <h3 className="mt-2 break-words text-3xl font-black leading-tight tracking-tight text-white">{winners.entries.map((entry) => entry.name).join(" / ")}</h3>
                  <p className="mt-3 text-4xl font-black tabular-nums text-[#f4d785]">{winners.points} <span className="text-sm uppercase tracking-wider">pts</span></p>
                </div>
              </div>
            ) : <p className="mt-4 text-emerald-100">No scores available yet.</p>}
            {stage >= 5 && teams && (
              <div className="finale-rise mt-3 rounded-xl border border-white/15 bg-white/5 px-3 py-3">
                <p className="text-[10px] font-black uppercase tracking-widest text-[#e8cc88]">Team champions</p>
                <p className="mt-1 font-bold">{teams.entries.map((entry) => entry.name).join(" / ")} · {teams.points} pts</p>
              </div>
            )}
          </div>
        )}
        {stage >= 5 && <button type="button" onClick={() => { onReplay(); setStage(0); setCycle((n) => n+1); }} className="mt-5 rounded-full border border-white/25 px-4 py-2 text-xs font-bold text-white">Replay celebration</button>}
      </div>
    </section>
  );
}
