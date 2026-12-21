package com.auradrive.app.ui

import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.viewinterop.AndroidView
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.auradrive.core.geo.GeoPoint
import com.auradrive.core.routing.Route
import org.maplibre.android.camera.CameraUpdateFactory
import org.maplibre.android.geometry.LatLng
import org.maplibre.android.geometry.LatLngBounds
import org.maplibre.android.maps.MapLibreMap
import org.maplibre.android.maps.MapView
import org.maplibre.android.maps.Style
import org.maplibre.android.style.layers.CircleLayer
import org.maplibre.android.style.layers.LineLayer
import org.maplibre.android.style.layers.Property
import org.maplibre.android.style.layers.PropertyFactory.circleColor
import org.maplibre.android.style.layers.PropertyFactory.circleRadius
import org.maplibre.android.style.layers.PropertyFactory.circleStrokeColor
import org.maplibre.android.style.layers.PropertyFactory.circleStrokeWidth
import org.maplibre.android.style.layers.PropertyFactory.lineCap
import org.maplibre.android.style.layers.PropertyFactory.lineColor
import org.maplibre.android.style.layers.PropertyFactory.lineJoin
import org.maplibre.android.style.layers.PropertyFactory.lineWidth
import org.maplibre.android.style.sources.GeoJsonSource
import org.maplibre.geojson.Feature
import org.maplibre.geojson.FeatureCollection
import org.maplibre.geojson.LineString
import org.maplibre.geojson.Point

private const val ROUTE_SOURCE = "aura-route"
private const val CAR_SOURCE = "aura-car"
private val INDIA_CENTER = LatLng(22.5, 79.0)

/** MapLibre map showing the active route and the car's position. */
@Composable
fun MapPanel(
    styleUri: String,
    route: Route?,
    location: GeoPoint?,
    navigating: Boolean,
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current
    val lifecycle = LocalLifecycleOwner.current.lifecycle
    var map by remember { mutableStateOf<MapLibreMap?>(null) }
    var style by remember { mutableStateOf<Style?>(null) }

    val mapView = remember {
        MapView(context).apply {
            onCreate(null)
            getMapAsync { m ->
                m.uiSettings.isRotateGesturesEnabled = false
                m.moveCamera(CameraUpdateFactory.newLatLngZoom(INDIA_CENTER, 4.0))
                m.setStyle(Style.Builder().fromUri(styleUri)) { s ->
                    addOverlayLayers(s)
                    map = m
                    style = s
                }
            }
        }
    }

    DisposableEffect(lifecycle, mapView) {
        val observer = LifecycleEventObserver { _, event ->
            when (event) {
                Lifecycle.Event.ON_START -> mapView.onStart()
                Lifecycle.Event.ON_RESUME -> mapView.onResume()
                Lifecycle.Event.ON_PAUSE -> mapView.onPause()
                Lifecycle.Event.ON_STOP -> mapView.onStop()
                else -> Unit
            }
        }
        lifecycle.addObserver(observer)
        onDispose {
            lifecycle.removeObserver(observer)
            mapView.onDestroy()
        }
    }

    // Draw / clear the route and frame it.
    LaunchedEffect(style, route) {
        val s = style ?: return@LaunchedEffect
        val source = s.getSourceAs<GeoJsonSource>(ROUTE_SOURCE) ?: return@LaunchedEffect
        if (route == null || route.points.size < 2) {
            source.setGeoJson(FeatureCollection.fromFeatures(emptyList()))
            return@LaunchedEffect
        }
        val line = LineString.fromLngLats(route.points.map { Point.fromLngLat(it.lng, it.lat) })
        source.setGeoJson(Feature.fromGeometry(line))
        val bounds = LatLngBounds.Builder().apply {
            route.points.forEach { include(LatLng(it.lat, it.lng)) }
        }.build()
        map?.animateCamera(CameraUpdateFactory.newLatLngBounds(bounds, 80), 800)
    }

    // Move the car marker; while navigating, keep the car in view.
    LaunchedEffect(style, location) {
        val s = style ?: return@LaunchedEffect
        val p = location ?: return@LaunchedEffect
        s.getSourceAs<GeoJsonSource>(CAR_SOURCE)?.setGeoJson(Point.fromLngLat(p.lng, p.lat))
        if (navigating) map?.animateCamera(CameraUpdateFactory.newLatLngZoom(LatLng(p.lat, p.lng), 14.0), 600)
    }

    AndroidView(factory = { mapView }, modifier = modifier)
}

private fun addOverlayLayers(style: Style) {
    style.addSource(GeoJsonSource(ROUTE_SOURCE, FeatureCollection.fromFeatures(emptyList())))
    style.addSource(GeoJsonSource(CAR_SOURCE, FeatureCollection.fromFeatures(emptyList())))
    style.addLayer(
        LineLayer("aura-route-casing", ROUTE_SOURCE).withProperties(
            lineColor("#0E7490"), lineWidth(10f),
            lineCap(Property.LINE_CAP_ROUND), lineJoin(Property.LINE_JOIN_ROUND),
        ),
    )
    style.addLayer(
        LineLayer("aura-route-line", ROUTE_SOURCE).withProperties(
            lineColor("#22D3EE"), lineWidth(6f),
            lineCap(Property.LINE_CAP_ROUND), lineJoin(Property.LINE_JOIN_ROUND),
        ),
    )
    style.addLayer(
        CircleLayer("aura-car", CAR_SOURCE).withProperties(
            circleRadius(9f), circleColor("#F97316"),
            circleStrokeColor("#FFFFFF"), circleStrokeWidth(3f),
        ),
    )
}
