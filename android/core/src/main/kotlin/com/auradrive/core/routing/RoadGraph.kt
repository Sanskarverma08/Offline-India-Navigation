package com.auradrive.core.routing

import com.auradrive.core.geo.Geo
import com.auradrive.core.geo.GeoPoint
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kotlin.math.floor

/**
 * Road network stored in compact arrays (adjacency in CSR form), so a highway graph
 * of ~100k nodes fits comfortably in the memory of a 2 GB car head unit.
 */
class RoadGraph private constructor(
    private val lat: DoubleArray,
    private val lng: DoubleArray,
    private val adjStart: IntArray,
    private val adjTo: IntArray,
    private val adjKm: DoubleArray,
    private val adjRoad: IntArray,
    private val roadNames: Array<String>,
) {
    val nodeCount: Int get() = lat.size
    val edgeCount: Int get() = adjTo.size

    /** Connected-component id per node (treating every road as two-way). */
    private val component = IntArray(nodeCount)
    val mainComponent: Int

    private val grid = HashMap<Long, IntArray>()

    init {
        mainComponent = computeComponents()
        buildGrid()
    }

    fun point(node: Int) = GeoPoint(lat[node], lng[node])
    fun lat(node: Int) = lat[node]
    fun lng(node: Int) = lng[node]
    fun componentOf(node: Int) = component[node]

    internal fun edgesFrom(node: Int): IntRange = adjStart[node] until adjStart[node + 1]
    internal fun edgeTo(edge: Int) = adjTo[edge]
    internal fun edgeKm(edge: Int) = adjKm[edge]
    internal fun edgeRoad(edge: Int): String = roadNames[adjRoad[edge]]
    internal fun edgeSpeedKmh(edge: Int): Double = speedFor(roadNames[adjRoad[edge]])

    /**
     * Nearest node to [p]. By default only nodes of the largest connected network are
     * considered, so a route never starts on an isolated fragment of road.
     */
    fun nearestNode(p: GeoPoint, mainNetworkOnly: Boolean = true): Int? {
        val cx = cell(p.lng)
        val cy = cell(p.lat)
        var best = -1
        var bestKm = Double.MAX_VALUE
        var foundAtRing = -1
        for (r in 0..MAX_RING) {
            if (foundAtRing >= 0 && r > foundAtRing + 1) break
            for (x in cx - r..cx + r) for (y in cy - r..cy + r) {
                if (r > 0 && x != cx - r && x != cx + r && y != cy - r && y != cy + r) continue
                val nodes = grid[key(x, y)] ?: continue
                for (n in nodes) {
                    if (mainNetworkOnly && component[n] != mainComponent) continue
                    val d = Geo.distanceKm(p.lat, p.lng, lat[n], lng[n])
                    if (d < bestKm) {
                        bestKm = d; best = n
                    }
                }
            }
            if (best >= 0 && foundAtRing < 0) foundAtRing = r
        }
        return best.takeIf { it >= 0 }
    }

    private fun computeComponents(): Int {
        val parent = IntArray(nodeCount) { it }
        fun find(x: Int): Int {
            var r = x
            while (parent[r] != r) r = parent[r]
            var c = x
            while (parent[c] != r) { val n = parent[c]; parent[c] = r; c = n }
            return r
        }
        for (n in 0 until nodeCount) for (e in edgesFrom(n)) {
            val a = find(n); val b = find(adjTo[e])
            if (a != b) parent[a] = b
        }
        val sizes = HashMap<Int, Int>()
        for (n in 0 until nodeCount) {
            component[n] = find(n)
            sizes.merge(component[n], 1, Int::plus)
        }
        return sizes.maxByOrNull { it.value }?.key ?: 0
    }

    private fun buildGrid() {
        val buckets = HashMap<Long, MutableList<Int>>()
        for (n in 0 until nodeCount) {
            buckets.getOrPut(key(cell(lng[n]), cell(lat[n]))) { mutableListOf() }.add(n)
        }
        buckets.forEach { (k, v) -> grid[k] = v.toIntArray() }
    }

    companion object {
        private const val CELL_DEG = 0.25
        private const val MAX_RING = 40 // ~10 degrees

        private fun cell(deg: Double) = floor(deg / CELL_DEG).toInt()
        private fun key(x: Int, y: Int) = (x.toLong() shl 32) or (y.toLong() and 0xffffffffL)

        /** Fastest speed any road can have; keeps the A* heuristic admissible. */
        const val MAX_SPEED_KMH = 80.0

        /** Rough average speeds by road class, used for ETAs and fastest-route choice. */
        fun speedFor(roadName: String): Double {
            val n = roadName.lowercase()
            return when {
                "expressway" in n -> 80.0
                Regex("\\b(nh|ah)\\s?-?\\d|national highway").containsMatchIn(n) -> 60.0
                Regex("\\bsh\\s?-?\\d|state highway").containsMatchIn(n) -> 45.0
                Regex("\\bmdr\\b").containsMatchIn(n) -> 35.0
                n.isBlank() -> 40.0
                else -> 45.0
            }
        }

        @Serializable
        private class GraphJson(val nodes: List<NodeJson>, val edges: List<EdgeJson>)

        @Serializable
        private class NodeJson(val id: String, val lat: Double, val lng: Double)

        @Serializable
        private class EdgeJson(
            val from: String,
            val to: String,
            val weight: Double,
            val name: String = "",
            val oneway: Boolean = false,
        )

        /** Loads the graph format produced by the web prototype's data scripts. */
        fun fromJson(json: String): RoadGraph {
            val data = Json { ignoreUnknownKeys = true }.decodeFromString<GraphJson>(json)
            val index = HashMap<String, Int>(data.nodes.size * 2)
            val lat = DoubleArray(data.nodes.size)
            val lng = DoubleArray(data.nodes.size)
            data.nodes.forEachIndexed { i, n ->
                index[n.id] = i; lat[i] = n.lat; lng[i] = n.lng
            }
            val roadIndex = HashMap<String, Int>()
            val roads = ArrayList<String>()
            fun roadId(name: String) = roadIndex.getOrPut(name.trim()) { roads.add(name.trim()); roads.size - 1 }

            // (from, to, km, road) for every directed edge
            val from = ArrayList<Int>(); val to = ArrayList<Int>()
            val km = ArrayList<Double>(); val road = ArrayList<Int>()
            for (e in data.edges) {
                val a = index[e.from] ?: continue
                val b = index[e.to] ?: continue
                val r = roadId(e.name)
                from += a; to += b; km += e.weight; road += r
                if (!e.oneway) { from += b; to += a; km += e.weight; road += r }
            }
            val n = lat.size
            val start = IntArray(n + 1)
            for (a in from) start[a + 1]++
            for (i in 0 until n) start[i + 1] += start[i]
            val fill = start.copyOf()
            val adjTo = IntArray(from.size); val adjKm = DoubleArray(from.size); val adjRoad = IntArray(from.size)
            for (i in from.indices) {
                val slot = fill[from[i]]++
                adjTo[slot] = to[i]; adjKm[slot] = km[i]; adjRoad[slot] = road[i]
            }
            return RoadGraph(lat, lng, start, adjTo, adjKm, adjRoad, roads.toTypedArray())
        }
    }
}
