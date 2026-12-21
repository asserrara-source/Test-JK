package ma.recolte.ferme;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import java.io.InputStream;
import java.io.OutputStream;

/**
 * Application Récolte (version indépendante).
 * Les pages sont dans l'APK (assets/www) et servies à l'adresse https://appassets.androidplatform.net/ ;
 * les données et les comptes passent par Firebase (internet nécessaire pour se connecter et synchroniser).
 */
public class MainActivity extends Activity {
  private static final String HOTE = "appassets.androidplatform.net";
  private static final int CHOIX_FICHIER = 1, ENREGISTRER = 2;
  private WebView web;
  private ValueCallback<Uri[]> rappelFichier;
  private byte[] aEnregistrer;

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    getWindow().setStatusBarColor(0xFF1F6B36);
    web = new WebView(this);
    setContentView(web);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setDatabaseEnabled(true);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    s.setMediaPlaybackRequiresUserGesture(true);
    web.addJavascriptInterface(new Pont(), "AndroidBridge");
    web.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
        Uri u = r.getUrl();
        if (!HOTE.equals(u.getHost())) return null;
        String p = u.getPath();
        if (p == null || p.equals("/") || p.isEmpty()) p = "/index.html";
        if (p.contains("..")) return null;
        try {
          InputStream in = getAssets().open("www" + p);
          return new WebResourceResponse(type(p), "utf-8", in);
        } catch (Exception e) { return null; }
      }
      @SuppressWarnings("deprecation")
      @Override public boolean shouldOverrideUrlLoading(WebView v, String url) {
        Uri u = Uri.parse(url);
        if (HOTE.equals(u.getHost())) return false;
        try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception e) { }
        return true;
      }
    });
    web.setWebChromeClient(new WebChromeClient() {
      @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams params) {
        if (rappelFichier != null) rappelFichier.onReceiveValue(null);
        rappelFichier = cb;
        Intent i = new Intent(Intent.ACTION_GET_CONTENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.setType("*/*");
        try { startActivityForResult(Intent.createChooser(i, "Choisir le fichier Excel"), CHOIX_FICHIER); }
        catch (Exception e) { rappelFichier = null; return false; }
        return true;
      }
    });
    if (b != null) web.restoreState(b); else web.loadUrl("https://" + HOTE + "/index.html");
  }

  private static String type(String p) {
    if (p.endsWith(".html")) return "text/html";
    if (p.endsWith(".js")) return "application/javascript";
    if (p.endsWith(".css")) return "text/css";
    if (p.endsWith(".png")) return "image/png";
    if (p.endsWith(".json")) return "application/json";
    return "application/octet-stream";
  }

  /** Appelé par la page pour enregistrer le fichier Excel : Android demande où le ranger. */
  private class Pont {
    @JavascriptInterface public void saveFile(final String nom, String base64) {
      aEnregistrer = Base64.decode(base64, Base64.DEFAULT);
      runOnUiThread(new Runnable() { public void run() {
        Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.setType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
        i.putExtra(Intent.EXTRA_TITLE, nom);
        try { startActivityForResult(i, ENREGISTRER); }
        catch (Exception e) { Toast.makeText(MainActivity.this, "Enregistrement impossible sur ce téléphone.", Toast.LENGTH_LONG).show(); }
      }});
    }
  }

  @Override protected void onActivityResult(int code, int res, Intent data) {
    if (code == CHOIX_FICHIER) {
      if (rappelFichier != null) {
        Uri u = (res == RESULT_OK && data != null) ? data.getData() : null;
        rappelFichier.onReceiveValue(u == null ? null : new Uri[]{u});
        rappelFichier = null;
      }
    } else if (code == ENREGISTRER) {
      if (res == RESULT_OK && data != null && data.getData() != null && aEnregistrer != null) {
        try (OutputStream o = getContentResolver().openOutputStream(data.getData())) {
          o.write(aEnregistrer);
          Toast.makeText(this, "Fichier Excel enregistré.", Toast.LENGTH_LONG).show();
        } catch (Exception e) {
          Toast.makeText(this, "Échec de l'enregistrement du fichier.", Toast.LENGTH_LONG).show();
        }
      }
      aEnregistrer = null;
    } else super.onActivityResult(code, res, data);
  }

  @Override protected void onSaveInstanceState(Bundle b) { super.onSaveInstanceState(b); web.saveState(b); }

  @Override public void onBackPressed() { if (web.canGoBack()) web.goBack(); else super.onBackPressed(); }
}
