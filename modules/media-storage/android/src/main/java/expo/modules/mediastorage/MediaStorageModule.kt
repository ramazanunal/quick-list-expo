package expo.modules.mediastorage

import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.media.MediaScannerConnection
import android.net.Uri
import androidx.core.content.FileProvider
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File

/** Its own class, so its provider entry can't clash with another library's. */
class MediaStorageFileProvider : FileProvider()

/**
 * Files saved like WhatsApp's: in this app's folder under Android/media/,
 * which users can browse with a file manager or over USB, and which Android
 * keeps for the app without any storage permission. Paths are relative to
 * that folder.
 */
class MediaStorageModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw CodedException("No Android context")

  private fun root(): File =
    context.externalMediaDirs.firstOrNull { it != null }
      ?: throw CodedException("Shared storage isn't available")

  /** A path inside the app's media folder; anything that escapes it is refused. */
  private fun resolve(path: String): File {
    val base = root().canonicalFile
    val file = File(base, path).canonicalFile
    if (!file.path.startsWith(base.path + File.separator)) {
      throw CodedException("Path is outside the app's media folder")
    }
    return file
  }

  override fun definition() = ModuleDefinition {
    Name("MediaStorage")

    /** The folder's full path, for showing to the user; null if unavailable. */
    Function("rootPath") {
      context.externalMediaDirs.firstOrNull { it != null }?.path
    }

    /** Size in bytes, or -1 if there is no such file. */
    Function("size") { path: String ->
      val file = resolve(path)
      if (file.isFile) file.length() else -1L
    }

    /** Moves a downloaded file (a file:// URI in the app's cache) into place. */
    AsyncFunction("saveFrom") { fromUri: String, path: String ->
      val source = File(Uri.parse(fromUri).path ?: throw CodedException("Bad source"))
      val target = resolve(path)
      target.parentFile?.mkdirs()
      source.copyTo(target, overwrite = true)
      source.delete()
      // So file managers and computers over USB see it right away.
      MediaScannerConnection.scanFile(context, arrayOf(target.path), null, null)
    }

    Function("delete") { path: String ->
      val file = resolve(path)
      if (file.isFile && file.delete()) {
        MediaScannerConnection.scanFile(context, arrayOf(file.path), null, null)
      }
    }

    /** Opens the file in another app; false if no installed app opens it. */
    AsyncFunction("open") { path: String, mimeType: String ->
      val file = resolve(path)
      if (!file.isFile) throw CodedException("File does not exist")
      val uri = FileProvider.getUriForFile(context, "${context.packageName}.mediastorage", file)
      val intent = Intent(Intent.ACTION_VIEW)
        .setDataAndType(uri, mimeType.ifEmpty { "*/*" })
        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      val activity = appContext.currentActivity
      if (activity == null) intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      try {
        (activity ?: context).startActivity(intent)
        true
      } catch (_: ActivityNotFoundException) {
        false
      }
    }
  }
}
