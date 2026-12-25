package app.jarvis

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.widget.*

class MainActivity : Activity() {
    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        val prefs = getSharedPreferences("jarvis", MODE_PRIVATE)
        fun field(name: String, label: String) = EditText(this).apply { hint = label; setText(prefs.getString(name, "")); isSingleLine = true }
        val url = field("url", "https://your-jarvis-site")
        val key = field("key", "Picovoice AccessKey").apply { inputType = 0x81 }
        fun button(label: String, run: () -> Unit) = Button(this).apply { text = label; setOnClickListener { run() } }
        setContentView(LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL; setPadding(48, 96, 48, 48)
            addView(url); addView(key)
            addView(button("Start listening") {
                if (!url.text.startsWith("https://") || key.text.isBlank()) toast("Enter your https address and key")
                else if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                    val wanted = mutableListOf(Manifest.permission.RECORD_AUDIO)
                    if (Build.VERSION.SDK_INT >= 33) wanted.add(Manifest.permission.POST_NOTIFICATIONS)
                    requestPermissions(wanted.toTypedArray(), 1)
                } else {
                    prefs.edit().putString("url", url.text.toString().trim()).putString("key", key.text.toString().trim()).apply()
                    startForegroundService(Intent(this@MainActivity, WakeService::class.java))
                    toast("Say Jarvis")
                }
            })
            addView(button("Stop listening") { stopService(Intent(this@MainActivity, WakeService::class.java)) })
            addView(button("Allow opening over other apps") {
                startActivity(Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:$packageName")))
            })
        })
    }
    private fun toast(text: String) = Toast.makeText(this, text, Toast.LENGTH_LONG).show()
}
