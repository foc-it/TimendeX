package com.focit.shoppulse

import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import android.graphics.pdf.PdfDocument
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream

/**
 * Native Android A4 PDF renderer backed by android.graphics.pdf.PdfDocument.
 * Avoids loading multi-hundred KB JavaScript PDF generators inside low-RAM WebViews.
 */
object NativePdfEngine {
    // 72 DPI A4 portrait & landscape dimensions in points
    private const val A4_W = 595
    private const val A4_H = 842
    private const val A4_LAND_W = 842
    private const val A4_LAND_H = 595

    private val COLOR_TEAL = Color.rgb(8, 126, 112)
    private val COLOR_INK = Color.rgb(15, 23, 42)
    private val COLOR_MUTED = Color.rgb(71, 85, 105)
    private val COLOR_LIGHT_MUTED = Color.rgb(148, 163, 184)
    private val COLOR_CARD_BG = Color.rgb(248, 250, 252)
    private val COLOR_NOTE_BG = Color.rgb(244, 248, 246)
    private val COLOR_BORDER = Color.rgb(226, 232, 240)

    fun renderPayslipPdf(payload: JSONObject, outFile: File): File {
        val doc = PdfDocument()
        try {
            val pageInfo = PdfDocument.PageInfo.Builder(A4_W, A4_H, 1).create()
            val page = doc.startPage(pageInfo)
            val canvas = page.canvas

            val margin = 42f
            val contentW = A4_W - (margin * 2f)

            val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.FILL }
            val strokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.STROKE
                strokeWidth = 0.75f
                color = COLOR_BORDER
            }
            val textPaint = Paint(Paint.ANTI_ALIAS_FLAG)

            // 1. Header Banner
            fillPaint.color = COLOR_TEAL
            canvas.drawRect(0f, 0f, A4_W.toFloat(), 102f, fillPaint)

            textPaint.color = Color.WHITE
            textPaint.typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
            textPaint.textSize = 22f
            textPaint.textAlign = Paint.Align.LEFT
            canvas.drawText("TimendeX", margin, 40f, textPaint)

            textPaint.typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.NORMAL)
            textPaint.textSize = 10.5f
            canvas.drawText("EMPLOYEE SALARY STATEMENT", margin, 62f, textPaint)

            val generatedLabel = payload.optString("generatedAt", "")
            textPaint.textSize = 8.5f
            canvas.drawText("Generated Time: $generatedLabel", margin, 82f, textPaint)

            val monthLabel = payload.optString("month", "")
            val companyName = payload.optString("companyName", "Company")
            textPaint.textAlign = Paint.Align.RIGHT
            textPaint.typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
            textPaint.textSize = 15f
            canvas.drawText(monthLabel, A4_W - margin, 44f, textPaint)

            textPaint.typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.NORMAL)
            textPaint.textSize = 10f
            canvas.drawText(companyName, A4_W - margin, 68f, textPaint)

            // 2. Employee Info Card
            var curY = 122f
            val infoRect = RectF(margin, curY, margin + contentW, curY + 86f)
            fillPaint.color = COLOR_CARD_BG
            canvas.drawRoundRect(infoRect, 6f, 6f, fillPaint)
            canvas.drawRoundRect(infoRect, 6f, 6f, strokePaint)

            textPaint.textAlign = Paint.Align.LEFT
            textPaint.color = COLOR_INK
            textPaint.typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
            textPaint.textSize = 9.5f
            canvas.drawText("EMPLOYEE INFORMATION", margin + 16f, curY + 20f, textPaint)
            canvas.drawText("STATEMENT DETAILS", margin + 270f, curY + 20f, textPaint)

            textPaint.typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.NORMAL)
            textPaint.color = COLOR_MUTED
            textPaint.textSize = 9f
            val empName = payload.optString("employeeName", "Team member")
            val salaryType = payload.optString("salaryType", "MONTHLY").uppercase()
            val presentUnits = payload.optInt("presentUnits", 0)
            val status = payload.optString("status", "APPROVED").uppercase()
            canvas.drawText("Name: $empName", margin + 16f, curY + 38f, textPaint)
            canvas.drawText("Salary Type: $salaryType", margin + 16f, curY + 55f, textPaint)
            canvas.drawText("Days Attended: $presentUnits days", margin + 16f, curY + 72f, textPaint)

            canvas.drawText("Pay Period: ${if (monthLabel.isEmpty()) "-" else monthLabel}", margin + 270f, curY + 38f, textPaint)
            canvas.drawText("Status: $status", margin + 270f, curY + 55f, textPaint)
            canvas.drawText("Generated: $generatedLabel", margin + 270f, curY + 72f, textPaint)

            curY = 226f

            // 3. Breakdown Table Header
            fillPaint.color = COLOR_TEAL
            canvas.drawRect(margin, curY, margin + contentW, curY + 24f, fillPaint)
            textPaint.color = Color.WHITE
            textPaint.typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
            textPaint.textSize = 9f
            canvas.drawText("SALARY / REMUNERATION COMPONENT", margin + 12f, curY + 15.5f, textPaint)
            textPaint.textAlign = Paint.Align.RIGHT
            canvas.drawText("AMOUNT / TIME", margin + contentW - 12f, curY + 15.5f, textPaint)
            curY += 24f

            val baseMins = payload.optLong("baseMinutes", 0L)
            val otMins = payload.optLong("overtimeMinutes", 0L)
            val items = listOf(
                "Base Time Worked" to NativeValidators.formatMinutesHm(baseMins),
                "Overtime Worked" to NativeValidators.formatMinutesHm(otMins),
                "Base Earnings" to NativeValidators.formatRupeesFromPaise(payload.optLong("baseEarningsPaise", 0L)),
                "Overtime Earnings" to NativeValidators.formatRupeesFromPaise(payload.optLong("overtimeEarningsPaise", 0L)),
                "Performance Bonus & Incentives" to NativeValidators.formatRupeesFromPaise(payload.optLong("bonusPaise", 0L)),
                "Deductions & Penalties" to NativeValidators.formatRupeesFromPaise(payload.optLong("deductionsPaise", 0L)),
                "Salary Advances / Recoveries" to NativeValidators.formatRupeesFromPaise(payload.optLong("advancesPaise", 0L)),
                "Present Working Days" to "$presentUnits days",
                "Paid Leave Days" to "${payload.optInt("paidLeaveDays", 0)} days",
                "Unpaid Leave Days" to "${payload.optInt("unpaidLeaveDays", 0)} days"
            )

            val rowH = 22f
            val colSplitX = margin + 285f
            items.forEachIndexed { idx, (label, value) ->
                fillPaint.color = if (idx % 2 == 1) COLOR_CARD_BG else Color.WHITE
                canvas.drawRect(margin, curY, margin + contentW, curY + rowH, fillPaint)
                canvas.drawLine(margin, curY + rowH, margin + contentW, curY + rowH, strokePaint)
                canvas.drawLine(margin, curY, margin, curY + rowH, strokePaint)
                canvas.drawLine(colSplitX, curY, colSplitX, curY + rowH, strokePaint)
                canvas.drawLine(margin + contentW, curY, margin + contentW, curY + rowH, strokePaint)

                textPaint.textAlign = Paint.Align.LEFT
                textPaint.typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.NORMAL)
                textPaint.color = COLOR_INK
                textPaint.textSize = 9f
                canvas.drawText(label, margin + 12f, curY + 14.5f, textPaint)

                textPaint.textAlign = Paint.Align.RIGHT
                textPaint.typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
                canvas.drawText(value, margin + contentW - 12f, curY + 14.5f, textPaint)
                curY += rowH
            }

            // Net Pay Row
            val netRowH = 31f
            fillPaint.color = COLOR_TEAL
            canvas.drawRect(margin, curY, margin + contentW, curY + netRowH, fillPaint)
            textPaint.color = Color.WHITE
            textPaint.textAlign = Paint.Align.LEFT
            textPaint.typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
            textPaint.textSize = 11f
            canvas.drawText("NET TAKE-HOME PAY", margin + 14f, curY + 19.5f, textPaint)
            textPaint.textAlign = Paint.Align.RIGHT
            textPaint.textSize = 13.5f
            canvas.drawText(
                NativeValidators.formatRupeesFromPaise(payload.optLong("netPayPaise", 0L)),
                margin + contentW - 14f,
                curY + 20f,
                textPaint
            )
            curY += netRowH + 24f

            // Notes card
            val noteRect = RectF(margin, curY, margin + contentW, curY + 54f)
            fillPaint.color = COLOR_NOTE_BG
            canvas.drawRoundRect(noteRect, 4f, 4f, fillPaint)
            canvas.drawRoundRect(noteRect, 4f, 4f, strokePaint)

            textPaint.textAlign = Paint.Align.LEFT
            textPaint.typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.NORMAL)
            textPaint.color = COLOR_MUTED
            textPaint.textSize = 8f
            val policyVer = payload.optString("calculationPolicyVersion", "2026-1")
            canvas.drawText("- Computer-generated salary statement issued by TimendeX. No physical signature required.", margin + 12f, curY + 16f, textPaint)
            canvas.drawText("- Policy version: $policyVer  |  Final payout status: $status", margin + 12f, curY + 31f, textPaint)
            canvas.drawText("- Contact your workspace administrator at $companyName for corrections.", margin + 12f, curY + 46f, textPaint)

            // Footer
            canvas.drawLine(margin, 792f, margin + contentW, 792f, strokePaint)
            textPaint.color = COLOR_LIGHT_MUTED
            textPaint.textSize = 8f
            canvas.drawText("TimendeX Salary Statement - $companyName - Confidential", margin, 808f, textPaint)
            textPaint.textAlign = Paint.Align.RIGHT
            canvas.drawText("Page 1 of 1", margin + contentW, 808f, textPaint)

            doc.finishPage(page)
            outFile.parentFile?.mkdirs()
            FileOutputStream(outFile).use { fos -> doc.writeTo(fos) }
            return outFile
        } finally {
            doc.close()
        }
    }

    fun renderReportPdf(payload: JSONObject, outFile: File): File {
        val doc = PdfDocument()
        try {
            val companyName = payload.optString("companyName", "Company")
            val title = payload.optString("title", "Workspace Report")
            val month = payload.optString("month", "")
            val generatedAt = payload.optString("generatedAt", "")
            val headersJson = payload.optJSONArray("headers") ?: JSONArray()
            val rowsJson = payload.optJSONArray("rows") ?: JSONArray()

            val headers = List(headersJson.length()) { headersJson.optString(it, "") }
            val colCount = headers.size.coerceAtLeast(1)

            val margin = 36f
            val contentW = A4_LAND_W - (margin * 2f)
            val colW = contentW / colCount
            val rowH = 21f
            val startTableY = 128f
            val maxY = A4_LAND_H - 46f

            val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.FILL }
            val strokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.STROKE
                strokeWidth = 0.6f
                color = COLOR_BORDER
            }
            val textPaint = Paint(Paint.ANTI_ALIAS_FLAG)

            var pageNum = 1
            var page = doc.startPage(PdfDocument.PageInfo.Builder(A4_LAND_W, A4_LAND_H, pageNum).create())
            var canvas = page.canvas

            fun drawPageHeader(c: android.graphics.Canvas, currentPageNum: Int) {
                fillPaint.color = COLOR_TEAL
                c.drawRect(0f, 0f, A4_LAND_W.toFloat(), 76f, fillPaint)
                textPaint.color = Color.WHITE
                textPaint.textAlign = Paint.Align.LEFT
                textPaint.typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
                textPaint.textSize = 18f
                c.drawText("TimendeX", margin, 32f, textPaint)
                textPaint.typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.NORMAL)
                textPaint.textSize = 10f
                c.drawText("$title ($month)", margin, 52f, textPaint)

                textPaint.textAlign = Paint.Align.RIGHT
                c.drawText(companyName, A4_LAND_W - margin, 32f, textPaint)
                textPaint.textSize = 8.5f
                c.drawText("Generated: $generatedAt", A4_LAND_W - margin, 52f, textPaint)

                // Table header strip
                fillPaint.color = COLOR_TEAL
                c.drawRect(margin, startTableY - 22f, margin + contentW, startTableY, fillPaint)
                textPaint.color = Color.WHITE
                textPaint.textAlign = Paint.Align.LEFT
                textPaint.typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
                textPaint.textSize = 8.5f
                headers.forEachIndexed { idx, h ->
                    c.drawText(truncateText(h, colW - 10f, textPaint), margin + (idx * colW) + 5f, startTableY - 7f, textPaint)
                }

                // Footer
                textPaint.color = COLOR_LIGHT_MUTED
                textPaint.typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.NORMAL)
                textPaint.textSize = 8f
                c.drawText("TimendeX Report - $companyName", margin, A4_LAND_H - 18f, textPaint)
                textPaint.textAlign = Paint.Align.RIGHT
                c.drawText("Page $currentPageNum", A4_LAND_W - margin, A4_LAND_H - 18f, textPaint)
            }

            drawPageHeader(canvas, pageNum)
            var curY = startTableY

            for (rIdx in 0 until rowsJson.length()) {
                if (curY + rowH > maxY) {
                    doc.finishPage(page)
                    pageNum++
                    page = doc.startPage(PdfDocument.PageInfo.Builder(A4_LAND_W, A4_LAND_H, pageNum).create())
                    canvas = page.canvas
                    drawPageHeader(canvas, pageNum)
                    curY = startTableY
                }
                val rowArr = rowsJson.optJSONArray(rIdx) ?: JSONArray()
                fillPaint.color = if (rIdx % 2 == 1) COLOR_CARD_BG else Color.WHITE
                canvas.drawRect(margin, curY, margin + contentW, curY + rowH, fillPaint)
                canvas.drawLine(margin, curY + rowH, margin + contentW, curY + rowH, strokePaint)

                textPaint.textAlign = Paint.Align.LEFT
                textPaint.typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.NORMAL)
                textPaint.color = COLOR_INK
                textPaint.textSize = 8.5f
                for (cIdx in 0 until colCount) {
                    val cell = rowArr.optString(cIdx, "-")
                    canvas.drawText(
                        truncateText(cell, colW - 10f, textPaint),
                        margin + (cIdx * colW) + 5f,
                        curY + 14f,
                        textPaint
                    )
                }
                curY += rowH
            }

            doc.finishPage(page)
            outFile.parentFile?.mkdirs()
            FileOutputStream(outFile).use { fos -> doc.writeTo(fos) }
            return outFile
        } finally {
            doc.close()
        }
    }

    private fun truncateText(text: String, maxWidthPx: Float, paint: Paint): String {
        if (text.isEmpty() || paint.measureText(text) <= maxWidthPx) return text
        val ellipsis = "…"
        var end = text.length
        while (end > 1 && paint.measureText(text.substring(0, end) + ellipsis) > maxWidthPx) {
            end--
        }
        return text.substring(0, end) + ellipsis
    }
}
