package com.auradrive.core

import com.auradrive.core.intent.Action
import com.auradrive.core.intent.Action.*
import com.auradrive.core.intent.IntentParser
import com.auradrive.core.intent.Lang
import com.auradrive.core.intent.PlaceCategory
import kotlin.test.Test
import kotlin.test.assertEquals

class IntentParserTest {

    private fun check(input: String, action: Action, target: String? = null) {
        val i = IntentParser.parse(input)
        assertEquals(action, i.action, "action for \"$input\" (cleaned target: ${i.target})")
        if (target != null) assertEquals(target, i.target, "target for \"$input\"")
    }

    @Test fun englishNavigation() {
        check("Navigate to Pune", NAVIGATE, "Pune")
        check("uh take me to Gateway of India please", NAVIGATE, "Gateway Of India")
        check("Hey Aura, directions to Jaipur", NAVIGATE, "Jaipur")
        check("how do I get to Nagpur", NAVIGATE, "Nagpur")
        check("drive to New Delhi", NAVIGATE, "New Delhi")
    }

    @Test fun hinglishNavigation() {
        check("Nagpur chalo", NAVIGATE, "Nagpur")
        check("pune le chalo", NAVIGATE, "Pune")
        check("mujhe jaipur jaana hai", NAVIGATE, "Jaipur")
        check("delhi tak le chalo bhai", NAVIGATE, "Delhi")
        check("agra ka rasta batao", NAVIGATE, "Agra")
        check("chalo lucknow", NAVIGATE, "Lucknow")
    }

    @Test fun devanagariNavigation() {
        check("नागपुर ले चलो", NAVIGATE, "Nagpur")
        check("मुझे जयपुर जाना है", NAVIGATE)
        check("आगरा का रास्ता बताओ", NAVIGATE)
    }

    @Test fun nearby() {
        val cases = mapOf(
            "nearest petrol pump" to PlaceCategory.FUEL,
            "agla petrol pump kahan hai" to PlaceCategory.FUEL,
            "dhaba dhundo" to PlaceCategory.FOOD,
            "अस्पताल कहाँ है" to PlaceCategory.HOSPITAL,
            "पास में पेट्रोल पंप" to PlaceCategory.FUEL,
            "find a mechanic" to PlaceCategory.MECHANIC,
            "take me to the nearest hospital" to PlaceCategory.HOSPITAL,
        )
        for ((input, cat) in cases) {
            val i = IntentParser.parse(input)
            assertEquals(FIND_NEARBY, i.action, "action for \"$input\"")
            assertEquals(cat, i.category, "category for \"$input\"")
        }
        // A named place that happens to contain a category word is still a destination.
        check("navigate to Apollo Hospital Chennai", NAVIGATE, "Apollo Hospital Chennai")
    }

    @Test fun media() {
        check("play some music", PLAY, "")
        check("play arijit singh", PLAY, "Arijit Singh")
        check("gaana bajao", PLAY)
        check("arijit singh ke gaane bajao", PLAY, "Arijit Singh")
        check("गाना बजाओ", PLAY)
        check("pause", PAUSE)
        check("gaana band karo", PAUSE)
        check("next song", NEXT)
        check("agla gaana", NEXT)
        check("अगला गाना", NEXT)
        check("pichla gaana", PREVIOUS)
        check("पिछला गाना", PREVIOUS)
        check("volume up", VOLUME_UP)
        check("awaaz badhao", VOLUME_UP)
        check("आवाज़ बढ़ाओ", VOLUME_UP)
        check("awaz kam karo", VOLUME_DOWN)
        check("turn the volume down", VOLUME_DOWN)
    }

    @Test fun navigationControl() {
        check("stop navigation", STOP_NAVIGATION)
        check("navigation band karo", STOP_NAVIGATION)
        check("where am I", WHERE_AM_I)
        check("main kahan hoon", WHERE_AM_I)
        check("मैं कहाँ हूँ", WHERE_AM_I)
        check("how far is it", ROUTE_STATUS)
        check("kitna door hai", ROUTE_STATUS)
        check("kab tak pahunchenge", ROUTE_STATUS)
    }

    @Test fun languageDetection() {
        assertEquals(Lang.EN, IntentParser.parse("navigate to Pune").lang)
        assertEquals(Lang.HI, IntentParser.parse("pune le chalo").lang)
        assertEquals(Lang.HI, IntentParser.parse("पुणे ले चलो").lang)
    }

    @Test fun unknown() {
        check("", UNKNOWN)
        check("what is the meaning of life", UNKNOWN)
    }
}
