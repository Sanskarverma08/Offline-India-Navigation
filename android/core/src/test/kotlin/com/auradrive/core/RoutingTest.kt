package com.auradrive.core

import com.auradrive.core.assistant.Assistant
import com.auradrive.core.assistant.Effect
import com.auradrive.core.geo.GeoPoint
import com.auradrive.core.intent.Lang
import com.auradrive.core.navigation.NavigationSession
import com.auradrive.core.places.PlaceSearch
import com.auradrive.core.routing.AStarRouter
import com.auradrive.core.routing.RoadGraph
import java.io.File
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertIs
import kotlin.test.assertNotNull
import kotlin.test.assertTrue

object TestData {
    private val dir = File(System.getProperty("auradrive.mapDir") ?: error("auradrive.mapDir not set"))
    val places: PlaceSearch by lazy { PlaceSearch.fromJson(File(dir, "india-places.json").readText()) }
    val graph: RoadGraph by lazy { RoadGraph.fromJson(File(dir, "city-graph.json").readText()) }
    val router: AStarRouter by lazy { AStarRouter(graph) }

    val DELHI = GeoPoint(28.6139, 77.2090)
    val JAIPUR = GeoPoint(26.9124, 75.7873)
    val MUMBAI = GeoPoint(19.0760, 72.8777)
    val PUNE = GeoPoint(18.5204, 73.8567)
}

class RoutingTest {

    @Test fun graphLoads() {
        val g = TestData.graph
        assertTrue(g.nodeCount > 50_000, "nodes: ${g.nodeCount}")
        assertTrue(g.edgeCount > 100_000, "directed edges: ${g.edgeCount}")
    }

    @Test fun delhiToJaipur() {
        val r = assertNotNull(TestData.router.route(TestData.DELHI, TestData.JAIPUR))
        assertTrue(r.distanceKm in 220.0..360.0, "distance ${r.distanceKm}")
        assertTrue(r.durationMin in 180.0..480.0, "duration ${r.durationMin}")
        assertTrue(r.steps.isNotEmpty())
    }

    @Test fun mumbaiToPune() {
        val r = assertNotNull(TestData.router.route(TestData.MUMBAI, TestData.PUNE))
        assertTrue(r.distanceKm in 110.0..200.0, "distance ${r.distanceKm}")
    }

    @Test fun navigationProgress() {
        val r = assertNotNull(TestData.router.route(TestData.MUMBAI, TestData.PUNE))
        val s = NavigationSession(r, "Pune")
        val atStart = s.update(r.points.first())
        assertTrue(atStart.remainingKm > r.distanceKm * 0.8, "remaining at start ${atStart.remainingKm}")
        val mid = r.points[r.points.size / 2]
        val atMid = s.update(mid)
        assertTrue(atMid.remainingKm < atStart.remainingKm)
        assertTrue(atMid.offRouteKm < 0.05)
        assertTrue(s.update(r.points.last()).arrived)
    }

    @Test fun assistantPlansRouteInHindi() {
        val a = Assistant(TestData.places, TestData.router)
        val reply = a.handle("जयपुर ले चलो", TestData.DELHI)
        assertEquals(Lang.HI, reply.lang)
        assertIs<Effect.ShowRoute>(reply.effect)
        assertTrue("रास्ता" in reply.text, reply.text)
        assertNotNull(a.session)
    }

    @Test fun assistantNeedsLocation() {
        val a = Assistant(TestData.places, TestData.router)
        val reply = a.handle("navigate to Pune", null)
        assertEquals(Effect.None, reply.effect)
        assertTrue("GPS" in reply.text)
    }

    @Test fun bareCityNameNavigates() {
        val a = Assistant(TestData.places, TestData.router)
        assertIs<Effect.ShowRoute>(a.handle("Jaipur", TestData.DELHI).effect)
    }

    @Test fun announcesArrival() {
        val a = Assistant(TestData.places, TestData.router)
        val route = (a.handle("navigate to Pune", TestData.MUMBAI).effect as Effect.ShowRoute).route
        val event = assertNotNull(a.onLocation(route.points.last()))
        assertTrue("arrived" in event.text, event.text)
    }
}
