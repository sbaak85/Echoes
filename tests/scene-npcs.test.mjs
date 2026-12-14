import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  NPC_DIRECTIONS, normalizeNpcCatalog, getSceneNpcRenderData,
  isSceneNpcVisible, sortSceneActors, collectSceneNpcs, isSceneNpcPresent,
  facingToward, stepFacing, getBreathingScale, isPointOnNpcBody, getNpcBodyHeight,
  DEFAULT_NPC_BLOCKER_RADIUS, getNpcBlockerRadius, compileSceneNpcWalk, sampleSceneNpcWalk,
  getSceneNpcWalkEnd, walkFacingForMotion, facingStepDistance, remapSceneNpcWalkElapsed,
  getSceneNpcAppearanceAction, getSceneNpcActionRenderData, sampleNpcAction, getSceneNpcWalkOpacity, hasSceneNpcWalkFadeExit, hasSceneNpcWalkFadeIn,
  getNpcRunAsset, NPC_RUN_STRIDE_RATIO,
} from "../app/scene-npcs.ts";
import { resolvePublicAssetUrl } from "../app/public-asset-url.ts";
import { evaluateInteractionStageRequirement } from "../app/interaction-flow.ts";
import { getEchoShadowPose, getWalkGait } from "../app/echo-contact-shadow.ts";
import { NPC_WALK_PROJECT_CONFIG, getNpcWalkTuning, normalizeNpcWalkTuning } from "../app/npc-walk-config.ts";
import { replaceNpcWalkConfigEntry } from "../scripts/npc-walk-config-vite-plugin.ts";

const sprite = { file: "characters/idle/蕾娜/04_SE_FrontRight.png", width: 570, height: 720, anchorX: 264, anchorY: 596, bodyHeight: 514 };
const catalog = normalizeNpcCatalog({ version: 1, defaultHeight: 152, characters: [{ id: "rena", name: "蕾娜", sprites: { SE: sprite } }] });
const npc = { characterId: "rena", x: 420, y: 900, facing: "SE", scale: 1 };

test("Echo's appearance actions load all frames, play once, and land on their idle alignment", () => {
  const url = new URL("../public/characters/npc-catalog.json", import.meta.url);
  const raw = JSON.parse(readFileSync(url, "utf8"));
  const catalog = normalizeNpcCatalog(raw);
  const echo = { ...npc, characterId: "echo" };
  for (const [id, name, facing] of [["rummage", "探頭翻找", "NW"], ["look-turn", "回望", "SE"]]) {
    const entry = collectSceneNpcs({ npcs: [{ ...echo, id: "echo-test", appearanceAction: id }] }).npcs.get("echo-test");
    const action = getSceneNpcAppearanceAction(entry, catalog);
    assert.equal(action.name, name);
    assert.equal(action.fps, 26);
    assert.equal(action.frames.length, 52);
    assert.equal(action.startFacing, "NW");
    assert.equal(action.endFacing, facing);
    for (const [index, frame] of action.frames.entries()) {
      assert.match(frame, new RegExp(`/${id}/[\\w-]+_${String(index + 1).padStart(2, "0")}\\.png$`));
      const png = readFileSync(new URL(`../${frame}`, url));
      assert.equal(png.readUInt32BE(16), 570);
      assert.equal(png.readUInt32BE(20), 720);
      assert.equal(png[25], 6);
      assert.deepEqual(sampleNpcAction(action, (index + 0.25) / 26), { file: frame, progress: index / 51 });
    }
    assert.equal(sampleNpcAction(action, 2), null);
    assert.deepEqual(getSceneNpcActionRenderData(echo, action, 0, catalog, 152),
      getSceneNpcRenderData({ ...echo, facing: "NW" }, catalog, 152));
    assert.deepEqual(getSceneNpcActionRenderData(echo, action, 1, catalog, 152),
      getSceneNpcRenderData({ ...echo, facing }, catalog, 152));
    assert.equal(getSceneNpcAppearanceAction({ ...entry, characterId: "rena" }, catalog), undefined);
  }
  raw.characters.find(character => character.id === "echo").actions[0].frames[0] = "characters/actions/../echo/bad.png";
  const remaining = normalizeNpcCatalog(raw).characters.echo.actions;
  assert.equal(remaining.some(action => action.id === "rummage"), false);
  assert.equal(remaining.some(action => action.id === "look-turn"), true);
});

test("Echo has a selectable 14-frame run action for each facing", () => {
  const url = new URL("../public/characters/npc-catalog.json", import.meta.url);
  const raw = JSON.parse(readFileSync(url, "utf8"));
  const catalog = normalizeNpcCatalog(raw);
  for (const facing of NPC_DIRECTIONS) {
    const id = `run-${facing.toLowerCase()}`;
    const { npcs } = collectSceneNpcs({ npcs: [{ ...npc, id: "echo-run", characterId: "echo",
      appearanceAction: id, appearanceActionLoop: true }] });
    const action = getSceneNpcAppearanceAction(npcs.get("echo-run"), catalog);
    assert.ok(action, id);
    assert.equal(action.startFacing, facing);
    assert.equal(action.endFacing, facing);
    assert.equal(action.fps, 26);
    assert.equal(action.frames.length, 14);
    for (const [index, frame] of action.frames.entries()) {
      const suffix = String(index + 1).padStart(2, "0");
      assert.match(frame, new RegExp(`^characters/Run/Echo_570x720/\\d{2}_${facing}_[\\w-]+/Echo_${facing}_${suffix}\\.png$`));
      const png = readFileSync(new URL(`../${frame}`, url));
      assert.equal(png.readUInt32BE(16), 570);
      assert.equal(png.readUInt32BE(20), 720);
      assert.equal(png[25], 6);
      assert.equal(sampleNpcAction(action, (index + 0.25) / 26).file, frame);
    }
    assert.equal(sampleNpcAction(action, 14 / 26), null);
  }
  const actions = raw.characters.find(character => character.id === "echo").actions;
  actions.find(action => action.id === "run-ne").frames[0] = actions.find(action => action.id === "run-sw").frames[0];
  assert.equal(normalizeNpcCatalog(raw).characters.echo.actions.some(action => action.id === "run-ne"), false);
});

const gate = { kind: "questStage", questId: "Q", stageId: "start", stageMode: "UnlockUntilCondition", disableQuestId: "Q", disableStageId: "close", removeQuestId: "Q", removeStageId: "remove" };
function query(stage, objectives = new Set()) {
  const stages = ["before", "start", "close", "remove"];
  return {
    isQuestAtStage: (quest, wanted) => quest === "Q" && wanted === stage,
    hasQuestReachedStage: (quest, wanted) => quest === "Q" && stages.indexOf(stage) >= stages.indexOf(wanted),
    hasObjectiveReachedState: (quest, objective, state) => quest === "Q" && objectives.has(`${objective}:${state}`),
  };
}

test("NPC activation, closing and removal are three distinct stages", () => {
  assert.equal(isSceneNpcVisible([gate], query("before")), false);
  assert.equal(isSceneNpcVisible([gate], query("start")), true);
  assert.equal(isSceneNpcVisible([gate], query("close")), true);
  const closed = query("close");
  assert.equal(evaluateInteractionStageRequirement(gate, closed.isQuestAtStage, closed.hasQuestReachedStage, closed.hasObjectiveReachedState), false);
  assert.equal(isSceneNpcVisible([gate], query("remove")), false);
});

test("CurrentStageOnly, permanent unlock and activation objective preserve their semantics", () => {
  const current = { ...gate, stageMode: "CurrentStageOnly" };
  assert.equal(isSceneNpcVisible([current], query("start")), true);
  assert.equal(isSceneNpcVisible([current], query("close")), false);
  assert.equal(isSceneNpcVisible([{ ...gate, stageMode: "UnlockFromStage", removeQuestId: undefined, removeStageId: undefined }], query("remove")), true);
  const withObjective = { ...gate, objectiveId: "talk", objectiveState: "completed" };
  assert.equal(isSceneNpcVisible([withObjective], query("start")), false);
  assert.equal(isSceneNpcVisible([withObjective], query("close", new Set(["talk:completed"]))), true);
});

test("NPC appearance uses all target activation gates, not item or interaction-only success gates", () => {
  assert.equal(isSceneNpcVisible([], query("before")), true);
  assert.equal(isSceneNpcVisible([{ ...gate, scope: "interaction" }], query("before")), true);
  assert.equal(isSceneNpcVisible([{ ...gate, scope: "prompt" }], query("before")), false);
  assert.equal(isSceneNpcVisible([gate, { ...gate, stageId: "close" }], query("start")), false);
  assert.equal(isSceneNpcVisible([{ kind: "item", itemId: "anything", quantity: 50 }], query("before")), true);
  assert.equal(isSceneNpcVisible([{ ...gate, scope: "interaction" }], query("remove")), false);
});

test("independent remove objective and legacy combined remove remain supported", () => {
  const requirement = { ...gate, removeObjectiveId: "leave", removeObjectiveState: "completed" };
  assert.equal(isSceneNpcVisible([requirement], query("remove")), true);
  assert.equal(isSceneNpcVisible([requirement], query("remove", new Set(["leave:completed"]))), false);
  const legacy = { ...gate, removeQuestId: undefined, removeStageId: undefined, removeWhenDisabled: true };
  assert.equal(isSceneNpcVisible([legacy], query("start")), true);
  assert.equal(isSceneNpcVisible([legacy], query("close")), false);
});

test("full-image drawing keeps the foot anchor fixed at every scale without width distortion", () => {
  for (const scale of [0.5, 1, 4]) {
    const r = getSceneNpcRenderData({ ...npc, scale }, catalog);
    assert.ok(r);
    assert.equal(r.bodyHeight, 152 * scale);
    assert.ok(Math.abs(r.left + sprite.anchorX * r.pixelScale - npc.x) < 1e-10);
    assert.ok(Math.abs(r.top + sprite.anchorY * r.pixelScale - npc.y) < 1e-10);
    assert.ok(Math.abs(r.width / r.height - 570 / 720) < 1e-10);
  }
});

test("unknown characters, missing directions and invalid geometry skip safely", () => {
  for (const value of [null, {}, { ...npc, characterId: "unknown" }, { ...npc, facing: "N" },
    { ...npc, x: NaN }, { ...npc, y: Infinity }, { ...npc, scale: 0 }, { ...npc, scale: -1 },
    { ...npc, scale: Infinity }, { ...npc, facing: "wrong" }]) assert.equal(getSceneNpcRenderData(value, catalog), null);
  const unsafe = normalizeNpcCatalog({ version: 1, characters: [{ id: "rena", sprites: { SE: { ...sprite, file: "characters/idle/../secret.png" } } }] });
  assert.equal(getSceneNpcRenderData(npc, unsafe), null);
  assert.deepEqual(Object.keys(normalizeNpcCatalog({ version: 99 }).characters), []);
});

test("foot Y controls player/NPC order and equal-depth ties are deterministic", () => {
  const actors = [
    { id: "player", kind: "player", footY: 150 },
    { id: "near", kind: "npc", footY: 200 },
    { id: "far", kind: "npc", footY: 100 },
    { id: "same", kind: "npc", footY: 150 },
  ];
  assert.deepEqual(sortSceneActors(actors).map(a => a.id), ["far", "same", "player", "near"]);
  assert.equal(actors[0].id, "player");
});

test("shared NPC catalog includes complete real eight-direction 570x720 asset sets with shadow anchors", () => {
  const raw = JSON.parse(readFileSync(new URL("../public/characters/npc-catalog.json", import.meta.url), "utf8"));
  const normalized = normalizeNpcCatalog(raw);
  assert.equal(normalized.defaultHeight, 152);
  assert.deepEqual(Object.keys(normalized.characters).sort(), ["captain", "echo", "ian", "owen", "rena"]);
  for (const direction of NPC_DIRECTIONS) {
    // 主角站立圖的可見身高約為裁切框的 98%：NPC 100% 與主角同高
    assert.ok(normalized.bodyRatio[direction] > 0.95 && normalized.bodyRatio[direction] < 1, direction);
  }
  for (const character of Object.values(normalized.characters)) for (const direction of NPC_DIRECTIONS) {
    const asset = character.sprites[direction];
    assert.ok(asset, `${character.name} ${direction}`);
    const bytes = readFileSync(new URL(`../public/${asset.file}`, import.meta.url));
    assert.equal(bytes.subarray(1, 4).toString(), "PNG");
    assert.equal(bytes.readUInt32BE(16), 570);
    assert.equal(bytes.readUInt32BE(20), 720);
    assert.equal(asset.width, 570); assert.equal(asset.height, 720);
    if (character.walk) assert.equal(asset.bootAnchors, null);
    else assert.ok(asset.bootAnchors, `${character.name} ${direction} boot anchors`);
    assert.equal(asset.bodyBounds.height, asset.bodyHeight);
    assert.ok(resolvePublicAssetUrl("/Echoes/", asset.file).startsWith("/Echoes/characters/idle/"));
  }
});

test("Echo plays frames 1–26 and returns to the matching idle art in every direction", () => {
  const raw = JSON.parse(readFileSync(new URL("../public/characters/npc-catalog.json", import.meta.url), "utf8"));
  const catalog = normalizeNpcCatalog(raw);
  const echo = catalog.characters.echo;
  assert.equal(echo.walk.fps, 26);
  const offsets = [[0,-150], [100,-100], [150,0], [100,100], [0,150], [-100,100], [-150,0], [-100,-100]];
  const points = [];
  let x = 200, y = 200;
  for (const [dx, dy] of offsets) points.push({ x: x += dx, y: y += dy, waitSeconds: 0.25 });
  const { npcs } = collectSceneNpcs({ npcs: [{ id: "test-echo", characterId: "echo", facing: "S", x: 200, y: 200,
    scale: 1, walkPath: { speed: 100, points } }] });
  const actor = npcs.get("test-echo");
  const segments = compileSceneNpcWalk(actor);
  assert.deepEqual(segments.map(segment => segment.to.facing), NPC_DIRECTIONS);
  for (const segment of segments) {
    const { facing } = segment.to;
    for (const [index, file] of echo.walk.frames[facing].entries()) {
      const pose = sampleSceneNpcWalk(segments, segment.start + (index + 0.5) / 26, echo.walk);
      assert.equal(pose.frame, file);
      assert.ok(Math.abs(pose.frameBlend - 0.5) < 1e-8);
      assert.match(file, new RegExp(`/Echo_${facing}_${String(index + 1).padStart(2, "0")}\\.png$`));
      const png = readFileSync(new URL(`../public/${file}`, import.meta.url));
      assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20), png[25]], [570, 720, 6]);
    }
    const stop = sampleSceneNpcWalk(segments, segment.end + 0.1, echo.walk);
    assert.deepEqual(stop, { ...segment.to, frame: null });
    assert.equal(getSceneNpcRenderData({ ...actor, ...stop }, catalog).sprite.file, echo.sprites[facing].file);
  }
  assert.deepEqual(sampleSceneNpcWalk(segments, 1000, echo.walk), { ...segments.at(-1).to, frame: null });
  assert.equal(normalizeNpcCatalog({ ...raw, characters: raw.characters.map(character => character.id === "echo"
    ? { ...character, walk: { ...character.walk, frames: { ...character.walk.frames, E: [] } } }
    : character) }).characters.echo.walk, undefined);
});

test("NPC 移動路線：步伐倍率、出發條件、停下面向與舊格式 speed 都正確讀入", () => {
  const start = { kind: "questStage", questId: "Q", stageId: "Q_STAGE_02", stageMode: "UnlockFromStage" };
  const { npcs } = collectSceneNpcs({ npcs: [
    { id: "a", characterId: "echo", facing: "S", x: 0, y: 0, scale: 1,
      walkPath: { pace: 9, start, points: [{ x: 50, y: 0, waitSeconds: -3, facing: "NW" }, { x: "bad" }, { x: 80, y: 0, facing: "UP" }] } },
    { id: "b", characterId: "echo", facing: "S", x: 0, y: 0, scale: 1, walkPath: { speed: 100, points: [{ x: 10, y: 0 }] } },
    { id: "c", characterId: "echo", facing: "S", x: 0, y: 0, scale: 1, walkPath: { points: [] } },
    { id: "d", characterId: "echo", facing: "S", x: 0, y: 0, scale: 1, walkPath: { stride: 1.5, points: [{ x: 10, y: 0 }] } },
    { id: "e", characterId: "echo", facing: "S", x: 0, y: 0, scale: 1, walkPath: { stride: 99, points: [{ x: 10, y: 0 }] } },
  ] });
  assert.deepEqual(npcs.get("a").walkPath, { pace: 4, stride: 1, start, points: [
    { x: 50, y: 0, waitSeconds: 0, facing: "NW" }, { x: 80, y: 0, waitSeconds: 0 }] });
  assert.deepEqual(npcs.get("b").walkPath, { pace: 1, stride: 1, start: null, speed: 100, points: [{ x: 10, y: 0, waitSeconds: 0 }] });
  assert.equal(npcs.get("c").walkPath, undefined);
  assert.equal(npcs.get("d").walkPath.stride, 1.5);
  assert.equal(npcs.get("e").walkPath.stride, 3, "步距倍率上限 3");
});

test("NPC 移動路線：節點之間照尋路結果走，速度依步幅換算（腳不滑步），轉角不重播第 1 格", () => {
  const raw = JSON.parse(readFileSync(new URL("../public/characters/npc-catalog.json", import.meta.url), "utf8"));
  const echo = normalizeNpcCatalog(raw).characters.echo;
  // 迴聲各方向的步伐：著地腳往後退，角色往前；斜向走路圖在畫面上約 31°（不是 45°）
  const gaits = Object.fromEntries(NPC_DIRECTIONS.map(direction => [direction, getWalkGait(echo.walk.frames[direction])]));
  assert.ok(Math.abs(gaits.E.angle) < 0.01 && Math.abs(gaits.E.stride - 3.24) < 0.05);
  assert.ok(Math.abs(gaits.S.angle - Math.PI / 2) < 0.01 && Math.abs(gaits.N.angle + Math.PI / 2) < 0.01);
  assert.ok(Math.abs(gaits.SE.angle * 180 / Math.PI - 31) < 2);
  assert.equal(getWalkGait(["characters/idle/蕾娜/04_SE_FrontRight.png"]), undefined);
  assert.equal(walkFacingForMotion(100, 60, "S", d => gaits[d]), "SE");
  assert.equal(walkFacingForMotion(100, 100, "S", d => gaits[d]), "SE");
  assert.equal(walkFacingForMotion(40, 100, "S", d => gaits[d]), "S");

  const routeCalls = [];
  const route = (from, to) => {
    routeCalls.push([from.x, from.y, to.x, to.y]);
    // 繞過 (100, 0) 附近的障礙：先往下再往右
    return to.x === 200 ? [{ x: 0, y: 100 }, { x: 200, y: 100 }, { x: 200, y: 0 }] : null;
  };
  const scale = 0.25;
  const actor = { id: "e", label: "e", characterId: "echo", x: 0, y: 0, facing: "W", scale: 1, presence: null,
    facePlayer: true, breathing: true,
    walkPath: { pace: 2, start: null, points: [{ x: 200, y: 0, waitSeconds: 1, facing: "N" }, { x: 260, y: 0, waitSeconds: 0 }] } };
  const segments = compileSceneNpcWalk(actor, { fps: 26, route, gait: d => gaits[d], pixelScale: () => scale });
  assert.deepEqual(routeCalls, [[0, 0, 200, 0], [200, 0, 260, 0]]);
  assert.deepEqual(segments.map(s => [s.to.x, s.to.y, s.to.facing]), [[0, 100, "S"], [200, 100, "E"], [200, 0, "N"], [260, 0, "E"]]);
  for (const segment of segments) {
    const natural = gaits[segment.to.facing].stride * scale * 26;
    const speed = Math.hypot(segment.to.x - segment.from.x, segment.to.y - segment.from.y) / (segment.end - segment.start);
    assert.ok(Math.abs(speed - natural * 2) < 1e-6, "速度＝步幅 × 縮放 × fps × 步伐倍率");
    assert.equal(segment.rate, 2);
  }
  // 同一段連續走路：轉角接著上一段的影格；停留（含指定面向）之後從第 1 格重新起步
  assert.equal(segments[0].phase, 0);
  assert.ok(Math.abs(segments[1].phase - (segments[0].end - segments[0].start) * 52) < 1e-6);
  assert.equal(segments[3].phase, 0);
  assert.equal(segments[2].dwellEnd - segments[2].end, 1);
  assert.equal(segments[2].stopFacing, "N");
  const resting = sampleSceneNpcWalk(segments, segments[2].end + 0.5, echo.walk);
  assert.deepEqual(resting, { x: 200, y: 0, facing: "N", frame: null });
  const turning = sampleSceneNpcWalk(segments, segments[1].start + 0.01, echo.walk);
  assert.equal(turning.frame, echo.walk.frames.E[Math.floor(segments[1].phase + 0.01 * 52) % 26]);
  assert.deepEqual(getSceneNpcWalkEnd(segments), { x: 260, y: 0, facing: "E", frame: null });

  // 找不到路（route 回傳 null）時直接走直線；舊格式 speed 固定速度，動畫倍率自動配合
  const legacy = compileSceneNpcWalk({ ...actor, walkPath: { pace: 1, start: null, speed: 100, points: [{ x: 300, y: 0, waitSeconds: 0 }] } },
    { fps: 26, route: () => null, gait: d => gaits[d], pixelScale: () => scale });
  assert.equal(legacy.length, 1);
  assert.ok(Math.abs(legacy[0].end - 3) < 1e-9);
  assert.ok(Math.abs(legacy[0].rate - 100 / (gaits.E.stride * scale * 26)) < 1e-9);
  // 角色走路動態（選項 → 進階）：動作與位移各自加倍；改值後重新編譯，同一段同一比例接著走
  const tuned = compileSceneNpcWalk(actor, { fps: 26, route, gait: d => gaits[d], pixelScale: () => scale, tuning: { animationRate: 1.5, moveRate: 3 } });
  for (const segment of tuned) {
    const natural = gaits[segment.to.facing].stride * scale * 26;
    const speed = Math.hypot(segment.to.x - segment.from.x, segment.to.y - segment.from.y) / (segment.end - segment.start);
    assert.ok(Math.abs(speed - natural * 3 * 2) < 1e-6, "位移＝自然速度 × 位移倍數 × 步伐倍率");
    assert.equal(segment.rate, 1.5 * 2, "動作＝動作倍數 × 步伐倍率");
  }
  const halfway = segments[1].start + (segments[1].end - segments[1].start) / 2;
  const remapped = remapSceneNpcWalkElapsed(segments, tuned, halfway);
  assert.ok(Math.abs(remapped - (tuned[1].start + (tuned[1].end - tuned[1].start) / 2)) < 1e-9);
  assert.equal(remapSceneNpcWalkElapsed(segments, tuned, segments[2].end + 0.4), tuned[2].end + 0.4, "停留中保留已停的秒數");
  assert.equal(remapSceneNpcWalkElapsed(segments, tuned.slice(1), halfway), null);
  // 步距倍率：前進距離 ×1.5，動畫仍照步伐倍率（不跟著加快）
  const wide = compileSceneNpcWalk({ ...actor, walkPath: { pace: 2, stride: 1.5, start: null, points: [{ x: 300, y: 0, waitSeconds: 0 }] } },
    { fps: 26, route: () => null, gait: d => gaits[d], pixelScale: () => scale });
  assert.ok(Math.abs(300 / (wide[0].end - wide[0].start) - gaits.E.stride * scale * 26 * 2 * 1.5) < 1e-6);
  assert.ok(Math.abs(wide[0].rate - 2) < 1e-9);
  assert.equal(facingStepDistance("N", "S"), 4);
  assert.equal(facingStepDistance("NW", "NE"), 2);
  assert.equal(facingStepDistance("NW", "N"), 1);
});

test("NPC 移動路線：節點加速倍率從該節點之後生效、沿用到下一個設定，動畫與移動同比例（漸進加速）", () => {
  const { npcs } = collectSceneNpcs({ npcs: [
    { id: "a", characterId: "echo", facing: "E", x: 0, y: 0, scale: 1, walkPath: { points: [
      { x: 100, y: 0, speedMultiplier: 1.3 }, { x: 200, y: 0 }, { x: 300, y: 0, speedMultiplier: 1.8 },
      { x: 400, y: 0, speedMultiplier: 1 }, { x: 500, y: 0, speedMultiplier: 9 }, { x: 600, y: 0, speedMultiplier: "x" },
      { x: 700, y: 0, speedMultiplier: 0.5 }] } },
  ] });
  const path = npcs.get("a").walkPath;
  assert.deepEqual(path.points.map(point => point.speedMultiplier), [1.3, undefined, 1.8, 1, 2, undefined, 1],
    "倍率限制在 1～2，無效值略過");
  const actor = { ...npcs.get("a"), walkPath: { ...path, points: path.points.slice(0, 5) } };
  const segments = compileSceneNpcWalk(actor, { fps: 26, route: () => null, tuning: { animationRate: 1, moveRate: 1 } });
  const speeds = segments.map(segment => 100 / (segment.end - segment.start));
  // 第 1 段（起點→節點 1）一般速度；過了節點 1 起 ×1.3，節點 2 沒設定沿用；節點 3 起 ×1.8；節點 4 恢復 1
  const expected = [1, 1.3, 1.3, 1.8, 1];
  speeds.forEach((speed, index) => assert.ok(Math.abs(speed - 110 * expected[index]) < 1e-6, `第 ${index + 1} 段速度`));
  segments.forEach((segment, index) => assert.ok(Math.abs(segment.rate - expected[index]) < 1e-9, `第 ${index + 1} 段動畫倍率`));
});

test("NPC 移動路線：FadeOut 開始→完畢節點之間淡出，抵達完畢節點即退場，之後的節點不走", () => {
  const { npcs } = collectSceneNpcs({ npcs: [
    { id: "a", characterId: "echo", facing: "E", x: 0, y: 0, scale: 1, walkPath: { points: [
      { x: 100, y: 0 }, { x: 200, y: 0, waitSeconds: 2, fadeOutStart: true }, { x: 300, y: 0 },
      { x: 400, y: 0, waitSeconds: 5, fadeOutEnd: true }, { x: 500, y: 0 }, { x: 600, y: 0, fadeOutStart: "yes" }] } },
  ] });
  const path = npcs.get("a").walkPath;
  assert.deepEqual(path.points.map(point => [point.fadeOutStart, point.fadeOutEnd]),
    [[undefined, undefined], [true, undefined], [undefined, undefined], [undefined, true], [undefined, undefined], [undefined, undefined]]);
  assert.equal(hasSceneNpcWalkFadeExit(path), true);
  assert.equal(hasSceneNpcWalkFadeExit({ ...path, points: path.points.map(({ fadeOutEnd, ...point }) => point) }), false);
  const segments = compileSceneNpcWalk(npcs.get("a"), { fps: 26, route: () => null });
  // 走到完畢節點（400）為止；每段 100 px ÷ 110 px/s；節點 2 停 2 秒後才開始淡出；完畢節點不停留
  assert.deepEqual(segments.map(segment => segment.to.x), [100, 200, 300, 400]);
  const leg = 100 / 110;
  assert.ok(Math.abs(segments[3].dwellEnd - segments[3].end) < 1e-9, "完畢節點的停留秒數不計");
  assert.ok(Math.abs(segments[0].fade.start - (leg * 2 + 2)) < 1e-9 && Math.abs(segments[0].fade.end - leg * 4 - 2) < 1e-9);
  assert.equal(getSceneNpcWalkOpacity(segments, leg * 2 + 1), 1, "節點 2 停留中還沒開始淡出");
  assert.ok(Math.abs(getSceneNpcWalkOpacity(segments, leg * 3 + 2) - 0.5) < 1e-9, "開始與完畢中間半透明");
  assert.equal(getSceneNpcWalkOpacity(segments, leg * 4 + 2), 0);
  assert.equal(getSceneNpcWalkOpacity(compileSceneNpcWalk({ ...npcs.get("a"), walkPath: { ...path, points: path.points.slice(0, 3) } }), 99), 1,
    "沒有完畢節點就不淡出");
  // 只設完畢節點：只在最後一段淡出
  const onlyEnd = compileSceneNpcWalk({ ...npcs.get("a"), walkPath: { ...path, points: [{ x: 100, y: 0, waitSeconds: 0 }, { x: 200, y: 0, waitSeconds: 0, fadeOutEnd: true }] } },
    { fps: 26, route: () => null });
  assert.ok(Math.abs(onlyEnd[0].fade.start - leg) < 1e-9 && Math.abs(onlyEnd[0].fade.end - leg * 2) < 1e-9);
  const lab = readFileSync(new URL("../app/movement-lab.tsx", import.meta.url), "utf8");
  assert.match(lab, /hasSceneNpcWalkFadeExit\(npc\.walkPath\) && storyProgressRef\.current\.storyFlags\[`npc-walk:\$\{sceneId\}:\$\{npc\.id\}`\] === true/,
    "已出發且走完淡出的 NPC 不在場（讀檔也不再出現）");
  assert.match(lab, /context\.globalAlpha \*= opacity;/, "淡出中角色與影子一起變透明");
});

test("NPC 移動路線：FadeIn 開始→完畢節點之間淡入（出發前看不到），可與淡出同一條路線併用", () => {
  const { npcs } = collectSceneNpcs({ npcs: [
    { id: "a", characterId: "echo", facing: "E", x: 0, y: 0, scale: 1, walkPath: { points: [
      { x: 100, y: 0, waitSeconds: 1, fadeInStart: true }, { x: 200, y: 0, fadeInEnd: true }, { x: 300, y: 0, fadeOutStart: true },
      { x: 400, y: 0, fadeOutEnd: true }, { x: 500, y: 0, fadeInStart: 1 }] } },
  ] });
  const path = npcs.get("a").walkPath;
  assert.deepEqual(path.points.map(point => [point.fadeInStart, point.fadeInEnd]),
    [[true, undefined], [undefined, true], [undefined, undefined], [undefined, undefined], [undefined, undefined]]);
  assert.equal(hasSceneNpcWalkFadeIn(path), true);
  const segments = compileSceneNpcWalk(npcs.get("a"), { fps: 26, route: () => null });
  const leg = 100 / 110;
  // 節點 1 停 1 秒後開始淡入，抵達節點 2 完全顯示；節點 3 離開後淡出，抵達節點 4 消失
  assert.ok(Math.abs(segments[0].fadeIn.start - (leg + 1)) < 1e-9 && Math.abs(segments[0].fadeIn.end - (leg * 2 + 1)) < 1e-9);
  assert.equal(getSceneNpcWalkOpacity(segments, 0), 0, "出發時還看不到");
  assert.equal(getSceneNpcWalkOpacity(segments, leg + 0.5), 0, "節點 1 停留中還看不到");
  assert.ok(Math.abs(getSceneNpcWalkOpacity(segments, leg * 1.5 + 1) - 0.5) < 1e-9);
  assert.equal(getSceneNpcWalkOpacity(segments, leg * 2.5 + 1), 1, "淡入完畢到淡出開始之間完全顯示");
  assert.ok(Math.abs(getSceneNpcWalkOpacity(segments, leg * 3.5 + 1) - 0.5) < 1e-9);
  assert.equal(getSceneNpcWalkOpacity(segments, leg * 4 + 1), 0);
  // 只設完畢節點：出發就開始淡入
  const onlyEnd = compileSceneNpcWalk({ ...npcs.get("a"), walkPath: { ...path, points: [{ x: 100, y: 0, waitSeconds: 0 }, { x: 200, y: 0, waitSeconds: 0, fadeInEnd: true }] } },
    { fps: 26, route: () => null });
  assert.ok(onlyEnd[0].fadeIn.start === 0 && Math.abs(onlyEnd[0].fadeIn.end - leg * 2) < 1e-9);
  assert.ok(Math.abs(getSceneNpcWalkOpacity(onlyEnd, leg) - 0.5) < 1e-9);
  const lab = readFileSync(new URL("../app/movement-lab.tsx", import.meta.url), "utf8");
  assert.match(lab, /hasSceneNpcWalkFadeIn\(npc\.walkPath\) && storyProgressRef\.current\.storyFlags\[`npc-walk:\$\{sceneId\}:\$\{npc\.id\}`\] !== true \? 0 : cutsceneOpacity/,
    "淡入路線出發前看不到");
  assert.match(lab, /isSceneNpcOnStage\(npc\) && getSceneNpcFadeOpacity\(npc\) > 0\)/, "看不到時不擋路／不能對話");
});

test("迴聲走路動態：專案預設、數值驗證、寫入只改該角色一行，選項有拉桿／重播／寫入專案", () => {
  assert.deepEqual(getNpcWalkTuning("echo"), NPC_WALK_PROJECT_CONFIG.echo);
  assert.deepEqual(getNpcWalkTuning("nobody"), { animationRate: 1, moveRate: 1 });
  assert.deepEqual(normalizeNpcWalkTuning({ animationRate: 1.234, moveRate: "2.5" }), { animationRate: 1.25, moveRate: 2.5 });
  assert.equal(normalizeNpcWalkTuning({ animationRate: 9, moveRate: 1 }), null);
  assert.equal(normalizeNpcWalkTuning({ animationRate: 1, moveRate: NaN }), null);
  const source = readFileSync(new URL("../app/npc-walk-config.ts", import.meta.url), "utf8");
  const replaced = replaceNpcWalkConfigEntry(source, "echo", { animationRate: 1.75, moveRate: 2.4 });
  assert.match(replaced, /^  echo: \{ animationRate: 1\.75, moveRate: 2\.4 \},$/m);
  assert.equal(replaced.split("\n").length, source.split("\n").length, "只換掉一行");
  const added = replaceNpcWalkConfigEntry(source, "owen", { animationRate: 1, moveRate: 1.2 });
  assert.match(added, /echo: \{[^}]*\},\r?\n  owen: \{ animationRate: 1, moveRate: 1\.2 \},\r?\n\} as const;/);
  const lab = readFileSync(new URL("../app/movement-lab.tsx", import.meta.url), "utf8");
  for (const id of ["echo-walk-animation", "echo-walk-move", "echo-walk-replay", "apply-echo-walk"]) {
    assert.ok(lab.includes(`case "${id}":`), `${id} 有手把操作`);
    assert.ok(lab.includes(`optionsMenuSelection === "${id}"`) || lab.includes(`id: "${id}"`), `${id} 有選取框`);
  }
  assert.match(lab, /advanced: \[[\s\S]*?"echo-walk-animation",\s*"echo-walk-move",\s*"echo-walk-replay",\s*"apply-echo-walk",\s*\],/);
  const vite = readFileSync(new URL("../vite.config.ts", import.meta.url), "utf8");
  assert.match(vite, /npcWalkConfigWriterPlugin\(\)/);
});

test("遊戲端：NPC 路線尋路不算 NPC 阻擋圈、已出發存旗標、主角擋路時等待、轉身超過 45° 先原地轉", () => {
  const source = readFileSync(new URL("../app/movement-lab.tsx", import.meta.url), "utf8");
  assert.match(source, /function findNpcRoute\(start: Point, target: Point, radius: number\) \{[\s\S]*?filter\(\(\[source\]\) => source !== "npc"\)[\s\S]*?return findPath\(start, target, radius\);[\s\S]*?finally \{\s*SCENE_COLLIDERS = previous;/);
  assert.match(source, /const getNpcWalkFlag = \(npc: SceneNpcDefinition\) => `npc-walk:\$\{SCENE_DATA\.sceneId\}:\$\{npc\.id\}`;/);
  assert.match(source, /if \(!departed && \(paused \|\| !isNpcWalkStartReady\(npc\)\)\) continue;/);
  assert.match(source, /if \(departed\) continue;[\s\S]{0,240}?getNpcSequenceLoadState\(getSceneNpcWalkSequenceAsset\(segment, walk, runAsset\)\.frames\[segment\.to\.facing\]\);\s*setStoryFlag\(flag, true\);/);
  assert.match(source, /if \(facingStepDistance\(shown, pose\.facing\) > 1\)/);
  assert.match(source, /gap < getNpcWalkRadius\(\) \+ playerRadius \+ 2 && gap < Math\.hypot\(player\.x - current\.x, player\.y - current\.y\)/);
});

test("Echo shadows stay under the planted feet while weight transfers smoothly across each walk cycle", () => {
  const catalog = JSON.parse(readFileSync(new URL("../public/characters/npc-catalog.json", import.meta.url), "utf8"));
  const samples = JSON.parse(readFileSync(new URL("../app/echo-contact-shadow-assets.json", import.meta.url), "utf8"));
  const echo = catalog.characters.find(character => character.id === "echo");
  const expected = NPC_DIRECTIONS.flatMap(direction => [echo.sprites[direction].file, ...echo.walk.frames[direction]]);
  assert.deepEqual(Object.keys(samples).sort(), expected.sort());
  assert.equal(getEchoShadowPose(catalog.characters[0].sprites.N.file), undefined);
  for (const file of expected) {
    const points = samples[file];
    const pose = getEchoShadowPose(file);
    assert.equal(points.length, 4);
    assert.equal(pose.contacts.length, 4);
    const planted = points.filter(point => point[3] >= 0);
    const weight = planted.reduce((sum, point) => sum + point[3], 0);
    assert.ok(planted.length >= 3 && weight > 0);
    const center = axis => planted.reduce((sum, point) => sum + point[axis] * point[3], 0) / weight;
    const centerDelta = Math.hypot(pose.ambient.x - center(0), pose.ambient.y - center(1));
    const idle = file.includes("/idle/");
    assert.ok(centerDelta <= (idle ? 0.0001 : 26), `${file}: shadow strays from its supports`);
    for (const [index, [x, y, lift, support]] of points.entries()) {
      const shadow = pose.contacts[index];
      assert.ok(x > 0 && x < 570 && y > 0 && y < 720);
      assert.equal(shadow.x, x);
      assert.equal(shadow.y, y + 1);
      if (idle) assert.ok(!shadow.airborne && shadow.opacity === 0.68);
      if (support >= 0.95) assert.ok(shadow.opacity >= 0.57);
      if (lift >= 38) assert.ok(shadow.opacity <= 0.18);
    }
  }

  for (const sequence of Object.values(echo.walk.frames)) {
    for (const [index, file] of sequence.entries()) {
      const pose = getEchoShadowPose(file);
      const middle = getEchoShadowPose(file, 0.5);
      const nextFile = sequence[(index + 1) % sequence.length];
      const next = getEchoShadowPose(nextFile);
      assert.ok(Math.hypot(pose.ambient.x - next.ambient.x, pose.ambient.y - next.ambient.y) < 25);
      assert.ok(Math.abs(pose.ambient.radiusX - next.ambient.radiusX) < 30);
      assert.ok(Math.abs(pose.ambient.radiusY - next.ambient.radiusY) < 30);
      assert.equal(middle.ambient.x, pose.ambient.x);
      assert.deepEqual(getEchoShadowPose(file, 1).ambient, getEchoShadowPose(nextFile, 0).ambient);
      for (const [foot, contact] of pose.contacts.entries()) {
        assert.ok(Math.abs(contact.opacity - next.contacts[foot].opacity) < 0.18);
        for (const time of [0, 0.25, 0.5, 0.75, 1]) {
          const sample = getEchoShadowPose(file, time).contacts[foot];
          if (!contact.airborne) {
            assert.equal(sample.x, contact.x);
            assert.equal(sample.y, contact.y);
          }
          if (samples[file][foot][2] >= 38) assert.ok(sample.opacity < 0.22);
        }
      }
    }
  }
});

test("every roster folder exists and every idle character folder has a roster id", () => {
  const roster = JSON.parse(readFileSync(new URL("../public/characters/npc-roster.json", import.meta.url), "utf8"));
  const catalog = JSON.parse(readFileSync(new URL("../public/characters/npc-catalog.json", import.meta.url), "utf8"));
  assert.deepEqual(roster.characters.map(entry => entry.id), catalog.characters.map(character => character.id));
  for (const character of catalog.characters) {
    assert.ok(character.sprites.S.file.startsWith(`characters/idle/${character.folder}/`), character.id);
  }
});

const independentScene = {
  npcs: [
    { id: "npc-owen", label: "歐文", characterId: "owen", x: 100, y: 200, facing: "NE", scale: 1 },
    { id: "npc-rena", label: "蕾娜", characterId: "rena", x: 300, y: 200, facing: "S", scale: 1.05, facePlayer: false, breathing: false,
      presence: { kind: "questStage", questId: "Q", stageId: "start", stageMode: "UnlockUntilCondition", disableQuestId: "Q", disableStageId: "close" } },
    { id: "npc-owen", characterId: "owen", x: 0, y: 0, facing: "S", scale: 1 },
    { id: "broken", characterId: "owen", x: NaN, y: 0, facing: "S", scale: 1 },
  ],
  interactables: [
    { id: "talk-1", npcId: "npc-owen" }, { id: "talk-2", npcId: "npc-owen" }, { id: "talk-3", npcId: "missing" },
    { id: "legacy", label: "舊對話", npc: { characterId: "ian", x: 50, y: 60, facing: "SE", scale: 1 }, useRequirements: [gate] },
  ],
};

test("independent NPCs are shared by dialogues; duplicates, invalid NPCs and missing targets are skipped", () => {
  const { npcs, bindings } = collectSceneNpcs(independentScene);
  assert.deepEqual([...npcs.keys()], ["npc-owen", "npc-rena", "npc-legacy"]);
  assert.equal(npcs.get("npc-owen").x, 100, "first definition wins");
  assert.equal(bindings.get("talk-1"), "npc-owen");
  assert.equal(bindings.get("talk-2"), "npc-owen");
  assert.equal(bindings.has("talk-3"), false);
  assert.equal(npcs.get("npc-owen").facePlayer, true);
  assert.equal(npcs.get("npc-rena").facePlayer, false);
  assert.equal(npcs.get("npc-rena").breathing, false);
  // 舊格式轉成 npc-<互動區ID>，沿用該互動區條件
  assert.equal(bindings.get("legacy"), "npc-legacy");
  assert.deepEqual(npcs.get("npc-legacy").legacyRequirements, [gate]);
});

test("NPC presence: none = always; activation shows, closing or removal hides", () => {
  assert.equal(isSceneNpcPresent([], query("before")), true);
  const presence = { ...gate, removeQuestId: undefined, removeStageId: undefined };
  assert.equal(isSceneNpcPresent([presence], query("before")), false);
  assert.equal(isSceneNpcPresent([presence], query("start")), true);
  assert.equal(isSceneNpcPresent([presence], query("close")), false, "closing condition makes the NPC leave");
  const removable = { ...gate, stageMode: "UnlockFromStage", disableQuestId: "", disableStageId: "" };
  assert.equal(isSceneNpcPresent([removable], query("close")), true);
  assert.equal(isSceneNpcPresent([removable], query("remove")), false);
});

test("100% NPC height follows the player's visible body and size option", () => {
  const catalogV2 = normalizeNpcCatalog({ version: 2, defaultHeight: 152, reference: { bodyRatio: { SE: 0.98 } },
    characters: [{ id: "rena", sprites: { SE: sprite } }] });
  assert.ok(Math.abs(getNpcBodyHeight(catalogV2, "SE", 1) - 148.96) < 1e-9);
  assert.ok(Math.abs(getSceneNpcRenderData(npc, catalogV2, 200).bodyHeight - 196) < 1e-9);
  const render = getSceneNpcRenderData(npc, catalogV2);
  assert.ok(Math.abs(render.body.height - render.bodyHeight) < 1e-9, "body box matches visible height");
});

test("NPC body counts as a click target", () => {
  const render = getSceneNpcRenderData(npc, catalog);
  const head = { x: npc.x, y: npc.y - render.bodyHeight * 0.9 };
  assert.equal(isPointOnNpcBody(head, render.body), true);
  assert.equal(isPointOnNpcBody({ x: npc.x + 200, y: head.y }, render.body), false);
});

test("NPC turns toward the player one 45-degree step at a time", () => {
  const origin = { x: 0, y: 0 };
  assert.equal(facingToward(origin, { x: 10, y: 0 }, "N"), "E");
  assert.equal(facingToward(origin, { x: 0, y: 10 }, "N"), "S");
  assert.equal(facingToward(origin, { x: -10, y: -10 }, "S"), "NW");
  assert.equal(facingToward(origin, { x: 0.2, y: 0.2 }, "SW"), "SW", "too close keeps the current facing");
  assert.equal(stepFacing("N", "S"), "NE");
  assert.equal(stepFacing("N", "W"), "NW");
  assert.equal(stepFacing("SE", "SE"), "SE");
  let facing = "NE";
  for (let step = 0; step < 4; step++) facing = stepFacing(facing, "SW");
  assert.equal(facing, "SW");
});

test("idle breathing is subtle, foot-anchored and staggered per NPC", () => {
  let minY = Infinity, maxY = -Infinity;
  for (let time = 0; time < 8000; time += 50) {
    const scale = getBreathingScale("npc-owen", time);
    minY = Math.min(minY, scale.y); maxY = Math.max(maxY, scale.y);
    assert.ok(Math.abs(scale.x - 1) <= 0.00101);
  }
  assert.ok(maxY - minY > 0.005 && maxY <= 1.00301 && minY >= 0.99699);
  assert.notDeepEqual(getBreathingScale("npc-owen", 1000), getBreathingScale("npc-rena", 1000));
});

test("ship_interior uses independent NPCs; Owen is shared by all of his dialogues (incl. the 018 replay)", () => {
  const scene = JSON.parse(readFileSync(new URL("../public/maps/ship_interior.scene.json", import.meta.url), "utf8"));
  assert.ok(scene.interactables.every(interactable => !("npc" in interactable)), "no legacy inline npc remains");
  const { npcs, bindings } = collectSceneNpcs(scene);
  assert.deepEqual([...npcs.keys()].sort(), ["npc-captain", "npc-ian", "npc-owen", "npc-rena"]);
  const owenDialogues = [...bindings].filter(([, npcId]) => npcId === "npc-owen").map(([id]) => id.slice(-3)).sort();
  assert.deepEqual(owenDialogues, ["011", "015", "017", "018"]);
  const raw = normalizeNpcCatalog(JSON.parse(readFileSync(new URL("../public/characters/npc-catalog.json", import.meta.url), "utf8")));
  for (const definition of npcs.values()) assert.ok(getSceneNpcRenderData(definition, raw), definition.id);
});

test("NPC blocker circle: shared radius per scene, follows the placed NPC and disappears when the NPC leaves", () => {
  assert.equal(DEFAULT_NPC_BLOCKER_RADIUS, 152 * 0.14);
  assert.equal(getNpcBlockerRadius({}), 152 * 0.14, "same as the default player Collision");
  assert.equal(getNpcBlockerRadius({}, 200 * 0.14), 200 * 0.14, "follows the player size option");
  assert.equal(getNpcBlockerRadius({ npcBlockerRadius: 18 }, 40), 18);
  assert.equal(getNpcBlockerRadius({ npcBlockerRadius: 0 }), 0);
  assert.equal(getNpcBlockerRadius({ npcBlockerRadius: -5 }, 25), 25);
  const editor = readFileSync(new URL("../MapEditor/SceneModels.cs", import.meta.url), "utf8");
  assert.match(editor, /public const float DefaultNpcBlockerRadius = 21\.28f;/, "MapEditor default matches the game");
  const source = readFileSync(new URL("../app/movement-lab.tsx", import.meta.url), "utf8");
  assert.match(source, /\.filter\(\(npc\) => isSceneNpcOnStage\(npc\) && getSceneNpcFadeOpacity\(npc\) > 0\)\s*\.map\(\(npc\) => getSceneNpcPlacement\(SCENE_DATA, npc\)\)/);
  assert.match(source, /setDynamicSceneColliders\("npc", /);
  assert.match(source, /\(\{ id: npc\.id, x: npc\.x, y: npc\.y - radius, radius \}\)/, "foot point is the bottom edge of the circle");
  assert.match(source, /setDynamicSceneColliders\("ship", /);
  assert.match(source, /updateNpcBlockers\(\);\s*drawShipFire\(time\);\s*drawNpcCollisionDebug\(\);/);
  assert.match(source, /if \(!showPlayerCollisionRef\.current \|\| npcBlockerCircles\.length === 0\) return;/, "NPC collision drawn with the player Collision toggle");
});

test("path nodes switch the echo between walk and run animation sets", () => {
  const catalog = normalizeNpcCatalog(JSON.parse(readFileSync(new URL("../public/characters/npc-catalog.json", import.meta.url), "utf8")));
  const echo = catalog.characters.echo;
  const run = getNpcRunAsset(echo);
  assert.ok(run, "echo has run-n..run-nw run actions");
  for (const direction of NPC_DIRECTIONS) {
    assert.equal(run.frames[direction].length, 14);
    assert.ok(run.frames[direction].every(file => file.startsWith(`characters/Run/Echo_570x720/`) && file.includes(`_${direction}_`)));
  }
  assert.equal(getNpcRunAsset({ actions: echo.actions.filter(action => action.id !== "run-sw") }), undefined, "all 8 directions required");

  const gaits = Object.fromEntries(NPC_DIRECTIONS.map(direction => [direction, getWalkGait(echo.walk.frames[direction])]));
  const actor = { id: "e", label: "e", characterId: "echo", x: 0, y: 0, facing: "E", scale: 1, presence: null,
    facePlayer: true, breathing: true,
    walkPath: { pace: 1, stride: 1, start: null, points: [
      { x: 100, y: 0, waitSeconds: 0, motion: "run" }, { x: 200, y: 0, waitSeconds: 0, motion: "walk" }, { x: 300, y: 0, waitSeconds: 0 }] } };
  const options = { fps: 26, route: () => null, gait: d => gaits[d], pixelScale: () => 0.25, tuning: { animationRate: 1.5, moveRate: 4 } };
  const segments = compileSceneNpcWalk(actor, { ...options, runFps: run.fps });
  assert.deepEqual(segments.map(segment => segment.motion ?? "walk"), ["walk", "run", "walk"]);
  const speeds = segments.map(segment => (segment.to.x - segment.from.x) / (segment.end - segment.start));
  assert.ok(Math.abs(speeds[1] - speeds[0]) < 1e-9, "running keeps the walking movement speed");
  const natural = gaits.E.stride * 0.25 * 26;
  assert.ok(Math.abs(segments[1].rate - speeds[1] / (natural * NPC_RUN_STRIDE_RATIO)) < 1e-9, "run playback follows the run stride");
  assert.equal(segments[1].phase, 0, "switching animation set restarts at frame 1");
  assert.equal(segments[2].phase, 0);
  const mid = sampleSceneNpcWalk(segments, segments[1].start + 0.01, echo.walk, run);
  assert.ok(mid.frame.startsWith("characters/Run/"));
  assert.ok(sampleSceneNpcWalk(segments, segments[2].start + 0.01, echo.walk, run).frame.startsWith("characters/walk/"));
  // 角色沒有奔跑圖：節點設奔跑也照走路
  assert.ok(compileSceneNpcWalk(actor, options).every(segment => !segment.motion));
  // 正規化：只接受 walk／run
  const scene = collectSceneNpcs({ npcs: [{ id: "a", characterId: "echo", x: 0, y: 0, facing: "S", scale: 1,
    label: "a", walkPath: { points: [{ x: 1, y: 1, motion: "run" }, { x: 2, y: 2, motion: "fly" }] } }] });
  const points = scene.npcs.get("a").walkPath.points;
  assert.equal(points[0].motion, "run");
  assert.equal(points[1].motion, undefined);
});
