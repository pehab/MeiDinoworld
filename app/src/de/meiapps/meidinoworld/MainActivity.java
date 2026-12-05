package de.meiapps.meidinoworld;

import android.app.Activity;
import android.content.SharedPreferences;
import android.content.pm.ApplicationInfo;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Collections;

public final class MainActivity extends Activity {
    private static final String HOST = "play.meidinoworld.app";
    private WebView web;
    private AppUpdates updates;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        updates = new AppUpdates(this);
        web = new WebView(this);
        boolean debuggable = (getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        WebView.setWebContentsDebuggingEnabled(debuggable);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.addJavascriptInterface(new WorldSaves(getSharedPreferences("meidinoworld-worlds", MODE_PRIVATE)), "DinoSaves");
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowContentAccess(false);
        web.getSettings().setSupportMultipleWindows(false);
        web.getSettings().setMediaPlaybackRequiresUserGesture(true);
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                var uri = request.getUrl();
                String path = uri.getPath();
                if (!"https".equals(uri.getScheme()) || !HOST.equals(uri.getHost()) || path == null) {
                    return unavailable();
                }
                String asset = path.equals("/") ? "index.html" : path.substring(1);
                String mime = assetType(asset);
                if (mime == null) return unavailable();
                try {
                    return new WebResourceResponse(mime, "UTF-8", getAssets().open(asset));
                } catch (IOException ignored) {
                    return unavailable();
                }
            }

            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                var uri = request.getUrl();
                if (request.isForMainFrame() && "https".equals(uri.getScheme())
                        && HOST.equals(uri.getHost()) && "/update".equals(uri.getPath())) {
                    updates.check();
                }
                return true;
            }
        });
        setContentView(web);
        hideBars();
        web.loadUrl("https://" + HOST + "/");
    }

    /**
     * The app serves only its bundled pages and scripts. The bridge exposes one local save
     * slot and acknowledges a write only once Android has committed it to disk.
     */
    public static final class WorldSaves {
        private static final String WORLDS = "worlds-v1";
        private final SharedPreferences preferences;

        WorldSaves(SharedPreferences preferences) {
            this.preferences = preferences;
        }

        @JavascriptInterface public String readWorlds() {
            return preferences.getString(WORLDS, null);
        }

        @JavascriptInterface public boolean writeWorlds(String json) {
            return json != null && preferences.edit().putString(WORLDS, json).commit();
        }
    }

    private static String assetType(String asset) {
        switch (asset) {
            case "index.html": return "text/html";
            case "style.css": return "text/css";
            case "world.js":
            case "scene.js":
            case "renderer.js":
            case "game.js": return "text/javascript";
            case "icon.svg": return "image/svg+xml";
            case "scene.vert":
            case "scene.frag": return "text/plain";
            default: return null;
        }
    }

    private static WebResourceResponse unavailable() {
        return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found",
                Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
    }

    private void hideBars() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R && getWindow().getInsetsController() != null) {
            var controller = getWindow().getInsetsController();
            controller.setSystemBarsBehavior(android.view.WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            controller.hide(WindowInsets.Type.systemBars());
        } else {
            getWindow().getDecorView().setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
        }
    }

    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused && web != null && !updates.showing()) hideBars();
    }

    @Override public void onPause() {
        if (web != null) {
            web.evaluateJavascript("saveOnLeave()", null);
            web.onPause();
        }
        super.onPause();
    }

    @Override public void onResume() {
        super.onResume();
        if (web != null) web.onResume();
    }

    @Override public void onBackPressed() {
        if (web != null) {
            web.evaluateJavascript(
                    "(() => { if (document.getElementById('game').hidden) return false;"
                            + "window.dispatchEvent(new Event('android-back')); return true; })()",
                    handled -> { if ("false".equals(handled)) super.onBackPressed(); });
        } else super.onBackPressed();
    }

    @Override protected void onDestroy() {
        updates.close();
        if (web != null) {
            setContentView(new View(this));
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }
}
