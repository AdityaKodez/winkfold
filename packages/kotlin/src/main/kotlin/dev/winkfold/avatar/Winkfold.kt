package dev.winkfold.avatar

data class CatalogEntry(
    val index: Int,
    val id: String,
    val pack: String,
    val slug: String,
    val name: String,
    val viewBox: String,
    val defaultBg: String,
    val defaultInk: String?,
    val inDefaultPool: Boolean,
)

object Winkfold {
    val palettes: Map<String, List<String>> get() = PALETTES

    val catalog: List<CatalogEntry> by lazy {
        CompiledArt.all.mapIndexed { index, item ->
            CatalogEntry(
                index = index,
                id = item.id,
                pack = item.pack,
                slug = item.slug,
                name = item.name,
                viewBox = item.viewBox,
                defaultBg = item.defaultBg,
                defaultInk = item.defaultInk,
                inDefaultPool = item.pack == "doodles" || item.pack == "blocks" || item.pack == "profiles",
            )
        }
    }

    fun hashSeed(input: String): Long = hashSeed(input)

    fun resolve(options: AvatarOptions = AvatarOptions()): ResolvedAvatar = resolveAvatar(options)

    fun renderSvg(options: AvatarOptions = AvatarOptions()): String = renderSvg(options)

    fun renderDataUri(options: AvatarOptions = AvatarOptions()): String = renderDataUri(options)

    fun toSvgDataUri(svgMarkup: String): String = toSvgDataUri(svgMarkup)

    fun normalizeColor(raw: String): String = normalizeColor(raw)

    fun relativeLuminance(color: String): Double? = relativeLuminance(color)

    fun pickContrastInk(bgColor: String, darkInk: String = "#22204F", lightInk: String = "#FAF9F5"): String =
        pickContrastInk(bgColor, darkInk, lightInk)

    fun pickStampInk(bgColor: String, darkInk: String = "#141418", lightInk: String = "#FAFAFA"): String =
        pickStampInk(bgColor, darkInk, lightInk)
}
