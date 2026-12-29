# Echoes scene format v1

Each scene is stored as `public/maps/<scene-id>.scene.json`. The browser game
and `MapEditor/MapEditor.exe` read the same file so NavMesh, collision debug overlays,
spawn position, and runtime movement cannot drift apart.

Version 1 fields:

- `image` and `world`: source image name and world dimensions.
- `foregroundLayers`: optional ordered array of image overlays (last entry drawn
  foremost). Each has `id`, `label`, `file`, world-space `x`/`y`, uniform `scale`
  (default 1, applied to the overlay's native pixel dimensions), `opacity` (0–1),
  and `visible`. Files are relative to the scene JSON and are copied alongside it
  on save/export. Missing array means no overlays. MapEditor draws these above
  the background and below editing markers; the global preview visibility toggle
  is not persisted. In the game, overlays draw above every character, except the
  parts cut out by `occluders` (below).
- `occluders`: optional wall occluder pieces cut from a foreground overlay
  (omitted when a scene has none). Each has `id`, `label`, `layerId` (an existing
  `foregroundLayers` id), a world-space `points` polygon (at least 3 points) and a
  wall-foot line `baselineStart` → `baselineEnd` (scene pixels, two distinct points).
  - The game draws the overlay everywhere except inside the pieces; each piece is
    drawn separately, clipped to its polygon, and sorted together with the player
    and NPCs.
  - Rule: extend the wall-foot line infinitely and compare at the character's foot
    x. A foot below the line (south, screen-down) is in front of the wall, so the
    character draws over the piece. A foot above the line is behind the wall, so
    the piece covers the character. Only pieces whose polygon overlaps the
    character's on-screen bounds constrain the order (topological sort; without
    pieces the order is plain foot-Y sorting).
  - Keep pieces from overlapping each other and split L-shaped corners into two
    pieces with one straight foot line each. Removing a foreground layer in
    MapEditor also removes its pieces.
- `grid`: editor grid size, visibility, and snapping preference.
- `playerSpawn`: player foot position and one of the eight directions.
- `entryPoints`: named, reusable map-entry landing points. Each record stores
  `id`, `label`, `x`, `y`, and eight-direction `facing`; Entry Points must remain
  inside NavMesh and are separate from the one default `playerSpawn`.
- `navMesh`: one or more walkable polygons.
- `collisions`: polygon, rectangle, or circle blocking shapes.
- `interactables`: bright-yellow, non-blocking interaction polygons. Each
  record stores polygon `points`, interaction `type`, prompt `verb`, optional
  `interactionPoints` (one or more `x`, `y`, eight-direction `facing` records),
  optional `interactionHintPoint` (`x`, `y`) for the in-world translucent white
  prompt dot, and a dialogue script. When more than one interaction Point exists,
  the runtime chooses
  the point nearest to the player once when the interaction is triggered, then
  keeps that point for pathfinding, arrival, and facing. The legacy singular
  `interactionPoint` field is still accepted when older scenes are loaded.
  Optional `npcId` names the interaction's talk target from the scene's `npcs`
  list (below). Several dialogues may share one NPC (e.g. Owen's three
  conversations). While that NPC is off stage, the interaction is unavailable.
  Clicking or tapping the NPC's visible body also targets the bound dialogue that
  is currently active.
  `dialogue.characterDelaySeconds` controls the left-to-right typing
  rate and defaults to `0.02`. `dialogue.speakers` stores the selectable speaker
  list (default `Sbaak`, `Echo`). A blank speaker on any line after the first
  inherits the previous line's speaker. Dialogue lines keep their speaker and
  text as one utterance even when the runtime divides a long line into display
  pages. The interaction hint dot gently breathes while idle, grows and floats
  when the player can interact, fades out over `0.1` seconds while its dialogue
  is active, and fades back in over `0.1` seconds when the dialogue closes.
- `npcs`: optional independent scene characters (omitted when a scene has none).
  Example:
  `{ "id": "npc-owen", "label": "歐文", "characterId": "owen", "facing": "NE", "scale": 1, "facePlayer": true, "breathing": true, "presence": { ...questStage requirement... }, "x": 1357, "y": 1546 }`.
  - `x`/`y` are the world-space foot position; the NPC does not move with any
    interaction. `facing` is one of `N`, `NE`, `E`, `SE`, `S`, `SW`, `W`, `NW`;
    `scale` is positive (the editor authors 10–500%).
  - `appearanceAction` optionally selects a clip from the character catalog.
    Set it in MapEditor under 「編輯 NPC…」→「出場動作」. Echo offers
    `rummage` (探頭翻找) and `look-turn` (回望), each 52 frames at 26 fps.
    The clip plays once on appearance, starting in its authored direction.
    The NPC faces the ending direction after playback and then follows its
    route if configured. A saved route that already departed takes precedence.
    `appearanceActionLoop: true` (「編輯 NPC…」→「循環播放」) repeats the clip as
    an idle loop until the route departs or a story-trigger cutscene queues
    another action; the loop always finishes its current cycle first.
  - For a character with walking sprites (currently `echo`), an optional
    `walkPath` scripts a one-time story walk, for example
    `{ "pace": 1, "start": { ...questStage requirement... }, "points": [{ "x": 430, "y": 510, "waitSeconds": 0.5, "facing": "NW" }, { "x": 500, "y": 580 }] }`.
    - Author it in MapEditor: select the NPC, then 「鋪設節點」 (sidebar) or the
      NPC right-click menu; click the map to append nodes, right-click/Enter/Esc
      to finish. Drag nodes to move them; right-click a node for wait seconds,
      stop facing, insert and delete; `Delete` removes the selected node.
      Nodes outside the NavMesh or inside a collision are drawn red; a dashed
      segment crosses a collision (the game routes around it).
    - Nodes are waypoints, not the literal route: between consecutive nodes the
      game runs the same NavMesh/collision A* as the player (other NPC blockers
      excluded), using the NPC's blocker radius. Unreachable legs fall back to a
      straight line.
    - `pace` (0.25–4, default 1) scales the walk. At 1 the speed is derived from
      the walk sprite's measured planted-foot stride × the NPC's on-screen scale
      × the walk fps, so feet do not slide (Echo at 100% ≈ 24 scene px/s). Higher
      pace speeds up movement and the walk cycle together. `stride` (0.5–3,
      default 1) multiplies only the distance covered per step: movement
      speed scales by it while the walk cycle keeps the pace rate, so values
      above 1 make the feet slide slightly. Both multiply the character-level
      walk tuning in `app/npc-walk-config.ts` (`animationRate` = walk-cycle
      playback multiplier, `moveRate` = movement multiplier; equal values keep
      the feet planted). That tuning is adjusted live in-game under
      選項 → 進階 → 迴聲走路動態 (which also offers 重播走位 to clear this
      scene's walk flags) and saved with 「寫入專案」. Legacy `speed`
      (scene px/s, fixed) is still read and overrides pace; MapEditor drops it
      when a pace is applied.
    - `start` is optional (same `questStage` shape as `presence`). Without it the
      walk starts as soon as the NPC is present; with it, when the activation
      Stage/OBJ is reached. `startByCutscene: true` (sidebar 「由劇情演出出發」)
      ignores `start` and waits for a story-trigger cutscene's `npcWalk` step. The walk is paused while the scene is transitioning,
      a dialogue/UI is open, or the player stands in the way; the NPC turns in
      place before setting off if its idle facing is more than 45° away.
    - Once started, the story flag `npc-walk:<sceneId>:<npcId>` is saved; on later
      loads the NPC is placed at the end of its path, facing its final direction.
    - `waitSeconds` (default 0) idles at the node. `facing` (optional) turns the
      NPC to that direction at the node; otherwise it keeps the last walking
      direction.
    - `speedMultiplier` (optional, 1–2) speeds up the walk from that node
      onward, like the player's Shift/LT boost: walk cycle and movement scale
      together, so the feet stay planted. It applies to every following leg
      until another node sets a value; `1` returns to normal speed. Setting a
      rising value on successive nodes gives a gradual speed-up. MapEditor: right-click a node →
      「從這裡開始加速」 (沿用前段速度／恢復一般速度／×1.1～×2.0／自訂…); the map
      label shows 「加速 ×1.4」 or 「恢復 ×1」. There is no run animation; this
      only plays the walk cycle faster.
    - `motion` (optional, `"walk"` / `"run"`) switches the animation set from
      that node onward, until another node sets a value (the path starts as
      `walk`). `run` plays the character's 8-direction run cycle, which needs
      catalog actions `run-n` … `run-nw` (Echo: `characters/Run/Echo_570x720/`,
      14 frames at 26 fps, registered in `npc-roster.json` with
      `"source": "run"`). Movement speed is unchanged (use `speedMultiplier` to
      speed up); the run playback rate is derived from the walk stride ×
      `NPC_RUN_STRIDE_RATIO` (6, measured from the run frames) so the tentacles
      roughly stay planted. Switching restarts the new cycle at frame 1. A
      character without run frames keeps walking. MapEditor: node right-click →
      「從這裡開始改播動作」 (沿用前段動作／走路／奔跑); the map label shows
      「改播奔跑」／「改播走路」. The run frames have no per-frame contact-shadow
      samples, so running uses the generic ground shadow.
    - `fadeOutStart` / `fadeOutEnd` (optional, `true` only) script a fade-out
      exit. The NPC starts fading when it leaves the 「FadeOut 開始」 node
      (after that node's wait) and is fully transparent on arriving at the
      「FadeOut 完畢」 node, where it leaves the stage: no drawing, interaction
      or blocker circle. Nodes after the end node are not walked and the end
      node's wait is ignored. Without a start node only the final leg fades.
      Because the walk flag is saved on departure, a faded-out NPC stays gone
      on later loads and scene visits; 重播走位 clears the flag and brings it
      back. MapEditor: node right-click → 「FadeOut 開始」／「FadeOut 完畢」
      (one of each per path, toggled), labelled 「淡出開始」／「淡出完畢·退場」,
      with sidebar warnings for a missing end node or ignored trailing nodes.
    - `fadeInStart` / `fadeInEnd` (optional, `true` only) are the mirror image:
      a path with a 「FadeIn 完畢」 node keeps the NPC invisible until the fade
      begins (also before departure), starts fading in when leaving the
      「FadeIn 開始」 node (or at departure without one), and is fully visible on
      arriving at the end node. While fully invisible the NPC is not drawn,
      cannot be talked to and has no blocker circle, but it is still present,
      so the start condition works as usual. An appearance action on such an
      NPC plays while it is invisible. Fade-in and fade-out are independent
      (one node may end the fade-in and start the fade-out); opacity is their
      product. Labels: 「淡入開始」／「淡入完畢」. MapEditor validates the field (clamps pace/wait, drops invalid
      facing, rejects non-finite coordinates) and preserves it when saving.
  - `presence` is optional. Without it the NPC is always present. With it, the
    NPC appears when the requirement's activation Stage/OBJ is reached and leaves
    when its closing (`UnlockUntilCondition`) or removal condition is reached.
    It uses the same `questStage` shape as interaction requirements and is
    independent of any dialogue's own gates.
  - `facePlayer` (default true): during a bound dialogue the NPC turns toward the
    player one 45° step at a time, then turns back to `facing`. `breathing`
    (default true): a subtle foot-anchored idle breathing scale (about ±0.3%).
  - Scene-level `npcBlockerRadius` (optional, scene pixels, shared by every NPC;
    default = the player's Collision radius, player size × 0.14 = 21.28 at size 152; `0` disables): a circle whose bottom edge sits on each NPC's
    current foot point blocks walking. It follows the NPC's runtime placement (TeleportPoint moves
    included) and disappears when the NPC is off stage, so no collision is left
    behind. MapEditor draws it as a dashed circle under NPCs and NPC TeleportPoints
    (IDs ending in `-<npc id without npc->`) and edits it in the NPC sidebar.
  - Size: 100% equals the player's visible body height for the same direction
    (`playerSize × reference.bodyRatio[facing]`), so NPCs follow the player size
    option. The renderer scales the sprite by `bodyHeight_world / sprite.bodyHeight`
    and places `anchorX/anchorY` on the foot point. Shadows reuse the player's
    ambient and per-boot contact shadows (`bootAnchors`, `bodyBounds`).
    Echo has its own four contact points indexed by the displayed PNG in
    `app/echo-contact-shadow-assets.json`. Coordinates use the full 570 × 720
    image and must be updated with any replacement art. Each sample stores
    `[x, groundY, lift, support]`, where negative support means airborne.
  - Character IDs, PNG paths, foot anchors, body bounds and boot anchors come from
    `public/characters/npc-catalog.json`, built by
    `node scripts/build-npc-catalog.mjs`. The script scans every folder under
    `public/characters/idle/` (except the player's `Transparent_570x720`) and maps
    folder names to English IDs through `public/characters/npc-roster.json`.
    To add a character: put the eight 570×720 RGBA standing PNGs (`05_S_Front.png`
    style names) in a new folder, add one roster line, and rerun the script.
  - Legacy scenes that stored `npc` inside an interaction are converted on load to
    `npc-<interactionId>` plus `npcId`, keeping the old visibility rules; MapEditor
    saves them in the new format.
  - NPCs add no collision geometry.
- `movementGuides`: non-blocking bidirectional guide polylines for diagonal
  stairs, slopes, and ladders. Each record stores editable `points`, an
  activation `width`, and `bidirectional`. While the player touches the guide
  corridor, movement input is projected onto the nearest segment and gently
  corrected toward its center line.
- `storyTriggers[].cutscene` (optional): a story-trigger cutscene timeline,
  edited in MapEditor with the story-trigger sidebar button 「演出時間軸…」 and
  run by `app/cutscene.ts`. The timeline runs first; when it ends (or is
  skipped) the trigger's own `dialogueId` plays, if set (use `dialogue` steps
  for lines in the middle of the timeline). The trigger completes (quests,
  rewards, once flag) after both.
  `{ "lockInput": true, "letterbox": true, "skippable": true, "steps": [ ... ] }`
  - `lockInput` locks player input, `letterbox` slides cinematic bars in/out,
    `skippable` allows the usual hold-to-skip (Esc / gamepad / touch). All
    default to `true`. When the timeline ends the input unlocks, the bars
    retract and the camera eases back to the player.
  - Each step is `{ "type", "delaySeconds", "wait", ...fields }`. A step starts
    `delaySeconds` after the previous step *starts*; if the previous step has
    `wait: true`, after it *finishes*. Steps without `wait` run in parallel.
  - Step types and fields:
    `wait` (`durationSeconds`) · `dialogue` (`dialogueId`) ·
    `cameraMove` (`target`: `player`/`npc`/`point`, `npcId` + `follow`,
    `pointId` = a teleport point ID or `x`/`y`, `durationSeconds`, `zoom` 1–2.5) ·
    `cameraReturn` (`durationSeconds`) · `cameraShake` (`amplitude` px,
    `durationSeconds`, `count`) · `npcAction` (`npcId`, `actionId`, `loop`,
    `interrupt`; without `interrupt` a looping clip finishes its cycle first) ·
    `npcWalk` (`npcId`; finishes when the walk ends or the NPC fades out) ·
    `npcFace` (`npcId`, `facing`) · `npcVisible` (`npcId`, `visible`,
    `durationSeconds` fade; hiding saves `npc-hidden:<sceneId>:<npcId>`) ·
    `playerFace` (`facing`) · `fadeToBlack` / `fadeFromBlack` / `flashWhite`
    (`durationSeconds`) · `letterbox` (`visible`, `durationSeconds`) ·
    `subtitle` (`text`, `durationSeconds` fade, `holdSeconds`) ·
    `audio` (`eventName`) · `bgm` (`eventId`, `clear`) ·
    `setFlag` (`flagId`, `value`) · `startQuest` (`questId`) ·
    `activateObjective` (`objectiveId`).
  - During a cutscene NPC walks and actions keep running even though input is
    locked, a dialogue is open or the screen is black; only the options menu
    pauses them. The camera stays within the map bounds.
  - Skipping applies results instead of playing them: NPC walks jump to their
    end (a fade-out walk removes the NPC), actions finish, flags/quests are
    set, camera/screen effects are dropped and dialogues are not replayed.
- `worldLayout`: world-space placement used by MapEditor map-page navigation.
  Pages whose bounds touch are exposed through the four canvas arrows. The
  editor writes a newly created page immediately beside the current page while
  preserving each page as a separate image and scene JSON.
- `connections`: editable entrance/exit polygons. Each record stores polygon
  `area`, `targetSceneId`, `targetEntryPointId`, `triggerMode`
  (`auto`/`manual`/`choice`), `transitionMode` (`seamless`/`blackout`),
  `transferMode` (`teleport`/`pathfind`), and `cameraFocus`
  (`player`/`sceneRoot`). This version authors and validates the data only;
  browser runtime scene switching is not implemented yet.

When an interactable is activated, the runtime emits the window event
`echoes:interaction` with the object id, label, interaction type, and input
source. `map_test01` includes one campfire dialogue test region with the
default single line `...`.

The runtime currently loads `map_test01.scene.json`. MapEditor can now browse
and create adjacent pages, but runtime scene switching and multi-map transition
rendering remain reserved for a later game version.

## 3D placement (`public/maps/<map>.scene3d.json`)

Optional companion of `<map>.scene.json`, written by MapEditor's 3D mode and read by
`scenes-3d/_shared/scene-layout3d.js`. The 2D game does not read it. It stores only placement, in metres on
the 3D scene's axes (`y` up); dialogue, requirements and effects stay in the scene JSON and are referenced
by `storyIds`, so the 2D and 3D versions share one copy.

- `playerSpawn`: `x`, `y`, `z`, `yaw` (degrees, 0 faces +z).
- `interactables`: `id`, `label`, `storyIds`, optional `objectId`, `polygon` (`{x,y,z}` corners), `height`,
  `points` (standing points, optional `yaw`), `lookAt`, `hint`, `arriveRadius`, `useRadius`, optional
  `useAction` and `loops`. With `objectId`, all positions are in that object's local space. Radii are always world metres.
  - `useAction: true` lets the player character play the operating animation (Use) there, `loops` rounds (default 1).
    Without it he only turns to the target. `loops` alone has no effect: older files carry an automatic `1`.
  - `minimap` (optional): the minimap marker of this placement, 3D only. `true` marks the middle of the object or
    area, `{x,y,z}` a place of its own (areas; the editor shows it as a pin to drag), `false` no marker. Without it
    the linked records' `showOnMinimap` decides. Nothing here changes the 2D minimap.
- `storyTriggers`: `id`, `label`, `storyIds`, `polygon`, `height`; entered with the character's feet.
- `connections`: `id`, `label`, `storyIds`, `polygon`, `height`, `points`, optional `hint`.
- `entryPoints` / `teleportPoints` / `itemPoints`: `id`, `label`, `storyIds`, `x`, `y`, `z`, optional `yaw`.
- `movementGuides`: `id`, `label`, `storyIds`, optional `objectId`, `line` (`{x,y,z}` points), `width` in metres.
- `npcs`: `id`, `label`, `storyIds` (one NPC record), `x`, `y`, `z`, `yaw`, `scale` (1 = the model's own size), optional `useAction` and `loops` as above,
  optional `replyAction` and `replyLoops`: spoken to, the NPC turns to the player and then plays Use himself,
  optional `path`. Character, `presence`, `appearanceAction`, `facePlayer` and what sets the walk off
  (`walkPath.start` / `startByCutscene`) come from the shared record; a record whose route exists only in 3D
  keeps those in a `walkPath` without `points`, which the 2D game ignores.
  - `path`: `{ "pace": 1, "nodes": [{ "x", "y", "z", "waitSeconds", "yaw", "speedMultiplier", "motion", "fadeInStart",
    "fadeInEnd", "fadeOutStart", "fadeOutEnd" }] }`. Node fields are optional and mean the same as in the 2D
    `walkPath`, except that `yaw` (degrees) is the direction while waiting and only counts with a wait or on the
    last node, and that `run` has its own base speed (walk 0.42 m/s, at most 0.74; run 1.15 m/s, at most 3).
  - `npcRadius` (scene-wide, metres, default 0.55, 0 = off): how close the player's centre may come to an NPC's.
  - An interaction with this record as its `npcId` needs no 3D placement: the NPC itself is walked up to and used.
  - Characters with a 3D model are listed by the scene (`characters` in its layout call; Scene_3 has `echo`).
    Others are shown as a plain figure. `look-turn` turns 135 degrees to the left in 3D.
- `storyTriggers[].cutscene` runs in 3D from the same record and scheduler (`scenes-3d/_shared/scene-cutscene3d.js`).
  `zoom` multiplies the current scale, `amplitude` pixels become 0.012 m each, a `cameraMove` to a `pointId` needs that
  teleport point placed in 3D (`x`/`y` are 2D only, use a camera point); audio, flag and quest steps are not carried out.
- `cameraPoints` (3D only, no 2D record): `id` (the user's own number), `label`, `x`, `y`, `z` (the exact aim, may hang in the
  air), `zoom` (times the walking scale), `seconds` (travel), `lines` (dialogue line IDs), `hold` (`line` or `talk`),
  optional `need` (one `questStage` requirement; not met = the point is ignored).
  - While a listed line is on screen the camera turns to the point; after the line, or after the whole talk with
    `hold: "talk"`, it returns to what it showed before.
  - A cutscene's `cameraMove` with `target: "point"` may carry `point3dId`, the ID of a camera point. 3D uses it instead
    of `pointId` / `x` / `y`, with the step's own time and zoom; the 2D game ignores the field.
  - Interaction and exit lines without a `lineId` answer to the ID MapEditor's dialogue window would give them
    (`<record>-line-001`, `-failure-line-`, `-survival-failure-line-`, `-completion-line-`).
  - `point3dId` may also be the ID of a teleport point record that only the 3D file has. An interaction's
    `completionTeleportPoint3dId` works the same way: 3D goes there instead of to `completionTeleportPointId`, and the
    2D game ignores it.
- Exits, points and guides have exactly one `storyIds` entry: the scene JSON record holding target, blackout,
  item, spawn rule and so on. Quests, cutscenes and exits keep referring to that record's ID.
- `noWalk` / `walkable`: `id`, `label`, `polygon`, `height`; corrections to the automatically baked
  walkable grid. `noWalk` wins where they overlap.
- A zone reaches from 0.35 m below its lowest corner to `height` above its highest corner.
- `stories`: optional record lists named and formatted as in the scene JSON, for content that
  has no 2D placement yet. Moving one to the 2D map moves the record into the scene JSON.
- Several `storyIds` on one interaction are alternatives chosen by their own requirements, in the scene
  JSON's order. `tests/scene3d-story-mapping.test.mjs` checks Scene_2, Scene_3 and Scene_6 against the 2D rules at
  every quest step.
