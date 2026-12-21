package com.auradrive.app

import android.app.Application
import android.location.Location
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.auradrive.app.platform.LocationTracker
import com.auradrive.app.platform.MediaControl
import com.auradrive.app.platform.Speaker
import com.auradrive.app.platform.VoiceInput
import com.auradrive.core.assistant.Assistant
import com.auradrive.core.assistant.Effect
import com.auradrive.core.assistant.MediaCommand
import com.auradrive.core.geo.GeoPoint
import com.auradrive.core.intent.Lang
import com.auradrive.core.navigation.NavProgress
import com.auradrive.core.places.PlaceSearch
import com.auradrive.core.routing.AStarRouter
import com.auradrive.core.routing.RoadGraph
import com.auradrive.core.routing.Route
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File

data class UiState(
    val loading: Boolean = true,
    val status: String = "Loading offline map…",
    val listening: Boolean = false,
    val partial: String = "",
    val transcript: String = "",
    val reply: String = "",
    val location: GeoPoint? = null,
    val speedKmh: Int = 0,
    val route: Route? = null,
    val destination: String? = null,
    val progress: NavProgress? = null,
    val voiceLang: Lang = Lang.HI,
    val mapStyleUri: String = MainViewModel.ONLINE_STYLE,
)

class MainViewModel(app: Application) : AndroidViewModel(app) {

    private val _state = MutableStateFlow(UiState(mapStyleUri = mapStyleUri(app)))
    val state: StateFlow<UiState> = _state.asStateFlow()

    private var assistant: Assistant? = null

    /** The assistant is not thread-safe: every call goes through this one-at-a-time dispatcher. */
    @OptIn(ExperimentalCoroutinesApi::class)
    private val brain = Dispatchers.Default.limitedParallelism(1)

    private val speaker = Speaker(app)
    private val media = MediaControl(app)
    private val voice = VoiceInput(app, ::onVoiceEvent)
    private val gps = LocationTracker(app, ::onLocation)

    init {
        viewModelScope.launch {
            try {
                val loaded = withContext(Dispatchers.IO) {
                    val assets = app.assets
                    val places = PlaceSearch.fromJson(assets.open("map/india-places.json").bufferedReader().readText())
                    val graph = RoadGraph.fromJson(assets.open("map/city-graph.json").bufferedReader().readText())
                    Assistant(places, AStarRouter(graph))
                }
                assistant = loaded
                _state.update { it.copy(loading = false, status = "Ready") }
            } catch (e: Exception) {
                _state.update { it.copy(loading = false, status = "Failed to load offline map: ${e.message}") }
            }
        }
    }

    // ---- input ---------------------------------------------------------------

    fun toggleListening() {
        if (_state.value.listening) {
            voice.stop()
            _state.update { it.copy(listening = false) }
        } else {
            _state.update { it.copy(listening = true, partial = "") }
            voice.start(_state.value.voiceLang)
        }
    }

    fun toggleVoiceLang() = _state.update {
        it.copy(voiceLang = if (it.voiceLang == Lang.HI) Lang.EN else Lang.HI)
    }

    fun submitText(text: String) {
        if (text.isNotBlank()) handleCommand(text.trim())
    }

    private fun onVoiceEvent(event: VoiceInput.Event) {
        when (event) {
            VoiceInput.Event.Listening -> _state.update { it.copy(listening = true) }
            is VoiceInput.Event.Partial -> _state.update { it.copy(partial = event.text) }
            is VoiceInput.Event.Final -> {
                _state.update { it.copy(listening = false, partial = "") }
                handleCommand(event.text)
            }
            is VoiceInput.Event.Error -> _state.update { it.copy(listening = false, partial = "", reply = event.message) }
        }
    }

    private fun handleCommand(text: String) {
        val a = assistant
        if (a == null) {
            _state.update { it.copy(transcript = text, reply = "Still loading the offline map…") }
            return
        }
        _state.update { it.copy(transcript = text) }
        viewModelScope.launch {
            val location = _state.value.location
            val reply = withContext(brain) { a.handle(text, location) }
            _state.update { it.copy(reply = reply.text) }
            speaker.speak(reply.text, reply.lang)
            when (val effect = reply.effect) {
                is Effect.ShowRoute -> _state.update {
                    it.copy(route = effect.route, destination = effect.destination.name, progress = null)
                }
                Effect.ClearRoute -> _state.update { it.copy(route = null, destination = null, progress = null) }
                is Effect.Media -> media.send(effect.command, effect.query)
                is Effect.ShowNearby, Effect.None -> Unit
            }
        }
    }

    fun media(command: MediaCommand) = media.send(command)
    fun playPause() = media.togglePlayPause()

    fun stopNavigation() = submitText("stop navigation")

    // ---- GPS -----------------------------------------------------------------

    fun startLocation() = gps.start()

    private fun onLocation(location: Location) {
        val point = GeoPoint(location.latitude, location.longitude)
        val speed = if (location.hasSpeed()) (location.speed * 3.6f).toInt() else _state.value.speedKmh
        _state.update { it.copy(location = point, speedKmh = speed) }
        val a = assistant ?: return
        viewModelScope.launch {
            val (event, progress) = withContext(brain) {
                val ev = a.onLocation(point)
                ev to (ev?.progress ?: a.session?.update(point))
            }
            _state.update { s ->
                when {
                    a.session == null && s.route != null -> s.copy(route = null, destination = null, progress = null)
                    event?.newRoute != null -> s.copy(route = event.newRoute, progress = progress)
                    else -> s.copy(progress = progress)
                }
            }
            event?.let { speaker.speak(it.text, it.lang) }
        }
    }

    override fun onCleared() {
        gps.stop()
        voice.destroy()
        speaker.shutdown()
    }

    companion object {
        /**
         * Free OpenStreetMap-based style used until offline vector tiles are installed.
         * Note: boundaries in OSM-based styles must be replaced with Survey of India
         * compliant ones before a public release in India.
         */
        const val ONLINE_STYLE = "https://tiles.openfreemap.org/styles/liberty"

        /** An offline style installed at files/maps/style.json takes priority. */
        private fun mapStyleUri(app: Application): String {
            val offline = File(app.filesDir, "maps/style.json")
            return if (offline.exists()) "file://${offline.absolutePath}" else ONLINE_STYLE
        }
    }
}
