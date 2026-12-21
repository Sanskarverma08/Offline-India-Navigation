package com.auradrive.app.platform

import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import com.auradrive.core.intent.Lang

/**
 * Speech-to-text through the device's speech service, asking it to stay offline.
 * Behind this small interface so an on-device engine (sherpa-onnx / Vosk with
 * Hindi models) can replace it later without touching the rest of the app.
 */
class VoiceInput(private val context: Context, private val onEvent: (Event) -> Unit) {

    sealed interface Event {
        data object Listening : Event
        data class Partial(val text: String) : Event
        data class Final(val text: String) : Event
        data class Error(val message: String) : Event
    }

    private var recognizer: SpeechRecognizer? = null

    val isAvailable: Boolean get() = SpeechRecognizer.isRecognitionAvailable(context)

    /** Must be called on the main thread. */
    fun start(lang: Lang) {
        if (!isAvailable) {
            onEvent(Event.Error("No speech recognition service on this device. Type the command instead."))
            return
        }
        val r = recognizer ?: SpeechRecognizer.createSpeechRecognizer(context).also {
            it.setRecognitionListener(listener)
            recognizer = it
        }
        val tag = if (lang == Lang.HI) "hi-IN" else "en-IN"
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE, tag)
            .putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
            .putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true)
            .putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
        r.startListening(intent)
    }

    fun stop() {
        recognizer?.stopListening()
    }

    fun destroy() {
        recognizer?.destroy()
        recognizer = null
    }

    private val listener = object : RecognitionListener {
        override fun onReadyForSpeech(params: Bundle?) = onEvent(Event.Listening)
        override fun onPartialResults(partialResults: Bundle?) {
            firstResult(partialResults)?.let { onEvent(Event.Partial(it)) }
        }
        override fun onResults(results: Bundle?) {
            val text = firstResult(results)
            onEvent(if (text.isNullOrBlank()) Event.Error("Didn't catch that.") else Event.Final(text))
        }
        override fun onError(error: Int) = onEvent(Event.Error(describe(error)))
        override fun onBeginningOfSpeech() {}
        override fun onRmsChanged(rmsdB: Float) {}
        override fun onBufferReceived(buffer: ByteArray?) {}
        override fun onEndOfSpeech() {}
        override fun onEvent(eventType: Int, params: Bundle?) {}
    }

    private fun firstResult(bundle: Bundle?): String? =
        bundle?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull()

    private fun describe(error: Int): String = when (error) {
        SpeechRecognizer.ERROR_NO_MATCH, SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> "Didn't catch that."
        SpeechRecognizer.ERROR_AUDIO -> "Microphone problem."
        SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> "Microphone permission is needed."
        SpeechRecognizer.ERROR_NETWORK, SpeechRecognizer.ERROR_NETWORK_TIMEOUT, ERROR_LANGUAGE_UNAVAILABLE ->
            "Offline speech for this language isn't installed. Download it in the device's voice settings."
        SpeechRecognizer.ERROR_RECOGNIZER_BUSY -> "Speech service is busy. Try again."
        else -> "Speech recognition failed (code $error)."
    }

    private companion object {
        /** SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE, API 31+. */
        const val ERROR_LANGUAGE_UNAVAILABLE = 13
    }
}
