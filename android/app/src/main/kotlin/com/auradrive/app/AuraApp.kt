package com.auradrive.app

import android.app.Application
import org.maplibre.android.MapLibre

class AuraApp : Application() {
    override fun onCreate() {
        super.onCreate()
        // Must run before any MapView is created.
        MapLibre.getInstance(this)
    }
}
