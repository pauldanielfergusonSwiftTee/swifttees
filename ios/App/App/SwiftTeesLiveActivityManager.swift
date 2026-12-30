import Foundation
import ActivityKit

final class SwiftTeesLiveActivityManager {

    static let shared = SwiftTeesLiveActivityManager()

    private init() {}

    // MARK: - Start

    @available(iOS 16.2, *)
    func startActivity(
        tournamentName: String,
        roundName: String,
        leaderName: String,
        leaderPoints: Int,
        secondName: String,
        secondPoints: Int,
        thirdName: String,
        thirdPoints: Int,
        progress: String,
        status: String
    ) throws {

        guard ActivityAuthorizationInfo().areActivitiesEnabled else {
            print("LIVE ACTIVITY: Live Activities are disabled")
            return
        }

        // Don't create a duplicate if one already exists.
        if !Activity<SwiftTeesLiveActivityAttributes>.activities.isEmpty {
            print("LIVE ACTIVITY START: Activity already exists")
            return
        }

        let attributes = SwiftTeesLiveActivityAttributes(
            tournamentName: tournamentName,
            roundName: roundName
        )

        let state = SwiftTeesLiveActivityAttributes.ContentState(
            leaderName: leaderName,
            leaderPoints: leaderPoints,
            secondName: secondName,
            secondPoints: secondPoints,
            thirdName: thirdName,
            thirdPoints: thirdPoints,
            progress: progress,
            status: status
        )

        let content = ActivityContent(
            state: state,
            staleDate: nil
        )

        let activity = try Activity.request(
            attributes: attributes,
            content: content,
            pushType: nil
        )

        print("LIVE ACTIVITY STARTED: \(activity.id)")
    }

    // MARK: - Update

    @available(iOS 16.2, *)
    func updateActivity(
        leaderName: String,
        leaderPoints: Int,
        secondName: String,
        secondPoints: Int,
        thirdName: String,
        thirdPoints: Int,
        progress: String,
        status: String
    ) async {

        guard let activity =
            Activity<SwiftTeesLiveActivityAttributes>.activities.first
        else {
            print("LIVE ACTIVITY UPDATE: No active activity found")
            return
        }

        let state = SwiftTeesLiveActivityAttributes.ContentState(
            leaderName: leaderName,
            leaderPoints: leaderPoints,
            secondName: secondName,
            secondPoints: secondPoints,
            thirdName: thirdName,
            thirdPoints: thirdPoints,
            progress: progress,
            status: status
        )

        let content = ActivityContent(
            state: state,
            staleDate: nil
        )

        await activity.update(content)

        print("LIVE ACTIVITY UPDATED: \(activity.id)")
    }

    // MARK: - End

    @available(iOS 16.2, *)
    func endActivity(
        leaderName: String,
        leaderPoints: Int,
        secondName: String,
        secondPoints: Int,
        thirdName: String,
        thirdPoints: Int,
        progress: String
    ) async {

        let activities = Activity<SwiftTeesLiveActivityAttributes>.activities
        guard !activities.isEmpty else {
            print("LIVE ACTIVITY END: No active activity found")
            return
        }

        let finalState = SwiftTeesLiveActivityAttributes.ContentState(
            leaderName: leaderName,
            leaderPoints: leaderPoints,
            secondName: secondName,
            secondPoints: secondPoints,
            thirdName: thirdName,
            thirdPoints: thirdPoints,
            progress: progress,
            status: "FINAL"
        )

        let finalContent = ActivityContent(
            state: finalState,
            staleDate: nil
        )

        for activity in activities {
            await activity.end(
                finalContent,
                dismissalPolicy: .immediate
            )
            print("LIVE ACTIVITY ENDED: \(activity.id)")
        }
    }
}
