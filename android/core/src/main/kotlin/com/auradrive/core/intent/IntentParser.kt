package com.auradrive.core.intent

import com.auradrive.core.text.TextNorm
import com.auradrive.core.text.Transliterator

enum class Action {
    NAVIGATE, FIND_NEARBY, STOP_NAVIGATION, WHERE_AM_I, ROUTE_STATUS,
    PLAY, PAUSE, NEXT, PREVIOUS, VOLUME_UP, VOLUME_DOWN,
    UNKNOWN,
}

/** Language to answer in: whatever the driver spoke. */
enum class Lang { EN, HI }

enum class PlaceCategory(val keywords: List<String>) {
    FUEL(listOf("petrol pump", "petrol", "diesel", "fuel", "gas station", "cng", "pump")),
    EV_CHARGING(listOf("ev charging", "charging station", "charging", "charger")),
    FOOD(listOf("dhaba", "restaurant", "khana", "food", "hotel", "canteen")),
    HOSPITAL(listOf("hospital", "aspatal", "clinic", "doctor", "dawakhana")),
    ATM(listOf("atm", "bank")),
    TOILET(listOf("toilet", "washroom", "restroom", "bathroom", "shauchalay")),
    PARKING(listOf("truck parking", "parking")),
    MECHANIC(listOf("mechanic", "mistri", "puncture", "tyre", "tire", "garage", "repair")),
    POLICE(listOf("police station", "police", "thana")),
}

data class Intent(
    val action: Action,
    val target: String = "",
    val category: PlaceCategory? = null,
    val lang: Lang = Lang.EN,
    val raw: String = "",
    val confidence: Double = 0.0,
)

/**
 * Turns a spoken command (English, Hindi in Devanagari, or Hinglish in Latin script)
 * into an [Intent]. Fully offline, rule-based, no network.
 *
 * Everything is first normalised to loose Latin text ("नागपुर ले चलो" -> "nagpur le chalo"),
 * so one set of rules covers all three ways of speaking.
 */
object IntentParser {

    private val fillers = listOf(
        "hey aura", "ok aura", "okay aura", "aura",
        "can you", "could you", "would you", "will you",
        "please", "plz", "pls", "kripya", "jara", "zara", "bhaiya", "bhai", "yar", "ji",
        "uh", "um", "umm", "hmm", "ah", "okay", "ok", "hey", "just",
    ).map { Regex("\\b$it\\b") }

    private val hinglishMarkers = Regex(
        "\\b(chalo|chal|chalie|chaliye|jana|jao|hai|hain|hun|karo|kar|kahan|kidhar|mujhe|hume|" +
            "gana|gane|bajao|lagao|sunao|chalao|awaz|avaz|rasta|batao|dikhao|band|kitna|kitni|agla|pichhla|" +
            "najdiki|nazdiki|pas|dhundo|dhundho|ka|ki|ke|ko|par|pe|mein|tak)\\b",
    )

    // ---- word groups -------------------------------------------------------
    private val music = Regex("\\b(song|songs|track|music|gana|gane|geet|audio|radio)\\b")
    private val volumeWord = Regex("\\b(volume|a[wv]a[zj]|sound)\\b")
    private val upWord = Regex("\\b(up|increase|raise|high|ba(rh|dh|d|r)a\\w*|tez|tej|jyada|zyada|upar)\\b")
    private val downWord = Regex("\\b(down|lower|decrease|reduce|low|kam|dhim\\w*|dhire|halki|niche)\\b")
    private val nextWord = Regex("\\b(next|skip|agl?a|dusra)\\b")
    private val prevWord = Regex("\\b(previous|prev|last|pichh?l?a|pehle wala)\\b")
    private val stopWord = Regex("\\b(pause|stop|band|ruk\\w*|rok\\w*|chup|mute|bas)\\b")
    private val nearbyStrong = Regex(
        "\\b(nearest|nearby|near|closest|next|agl?a|pas|pass|najdik\\w*|nazdik\\w*|around|aas pas|as pas)\\b",
    )
    private val nearbyWeak = Regex(
        "\\b(kahan|kidhar|where|find|search|show|dhu?n?dh?o|dhundh\\w*|khoj\\w*|batao|dikhao|how far|kitna dur|kitni dur)\\b",
    )
    private val stopwords = Regex(
        "\\b(is|the|a|an|me|my|to|for|of|ka|ki|ke|ko|hai|hain|he|koi|kya|kaun|sa|si|se|sabse|mein|mai|" +
            "par|pe|karo|kar|do|dena|wala|wali|tell|any|there|chahiye|ho|take|navigate|go|le|chalo|jana)\\b",
    )

    private val navigatePatterns = listOf(
        Regex("\\b(?:navigate|drive|go|head|take me|get me|directions?|route|way)\\s+(?:to|towards?|for|till)\\s+(.+)"),
        Regex("\\bhow (?:do i|to|can i|can we|do we) (?:get|go|reach|drive)(?: to)?\\s+(.+)"),
        Regex("\\b(?:take me|navigate|navigation|directions?)\\s+(.+)"),
        Regex("^(?:chalo|chalie|chaliye|chalte hain)\\s+(.+)$"),
        Regex(
            "^(.+?)\\s+(?:(?:par|pe|mein|me|ko|tak)\\s+)?(?:le chal\\w*|chal(?:o|ie|iye|enge|na)?|" +
                "jana|jao|jaenge|jayenge|jaunga|pahunch\\w*|nikal\\w*)(?:\\s.*)?$",
        ),
        Regex("^(.+?)\\s+(?:ka|ki|ke)\\s+(?:rasta|raste|route|direction\\w*|taraf|liye)\\b.*$"),
    )

    private val leadingPronoun = Regex("^(mujhe|mujhko|muje|hume|humko|hamein|hame|hum|main|mai)\\s+")
    private val targetEdges = Regex("^(to|the|a)\\s+|\\s+(par|pe|mein|me|ko|tak|ki taraf|abhi|jaldi|now)$")

    fun parse(raw: String): Intent {
        val lang = detectLang(raw)
        var t = TextNorm.loose(raw)
        for (f in fillers) t = t.replace(f, " ")
        t = t.replace(Regex("\\s+"), " ").trim()

        fun result(action: Action, target: String = "", category: PlaceCategory? = null, confidence: Double = 0.9) =
            Intent(action, titleCase(target), category, lang, raw, confidence)

        if (t.isEmpty()) return Intent(Action.UNKNOWN, lang = lang, raw = raw)

        // 1. Stop navigation
        if (Regex("\\b(stop|cancel|end|exit|close)\\b.*\\b(navigation|route|trip|directions?)\\b").containsMatchIn(t) ||
            Regex("\\b(navigation|rasta|route|safar|yatra|trip)\\b.*\\b(band|khatam|cancel|rok\\w*|stop)\\b").containsMatchIn(t)
        ) return result(Action.STOP_NAVIGATION)

        // 2. Where am I
        if (Regex("\\bwhere am i\\b|\\b(my|current) location\\b|\\b(main|mai|mein|hum|ham) (abhi )?kahan (hun|hu|hai|hain|he|par|pe)\\b|\\b(ye|yeh) (kaun|kon) si jagah").containsMatchIn(t)) {
            return result(Action.WHERE_AM_I)
        }

        // 3. Volume
        val hasVolume = volumeWord.containsMatchIn(t)
        if ((hasVolume && upWord.containsMatchIn(t)) || Regex("\\b(louder|turn it up)\\b").containsMatchIn(t)) {
            return result(Action.VOLUME_UP)
        }
        if ((hasVolume && downWord.containsMatchIn(t)) || Regex("\\b(quieter|softer|turn it down)\\b").containsMatchIn(t)) {
            return result(Action.VOLUME_DOWN)
        }

        // 4. Nearby places ("nearest petrol pump", "agla dhaba kahan hai", "अस्पताल कहाँ है")
        val category = detectCategory(t)
        if (category != null) {
            var residual = t
            category.keywords.forEach { residual = residual.replace(Regex("\\b$it\\b"), " ") }
            residual = residual.replace(nearbyStrong, " ").replace(nearbyWeak, " ").replace(stopwords, " ")
                .replace(Regex("\\s+"), " ").trim()
            if (residual.isEmpty() || nearbyStrong.containsMatchIn(t)) {
                return result(Action.FIND_NEARBY, residual, category)
            }
        }

        // 5. Media
        val hasMusic = music.containsMatchIn(t)
        if ((hasMusic && nextWord.containsMatchIn(t)) || Regex("^(skip|next)( (it|this|one))?$|\\bskip (this|it)\\b").containsMatchIn(t)) {
            return result(Action.NEXT)
        }
        if ((hasMusic && prevWord.containsMatchIn(t)) || Regex("^(previous|go back|back)$").containsMatchIn(t)) {
            return result(Action.PREVIOUS)
        }
        if (stopWord.containsMatchIn(t) && (hasMusic || t.split(' ').size <= 2)) {
            return result(Action.PAUSE)
        }
        Regex("^(?:play|put on|start playing|listen to)\\b\\s*(.*)$").find(t)?.let {
            return result(Action.PLAY, cleanMusicTarget(it.groupValues[1]))
        }
        Regex("^(.*?)\\s*\\b(?:baja\\w*|laga\\w*|suna\\w*|chalu kar\\w*|on kar\\w*)$").find(t)?.let {
            return result(Action.PLAY, cleanMusicTarget(it.groupValues[1]))
        }
        if (hasMusic) {
            Regex("^(.*?)\\s*\\bchala\\w*$").find(t)?.let { return result(Action.PLAY, cleanMusicTarget(it.groupValues[1])) }
        }

        // 6. Remaining distance / time
        if (Regex("\\bhow (far|long|much (time|distance|longer))\\b|\\beta\\b|\\b(time|distance) left\\b|\\bremaining\\b|\\bkitn[ai] (dur|der|time|samay|aur|bacha)\\b|\\bkab (tak )?pahunch").containsMatchIn(t)) {
            return result(Action.ROUTE_STATUS)
        }

        // 7. Navigate
        val navText = t.replace(leadingPronoun, "")
        for (p in navigatePatterns) {
            val m = p.find(navText) ?: continue
            val target = cleanTarget(m.groupValues[1])
            if (target.isNotEmpty()) return result(Action.NAVIGATE, target)
        }

        return Intent(Action.UNKNOWN, target = titleCase(t), lang = lang, raw = raw, confidence = 0.0)
    }

    fun detectCategory(looseText: String): PlaceCategory? =
        PlaceCategory.entries.firstOrNull { c -> c.keywords.any { Regex("\\b$it\\b").containsMatchIn(looseText) } }

    private fun detectLang(raw: String): Lang =
        if (Transliterator.containsDevanagari(raw) || hinglishMarkers.containsMatchIn(TextNorm.loose(raw))) Lang.HI else Lang.EN

    private fun cleanTarget(s: String): String {
        var t = s.trim()
        repeat(3) { t = t.replace(targetEdges, "").trim() }
        return t
    }

    private fun cleanMusicTarget(s: String): String =
        s.replace(music, " ")
            .replace(Regex("\\b(some|the|a|by|of|ke|ka|ki|koi|kuch|wala|wale|mera|meri|favourite|favorite)\\b"), " ")
            .replace(Regex("\\s+"), " ").trim()

    private fun titleCase(s: String): String =
        s.split(' ').filter { it.isNotEmpty() }.joinToString(" ") { w -> w.replaceFirstChar { it.uppercase() } }
}
