package io.github.tivuplayer.telefono;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.PictureInPictureParams;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.Insets;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.util.Log;
import android.util.Rational;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.TextView;

/**
 * Tivù per telefoni e tablet Android.
 * La pagina e' la stessa del sito, tenuta nel pacchetto: parte subito e si aggiorna da sola (tv/accendi.js). Qui c'e' quello che un
 * browser non puo' fare: schermo intero vero, rotazione, finestrella sopra le altre app, Indietro, e i canali che ai siti non si aprono.
 */
public class Telefono extends Activity {
    static final String TAG = "TivuTel", PAGINA = "file:///android_asset/tivu/index.html";
    private static final int FILE = 7;
    private FrameLayout radice;
    private WebView pagina;
    private ValueCallback<Uri[]> scelta;
    private volatile boolean pieno, mini;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        setVolumeControlStream(AudioManager.STREAM_MUSIC); accesa(true);
        if (BuildConfig.DEBUG) WebView.setWebContentsDebuggingEnabled(true);
        if (Build.VERSION.SDK_INT >= 28) { WindowManager.LayoutParams p = getWindow().getAttributes(); p.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES; getWindow().setAttributes(p); }
        radice = new FrameLayout(this); radice.setBackgroundColor(Color.BLACK); radice.setOnApplyWindowInsetsListener((v, i) -> { margini(i); return i; }); setContentView(radice);
        try { creaPagina(); } catch (Exception e) {   // telefoni senza il componente che mostra le pagine
            Log.e(TAG, "WebView", e); TextView t = new TextView(this); t.setTextColor(0xFFF4ECE1); t.setTextSize(18); t.setGravity(Gravity.CENTER); t.setText("Aggiorna «Android System WebView» dal Play Store, poi riapri Tivù."); radice.addView(t, new FrameLayout.LayoutParams(-1, -1));
        }
        barre();
        sciogli();   // sciogli
    }

    /**
     * All'avvio WebView chiede dei caratteri a Google Play Services e lascia i file aperti: finche' qualcuno non li chiude, se Play Services
     * si riavvia (lo fa quando si aggiorna) Android chiude anche Tivù. Li chiude la pulizia della memoria: qui la si chiede subito, senza aspettarla.
     */
    private static void sciogli() {
        Thread t = new Thread(() -> { for (int ms : new int[] { 1500, 1500, 2000, 3000, 6000, 12000 }) { SystemClock.sleep(ms); Runtime.getRuntime().gc(); System.runFinalization(); } }, "sciogli"); t.setDaemon(true); t.setPriority(Thread.MIN_PRIORITY); t.start();
    }

    @SuppressLint("SetJavaScriptEnabled") @SuppressWarnings("deprecation") private void creaPagina() {
        pagina = new WebView(this); pagina.setBackgroundColor(Color.BLACK); pagina.setOverScrollMode(View.OVER_SCROLL_NEVER); pagina.setVerticalScrollBarEnabled(false); pagina.setHorizontalScrollBarEnabled(false);
        WebSettings s = pagina.getSettings(); s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setMediaPlaybackRequiresUserGesture(false); s.setTextZoom(100); s.setSupportZoom(false);
        // la pagina sta nel pacchetto: cosi' legge le liste dei canali che ai siti web sono vietate, come nelle app per LG e Samsung.
        // Nella finestra si apre solo lei (vedi shouldOverrideUrlLoading), e i file del telefono restano chiusi
        s.setAllowUniversalAccessFromFileURLs(true); s.setAllowFileAccess(false); s.setAllowContentAccess(false); s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        pagina.addJavascriptInterface(new Ponte(), "TivuTelefono");
        pagina.setWebChromeClient(new WebChromeClient() {
            @Override public Bitmap getDefaultVideoPoster() { return Bitmap.createBitmap(1, 1, Bitmap.Config.ARGB_8888); }   // niente «play» grigio gigante mentre un canale carica
            @Override public boolean onConsoleMessage(ConsoleMessage m) { Log.d(TAG, "pagina: " + m.message()); return true; }
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {   // «Aggiungi una lista, da file»
                if (scelta != null) scelta.onReceiveValue(null); scelta = cb;
                try { startActivityForResult(new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), FILE); return true; } catch (Exception e) { scelta = null; return false; }
            }
        });
        pagina.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {   // i collegamenti si aprono nel browser
                Uri u = r.getUrl(); if (u.toString().startsWith("file:///android_asset/tivu/")) return false;
                if ("https".equals(u.getScheme()) || "http".equals(u.getScheme())) try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception e) { Log.w(TAG, "niente apre " + u.getHost()); } return true;
            }
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { Log.w(TAG, "pagina persa, si riaccende"); recreate(); return true; }   // poca memoria: si riaccende da sola sull'ultimo canale
        });
        radice.addView(pagina, new FrameLayout.LayoutParams(-1, -1)); pagina.loadUrl(PAGINA);
    }
    private void js(String s, ValueCallback<String> f) { if (pagina != null) pagina.evaluateJavascript(s, f); }

    // ---------- schermo intero ----------
    @SuppressWarnings("deprecation") private void barre() {   // via le barre del telefono, o di nuovo al loro posto
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false); WindowInsetsController c = getWindow().getInsetsController(); if (c == null) return; c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            if (pieno) c.hide(WindowInsets.Type.systemBars()); else c.show(WindowInsets.Type.systemBars());
        } else getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | (pieno ? View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY : 0));
        radice.requestApplyInsets();
    }
    @SuppressWarnings("deprecation") private void margini(WindowInsets w) {   // la pagina sta fra le barre, lontana dal foro della fotocamera e sopra la tastiera
        int l, t, r, b;
        if (mini) l = t = r = b = 0;
        else if (Build.VERSION.SDK_INT >= 30) { Insets i = w.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime()); l = i.left; t = i.top; r = i.right; b = i.bottom; }
        else { l = w.getSystemWindowInsetLeft(); t = w.getSystemWindowInsetTop(); r = w.getSystemWindowInsetRight(); b = w.getSystemWindowInsetBottom();
            if (Build.VERSION.SDK_INT >= 28 && w.getDisplayCutout() != null) { l = Math.max(l, w.getDisplayCutout().getSafeInsetLeft()); t = Math.max(t, w.getDisplayCutout().getSafeInsetTop()); r = Math.max(r, w.getDisplayCutout().getSafeInsetRight()); b = Math.max(b, w.getDisplayCutout().getSafeInsetBottom()); } }
        if (pieno) l = r = Math.max(l, r);   // il video resta al centro
        radice.setPadding(l, t, r, b);
    }
    @Override public void onWindowFocusChanged(boolean si) { super.onWindowFocusChanged(si); if (si && pieno) barre(); }
    private void accesa(boolean si) { if (si) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); }

    // ---------- finestrella ----------
    private boolean puoRidursi() { return Build.VERSION.SDK_INT >= 26 && getPackageManager().hasSystemFeature(PackageManager.FEATURE_PICTURE_IN_PICTURE); }
    private void riduci() {
        boolean si = false; if (puoRidursi()) try { si = enterPictureInPictureMode(new PictureInPictureParams.Builder().setAspectRatio(new Rational(16, 9)).build()); } catch (Exception e) { Log.w(TAG, "finestrella", e); }
        if (!si) js("window.T&&T.avviso('La finestrella è spenta nelle impostazioni del telefono, alla voce di Tivù',5000)", null);
    }
    @Override public void onPictureInPictureModeChanged(boolean si, Configuration c) { super.onPictureInPictureModeChanged(si, c); mini = si; radice.requestApplyInsets(); js("window.__tivuGuscio&&__tivuGuscio('mini'," + si + ")", null); }

    // ---------- Indietro, file, accensione ----------
    @SuppressWarnings("deprecation") @Override public void onBackPressed() { js("(function(){if(!window.__tivuGuscio)return 0;try{__tivuGuscio('indietro')}catch(e){console.log('indietro '+e)}return 1})()", r -> { Log.i(TAG, "Indietro, la pagina risponde " + r); if (!"1".equals(r)) finish(); }); }
    @Override protected void onActivityResult(int n, int esito, Intent d) { super.onActivityResult(n, esito, d); if (n != FILE || scelta == null) return; scelta.onReceiveValue(esito == RESULT_OK && d != null && d.getData() != null ? new Uri[] { d.getData() } : null); scelta = null; }
    @Override protected void onStart() { super.onStart(); if (pagina != null) pagina.onResume(); }
    @Override protected void onStop() { super.onStop(); if (pagina != null) pagina.onPause(); }
    @Override protected void onDestroy() { if (pagina != null) { radice.removeView(pagina); pagina.destroy(); pagina = null; } super.onDestroy(); }

    /** Quello che la pagina puo' chiedere al telefono. I metodi arrivano da un altro filo: si passa sempre da quello principale. */
    private final class Ponte {
        @JavascriptInterface public void pieno(boolean si) { runOnUiThread(() -> { if (si == pieno) return; pieno = si; Log.i(TAG, si ? "schermo intero" : "schermo normale"); barre(); }); }
        @JavascriptInterface public void verso(String v) { runOnUiThread(() -> setRequestedOrientation("landscape".equals(v) ? ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE : "portrait".equals(v) ? ActivityInfo.SCREEN_ORIENTATION_PORTRAIT : ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED)); }
        @JavascriptInterface public void accesa(boolean si) { runOnUiThread(() -> Telefono.this.accesa(si)); }
        @JavascriptInterface public boolean finestrella() { return puoRidursi(); }
        @JavascriptInterface public void riduci() { runOnUiThread(Telefono.this::riduci); }
        @JavascriptInterface public void esci() { Log.i(TAG, "la pagina chiede di uscire"); runOnUiThread(Telefono.this::finish); }
        @JavascriptInterface public String versione() { return BuildConfig.VERSION_NAME; }
    }
}
