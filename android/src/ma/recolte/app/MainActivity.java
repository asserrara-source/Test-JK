package ma.recolte.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.widget.Toast;

/** Ouvre l'application de saisie (claude.ai) dans Chrome, avec la session claude.ai de l'utilisateur. */
public class MainActivity extends Activity {
  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    Uri uri = Uri.parse(getString(R.string.url));
    Intent i = new Intent(Intent.ACTION_VIEW, uri);
    // Onglet personnalisé Chrome (Custom Tab) sans bibliothèque : extras standard
    Bundle extras = new Bundle();
    extras.putBinder("android.support.customtabs.extra.SESSION", null);
    i.putExtras(extras);
    i.putExtra("android.support.customtabs.extra.TOOLBAR_COLOR", 0xFF1F6B36);
    i.putExtra("android.support.customtabs.extra.TITLE_VISIBILITY", 1);
    if (installed("com.android.chrome")) i.setPackage("com.android.chrome");
    try { startActivity(i); }
    catch (ActivityNotFoundException e) {
      try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); }
      catch (ActivityNotFoundException e2) { Toast.makeText(this, "Installez Google Chrome.", Toast.LENGTH_LONG).show(); }
    }
    finish();
  }
  private boolean installed(String p) {
    try { getPackageManager().getPackageInfo(p, 0); return true; } catch (PackageManager.NameNotFoundException e) { return false; }
  }
}
