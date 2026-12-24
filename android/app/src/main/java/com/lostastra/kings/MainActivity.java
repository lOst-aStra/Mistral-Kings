package com.lostastra.kings;

import android.content.res.Configuration;
import android.os.Bundle;
import android.view.View;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(KingsPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        // The screens are laid out for 100% text size. A large system font must not push labels out of their boxes.
        if (getBridge() != null) getBridge().getWebView().getSettings().setTextZoom(100);
        lookAgain();
    }

    @Override
    public void onResume() {
        super.onResume();
        lookAgain();
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        lookAgain();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) lookAgain();
    }

    /* Status and navigation bar icons follow the APP theme. Repeated shortly after, so nothing that follows the phone theme wins. */
    private void lookAgain() {
        KingsPlugin.applyBars(this);
        View v = getWindow().getDecorView();
        v.post(() -> KingsPlugin.applyBars(this));
        v.postDelayed(() -> KingsPlugin.applyBars(this), 400);
    }
}
