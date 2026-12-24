package io.github.tivuplayer.tv;

import android.content.Context;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Log;
import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;

import androidx.annotation.NonNull;
import androidx.annotation.OptIn;
import androidx.media3.common.AudioAttributes;
import androidx.media3.common.C;
import androidx.media3.common.Format;
import androidx.media3.common.MediaItem;
import androidx.media3.common.MimeTypes;
import androidx.media3.common.PlaybackException;
import androidx.media3.common.Player;
import androidx.media3.common.TrackSelectionOverride;
import androidx.media3.common.Tracks;
import androidx.media3.common.VideoSize;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.datasource.DefaultDataSource;
import androidx.media3.datasource.DefaultHttpDataSource;
import androidx.media3.datasource.HttpDataSource;
import androidx.media3.exoplayer.DefaultLoadControl;
import androidx.media3.exoplayer.DefaultRenderersFactory;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.exoplayer.analytics.AnalyticsListener;
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory;
import androidx.media3.exoplayer.source.LoadEventInfo;
import androidx.media3.exoplayer.source.MediaLoadData;
import androidx.media3.ui.AspectRatioFrameLayout;
import androidx.media3.ui.PlayerView;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.atomic.AtomicInteger;

/** Il lettore del televisore: apre HLS, DASH, MPEG-TS e file. Un canale alla volta, tenuto acceso anche quando la rete balla. */
@OptIn(markerClass = UnstableApi.class)
final class Sintonizzatore implements Player.Listener, AnalyticsListener {
    interface Voce { void di(String evento, String dati); }

    private final FrameLayout radice;
    private final PlayerView vista;
    private final Voce voce;
    private final Handler mano = new Handler(Looper.getMainLooper());
    private final AtomicInteger numero = new AtomicInteger();
    private final Context ctx;
    private ExoPlayer lettore;
    private List<String> tipi = new ArrayList<>();
    private String url;
    private int mio, passo;
    private boolean partito, inPausa, muto, via, testi;
    private long quando;
    // letti dalla pagina, che chiama da un altro filo
    volatile String finestra = "{}", tracce = "{\"audio\":[],\"sub\":[],\"a\":-1,\"s\":-1}";
    volatile int altezza;

    Sintonizzatore(Context c, FrameLayout radice, Voce voce) {
        this.ctx = c; this.radice = radice; this.voce = voce;
        vista = new PlayerView(c); vista.setUseController(false); vista.setFocusable(false); vista.setDescendantFocusability(ViewGroup.FOCUS_BLOCK_DESCENDANTS); vista.setBackgroundColor(0xFF000000);
        vista.setShutterBackgroundColor(0xFF000000); vista.setKeepContentOnPlayerReset(false); vista.setVisibility(View.INVISIBLE); radice.addView(vista, new FrameLayout.LayoutParams(-1, -1));
    }

    private void crea() {
        if (lettore != null) return;
        DefaultHttpDataSource.Factory rete = new DefaultHttpDataSource.Factory().setAllowCrossProtocolRedirects(true).setConnectTimeoutMs(8000).setReadTimeoutMs(12000)
                .setUserAgent("Mozilla/5.0 (Linux; Android 12; TV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36");
        // si parte con poco meno di un secondo pronto, poi si accumula fino a mezzo minuto
        DefaultLoadControl scorta = new DefaultLoadControl.Builder().setBufferDurationsMs(20000, 35000, 700, 2000).setPrioritizeTimeOverSizeThresholds(true).build();
        lettore = new ExoPlayer.Builder(ctx, new DefaultRenderersFactory(ctx).setEnableDecoderFallback(true)).setMediaSourceFactory(new DefaultMediaSourceFactory(new DefaultDataSource.Factory(ctx, rete)))
                .setLoadControl(scorta).setAudioAttributes(new AudioAttributes.Builder().setUsage(C.USAGE_MEDIA).setContentType(C.AUDIO_CONTENT_TYPE_MOVIE).build(), true).setWakeMode(C.WAKE_MODE_NETWORK).build();
        lettore.setTrackSelectionParameters(lettore.getTrackSelectionParameters().buildUpon().setPreferredAudioLanguages("it", "ita").setPreferredTextLanguages("it", "ita").setTrackTypeDisabled(C.TRACK_TYPE_TEXT, !testi).build());
        lettore.addListener(this); lettore.addAnalyticsListener(this); vista.setPlayer(lettore); lettore.setVolume(muto ? 0 : 1);
    }

    /** Ogni richiesta della pagina ha un numero: le notizie di un canale gia' lasciato non arrivano a quello nuovo. */
    int prenota() { return numero.incrementAndGet(); }
    private void di(String ev, String extra) { if (mio == numero.get()) voce.di(ev, "{\"n\":" + mio + extra + "}"); }

    static List<String> tipiDi(String u) {
        List<String> l = new ArrayList<>(); String p = Uri.parse(u).getPath(); p = p == null ? "" : p.toLowerCase(Locale.ROOT);
        if (p.endsWith(".mpd") || p.contains(".mpd/")) l.add(MimeTypes.APPLICATION_MPD);
        else if (p.endsWith(".m3u8") || p.endsWith(".m3u") || u.toLowerCase(Locale.ROOT).contains("m3u8")) { l.add(MimeTypes.APPLICATION_M3U8); l.add(""); }
        else if (p.matches(".*\\.(ts|mp4|m4v|mkv|webm|mp3|aac|flv|mov)$")) { l.add(""); l.add(MimeTypes.APPLICATION_M3U8); }
        else { l.add(MimeTypes.APPLICATION_M3U8); l.add(""); l.add(MimeTypes.APPLICATION_MPD); }   // l'indirizzo non lo dice: si prova
        return l;
    }

    void apri(String u, int n) {
        if (n != numero.get()) return;   // la pagina ha gia' cambiato idea
        mio = n; url = u; tipi = tipiDi(u); passo = 0; inPausa = false; via = false; Log.i(Tv.TAG, "apri " + n); prova();
    }
    private void prova() {
        crea(); partito = false; altezza = 0; finestra = "{}"; quando = SystemClock.elapsedRealtime();
        MediaItem.Builder m = new MediaItem.Builder().setUri(url); if (!tipi.get(passo).isEmpty()) m.setMimeType(tipi.get(passo));
        vista.setVisibility(View.VISIBLE); lettore.setMediaItem(m.build()); lettore.setPlayWhenReady(true); lettore.prepare(); mano.removeCallbacks(orologio); mano.post(orologio);
    }
    void ferma() { mano.removeCallbacks(orologio); url = null; partito = false; finestra = "{}"; altezza = 0; if (lettore != null) { lettore.stop(); lettore.clearMediaItems(); } vista.setVisibility(View.INVISIBLE); }
    void pausa(boolean si) { inPausa = si; if (lettore != null) lettore.setPlayWhenReady(!si); }
    void muto(boolean si) { muto = si; if (lettore != null) lettore.setVolume(si ? 0 : 1); }
    void vaiA(double s) { if (lettore == null) return; long d = inizioDiretta(); if (lettore.isCurrentMediaItemLive() && s * 1000 >= d - 1500) lettore.seekToDefaultPosition(); else lettore.seekTo((long) (s * 1000)); }
    private long inizioDiretta() { androidx.media3.common.Timeline t = lettore.getCurrentTimeline(); return t.isEmpty() ? 0 : t.getWindow(lettore.getCurrentMediaItemIndex(), new androidx.media3.common.Timeline.Window()).getDefaultPositionMs(); }
    void formato(String f) { vista.setResizeMode("riempi".equals(f) ? AspectRatioFrameLayout.RESIZE_MODE_ZOOM : "allarga".equals(f) ? AspectRatioFrameLayout.RESIZE_MODE_FILL : AspectRatioFrameLayout.RESIZE_MODE_FIT); }

    /** Video piccolo dentro la guida (sopra la pagina) o a tutto schermo (sotto la pagina, che e' trasparente). */
    boolean riquadro(double x, double y, double w, double h) {
        int W = radice.getWidth(), H = radice.getHeight(); boolean piccolo = W > 0 && w < 0.95;
        FrameLayout.LayoutParams p = piccolo ? new FrameLayout.LayoutParams((int) Math.round(w * W), (int) Math.round(h * H)) : new FrameLayout.LayoutParams(-1, -1);
        if (piccolo) { p.leftMargin = (int) Math.round(x * W); p.topMargin = (int) Math.round(y * H); } vista.setLayoutParams(p); if (piccolo) vista.bringToFront(); return piccolo;
    }

    // standby o altra app: si lascia la linea; al ritorno si riprende la diretta
    void vai() { if (url == null || lettore == null) return; via = true; mano.removeCallbacks(orologio); lettore.stop(); }
    void torna() { if (!via || url == null) return; via = false; if (lettore != null) lettore.seekToDefaultPosition(); prova(); if (inPausa) lettore.setPlayWhenReady(true); inPausa = false; }
    void chiudi() { mano.removeCallbacksAndMessages(null); vista.setPlayer(null); if (lettore != null) { lettore.release(); lettore = null; } }

    private final Runnable orologio = new Runnable() {
        @Override public void run() {
            if (lettore == null || url == null) return; mano.postDelayed(this, 500); long d = lettore.getDuration(), p = lettore.getCurrentPosition();
            if (!partito || d == C.TIME_UNSET || d <= 0) { finestra = "{}"; return; }
            double fine = (lettore.isCurrentMediaItemLive() ? inizioDiretta() : d) / 1000.0, pos = p / 1000.0;
            finestra = String.format(Locale.US, "{\"inizio\":0,\"fine\":%.1f,\"pos\":%.1f,\"ritardo\":%.1f,\"durata\":%.1f}", fine, pos, Math.max(0, fine - pos), fine);
        }
    };

    private void parte() { boolean primo = !partito; partito = true; if (primo) Log.i(Tv.TAG, "in onda dopo " + (SystemClock.elapsedRealtime() - quando) + " ms"); di("parte", ",\"ms\":" + (SystemClock.elapsedRealtime() - quando)); }
    @Override public void onRenderedFirstFrame() { if (!partito) parte(); }
    @Override public void onPlaybackStateChanged(int s) {
        if (url == null) return;
        if (s == Player.STATE_READY) { if (partito) parte(); else if (!lettore.getCurrentTracks().isTypeSelected(C.TRACK_TYPE_VIDEO)) parte(); }   // le radio non hanno immagine
        else if (s == Player.STATE_BUFFERING) di("attesa", ""); else if (s == Player.STATE_ENDED) di("errore", ",\"tipo\":\"rete\",\"det\":\"fine\"");
    }
    @Override public void onLoadCompleted(@NonNull EventTime t, @NonNull LoadEventInfo i, @NonNull MediaLoadData d) { if (!partito) di("vivo", ""); }
    @Override public void onVideoSizeChanged(@NonNull VideoSize v) { altezza = v.height; }
    @Override public void onPlayerError(@NonNull PlaybackException e) {
        if (url == null) return; int c = e.errorCode; Log.w(Tv.TAG, "errore " + e.getErrorCodeName());
        if (c == PlaybackException.ERROR_CODE_BEHIND_LIVE_WINDOW) { lettore.seekToDefaultPosition(); lettore.prepare(); return; }   // rimasti troppo indietro: si torna in diretta
        boolean formato = c >= 3000 && c < 4000 || c == PlaybackException.ERROR_CODE_UNSPECIFIED || c == PlaybackException.ERROR_CODE_IO_INVALID_HTTP_CONTENT_TYPE;
        if (!partito && formato && passo + 1 < tipi.size()) { passo++; prova(); return; }
        String tipo = "rete", extra = "";
        for (Throwable t = e; t != null; t = t.getCause()) if (t instanceof HttpDataSource.InvalidResponseCodeException) { tipo = "stato"; extra = ",\"codice\":" + ((HttpDataSource.InvalidResponseCodeException) t).responseCode; break; }
        if (c >= 6000 && c < 7000) tipo = "protetto"; else if (c >= 3000 && c < 6000) tipo = "formato";
        vista.setVisibility(View.INVISIBLE); di("errore", ",\"tipo\":\"" + tipo + "\",\"det\":\"" + e.getErrorCodeName() + "\"" + extra);
    }

    // ---------- lingue e sottotitoli ----------
    private static String lingua(Format f, int i) {
        if (f.language != null && !f.language.equals("und")) { if (f.language.startsWith("q")) return "qad".equals(f.language) ? "Audiodescrizione" : "Lingua originale"; String n = new Locale(f.language).getDisplayLanguage(Locale.ITALIAN); if (!n.isEmpty()) return Character.toUpperCase(n.charAt(0)) + n.substring(1); }
        return f.label != null ? f.label : "Traccia " + (i + 1);
    }
    private List<Tracks.Group> gruppi(int tipo) { List<Tracks.Group> l = new ArrayList<>(); if (lettore != null) for (Tracks.Group g : lettore.getCurrentTracks().getGroups()) if (g.getType() == tipo && g.isSupported()) l.add(g); return l; }
    private String elenco(int tipo, String k, String scelto) {
        StringBuilder b = new StringBuilder("\"" + k + "\":["); int s = -1, i = 0;
        for (Tracks.Group g : gruppi(tipo)) { if (g.isSelected()) s = i; b.append(i++ == 0 ? "" : ",").append(org.json.JSONObject.quote(lingua(g.getTrackFormat(0), i - 1))); } return b.append("],\"" + scelto + "\":" + s).toString();
    }
    @Override public void onTracksChanged(@NonNull Tracks t) { tracce = "{" + elenco(C.TRACK_TYPE_AUDIO, "audio", "a") + "," + elenco(C.TRACK_TYPE_TEXT, "sub", "s") + "}"; di("tracce", ""); }
    void traccia(boolean audio, int i) {
        int tipo = audio ? C.TRACK_TYPE_AUDIO : C.TRACK_TYPE_TEXT; if (!audio) testi = i >= 0; if (lettore == null) return; List<Tracks.Group> l = gruppi(tipo);
        androidx.media3.common.TrackSelectionParameters.Builder b = lettore.getTrackSelectionParameters().buildUpon().clearOverridesOfType(tipo); if (!audio) b.setTrackTypeDisabled(tipo, i < 0);
        if (i >= 0 && i < l.size()) b.setOverrideForType(new TrackSelectionOverride(l.get(i).getMediaTrackGroup(), 0)); lettore.setTrackSelectionParameters(b.build());
    }
}
