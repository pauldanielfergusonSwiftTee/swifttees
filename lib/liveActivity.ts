import { Capacitor, registerPlugin } from "@capacitor/core";

type LiveActivityData = {
  tournamentName?: string;
  roundName?: string;

  leaderName: string;
  leaderPoints: number;

  secondName: string;
  secondPoints: number;

  thirdName: string;
  thirdPoints: number;

  progress: string;
  status?: string;
};

interface SwiftTeesLiveActivityPlugin {
  start(options: LiveActivityData): Promise<void>;
  update(options: LiveActivityData): Promise<void>;
  end(options: LiveActivityData): Promise<void>;
}

const SwiftTeesLiveActivity =
  registerPlugin<SwiftTeesLiveActivityPlugin>("SwiftTeesLiveActivity");

export function isNativeLiveActivityAvailable() {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === "ios";
}

// Temporarily suspend automatic Live Activities while the compact iOS design
// is reviewed. Do not expose finale results or recreate a dismissed activity.
let dismissal: Promise<void> | undefined;

export function dismissLiveActivity(): Promise<void> {
  if (!isNativeLiveActivityAvailable()) return Promise.resolve();
  if (dismissal) return dismissal;
  dismissal = SwiftTeesLiveActivity.end({
    leaderName: "", leaderPoints: 0,
    secondName: "", secondPoints: 0,
    thirdName: "", thirdPoints: 0,
    progress: "Ended", status: "FINAL",
  }).catch((error: unknown) => {
    dismissal = undefined;
    console.warn("Unable to dismiss Swift Tees Live Activity", error);
  });
  return dismissal;
}

export async function startLiveActivity(_data: LiveActivityData) {
  await dismissLiveActivity();
}

export async function updateLiveActivity(_data: LiveActivityData) {
  // Paused: do not send any leaderboard or ceremony payload.
}

export async function endLiveActivity(data: LiveActivityData) {
  if (!isNativeLiveActivityAvailable()) return;

  await SwiftTeesLiveActivity.end(data);
}