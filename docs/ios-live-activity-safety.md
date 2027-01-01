# Swift Tees Live Activity redesign — still disabled

The Home Screen widget and push notifications are separate from the Lock Screen/Dynamic Island Live Activity. The website's `lib/liveActivity.ts` is deliberately unchanged: automatic Live Activity starts and updates remain disabled.

## Why the previous design was paused

- The compact Dynamic Island included a player name and points, allowing it to expand horizontally.
- The ceremony's recurring "Results are in" payload could cause an activity to be recreated.
- ActivityKit updates are currently app-driven, not remote Live Activity push updates.

## Native changes

- Compact Island uses a golf flag and a maximum two-digit hole progress value, no long labels or names.
- Expanded Island and Lock Screen show the top three only for a current LIVE state. Non-live and stale states are neutral; negative hidden-score placeholders never display as numeric results.
- Native start requires the explicit `userInitiated: true` bridge argument. Passive page refreshes cannot start or recreate a dismissed activity.
- Native non-LIVE starts/updates dismiss the current activity. The end payload is blank and immediately dismissed.
- Entries stale after ten minutes unless refreshed by the app.

## Test on Mac before releasing

1. Use the App scheme / existing signing in Xcode. Preview `SwiftTeesLiveActivityLiveActivity.swift` for the compact and expanded Island, Lock Screen, long player names and finale.
2. Run a local test build on a compatible iPhone. Do not turn the production website's auto-start back on.
3. For a developer-only local JS bridge test using the Web Inspector on that installed build (if available), send a synthetic explicit start:
   ```js
   const activity = window.Capacitor.Plugins.SwiftTeesLiveActivity;
   const sample = {
     tournamentName: "Test round", roundName: "Round 1",
     leaderName: "Long test player name", leaderPoints: 10,
     secondName: "Player B", secondPoints: 9,
     thirdName: "Player C", thirdPoints: 8,
     progress: "Thru 5", status: "LIVE"
   };
   await activity.start({ ...sample, userInitiated: true });
   ```
   Verify the compact Island stays small and long-press expands standings. Then:
   ```js
   await activity.update({ ...sample, status: "REVEAL" });
   await activity.start({ ...sample, status: "REVEAL", userInitiated: true });
   await activity.start(sample);
   ```
   The first call should dismiss it; the next two must not recreate it. Cleanup: `await activity.end({})`. The production webpage still suppresses automatic activity starts, so it may also dismiss the test when the Live Centre loads. Use a non-Live-Centre page for the isolated bridge test.
4. These native changes require a real Xcode build and device test. Do not re-enable automatic Live Activities after installation; add a deliberate per-device Start/Stop experience separately once the native build is proven.

This change does not add background APNs Live Activity delivery; ordinary push notifications and Home Screen widget refresh remain independent.
