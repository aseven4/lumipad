package com.lumipad.app;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

public class MainActivity extends Activity {

    private static final String PREFS_NAME = "lumipad_native";
    private static final String KEY_KEEP_SCREEN_ON = "keep_screen_on";
    private static final String KEY_MAX_BRIGHTNESS = "max_brightness";

    private WebView webView;
    private SharedPreferences prefs;
    private boolean keepScreenOn = true;
    private boolean maxBrightness = true;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        keepScreenOn = prefs.getBoolean(KEY_KEEP_SCREEN_ON, true);
        maxBrightness = prefs.getBoolean(KEY_MAX_BRIGHTNESS, true);

        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#0E1015"));
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        webView.setVerticalScrollBarEnabled(false);
        webView.setHorizontalScrollBarEnabled(false);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);

        webView.setWebViewClient(new WebViewClient());
        webView.addJavascriptInterface(new LumiPadBridge(), "LumiPadNative");

        setContentView(webView);
        applyWindowSettings();
        applyImmersiveMode();

        webView.loadUrl("file:///android_asset/www/index.html");
    }

    @Override
    protected void onResume() {
        super.onResume();
        applyWindowSettings();
        applyImmersiveMode();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            applyImmersiveMode();
        }
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.removeJavascriptInterface("LumiPadNative");
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }

    private void applyWindowSettings() {
        Window window = getWindow();
        if (keepScreenOn) {
            window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        } else {
            window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        }

        WindowManager.LayoutParams lp = window.getAttributes();
        lp.screenBrightness = maxBrightness
            ? WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_FULL
            : WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE;
        window.setAttributes(lp);
    }

    @SuppressWarnings("deprecation")
    private void applyImmersiveMode() {
        Window window = getWindow();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            window.setDecorFitsSystemWindows(false);
            WindowInsetsController controller = window.getInsetsController();
            if (controller != null) {
                controller.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
                controller.setSystemBarsBehavior(
                    WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
                );
            }
        } else {
            View decorView = window.getDecorView();
            decorView.setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_FULLSCREEN
            );
        }
    }

    private final class LumiPadBridge {

        @JavascriptInterface
        public boolean isNativeApp() {
            return true;
        }

        @JavascriptInterface
        public void setKeepScreenOn(boolean enabled) {
            keepScreenOn = enabled;
            prefs.edit().putBoolean(KEY_KEEP_SCREEN_ON, enabled).apply();
            runOnUiThread(MainActivity.this::applyWindowSettings);
        }

        @JavascriptInterface
        public boolean getKeepScreenOn() {
            return keepScreenOn;
        }

        @JavascriptInterface
        public void setMaxBrightness(boolean enabled) {
            maxBrightness = enabled;
            prefs.edit().putBoolean(KEY_MAX_BRIGHTNESS, enabled).apply();
            runOnUiThread(MainActivity.this::applyWindowSettings);
        }

        @JavascriptInterface
        public boolean getMaxBrightness() {
            return maxBrightness;
        }
    }
}
