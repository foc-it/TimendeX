package com.focit.shoppulse

import android.app.ActivityManager
import android.content.Context
import android.os.Build
import org.json.JSONObject

data class DeviceRuntimeProfile(
    val tier: String,
    val totalRamMb: Long,
    val availRamMb: Long,
    val isLowRamDevice: Boolean,
    val cpuCores: Int,
    val sdkInt: Int,
    val recommendedDprCap: Double,
    val enablePreRaster: Boolean
) {
    fun toJsonString(): String {
        return JSONObject().apply {
            put("tier", tier)
            put("totalRamMb", totalRamMb)
            put("availRamMb", availRamMb)
            put("isLowRamDevice", isLowRamDevice)
            put("cpuCores", cpuCores)
            put("sdkInt", sdkInt)
            put("recommendedDprCap", recommendedDprCap)
            put("enablePreRaster", enablePreRaster)
        }.toString()
    }
}

object DeviceProfileClassifier {
    fun inspect(context: Context): DeviceRuntimeProfile {
        val am = context.getSystemService(Context.ACTIVITY_SERVICE) as? ActivityManager
        val memInfo = ActivityManager.MemoryInfo()
        am?.getMemoryInfo(memInfo)

        val totalRamMb = memInfo.totalMem / (1024L * 1024L)
        val availRamMb = memInfo.availMem / (1024L * 1024L)
        val isLowRam = (am?.isLowRamDevice == true) || memInfo.lowMemory
        val cores = Runtime.getRuntime().availableProcessors().coerceAtLeast(1)
        val cls = NativeValidators.classifyDeviceTier(totalRamMb, cores, isLowRam)

        return DeviceRuntimeProfile(
            tier = cls.tier,
            totalRamMb = totalRamMb,
            availRamMb = availRamMb,
            isLowRamDevice = isLowRam,
            cpuCores = cores,
            sdkInt = Build.VERSION.SDK_INT,
            recommendedDprCap = cls.recommendedDprCap,
            enablePreRaster = cls.enablePreRaster
        )
    }
}
