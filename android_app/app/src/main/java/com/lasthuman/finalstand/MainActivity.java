package com.lasthuman.finalstand;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Context;
import android.content.res.AssetManager;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.BufferedReader;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.Locale;

public class MainActivity extends Activity {
    private WebView webView;
    private LocalAssetServer assetServer;
    private long lastBackPress = 0;

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        Window window = getWindow();
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        window.setStatusBarColor(Color.BLACK);
        window.setNavigationBarColor(Color.BLACK);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams lp = window.getAttributes();
            lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            window.setAttributes(lp);
        }

        // Start zero-dependency offline loopback server so WebGL2, GLB fetch, WebAudio & localStorage all work cleanly
        try {
            assetServer = new LocalAssetServer(getAssets(), "www");
            assetServer.start();
        } catch (IOException e) {
            Toast.makeText(this, "Failed to start local game server", Toast.LENGTH_LONG).show();
        }

        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#0f0d0b"));
        webView.setLayerType(View.LAYER_TYPE_HARDWARE, null);
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        webView.setVerticalScrollBarEnabled(false);
        webView.setHorizontalScrollBarEnabled(false);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);

        webView.setWebViewClient(new WebViewClient());
        webView.addJavascriptInterface(new AndroidBridge(this), "AndroidNative");
        setContentView(webView);
        applyImmersiveMode();

        if (savedInstanceState == null && assetServer != null) {
            webView.loadUrl("http://127.0.0.1:" + assetServer.getPort() + "/index.html");
        }
    }

    @SuppressWarnings("deprecation")
    private void applyImmersiveMode() {
        Window window = getWindow();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            window.setDecorFitsSystemWindows(false);
            WindowInsetsController controller = window.getInsetsController();
            if (controller != null) {
                controller.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
                controller.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            window.getDecorView().setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                            | View.SYSTEM_UI_FLAG_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
            );
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) applyImmersiveMode();
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        if (webView != null) {
            webView.evaluateJavascript("window.onAndroidBack ? window.onAndroidBack() : false", value -> {
                if ("true".equals(value)) return;
                long now = System.currentTimeMillis();
                if (now - lastBackPress < 1800) {
                    finish();
                } else {
                    lastBackPress = now;
                    Toast.makeText(MainActivity.this, "Press back again to exit", Toast.LENGTH_SHORT).show();
                }
            });
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (webView != null) webView.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) webView.onResume();
        applyImmersiveMode();
    }

    @Override
    protected void onDestroy() {
        if (assetServer != null) {
            assetServer.shutdown();
            assetServer = null;
        }
        if (webView != null) {
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }

    private static class LocalAssetServer extends Thread {
        private final AssetManager assets;
        private final String rootDir;
        private final ServerSocket serverSocket;
        private volatile boolean running = true;

        LocalAssetServer(AssetManager assets, String rootDir) throws IOException {
            this.assets = assets;
            this.rootDir = rootDir;
            this.serverSocket = new ServerSocket(0, 16, InetAddress.getByName("127.0.0.1"));
            setDaemon(true);
        }

        int getPort() { return serverSocket.getLocalPort(); }

        void shutdown() {
            running = false;
            try { serverSocket.close(); } catch (IOException ignored) {}
        }

        @Override
        public void run() {
            while (running) {
                try {
                    Socket sock = serverSocket.accept();
                    new Thread(() -> handleClient(sock)).start();
                } catch (IOException e) {
                    if (running) continue;
                }
            }
        }

        private void handleClient(Socket sock) {
            try (Socket s = sock;
                 BufferedReader reader = new BufferedReader(new InputStreamReader(s.getInputStream(), StandardCharsets.US_ASCII));
                 OutputStream out = s.getOutputStream()) {
                String reqLine = reader.readLine();
                if (reqLine == null || reqLine.isEmpty()) return;
                String[] parts = reqLine.split(" ");
                String path = parts.length >= 2 ? parts[1] : "/index.html";
                int qIdx = path.indexOf('?');
                if (qIdx >= 0) path = path.substring(0, qIdx);
                if (path.equals("/") || path.isEmpty()) path = "/index.html";
                if (path.contains("..")) {
                    sendStatus(out, "403 Forbidden", "text/plain", new byte[0]);
                    return;
                }
                String assetPath = rootDir + path;
                byte[] body;
                try (InputStream is = assets.open(assetPath)) {
                    body = readAll(is);
                } catch (IOException notFound) {
                    sendStatus(out, "404 Not Found", "text/plain", "Not Found".getBytes(StandardCharsets.UTF_8));
                    return;
                }
                sendStatus(out, "200 OK", mimeType(path), body);
            } catch (IOException ignored) {}
        }

        private static byte[] readAll(InputStream is) throws IOException {
            ByteArrayOutputStream baos = new ByteArrayOutputStream();
            byte[] buf = new byte[16384];
            int n;
            while ((n = is.read(buf)) != -1) baos.write(buf, 0, n);
            return baos.toByteArray();
        }

        private static void sendStatus(OutputStream out, String status, String mime, byte[] body) throws IOException {
            String headers = "HTTP/1.1 " + status + "\r\n"
                    + "Content-Type: " + mime + "\r\n"
                    + "Content-Length: " + body.length + "\r\n"
                    + "Cache-Control: no-store\r\n"
                    + "Connection: close\r\n\r\n";
            out.write(headers.getBytes(StandardCharsets.US_ASCII));
            out.write(body);
            out.flush();
        }

        private static String mimeType(String path) {
            String p = path.toLowerCase(Locale.ROOT);
            if (p.endsWith(".html")) return "text/html; charset=utf-8";
            if (p.endsWith(".js") || p.endsWith(".mjs")) return "application/javascript; charset=utf-8";
            if (p.endsWith(".css")) return "text/css; charset=utf-8";
            if (p.endsWith(".glb")) return "model/gltf-binary";
            if (p.endsWith(".gltf")) return "model/gltf+json";
            if (p.endsWith(".json")) return "application/json";
            if (p.endsWith(".png")) return "image/png";
            if (p.endsWith(".svg")) return "image/svg+xml";
            if (p.endsWith(".webp")) return "image/webp";
            return "application/octet-stream";
        }
    }

    private static class AndroidBridge {
        private final Context ctx;
        AndroidBridge(Context ctx) { this.ctx = ctx.getApplicationContext(); }

        @JavascriptInterface
        public void vibrate(int ms) {
            try {
                int clamped = Math.max(5, Math.min(250, ms));
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    VibratorManager vm = (VibratorManager) ctx.getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
                    if (vm != null) vm.getDefaultVibrator().vibrate(VibrationEffect.createOneShot(clamped, VibrationEffect.DEFAULT_AMPLITUDE));
                } else {
                    @SuppressWarnings("deprecation")
                    Vibrator v = (Vibrator) ctx.getSystemService(Context.VIBRATOR_SERVICE);
                    if (v != null && v.hasVibrator()) {
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                            v.vibrate(VibrationEffect.createOneShot(clamped, VibrationEffect.DEFAULT_AMPLITUDE));
                        } else {
                            v.vibrate(clamped);
                        }
                    }
                }
            } catch (Exception ignored) {}
        }

        @JavascriptInterface
        public void toast(String msg) {
            Toast.makeText(ctx, msg, Toast.LENGTH_SHORT).show();
        }
    }
}
