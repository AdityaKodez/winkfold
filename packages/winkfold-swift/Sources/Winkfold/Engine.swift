import Foundation

public enum AvatarShape: String, Sendable {
    case auto, circle, squircle, square
}

public enum AvatarMotion: String, Sendable {
    case auto, hover, always, off
}

public enum ProfileReaction: String, Sendable {
    case delight, curious, sleepy
}

public struct AvatarVariant: RawRepresentable, Equatable, Hashable, ExpressibleByStringLiteral, Sendable {
    public let rawValue: String
    public init(rawValue: String) { self.rawValue = rawValue }
    public init(stringLiteral value: String) { self.rawValue = value }

    public static let all: AvatarVariant = "all"
    public static let doodles: AvatarVariant = "doodles"
    public static let blocks: AvatarVariant = "blocks"
    public static let profiles: AvatarVariant = "profiles"
    public static let bloom: AvatarVariant = "bloom"
    public static let stamps: AvatarVariant = "stamps"
    public static let pixels: AvatarVariant = "pixels"
    public static let blots: AvatarVariant = "blots"
    public static let bauhaus: AvatarVariant = "bauhaus"
    public static let planets: AvatarVariant = "planets"
}

public enum AvatarSize: Equatable, ExpressibleByIntegerLiteral, ExpressibleByFloatLiteral, ExpressibleByStringLiteral, Sendable {
    case number(Double)
    case string(String)

    public init(integerLiteral value: Int) { self = .number(Double(value)) }
    public init(floatLiteral value: Double) { self = .number(value) }
    public init(stringLiteral value: String) { self = .string(value) }
}

public enum AvatarTitle: Equatable, ExpressibleByBooleanLiteral, ExpressibleByStringLiteral, Sendable {
    case flag(Bool)
    case text(String)

    public init(booleanLiteral value: Bool) { self = .flag(value) }
    public init(stringLiteral value: String) { self = .text(value) }
}

public struct AvatarOptions {
    public var name: String?
    public var variant: AvatarVariant?
    public var avatar: String?
    public var colors: PaletteInput?
    public var shape: AvatarShape?
    public var square: Bool?
    public var size: AvatarSize?
    public var background: String?
    public var title: AvatarTitle?
    public var idPrefix: String?
    public var motion: AvatarMotion?
    public var interactive: Bool
    public var reaction: ProfileReaction?
    public var embedStyles: Bool
    public var nonce: String?

    public init(
        name: String? = nil,
        variant: AvatarVariant? = nil,
        avatar: String? = nil,
        colors: PaletteInput? = nil,
        shape: AvatarShape? = nil,
        square: Bool? = nil,
        size: AvatarSize? = nil,
        background: String? = nil,
        title: AvatarTitle? = nil,
        idPrefix: String? = nil,
        motion: AvatarMotion? = nil,
        interactive: Bool = false,
        reaction: ProfileReaction? = nil,
        embedStyles: Bool = true,
        nonce: String? = nil
    ) {
        self.name = name
        self.variant = variant
        self.avatar = avatar
        self.colors = colors
        self.shape = shape
        self.square = square
        self.size = size
        self.background = background
        self.title = title
        self.idPrefix = idPrefix
        self.motion = motion
        self.interactive = interactive
        self.reaction = reaction
        self.embedStyles = embedStyles
        self.nonce = nonce
    }
}

public struct ResolvedAvatar: Equatable, Sendable {
    public let id: String
    public let slug: String
    public let pack: String
    public let name: String
    public let seed: String
    public let shape: AvatarShape
    public let color: String
    public let inkColor: String?
    public let backdropColor: String?
    public let viewBox: String
    public let frameHash: UInt32
    public let idPrefix: String

    public var assetPath: String { "packages/avatars/assets/\(pack)/animated/\(slug).svg" }
    public var stillAssetPath: String { "packages/avatars/assets/\(pack)/still/\(slug).svg" }
}

struct BuiltAvatarSvg {
    let resolved: ResolvedAvatar
    let viewBox: String
    let rootClass: String?
    let dataAttributes: [(String, String)]
    let css: String
    let innerMarkup: String
    let titleText: String?
}

public func resolveShape(_ shape: AvatarShape?, square: Bool?) -> AvatarShape {
    if let shape { return shape }
    if square == true { return .square }
    if square == false { return .circle }
    return .auto
}

func resolveFromCurrentCatalog(_ options: AvatarOptions) -> ResolvedAvatar {
    let data = CompiledArtData.shared
    let avatars = data.avatars

    let seed = (options.name?.trimmed).flatMap { $0.isEmpty ? nil : $0 } ?? "Winkfold"
    let shape = resolveShape(options.shape, square: options.square)

    var itemIndex: Int?
    if let rawAvatar = options.avatar, !rawAvatar.isEmpty {
        let q = rawAvatar.trimmed.lowercased()
        itemIndex = data.byId[q]
    }
    if itemIndex == nil {
        let pool: [Int]
        if let variant = options.variant?.rawValue, variant != "all", let bucket = data.byVariant[variant] {
            pool = bucket
        } else {
            pool = data.defaultPool
        }
        itemIndex = pool[Int(hashSeed(seed) % UInt32(pool.count))]
    }
    let index = itemIndex ?? 0
    let item = avatars[index]

    let palette = resolvePalette(options.colors)
    var paletteColor: String? = nil
    if let palette, !palette.isEmpty {
        let paletteIndex = Int(hashSeed(seed + "::wf-color") % UInt32(palette.count))
        paletteColor = sanitizeCssColor(palette[paletteIndex])
    }
    let backdropColor = sanitizeCssColor(options.background)
    let planet = item.pack == "planets"

    var color = paletteColor ?? item.defaultBg
    var inkColor: String? = planet ? paletteColor : item.defaultInk
    if item.framedBody != nil {
        if paletteColor != nil { inkColor = silhouetteInk(color) }
        if shape != .auto, let backdropColor { inkColor = backdropColor }
    } else if item.pack == "doodles" {
        inkColor = paletteColor != nil
            ? pickContrastInk(paletteColor!, darkInk: item.defaultInk ?? "#22204F")
            : (item.defaultInk ?? "#22204F")
    } else if item.pack == "blots" {
        color = backdropColor ?? color
        inkColor = pickContrastInk(color, darkInk: "#000000", lightInk: "#FFFFFF")
    } else if item.pack == "profiles", let paletteColor {
        let lum = relativeLuminance(paletteColor)
        color = (lum != nil && lum! < 0.16) ? tintColor(paletteColor, whiteRatio: 0.42) : paletteColor
    } else if item.pack == "bloom" {
        inkColor = paletteColor != nil
            ? pickContrastInk(paletteColor!, darkInk: item.defaultInk ?? "#22204F")
            : nil
    } else if item.pack == "stamps" {
        inkColor = pickStampInk(color)
    } else if item.pack == "pixels" {
        inkColor = paletteColor != nil
            ? pickContrastInk(paletteColor!, darkInk: item.defaultInk ?? "#221E28")
            : (item.defaultInk ?? "#221E28")
    }

    let viewBox: String
    if shape == .auto {
        viewBox = item.viewBox
    } else if item.pack == "profiles" {
        viewBox = "8 8 104 104"
    } else if item.pack == "bloom" {
        viewBox = "10 10 108 108"
    } else {
        viewBox = item.viewBox
    }

    let face = hashField(hashSeed(item.id), seed)
    let frameHash = hashField(hashField(face, shape.rawValue), color)
    let baseToken: String
    if let prefix = options.idPrefix, !prefix.isEmpty {
        baseToken = sanitizeIdPrefix(prefix)
    } else {
        baseToken = "wf-" + base36(frameHash)
    }

    return ResolvedAvatar(
        id: item.id,
        slug: item.slug,
        pack: item.pack,
        name: item.name,
        seed: seed,
        shape: shape,
        color: color,
        inkColor: inkColor,
        backdropColor: backdropColor,
        viewBox: viewBox,
        frameHash: frameHash,
        idPrefix: baseToken
    )
}

private let tokenNames = ["BLOB", "BG", "SKIN", "INK", "RX", "CLIP", "CLIP_SHAPE", "ART_ID", "FRAMED_FILL", "HALFTONE", "CONTOUR", "RIM", "TINT"]
private let tokenBytes: [[UInt8]] = tokenNames.map { Array($0.utf8) }

func renderTemplate(_ template: String, _ values: [String]) -> String {
    let bytes = Array(template.utf8)
    var out: [UInt8] = []
    out.reserveCapacity(bytes.count)
    var i = 0
    while i < bytes.count {
        if bytes[i] == 95, i + 1 < bytes.count, bytes[i + 1] == 95 {
            var matched = false
            for (idx, name) in tokenBytes.enumerated() {
                let start = i + 2
                let end = start + name.count
                if end + 2 <= bytes.count,
                   bytes[start..<end].elementsEqual(name),
                   bytes[end] == 95,
                   bytes[end + 1] == 95 {
                    out.append(contentsOf: values[idx].utf8)
                    i = end + 2
                    matched = true
                    break
                }
            }
            if matched { continue }
        }
        out.append(bytes[i])
        i += 1
    }
    return String(decoding: out, as: UTF8.self)
}

func recolorBloomStops(_ markup: String) -> String {
    let pattern = "stop-color=\"(#[\\da-f]{6})\"(?: stop-opacity=\"([\\d.]+)\")?"
    guard let regex = try? NSRegularExpression(pattern: pattern, options: [.caseInsensitive]) else {
        return markup
    }
    let ns = markup as NSString
    let matches = regex.matches(in: markup, options: [], range: NSRange(location: 0, length: ns.length))
    if matches.isEmpty { return markup }
    var out = ""
    var last = 0
    for match in matches {
        out += ns.substring(with: NSRange(location: last, length: match.range.location - last))
        let original = ns.substring(with: match.range(at: 1))
        var opacity = 1.0
        if match.range(at: 2).location != NSNotFound {
            let opacityText = ns.substring(with: match.range(at: 2))
            opacity = Double(opacityText) ?? 1
        }
        let lightness = relativeLuminance(original) ?? 0.42
        let stopOpacity = opacity * (0.12 + 0.35 * abs(lightness - 0.42))
        let colorHex = lightness >= 0.42 ? "#FFFFFF" : "#000000"
        out += "stop-color=\"\(colorHex)\" stop-opacity=\"\(fixed(stopOpacity, 3))\""
        last = match.range.location + match.range.length
    }
    out += ns.substring(from: last)
    return out
}

private func removeFirstGroup(_ layer: String, from body: String) -> String {
    let open = "<g data-layer=\"\(layer)\">"
    guard let start = body.range(of: open) else { return body }
    guard let end = body.range(of: "</g>", range: start.upperBound..<body.endIndex) else { return body }
    return body.replacingCharacters(in: start.lowerBound..<end.upperBound, with: "")
}

private func replaceFirstGroup(_ layer: String, with replacement: String, in body: String) -> String {
    let open = "<g data-layer=\"\(layer)\">"
    guard let start = body.range(of: open) else { return body }
    guard let end = body.range(of: "</g>", range: start.upperBound..<body.endIndex) else { return body }
    return body.replacingCharacters(in: start.lowerBound..<end.upperBound, with: "<g data-layer=\"\(layer)\">\(replacement)</g>")
}

private func selectedBody(_ item: CompiledAvatar, resolved: ResolvedAvatar, isBoxFramed: Bool) -> String {
    let shape = resolved.shape
    if item.framedBody != nil && shape != .auto {
        return item.framedBody!
    }
    if item.pack == "bloom" && resolved.inkColor != nil {
        return recolorBloomStops(item.body)
    }
    let framed = item.pack == "profiles" && shape != .auto
    let hair = framed && isBoxFramed && item.framedHair != nil
    if hair || (framed && item.hideHeadwearOnFramed == true) {
        var body = item.body
        if item.hideHeadwearOnFramed == true {
            body = removeFirstGroup("headwear", from: body)
        }
        if hair {
            body = replaceFirstGroup("hair", with: item.framedHair!, in: body)
        }
        return body
    }
    return item.body
}

func frameElement(_ shape: AvatarShape, _ size: Double, fill: String? = nil) -> String {
    if shape == .squircle { return squirclePathEl(0, 0, size, size, fill: fill) }
    let r = size / 2
    let frame: String
    if shape == .square {
        frame = "<rect width=\"\(jsNumber(size))\" height=\"\(jsNumber(size))\""
    } else {
        frame = "<circle cx=\"\(jsNumber(r))\" cy=\"\(jsNumber(r))\" r=\"\(jsNumber(r))\""
    }
    if let fill, !fill.isEmpty {
        return frame + " fill=\"\(fill)\"/>"
    }
    return frame + "/>"
}

private func wrapClip(_ id: String, _ shapeEl: String, _ inner: String) -> String {
    "<defs><clipPath id=\"\(id)\">\(shapeEl)</clipPath></defs><g clip-path=\"url(#\(id))\">\(inner)</g>"
}

private let centeredParts = "{R} [data-part]{transform-box:fill-box;transform-origin:center}"
private let popKeyframeBlocks = "@keyframes wf-avatar-pop{0%{transform:scale(1)}35%{transform:scale(1.06,.94)}70%{transform:scale(.98,1.03)}100%{transform:scale(1)}}"
private let popKeyframeFace = "@keyframes wf-avatar-pop{0%{transform:scale(1)}35%{transform:scale(1.07,.93)}70%{transform:scale(.97,1.03)}100%{transform:scale(1)}}"
private let stampPressKeyframes =
    "@keyframes wf-st-press-open{0%,49%{opacity:0}50%,100%{opacity:1}}" +
    "@keyframes wf-st-press-closed{0%,49%{opacity:1}50%,100%{opacity:0}}" +
    "@keyframes wf-st-press-mouth{0%,20%{transform:translateY(0)}21%,57%{transform:translateY(4px)}58%,100%{transform:translateY(0)}}" +
    "@keyframes wf-st-press-ink{0%{opacity:.6}22%{opacity:.9}50%{opacity:1}78%{opacity:.78}100%{opacity:.6}}"

private func packBaseRules(_ pack: String) -> String {
    switch pack {
    case "doodles", "bloom", "stamps": return "{R} [data-part]{transform-box:fill-box}"
    case "blots", "pixels", "bauhaus": return centeredParts
    case "planets": return ""
    case "blocks": return "{R} .m-el{transform-box:fill-box;transform-origin:center}"
    case "profiles": return CompiledArtData.shared.profilesBaseRules
    default: return ""
    }
}

private func usesTilt(_ pack: String) -> Bool {
    pack == "pixels" || pack == "blots" || pack == "bauhaus"
}

private func stampsInteractiveCss(_ sel: String) -> String {
    "\(sel)[data-wf-interactive=\"true\"] [data-part=\"gaze\"]{transform:translate(var(--wf-gx,0px),var(--wf-gy,0px));transition:transform 85ms steps(2,end)}" +
    "@media (prefers-reduced-motion:no-preference){" +
    "\(sel)[data-wf-interactive=\"true\"]:is(:hover,:focus-visible) [data-part=\"hover-lift\"]{transform:translateY(-2px);transition:transform 100ms steps(1,end)}" +
    "\(sel)[data-wf-interactive=\"true\"][data-wf-pop=\"true\"] [data-part=\"press-eyes\"]{animation:wf-st-press-open 280ms steps(1,end) both}" +
    "\(sel)[data-wf-interactive=\"true\"][data-wf-pop=\"true\"] [data-part=\"press-lids\"]{animation:wf-st-press-closed 280ms steps(1,end) both}" +
    "\(sel)[data-wf-interactive=\"true\"][data-wf-pop=\"true\"] [data-part=\"press-mouth\"]{animation:wf-st-press-mouth 280ms steps(1,end) both}" +
    "\(sel)[data-wf-interactive=\"true\"][data-wf-pop=\"true\"] [data-part=\"halftone\"]{animation:wf-st-press-ink 280ms linear both}}"
}

private func blocksInteractiveCss(_ sel: String) -> String {
    "\(sel)[data-wf-interactive=\"true\"] .pupil-track{transform:translate(var(--wf-eye-x,0px),var(--wf-eye-y,0px));transition:transform 160ms cubic-bezier(.23,1,.32,1)}" +
    "\(sel)[data-wf-interactive=\"true\"][data-wf-tracking=\"true\"] .pupil-track{transition:transform 45ms linear}" +
    "\(sel)[data-wf-interactive=\"true\"][data-wf-tracking=\"true\"] .pupil-track>*{animation-play-state:paused!important}" +
    "\(sel)[data-wf-interactive=\"true\"][data-wf-pop=\"true\"]{animation:wf-avatar-pop 280ms cubic-bezier(.23,1,.32,1)}"
}

private func faceInteractiveCss(_ sel: String, tilt: Bool = false) -> String {
    let active = "\(sel)[data-wf-interactive=\"true\"]\(tilt ? ":not([data-wf-motion=\"off\"])" : "")"
    let rules =
        "\(active) [data-part=\"face\"]{transform-box:fill-box;transform-origin:center;transform:translate(var(--wf-shift-x,0px),var(--wf-shift-y,0px)) rotate(var(--wf-tilt,0deg));transition:transform 180ms cubic-bezier(.23,1,.32,1)}" +
        "\(active)[data-wf-tracking=\"true\"] [data-part=\"face\"]{transition:transform 55ms linear}" +
        "\(active)[data-wf-pop=\"true\"]{animation:wf-avatar-pop 280ms cubic-bezier(.23,1,.32,1)}"
    return tilt ? "@media (prefers-reduced-motion:no-preference){\(rules)}" : rules
}

func buildAvatarCss(item: CompiledAvatar, motion: AvatarMotion, interactive: Bool, reaction: ProfileReaction?) -> String {
    let hasReaction = reaction != nil
    let profileReactionCss = CompiledArtData.shared.profilesReactionCss
    let hasProfileCss = !profileReactionCss.isEmpty
    let rootSel = "[data-wf-id=\"\(item.id)\"]"
    var parts: [String] = []

    if motion != .off || interactive || hasReaction {
        parts.append(":where(svg\(rootSel)):focus{outline:none}")
        let base = packBaseRules(item.pack) + (item.baseRules ?? "")
        if !base.isEmpty {
            parts.append(base.replacingAll("{R}", with: rootSel))
        }
    }

    if motion == .always || motion == .auto || motion == .hover {
        let hover = motion == .hover ? ":is(:hover,:focus-visible,[data-wf-active=\"true\"])" : ""
        let rules = item.animRules.replacingAll("{S}", with: "\(rootSel)[data-wf-motion=\"\(motion.rawValue)\"]\(hover)") + item.keyframes
        parts.append(motion == .always ? rules : "@media (prefers-reduced-motion:no-preference){\(rules)}")
    }

    if interactive {
        if item.pack == "blocks" {
            parts.append(blocksInteractiveCss(rootSel) + popKeyframeBlocks)
        } else if item.pack == "doodles" || item.pack == "bloom" {
            parts.append(faceInteractiveCss(rootSel) + popKeyframeFace)
        } else if item.pack == "stamps" {
            parts.append(stampsInteractiveCss(rootSel) + stampPressKeyframes)
        } else if usesTilt(item.pack) && motion != .off {
            parts.append(faceInteractiveCss(rootSel, tilt: true) + popKeyframeBlocks)
        }
    }

    if item.pack == "profiles" && (interactive || hasReaction) && hasProfileCss {
        parts.append(motion == .always ? profileReactionCss : "@media (prefers-reduced-motion:no-preference){\(profileReactionCss)}")
    }

    return parts.joined()
}

func buildAvatarSvg(_ options: AvatarOptions) -> BuiltAvatarSvg {
    let resolved = resolveFromCurrentCatalog(options)
    let item = CompiledArtData.shared.avatars.first { $0.id == resolved.id }!
    let shape = resolved.shape
    let color = resolved.color
    let inkColor = resolved.inkColor
    let backdropColor = resolved.backdropColor
    let motion = options.motion ?? .auto
    let interactive = options.interactive
    let reaction: ProfileReaction? = item.pack == "profiles" ? options.reaction : nil
    let isBoxFramed = shape == .squircle || shape == .square
    let uniqueToken = resolved.idPrefix
    let frameClipId = "\(uniqueToken)-frame"

    let blobMarkup: String
    if item.pack == "doodles", shape == .auto, let blobPath = item.blobPath {
        blobMarkup = "<path fill=\"\(color)\" d=\"\(blobPath)\"/>"
    } else {
        blobMarkup = ""
    }

    var framedFill = isBoxFramed && (item.framedFill != nil) ? item.framedFill! : ""
    var stampHalftone = ""
    var stampContour = ""
    var rimFill = ""
    var clipShape = item.defaultClip ?? "<circle cx=\"60\" cy=\"60\" r=\"52\"/>"

    if item.pack == "planets" {
        clipShape = frameElement(shape, 100)
    } else if item.pack == "profiles" && shape != .auto {
        if let clipTopY = item.clipTopY {
            if isBoxFramed {
                clipShape = "<rect x=\"8\" y=\"\(jsNumber(clipTopY))\" width=\"104\" height=\"\(fixed(112 - clipTopY, 2))\"/>"
            }
        } else if shape == .squircle {
            clipShape = squirclePathEl(8, 8, 104, 104)
        } else if shape == .square {
            clipShape = "<rect x=\"8\" y=\"8\" width=\"104\" height=\"104\"/>"
        }
    } else if item.pack == "bloom" {
        if shape == .circle {
            clipShape = "<circle cx=\"64\" cy=\"64\" r=\"54\"/>"
        } else if shape == .squircle {
            clipShape = squirclePathEl(10, 10, 108, 108)
        } else if shape == .square {
            clipShape = "<rect x=\"10\" y=\"10\" width=\"108\" height=\"108\"/>"
        } else {
            clipShape = item.defaultClip ?? "<circle cx=\"64\" cy=\"64\" r=\"54\"/>"
        }
    } else if item.pack == "pixels" {
        let head = item.pixelHead ?? [24, 32, 112, 112, 80, 88, 56]
        let bx = head[0], by = head[1], bw = head[2], bh = head[3], cx = head[4], cy = head[5], r = head[6]
        framedFill = isBoxFramed
            ? "<rect x=\"\(jsNumber(bx))\" y=\"\(jsNumber(by + bh - 8))\" width=\"\(jsNumber(bw))\" height=\"8\" fill=\"#000000\" fill-opacity=\"0.14\"/>"
            : (item.framedFill ?? "")
        if shape == .circle {
            clipShape = "<circle cx=\"\(jsNumber(cx))\" cy=\"\(jsNumber(cy))\" r=\"\(jsNumber(r))\"/>"
        } else if shape == .squircle {
            clipShape = squirclePathEl(bx, by, bw, bh)
        } else if shape == .square {
            clipShape = "<rect x=\"\(jsNumber(bx))\" y=\"\(jsNumber(by))\" width=\"\(jsNumber(bw))\" height=\"\(jsNumber(bh))\"/>"
        } else {
            clipShape = item.defaultClip ?? "<circle cx=\"\(jsNumber(cx))\" cy=\"\(jsNumber(cy))\" r=\"\(jsNumber(r))\"/>"
        }
    } else if item.framedBody != nil && shape != .auto {
        if shape == .circle {
            clipShape = "<circle cx=\"49.4\" cy=\"47.9\" r=\"47.6\"/>"
        } else if shape == .squircle {
            clipShape = squirclePathEl(1.8, 0.3, 95.2, 95.2)
        } else {
            clipShape = "<rect x=\"1.8\" y=\"0.3\" width=\"95.2\" height=\"95.2\"/>"
        }
        if let rim = silhouetteRim(inkColor ?? "#22204F") {
            rimFill = "fill=\"\(rim)\""
        } else {
            rimFill = "fill=\"#000000\" opacity=\"0.36\""
        }
    } else if item.pack == "stamps" {
        var isStampSmall = false
        if case .number(let v) = options.size, v <= 28 { isStampSmall = true }
        let pathKey = "\(shape.rawValue)\(isStampSmall ? "24" : "")"
        clipShape = "<path id=\"\(uniqueToken)-s\" d=\"\(stampPaths[pathKey] ?? "")"
        clipShape += "\"/>"
        if !isStampSmall {
            stampHalftone = buildStampHalftone(color: color, shape: shape)
        }
        if let bgLum = relativeLuminance(color), bgLum > 0.78 || bgLum < 0.04 {
            stampContour = "<use href=\"#\(uniqueToken)-s\" fill=\"none\" stroke=\"\(inkColor ?? item.defaultInk ?? "#141418")\" stroke-opacity=\"0.22\" stroke-width=\"\(isStampSmall ? "5" : "2")\"/>"
        }
    }

    let body = renderTemplate(selectedBody(item, resolved: resolved, isBoxFramed: isBoxFramed), [
        blobMarkup,
        color,
        color,
        inkColor ?? item.defaultInk ?? "#22204F",
        shape == .auto ? "26" : "0",
        "\(uniqueToken)-head",
        clipShape,
        uniqueToken,
        framedFill,
        stampHalftone,
        stampContour,
        rimFill,
        inkColor != nil ? "url(#\(uniqueToken)-color)" : "none",
    ])

    var innerMarkup = body
    if item.pack == "doodles" {
        if shape == .auto {
            if let backdropColor {
                innerMarkup = frameElement(shape, 100, fill: backdropColor) + "<g transform=\"translate(7 7) scale(0.86)\">\(body)</g>"
            }
        } else {
            let shapeEl = frameElement(shape, 100)
            innerMarkup = wrapClip(frameClipId, shapeEl, "<rect x=\"0\" y=\"0\" width=\"100\" height=\"100\" fill=\"\(color)\"/><g transform=\"translate(-5 -5) scale(1.1)\">\(body)</g>")
        }
    } else if item.pack == "blocks" && (shape == .circle || shape == .squircle) {
        innerMarkup = wrapClip(frameClipId, frameElement(shape, 200), body)
    } else if item.pack == "profiles" {
        if shape == .auto {
            if let backdropColor {
                innerMarkup = "<circle cx=\"60\" cy=\"60\" r=\"56\" fill=\"\(backdropColor)\"/>\(body)"
            }
        } else {
            let shapeEl: String
            if shape == .circle {
                shapeEl = "<circle cx=\"60\" cy=\"60\" r=\"52\"/>"
            } else if shape == .squircle {
                shapeEl = squirclePathEl(8, 8, 104, 104)
            } else {
                shapeEl = "<rect x=\"8\" y=\"8\" width=\"104\" height=\"104\"/>"
            }
            let fill = (backdropColor != nil && !backdropColor!.isEmpty) ? backdropColor! : (item.topFill ?? "")
            innerMarkup = wrapClip(frameClipId, shapeEl, "\(fill.isEmpty ? "" : "<rect x=\"8\" y=\"8\" width=\"104\" height=\"104\" fill=\"\(fill)\"/>")\(body)\(item.framedOverlay ?? "")")
        }
    } else if item.pack == "bloom" && backdropColor != nil {
        if shape == .auto {
            innerMarkup = frameElement(shape, 128, fill: backdropColor!) + body
        } else {
            innerMarkup = wrapClip(frameClipId, clipShape, "<rect x=\"10\" y=\"10\" width=\"108\" height=\"108\" fill=\"\(backdropColor!)\"/>\(body)")
        }
    } else if item.pack == "stamps" && backdropColor != nil {
        let stamp = frameElement(.square, 128, fill: backdropColor!) + body
        innerMarkup = shape == .auto ? stamp : wrapClip(frameClipId, frameElement(shape, 128), stamp)
    } else if item.pack == "blots" {
        innerMarkup = frameElement(shape, 100, fill: color) + body
    } else if item.framedBody != nil {
        if shape == .auto {
            if let backdropColor {
                innerMarkup = frameElement(shape, 100, fill: backdropColor) + "<g transform=\"translate(10 10) scale(0.8)\">\(body)</g>"
            }
        } else {
            innerMarkup = wrapClip(frameClipId, frameElement(shape, 100), body)
        }
    } else if item.pack == "pixels" && backdropColor != nil {
        innerMarkup = frameElement(shape, 160, fill: backdropColor!) + body
    }

    var dataAttributes: [(String, String)] = [
        ("data-wf-id", item.id),
        ("data-wf-pack", item.pack),
        ("data-wf-motion", motion.rawValue),
        ("data-wf-shape", shape.rawValue),
    ]
    if interactive {
        dataAttributes.append(("data-wf-interactive", "true"))
    }
    if let reaction {
        dataAttributes.append(("data-pa-reaction", reaction.rawValue))
    }

    let titleText: String?
    switch options.title {
    case .text(let text):
        let trimmed = stripXmlInvalid(text).trimmed
        titleText = trimmed.isEmpty ? nil : trimmed
    case .flag(true):
        let trimmed = stripXmlInvalid(options.name ?? "").trimmed
        titleText = trimmed.isEmpty ? item.name : trimmed
    default:
        titleText = nil
    }

    let css = options.embedStyles ? buildAvatarCss(item: item, motion: motion, interactive: interactive, reaction: reaction) : ""

    return BuiltAvatarSvg(
        resolved: resolved,
        viewBox: resolved.viewBox,
        rootClass: item.rootClass,
        dataAttributes: dataAttributes,
        css: css,
        innerMarkup: innerMarkup,
        titleText: titleText
    )
}

func serializeBuiltSvg(_ built: BuiltAvatarSvg, size: AvatarSize? = nil, nonce: String? = nil) -> String {
    let sizeAttr: String
    switch size {
    case .number(let value): sizeAttr = jsNumber(value)
    case .string(let value): sizeAttr = escapeXml(value)
    case nil: sizeAttr = "40"
    }
    let title = built.titleText.map { escapeXml($0) } ?? ""
    let titleAttr = title.isEmpty ? " aria-hidden=\"true\"" : " role=\"img\" aria-label=\"\(title)\""
    let classAttr = (built.rootClass != nil && !built.rootClass!.isEmpty) ? " class=\"\(built.rootClass!)\"" : ""
    var dataStr = ""
    for (k, v) in built.dataAttributes {
        dataStr += " \(k)=\"\(escapeXml(v))\""
    }
    let titleTag = title.isEmpty ? "" : "<title>\(title)</title>"
    let nonceAttr = (nonce != nil && !nonce!.isEmpty) ? " nonce=\"\(escapeXml(nonce!))\"" : ""
    let styleTag = built.css.isEmpty ? "" : "<style\(nonceAttr)>\(built.css)</style>"
    return "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"\(built.viewBox)\" width=\"\(sizeAttr)\" height=\"\(sizeAttr)\" fill=\"none\"\(titleAttr)\(classAttr)\(dataStr)>\(titleTag)\(styleTag)\(built.innerMarkup)</svg>"
}

public extension Winkfold {
    static func resolve(_ options: AvatarOptions = AvatarOptions()) -> ResolvedAvatar {
        resolveFromCurrentCatalog(options)
    }

    static func resolveAvatar(_ options: AvatarOptions = AvatarOptions()) -> ResolvedAvatar {
        resolveFromCurrentCatalog(options)
    }

    static func renderSVG(_ options: AvatarOptions = AvatarOptions()) -> String {
        let built = buildAvatarSvg(options)
        return serializeBuiltSvg(built, size: options.size, nonce: options.nonce)
    }

    static func renderAvatarSvg(_ options: AvatarOptions = AvatarOptions()) -> String {
        renderSVG(options)
    }

    static func renderDataURI(_ options: AvatarOptions = AvatarOptions()) -> String {
        toSvgDataUri(renderSVG(options))
    }

    static func renderAvatarDataUri(_ options: AvatarOptions = AvatarOptions()) -> String {
        toSvgDataURI(renderSVG(options))
    }

    static func toSvgDataURI(_ svg: String) -> String {
        "data:image/svg+xml;utf8," + encodeURIComponent(svg)
    }

    static func toSvgDataUri(_ svg: String) -> String {
        toSvgDataURI(svg)
    }

    static func hashSeed(_ input: String) -> UInt32 {
        hashPart(input, 2166136261)
    }
}
