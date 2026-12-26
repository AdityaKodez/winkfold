import XCTest
@testable import Winkfold

final class HashAndPaletteTests: XCTestCase {
    func testHashSeedVectors() {
        XCTAssertEqual(hashSeed(""), 2166136261)
        XCTAssertEqual(hashSeed("a"), 3826002220)
        XCTAssertEqual(hashSeed("Ada"), 2596513115)
        XCTAssertEqual(hashSeed("Winkfold"), 1246817621)
        XCTAssertEqual(hashSeed("Ada 🚀 Lovelace"), 3248618455)
    }

    func testPalettesMatchSource() {
        XCTAssertEqual(Winkfold.palettes.count, 9)
        XCTAssertEqual(Winkfold.palettes["sunny"], ["#F2B562", "#EE774D", "#F4D35E", "#F7A072", "#E88D67", "#E6B89C"])
        XCTAssertEqual(Winkfold.palettes["boring"], ["#92A1C6", "#146A7C", "#F0AB3D", "#C271B4", "#C20D90"])
    }

    func testNormalizeColor() {
        XCTAssertEqual(normalizeColor("#abc"), "#AABBCC")
        XCTAssertEqual(normalizeColor("#aabbcc"), "#AABBCC")
        XCTAssertEqual(normalizeColor("#AABBCC"), "#AABBCC")
        XCTAssertEqual(normalizeColor("#12345678"), "#12345678")
        XCTAssertEqual(normalizeColor(" red "), "red")
        XCTAssertEqual(normalizeColor("bogus!"), "bogus!")
    }

    func testContrastHelpers() {
        XCTAssertEqual(pickContrastInk("#000000"), "#FAF9F5")
        XCTAssertEqual(pickContrastInk("#FFFFFF"), "#22204F")
        XCTAssertEqual(tintColor("#000000", whiteRatio: 0.82), "#D1D1D1")
        XCTAssertEqual(tintColor("red"), "color-mix(in srgb, red 18%, #ffffff)")
        XCTAssertEqual(pickStampInk("#334155"), "#FAFAFA")
        XCTAssertEqual(silhouetteInk("#FA8815"), "#A0570D")
        XCTAssertEqual(silhouetteInk("not-a-color"), "#27233D")
        XCTAssertEqual(silhouetteRim("#FA8815"), "#D45113")
        XCTAssertEqual(silhouetteRim("not-a-color"), nil)
        XCTAssertEqual(sanitizeCssColor("javascript:alert(1)"), nil)
        XCTAssertEqual(sanitizeCssColor("rgb(1, 2, 3)"), "rgb(1, 2, 3)")
    }

    func testSolveStampHalftoneWorkedChecks() {
        let dark = solveStampHalftone("#334155")
        XCTAssertEqual(dark.shadeFill, "#FFFFFF")
        XCTAssertEqual(dark.peakAlpha, [0.03, 0.05, 0.071])

        let light = solveStampHalftone("#F7A072")
        XCTAssertEqual(light.shadeFill, "#100E18")
        XCTAssertEqual(light.peakAlpha, [0.079, 0.127, 0.18])

        let invalid = solveStampHalftone("nope")
        XCTAssertEqual(invalid.shadeFill, "#100E18")
        XCTAssertEqual(invalid.peakAlpha, [0.08, 0.14, 0.22])
    }

    func testCatalogAndDefaultPool() {
        XCTAssertEqual(Winkfold.catalog.count, 183)
        XCTAssertEqual(Winkfold.catalog.first?.id, "doodles/side-eye")
        XCTAssertEqual(Winkfold.catalog.last?.id, "planets/ember")
        let resolved = Winkfold.resolve()
        XCTAssertEqual(resolved.id, "blocks/tall-deadpan")
        XCTAssertEqual(resolved.seed, "Winkfold")
    }

    func testDataUri() {
        let uri = Winkfold.renderDataURI(AvatarOptions(name: "Ada", size: 16))
        XCTAssertTrue(uri.hasPrefix("data:image/svg+xml;utf8,%3Csvg"))
        XCTAssertFalse(uri.contains(" "))
    }
}
