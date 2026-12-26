package dev.winkfold.avatar

enum class AvatarShape(val wire: String) {
    AUTO("auto"),
    CIRCLE("circle"),
    SQUIRCLE("squircle"),
    SQUARE("square");

    companion object {
        fun fromWire(value: String?): AvatarShape? = entries.firstOrNull { it.wire == value }
    }
}

enum class AvatarMotion(val wire: String) {
    AUTO("auto"),
    HOVER("hover"),
    ALWAYS("always"),
    OFF("off");

    companion object {
        fun fromWire(value: String?): AvatarMotion? = entries.firstOrNull { it.wire == value }
    }
}

enum class ProfileReaction(val wire: String) {
    DELIGHT("delight"),
    CURIOUS("curious"),
    SLEEPY("sleepy");

    companion object {
        fun fromWire(value: String?): ProfileReaction? = entries.firstOrNull { it.wire == value }
    }
}

sealed interface AvatarColors {
    data class Palette(val name: String) : AvatarColors
    data class Custom(val colors: List<String>) : AvatarColors
}

sealed interface SvgSize {
    data class Numeric(val value: Double) : SvgSize
    data class Text(val value: String) : SvgSize

    companion object {
        fun of(value: Int): SvgSize = Numeric(value.toDouble())
    }
}

sealed interface AvatarTitle {
    data object None : AvatarTitle
    data object FromName : AvatarTitle
    data class Text(val value: String) : AvatarTitle
}

data class AvatarOptions(
    val name: String? = null,
    val variant: String? = null,
    val avatar: String? = null,
    val colors: AvatarColors? = null,
    val shape: AvatarShape? = null,
    val square: Boolean? = null,
    val size: SvgSize? = null,
    val background: String? = null,
    val title: AvatarTitle = AvatarTitle.None,
    val idPrefix: String? = null,
    val motion: AvatarMotion? = null,
    val interactive: Boolean = false,
    val reaction: ProfileReaction? = null,
    val embedStyles: Boolean = true,
    val nonce: String? = null,
)

data class ResolvedAvatar(
    val id: String,
    val slug: String,
    val pack: String,
    val name: String,
    val seed: String,
    val seedHash: Long,
    val shape: AvatarShape,
    val viewBox: String,
    val color: String,
    val inkColor: String?,
    val backdropColor: String?,
    val frameHash: Long,
    val idPrefix: String,
    val catalogIndex: Int,
    val assetPath: String,
    val stillAssetPath: String,
)
