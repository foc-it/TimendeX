package com.focit.shoppulse

import java.io.File
import java.text.NumberFormat
import java.util.Locale

data class DeviceClassification(
    val tier: String,
    val recommendedDprCap: Double,
    val enablePreRaster: Boolean
)

data class CacheEntryMeta(
    val name: String,
    val lastModifiedMs: Long,
    val sizeBytes: Long
)

object NativeValidators {
    private val UNSAFE_NAME_CHARS = Regex("[^A-Za-z0-9._ -]")
    private val FORMULA_PREFIX = Regex("^[\\s]*[=+\\-@\\t\\r].*")
    private val INDIAN_LOCALE = Locale("en", "IN")

    fun sanitizeFilename(raw: String?, fallback: String, requiredExtension: String? = null): String {
        val base = File((raw ?: "").trim()).name.trim()
        val cleaned = base.replace(UNSAFE_NAME_CHARS, "_").trim('.', ' ')
        val candidate = if (cleaned.isEmpty()) fallback else cleaned
        if (requiredExtension.isNullOrBlank()) return candidate
        val normalizedExt = requiredExtension.trimStart('.').lowercase(Locale.ROOT)
        return if (candidate.lowercase(Locale.ROOT).endsWith(".$normalizedExt")) {
            candidate.dropLast(normalizedExt.length) + normalizedExt
        } else {
            "$candidate.$normalizedExt"
        }
    }

    fun escapeCsvCell(raw: Any?): String {
        val text = raw?.toString() ?: ""
        val formulaSafe = if (FORMULA_PREFIX.matches(text)) "'$text" else text
        val escaped = formulaSafe.replace("\"", "\"\"")
        return if (escaped.contains(',') || escaped.contains('"') || escaped.contains('\n') || escaped.contains('\r')) {
            "\"$escaped\""
        } else {
            escaped
        }
    }

    fun formatRupeesFromPaise(paise: Long): String {
        val amount = paise.toDouble() / 100.0
        val fmt = NumberFormat.getNumberInstance(INDIAN_LOCALE).apply {
            minimumFractionDigits = 2
            maximumFractionDigits = 2
        }
        return "Rs. ${fmt.format(amount)}"
    }

    fun formatMinutesHm(minutes: Long): String {
        val safe = maxOf(0L, minutes)
        val h = safe / 60L
        val m = safe % 60L
        return if (h > 0) "${h}h ${m}m" else "${m}m"
    }

    fun classifyDeviceTier(totalRamMb: Long, cpuCores: Int, isLowRamFlag: Boolean): DeviceClassification {
        return when {
            isLowRamFlag || (totalRamMb in 1..3200) || cpuCores <= 4 -> {
                DeviceClassification(tier = "low", recommendedDprCap = 1.0, enablePreRaster = false)
            }
            totalRamMb >= 6000 && cpuCores >= 8 -> {
                DeviceClassification(tier = "high", recommendedDprCap = 2.0, enablePreRaster = true)
            }
            else -> {
                DeviceClassification(tier = "standard", recommendedDprCap = 1.5, enablePreRaster = true)
            }
        }
    }

    fun selectFilesToPrune(
        entries: List<CacheEntryMeta>,
        nowMs: Long,
        maxAgeMs: Long = 24L * 60L * 60L * 1000L,
        maxFiles: Int = 12
    ): List<String> {
        val toRemove = linkedSetOf<String>()
        val kept = mutableListOf<CacheEntryMeta>()
        for (entry in entries) {
            if (nowMs - entry.lastModifiedMs > maxAgeMs) {
                toRemove.add(entry.name)
            } else {
                kept.add(entry)
            }
        }
        if (kept.size > maxFiles) {
            kept.sortedBy { it.lastModifiedMs }
                .take(kept.size - maxFiles)
                .forEach { toRemove.add(it.name) }
        }
        return toRemove.toList()
    }
}
