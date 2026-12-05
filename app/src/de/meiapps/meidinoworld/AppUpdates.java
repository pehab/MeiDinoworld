package de.meiapps.meidinoworld;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

final class AppUpdates {
    private static final String PROJECT = "pehab/MeiDinoworld";
    private static final String API = "https://api.github.com/repos/" + PROJECT + "/releases/latest";
    private final Activity activity;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private AlertDialog dialog;
    private boolean checking;

    AppUpdates(Activity activity) {
        this.activity = activity;
    }

    boolean showing() {
        return dialog != null && dialog.isShowing();
    }

    void check() {
        if (checking || showing()) return;
        checking = true;
        dialog = new AlertDialog.Builder(activity)
                .setTitle("MeiDinoWorld-Update")
                .setMessage("Suche nach einer neuen Version …")
                .setNegativeButton("Schließen", null)
                .show();
        worker.execute(() -> {
            String message;
            String download = null;
            try {
                String installed = activity.getPackageManager()
                        .getPackageInfo(activity.getPackageName(), 0).versionName;
                JSONObject release = latest();
                if (release == null) {
                    message = "Es ist noch keine öffentliche Version verfügbar.";
                } else {
                    String tag = release.getString("tag_name");
                    String version = tag.startsWith("v") ? tag.substring(1) : tag;
                    if (compareVersions(version, installed) <= 0) {
                        message = "Du hast die aktuelle Version " + installed + ".";
                    } else {
                        String file = "MeiDinoWorld-" + version + ".apk";
                        var assets = release.getJSONArray("assets");
                        String expected = "https://github.com/" + PROJECT + "/releases/download/" + tag + "/" + file;
                        for (int i = 0; i < assets.length(); i++) {
                            JSONObject asset = assets.getJSONObject(i);
                            if (file.equals(asset.optString("name"))
                                    && expected.equals(asset.optString("browser_download_url"))) {
                                download = expected;
                                break;
                            }
                        }
                        message = download == null ? "Für Version " + version + " ist noch keine APK verfügbar."
                                : "Version " + version + " ist verfügbar. Der Download öffnet sich im Browser.";
                    }
                }
            } catch (Exception ignored) {
                message = "Die Updateprüfung ist gerade nicht verfügbar. Dein Spiel bleibt offline spielbar.";
            }
            String text = message;
            String apk = download;
            activity.runOnUiThread(() -> showResult(text, apk));
        });
    }

    private void showResult(String message, String apk) {
        checking = false;
        if (activity.isFinishing() || activity.isDestroyed() || !showing()) return;
        dialog.dismiss();
        AlertDialog.Builder result = new AlertDialog.Builder(activity)
                .setTitle("MeiDinoWorld-Update").setMessage(message).setNegativeButton("Schließen", null);
        if (apk != null) result.setPositiveButton("APK herunterladen", (d, which) -> openBrowser(apk));
        dialog = result.show();
    }

    private void openBrowser(String url) {
        try {
            activity.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
        } catch (ActivityNotFoundException ignored) {
            dialog = new AlertDialog.Builder(activity)
                    .setMessage("Auf diesem Gerät ist kein Browser verfügbar.")
                    .setPositiveButton("OK", null).show();
        }
    }

    static int compareVersions(String first, String second) {
        if (first == null || second == null || !first.matches("[0-9]{1,6}\\.[0-9]{1,6}\\.[0-9]{1,6}")
                || !second.matches("[0-9]{1,6}\\.[0-9]{1,6}\\.[0-9]{1,6}")) {
            throw new IllegalArgumentException("Invalid release version");
        }
        String[] a = first.split("\\.");
        String[] b = second.split("\\.");
        for (int i = 0; i < a.length; i++) {
            int difference = Integer.compare(Integer.parseInt(a[i]), Integer.parseInt(b[i]));
            if (difference != 0) return difference;
        }
        return 0;
    }

    private static JSONObject latest() throws Exception {
        HttpURLConnection conn = (HttpURLConnection) new URL(API).openConnection();
        conn.setConnectTimeout(5000);
        conn.setReadTimeout(6000);
        conn.setInstanceFollowRedirects(false);
        conn.setRequestProperty("Accept", "application/vnd.github+json");
        conn.setRequestProperty("User-Agent", "MeiDinoWorld-Android");
        try {
            int code = conn.getResponseCode();
            if (code == 404) return null;
            if (code != 200) throw new IllegalStateException("HTTP " + code);
            try (InputStream stream = conn.getInputStream()) {
                ByteArrayOutputStream buffer = new ByteArrayOutputStream();
                byte[] chunk = new byte[8192];
                int read;
                while ((read = stream.read(chunk)) != -1) {
                    if (buffer.size() + read > 262144) throw new IllegalStateException("Response too large");
                    buffer.write(chunk, 0, read);
                }
                return new JSONObject(new String(buffer.toByteArray(), StandardCharsets.UTF_8));
            }
        } finally {
            conn.disconnect();
        }
    }

    void close() {
        worker.shutdownNow();
        if (dialog != null) dialog.dismiss();
    }
}
