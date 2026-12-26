package dev.winkfold.avatar

internal object Json {
    fun parse(text: String): Any? = Parser(text).parse()
}

private class Parser(private val s: String) {
    private var i = 0

    fun parse(): Any? {
        val value = value()
        ws()
        if (i != s.length) error("Unexpected trailing JSON content at $i")
        return value
    }

    private fun ws() {
        while (i < s.length && (s[i] == ' ' || s[i] == '\n' || s[i] == '\r' || s[i] == '\t')) i++
    }

    private fun value(): Any? {
        ws()
        if (i >= s.length) error("Unexpected end of JSON")
        return when (s[i]) {
            '{' -> obj()
            '[' -> arr()
            '"' -> str()
            't' -> literal("true", true)
            'f' -> literal("false", false)
            'n' -> literal("null", null)
            else -> num()
        }
    }

    private fun literal(token: String, result: Any?): Any? {
        require(s.startsWith(token, i)) { "Invalid JSON literal at $i" }
        i += token.length
        return result
    }

    private fun obj(): Map<String, Any?> {
        val out = LinkedHashMap<String, Any?>()
        i++
        ws()
        if (i < s.length && s[i] == '}') { i++; return out }
        while (true) {
            ws()
            val key = str()
            ws()
            require(i < s.length && s[i] == ':') { "Expected ':' at $i" }
            i++
            out[key] = value()
            ws()
            require(i < s.length) { "Unterminated object" }
            when (s[i]) {
                ',' -> i++
                '}' -> { i++; return out }
                else -> error("Expected ',' or '}' at $i")
            }
        }
    }

    private fun arr(): List<Any?> {
        val out = ArrayList<Any?>()
        i++
        ws()
        if (i < s.length && s[i] == ']') { i++; return out }
        while (true) {
            out.add(value())
            ws()
            require(i < s.length) { "Unterminated array" }
            when (s[i]) {
                ',' -> i++
                ']' -> { i++; return out }
                else -> error("Expected ',' or ']' at $i")
            }
        }
    }

    private fun str(): String {
        require(i < s.length && s[i] == '"') { "Expected string at $i" }
        i++
        val out = StringBuilder()
        while (i < s.length) {
            val c = s[i++]
            when (c) {
                '"' -> return out.toString()
                '\\' -> {
                    require(i < s.length) { "Unterminated escape" }
                    when (val e = s[i++]) {
                        '"' -> out.append('"')
                        '\\' -> out.append('\\')
                        '/' -> out.append('/')
                        'b' -> out.append('\b')
                        'f' -> out.append('\u000C')
                        'n' -> out.append('\n')
                        'r' -> out.append('\r')
                        't' -> out.append('\t')
                        'u' -> {
                            require(i + 4 <= s.length) { "Invalid unicode escape" }
                            out.append(s.substring(i, i + 4).toInt(16).toChar())
                            i += 4
                        }
                        else -> error("Invalid escape \\$e")
                    }
                }
                else -> out.append(c)
            }
        }
        error("Unterminated string")
    }

    private fun num(): Any {
        val start = i
        if (i < s.length && s[i] == '-') i++
        while (i < s.length && s[i].isDigit()) i++
        var fractional = false
        if (i < s.length && s[i] == '.') {
            fractional = true
            i++
            while (i < s.length && s[i].isDigit()) i++
        }
        if (i < s.length && (s[i] == 'e' || s[i] == 'E')) {
            fractional = true
            i++
            if (i < s.length && (s[i] == '+' || s[i] == '-')) i++
            while (i < s.length && s[i].isDigit()) i++
        }
        val token = s.substring(start, i)
        require(token.isNotEmpty()) { "Invalid JSON value at $start" }
        return if (fractional) token.toDouble() else token.toLong()
    }
}
