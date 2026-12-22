package com.focit.shoppulse

import android.app.Activity
import android.webkit.JavascriptInterface
import android.webkit.WebView

class NativeBridge(
    private val activity: Activity,
    private val webViewProvider: () -> WebView?,
    private val docIo: NativeDocumentIo,
    private val vault: NativeOfflineVault,
    private val networkMonitor: NativeNetworkMonitor
) {
    @JavascriptInterface
    fun getDeviceProfile(): String {
        return DeviceProfileClassifier.inspect(activity).toJsonString()
    }

    @JavascriptInterface
    fun isNetworkOnline(): Boolean = networkMonitor.isCurrentlyOnline()

    @JavascriptInterface
    fun isNetworkMetered(): Boolean = networkMonitor.isMeteredConnection()

    @JavascriptInterface
    fun openPdf(base64Data: String, filename: String) {
        docIo.openPdfFromBase64(base64Data, filename)
    }

    @JavascriptInterface
    fun saveFile(base64Data: String, filename: String, mimeType: String) {
        docIo.saveBase64FileToDownloads(base64Data, filename, mimeType)
    }

    @JavascriptInterface
    fun generatePayslipPdf(payloadJson: String, mode: String, filename: String) {
        docIo.generateAndHandlePayslipPdf(payloadJson, mode, filename)
    }

    @JavascriptInterface
    fun generateReportPdf(payloadJson: String, mode: String, filename: String) {
        docIo.generateAndHandleReportPdf(payloadJson, mode, filename)
    }

    @JavascriptInterface
    fun exportCsvToDownloads(payloadJson: String, filename: String) {
        docIo.exportCsvToDownloads(payloadJson, filename)
    }

    @JavascriptInterface
    fun haptic(kind: String) {
        NativeHapticsAndDisplay.performHaptic(webViewProvider(), kind)
    }

    @JavascriptInterface
    fun setKeepScreenOn(enabled: Boolean) {
        NativeHapticsAndDisplay.setKeepScreenOn(activity, enabled)
    }

    @JavascriptInterface
    fun vaultPut(namespace: String, key: String, payloadJson: String): Boolean {
        return try {
            vault.put(namespace, key, payloadJson)
        } catch (_: Exception) {
            false
        }
    }

    @JavascriptInterface
    fun vaultGet(namespace: String, key: String): String {
        return try {
            vault.get(namespace, key)
        } catch (_: Exception) {
            ""
        }
    }

    @JavascriptInterface
    fun vaultClear(namespace: String) {
        try {
            if (namespace == "*") {
                vault.clearAll()
            } else {
                vault.clearNamespace(namespace)
            }
        } catch (_: Exception) {
        }
    }

    @JavascriptInterface
    fun clearNativeCache(): Int {
        return NativeCacheManager.clearAllExports(activity)
    }
}
