package com.auradrive.core

import com.auradrive.core.geo.GeoPoint
import com.auradrive.core.text.TextNorm
import com.auradrive.core.text.Transliterator
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull

class PlaceSearchTest {

    private val places = TestData.places

    @Test fun transliteration() {
        assertEquals("pune le chalo", Transliterator.toLatin("पुणे ले चलो"))
        assertEquals("naagpur", Transliterator.toLatin("नागपुर"))
        assertEquals("gaanaa bajaao", Transliterator.toLatin("गाना बजाओ"))
        assertEquals("aglaa", Transliterator.toLatin("अगला"))
    }

    @Test fun phoneticKeysMatchAcrossScripts() {
        val pairs = listOf(
            "Nagpur" to "नागपुर", "Mumbai" to "मुंबई", "Delhi" to "दिल्ली", "Kolkata" to "कोलकाता",
            "Lucknow" to "लखनऊ", "Guwahati" to "गुवाहाटी", "Hyderabad" to "हैदराबाद", "Bhopal" to "भोपाल",
        )
        for ((en, hi) in pairs) assertEquals(TextNorm.phoneticKey(en), TextNorm.phoneticKey(hi), "$en vs $hi")
    }

    @Test fun findsPlacesHowPeopleSayThem() {
        val cases = mapOf(
            "Pune" to "Pune", "पुणे" to "Pune", "nagpure" to "Nagpur", "जयपुर" to "Jaipur",
            "दिल्ली" to "Delhi", "लखनऊ" to "Lucknow", "Bombay" to "Mumbai", "Calcutta" to "Kolkata",
            "Gurgaon" to "Gurugram", "भोपाल" to "Bhopal", "Vizag" to null,
            "gateway of india" to "Gateway of India", "Banaras" to "Varanasi", "ahmadabad" to "Ahmedabad",
        )
        for ((q, expected) in cases) {
            if (expected == null) continue
            assertEquals(expected, places.find(q)?.place?.name, "query \"$q\" -> ${places.search(q, 3)}")
        }
    }

    @Test fun rejectsNonsense() {
        assertNull(places.find("xyzzy qwerty"))
    }

    @Test fun nearestPlace() {
        assertEquals("Pune", places.nearest(GeoPoint(18.52, 73.85))?.place?.name)
    }
}
