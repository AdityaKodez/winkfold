import Foundation

func squirclePathD(_ x: Double, _ y: Double, _ w: Double, _ h: Double) -> String {
    let rx = w / 2
    let ry = h / 2
    let cx = x + rx
    let cy = y + ry
    func sqR(_ n: Double) -> String { fixed(n, 1) }
    func p(_ u: Double, _ v: Double, _ c: Int, _ s: Int) -> String {
        let px = cx + (u * Double(c) - v * Double(s)) * rx
        let py = cy + (u * Double(s) + v * Double(c)) * ry
        return "\(sqR(px)) \(sqR(py))"
    }
    var d = "M\(sqR(cx)) \(sqR(y))"
    for i in 0..<4 {
        let c = ((i + 1) & 1) * (1 - i)
        let s = (i & 1) * (2 - i)
        d += "C\(p(0.438, -1, c, s)) \(p(0.682, -1, c, s)) \(p(0.841, -0.841, c, s))"
        d += "C\(p(1, -0.682, c, s)) \(p(1, -0.438, c, s)) \(p(1, 0, c, s))"
    }
    return d + "Z"
}

func squirclePathEl(_ x: Double, _ y: Double, _ w: Double, _ h: Double, fill: String? = nil) -> String {
    let f = (fill != nil && fill != "") ? " fill=\"\(fill!)\"" : ""
    return "<path d=\"\(squirclePathD(x, y, w, h))\"\(f)/>"
}

private func buildStampAutoPath(_ isSmall: Bool) -> String {
    let minV = 4.0, maxV = 124.0
    let ch = isSmall ? 4.0 : 3.0
    let r = isSmall ? 7.2 : 6.0
    let topX: [Double] = isSmall ? [32, 64, 96] : [28, 52, 76, 100]
    let sideY: [Double] = isSmall ? [44, 84] : [40, 64, 88]
    func r1(_ n: Double) -> String { fixed(n, 1) }
    var d = "M\(jsNumber(minV + ch)) \(jsNumber(minV))"
    for cx in topX {
        d += "L\(r1(cx - r)) \(jsNumber(minV))A\(jsNumber(r)) \(jsNumber(r)) 0 0 0 \(r1(cx + r)) \(jsNumber(minV))"
    }
    d += "L\(jsNumber(maxV - ch)) \(jsNumber(minV))L\(jsNumber(maxV)) \(jsNumber(minV + ch))"
    for cy in sideY {
        d += "L\(jsNumber(maxV)) \(r1(cy - r))A\(jsNumber(r)) \(jsNumber(r)) 0 0 0 \(jsNumber(maxV)) \(r1(cy + r))"
    }
    d += "L\(jsNumber(maxV)) \(jsNumber(maxV - ch))L\(jsNumber(maxV - ch)) \(jsNumber(maxV))"
    for cx in topX.reversed() {
        d += "L\(r1(cx + r)) \(jsNumber(maxV))A\(jsNumber(r)) \(jsNumber(r)) 0 0 0 \(r1(cx - r)) \(jsNumber(maxV))"
    }
    d += "L\(jsNumber(minV + ch)) \(jsNumber(maxV))L\(jsNumber(minV)) \(jsNumber(maxV - ch))"
    for cy in sideY.reversed() {
        d += "L\(jsNumber(minV)) \(r1(cy + r))A\(jsNumber(r)) \(jsNumber(r)) 0 0 0 \(jsNumber(minV)) \(r1(cy - r))"
    }
    return d + "L\(jsNumber(minV)) \(jsNumber(minV + ch))Z"
}

private func buildStampCirclePath(_ isSmall: Bool) -> String {
    let cx = 64.0, cy = 64.0, R = 64.0
    let rx = isSmall ? 7.8 : 6.4
    let ry = isSmall ? 10.2 : 6.8
    let dTheta = 2 * asin(rx / (2 * R))
    func pt(_ ang: Double) -> String {
        "\(fixed(cx + R * cos(ang), 1)) \(fixed(cy + R * sin(ang), 1))"
    }
    let angles = [66.0, 90.0, 114.0].map { ($0 * Double.pi) / 180 }
    var d = "M64 0"
    for a in angles {
        d += "A64 64 0 0 1 \(pt(a - dTheta))A\(jsNumber(rx)) \(jsNumber(ry)) 0 0 0 \(pt(a + dTheta))"
    }
    return d + "A64 64 0 0 1 64 0Z"
}

private func buildStampBoxPath(_ isSmall: Bool) -> String {
    let bxr = isSmall ? 7.8 : 6.4
    let byr = isSmall ? 10.2 : 6.8
    var d = "M0 0H128V128"
    for bx in [88.0, 64.0, 40.0] {
        d += "L\(fixed(bx + bxr, 1)) 128A\(jsNumber(bxr)) \(jsNumber(byr)) 0 0 0 \(fixed(bx - bxr, 1)) 128"
    }
    return d + "H0V0Z"
}

private func buildStampSquirclePath(_ small: Bool) -> String {
    let w = small ? 7.8 : 6.4
    let h = small ? 10.2 : 6.8
    func bite(_ x: Double, _ y1: String, _ y2: String) -> String {
        "\(jsNumber(x + w)) \(y1)A\(jsNumber(w)) \(jsNumber(h)) 0 0 0 \(jsNumber(x - w)) \(y2)"
    }
    let o = squirclePathD(0, 0, 128, 128)
    let oChars = Array(o)
    let right = small ? "C112.4 123.3 105.4 125.8 " : "C112.1 123.5 104.7 126 "
    let left = small ? "C22.6 125.8 15.6 123.3 10.2 117.8" : "C23.3 126 15.9 123.5 10.2 117.8"
    return String(oChars[0..<81])
        + right
        + bite(88, small ? "127" : "127.2", "127.9")
        + "L" + bite(64, "128", "128")
        + "L" + bite(40, "127.9", small ? "127" : "127.2")
        + left
        + String(oChars[132...])
}

let stampPaths: [String: String] = [
    "auto": buildStampAutoPath(false),
    "auto24": buildStampAutoPath(true),
    "circle": buildStampCirclePath(false),
    "circle24": buildStampCirclePath(true),
    "squircle": buildStampSquirclePath(false),
    "squircle24": buildStampSquirclePath(true),
    "square": buildStampBoxPath(false),
    "square24": buildStampBoxPath(true),
]

private func stampRow(_ alpha: Double, _ y: Double, _ r: Double, _ xs: [Double]) -> String {
    if alpha <= 0 { return "" }
    var d = ""
    for x in xs {
        d += "M\(jsNumber(x - r)) \(jsNumber(y))a\(jsNumber(r)) \(jsNumber(r)) 0 1 0 \(jsNumber(2 * r)) 0a\(jsNumber(r)) \(jsNumber(r)) 0 1 0 \(jsNumber(-2 * r)) 0"
    }
    return "<path d=\"\(d)\" opacity=\"\(jsNumber(alpha))\"/>"
}

func buildStampHalftone(color: String, shape: AvatarShape) -> String {
    let solved = solveStampHalftone(color)
    let peakAlpha = solved.peakAlpha
    let circle = shape == .circle
    let rows = stampRow(peakAlpha[0], 94, 1.5, [94, 104])
        + stampRow(peakAlpha[1], 102, 2, circle ? [79, 89, 99] : [79, 89, 99, 109])
        + stampRow(peakAlpha[2], 110, 2.5, shape == .auto ? [74, 84, 94, 104] : circle ? [94] : [94, 104])
    return rows.isEmpty ? "" : "<g data-part=\"halftone\" fill=\"\(solved.shadeFill)\" opacity=\"0.6\">\(rows)</g>"
}
