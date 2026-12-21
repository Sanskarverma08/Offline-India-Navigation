package com.auradrive.app.platform

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import com.auradrive.core.intent.Lang
import java.util.Locale

/**
 * Speaks replies and directions with the device's offline text-to-speech, in Hindi or
 * Indian English. Music is lowered (ducked) while it speaks, then restored.
 */
class Speaker(context: Context) : TextToSpeech.OnInitListener {

    private val audio = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
    private val attributes = AudioAttributes.Builder()
        .setUsage(AudioAttributes.USAGE_ASSISTANCE_NAVIGATION_GUIDANCE)
        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
        .build()
    private val focusRequest = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
        .setAudioAttributes(attributes)
        .build()

    private val tts = TextToSpeech(context.applicationContext, this)
    private var ready = false
    private var pending: Pair<String, Lang>? = null
    private var counter = 0

    override fun onInit(status: Int) {
        if (status != TextToSpeech.SUCCESS) return
        ready = true
        tts.setAudioAttributes(attributes)
        tts.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
            override fun onStart(utteranceId: String?) {}
            override fun onDone(utteranceId: String?) { audio.abandonAudioFocusRequest(focusRequest) }
            @Deprecated("Deprecated in Java")
            override fun onError(utteranceId: String?) { audio.abandonAudioFocusRequest(focusRequest) }
        })
        pending?.let { (text, lang) -> speak(text, lang) }
        pending = null
    }

    fun speak(text: String, lang: Lang) {
        if (text.isBlank()) return
        if (!ready) {
            pending = text to lang
            return
        }
        tts.language = pickLocale(lang)
        audio.requestAudioFocus(focusRequest)
        tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "aura-${counter++}")
    }

    private fun pickLocale(lang: Lang): Locale {
        val wanted = if (lang == Lang.HI) listOf("hi-IN", "en-IN") else listOf("en-IN", "en-US")
        return wanted.map(Locale::forLanguageTag)
            .firstOrNull { tts.isLanguageAvailable(it) >= TextToSpeech.LANG_AVAILABLE }
            ?: Locale.ENGLISH
    }

    fun shutdown() {
        tts.stop()
        tts.shutdown()
        audio.abandonAudioFocusRequest(focusRequest)
    }
}
