# Swift Tees intelligent Home Screen widget

The old sample widget uses the same widget identifier and is replaced in place. The separate Lock Screen / Dynamic Island Live Activity is unchanged.

## Behaviour

- **Next event:** uses the active tournament's round dates (London calendar days); future events never display entered test scores.
- **Live:** small widget shows two leaders, medium shows three, with points, round, progress and last refresh. Individual, scramble pairs and mixed-format tournament totals follow Live Centre scoring rules.
- **Finale:** never sends names or scores in a locked finale; when an admin launches the reveal, the widget keeps scores hidden for the rest of that London calendar day. This avoids spoiling the ceremony.
- **Results:** shows the completed active event, or the last explicitly revealed archived event; the published Worsley Park result is the initial fallback if no event is active or explicitly revealed. Inactive, unpublished drafts are deliberately ignored.
- **Unavailable:** if the network/API fails, it shows a neutral open-app state instead of fake results. A live snapshot expires after 90 minutes without refreshed data.
- **Tap:** uses the same Swift Tees HTTPS widget link convention as the existing Live Activity. Verify routing on a device.

The widget asks iOS for a refresh after 15 minutes when live/on event day, one hour before an event, or three hours for completed/idle states. WidgetKit controls actual refresh timing; it does not provide second-by-second live scores.

The API is a read-only projection of the existing public Live Centre data, with no new database tables, service-role credentials or pushes. It does not implement private member authentication; that needs to be designed with the future app-wide access-control feature. Testing mode for pushes is separate; actual active event scores can still be shown on event day.

## Before installing on a phone

1. Deploy the web/API change from this branch (or merge it and deploy the main branch) and verify `https://swifttees.co.uk/api/widget` returns a valid JSON payload. With no active tournament, the initial default is the published Worsley result. Do not activate a fake tournament on production.
2. On your Mac, ensure local changes are committed or stashed, then fetch the feature branch:
   ```bash
   git status
   git fetch origin
   git switch --track origin/intelligent-widget
   open ios/App/App.xcodeproj
   ```
   If the branch already exists locally, use `git switch intelligent-widget`; if the PR has been merged, use your up-to-date main branch instead.
3. Select the existing **App** scheme and your iPhone (or an iOS 26+ simulator; the existing widget extension targets iOS 26).
4. Confirm both App and SwiftTeesLiveActivity targets have correct signing/team. Run the App once, then long-press the Home Screen → Edit → Add Widget → search Swift Tees. Choose small/medium. Existing widgets should migrate because the identifier was preserved.
5. Check both sizes, device light/dark/tinted appearances, tap behaviour, network failure and refresh. The Xcode preview fixtures include upcoming and live states. No scores or notifications need to be sent to test the preview.
6. When happy, bump the App and extension versions/build numbers together to match the next App Store Connect build, archive the App scheme, and distribute using the existing TestFlight/App Store process. No automatic version bump is made here because the current App Store build is not known.

## Backend validation

```bash
node --test tests/intelligent-widget.test.cjs
npx tsc --noEmit
npx eslint app/api/widget/route.ts lib/widget-state.ts
```

A native build and device validation must be completed in Xcode; those cannot be performed on a Linux executor.
