package com.ngpaklam.pokearena

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color as AndroidColor
import android.os.Bundle
import android.speech.RecognizerIntent
import android.view.ViewGroup
import android.webkit.PermissionRequest
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.core.content.ContextCompat
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.view.WindowCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import androidx.webkit.WebViewAssetLoader
import androidx.window.layout.FoldingFeature
import androidx.window.layout.WindowInfoTracker
import com.google.mlkit.vision.codescanner.GmsBarcodeScanning
import com.ngpaklam.pokearena.ui.theme.PokeArenaTheme
import kotlinx.coroutines.launch
import org.json.JSONObject

class MainActivity : ComponentActivity() {

    private var webView: WebView? = null
    private lateinit var nativeBridge: PokeArenaBridge
    private lateinit var lanDuelManager: LanDuelManager
    private var pendingExportJson: String? = null
    private var pendingWebPermissionRequest: PermissionRequest? = null
    private var isEngineReady by mutableStateOf(false)
    private var isDarkTheme by mutableStateOf(true)

    private val cameraAudioPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { grants ->
        val req = pendingWebPermissionRequest
        pendingWebPermissionRequest = null
        if (req != null) {
            val grantedAny = grants.values.any { it }
            if (grantedAny) {
                try { req.grant(req.resources) } catch (_: Exception) {}
            } else {
                try { req.deny() } catch (_: Exception) {}
            }
        }
    }

    private val voiceLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        if (result.resultCode == RESULT_OK) {
            val spoken = result.data
                ?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)
                ?.firstOrNull()
                ?.trim()
            if (!spoken.isNullOrEmpty()) {
                val safeJson = JSONObject.quote(spoken)
                runOnUiThread {
                    webView?.evaluateJavascript("window.onNativeVoiceResult && window.onNativeVoiceResult($safeJson);", null)
                }
            }
        }
    }

    private val exportLauncher = registerForActivityResult(
        ActivityResultContracts.CreateDocument("application/json")
    ) { uri ->
        val json = pendingExportJson ?: return@registerForActivityResult
        if (uri != null) {
            try {
                contentResolver.openOutputStream(uri)?.use { out ->
                    out.write(json.toByteArray(Charsets.UTF_8))
                }
                Toast.makeText(this, "✅ 已儲存 PokeArena v${BuildConfig.VERSION_NAME} 備份！", Toast.LENGTH_SHORT).show()
            } catch (_: Exception) {
                Toast.makeText(this, "❌ 儲存備份失敗", Toast.LENGTH_SHORT).show()
            }
        }
        pendingExportJson = null
    }

    private val importLauncher = registerForActivityResult(
        ActivityResultContracts.OpenDocument()
    ) { uri ->
        if (uri != null) {
            try {
                val text = contentResolver.openInputStream(uri)?.bufferedReader()?.use { it.readText() }
                if (!text.isNullOrBlank()) {
                    val quoted = JSONObject.quote(text)
                    runOnUiThread {
                        webView?.evaluateJavascript("window.onNativeImportSaveJson && window.onNativeImportSaveJson($quoted);", null)
                    }
                }
            } catch (_: Exception) {
                Toast.makeText(this, "❌ 讀取 JSON 備份失敗", Toast.LENGTH_SHORT).show()
            }
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        lanDuelManager = LanDuelManager(
            context = this,
            onMessage = { raw ->
                val quoted = JSONObject.quote(raw)
                runOnUiThread {
                    webView?.evaluateJavascript("window.onNativeLanMessage && window.onNativeLanMessage($quoted);", null)
                }
            },
            onStatus = { status, detail ->
                val qs = JSONObject.quote(status)
                val qd = JSONObject.quote(detail)
                runOnUiThread {
                    webView?.evaluateJavascript("window.onNativeLanStatus && window.onNativeLanStatus($qs, $qd);", null)
                }
            }
        )

        nativeBridge = PokeArenaBridge(
            context = this,
            onStartVoice = { lang ->
                runOnUiThread { launchNativeVoice(lang) }
            },
            onExportJson = { json ->
                pendingExportJson = json
                runOnUiThread {
                    exportLauncher.launch("PokeArena-v${BuildConfig.VERSION_NAME}-backup.json")
                }
            },
            onRequestImportJson = {
                runOnUiThread {
                    importLauncher.launch(arrayOf("application/json", "text/plain"))
                }
            },
            onThemeChange = { theme ->
                runOnUiThread {
                    isDarkTheme = theme != "light"
                    WindowCompat.getInsetsController(window, window.decorView).apply {
                        isAppearanceLightStatusBars = !isDarkTheme
                        isAppearanceLightNavigationBars = !isDarkTheme
                    }
                }
            },
            onScanQr = {
                runOnUiThread { launchNativeQrScanner() }
            },
            lanDuel = lanDuelManager
        )

        observeGalaxyFoldPosture()

        setContent {
            PokeArenaTheme(darkTheme = isDarkTheme) {
                Surface(
                    modifier = Modifier.fillMaxSize(),
                    color = MaterialTheme.colorScheme.background
                ) {
                    PokeArenaHostScreen(
                        isReady = isEngineReady,
                        createWebView = { createGameWebView() }
                    )
                }
            }
        }
    }

    private fun observeGalaxyFoldPosture() {
        lifecycleScope.launch {
            repeatOnLifecycle(Lifecycle.State.STARTED) {
                WindowInfoTracker.getOrCreate(this@MainActivity)
                    .windowLayoutInfo(this@MainActivity)
                    .collect { layoutInfo ->
                        val foldFeature = layoutInfo.displayFeatures
                            .filterIsInstance<FoldingFeature>()
                            .firstOrNull()
                        val widthDp = resources.configuration.screenWidthDp
                        val foldState = when {
                            foldFeature?.state == FoldingFeature.State.HALF_OPENED -> "half-opened"
                            foldFeature?.state == FoldingFeature.State.FLAT || widthDp >= 640 -> "unfolded"
                            else -> "folded"
                        }
                        webView?.evaluateJavascript(
                            "window.onFoldStateChanged && window.onFoldStateChanged('$foldState', $widthDp);",
                            null
                        )
                    }
            }
        }
    }

    private fun launchNativeQrScanner() {
        try {
            val scanner = GmsBarcodeScanning.getClient(this)
            scanner.startScan()
                .addOnSuccessListener { barcode ->
                    val raw = barcode.rawValue
                    if (!raw.isNullOrBlank()) {
                        val quoted = JSONObject.quote(raw)
                        runOnUiThread {
                            webView?.evaluateJavascript("window.onNativeQrResult && window.onNativeQrResult($quoted);", null)
                        }
                    }
                }
                .addOnFailureListener {
                    Toast.makeText(this, "未能啟動掃碼器，可直接手動輸入 6 位房號！", Toast.LENGTH_SHORT).show()
                }
        } catch (_: Exception) {
            Toast.makeText(this, "此裝置不支援原相機掃碼，請手動輸入 6 位房號！", Toast.LENGTH_SHORT).show()
        }
    }

    private fun launchNativeVoice(lang: String) {
        try {
            val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang)
                putExtra(RecognizerIntent.EXTRA_PROMPT, "請講出寶可夢個名（如：比卡超、超夢夢）")
            }
            voiceLauncher.launch(intent)
        } catch (_: Exception) {
            Toast.makeText(this, "此裝置未安裝語音識別服務，可直接輸入文字搜尋", Toast.LENGTH_SHORT).show()
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun createGameWebView(): WebView {
        webView?.let { return it }

        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        return WebView(this).apply {
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
            setBackgroundColor(AndroidColor.parseColor("#090D1A"))
            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                databaseEnabled = true
                loadsImagesAutomatically = true
                blockNetworkImage = false
                mixedContentMode = WebSettings.MIXED_CONTENT_ALWAYS_ALLOW
                mediaPlaybackRequiresUserGesture = false
                allowFileAccess = true
                allowContentAccess = true
                cacheMode = WebSettings.LOAD_DEFAULT
                useWideViewPort = true
                loadWithOverviewMode = true
                builtInZoomControls = false
                displayZoomControls = false
                userAgentString = "Mozilla/5.0 (Linux; Android 15; SM-F966B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.6778.200 Mobile Safari/537.36 PokeArenaAndroid/${BuildConfig.VERSION_NAME}"
            }

            // Clear stale static WebView cache automatically on APK versionCode upgrade (preserves localStorage & IndexedDB saves)
            val prefs = getSharedPreferences("pokearena_prefs", Context.MODE_PRIVATE)
            val lastVersionCode = prefs.getInt("last_version_code", -1)
            if (lastVersionCode != BuildConfig.VERSION_CODE) {
                clearCache(true)
                prefs.edit().putInt("last_version_code", BuildConfig.VERSION_CODE).apply()
            }

            addJavascriptInterface(nativeBridge, "PokeArenaNative")

            webChromeClient = object : WebChromeClient() {
                override fun onPermissionRequest(request: PermissionRequest) {
                    runOnUiThread {
                        val needed = mutableListOf<String>()
                        if (request.resources.contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE) &&
                            ContextCompat.checkSelfPermission(this@MainActivity, Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED
                        ) {
                            needed.add(Manifest.permission.CAMERA)
                        }
                        if (request.resources.contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE) &&
                            ContextCompat.checkSelfPermission(this@MainActivity, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED
                        ) {
                            needed.add(Manifest.permission.RECORD_AUDIO)
                        }
                        if (needed.isEmpty()) {
                            try { request.grant(request.resources) } catch (_: Exception) {}
                        } else {
                            pendingWebPermissionRequest = request
                            cameraAudioPermissionLauncher.launch(needed.toTypedArray())
                        }
                    }
                }
            }
            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(
                    view: WebView,
                    request: WebResourceRequest
                ): WebResourceResponse? {
                    return assetLoader.shouldInterceptRequest(request.url)
                }

                override fun onPageFinished(view: WebView?, url: String?) {
                    super.onPageFinished(view, url)
                    isEngineReady = true
                }
            }

            loadUrl("https://appassets.androidplatform.net/assets/web/index.html")
            webView = this
        }
    }

    override fun onDestroy() {
        nativeBridge.release()
        webView?.destroy()
        webView = null
        super.onDestroy()
    }
}

@Composable
private fun PokeArenaHostScreen(
    isReady: Boolean,
    createWebView: () -> WebView
) {
    Box(
        modifier = Modifier
            .fillMaxSize()
            .safeDrawingPadding()
    ) {
        AndroidView(
            modifier = Modifier.fillMaxSize(),
            factory = { createWebView() },
            update = { wv ->
                if (wv.layoutParams?.width != ViewGroup.LayoutParams.MATCH_PARENT ||
                    wv.layoutParams?.height != ViewGroup.LayoutParams.MATCH_PARENT
                ) {
                    wv.layoutParams = ViewGroup.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT,
                        ViewGroup.LayoutParams.MATCH_PARENT
                    )
                }
            }
        )

        AnimatedVisibility(
            visible = !isReady,
            exit = fadeOut()
        ) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(
                        Brush.verticalGradient(
                            colors = listOf(Color(0xFF172554), Color(0xFF090D1A))
                        )
                    ),
                contentAlignment = Alignment.Center
            ) {
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.Center
                ) {
                    Text(
                        text = "PokeArena v${BuildConfig.VERSION_NAME}",
                        color = Color(0xFFFACC15),
                        fontSize = 26.sp,
                        fontWeight = FontWeight.Black
                    )
                    Spacer(modifier = Modifier.height(6.dp))
                    Text(
                        text = "寶可夢親子對戰 · 載入對戰舞台中...",
                        color = Color(0xFFCBD5E1),
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Bold
                    )
                    Spacer(modifier = Modifier.height(18.dp))
                    CircularProgressIndicator(color = Color(0xFFFACC15))
                }
            }
        }
    }
}
