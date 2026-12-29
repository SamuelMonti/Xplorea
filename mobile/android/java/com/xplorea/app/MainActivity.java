package com.xplorea.app;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.webkit.CookieManager;
import android.webkit.GeolocationPermissions;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.ProgressBar;
import android.widget.Toast;

/** Shows Xplorea full screen, with the phone's own back button, photos, position and offline message. */
public class MainActivity extends Activity {
  private static final String START = "https://" + Site.HOST + "/visit.html";
  private static final int PHOTO = 1;
  private static final int POSITION = 2;

  private WebView web;
  private ViewGroup page;
  private ProgressBar progress;
  private View offline;
  private boolean failed;
  private ValueCallback<Uri[]> photoAnswer;
  private GeolocationPermissions.Callback positionAnswer;
  private String positionOrigin;

  @Override
  protected void onCreate(Bundle saved) {
    super.onCreate(saved);
    setContentView(R.layout.main);
    page = findViewById(R.id.page);
    progress = findViewById(R.id.progress);
    offline = findViewById(R.id.offline);
    findViewById(R.id.retry).setOnClickListener((view) -> retry());
    keepAwayFromSystemBars(findViewById(R.id.root));
    createWeb();
    if (saved == null || web.restoreState(saved) == null) web.loadUrl(address(getIntent()));
  }

  private void createWeb() {
    web = new WebView(this);
    page.removeAllViews();
    page.addView(web, new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
    WebSettings settings = web.getSettings();
    settings.setJavaScriptEnabled(true);
    settings.setDomStorageEnabled(true);
    settings.setAllowFileAccess(false);
    settings.setAllowContentAccess(false);
    settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
    settings.setUserAgentString(settings.getUserAgentString() + " XploreaApp/" + Site.VERSION);
    CookieManager.getInstance().setAcceptThirdPartyCookies(web, false);
    web.setWebViewClient(new Pages());
    web.setWebChromeClient(new Phone());
  }

  private static boolean ours(Uri uri) {
    return "https".equals(uri.getScheme()) && Site.HOST.equalsIgnoreCase(uri.getHost());
  }

  private static String address(Intent intent) {
    Uri uri = intent == null ? null : intent.getData();
    return uri != null && ours(uri) ? uri.toString() : START;
  }

  @Override
  protected void onNewIntent(Intent intent) {
    super.onNewIntent(intent);
    if (intent.getData() != null && ours(intent.getData())) web.loadUrl(intent.getData().toString());
  }

  private void retry() {
    offline.setVisibility(View.GONE);
    if (web.getUrl() == null) web.loadUrl(START);
    else web.reload();
  }

  private void openOutside(Uri uri) {
    String scheme = uri.getScheme();
    boolean allowed = "https".equals(scheme) || "http".equals(scheme) || "tel".equals(scheme) || "mailto".equals(scheme) || "geo".equals(scheme) || "sms".equals(scheme) || "whatsapp".equals(scheme);
    if (!allowed) return;
    try {
      startActivity(new Intent(Intent.ACTION_VIEW, uri));
    } catch (ActivityNotFoundException error) {
      Toast.makeText(this, R.string.no_app, Toast.LENGTH_LONG).show();
    }
  }

  private class Pages extends WebViewClient {
    @Override
    public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
      if (!request.isForMainFrame() || ours(request.getUrl())) return false;
      openOutside(request.getUrl());   // maps, WhatsApp, phone calls...
      return true;
    }

    @Override
    public void onPageStarted(WebView view, String url, Bitmap icon) {
      failed = false;
      progress.setVisibility(View.VISIBLE);
    }

    @Override
    public void onPageFinished(WebView view, String url) {
      progress.setVisibility(View.GONE);
      page.setVisibility(View.VISIBLE);
      offline.setVisibility(failed ? View.VISIBLE : View.GONE);
    }

    @Override
    public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
      if (!request.isForMainFrame()) return;
      failed = true;
      offline.setVisibility(View.VISIBLE);
    }

    @Override
    public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
      // Android stopped the page to free memory: start it again instead of closing the application.
      String url = view.getUrl();
      page.removeView(view);
      view.destroy();
      createWeb();
      web.loadUrl(url == null ? START : url);
      return true;
    }
  }

  private class Phone extends WebChromeClient {
    @Override
    public void onProgressChanged(WebView view, int value) {
      progress.setProgress(value);
    }

    @Override
    public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> answer, FileChooserParams params) {
      if (photoAnswer != null) photoAnswer.onReceiveValue(null);
      photoAnswer = answer;
      Intent choose = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*");
      try {
        startActivityForResult(choose, PHOTO);
        return true;
      } catch (ActivityNotFoundException error) {
        photoAnswer = null;
        Toast.makeText(MainActivity.this, R.string.no_app, Toast.LENGTH_LONG).show();
        return false;
      }
    }

    @Override
    public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback answer) {
      if (!ours(Uri.parse(origin))) {
        answer.invoke(origin, false, false);
      } else if (mayUsePosition()) {
        answer.invoke(origin, true, false);
      } else {
        positionOrigin = origin;
        positionAnswer = answer;
        requestPermissions(new String[] {Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}, POSITION);
      }
    }
  }

  private boolean mayUsePosition() {
    return checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
        || checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
  }

  @Override
  public void onRequestPermissionsResult(int request, String[] names, int[] results) {
    super.onRequestPermissionsResult(request, names, results);
    if (request != POSITION || positionAnswer == null) return;
    positionAnswer.invoke(positionOrigin, mayUsePosition(), false);
    positionAnswer = null;
  }

  @Override
  protected void onActivityResult(int request, int result, Intent data) {
    super.onActivityResult(request, result, data);
    if (request != PHOTO || photoAnswer == null) return;
    photoAnswer.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result, data));
    photoAnswer = null;
  }

  @Override
  @SuppressWarnings("deprecation")
  public void onBackPressed() {
    if (web.canGoBack()) web.goBack();
    else super.onBackPressed();
  }

  @Override
  protected void onSaveInstanceState(Bundle state) {
    super.onSaveInstanceState(state);
    web.saveState(state);
  }

  @Override
  protected void onPause() {
    super.onPause();
    web.onPause();
    CookieManager.getInstance().flush();
  }

  @Override
  protected void onResume() {
    super.onResume();
    web.onResume();
  }

  @Override
  protected void onDestroy() {
    page.removeAllViews();
    web.destroy();
    super.onDestroy();
  }

  /** On recent phones the application is drawn under the status bar and the keyboard: leave them free. */
  private static void keepAwayFromSystemBars(View root) {
    if (Build.VERSION.SDK_INT < 35) return;
    root.setOnApplyWindowInsetsListener((view, insets) -> {
      android.graphics.Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
      view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
      return WindowInsets.CONSUMED;
    });
  }
}
