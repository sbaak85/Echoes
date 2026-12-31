# Echoes Map Editor

`MapEditor/MapEditor.exe` is the first Windows scene-data editor for Echoes. It opens
common image formats, displays rulers and a configurable snapping grid, and
edits the scene JSON consumed by the game.

Everything owned by the editor is kept under this directory:

- `MapEditor.exe`: the runnable Windows editor.
- `*.cs`, `MapEditor.csproj`, and `app.manifest`: editor source and project files.
- `bin/`, `obj/`, and `publish/`: generated build and publish output.
- `runtime/MapEditor.log`: generated diagnostic log.

The generated directories are ignored by Git. Scene images and JSON exported
to `../public/maps` remain shared game data, rather than private editor data.

The editor currently targets `net6.0-windows`. Running the small,
framework-dependent `MapEditor.exe` requires the x64 .NET 6 Desktop Runtime;
the much larger .NET SDK is a build tool and is not stored in this repository.

## 2D／3D 鋪設

工具列「2D 鋪設」「3D 鋪設」（檢視選單 F7／F8）切換同一張地圖的兩種鋪設畫面。3D 畫面是場景頁面本身，
支援的場景登記在 `scenes-3d/editor-scenes.json`，頁面要先用 `node build.cjs` 產生。
「3D 場景」選單依九宮格格號排列，試做場景與地下城在分隔線下面。九宮格的場景在 3D 畫面四周有上下左右箭頭，
按了就切到相鄰的場景（未存檔會先詢問），空格不能按。格號是 `editor-scenes.json` 的 `cell`（1～9）。

- **互動物件**：點 3D 物件，自動產生範圍、互動點、注視點、提示點；物件移動或旋轉時一起跟著走。
- **小地圖標記**：選取互動物件或地面互動區，在右側勾「在小地圖標記」。互動物件的標記就在物件上，跟著物件移動；
  地面互動區會多一支粉紅色圖釘，拖曳圓頭移動標記，Delete 取消。只影響 3D；沒改過的項目沿用 2D 的勾選。
  3D 場景目前還沒有小地圖，標記先存起來。
  抵達半徑（多近算到位）與可互動半徑（多近可以按鍵互動）分開設定。
- **地面互動區／劇情觸發區／禁行區／允許區**：在地面逐點圈，雙擊、右鍵或 Enter 完成。每個範圍都有高度，
  橋上和橋下不會互相影響。可走範圍由場景自動判斷，禁行／允許區只補例外，重疊時禁行優先。
- **出生點**：點地面設定，右側調整面向（度，0 朝 +Z）。
- **出入口、Entry Point、傳送點、物品點、引導線**：出入口圈範圍，點類點地面放置，引導線逐點鋪設（寬度單位公尺）。
  目標地圖、黑幕、道具、生成條件等內容與 2D 共用同一筆，每個位置連結一筆。
- **NPC**：點地面放置，右側「連結現有設定」選 2D 的 NPC，或「新增設定」。角色、出場條件、出場動作、
  對話時轉向主角、路線出發方式與 2D 共用，在「編輯…」視窗改；位置、面向、大小、路線是 3D 自己的。
  對話對象在互動的內容視窗指定，指定後點 NPC 本人就能對話，不必另外圈範圍。
  - 路線：「鋪設節點」後逐點點地面，右鍵、Enter 或 Esc 結束；節點間自動繞開障礙（虛線表示直線走不通）。
    點節點可設停留、停留時面向、之後加速、之後動作（走路／奔跑）、淡入淡出；右鍵點路線插入節點，Delete 刪除。
    「試播走位」不管條件直接從頭播一次，鏡頭跟著走。
  - 擋路半徑整個場景共用，主角會自動繞開；0＝不擋路。
  - 目前只有 Scene_3 有迴聲的 3D 模型；其他角色與場景用替身顯示。
  - 試走時，劇情觸發區的演出用遊戲同一套時間軸（`app/cutscene.ts`）執行：鏡頭移動、跟隨、縮放、震動、電影黑邊、
    黑幕、閃白、字幕、NPC 與對話都會播。長按 Esc（手把 B、手指長按）跳過；短按 Esc 結束試走。
    音效、BGM、旗標與任務步驟不執行。鏡頭對準「標記點」時，那個傳送點要放到 3D 才有效；只有 2D 座標的步驟會略過，請改選鏡頭點。
- **鏡頭點**：取代 2D 的「對準座標」。用「鏡頭點」工具點畫面放置，地面、岩壁、物件上都可以；拖曳移動，Shift＋拖曳調高度。
  右側可改編號、縮放、移動時間、啟用條件（任務階段），並按「預覽鏡頭」看取景。兩種用法：
  - 讀到台詞時對準：從清單選台詞或貼上 Line ID，可選「這句結束」或「整段對話結束」才移回。
  - 演出時間軸：「鏡頭移動／取景」對準選「鏡頭點／標記點」，再選 3D 鏡頭點。共用劇情的 2D 對準位置要另外設定。
  條件不成立時，兩種用法都會略過這個鏡頭點。
- 「顯示可行走範圍」標出從出生點走得到的地方；「試走」可直接操作角色測試互動與觸發，Esc 結束。
  試走可選起點（出生點、Entry Point、傳送點）與任務進度，用遊戲同一套條件規則（`app/interaction-flow.ts`）
  挑選劇情並播放對話，選「不判斷任務條件」則全部開放。獎勵、生存數值與小遊戲不會執行，
  離開場景也只顯示目標。
- 滑鼠：左鍵編輯、中鍵或 Space 拖曳平移、右鍵拖曳旋轉、滾輪縮放；右鍵點邊線插入頂點，Alt＋左鍵循環重疊範圍。
- **劇情與 2D 共用**：3D 只存位置，用 `storyIds` 連到同一份劇情；一個物件可連多段。
  「新增劇情」先存在 3D 檔，視窗內可「套用並放到 2D 出生點旁」改為共用。取消連結不會刪除劇情。
- **刪除內容**：選取項目後按該段內容旁的「刪除…」。只有 3D 的直接從 3D 檔移除；與 2D 共用的可選「兩邊都刪除」
  （存檔前能切回 2D 復原）或「只取消 3D 連結」。視窗會列出還在使用它的地方；Entry Point、傳送點、NPC 還有人使用時不能刪除。
  沒有連到任何項目的 3D 內容列在右側「只存在 3D、沒有使用的內容」，也能在那裡編輯或刪除。
- **傳送點**：互動完成後的傳送、演出時間軸都能選 2D 與 3D 的所有傳送點。共用劇情選了「（只有 3D）」的點時，
  只有 3D 改用它（存成 `completionTeleportPoint3dId`／`point3dId`），2D 維持原本的設定。演出裡這種點列在 3D 鏡頭點清單，名稱前面有「傳送點」。
- **Entry Point ID**：在「編輯…」視窗修改。這個場景的出入口立即更新；其他場景連到舊 ID 的出入口在存檔時更新，只替換那個 ID，其餘內容不變。
- 位置存在 `public/maps/<地圖>.scene3d.json`（格式見 `docs/scene-format.md`）；只改 3D 時不重寫 2D 場景 JSON。
  單獨開啟場景 HTML 時，要重新執行 `node build.cjs` 才會看到新的鋪設。
- 劇情視窗的修改不在 3D 的復原紀錄內；改到 2D 共用劇情時，可切回 2D 復原。
- 整合測試：`MapEditor.exe --scene3d-self-test <專案根目錄>`，在 `output/mapeditor-3d/verification` 的副本上執行。

3D 畫面使用 NuGet 套件 `Microsoft.Web.WebView2`，執行時需要 Windows 的 Edge WebView2 執行環境。

Included in version 1:

- 「前景圖層」工具列按鈕／「前景圖片」選單可新增多張透明 PNG 或其他圖片，
  即時預覽與底圖疊合。每層可命名、調整 X/Y、等比縮放、不透明度、顯示狀態，
  以及往底層／往前層排序；清單越下方越靠前。套用後支援復原／重做。
  與底圖同尺寸、同構圖的牆圖使用 X=0、Y=0、縮放 100%。
- 「前景圖片 → 顯示前景圖片」只暫時切換主畫布預覽，不更動已儲存圖層狀態。
  前景畫在底圖上方、NavMesh 等編輯標記下方，方便畫牆後的行走與碰撞區。
- 前景設定儲存在場景 JSON 的 `foregroundLayers`。匯入圖片時保留來源檔案，
  必要時複製到目前底圖旁；同名異內容的匯入圖片會改用唯一檔名。
  儲存／另存／匯出會將前景圖片複製到場景 JSON 旁並寫入相對檔名；
  目的地同名異內容的檔案會阻止儲存，不會直接覆寫。
  移除圖層只移除參照，不刪除圖片。舊場景未設定此欄位時視為無前景。
  遊戲中前景圖畫在所有角色上方，被「遮擋片段」切出的部分除外。
- 工具列第二排「顯示」：NavMesh、碰撞、互動、劇情觸發區、強制引導線、傳送點、Entry Point、
  出入口、遮擋片段、ItemPoint、NPC、出生點各有一個勾選開關，取消勾選就暫時不畫、也不能在畫布上點選；
  「全部顯示」一次打開。只影響編輯畫面，不寫入場景；從圖層清單選取被隱藏的項目會自動重新顯示該類。
- 「遮擋片段」工具：在前景牆面圖上逐點圈出一段牆（雙擊／右鍵／Enter 完成），
  完成後自動把最下方的邊設為橘紅色「牆腳線」，中點的小箭頭指向牆前。
  - 遊戲規則：角色腳底在牆腳線下方（牆前）時角色蓋住這段牆；在上方（牆後）時這段牆擋住角色。
    牆腳線會往兩端延伸比較，斜牆、長牆都適用；沒被切到的前景照舊永遠在最上層，可以只處理有問題的牆。
  - 牆腳線要畫在牆真正貼地的位置。端點和 Node 重疊時，拖 Node 會一起帶動牆腳線；
    不在 Node 上的端點可以單獨拖曳。側欄可「牆腳線設為最下方的邊」「對調端點」、切換所屬前景圖層。
  - L 型轉角請拆成兩段，每段一條直線；片段之間不要互相重疊。
  - 片段可像其他多邊形一樣移動、縮放（牆腳線一起動）、編輯 Node、復原／重做；
    移除前景圖層時切自它的片段一起移除。資料存在場景 JSON 的 `occluders`，沒有片段的場景不多出欄位。

- NavMesh polygon drawing.
- Polygon, rectangle, and circle collision drawing.
- Selection, whole-shape movement, vertex/radius editing, scaling, deletion,
  undo, and redo.
- NavMesh, collision, interaction, and movement-guide entries in the right-side
  layer list can be renamed in place by double-clicking. Enter or leaving the
  field saves the name, Escape cancels, and the label is stored in scene JSON.
- Closed NavMesh and collision polygons support adding and removing nodes.
  Select a node and press Delete (or use the sidebar/context menu) to remove
  it; right-click near a selected polygon edge to insert a node at that point.
  Polygons always retain at least three nodes and close automatically.
- View zoom, fit, pan, rulers, grid visibility, grid spacing, and snapping.
- Four map-page arrows around the canvas navigate to pages whose `worldLayout`
  bounds touch the current map on the top, right, bottom, or left. A
  bright-white arrow means that page exists. A dark-gray arrow remains
  clickable and opens a confirmation before creating a new adjacent page from
  a selected image. Switching pages keeps every page in its own image and
  `.scene.json`; unsaved changes are handled before leaving the current page.
- The editable `sceneId` field is the map ID used by page navigation and future
  runtime transitions. The image filename and map ID do not need to match.
- Player spawn position and eight-direction facing.
- `Entry Point` 工具可在 NavMesh 內建立複數地圖進入落點。每個落點都有
  可修改的 Point ID、名稱、座標與八方向面向，不會取代單一的預設出生點。
- `出入口多邊形` 工具可圈出地圖切換觸發範圍，並在右側設定目標地圖 ID、
  目標 Entry Point ID、自動／手動／選項啟動、無縫／黑幕轉場、尋路／瞬移，
  以及鏡頭跟隨角色／地圖 Root。儲存時會驗證目標地圖與 Entry Point 存在。
- `傳送點`工具可在 NavMesh 內建立具唯一 Point ID 的傳送位置，並設定
  N／NE／E／SE／S／SW／W／NW 面向。傳送點會寫入場景 JSON 的
  `teleportPoints`，供任務啟動、完成、Stage、OBJ 與互動完成流程引用。
  選取傳送 Point 後，右側可決定是否使用黑幕，並分別設定 Fade IN 秒數
  與全黑停留秒數；Fade OUT 會沿用 Fade IN 秒數。角色會在全黑時傳送。
  互動區可在「互動需求與完成效果 → 完成效果」選擇完成後傳送 Point
  與延遲秒數，適合連接彼此不相通的 NavMesh 區域。
- Multiple interaction Points per interaction polygon. Right-click inside a
  selected interaction polygon to add another Point and choose its facing.
  With the Select tool, left-click and drag a yellow interaction Point to move
  it directly; it remains constrained to its parent interaction polygon.
- NPC 是獨立圖層（圖層清單顯示為 `[NPC/角色/方向]`），不附屬任何互動區：
  - 新增：在可走區域按右鍵「在此新增 NPC ▸ 角色 ▸ 面向」；或在互動區右鍵
    「NPC ▸ 在此新增 NPC 並設為對話對象」（也可用「角色與方向預覽…」挑選）。
  - 對話對象：互動區右鍵「NPC ▸ 對話對象」或右側「NPC 對話對象」下拉選單指定。
    多段對話可以共用同一個 NPC（例如歐文的三段對話），畫面上只會有一個角色。
    選取互動區時，畫面會以虛線連到它的對話對象。
  - 選取工具下直接拖曳角色移動；青色右上角把手等比縮放，腳底位置固定。
    移動或縮放互動區不會帶動 NPC。雙擊角色可修改角色、方向與大小（10–500%）。
  - 角色右鍵選單：編輯、變更面向、出場條件、對話時轉向主角、待機呼吸、移除 NPC、
    選取引用此 NPC 的對話；角色蓋住互動區時可用「開啟下方互動區選單」編輯提示點等。
  - 右側 NPC 設定區：精確大小、編輯 NPC…、出場條件…（沿用任務階段／目標條件視窗；
    沒有設定＝一直在場，關閉或移除條件成立時離場）、清除條件、兩個表現選項，
    以及引用此 NPC 的對話清單。
  - Delete 只移除 NPC，並清除所有引用它的對話對象設定；復原會一起還原。
  - 舊格式（互動區內嵌 `npc`）讀檔時自動轉成 `npc-<互動區ID>`，存檔後改用新格式。
  - NPC 不建立碰撞區或互動 Point。
- NPC 圖片、腳底錨點、身體範圍與雙腳接地點讀取 `../public/characters/npc-catalog.json`
  （`node scripts/build-npc-catalog.mjs` 產生；新增角色見 `docs/scene-format.md` 的 `npcs`）。
  100% 與主角同方向的可見身高一致。場景保存 `npcs` 清單與互動區的 `npcId`，
  不複製角色圖片到 maps 目錄；沒有 NPC 的場景不會多出任何欄位。
- One optional interaction hint Point per interaction polygon. Right-click
  inside the selected polygon to add or move the translucent white in-game
  prompt dot, or remove it from the same context menu.
- Interaction polygons support five behavior types: dialogue, operation,
  gather, move, and general interaction. The right-side interaction settings
  can define independent preconditions for stamina, hunger, thirst, and spirit:
  unrestricted, at least a value, or below a value. Completion effects support
  stamina, hunger, thirst, and spirit changes from -100 to +100 plus elapsed
  game time in hours. Dialogue always finishes before these effects and usage
  counts are applied. For example, sleep can require stamina below 75, advance
  eight game hours, and then restore 75 stamina.
  Daily interaction limits can be unlimited or 1-10 uses and reset at 06:00.
  Operation defaults to `-5/-3/-3/0`; gather defaults to `-4/-2/-2/-1`
  with three daily uses; general interaction defaults to `-1/-1/-1/0`.
- The dialogue script editor supports Shift-click multi-selection and weighted
  random groups in all three dialogue tabs. Selected non-contiguous lines are
  pulled together beneath the first selected line; each grouped line has a
  weight from 1-999 (default 1), and only one line is chosen from that group
  whenever the dialogue starts. Groups can also be dissolved back into normal
  lines without deleting their text.
- 對話腳本編輯器的每一句（四個對話頁，以及「對話選項」頁的回應台詞）都可勾選「鏡頭拉近」並設定
  百分比：預設 20%，50＝更特寫，-20＝拍得更廣，範圍 -50～150；沒勾＝標準鏡頭。換句時以 0.5 秒
  轉過去，對話結束後回到標準。寫入台詞的 `cameraZoomPercent`，2D、3D 版共用。
- The `可互動時的對話` tab provides `成功時不播放腳本／直接結算` beside
  the character-delay setting. When enabled, a successful interaction skips the
  opening dialogue and immediately performs its effects, rewards, usage count,
  quest event, and teleport flow. Failure and post-completion dialogue remain
  independent, and the stored success lines are kept for later reuse.
- The requirement editor can require registered items, a chapter number, or an
  active `QUEST_...` quest. Quest choices are loaded from
  `public/quests/quest-data.json`; the interaction is enabled only while that
  quest is accepted and currently active.
- Each interaction requirement row has an independent purpose: `提示＋互動`
  checks the condition both before showing the prompt and again when the player
  attempts the interaction; `僅提示` only gates prompt visibility; `僅互動`
  lets the prompt appear without that condition but blocks success and uses the
  failure dialogue until it becomes true. Existing scene data without a purpose
  keeps the original `提示＋互動` behavior. The legacy global option for showing
  an unmet interaction remains available as an explicit visibility override.
- 互動多邊形的「互動設定」可勾選「在小地圖標記」。標記位置直接使用
  互動提示點，並沿用提示點的啟用、任務條件與使用次數可見狀態；沒有
  互動提示點時不會產生小地圖標記。
- Story Trigger polygons reuse the same requirements and completion-effects
  editor. Their automatic entry trigger can be gated by survival meters,
  inventory items, chapter, active quest, quest stage, and daily/one-time use.
  After the story dialogue completes, the same configuration can change
  survival meters, advance game time, grant inventory or world items, and
  record the configured usage limit. Entry is checked exactly once. While the
  player remains inside an ineligible zone there is no polling; inventory,
  survival, chapter, quest-stage, or usage state changes request one contact
  recheck, and the story starts if that single check finds the player inside.
- `完成效果` can either advance a fixed number of hours or jump directly to a
  configured clock time after 0-30 days. A direct jump takes priority while it
  is enabled, but the fixed-hour value is preserved for later reuse. For
  example, 18:00 with `1 天後 06:00` advances the game clock by 12 hours.
- 劇情觸發區主設定提供 `觸發延遲（秒）`，預設為 0；「需求與完成效果」
  視窗可設定指定任務必須處於已完成、進行中、可啟動等狀態，並在
  `任務啟動` 頁籤複選對話完整結束後要提出啟動的任務。這一階段僅建立
  可儲存的場景資料與編輯介面，實際延遲及任務派發流程由遊戲端接線。
- 任務階段需求同樣從 `quest-data.json` 讀取 Quest 與 Stage，可設定
  `CurrentStageOnly`（僅指定階段）、`UnlockFromStage`（到達後持續啟用）
  或 `UnlockUntilCondition`（到達後啟用，直到另一個任務階段成立）。啟用端
  與關閉端都能再選填該 Stage 內的 OBJ，並指定在 OBJ 已啟用／顯示後，
  或完成／核取後才讓條件成立；OBJ 留空時維持原本只判斷 Stage 的行為。
  `UnlockUntilCondition` 也可先不指定關閉 Quest／Stage，此時等同啟用後
  持續有效；日後補齊關閉條件即可開始依該條件停用。
- 任務階段條件有獨立的「啟用」、「關閉」、「移除」三組設定。
  第三組填入「移除 Quest／Stage」，OBJ 與其狀態可選填；留空代表不移除。
  例如 Stage 01 啟用、Stage 02 關閉（可依既有設定播放不可互動對話）、Stage 03
  才完全移除。移除可指定不同任務，不受啟用模式或關閉條件限制。
  移除條件成立後，提示、小地圖標記及互動資格消失，也不播放失敗對話。
  此設定優先於用途範圍與「需求不符仍可嘗試」，依任務進度在讀檔後維持；
  不會刪除 Quest／OBJ 紀錄或場景原始資料。舊版「關閉即移除」會載入成同值的
  獨立移除條件，之後可自行更改移除階段，不影響關閉條件。
- ItemPoint 圖層提供「Spawn 需求設定…」：未設定時照原有規則從一開始
  生成；可設定 `CurrentStageOnly`（只在指定階段生成）或
  `UnlockFromStage`（到達指定階段後持續允許生成）。任務階段資格會先於
  唯一一次、每日 06:00、進入地圖等既有生成週期判斷。
- Each interaction polygon can reward multiple different registered items after
  a successful complete interaction. Every reward row independently selects the
  item, quantity (1-99), and whether it is placed directly in the backpack or
  spawned nearby in the scene as a persistent pickup stack. These rows now live
  in the `完成效果` tab. Dialogue, requirements, and daily-use limits are
  resolved before all rewards are issued together.
- Overlap-safe selection. Right-click an overlapping area and choose a named
  shape from `選取重疊圖形`, or hold `Alt` and left-click repeatedly to cycle
  through interaction, collision, NavMesh, and movement-guide layers.
  Right-click near an existing Point to change or delete that Point. At runtime,
  the Point nearest to the player is chosen once when interaction begins.
- Lightweight `Audio 音效` manager window for event labels, trigger notes,
  original/runtime MP3 paths, volume, delay, and Loop. Saving rewrites only the
  marked configuration block in `app/audio-event-manager.ts`; the previous file
  is backed up to
  `../AudioEventManager/runtime/audio-event-manager.ts.bak`. The same shared
  window can also run independently from
  `../AudioEventManager/AudioEventManager.exe`. Original asset paths are
  optional, and the button beside the game MP3 paths previews the first file.
- Export of the image and `<image-name>.scene.json` to `public/maps`.

Polygon drawing is completed with double-click, right-click, or Enter. Escape
cancels the shape being drawn. The mouse wheel zooms; middle mouse or Space-drag
pans the view.

`worldLayout` now places map pages in the editor's seamless world grid.
`entryPoints` and `connections` now store editor-authored map landing points
and entrance/exit polygons. Runtime scene loading, camera movement, and actual
player transfer intentionally remain outside this editor-only version.

Build and publish from the repository root:

NPC verification can run from an isolated build under `output/`; it exercises
all 32 shared character images, selector directions, actual canvas pointer drag
and resize, parent transforms, NPC-only deletion, Undo/Redo, JSON save/reload,
and the real MainForm sidebar. Results and native UI screenshots are written to
`output/mapeditor-npc/verification/`, without modifying scene files:

```powershell
$npcBuildRoot = Join-Path (Get-Location) 'output/mapeditor-npc'
dotnet build MapEditor/MapEditor.csproj -p:BaseOutputPath="$npcBuildRoot/build/" -p:BaseIntermediateOutputPath="$npcBuildRoot/obj/" -p:MSBuildProjectExtensionsPath="$npcBuildRoot/obj/"
& "$npcBuildRoot/build/Debug/net6.0-windows/MapEditor.exe" --npc-self-test (Get-Location).Path
```

```powershell
dotnet build MapEditor\MapEditor.csproj -c Release
dotnet publish MapEditor\MapEditor.csproj -c Release -r win-x64 --self-contained false -o MapEditor\publish
Copy-Item MapEditor\publish\MapEditor.exe MapEditor\MapEditor.exe -Force
```
