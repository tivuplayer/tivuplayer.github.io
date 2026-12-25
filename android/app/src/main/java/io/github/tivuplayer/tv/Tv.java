package io.github.tivuplayer.tv;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Log;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.view.inputmethod.InputMethodManager;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.TextView;

/**
 * Tivù per Google TV, Android TV e Fire TV.
 * Il video lo apre il lettore del televisore ({@link Sintonizzatore}); sopra, trasparente, sta la stessa interfaccia del sito.
 * Cosi' ci sono un'app sola da tenere aggiornata e tutti i canali, anche quelli che un sito web non puo' aprire.
 */
public class Tv extends Activity {
    static final String TAG = "Tivu";
    private final Handler mano = new Handler(Looper.getMainLooper());
    private FrameLayout radice;
    private WebView pagina;
    private TextView avviso;
    private Sintonizzatore tv;
    private String sito;
    private boolean pronta, guasta;

    /**
     * All'avvio WebView chiede dei caratteri a Google Play Services e lascia i file aperti: finche' qualcuno non li chiude, se Play Services
     * si riavvia (lo fa quando si aggiorna) Android chiude anche Tivù. Li chiude la pulizia della memoria: qui la si chiede subito. Vedi anche Telefono.java.
     */
    private static void sciogli() {
        Thread t = new Thread(() -> { for (int ms : new int[] { 1500, 1500, 2000, 3000, 6000, 12000 }) { SystemClock.sleep(ms); Runtime.getRuntime().gc(); System.runFinalization(); } }, "sciogli"); t.setDaemon(true); t.setPriority(Thread.MIN_PRIORITY); t.start();
    }

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        sciogli();   // sciogli
        sito = BuildConfig.SITO;
        if (BuildConfig.DEBUG) { String s = getIntent().getStringExtra("sito"); if (s != null) sito = s; WebView.setWebContentsDebuggingEnabled(true); }
        accesa(true);
        radice = new FrameLayout(this); radice.setBackgroundColor(Color.BLACK); setContentView(radice);
        tv = new Sintonizzatore(this, radice, this::racconta);
        avviso = new TextView(this); avviso.setTextColor(0xFFF4ECE1); avviso.setTextSize(20); avviso.setGravity(Gravity.CENTER); avviso.setVisibility(View.GONE);
        try { creaPagina(); } catch (Exception e) {   // televisori senza il componente che mostra le pagine
            Log.e(TAG, "WebView", e); radice.addView(avviso); avviso.setText("Aggiorna «Android System WebView» dal Play Store, poi riapri Tivù."); avviso.setVisibility(View.VISIBLE);
        }
    }

    @SuppressLint("SetJavaScriptEnabled") private void creaPagina() {
        pagina = new WebView(this); pagina.setBackgroundColor(Color.TRANSPARENT); pagina.setOverScrollMode(View.OVER_SCROLL_NEVER);
        pagina.setVerticalScrollBarEnabled(false); pagina.setHorizontalScrollBarEnabled(false); pagina.setFocusable(true); pagina.setFocusableInTouchMode(true);
        if (Build.VERSION.SDK_INT >= 26) pagina.setDefaultFocusHighlightEnabled(false);
        WebSettings s = pagina.getSettings(); s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setDatabaseEnabled(true); s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100); s.setUseWideViewPort(true); s.setLoadWithOverviewMode(true); s.setAllowFileAccess(false); s.setAllowContentAccess(false); s.setUserAgentString(s.getUserAgentString() + " TivuTV/3");
        pagina.addJavascriptInterface(new Ponte(), "TivuAndroid");
        pagina.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onConsoleMessage(ConsoleMessage m) { Log.d(TAG, "pagina: " + m.message()); return true; }
        });
        pagina.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {   // il ponte e' solo per la nostra pagina
                Uri u = r.getUrl(), mio = Uri.parse(sito); if (mio.getScheme().equals(u.getScheme()) && mio.getAuthority().equals(u.getAuthority())) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception e) { Log.w(TAG, "niente apre " + u.getHost()); } return true;
            }
            @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) { if (r.isForMainFrame()) senzaRete(); }
            @Override public void onPageFinished(WebView v, String u) { if (!guasta) { pronta = true; avviso.setVisibility(View.GONE); pagina.setVisibility(View.VISIBLE); pagina.requestFocus(); } }
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { recreate(); return true; }   // poca memoria: si riaccende da sola sull'ultimo canale
        });
        radice.addView(pagina, new FrameLayout.LayoutParams(-1, -1)); radice.addView(avviso, new FrameLayout.LayoutParams(-1, -1));
        pagina.loadUrl(sito);
    }

    private void senzaRete() {
        guasta = true; pronta = false; pagina.setVisibility(View.INVISIBLE); avviso.setText("Non c'è connessione a internet.\nRiprovo da solo."); avviso.setVisibility(View.VISIBLE);
        mano.postDelayed(() -> { guasta = false; if (pagina != null) pagina.loadUrl(sito); }, 5000);
    }

    void accesa(boolean si) { if (si) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); }
    private void racconta(String ev, String dati) { Log.i(TAG, ev + " " + dati); js("window.__tivuApp&&__tivuApp('" + ev + "'," + dati + ")"); }
    private volatile String lista = "";
    private void js2(String s) { mano.post(() -> js(s)); }
    private int scarica(String url) {
        HttpURLConnection c = null;
        try {
            for (int giri = 0; giri < 6; giri++) {   // i rimandi tra http e https Java non li segue da solo
                URL u = new URL(url); if (!u.getProtocol().equals("http") && !u.getProtocol().equals("https")) return 0;
                c = (HttpURLConnection) u.openConnection(); c.setConnectTimeout(10000); c.setReadTimeout(20000); c.setInstanceFollowRedirects(false); int s = c.getResponseCode();
                if (s >= 300 && s < 400 && c.getHeaderField("Location") != null) { url = new URL(u, c.getHeaderField("Location")).toString(); c.disconnect(); continue; }
                if (s != 200) return s;
                ByteArrayOutputStream b = new ByteArrayOutputStream(); byte[] p = new byte[16384]; int k; try (InputStream i = c.getInputStream()) { while ((k = i.read(p)) > 0) { b.write(p, 0, k); if (b.size() > 32000000) return 413; } }
                lista = b.toString("UTF-8"); return 200;
            }
        } catch (Exception e) { Log.w(TAG, "lista: " + e.getClass().getSimpleName()); } finally { if (c != null) c.disconnect(); }
        return 0;
    }
    private void js(String s) { if (pagina != null) pagina.evaluateJavascript(s, null); }

    // ---------- telecomando: i tasti che il televisore non passa alla pagina glieli si porta per nome ----------
    private static String nome(int k) {
        if (k >= KeyEvent.KEYCODE_0 && k <= KeyEvent.KEYCODE_9) return String.valueOf(k - KeyEvent.KEYCODE_0);
        if (k >= KeyEvent.KEYCODE_NUMPAD_0 && k <= KeyEvent.KEYCODE_NUMPAD_9) return String.valueOf(k - KeyEvent.KEYCODE_NUMPAD_0);
        switch (k) {
            case KeyEvent.KEYCODE_DPAD_UP: return "ArrowUp"; case KeyEvent.KEYCODE_DPAD_DOWN: return "ArrowDown"; case KeyEvent.KEYCODE_DPAD_LEFT: return "ArrowLeft"; case KeyEvent.KEYCODE_DPAD_RIGHT: return "ArrowRight";
            case KeyEvent.KEYCODE_BACK: case KeyEvent.KEYCODE_ESCAPE: return "GoBack";
            case KeyEvent.KEYCODE_CHANNEL_UP: case KeyEvent.KEYCODE_MEDIA_NEXT: case KeyEvent.KEYCODE_PAGE_UP: return "ChannelUp";
            case KeyEvent.KEYCODE_CHANNEL_DOWN: case KeyEvent.KEYCODE_MEDIA_PREVIOUS: case KeyEvent.KEYCODE_PAGE_DOWN: return "ChannelDown";
            case KeyEvent.KEYCODE_LAST_CHANNEL: return "LastChannel"; case KeyEvent.KEYCODE_GUIDE: return "Guide"; case KeyEvent.KEYCODE_INFO: return "Info"; case KeyEvent.KEYCODE_MENU: return "ContextMenu";
            case KeyEvent.KEYCODE_PROG_RED: return "ColorF0Red"; case KeyEvent.KEYCODE_PROG_GREEN: return "ColorF1Green"; case KeyEvent.KEYCODE_PROG_YELLOW: return "ColorF2Yellow"; case KeyEvent.KEYCODE_PROG_BLUE: return "ColorF3Blue";
            case KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE: return "MediaPlayPause"; case KeyEvent.KEYCODE_MEDIA_PLAY: return "MediaPlay"; case KeyEvent.KEYCODE_MEDIA_PAUSE: return "MediaPause"; case KeyEvent.KEYCODE_MEDIA_STOP: return "MediaStop";
            case KeyEvent.KEYCODE_MEDIA_REWIND: return "MediaRewind"; case KeyEvent.KEYCODE_MEDIA_FAST_FORWARD: return "MediaFastForward"; default: return null;
        }
    }
    @Override public boolean dispatchKeyEvent(KeyEvent e) {
        int k = e.getKeyCode(); boolean giu = e.getAction() == KeyEvent.ACTION_DOWN;
        if (!pronta) { if (k == KeyEvent.KEYCODE_BACK && !giu) finish(); return super.dispatchKeyEvent(e); }
        // OK resta un tasto vero: serve alla pagina per aprire la tastiera nei campi di testo
        if (k == KeyEvent.KEYCODE_DPAD_CENTER || k == KeyEvent.KEYCODE_BUTTON_A) return super.dispatchKeyEvent(new KeyEvent(e.getDownTime(), e.getEventTime(), e.getAction(), KeyEvent.KEYCODE_ENTER, e.getRepeatCount()));
        String n = nome(k); if (n == null) return super.dispatchKeyEvent(e);
        js("(document.activeElement||document.body).dispatchEvent(new KeyboardEvent('" + (giu ? "keydown" : "keyup") + "',{key:'" + n + "',bubbles:true,cancelable:true,repeat:" + (e.getRepeatCount() > 0) + "}))");
        return true;
    }

    // ---------- accensione e standby ----------
    @Override protected void onStart() { super.onStart(); if (tv != null) tv.torna(); if (pagina != null) pagina.onResume(); }
    @Override protected void onStop() { super.onStop(); if (tv != null) tv.vai(); if (pagina != null) pagina.onPause(); }
    @Override protected void onDestroy() { mano.removeCallbacksAndMessages(null); if (tv != null) tv.chiudi(); if (pagina != null) { radice.removeView(pagina); pagina.destroy(); pagina = null; } super.onDestroy(); }

    /** Quello che la pagina puo' chiedere al televisore. I metodi arrivano da un altro filo: si passa sempre da quello principale. */
    private final class Ponte {
        @JavascriptInterface public int apri(String url) { int n = tv.prenota(); mano.post(() -> { accesa(true); tv.apri(url, n); }); return n; }
        @JavascriptInterface public void ferma() { tv.prenota(); mano.post(() -> tv.ferma()); }
        @JavascriptInterface public void pausa(boolean si) { mano.post(() -> tv.pausa(si)); }
        @JavascriptInterface public void muto(boolean si) { mano.post(() -> tv.muto(si)); }
        @JavascriptInterface public void vaiA(double t) { mano.post(() -> tv.vaiA(t)); }
        @JavascriptInterface public void audio(int i) { mano.post(() -> tv.traccia(true, i)); }
        @JavascriptInterface public void sottotitoli(int i) { mano.post(() -> tv.traccia(false, i)); }
        @JavascriptInterface public void formato(String f) { mano.post(() -> tv.formato(f)); }
        @JavascriptInterface public void riquadro(double x, double y, double w, double h) { mano.post(() -> { boolean piccolo = tv.riquadro(x, y, w, h); Log.i(TAG, piccolo ? "video piccolo" : "video intero"); if (!piccolo && pagina != null) { pagina.bringToFront(); avviso.bringToFront(); } if (pagina != null) pagina.requestFocus(); }); }
        /** Le liste personali: un sito non puo' leggerle quando sono http o quando il loro server non lo prevede, l'app si'. Quando c'e', si ritira con letta(). */
        @JavascriptInterface public void leggi(String url, int n) { new Thread(() -> { int stato = scarica(url); js2("window.__tivuLetta&&__tivuLetta(" + n + "," + stato + ")"); }, "lista").start(); }
        @JavascriptInterface public String letta() { String t = lista; lista = ""; return t; }
        @JavascriptInterface public String finestra() { return tv.finestra; }
        @JavascriptInterface public String tracce() { return tv.tracce; }
        @JavascriptInterface public int altezza() { return tv.altezza; }
        @JavascriptInterface public void tastiera() { mano.post(() -> { if (pagina == null) return; pagina.requestFocus(); InputMethodManager m = (InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE); if (m != null) m.showSoftInput(pagina, 0); }); }
        @JavascriptInterface public void dormi() { mano.post(() -> { tv.ferma(); accesa(false); }); }
        @JavascriptInterface public void esci() { mano.post(Tv.this::finish); }
        @JavascriptInterface public String versione() { return BuildConfig.VERSION_NAME; }
    }
}
