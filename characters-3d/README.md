# 遠星迴聲｜3D 角色原始碼

在專案根目錄執行，已用 Node.js 24.22.3 驗證。Three.js 已隨附，無須安裝 npm 套件。

```powershell
node characters-3d/build.mjs
Start-Process ./output/characters-3d/sbaak-3d/Sbaak-workwear.html
```

需支援 WebGL 2 的瀏覽器。只改 characters-3d/ 裡的來源，再執行建置。建置會覆寫 output/characters-3d/ 的同名檔案，不會同步舊 output/sbaak-3d/ 或 output/hero-3d/。建模用的三張方向原圖已從 Assets/Characters/Transparent_1280x1616/ 複製到 sbaak-3d/reference/。若日後變更正式角色原圖，請另行確認是否同步。

[跨電腦繼承摘要](../docs/daily-summaries/2026-12-15-3D人物試做進度摘要.md)

## 預覽與編輯

- sbaak-3d/ 的 work-body、work-limbs、work-mesh、hair-v3、rig 分別控制工作裝軀幹、四肢、網格材質、頭髮、骨架與動作。work-viewer.mjs 的 defaults 是 23 項比例，介面可匯入 Sbaak-workwear-default.json。調整預設時同步更新兩處。瀏覽器 localStorage 不會跟著 Git 走。
- 建置後在 output/characters-3d/sbaak-3d/ 開啟 Sbaak-workwear.html（工作裝）、Sbaak-editor.html（原版）或 Sbaak-mh-head.html（素模頭）。工作裝使用 editor.mjs，後兩個單檔使用封存的 editor-legacy.mjs。GLB 不含網頁套用的拉桿數值。
- 素模編輯器須透過 HTTP 開啟。有 Python 3 時可從專案根目錄執行下列指令，打開 http://127.0.0.1:3095/hero-3d/ ，匯入 hero-3d/presets/export-head.json 還原已確認的 21 項數值。也可開 /sbaak-3d/work.html 或 /sbaak-3d/mh.html 。按 Ctrl+C 停止。

```powershell
python -m http.server 3095 --bind 127.0.0.1 --directory output/characters-3d
```

## 變更素模

- 保留 MakeHuman CC0 資料及 Three.js 的 vendor/LICENSE。預設直接使用核對過的 hero-3d/mh/hero-mh.json 與 sbaak-3d/mh-head.json。前者為減面後的基準網格，後者為頭部幾何。
- 要從設定重算頭部，編輯 presets/export-head.json 的英文鍵值，執行 node characters-3d/build.mjs --export-head。若要另試原始網格減面，再加 --remesh，結果可能與基準網格不同。確認後只將需要保留的 JSON 從建置目錄複製回對應來源。素模頭的衣服由 build-mh.mjs 依工作裝來源產生。
- 只提交 characters-3d/ 的來源。調整互動介面前閱讀 [專案 UI 規範](../.codex/skills/browser-ui-focus-visuals/SKILL.md)。
