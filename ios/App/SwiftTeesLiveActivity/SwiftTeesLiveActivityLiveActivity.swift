//
//  SwiftTeesLiveActivityLiveActivity.swift
//  SwiftTeesLiveActivity
//

import ActivityKit
import WidgetKit
import SwiftUI

struct SwiftTeesLiveActivityLiveActivity: Widget {

    var body: some WidgetConfiguration {

        ActivityConfiguration(
            for: SwiftTeesLiveActivityAttributes.self
        ) { context in

            // MARK: - Lock Screen / Banner

            VStack(spacing: 0) {

                // Compact single-line header
                HStack(alignment: .center, spacing: 6) {

                    Text(context.attributes.tournamentName)
                        .font(.headline)
                        .fontWeight(.bold)
                        .lineLimit(1)
                        .minimumScaleFactor(0.8)

                    Spacer(minLength: 4)

                    Text("\(context.attributes.roundName) · \(context.state.progress)")
                        .font(.caption2)
                        .fontWeight(.medium)
                        .foregroundStyle(.secondary)
                        .lineLimit(1)
                        .minimumScaleFactor(0.75)

                    HStack(spacing: 4) {
                        Circle()
                            .fill(
                                context.state.status == "LIVE"
                                    ? Color.green
                                    : Color.secondary
                            )
                            .frame(width: 6, height: 6)

                        Text(context.state.status)
                            .font(.caption2)
                            .fontWeight(.bold)
                    }
                }
                .padding(.bottom, 5)

                // Leaderboard
                VStack(spacing: 0) {

                    leaderboardRow(
                        position: 1,
                        name: context.state.leaderName,
                        points: context.state.leaderPoints,
                        isLeader: true
                    )

                    leaderboardRow(
                        position: 2,
                        name: context.state.secondName,
                        points: context.state.secondPoints
                    )

                    leaderboardRow(
                        position: 3,
                        name: context.state.thirdName,
                        points: context.state.thirdPoints
                    )
                }
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 8)
            .activityBackgroundTint(Color.black)
            .activitySystemActionForegroundColor(Color.white)

        } dynamicIsland: { context in

            DynamicIsland {

                // MARK: - Expanded Dynamic Island

                DynamicIslandExpandedRegion(.leading) {
                    VStack(alignment: .leading, spacing: 1) {
                        Text("⛳")
                            .font(.headline)

                        Text("SWIFT TEES")
                            .font(.system(size: 9, weight: .bold))
                            .foregroundStyle(.secondary)
                    }
                }

                DynamicIslandExpandedRegion(.trailing) {
                    VStack(alignment: .trailing, spacing: 0) {
                        Text("\(context.state.leaderPoints)")
                            .font(.title2)
                            .fontWeight(.bold)
                            .monospacedDigit()

                        Text("PTS")
                            .font(.system(size: 9, weight: .bold))
                            .foregroundStyle(.secondary)
                    }
                }

                DynamicIslandExpandedRegion(.center) {
                    VStack(spacing: 1) {
                        Text(context.attributes.tournamentName)
                            .font(.caption)
                            .fontWeight(.bold)
                            .lineLimit(1)

                        Text(context.state.progress)
                            .font(.caption2)
                            .foregroundStyle(.secondary)
                    }
                }

                DynamicIslandExpandedRegion(.bottom) {

                    VStack(spacing: 0) {

                        islandLeaderboardRow(
                            position: 1,
                            name: context.state.leaderName,
                            points: context.state.leaderPoints,
                            isLeader: true
                        )

                        islandLeaderboardRow(
                            position: 2,
                            name: context.state.secondName,
                            points: context.state.secondPoints
                        )

                        islandLeaderboardRow(
                            position: 3,
                            name: context.state.thirdName,
                            points: context.state.thirdPoints
                        )

                        HStack(spacing: 5) {
                            Circle()
                                .fill(
                                    context.state.status == "LIVE"
                                        ? Color.green
                                        : Color.secondary
                                )
                                .frame(width: 6, height: 6)

                            Text(context.state.status)
                                .fontWeight(.bold)

                            Spacer()

                            Text(context.attributes.roundName)
                                .lineLimit(1)
                        }
                        .font(.caption2)
                        .foregroundStyle(.secondary)
                        .padding(.top, 5)
                    }
                }

            } compactLeading: {

                Text("⛳")
                    .font(.caption)

            } compactTrailing: {

                HStack(spacing: 3) {
                    Text(context.state.leaderName)
                        .lineLimit(1)

                    Text("\(context.state.leaderPoints)")
                        .fontWeight(.bold)
                        .monospacedDigit()
                }
                .font(.caption2)

            } minimal: {

                Text("⛳")
                    .font(.caption)

            }
            .widgetURL(
                URL(string: "https://swifttees.co.uk/live-centre")
            )
        }
    }

    // MARK: - Lock Screen Leaderboard Row

    @ViewBuilder
    private func leaderboardRow(
        position: Int,
        name: String,
        points: Int,
        isLeader: Bool = false
    ) -> some View {

        HStack(spacing: 9) {

            ZStack {
                Circle()
                    .fill(
                        isLeader
                            ? Color.green.opacity(0.22)
                            : Color.white.opacity(0.08)
                    )
                    .frame(width: 23, height: 23)

                Text("\(position)")
                    .font(.caption2)
                    .fontWeight(.bold)
            }

            Text(name)
                .font(.subheadline)
                .fontWeight(isLeader ? .bold : .medium)
                .lineLimit(1)

            Spacer()

            HStack(alignment: .firstTextBaseline, spacing: 3) {
                Text("\(points)")
                    .font(.headline)
                    .fontWeight(.bold)
                    .monospacedDigit()

                Text("pts")
                    .font(.caption2)
                    .foregroundStyle(.secondary)
            }
        }
        .padding(.vertical, 3)
    }

    // MARK: - Dynamic Island Leaderboard Row

    @ViewBuilder
    private func islandLeaderboardRow(
        position: Int,
        name: String,
        points: Int,
        isLeader: Bool = false
    ) -> some View {

        HStack(spacing: 7) {

            Text("\(position)")
                .font(.caption2)
                .fontWeight(.bold)
                .foregroundStyle(isLeader ? Color.green : Color.secondary)
                .frame(width: 12)

            Text(name)
                .font(.caption)
                .fontWeight(isLeader ? .bold : .regular)
                .lineLimit(1)

            Spacer()

            Text("\(points) pts")
                .font(.caption)
                .fontWeight(isLeader ? .bold : .semibold)
                .monospacedDigit()
        }
        .padding(.vertical, 2)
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
