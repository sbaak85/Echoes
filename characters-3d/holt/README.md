# Cormac Holt

用 Node.js 24 從根目錄執行 `node characters-3d/holt/build.mjs`，在 `output/characters-3d/holt/` 產生 Holt.glb 和 Holt.html。無須安裝套件。

以支援 WebGL 2 的瀏覽器開啟 Holt.html，預設為全身正面正交視圖。拖曳旋轉、滾輪縮放、右鍵平移、雙擊重設。網址尾端加上 `#front` 回到正面、`#angle` 看原本的斜側透視、`#bust` 看肩頸、`#head` 看頭部、`#back` 看背面、`#idle` 後重新整理播放待機。

- head.mjs 和 hair.mjs 控制臉部投影、眼睛及髮束。v7 使用 face-v7.png、profile.png、cloth.png。mesh.mjs 匯出時產生臉部粗糙度貼圖，與正面臉部共用 UV。改換肖像時請一併校正唇線與材質位置。
- gear.mjs 控制服裝、四肢、手套、背包及靴子。mesh.mjs 寫出公尺制 glTF 2.0 二進位檔。
- 共用 ../sbaak-3d/ 的 MakeHuman CC0 頭部網格、髮絲貼圖、骨架和動作。Three.js 授權見 ../sbaak-3d/vendor/LICENSE。
- 本角色為展示用高細節模型，表情固定，尚未製作遊戲分級減面、臉部動畫或口型控制。
