package com.auradrive.app.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.auradrive.app.UiState
import com.auradrive.core.assistant.MediaCommand
import com.auradrive.core.intent.Lang
import java.util.Locale

/** Callbacks from the dashboard to the ViewModel. */
class DashboardActions(
    val onMic: () -> Unit,
    val onToggleLang: () -> Unit,
    val onText: (String) -> Unit,
    val onStopNavigation: () -> Unit,
    val onPlayPause: () -> Unit,
    val onMedia: (MediaCommand) -> Unit,
)

/**
 * Car dashboard: map plus a control panel. Side by side on landscape head-unit
 * screens, stacked on phones in portrait.
 */
@Composable
fun DashboardScreen(state: UiState, actions: DashboardActions) {
    BoxWithConstraints(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background)) {
        val landscape = maxWidth > maxHeight
        val map: @Composable (Modifier) -> Unit = { m ->
            MapPanel(state.mapStyleUri, state.route, state.location, navigating = state.route != null, modifier = m)
        }
        if (landscape) {
            Row(Modifier.fillMaxSize()) {
                map(Modifier.weight(1.5f).fillMaxHeight())
                ControlPanel(state, actions, Modifier.weight(1f).fillMaxHeight())
            }
        } else {
            Column(Modifier.fillMaxSize()) {
                map(Modifier.weight(1f).fillMaxWidth())
                ControlPanel(state, actions, Modifier.fillMaxWidth())
            }
        }
        if (state.loading) LoadingOverlay(state.status)
    }
}

@Composable
private fun ControlPanel(state: UiState, actions: DashboardActions, modifier: Modifier) {
    Column(
        modifier.verticalScroll(rememberScrollState()).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Header(state, actions)
        if (state.route != null) NavigationCard(state, actions)
        MicSection(state, actions)
        ConversationCard(state)
        CommandInput(actions)
        MediaRow(actions)
    }
}

@Composable
private fun Header(state: UiState, actions: DashboardActions) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Text(
            "AURA DRIVE",
            fontWeight = FontWeight.Bold,
            fontSize = 20.sp,
            color = MaterialTheme.colorScheme.primary,
            modifier = Modifier.weight(1f),
        )
        Text(
            if (state.location != null) "GPS ● ${state.speedKmh} km/h" else "GPS ○",
            color = if (state.location != null) Color(0xFF4ADE80) else Color(0xFFF87171),
            fontSize = 14.sp,
        )
        Spacer(Modifier.size(8.dp))
        TextButton(onClick = actions.onToggleLang) {
            Text(if (state.voiceLang == Lang.HI) "हिं" else "EN", fontSize = 16.sp)
        }
    }
}

@Composable
private fun NavigationCard(state: UiState, actions: DashboardActions) {
    val route = state.route ?: return
    val p = state.progress
    Card(colors = CardDefaults.cardColors(containerColor = Color(0xFF0E7490))) {
        Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text("→ ${state.destination}", fontWeight = FontWeight.Bold, fontSize = 20.sp, color = Color.White)
            val km = p?.remainingKm ?: route.distanceKm
            val min = p?.remainingMin ?: route.durationMin
            Text("${formatKm(km)} · ${formatMin(min)}", fontSize = 16.sp, color = Color.White)
            val step = p?.currentStep ?: route.steps.firstOrNull()
            if (step != null) {
                Text("On ${step.road.ifBlank { "local road" }}", color = Color(0xFFCFFAFE))
            }
            p?.nextStep?.let { next ->
                Text(
                    "Next: ${next.road.ifBlank { "local road" }} in ${formatKm(p.kmToNextStep ?: 0.0)}",
                    color = Color(0xFFCFFAFE),
                )
            }
            if (route.mainRoads.isNotEmpty()) {
                Text("Via ${route.mainRoads.joinToString(", ")}", fontSize = 12.sp, color = Color(0xFFA5F3FC))
            }
            TextButton(onClick = actions.onStopNavigation) { Text("Stop navigation", color = Color.White) }
        }
    }
}

@Composable
private fun MicSection(state: UiState, actions: DashboardActions) {
    Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
        Button(
            onClick = actions.onMic,
            shape = CircleShape,
            modifier = Modifier.size(104.dp),
            colors = ButtonDefaults.buttonColors(
                containerColor = if (state.listening) Color(0xFFDC2626) else MaterialTheme.colorScheme.primary,
            ),
        ) {
            Text(if (state.listening) "■" else "🎤", fontSize = 36.sp)
        }
        Spacer(Modifier.height(6.dp))
        Text(
            when {
                state.listening && state.partial.isNotBlank() -> state.partial
                state.listening -> if (state.voiceLang == Lang.HI) "बोलिए…" else "Listening…"
                else -> if (state.voiceLang == Lang.HI) "बोलने के लिए दबाएँ" else "Tap to speak"
            },
            color = MaterialTheme.colorScheme.onBackground.copy(alpha = 0.8f),
        )
    }
}

@Composable
private fun ConversationCard(state: UiState) {
    if (state.transcript.isBlank() && state.reply.isBlank()) return
    Card(
        shape = RoundedCornerShape(12.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant),
    ) {
        Column(Modifier.padding(12.dp).fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            if (state.transcript.isNotBlank()) Text("“${state.transcript}”", fontSize = 15.sp)
            if (state.reply.isNotBlank()) {
                Text(state.reply, fontSize = 17.sp, fontWeight = FontWeight.Medium, color = MaterialTheme.colorScheme.primary)
            }
        }
    }
}

@Composable
private fun CommandInput(actions: DashboardActions) {
    var text by rememberSaveable { mutableStateOf("") }
    val submit = {
        actions.onText(text)
        text = ""
    }
    Row(verticalAlignment = Alignment.CenterVertically) {
        OutlinedTextField(
            value = text,
            onValueChange = { text = it },
            placeholder = { Text("Type: Jaipur le chalo") },
            singleLine = true,
            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Go),
            keyboardActions = KeyboardActions(onGo = { submit() }),
            modifier = Modifier.weight(1f),
        )
        Spacer(Modifier.size(8.dp))
        FilledTonalButton(onClick = submit) { Text("Go") }
    }
}

@Composable
private fun MediaRow(actions: DashboardActions) {
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceEvenly) {
        MediaButton("⏮") { actions.onMedia(MediaCommand.PREVIOUS) }
        MediaButton("⏯") { actions.onPlayPause() }
        MediaButton("⏭") { actions.onMedia(MediaCommand.NEXT) }
        MediaButton("🔉") { actions.onMedia(MediaCommand.VOLUME_DOWN) }
        MediaButton("🔊") { actions.onMedia(MediaCommand.VOLUME_UP) }
    }
}

@Composable
private fun MediaButton(label: String, onClick: () -> Unit) {
    FilledTonalButton(onClick = onClick, modifier = Modifier.size(width = 60.dp, height = 52.dp)) {
        Text(label, fontSize = 20.sp)
    }
}

@Composable
private fun LoadingOverlay(status: String) {
    Box(Modifier.fillMaxSize().background(Color(0xE60F172A)), contentAlignment = Alignment.Center) {
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            CircularProgressIndicator()
            Spacer(Modifier.height(12.dp))
            Text(status, color = Color.White)
        }
    }
}

private fun formatKm(km: Double): String =
    if (km < 1) "${(km * 1000).toInt()} m" else String.format(Locale.ROOT, "%.1f km", km)

private fun formatMin(min: Double): String {
    val m = min.toInt().coerceAtLeast(1)
    return if (m < 60) "$m min" else "${m / 60} h ${m % 60} min"
}
