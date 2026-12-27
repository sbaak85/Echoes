// The 3D placement of Scene_2, Scene_3, Scene_6 and the ship must offer exactly the stories the 2D map offers, at every quest step.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import fs from "node:fs";
import test from "node:test";
import vm from "node:vm";

const require = createRequire(import.meta.url);
const { sceneData, load } = require("../scenes-3d/_shared/scene-data.cjs");
const rules = load("interaction-flow");
const source = fs.readFileSync(new URL("../scenes-3d/_shared/scene-story3d.js", import.meta.url), "utf8")
  .replace(/^import .*$/m, "");
const createSceneStory = vm.runInNewContext(`${source};createSceneStory`, { gameRules: rules, Proxy, Map, Set });
const inside = (p, poly) => poly.reduce((hit, a, i) => {
  const b = poly[(i + poly.length - 1) % poly.length];
  return (a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x ? !hit : hit;
}, false);

// Records left out on purpose. scene6-interaction-022 is parked off the walkable map in 2D and its
// dialogue lives on in scene-exit-002, which is placed.
const LEFT_OUT = { map_scene_06B: ["scene6-interaction-022"] };

for (const map of ["map_test01", "map_test02", "map_scene_06B", "ship_interior"]) {
const data = sceneData(map);
const { records, layout } = data;
const leftOut = LEFT_OUT[map] ?? [];
// A story told by a crew member needs no zone of its own: it is reached where that person stands.
const told = layout.npcs.map((npc) => ({ label: npc.label, storyIds: records.interactables.filter((r) => npc.storyIds.includes(r.npcId)).map((r) => r.id) }))
  .filter((zone) => zone.storyIds.length);

test(map + ": every 2D record is placed exactly once in 3D and nothing dangles", () => {
  for (const [kind, list] of Object.entries(records)) {
    const linked = [...layout[kind], ...(kind === "interactables" ? told : [])].flatMap((item) => item.storyIds);
    assert.deepEqual([...linked].sort(), list.map((record) => record.id).filter((id) => !leftOut.includes(id)).sort(), kind);
  }
});

test(map + ": every dialogue the records call exists", () => {
  const called = [];
  JSON.stringify(records, (key, value) => {
    if (/^(story)?dialogueId$/i.test(key) && value) called.push(value);
    return value;
  });
  for (const id of called) assert.ok(data.dialogues[id]?.lines?.length, id);
});

test(map + ": clicking an object gives the same story as the 2D map at every quest step", () => {
  const story = createSceneStory(data);
  const covered = new Set();
  story.steps.forEach((step, index) => {
    story.setStep(index);
    for (const placement of [...layout.interactables, ...told]) {
      const chosen = story.interaction(placement.storyIds, true);
      if (!chosen) continue;
      covered.add(chosen.id);
      // The 2D game takes the last open area under the pointer (findInteractableAt).
      const at = chosen.interactionHintPoint;
      const probe = inside(at, chosen.points) ? at : {
        x: chosen.points.reduce((sum, p) => sum + p.x, 0) / chosen.points.length,
        y: chosen.points.reduce((sum, p) => sum + p.y, 0) / chosen.points.length,
      };
      const flat = records.interactables.filter((r) => !leftOut.includes(r.id) && inside(probe, r.points) && story.open(r)).at(-1);
      assert.equal(chosen.id, flat?.id, `${step.quest.id} stage ${step.stage + 1}/${step.done}: ${placement.label}`);
    }
  });
  const missing = records.interactables.map((r) => r.id).filter((id) => !covered.has(id) && !leftOut.includes(id));
  assert.deepEqual(missing, [], "stories that no quest step can reach");
});

test(map + ": story triggers and exits open at some quest step", () => {
  const story = createSceneStory(data);
  const seen = new Set();
  story.steps.forEach((_, index) => {
    for (const placement of layout.storyTriggers) {
      story.setStep(index);
      const result = story.trigger(placement.storyIds);
      if (result) { seen.add(result.record.id); assert.ok(result.lines.length, result.record.id); }
    }
    for (const exit of records.connections) if (story.exitReady(exit)) seen.add(exit.id);
    for (const item of records.itemPoints) if (story.itemReady(item)) seen.add(item.id);
  });
  for (const record of [...records.storyTriggers, ...records.connections, ...records.itemPoints])
    assert.ok(seen.has(record.id), record.id);
});
}
