package app.jarvis

import ai.picovoice.porcupine.Porcupine
import ai.picovoice.porcupine.PorcupineManager
import android.app.*
import android.content.Intent
import android.content.pm.ServiceInfo
import android.net.Uri
import android.os.*
import android.provider.Settings
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer

class WakeService : Service() {
    private var porcupine: PorcupineManager? = null
    private val handler = Handler(Looper.getMainLooper())
    override fun onBind(intent: Intent?): IBinder? = null

    private fun notice(text: String, tap: Intent): Notification {
        val manager = getSystemService(NotificationManager::class.java)
        manager.createNotificationChannel(NotificationChannel("wake", "Wake word", NotificationManager.IMPORTANCE_HIGH))
        return Notification.Builder(this, "wake").setContentTitle("JARVIS").setContentText(text)
            .setSmallIcon(android.R.drawable.ic_btn_speak_now).setOnlyAlertOnce(false)
            .setContentIntent(PendingIntent.getActivity(this, 0, tap, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
            .build()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val idle = notice("Listening for \"Jarvis\"", Intent(this, MainActivity::class.java))
        if (Build.VERSION.SDK_INT >= 30) startForeground(1, idle, ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE)
        else startForeground(1, idle)
        if (porcupine != null) return START_NOT_STICKY
        val prefs = getSharedPreferences("jarvis", MODE_PRIVATE)
        try {
            porcupine = PorcupineManager.Builder().setAccessKey(prefs.getString("key", ""))
                .setKeyword(Porcupine.BuiltInKeyword.JARVIS)
                .build(applicationContext) { handler.post { woke(prefs.getString("url", "")!!) } }
            porcupine?.start()
        } catch (e: Exception) {
            getSystemService(NotificationManager::class.java).notify(2, notice("Could not start: ${e.message}", Intent(this, MainActivity::class.java)))
            stopSelf()
        }
        return START_NOT_STICKY
    }

    private var recognizer: SpeechRecognizer? = null

    private fun woke(url: String) {
        porcupine?.stop() // frees the microphone
        recognizer = SpeechRecognizer.createSpeechRecognizer(this).apply {
            setRecognitionListener(object : RecognitionListener {
                override fun onResults(results: Bundle) =
                    act(results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull() ?: "", url)
                override fun onError(error: Int) = act("", url)
                override fun onReadyForSpeech(p: Bundle?) {}
                override fun onBeginningOfSpeech() {}
                override fun onRmsChanged(v: Float) {}
                override fun onBufferReceived(b: ByteArray?) {}
                override fun onEndOfSpeech() {}
                override fun onPartialResults(p: Bundle?) {}
                override fun onEvent(t: Int, p: Bundle?) {}
            })
            startListening(Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM))
        }
    }

    private fun act(said: String, url: String) {
        recognizer?.destroy(); recognizer = null
        val wanted = Commands.appToOpen(said)
        var open: Intent? = null
        if (wanted != null) {
            val apps = packageManager.queryIntentActivities(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), 0)
            val i = Commands.match(wanted, apps.map { it.loadLabel(packageManager).toString() })
            if (i >= 0) open = packageManager.getLaunchIntentForPackage(apps[i].activityInfo.packageName)
        }
        val pause = if (open != null) 3_000L else 60_000L
        val target = (open ?: Intent(Intent.ACTION_VIEW, Uri.parse(url.trimEnd('/') + "/?listen=1"))).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        if (Settings.canDrawOverlays(this)) startActivity(target)
        else getSystemService(NotificationManager::class.java).notify(2, notice("Tap to open", target))
        handler.postDelayed({ try { porcupine?.start() } catch (e: Exception) { stopSelf() } }, pause)
    }

    override fun onDestroy() {
        handler.removeCallbacksAndMessages(null)
        recognizer?.destroy()
        porcupine?.let { try { it.stop() } catch (_: Exception) {}; it.delete() }
        porcupine = null
    }
}
