package dev.winkfold.avatar

import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow

val PALETTES: Map<String, List<String>> = linkedMapOf(
    "sunny" to listOf("#F2B562", "#EE774D", "#F4D35E", "#F7A072", "#E88D67", "#E6B89C"),
    "vivid" to listOf("#108DFB", "#743FE5", "#00D85A", "#FF6A00", "#FA167F", "#F5B700", "#00C2D1"),
    "pastel" to listOf("#FFD6A5", "#CAFFBF", "#9BF6FF", "#BDB2FF", "#FFC6FF", "#FDFFB6", "#FFADAD"),
    "editorial" to listOf("#E6CCB2", "#DDB892", "#B08968", "#A3B18A", "#93A8AC", "#D4A373", "#CB997E"),
    "ocean" to listOf("#0077B6", "#00B4D8", "#48CAE4", "#90E0EF", "#023E8A", "#2EC4B6"),
    "candy" to listOf("#FF5D8F", "#FF97B7", "#A06CD5", "#62B6CB", "#F9C74F", "#F9844A"),
    "earth" to listOf("#DDA15E", "#BC6C25", "#606C38", "#A3B18A", "#C9ADA7", "#9A8C98"),
    "mono" to listOf("#18181B", "#3F3F46", "#71717A", "#A1A1AA", "#D4D4D8", "#F4F4F5"),
    "boring" to listOf("#92A1C6", "#146A7C", "#F0AB3D", "#C271B4", "#C20D90"),
)

private val SRGB_TO_LINEAR = DoubleArray(256) { i ->
    val s = i / 255.0
    if (s <= 0.03928) s / 12.92 else ((s + 0.055) / 1.055).pow(2.4)
}

private val FULL_UPPER_HEX = Regex("^#[0-9A-F]{6}$")

private val SAFE_COLOR_RE = Regex("^(?:#[0-9a-fA-F]{3,8}|(?:rgb|rgba|hsl|hsla|oklch|oklab|lab|lch|color-mix)\\([^<>;\"']+\\)|[a-zA-Z]{3,24})$")

internal fun jsRound(value: Double): Double = kotlin.math.floor(value + 0.5)

private fun parseHexInt(raw: String): Int {
    val value = raw.trim()
    val start = if (value.isNotEmpty() && value[0] == '#') 1 else 0
    val length = value.length - start
    if (length != 3 && length != 6) return -1
    var rgb = 0
    for (i in start until value.length) {
        val c = value[i].code
        val digit = when {
            c in 48..57 -> c - 48
            c in 65..70 -> c - 55
            c in 97..102 -> c - 87
            else -> return -1
        }
        rgb = if (length == 3) (rgb shl 8) or (digit * 17) else (rgb shl 4) or digit
    }
    return rgb
}

fun normalizeColor(raw: String): String {
    val value = raw.trim()
    if (FULL_UPPER_HEX.matches(value)) return value
    val rgb = parseHexInt(value)
    if (rgb < 0) return value
    return "#" + (rgb ushr 0).toString(16).padStart(6, '0').uppercase()
}

fun sanitizeCssColor(color: String?): String? {
    if (color.isNullOrEmpty()) return null
    val n = normalizeColor(color)
    return if (SAFE_COLOR_RE.matches(n)) n else null
}

fun parseHexRgb(color: String): Triple<Int, Int, Int>? {
    val rgb = parseHexInt(color)
    if (rgb < 0) return null
    return Triple((rgb shr 16) and 255, (rgb shr 8) and 255, rgb and 255)
}

fun relativeLuminance(color: String): Double? {
    val rgb = parseHexInt(color)
    if (rgb < 0) return null
    return 0.2126 * SRGB_TO_LINEAR[(rgb shr 16) and 255] +
        0.7152 * SRGB_TO_LINEAR[(rgb shr 8) and 255] +
        0.0722 * SRGB_TO_LINEAR[rgb and 255]
}

fun pickContrastInk(bgColor: String, darkInk: String = "#22204F", lightInk: String = "#FAF9F5"): String {
    val lum = relativeLuminance(bgColor)
    return if (lum != null && lum < 0.22) lightInk else darkInk
}

private val STAMP_LUM_DARK = relativeLuminance("#141418") ?: 0.007
private val STAMP_LUM_LIGHT = relativeLuminance("#FAFAFA") ?: 0.956

private fun contrastRatio(l1: Double, l2: Double): Double =
    (max(l1, l2) + 0.05) / (min(l1, l2) + 0.05)

fun pickStampInk(bgColor: String, darkInk: String = "#141418", lightInk: String = "#FAFAFA"): String {
    val bgLum = relativeLuminance(bgColor) ?: return darkInk
    val crDark = contrastRatio(bgLum, STAMP_LUM_DARK)
    val crLight = contrastRatio(bgLum, STAMP_LUM_LIGHT)
    if (max(crDark, crLight) >= 4.5) return if (crLight >= crDark) lightInk else darkInk
    val crBlack = contrastRatio(bgLum, 0.0)
    val crWhite = contrastRatio(bgLum, 1.0)
    return if (crWhite >= crBlack) "#FFFFFF" else "#000000"
}

data class StampHalftone(val shadeFill: String, val peakAlpha: List<Double>)

fun solveStampHalftone(bgColor: String): StampHalftone {
    val rgb = parseHexRgb(bgColor)
    val bgLum = relativeLuminance(bgColor)
    if (rgb == null || bgLum == null) {
        return StampHalftone("#100E18", listOf(0.08, 0.14, 0.22))
    }
    val cross = 0.065
    val halfBand = 0.025
    val dist = abs(bgLum - cross)
    val taper = if (dist >= halfBand) 1.0 else dist / halfBand
    val useLift = bgLum < cross
    val targetR = if (useLift) 255 else 16
    val targetG = if (useLift) 255 else 14
    val targetB = if (useLift) 255 else 24
    val (br, bg, bb) = rgb

    fun solveAlpha(targetRatio: Double): Double {
        val effRatio = 1 + (targetRatio - 1) * taper
        if (effRatio <= 1.01) return 0.0
        var lo = 0.03
        var hi = 0.78
        for (i in 0 until 10) {
            val mid = (lo + hi) / 2
            val mr = jsRound(br * (1 - mid) + targetR * mid).toInt().coerceIn(0, 255)
            val mg = jsRound(bg * (1 - mid) + targetG * mid).toInt().coerceIn(0, 255)
            val mb = jsRound(bb * (1 - mid) + targetB * mid).toInt().coerceIn(0, 255)
            val mLum = 0.2126 * SRGB_TO_LINEAR[mr] + 0.7152 * SRGB_TO_LINEAR[mg] + 0.0722 * SRGB_TO_LINEAR[mb]
            if (contrastRatio(bgLum, mLum) < effRatio) lo = mid else hi = mid
        }
        return min(1.0, jsToFixedNumber((lo + hi) / 2, 3))
    }

    return StampHalftone(
        shadeFill = if (useLift) "#FFFFFF" else "#100E18",
        peakAlpha = listOf(solveAlpha(1.16), solveAlpha(1.28), solveAlpha(1.42)),
    )
}

fun tintColor(color: String, whiteRatio: Double = 0.82): String {
    val rgb = parseHexInt(color)
    if (rgb < 0) return "color-mix(in srgb, $color ${jsRound((1 - whiteRatio) * 100).toInt()}%, #ffffff)"
    fun mix(c: Int): String {
        val v = jsRound(c * (1 - whiteRatio) + 255 * whiteRatio).toInt().coerceIn(0, 255)
        return v.toString(16).padStart(2, '0')
    }
    val out = "#" + mix((rgb shr 16) and 255) + mix((rgb shr 8) and 255) + mix(rgb and 255)
    return out.uppercase()
}

private val SILHOUETTE_RIMS = mapOf(
    "#FA8815" to "#D45113",
    "#C93420" to "#942039",
    "#A61040" to "#6C1136",
    "#689E44" to "#356943",
    "#DD487A" to "#A3235B",
    "#4486AB" to "#285579",
)

private fun shadeRgb(rgb: Triple<Int, Int, Int>, factor: Double): String {
    fun part(c: Int): String = jsRound(c * factor).toInt().toString(16).padStart(2, '0')
    return ("#" + part(rgb.first) + part(rgb.second) + part(rgb.third)).uppercase()
}

fun silhouetteInk(color: String): String {
    val rgb = parseHexRgb(color) ?: return "#27233D"
    if ((relativeLuminance(color) ?: 0.0) < 0.16) return tintColor(color, 0.38)
    return shadeRgb(rgb, 0.64)
}

fun silhouetteRim(ink: String): String? {
    SILHOUETTE_RIMS[ink]?.let { return it }
    val rgb = parseHexRgb(ink) ?: return null
    return if ((relativeLuminance(ink) ?: 0.0) < 0.02) tintColor(ink, 0.2) else shadeRgb(rgb, 0.64)
}

fun resolvePalette(colors: AvatarColors?): List<String>? {
    if (colors == null) return null
    return when (colors) {
        is AvatarColors.Palette -> PALETTES[colors.name]
        is AvatarColors.Custom -> {
            val cleaned = colors.colors.map { normalizeColor(it) }.filter { it.isNotEmpty() }
            cleaned.ifEmpty { null }
        }
    }
}

internal fun jsToFixed(value: Double, digits: Int): String {
    if (value.isNaN()) return "NaN"
    if (value.isInfinite()) return if (value > 0) "Infinity" else "-Infinity"
    val rounded = java.math.BigDecimal(value).setScale(digits, java.math.RoundingMode.HALF_UP)
    var text = rounded.toPlainString()
    if (text == "-0" || text.startsWith("-0.") && text.drop(2).all { it == '0' }) {
        text = text.substring(1)
    }
    return text
}

internal fun jsToFixedNumber(value: Double, digits: Int): Double = jsToFixed(value, digits).toDouble()

internal fun jsNumber(value: Double): String {
    if (value.isNaN()) return "NaN"
    if (value.isInfinite()) return if (value > 0) "Infinity" else "-Infinity"
    if (value == 0.0) return "0"
    if (value == kotlin.math.floor(value) && abs(value) < 1e21) return value.toLong().toString()
    return value.toString()
}

internal fun jsNumber(value: Int): String = value.toString()
