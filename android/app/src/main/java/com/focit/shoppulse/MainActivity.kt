package com.focit.shoppulse

import android.content.ComponentCallbacks2
import android.os.Bundle
import android.view.WindowManager
import android.webkit.WebView
import androidx.activity.OnBackPressedCallback
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import com.getcapacitor.BridgeActivity

class MainActivity : BridgeActivity() {
    private lateinit var docIo: NativeDocumentIo
    private lateinit var vault: NativeOfflineVault
    private lateinit var networkMonitor: NativeNetworkMonitor
    private var deviceProfile: DeviceRuntimeProfile? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        super.onCreate(savedInstanceState)

        WindowCompat.setDecorFitsSystemWindows(window, true)
        @Suppress("DEPRECATION")
        if (android.os.Build.VERSION.SDK_INT < android.os.Build.VERSION_CODES.R) {
            window.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE)
        }

        docIo = NativeDocumentIo(this)
        vault = NativeOfflineVault(this)
        networkMonitor = NativeNetworkMonitor(this) { bridge?.webView }
        deviceProfile = DeviceProfileClassifier.inspect(this)

        bridge?.webView?.let { webView ->
            deviceProfile?.let { profile ->
                WebViewOptimizer.tune(webView, profile)
            }
            webView.addJavascriptInterface(
                NativeBridge(
                    activity = this,
                    webViewProvider = { bridge?.webView },
                    docIo = docIo,
                    vault = vault,
                    networkMonitor = networkMonitor
                ),
                "AndroidBridge"
            )
            // Keep safe area padding synced seamlessly without layout jumps.
            ViewCompat.setOnApplyWindowInsetsListener(webView) { view, insets ->
                val sysBars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.ime())
                view.setPadding(sysBars.left, 0, sysBars.right, 0)
                insets
            }
        }

        // Prune stale temporary exports asynchronously on cold boot.
        Thread { NativeCacheManager.pruneStaleExports(this) }.start()

        networkMonitor.register()

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                val wv: WebView? = bridge?.webView
                if (wv != null) {
                    wv.evaluateJavascript(
                        "if(typeof window.__timendexHandleBack==='function'){window.__timendexHandleBack();}else{window.history.back();}",
                        null
                    )
                } else {
                    isEnabled = false
                    onBackPressedDispatcher.onBackPressed()
                }
            }
        })
    }

    override fun onPause() {
        super.onPause()
        // Release keep-screen-on automatically if backgrounded, and pause JS timers when off-screen.
        NativeHapticsAndDisplay.setKeepScreenOn(this, false)
        bridge?.webView?.onPause()
    }

    override fun onResume() {
        super.onResume()
        bridge?.webView?.onResume()
    }

    override fun onTrimMemory(level: Int) {
        super.onTrimMemory(level)
        // TRIM_MEMORY_RUNNING_LOW == 10
        if (level >= 10) {
            Thread { NativeCacheManager.pruneStaleExports(this, maxAgeMs = 15L * 60L * 1000L, maxFiles = 4) }.start()
            bridge?.webView?.post {
                bridge?.webView?.evaluateJavascript(
                    "window.dispatchEvent(new CustomEvent('timendex:memory-pressure',{detail:{level:$level}}));",
                    null
                )
            }
        }
    }

    override fun onDestroy() {
        networkMonitor.unregister()
        docIo.shutdown()
        vault.close()
        super.onDestroy()
    }
}
