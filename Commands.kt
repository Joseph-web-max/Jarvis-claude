package app.jarvis

object Commands {
    /** "open YouTube please" -> "youtube"; null if this is not an open command. */
    fun appToOpen(said: String): String? =
        Regex("^(?:please )?(?:open|launch|start) (.+?)(?: please)?$", RegexOption.IGNORE_CASE)
            .find(said.trim())?.groupValues?.get(1)?.lowercase()

    private fun plain(s: String) = s.lowercase().filter { it.isLetterOrDigit() }

    /** Index of the exact label, else the only label containing the name, else -1. */
    fun match(name: String, labels: List<String>): Int {
        val n = plain(name)
        if (n.isEmpty()) return -1
        val exact = labels.indexOfFirst { plain(it) == n }
        if (exact >= 0) return exact
        return labels.indices.filter { n.length > 2 && plain(labels[it]).contains(n) }.singleOrNull() ?: -1
    }
}
