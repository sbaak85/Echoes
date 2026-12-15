# Scene_3 物件模型替換說明（交給 Codex）

這份說明列出 Claude 在 `output/scene3-laptop/` 重做的 7 組 Scene_3 物件，請 Codex 把它們換進 `output/Scene_3/src/`，再用 Scene_3 原本的流程重建。

Claude 沒有修改 `output/Scene_3/` 裡的任何檔案。預覽頁（`output/scene3-laptop/after.html`）是在組頁時讀取 `output/Scene_3/src` 的原始碼，在記憶體中替換段落後產生的。替換規則與 `output/scene3-laptop/build.cjs` 的 `source()` 函式完全相同，可以直接參考。

## 1. 替換對照表

所有新檔案都在 `output/scene3-laptop/`。下表的「起點」「終點」是 `indexOf` 用的字串，換行為 LF。目前兩個原始檔都是 LF：各只有一行帶 CRLF，且不在替換範圍內。新檔案也都是 LF。

### `src/equipment.js`

| 順序 | 物件 | 新檔案 | 起點（含） | 終點（不含） |
|---|---|---|---|---|
| 1 | 工作桌 | `laptop.js` | `function terminal(){` | `\nterminal()\n`（保留這一行呼叫） |
| 2 | 共振發電機 | `resonator.js` | `{\n const g=prop('Resonator'` | 起點之後第一個 `\n}\n`，連同這個 `}` 一起取代（終點位置 + 2） |
| 3 | 濾水器 | `condenser.js` | `{\n const g=prop('Condenser'` | `\n{\n let g=prop('Relay'` |
| 4 | 貨櫃箱（4 種） | `crates.js` | `function crate(` | `\ncrate('Cargo'`（下方四行 `crate(...)` 呼叫保留） |
| 5 | 通訊天線塔 | `relay.js` | `{\n let g=prop('Relay'` | 起點之後第一個 `\n}\n`，連同這個 `}` 一起取代（終點位置 + 2） |

### `src/embers.js`

| 順序 | 物件 | 新檔案 | 取代範圍 |
|---|---|---|---|
| 6 | 營火堆 | `hearth.js` | 從檔案開頭到 `const lantern=group(` 之前。中間的進場信標燈（`lantern`）段落原樣保留 |
| 7 | 藍色礦石 | `geode.js` | 從 `const geode=prop(` 到 `const motes=new T.BufferGeometry()` 之前。後面的漂浮塵粒（`motes`）保留 |

替換後 `embers.js` 的結構為：`hearth.js` 全文、原本的 lantern 段落、`geode.js` 全文、原本從 `const motes=` 開始的其餘內容。

## 2. 相依與命名

- 新檔案只用到 Scene_3 既有的全域變數與輔助函式：
  - 輔助函式：`prop`、`box`、`cyl`、`rod`、`tube`、`hoop`、`ball`、`part`、`group`、`ct`、`std`、`flat`、`hullMat`、`lamp`、`aura`、`shade`、`weld`；
  - 材質與貼圖：`iron`、`charcoal`、`black`、`edgeMetal`、`gold`、`brass`、`bluePlate`、`rust`、`alloy`、`caution`、`enamel`、`panelBlue`、`icy`、`amber`、`white`、`metalMap`、`stoneMaps`；
  - 其他全域：`onFrame`、`seed`、`r`、`vec`、`V`、`T`、`pi`、`tau`、`cos`、`sin`、`abs`、`min`、`max`、`pow`、`sqrt`。
- 如果 Codex 目前的版本改過這些名稱，請同步修改。
- 物件 ID 與中文名稱不變：`Workbench`、`Resonator`、`Condenser`、`Relay`、`Cargo`、`Spares`、`Tools`、`Survey`、`Cinders`、`Geode`。所以編輯器、`default-objects.json` 和存檔格式都不受影響。
- `hearth.js` 仍然宣告 `const hearth`、`const emberGeo`，並以 `let` 宣告 `cinder`、`coals`。
  - `audio.js` 與 `editor.js` 讀取的 `hearth` 照舊可用。
  - `geode.js` 會用到 `hearth.js` 宣告的 `emberGeo`，所以 `hearth.js` 必須放在 `geode.js` 之前。
- `geode.js` 以 `let` 宣告 `crystalMat`，宣告後的動畫迴圈會讀取它。

## 3. 全域亂數（`seed` / `r()`）一致性

地面植被與碎石使用全域 `r()` 擺放。原版物件也會消耗 `r()`，所以新版本一律改用區域亂數，結束時還原 `seed`，再補呼叫和原版相同次數的 `r()`，讓後續的植被位置與原版完全一致。

| 新檔案 | 補足的 `r()` 次數 | 依據（原版的消耗） |
|---|---|---|
| `laptop.js` | 22 | 原 `terminal()` 的消耗 |
| `crates.js` | 每個箱子 1310 | 原 `crate()` 貼圖：30 + 320×4 |
| `hearth.js` | 525，之後火星迴圈照原樣使用 `r()` 14 次 | 15 塊石頭 ×6 + 77 顆炭 ×5 + 5 根木柴 ×10 |
| `geode.js` | 226 | 39 顆石塊 ×5 + 主晶 5 根 ×1 + 其餘 13 根 ×2 |
| `resonator.js`、`condenser.js`、`relay.js` | 0 | 原版沒有用到 `r()` |

`embers.js` 在 12/15 01:39 有更新。Claude 依據的是當時讀到的版本。如果 Codex 之後又改動了營火、礦石或箱子的原版段落，請重新核對這些次數。

驗證方式：替換前後各記錄一次地面植被與碎石的位置，兩次結果應該相同。

## 4. 各物件改動摘要

- **工作桌（`laptop.js`）：**
  - 改成墜機後臨時拼湊的工作檯：回收船殼鋼板當桌面，由兩個軍用箱和一組鋼管 A 字架支撐。
  - 桌上是 19 吋軍用加固筆電（含 80 鍵鍵盤和戰術畫面）、野戰無線電（含手持話筒和螺旋線）、頻譜分析儀、露營燈（放在無線電旁）。
  - 散落著文件、夾板、地圖、三用電表、工具、搪瓷杯和膠帶；桌下有電池、彈藥箱和電纜捲。
- **共振發電機（`resonator.js`）：**
  - 正面上方是共振核心觀察窗：發光核心套著銅線圈。
  - 正面下方是控制面板：指針錶、狀態螢幕、撥動開關與指示燈、緊急停止鈕。
  - 兩側有斜百葉散熱窗、檢修蓋板和銘牌；頂部有排氣風扇、陶瓷絕緣子、銅匯流排和吊環。
  - 背面是鰭片散熱器和銅冷卻管；另有滑軌底座、接地棒。原本的捲線電纜保留。
- **濾水器（`condenser.js`）：**
  - 太陽能板加了電池片細節和接線盒，冷凝罐加了壓力錶和保溫膠帶。
  - 手工管線：銅管、紅色手輪閥、三段式透明濾杯（沉澱、活性碳、UV）放在廢木板架上，用軟管和束管夾串接，最後流進集水桶。
  - 另有 PVC 抽水管和抽水馬達、冷凝滴水罐、手寫標籤。
  - 濾杯架放在濾水器正面靠營地草地那一側，避免懸在預設位置旁的崖外。
- **貨櫃箱（`crates.js`）：**
  - 箱體改用帶透明漆層的金屬烤漆（`MeshPhysicalMaterial`），會反光；包角與五金件改成拋光金屬。
  - 每個箱子有 2～4 處輕微凹痕、刮痕、掉漆、少量鏽斑，一個撞歪的護角、一個彈開的扣環。損傷依物件 ID 固定。
  - 新增堆疊卡榫、鉸鏈、收折把手、D 型環、排氣閥和金屬銘牌。
- **通訊天線塔（`relay.js`）：**
  - 塔身是安全橘色漆的三角桁架，帶磨損和掉漆；腳架壓了沙包。
  - 天線：八木天線、碟型天線、十字偶極天線。
  - 設備：設備箱（含指示燈和警告標籤）、太陽能充電板、沿塔身束好的電纜。
  - 依使用者要求，不設固定拉索，也不放黃色警示球。
- **營火堆（`hearth.js`）：**
  - 13 顆半埋的河石圍成石圈，內側燻黑；中間是灰燼床，外圍是燒焦地面。
  - 6 根帶樹皮的木柴斜靠成錐形，有細微的發光裂紋；另有兩根燒到一半的木柴。
  - 火焰是會搖曳的加法混合精靈圖（`Sprite`）；旁邊有一小堆柴火和一根撥火棍。
  - 火光、閃爍和火星動畫沿用原版參數。
- **藍色礦石（`geode.js`）：**
  - 從風化玄武岩裂縫中長出的六角晶簇：中央主晶加大成為焦點，岩石上另有數小簇，地面散落碎晶。
  - 水晶材質（依使用者要求）：半透明（transmission）、高反光、從深靛藍到淡冰藍的漸層、晶體內部的柔和光暈。刻意不畫線條紋路。
  - 岩石帶有淡淡的藍色裂縫光。
  - 礦石的光源和呼吸光暈沿用原版節奏，位置配合主晶的高度往上移。

## 5. 配置（擺放位置）

新模型沒有修改 `src/default-objects.json`。

使用者在預覽頁移動過部分物件，那份配置已匯出為 `output/scene3-laptop/preview-layout.json`。和 Codex 目前的預設位置不同的有：工作桌、零件貨箱、工具箱、工具貨箱、濾水器、通訊天線。

**是否要把這份配置寫進 `default-objects.json`，請先問使用者，不要自行套用。**

另外，工作桌、濾水器和天線塔的佔地都比原版大，在預設位置可能會和鄰近物件或島緣重疊。替換後請看過一次，如有重疊，先回報使用者，由使用者決定如何處理。

## 6. 重建與匯出

1. 備份 `src/equipment.js`、`src/embers.js`。
2. 依第 1 節替換 7 段程式。
3. 在 `output/Scene_3` 執行 `node build.cjs`，重建 `Scene_3.html` 與 `Starfruit.html`。
4. 用 Chrome 開啟 `Scene_3.html`，檢查以下幾點：
   - 主控台沒有錯誤；
   - 12 個物件都能在「調整物件」中選取、移動、縮放、旋轉；
   - 營火火焰和礦石呼吸光都有動畫；
   - 地面植被與替換前一致。
5. 執行 `tests/verify.cjs`，然後 `node export.cjs` 匯出 `Scene_3.glb`，再更新 `Scene_3-Source.zip`。

## 7. GLB 匯出的已知限制

目前 `export.cjs` 只寫出基本 PBR 屬性：顏色、貼圖、粗糙度、金屬度、自發光、透明。因此 `Scene_3.glb` 會缺少以下效果：

- 水晶的 transmission、厚度、虹彩，以及箱子和鐵塔的 clearcoat。這些在 GLB 中會退化成一般材質。如果需要，可擴充 `KHR_materials_transmission`、`KHR_materials_volume`、`KHR_materials_clearcoat`、`KHR_materials_iridescence`。
- 營火的火焰精靈圖（`Sprite`）與漂浮光點：匯出時會被略過，和原版的光暈一樣只存在於 HTML 版。

HTML 互動版會完整顯示以上效果。

## 8. 不要做的事

- 不要提交 `output/`。
- 不要在專案內建立 `node_modules` 連結。
- 不要修改正式地圖、NPC、碰撞或存檔（`SaveData/`）。
- 不要修改 Vite 設定。

## 9. 追加：Scene_2 樹幹材質（與 Scene_3 外星果樹統一色調）

使用者已確認採用。只改 `output/Scene_2/src/roots.js` 的樹幹配色與材質；樹的形狀、位置、數量、葉叢與地面植物都不變。

- 修改後的檔案：`output/scene2-bark/src/roots.js`
- 差異檔：`output/scene2-bark/roots-bark.patch`（以 `output/Scene_2` 為根目錄，請在專案根目錄執行 `git -c core.autocrlf=false apply -v --directory=output/Scene_2 output/scene2-bark/roots-bark.patch`。注意：若在 `output/Scene_2` 子資料夾內執行 `git apply`，Git 會靜默略過、不改任何檔案；套用後請用 `grep meadow-sapwood src/roots.js` 確認）
- 預覽：`output/scene2-bark/Scene_2.html`

### 替換範圍（兩段）

1. 頂點色迴圈內，從 ` const co=new C(0x271e1a)` 到同一迴圈的 `tints.push(...)` 那一行（含）。新版改用外星果樹的配色：深靛藍凹紋 `0x0e0f1e` → 冷灰紫褐 `0x84593f`，混入 `0x273553`，根部苔色改為 `0x6f6a2c`；UV 改為 `.5+6.5*u-2*v+.5*sin(24*v+8*u)`、`.54+1.1*y-.4*x+.2*z`，讓纖維紋密度接近外星果樹。
2. 從 `const barkMap=stoneMaps[0]` 到 `seed=81511` 之前。原本借用石板貼圖 `stoneMaps[0]`，新版改成：
   - 自繪 512×1024 縱向樹皮纖維貼圖（同外星果樹的 `barkGrain` 畫法，筆畫對比加強）；
   - `timber` 改為 `std(0xfff9ff,{map,vertexColors,bumpMap,bumpScale:.03,roughness:.36,metalness:.14,envMapIntensity:.48})`；
   - 加上與外星果樹 `liveBark` 相同的 `onBeforeCompile`（藍色月光邊緣光、凸起處暖色高光、根部漸暗），`customProgramCacheKey` 為 `'meadow-sapwood'`。

### 注意

- 亂數：貼圖用自己的區域亂數 `rr`（種子 60917），不呼叫全域 `r()`；且原本緊接著就有 `seed=81511` 重設，所以植栽分佈不受影響。
- 換行：原檔 `roots.js` 為 LF，請保持 LF。
- 重建：在 `output/Scene_2` 執行 `node build.cjs`，打開 `Scene_2.html` 近看任一棵樹確認；再依原流程 `node export.cjs`（檢查 `Twined trunk and roots` 仍為 14 個）與更新 `Scene_2-Source.zip`。
- GLB：`onBeforeCompile` 的邊緣光與高光不會寫進 GLB，GLB 中只保留新的頂點色與纖維貼圖；HTML 版完整顯示。
- 如果 Codex 在此之後又改過 `roots.js` 這兩段，請以差異檔為參考手動合併，不要整檔覆蓋。

## 10. 追加：Scene_6 樹幹材質（同第 9 節做法）

使用者要求 Scene_6 比照 Scene_2 優化。Scene_6 的 `src/roots.js` 樹幹段落與 Scene_2 相同，但前後文不同，第 9 節的差異檔無法直接套用，請依下列範圍替換。

- 修改後的檔案：`output/scene6-bark/src/roots.js`
- 預覽：`output/scene6-bark/Scene_6.html`

### 替換範圍（兩處）

1. 從頂點色迴圈內的 ` const x=pts[3*i]` 開始，到 `seed=81511` 之前：整段換成 `output/scene6-bark/src/roots.js` 的同一段，內容與第 9 節的 Scene_2 新版完全相同，包括配色、UV、自繪纖維貼圖，以及 `timber` 材質與 `onBeforeCompile`。
2. 氣根 `braid`（`'Clasping roots'`）：
   - 材質改為 `std(0xfff9ff,{vertexColors:true,side:T.DoubleSide,map:barkMap,bumpMap:barkMap,bumpScale:.025,roughness:.4,metalness:.12,envMapIntensity:.48})`；
   - 頂點色由暖橙 `0xd4a067` 改為 `new C(0x5a4152).lerp(new C(0x8c6a58),.5+.5*cos(a*4+t*10)).multiplyScalar(1.1+.35*cos(a*4+t*10)+.1*cos(a*5))`；
   - UV 由 `[j/21,t*1.08]` 改為 `[j/12*.9,t*4.2]`，讓纖維紋沿氣根方向排列。

### 注意

- 亂數：同第 9 節。貼圖用區域亂數，而且緊接著有 `seed=81511`；氣根的修改不呼叫 `r()`，所以植栽分佈不變。
- 換行：保持原檔的 LF。
- 重建：在 `output/Scene_6` 執行 `node build.cjs`，近看樹（例如 `(-7.85, -0.93)`）和氣根（例如 `(-0.98, -10.16)`）確認；之後再依原流程 `node export.cjs` 並更新 `Scene_6-Source.zip`。
- GLB 限制同第 9 節。
