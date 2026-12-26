import XCTest
@testable import Winkfold

final class GoldenTests: XCTestCase {
    private func loadGoldens() throws -> [String: Any] {
        guard let url = Bundle.module.url(forResource: "goldens", withExtension: "json") else {
            throw XCTSkip("goldens.json resource not found")
        }
        let data = try Data(contentsOf: url)
        guard let root = try JSONSerialization.jsonObject(with: data) as? [String: Any] else {
            throw XCTSkip("goldens.json is not an object")
        }
        return root
    }

    private func options(from input: [String: Any]) -> AvatarOptions {
        var options = AvatarOptions()
        if let name = input["name"] as? String { options.name = name }
        if let variant = input["variant"] as? String { options.variant = AvatarVariant(rawValue: variant) }
        if let avatar = input["avatar"] as? String { options.avatar = avatar }
        if let colors = input["colors"] {
            if let name = colors as? String {
                options.colors = .name(name)
            } else if let list = colors as? [Any] {
                options.colors = .colors(list.compactMap { $0 as? String })
            }
        }
        if let shape = input["shape"] as? String { options.shape = AvatarShape(rawValue: shape) }
        if let square = input["square"] as? Bool { options.square = square }
        if let background = input["background"] as? String { options.background = background }
        if let size = input["size"] {
            if let text = size as? String {
                options.size = .string(text)
            } else if let number = size as? NSNumber {
                options.size = .number(number.doubleValue)
            }
        }
        if let title = input["title"] {
            if let text = title as? String {
                options.title = .text(text)
            } else if let flag = title as? Bool {
                options.title = .flag(flag)
            }
        }
        if let idPrefix = input["idPrefix"] as? String { options.idPrefix = idPrefix }
        return options
    }

    func testGoldenVectorsTierAAndB() throws {
        let goldens = try loadGoldens()
        let vectors = try XCTUnwrap(goldens["vectors"] as? [[String: Any]])
        XCTAssertEqual(vectors.count, 27)

        for vector in vectors {
            let key = vector["key"] as? String ?? "?"
            let input = try XCTUnwrap(vector["input"] as? [String: Any], "input for \(key)")
            let expected = try XCTUnwrap(vector["expected"] as? [String: Any], "expected for \(key)")
            let opts = options(from: input)
            let resolved = Winkfold.resolve(opts)

            XCTAssertEqual(resolved.seed, expected["seed"] as? String, "\(key) seed")
            XCTAssertEqual(UInt32(hashSeed(resolved.seed)), UInt32((expected["seedHash"] as! NSNumber).uint32Value), "\(key) seedHash")
            XCTAssertEqual(resolved.pack, expected["pack"] as? String, "\(key) pack")
            XCTAssertEqual(resolved.id, expected["avatarId"] as? String, "\(key) avatarId")
            XCTAssertEqual(resolved.slug, expected["slug"] as? String, "\(key) slug")
            XCTAssertEqual(resolved.name, expected["name"] as? String, "\(key) name")
            let expectedIndex = (expected["catalogIndex"] as! NSNumber).intValue
            XCTAssertEqual(Winkfold.catalog.firstIndex(where: { $0.id == resolved.id }), expectedIndex, "\(key) catalogIndex")
            XCTAssertEqual(resolved.shape.rawValue, expected["shape"] as? String, "\(key) shape")
            XCTAssertEqual(resolved.viewBox, expected["viewBox"] as? String, "\(key) viewBox")
            XCTAssertEqual(resolved.color, expected["color"] as? String, "\(key) color")
            XCTAssertEqual(resolved.inkColor, expected["inkColor"] as? String, "\(key) inkColor")
            XCTAssertEqual(resolved.backdropColor, expected["backdropColor"] as? String, "\(key) backdropColor")
            XCTAssertEqual(resolved.frameHash, UInt32((expected["frameHash"] as! NSNumber).uint32Value), "\(key) frameHash")
            XCTAssertEqual(resolved.idPrefix, expected["idPrefix"] as? String, "\(key) idPrefix")
            XCTAssertEqual(resolved.assetPath, expected["assetPath"] as? String, "\(key) assetPath")
            XCTAssertEqual(resolved.stillAssetPath, expected["stillAssetPath"] as? String, "\(key) stillAssetPath")

            var renderOptions = opts
            renderOptions.motion = .off
            renderOptions.embedStyles = false
            if renderOptions.size == nil { renderOptions.size = .number(64) }
            let svg = Winkfold.renderSVG(renderOptions)
            XCTAssertEqual(svg, expected["svg"] as? String, "\(key) svg")
        }
    }

    func testFullDefaultSvg() throws {
        let goldens = try loadGoldens()
        let full = try XCTUnwrap(goldens["fullDefaultSvg"] as? [String: Any])
        let input = try XCTUnwrap(full["input"] as? [String: Any])
        let opts = options(from: input)
        let resolved = Winkfold.resolve(opts)
        XCTAssertEqual(resolved.id, full["avatarId"] as? String)
        XCTAssertEqual(resolved.color, full["color"] as? String)
        XCTAssertEqual(Winkfold.renderSVG(opts), full["svg"] as? String)
    }
}
