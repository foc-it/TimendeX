package com.focit.shoppulse

import android.app.Activity
import android.content.ContentValues
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.CancellationSignal
import android.os.Environment
import android.os.Handler
import android.os.Looper
import android.os.ParcelFileDescriptor
import android.print.PageRange
import android.print.PrintAttributes
import android.print.PrintDocumentAdapter
import android.print.PrintDocumentInfo
import android.print.PrintManager
import android.provider.MediaStore
import android.util.Base64
import android.widget.Toast
import androidx.core.content.FileProvider
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.nio.charset.StandardCharsets
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors

/**
 * Offloads Base64 decoding, MediaStore writes, native PDF rendering, printing, and sharing
 * onto a bounded 2-thread background executor so Android WebView stays responsive at 60fps.
 */
class NativeDocumentIo(private val activity: Activity) {
    private val ioExecutor: ExecutorService = Executors.newFixedThreadPool(2)
    private val mainHandler = Handler(Looper.getMainLooper())

    fun openPdfFromBase64(base64Data: String, filename: String) {
        ioExecutor.execute {
            try {
                val safeName = NativeValidators.sanitizeFilename(filename, "timendex-document.pdf", "pdf")
                val clean = if (base64Data.contains(",")) base64Data.substringAfter(",") else base64Data
                val bytes = Base64.decode(clean, Base64.DEFAULT)
                val outFile = File(NativeCacheManager.getExportCacheDir(activity), safeName)
                FileOutputStream(outFile).use { it.write(bytes) }
                launchPdfViewer(outFile)
                NativeCacheManager.pruneStaleExports(activity)
            } catch (e: Exception) {
                showToast("Could not open PDF: ${e.message}")
            }
        }
    }

    fun saveBase64FileToDownloads(base64Data: String, filename: String, mimeType: String) {
        ioExecutor.execute {
            try {
                val safeName = NativeValidators.sanitizeFilename(filename, "timendex-export")
                val clean = if (base64Data.contains(",")) base64Data.substringAfter(",") else base64Data
                val bytes = Base64.decode(clean, Base64.DEFAULT)
                writeBytesToDownloads(bytes, safeName, mimeType)
                showToast("Saved to Downloads: $safeName")
            } catch (e: Exception) {
                showToast("Download failed: ${e.message}")
            }
        }
    }

    fun generateAndHandlePayslipPdf(payloadJson: String, mode: String, filename: String) {
        ioExecutor.execute {
            try {
                val payload = JSONObject(payloadJson)
                val safeName = NativeValidators.sanitizeFilename(filename, "TimendeX-payslip.pdf", "pdf")
                val cachedFile = File(NativeCacheManager.getExportCacheDir(activity), safeName)
                NativePdfEngine.renderPayslipPdf(payload, cachedFile)
                when (mode) {
                    "download" -> {
                        writeBytesToDownloads(cachedFile.readBytes(), safeName, "application/pdf")
                        showToast("Payslip saved to Downloads: $safeName")
                    }
                    "share" -> launchShareSheet(cachedFile, "application/pdf", "Share Payslip")
                    "print" -> launchPrintSheet(cachedFile, safeName)
                    else -> launchPdfViewer(cachedFile)
                }
                NativeCacheManager.pruneStaleExports(activity)
            } catch (e: Exception) {
                showToast("Payslip PDF error: ${e.message}")
            }
        }
    }

    fun generateAndHandleReportPdf(payloadJson: String, mode: String, filename: String) {
        ioExecutor.execute {
            try {
                val payload = JSONObject(payloadJson)
                val safeName = NativeValidators.sanitizeFilename(filename, "TimendeX-report.pdf", "pdf")
                val cachedFile = File(NativeCacheManager.getExportCacheDir(activity), safeName)
                NativePdfEngine.renderReportPdf(payload, cachedFile)
                when (mode) {
                    "download" -> {
                        writeBytesToDownloads(cachedFile.readBytes(), safeName, "application/pdf")
                        showToast("Report saved to Downloads: $safeName")
                    }
                    "share" -> launchShareSheet(cachedFile, "application/pdf", "Share Report")
                    "print" -> launchPrintSheet(cachedFile, safeName)
                    else -> launchPdfViewer(cachedFile)
                }
                NativeCacheManager.pruneStaleExports(activity)
            } catch (e: Exception) {
                showToast("Report PDF error: ${e.message}")
            }
        }
    }

    fun exportCsvToDownloads(payloadJson: String, filename: String) {
        ioExecutor.execute {
            try {
                val payload = JSONObject(payloadJson)
                val safeName = NativeValidators.sanitizeFilename(filename, "TimendeX-export.csv", "csv")
                val headers = payload.optJSONArray("headers") ?: JSONArray()
                val rows = payload.optJSONArray("rows") ?: JSONArray()
                val sb = StringBuilder()
                // UTF-8 BOM for Microsoft Excel compatibility
                sb.append('\uFEFF')
                val hCells = (0 until headers.length()).map { NativeValidators.escapeCsvCell(headers.optString(it, "")) }
                sb.append(hCells.joinToString(",")).append("\r\n")
                for (i in 0 until rows.length()) {
                    val rowArr = rows.optJSONArray(i) ?: JSONArray()
                    val rCells = (0 until rowArr.length()).map { NativeValidators.escapeCsvCell(rowArr.opt(it)) }
                    sb.append(rCells.joinToString(",")).append("\r\n")
                }
                val bytes = sb.toString().toByteArray(StandardCharsets.UTF_8)
                writeBytesToDownloads(bytes, safeName, "text/csv")
                showToast("Exported CSV to Downloads: $safeName")
            } catch (e: Exception) {
                showToast("CSV export failed: ${e.message}")
            }
        }
    }

    fun writeBytesToDownloads(bytes: ByteArray, safeName: String, mimeType: String) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val values = ContentValues().apply {
                put(MediaStore.Downloads.DISPLAY_NAME, safeName)
                put(MediaStore.Downloads.MIME_TYPE, mimeType)
                put(MediaStore.Downloads.IS_PENDING, 1)
            }
            val resolver = activity.contentResolver
            val uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
            if (uri != null) {
                resolver.openOutputStream(uri)?.use { it.write(bytes) }
                values.clear()
                values.put(MediaStore.Downloads.IS_PENDING, 0)
                resolver.update(uri, values, null, null)
            }
        } else {
            val downloadsDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)
            if (!downloadsDir.exists()) downloadsDir.mkdirs()
            val file = File(downloadsDir, safeName)
            FileOutputStream(file).use { it.write(bytes) }
        }
    }

    private fun launchPdfViewer(file: File) {
        val uri: Uri = FileProvider.getUriForFile(activity, "${activity.packageName}.fileprovider", file)
        mainHandler.post {
            val intent = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(uri, "application/pdf")
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            val chooser = Intent.createChooser(intent, "Open with PDF Viewer").apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            activity.startActivity(chooser)
        }
    }

    private fun launchShareSheet(file: File, mimeType: String, title: String) {
        val uri: Uri = FileProvider.getUriForFile(activity, "${activity.packageName}.fileprovider", file)
        mainHandler.post {
            val intent = Intent(Intent.ACTION_SEND).apply {
                type = mimeType
                putExtra(Intent.EXTRA_STREAM, uri)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            val chooser = Intent.createChooser(intent, title).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            activity.startActivity(chooser)
        }
    }

    private fun launchPrintSheet(file: File, jobName: String) {
        mainHandler.post {
            val printManager = activity.getSystemService(Activity.PRINT_SERVICE) as? PrintManager ?: return@post
            val adapter = object : PrintDocumentAdapter() {
                override fun onLayout(
                    oldAttributes: PrintAttributes?,
                    newAttributes: PrintAttributes?,
                    cancellationSignal: CancellationSignal?,
                    callback: LayoutResultCallback?,
                    extras: Bundle?
                ) {
                    if (cancellationSignal?.isCanceled == true) {
                        callback?.onLayoutCancelled()
                        return
                    }
                    val info = PrintDocumentInfo.Builder(jobName)
                        .setContentType(PrintDocumentInfo.CONTENT_TYPE_DOCUMENT)
                        .build()
                    callback?.onLayoutFinished(info, true)
                }

                override fun onWrite(
                    pages: Array<out PageRange>?,
                    destination: ParcelFileDescriptor?,
                    cancellationSignal: CancellationSignal?,
                    callback: WriteResultCallback?
                ) {
                    try {
                        val fd = destination?.fileDescriptor ?: throw IllegalStateException("No print file descriptor")
                        FileInputStream(file).use { input ->
                            FileOutputStream(fd).use { output ->
                                input.copyTo(output)
                            }
                        }
                        callback?.onWriteFinished(arrayOf(PageRange.ALL_PAGES))
                    } catch (e: Exception) {
                        callback?.onWriteFailed(e.message)
                    }
                }
            }
            printManager.print(jobName, adapter, null)
        }
    }

    private fun showToast(message: String) {
        mainHandler.post {
            Toast.makeText(activity, message, Toast.LENGTH_LONG).show()
        }
    }

    fun shutdown() {
        ioExecutor.shutdown()
    }
}
