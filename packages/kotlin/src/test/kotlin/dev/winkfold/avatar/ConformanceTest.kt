package dev.winkfold.avatar

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotNull
import kotlin.test.assertTrue

private fun loadGoldens(): Map<*, *> {
    val text = ConformanceTest::class.java.getResourceAsStream("/goldens.json")!!.bufferedReader(Charsets.UTF_8).readText()
    return Json.parse(text) as Map<*, *>
}

private fun titleFrom(raw: Any?): AvatarTitle = when (raw) {
    null -> AvatarTitle.None
    true -> AvatarTitle.FromName
    is String -> AvatarTitle.Text(raw)
    else -> error("Unsupported title value: $raw")
}

private fun sizeFrom(raw: Any?): SvgSize? = when (raw) {
    null -> null
    is Number -> SvgSize.Numeric(raw.toDouble())
    is String -> SvgSize.Text(raw)
    else -> error("Unsupported size value: $raw")
}

private fun optionsFrom(input: Map<*, *>): AvatarOptions {
    val colors = when (val raw = input["colors"]) {
        null -> null
        is String -> AvatarColors.Palette(raw)
        is List<*> -> AvatarColors.Custom(raw.map { it as String })
        else -> error("Unsupported colors value: $raw")
    }
    return AvatarOptions(
        name = input["name"] as String?,
        variant = input["variant"] as String?,
        avatar = input["avatar"] as String?,
        colors = colors,
        shape = AvatarShape.fromWire(input["shape"] as String?),
        square = input["square"] as Boolean?,
        size = sizeFrom(input["size"]),
        background = input["background"] as String?,
        title = titleFrom(input["title"]),
        idPrefix = input["idPrefix"] as String?,
    )
}

class ConformanceTest {
    private val goldens = loadGoldens()

    @Test
    fun hashSeedMatchesNormativeVectors() {
        assertEquals(2166136261L, hashSeed(""))
        assertEquals(3826002220L, hashSeed("a"))
        assertEquals(2596513115L, hashSeed("Ada"))
        assertEquals(1246817621L, hashSeed("Winkfold"))
        assertEquals(3248618455L, hashSeed("Ada \uD83D\uDE80 Lovelace"))
    }

    @Test
    fun tierAAllGoldenVectors() {
        val vectors = goldens["vectors"] as List<*>
        assertEquals(27, vectors.size)
        for (raw in vectors) {
            val vector = raw as Map<*, *>
            val key = vector["key"] as String
            val input = vector["input"] as Map<*, *>
            val expected = vector["expected"] as Map<*, *>
            val resolved = resolveAvatar(optionsFrom(input))

            assertEquals((expected["seed"] as String), resolved.seed, "$key seed")
            assertEquals((expected["seedHash"] as Number).toLong(), resolved.seedHash, "$key seedHash")
            assertEquals(expected["seedHashHex"], hex(resolved.seedHash), "$key seedHashHex")
            assertEquals(expected["pack"], resolved.pack, "$key pack")
            assertEquals(expected["avatarId"], resolved.id, "$key avatarId")
            assertEquals(expected["slug"], resolved.slug, "$key slug")
            assertEquals(expected["name"], resolved.name, "$key name")
            assertEquals((expected["catalogIndex"] as Number).toInt(), resolved.catalogIndex, "$key catalogIndex")
            assertEquals(expected["shape"], resolved.shape.wire, "$key shape")
            assertEquals(expected["viewBox"], resolved.viewBox, "$key viewBox")
            assertEquals(expected["color"], resolved.color, "$key color")
            assertEquals(expected["inkColor"], resolved.inkColor, "$key inkColor")
            assertEquals(expected["backdropColor"], resolved.backdropColor, "$key backdropColor")
            assertEquals((expected["frameHash"] as Number).toLong(), resolved.frameHash, "$key frameHash")
            assertEquals(expected["frameHashHex"], hex(resolved.frameHash), "$key frameHashHex")
            assertEquals(expected["idPrefix"], resolved.idPrefix, "$key idPrefix")
            assertEquals(expected["assetPath"], resolved.assetPath, "$key assetPath")
            assertEquals(expected["stillAssetPath"], resolved.stillAssetPath, "$key stillAssetPath")
        }
    }

    @Test
    fun tierBAllGoldenSvgsByteIdentical() {
        val vectors = goldens["vectors"] as List<*>
        for (raw in vectors) {
            val vector = raw as Map<*, *>
            val key = vector["key"] as String
            val input = vector["input"] as Map<*, *>
            val expected = vector["expected"] as Map<*, *>
            val options = optionsFrom(input).copy(
                motion = AvatarMotion.OFF,
                embedStyles = false,
                size = sizeFrom(input["size"]) ?: SvgSize.of(64),
            )
            assertEquals(expected["svg"] as String, renderSvg(options), "$key svg")
        }
    }

    @Test
    fun fullDefaultSvgWithEmbeddedStylesMatches() {
        val full = goldens["fullDefaultSvg"] as Map<*, *>
        val input = full["input"] as Map<*, *>
        val resolved = resolveAvatar(AvatarOptions(name = input["name"] as String?, variant = input["variant"] as String?))
        assertEquals(full["avatarId"], resolved.id)
        assertEquals(full["color"], resolved.color)
        val options = AvatarOptions(
            name = input["name"] as String?,
            variant = input["variant"] as String?,
            size = SvgSize.Numeric((input["size"] as Number).toDouble()),
        )
        assertEquals(full["svg"] as String, renderSvg(options))
    }

    @Test
    fun colorHelpersMatchSpecExamples() {
        assertEquals("#AABBCC", normalizeColor("#abc"))
        assertEquals("#AABBCC", normalizeColor("#aabbcc"))
        assertEquals("#AABBCC", normalizeColor("#AABBCC"))
        assertEquals("#12345678", normalizeColor("#12345678"))
        assertEquals("red", normalizeColor("red"))
        assertEquals(null, sanitizeCssColor("javascript:alert(1)"))
        assertEquals("#AABBCC", sanitizeCssColor("#abc"))

        val slate = solveStampHalftone("#334155")
        assertEquals("#FFFFFF", slate.shadeFill)
        assertEquals(listOf(0.03, 0.05, 0.071), slate.peakAlpha)
        val apricot = solveStampHalftone("#F7A072")
        assertEquals("#100E18", apricot.shadeFill)
        assertEquals(listOf(0.079, 0.127, 0.18), apricot.peakAlpha)

        assertEquals("#FAF9F5", pickContrastInk("#000000"))
        assertEquals("#22204F", pickContrastInk("#FFFFFF"))
        assertEquals("#FAFAFA", pickStampInk("#101010"))
    }

    @Test
    fun dataUriMatchesJsEncodeUriComponent() {
        val svg = renderSvg(AvatarOptions(name = "Ada", size = SvgSize.of(32), motion = AvatarMotion.OFF, embedStyles = false))
        val uri = renderDataUri(AvatarOptions(name = "Ada", size = SvgSize.of(32), motion = AvatarMotion.OFF, embedStyles = false))
        assertTrue(uri.startsWith("data:image/svg+xml;utf8,"))
        assertTrue(svg.contains("<svg"))
        // JS encodeURIComponent leaves these unescaped; spaces and markup are percent-encoded.
        assertTrue(uri.contains("%20"))
        assertTrue(uri.contains("%3C"))
        assertTrue(uri.contains("%3E"))
        assertTrue(uri.contains("%22"))
        assertTrue(!uri.contains(" "))
        assertNotNull(Winkfold.catalog.firstOrNull { it.id == "blocks/bright-eyed" })
        assertEquals(183, Winkfold.catalog.size)
    }

    private fun hex(value: Long): String = "0x" + value.toString(16).padStart(8, '0')
}
