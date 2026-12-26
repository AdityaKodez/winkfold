import Foundation

public struct CompiledAvatar: Decodable, Equatable, Sendable {
    public let id: String
    public let slug: String
    public let pack: String
    public let name: String
    public let viewBox: String
    public let defaultBg: String
    public let defaultInk: String?
    public let blobPath: String?
    public let defaultClip: String?
    public let pixelHead: [Double]?
    public let clipTopY: Double?
    public let topFill: String?
    public let framedBody: String?
    public let framedFill: String?
    public let framedOverlay: String?
    public let framedHair: String?
    public let hideHeadwearOnFramed: Bool?
    public let rootClass: String?
    public let baseRules: String?
    public let animRules: String
    public let keyframes: String
    public let body: String
}

struct CompiledArtFile: Decodable {
    let source: String
    let order: [String]
    let profilesBaseRules: String
    let profilesReactionCss: String
    let avatars: [CompiledAvatar]
}

final class CompiledArtData {
    static let shared = CompiledArtData()

    let avatars: [CompiledAvatar]
    let profilesBaseRules: String
    let profilesReactionCss: String
    let byId: [String: Int]
    let byVariant: [String: [Int]]
    let defaultPool: [Int]

    private init() {
        guard let url = Bundle.module.url(forResource: "compiled-art", withExtension: "json"),
              let data = try? Data(contentsOf: url),
              let file = try? JSONDecoder().decode(CompiledArtFile.self, from: data)
        else {
            fatalError("Winkfold: compiled-art.json resource is missing from the package bundle")
        }
        avatars = file.avatars
        profilesBaseRules = file.profilesBaseRules
        profilesReactionCss = file.profilesReactionCss

        var lookup: [String: Int] = [:]
        var buckets: [String: [Int]] = [:]
        var defaults: [Int] = []
        for (i, entry) in file.avatars.enumerated() {
            lookup[entry.id.lowercased()] = i
            let slug = entry.slug.lowercased()
            if lookup[slug] == nil { lookup[slug] = i }
            buckets[entry.pack, default: []].append(i)
            if entry.pack == "doodles" || entry.pack == "blocks" || entry.pack == "profiles" {
                defaults.append(i)
            }
        }
        byId = lookup
        byVariant = buckets
        defaultPool = defaults.isEmpty ? Array(file.avatars.indices) : defaults
    }
}

public enum Winkfold {
    public static var catalog: [CompiledAvatar] { CompiledArtData.shared.avatars }
    public static var palettes: [String: [String]] { Palettes.all }
    public static let profilesBaseRules: String = CompiledArtData.shared.profilesBaseRules
    public static let profilesReactionCss: String = CompiledArtData.shared.profilesReactionCss
}
