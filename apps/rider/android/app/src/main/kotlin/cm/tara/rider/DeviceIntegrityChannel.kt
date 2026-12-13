package cm.tara.rider

import android.content.Context
import android.os.Build
import com.google.android.play.core.integrity.IntegrityManagerFactory
import com.google.android.play.core.integrity.IntegrityTokenRequest
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel
import java.io.File

/**
 * Protections du téléphone (L10), appelées par `tara_core/security/device_integrity.dart`.
 * L'app ne juge pas : elle transmet le jeton de Google et ses propres constats au serveur.
 */
object DeviceIntegrityChannel {
    private const val CHANNEL = "cm.tara/device_integrity"

    /** Fichiers laissés par les outils qui modifient le téléphone (su, Magisk). */
    private val ROOT_PATHS = listOf(
        "/system/bin/su", "/system/xbin/su", "/sbin/su", "/su/bin/su", "/system/sd/xbin/su",
        "/data/local/su", "/data/local/bin/su", "/data/local/xbin/su", "/system/app/Superuser.apk",
        "/system/bin/magisk", "/sbin/magisk", "/data/adb/magisk", "/cache/magisk.log",
    )

    fun register(engine: FlutterEngine, context: Context) {
        MethodChannel(engine.dartExecutor.binaryMessenger, CHANNEL).setMethodCallHandler { call, result ->
            when (call.method) {
                "integrityToken" -> {
                    val nonce = call.argument<String>("nonce")
                    if (nonce == null) {
                        result.error("NO_NONCE", null, null)
                        return@setMethodCallHandler
                    }
                    IntegrityManagerFactory.create(context.applicationContext)
                        .requestIntegrityToken(IntegrityTokenRequest.builder().setNonce(nonce).build())
                        .addOnSuccessListener { response -> result.success(response.token()) }
                        // Google Play absent ou injoignable : le serveur en décide.
                        .addOnFailureListener { result.success(null) }
                }
                "looksModified" -> result.success(looksModified())
                else -> result.notImplemented()
            }
        }
    }

    private fun looksModified(): Boolean =
        Build.TAGS?.contains("test-keys") == true || ROOT_PATHS.any { File(it).exists() }
}
