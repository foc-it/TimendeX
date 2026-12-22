package com.focit.shoppulse

import android.content.ContentValues
import android.content.Context
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper

/**
 * Lightweight built-in SQLite cache for quick dashboard hydration on slow/offline networks.
 * Scoped by user/workspace namespace and purged explicitly on sign-out or critical memory trim.
 */
class NativeOfflineVault(context: Context) : SQLiteOpenHelper(
    context.applicationContext,
    DB_NAME,
    null,
    DB_VERSION
) {
    companion object {
        private const val DB_NAME = "timendex_vault.db"
        private const val DB_VERSION = 1
        private const val TABLE_KV = "kv_cache"
        private const val MAX_PAYLOAD_CHARS = 262_144
        private const val MAX_ENTRIES = 64
    }

    override fun onCreate(db: SQLiteDatabase) {
        db.execSQL(
            """
            CREATE TABLE IF NOT EXISTS $TABLE_KV (
                cache_key TEXT PRIMARY KEY,
                namespace TEXT NOT NULL,
                payload TEXT NOT NULL,
                updated_at INTEGER NOT NULL
            )
            """.trimIndent()
        )
        db.execSQL("CREATE INDEX IF NOT EXISTS idx_vault_ns ON $TABLE_KV(namespace, updated_at)")
    }

    override fun onUpgrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) {
        db.execSQL("DROP TABLE IF EXISTS $TABLE_KV")
        onCreate(db)
    }

    fun put(namespace: String, key: String, payload: String): Boolean {
        if (namespace.isBlank() || key.isBlank() || payload.length > MAX_PAYLOAD_CHARS) return false
        val scopedKey = "$namespace::$key"
        val values = ContentValues().apply {
            put("cache_key", scopedKey)
            put("namespace", namespace)
            put("payload", payload)
            put("updated_at", System.currentTimeMillis())
        }
        val db = writableDatabase
        db.insertWithOnConflict(TABLE_KV, null, values, SQLiteDatabase.CONFLICT_REPLACE)
        pruneExcessEntries(db)
        return true
    }

    fun get(namespace: String, key: String): String {
        if (namespace.isBlank() || key.isBlank()) return ""
        val scopedKey = "$namespace::$key"
        readableDatabase.rawQuery(
            "SELECT payload FROM $TABLE_KV WHERE cache_key = ? LIMIT 1",
            arrayOf(scopedKey)
        ).use { cursor ->
            return if (cursor.moveToFirst()) cursor.getString(0) ?: "" else ""
        }
    }

    fun clearNamespace(namespace: String): Int {
        if (namespace.isBlank()) return 0
        return writableDatabase.delete(TABLE_KV, "namespace = ?", arrayOf(namespace))
    }

    fun clearAll(): Int {
        return writableDatabase.delete(TABLE_KV, null, null)
    }

    private fun pruneExcessEntries(db: SQLiteDatabase) {
        db.execSQL(
            """
            DELETE FROM $TABLE_KV
            WHERE cache_key NOT IN (
                SELECT cache_key FROM $TABLE_KV ORDER BY updated_at DESC LIMIT $MAX_ENTRIES
            )
            """.trimIndent()
        )
    }
}
