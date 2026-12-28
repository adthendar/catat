package id.catatkita.catet

import android.app.Notification
import android.service.notification.NotificationListenerService

// Only query active notifications in response to a foreground user gesture.
// No subscription callback, plaintext persistence, logs or network calls.
class PaymentReader : NotificationListenerService() {
    companion object {
        private var reader: PaymentReader? = null
        private val apps = mapOf("id.dana" to "DANA", "ovo.id" to "OVO",
            "com.gojek.gopay" to "GoPay", "com.gojek.app" to "GoPay",
            "com.bca" to "BCA", "id.co.bri.brimo" to "BRImo")
        private val unsafe = Regex("""(?i)otp|verifikasi|rahasia|password|kode|pin\b|promo|gagal|batal|pending|cashback|refund|transfer|permintaan|menunggu""")
        private val currency = Regex("""(?i)\bRp\.?\s*([0-9]{1,3}(?:\.[0-9]{3})+|[0-9]+)(?:,00)?(?![0-9]|[.,][0-9])""")
        fun drafts(): List<Map<String, String>>? {
            val source = reader ?: return null
            return source.activeNotifications.orEmpty().mapNotNull { item ->
                val brand = apps[item.packageName] ?: return@mapNotNull null
                if (System.currentTimeMillis()-item.postTime !in 0L..3600000L) return@mapNotNull null
                val bundle = item.notification.extras
                val title = bundle.getCharSequence(Notification.EXTRA_TITLE) ?: ""
                val body = bundle.getCharSequence(Notification.EXTRA_BIG_TEXT) ?: bundle.getCharSequence(Notification.EXTRA_TEXT) ?: ""
                val text = "$title $body"
                if (unsafe.containsMatchIn(text) || !text.contains("berhasil",true) ||
                    !Regex("(?i)pembayaran|bayar|qris").containsMatchIn(text)) return@mapNotNull null
                val value = currency.findAll(text).singleOrNull()?.groupValues?.get(1)
                    ?.replace(".", "")?.toLongOrNull() ?: return@mapNotNull null
                if (value !in 1L..999999999999L) return@mapNotNull null
                mapOf("name" to brand, "amount" to value.toString())
            }.distinct().take(10)
        }
    }
    override fun onListenerConnected() { reader = this }
    override fun onListenerDisconnected() { if (reader === this) reader = null }
    override fun onDestroy() { if (reader === this) reader = null; super.onDestroy() }
}