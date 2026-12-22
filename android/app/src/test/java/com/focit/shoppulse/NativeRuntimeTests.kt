package com.focit.shoppulse

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class NativeRuntimeTests {
    @Test
    fun sanitizeFilename_removesPathTraversalAndEnforcesExtension() {
        assertEquals(
            "Payslip_2026.pdf",
            NativeValidators.sanitizeFilename("../../Payslip_2026", "fallback.pdf", "pdf")
        )
        assertEquals(
            "fallback.pdf",
            NativeValidators.sanitizeFilename("...   ", "fallback.pdf", "pdf")
        )
        assertEquals(
            "Report_Q1.pdf",
            NativeValidators.sanitizeFilename("Report:Q1.PDF", "fallback.pdf", "pdf")
        )
    }

    @Test
    fun escapeCsvCell_neutralizesFormulaInjectionAndQuotesCommas() {
        assertEquals("'=SUM(A1:A2)", NativeValidators.escapeCsvCell("=SUM(A1:A2)"))
        assertEquals("'+cmd", NativeValidators.escapeCsvCell("+cmd"))
        assertEquals("'-100", NativeValidators.escapeCsvCell("-100"))
        assertEquals("'@IMPORT", NativeValidators.escapeCsvCell("@IMPORT"))
        assertEquals("\"Hello, World\"", NativeValidators.escapeCsvCell("Hello, World"))
    }

    @Test
    fun formatRupeesAndMinutes_formatsIndianCurrencyAndDurationCleanly() {
        assertEquals("Rs. 12,345.67", NativeValidators.formatRupeesFromPaise(1234567L))
        assertEquals("0m", NativeValidators.formatMinutesHm(-5L))
        assertEquals("45m", NativeValidators.formatMinutesHm(45L))
        assertEquals("8h 15m", NativeValidators.formatMinutesHm(495L))
    }

    @Test
    fun classifyDeviceTier_detectsLowStandardAndHighSpecs() {
        val lowByRam = NativeValidators.classifyDeviceTier(totalRamMb = 2048L, cpuCores = 8, isLowRamFlag = false)
        assertEquals("low", lowByRam.tier)
        assertEquals(1.0, lowByRam.recommendedDprCap, 0.01)
        assertFalse(lowByRam.enablePreRaster)

        val lowByFlag = NativeValidators.classifyDeviceTier(totalRamMb = 6144L, cpuCores = 8, isLowRamFlag = true)
        assertEquals("low", lowByFlag.tier)

        val high = NativeValidators.classifyDeviceTier(totalRamMb = 8192L, cpuCores = 8, isLowRamFlag = false)
        assertEquals("high", high.tier)
        assertTrue(high.enablePreRaster)
    }

    @Test
    fun selectFilesToPrune_evictsExpiredAndOldestExcessFiles() {
        val now = 100_000_000L
        val entries = listOf(
            CacheEntryMeta("expired.pdf", now - 90_000_000L, 100),
            CacheEntryMeta("keep_old.pdf", now - 10_000L, 100),
            CacheEntryMeta("keep_mid.pdf", now - 5_000L, 100),
            CacheEntryMeta("keep_new.pdf", now - 1_000L, 100)
        )
        val pruned = NativeValidators.selectFilesToPrune(entries, nowMs = now, maxAgeMs = 86_400_000L, maxFiles = 2)
        assertEquals(listOf("expired.pdf", "keep_old.pdf"), pruned)
    }
}
