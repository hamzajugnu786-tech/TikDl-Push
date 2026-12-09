package site.leadforgeai.tikdl;

import android.app.DownloadManager;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.webkit.DownloadListener;
import android.webkit.WebView;

import com.getcapacitor.BridgeActivity;

/**
 * TikDL main activity — thin native shell over the dedicated app interface
 * served by the EXISTING TikDL production backend (see capacitor.config.ts:
 * server.url = https://tikdl.leadforgeai.site/app).
 *
 * The only native customization is the download listener below. The web UI
 * triggers downloads exactly like the website (an <a> click to /api/proxy,
 * which streams the file with a proper Content-Disposition). Android's
 * WebView does not perform those downloads by itself — it forwards them to
 * a DownloadListener. We route them to the system DownloadManager so the
 * owner gets the standard Android experience: a progress notification and
 * the file saved to the public Downloads folder.
 *
 * No storage permission is required:
 *   - API 29+ : public Downloads via DownloadManager needs no permission.
 *   - API <29: the app-specific external Downloads dir is used (also
 *              permission-free) to keep the permission list at INTERNET only.
 */
public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setupDownloadListener();
    }

    @Override
    public void onResume() {
        super.onResume();
        // Idempotent retry: during the first onCreate the Capacitor bridge /
        // WebView may not be fully initialized yet on every device, in which
        // case setupDownloadListener() silently no-ops. Re-registering here
        // guarantees the DownloadListener is attached before the user can
        // tap a download button (setDownloadListener simply replaces any
        // previous listener, so repeated calls are harmless).
        setupDownloadListener();
    }

    private void setupDownloadListener() {
        WebView webView = getBridge() != null ? getBridge().getWebView() : null;
        if (webView == null) {
            return;
        }
        webView.setDownloadListener(new DownloadListener() {
            @Override
            public void onDownloadStart(String url, String userAgent, String contentDisposition,
                                        String mimetype, long contentLength) {
                try {
                    String filename = filenameFromUrl(url);

                    DownloadManager.Request request = new DownloadManager.Request(Uri.parse(url));
                    // Do NOT force a mimetype here — the /api/proxy response already
                    // carries the correct Content-Type (video/mp4, audio/mp4, image/jpeg).
                    request.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                    request.setTitle(filename);
                    request.setDescription("TikDL download");
                    if (Build.VERSION.SDK_INT >= 29) {
                        request.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, filename);
                    } else {
                        request.setDestinationInExternalFilesDir(MainActivity.this, Environment.DIRECTORY_DOWNLOADS, filename);
                    }

                    DownloadManager dm = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
                    if (dm != null) {
                        dm.enqueue(request);
                        return;
                    }
                    openInBrowser(url);
                } catch (Exception e) {
                    openInBrowser(url);
                }
            }
        });
    }

    /**
     * The proxy download URLs carry the intended filename in the query string
     * (/api/proxy?url=...&filename=Title-%40author-tikdl.mp4). Use it when
     * present so the saved file matches what the website would produce.
     */
    private String filenameFromUrl(String url) {
        try {
            Uri uri = Uri.parse(url);
            String name = uri.getQueryParameter("filename");
            if (name != null && !name.trim().isEmpty()) {
                // Strip path separators defensively — DownloadManager writes
                // relative to the destination dir.
                return name.replace("/", "_").replace("\\", "_");
            }
        } catch (Exception ignored) {
        }
        return "TikDL_Download";
    }

    /** Last-resort fallback: hand the URL to the system browser. */
    private void openInBrowser(String url) {
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(intent);
        } catch (Exception ignored) {
        }
    }
}
