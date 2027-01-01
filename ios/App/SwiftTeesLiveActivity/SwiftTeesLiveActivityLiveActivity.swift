import ActivityKit
import WidgetKit
import SwiftUI

struct SwiftTeesLiveActivityLiveActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: SwiftTeesLiveActivityAttributes.self) { context in
            VStack(alignment: .leading, spacing: 6) {
                HStack(spacing: 6) {
                    Image(systemName: "flag.fill")
                        .foregroundStyle(.green)
                    Text(context.attributes.tournamentName)
                        .font(.headline)
                        .fontWeight(.bold)
                        .lineLimit(1)
                        .minimumScaleFactor(0.8)
                    Spacer(minLength: 4)
                    Text(statusLabel(context))
                        .font(.caption2)
                        .fontWeight(.semibold)
                        .foregroundStyle(.secondary)
                        .lineLimit(1)
                }
                if canShowScores(context) {
                    Text("\(context.attributes.roundName) · \(context.state.progress)")
                        .font(.caption)
                        .foregroundStyle(.secondary)
                        .lineLimit(1)
                    standings(context.state)
                } else {
                    neutralMessage(context)
                }
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 10)
            .activityBackgroundTint(Color.black)
            .activitySystemActionForegroundColor(Color.white)
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Image(systemName: "flag.fill")
                        .foregroundStyle(.green)
                        .font(.headline)
                        .accessibilityLabel("Swift Tees")
                }
                DynamicIslandExpandedRegion(.trailing) {
                    Text(statusLabel(context))
                        .font(.caption2)
                        .fontWeight(.semibold)
                        .foregroundStyle(.secondary)
                        .lineLimit(1)
                }
                DynamicIslandExpandedRegion(.center) {
                    Text(context.attributes.tournamentName)
                        .font(.caption)
                        .fontWeight(.bold)
                        .lineLimit(1)
                        .minimumScaleFactor(0.75)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    VStack(alignment: .leading, spacing: 5) {
                        if canShowScores(context) {
                            Text("\(context.attributes.roundName) · \(context.state.progress)")
                                .font(.caption2)
                                .foregroundStyle(.secondary)
                                .lineLimit(1)
                            standings(context.state)
                        } else {
                            neutralMessage(context)
                        }
                    }
                }
            } compactLeading: {
                // No event name or player name in the compact regions.
                Image(systemName: "flag.fill")
                    .font(.system(size: 13, weight: .semibold))
                    .foregroundStyle(.green)
                    .accessibilityLabel("Swift Tees")
            } compactTrailing: {
                if canShowScores(context) {
                    // Maximum of two digits: never expand with a long name,
                    // message or score. Full leaderboard is long-press only.
                    Text(compactProgress(context.state.progress))
                        .font(.system(size: 12, weight: .semibold, design: .rounded))
                        .monospacedDigit()
                        .lineLimit(1)
                        .frame(width: 21)
                        .accessibilityLabel(context.state.progress)
                } else {
                    Image(systemName: context.isStale ? "clock" : "lock.fill")
                        .font(.system(size: 12))
                        .accessibilityLabel(statusLabel(context))
                }
            } minimal: {
                Image(systemName: "flag.fill")
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundStyle(.green)
                    .accessibilityLabel("Swift Tees")
            }
            .widgetURL(URL(string: "https://swifttees.co.uk/live-centre"))
        }
    }

    private func canShowScores(_ context: ActivityViewContext<SwiftTeesLiveActivityAttributes>) -> Bool {
        context.state.status.uppercased() == "LIVE" && !context.isStale
    }

    private func statusLabel(_ context: ActivityViewContext<SwiftTeesLiveActivityAttributes>) -> String {
        if context.isStale { return "STALE" }
        return context.state.status.uppercased() == "LIVE" ? "LIVE" : "PAUSED"
    }

    private func compactProgress(_ value: String) -> String {
        // Accept only the two progress formats used by the web payload and
        // display a bounded hole number, not the arbitrary incoming string.
        let words = value.split(separator: " ")
        guard words.count == 2,
              ["thru", "through"].contains(words[0].lowercased()),
              let hole = Int(words[1]), (1...18).contains(hole) else {
            return "–"
        }
        return String(hole)
    }

    @ViewBuilder
    private func neutralMessage(_ context: ActivityViewContext<SwiftTeesLiveActivityAttributes>) -> some View {
        Text(context.isStale ? "Open Swift Tees for current scores" : "Open Swift Tees for updates")
            .font(.caption)
            .foregroundStyle(.secondary)
            .lineLimit(1)
    }

    @ViewBuilder
    private func standings(_ state: SwiftTeesLiveActivityAttributes.ContentState) -> some View {
        VStack(spacing: 3) {
            leaderboardRow(position: 1, name: state.leaderName, points: state.leaderPoints)
            leaderboardRow(position: 2, name: state.secondName, points: state.secondPoints)
            leaderboardRow(position: 3, name: state.thirdName, points: state.thirdPoints)
        }
    }

    @ViewBuilder
    private func leaderboardRow(position: Int, name: String, points: Int) -> some View {
        if !name.isEmpty {
            HStack(spacing: 7) {
                Text("\(position)")
                    .font(.caption2)
                    .fontWeight(.bold)
                    .foregroundStyle(position == 1 ? Color.green : Color.secondary)
                    .frame(width: 14)
                Text(name)
                    .font(.caption)
                    .fontWeight(position == 1 ? .bold : .medium)
                    .lineLimit(1)
                    .privacySensitive()
                Spacer(minLength: 4)
                // Negative values are hidden-score sentinels, not scores.
                Text(points >= 0 ? "\(points) pts" : "—")
                    .font(.caption)
                    .fontWeight(.semibold)
                    .monospacedDigit()
                    .privacySensitive()
            }
            .accessibilityElement(children: .combine)
        }
    }
}

// Xcode previews only. They do not start a live activity or send a notification.
private extension SwiftTeesLiveActivityAttributes {
    static var preview: Self {
        Self(tournamentName: "Golf Weekend with a Long Event Name", roundName: "Round 2")
    }
}
private extension SwiftTeesLiveActivityAttributes.ContentState {
    static var previewLive: Self {
        Self(
            leaderName: "Player With A Very Long Name", leaderPoints: 83,
            secondName: "Player B", secondPoints: 75,
            thirdName: "Player C", thirdPoints: 68,
            progress: "Thru 18", status: "LIVE"
        )
    }
    static var previewFinale: Self {
        Self(
            leaderName: "Results are in!", leaderPoints: -1,
            secondName: "", secondPoints: 0,
            thirdName: "", thirdPoints: 0,
            progress: "Tap to reveal", status: "REVEAL"
        )
    }
}

#Preview("Lock Screen", as: .content, using: SwiftTeesLiveActivityAttributes.preview) {
    SwiftTeesLiveActivityLiveActivity()
} contentStates: {
    SwiftTeesLiveActivityAttributes.ContentState.previewLive
    SwiftTeesLiveActivityAttributes.ContentState.previewFinale
}
#Preview("Compact island", as: .dynamicIsland(.compact), using: SwiftTeesLiveActivityAttributes.preview) {
    SwiftTeesLiveActivityLiveActivity()
} contentStates: {
    SwiftTeesLiveActivityAttributes.ContentState.previewLive
    SwiftTeesLiveActivityAttributes.ContentState.previewFinale
}
#Preview("Expanded island", as: .dynamicIsland(.expanded), using: SwiftTeesLiveActivityAttributes.preview) {
    SwiftTeesLiveActivityLiveActivity()
} contentStates: {
    SwiftTeesLiveActivityAttributes.ContentState.previewLive
    SwiftTeesLiveActivityAttributes.ContentState.previewFinale
}
