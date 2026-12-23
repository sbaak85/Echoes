# 2026-12-20 Holt Blender 骨架與動作交接摘要

Codex 額度用完期間（至 12/23 10:20），Holt 的 Blender 骨架與動作由 Claude 接手製作。本文件交給 Codex 做整體檢視。本次沒有修改任何瀏覽器 UI，所以不涉及[專案 UI 規範](../../.codex/skills/browser-ui-focus-visuals/SKILL.md)。

> 12/21 更新：總檔改為 v83。v68～v83 由 Codex 與 Claude 交替製作，演進見第 2 節，新增動作見第 4 節。

## 1. 要檢視的檔案

- **總檔**：[characters-3d/holt-blender/Holt-v83-straps.blend](../../characters-3d/holt-blender/Holt-v83-straps.blend)（約 59 MB）。模型、骨架、所有動作都在這一個檔裡。
  - 網格 431361 個頂點、557769 個面，骨架 120 根骨，共 26 個動作。
  - 之後的動作與模型修改請從 v83 接續，不要再從 v67 或更早的版本開始，以免遺失領口、袖山與肩帶的修正。
  - 開檔時骨架掛的是預覽用動作 `Preview_Gaits_v78`（272 幀，串接各步態與銜接），不是遊戲用動作。
- **開啟工具**：Blender 5.3.1 portable，路徑 `I:\Blender\blender-5.3.1-windows-x64\blender.exe`。
- **建置腳本**：[characters-3d/holt-blender/scripts/](../../characters-3d/holt-blender/scripts/)，從 v60 起每個動作與骨架修改都有對應的 `.py`。
  - v8 到 v59 的早期腳本只放在 Claude 工作階段的暫存資料夾，沒有收進專案。
  - 執行方式：`blender.exe -b --factory-startup --python <script>.py`。
  - 腳本的輸入、輸出檔名寫在開頭的 `INF`／`OUTF`，多數可用環境變數覆寫。
- **預覽影片與 GIF**：`output/characters-3d/holt/blender-check/`，例如 `holt_v64_use_v5.mp4`、`holt_v64_idle_use_v2.mp4`、`holt_v64_hand_stretch.mp4`、`holt_v64_thumb_oppose.mp4`。
- **Git 狀態**：`characters-3d/holt-blender/` 與 `characters-3d/holt/` 目前都**未追蹤、未提交**，從 GitHub 看不到。
- **Codex 原檔未動**：`output/characters-3d/holt/Holt.glb` 沒有被修改。
  - Blender 版是從它匯入後重做蒙皮、骨架與動作，起點是 `holt_v8.py`。
  - 目前**還沒有匯出新的 GLB**，Holt.html 預覽看不到這些動作。

## 2. 版本保留規則

- 每次修改都另存新檔名，舊版全部保留，不覆蓋。
- `Holt-v60.blend`（一般步行）與 `Holt-v60-fast6.blend`（6 km/h 快走）是使用者指定一定要保留的版本。
- `Holt-v64-*` 系列換上了大頭靴，並修掉靴子上的白色金屬片，網格修改來自 `boot_toe.py` 與 `fix_boot_plates.py`。
- 總檔演進：
  1. `all`
  2. `all-v2`：步態銜接改為一個步態週期
  3. `all-v3`：Use 預設改為 v5
  4. `all-v4`：加入 Idle↔Use 銜接
  5. `all-v5`：左右手錯開，是 Claude 動作工作的最後一版
- Codex 接著以 all-v5 為底修整頭髮與臉部（腳本 `holt_v65_hair_v1.py`、`holt_v66_profile_v1.py`、`holt_v67_hair_v2.py`）：
  1. `Holt-v65-hair-v1`：重新梳理 Hair／Ash 髮片
  2. `Holt-v66-profile-v1`：修臉部側面輪廓，臉部頂點最多移動約 6 mm
  3. `Holt-v67-hair-v2`：再修瀏海與頭頂
- Claude 於 12/20 比對過 v67 和 all-v5：
  - 頂點數、面數、材質、形態鍵、蒙皮權重與 15 個動作都相同，頭髮仍全部綁在 `Head` 骨。
  - 在待機、操作抬頭、慢跑三個姿勢中，頭髮都正常跟隨頭部。
  - 目視仍可再留意兩點：後腦髮尾的水平邊偏厚，略像碗型；頭頂斜上方看得到幾根翹起的髮絲。
  - 數值上，落在頭皮表面以下的頭髮頂點從約 2600 增為約 4000。三個姿勢的數字都相同，畫面上也未見破綻。
  - 檢查圖：`output/characters-3d/holt/blender-check/headchk/head_sheet.png`。
- 12/20 晚到 12/21，Codex 以 v67 為底繼續修改（腳本皆為 `scripts/holt_v68_*.py`～`holt_v83_straps.py`，與檔名同號）：
  1. `v68`～`v72`：新步行 `Walk2`，並新增軀幹疊加控制骨 `CTRL_Abdomen`、`CTRL_Ribcage`
  2. `v73`～`v74`：新快走 `Fast6_v2`、`Fast6_v3`
  3. `v75`：新小跑 `Jog8_v2`
  4. `v76`～`v77`：胸口扣帶重新貼合，加入下擺修正形態鍵 `HemFix.R/L`（由腿部位置驅動）
  5. `v78`：新步態之間的銜接動作，以及預覽動作 `Preview_Gaits_v78`
  6. `v79`：新做合身的領口內襯、羅紋圓領、包邊與縫線，原本領口的舊布層收到下面
  7. `v80`：把領口併入 `Holt_mesh`，加頂點群組 `Collar_v79`（只作標記，不是骨頭）
- 12/21 接著修領口與肩膀：
  1. `v81-neck-shoulder`（Claude，`holt_v81_neck_shoulder.py`）：
     - 低頭時喉嚨陷入羅紋領：依各動作實測的最大陷入深度再加 1 mm，把羅紋領往外放寬，最多 3.6 mm，權重不改。
     - 改用皮膚權重帶動羅紋領的做法試過，會讓疊合的布層錯開、露出包邊，所以沒有採用。
     - 背包肩帶下緣的袖山皺摺與裂縫：抹平袖山，把背片與 T 恤壓到袖片下方。
  2. `v82-shoulders`（Codex）：
     - 用程式重建左右袖山，頂端改為整齊的方格，沒有收攏的極點。
     - 新頂點只綁 `Left/RightShoulder` 與 `Left/RightArm`，並各自帶 `ShoulderFix` 修正量。
     - 背面腋下加一塊內凹的內襯。頂點數變為 431361。
  3. `v83-straps`（Codex，**目前最新版**）：
     - 重整左右背包肩帶墊，最多移動約 37 mm，靠脖子那段讓開領口。
     - 每段肩帶的權重改為一致，中段完全跟隨 `Chest`。
     - 肩帶上的小燈重新貼齊墊面。
- Claude 於 12/21 檢查過 v83：
  - 動作、骨架、驅動器與形態鍵名稱和 v81 相同，只有袖山、內襯與背包材質的頂點改變。
  - 25 個動作、175 個姿勢中，羅紋領陷入脖子為 0。
  - 肩帶墊與袖子交錯的三角面比 v81 少一半，肩帶墊碰到領口為 0。
  - 五個姿勢的肩後特寫中，沒有裂縫或破面，v81 殘留的袖山小摺線與左肩灰色區塊也已消失。
  - 檢查圖：`output/characters-3d/holt/blender-check/collarchk/crack/sheet_81_83.png`。Codex 的對照圖在 `output/holt-idle-v67/Holt-v82/`、`Holt-v83/`。

## 3. 骨架結構重點

- **手臂 IK**
  - MCH_UpperArm／LowerArm 以 IK 骨控制，chain 2，目標為 `IK_Hand.L/R`，pole 為 `IK_Elbow.L/R`；`IK_Elbow` 的父骨是 Chest。
  - 變形用的 Arm／ForeArm 骨以 COPY_TRANSFORMS 跟隨 MCH 骨。
- **手部旋轉（容易出錯）**
  - RightHand／LeftHand 的 `HandIK` 約束是在 LOCAL 空間複製 `IK_Hand` 的旋轉。
  - 因此 `IK_Hand` 的旋轉只能放手腕相對前臂的彎折與扭轉，不能放手臂的整體方向，否則旋轉會被套用兩次，手腕會反折。
- **前臂扭轉骨**（`add_forearm_twist.py`）
  - 新增 `LeftForeArmTwist`／`RightForeArmTwist`，從手肘延伸到手腕，父骨為 ForeArm，負責變形。
  - 前臂蒙皮權重沿手肘到手腕漸變分配，手的旋前、旋後主要由這兩根骨負責，避免手腕出現糖果紙般的扭絞。
- **手指**
  - 原有的 `Grip.L/R` 以 TRANSFORM 約束控制整體握拳：Grip X 為 −20° 時手指伸直，70° 時握緊。
  - Use 等動作中 Grip 設在 −20°，改由各指骨個別打 key。
- **手指張開**（`add_finger_fan.py`）
  - 新增 `Fan.L/R`，每根指骨加兩個 TRANSFORM 約束：
    - `FanExtend`：Fan X 在 −30..0 之間時，手指反向伸展。
    - `FanSpread`：Fan Z 在 0..30 之間時，各指的第一節左右張開，以中指為中心。
- **拇指對掌**（`add_thumb_oppose.py`）
  - 新增 `Oppose.L/R`，Oppose X 的 0～100 分四段，依序讓拇指尖對到食指、中指、無名指、小指的指腹。
  - 每段由數值最佳化求出拇指三節的旋轉量。
  - 以網格檢查，指腹最近距離為 0.1～0.7 mm。
- **其他動作的靜止 key**：新增的骨（IK_Elbow、扭轉骨、30 根指骨、Fan、Oppose）在每個動作都打了靜止 key，切換動作時不會殘留上一個動作的值。

## 4. 動作清單（24 fps）

| 動作 | 幀數 | 說明 | 腳本 |
|---|---|---|---|
| `Walk` | 25 | 4.8 km/h 步行 | `holt_v62_walk.py` 系列 + `walk_env.sh` |
| `Fast6` | 21 | 6 km/h 快走 | `holt_v62f_walk.py` + `fast6_env.sh` |
| `Jog8` | 17 | 8 km/h 小跑，手腕主動出力，加大重疊量 | `holt_v60_jog8_v4_walk.py` + `jog8_env.sh` |
| `Walk_to_Fast6`、`Fast6_to_Jog8`、`Jog8_to_Fast6`、`Fast6_to_Walk` | 24／20／20／24 | 一個步態週期的相位對齊銜接，腿部另做防膝蓋彈直修正（`fix_legs`） | `holt_gait_transitions.py`（`CYC=1`） |
| `Idle_a` | 168 | 7 秒待機，手臂放鬆，偶爾微抬手掌、低頭看一下再放下 | `holt_idle_ab.py` |
| `Idle_b` | 168 | 7 秒待機，不抬手，與 Idle_a 首尾無縫相接 | `holt_idle_ab.py` |
| `Use` | 144 | 預設操作動作 v5：雙手舉起操作面板但不像打電腦，手指依操作彈性收放 | `holt_use_v5.py` |
| `Idle_to_Use` | 17 | 0.67 秒，右手先抬、左手晚約 3 幀，右腳小踏一步 | `holt_idle_use_transitions_v2.py` |
| `Use_to_Idle` | 15 | 0.58 秒，左手先放、右手晚約 3 幀，右腳退回 | `holt_idle_use_transitions_v2.py` |
| `HandStretch` | 132 | 手部示範：握拳、張開、手指由小指到食指依序捲動 | `holt_hand_stretch.py` |
| `ThumbOppose` | 144 | 拇指依序對掌食指、中指、無名指、小指再回來的示範 | `holt_thumb_oppose.py` |
| `Idle` | 0–86 | 較舊的待機，掛在骨架 NLA 軌上，不屬於本輪成果 | — |
| `Walk2` | 25 | Codex 新版步行，使用軀幹控制骨 | `holt_v68`～`v72_walk2.py` |
| `Fast6_v2`、`Fast6_v3` | 21 | Codex 新版 6 km/h 快走，v3 為最新 | `holt_v73_fast6_v2.py`、`holt_v74_fast6_v3.py` |
| `Jog8_v2` | 17 | Codex 新版 8 km/h 小跑 | `holt_v75_jog8_v2.py` |
| `Idle_b_to_Walk2`、`Walk2_to_Idle_b` | 21／21 | 待機起步與停下 | `holt_v78_transitions.py` |
| `Walk2_to_Fast6_v3`、`Fast6_v3_to_Walk2`、`Fast6_v3_to_Jog8_v2`、`Jog8_v2_to_Fast6_v3` | 24／24／20／20 | 新步態之間的銜接 | `holt_v78_transitions.py` |
| `Preview_Gaits_v78` | 272 | 預覽用，把新步態與銜接串成一段，不供遊戲使用 | `holt_v78_transitions.py` |

- **遊戲中待機的建議播法**：以 `Idle_b` 循環，每 2～4 輪隨機插入一次 `Idle_a`。
- **銜接動作的幀規則**：第 1 幀等於來源動作的循環起點姿勢，最後一幀等於目標動作的第 1 幀。播完銜接後，從目標動作的第 2 幀接著播，避免重複一幀。
- **Idle↔Use 銜接的接點**：兩端都接 `Idle_b` 的循環起點；Use 那端接的是 Use 的循環起點姿勢。
- **v78 銜接動作的接點**：不一定從循環起點進出，而是記在動作的自訂屬性 `from_action`／`from_frame`／`to_action`／`to_frame`／`duration_frames`。例如 `Idle_b_to_Walk2` 接到 `Walk2` 的第 10 幀，其他步態銜接多半從第 4 幀進出。
- 舊版 `Walk`、`Fast6`、`Jog8` 及其銜接仍保留在檔內，和新版 `Walk2`、`Fast6_v3`、`Jog8_v2` 並存。

## 5. Use v5 手型設計

- 五種手型定義在 `holt_use_v5.py` 開頭的 `SH` 表：放鬆、雙指（食指與中指伸出）、單指點、握持、張開。
- 手型切換用帶約 10% 回彈的 spring 曲線，不是線性內插。
- 拇指只用少量對掌（6～12°）與張開配合，避免變形。
- 右手的時間軸：
  - 0.15～1.95 秒：雙指滑動。
  - 2.6～4.35 秒：握住旋鈕轉動。
  - 約 4.85～5.4 秒：食指輕點兩下。
- 左手的時間軸：
  - 0.7～1.25 秒：中指與無名指小動作。
  - 1.6～2.75 秒：單指按壓。
  - 4.35～5.0 秒：伸手時手掌張開。
  - 5.0～5.35 秒：點一下。
- 手臂的主要參數：U0 25、E0 62、AB 6、IR −20、PRON −55（負值表示掌心朝下）、WF 12。

## 6. 已驗證項目

- 所有動作的手部 IK 誤差為 0.0 mm，Use 系列膝蓋角度在 13～16° 之間，沒有膝蓋鎖死或彈直。
- Use v2 之後的手腕特寫中，沒有反折或扭絞；v5 的特寫中，手型依設計變化，拇指不變形。
- 步態銜接經 `fix_legs` 修正後，不再出現踢直瞬間的硬質抖動。
- Idle 與 Use 的右腳位置相差 2.3 cm，所以銜接改為抬腳約 1.2 cm 的小踏步，不讓腳在地上滑動。
- 新增骨在其他動作中都維持靜止，步行、待機等原有動作的變形不受影響。

## 7. 請 Codex 特別檢視

1. **權重**：前臂扭轉骨的權重漸變，以及手腕在大角度旋前時的變形。
2. **約束**：Fan／Oppose 疊加在 Grip 之上的設計，是否適合匯出到遊戲（glTF 不會保留約束，匯出前需要烘焙成 key）。
3. **銜接規則**：各銜接動作的頭尾幀規則，是否符合遊戲端的動畫狀態機。
4. **舊版 `Idle`**：是否保留或移除 NLA 軌上的舊版 `Idle`。
5. **匯出 GLB**：決定匯出方式，包括是否烘焙約束、是否把手部示範動作排除在遊戲版之外。
6. **新舊步態取捨**：遊戲要用舊版 `Walk`／`Fast6`／`Jog8` 還是新版 `Walk2`／`Fast6_v3`／`Jog8_v2`，以及匯出時是否排除另一組與 `Preview_Gaits_v78`。
7. **袖山權重**：v82 重建的袖山只綁肩膀與上臂骨，雙手大幅高舉或往後伸的姿勢，可再確認袖山與背片的接縫。

## 8. 尚未進行

- 匯出含全部動作的 GLB，並接回 Holt.html 預覽或遊戲。
- 遊戲用減面、臉部表情與口型。
- 其他動作的銜接，例如從步行停下進入操作。待機與 `Walk2` 之間的起步、停下已由 v78 補上。
