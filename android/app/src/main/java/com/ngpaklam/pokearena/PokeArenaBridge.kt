package com.ngpaklam.pokearena

import android.content.Context
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.speech.tts.TextToSpeech
import android.webkit.JavascriptInterface
import java.util.Locale

class PokeArenaBridge(
    private val context: Context,
    private val onStartVoice: (String) -> Unit,
    private val onExportJson: (String) -> Unit,
    private val onRequestImportJson: () -> Unit,
    private val onThemeChange: (String) -> Unit,
    private val onScanQr: () -> Unit,
    private val lanDuel: LanDuelManager
) : TextToSpeech.OnInitListener {

    private var tts: TextToSpeech? = null
    private var ttsReady = false

    init {
        tts = TextToSpeech(context.applicationContext, this)
    }

    override fun onInit(status: Int) {
        if (status == TextToSpeech.SUCCESS) {
            val hkLocale = Locale("zh", "HK")
            val result = tts?.setLanguage(hkLocale)
            if (result == TextToSpeech.LANG_MISSING_DATA || result == TextToSpeech.LANG_NOT_SUPPORTED) {
                tts?.setLanguage(Locale.TRADITIONAL_CHINESE)
            }
            tts?.setSpeechRate(1.06f)
            ttsReady = true
        }
    }

    @JavascriptInterface
    fun getAppVersion(): String = BuildConfig.VERSION_NAME

    @JavascriptInterface
    fun speak(text: String) {
        if (!ttsReady || text.isBlank()) return
        tts?.speak(text, TextToSpeech.QUEUE_FLUSH, null, "pokearena_tts_${System.currentTimeMillis()}")
    }

    @JavascriptInterface
    fun haptic(kind: String) {
        try {
            val vibrator: Vibrator? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                val vm = context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager
                vm?.defaultVibrator
            } else {
                @Suppress("DEPRECATION")
                context.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
            }
            if (vibrator == null || !vibrator.hasVibrator()) return

            when (kind) {
                "ult" -> vibrator.vibrate(
                    VibrationEffect.createWaveform(longArrayOf(0, 45, 30, 80), intArrayOf(0, 220, 0, 255), -1)
                )
                "evolve" -> vibrator.vibrate(
                    VibrationEffect.createWaveform(longArrayOf(0, 30, 35, 35, 35, 95), intArrayOf(0, 150, 0, 200, 0, 255), -1)
                )
                "crit" -> vibrator.vibrate(
                    VibrationEffect.createWaveform(longArrayOf(0, 30, 25, 50), intArrayOf(0, 180, 0, 240), -1)
                )
                "hit" -> vibrator.vibrate(VibrationEffect.createOneShot(28, 180))
                else -> vibrator.vibrate(VibrationEffect.createOneShot(14, 90))
            }
        } catch (_: Exception) {
        }
    }

    @JavascriptInterface
    fun startVoiceSearch(lang: String) {
        onStartVoice(lang.ifBlank { "zh-HK" })
    }

    @JavascriptInterface
    fun exportSaveJson(json: String) {
        onExportJson(json)
    }

    @JavascriptInterface
    fun requestImportSaveJson() {
        onRequestImportJson()
    }

    @JavascriptInterface
    fun onThemeChanged(theme: String) {
        onThemeChange(theme)
    }

    @JavascriptInterface
    fun scanQrCode() {
        onScanQr()
    }

    @JavascriptInterface
    fun startLanHost(roomCode: String): String {
        return lanDuel.startHost(roomCode)
    }

    @JavascriptInterface
    fun connectLanClient(wsUrl: String) {
        lanDuel.connectClient(wsUrl)
    }

    @JavascriptInterface
    fun discoverLanRoom(roomCode: String) {
        lanDuel.discoverRoom(roomCode)
    }

    @JavascriptInterface
    fun sendLanMessage(rawJson: String) {
        lanDuel.send(rawJson)
    }

    @JavascriptInterface
    fun stopLanDuel() {
        lanDuel.stopAll()
    }

    fun release() {
        lanDuel.stopAll()
        try {
            tts?.stop()
            tts?.shutdown()
        } catch (_: Exception) {
        }
        tts = null
    }
}
