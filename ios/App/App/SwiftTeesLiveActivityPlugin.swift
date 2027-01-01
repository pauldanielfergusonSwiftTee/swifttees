import Foundation
import Capacitor

@objc(SwiftTeesLiveActivityPlugin)
public class SwiftTeesLiveActivityPlugin: CAPPlugin, CAPBridgedPlugin {

    public let identifier = "SwiftTeesLiveActivityPlugin"
    public let jsName = "SwiftTeesLiveActivity"

    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "start", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "update", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "end", returnType: CAPPluginReturnPromise)
    ]

    @objc func start(_ call: CAPPluginCall) {

        guard #available(iOS 16.2, *) else {
            call.reject("Live Activities require iOS 16.2 or later")
            return
        }

        let tournamentName = call.getString("tournamentName") ?? "Swift Tees"
        let roundName = call.getString("roundName") ?? ""

        let leaderName = call.getString("leaderName") ?? ""
        let leaderPoints = call.getInt("leaderPoints") ?? 0

        let secondName = call.getString("secondName") ?? ""
        let secondPoints = call.getInt("secondPoints") ?? 0

        let thirdName = call.getString("thirdName") ?? ""
        let thirdPoints = call.getInt("thirdPoints") ?? 0

        let progress = call.getString("progress") ?? ""
        let status = call.getString("status") ?? "LIVE"

        do {
            try SwiftTeesLiveActivityManager.shared.startActivity(
                tournamentName: tournamentName,
                roundName: roundName,
                leaderName: leaderName,
                leaderPoints: leaderPoints,
                secondName: secondName,
                secondPoints: secondPoints,
                thirdName: thirdName,
                thirdPoints: thirdPoints,
                progress: progress,
                status: status,
                userInitiated: call.getBool("userInitiated") ?? false
            )

            call.resolve()

        } catch {
            call.reject(
                "Could not start Live Activity",
                nil,
                error
            )
        }
    }

    @objc func update(_ call: CAPPluginCall) {

        guard #available(iOS 16.2, *) else {
            call.reject("Live Activities require iOS 16.2 or later")
            return
        }

        let leaderName = call.getString("leaderName") ?? ""
        let leaderPoints = call.getInt("leaderPoints") ?? 0

        let secondName = call.getString("secondName") ?? ""
        let secondPoints = call.getInt("secondPoints") ?? 0

        let thirdName = call.getString("thirdName") ?? ""
        let thirdPoints = call.getInt("thirdPoints") ?? 0

        let progress = call.getString("progress") ?? ""
        let status = call.getString("status") ?? "LIVE"

        Task {
            await SwiftTeesLiveActivityManager.shared.updateActivity(
                leaderName: leaderName,
                leaderPoints: leaderPoints,
                secondName: secondName,
                secondPoints: secondPoints,
                thirdName: thirdName,
                thirdPoints: thirdPoints,
                progress: progress,
                status: status
            )

            call.resolve()
        }
    }

    @objc func end(_ call: CAPPluginCall) {

        guard #available(iOS 16.2, *) else {
            call.reject("Live Activities require iOS 16.2 or later")
            return
        }

        let leaderName = call.getString("leaderName") ?? ""
        let leaderPoints = call.getInt("leaderPoints") ?? 0

        let secondName = call.getString("secondName") ?? ""
        let secondPoints = call.getInt("secondPoints") ?? 0

        let thirdName = call.getString("thirdName") ?? ""
        let thirdPoints = call.getInt("thirdPoints") ?? 0

        let progress = call.getString("progress") ?? ""

        Task {
            await SwiftTeesLiveActivityManager.shared.endActivity(
                leaderName: leaderName,
                leaderPoints: leaderPoints,
                secondName: secondName,
                secondPoints: secondPoints,
                thirdName: thirdName,
                thirdPoints: thirdPoints,
                progress: progress
            )

            call.resolve()
        }
    }
}
