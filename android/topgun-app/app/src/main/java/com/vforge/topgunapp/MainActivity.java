package com.vforge.topgunapp;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.PorterDuff;
import android.net.Uri;
import android.os.Bundle;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.ProgressBar;
import android.widget.Toast;

/**
 * TOPGUN [TOPG] 작전앱 — 안드로이드 앱 셸.
 *
 * https://topgun-app.vercel.app 을 WebView 로 감싼 얇은 껍데기입니다.
 * 화면과 기능은 전부 웹앱에서 오고, 웹앱을 고치면 앱은 다시 설치하지 않아도 최신 상태로 열립니다.
 *  - 앱 주소(topgun-app.vercel.app)는 앱 안에서, 그 밖의 링크는 시스템 브라우저·디스코드·Steam 앱으로 엽니다.
 *  - 뒤로가기: 웹 히스토리가 있으면 뒤로, 없으면 앱 종료.
 */
public class MainActivity extends Activity {

    private static final String HOME_URL = "https://topgun-app.vercel.app/";
    private static final String HOME_HOST = "topgun-app.vercel.app";
    private static final String UA_SUFFIX = " TOPGUNApp/1.0.0";

    private static final int BG = 0xFF0A0C0F;
    private static final int GOLD = 0xFFD8A657;

    private WebView web;
    private ProgressBar bar;

    private static final String OFFLINE_HTML =
            "<!doctype html><html lang='ko'><head><meta charset='utf-8'>"
            + "<meta name='viewport' content='width=device-width,initial-scale=1'>"
            + "<style>html,body{margin:0;height:100%;background:#0A0C0F;color:#E6EDF6;"
            + "font-family:system-ui,-apple-system,'Malgun Gothic',sans-serif}"
            + "main{height:100%;display:flex;flex-direction:column;align-items:center;"
            + "justify-content:center;gap:14px;padding:24px;text-align:center;box-sizing:border-box}"
            + "b{font-size:17px;letter-spacing:.4px}p{margin:0;font-size:13px;line-height:1.6;color:#9AA7B8}"
            + "a{margin-top:6px;display:inline-block;padding:11px 22px;border:1px solid #D8A657;border-radius:10px;"
            + "color:#D8A657;text-decoration:none;font-size:14px;font-weight:700}</style></head><body><main>"
            + "<b>연결할 수 없습니다</b>"
            + "<p>인터넷 연결을 확인한 뒤 다시 시도해 주세요.<br>한 번 열어 둔 작전 정보는 오프라인에서도 보입니다.</p>"
            + "<a href='" + HOME_URL + "'>다시 시도</a>"
            + "</main></body></html>";

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(BG);

        web = new WebView(this);
        web.setBackgroundColor(BG);
        web.setLayoutParams(new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        root.addView(web);

        bar = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        bar.setMax(100);
        if (bar.getProgressDrawable() != null) {
            bar.getProgressDrawable().setColorFilter(GOLD, PorterDuff.Mode.SRC_IN);
        }
        FrameLayout.LayoutParams barParams = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(2));
        bar.setLayoutParams(barParams);
        bar.setVisibility(View.GONE);
        root.addView(bar);

        setContentView(root);

        configureWebView(web);
        web.loadUrl(HOME_URL);
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void configureWebView(WebView view) {
        WebSettings s = view.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);          // 출격 응답·콜사인·간부 PIN (localStorage)
        s.setDatabaseEnabled(true);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setLoadWithOverviewMode(false);
        s.setUseWideViewPort(false);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setSupportMultipleWindows(false);    // target=_blank 도 같은 WebView 로 → 외부 링크 처리 경로를 탑니다
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setGeolocationEnabled(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setUserAgentString(s.getUserAgentString() + UA_SUFFIX);

        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(view, true);

        view.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest request) {
                return openOutsideIfNeeded(request.getUrl());
            }

            @Override
            @SuppressWarnings("deprecation")
            public boolean shouldOverrideUrlLoading(WebView v, String url) {
                return openOutsideIfNeeded(Uri.parse(url));
            }

            @Override
            public void onPageStarted(WebView v, String url, android.graphics.Bitmap favicon) {
                bar.setVisibility(View.VISIBLE);
                bar.setProgress(0);
            }

            @Override
            public void onPageFinished(WebView v, String url) {
                bar.setVisibility(View.GONE);
            }

            @Override
            public void onReceivedError(WebView v, WebResourceRequest request, WebResourceError error) {
                if (request != null && request.isForMainFrame()) {
                    bar.setVisibility(View.GONE);
                    v.loadDataWithBaseURL(HOME_URL, OFFLINE_HTML, "text/html", "utf-8", null);
                }
            }
        });

        view.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView v, int newProgress) {
                bar.setVisibility(newProgress >= 100 ? View.GONE : View.VISIBLE);
                bar.setProgress(newProgress);
            }
        });
    }

    /** 앱 주소면 WebView 안에서 열고(false), 그 밖의 링크는 기기 앱·브라우저로 넘깁니다(true). */
    private boolean openOutsideIfNeeded(Uri uri) {
        if (uri == null) {
            return false;
        }
        String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase();
        String host = uri.getHost() == null ? "" : uri.getHost().toLowerCase();

        if (("http".equals(scheme) || "https".equals(scheme)) && HOME_HOST.equals(host)) {
            return false;
        }
        if ("about".equals(scheme) || "data".equals(scheme) || "blob".equals(scheme) || "javascript".equals(scheme)) {
            return false;
        }
        if ("intent".equals(scheme)) {
            try {
                startActivity(Intent.parseUri(uri.toString(), Intent.URI_INTENT_SCHEME));
            } catch (Exception ignored) {
                toast("이 링크를 열 수 있는 앱이 없습니다.");
            }
            return true;
        }
        if ("http".equals(scheme) || "https".equals(scheme) || "mailto".equals(scheme)
                || "tel".equals(scheme) || "sms".equals(scheme) || "market".equals(scheme)) {
            try {
                Intent intent = new Intent(Intent.ACTION_VIEW, uri);
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(intent);
            } catch (ActivityNotFoundException e) {
                toast("이 링크를 열 수 있는 앱이 없습니다.");
            }
            return true;
        }
        return true;
    }

    private void toast(String message) {
        Toast.makeText(this, message, Toast.LENGTH_SHORT).show();
    }

    @Override
    public boolean onKeyDown(int keyCode, KeyEvent event) {
        if (keyCode == KeyEvent.KEYCODE_BACK && web != null && web.canGoBack()) {
            web.goBack();
            return true;
        }
        return super.onKeyDown(keyCode, event);
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (web != null) {
            web.onPause();
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) {
            web.onResume();
        }
    }

    @Override
    protected void onDestroy() {
        if (web != null) {
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }
}
