import Foundation

public enum PaletteName: String, CaseIterable, Sendable {
    case sunny, vivid, pastel, editorial, ocean, candy, earth, mono, boring
}

public enum Palettes {
    public static let sunny: [String] = ["#F2B562", "#EE774D", "#F4D35E", "#F7A072", "#E88D67", "#E6B89C"]
    public static let vivid: [String] = ["#108DFB", "#743FE5", "#00D85A", "#FF6A00", "#FA167F", "#F5B700", "#00C2D1"]
    public static let pastel: [String] = ["#FFD6A5", "#CAFFBF", "#9BF6FF", "#BDB2FF", "#FFC6FF", "#FDFFB6", "#FFADAD"]
    public static let editorial: [String] = ["#E6CCB2", "#DDB892", "#B08968", "#A3B18A", "#93A8AC", "#D4A373", "#CB997E"]
    public static let ocean: [String] = ["#0077B6", "#00B4D8", "#48CAE4", "#90E0EF", "#023E8A", "#2EC4B6"]
    public static let candy: [String] = ["#FF5D8F", "#FF97B7", "#A06CD5", "#62B6CB", "#F9C74F", "#F9844A"]
    public static let earth: [String] = ["#DDA15E", "#BC6C25", "#606C38", "#A3B18A", "#C9ADA7", "#9A8C98"]
    public static let mono: [String] = ["#18181B", "#3F3F46", "#71717A", "#A1A1AA", "#D4D4D8", "#F4F4F5"]
    public static let boring: [String] = ["#92A1C6", "#146A7C", "#F0AB3D", "#C271B4", "#C20D90"]

    public static let all: [String: [String]] = [
        "sunny": sunny,
        "vivid": vivid,
        "pastel": pastel,
        "editorial": editorial,
        "ocean": ocean,
        "candy": candy,
        "earth": earth,
        "mono": mono,
        "boring": boring,
    ]
}

public enum PaletteInput: Equatable, ExpressibleByStringLiteral, ExpressibleByArrayLiteral {
    case name(String)
    case colors([String])

    public init(stringLiteral value: String) { self = .name(value) }
    public init(arrayLiteral elements: String...) { self = .colors(elements) }
}

public func resolvePalette(_ input: PaletteInput?) -> [String]? {
    guard let input else { return nil }
    switch input {
    case .name(let name):
        return Palettes.all[name]
    case .colors(let raw):
        let cleaned = raw.map(normalizeColor).filter { !$0.isEmpty }
        return cleaned.isEmpty ? nil : cleaned
    }
}

private func parseHexInt(_ raw: String) -> Int {
    let value = raw.trimmed
    let scalars = Array(value.unicodeScalars)
    let start = scalars.first?.value == 35 ? 1 : 0
    let length = scalars.count - start
    if length != 3 && length != 6 { return -1 }
    var rgb = 0
    for i in start..<scalars.count {
        let ascii = scalars[i].value; guard ascii <= 127 else { return -1 }
        let digit: Int
        if ascii >= 48 && ascii <= 57 {
            digit = Int(ascii - 48)
        } else if ascii >= 65 && ascii <= 70 {
            digit = Int(ascii - 55)
        } else if ascii >= 97 && ascii <= 102 {
            digit = Int(ascii - 87)
        } else {
            return -1
        }
        if length == 3 {
            rgb = (rgb << 8) | (digit * 17)
        } else {
            rgb = (rgb << 4) | digit
        }
    }
    return rgb
}

public func normalizeColor(_ raw: String) -> String {
    let value = raw.trimmed
    let scalars = Array(value.unicodeScalars)
    if scalars.count == 7, scalars.first?.value == 35 {
        let ok = scalars.dropFirst().allSatisfy { s in
            let a = s.value; guard a <= 127 else { return false }
            return (a >= 48 && a <= 57) || (a >= 65 && a <= 70)
        }
        if ok { return value }
    }
    let rgb = parseHexInt(value)
    if rgb < 0 { return value }
    let hex = String(rgb, radix: 16).uppercased()
    return "#" + String(repeating: "0", count: max(0, 6 - hex.count)) + hex
}

public func parseHexRgb(_ color: String) -> (Int, Int, Int)? {
    let rgb = parseHexInt(color)
    if rgb < 0 { return nil }
    return ((rgb >> 16) & 255, (rgb >> 8) & 255, rgb & 255)
}

private let srgbToLinear: [Double] = (0..<256).map { i in
    let s = Double(i) / 255.0
    return s <= 0.03928 ? s / 12.92 : pow((s + 0.055) / 1.055, 2.4)
}

public func relativeLuminance(_ color: String) -> Double? {
    let rgb = parseHexInt(color)
    if rgb < 0 { return nil }
    return 0.2126 * srgbToLinear[(rgb >> 16) & 255]
        + 0.7152 * srgbToLinear[(rgb >> 8) & 255]
        + 0.0722 * srgbToLinear[rgb & 255]
}

public func pickContrastInk(_ bgColor: String, darkInk: String = "#22204F", lightInk: String = "#FAF9F5") -> String {
    if let lum = relativeLuminance(bgColor), lum < 0.22 { return lightInk }
    return darkInk
}

private let stampLumDark = relativeLuminance("#141418") ?? 0.007
private let stampLumLight = relativeLuminance("#FAFAFA") ?? 0.956

private func contrastRatio(_ l1: Double, _ l2: Double) -> Double {
    (max(l1, l2) + 0.05) / (min(l1, l2) + 0.05)
}

public func pickStampInk(_ bgColor: String, darkInk: String = "#141418", lightInk: String = "#FAFAFA") -> String {
    guard let bgLum = relativeLuminance(bgColor) else { return darkInk }
    let crDark = contrastRatio(bgLum, stampLumDark)
    let crLight = contrastRatio(bgLum, stampLumLight)
    if max(crDark, crLight) >= 4.5 {
        return crLight >= crDark ? lightInk : darkInk
    }
    let crBlack = contrastRatio(bgLum, 0)
    let crWhite = contrastRatio(bgLum, 1)
    return crWhite >= crBlack ? "#FFFFFF" : "#000000"
}

public struct StampHalftone: Equatable {
    public let shadeFill: String
    public let peakAlpha: [Double]
}

public func solveStampHalftone(_ bgColor: String) -> StampHalftone {
    guard let rgb = parseHexRgb(bgColor), let bgLum = relativeLuminance(bgColor) else {
        return StampHalftone(shadeFill: "#100E18", peakAlpha: [0.08, 0.14, 0.22])
    }
    let cross = 0.065
    let halfBand = 0.025
    let dist = abs(bgLum - cross)
    let taper = dist >= halfBand ? 1.0 : dist / halfBand
    let useLift = bgLum < cross
    let targetR = useLift ? 255 : 16
    let targetG = useLift ? 255 : 14
    let targetB = useLift ? 255 : 24
    let (br, bg, bb) = rgb

    func solveAlpha(_ targetRatio: Double) -> Double {
        let effRatio = 1 + (targetRatio - 1) * taper
        if effRatio <= 1.01 { return 0 }
        var lo = 0.03
        var hi = 0.78
        for _ in 0..<10 {
            let mid = (lo + hi) / 2
            let mr = Int(jsRound(Double(br) * (1 - mid) + Double(targetR) * mid))
            let mg = Int(jsRound(Double(bg) * (1 - mid) + Double(targetG) * mid))
            let mb = Int(jsRound(Double(bb) * (1 - mid) + Double(targetB) * mid))
            let mLum = 0.2126 * srgbToLinear[mr] + 0.7152 * srgbToLinear[mg] + 0.0722 * srgbToLinear[mb]
            if contrastRatio(bgLum, mLum) < effRatio {
                lo = mid
            } else {
                hi = mid
            }
        }
        let rounded = Double(fixed((lo + hi) / 2, 3)) ?? 0
        return min(1, rounded)
    }

    return StampHalftone(
        shadeFill: useLift ? "#FFFFFF" : "#100E18",
        peakAlpha: [solveAlpha(1.16), solveAlpha(1.28), solveAlpha(1.42)]
    )
}

public func tintColor(_ color: String, whiteRatio: Double = 0.82) -> String {
    let rgb = parseHexInt(color)
    if rgb < 0 {
        return "color-mix(in srgb, \(color) \(jsNumber(jsRound((1 - whiteRatio) * 100)))%, #ffffff)"
    }
    func mix(_ c: Int) -> String {
        let v = max(0, min(255, Int(jsRound(Double(c) * (1 - whiteRatio) + 255 * whiteRatio))))
        let hex = String(v, radix: 16)
        return String(repeating: "0", count: max(0, 2 - hex.count)) + hex
    }
    return ("#" + mix((rgb >> 16) & 255) + mix((rgb >> 8) & 255) + mix(rgb & 255)).uppercased()
}

private let silhouetteRims: [String: String] = [
    "#FA8815": "#D45113",
    "#C93420": "#942039",
    "#A61040": "#6C1136",
    "#689E44": "#356943",
    "#DD487A": "#A3235B",
    "#4486AB": "#285579",
]

private func shadeRgb(_ rgb: (Int, Int, Int), _ factor: Double) -> String {
    func part(_ c: Int) -> String {
        let v = Int(jsRound(Double(c) * factor))
        let hex = String(v, radix: 16)
        return String(repeating: "0", count: max(0, 2 - hex.count)) + hex
    }
    return ("#" + part(rgb.0) + part(rgb.1) + part(rgb.2)).uppercased()
}

public func silhouetteInk(_ color: String) -> String {
    guard let rgb = parseHexRgb(color) else { return "#27233D" }
    if (relativeLuminance(color) ?? 0) < 0.16 { return tintColor(color, whiteRatio: 0.38) }
    return shadeRgb(rgb, 0.64)
}

public func silhouetteRim(_ ink: String) -> String? {
    if let original = silhouetteRims[ink] { return original }
    guard let rgb = parseHexRgb(ink) else { return nil }
    return (relativeLuminance(ink) ?? 0) < 0.02 ? tintColor(ink, whiteRatio: 0.2) : shadeRgb(rgb, 0.64)
}

public func sanitizeCssColor(_ color: String?) -> String? {
    guard let color, !color.isEmpty else { return nil }
    let n = normalizeColor(color)
    return isValidCssColor(n) ? n : nil
}

private func isValidCssColor(_ value: String) -> Bool {
    let scalars = Array(value.unicodeScalars)
    guard !scalars.isEmpty else { return false }
    if scalars[0] == "#" {
        if scalars.count >= 4 && scalars.count <= 9 {
            return scalars.dropFirst().allSatisfy { s in
                let a = s.value; guard a <= 127 else { return false }
                return (a >= 48 && a <= 57) || (a >= 65 && a <= 70) || (a >= 97 && a <= 102)
            }
        }
        return false
    }
    let functions = ["rgb", "rgba", "hsl", "hsla", "oklch", "oklab", "lab", "lch", "color-mix"]
    let text = String(value)
    for fn in functions {
        let prefix = fn + "("
        if text.hasPrefix(prefix), text.hasSuffix(")" ) {
            let inner = text.dropFirst(prefix.count).dropLast()
            if !inner.isEmpty {
                let forbidden: Set<Unicode.Scalar> = ["<", ">", ";", "\"", "'"]
                let ok = inner.unicodeScalars.allSatisfy { !forbidden.contains($0) }
                if ok { return true }
            }
        }
    }
    if scalars.count >= 3 && scalars.count <= 24 {
        return scalars.allSatisfy { s in
            let a = s.value; guard a <= 127 else { return false }
            return (a >= 65 && a <= 90) || (a >= 97 && a <= 122)
        }
    }
    return false
}
