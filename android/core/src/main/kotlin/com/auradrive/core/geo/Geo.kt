package com.auradrive.core.geo

import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.sin
import kotlin.math.sqrt

data class GeoPoint(val lat: Double, val lng: Double)

object Geo {
    private const val EARTH_RADIUS_KM = 6371.0

    /** Great-circle distance in kilometres. */
    fun distanceKm(aLat: Double, aLng: Double, bLat: Double, bLng: Double): Double {
        val dLat = Math.toRadians(bLat - aLat)
        val dLng = Math.toRadians(bLng - aLng)
        val h = sin(dLat / 2).let { it * it } +
            cos(Math.toRadians(aLat)) * cos(Math.toRadians(bLat)) * sin(dLng / 2).let { it * it }
        return EARTH_RADIUS_KM * 2 * atan2(sqrt(h), sqrt(1 - h))
    }

    fun distanceKm(a: GeoPoint, b: GeoPoint): Double = distanceKm(a.lat, a.lng, b.lat, b.lng)

    /**
     * Distance from [p] to the segment [a]-[b] in km, using a local flat projection
     * (accurate enough for the short segments of a road polyline).
     */
    fun distanceToSegmentKm(p: GeoPoint, a: GeoPoint, b: GeoPoint): Double {
        val kx = cos(Math.toRadians(p.lat)) * 111.32
        val ky = 110.574
        val ax = (a.lng - p.lng) * kx
        val ay = (a.lat - p.lat) * ky
        val bx = (b.lng - p.lng) * kx
        val by = (b.lat - p.lat) * ky
        val dx = bx - ax
        val dy = by - ay
        val len2 = dx * dx + dy * dy
        val t = if (len2 == 0.0) 0.0 else (-(ax * dx + ay * dy) / len2).coerceIn(0.0, 1.0)
        val cx = ax + t * dx
        val cy = ay + t * dy
        return sqrt(cx * cx + cy * cy)
    }
}
