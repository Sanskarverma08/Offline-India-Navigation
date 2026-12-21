package com.auradrive.app

import android.Manifest
import android.content.pm.PackageManager
import android.os.Bundle
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.viewModels
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.auradrive.app.ui.AuraTheme
import com.auradrive.app.ui.DashboardActions
import com.auradrive.app.ui.DashboardScreen

class MainActivity : ComponentActivity() {

    private val vm: MainViewModel by viewModels()

    private val permissions = registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { granted ->
        if (granted[Manifest.permission.ACCESS_FINE_LOCATION] == true ||
            granted[Manifest.permission.ACCESS_COARSE_LOCATION] == true
        ) vm.startLocation()
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        // A navigation screen must not go dark while driving.
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        val actions = DashboardActions(
            onMic = vm::toggleListening,
            onToggleLang = vm::toggleVoiceLang,
            onText = vm::submitText,
            onStopNavigation = vm::stopNavigation,
            onPlayPause = vm::playPause,
            onMedia = vm::media,
        )
        setContent {
            AuraTheme {
                val state by vm.state.collectAsStateWithLifecycle()
                Box(Modifier.fillMaxSize().safeDrawingPadding()) {
                    DashboardScreen(state, actions)
                }
            }
        }
        requestPermissionsIfNeeded()
    }

    private fun requestPermissionsIfNeeded() {
        val needed = listOf(
            Manifest.permission.ACCESS_FINE_LOCATION,
            Manifest.permission.ACCESS_COARSE_LOCATION,
            Manifest.permission.RECORD_AUDIO,
        )
        val missing = needed.filter { ContextCompat.checkSelfPermission(this, it) != PackageManager.PERMISSION_GRANTED }
        if (missing.isEmpty()) vm.startLocation() else permissions.launch(missing.toTypedArray())
    }
}
