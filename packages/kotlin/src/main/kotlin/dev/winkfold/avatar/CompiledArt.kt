package dev.winkfold.avatar

internal data class CompiledAvatar(
    val id: String,
    val slug: String,
    val pack: String,
    val name: String,
    val viewBox: String,
    val defaultBg: String,
    val defaultInk: String?,
    val blobPath: String?,
    val defaultClip: String?,
    val pixelHead: List<Double>?,
    val clipTopY: Double?,
    val topFill: String?,
    val framedBody: String?,
    val framedFill: String?,
    val framedOverlay: String?,
    val framedHair: String?,
    val hideHeadwearOnFramed: Boolean,
    val rootClass: String?,
    val baseRules: String?,
    val animRules: String,
    val keyframes: String,
    val body: String,
)

internal data class CompiledArt(
    val avatars: List<CompiledAvatar>,
    val profilesBaseRules: String,
    val profilesReactionCss: String,
) {
    companion object {
        private val data: CompiledArt by lazy { load() }

        val all: List<CompiledAvatar> get() = data.avatars
        val profilesBaseRules: String get() = data.profilesBaseRules
        val profilesReactionCss: String get() = data.profilesReactionCss

        private fun load(): CompiledArt {
            val stream = CompiledArt::class.java.getResourceAsStream("/dev/winkfold/avatar/compiled-art.json")
                ?: error("Missing bundled resource compiled-art.json")
            val text = stream.bufferedReader(Charsets.UTF_8).use { it.readText() }
            val root = Json.parse(text) as Map<*, *>
            val avatars = (root["avatars"] as List<*>).map { raw ->
                val m = raw as Map<*, *>
                CompiledAvatar(
                    id = m.str("id"),
                    slug = m.str("slug"),
                    pack = m.str("pack"),
                    name = m.str("name"),
                    viewBox = m.str("viewBox"),
                    defaultBg = m.str("defaultBg"),
                    defaultInk = m.strOrNull("defaultInk"),
                    blobPath = m.strOrNull("blobPath"),
                    defaultClip = m.strOrNull("defaultClip"),
                    pixelHead = (m["pixelHead"] as List<*>?)?.map { (it as Number).toDouble() },
                    clipTopY = (m["clipTopY"] as Number?)?.toDouble(),
                    topFill = m.strOrNull("topFill"),
                    framedBody = m.strOrNull("framedBody"),
                    framedFill = m.strOrNull("framedFill"),
                    framedOverlay = m.strOrNull("framedOverlay"),
                    framedHair = m.strOrNull("framedHair"),
                    hideHeadwearOnFramed = m["hideHeadwearOnFramed"] as Boolean? ?: false,
                    rootClass = m.strOrNull("rootClass"),
                    baseRules = m.strOrNull("baseRules"),
                    animRules = m.str("animRules"),
                    keyframes = m.str("keyframes"),
                    body = m.str("body"),
                )
            }
            return CompiledArt(
                avatars = avatars,
                profilesBaseRules = root.str("profilesBaseRules"),
                profilesReactionCss = root.str("profilesReactionCss"),
            )
        }
    }
}

private fun Map<*, *>.str(key: String): String = this[key] as? String ?: error("Missing string field '$key'")
private fun Map<*, *>.strOrNull(key: String): String? = this[key] as? String
