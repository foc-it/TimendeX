package com.focit.shoppulse

import android.os.Build
import android.view.View
import android.webkit.WebSettings
import android.webkit.WebView

object WebViewOptimizer {
    fun tune(webView: WebView, profile: DeviceRuntimeProfile) {
        // Hardware compositing layer keeps scroll and transform animations smooth at 60fps.
        webView.setLayerType(View.LAYER_TYPE_HARDWARE, null)
        webView.overScrollMode = View.OVER_SCROLL_NEVER
        webView.isVerticalScrollBarEnabled = true
        webView.isHorizontalScrollBarEnabled = false
        webView.isScrollbarFadingEnabled = true

        webView.settings.apply {
            domStorageEnabled = true
            cacheMode = WebSettings.LOAD_DEFAULT
            textZoom = 100
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            allowFileAccess = false
            allowContentAccess = true
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                offscreenPreRaster = profile.enablePreRaster
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                // Avoid per-URL network SafeBrowsing lookup stalls when already enforcing HTTPS + CSP.
                safeBrowsingEnabled = false
            }
        }

        // Prevent Android LMK / OS background reaper from unloading the foreground WebView process
        // on 2GB/3GB RAM phones while preserving normal trimming when backgrounded.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            webView.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, true)
        }
    }
}
