# 2026-12-16 Scene_1 重建版取代 Codex 版：交接給 Codex

> 交接對象：Codex。這份文件寫給接手的人讀，讀完後請依「請 Codex 做的事」更新產物，並在本文件末尾的「Codex 回報」一節補上結果。

## 1. 發生了什麼

使用者決定：**Scene_1 星眠樹巢正式改用 Claude 的重建版**，取代 Codex 依 Scene_1-v09 概念圖做的版本。

- 重建版原始碼：`scenes-3d/Scene_1/`，已提交到 commit `be0cba9`（「新增重建版 Scene_1 星眠樹巢 3D 場景原始碼」）。
- 重建設計圖：`scenes-3d/Scene_1/design/Scene_1-重建設計圖.png`（與 `.html`）。
- 重建內容：地形、神木（辮狀樹幹、樹洞、乾草窩）、盤根與垂根、樹冠葉叢、金色垂串（點精靈）、螢光、兩座小石燈。
- 沿用 Codex 版的部分：模組架構、`window.terrain` 介面、`#tree #pool #bridge #watch` 近景書籤、固定視角與環境音按鈕、藤橋、水池與瀑布、素材（`materials.png`、`leaves.png`、`stratus.jpg`）。

## 2. 已經替換的東西（`output/Scene_1/`）

| 項目 | 狀態 |
|---|---|
| Codex 原版完整備份 | `output/Scene_1-codex-v09-backup/`（原封不動，含 glb、zip、截圖） |
| `src/`、`assets/`、`layout.cjs`、`build.cjs`、`textures.cjs`、`preview.cjs`、`使用說明.txt` | 已換成 `scenes-3d/Scene_1/` 的重建版 |
| `design/` | 新增，放重建設計圖 |
| `Scene_1.html` | 已用重建版 `node build.cjs` 重新產生（25.0 MB），內容與 `output/scene1-rebuild/Scene_1.html` 完全相同 |
| `export.cjs`、`tests/*.cjs`、`vendor/`、`concepts/` | 保留 Codex 原檔，沒有動 |
| `Scene_1.glb`、`Scene_1-Source.zip`、`Scene_1-*.png`、`tests/*.png` | **已刪除**，因為它們是舊版產物（備份裡還有）。需要重新產生 |

`output/scene-viewer/server.cjs` 的 `/scene1` 路由指向 `output/Scene_1/Scene_1.html`，現在看到的就是重建版。

## 3. 請 Codex 做的事

1. **匯出 GLB**：在 `output/Scene_1` 執行 `node export.cjs`，再跑 `node tests/check-glb.cjs` 確認模型結構、索引與內嵌圖片。
   - 重建版的神木、樹根、垂串是新幾何。金色垂串是點精靈（Points），螢光也是粒子。如果 `export.cjs` 不支援 Points，請略過或另外處理，並在回報裡寫明。
2. **跑測試**：`node tests/verify.cjs`。橋頭、階梯、近景切換、按鈕、手把模擬都應該照舊通過。如果有因為重建而改變的檢查值（例如樹的位置、地形高度），請更新測試的期望值，**不要改場景去遷就舊測試**。
3. **重新產生截圖**：`node tests/show.cjs tree pool bridge watch`，並把全景與近景輸出為 `Scene_1-preview.png`、`Scene_1-tree.png`、`Scene_1-pool.png`、`Scene_1-bridge.png`、`Scene_1-watch.png`。舊的 `Scene_1-Liana.png` 是 v09 專用，不用重做。
4. **重新打包** `Scene_1-Source.zip`（原始碼 + assets + vendor + 工具，不含 html/glb）。
5. **更新 `使用說明.txt`**：目前是重建版的精簡說明。請把 Codex 原版說明裡仍然正確的段落（預覽操作、固定視角 / 環境音 / 手把操作、GLB 說明、測試與匯出方式）合併進來，並改寫已經過時的描述（例如「依照 Scene_1-v09 概念圖製作」）。原版說明在 `output/Scene_1-codex-v09-backup/使用說明.txt`。
6. **同步原始碼備份**：如果你為了匯出或測試修改了 `output/Scene_1` 裡的 `src/`、`layout.cjs` 等原始碼，請同步複製到 `scenes-3d/Scene_1/`，兩邊保持一致。`export.cjs` 與 `tests/` 屬於 `output` 的工具；`scenes-3d/` 的 `.gitignore` 排除 `tests/`，不用放進去。
7. 完成後在本文件第 6 節寫回報。

## 4. 規則與注意事項

- 暫存產物只放 `output/`，不要在專案內建立 `node_modules` 連結，也不要提交 `output/`（AGENTS.md）。
- **不要 commit 或 push**，除非使用者直接要求。
- 不要動 `output/Scene_1-codex-v09-backup/`。
- 使用者本機還有幾個和這次無關的未提交修改，請不要動也不要提交：`public/maps/map_test09.png`、`public/maps/map_test09.scene.json`、`tests/scene-3-6-connections.test.mjs`、`scenes-3d/Scene09-Three/src/paving.js`、`scenes-3d/Scene09-Three/src/seal-puzzle.js`。
- **UI 規範**：Scene_1 有「固定視角」與「環境音」按鈕，支援滑鼠、鍵盤、手把，因此適用專案 UI skill [`.codex/skills/browser-ui-focus-visuals/SKILL.md`](../../.codex/skills/browser-ui-focus-visuals/SKILL.md)。重建版沒有改動這兩顆按鈕的程式（`src/preset-view.js`、`src/sound-control.js` 沿用 Codex 版）。
- 重建版的美術方向是使用者逐項確認過的，請不要自行調整地形、神木、垂串密度或亮度。如果匯出時發現問題，記錄下來交給使用者決定。重點原則：樹根從源頭往外長、遵守重力、不能有懸空或擋路的物件、光點稀疏舒適。

## 5. 同日其他進度（供參考）

- 沉水聖殿、Scene_4 迴聲峽谷、Scene_5 墜星坑已完成並推上 Git（`9d735a5`、`b534b29`），見 [2026-12-16-沉水聖殿與Scene_4-5製作摘要.md](2026-12-16-沉水聖殿與Scene_4-5製作摘要.md)。
- 這三張圖剛加上與其他場景相同的「固定視角」按鈕（`src/view-tools.js`、`src/view-tools.css`），**尚未提交**。窄畫面（寬度小於約 635px）下，左下說明框會和右下按鈕重疊，正在等使用者決定處理方式，請先不要動。

## 6. Codex 回報

### 2026-12-16 重建版交付結果

以 `output/Scene_1/` 現有重建版為準。確認 `Scene_1.html` 與 `output/scene1-rebuild/Scene_1.html` 的 SHA-256 相同。未改場景程式、美術、素材或預設鏡頭，未寫入 v09 備份，未 commit 或 push。

| 步驟 | 檢查結果 |
|---|---|
| `node export.cjs` | 成功。產生 `Scene_1.glb`，77,749,384 bytes，約 77.75 MB。樹洞內壁在匯出時反轉三角形繞序及法線，對應 Three.js 的 BackSide。 |
| `node tests/check-glb.cjs` | 通過。120 個節點、80 個網格、1,128,953 個三角形、80 個材質、16 張內嵌圖片。檢查了幾何數值及範圍、索引、材質和圖片檔頭與結尾。原測試要求舊版 Echo 網格，現改驗樹洞、乾草窩、垂串枝梗、金珠與兩座燈芯。 |
| `node tests/verify.cjs` | 通過。重建版以 cells 取代 pads，樹窩書籤目標高度為 6。依新構圖更新動態取樣區，樹冠、樹窩、水池和空島皆有變化。三段階梯、兩側橋頭、孤島間距、四個書籤、四種固定俯角、旋轉平移縮放、雙擊復位、環境音訊號、按鈕與五種視窗尺寸檢查均通過。 |
| `node tests/show.cjs tree pool bridge watch` | 成功。1536 × 1024 的預設全景及四張近景均已檢視。預設全景的樹冠頂部超出畫面，另以 `node tests/show.cjs wide` 拉遠並上移截圖鏡頭，補一張完整樹冠全景。 |
| 打包與同步 | `Scene_1-Source.zip` 共 18,955,029 bytes。36 個檔案逐一比對 SHA-256 相符，含程式、素材、設計圖 PNG、vendor 與工具，排除 HTML、GLB、舊概念圖及測試截圖。兩份場景目錄的 32 個共用原始碼、素材、設計圖 PNG 與說明檔均相符。 |

**呈現差異**　HTML 保留 780 顆金色垂珠的點精靈。靜態 GLB 依原位置和尺寸轉成一組發光網格，沒有原粒子著色器。漂浮螢光、動態光暈、風、雲海、月亮及聲音僅在 HTML 呈現。GLB 水面與瀑布採定格貼圖，未在外部 3D 軟體比對打光。

**輸入驗證**　適用[專案 UI 技能](../../.codex/skills/browser-ui-focus-visuals/SKILL.md)。以 Chrome 和 Playwright 測試滑鼠、鍵盤、模擬觸控與模擬手把的切換、左搖桿循環、方向鍵、按住 A 僅觸發一次與斷線清除選取。斷線回到 idle 時會顯示原生游標，已更正測試對 idle 的預期。未使用實體手把或觸控裝置。未改按鈕程式。

**修改與新增檔案**

- 僅在 `output/Scene_1/` 更新 `export.cjs`、`tests/check-glb.cjs`、`tests/verify.cjs`、`tests/show.cjs`。工具隨 ZIP 提供。
- 合併更新 `output/Scene_1/使用說明.txt` 並同步至 `scenes-3d/Scene_1/使用說明.txt`。其餘共用檔案已一致，無須覆寫。
- 在 `output/Scene_1/` 產生 `Scene_1.glb`、`Scene_1-Source.zip`、`Scene_1-preview.png`、`Scene_1-tree.png`、`Scene_1-pool.png`、`Scene_1-bridge.png`、`Scene_1-watch.png`、`Scene_1-wide.png`。測試截圖與檢視縮圖留在 `tests/`，未重做舊版 Liana 圖。
- 更新本文件第 6 節。
