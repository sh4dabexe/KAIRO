package app.kairo.horizon;

import androidx.lifecycle.Lifecycle;
import android.app.AlertDialog;
import android.content.Intent;
import android.net.Uri;
import android.os.SystemClock;
import android.util.Log;
import java.net.HttpURLConnection;
import java.net.URL;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import org.json.JSONArray;
import org.json.JSONObject;

/** Check published, stable APK releases without blocking app startup. */
final class ReleaseCheck {
    private static final String REPO = "sh4dabexe/KAIRO";
    private long nextCheck;

    static boolean newer(String tag, String installed) {
        if (!tag.matches("v[0-9]{1,6}(\\.[0-9]{1,6}){1,2}")) return false;
        String[] remote = tag.substring(1).split("\\.");
        String[] local = installed.split("\\.");
        for (int i = 0; i < 3; i++) {
            int a = i < remote.length ? Integer.parseInt(remote[i]) : 0;
            int b = i < local.length ? Integer.parseInt(local[i]) : 0;
            if (a != b) return a > b;
        }
        return false;
    }

    void check(MainActivity activity) {
        long now = SystemClock.elapsedRealtime();
        if (now < nextCheck) return;
        nextCheck = now + 6 * 60 * 60 * 1000L;
        new Thread(() -> {
            try {
                String installed = activity.getPackageManager()
                    .getPackageInfo(activity.getPackageName(), 0).versionName;
                HttpURLConnection connection = (HttpURLConnection) new URL(
                    "https://api.github.com/repos/" + REPO + "/releases/latest").openConnection();
                connection.setRequestProperty("User-Agent", "KAIRO-Android");
                connection.setConnectTimeout(5000);
                connection.setReadTimeout(5000);
                JSONObject release;
                try (BufferedReader reader = new BufferedReader(new InputStreamReader(connection.getInputStream(), "UTF-8"))) {
                    StringBuilder json = new StringBuilder();
                    String line;
                    while ((line = reader.readLine()) != null) json.append(line);
                    release = new JSONObject(json.toString());
                } finally {
                    connection.disconnect();
                }
                String tag = release.getString("tag_name");
                if (!newer(tag, installed) || release.optBoolean("prerelease") || release.optBoolean("draft")) return;
                JSONArray assets = release.getJSONArray("assets");
                for (int i = 0; i < assets.length(); i++) {
                    JSONObject asset = assets.getJSONObject(i);
                    if (!"KAIRO.apk".equals(asset.getString("name")) || !"uploaded".equals(asset.getString("state"))) continue;
                    Uri download = Uri.parse("https://github.com/" + REPO + "/releases/download/" + tag + "/KAIRO.apk");
                    activity.runOnUiThread(() -> {
                        if (activity.isFinishing() || activity.isDestroyed() ||
                            !activity.getLifecycle().getCurrentState().isAtLeast(Lifecycle.State.RESUMED)) {
                            nextCheck = 0;
                            return;
                        }
                        new AlertDialog.Builder(activity)
                            .setTitle("KAIRO " + tag.substring(1) + " is available")
                            .setMessage("Download the new APK from GitHub and open it to update KAIRO.")
                            .setNegativeButton("Later", null)
                            .setPositiveButton("Download", (dialog, which) -> {
                                try { activity.startActivity(new Intent(Intent.ACTION_VIEW, download)); }
                                catch (android.content.ActivityNotFoundException ignored) {
                                    android.widget.Toast.makeText(activity, "Open GitHub Releases in a browser.", android.widget.Toast.LENGTH_LONG).show();
                                }
                            }).show();
                    });
                    return;
                }
            } catch (Exception ignored) {
                Log.d("KAIRO", "Update check unavailable");
                activity.runOnUiThread(() -> nextCheck = SystemClock.elapsedRealtime() + 60000);
            }
        }, "kairo-update").start();
    }
}
