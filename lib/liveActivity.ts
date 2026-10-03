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

export async function startLiveActivity(data: LiveActivityData) {
  if (!isNativeLiveActivityAvailable()) return;

  await SwiftTeesLiveActivity.start(data);
}

export async function updateLiveActivity(data: LiveActivityData) {
  if (!isNativeLiveActivityAvailable()) return;

  await SwiftTeesLiveActivity.update(data);
}

export async function endLiveActivity(data: LiveActivityData) {
  if (!isNativeLiveActivityAvailable()) return;

  await SwiftTeesLiveActivity.end(data);
}