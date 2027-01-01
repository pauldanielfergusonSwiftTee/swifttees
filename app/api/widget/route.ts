import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { buildWidgetState, londonDay, publishedArchive, upcomingState, type WidgetTournament, type WidgetScore, type WidgetBonus } from "@/lib/widget-state";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };
const fields = "slug,name,players,rounds,finale_enabled,finale_hide_holes,finale_revealed_at";

export async function GET() {
  try {
    // Same anonymous read access as the public Live Centre. Do not use the
    // service-role credential or return raw player, score or group records.
    const { data: active, error } = await supabase.from("tournaments_v2")
      .select(fields).eq("is_active", true).maybeSingle();
    if (error) throw error;
    let tournament = active as WidgetTournament | null;
    if (!tournament) {
      // An inactive event is only eligible if its finale was deliberately
      // published. Other inactive drafts/test events cannot appear here.
      const { data, error: archiveError } = await supabase.from("tournaments_v2")
        .select(fields).not("finale_revealed_at", "is", null)
        .order("finale_revealed_at", { ascending: false }).limit(1).maybeSingle();
      if (archiveError) throw archiveError;
      tournament = data as WidgetTournament | null;
    }
    if (!tournament) return NextResponse.json(publishedArchive(), { headers });
    const today = londonDay();
    const upcoming = upcomingState(tournament, today);
    if (upcoming) return NextResponse.json(active ? upcoming : publishedArchive(), { headers });

    // Paginate so a large tournament isn't silently truncated by the API's
    // default row limit and mistakenly reported as incomplete.
    async function readRows<T>(table: string, columns: string): Promise<T[]> {
      const all: T[] = [];
      for (let offset = 0; ; offset += 500) {
        const { data, error } = await supabase.from(table).select(columns)
          .eq("event_slug", tournament!.slug).order("id").range(offset, offset + 499);
        if (error) throw error;
        all.push(...((data ?? []) as unknown as T[]));
        if (!data || data.length < 500) return all;
      }
    }
    const [scores, scrambles, bonuses] = await Promise.all([
      readRows<WidgetScore>("scores", "round_number,player_id,hole_number,gross_score,points,score_type,updated_at"),
      readRows<WidgetScore>("scramble_scores", "round_number,group_number,pair_number,hole_number,gross_score,points,updated_at"),
      readRows<WidgetBonus>("bonus_winners", "round_number,winner_player_name,points"),
    ]);
    const state = buildWidgetState(tournament, scores, scrambles, bonuses);
    // A non-active tournament must never present itself as currently live.
    return NextResponse.json(!active ? (state.mode === "live" ? publishedArchive() : { ...state, destination: "/" }) : state, { headers });
  } catch (error) {
    console.error("Widget data unavailable", error);
    // No cached or unfiltered score fallback on data failure.
    return NextResponse.json({ error: "Widget data unavailable" }, { status: 503, headers });
  }
}
