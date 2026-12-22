package com.focit.shoppulse

import android.content.Context
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.webkit.WebView

class NativeNetworkMonitor(
    context: Context,
    private val webViewProvider: () -> WebView?
) {
    private val cm = context.applicationContext.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
    private val mainHandler = Handler(Looper.getMainLooper())
    private var callback: ConnectivityManager.NetworkCallback? = null

    fun isCurrentlyOnline(): Boolean {
        val mgr = cm ?: return true
        val net = mgr.activeNetwork ?: return false
        val caps = mgr.getNetworkCapabilities(net) ?: return false
        return caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
    }

    fun isMeteredConnection(): Boolean {
        return cm?.isActiveNetworkMetered == true
    }

    fun register() {
        val mgr = cm ?: return
        if (callback != null) return
        val cb = object : ConnectivityManager.NetworkCallback() {
            override fun onAvailable(network: Network) {
                dispatchState(true)
            }

            override fun onLost(network: Network) {
                dispatchState(isCurrentlyOnline())
            }

            override fun onCapabilitiesChanged(network: Network, networkCapabilities: NetworkCapabilities) {
                val online = networkCapabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
                dispatchState(online)
            }
        }
        callback = cb
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            mgr.registerDefaultNetworkCallback(cb)
        }
    }

    fun unregister() {
        val cb = callback ?: return
        callback = null
        try {
            cm?.unregisterNetworkCallback(cb)
        } catch (_: Exception) {
        }
    }

    private fun dispatchState(online: Boolean) {
        val metered = isMeteredConnection()
        val script = "window.dispatchEvent(new CustomEvent('timendex:network',{detail:{online:$online,metered:$metered}}));"
        mainHandler.post {
            webViewProvider()?.evaluateJavascript(script, null)
        }
    }
}
