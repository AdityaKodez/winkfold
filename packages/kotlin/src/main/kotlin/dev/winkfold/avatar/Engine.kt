package dev.winkfold.avatar

import kotlin.math.asin
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.sin

private const val FNV_OFFSET_BASIS = 2166136261L
private const val FNV_PRIME = 16777619L
private const val MASK32 = 0xFFFFFFFFL

private val XML_INVALID_RE = Regex("[\\u0000-\\u0008\\u000B\\u000C\\u000E-\\u001F\\uFFFE\\uFFFF]")
private val ID_UNSAFE_RE = Regex("[^a-zA-Z0-9_-]")
private val TOKEN_RE = Regex("__(BLOB|BG|SKIN|INK|RX|CLIP|CLIP_SHAPE|ART_ID|FRAMED_FILL|HALFTONE|CONTOUR|RIM|TINT)__")
private val BLOOM_STOP_RE = Regex("stop-color=\"(#[0-9a-f]{6})\"(?: stop-opacity=\"([0-9.]+)\")?", RegexOption.IGNORE_CASE)
private val HEADWEAR_RE = Regex("<g data-layer=\"headwear\">[\\s\\S]*?</g>")
private val HAIR_RE = Regex("<g data-layer=\"hair\">[\\s\\S]*?</g>")

fun hashSeed(input: String): Long = hashPart(input, FNV_OFFSET_BASIS)

private fun hashPart(input: String, initial: Long): Long {
    var hash = initial and MASK32
    for (ch in input) {
        hash = hash xor ch.code.toLong()
        hash = (hash * FNV_PRIME) and MASK32
    }
    return hash
}

private fun hashField(hash: Long, field: String): Long =
    hashPart(field, ((hash xor 58L) * FNV_PRIME) and MASK32)

private fun frameHash(id: String, seed: String, shape: AvatarShape, color: String): Long {
    val face = hashField(hashSeed(id), seed)
    return hashField(hashField(face, shape.wire), color)
}

fun resolveShape(shape: AvatarShape?, square: Boolean?): AvatarShape =
    shape ?: when (square) {
        true -> AvatarShape.SQUARE
        false -> AvatarShape.CIRCLE
        null -> AvatarShape.AUTO
    }

fun stripXmlInvalid(value: String): String = XML_INVALID_RE.replace(value, "")

fun escapeXml(value: String): String {
    val out = StringBuilder(value.length)
    for (ch in value) {
        when (ch) {
            '&' -> out.append("&amp;")
            '<' -> out.append("&lt;")
            '>' -> out.append("&gt;")
            '"' -> out.append("&quot;")
            '\'' -> out.append("&#39;")
            in '\u0000'..'\u0008', '\u000B', '\u000C', in '\u000E'..'\u001F', '\uFFFE', '\uFFFF' -> {}
            else -> out.append(ch)
        }
    }
    return out.toString()
}

private val poolIndexCache = HashMap<List<CompiledAvatar>, PoolIndex>()

private class PoolIndex(val byId: Map<String, CompiledAvatar>, val byVariant: Map<String, List<CompiledAvatar>>, val defaults: List<CompiledAvatar>) {
    fun variantPool(variant: String?): List<CompiledAvatar> {
        if (variant == null) return defaults
        if (variant == "all") return defaults
        return byVariant[variant] ?: defaults
    }
}

private fun isDefaultPack(pack: String): Boolean = pack == "doodles" || pack == "blocks" || pack == "profiles"

private fun getPoolIndex(pool: List<CompiledAvatar>): PoolIndex {
    poolIndexCache[pool]?.let { return it }
    val byId = LinkedHashMap<String, CompiledAvatar>()
    val buckets = LinkedHashMap<String, MutableList<CompiledAvatar>>()
    val defaults = ArrayList<CompiledAvatar>()
    for (entry in pool) {
        val slug = entry.slug.lowercase()
        byId[entry.id.lowercase()] = entry
        if (!byId.containsKey(slug)) byId[slug] = entry
        buckets.getOrPut(entry.pack) { ArrayList() }.add(entry)
        if (isDefaultPack(entry.pack)) defaults.add(entry)
    }
    val index = PoolIndex(byId, buckets, defaults)
    poolIndexCache[pool] = index
    return index
}

fun resolveAvatar(options: AvatarOptions = AvatarOptions()): ResolvedAvatar {
    val pool = CompiledArt.all
    check(pool.isNotEmpty()) { "Winkfold avatar pool is empty." }
    val index = getPoolIndex(pool)
    val rawName = options.name?.trim()
    val seed = if (rawName.isNullOrEmpty()) "Winkfold" else rawName
    val shape = resolveShape(options.shape, options.square)

    var item: CompiledAvatar? = null
    val requested = options.avatar
    if (!requested.isNullOrEmpty()) {
        item = index.byId[requested.trim().lowercase()]
    }
    if (item == null) {
        val list = index.variantPool(options.variant)
        item = list[(hashSeed(seed) % list.size).toInt()]
    }

    val palette = resolvePalette(options.colors)
    val paletteColor = palette?.let {
        sanitizeCssColor(it[(hashSeed("$seed::wf-color") % it.size).toInt()])
    }
    val backdropColor = sanitizeCssColor(options.background)
    val planet = item.pack == "planets"

    var color = paletteColor ?: item.defaultBg
    var inkColor: String? = if (planet) paletteColor else item.defaultInk
    if (item.framedBody != null) {
        if (paletteColor != null) inkColor = silhouetteInk(color)
        if (shape != AvatarShape.AUTO && backdropColor != null) inkColor = backdropColor
    } else if (item.pack == "doodles") {
        inkColor = if (paletteColor != null) pickContrastInk(paletteColor, item.defaultInk ?: "#22204F") else (item.defaultInk ?: "#22204F")
    } else if (item.pack == "blots") {
        color = backdropColor ?: color
        inkColor = pickContrastInk(color, "#000000", "#FFFFFF")
    } else if (item.pack == "profiles" && paletteColor != null) {
        val lum = relativeLuminance(paletteColor)
        color = if (lum != null && lum < 0.16) tintColor(paletteColor, 0.42) else paletteColor
    } else if (item.pack == "bloom") {
        inkColor = if (paletteColor != null) pickContrastInk(paletteColor, item.defaultInk ?: "#22204F") else null
    } else if (item.pack == "stamps") {
        inkColor = pickStampInk(color)
    } else if (item.pack == "pixels") {
        inkColor = if (paletteColor != null) pickContrastInk(paletteColor, item.defaultInk ?: "#221E28") else (item.defaultInk ?: "#221E28")
    }

    val viewBox = when {
        shape == AvatarShape.AUTO -> item.viewBox
        item.pack == "profiles" -> "8 8 104 104"
        item.pack == "bloom" -> "10 10 108 108"
        else -> item.viewBox
    }

    val seedHash = hashSeed(seed)
    val frameHash = frameHash(item.id, seed, shape, color)
    val baseToken = if (!options.idPrefix.isNullOrEmpty()) {
        ID_UNSAFE_RE.replace(options.idPrefix, "")
    } else {
        "wf-" + frameHash.toString(36)
    }
    val catalogIndex = pool.indexOfFirst { it.id == item.id }

    return ResolvedAvatar(
        id = item.id,
        slug = item.slug,
        pack = item.pack,
        name = item.name,
        seed = seed,
        seedHash = seedHash,
        shape = shape,
        viewBox = viewBox,
        color = color,
        inkColor = inkColor,
        backdropColor = backdropColor,
        frameHash = frameHash,
        idPrefix = baseToken,
        catalogIndex = catalogIndex,
        assetPath = "packages/avatars/assets/${item.pack}/animated/${item.slug}.svg",
        stillAssetPath = "packages/avatars/assets/${item.pack}/still/${item.slug}.svg",
    )
}

private const val POP_KEYFRAME_BLOCKS = "@keyframes wf-avatar-pop{0%{transform:scale(1)}35%{transform:scale(1.06,.94)}70%{transform:scale(.98,1.03)}100%{transform:scale(1)}}"
private const val POP_KEYFRAME_FACE = "@keyframes wf-avatar-pop{0%{transform:scale(1)}35%{transform:scale(1.07,.93)}70%{transform:scale(.97,1.03)}100%{transform:scale(1)}}"
private const val STAMP_PRESS_KEYFRAMES =
    "@keyframes wf-st-press-open{0%,49%{opacity:0}50%,100%{opacity:1}}" +
        "@keyframes wf-st-press-closed{0%,49%{opacity:1}50%,100%{opacity:0}}" +
        "@keyframes wf-st-press-mouth{0%,20%{transform:translateY(0)}21%,57%{transform:translateY(4px)}58%,100%{transform:translateY(0)}}" +
        "@keyframes wf-st-press-ink{0%{opacity:.6}22%{opacity:.9}50%{opacity:1}78%{opacity:.78}100%{opacity:.6}}"

private fun stampsInteractiveCss(sel: String): String =
    "${sel}[data-wf-interactive=\"true\"] [data-part=\"gaze\"]{transform:translate(var(--wf-gx,0px),var(--wf-gy,0px));transition:transform 85ms steps(2,end)}" +
        "@media (prefers-reduced-motion:no-preference){" +
        "${sel}[data-wf-interactive=\"true\"]:is(:hover,:focus-visible) [data-part=\"hover-lift\"]{transform:translateY(-2px);transition:transform 100ms steps(1,end)}" +
        "${sel}[data-wf-interactive=\"true\"][data-wf-pop=\"true\"] [data-part=\"press-eyes\"]{animation:wf-st-press-open 280ms steps(1,end) both}" +
        "${sel}[data-wf-interactive=\"true\"][data-wf-pop=\"true\"] [data-part=\"press-lids\"]{animation:wf-st-press-closed 280ms steps(1,end) both}" +
        "${sel}[data-wf-interactive=\"true\"][data-wf-pop=\"true\"] [data-part=\"press-mouth\"]{animation:wf-st-press-mouth 280ms steps(1,end) both}" +
        "${sel}[data-wf-interactive=\"true\"][data-wf-pop=\"true\"] [data-part=\"halftone\"]{animation:wf-st-press-ink 280ms linear both}}"

private fun blocksInteractiveCss(sel: String): String =
    "${sel}[data-wf-interactive=\"true\"] .pupil-track{transform:translate(var(--wf-eye-x,0px),var(--wf-eye-y,0px));transition:transform 160ms cubic-bezier(.23,1,.32,1)}" +
        "${sel}[data-wf-interactive=\"true\"][data-wf-tracking=\"true\"] .pupil-track{transition:transform 45ms linear}" +
        "${sel}[data-wf-interactive=\"true\"][data-wf-tracking=\"true\"] .pupil-track>*{animation-play-state:paused!important}" +
        "${sel}[data-wf-interactive=\"true\"][data-wf-pop=\"true\"]{animation:wf-avatar-pop 280ms cubic-bezier(.23,1,.32,1)}"

private fun faceInteractiveCss(sel: String, tilt: Boolean = false): String {
    val active = "${sel}[data-wf-interactive=\"true\"]" + if (tilt) ":not([data-wf-motion=\"off\"])" else ""
    val rules =
        "$active [data-part=\"face\"]{transform-box:fill-box;transform-origin:center;transform:translate(var(--wf-shift-x,0px),var(--wf-shift-y,0px)) rotate(var(--wf-tilt,0deg));transition:transform 180ms cubic-bezier(.23,1,.32,1)}" +
            "${active}[data-wf-tracking=\"true\"] [data-part=\"face\"]{transition:transform 55ms linear}" +
            "${active}[data-wf-pop=\"true\"]{animation:wf-avatar-pop 280ms cubic-bezier(.23,1,.32,1)}"
    return if (tilt) "@media (prefers-reduced-motion:no-preference){$rules}" else rules
}

private fun usesTilt(pack: String): Boolean = pack == "pixels" || pack == "blots" || pack == "bauhaus"

private fun packBaseRules(pack: String): String {
    val centeredParts = "{R} [data-part]{transform-box:fill-box;transform-origin:center}"
    return when (pack) {
        "doodles" -> "{R} [data-part]{transform-box:fill-box}"
        "bloom" -> "{R} [data-part]{transform-box:fill-box}"
        "stamps" -> "{R} [data-part]{transform-box:fill-box}"
        "blots" -> centeredParts
        "pixels" -> centeredParts
        "bauhaus" -> centeredParts
        "planets" -> ""
        "blocks" -> "{R} .m-el{transform-box:fill-box;transform-origin:center}"
        "profiles" -> CompiledArt.profilesBaseRules
        else -> ""
    }
}

private fun buildAvatarCss(
    item: CompiledAvatar,
    motion: AvatarMotion,
    interactive: Boolean,
    reaction: ProfileReaction?,
    profileReactionCss: String?,
): String {
    val hasReaction = reaction != null
    val hasProfileCss = !profileReactionCss.isNullOrEmpty()
    val rootSel = "[data-wf-id=\"${item.id}\"]"
    val parts = ArrayList<String>()

    if (motion != AvatarMotion.OFF || interactive || hasReaction) {
        parts.add(":where(svg$rootSel):focus{outline:none}")
        val base = packBaseRules(item.pack) + (item.baseRules ?: "")
        if (base.isNotEmpty()) parts.add(base.replace("{R}", rootSel))
    }

    if (motion == AvatarMotion.ALWAYS || motion == AvatarMotion.AUTO || motion == AvatarMotion.HOVER) {
        val hover = if (motion == AvatarMotion.HOVER) ":is(:hover,:focus-visible,[data-wf-active=\"true\"])" else ""
        val rules = item.animRules.replace("{S}", "$rootSel[data-wf-motion=\"${motion.wire}\"]$hover") + item.keyframes
        parts.add(if (motion == AvatarMotion.ALWAYS) rules else "@media (prefers-reduced-motion:no-preference){$rules}")
    }

    if (interactive) {
        when {
            item.pack == "blocks" -> parts.add(blocksInteractiveCss(rootSel) + POP_KEYFRAME_BLOCKS)
            item.pack == "doodles" || item.pack == "bloom" -> parts.add(faceInteractiveCss(rootSel) + POP_KEYFRAME_FACE)
            item.pack == "stamps" -> parts.add(stampsInteractiveCss(rootSel) + STAMP_PRESS_KEYFRAMES)
            usesTilt(item.pack) && motion != AvatarMotion.OFF -> parts.add(faceInteractiveCss(rootSel, true) + POP_KEYFRAME_BLOCKS)
        }
    }

    if (item.pack == "profiles" && (interactive || hasReaction) && hasProfileCss) {
        parts.add(if (motion == AvatarMotion.ALWAYS) profileReactionCss!! else "@media (prefers-reduced-motion:no-preference){$profileReactionCss}")
    }

    return parts.joinToString("")
}

private fun jsR1(value: Double): String = jsNumber(jsToFixedNumber(value, 1))
private fun jsR2(value: Double): String = jsNumber(jsToFixedNumber(value, 2))

private fun buildStampAutoPath(isSmall: Boolean): String {
    val mn = 4
    val mx = 124
    val ch = if (isSmall) 4 else 3
    val r = if (isSmall) 7.2 else 6.0
    val topX = if (isSmall) listOf(32, 64, 96) else listOf(28, 52, 76, 100)
    val sideY = if (isSmall) listOf(44, 84) else listOf(40, 64, 88)
    var d = "M${mn + ch} $mn"
    for (cx in topX) d += "L${jsR1(cx - r)} $mn" + "A${jsNumber(r)} ${jsNumber(r)} 0 0 0 ${jsR1(cx + r)} $mn"
    d += "L${mx - ch} $mn" + "L$mx ${mn + ch}"
    for (cy in sideY) d += "L$mx ${jsR1(cy - r)}" + "A${jsNumber(r)} ${jsNumber(r)} 0 0 0 $mx ${jsR1(cy + r)}"
    d += "L$mx ${mx - ch}" + "L${mx - ch} $mx"
    for (i in topX.indices.reversed()) {
        val cx = topX[i]
        d += "L${jsR1(cx + r)} $mx" + "A${jsNumber(r)} ${jsNumber(r)} 0 0 0 ${jsR1(cx - r)} $mx"
    }
    d += "L${mn + ch} $mx" + "L$mn ${mx - ch}"
    for (i in sideY.indices.reversed()) {
        val cy = sideY[i]
        d += "L$mn ${jsR1(cy + r)}" + "A${jsNumber(r)} ${jsNumber(r)} 0 0 0 $mn ${jsR1(cy - r)}"
    }
    return d + "L$mn ${mn + ch}Z"
}

private fun buildStampCirclePath(isSmall: Boolean): String {
    val cx = 64.0
    val cy = 64.0
    val radius = 64
    val rx = if (isSmall) 7.8 else 6.4
    val ry = if (isSmall) 10.2 else 6.8
    val dTheta = 2 * asin(rx / (2 * radius))
    fun pt(angle: Double): String = "${jsR1(cx + radius * cos(angle))} ${jsR1(cy + radius * sin(angle))}"
    val angles = listOf(66, 90, 114).map { it * Math.PI / 180 }
    var d = "M64 0"
    for (a in angles) {
        d += "A$radius $radius 0 0 1 ${pt(a - dTheta)}" + "A${jsNumber(rx)} ${jsNumber(ry)} 0 0 0 ${pt(a + dTheta)}"
    }
    return d + "A$radius $radius 0 0 1 64 0Z"
}

private fun sqR(n: Double): Double = jsToFixedNumber(n, 1)

fun squirclePathD(x: Double, y: Double, w: Double, h: Double): String {
    val rx = w / 2
    val ry = h / 2
    val cx = x + rx
    val cy = y + ry
    var d = "M${jsNumber(sqR(cx))} ${jsNumber(sqR(y))}"
    for (i in 0 until 4) {
        val c = (((i + 1) and 1) * (1 - i)).toDouble()
        val s = ((i and 1) * (2 - i)).toDouble()
        fun p(u: Double, v: Double): String =
            "${jsNumber(sqR(cx + (u * c - v * s) * rx))} ${jsNumber(sqR(cy + (u * s + v * c) * ry))}"
        d += "C${p(0.438, -1.0)} ${p(0.682, -1.0)} ${p(0.841, -0.841)}" +
            "C${p(1.0, -0.682)} ${p(1.0, -0.438)} ${p(1.0, 0.0)}"
    }
    return d + "Z"
}

private fun squirclePathEl(x: Double, y: Double, w: Double, h: Double, fill: String? = null): String =
    "<path d=\"${squirclePathD(x, y, w, h)}\"${if (fill != null) " fill=\"$fill\"" else ""}/>"

private fun buildStampBoxPath(isSmall: Boolean): String {
    val bxr = if (isSmall) 7.8 else 6.4
    val byr = if (isSmall) 10.2 else 6.8
    var d = "M0 0H128V128"
    for (bx in listOf(88, 64, 40)) {
        d += "L${jsR1(bx + bxr)} 128" + "A${jsNumber(bxr)} ${jsNumber(byr)} 0 0 0 ${jsR1(bx - bxr)} 128"
    }
    return d + "H0V0Z"
}

private fun buildStampSquirclePath(small: Boolean): String {
    val w = if (small) 7.8 else 6.4
    val h = if (small) 10.2 else 6.8
    fun bite(x: Int, y1: Double, y2: Double): String =
        "${jsNumber(x + w)} ${jsNumber(y1)}" + "A${jsNumber(w)} ${jsNumber(h)} 0 0 0 ${jsNumber(x - w)} ${jsNumber(y2)}"
    val o = squirclePathD(0.0, 0.0, 128.0, 128.0)
    val right = if (small) "C112.4 123.3 105.4 125.8 " else "C112.1 123.5 104.7 126 "
    val left = if (small) "C22.6 125.8 15.6 123.3 10.2 117.8" else "C23.3 126 15.9 123.5 10.2 117.8"
    return o.substring(0, 81) + right +
        bite(88, if (small) 127.0 else 127.2, 127.9) + "L" +
        bite(64, 128.0, 128.0) + "L" +
        bite(40, 127.9, if (small) 127.0 else 127.2) + left + o.substring(132)
}

private val STAMP_PATHS: Map<String, String> by lazy {
    mapOf(
        "auto" to buildStampAutoPath(false),
        "auto24" to buildStampAutoPath(true),
        "circle" to buildStampCirclePath(false),
        "circle24" to buildStampCirclePath(true),
        "squircle" to buildStampSquirclePath(false),
        "squircle24" to buildStampSquirclePath(true),
        "square" to buildStampBoxPath(false),
        "square24" to buildStampBoxPath(true),
    )
}

private fun stampRow(alpha: Double, y: Double, r: Double, xs: List<Int>): String {
    if (alpha <= 0) return ""
    var d = ""
    for (x in xs) {
        val xd = x.toDouble()
        d += "M${jsNumber(xd - r)} ${jsNumber(y)}" +
            "a${jsNumber(r)} ${jsNumber(r)} 0 1 0 ${jsNumber(2 * r)} 0" +
            "a${jsNumber(r)} ${jsNumber(r)} 0 1 0 ${jsNumber(-2 * r)} 0"
    }
    return "<path d=\"$d\" opacity=\"${jsNumber(alpha)}\"/>"
}

private fun buildStampHalftone(item: CompiledAvatar, color: String, shape: AvatarShape): String {
    val (shadeFill, peakAlpha) = solveStampHalftone(color)
    val circle = shape == AvatarShape.CIRCLE
    val rows = stampRow(peakAlpha[0], 94.0, 1.5, listOf(94, 104)) +
        stampRow(peakAlpha[1], 102.0, 2.0, if (circle) listOf(79, 89, 99) else listOf(79, 89, 99, 109)) +
        stampRow(
            peakAlpha[2], 110.0, 2.5,
            if (shape == AvatarShape.AUTO) listOf(74, 84, 94, 104) else if (circle) listOf(94) else listOf(94, 104),
        )
    return if (rows.isNotEmpty()) "<g data-part=\"halftone\" fill=\"$shadeFill\" opacity=\"0.6\">$rows</g>" else ""
}

private fun recolorBloomStops(markup: String): String =
    BLOOM_STOP_RE.replace(markup) { match ->
        val original = match.groupValues[1]
        val opacity = match.groupValues[2].toDoubleOrNull() ?: 1.0
        val lightness = relativeLuminance(original) ?: 0.42
        val stopOpacity = opacity * (0.12 + 0.35 * abs(lightness - 0.42))
        "stop-color=\"${if (lightness >= 0.42) "#FFFFFF" else "#000000"}\" stop-opacity=\"${jsNumber(jsToFixedNumber(stopOpacity, 3))}\""
    }

private fun replaceFirstMatch(text: String, regex: Regex, replacement: String): String {
    val m = regex.find(text) ?: return text
    return text.substring(0, m.range.first) + replacement + text.substring(m.range.last + 1)
}

internal fun bodyTemplate(item: CompiledAvatar, shape: AvatarShape, inkColor: String?, isBoxFramed: Boolean): String {
    if (item.framedBody != null && shape != AvatarShape.AUTO) return item.framedBody
    if (item.pack == "bloom" && inkColor != null) return recolorBloomStops(item.body)
    val framed = item.pack == "profiles" && shape != AvatarShape.AUTO
    val hair = framed && isBoxFramed && item.framedHair != null
    if (hair || (framed && item.hideHeadwearOnFramed)) {
        var body = item.body
        if (item.hideHeadwearOnFramed) body = replaceFirstMatch(body, HEADWEAR_RE, "")
        if (hair) body = replaceFirstMatch(body, HAIR_RE, "<g data-layer=\"hair\">${item.framedHair}</g>")
        return body
    }
    return item.body
}

private fun renderTemplate(markup: String, values: Map<String, String>): String =
    TOKEN_RE.replace(markup) { values[it.groupValues[1]] ?: it.value }

private fun frameElement(shape: AvatarShape, size: Int, fill: String? = null): String {
    if (shape == AvatarShape.SQUIRCLE) return squirclePathEl(0.0, 0.0, size.toDouble(), size.toDouble(), fill)
    val r = size / 2.0
    val frame = if (shape == AvatarShape.SQUARE) {
        "<rect width=\"$size\" height=\"$size\""
    } else {
        "<circle cx=\"${jsNumber(r)}\" cy=\"${jsNumber(r)}\" r=\"${jsNumber(r)}\""
    }
    return frame + if (fill != null) " fill=\"$fill\"/>" else "/>"
}

private fun wrapClip(id: String, shapeEl: String, inner: String): String =
    "<defs><clipPath id=\"$id\">$shapeEl</clipPath></defs><g clip-path=\"url(#$id)\">$inner</g>"

private data class BuiltAvatarSvg(
    val resolved: ResolvedAvatar,
    val viewBox: String,
    val rootClass: String?,
    val dataAttributes: LinkedHashMap<String, String>,
    val css: String,
    val innerMarkup: String,
    val titleText: String?,
)

private fun buildAvatarSvg(options: AvatarOptions): BuiltAvatarSvg {
    val resolved = resolveAvatar(options)
    val item = CompiledArt.all.first { it.id == resolved.id }
    val shape = resolved.shape
    val color = resolved.color
    val inkColor = resolved.inkColor
    val backdropColor = resolved.backdropColor
    val motion = options.motion ?: AvatarMotion.AUTO
    val interactive = options.interactive
    val reaction = if (item.pack == "profiles") options.reaction else null
    val isBoxFramed = shape == AvatarShape.SQUIRCLE || shape == AvatarShape.SQUARE

    val uniqueToken = resolved.idPrefix
    val frameClipId = "$uniqueToken-frame"

    val blobMarkup = if (item.pack == "doodles" && shape == AvatarShape.AUTO && item.blobPath != null) {
        "<path fill=\"$color\" d=\"${item.blobPath}\"/>"
    } else ""

    var framedFill = if (isBoxFramed && item.framedFill != null) item.framedFill else ""
    var stampHalftone = ""
    var stampContour = ""
    var rimFill = ""
    var clipShape = item.defaultClip ?: "<circle cx=\"60\" cy=\"60\" r=\"52\"/>"
    if (item.pack == "planets") {
        clipShape = frameElement(shape, 100)
    } else if (item.pack == "profiles" && shape != AvatarShape.AUTO) {
        if (item.clipTopY != null) {
            if (isBoxFramed) clipShape = "<rect x=\"8\" y=\"${jsNumber(item.clipTopY)}\" width=\"104\" height=\"${jsR2(112 - item.clipTopY)}\"/>"
        } else if (shape == AvatarShape.SQUIRCLE) {
            clipShape = squirclePathEl(8.0, 8.0, 104.0, 104.0)
        } else if (shape == AvatarShape.SQUARE) {
            clipShape = "<rect x=\"8\" y=\"8\" width=\"104\" height=\"104\"/>"
        }
    } else if (item.pack == "bloom") {
        clipShape = when (shape) {
            AvatarShape.CIRCLE -> "<circle cx=\"64\" cy=\"64\" r=\"54\"/>"
            AvatarShape.SQUIRCLE -> squirclePathEl(10.0, 10.0, 108.0, 108.0)
            AvatarShape.SQUARE -> "<rect x=\"10\" y=\"10\" width=\"108\" height=\"108\"/>"
            else -> item.defaultClip ?: "<circle cx=\"64\" cy=\"64\" r=\"54\"/>"
        }
    } else if (item.pack == "pixels") {
        val head = item.pixelHead ?: listOf(24.0, 32.0, 112.0, 112.0, 80.0, 88.0, 56.0)
        val bx = head[0]
        val by = head[1]
        val bw = head[2]
        val bh = head[3]
        val cx = head[4]
        val cy = head[5]
        val r = head[6]
        framedFill = if (isBoxFramed) {
            "<rect x=\"${jsNumber(bx)}\" y=\"${jsNumber(by + bh - 8)}\" width=\"${jsNumber(bw)}\" height=\"8\" fill=\"#000000\" fill-opacity=\"0.14\"/>"
        } else (item.framedFill ?: "")
        clipShape = when (shape) {
            AvatarShape.CIRCLE -> "<circle cx=\"${jsNumber(cx)}\" cy=\"${jsNumber(cy)}\" r=\"${jsNumber(r)}\"/>"
            AvatarShape.SQUIRCLE -> squirclePathEl(bx, by, bw, bh)
            AvatarShape.SQUARE -> "<rect x=\"${jsNumber(bx)}\" y=\"${jsNumber(by)}\" width=\"${jsNumber(bw)}\" height=\"${jsNumber(bh)}\"/>"
            else -> item.defaultClip ?: "<circle cx=\"${jsNumber(cx)}\" cy=\"${jsNumber(cy)}\" r=\"${jsNumber(r)}\"/>"
        }
    } else if (item.framedBody != null && shape != AvatarShape.AUTO) {
        clipShape = when (shape) {
            AvatarShape.CIRCLE -> "<circle cx=\"49.4\" cy=\"47.9\" r=\"47.6\"/>"
            AvatarShape.SQUIRCLE -> squirclePathEl(1.8, 0.3, 95.2, 95.2)
            else -> "<rect x=\"1.8\" y=\"0.3\" width=\"95.2\" height=\"95.2\"/>"
        }
        val rim = silhouetteRim(inkColor ?: "#22204F")
        rimFill = if (rim != null) "fill=\"$rim\"" else "fill=\"#000000\" opacity=\"0.36\""
    } else if (item.pack == "stamps") {
        val size = options.size
        val isStampSmall = size is SvgSize.Numeric && size.value <= 28
        val pathKey = shape.wire + if (isStampSmall) "24" else ""
        clipShape = "<path id=\"$uniqueToken-s\" d=\"${STAMP_PATHS[pathKey]}\"/>"
        if (!isStampSmall) stampHalftone = buildStampHalftone(item, color, shape)
        val bgLum = relativeLuminance(color)
        if (bgLum != null && (bgLum > 0.78 || bgLum < 0.04)) {
            val stroke = inkColor ?: item.defaultInk ?: "#141418"
            stampContour = "<use href=\"#$uniqueToken-s\" fill=\"none\" stroke=\"$stroke\" stroke-opacity=\"0.22\" stroke-width=\"${if (isStampSmall) 5 else 2}\"/>"
        }
    }

    val tokenValues = mapOf(
        "BLOB" to blobMarkup,
        "BG" to color,
        "SKIN" to color,
        "INK" to (inkColor ?: item.defaultInk ?: "#22204F"),
        "RX" to if (shape == AvatarShape.AUTO) "26" else "0",
        "CLIP" to "$uniqueToken-head",
        "CLIP_SHAPE" to clipShape,
        "ART_ID" to uniqueToken,
        "FRAMED_FILL" to framedFill,
        "HALFTONE" to stampHalftone,
        "CONTOUR" to stampContour,
        "RIM" to rimFill,
        "TINT" to if (inkColor != null) "url(#$uniqueToken-color)" else "none",
    )
    val body = renderTemplate(bodyTemplate(item, shape, inkColor, isBoxFramed), tokenValues)

    var innerMarkup = body
    if (item.pack == "doodles") {
        if (shape == AvatarShape.AUTO) {
            if (backdropColor != null) {
                innerMarkup = frameElement(shape, 100, backdropColor) +
                    "<g transform=\"translate(7 7) scale(0.86)\">$body</g>"
            }
        } else {
            innerMarkup = wrapClip(
                frameClipId,
                frameElement(shape, 100),
                "<rect x=\"0\" y=\"0\" width=\"100\" height=\"100\" fill=\"$color\"/>" +
                    "<g transform=\"translate(-5 -5) scale(1.1)\">$body</g>",
            )
        }
    } else if (item.pack == "blocks" && (shape == AvatarShape.CIRCLE || shape == AvatarShape.SQUIRCLE)) {
        innerMarkup = wrapClip(frameClipId, frameElement(shape, 200), body)
    } else if (item.pack == "profiles") {
        if (shape == AvatarShape.AUTO) {
            if (backdropColor != null) innerMarkup = "<circle cx=\"60\" cy=\"60\" r=\"56\" fill=\"$backdropColor\"/>$body"
        } else {
            val shapeEl = when (shape) {
                AvatarShape.CIRCLE -> "<circle cx=\"60\" cy=\"60\" r=\"52\"/>"
                AvatarShape.SQUIRCLE -> squirclePathEl(8.0, 8.0, 104.0, 104.0)
                else -> "<rect x=\"8\" y=\"8\" width=\"104\" height=\"104\"/>"
            }
            val fill = backdropColor ?: item.topFill
            innerMarkup = wrapClip(
                frameClipId,
                shapeEl,
                (if (fill != null) "<rect x=\"8\" y=\"8\" width=\"104\" height=\"104\" fill=\"$fill\"/>" else "") +
                    body + (item.framedOverlay ?: ""),
            )
        }
    } else if (item.pack == "bloom" && backdropColor != null) {
        innerMarkup = if (shape == AvatarShape.AUTO) {
            frameElement(shape, 128, backdropColor) + body
        } else {
            wrapClip(frameClipId, clipShape, "<rect x=\"10\" y=\"10\" width=\"108\" height=\"108\" fill=\"$backdropColor\"/>$body")
        }
    } else if (item.pack == "stamps" && backdropColor != null) {
        val stamp = frameElement(AvatarShape.SQUARE, 128, backdropColor) + body
        innerMarkup = if (shape == AvatarShape.AUTO) stamp else wrapClip(frameClipId, frameElement(shape, 128), stamp)
    } else if (item.pack == "blots") {
        innerMarkup = frameElement(shape, 100, color) + body
    } else if (item.framedBody != null) {
        if (shape == AvatarShape.AUTO) {
            if (backdropColor != null) {
                innerMarkup = frameElement(shape, 100, backdropColor) +
                    "<g transform=\"translate(10 10) scale(0.8)\">$body</g>"
            }
        } else {
            innerMarkup = wrapClip(frameClipId, frameElement(shape, 100), body)
        }
    } else if (item.pack == "pixels" && backdropColor != null) {
        innerMarkup = frameElement(shape, 160, backdropColor) + body
    }

    val dataAttributes = LinkedHashMap<String, String>()
    dataAttributes["data-wf-id"] = item.id
    dataAttributes["data-wf-pack"] = item.pack
    dataAttributes["data-wf-motion"] = motion.wire
    dataAttributes["data-wf-shape"] = shape.wire
    if (interactive) dataAttributes["data-wf-interactive"] = "true"
    if (reaction != null) dataAttributes["data-pa-reaction"] = reaction.wire

    val titleText = when (val title = options.title) {
        is AvatarTitle.Text -> stripXmlInvalid(title.value).trim().ifEmpty { null }
        AvatarTitle.FromName -> stripXmlInvalid(options.name ?: "").trim().ifEmpty { item.name }
        AvatarTitle.None -> null
    }

    return BuiltAvatarSvg(
        resolved = resolved,
        viewBox = resolved.viewBox,
        rootClass = item.rootClass,
        dataAttributes = dataAttributes,
        css = if (options.embedStyles) {
            buildAvatarCss(item, motion, interactive, reaction, CompiledArt.profilesReactionCss)
        } else "",
        innerMarkup = innerMarkup,
        titleText = titleText,
    )
}

private fun serializeBuiltSvg(built: BuiltAvatarSvg, size: SvgSize?, nonce: String?): String {
    val sizeAttr = when (size) {
        null -> "40"
        is SvgSize.Numeric -> jsNumber(size.value)
        is SvgSize.Text -> escapeXml(size.value)
    }
    val title = built.titleText?.let { escapeXml(it) } ?: ""
    val titleAttr = if (title.isNotEmpty()) " role=\"img\" aria-label=\"$title\"" else " aria-hidden=\"true\""
    val classAttr = if (!built.rootClass.isNullOrEmpty()) " class=\"${built.rootClass}\"" else ""
    val dataStr = buildString {
        for ((k, v) in built.dataAttributes) append(" ").append(k).append("=\"").append(escapeXml(v)).append("\"")
    }
    val titleTag = if (title.isNotEmpty()) "<title>$title</title>" else ""
    val nonceAttr = if (!nonce.isNullOrEmpty()) " nonce=\"${escapeXml(nonce)}\"" else ""
    val styleTag = if (built.css.isNotEmpty()) "<style$nonceAttr>${built.css}</style>" else ""
    return "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"${built.viewBox}\" width=\"$sizeAttr\" height=\"$sizeAttr\" fill=\"none\"$titleAttr$classAttr$dataStr>$titleTag$styleTag${built.innerMarkup}</svg>"
}

fun renderSvg(options: AvatarOptions = AvatarOptions()): String =
    serializeBuiltSvg(buildAvatarSvg(options), options.size, options.nonce)

fun toSvgDataUri(svgMarkup: String): String = "data:image/svg+xml;utf8," + encodeURIComponent(svgMarkup)

fun renderDataUri(options: AvatarOptions = AvatarOptions()): String = toSvgDataUri(renderSvg(options))

internal fun encodeURIComponent(value: String): String {
    val out = StringBuilder()
    val bytes = value.toByteArray(Charsets.UTF_8)
    for (byte in bytes) {
        val c = byte.toInt() and 0xFF
        val ch = c.toChar()
        val unreserved = ch in 'A'..'Z' || ch in 'a'..'z' || ch in '0'..'9' ||
            ch == '-' || ch == '_' || ch == '.' || ch == '!' || ch == '~' || ch == '*' || ch == '\'' || ch == '(' || ch == ')'
        if (unreserved) out.append(ch) else out.append('%').append(c.toString(16).uppercase().padStart(2, '0'))
    }
    return out.toString()
}
