package com.auradrive.core.places

import com.auradrive.core.geo.Geo
import com.auradrive.core.geo.GeoPoint
import com.auradrive.core.text.TextNorm
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kotlin.math.max
import kotlin.math.min

@Serializable
data class Place(
    val name: String,
    val state: String = "",
    val lat: Double,
    val lng: Double,
    val aliases: List<String> = emptyList(),
) {
    val point: GeoPoint get() = GeoPoint(lat, lng)
}

data class PlaceMatch(val place: Place, val score: Double)
data class NearestPlace(val place: Place, val distanceKm: Double)

/**
 * Offline place lookup that tolerates speech-recognition spelling: English names,
 * Devanagari ("पुणे"), old names ("Bombay"), and near-misses ("Nagpure").
 */
class PlaceSearch(places: List<Place>) {

    private class Entry(val place: Place, val names: List<String>, val keys: List<String>)

    private val entries: List<Entry> = places.map { p ->
        val names = (listOf(p.name) + p.aliases + (KNOWN_ALIASES[p.name] ?: emptyList()))
            .map(TextNorm::basic).distinct()
        Entry(p, names, names.map(TextNorm::phoneticKey))
    }

    val size: Int get() = entries.size
    val all: List<Place> get() = entries.map { it.place }

    fun search(query: String, limit: Int = 5): List<PlaceMatch> {
        val q = TextNorm.basic(query)
        if (q.isEmpty()) return emptyList()
        val qKey = TextNorm.phoneticKey(q)
        return entries.asSequence()
            .map { e ->
                val score = e.names.indices.maxOf { i -> score(q, qKey, e.names[i], e.keys[i]) }
                PlaceMatch(e.place, score)
            }
            .filter { it.score > 0.0 }
            .sortedByDescending { it.score }
            .take(limit)
            .toList()
    }

    /** Best match, or null if nothing is close enough to be trusted. */
    fun find(query: String, minScore: Double = MIN_SCORE): PlaceMatch? =
        search(query, 1).firstOrNull()?.takeIf { it.score >= minScore }

    fun nearest(point: GeoPoint): NearestPlace? =
        entries.minByOrNull { Geo.distanceKm(point, it.place.point) }
            ?.let { NearestPlace(it.place, Geo.distanceKm(point, it.place.point)) }

    private fun score(q: String, qKey: String, name: String, key: String): Double {
        if (q == name) return 1.0
        val text = similarity(q, name)
        val sound = if (qKey.length >= 2 && key.length >= 2) similarity(qKey, key) * 0.95 else 0.0
        val contains = when {
            name.split(' ').size > 1 && q.length >= 4 && name.contains(q) -> 0.85
            q.split(' ').size > 1 && name.length >= 4 && Regex("\\b${Regex.escape(name)}\\b").containsMatchIn(q) -> 0.85
            else -> 0.0
        }
        // Text similarity breaks ties between names that sound the same.
        return max(text, max(sound, contains)) + text * 0.001
    }

    companion object {
        const val MIN_SCORE = 0.75

        fun fromJson(json: String): PlaceSearch =
            PlaceSearch(Json { ignoreUnknownKeys = true }.decodeFromString<List<Place>>(json))

        /** Common old / alternate names people still say. */
        val KNOWN_ALIASES = mapOf(
            "Mumbai" to listOf("Bombay"),
            "Kolkata" to listOf("Calcutta"),
            "Chennai" to listOf("Madras"),
            "Pune" to listOf("Poona"),
            "Vadodara" to listOf("Baroda"),
            "Varanasi" to listOf("Banaras", "Benares", "Kashi"),
            "Gurugram" to listOf("Gurgaon"),
            "Thiruvananthapuram" to listOf("Trivandrum"),
            "Kochi" to listOf("Cochin"),
            "Prayagraj" to listOf("Allahabad"),
            "Puducherry" to listOf("Pondicherry"),
            "Pondicherry" to listOf("Puducherry"),
            "Belgaum" to listOf("Belagavi"),
            "Gulbarga" to listOf("Kalaburagi"),
            "Mangalore" to listOf("Mangaluru"),
            "Hubli" to listOf("Hubballi"),
            "Shimoga" to listOf("Shivamogga"),
            "Delhi" to listOf("Dilli"),
            "Kanpur" to listOf("Cawnpore"),
            "Tiruchirappalli" to listOf("Trichy"),
            "Tuticorin" to listOf("Thoothukudi"),
        )

        /** Normalised Levenshtein similarity in [0, 1]. */
        fun similarity(a: String, b: String): Double {
            if (a == b) return 1.0
            val len = max(a.length, b.length)
            if (len == 0) return 1.0
            var prev = IntArray(b.length + 1) { it }
            var cur = IntArray(b.length + 1)
            for (i in 1..a.length) {
                cur[0] = i
                for (j in 1..b.length) {
                    val cost = if (a[i - 1] == b[j - 1]) 0 else 1
                    cur[j] = min(min(cur[j - 1] + 1, prev[j] + 1), prev[j - 1] + cost)
                }
                val tmp = prev; prev = cur; cur = tmp
            }
            return 1.0 - prev[b.length].toDouble() / len
        }
    }
}
