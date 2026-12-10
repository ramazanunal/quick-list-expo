package expo.modules.alarmsound

import android.app.Activity
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.Ringtone
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private const val PICK_REQUEST = 46_021

/**
 * The phone's own sounds (alarms, ringtones, notifications) for reminders:
 * Android's sound picker, a notification channel that plays the chosen
 * sound, and looping playback for the full-page alert.
 */
class AlarmSoundModule : Module() {
  private var pending: Promise? = null
  private var playing: Ringtone? = null

  private val context: Context
    get() = appContext.reactContext ?: throw CodedException("No Android context")

  private fun describe(uri: Uri?): Map<String, String>? {
    if (uri == null) return null
    val title = RingtoneManager.getRingtone(context, uri)?.getTitle(context) ?: "Sound"
    return mapOf("uri" to uri.toString(), "title" to title)
  }

  override fun definition() = ModuleDefinition {
    Name("AlarmSound")

    /** The phone's default alarm sound: { uri, title }. */
    AsyncFunction("getDefaultAlarm") {
      describe(Settings.System.DEFAULT_ALARM_ALERT_URI)
    }

    /** Opens Android's sound picker. Resolves { uri, title }, or null if cancelled. */
    AsyncFunction("pickSound") { currentUri: String?, promise: Promise ->
      val activity = appContext.currentActivity
        ?: return@AsyncFunction promise.reject(CodedException("No activity"))
      pending?.resolve(null)
      pending = promise
      val intent = Intent(RingtoneManager.ACTION_RINGTONE_PICKER).apply {
        putExtra(RingtoneManager.EXTRA_RINGTONE_TYPE, RingtoneManager.TYPE_ALL)
        putExtra(RingtoneManager.EXTRA_RINGTONE_TITLE, "Reminder sound")
        putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_DEFAULT, true)
        putExtra(RingtoneManager.EXTRA_RINGTONE_DEFAULT_URI, Settings.System.DEFAULT_ALARM_ALERT_URI)
        putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_SILENT, false)
        putExtra(
          RingtoneManager.EXTRA_RINGTONE_EXISTING_URI,
          currentUri?.let { Uri.parse(it) } ?: Settings.System.DEFAULT_ALARM_ALERT_URI,
        )
      }
      activity.startActivityForResult(intent, PICK_REQUEST)
    }

    OnActivityResult { _: Activity, payload ->
      if (payload.requestCode != PICK_REQUEST) return@OnActivityResult
      val promise = pending ?: return@OnActivityResult
      pending = null
      if (payload.resultCode != Activity.RESULT_OK) {
        promise.resolve(null)
        return@OnActivityResult
      }
      @Suppress("DEPRECATION")
      val uri = payload.data?.getParcelableExtra<Uri>(RingtoneManager.EXTRA_RINGTONE_PICKED_URI)
      promise.resolve(describe(uri))
    }

    /**
     * Creates a notification channel that plays `soundUri` like an alarm.
     * Android fixes a channel's sound once created, so use a new id for
     * each sound.
     */
    AsyncFunction("createChannel") { id: String, name: String, soundUri: String, vibrate: Boolean ->
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return@AsyncFunction null
      val channel = NotificationChannel(id, name, NotificationManager.IMPORTANCE_HIGH).apply {
        setSound(
          Uri.parse(soundUri),
          AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ALARM)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build(),
        )
        enableVibration(vibrate)
        vibrationPattern = if (vibrate) longArrayOf(0, 400, 200, 400) else null
      }
      val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      manager.createNotificationChannel(channel)
      null
    }

    /** Plays a sound on repeat (for the full-page alert) until stop(). */
    Function("play") { soundUri: String ->
      playing?.stop()
      playing = RingtoneManager.getRingtone(context, Uri.parse(soundUri))?.apply {
        audioAttributes = AudioAttributes.Builder()
          .setUsage(AudioAttributes.USAGE_ALARM)
          .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
          .build()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) isLooping = true
        play()
      }
    }

    Function("stop") {
      playing?.stop()
      playing = null
    }

    OnDestroy {
      playing?.stop()
      playing = null
    }
  }
}
