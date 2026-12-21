package com.auradrive.core.routing

import com.auradrive.core.geo.Geo
import com.auradrive.core.geo.GeoPoint

/** One stretch of the route on the same road: "Continue on NH48 for 120 km". */
data class RouteStep(
    val road: String,
    val distanceKm: Double,
    /** Index into [Route.points] where this step begins. */
    val startIndex: Int,
)

data class Route(
    val points: List<GeoPoint>,
    val distanceKm: Double,
    val durationMin: Double,
    val steps: List<RouteStep>,
) {
    /** Main roads in order, for a short "via NH48, NH44" summary. */
    val mainRoads: List<String>
        get() = steps.sortedByDescending { it.distanceKm }.take(3)
            .filter { it.road.isNotBlank() }
            .sortedBy { it.startIndex }
            .map { it.road }
}

/**
 * Anything that can compute a route. The current implementation is [AStarRouter] over the
 * bundled highway graph; a Valhalla-based router can replace it without touching the app.
 */
interface Router {
    fun route(from: GeoPoint, to: GeoPoint): Route?
}

/**
 * Fastest-route A* search over a [RoadGraph]. Edge cost is travel time from
 * [RoadGraph.speedFor]; the heuristic is straight-line distance at the top speed.
 */
class AStarRouter(private val graph: RoadGraph) : Router {

    override fun route(from: GeoPoint, to: GeoPoint): Route? {
        val start = graph.nearestNode(from) ?: return null
        val goal = graph.nearestNode(to) ?: return null
        val path = search(start, goal) ?: return null
        return buildRoute(from, to, path)
    }

    /** Returns the list of edges (by index) from start to goal, or null if unreachable. */
    private fun search(start: Int, goal: Int): List<Int>? {
        if (start == goal) return emptyList()
        val n = graph.nodeCount
        val g = DoubleArray(n) { Double.MAX_VALUE }
        val viaEdge = IntArray(n) { -1 }
        val prevNode = IntArray(n) { -1 }
        val closed = BooleanArray(n)
        val heap = MinHeap()
        val goalLat = graph.lat(goal)
        val goalLng = graph.lng(goal)
        fun h(node: Int) = Geo.distanceKm(graph.lat(node), graph.lng(node), goalLat, goalLng) / RoadGraph.MAX_SPEED_KMH

        g[start] = 0.0
        heap.push(h(start), start)
        while (heap.isNotEmpty()) {
            val cur = heap.pop()
            if (cur == goal) break
            if (closed[cur]) continue
            closed[cur] = true
            for (e in graph.edgesFrom(cur)) {
                val next = graph.edgeTo(e)
                if (closed[next]) continue
                val cost = g[cur] + graph.edgeKm(e) / graph.edgeSpeedKmh(e)
                if (cost < g[next]) {
                    g[next] = cost
                    viaEdge[next] = e
                    prevNode[next] = cur
                    heap.push(cost + h(next), next)
                }
            }
        }
        if (viaEdge[goal] < 0) return null
        val edges = ArrayList<Int>()
        var node = goal
        while (node != start) {
            edges += viaEdge[node]
            node = prevNode[node]
        }
        edges.reverse()
        return edges
    }

    private fun buildRoute(from: GeoPoint, to: GeoPoint, edges: List<Int>): Route {
        val points = ArrayList<GeoPoint>()
        val steps = ArrayList<RouteStep>()
        var totalKm = 0.0
        var totalHours = 0.0

        // Drive (or walk) from the exact start position to the road network.
        points += from
        val startNode = graph.nearestNode(from)!!
        val accessStart = Geo.distanceKm(from, graph.point(startNode))
        totalKm += accessStart
        totalHours += accessStart / ACCESS_SPEED_KMH
        points += graph.point(startNode)

        for (e in edges) {
            val km = graph.edgeKm(e)
            val road = graph.edgeRoad(e)
            totalKm += km
            totalHours += km / graph.edgeSpeedKmh(e)
            val last = steps.lastOrNull()
            if (last != null && (last.road == road || road.isBlank())) {
                steps[steps.lastIndex] = last.copy(distanceKm = last.distanceKm + km)
            } else if (last != null && last.road.isBlank()) {
                steps[steps.lastIndex] = last.copy(road = road, distanceKm = last.distanceKm + km)
            } else {
                steps += RouteStep(road, km, points.lastIndex)
            }
            points += graph.point(graph.edgeTo(e))
        }

        val accessEnd = Geo.distanceKm(points.last(), to)
        totalKm += accessEnd
        totalHours += accessEnd / ACCESS_SPEED_KMH
        points += to

        return Route(points, totalKm, totalHours * 60.0, steps)
    }

    private companion object {
        const val ACCESS_SPEED_KMH = 30.0
    }
}

/** Binary min-heap of (priority, node) without boxing. */
private class MinHeap {
    private var prio = DoubleArray(1024)
    private var node = IntArray(1024)
    private var size = 0

    fun isNotEmpty() = size > 0

    fun push(p: Double, n: Int) {
        if (size == prio.size) {
            prio = prio.copyOf(size * 2); node = node.copyOf(size * 2)
        }
        var i = size++
        while (i > 0) {
            val parent = (i - 1) / 2
            if (prio[parent] <= p) break
            prio[i] = prio[parent]; node[i] = node[parent]; i = parent
        }
        prio[i] = p; node[i] = n
    }

    fun pop(): Int {
        val top = node[0]
        size--
        if (size > 0) {
            val p = prio[size]; val n = node[size]
            var i = 0
            while (true) {
                var child = 2 * i + 1
                if (child >= size) break
                if (child + 1 < size && prio[child + 1] < prio[child]) child++
                if (prio[child] >= p) break
                prio[i] = prio[child]; node[i] = node[child]; i = child
            }
            prio[i] = p; node[i] = n
        }
        return top
    }
}
