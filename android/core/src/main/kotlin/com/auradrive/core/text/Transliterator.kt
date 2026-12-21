package com.auradrive.core.text

/**
 * Turns Devanagari (Hindi) text into rough Latin spelling, so that
 * "पुणे ले चलो" and "pune le chalo" can go through the same parser and place search.
 *
 * This is deliberately simple: it is used for matching, not for display.
 */
object Transliterator {

    private val consonants = mapOf(
        'क' to "k", 'ख' to "kh", 'ग' to "g", 'घ' to "gh", 'ङ' to "n",
        'च' to "ch", 'छ' to "chh", 'ज' to "j", 'झ' to "jh", 'ञ' to "n",
        'ट' to "t", 'ठ' to "th", 'ड' to "d", 'ढ' to "dh", 'ण' to "n",
        'त' to "t", 'थ' to "th", 'द' to "d", 'ध' to "dh", 'न' to "n",
        'प' to "p", 'फ' to "ph", 'ब' to "b", 'भ' to "bh", 'म' to "m",
        'य' to "y", 'र' to "r", 'ल' to "l", 'ळ' to "l", 'व' to "v",
        'श' to "sh", 'ष' to "sh", 'स' to "s", 'ह' to "h",
        // Precomposed nukta letters
        '\u0958' to "q", '\u0959' to "kh", '\u095A' to "g", '\u095B' to "z",
        '\u095C' to "r", '\u095D' to "rh", '\u095E' to "f", '\u095F' to "y",
    )

    /** Consonant + nukta (़) written as two code points. */
    private val nuktaForms = mapOf('ज' to "z", 'फ' to "f", 'ड' to "r", 'ढ' to "rh", 'क' to "q")

    private val independentVowels = mapOf(
        'अ' to "a", 'आ' to "aa", 'इ' to "i", 'ई' to "ee", 'उ' to "u", 'ऊ' to "oo",
        'ऋ' to "ri", 'ए' to "e", 'ऐ' to "ai", 'ओ' to "o", 'औ' to "au", 'ऑ' to "o",
    )

    private val vowelSigns = mapOf(
        'ा' to "aa", 'ि' to "i", 'ी' to "ee", 'ु' to "u", 'ू' to "oo", 'ृ' to "ri",
        'े' to "e", 'ै' to "ai", 'ो' to "o", 'ौ' to "au", 'ॉ' to "o",
    )

    private const val VIRAMA = '्'
    private const val NUKTA = '़'
    private const val ANUSVARA = 'ं'
    private const val CHANDRABINDU = 'ँ'
    private const val VISARGA = 'ः'

    fun containsDevanagari(text: String): Boolean = text.any { it in '\u0900'..'\u097F' }

    fun toLatin(text: String): String {
        if (!containsDevanagari(text)) return text
        return text.split(' ').joinToString(" ") { word -> wordToLatin(word) }
    }

    /** A syllable unit: consonant sound + vowel ("" = none, null = inherent schwa). */
    private class Unit(val consonant: String?, var vowel: String?)

    private fun wordToLatin(word: String): String {
        val units = mutableListOf<Unit>()
        var i = 0
        while (i < word.length) {
            val c = word[i]
            val next = word.getOrNull(i + 1)
            when {
                c in consonants -> {
                    var sound = consonants.getValue(c)
                    if (next == NUKTA) {
                        sound = nuktaForms[c] ?: sound
                        i++
                    }
                    units += Unit(sound, null) // inherent vowel until proven otherwise
                }
                c in vowelSigns -> units.lastOrNull()?.vowel = vowelSigns.getValue(c)
                c == VIRAMA -> units.lastOrNull()?.vowel = ""
                c in independentVowels -> units += Unit(null, independentVowels.getValue(c))
                c == ANUSVARA || c == CHANDRABINDU -> units += Unit("n", "")
                c == VISARGA -> units += Unit("h", "")
                c == NUKTA -> {} // stray nukta: ignore
                else -> units += Unit(c.toString(), "") // Latin letters, digits, punctuation
            }
            i++
        }
        applySchwaDeletion(units)
        return units.joinToString("") { (it.consonant ?: "") + (it.vowel ?: "a") }
    }

    /**
     * Hindi drops the inherent "a" at the end of a word ("चल" -> "chal") and in a
     * vowel-consonant_consonant-vowel position ("नागपुर" -> "naagpur").
     */
    private fun applySchwaDeletion(units: List<Unit>) {
        // Units with vowel == null are consonants still carrying the inherent "a".
        if (units.size > 1 && units.last().vowel == null) units.last().vowel = ""
        for (k in 1 until units.size - 1) {
            val u = units[k]
            if (u.vowel != null) continue
            val prevHasVowel = units[k - 1].vowel != ""
            val next = units[k + 1]
            val nextIsConsonantWithVowel = next.consonant != null && next.vowel != ""
            if (prevHasVowel && nextIsConsonantWithVowel) u.vowel = ""
        }
    }
}

/** Text normalisation shared by the parser and place search. */
object TextNorm {

    /** Lowercase Latin, Devanagari transliterated, punctuation removed, spaces collapsed. */
    fun basic(text: String): String =
        Transliterator.toLatin(text.trim())
            .lowercase()
            .replace(Regex("[^a-z0-9\\s']"), " ")
            .replace("'", "")
            .replace(Regex("\\s+"), " ")
            .trim()

    /**
     * Collapses Hinglish spelling variants: "jaana"/"jana", "chaliye"/"chalie",
     * "dhoondo"/"dhundo". Used only for matching command words.
     */
    fun loose(text: String): String =
        basic(text)
            .replace("aa", "a")
            .replace("ee", "i")
            .replace("oo", "u")

    /**
     * A sound-based key that ignores vowels and common spelling differences, so
     * "Nagpur" == "नागपुर", "Mumbai" == "मुंबई", "Guwahati" == "गुवाहाटी".
     */
    fun phoneticKey(text: String): String {
        // A word-final English "w" is silent: Lucknow, Cawnpore.
        var s = basic(text).replace(Regex("w\\b"), "").replace(" ", "")
        if (s.isEmpty()) return s
        s = s.replace("chh", "C").replace("ch", "C")
            .replace("sh", "s").replace("ph", "f").replace("kh", "k").replace("gh", "g")
            .replace("th", "t").replace("dh", "d").replace("bh", "b").replace("jh", "j")
            .replace("ck", "k").replace("q", "k").replace("x", "ks").replace("z", "j")
            .replace("w", "v").replace("c", "k").replace("C", "c")
        val first = s[0]
        val sb = StringBuilder()
        sb.append(if (first in "aeiou") 'a' else first)
        for (i in 1 until s.length) {
            val ch = s[i]
            if (ch in "aeiouyh") continue
            val out = if (ch == 'm' && s.getOrNull(i + 1)?.let { it == 'b' || it == 'p' } == true) 'n' else ch
            if (sb.last() != out) sb.append(out)
        }
        return sb.toString()
    }
}
