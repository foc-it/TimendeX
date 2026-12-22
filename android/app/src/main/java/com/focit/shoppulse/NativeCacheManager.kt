package com.focit.shoppulse

import android.content.Context
import java.io.File

object NativeCacheManager {
    private const val EXPORT_SUBDIR = "timendex_exports"

    fun getExportCacheDir(context: Context): File {
        val dir = File(context.cacheDir, EXPORT_SUBDIR)
        if (!dir.exists()) dir.mkdirs()
        return dir
    }

    fun pruneStaleExports(
        context: Context,
        maxAgeMs: Long = 24L * 60L * 60L * 1000L,
        maxFiles: Int = 12
    ): Int {
        var removed = 0
        val targets = listOf(getExportCacheDir(context), context.cacheDir)
        val now = System.currentTimeMillis()
        for (dir in targets) {
            val files = dir.listFiles()?.filter { file ->
                file.isFile && (
                    file.name.endsWith(".pdf", ignoreCase = true) ||
                    file.name.endsWith(".csv", ignoreCase = true) ||
                    file.name.endsWith(".xlsx", ignoreCase = true)
                )
            } ?: continue
            val metas = files.map {
                CacheEntryMeta(it.name, it.lastModified(), it.length())
            }
            val pruneNames = NativeValidators.selectFilesToPrune(metas, now, maxAgeMs, maxFiles).toSet()
            for (file in files) {
                if (file.name in pruneNames && file.delete()) {
                    removed++
                }
            }
        }
        return removed
    }

    fun clearAllExports(context: Context): Int {
        var removed = 0
        val exportDir = getExportCacheDir(context)
        exportDir.listFiles()?.forEach { f ->
            if (f.isFile && f.delete()) removed++
        }
        context.cacheDir.listFiles()?.forEach { f ->
            if (f.isFile && f.name.endsWith(".pdf", ignoreCase = true) && f.delete()) removed++
        }
        return removed
    }
}
