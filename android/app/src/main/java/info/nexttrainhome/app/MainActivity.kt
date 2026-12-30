package info.nexttrainhome.app

import android.annotation.SuppressLint
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.View
import android.view.ViewGroup
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.view.WindowManager
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.FrameLayout

/**
 * A full-screen shell around the Next Train Home website, meant for a tablet
 * left on a wall: no system bars, screen kept on, and it gets itself back
 * online without anyone touching it.
 *
 * The app holds no API keys. Everything it shows comes from the site.
 */
class MainActivity : Activity() {

    private val siteUrl = BuildConfig.SITE_URL
    private val siteHost = Uri.parse(siteUrl).host

    private lateinit var webContainer: FrameLayout
    private lateinit var offlineView: View
    private var webView: WebView? = null

    private val handler = Handler(Looper.getMainLooper())
    private var showingError = false
    private var loadFailed = false

    private val retry = Runnable { reload() }

    private val networkCallback = object : ConnectivityManager.NetworkCallback() {
        override fun onAvailable(network: Network) {
            // Only reload when the page is not up; a working page polls on its own.
            handler.post { if (showingError) reload() }
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        setContentView(R.layout.activity_main)

        webContainer = findViewById(R.id.web_container)
        offlineView = findViewById(R.id.offline)
        findViewById<Button>(R.id.retry).setOnClickListener { reload() }

        createWebView()
        webView?.loadUrl(siteUrl)

        val request = NetworkRequest.Builder()
            .addCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
            .build()
        getSystemService(ConnectivityManager::class.java)
            .registerNetworkCallback(request, networkCallback)
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun createWebView() {
        val view = WebView(this)
        view.setBackgroundColor(getColor(R.color.slate_950))
        view.overScrollMode = View.OVER_SCROLL_NEVER
        view.settings.apply {
            javaScriptEnabled = true
            // The site keeps the chosen stations in localStorage.
            domStorageEnabled = true
            mediaPlaybackRequiresUserGesture = true
            allowFileAccess = false
            allowContentAccess = false
            setSupportMultipleWindows(false)
        }
        view.webViewClient = Client()
        webContainer.addView(
            view,
            ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT,
            ),
        )
        webView = view
    }

    private fun reload() {
        handler.removeCallbacks(retry)
        val view = webView ?: return
        loadFailed = false
        // After a failed first load the WebView has no real URL to reload.
        val current = view.url
        if (current == null || !current.startsWith("https://")) {
            view.loadUrl(siteUrl)
        } else {
            view.reload()
        }
    }

    private fun showError() {
        loadFailed = true
        showingError = true
        offlineView.visibility = View.VISIBLE
        handler.removeCallbacks(retry)
        handler.postDelayed(retry, RETRY_MS)
    }

    private fun hideError() {
        showingError = false
        offlineView.visibility = View.GONE
        handler.removeCallbacks(retry)
    }

    private inner class Client : WebViewClient() {

        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
            val url = request.url
            if (url.scheme == "https" && url.host == siteHost) return false
            // Anything off the site opens in the browser, so the wall display
            // never ends up stuck on someone else's page.
            try {
                startActivity(Intent(Intent.ACTION_VIEW, url).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            } catch (_: ActivityNotFoundException) {
                // No browser installed: stay where we are.
            }
            return true
        }

        override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
            if (request.isForMainFrame) showError()
        }

        override fun onReceivedHttpError(
            view: WebView,
            request: WebResourceRequest,
            errorResponse: WebResourceResponse,
        ) {
            // A 5xx for the page itself (a bad deploy, a cold start that timed out).
            if (request.isForMainFrame && errorResponse.statusCode >= 500) showError()
        }

        override fun onPageFinished(view: WebView, url: String) {
            if (!loadFailed) hideError()
        }

        override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
            // The renderer was killed (low memory) or crashed. Without this the
            // whole app would die; instead build a fresh WebView and carry on.
            webContainer.removeView(view)
            view.destroy()
            webView = null
            createWebView()
            webView?.loadUrl(siteUrl)
            return true
        }
    }

    override fun onResume() {
        super.onResume()
        webView?.onResume()
        hideSystemBars()
    }

    override fun onPause() {
        webView?.onPause()
        super.onPause()
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) hideSystemBars()
    }

    private fun hideSystemBars() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            window.setDecorFitsSystemWindows(false)
            window.insetsController?.let {
                it.hide(WindowInsets.Type.systemBars())
                it.systemBarsBehavior = WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            }
        } else {
            @Suppress("DEPRECATION")
            window.decorView.systemUiVisibility = (
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    or View.SYSTEM_UI_FLAG_FULLSCREEN
                    or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    or View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    or View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                    or View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                )
        }
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        // Back steps out of the settings page; on the board itself it does
        // nothing, so a stray swipe can't close the wall display.
        val view = webView
        if (view != null && view.canGoBack()) view.goBack()
    }

    override fun onDestroy() {
        handler.removeCallbacks(retry)
        getSystemService(ConnectivityManager::class.java).unregisterNetworkCallback(networkCallback)
        webView?.let {
            webContainer.removeView(it)
            it.destroy()
        }
        webView = null
        super.onDestroy()
    }

    private companion object {
        const val RETRY_MS = 15_000L
    }
}
