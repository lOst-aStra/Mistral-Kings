package com.lostastra.kings;

import android.Manifest;
import android.app.Activity;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.os.Build;
import android.util.Base64;
import android.view.Window;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.google.zxing.Binarizer;
import com.google.zxing.BinaryBitmap;
import com.google.zxing.DecodeHintType;
import com.google.zxing.LuminanceSource;
import com.google.zxing.RGBLuminanceSource;
import com.google.zxing.ReaderException;
import com.google.zxing.common.GlobalHistogramBinarizer;
import com.google.zxing.common.HybridBinarizer;
import com.google.zxing.qrcode.QRCodeReader;
import java.util.EnumMap;
import java.util.Map;

/* The app's own small native helper: system bar icons, camera permission, QR reading (on the phone, no network). */
@CapacitorPlugin(
    name = "Kings",
    permissions = { @Permission(alias = "camera", strings = { Manifest.permission.CAMERA }) }
)
public class KingsPlugin extends Plugin {

    private static final String PREFS = "kings_look";

    static void applyBars(Activity a) {
        if (a == null) return;
        SharedPreferences p = a.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        int night = a.getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK;
        boolean dark = p.getBoolean("dark", night == Configuration.UI_MODE_NIGHT_YES);
        Window w = a.getWindow();
        WindowInsetsControllerCompat c = WindowCompat.getInsetsController(w, w.getDecorView());
        c.setAppearanceLightStatusBars(!dark); // "light bar" means dark icons
        c.setAppearanceLightNavigationBars(!dark);
        if (Build.VERSION.SDK_INT >= 29) w.setNavigationBarContrastEnforced(false);
        else w.setNavigationBarColor(dark ? 0xFF161B22 : 0xFFF5F1ED);
    }

    @PluginMethod
    public void setBars(PluginCall call) {
        final boolean dark = Boolean.TRUE.equals(call.getBoolean("dark", false));
        final Activity a = getActivity();
        a.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putBoolean("dark", dark).apply();
        a.runOnUiThread(() -> applyBars(a));
        call.resolve();
    }

    /* Called only when the player taps the scan button. */
    @PluginMethod
    public void requestCamera(PluginCall call) {
        if (getPermissionState("camera") == PermissionState.GRANTED) answerCamera(call);
        else requestPermissionForAlias("camera", call, "cameraResult");
    }

    @PermissionCallback
    private void cameraResult(PluginCall call) {
        answerCamera(call);
    }

    private void answerCamera(PluginCall call) {
        JSObject r = new JSObject();
        r.put("granted", getPermissionState("camera") == PermissionState.GRANTED);
        call.resolve(r);
    }

    /* image = base64 JPEG or PNG. Resolves {text} when a QR code is found, {} when not. */
    @PluginMethod
    public void decodeQr(PluginCall call) {
        String data = call.getString("image");
        if (data == null) {
            call.reject("No image");
            return;
        }
        try {
            byte[] bytes = Base64.decode(data, Base64.DEFAULT);
            Bitmap bmp = BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
            JSObject r = new JSObject();
            if (bmp != null) {
                int w = bmp.getWidth();
                int h = bmp.getHeight();
                int[] px = new int[w * h];
                bmp.getPixels(px, 0, w, 0, 0, w, h);
                bmp.recycle();
                String text = read(new RGBLuminanceSource(w, h, px));
                if (text != null) r.put("text", text);
            }
            call.resolve(r);
        } catch (Exception e) {
            call.reject("Could not read the image", e);
        }
    }

    private static String read(LuminanceSource source) {
        Map<DecodeHintType, Object> hints = new EnumMap<>(DecodeHintType.class);
        hints.put(DecodeHintType.TRY_HARDER, Boolean.TRUE);
        QRCodeReader reader = new QRCodeReader();
        for (LuminanceSource s : new LuminanceSource[] { source, source.invert() }) {
            for (Binarizer b : new Binarizer[] { new HybridBinarizer(s), new GlobalHistogramBinarizer(s) }) {
                try {
                    return reader.decode(new BinaryBitmap(b), hints).getText();
                } catch (ReaderException e) {
                    reader.reset();
                }
            }
        }
        return null;
    }
}
