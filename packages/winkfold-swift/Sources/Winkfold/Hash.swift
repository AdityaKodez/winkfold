import Foundation

/// FNV-1a over UTF-16 code units, matching `@winkfold/avatars`'s `hashSeed`.
public func hashSeed(_ input: String) -> UInt32 {
    hashPart(input, 2166136261)
}

func hashPart(_ input: String, _ initial: UInt32) -> UInt32 {
    var hash = initial
    for unit in input.utf16 {
        hash ^= UInt32(unit)
        hash = hash &* 16777619
    }
    return hash
}

func hashField(_ hash: UInt32, _ field: String) -> UInt32 {
    hashPart(field, (hash ^ 58) &* 16777619)
}

func base36(_ value: UInt32) -> String {
    if value == 0 { return "0" }
    let digits = Array("0123456789abcdefghijklmnopqrstuvwxyz")
    var n = value
    var out: [Character] = []
    while n > 0 {
        out.append(digits[Int(n % 36)])
        n /= 36
    }
    return String(out.reversed())
}

func jsRound(_ value: Double) -> Double {
    (value + 0.5).rounded(.down)
}

func jsNumber(_ value: Double) -> String {
    if value == 0 { return "0" }
    if value.isFinite && value == value.rounded() && abs(value) < 1e15 {
        return String(Int64(value))
    }
    return String(value)
}

func trimFixed(_ raw: String) -> String {
    var s = raw
    if s.contains(".") {
        while s.last == "0" { s.removeLast() }
        if s.last == "." { s.removeLast() }
    }
    if s == "-0" || s.isEmpty { return "0" }
    return s
}

/// JS `+(value).toFixed(digits)` rendered as a number.
func fixed(_ value: Double, _ digits: Int) -> String {
    trimFixed(String(format: "%.\(digits)f", value))
}

extension String {
    var trimmed: String { trimmingCharacters(in: .whitespacesAndNewlines) }

    func replacingAll(_ target: String, with replacement: String) -> String {
        replacingOccurrences(of: target, with: replacement)
    }
}

func stripXmlInvalid(_ value: String) -> String {
    var out = String.UnicodeScalarView()
    for scalar in value.unicodeScalars {
        let v = scalar.value
        if (v <= 0x08) || v == 0x0B || v == 0x0C || (v >= 0x0E && v <= 0x1F) || v == 0xFFFE || v == 0xFFFF {
            continue
        }
        out.append(scalar)
    }
    return String(out)
}

func escapeXml(_ value: String) -> String {
    var out = String()
    out.reserveCapacity(value.count)
    for scalar in value.unicodeScalars {
        let v = scalar.value
        if (v <= 0x08) || v == 0x0B || v == 0x0C || (v >= 0x0E && v <= 0x1F) || v == 0xFFFE || v == 0xFFFF {
            continue
        }
        switch scalar {
        case "&": out += "&amp;"
        case "<": out += "&lt;"
        case ">": out += "&gt;"
        case "\"": out += "&quot;"
        case "'": out += "&#39;"
        default: out.unicodeScalars.append(scalar)
        }
    }
    return out
}

func sanitizeIdPrefix(_ raw: String) -> String {
    var out = String()
    for scalar in raw.unicodeScalars {
        let ascii = scalar.value; guard ascii <= 127 else { continue }
        let isDigit = ascii >= 48 && ascii <= 57
        let isUpper = ascii >= 65 && ascii <= 90
        let isLower = ascii >= 97 && ascii <= 122
        if isDigit || isUpper || isLower || ascii == 95 || ascii == 45 {
            out.unicodeScalars.append(scalar)
        }
    }
    return out
}

/// Percent-encodes like JS `encodeURIComponent`.
func encodeURIComponent(_ input: String) -> String {
    let unreserved = Set("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_.!~*'()".utf8)
    var out = String()
    let hex = Array("0123456789ABCDEF")
    for byte in input.utf8 {
        if unreserved.contains(byte) {
            out.unicodeScalars.append(UnicodeScalar(byte))
        } else {
            out += "%"
            out.append(hex[Int(byte >> 4)])
            out.append(hex[Int(byte & 0x0F)])
        }
    }
    return out
}
