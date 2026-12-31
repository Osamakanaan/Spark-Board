package com.thesparklight.board

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Handler
import android.os.Looper
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import org.json.JSONObject
import org.unifiedpush.android.connector.FailedReason
import org.unifiedpush.android.connector.PushService
import org.unifiedpush.android.connector.UnifiedPush
import org.unifiedpush.android.connector.data.PushEndpoint
import org.unifiedpush.android.connector.data.PushMessage
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import kotlin.concurrent.thread

/**
 * Notifications, the same web push a browser gets: the phone has an address, the board's server sends sealed messages
 * to it, and only this app can open them. Google's service on the phone passes them on, also while the app is closed.
 */
class Push : PushService() {
    /** The phone's address, new or changed: the server has to know it. */
    override fun onNewEndpoint(endpoint: PushEndpoint, instance: String) {
        val keys = endpoint.pubKeySet
        thread {
            val known = keys != null && tellServer(endpoint.url, keys.pubKey, keys.auth)
            if (known) prefs(this).edit().putString(ADDRESS, endpoint.url).apply()
            tellApp("push", if (known) "on" else "failed")
        }
    }

    override fun onRegistrationFailed(reason: FailedReason, instance: String) = tellApp("push", "failed")

    override fun onUnregistered(instance: String) {
        prefs(this).edit().remove(ADDRESS).apply()
    }

    override fun onMessage(message: PushMessage, instance: String) {
        if (!message.decrypted) return
        show(this, JSONObject(String(message.content)))
        tellApp("changed", null)
    }

    /** With the sign-in the app keeps, because the app itself may not be running. */
    private fun tellServer(address: String, key: String, auth: String): Boolean = runCatching {
        val session = JSONObject(File(filesDir, "session.json").readText())
        val body = JSONObject().put("endpoint", address).put("keys", JSONObject().put("p256dh", key).put("auth", auth))
        val call = URL("${session.getString("base")}/api/push/subscribe").openConnection() as HttpURLConnection
        call.connectTimeout = 15_000
        call.readTimeout = 15_000
        call.setRequestProperty("content-type", "application/json")
        call.setRequestProperty("user-agent", session.getString("agent"))
        call.setRequestProperty("cookie", session.getString("cookie"))
        call.doOutput = true
        call.outputStream.use { it.write(body.toString().toByteArray()) }
        call.responseCode == 200
    }.getOrDefault(false)

    companion object {
        private const val ADDRESS = "address"
        private const val KEY = "key"
        private const val CHANNEL = "board"

        /** The open app, when there is one. */
        var app: ((method: String, what: String?) -> Unit)? = null

        private fun tellApp(method: String, what: String?) {
            Handler(Looper.getMainLooper()).post { app?.invoke(method, what) }
        }

        private fun prefs(context: Context) = context.getSharedPreferences("push", Context.MODE_PRIVATE)

        /** Google's service, or on a phone without it another app that passes web push on. */
        private fun carrier(context: Context): String? {
            val all = UnifiedPush.getDistributors(context)
            return all.find { it == context.packageName } ?: all.firstOrNull()
        }

        fun state(context: Context): String = when {
            carrier(context) == null -> "none"
            prefs(context).getString(ADDRESS, null) == null -> "off"
            !NotificationManagerCompat.from(context).areNotificationsEnabled() -> "denied"
            else -> "on"
        }

        fun on(context: Context, key: String) {
            val carrier = carrier(context) ?: return tellApp("push", "failed")
            prefs(context).edit().putString(KEY, key).apply()
            UnifiedPush.saveDistributor(context, carrier)
            UnifiedPush.register(context, vapid = key)
        }

        /** Addresses can change, so each start of the app asks for it again and passes it on. */
        fun renew(context: Context) {
            val key = prefs(context).getString(KEY, null)
            if (key != null && state(context) == "on") on(context, key)
        }

        /** Answers the address that was in use. */
        fun off(context: Context): String? {
            val address = prefs(context).getString(ADDRESS, null)
            UnifiedPush.unregister(context)
            NotificationManagerCompat.from(context).cancelAll()
            prefs(context).edit().clear().apply()
            return address
        }

        /** [push]: what the server wrote, title, body, url and tag. A later one with the same tag takes its place. */
        private fun show(context: Context, push: JSONObject) {
            val manager = NotificationManagerCompat.from(context)
            if (!manager.areNotificationsEnabled()) return
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val channel = NotificationChannel(CHANNEL, context.getString(R.string.updates), NotificationManager.IMPORTANCE_HIGH)
                context.getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
            }
            val tag = push.optString("tag").ifEmpty { push.optString("url") }
            val open = Intent(context, MainActivity::class.java)
                .setFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP)
                .putExtra(MainActivity.LINK, push.optString("url"))
            val tap = PendingIntent.getActivity(context, tag.hashCode(), open, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
            val body = push.optString("body")
            val notification = NotificationCompat.Builder(context, CHANNEL)
                .setSmallIcon(R.drawable.ic_notification)
                .setColor(context.getColor(R.color.accent))
                .setContentTitle(push.optString("title"))
                .setContentText(body)
                .setStyle(NotificationCompat.BigTextStyle().bigText(body))
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setContentIntent(tap)
                .setAutoCancel(true)
                .build()
            try {
                manager.notify(tag, 0, notification)
            } catch (_: SecurityException) {
                // The permission was taken back a moment ago.
            }
        }
    }
}
