"use client";
import { useEffect, useState } from "react";
import { getActiveTournamentV2 } from "../../lib/tournaments-v2";

export function useActiveTournament(refreshMs = 0) {
  const [tournament, setTournament] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let cancelled = false;
    let fetching = false;
    async function load() {
      if (fetching) return;
      fetching = true;
      try {
        const data = await getActiveTournamentV2();
        if (!cancelled) setTournament((previous: any) => JSON.stringify(previous) === JSON.stringify(data) ? previous : data);
      } catch (error) {
        console.error(error);
      } finally {
        fetching = false;
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    const timer = refreshMs > 0 ? window.setInterval(load, refreshMs) : undefined;
    return () => { cancelled = true; if (timer !== undefined) window.clearInterval(timer); };
  }, [refreshMs]);
  return { tournament, loading };
}
