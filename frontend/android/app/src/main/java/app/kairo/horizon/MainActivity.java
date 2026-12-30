package app.kairo.horizon;

import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.CookieManager;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private final ReleaseCheck updates = new ReleaseCheck();

    @Override
    public void onResume() {
        super.onResume();
        updates.check(this);
    }

    @Override
    protected void load() {
        // The packaged site runs at https://localhost. Neon sets secure,
        // partitioned cookies on its own domain for login and OAuth verification.
        CookieManager.getInstance().setAcceptThirdPartyCookies(
            findViewById(com.getcapacitor.android.R.id.webview), true);
        super.load();
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        Uri uri = intent.getData();
        if (bridge == null || !Intent.ACTION_VIEW.equals(intent.getAction()) || uri == null ||
            !"app.kairo.horizon".equals(uri.getScheme()) || !"auth".equals(uri.getAuthority()) ||
            !"/return".equals(uri.getPath())) return;

        String action = uri.getQueryParameter("google");
        String verifier = uri.getQueryParameter("neon_auth_session_verifier");
        if (action == null || !action.matches("return|new|cancel|[a-f0-9-]{36}")) return;
        // Only ever navigate to the bundled app. Neon redeems the one-time
        // verifier against the challenge cookie created by this WebView.
        Uri.Builder target = Uri.parse("https://localhost/").buildUpon()
            .appendQueryParameter("google", action);
        if (!"cancel".equals(action)) {
            if (verifier == null || verifier.isEmpty() || verifier.length() > 4096) return;
            target.appendQueryParameter("neon_auth_session_verifier", verifier);
        }
        bridge.getWebView().loadUrl(target.build().toString());
    }

    @Override
    public void onPause() {
        super.onPause();
        CookieManager.getInstance().flush();
    }
}
