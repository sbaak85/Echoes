import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { CutsceneRunner, normalizeCutscene, describeCutsceneStep, CUTSCENE_STEP_TYPES } from "../app/cutscene.ts";
import { collectSceneNpcs } from "../app/scene-npcs.ts";

/** 假的遊戲時間：wait 只在 advance() 時前進，方便驗證排程順序 */
function createClock() {
  let now = 0;
  const timers = [];
  return {
    get now() { return now; },
    wait(seconds) {
      return new Promise((resolve) => timers.push({ at: now + seconds, resolve }));
    },
    async advance(seconds, step = 0.05) {
      const end = now + seconds;
      while (now < end - 1e-9) {
        now = Math.min(end, now + step);
        for (let index = timers.length - 1; index >= 0; index--) {
          if (timers[index].at <= now + 1e-9) timers.splice(index, 1)[0].resolve();
        }
        for (let i = 0; i < 40; i++) await Promise.resolve();
      }
    },
  };
}

const flush = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };

test("normalizeCutscene keeps valid steps, defaults lock/letterbox/skip, and drops junk", () => {
  assert.equal(normalizeCutscene(undefined), null);
  assert.equal(normalizeCutscene({ steps: [] }), null);
  assert.equal(normalizeCutscene({ steps: [{ type: "explode" }] }), null);
  const cutscene = normalizeCutscene({
    steps: [
      { type: "cameraMove", target: "npc", npcId: " echo ", follow: true, zoom: 9, durationSeconds: 1.2 },
      { type: "npcAction", npcId: "echo", actionId: "look-turn", wait: true, delaySeconds: -3 },
      { type: "nope" },
      { type: "subtitle", text: "第一行\r\n第二行" },
    ],
  });
  assert.equal(cutscene.lockInput, true);
  assert.equal(cutscene.letterbox, true);
  assert.equal(cutscene.skippable, true);
  assert.equal(cutscene.steps.length, 3);
  assert.deepEqual(cutscene.steps[0], {
    type: "cameraMove", delaySeconds: 0, wait: false, npcId: "echo", target: "npc", follow: true, durationSeconds: 1.2, zoom: 2.5,
  });
  assert.equal(cutscene.steps[1].delaySeconds, 0);
  assert.equal(cutscene.steps[1].wait, true);
  assert.equal(cutscene.steps[2].text, "第一行\n第二行");
  assert.equal(normalizeCutscene({ lockInput: false, letterbox: false, skippable: false, steps: [{ type: "wait" }] }).lockInput, false);
  for (const type of CUTSCENE_STEP_TYPES) assert.equal(typeof describeCutsceneStep({ type, delaySeconds: 0, wait: false }), "string");
});

test("CutsceneRunner: non-wait steps start together, wait steps hold the next step, delays add up", async () => {
  const clock = createClock();
  const log = [];
  const runner = new CutsceneRunner();
  const cutscene = normalizeCutscene({
    steps: [
      { type: "cameraMove", target: "npc", npcId: "echo" },                 // 0s，不等
      { type: "npcAction", npcId: "echo", actionId: "look-turn", wait: true }, // 0s，做 2 秒
      { type: "npcWalk", npcId: "echo", wait: true, delaySeconds: 0.5 },     // 2.5s，做 3 秒
      { type: "cameraReturn", delaySeconds: 0 },                             // 5.5s
    ],
  });
  const durations = { cameraMove: 1, npcAction: 2, npcWalk: 3, cameraReturn: 1 };
  let finished = null;
  const done = runner.run(cutscene, {
    wait: (seconds) => clock.wait(seconds),
    begin: () => log.push(["begin", clock.now]),
    execute: async (step) => {
      log.push([step.type, Math.round(clock.now * 10) / 10]);
      await clock.wait(durations[step.type]);
    },
    finish: (_, skipped) => { finished = skipped; log.push(["finish", Math.round(clock.now * 10) / 10]); },
  });
  await flush();
  await clock.advance(8);
  const result = await done;
  assert.equal(result.skipped, false);
  assert.equal(finished, false);
  assert.deepEqual(log, [
    ["begin", 0], ["cameraMove", 0], ["npcAction", 0], ["npcWalk", 2.5], ["cameraReturn", 5.5], ["finish", 6.5],
  ]);
});

test("CutsceneRunner.skip settles running steps and applies unstarted steps instantly", async () => {
  const clock = createClock();
  const log = [];
  const runner = new CutsceneRunner();
  const cutscene = normalizeCutscene({
    steps: [
      { type: "npcAction", npcId: "echo", actionId: "look-turn", wait: true },
      { type: "npcWalk", npcId: "echo", wait: true },
      { type: "setFlag", flagId: "echo-fled", delaySeconds: 5 },
    ],
  });
  const done = runner.run(cutscene, {
    wait: (seconds) => clock.wait(seconds),
    execute: async (step, context) => {
      log.push([step.type, context.instant ? "instant" : "play"]);
      if (!context.instant) await clock.wait(10);
    },
    settle: (step) => log.push([step.type, "settle"]),
    finish: (_, skipped) => log.push(["finish", skipped]),
  });
  await flush();
  await clock.advance(1);
  assert.equal(runner.isRunning, true);
  runner.skip();
  const result = await done;
  assert.equal(result.skipped, true);
  assert.equal(runner.isRunning, false);
  assert.deepEqual(log, [
    ["npcAction", "play"], ["npcAction", "settle"], ["npcWalk", "instant"], ["setFlag", "instant"], ["finish", true],
  ]);
});

test("a failing step does not stall the cutscene", async () => {
  const runner = new CutsceneRunner();
  const log = [];
  const original = console.error;
  console.error = () => {};
  try {
    await runner.run(normalizeCutscene({ steps: [{ type: "dialogue", wait: true }, { type: "setFlag", flagId: "x" }] }), {
      wait: () => Promise.resolve(),
      execute: (step) => { if (step.type === "dialogue") throw new Error("boom"); log.push(step.type); },
    });
  } finally { console.error = original; }
  assert.deepEqual(log, ["setFlag"]);
});

test("scene NPC keeps appearanceActionLoop and walkPath.startByCutscene", () => {
  const { npcs } = collectSceneNpcs({ npcs: [{
    id: "a", label: "A", characterId: "echo", x: 1, y: 2, facing: "NW", scale: 1,
    appearanceAction: "rummage", appearanceActionLoop: true,
    walkPath: { pace: 1, stride: 1, startByCutscene: true, points: [{ x: 5, y: 5, waitSeconds: 0 }] },
  }, {
    id: "b", label: "B", characterId: "echo", x: 1, y: 2, facing: "NW", scale: 1, appearanceActionLoop: true,
  }] });
  assert.equal(npcs.get("a").appearanceActionLoop, true);
  assert.equal(npcs.get("a").walkPath.startByCutscene, true);
  // 沒有出場動作時循環沒有意義
  assert.equal(npcs.get("b").appearanceActionLoop, undefined);
});

test("movement-lab runs zone cutscenes, routes skip, and keeps NPCs moving while the cutscene locks input", () => {
  const source = readFileSync(new URL("../app/movement-lab.tsx", import.meta.url), "utf8");
  assert.match(source, /const cutscene = normalizeCutscene\(zone\.cutscene\);/);
  // 演出結束後才播觸發區原本的對話 ID（有填才播）
  assert.match(source, /completed = \(await runStoryCutscene\(cutscene, completionId\)\) !== null;\s*if \(completed && zone\.dialogueId\.trim\(\)\) completed = await playZoneDialogue\(\);/);
  assert.match(source, /cutsceneRunnerRef\.current\?\.skip\(\);\s*chapterFlowManager\.requestSkip\(\);/);
  assert.match(source, /const cutsceneDriving = cutsceneActiveRef\.current && !optionsOpenRef\.current;/);
  assert.match(source, /if \(npc\.walkPath\?\.startByCutscene\) return npcWalkCutsceneRequests\.has\(npc\.id\);/);
  assert.match(source, /\* cutsceneZoomFactor \* dialogueZoom, coverZoom\);/);
});
