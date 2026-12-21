package com.auradrive.core.navigation

import com.auradrive.core.geo.Geo
import com.auradrive.core.geo.GeoPoint
import com.auradrive.core.routing.Route
import com.auradrive.core.routing.RouteStep

data class NavProgress(
    val remainingKm: Double,
    val remainingMin: Double,
    /** How far the car is from the route line. */
    val offRouteKm: Double,
    val stepIndex: Int,
    val currentStep: RouteStep?,
    val nextStep: RouteStep?,
    /** Distance until [nextStep] begins. */
    val kmToNextStep: Double?,
    val arrived: Boolean,
)

/** Follows the car along a [Route] as GPS positions arrive. */
class NavigationSession(val route: Route, val destinationName: String) {

    private val points = route.points
    private val cumKm = DoubleArray(points.size).also { c ->
        for (i in 1 until points.size) c[i] = c[i - 1] + Geo.distanceKm(points[i - 1], points[i])
    }
    private val geometricTotal = cumKm.lastOrNull() ?: 0.0
    private var segment = 0

    fun update(p: GeoPoint): NavProgress {
        segment = snap(p)
        val segEnd = (segment + 1).coerceAtMost(points.lastIndex)
        val remaining = (geometricTotal - cumKm[segEnd]) + Geo.distanceKm(p, points[segEnd])
        val offRoute = if (points.size < 2) 0.0 else Geo.distanceToSegmentKm(p, points[segment], points[segEnd])
        val stepIdx = route.steps.indexOfLast { it.startIndex <= segment }.coerceAtLeast(0)
        val next = route.steps.getOrNull(stepIdx + 1)
        val kmToNext = next?.let { (cumKm[it.startIndex] - cumKm[segEnd]).coerceAtLeast(0.0) + Geo.distanceKm(p, points[segEnd]) }
        val ratio = if (geometricTotal > 0) remaining / geometricTotal else 0.0
        return NavProgress(
            remainingKm = remaining,
            remainingMin = route.durationMin * ratio,
            offRouteKm = offRoute,
            stepIndex = stepIdx,
            currentStep = route.steps.getOrNull(stepIdx),
            nextStep = next,
            kmToNextStep = kmToNext,
            arrived = remaining < ARRIVAL_KM,
        )
    }

    /** Closest segment, searching near the last known position first. */
    private fun snap(p: GeoPoint): Int {
        if (points.size < 2) return 0
        fun best(range: IntRange): Pair<Int, Double> {
            var bi = range.first; var bd = Double.MAX_VALUE
            for (i in range) {
                val d = Geo.distanceToSegmentKm(p, points[i], points[i + 1])
                if (d < bd) { bd = d; bi = i }
            }
            return bi to bd
        }
        val last = points.size - 2
        val local = best((segment - 5).coerceAtLeast(0)..(segment + 300).coerceAtMost(last))
        return if (local.second < 1.0) local.first else best(0..last).first
    }

    companion object {
        const val ARRIVAL_KM = 0.15
        const val OFF_ROUTE_KM = 0.5
    }
}
