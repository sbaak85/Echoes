import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { isChapter02ZeroHourActive } from "../app/chapter02-emergency-flow.ts";
import { ITEM_DEFINITIONS } from "../app/item-database.ts";
import { createNewGameProgress } from "../app/new-game-reset.ts";
import {
  buildQuestDebugScenarioPlan,
  isQuestDebugCommand,
  parseQuestDebugCommand,
  prepareQuestDebugItemAllInventory,
  validateQuestDebugConfiguration,
} from "../app/quest-debug-scenario.ts";
import { QuestRuntimeManager } from "../app/quest-runtime-manager.ts";
import { ChapterFlowManager } from "../app/chapter-flow-manager.ts";
import {
  CHAPTER04_START_DIALOGUE_ID,
  CHAPTER04_START_FLOW_ID,
  QUEST_OBJECTIVE_COMPLETION_RULES,
  QUEST_STAGE_EVENT_FLOWS,
} from "../app/chapter04-quest-flow.ts";
import { PLANT_PUZZLE_ID } from "../app/phototropic-puzzle.ts";

const questDocument = JSON.parse(
  readFileSync(new URL("../public/quests/quest-data.json", import.meta.url), "utf8"),
);
const movementLabSource = readFileSync(
  new URL("../app/movement-lab.tsx", import.meta.url),
  "utf8",
);
const sceneDocuments = [
  "map_test01.scene.json",
  "map_test02.scene.json",
  "map_scene_06B.scene.json",
].map((name) =>
  JSON.parse(readFileSync(new URL(`../public/maps/${name}`, import.meta.url), "utf8")),
);
const survivalEffects = Object.fromEntries(
  ITEM_DEFINITIONS.map((item) => [item.id, item.survivalEffects]),
);

function createState() {
  const progress = createNewGameProgress();
  return {
    questSave: { schemaVersion: 1, quests: {} },
    inventory: progress.inventory,
    survival: progress.survival,
    story: progress.story,
    interactionUsage: progress.interactionUsage,
    campPowerCurrent: progress.campPower.current,
  };
}

function build(command, state = createState()) {
  return buildQuestDebugScenarioPlan(questDocument, command, state, {
    itemSurvivalEffects: survivalEffects,
    objectiveCompletionRules: QUEST_OBJECTIVE_COMPLETION_RULES,
  });
}

test("Stage Next follows all Chapter 2 stages before entering Chapter 3 despite interleaved storage", () => {
  const expected = [
    ["QUEST_CH02_MAIN_001", "01"],
    ["QUEST_CH02_MAIN_002", "01"], ["QUEST_CH02_MAIN_002", "02"],
    ["QUEST_CH02_MAIN_003", "01"], ["QUEST_CH02_MAIN_003", "02"],
    ["QUEST_CH02_MAIN_004", "01"], ["QUEST_CH02_MAIN_004", "02"],
    ["QUEST_CH02_MAIN_005", "01"],
    ["QUEST_CH02_MAIN_006", "01"], ["QUEST_CH02_MAIN_006", "02"],
    ["QUEST_CH03_MAIN_001", "01"],
  ];
  let plan = build({ kind: "goto", questRef: expected[0][0] });
  for (let i = 1; i < expected.length; i++) {
    const previous = plan;
    plan = build({ kind: "stage-next" }, { ...createState(), ...previous });
    assert.equal(plan.targetQuestId, expected[i][0]);
    assert.equal(plan.targetStageId, `${expected[i][0]}_STAGE_${expected[i][1]}`);
    const previousStage = questDocument.quests.find(q => q.id === previous.targetQuestId)
      .stages.find(s => s.id === previous.targetStageId);
    for (const objective of previousStage.objectives) {
      assert.equal(plan.questSave.quests[previous.targetQuestId].objectives[objective.id].completed, true);
    }
    for (const questId of previous.completedQuestIds) {
      assert.equal(plan.questSave.quests[questId].state, "completed", "previously skipped quests stay completed");
    }
    assert.equal(plan.questSave.quests[plan.targetQuestId].state, "active");
    assert.equal(plan.questSave.quests.QUEST_CH03_MAIN_001.state === "active", i === expected.length - 1);
  }
});

test("Next resolves and settles the same active quest when chapters are interleaved", () => {
  const secondChapter = build({ kind: "goto", questRef: "QUEST_CH02_MAIN_002" });
  const thirdChapter = build({ kind: "goto", questRef: "QUEST_CH03_MAIN_001" });
  secondChapter.questSave.quests.QUEST_CH03_MAIN_001 = thirdChapter.questSave.quests.QUEST_CH03_MAIN_001;
  const next = build({ kind: "stage-next" }, { ...createState(), ...secondChapter });
  assert.equal(next.targetStageId, "QUEST_CH02_MAIN_002_STAGE_02");
  assert.notEqual(next.questSave.quests.QUEST_CH03_MAIN_001.state, "completed");
});

test("explicit numeric Goto retains document aliases while Next uses chapter order", () => {
  const mainQuests = questDocument.quests.filter(q => q.type === "main");
  assert.equal(build({ kind: "goto", questRef: "2" }).targetQuestId, mainQuests[1].id);
  const first = build({ kind: "goto", questRef: "QUEST_CH02_MAIN_001" });
  assert.equal(build({ kind: "next" }, { ...createState(), ...first }).targetQuestId, "QUEST_CH02_MAIN_002");
});

test("Quest debug commands accept next, numeric goto, and stable IDs", () => {
  assert.equal(isQuestDebugCommand("Quest Goto 5 Stage 3"), true);
  assert.equal(isQuestDebugCommand("Item R0001"), false);
  assert.deepEqual(parseQuestDebugCommand("Quest Next"), { kind: "next" });
  assert.deepEqual(parseQuestDebugCommand("Quest Stage Next"), {
    kind: "stage-next",
  });
  assert.deepEqual(parseQuestDebugCommand("quest goto 5 stage 3"), {
    kind: "goto",
    questRef: "5",
    stageRef: "3",
  });
  assert.deepEqual(parseQuestDebugCommand("Quest Goto QUEST_CH03_MAIN_006"), {
    kind: "goto",
    questRef: "QUEST_CH03_MAIN_006",
  });
  assert.equal(parseQuestDebugCommand("Quest Goto"), null);
});

test("movement lab exposes Quest commands and the ] Stage-only hotkey", () => {
  assert.match(movementLabSource, /parseQuestDebugCommand\(command\)/);
  assert.match(movementLabSource, /event\.code === "BracketRight"/);
  assert.match(movementLabSource, /createQuestSkipKeyController\(/);
  assert.doesNotMatch(movementLabSource, /onQuestNext:/);
  assert.match(
    movementLabSource,
    /debugItemSpawnHandlerRef\.current\("Quest Stage Next"\)/,
  );
  assert.doesNotMatch(movementLabSource, /event\.code === "F8"/);
  assert.match(movementLabSource, /Quest Goto 5 Stage 3/);
  assert.match(movementLabSource, /prepareQuestDebugItemAllInventory\(/);
  assert.match(movementLabSource, /questDebugItemAllGrantedRef\.current = true/);
});

test("the first Quest debug jump applies Item All once", () => {
  const first = prepareQuestDebugItemAllInventory({ R0005: 2 }, false, false);
  assert.equal(first.applied, true);
  assert.equal(Object.keys(first.inventory).length, ITEM_DEFINITIONS.length - 1);
  assert.equal(first.inventory.R0005, 3);
  for (const item of ITEM_DEFINITIONS) {
    assert.equal(first.inventory[item.id] ?? 0, item.id === "T0011" ? 0 : item.id === "R0005" ? 3 : 1);
  }

  const next = prepareQuestDebugItemAllInventory(first.inventory, true, false);
  assert.equal(next.applied, false);
  assert.equal(next.inventory, first.inventory);
  assert.equal(next.inventory.R0005, 3, "later Next commands must not stack Item All");

  const freshGoto = prepareQuestDebugItemAllInventory({ R0005: 2 }, true, true);
  assert.equal(freshGoto.applied, true);
  assert.equal(freshGoto.inventory.R0005, 3);
  assert.equal(Object.keys(freshGoto.inventory).length, ITEM_DEFINITIONS.length - 1);
});

test("Quest Goto by ID builds the skipped outcomes without replaying quest flows", () => {
  const plan = build({ kind: "goto", questRef: "QUEST_CH03_MAIN_003" });
  assert.equal(plan.targetQuestId, "QUEST_CH03_MAIN_003");
  assert.equal(plan.targetStageId, "QUEST_CH03_MAIN_003_STAGE_01");
  assert.deepEqual(plan.completedQuestIds, [
    "QUEST_CH03_MAIN_001",
    "QUEST_CH03_MAIN_002",
  ]);
  assert.equal(plan.questSave.quests.QUEST_CH03_MAIN_001.state, "completed");
  assert.equal(plan.questSave.quests.QUEST_CH03_MAIN_002.state, "completed");
  assert.equal(plan.questSave.quests.QUEST_CH03_MAIN_003.state, "active");
  assert.equal(plan.story.storyFlags.QUEST_CH03_MAIN_001_COMPLETED, true);
  assert.equal(plan.story.storyFlags.QUEST_CH03_MAIN_002_COMPLETED, true);
  assert.ok(plan.story.completedEventIds.includes("chapter03-start-flow"));
  assert.ok(plan.story.completedEventIds.includes("story-zone:Scene_3:story-trigger-002"));
  assert.equal(plan.inventory.R0004, undefined);
  assert.equal(plan.survival.values.thirst, 100);
});

test("Quest Goto stage number uses displayed stage order including 02B", () => {
  const plan = build({ kind: "goto", questRef: "QUEST_CH03_MAIN_005", stageRef: "3" });
  assert.equal(plan.targetStageId, "QUEST_CH03_MAIN_005_STAGE_02B");
  const entry = plan.questSave.quests.QUEST_CH03_MAIN_005;
  assert.equal(entry.currentStageId, "QUEST_CH03_MAIN_005_STAGE_02B");
  assert.equal(entry.objectives.QUEST_CH03_MAIN_005_OBJ_01.completed, true);
  assert.equal(entry.objectives.QUEST_CH03_MAIN_005_OBJ_02.completed, true);
  assert.equal(entry.objectives.QUEST_CH03_MAIN_005_OBJ_03.completed, false);
});

test("Quest Stage Next completes only the current stage and preserves completion order", () => {
  const firstStage = build({ kind: "goto", questRef: "QUEST_CH03_MAIN_005", stageRef: "1" });
  const originalFirstQuestOrder =
    firstStage.questSave.quests.QUEST_CH03_MAIN_001.completedOrder;
  const secondStage = build({ kind: "stage-next" }, {
    ...createState(),
    questSave: firstStage.questSave,
    inventory: firstStage.inventory,
    survival: firstStage.survival,
    story: firstStage.story,
    interactionUsage: firstStage.interactionUsage,
    campPowerCurrent: firstStage.campPowerCurrent,
  });
  assert.equal(secondStage.targetQuestId, "QUEST_CH03_MAIN_005");
  assert.equal(secondStage.targetStageId, "QUEST_CH03_MAIN_005_STAGE_02");
  assert.equal(
    secondStage.questSave.quests.QUEST_CH03_MAIN_005.objectives
      .QUEST_CH03_MAIN_005_OBJ_01.completed,
    true,
  );
  assert.equal(
    secondStage.questSave.quests.QUEST_CH03_MAIN_005.objectives
      .QUEST_CH03_MAIN_005_OBJ_02.completed,
    false,
  );
  assert.ok(secondStage.interactionUsage.completedOnceIds.includes("interaction-021"));
  assert.equal(
    secondStage.questSave.quests.QUEST_CH03_MAIN_001.completedOrder,
    originalFirstQuestOrder,
  );
});

test("Stage Next past the Chapter 2 bunk sleep applies the emergency red alert, NPC assembly and shake flags", () => {
  const sleep = build({ kind: "goto", questRef: "QUEST_CH02_MAIN_004", stageRef: "2" });
  assert.notEqual(sleep.story.storyFlags["chapter02-red-alert"], true, "not before the emergency");
  const next = build({ kind: "stage-next" }, {
    ...createState(),
    questSave: sleep.questSave,
    inventory: sleep.inventory,
    survival: sleep.survival,
    story: sleep.story,
    interactionUsage: sleep.interactionUsage,
    campPowerCurrent: sleep.campPowerCurrent,
  });
  assert.equal(next.targetStageId, "QUEST_CH02_MAIN_005_STAGE_01");
  assert.equal(next.story.storyFlags["chapter02-red-alert"], true);
  assert.equal(next.story.storyFlags["chapter02-emergency-shake"], true);
  assert.equal(next.story.storyFlags["chapter02-emergency-shake-strong"], true);
  assert.ok(next.story.completedEventIds.includes("chapter02-emergency-flow"));
  const direct = build({ kind: "goto", questRef: "QUEST_CH02_MAIN_005" });
  assert.equal(direct.story.storyFlags["chapter02-red-alert"], true, "Goto straight into Quest 5 too");
  const after = build({ kind: "goto", questRef: "QUEST_CH02_MAIN_006" });
  assert.equal(after.story.storyFlags["chapter02-red-alert"], true, "Quest 6 settles Quest 5 as its prerequisite");
  // 紅色警戒的 Stage 同步切到 Zero Hour；警戒前不切（Debug 不改目前章節，遊戲中是在第二章按 ]）
  const inChapter2 = plan => ({ ...plan.story, currentChapter: 2 });
  assert.equal(isChapter02ZeroHourActive(inChapter2(sleep)), false);
  for (const plan of [next, direct, after]) assert.equal(isChapter02ZeroHourActive(inChapter2(plan)), true);
  assert.equal(isChapter02ZeroHourActive({ ...after.story, currentChapter: 3 }), false);
  const source = readFileSync(new URL("../app/movement-lab.tsx", import.meta.url), "utf8");
  assert.match(source, /bgmDirector\.syncQuestSnapshot\(appliedQuestSave\.quests\);[\s\S]{0,300}bgmDirector\.clearEvent\(CHAPTER02_EMERGENCY_BGM_EVENT_ID\);\s*if \(isChapter02ZeroHourActive\(plan\.story\)\) bgmDirector\.triggerEvent\(CHAPTER02_ZERO_HOUR_BGM_EVENT_ID\);\s*else bgmDirector\.clearEvent\(CHAPTER02_ZERO_HOUR_BGM_EVENT_ID\);/);
});

test("Quest Stage Next crosses from a final stage to the next quest Stage 1", () => {
  const finalStage = build({ kind: "goto", questRef: "QUEST_CH03_MAIN_005", stageRef: "7" });
  const nextQuest = build({ kind: "stage-next" }, {
    ...createState(),
    questSave: finalStage.questSave,
    inventory: finalStage.inventory,
    survival: finalStage.survival,
    story: finalStage.story,
    interactionUsage: finalStage.interactionUsage,
    campPowerCurrent: finalStage.campPowerCurrent,
  });
  assert.equal(nextQuest.questSave.quests.QUEST_CH03_MAIN_005.state, "completed");
  assert.equal(nextQuest.targetQuestId, "QUEST_CH03_MAIN_006");
  assert.equal(nextQuest.targetStageId, "QUEST_CH03_MAIN_006_STAGE_01");
});

test("Quest Stage Next crosses Chapter 3 into Chapter 4 and settles every Stage 1 requirement", async () => {
  const chapterThreeFinalStage = build({ kind: "goto", questRef: "QUEST_CH03_MAIN_006", stageRef: "3" });
  const chapterFourStageOne = build({ kind: "stage-next" }, {
    ...createState(),
    questSave: chapterThreeFinalStage.questSave,
    inventory: chapterThreeFinalStage.inventory,
    survival: chapterThreeFinalStage.survival,
    story: chapterThreeFinalStage.story,
    interactionUsage: chapterThreeFinalStage.interactionUsage,
    campPowerCurrent: chapterThreeFinalStage.campPowerCurrent,
  });
  assert.equal(chapterFourStageOne.questSave.quests.QUEST_CH03_MAIN_006.state, "completed");
  assert.equal(chapterFourStageOne.targetQuestId, "QUEST_CH04_MAIN_001");
  assert.equal(chapterFourStageOne.targetStageId, "QUEST_CH04_MAIN_001_STAGE_01");

  const chapterFourStageTwo = build({ kind: "stage-next" }, {
    ...createState(),
    questSave: chapterFourStageOne.questSave,
    inventory: chapterFourStageOne.inventory,
    survival: chapterFourStageOne.survival,
    story: chapterFourStageOne.story,
    interactionUsage: chapterFourStageOne.interactionUsage,
    campPowerCurrent: chapterFourStageOne.campPowerCurrent,
  });
  const chapterFourEntry = chapterFourStageTwo.questSave.quests.QUEST_CH04_MAIN_001;
  assert.equal(chapterFourStageTwo.targetStageId, "QUEST_CH04_MAIN_001_STAGE_02");
  const issues = validateQuestDebugConfiguration(questDocument, undefined, {
    interactionIds: new Set(sceneDocuments.flatMap(scene =>
      (scene.interactables ?? []).map(entry => entry.id))),
    itemIds: new Set(ITEM_DEFINITIONS.map(item => item.id)),
  });
  const completedQuestIds = new Set(chapterFourStageTwo.completedQuestIds);
  assert.deepEqual(issues.filter(issue => issue.severity === "error" && (
    completedQuestIds.has(issue.questId) ||
    (issue.questId === chapterFourStageTwo.targetQuestId &&
      (!issue.stageId || issue.stageId === chapterFourStageTwo.targetStageId))
  )), [], "the UI validation gate must allow the generated Stage 2 plan");
  assert.equal(issues.some(issue =>
    issue.objectiveId === "QUEST_CH04_MAIN_001_OBJ_06" &&
    (issue.code === "missing-objective-target" || issue.severity === "error")), false,
    "OBJ06 now uses the registered plant puzzle and must pass validation");
  for (const objectiveId of [
    "QUEST_CH04_MAIN_001_OBJ_01",
    "QUEST_CH04_MAIN_001_OBJ_02",
    "QUEST_CH04_MAIN_001_OBJ_03",
    "QUEST_CH04_MAIN_001_OBJ_13",
  ]) {
    assert.equal(chapterFourEntry.objectives[objectiveId].completed, true, objectiveId);
  }
  assert.ok(chapterFourStageTwo.inventory.T0004 >= 1);
  assert.ok(chapterFourStageTwo.inventory.R0004 >= 1);
  assert.ok(chapterFourStageTwo.inventory.R0005 >= 1);
  assert.ok(chapterFourStageTwo.story.completedEventIds.includes("chapter04-section-3"));
  assert.ok(chapterFourStageTwo.story.completedEventIds.includes("chapter04-section-1"));
  assert.equal(
    chapterFourEntry.objectiveCompletionRules["chapter04-preparation-complete"].completed,
    true,
  );

  const replayedFlows = [];
  const manager = new QuestRuntimeManager(questDocument, {
    objectiveCompletionRules: QUEST_OBJECTIVE_COMPLETION_RULES,
    scheduleQuestStart: (_delay, callback) => callback(),
    runEventFlow: (flowId) => {
      replayedFlows.push(flowId);
      return true;
    },
  });
  manager.replaceSaveData(chapterFourStageTwo.questSave, false);
  manager.handleEvent({
    type: "interactionSucceeded",
    targetId: "scene6-interaction-009",
    eventId: "debug-stage-two-first-interaction",
  });
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(replayedFlows.includes("chapter04-section-1"), false);
});

test("jumping to a stage with a start event plays it, so its locked objectives can open", async () => {
  const questId = "QUEST_CH04_MAIN_001";
  const direct = build({ kind: "goto", questRef: questId });
  const previous = build({ kind: "goto", questRef: "QUEST_CH03_MAIN_006", stageRef: "3" });
  // The opening may already have been played earlier in this story: it must not stay "once" completed.
  const next = build({ kind: "stage-next" }, { ...createState(), ...previous,
    story: { ...previous.story, completedEventIds: [...previous.story.completedEventIds, CHAPTER04_START_FLOW_ID] } });
  for (const plan of [direct, next]) {
    assert.equal(plan.targetStageId, `${questId}_STAGE_01`);
    const completed = new Set(plan.story.completedEventIds), dialogues = [], runs = [];
    let manager = null;
    const flows = new ChapterFlowManager({
      setInputLocked() {}, setBlack() {}, fadeToBlack() {}, fadeFromBlack() {}, showCenteredText() {},
      hideCenteredText() {}, cancelDialogue() {},
      playDialogue: async (id) => { dialogues.push(id); return { completed: true }; },
      activateObjective: (id) => { manager.activateObjective(id, CHAPTER04_START_FLOW_ID); },
      markCompleted: (id) => completed.add(id),
      isCompleted: (id) => completed.has(id),
    });
    manager = new QuestRuntimeManager(questDocument, {
      objectiveCompletionRules: QUEST_OBJECTIVE_COMPLETION_RULES,
      // Same definition as the game, without its pauses.
      runEventFlow: (id) => {
        const flow = QUEST_STAGE_EVENT_FLOWS[id];
        if (!flow) return true;
        const run = flows.run({ ...flow, actions: flow.actions.filter(action => action.type !== "wait") });
        runs.push(run);
        return run;
      },
    });
    manager.replaceSaveData(plan.questSave, false);
    // In the game the first jump also runs Item All, which includes the detector.
    manager.syncCurrentInventory({ ...plan.inventory, T0004: 1 }, false);
    assert.equal(manager.isObjectiveInProgress(questId, `${questId}_OBJ_03`), false);
    assert.equal(manager.runPendingStageStart(questId), true);
    assert.equal(manager.runPendingStageStart(questId), false, "only once per jump");
    await Promise.all(runs);
    assert.deepEqual(dialogues, [CHAPTER04_START_DIALOGUE_ID]);
    assert.equal(manager.getObjectiveProgress(questId, `${questId}_OBJ_02`).completed, true, "Item All already gave the detector");
    assert.equal(manager.isObjectiveInProgress(questId, `${questId}_OBJ_03`), true);
  }
  assert.match(movementLabSource, /manager\.runPendingStageStart\(plan\.targetQuestId\)/);
});

test("jumping to a stage without a start event still replays nothing", () => {
  for (const quest of questDocument.quests.filter(quest => quest.type === "main")) {
    quest.stages.forEach((stage, index) => {
      if (stage.startEventFlowId) return;
      const plan = build({ kind: "goto", questRef: quest.id, stageRef: String(index + 1) });
      assert.equal(plan.questSave.quests[quest.id].stageStartEventExecutedForId, stage.id);
      const manager = new QuestRuntimeManager(questDocument, { runEventFlow: () => assert.fail(stage.id) });
      manager.replaceSaveData(plan.questSave, false);
      assert.equal(manager.runPendingStageStart(quest.id), false);
    });
  }
});

test("Chapter 3 Quest 6 Stage 2 materializes the implicit chain and required welding items", () => {
  const plan = build({ kind: "goto", questRef: "QUEST_CH03_MAIN_006", stageRef: "2" });
  assert.deepEqual(plan.completedQuestIds, [
    "QUEST_CH03_MAIN_001",
    "QUEST_CH03_MAIN_002",
    "QUEST_CH03_MAIN_003",
    "QUEST_CH03_MAIN_004",
    "QUEST_CH03_MAIN_005",
  ]);
  assert.equal(plan.targetStageId, "QUEST_CH03_MAIN_006_STAGE_02");
  assert.equal(plan.questSave.quests.QUEST_CH03_MAIN_006.state, "active");
  assert.equal(plan.questSave.quests.QUEST_CH03_MAIN_006.objectives.QUEST_CH03_MAIN_006_OBJ_01.completed, true);
  assert.equal(plan.inventory.R0013, undefined);
  assert.equal(plan.inventory.R0014, undefined);
  assert.equal(plan.inventory.R0015, undefined);
  assert.equal(plan.inventory.T0007, 1);
  assert.equal(plan.inventory.R0009, 1);
  assert.equal(plan.campPowerCurrent, 7);
  assert.ok(plan.interactionUsage.completedOnceIds.includes("scene3-interaction-023"));
});

test("Chapter 3 Quest 6 Stage 3 settles welding and section-8 before enabling calibration", () => {
  const plan = build({ kind: "goto", questRef: "QUEST_CH03_MAIN_006", stageRef: "3" });
  assert.equal(plan.targetStageId, "QUEST_CH03_MAIN_006_STAGE_03");
  assert.equal(
    plan.questSave.quests.QUEST_CH03_MAIN_006.objectives
      .QUEST_CH03_MAIN_006_OBJ_04.completed,
    true,
  );
  assert.ok(plan.interactionUsage.completedOnceIds.includes("scene3-interaction-024"));
  assert.ok(plan.story.completedEventIds.includes("chapter03-section-8"));
  assert.equal(
    plan.questSave.quests.QUEST_CH03_MAIN_006.objectives
      .QUEST_CH03_MAIN_006_OBJ_05.completed,
    false,
  );
});

test("explicit Scenario metadata covers interaction, survival, time, spawn, and teleport state", () => {
  const state = createState();
  const plan = buildQuestDebugScenarioPlan(
    questDocument,
    { kind: "goto", questRef: "QUEST_CH03_MAIN_001" },
    state,
    {
      itemSurvivalEffects: survivalEffects,
      metadata: [{
        questId: "QUEST_CH03_MAIN_001",
        startOutcome: {
          completedInteractionIds: ["interaction-008"],
          survivalValues: { stamina: 65, spirit: 72 },
          gameMinutes: 1234,
          worldSpawns: [{ itemId: "R0009", quantity: 2 }],
          teleportPointId: "scene3-map-center",
        },
      }],
    },
  );
  assert.ok(plan.interactionUsage.completedOnceIds.includes("interaction-008"));
  assert.equal(plan.survival.values.stamina, 65);
  assert.equal(plan.survival.values.spirit, 72);
  assert.equal(plan.survival.gameMinutes, 1234);
  assert.deepEqual(plan.worldSpawns, [{ itemId: "R0009", quantity: 2 }]);
  assert.equal(plan.teleportPointId, "scene3-map-center");
});

test("Quest Next advances from the current active main quest", () => {
  const first = build({ kind: "goto", questRef: "QUEST_CH03_MAIN_001" });
  const next = build(
    { kind: "next" },
    {
      ...createState(),
      questSave: first.questSave,
      inventory: first.inventory,
      survival: first.survival,
      story: first.story,
      interactionUsage: first.interactionUsage,
      campPowerCurrent: first.campPowerCurrent,
    },
  );
  assert.equal(next.targetQuestId, "QUEST_CH03_MAIN_002");
  assert.equal(next.questSave.quests.QUEST_CH03_MAIN_001.state, "completed");
  assert.equal(next.questSave.quests.QUEST_CH03_MAIN_002.state, "active");
});

test("Quest Next does not reapply outcomes from quests already completed in the save", () => {
  const state = createState();
  state.survival.values.thirst = 40;
  const first = build({ kind: "goto", questRef: "QUEST_CH03_MAIN_001" }, state);
  const toSecond = build({ kind: "next" }, {
    ...state,
    questSave: first.questSave,
    inventory: first.inventory,
    survival: first.survival,
    story: first.story,
    interactionUsage: first.interactionUsage,
  });
  const toThird = build({ kind: "next" }, {
    ...state,
    questSave: toSecond.questSave,
    inventory: toSecond.inventory,
    survival: toSecond.survival,
    story: toSecond.story,
    interactionUsage: toSecond.interactionUsage,
  });
  assert.equal(toThird.survival.values.thirst, 70);
  const toFourth = build({ kind: "next" }, {
    ...state,
    questSave: toThird.questSave,
    inventory: toThird.inventory,
    survival: toThird.survival,
    story: toThird.story,
    interactionUsage: toThird.interactionUsage,
  });
  assert.equal(toFourth.survival.values.thirst, 70);
});

test("scenario snapshot can replace runtime state without firing start/completion callbacks", () => {
  const plan = build({ kind: "goto", questRef: "QUEST_CH03_MAIN_005", stageRef: "3" });
  const starts = [];
  const completions = [];
  const changes = [];
  const manager = new QuestRuntimeManager(questDocument, {
    onQuestStarted: (questId) => starts.push(questId),
    onQuestCompleted: (questId) => completions.push(questId),
    onStateChanged: (questId) => changes.push(questId),
  });
  manager.replaceSaveData(plan.questSave);
  assert.equal(manager.getQuestState("QUEST_CH03_MAIN_005"), "active");
  assert.equal(manager.getCurrentStage("QUEST_CH03_MAIN_005"), "QUEST_CH03_MAIN_005_STAGE_02B");
  assert.deepEqual(starts, []);
  assert.deepEqual(completions, []);
  assert.equal(changes.length, questDocument.quests.length);
});

test("validator reports malformed quest references while keeping valid scenarios usable", () => {
  const interactionIds = new Set(
    sceneDocuments.flatMap((scene) => (scene.interactables ?? []).map((entry) => entry.id)),
  );
  const issues = validateQuestDebugConfiguration(questDocument, undefined, {
    interactionIds,
    itemIds: new Set(ITEM_DEFINITIONS.map((item) => item.id)),
  });
  assert.equal(
    issues.some(
      (issue) =>
        issue.code === "missing-objective-target" &&
        issue.objectiveId === "QUEST_CH03_MAIN_006_OBJ_05",
    ),
    false,
  );
  assert.equal(
    issues.some(
      (issue) =>
        issue.severity === "error" &&
        issue.objectiveId === "QUEST_CH04_MAIN_001_OBJ_04",
    ),
    false,
  );
  assert.equal(
    issues.some(
      (issue) =>
        issue.severity === "warning" &&
        issue.code === "missing-objective-target" &&
        issue.objectiveId === "QUEST_CH04_MAIN_001_OBJ_05",
    ),
    false,
  );
  assert.equal(
    issues.some((issue) => issue.code === "unknown-scenario-item"),
    false,
  );
});

test("unfinished targets are warnings for every activation mode; unknown IDs remain errors", () => {
  for (const type of ["interactionSucceeded", "collectItem"]) {
    for (const activationMode of ["immediate", "event", "objectiveCompleted"]) {
      const document = structuredClone(questDocument);
      const quest = document.quests.find(q => q.id === "QUEST_CH04_MAIN_001");
      const objective = quest.stages.flatMap(stage => stage.objectives).find(o => o.id === "QUEST_CH04_MAIN_001_OBJ_06");
      Object.assign(objective, { type, activationMode, activationEventId: "configured-trigger", targetId: "", targetIds: [] });
      const context = { interactionIds: new Set(), itemIds: new Set() };
      let issues = validateQuestDebugConfiguration(document, [], context)
        .filter(issue => issue.objectiveId === objective.id);
      assert.equal(issues.find(issue => issue.code === "missing-objective-target")?.severity, "warning");
      objective.targetId = "nonexistent-id";
      issues = validateQuestDebugConfiguration(document, [], context)
        .filter(issue => issue.objectiveId === objective.id);
      assert.ok(issues.some(issue => issue.severity === "error"));
    }
  }
});

test("registered plant puzzle passes Debug validation even though it is not an Interaction ID", () => {
  const interactionIds = new Set(sceneDocuments.flatMap(scene => (scene.interactables ?? []).map(entry => entry.id)));
  assert.equal(interactionIds.has(PLANT_PUZZLE_ID), false);
  for (const context of [{ interactionIds }, { interactionIds, puzzleIds: new Set([PLANT_PUZZLE_ID]) }]) {
    const issues = validateQuestDebugConfiguration(questDocument, undefined, { ...context, itemIds: new Set(ITEM_DEFINITIONS.map(item => item.id)) });
    assert.equal(issues.some(issue => issue.objectiveId === "QUEST_CH04_MAIN_001_OBJ_20" && issue.severity === "error"), false);
  }
  assert.match(movementLabSource, /puzzleIds: new Set\(\[PLANT_PUZZLE_ID(?:, [A-Z_]+)*\]\)/);
});

test("puzzle validation retains legacy Interaction targets but rejects unknown puzzle IDs and warns on empty targets", () => {
  const document = structuredClone(questDocument);
  const objective = document.quests.find(quest => quest.id === "QUEST_CH04_MAIN_001").stages
    .flatMap(stage => stage.objectives).find(entry => entry.id === "QUEST_CH04_MAIN_001_OBJ_20");
  const context = { interactionIds: new Set(["legacy-puzzle-interaction"]), puzzleIds: new Set([PLANT_PUZZLE_ID]) };
  for (const id of [PLANT_PUZZLE_ID, "legacy-puzzle-interaction"]) {
    objective.targetId = id;
    assert.equal(validateQuestDebugConfiguration(document, [], context).some(issue => issue.objectiveId === objective.id && issue.severity === "error"), false);
  }
  objective.targetId = "nonexistent-puzzle";
  let issues = validateQuestDebugConfiguration(document, [], context).filter(issue => issue.objectiveId === objective.id);
  assert.equal(issues.find(issue => issue.code === "unknown-objective-puzzle")?.severity, "error");
  assert.equal(issues.some(issue => issue.code === "unknown-objective-interaction"), false);
  objective.targetId = "";
  issues = validateQuestDebugConfiguration(document, [], context).filter(issue => issue.objectiveId === objective.id);
  assert.equal(issues.find(issue => issue.code === "missing-objective-target")?.severity, "warning");
  objective.type = "interactionSucceeded"; objective.targetId = PLANT_PUZZLE_ID;
  issues = validateQuestDebugConfiguration(document, [], context).filter(issue => issue.objectiveId === objective.id);
  assert.equal(issues.find(issue => issue.code === "unknown-objective-interaction")?.severity, "error");
});

test("Chapter 4 Stage 2 Debug Next enters Stage 3 without the unrelated OBJ20 puzzle blocking its validation gate", () => {
  const current = build({ kind: "goto", questRef: "QUEST_CH04_MAIN_001", stageRef: "2" });
  const plan = build({ kind: "stage-next" }, { ...createState(), ...current });
  assert.equal(plan.targetStageId, "QUEST_CH04_MAIN_001_STAGE_03");
  const entry = plan.questSave.quests.QUEST_CH04_MAIN_001;
  assert.equal(entry.objectives.QUEST_CH04_MAIN_001_OBJ_04.completed, true);
  assert.equal(entry.objectives.QUEST_CH04_MAIN_001_OBJ_05.completed, true);
  assert.equal(entry.objectives.QUEST_CH04_MAIN_001_OBJ_20.completed, false);
  assert.equal(entry.objectives.QUEST_CH04_MAIN_001_OBJ_06.unlocked, true);
  assert.equal(entry.objectives.QUEST_CH04_MAIN_001_OBJ_20.unlocked, false);
  const context = { itemIds: new Set(ITEM_DEFINITIONS.map(item => item.id)),
    interactionIds: new Set(sceneDocuments.flatMap(scene => (scene.interactables ?? []).map(item => item.id))),
    puzzleIds: new Set([PLANT_PUZZLE_ID]) };
  const completedQuestIds = new Set(plan.completedQuestIds);
  const blockingIssues = validateQuestDebugConfiguration(questDocument, undefined, context).filter(issue =>
    issue.severity === "error" && (completedQuestIds.has(issue.questId) ||
      (issue.questId === plan.targetQuestId && (!issue.stageId || issue.stageId === plan.targetStageId))));
  assert.deepEqual(blockingIssues, []);
  const manager = new QuestRuntimeManager(questDocument, {});
  manager.replaceSaveData(plan.questSave, false);
  assert.equal(manager.getCurrentStage(plan.targetQuestId), plan.targetStageId);
  assert.equal(manager.getObjectiveProgress(plan.targetQuestId, "QUEST_CH04_MAIN_001_OBJ_20").completed, false);
  assert.equal(manager.isObjectiveInProgress(plan.targetQuestId, "QUEST_CH04_MAIN_001_OBJ_06"), true);
  assert.equal(manager.isObjectiveInProgress(plan.targetQuestId, "QUEST_CH04_MAIN_001_OBJ_20"), false);
});

test("skipping the shared plant puzzle does not invent completed Interaction usage for its puzzle ID", () => {
  const plan = build({ kind: "goto", questRef: "QUEST_CH04_MAIN_001", stageRef: "4" });
  assert.equal(plan.questSave.quests.QUEST_CH04_MAIN_001.objectives.QUEST_CH04_MAIN_001_OBJ_20.completed, true);
  assert.equal(plan.interactionUsage.completedOnceIds.includes(PLANT_PUZZLE_ID), false);
  assert.equal(plan.interactionUsage.counts[PLANT_PUZZLE_ID], undefined);
});


test("plant OBJ20 waits for section 8 completion and is independent of the later return-to-camp objective", () => {
  const questId = "QUEST_CH04_MAIN_001";
  const quest = questDocument.quests.find(quest => quest.id === questId);
  const ids = quest.stages.flatMap(stage => stage.objectives.map(objective => objective.id));
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(quest.stages.find(stage => stage.id.endsWith("_05")).objectives[0].id, questId + "_OBJ_21");
  const plan = build({ kind: "goto", questRef: questId, stageRef: "3" });
  const manager = new QuestRuntimeManager(questDocument, {}, plan.questSave);
  assert.equal(manager.isObjectiveInProgress(questId, questId + "_OBJ_20"), false);
  manager.activateObjective(questId + "_OBJ_18");
  assert.equal(manager.isObjectiveInProgress(questId, questId + "_OBJ_20"), false);
  manager.handleEvent({ type: "customQuestProgressAdded", targetId: "chapter04-glow-stick-crafted", amount: 2, eventId: "test-crafted-two" });
  assert.equal(manager.getObjectiveProgress(questId, questId + "_OBJ_18").completed, true);
  assert.equal(manager.isObjectiveInProgress(questId, questId + "_OBJ_20"), false);
  manager.handleEvent({ type: "dialogueCompleted", targetId: "chapter04-section-8", eventId: "test-crafting-return-dialogue" });
  assert.equal(manager.isObjectiveInProgress(questId, questId + "_OBJ_20"), true);
});

test("untouched OBJ20 from the duplicated-ID save is re-locked on restore", () => {
  const questId = "QUEST_CH04_MAIN_001";
  const plan = build({ kind: "goto", questRef: questId, stageRef: "3" });
  Object.assign(plan.questSave.quests[questId].objectives[questId + "_OBJ_20"], {
    unlocked: true, state: "active", activationDefinitionKey: "immediate",
  });
  const manager = new QuestRuntimeManager(questDocument, {}, plan.questSave);
  assert.equal(manager.isObjectiveInProgress(questId, questId + "_OBJ_06"), true);
  assert.equal(manager.isObjectiveInProgress(questId, questId + "_OBJ_20"), false);
});

test("duplicate IDs across quest stages produce a quest-wide blocking validation error", () => {
  const document = structuredClone(questDocument), questId = "QUEST_CH04_MAIN_001";
  const quest = document.quests.find(quest => quest.id === questId);
  quest.stages.find(stage => stage.id.endsWith("_05")).objectives[0].id = questId + "_OBJ_20";
  const issues = validateQuestDebugConfiguration(document, []);
  const duplicate = issues.find(issue => issue.code === "duplicate-objective-id");
  assert.equal(duplicate?.severity, "error");
  assert.equal(duplicate?.questId, questId);
  assert.equal(duplicate?.objectiveId, questId + "_OBJ_20");
  assert.equal(duplicate?.stageId, undefined, "must block debug entry even when the duplicate is in a future stage");
  assert.equal(validateQuestDebugConfiguration(questDocument, []).some(issue => issue.code === "duplicate-objective-id"), false);
});

test("Quest Stage Next keeps completed dialogue history; Goto starts fresh", () => {
  const firstStage = build({ kind: "goto", questRef: "QUEST_CH03_MAIN_005", stageRef: "1" });
  const questSave = { ...firstStage.questSave, completedDialogueIds: ["chapter02-start"] };
  const state = {
    ...createState(),
    questSave,
    inventory: firstStage.inventory,
    survival: firstStage.survival,
    story: firstStage.story,
    interactionUsage: firstStage.interactionUsage,
    campPowerCurrent: firstStage.campPowerCurrent,
  };
  assert.deepEqual(build({ kind: "stage-next" }, state).questSave.completedDialogueIds, ["chapter02-start"]);
  assert.equal(build({ kind: "goto", questRef: "QUEST_CH03_MAIN_005", stageRef: "1" }, state).questSave.completedDialogueIds, undefined);
});
