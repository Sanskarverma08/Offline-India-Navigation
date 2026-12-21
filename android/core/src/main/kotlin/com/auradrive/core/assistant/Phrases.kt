package com.auradrive.core.assistant

import com.auradrive.core.intent.Lang
import com.auradrive.core.intent.PlaceCategory
import kotlin.math.roundToInt

/**
 * Everything the assistant says, in English and Hindi (Devanagari, so Hindi
 * text-to-speech voices pronounce it naturally).
 */
internal class Phrases(private val lang: Lang) {
    private val hi = lang == Lang.HI

    fun distance(km: Double): String = when {
        km < 1.0 -> {
            val m = ((km * 1000) / 50).roundToInt() * 50
            if (hi) "$m मीटर" else "$m metres"
        }
        km < 10.0 -> {
            val v = String.format(java.util.Locale.ROOT, "%.1f", km).removeSuffix(".0")
            if (hi) "$v किलोमीटर" else "$v kilometres"
        }
        else -> if (hi) "${km.roundToInt()} किलोमीटर" else "${km.roundToInt()} kilometres"
    }

    fun duration(min: Double): String {
        val total = min.roundToInt().coerceAtLeast(1)
        val h = total / 60
        val m = total % 60
        return if (hi) {
            listOfNotNull(if (h > 0) "$h घंटे" else null, if (m > 0) "$m मिनट" else null).joinToString(" ")
        } else {
            listOfNotNull(
                if (h > 0) "$h hour${if (h > 1) "s" else ""}" else null,
                if (m > 0) "$m minute${if (m > 1) "s" else ""}" else null,
            ).joinToString(" ")
        }
    }

    private fun road(name: String) = name.ifBlank { if (hi) "स्थानीय सड़क" else "the local road" }

    fun routeReady(dest: String, km: Double, min: Double, firstRoad: String?): String {
        val start = firstRoad?.takeIf { it.isNotBlank() }
        return if (hi) {
            "$dest के लिए रास्ता तैयार है। दूरी ${distance(km)}, लगभग ${duration(min)}।" +
                (start?.let { " $it से शुरू कीजिए।" } ?: "")
        } else {
            "Route to $dest ready. ${distance(km)}, about ${duration(min)}." +
                (start?.let { " Start on $it." } ?: "")
        }
    }

    fun continueOn(roadName: String, km: Double) =
        if (hi) "अब ${road(roadName)} पर ${distance(km)} तक चलते रहिए।"
        else "Continue on ${road(roadName)} for ${distance(km)}."

    fun upcoming(km: Double, roadName: String) =
        if (hi) "${distance(km)} बाद ${road(roadName)} पर जाइए।"
        else "In ${distance(km)}, take ${road(roadName)}."

    fun arrived(dest: String) = if (hi) "आप $dest पहुँच गए हैं।" else "You have arrived at $dest."
    fun rerouting() = if (hi) "आप रास्ते से हट गए हैं। नया रास्ता ढूँढ रहा हूँ।" else "You are off the route. Finding a new route."
    fun remaining(dest: String, km: Double, min: Double) =
        if (hi) "$dest अभी ${distance(km)} दूर है, लगभग ${duration(min)} और लगेंगे।"
        else "$dest is ${distance(km)} away, about ${duration(min)} more."
    fun noActiveRoute() = if (hi) "अभी कोई रास्ता चालू नहीं है।" else "There is no active route."
    fun navigationStopped() = if (hi) "नेविगेशन बंद कर दिया।" else "Navigation stopped."
    fun noLocation() = if (hi) "अभी आपकी लोकेशन नहीं मिली है। GPS का इंतज़ार कर रहा हूँ।" else "I don't have your location yet. Waiting for GPS."
    fun placeNotFound(q: String) = if (hi) "$q ऑफ़लाइन मैप में नहीं मिला।" else "I couldn't find $q in the offline map."
    fun noRoute(dest: String) = if (hi) "$dest के लिए सड़क का रास्ता नहीं मिला।" else "I couldn't find a road route to $dest."
    fun whereAmI(place: String, km: Double, state: String) =
        if (km < 5) (if (hi) "आप $place, $state में हैं।" else "You are in $place, $state.")
        else (if (hi) "आप $place से लगभग ${distance(km)} दूर हैं।" else "You are about ${distance(km)} from $place.")
    fun notUnderstood() = if (hi) "माफ़ कीजिए, समझ नहीं पाया। फिर से बोलिए।" else "Sorry, I didn't understand. Please try again."

    fun nearbyNotAvailable(category: PlaceCategory) =
        if (hi) "${categoryName(category)} की जानकारी अभी ऑफ़लाइन मैप में नहीं है। यह जल्द आएगी।"
        else "Offline data for ${categoryName(category)} isn't installed yet. It's coming soon."

    fun media(action: String) = when (action) {
        "PLAY" -> if (hi) "गाना चला रहा हूँ।" else "Playing music."
        "PAUSE" -> if (hi) "गाना रोक दिया।" else "Music paused."
        "NEXT" -> if (hi) "अगला गाना।" else "Next track."
        "PREVIOUS" -> if (hi) "पिछला गाना।" else "Previous track."
        "VOLUME_UP" -> if (hi) "आवाज़ बढ़ा दी।" else "Volume up."
        "VOLUME_DOWN" -> if (hi) "आवाज़ कम कर दी।" else "Volume down."
        else -> ""
    }

    private fun categoryName(c: PlaceCategory) = when (c) {
        PlaceCategory.FUEL -> if (hi) "पेट्रोल पंप" else "petrol pumps"
        PlaceCategory.EV_CHARGING -> if (hi) "चार्जिंग स्टेशन" else "EV charging stations"
        PlaceCategory.FOOD -> if (hi) "ढाबे" else "dhabas and restaurants"
        PlaceCategory.HOSPITAL -> if (hi) "अस्पताल" else "hospitals"
        PlaceCategory.ATM -> if (hi) "एटीएम" else "ATMs"
        PlaceCategory.TOILET -> if (hi) "शौचालय" else "toilets"
        PlaceCategory.PARKING -> if (hi) "पार्किंग" else "parking"
        PlaceCategory.MECHANIC -> if (hi) "मैकेनिक" else "mechanics"
        PlaceCategory.POLICE -> if (hi) "पुलिस स्टेशन" else "police stations"
    }
}
