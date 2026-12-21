package com.auradrive.core.assistant

import com.auradrive.core.geo.GeoPoint
import com.auradrive.core.intent.Action
import com.auradrive.core.intent.Intent
import com.auradrive.core.intent.IntentParser
import com.auradrive.core.intent.Lang
import com.auradrive.core.intent.PlaceCategory
import com.auradrive.core.navigation.NavProgress
import com.auradrive.core.navigation.NavigationSession
import com.auradrive.core.places.Place
import com.auradrive.core.places.PlaceSearch
import com.auradrive.core.routing.Route
import com.auradrive.core.routing.Router

enum class MediaCommand { PLAY, PAUSE, NEXT, PREVIOUS, VOLUME_UP, VOLUME_DOWN }

/** What the app should do besides speaking the reply. */
sealed interface Effect {
    data object None : Effect
    data class ShowRoute(val route: Route, val destination: Place) : Effect
    data object ClearRoute : Effect
    data class Media(val command: MediaCommand, val query: String = "") : Effect
    data class ShowNearby(val category: PlaceCategory) : Effect
}

data class Reply(val text: String, val lang: Lang, val intent: Intent, val effect: Effect = Effect.None)

/** Something to announce while driving (turn, arrival, reroute). */
data class NavEvent(val text: String, val lang: Lang, val progress: NavProgress, val newRoute: Route? = null)

/**
 * The brain of the app: takes what the driver said plus the current position and decides
 * what to do and what to say. Pure Kotlin, no Android, fully offline.
 */
class Assistant(private val places: PlaceSearch, private val router: Router) {

    var session: NavigationSession? = null
        private set
    private var destination: Place? = null
    private var navLang = Lang.EN
    private var announcedStep = -1
    private var preAnnouncedStep = -1
    private var offRouteCount = 0

    fun handle(text: String, location: GeoPoint?): Reply {
        val intent = IntentParser.parse(text)
        val say = Phrases(intent.lang)
        fun reply(t: String, effect: Effect = Effect.None) = Reply(t, intent.lang, intent, effect)

        return when (intent.action) {
            Action.NAVIGATE -> navigate(intent, intent.target, location)
            Action.FIND_NEARBY -> reply(say.nearbyNotAvailable(intent.category!!), Effect.ShowNearby(intent.category))
            Action.STOP_NAVIGATION -> {
                val wasActive = session != null
                stopNavigation()
                reply(if (wasActive) say.navigationStopped() else say.noActiveRoute(), Effect.ClearRoute)
            }
            Action.WHERE_AM_I -> {
                val near = location?.let { places.nearest(it) }
                if (near == null) reply(say.noLocation())
                else reply(say.whereAmI(near.place.name, near.distanceKm, near.place.state))
            }
            Action.ROUTE_STATUS -> {
                val s = session
                if (s == null || location == null) reply(say.noActiveRoute())
                else s.update(location).let { reply(say.remaining(s.destinationName, it.remainingKm, it.remainingMin)) }
            }
            Action.PLAY -> reply(say.media("PLAY"), Effect.Media(MediaCommand.PLAY, intent.target))
            Action.PAUSE -> reply(say.media("PAUSE"), Effect.Media(MediaCommand.PAUSE))
            Action.NEXT -> reply(say.media("NEXT"), Effect.Media(MediaCommand.NEXT))
            Action.PREVIOUS -> reply(say.media("PREVIOUS"), Effect.Media(MediaCommand.PREVIOUS))
            Action.VOLUME_UP -> reply(say.media("VOLUME_UP"), Effect.Media(MediaCommand.VOLUME_UP))
            Action.VOLUME_DOWN -> reply(say.media("VOLUME_DOWN"), Effect.Media(MediaCommand.VOLUME_DOWN))
            Action.UNKNOWN -> {
                // A bare place name ("Jaipur", "जयपुर") means "take me there".
                if (intent.target.isNotBlank() && places.find(intent.target, minScore = 0.85) != null) {
                    navigate(intent.copy(action = Action.NAVIGATE), intent.target, location)
                } else {
                    reply(say.notUnderstood())
                }
            }
        }
    }

    private fun navigate(intent: Intent, query: String, location: GeoPoint?): Reply {
        val say = Phrases(intent.lang)
        fun reply(t: String, effect: Effect = Effect.None) = Reply(t, intent.lang, intent, effect)

        val match = places.find(query) ?: return reply(say.placeNotFound(query))
        val place = match.place
        if (location == null) return reply(say.noLocation())
        val route = router.route(location, place.point) ?: return reply(say.noRoute(place.name))

        session = NavigationSession(route, place.name)
        destination = place
        navLang = intent.lang
        announcedStep = 0
        preAnnouncedStep = -1
        offRouteCount = 0
        val firstRoad = route.steps.firstOrNull { it.road.isNotBlank() }?.road
        return reply(
            say.routeReady(place.name, route.distanceKm, route.durationMin, firstRoad),
            Effect.ShowRoute(route, place),
        )
    }

    fun stopNavigation() {
        session = null
        destination = null
    }

    /**
     * Call on every GPS fix while navigating. Returns something to announce, or null.
     * Handles arrival, upcoming road changes, and automatic rerouting.
     */
    fun onLocation(location: GeoPoint): NavEvent? {
        val s = session ?: return null
        val p = s.update(location)
        val say = Phrases(navLang)

        if (p.arrived) {
            stopNavigation()
            return NavEvent(say.arrived(s.destinationName), navLang, p)
        }

        if (p.offRouteKm > NavigationSession.OFF_ROUTE_KM) {
            if (++offRouteCount >= OFF_ROUTE_FIXES) {
                offRouteCount = 0
                val dest = destination ?: return null
                val newRoute = router.route(location, dest.point) ?: return NavEvent(say.rerouting(), navLang, p)
                session = NavigationSession(newRoute, dest.name)
                announcedStep = 0
                preAnnouncedStep = -1
                return NavEvent(say.rerouting(), navLang, session!!.update(location), newRoute)
            }
            return null
        }
        offRouteCount = 0

        if (p.stepIndex != announcedStep && p.currentStep != null) {
            announcedStep = p.stepIndex
            val left = p.kmToNextStep ?: p.remainingKm
            return NavEvent(say.continueOn(p.currentStep.road, left), navLang, p)
        }
        val next = p.nextStep
        val toNext = p.kmToNextStep
        if (next != null && toNext != null && toNext <= PRE_ANNOUNCE_KM && preAnnouncedStep != p.stepIndex + 1) {
            preAnnouncedStep = p.stepIndex + 1
            return NavEvent(say.upcoming(toNext, next.road), navLang, p)
        }
        return null
    }

    private companion object {
        const val OFF_ROUTE_FIXES = 3
        const val PRE_ANNOUNCE_KM = 2.0
    }
}
