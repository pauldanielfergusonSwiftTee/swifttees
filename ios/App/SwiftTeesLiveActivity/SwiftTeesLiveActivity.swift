//
//  SwiftTeesLiveActivity.swift
//  SwiftTeesLiveActivity
//
//  Intelligent Home Screen widget. The existing ActivityKit widget is separate.
//

import Foundation
import SwiftUI
import WidgetKit

private struct STWidgetRow: Decodable {
    let position: Int
    let name: String
    let points: Double
}

private struct STWidgetData: Decodable {
    enum Mode: String, Decodable {
        case upcoming, live, results, awaiting, idle, unavailable
    }

    let mode: Mode
    let eventName: String
    let detail: String
    let daysUntil: Int?
    let rows: [STWidgetRow]
    let destination: String

    static let unavailable = Self(
        mode: .unavailable, eventName: "Swift Tees",
        detail: "Open the app for the latest updates",
        daysUntil: nil, rows: [], destination: "/"
    )

    // Xcode preview-only fixtures. These are never a network fallback.
    static let previewLive = Self(
        mode: .live, eventName: "Golf weekend", detail: "Round 2 · Thru 12",
        daysUntil: nil, rows: [
            STWidgetRow(position: 1, name: "Player A", points: 42),
            STWidgetRow(position: 2, name: "Player B", points: 39),
            STWidgetRow(position: 3, name: "Player C", points: 37)
        ], destination: "/live-centre"
    )

    static let preview = Self(
        mode: .upcoming, eventName: "Your next round",
        detail: "Golf weekend countdown",
        daysUntil: 7, rows: [], destination: "/"
    )

    var url: URL? {
        // Only allow known Swift Tees destinations, never an arbitrary URL
        // received over the network.
        let paths = ["/", "/live-centre", "/events/worsley-park-2026/weekend-review"]
        let path = paths.contains(destination) ? destination : "/"
        return URL(string: "https://swifttees.co.uk" + path)
    }

    var refreshInterval: TimeInterval {
        switch mode {
        case .live, .awaiting: return 15 * 60
        case .upcoming: return (daysUntil ?? 1) == 0 ? 15 * 60 : 60 * 60
        case .unavailable: return 30 * 60
        case .results, .idle: return 3 * 60 * 60
        }
    }
}

private struct STWidgetEntry: TimelineEntry {
    let date: Date
    let data: STWidgetData
}

private struct STWidgetProvider: TimelineProvider {
    func placeholder(in context: Context) -> STWidgetEntry {
        STWidgetEntry(date: Date(), data: .preview)
    }

    func getSnapshot(in context: Context, completion: @escaping (STWidgetEntry) -> Void) {
        if context.isPreview {
            completion(placeholder(in: context))
        } else {
            fetch { data in completion(STWidgetEntry(date: Date(), data: data)) }
        }
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<STWidgetEntry>) -> Void) {
        fetch { data in
            let now = Date()
            let refresh = now.addingTimeInterval(data.refreshInterval)
            var entries = [STWidgetEntry(date: now, data: data)]
            // A stale scoreboard is worse than no scoreboard. Replace live
            // scores with a neutral entry if iOS delays the next refresh.
            if data.mode == .live {
                entries.append(STWidgetEntry(date: now.addingTimeInterval(90 * 60), data: .unavailable))
            }
            completion(Timeline(entries: entries, policy: .after(refresh)))
        }
    }

    private func fetch(completion: @escaping (STWidgetData) -> Void) {
        guard let url = URL(string: "https://swifttees.co.uk/api/widget") else {
            completion(.unavailable)
            return
        }
        var request = URLRequest(url: url)
        request.cachePolicy = .reloadIgnoringLocalCacheData
        request.timeoutInterval = 10
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        URLSession.shared.dataTask(with: request) { data, response, error in
            guard error == nil, let data,
                  let http = response as? HTTPURLResponse, http.statusCode == 200,
                  let payload = try? JSONDecoder().decode(STWidgetData.self, from: data) else {
                completion(.unavailable)
                return
            }
            completion(payload)
        }.resume()
    }
}

private struct STWidgetView: View {
    @Environment(\.widgetFamily) private var family
    let entry: STWidgetEntry

    private let accent = Color(red: 0.72, green: 0.94, blue: 0.58)
    private let softWhite = Color.white.opacity(0.75)
    private var medium: Bool { family == .systemMedium }

    private var status: String {
        switch entry.data.mode {
        case .upcoming: return "NEXT EVENT"
        case .live: return "LIVE SCORE"
        case .results: return "FINAL RESULTS"
        case .awaiting: return "RESULTS"
        case .idle: return "SOCIETY"
        case .unavailable: return "SWIFT TEES"
        }
    }

    private var symbol: String {
        switch entry.data.mode {
        case .upcoming: return "calendar"
        case .live: return "flag.fill"
        case .results: return "trophy.fill"
        case .awaiting: return "lock.fill"
        case .idle: return "flag"
        case .unavailable: return "arrow.clockwise"
        }
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 5) {
            HStack(spacing: 4) {
                Image(systemName: "flag.fill")
                    .foregroundStyle(accent)
                Text("SWIFT TEES")
                    .font(.system(size: 10, weight: .heavy))
                    .tracking(0.8)
                    .lineLimit(1)
                Spacer(minLength: 2)
                Image(systemName: symbol)
                    .font(.system(size: 11, weight: .semibold))
                    .foregroundStyle(accent)
            }
            .foregroundStyle(.white)

            if medium {
                HStack(alignment: .top, spacing: 14) {
                    VStack(alignment: .leading, spacing: 4) {
                        titleBlock
                        Spacer(minLength: 0)
                        if entry.data.mode == .live {
                            HStack(spacing: 3) {
                                Text("Updated")
                                Text(entry.date, style: .time)
                            }
                            .font(.system(size: 9, weight: .medium))
                            .foregroundStyle(softWhite)
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    Divider().overlay(Color.white.opacity(0.16))
                    contentBlock
                        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
                }
            } else {
                titleBlock
                Spacer(minLength: 1)
                contentBlock
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .foregroundStyle(.white)
        .containerBackground(for: .widget) {
            LinearGradient(colors: [
                Color(red: 0.035, green: 0.18, blue: 0.13),
                Color(red: 0.07, green: 0.27, blue: 0.19)
            ], startPoint: .topLeading, endPoint: .bottomTrailing)
        }
        .widgetURL(entry.data.url)
    }

    private var titleBlock: some View {
        VStack(alignment: .leading, spacing: 3) {
            Text(status)
                .font(.system(size: 9, weight: .bold))
                .tracking(0.6)
                .foregroundStyle(accent)
                .lineLimit(1)
            Text(entry.data.eventName)
                .font(.system(size: medium ? 22 : 17, weight: .heavy, design: .rounded))
                .lineLimit(medium ? 2 : 1)
                .minimumScaleFactor(0.75)
            Text(entry.data.detail)
                .font(.system(size: 10, weight: .medium))
                .foregroundStyle(softWhite)
                .lineLimit(medium || (entry.data.mode != .live && entry.data.mode != .results) ? 2 : 1)
                .minimumScaleFactor(0.8)
        }
    }

    @ViewBuilder
    private var contentBlock: some View {
        switch entry.data.mode {
        case .upcoming:
            let days = entry.data.daysUntil ?? 0
            HStack(alignment: .firstTextBaseline, spacing: 4) {
                Text(days == 0 ? "Today" : "\(days)")
                    .font(.system(size: medium ? 46 : 35, weight: .black, design: .rounded))
                    .monospacedDigit()
                    .foregroundStyle(accent)
                    .minimumScaleFactor(0.6)
                    .lineLimit(1)
                if days > 0 {
                    Text(days == 1 ? "day" : "days")
                        .font(.system(size: 12, weight: .bold))
                        .foregroundStyle(softWhite)
                }
            }
            .accessibilityLabel(days == 0 ? "Event today" : "\(days) days until event")
        case .live, .results:
            VStack(alignment: .leading, spacing: 5) {
                ForEach(Array(entry.data.rows.prefix(medium ? 3 : 2).enumerated()), id: \.offset) { _, row in
                    HStack(spacing: 4) {
                        Text("\(row.position)")
                            .font(.system(size: 10, weight: .heavy, design: .rounded))
                            .foregroundStyle(accent)
                            .frame(width: 13, alignment: .leading)
                        Text(row.name)
                            .font(.system(size: 12, weight: row.position == 1 ? .bold : .medium))
                            .lineLimit(1)
                            .minimumScaleFactor(0.8)
                            .privacySensitive()
                        Spacer(minLength: 2)
                        Text(row.points.formatted(.number.precision(.fractionLength(0...1))))
                            .font(.system(size: 15, weight: .heavy, design: .rounded))
                            .monospacedDigit()
                            .foregroundStyle(row.position == 1 ? accent : .white)
                            .privacySensitive()
                    }
                    .accessibilityElement(children: .combine)
                }
                if !medium && entry.data.mode == .live {
                    HStack(spacing: 3) {
                        Text("Upd.")
                        Text(entry.date, style: .time)
                    }
                    .font(.system(size: 9))
                    .foregroundStyle(softWhite)
                } else if entry.data.mode == .results && entry.data.rows.count == 1 {
                    Text("Weekend champion")
                        .font(.system(size: 10, weight: .semibold))
                        .foregroundStyle(softWhite)
                }
            }
        case .awaiting, .idle, .unavailable:
            HStack(spacing: 5) {
                Text("Open Swift Tees")
                    .font(.system(size: 11, weight: .bold))
                Image(systemName: "arrow.up.right")
                    .font(.system(size: 10, weight: .semibold))
            }
            .foregroundStyle(accent)
        }
    }
}

struct SwiftTeesLiveActivity: Widget {
    // Preserve the previous widget kind so existing installed widgets update
    // automatically when the containing app is upgraded.
    let kind = "SwiftTeesLiveActivity"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: STWidgetProvider()) { entry in
            STWidgetView(entry: entry)
        }
        .configurationDisplayName("Swift Tees")
        .description("Your next golf weekend, latest scores and published results.")
        .supportedFamilies([.systemSmall, .systemMedium])
    }
}

#Preview(as: .systemSmall) {
    SwiftTeesLiveActivity()
} timeline: {
    STWidgetEntry(date: .now, data: .preview)
    STWidgetEntry(date: .now, data: .previewLive)
    STWidgetEntry(date: .now, data: .unavailable)
}

#Preview(as: .systemMedium) {
    SwiftTeesLiveActivity()
} timeline: {
    STWidgetEntry(date: .now, data: .preview)
    STWidgetEntry(date: .now, data: .previewLive)
}
