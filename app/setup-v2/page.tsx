"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { COURSES, type CourseDefinition } from "../../lib/courses";
import CourseImporter from "@/components/CourseImporter";
import { getPlayers } from "../../lib/players";
import {
  saveTournamentV2,
  getAllTournamentsV2,
  setActiveTournamentV2,
  deleteTournamentV2,
  updateTournamentFinale,
  launchTournamentFinale,
} from "../../lib/tournaments-v2";
import { resetEventScores, getScores, getScrambleScores, checkTournamentResults } from "../../lib/scores";
import { finaleCompletion, finaleHideHoles } from "../../lib/finale";
type Player = {
  id: number;
  name: string;
  team?: string;
};

type RoundFormat = "stableford" | "scramble";

const TEAM_COLOURS = ["White", "Blue", "Green", "Red"] as const;

type PlayerHandicaps = {
  stableford: number | "";
  scramble: number | "";
};

type PairSetup = {
  pairName?: string;
  player1Id: string;
  player2Id: string;
  finalHandicap: number | "";
};

type RoundSetup = {
  roundNumber: number;
  date: string;
  courseId: string;
  courseSnapshot?: CourseDefinition;
  format: RoundFormat;
  groupCount: number;
  teeTimes: string[];
  groups: string[][];
  pairs: PairSetup[][];
  longestDrivePoints: number;
  nearestPinPoints: number;
  longestDriveHoles: number[];
  nearestPinHoles: number[];
};

function courseSnapshotOption(round:RoundSetup,options:CourseDefinition[]){return round.courseSnapshot&&!options.some(c=>c.id===round.courseSnapshot?.id)?[...options,round.courseSnapshot]:options;}

function createSlug(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");
}

function makeEmptyGroup() {
  return ["", "", "", ""];
}

function makeEmptyPairs(): PairSetup[] {
  return [
  {
    player1Id: "",
    player2Id: "",
    finalHandicap: "" as number | "",
  },
  {
    player1Id: "",
    player2Id: "",
    finalHandicap: "" as number | "",
  },
];
}

function makeRound(roundNumber: number, courseId: string): RoundSetup {
  return {
  roundNumber,
  date: "",
  courseId,
  format: "stableford",
    groupCount: 1,
    teeTimes: [""],
    groups: [makeEmptyGroup()],
    pairs: [makeEmptyPairs()],
    longestDrivePoints: 2,
    nearestPinPoints: 2,
    longestDriveHoles: [],
    nearestPinHoles: [],
  };
}
function formatRoundDate(dateValue: string) {
  if (!dateValue) return "";

  const date = new Date(`${dateValue}T12:00:00`);

  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
export default function SetupV2Page() {
  const [libraryCourses,setLibraryCourses]=useState<CourseDefinition[]>([]);
  const courseOptions=[...COURSES,...libraryCourses];
  const resolveCourse=(round:RoundSetup)=>round.courseSnapshot?.id===round.courseId?round.courseSnapshot:courseOptions.find(c=>c.id===round.courseId);
  const [players, setPlayers] = useState<Player[]>([]);
  const [eventName, setEventName] = useState("");
  const [editingSlug, setEditingSlug] = useState("");
const [showEditor, setShowEditor] = useState(false);
const [savedTournamentsOpen, setSavedTournamentsOpen] = useState(true);
const editorRef = useRef<HTMLDivElement | null>(null);
  const [roundCount, setRoundCount] = useState<1 | 2>(1);
  const [rounds, setRounds] = useState<RoundSetup[]>([
    makeRound(1, COURSES[0]?.id ?? ""),
  ]);

  const [selectedPlayerIds, setSelectedPlayerIds] = useState<number[]>([]);
  const [handicaps, setHandicaps] = useState<Record<number, PlayerHandicaps>>(
    {}
  );

  const [teamMode, setTeamMode] = useState<"none" | "teams">("none");
  const teams = [...TEAM_COLOURS];
  const [playerTeams, setPlayerTeams] = useState<Record<number, string>>({});

  const [savedTournaments, setSavedTournaments] = useState<any[]>([]);
  const [isLoadingTournaments, setIsLoadingTournaments] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
const [resettingSlug, setResettingSlug] = useState("");
const [saveMessage, setSaveMessage] = useState("");
const [finaleBusySlug, setFinaleBusySlug] = useState("");
const [finaleReview, setFinaleReview] = useState<({slug: string; stage: 1 | 2; completed: number; expected: number; ready: boolean}) | null>(null);
const [finaleNotice, setFinaleNotice] = useState<{slug: string; text: string; error?: boolean} | null>(null);
const [useGroups, setUseGroups] = useState(false);
  const [livePushesEnabled, setLivePushesEnabled] = useState(true);
  useEffect(() => {
    async function loadPage() {
      const data = await getPlayers();
      // Keep the existing player order, with numbered guest slots at the end.
      const isGuest = (player: Player) => /^guest\s+\d+$/i.test(player.name.trim());
      setPlayers([
        ...data.filter((player) => !isGuest(player)),
        ...data.filter(isGuest),
      ]);

      setHandicaps((current) => {
        const updated = { ...current };

        data.forEach((player: Player) => {
          if (!updated[player.id]) {
            updated[player.id] = {
              stableford: "",
              scramble: "",
            };
          }
        });

        return updated;
      });

      await loadSavedTournaments();
    }

    loadPage();
  }, []);

  useEffect(() => {
    setRounds((current) => {
      if (roundCount === 1) return current.slice(0, 1);

      if (current.length === 2) return current;

      return [
        current[0],
        makeRound(2, COURSES[1]?.id ?? COURSES[0]?.id ?? ""),
      ];
    });
  }, [roundCount]);

  const eventSlug = useMemo(() => createSlug(eventName), [eventName]);

  const selectedPlayers = useMemo(() => {
    return players.filter((player) => selectedPlayerIds.includes(player.id));
  }, [players, selectedPlayerIds]);

  function getPlayer(playerId: string | number) {
    return players.find((player) => Number(player.id) === Number(playerId));
  }

  function getStablefordHandicap(playerId: string | number) {
    return handicaps[Number(playerId)]?.stableford ?? "";
  }

  function calculatePairHandicap(player1Id: string, player2Id: string) {
  const h1 = getStablefordHandicap(player1Id);
  const h2 = getStablefordHandicap(player2Id);

  if (!player1Id || !player2Id || h1 === "" || h2 === "") {
    return "";
  }

  return (
  Math.round(
    (((Number(h1) + Number(h2)) / 2) * 0.75) * 10
  ) / 10
);
}

function getFinalPairHandicap(pair: PairSetup) {
  const calculated = calculatePairHandicap(
    pair.player1Id,
    pair.player2Id
  );

  if (pair.finalHandicap !== "") {
    return pair.finalHandicap;
  }

  return calculated;
}





  const tournamentPreview = useMemo(() => {
    return {
      slug: editingSlug || eventSlug || "event-slug",
      name: eventName || "Untitled Event",
      teamMode,
      teams: teamMode === "teams" ? teams : [],
      livePushesEnabled,
      players: selectedPlayers.map((player) => ({
        id: player.id,
        name: player.name,
        eventTeam: teamMode === "teams" ? playerTeams[player.id] ?? null : null,
        stablefordHandicap: handicaps[player.id]?.stableford || 0,
scrambleHandicap: handicaps[player.id]?.stableford || 0,
      })),
      rounds: rounds.map((round) => {
        const course = resolveCourse(round);

        const buildPlayerObject = (playerId: string | number) => {
  const player = getPlayer(playerId);

  return {
    player_id: Number(playerId),
    name: player?.name ?? "",
    team:
      teamMode === "teams"
        ? playerTeams[Number(playerId)] ?? ""
        : "",
    eventHandicap:
      handicaps[Number(playerId)]?.stableford === ""
        ? 0
        : handicaps[Number(playerId)]?.stableford ?? 0,
    stablefordHandicap:
      handicaps[Number(playerId)]?.stableford === ""
        ? 0
        : handicaps[Number(playerId)]?.stableford ?? 0,
    scrambleHandicap:
  handicaps[Number(playerId)]?.stableford === ""
    ? 0
    : handicaps[Number(playerId)]?.stableford ?? 0,
  };
};

const groups = useGroups
  ? Array.from({ length: round.groupCount }).map((_, groupIndex) => {
      const stablefordPlayers = round.groups[groupIndex] ?? [];
      const scramblePairs = round.pairs[groupIndex] ?? [];

      const groupPlayers =
        round.format === "scramble"
          ? scramblePairs
              .flatMap((pair) => [pair.player1Id, pair.player2Id])
              .filter(Boolean)
          : stablefordPlayers.filter(Boolean);

      return {
        id: groupIndex + 1,
        groupNumber: groupIndex + 1,
        name: `Group ${groupIndex + 1}`,
        teeTime: round.teeTimes[groupIndex] ?? "",
        players: groupPlayers.map(buildPlayerObject),
        pairs:
          round.format === "scramble"
            ? scramblePairs.map((pair, pairIndex) => {
                const player1 = getPlayer(pair.player1Id);
                const player2 = getPlayer(pair.player2Id);
                const calculatedHandicap = calculatePairHandicap(
                  pair.player1Id,
                  pair.player2Id
                );

                const finalHandicap =
                  pair.finalHandicap !== ""
                    ? pair.finalHandicap
                    : calculatedHandicap !== ""
                    ? calculatedHandicap
                    : 0;

                return {
                  id: `${round.roundNumber}-${groupIndex + 1}-${pairIndex + 1}`,
                  pairNumber: pairIndex + 1,
                  player1_id: pair.player1Id ? Number(pair.player1Id) : null,
                  player2_id: pair.player2Id ? Number(pair.player2Id) : null,
                  player1: player1?.name ?? "",
                  player2: player2?.name ?? "",
                  pairName: pair.pairName?.trim() || "",
                  calculatedHandicap,
                  finalHandicap,
                };
              })
            : [],
      };
    })
 : [
    {
      id: 1,
      groupNumber: 1,
      name: "All Players",
      teeTime: "",
      players: selectedPlayers.map((player) => buildPlayerObject(player.id)),
      pairs:
        round.format === "scramble"
          ? (round.pairs[0] ?? [])
              .filter((pair) => pair.player1Id || pair.player2Id)
              .map((pair, pairIndex) => {
                const player1 = getPlayer(pair.player1Id);
                const player2 = getPlayer(pair.player2Id);

                const calculatedHandicap = calculatePairHandicap(
                  pair.player1Id,
                  pair.player2Id
                );

                const finalHandicap =
                  pair.finalHandicap !== ""
                    ? pair.finalHandicap
                    : calculatedHandicap !== ""
                    ? calculatedHandicap
                    : 0;

                return {
                  id: `${round.roundNumber}-1-${pairIndex + 1}`,
                  pairNumber: pairIndex + 1,
                  player1_id: pair.player1Id
                    ? Number(pair.player1Id)
                    : null,
                  player2_id: pair.player2Id
                    ? Number(pair.player2Id)
                    : null,
                  player1: player1?.name ?? "",
                  player2: player2?.name ?? "",
                  pairName: pair.pairName?.trim() || "",
                  calculatedHandicap,
                  finalHandicap,
                };
              })
          : [],
    },
  ];

       
         return {
  id: round.roundNumber,
  roundNumber: round.roundNumber,
  day: `Round ${round.roundNumber}`,
  date: round.date,
  courseId: round.courseId,
          courseName: course?.name,
          course: course?.shortName ?? course?.name,
          format: round.format === "scramble" ? "scramblePairs" : "stableford",
          par: course?.par,
          yards: course?.yards,
          holes: course?.holes ?? [],
          courseTee:course?.teeName,
          courseTeeGroup:course?.teeGroup,
          courseRating:course?.courseRating,
          slopeRating:course?.slopeRating,
          courseClub:course?.club,
          courseSource:course?.source,
          groups,
          bonusHoles: [
            ...round.longestDriveHoles.map((hole) => ({
              hole,
              type: "Longest Drive",
              points: round.longestDrivePoints,
            })),
            ...round.nearestPinHoles.map((hole) => ({
              hole,
              type: "Nearest Pin",
              points: round.nearestPinPoints,
            })),
          ],
        };
      }),
    };
  }, [
    editingSlug,
    eventSlug,
    eventName,
    teamMode,
    teams,
    selectedPlayers,
    playerTeams,
    handicaps,
    rounds,
    libraryCourses,
    players,
useGroups,
  livePushesEnabled,
]);

  function togglePlayer(playerId: number) {
    setSelectedPlayerIds((current) => {
      if (current.includes(playerId)) {
        return current.filter((id) => id !== playerId);
      }

      return [...current, playerId];
    });
  }

  function updateHandicap(
    playerId: number,
    type: "stableford" | "scramble",
    value: string
  ) {
    setHandicaps((current) => ({
      ...current,
      [playerId]: {
        stableford: current[playerId]?.stableford ?? "",
        scramble: current[playerId]?.scramble ?? "",
        [type]: value === "" ? "" : Number(value),
      },
    }));
  }

  function updateRound(
    roundNumber: number,
    field: keyof RoundSetup,
    value: any
  ) {
    setRounds((current) =>
      current.map((round) =>
        round.roundNumber === roundNumber
          ? {
              ...round,
              [field]: value,
            }
          : round
      )
    );
  }

  function updateRoundGroupCount(roundNumber: number, groupCount: number) {
    setRounds((current) =>
      current.map((round) => {
        if (round.roundNumber !== roundNumber) return round;

        const teeTimes = [...round.teeTimes];
        const groups = round.groups.map((group) => [...group]);
        const pairs = round.pairs.map((groupPairs) =>
          groupPairs.map((pair) => ({ ...pair }))
        );

        while (teeTimes.length < groupCount) teeTimes.push("");
        while (groups.length < groupCount) groups.push(makeEmptyGroup());
        while (pairs.length < groupCount) pairs.push(makeEmptyPairs());

        return {
          ...round,
          groupCount,
          teeTimes: teeTimes.slice(0, groupCount),
          groups: groups.slice(0, groupCount),
          pairs: pairs.slice(0, groupCount),
        };
      })
    );
  }

  function updateTeeTime(
    roundNumber: number,
    groupIndex: number,
    value: string
  ) {
    setRounds((current) =>
      current.map((round) => {
        if (round.roundNumber !== roundNumber) return round;

        const teeTimes = [...round.teeTimes];
        teeTimes[groupIndex] = value;

        return {
          ...round,
          teeTimes,
        };
      })
    );
  }

  function updateGroupPlayer(
    roundNumber: number,
    groupIndex: number,
    slotIndex: number,
    playerId: string
  ) {
    setRounds((current) =>
      current.map((round) => {
        if (round.roundNumber !== roundNumber) return round;

        const groups = round.groups.map((group) => [...group]);
        groups[groupIndex][slotIndex] = playerId;

        return {
          ...round,
          groups,
        };
      })
    );
  }

  function updatePairPlayer(
    roundNumber: number,
    groupIndex: number,
    pairIndex: number,
    playerSlot: "player1Id" | "player2Id",
    playerId: string
  ) {
    setRounds((current) =>
      current.map((round) => {
        if (round.roundNumber !== roundNumber) return round;

        const pairs = round.pairs.map((groupPairs) =>
          groupPairs.map((pair) => ({ ...pair }))
        );

        pairs[groupIndex][pairIndex][playerSlot] = playerId;
        pairs[groupIndex][pairIndex].finalHandicap = "";

        return {
          ...round,
          pairs,
        };
      })
    );
  }

  function updatePairName(roundNumber: number, groupIndex: number, pairIndex: number, value: string) {
    setRounds((current) => current.map((round) => {
      if (round.roundNumber !== roundNumber) return round;
      return {
        ...round,
        pairs: round.pairs.map((group, g) => group.map((pair, p) =>
          g === groupIndex && p === pairIndex ? { ...pair, pairName: value } : pair
        )),
      };
    }));
  }

  function updatePairFinalHandicap(
    roundNumber: number,
    groupIndex: number,
    pairIndex: number,
    value: string
  ) {
    setRounds((current) =>
      current.map((round) => {
        if (round.roundNumber !== roundNumber) return round;

        const pairs = round.pairs.map((groupPairs) =>
          groupPairs.map((pair) => ({ ...pair }))
        );

        pairs[groupIndex][pairIndex].finalHandicap =
          value === "" ? "" : Number(value);

        return {
          ...round,
          pairs,
        };
      })
    );
  }

  function toggleBonusHole(
    roundNumber: number,
    field: "longestDriveHoles" | "nearestPinHoles",
    hole: number
  ) {
    setRounds((current) =>
      current.map((round) => {
        if (round.roundNumber !== roundNumber) return round;

        const currentHoles = round[field];
        const updatedHoles = currentHoles.includes(hole)
          ? currentHoles.filter((item) => item !== hole)
          : [...currentHoles, hole].sort((a, b) => a - b);

        return {
          ...round,
          [field]: updatedHoles,
        };
      })
    );
  }

function openEditor() {
  setShowEditor(true);
  setSavedTournamentsOpen(false);

  setTimeout(() => {
    editorRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }, 100);
}

function handleNewTournament() {
  setEditingSlug("");
  setEventName("");
  setRoundCount(1);
  setRounds([makeRound(1, COURSES[0]?.id ?? "")]);
  setSelectedPlayerIds([]);
  setPlayerTeams({});
  setTeamMode("none");

  setUseGroups(false);
  setLivePushesEnabled(true);
  setSaveMessage("New tournament started.");
  openEditor();
}

  async function handleSaveTournament() {
    try {
      setIsSaving(true);
      setSaveMessage("");

      if (!eventName.trim()) {
        setSaveMessage("❌ Add an event name first.");
        return;
      }

      if(rounds.some(round=>!resolveCourse(round)?.holes?.length)){setSaveMessage("❌ Select a valid course for each round.");return;}
      if (selectedPlayerIds.length === 0) {
        setSaveMessage("❌ Select at least one player.");
        return;
      }

     await saveTournamentV2({
  slug: tournamentPreview.slug,
  name: tournamentPreview.name,
  rounds: tournamentPreview.rounds,
  players: tournamentPreview.players,
  team_mode: tournamentPreview.teamMode,
  teams: tournamentPreview.teams,
  live_pushes_enabled: tournamentPreview.livePushesEnabled,
});

await setActiveTournamentV2(tournamentPreview.slug);

setEditingSlug(tournamentPreview.slug);
setSaveMessage("✅ Tournament saved and set active.");
await loadSavedTournaments();
    } catch (error: any) {
      setSaveMessage(`❌ ${error.message ?? "Could not save tournament."}`);
    } finally {
      setIsSaving(false);
    }
  }

  async function loadSavedTournaments() {
    try {
      setIsLoadingTournaments(true);
      const tournaments = await getAllTournamentsV2();
      setSavedTournaments(tournaments ?? []);
    } catch (error) {
      console.error(error);
    } finally {
      setIsLoadingTournaments(false);
    }
  }

  async function handleFinaleSettings(tournament: any, patch: Parameters<typeof updateTournamentFinale>[1]) {
    if (tournament.finale_revealed_at || finaleBusySlug) return;
    if (patch.finale_enabled === false && tournament.finale_enabled && !window.confirm("Turn off the scoreboard freeze? Any hidden scores will become visible.")) return;
    if (patch.finale_blur_points === false && tournament.finale_blur_points && !window.confirm("Show frozen point totals again? Final holes will stay hidden.")) return;
    setFinaleBusySlug(tournament.slug);
    setFinaleReview(null);
    setFinaleNotice(null);
    try {
      const saved = await updateTournamentFinale(tournament.slug, patch);
      setSavedTournaments((current) => current.map((item) => item.slug === tournament.slug ? {...item, ...saved} : item));
      setFinaleNotice({slug:tournament.slug, text: saved.finale_enabled ? `Saved · freeze before hole ${19 - finaleHideHoles(saved)} · frozen points ${saved.finale_blur_points ? "hidden" : "visible"}.` : "Scoreboard freeze off. Winners celebration remains available."});
    } catch (error: any) {
      setFinaleNotice({slug:tournament.slug, error:true, text: error?.message ?? "Could not save freeze settings."});
    } finally { setFinaleBusySlug(""); }
  }

  async function prepareFinaleReveal(tournament: any) {
    if (!tournament.is_active || tournament.finale_revealed_at || finaleBusySlug) return;
    setFinaleBusySlug(tournament.slug);
    setFinaleReview(null);
    setFinaleNotice(null);
    try {
      const [scores, scrambles] = await Promise.all([getScores(tournament.slug), getScrambleScores(tournament.slug)]);
      const completion = finaleCompletion(tournament, scores, scrambles);
      if (completion.completed === 0) {
        setFinaleNotice({slug:tournament.slug, error:true, text:"No recorded scores to reveal yet."});
        return;
      }
      setFinaleReview({slug:tournament.slug, stage:1, ...completion});
    } catch (error: any) {
      setFinaleNotice({slug:tournament.slug, error:true, text:error?.message ?? "Could not check scores."});
    } finally { setFinaleBusySlug(""); }
  }

  async function handleFinaleReveal(tournament: any) {
    if (!tournament.is_active || tournament.finale_revealed_at || finaleBusySlug ||
        !finaleReview || finaleReview.slug !== tournament.slug || finaleReview.stage !== 2) return;
    setFinaleBusySlug(tournament.slug);
    setFinaleNotice(null);
    try {
      const [scores, scrambles] = await Promise.all([getScores(tournament.slug), getScrambleScores(tournament.slug)]);
      const completion = finaleCompletion(tournament, scores, scrambles);
      if (completion.completed === 0) {
        setFinaleReview(null);
        setFinaleNotice({slug:tournament.slug, error:true, text:"No recorded scores to reveal yet."});
        return;
      }
      if (completion.completed < finaleReview.completed || completion.expected !== finaleReview.expected) {
        setFinaleReview({slug:tournament.slug, stage:1, ...completion});
        setFinaleNotice({slug:tournament.slug, error:true, text:"Score totals changed. Please review again."});
        return;
      }
      const saved = await launchTournamentFinale(tournament.slug);
      setSavedTournaments((current) => current.map((item) => item.slug === tournament.slug ? {...item, ...saved} : item));
      setFinaleReview(null);
      setFinaleNotice({slug:tournament.slug, text:"Reveal sent! The winners celebration will now play on every player's leaderboard."});
      void checkTournamentResults({...tournament,...saved}).catch(console.error);
    } catch (error: any) {
      setFinaleNotice({slug:tournament.slug, error:true, text:error?.message ?? "Could not launch reveal. Refresh to check the current status."});
    } finally { setFinaleBusySlug(""); }
  }

  function loadTournamentIntoEditor(tournament: any) {
    setEditingSlug(tournament.slug ?? "");
    setEventName(tournament.name ?? "");
    setTeamMode(tournament.team_mode ?? tournament.teamMode ?? "none");
    setLivePushesEnabled(tournament.live_pushes_enabled !== false);
    
const savedRounds = tournament.rounds ?? [];
const hasRealGroups = savedRounds.some((round: any) =>
  round.groups?.some((group: any) => group.name !== "All Players")
);

setUseGroups(Boolean(tournament.useGroups ?? hasRealGroups));
    const loadedPlayers = tournament.players ?? [];
    setSelectedPlayerIds(loadedPlayers.map((player: any) => player.id));

    const loadedTeams: Record<number, string> = {};
    const loadedHandicaps: Record<number, PlayerHandicaps> = {};

    loadedPlayers.forEach((player: any) => {
      loadedTeams[player.id] = player.eventTeam ?? "";
      loadedHandicaps[player.id] = {
        stableford: player.stablefordHandicap ?? player.eventHandicap ?? "",
        scramble: player.scrambleHandicap ?? "",
      };
    });

    setPlayerTeams(loadedTeams);
    setHandicaps((current) => ({
      ...current,
      ...loadedHandicaps,
    }));

    const loadedRounds = tournament.rounds ?? [];

    setRoundCount(loadedRounds.length === 2 ? 2 : 1);

    setRounds(
      loadedRounds.map((round: any, index: number) => {
        const groupCount = round.groups?.length || 1;

        return {
  roundNumber: round.roundNumber ?? round.id ?? index + 1,
  date: round.date ?? round.roundDate ?? round.round_date ?? "",
  courseId: round.courseId,
  courseSnapshot: Array.isArray(round.holes)&&round.holes.length?{id:round.courseId,name:round.courseName??round.course??"Course",shortName:round.course??round.courseName??"Course",club:round.courseClub??round.courseName??round.course??"Course",par:round.par??0,yards:round.yards??0,holes:round.holes,teeName:round.courseTee,teeGroup:round.courseTeeGroup,courseRating:round.courseRating,slopeRating:round.slopeRating,source:round.courseSource}:undefined,
  format:
            round.format === "scramblePairs" || round.format === "scramble"
              ? "scramble"
              : "stableford",
          groupCount,
          teeTimes: round.groups?.map((group: any) => group.teeTime ?? "") ?? [
            "",
          ],
          groups:
            round.groups?.map((group: any) => {
              const playerIds =
                group.players?.map((player: any) =>
                  String(player.player_id ?? player.id)
                ) ?? [];

              return [...playerIds, "", "", "", ""].slice(0, 4);
            }) ?? [makeEmptyGroup()],
          pairs:
            round.groups?.map((group: any) => {
              if (!group.pairs?.length) return makeEmptyPairs();

              return group.pairs.map((pair: any) => ({
                pairName: typeof pair.pairName === "string" ? pair.pairName : "",
                player1Id: pair.player1_id ? String(pair.player1_id) : "",
                player2Id: pair.player2_id ? String(pair.player2_id) : "",
                finalHandicap:
  pair.finalHandicap === "" || pair.finalHandicap == null
    ? ""
    : Number(pair.finalHandicap),
              }));
            }) ?? [makeEmptyPairs()],
          longestDrivePoints:
            round.bonusHoles?.find((bonus: any) => bonus.type === "Longest Drive")
              ?.points ?? 2,
          nearestPinPoints:
            round.bonusHoles?.find((bonus: any) => bonus.type === "Nearest Pin")
              ?.points ?? 2,
          longestDriveHoles:
            round.bonusHoles
              ?.filter((bonus: any) => bonus.type === "Longest Drive")
              .map((bonus: any) => bonus.hole) ?? [],
          nearestPinHoles:
            round.bonusHoles
              ?.filter((bonus: any) => bonus.type === "Nearest Pin")
              .map((bonus: any) => bonus.hole) ?? [],
        };
      })
    );

    setSaveMessage(`Loaded ${tournament.name} for editing.`);
  }

  async function handleSetActive(tournament: any) {
  await setActiveTournamentV2(tournament.slug);
  loadTournamentIntoEditor(tournament);
  setSaveMessage("✅ Active tournament updated and loaded.");
  await loadSavedTournaments();
}

async function handleResetTournament(tournament: any) {
  const tournamentName = tournament.name ?? "this tournament";
  const tournamentSlug = tournament.slug;

  if (!tournamentSlug) {
    setSaveMessage("❌ Tournament slug could not be found.");
    return;
  }

  const confirmed = window.confirm(
    `Reset all scores for ${tournamentName}?\n\nThis will permanently delete:\n• Stableford scores\n• Scramble scores\n• Bonus-hole winners\n• Live scoring progress\n• Moments generated from these scores\n\nThe tournament setup itself will not be deleted.`
  );

  if (!confirmed) return;

  try {
    setResettingSlug(tournamentSlug);
    setSaveMessage("");

    await resetEventScores(tournamentSlug);
    if (tournament.finale_revealed_at) await updateTournamentFinale(tournamentSlug, { finale_revealed_at: null });
    await loadSavedTournaments();

    /*
      Save a reset marker for the Live Centre.
      The Moments feed can listen for this marker and clear itself.
    */
    localStorage.setItem(
      `swift-tees-reset-${tournamentSlug}`,
      new Date().toISOString()
    );

    window.dispatchEvent(
      new CustomEvent("swift-tees-tournament-reset", {
        detail: {
          eventSlug: tournamentSlug,
        },
      })
    );

    setSaveMessage(
      `✅ ${tournamentName} scores, bonus winners, progress and commentary reset.`
    );
  } catch (error: any) {
    console.error("Could not reset tournament:", error);

    setSaveMessage(
      `❌ Could not reset ${tournamentName}. ${
        error?.message ?? "Please try again."
      }`
    );
  } finally {
    setResettingSlug("");
  }
}

 async function handleDeleteTournament(slug: string) {
  const confirmed = window.confirm(
    "Delete this tournament? This cannot be undone.\n\nThis will also permanently delete its scores, commentary and notification history."
  );

  if (!confirmed) return;

  try {
    // Clear everything tied to this event slug first, including
    // live_moments notification checkpoints, so reusing the same
    // slug later starts as a genuinely fresh tournament.
    await resetEventScores(slug);

    // Then remove the tournament setup itself.
    await deleteTournamentV2(slug);

    localStorage.removeItem(`swift-tees-reset-${slug}`);

    setSaveMessage(
      "🗑 Tournament and its scores, commentary and notification history deleted."
    );

    await loadSavedTournaments();
  } catch (error: any) {
    console.error("Could not delete tournament:", error);

    setSaveMessage(
      `❌ Could not delete tournament. ${
        error?.message ?? "Please try again."
      }`
    );
  }
}

  return (
  <main className="min-h-screen bg-[#f3f5f1] text-slate-900 px-3 py-3 pb-28 sm:px-5">
      <div className="mx-auto max-w-4xl space-y-3">
        <header className="flex items-center justify-between gap-3 px-1">
          <div><p className="text-[10px] font-black uppercase tracking-[.2em] text-green-700">Swift Tees</p><h1 className="text-2xl font-black tracking-tight text-green-950">Tournament setup</h1></div>
          <button type="button" onClick={handleNewTournament} className="shrink-0 rounded-xl bg-green-800 px-3 py-2.5 text-sm font-black text-white shadow-sm">+ New</button>
        </header>
        {saveMessage && <p role="status" className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-green-950">{saveMessage}</p>}
 <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
  <div className="flex items-center justify-between gap-3 p-4">
    <button
      type="button"
      onClick={() => setSavedTournamentsOpen((current) => !current)}
      className="flex min-w-0 flex-1 items-center justify-between gap-3 text-left"
    >
      <div>
        <h2 className="text-lg font-black text-green-950">
          Saved Tournaments
        </h2>

        <p className="mt-1 text-xs font-semibold text-slate-500">
          {savedTournaments.length} saved
          {!savedTournamentsOpen && showEditor ? " • Editing below" : ""}
        </p>
      </div>

      <span className="shrink-0 text-sm font-black text-green-700">
        {savedTournamentsOpen ? "Collapse ▲" : "Open ▼"}
      </span>
    </button>

    {savedTournamentsOpen && (
      <button
        type="button"
        onClick={loadSavedTournaments}
        className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-black text-green-950 hover:bg-green-50"
      >
        Refresh
      </button>
    )}
  </div>

  {savedTournamentsOpen && (
    <div className="border-t border-slate-200 p-3">

          {isLoadingTournaments ? (
            <p className="mt-3 text-slate-400">Loading...</p>
          ) : (
            <div className="space-y-2">
              {savedTournaments.map((tournament) => (
                
<div
  key={tournament.id}
  className={`rounded-xl border p-2.5 shadow-sm ${
    tournament.is_active
      ? "border-green-600 bg-green-100 shadow-md ring-2 ring-green-200"
      : "border-slate-200 bg-white"
  }`}
>
  <div className="flex items-start justify-between gap-3">
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-base font-black text-green-950">
          {tournament.name}
        </h3>

        {tournament.is_active && (
          <span className="rounded-full bg-green-700 px-2.5 py-1 text-[10px] font-black uppercase tracking-wide text-white">
            Active
          </span>
        )}
      </div>


    </div>

    <div className="text-2xl">
      {tournament.is_active ? "🔥" : "⛳"}
    </div>
  </div>

  <div className="mt-2 space-y-1.5">
  <p className="text-xs font-semibold text-slate-600">
    👥 {tournament.players?.length ?? 0} players
    {" • "}
    ⛳ {tournament.rounds?.length ?? 0} rounds
    {" • "}
    {tournament.team_mode === "teams" ||
    tournament.teamMode === "teams"
      ? "Teams"
      : "Singles"}
  </p>

  <div className="flex flex-wrap gap-1.5">
    {(tournament.rounds ?? []).map((round: any, index: number) => {
      const course =
        round.courseName ??
        round.course ??
        round.courseId ??
        "Course";

      const format =
        round.format === "scramblePairs" ||
        round.format === "scramble"
          ? "Scramble"
          : "Stableford";

      return (
        <span
          key={round.id ?? round.roundNumber ?? index}
          className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-600"
        >
          {round.date ? `${formatRoundDate(round.date)} · ` : ""}
{course} · {format}
        </span>
      );
    })}
  </div>
</div>

<details open={Boolean(tournament.is_active)} aria-label="Scoreboard freeze and winners celebration" className="group mt-2 rounded-xl border border-emerald-800 bg-green-950 p-2.5 text-white">
  <summary className="flex cursor-pointer list-none items-center justify-between gap-2">
    <h3 className="text-sm font-black text-amber-200">🏁 Finale settings <span aria-hidden="true" className="group-open:hidden">▾</span><span aria-hidden="true" className="hidden group-open:inline">▴</span></h3>
    <span className="rounded-full bg-white/10 px-2 py-1 text-[10px] font-bold text-emerald-100">{tournament.finale_revealed_at ? "Revealed" : finaleBusySlug === tournament.slug ? "Saving…" : finaleNotice && finaleNotice.slug === tournament.slug && finaleNotice.error ? "Check settings" : "Auto-save"}</span>
  </summary>
  <div className="mt-2 rounded-xl bg-white/10 px-2.5">
    {([
      {key:"finale_enabled", label:"Freeze scoreboard", description:"Scoring stays open for everyone.", checked:Boolean(tournament.finale_enabled)},
      {key:"finale_blur_points", label:"Blur frozen points", description:"Hide the total when a player or pair freezes.", checked:Boolean(tournament.finale_blur_points)}
    ] as const).map((setting) => {
      const disabled = Boolean(finaleBusySlug) || Boolean(tournament.finale_revealed_at) || (setting.key === "finale_blur_points" && !tournament.finale_enabled);
      const checked = setting.checked && (setting.key === "finale_enabled" || Boolean(tournament.finale_enabled));
      return <div key={setting.key} className="flex items-center justify-between gap-2 border-b border-white/10 py-2.5 last:border-b-0">
        <div className={disabled && !tournament.finale_revealed_at && !finaleBusySlug ? "opacity-60" : ""}><h4 className="text-sm font-bold">{setting.label}</h4><p className="mt-0.5 text-[11px] leading-snug text-emerald-100">{setting.description}</p></div>
        <button type="button" role="switch" aria-label={setting.label} aria-checked={checked} disabled={disabled} onClick={() => handleFinaleSettings(tournament, setting.key === "finale_enabled" ? {finale_enabled: !setting.checked} : {finale_blur_points: !setting.checked})} className="flex min-h-10 shrink-0 items-center gap-2 rounded-full disabled:opacity-50">
          <span className="text-[10px] font-black">{checked ? "ON" : "OFF"}</span>
          <span className={`relative inline-block h-7 w-12 rounded-full border transition-colors ${checked ? "border-emerald-300 bg-emerald-500" : "border-white/40 bg-slate-600"}`}><span className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${checked ? "translate-x-5" : "translate-x-0"}`} /></span>
        </button>
      </div>;
    })}
  </div>
  {tournament.finale_enabled && !tournament.finale_revealed_at && <div className="mt-2 rounded-xl bg-white/10 p-2.5">
    <p className="mb-2 text-xs font-bold text-emerald-100">Freeze before hole</p>
    <div role="group" aria-label="Freeze before hole" className="grid grid-cols-3 gap-1.5">
      {[3,2,1].map((count) => <button key={count} type="button" aria-pressed={finaleHideHoles(tournament) === count} disabled={Boolean(finaleBusySlug)} onClick={() => handleFinaleSettings(tournament, {finale_hide_holes:count})} className={`rounded-lg border px-1 py-2 text-center disabled:opacity-60 ${finaleHideHoles(tournament) === count ? "border-emerald-300 bg-emerald-400 text-green-950" : "border-white/20 bg-white/5 text-white"}`}><span className="block text-base font-black">{19-count}</span><span className="block text-[10px] font-bold">Last {count} {count === 1 ? "hole" : "holes"}</span></button>)}
    </div>
    <p className="mt-2 text-[11px] text-emerald-100">After hole {18-finaleHideHoles(tournament)}, {tournament.finale_blur_points ? "points blur in red; positions stay visible." : "points stay visible but stop updating."}</p>
  </div>}
  <div className="mt-3 border-t border-white/15 pt-3">
    <div className="flex items-start justify-between gap-2">
      <div><h3 className="text-sm font-black text-amber-200">🏆 Winners celebration</h3><p className="mt-0.5 text-[11px] text-emerald-100">Available with or without a frozen leaderboard.</p></div>
    </div>
    {tournament.finale_revealed_at ? (
      <div role="status" className="mt-2 rounded-lg border border-emerald-400/50 bg-emerald-800/50 p-2.5">
        <p className="font-black text-emerald-100">✓ Reveal launched</p>
        <p className="mt-1 text-xs text-emerald-50">Sent at {new Date(tournament.finale_revealed_at).toLocaleTimeString("en-GB", {hour:"2-digit",minute:"2-digit"})}. Players will see the celebration on the leaderboard.</p>
        {tournament.is_active && <a href="/live-centre" className="mt-2 inline-flex rounded-lg bg-amber-300 px-3 py-2 text-xs font-black text-green-950">Watch the celebration →</a>}
      </div>
    ) : finaleReview && finaleReview.slug === tournament.slug && tournament.is_active ? (
      <div role="group" aria-label="Confirm winners celebration" className="mt-2 rounded-lg border border-amber-300/50 bg-white/10 p-3">
        <p className="text-xs font-black uppercase tracking-wide text-amber-200">Confirm {finaleReview.stage} of 2</p>
        <p className="mt-1 text-sm font-black">{finaleReview.stage === 1 ? "Ready to announce the winners?" : "Final confirmation — launch for everyone?"}</p>
        <p className="mt-1 text-xs text-emerald-100">{finaleReview.completed}/{finaleReview.expected} score entries recorded.</p>
        {!finaleReview.ready && <p className="mt-2 rounded-md bg-amber-300 p-2 text-xs font-bold text-green-950">Some scores are missing. The result may be incomplete.</p>}
        <p className="mt-2 text-xs text-emerald-100">{finaleReview.stage === 1 ? "Check that the players are ready. Nothing has been revealed yet." : "This will publish the results and start the animation on all phones viewing the leaderboard. It cannot be undone here."}</p>
        <div className="mt-3 flex gap-2">
          <button type="button" disabled={Boolean(finaleBusySlug)} onClick={() => {setFinaleReview(null);setFinaleNotice(null);}} className="flex-1 rounded-lg border border-white/40 px-2 py-2 text-xs font-bold">Cancel</button>
          <button type="button" disabled={Boolean(finaleBusySlug)} onClick={() => finaleReview.stage === 1 ? setFinaleReview({...finaleReview,stage:2}) : handleFinaleReveal(tournament)} className="flex-[2] rounded-lg bg-amber-300 px-2 py-2 text-xs font-black text-green-950 disabled:opacity-50">{finaleBusySlug === tournament.slug ? "Launching…" : finaleReview.stage === 1 ? "Confirm & continue" : "Yes — launch now"}</button>
        </div>
      </div>
    ) : (
      <button type="button" disabled={!tournament.is_active || Boolean(finaleBusySlug)} onClick={() => prepareFinaleReveal(tournament)} className="mt-2 w-full rounded-lg bg-amber-300 p-2.5 text-sm font-black text-green-950 disabled:opacity-50">{finaleBusySlug === tournament.slug ? "Please wait…" : tournament.is_active ? "🏆 Reveal the winners" : "Set active to reveal"}</button>
    )}
  </div>
  {finaleNotice && finaleNotice.slug === tournament.slug && <p role={finaleNotice.error ? "alert" : "status"} className={`mt-2 rounded-lg p-2 text-xs font-bold ${finaleNotice.error ? "bg-red-100 text-red-900" : "bg-emerald-100 text-green-950"}`}>{finaleNotice.text}</p>}
</details>
<div className="mt-2 flex flex-wrap gap-1.5">
  


                    <button
                      type="button"
                      onClick={() => {
  loadTournamentIntoEditor(tournament);
  openEditor();
}}
                      className="rounded-lg bg-emerald-500 px-3 py-2 text-sm font-black text-slate-950"
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSetActive(tournament)}
                      className="rounded-lg bg-yellow-400 px-3 py-2 text-sm font-black text-slate-950"
                    >
                      Set Active
                    </button>

                    <button
  type="button"
  onClick={() => handleResetTournament(tournament)}
  disabled={resettingSlug === tournament.slug}
  className="rounded-lg border border-orange-300 bg-orange-100 px-3 py-2 text-sm font-black text-orange-900 disabled:cursor-not-allowed disabled:opacity-60"
>
  {resettingSlug === tournament.slug
    ? "Resetting..."
    : "Reset Scores"}
</button>

<button
  type="button"
  onClick={() => handleDeleteTournament(tournament.slug)}
  disabled={resettingSlug === tournament.slug}
  className="rounded-lg bg-red-500 px-3 py-2 text-sm font-black text-white disabled:opacity-60"
>
  Delete
</button>
                  </div>
                </div>
              ))}
            </div>
                    )}
        </div>
      )}
    </section>

{showEditor && (
  <div ref={editorRef} className="scroll-mt-4 space-y-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
  

  <div className="flex items-center justify-between gap-2"><h2 className="text-base font-black text-green-950">{editingSlug ? "Edit tournament" : "New tournament"}</h2><button type="button" onClick={handleSaveTournament} disabled={isSaving} className="rounded-lg bg-green-800 px-3 py-2 text-sm font-black text-white disabled:opacity-50">{isSaving ? "Saving…" : "Save"}</button></div>
  <label className="mt-1.5 block text-xs font-bold text-slate-500">Event name</label>



  <input
    value={eventName}
    onChange={(event) => {
      setEventName(event.target.value);
      if (!editingSlug) setSaveMessage("");
    }}
    placeholder="e.g. Carden Park 2026"
    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-slate-900 outline-none focus:border-green-700"
  />

  
</section>

<details className={`rounded-2xl border p-3 shadow-sm ${
  livePushesEnabled
    ? "border-green-200 bg-green-50"
    : "border-red-300 bg-red-50"
}`}>
  <summary className="flex cursor-pointer list-none items-center justify-between gap-2"><span className="text-sm font-black text-green-950">🔔 Live notifications</span><span className="text-xs font-bold text-slate-600">{livePushesEnabled ? "On" : "Off"} · Edit ▾</span></summary>
  <div className="mt-2 flex items-center justify-between gap-3 border-t border-slate-200 pt-2">
    <div>
      <p className={`mt-1 text-sm font-bold ${
        livePushesEnabled ? "text-green-800" : "text-red-700"
      }`}>
        {livePushesEnabled
          ? "ON — automatic hole updates will be sent."
          : "OFF — automatic hole updates are paused."}
      </p>
      <p className="mt-2 text-xs leading-5 text-slate-500">
        Scoring, leaderboards, offline sync, Results and manual Admin notifications are unaffected.
      </p>
    </div>

    <button
      type="button"
      onClick={() => setLivePushesEnabled((current) => !current)}
      aria-pressed={livePushesEnabled}
      className={`relative h-9 w-16 shrink-0 rounded-full transition ${
        livePushesEnabled ? "bg-green-700" : "bg-red-500"
      }`}
    >
      <span
        className={`absolute top-1 h-7 w-7 rounded-full bg-white shadow transition ${
          livePushesEnabled ? "left-8" : "left-1"
        }`}
      />
    </button>
  </div>
</details>

        <details className="group rounded-2xl border border-slate-200 bg-white shadow-sm">
  <summary className="cursor-pointer list-none px-2.5 py-2.5">
    <div className="flex items-center justify-between gap-3">
      <div>
        <h2 className="text-lg font-black text-green-950">
          Select Players
        </h2>

        <p className="mt-0.5 text-xs text-slate-500">{selectedPlayerIds.length} selected</p>
      </div>

      <span className="text-sm font-black text-green-700 group-open:hidden">
        Open
      </span>

      <span className="hidden text-sm font-black text-green-700 group-open:inline">
        Close
      </span>
    </div>
  </summary>

  <div className="border-t border-slate-200 p-2.5">


          <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
            {players.map((player) => {
              const selected = selectedPlayerIds.includes(player.id);

              return (
                <button
                  key={player.id}
                  type="button"
                  onClick={() => togglePlayer(player.id)}
                  className={`min-h-10 rounded-lg border px-1.5 py-1.5 text-center text-xs ${
                    selected
                      ? "border-emerald-400 bg-emerald-500 text-slate-950"
                      : "border-slate-200 bg-white text-green-950"
                  }`}
                >
                  <p className="font-black">{player.name}</p>
                </button>
              );
            })}
          </div>


  </div>
</details>

      

<details className="group rounded-2xl border border-slate-200 bg-white shadow-sm">
  <summary className="cursor-pointer list-none px-2.5 py-2.5">
    <div className="flex items-center justify-between gap-3">
      <div>
        <h2 className="text-base font-black text-green-950">Event format</h2>

        <p className="mt-0.5 text-xs leading-snug text-slate-500">
  {roundCount} round{roundCount === 1 ? "" : "s"}
  {" • "}
  {selectedPlayers.length} players
  {" • "}
  {teamMode === "teams" ? "Teams" : "Individual"} · {useGroups ? "Multiple tees" : "Single tee"}
</p>
      </div>

      <span className="text-sm font-black text-green-700 group-open:hidden">
        Open
      </span>

      <span className="hidden text-sm font-black text-green-700 group-open:inline">
        Close
      </span>
    </div>
  </summary>

  <div className="divide-y divide-slate-100 border-t border-slate-200 px-2.5 py-1">
    <div className="grid grid-cols-[82px_minmax(0,1fr)] items-center gap-2 py-1.5">
      <p className="text-xs font-bold text-slate-600">Rounds</p>
      <div role="group" aria-label="Number of rounds" className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-0.5">
        {[1,2].map(count=><button key={count} type="button" aria-pressed={roundCount===count} onClick={()=>setRoundCount(count as 1|2)} className={`min-h-10 rounded-md px-1 text-xs font-black ${roundCount===count?"bg-emerald-500 text-green-950 shadow-sm":"bg-white text-green-950"}`}>{count===1?"1 round":"2 rounds"}</button>)}
      </div>
    </div>
    <div className="grid grid-cols-[82px_minmax(0,1fr)] items-center gap-2 py-1.5">
      <p className="text-xs font-bold text-slate-600">Event type</p>
      <div role="group" aria-label="Event type" className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-0.5">
        {([{value:"none",label:"Individual"},{value:"teams",label:"Teams"}] as const).map(choice=><button key={choice.value} type="button" aria-pressed={teamMode===choice.value} onClick={()=>setTeamMode(choice.value)} className={`min-h-10 rounded-md px-1 text-xs font-black ${teamMode===choice.value?"bg-emerald-500 text-green-950 shadow-sm":"bg-white text-green-950"}`}>{choice.label}</button>)}
      </div>
    </div>
    <div className="grid grid-cols-[82px_minmax(0,1fr)] items-center gap-2 py-1.5">
      <p className="text-xs font-bold text-slate-600">Tee times</p>
      <div role="group" aria-label="Playing structure" className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-0.5">
        {[false,true].map(multiple=><button key={String(multiple)} type="button" aria-pressed={useGroups===multiple} onClick={()=>setUseGroups(multiple)} className={`min-h-10 rounded-md px-1 text-xs font-black ${useGroups===multiple?"bg-emerald-500 text-green-950 shadow-sm":"bg-white text-green-950"}`}>{multiple?"Multiple":"Single"}</button>)}
      </div>
    </div>
  </div>
</details>
<details className="group rounded-2xl border border-slate-200 bg-white shadow-sm">
  <summary className="cursor-pointer list-none px-2.5 py-2.5">
    <div className="flex items-center justify-between gap-2"><div><h2 className="text-base font-black text-green-950">Handicaps &amp; teams</h2><p className="text-xs text-slate-500">{selectedPlayers.length} players · {teamMode === "teams" ? "Team event" : "Individual"}</p></div><span className="text-xs font-black text-green-700 group-open:hidden">Edit ▾</span><span className="hidden text-xs font-black text-green-700 group-open:inline">Close ▴</span></div>
  </summary>
  <div className="border-t border-slate-200 p-2.5">
    {selectedPlayers.length===0 ? <p className="text-xs text-slate-500">Select players first.</p> : <>
      <div className="mb-1 flex items-center justify-between text-[11px] font-bold text-slate-500"><span>Tournament handicaps</span>{teamMode==="teams" && <span>Assign teams</span>}</div>
      <div className={teamMode==="teams"?"divide-y divide-slate-200 overflow-hidden rounded-lg border border-slate-200 bg-slate-50":"grid grid-cols-1 gap-1.5 min-[350px]:grid-cols-2 sm:grid-cols-3"}>
        {teamMode==="teams" && <div className="grid grid-cols-[minmax(0,1fr)_54px_100px] gap-1.5 px-2 py-1 text-[10px] font-bold uppercase text-slate-500"><span>Player</span><span className="text-center">HCP</span><span className="text-center">Team</span></div>}
        {selectedPlayers.map(player=><div key={player.id} className={`grid min-w-0 items-center gap-1.5 ${teamMode==="teams"?"grid-cols-[minmax(0,1fr)_54px_100px] px-2 py-1":"grid-cols-[minmax(0,1fr)_52px] rounded-lg border border-slate-200 bg-slate-50 px-1.5 py-1"}`}>
          <label htmlFor={`hcp-${player.id}`} className="min-w-0 break-words text-xs font-bold leading-tight text-green-950">{player.name}</label>
          <input id={`hcp-${player.id}`} type="number" inputMode="decimal" aria-label={`${player.name} tournament handicap`} value={handicaps[player.id]?.stableford??""} onChange={event=>updateHandicap(player.id,"stableford",event.target.value)} className="block h-10 w-full min-w-0 rounded-md border border-slate-300 bg-white px-0.5 text-center text-base font-bold text-slate-900"/>
          {teamMode==="teams" && <select value={playerTeams[player.id]??""} onChange={event=>setPlayerTeams(current=>({...current,[player.id]:event.target.value}))} aria-label={`${player.name} team`} className="block h-10 w-full min-w-0 rounded-md border border-slate-300 bg-white px-1 text-base font-semibold text-green-950"><option value="">No team</option>{teams.map(team=><option key={team} value={team}>{team}</option>)}</select>}
        </div>)}
      </div>
    </>}
  </div>
</details>




        {rounds.map((round) => {
          const course = resolveCourse(round);

          return (
            <details
  key={round.roundNumber}
  className="group rounded-2xl border border-slate-200 bg-white shadow-sm"
>
  <summary className="cursor-pointer list-none px-2.5 py-2.5">
    <div className="flex items-center justify-between gap-3">
      <div>
        <h2 className="text-base font-black text-green-950">
          Round {round.roundNumber}
        </h2>

        <p className="mt-0.5 text-xs leading-snug text-slate-500">
  {round.date && (
    <>
      {formatRoundDate(round.date)}
      {" • "}
    </>
  )}

  {course?.shortName ?? course?.name ?? "Choose course"}
  {" • "}
  {round.format === "scramble"
    ? "Scramble Pairs"
    : "Stableford"} · {useGroups ? `${round.groupCount} tee times` : "Single tee time"}
</p>
      </div>

      <span className="text-sm font-black text-green-700 group-open:hidden">
        Open
      </span>

      <span className="hidden text-sm font-black text-green-700 group-open:inline">
        Close
      </span>
    </div>
  </summary>

  <div className="border-t border-slate-200 p-2.5">
    <div className="grid min-w-0 grid-cols-1 gap-2 min-[360px]:grid-cols-2 sm:grid-cols-3">
      <label className="block min-w-0 min-[360px]:col-span-2 sm:col-span-1">
        <span className="block text-xs font-bold text-slate-600">Round date</span>
        <input type="date" aria-label={`Round ${round.roundNumber} date`} value={round.date} onChange={event=>updateRound(round.roundNumber,"date",event.target.value)} className="mt-1 block h-11 w-full min-w-0 max-w-full appearance-none rounded-lg border border-slate-300 bg-white px-2 text-left text-base font-bold text-green-950 [color-scheme:light] [&::-webkit-date-and-time-value]:text-left"/>
      </label>
      <label className="block min-w-0">
        <span className="block text-xs font-bold text-slate-600">Course</span>
        <select aria-label={`Round ${round.roundNumber} course`} value={round.courseId} onChange={event=>{const id=event.target.value;setRounds(prev=>prev.map(r=>r.roundNumber===round.roundNumber?{...r,courseId:id,courseSnapshot:undefined}:r));}} className="mt-1 block h-11 w-full min-w-0 max-w-full rounded-lg border border-slate-300 bg-white px-2 text-base font-bold text-green-950">
          {courseSnapshotOption(round,courseOptions).map(course=><option key={course.id} value={course.id}>{course.shortName??course.name}</option>)}
        </select>
      </label>
      <label className="block min-w-0">
        <span className="block text-xs font-bold text-slate-600">Format</span>
        <select aria-label={`Round ${round.roundNumber} format`} value={round.format} onChange={event=>updateRound(round.roundNumber,"format",event.target.value as RoundFormat)} className="mt-1 block h-11 w-full min-w-0 max-w-full rounded-lg border border-slate-300 bg-white px-2 text-base font-bold text-green-950"><option value="stableford">Stableford</option><option value="scramble">Scramble Pairs</option></select>
      </label>
    </div>

              <CourseImporter onLibrary={setLibraryCourses} onSelect={course=>setRounds(prev=>prev.map(r=>r.roundNumber===round.roundNumber?{...r,courseId:course.id,courseSnapshot:course}:r))}/>
              {course && (
                <p className="mt-2 rounded-lg bg-green-50 px-2.5 py-1.5 text-xs font-semibold text-green-800">{course.club} · Par {course.par} · {course.yards} yards</p>
              )}

              {useGroups && (
  <div className="mt-2 rounded-xl bg-slate-50 border border-slate-200 p-2">
                <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] items-center gap-2"><h3 className="text-xs font-black text-green-950">Tee times &amp; groups</h3>
                <div role="group" aria-label="Number of tee times" className="grid grid-cols-4 gap-1">
                  {[1, 2, 3, 4].map((count) => (
                    <button
                      key={count}
                      type="button"
                      onClick={() =>
                        updateRoundGroupCount(round.roundNumber, count)
                      }
                      aria-pressed={round.groupCount === count} className={`min-h-10 rounded-md border px-1 text-xs font-black ${round.groupCount === count
                          ? "border-emerald-400 bg-emerald-500 text-slate-950"
                          : "border-slate-200 bg-slate-50 text-green-950"
                      }`}
                    >
                      {count}
                    </button>
                  ))}
                </div></div>

                <div className="mt-1.5 grid gap-1.5 md:grid-cols-2">
                  {Array.from({ length: round.groupCount }).map(
                    (_, groupIndex) => (
                     <details
  key={groupIndex}
  className={`rounded-xl border p-2 ${
    groupIndex % 4 === 0
      ? "border-blue-200 bg-blue-50"
      : groupIndex % 4 === 1
      ? "border-green-200 bg-green-50"
      : groupIndex % 4 === 2
      ? "border-amber-200 bg-amber-50"
      : "border-red-200 bg-red-50"
  }`}
>
                       <summary className="cursor-pointer list-none">
  <div className="flex items-center justify-between gap-2">
  <h4 className="text-sm font-black text-green-950">Group {groupIndex + 1} <span className="ml-1 text-xs font-semibold text-slate-500">{round.teeTimes[groupIndex] || "Set tee time"}</span></h4>

  <span
    className={`h-3 w-3 rounded-full ${
      groupIndex % 4 === 0
        ? "bg-blue-500"
        : groupIndex % 4 === 1
        ? "bg-green-500"
        : groupIndex % 4 === 2
        ? "bg-amber-500"
        : "bg-red-500"
    }`}
  />
</div>
  <p className="mt-1 min-h-4 text-xs leading-snug text-slate-600">{(round.format === "scramble" ? (round.pairs[groupIndex] ?? []).map((p) => p.pairName?.trim() || [getPlayer(p.player1Id)?.name, getPlayer(p.player2Id)?.name].filter(Boolean).join(" & ")).filter(Boolean).join(" · ") : (round.groups[groupIndex] ?? []).map((id) => getPlayer(id)?.name).filter(Boolean).join(" · ")) || "Choose players"} <span className="font-bold text-green-700">▾</span></p>
  </summary>
  <label className="mt-2 block text-xs font-bold text-slate-600">Tee time</label>
                        <input
                          value={round.teeTimes[groupIndex] ?? ""}
                          onChange={(event) =>
                            updateTeeTime(
                              round.roundNumber,
                              groupIndex,
                              event.target.value
                            )
                          }
                          placeholder="Tee time"
                          className="mt-1 block h-10 min-w-0 w-full rounded-lg border border-slate-300 bg-white px-2 text-base text-slate-900"
                        />

                        {round.format === "stableford" && (
                          <div className="mt-2 grid grid-cols-2 gap-1.5">
                            {[0, 1, 2, 3].map((slotIndex) => (
                              <select
                                key={slotIndex}
                                value={
                                  round.groups[groupIndex]?.[slotIndex] ?? ""
                                }
                                onChange={(event) =>
                                  updateGroupPlayer(
                                    round.roundNumber,
                                    groupIndex,
                                    slotIndex,
                                    event.target.value
                                  )
                                }
                                className="min-w-0 w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-sm text-green-950"
                              >
                                <option value="">Player {slotIndex + 1}</option>
                                {selectedPlayers.map((player) => (
                                  <option key={player.id} value={String(player.id)}>
                                    {player.name}
                                  </option>
                                ))}
                              </select>
                            ))}
                          </div>
                        )}

                        {round.format === "scramble" && (
                          <div className="mt-2 space-y-2">
                            {[0, 1].map((pairIndex) => {
                              const pair =
                                round.pairs[groupIndex]?.[pairIndex] ??
                                makeEmptyPairs()[pairIndex];

                              const calculatedHandicap = calculatePairHandicap(
                                pair.player1Id,
                                pair.player2Id
                              );

                              const finalHandicap = getFinalPairHandicap(pair);

                              return (
                                <div
                                  key={pairIndex}
                                  className="rounded-xl border border-slate-200 bg-white p-2"
                                >
                                  <p className="text-sm font-black text-green-800">
                                    Pair {pairIndex + 1}
                                  </p>

                                  <div className="mt-1 grid grid-cols-2 gap-1.5">
                                    <select
                                      value={pair.player1Id}
                                      onChange={(event) =>
                                        updatePairPlayer(
                                          round.roundNumber,
                                          groupIndex,
                                          pairIndex,
                                          "player1Id",
                                          event.target.value
                                        )
                                      }
                                      className="block h-10 min-w-0 w-full rounded-lg border border-slate-300 bg-white px-2 text-base text-slate-900"
                                    >
                                      <option value="">Player 1</option>
                                      {selectedPlayers.map((player) => (
                                        <option
                                          key={player.id}
                                          value={String(player.id)}
                                        >
                                          {player.name}
                                        </option>
                                      ))}
                                    </select>

                                    <select
                                      value={pair.player2Id}
                                      onChange={(event) =>
                                        updatePairPlayer(
                                          round.roundNumber,
                                          groupIndex,
                                          pairIndex,
                                          "player2Id",
                                          event.target.value
                                        )
                                      }
                                      className="block h-10 min-w-0 w-full rounded-lg border border-slate-300 bg-white px-2 text-base text-slate-900"
                                    >
                                      <option value="">Player 2</option>
                                      {selectedPlayers.map((player) => (
                                        <option
                                          key={player.id}
                                          value={String(player.id)}
                                        >
                                          {player.name}
                                        </option>
                                      ))}
                                    </select>
                                  </div>

                                  <label className="mt-1.5 block text-xs font-bold text-slate-500">
                                    Pair name (optional)
                                    <input
                                      type="text"
                                      maxLength={60}
                                      value={pair.pairName ?? ""}
                                      placeholder={[getPlayer(pair.player1Id)?.name, getPlayer(pair.player2Id)?.name].filter(Boolean).join(" & ") || "Player 1 & Player 2"}
                                      onChange={(event) => updatePairName(round.roundNumber, groupIndex, pairIndex, event.target.value)}
                                      className="mt-1 block h-10 min-w-0 w-full rounded-lg border border-slate-300 bg-white px-2 text-base text-slate-900"
                                    />
                                  </label>
                                  <div className="mt-1.5 grid grid-cols-[minmax(0,1fr)_74px] items-end gap-x-1.5 rounded-lg bg-slate-50 p-1.5">
                                    <p className="text-[10px] font-bold text-slate-500">
  Calculated Scramble HCP
</p>

<p className="row-start-2 text-xs font-black text-green-950">
  {calculatedHandicap === ""
    ? "Select both players"
    : `((${getStablefordHandicap(pair.player1Id)} + ${getStablefordHandicap(
        pair.player2Id
      )}) ÷ 2) × 0.75 = ${calculatedHandicap}`}
</p>

                                    <label className="col-start-2 row-start-1 text-[10px] font-bold text-slate-500">
                                      Final Pair HCP
                                    </label>
                                    <input
                                      type="number"
                                      inputMode="numeric"
                                      value={finalHandicap}
                                      onChange={(event) =>
                                        updatePairFinalHandicap(
                                          round.roundNumber,
                                          groupIndex,
                                          pairIndex,
                                          event.target.value
                                        )
                                      }
                                      className="col-start-2 row-start-2 h-10 min-w-0 w-full rounded-md border border-slate-300 bg-white px-1 text-base font-black text-slate-900"
                                    />
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </details>
                    )
                  )}
                </div>
              
  </div>
)}
{!useGroups && round.format === "scramble" && (
  <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50 p-2">
    <h3 className="font-black text-green-950">Scramble Pairs</h3>

    <p className="mt-1 text-sm text-slate-500">
      Select the two players in each scramble pair.
    </p>

    <div className="mt-1.5 grid gap-1.5 md:grid-cols-2">
      {[0, 1].map((pairIndex) => {
        const pair =
          round.pairs[0]?.[pairIndex] ?? makeEmptyPairs()[pairIndex];

        const calculatedHandicap = calculatePairHandicap(
          pair.player1Id,
          pair.player2Id
        );

        const finalHandicap = getFinalPairHandicap(pair);

        return (
          <div
            key={pairIndex}
            className="rounded-xl border border-slate-200 bg-white p-2"
          >
            <p className="font-black text-green-950">
              Pair {pairIndex + 1}
            </p>

            <div className="mt-1 grid grid-cols-2 gap-1.5">
              <select
                value={pair.player1Id}
                onChange={(event) =>
                  updatePairPlayer(
                    round.roundNumber,
                    0,
                    pairIndex,
                    "player1Id",
                    event.target.value
                  )
                }
                className="block h-10 min-w-0 w-full rounded-lg border border-slate-300 bg-white px-2 text-base text-slate-900"
              >
                <option value="">Player 1</option>

                {selectedPlayers.map((player) => (
                  <option key={player.id} value={String(player.id)}>
                    {player.name}
                  </option>
                ))}
              </select>

              <select
                value={pair.player2Id}
                onChange={(event) =>
                  updatePairPlayer(
                    round.roundNumber,
                    0,
                    pairIndex,
                    "player2Id",
                    event.target.value
                  )
                }
                className="block h-10 min-w-0 w-full rounded-lg border border-slate-300 bg-white px-2 text-base text-slate-900"
              >
                <option value="">Player 2</option>

                {selectedPlayers.map((player) => (
                  <option key={player.id} value={String(player.id)}>
                    {player.name}
                  </option>
                ))}
              </select>
            </div>

            <label className="mt-1.5 block text-xs font-bold text-slate-500">
              Pair name (optional)
              <input
                type="text"
                maxLength={60}
                value={pair.pairName ?? ""}
                placeholder={[getPlayer(pair.player1Id)?.name, getPlayer(pair.player2Id)?.name].filter(Boolean).join(" & ") || "Player 1 & Player 2"}
                onChange={(event) => updatePairName(round.roundNumber, 0, pairIndex, event.target.value)}
                className="mt-1 block h-10 min-w-0 w-full rounded-lg border border-slate-300 bg-white px-2 text-base text-slate-900"
              />
            </label>
            <div className="mt-1.5 grid grid-cols-[minmax(0,1fr)_74px] items-end gap-x-1.5 rounded-lg bg-slate-50 p-1.5">
              <p className="text-[10px] font-bold text-slate-500">
  Calculated Scramble HCP (75%)
</p>

<p className="row-start-2 text-xs font-black text-green-950">
  {calculatedHandicap === ""
    ? "Select both players"
    : `((${getStablefordHandicap(pair.player1Id)} + ${getStablefordHandicap(
    pair.player2Id
  )}) ÷ 2) × 0.75 = ${calculatedHandicap}`}
</p>

              <label className="col-start-2 row-start-1 text-[10px] font-bold text-slate-500">
                Final Pair HCP
              </label>

              <input
                type="number"
                inputMode="numeric"
                value={finalHandicap}
                onChange={(event) =>
                  updatePairFinalHandicap(
                    round.roundNumber,
                    0,
                    pairIndex,
                    event.target.value
                  )
                }
                className="col-start-2 row-start-2 h-10 min-w-0 w-full rounded-md border border-slate-300 bg-white px-1 text-base font-black text-slate-900"
              />
            </div>
          </div>
        );
      })}
    </div>
  </div>
)}
              <details className="mt-2 rounded-xl bg-white border border-slate-200 p-2.5">
                <summary className="cursor-pointer list-none flex items-center justify-between gap-2"><div><h3 className="text-sm font-black text-green-950">Bonus holes</h3><p className="text-xs text-slate-500">LD: {round.longestDriveHoles.join(", ") || "None"} · NP: {round.nearestPinHoles.join(", ") || "None"}</p></div><span className="text-xs font-bold text-green-800">Edit ▾</span></summary>

                <div className="mt-2 grid gap-2 md:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-2">
                    <div className="mb-2 flex items-center justify-between">
                      <p className="font-black">💣 Longest Drive</p>
                      <input
                        type="number"
                        value={round.longestDrivePoints}
                        onChange={(event) =>
                          updateRound(
                            round.roundNumber,
                            "longestDrivePoints",
                            Number(event.target.value)
                          )
                        }
                        className="w-16 rounded-lg border border-slate-300 bg-white px-2 py-1 text-center font-black text-slate-900"
                      />
                    </div>

                    <div className="grid grid-cols-6 gap-1.5">
                      {[...Array(18)].map((_, index) => {
                        const hole = index + 1;

                        return (
                          <button
                            key={hole}
                            type="button"
                            onClick={() =>
                              toggleBonusHole(
                                round.roundNumber,
                                "longestDriveHoles",
                                hole
                              )
                            }
                            className={`rounded-lg border p-2 text-xs font-black ${
                              round.longestDriveHoles.includes(hole)
                                ? "border-green-500 bg-green-500 text-white"
                                : "border-slate-200 bg-slate-50 text-green-950"
                            }`}
                          >
                            H{hole}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                 <div className="rounded-xl border border-slate-200 bg-slate-50 p-2">
                    <div className="mb-2 flex items-center justify-between">
                      <p className="font-black">🎯 Nearest Pin</p>
                      <input
                        type="number"
                        value={round.nearestPinPoints}
                        onChange={(event) =>
                          updateRound(
                            round.roundNumber,
                            "nearestPinPoints",
                            Number(event.target.value)
                          )
                        }
                        className="w-16 rounded-lg border border-slate-300 bg-white px-2 py-1 text-center font-black text-slate-900"
                      />
                    </div>

                    <div className="grid grid-cols-6 gap-1.5">
                      {[...Array(18)].map((_, index) => {
                        const hole = index + 1;

                        return (
                          <button
                            key={hole}
                            type="button"
                            onClick={() =>
                              toggleBonusHole(
                                round.roundNumber,
                                "nearestPinHoles",
                                hole
                              )
                            }
                            className={`rounded-lg border p-2 text-xs font-black ${
                              round.nearestPinHoles.includes(hole)
                                ? "border-green-500 bg-green-500 text-white"
                                : "border-slate-200 bg-slate-50 text-green-950"
                            }`}
                          >
                            H{hole}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
                           </details>
            </div>
          </details>
        );
        })}

        <section className="rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-4">
          <button
            type="button"
            onClick={handleSaveTournament}
            disabled={isSaving}
            className="w-full rounded-xl bg-emerald-500 px-3 py-3 font-black text-slate-950 disabled:opacity-50"
          >
            {isSaving ? "Saving..." : "Save Tournament"}
          </button>

          {saveMessage && (
            <p className="mt-2 text-sm font-bold text-green-900">{saveMessage}</p>
          )}

          <a
  href="/live-scoring-v2"
  className="mt-3 flex w-full items-center justify-center rounded-xl border border-green-700 bg-white px-3 py-3 font-black text-green-950"
>
  ⛳ Go to Scorecards
</a>
</section>
    </div>
)} 
      </div>
    </main>
  );
}