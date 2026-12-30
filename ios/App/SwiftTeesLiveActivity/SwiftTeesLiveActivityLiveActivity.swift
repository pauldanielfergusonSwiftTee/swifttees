import ActivityKit
import WidgetKit
import SwiftUI

struct SwiftTeesLiveActivityLiveActivity: Widget {
    private let green = Color(red: 0.07, green: 0.23, blue: 0.17)
    private let gold = Color(red: 0.96, green: 0.83, blue: 0.48)
    private let red = Color(red: 1, green: 0.54, blue: 0.54)
    private let destination = URL(string: "https://swifttees.co.uk/live-centre")

    var body: some WidgetConfiguration {
        ActivityConfiguration(for: SwiftTeesLiveActivityAttributes.self) { context in
            VStack(alignment: .leading, spacing: 5) {
                HStack(spacing: 6) {
                    Text(context.attributes.tournamentName)
                        .font(.headline).bold().lineLimit(1).minimumScaleFactor(0.75)
                    Spacer(minLength: 2)
                    if context.state.status != "REVEAL" {
                        Text("\(context.attributes.roundName) · \(context.state.progress)")
                            .font(.caption2).foregroundStyle(.secondary).lineLimit(1).minimumScaleFactor(0.65)
                    }
                    statusBadge(context.state.status)
                }
                if context.state.status == "REVEAL" {
                    HStack(spacing: 10) {
                        Image(systemName: "trophy.fill").font(.title2).foregroundStyle(gold)
                        VStack(alignment: .leading, spacing: 2) {
                            Text("The results are in!").font(.headline).bold()
                            Text("Tap to watch the winners ceremony").font(.caption).foregroundStyle(gold)
                        }
                        Spacer()
                        Image(systemName: "chevron.right").font(.caption).foregroundStyle(gold)
                    }
                    .padding(.vertical, 6)
                } else {
                    rows(context.state, compact: false)
                    if context.state.status == "FROZEN" {
                        Text("Final holes hidden · Keep scoring")
                            .font(.caption2).foregroundStyle(red)
                    }
                }
            }
            .padding(.horizontal, 15)
            .padding(.vertical, 10)
            .activityBackgroundTint(green)
            .activitySystemActionForegroundColor(gold)
            .widgetURL(destination)
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Image(systemName: context.state.status == "REVEAL" ? "trophy.fill" : context.state.status == "FROZEN" ? "lock.fill" : "flag.fill")
                        .foregroundStyle(context.state.status == "FROZEN" ? red : gold)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    statusBadge(context.state.status)
                }
                DynamicIslandExpandedRegion(.center) {
                    VStack(spacing: 2) {
                        Text(context.attributes.tournamentName).font(.caption).bold().lineLimit(1)
                        Text(context.state.progress).font(.caption2).foregroundStyle(.secondary).lineLimit(1)
                    }
                }
                DynamicIslandExpandedRegion(.bottom) {
                    if context.state.status == "REVEAL" {
                        VStack(spacing: 3) {
                            Text("The results are in!").font(.headline).foregroundStyle(gold)
                            Text("Tap to watch the winners ceremony").font(.caption)
                        }.padding(.vertical, 3)
                    } else {
                        rows(context.state, compact: true)
                        if context.state.status == "FROZEN" {
                            Text("Final holes hidden · Keep scoring").font(.caption2).foregroundStyle(red)
                        }
                    }
                }
            } compactLeading: {
                Image(systemName: context.state.status == "REVEAL" ? "trophy.fill" : context.state.status == "FROZEN" ? "lock.fill" : "flag.fill")
                    .font(.caption).foregroundStyle(context.state.status == "FROZEN" ? red : gold)
            } compactTrailing: {
                if context.state.status == "REVEAL" {
                    Text("Reveal").font(.caption2).bold().foregroundStyle(gold)
                } else if context.state.status == "FROZEN" {
                    Text("Frozen").font(.caption2).bold().foregroundStyle(red)
                } else {
                    HStack(spacing: 3) {
                        Text(context.state.leaderName).lineLimit(1)
                        Text(context.state.leaderPoints < 0 ? "•••" : String(context.state.leaderPoints))
                            .bold().monospacedDigit()
                    }.font(.caption2)
                }
            } minimal: {
                Image(systemName: context.state.status == "REVEAL" ? "trophy.fill" : context.state.status == "FROZEN" ? "lock.fill" : "flag.fill")
                    .font(.caption).foregroundStyle(context.state.status == "FROZEN" ? red : gold)
            }
            .widgetURL(destination)
            .keylineTint(context.state.status == "FROZEN" ? red : gold)
        }
    }

    @ViewBuilder
    private func statusBadge(_ status: String) -> some View {
        HStack(spacing: 3) {
            Circle().fill(status == "LIVE" ? Color.green : status == "FROZEN" ? red : gold)
                .frame(width: 6, height: 6)
            Text(status == "REVEAL" ? "FINALE" : status)
                .font(.caption2).bold()
                .foregroundStyle(status == "FROZEN" ? red : status == "REVEAL" ? gold : Color.white)
        }
    }

    @ViewBuilder
    private func rows(_ state: SwiftTeesLiveActivityAttributes.ContentState, compact: Bool) -> some View {
        VStack(spacing: compact ? 2 : 4) {
            leaderboardRow(position: 1, name: state.leaderName, points: state.leaderPoints, compact: compact)
            leaderboardRow(position: 2, name: state.secondName, points: state.secondPoints, compact: compact)
            leaderboardRow(position: 3, name: state.thirdName, points: state.thirdPoints, compact: compact)
        }
    }

    @ViewBuilder
    private func leaderboardRow(position: Int, name: String, points: Int, compact: Bool) -> some View {
        if !name.isEmpty {
            let frozen = name.hasPrefix("🔒 ") || points < 0
            let displayName = name.hasPrefix("🔒 ") ? String(name.dropFirst(2)) : name
            HStack(spacing: 6) {
                Text(String(position))
                    .font(.caption2).bold().foregroundStyle(position == 1 ? gold : Color.secondary)
                    .frame(width: 18)
                Text(displayName).font(compact ? .caption : .subheadline)
                    .fontWeight(position == 1 ? .bold : .medium).lineLimit(1)
                Spacer(minLength: 4)
                if frozen {
                    Image(systemName: "lock.fill").font(.caption2).foregroundStyle(red)
                }
                Text(points < 0 ? "•••" : "\(points) pts")
                    .font(compact ? .caption : .subheadline).bold().monospacedDigit()
                    .foregroundStyle(frozen ? red : Color.white)
                    .accessibilityLabel(Text(points < 0 ? "Points hidden" : "\(points) points"))
            }
            .padding(.vertical, compact ? 1 : 2)
        }
    }
}

// MARK: - Preview Data

extension SwiftTeesLiveActivityAttributes {

    fileprivate static var preview: SwiftTeesLiveActivityAttributes {

        SwiftTeesLiveActivityAttributes(
            tournamentName: "Worsley Weekend",
            roundName: "Round 2"
        )
    }
}


extension SwiftTeesLiveActivityAttributes.ContentState {

    fileprivate static var live: SwiftTeesLiveActivityAttributes.ContentState {

        SwiftTeesLiveActivityAttributes.ContentState(
            leaderName: "Paul",
            leaderPoints: 83,
            secondName: "Liam",
            secondPoints: 75,
            thirdName: "Carl",
            thirdPoints: 68,
            progress: "Through 18",
            status: "LIVE"
        )
    }
}


#Preview(
    "Swift Tees Live",
    as: .content,
    using: SwiftTeesLiveActivityAttributes.preview
) {

    SwiftTeesLiveActivityLiveActivity()

} contentStates: {

    SwiftTeesLiveActivityAttributes.ContentState.live
}
