package com.thesparklight.board

import android.Manifest
import android.app.UiModeManager
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.FileProvider
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel
import java.io.File

/** The Android half of lib/core/native.dart. */
class MainActivity : FlutterActivity() {
    private lateinit var channel: MethodChannel

    /** Where the notification that started the app leads, until the app asks for it. */
    private var link: String? = null

    /** The server's public key, while Android asks about notifications. */
    private var key: String? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (savedInstanceState == null) link = linkOf(intent)
        Push.renew(this)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        linkOf(intent)?.let { channel.invokeMethod("link", it) }
    }

    /** Opening the app again from the recent ones brings back its old intent: that link was already followed. */
    private fun linkOf(intent: Intent): String? =
        if (intent.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY != 0) null else intent.getStringExtra(LINK)

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        channel = MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "spark/native")
        channel.setMethodCallHandler { call, result ->
            when (call.method) {
                "start" -> result.success(mapOf("files" to filesDir.path, "cache" to cacheDir.path, "version" to Build.VERSION.SDK_INT))
                "open" -> result.success(open(call.argument("path")!!, call.argument("type")!!))
                "link" -> result.success(link).also { link = null }
                "night" -> result.success(null).also { night(call.arguments as String) }
                "pushState" -> result.success(Push.state(this))
                "pushOn" -> result.success(null).also { pushOn(call.argument("key")!!) }
                "pushOff" -> result.success(Push.off(this))
                else -> result.notImplemented()
            }
        }
        Push.app = { method, what -> channel.invokeMethod(method, what) }
    }

    override fun cleanUpFlutterEngine(flutterEngine: FlutterEngine) {
        Push.app = null
        super.cleanUpFlutterEngine(flutterEngine)
    }

    private fun open(path: String, type: String): Boolean {
        val view = Intent(Intent.ACTION_VIEW)
            .setDataAndType(FileProvider.getUriForFile(this, "$packageName.files", File(path)), type)
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        return try {
            startActivity(view)
            true
        } catch (_: ActivityNotFoundException) {
            false
        }
    }

    /** Tells Android which look was chosen in the app, so that the opening screen has it too. */
    private fun night(mode: String) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return
        getSystemService(UiModeManager::class.java).setApplicationNightMode(
            when (mode) {
                "light" -> UiModeManager.MODE_NIGHT_NO
                "dark" -> UiModeManager.MODE_NIGHT_YES
                else -> UiModeManager.MODE_NIGHT_AUTO
            },
        )
    }

    private fun pushOn(key: String) {
        val asks = Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
        if (asks && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            this.key = key
            requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), ASK)
        } else if (NotificationManagerCompat.from(this).areNotificationsEnabled()) {
            Push.on(this, key)
        } else {
            channel.invokeMethod("push", "denied")
        }
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode != ASK) return
        val key = key ?: return
        this.key = null
        if (grantResults.firstOrNull() == PackageManager.PERMISSION_GRANTED) Push.on(this, key) else channel.invokeMethod("push", "denied")
    }

    companion object {
        const val LINK = "link"
        private const val ASK = 7
    }
}
