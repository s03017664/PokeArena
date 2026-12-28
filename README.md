# PokeArena 寶可夢親子對戰 v3.0

主機／電腦遊戲級質感嘅跨平台寶可夢親子對戰 App（**Android 原生 APK `PokeArena-v3.0.apk`** + **可安裝桌面／手機 PWA**），專為爸爸與仔仔同機對戰、雙機 QR Code 暗牌連線、每日道館巡迴及親子共創招式而設，並針對 **Samsung Galaxy Z Fold 7** 摺疊大屏深度優化。

## v3.0 核心亮點

- **📱📱 雙手機 QR Code 連線對戰（同步暗牌出招）**：房主開設對戰房產生離線 QR Code 及 6 位房號（Android 原生 Wi-Fi LAN WebSocket + NSD 零延遲優先，附 WebRTC P2P 備援及 30 秒斷線自動重連）；雙方私密鎖定行動防止偷睇，房主權威結算同步播放動畫、特效、25 秒倒數、6 款可愛對戰貼圖與 QR Code 一掃分享隊伍。
- **🏰 每日隨機 3 關「道館館主挑戰賽」＋ ✨ 異色 Shiny 雷射閃卡收藏冊**：依當日日期自動生成 3 關遞進挑戰（屬性館主 → 天氣戰術 → 傳說冠軍），支援親子輕鬆／標準／大師難度；通關抽取 18 款官方異色（Shiny）SSR/SR 閃卡（支援陀螺儀＋滑動 3D 雷射全息反光），已解鎖異色精靈可一鍵帶入對戰觸發專屬閃星進場動畫與音效。
- **🎨 親子「自訂專屬招式卡」工坊**：支援廣東話語音起名、18 屬性與 10 款專屬視覺特效、附加戰術效果、**自動平衡點數鎖**（動態計算合理 SP 氣力消耗與冷卻回合）及 QR Code / JSON 分享。
- **🎭 6 大 60fps 動態對戰場景 ＋ 5 大個性化戰鬥流派 ＋ 雙向極速招式速查 ＋ 親子道館徽章牆**。

## GitHub Actions 自動簽署並發佈 `PokeArena-v3.0.apk`

固定 `applicationId = "com.ngpaklam.pokearena"`、`versionCode = 300`、`versionName = "3.0"`，使用既有 GitHub Secrets（`KEYSTORE_BASE64`、`KEYSTORE_PASSWORD`、`KEY_ALIAS`、`KEY_PASSWORD`）簽署，確保直接覆蓋舊版無損保留所有隊伍、徽章、異色閃卡與自訂招式存檔！

```powershell
git add .
git commit -m "Release PokeArena v3.0"
git tag v3.0
git push origin main
git push origin v3.0
```
