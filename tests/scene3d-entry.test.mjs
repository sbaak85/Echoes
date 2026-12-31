import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { getScene3dChapterStart, getScene3dForResume, hasScene3dChapter, SCENE3D_PAGES } from "../app/scene3d-frame.ts";
import { clearWorlds3d, convertPlacedItems, getWorld3d, isWorld3dEdition, loadWorld3d, placeSceneIn3d, registerWorld3d, setWorld3dLoader } from "../app/world3d.ts";
import { resolveScene3dFile } from "../scripts/scene3d-vite-plugin.ts";

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");

const frames = JSON.parse(read("app/world3d-frames.json"));

test("3D 分頁：第二章從船艙、第三章從營地開始；其他章節不開放", () => {
  assert.equal(getScene3dChapterStart(2), "ship_interior");
  assert.equal(getScene3dChapterStart(3), "Scene_3");
  assert.equal(hasScene3dChapter(4), false);
  for (const page of Object.values(SCENE3D_PAGES)) assert.ok(resolveScene3dFile(`/${page}`));
});

test("接續存檔：回到存檔所在的 3D 場景；還沒有 3D 版的場景先載入營地", () => {
  assert.equal(getScene3dForResume("ship_interior"), "ship_interior");
  assert.equal(getScene3dForResume("Scene_3"), "Scene_3");
  assert.equal(getScene3dForResume("Scene_4"), "Scene_3");
});

test("開發伺服器只提供 3D 頁面與它的 public 素材", () => {
  assert.match(resolveScene3dFile("/3d/ship_interior/index.html").file, /ship-interior[\\/]Ship_Interior\.html$/);
  assert.match(resolveScene3dFile("/3d/ship_interior/public/audio/a.mp3").file, /ship-interior[\\/]public[\\/]audio[\\/]a\.mp3$/);
  for (const outside of ["/3d/ship_interior/public/../../../package.json", "/3d/ship_interior/ship_interior.blend", "/3d/other/index.html", "/3d/constructor/index.html"]) {
    assert.equal(resolveScene3dFile(outside), null, outside);
  }
});

test("序章共用：結束後依分頁進入 2D 或 3D 的第二章", () => {
  const entry = read("app/game-entry.tsx");
  assert.match(entry, /if \(editionRef\.current === "3d"\) void enterScene3d\([^;]*PROLOGUE_NEXT_CHAPTER\);\s*else void choose\(PROLOGUE_NEXT_CHAPTER\)/);
  // 3D 版執行的是同一個遊戲本體
  assert.match(entry, /installWorld3d\(world\);[\s\S]*?prepareChapterStart\(chapter\);[\s\S]*?setGame\(\(\) => gameModule\.MovementLab\)/);
});

const page = {
  sceneId: "ship_interior",
  scene: () => ({
    spawn: { x: 10, y: 20, facing: "NE" },
    zones: { a: { points: [{ x: 1, y: 1 }], body: [{ x: 2, y: 2 }], hint: { x: 3, y: 3 } } },
    triggers: { t: { points: [{ x: 4, y: 4 }] } },
    teleports: { p: { x: 5, y: 5, facing: "S", id: "p" } },
    exits: { out: { points: [{ x: 11, y: 11 }], body: [{ x: 12, y: 12 }], hint: { x: 13, y: 13 } } },
    entries: { in: { x: 14, y: 14, facing: "N", id: "in" } },
    items: { i: { x: 15, y: 15 } },
    npcs: { n: { x: 6, y: 6, facing: "W", id: "n" } },
  }),
  size: null,
  npcZone: () => ({ points: [{ x: 7, y: 7 }], body: [{ x: 8, y: 8 }], hint: null }),
};

test("3D 站位：只換位置，劇情資料與原本的 2D 地圖資料不變；3D 沒擺的互動不出現", () => {
  const source = {
    sceneId: "ship_interior", playerSpawn: { x: 0, y: 0, facing: "S" },
    interactables: [
      { id: "a", label: "甲", dialogueId: "d1", points: [], interactionPoints: [{ x: 9, y: 9 }] },
      { id: "talk", npcId: "n", label: "乙" }, { id: "missing", label: "丙" },
    ],
    storyTriggers: [{ id: "t", dialogueId: "d2", points: [] }], teleportPoints: [{ id: "p", label: "點", x: 0, y: 0 }],
    npcs: [{ id: "n", x: 0, y: 0, scale: 1 }], occluders: [1], foregroundLayers: [1],
  };
  const before = structuredClone(source), placed = placeSceneIn3d(source, page);
  assert.deepEqual(source, before);
  assert.deepEqual(placed.interactables.map((it) => it.id), ["a", "talk"]);
  assert.equal(placed.interactables[0].dialogueId, "d1");
  assert.deepEqual(placed.interactables[0].interactionHintPoint, { x: 3, y: 3 });
  assert.equal(placed.interactables[0].interactionPoints, undefined);
  assert.deepEqual([placed.playerSpawn, placed.storyTriggers[0], placed.teleportPoints[0], placed.npcs[0]], [
    { x: 10, y: 20, facing: "NE" }, { id: "t", dialogueId: "d2", points: [{ x: 4, y: 4 }] },
    { id: "p", label: "點", x: 5, y: 5, facing: "S" }, { id: "n", x: 6, y: 6, scale: 1, facing: "W" },
  ]);
});

test("玩家出生點：MapEditor 3D 擺的位置優先，沒擺才換算 2D 版的位置", () => {
  const source = { sceneId: "Scene_3", playerSpawn: { x: 692.5, y: 617.8, facing: "S" } };
  assert.deepEqual(placeSceneIn3d(source, page, frames.Scene_3).playerSpawn, { x: 10, y: 20, facing: "NE" });
  const unplaced = { ...page, scene: () => ({ ...page.scene(), spawn: null }) };
  assert.deepEqual(placeSceneIn3d(source, unplaced, frames.Scene_3).playerSpawn, { x: 1180, y: 830, facing: "S" });
});

test("3D 出口、入口與道具點：位置換成 3D，通往哪裡不變", () => {
  const source = {
    sceneId: "ship_interior", playerSpawn: { x: 0, y: 0, facing: "S" }, interactables: [], storyTriggers: [], teleportPoints: [], npcs: [],
    connections: [{ id: "out", targetSceneId: "Scene_2", targetEntryPointId: "e", area: [{ x: 0, y: 0 }] }],
    entryPoints: [{ id: "in", x: 0, y: 0, facing: "S" }], itemPoints: [{ id: "i", label: "點", x: 0, y: 0 }],
  };
  const placed = placeSceneIn3d(source, page);
  assert.equal(placed.connections[0].targetSceneId, "Scene_2");
  assert.deepEqual(placed.connections[0].area, [{ x: 11, y: 11 }]);
  assert.deepEqual(placed.connections[0].body3d, [{ x: 12, y: 12 }]);
  assert.deepEqual([placed.entryPoints[0].x, placed.entryPoints[0].facing, placed.itemPoints[0].x], [14, "N", 15]);
});

test("地上的道具：存檔是 2D 位置，3D 來回換算不走樣；沒有 3D 尺寸的場景不動", () => {
  const items = ["Scene_3", "Scene_4"].map((sceneId) => ({ sceneId, position: { x: 700, y: 640 }, interactionPoint: { x: 710, y: 650 } }));
  clearWorlds3d();
  assert.deepEqual(convertPlacedItems(items, frames, "3d"), items, "2D 版不換算");
  registerWorld3d({ ...page, sceneId: "Scene_3" });
  const there = convertPlacedItems(items, frames, "3d"), back = convertPlacedItems(there, frames, "2d");
  assert.notDeepEqual(there[0].position, items[0].position);
  assert.deepEqual(there[1], items[1]);
  for (const key of ["x", "y"]) assert.ok(Math.abs(back[0].position[key] - items[0].position[key]) < 1e-6);
  clearWorlds3d();
});

test("走進另一個 3D 場景：只有 3D 版、還沒載入、而且有 3D 頁面時才需要等", async () => {
  const asked = [];
  clearWorlds3d();
  setWorld3dLoader((sceneId) => { asked.push(sceneId); return sceneId in SCENE3D_PAGES ? Promise.resolve() : null; });
  assert.equal(loadWorld3d("Scene_2"), null, "2D 版不載入");
  registerWorld3d({ ...page, sceneId: "Scene_3" });
  assert.equal(loadWorld3d("Scene_3"), null, "已載入");
  assert.ok(loadWorld3d("Scene_2") instanceof Promise);
  assert.equal(loadWorld3d("Scene_4"), null, "沒有 3D 版：用 2D 地圖");
  assert.deepEqual(asked, ["Scene_2", "Scene_4"]);
  setWorld3dLoader(null);
  clearWorlds3d();
});

test("每個有自己地圖大小的 3D 場景都有頁面，建置時也讀得到同一份尺寸", () => {
  for (const [sceneId, frame] of Object.entries(frames)) {
    assert.ok(SCENE3D_PAGES[sceneId], sceneId);
    assert.equal(frame.metre, 76.319);
    assert.ok(frame.origin[0] > 0 && frame.origin[0] < frame.width && frame.origin[1] > 0 && frame.origin[1] < frame.height);
  }
});

test("沒有啟用 3D 時，遊戲就是原本的 2D 版；可以同時登記多個場景", () => {
  clearWorlds3d();
  assert.equal(getWorld3d("ship_interior"), null);
  assert.equal(isWorld3dEdition(), false);
  registerWorld3d(page);
  registerWorld3d({ ...page, sceneId: "Scene_3" });
  assert.equal(getWorld3d("ship_interior"), page);
  assert.equal(getWorld3d("Scene_3").sceneId, "Scene_3");
  assert.equal(getWorld3d("map_test01"), null);
  clearWorlds3d();
});
