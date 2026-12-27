import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { hasScene3dChapter, SCENE3D_CHAPTER_PAGES } from "../app/scene3d-frame.ts";
import { getWorld3d, placeSceneIn3d, setActiveWorld3d } from "../app/world3d.ts";
import { resolveScene3dFile } from "../scripts/scene3d-vite-plugin.ts";

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");

test("3D 分頁：目前只有第二章能玩，第三章不開放", () => {
  assert.equal(hasScene3dChapter(2), true);
  assert.equal(hasScene3dChapter(3), false);
  for (const page of Object.values(SCENE3D_CHAPTER_PAGES)) assert.ok(resolveScene3dFile(`/${page}`));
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
  assert.match(entry, /if \(editionRef\.current === "3d"\) void enterScene3d\(PROLOGUE_NEXT_CHAPTER\);\s*else void choose\(PROLOGUE_NEXT_CHAPTER\)/);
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
    npcs: { n: { x: 6, y: 6, facing: "W", id: "n" } },
  }),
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

test("沒有啟用 3D 時，遊戲就是原本的 2D 版", () => {
  setActiveWorld3d(null);
  assert.equal(getWorld3d("ship_interior"), null);
  setActiveWorld3d(page);
  assert.equal(getWorld3d("ship_interior"), page);
  assert.equal(getWorld3d("map_test01"), null);
  setActiveWorld3d(null);
});
