package com.auradrive.app.platform

import android.app.SearchManager
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.media.AudioManager
import android.provider.MediaStore
import android.view.KeyEvent
import com.auradrive.core.assistant.MediaCommand

/**
 * Controls whatever music app is playing (the head unit's player, Spotify, a USB
 * player...) with standard media keys, so the driver keeps their own music app.
 */
class MediaControl(private val context: Context) {

    private val audio = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager

    fun send(command: MediaCommand, query: String = "") {
        when (command) {
            MediaCommand.PLAY -> if (query.isBlank() || !playFromSearch(query)) key(KeyEvent.KEYCODE_MEDIA_PLAY)
            MediaCommand.PAUSE -> key(KeyEvent.KEYCODE_MEDIA_PAUSE)
            MediaCommand.NEXT -> key(KeyEvent.KEYCODE_MEDIA_NEXT)
            MediaCommand.PREVIOUS -> key(KeyEvent.KEYCODE_MEDIA_PREVIOUS)
            MediaCommand.VOLUME_UP ->
                audio.adjustStreamVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_RAISE, AudioManager.FLAG_SHOW_UI)
            MediaCommand.VOLUME_DOWN ->
                audio.adjustStreamVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_LOWER, AudioManager.FLAG_SHOW_UI)
        }
    }

    fun togglePlayPause() = key(KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE)

    /** "play Arijit Singh": ask the installed music app to search and play. */
    private fun playFromSearch(query: String): Boolean = try {
        context.startActivity(
            Intent(MediaStore.INTENT_ACTION_MEDIA_PLAY_FROM_SEARCH)
                .putExtra(SearchManager.QUERY, query)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
        )
        true
    } catch (_: ActivityNotFoundException) {
        false
    }

    private fun key(code: Int) {
        audio.dispatchMediaKeyEvent(KeyEvent(KeyEvent.ACTION_DOWN, code))
        audio.dispatchMediaKeyEvent(KeyEvent(KeyEvent.ACTION_UP, code))
    }
}
