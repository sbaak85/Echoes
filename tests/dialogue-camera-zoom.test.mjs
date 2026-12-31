import assert from "node:assert/strict";
import test from "node:test";
import {
  createDialogueCameraTarget, createDialogueCameraZoom, DIALOGUE_CAMERA_LEAD_INS, getDialogueCameraZoom, getZoomedCameraCoordinate,
} from "../app/dialogue-camera-zoom.ts";
import { CHAPTER_3_SECTION_1_DIALOGUE_ID, CHAPTER_3_START_FLOW_ID, STORY_DIALOGUES, STORY_EVENT_FLOWS } from "../app/story-content.ts";

const at = (lineIndex, ...percents) => ({
  lineIndex, interactable: { dialogue: { lines: percents.map((cameraZoomPercent) => ({ text: "字", cameraZoomPercent })) } },
});
const run = (zoom, target, seconds) => {
  let factor = 1;
  for (let i = 0; i < Math.round(seconds * 60); i++) factor = zoom(1 / 60, target);
  return factor;
};

test("每句台詞的鏡頭倍率：沒對話、沒勾選都是標準，超出範圍會收回來", () => {
  assert.equal(getDialogueCameraZoom(null), 1);
  assert.equal(getDialogueCameraZoom(at(0, undefined)), 1);
  assert.equal(getDialogueCameraZoom(at(0, 20)), 1.2);
  assert.equal(getDialogueCameraZoom(at(1, 20, -20)), 0.8);
  assert.equal(getDialogueCameraZoom(at(0, 999)), 2.5);
  assert.equal(getDialogueCameraZoom(at(0, -999)), 0.5);
  assert.equal(getDialogueCameraZoom(at(0, "20")), 1);
});

test("20% → 標準 → 30%：每次用 0.5 秒轉過去，中途是平順的", () => {
  const zoom = createDialogueCameraZoom();
  assert.ok(Math.abs(run(zoom, 1.2, 0.25) - 1.1) < 0.01);
  assert.equal(run(zoom, 1.2, 0.3), 1.2);
  assert.ok(Math.abs(run(zoom, 1, 0.25) - 1.1) < 0.01);
  assert.equal(run(zoom, 1, 0.3), 1);
  assert.equal(run(zoom, 1.3, 0.55), 1.3);
});

test("下一句設定相同：鏡頭不動；最後一句之後回到標準", () => {
  const zoom = createDialogueCameraZoom();
  run(zoom, 1.2, 1);
  for (const lineIndex of [0, 1]) assert.equal(zoom(1 / 60, getDialogueCameraZoom(at(lineIndex, 20, 20))), 1.2);
  assert.ok(zoom(1 / 60, getDialogueCameraZoom(null)) < 1.2);
  assert.equal(run(zoom, 1, 0.55), 1);
});

test("轉到一半就換句：從目前的遠近接著轉，不會跳；全黑時直接到位", () => {
  const zoom = createDialogueCameraZoom();
  const half = run(zoom, 1.5, 0.25);
  assert.ok(Math.abs(zoom(1 / 60, 1) - half) < 0.01);
  assert.equal(zoom(1 / 60, 1.5, true), 1.5);
});

test("第三章開場特例：section-1 開始前就停在它第一句的遠近，播完才回標準", () => {
  const flowId = CHAPTER_3_START_FLOW_ID, opening = CHAPTER_3_SECTION_1_DIALOGUE_ID;
  const scripts = { [opening]: { lines: [{ cameraZoomPercent: 20 }, {}, { cameraZoomPercent: 30 }] }, before: { lines: [{}] } };
  const target = createDialogueCameraTarget();
  const at = (dialogueId, lineIndex = 0, rest = {}) => target({ flowId, skipping: false, getDialogue: (id) => scripts[id],
    playback: dialogueId ? { dialogueId, lineIndex, interactable: { dialogue: scripts[dialogueId] } } : null, ...rest });
  assert.equal(at(null), 1.2);
  assert.equal(at("before"), 1, "前一段對話照它自己的設定");
  assert.equal(at(null), 1.2, "兩段之間的空檔與淡入");
  assert.equal(at(opening, 0), 1.2);
  assert.equal(at(opening, 1), 1, "開始之後照每一句的設定");
  assert.equal(at(opening, 2), 1.3);
  assert.equal(at(null), 1, "播完回標準，不會又拉近");
  assert.equal(at(null, 0, { flowId: null }), 1);
  // 重新開始第三章：再來一次
  assert.equal(at(null), 1.2);
  // 長按略過：對話不會播了，之後都是標準
  assert.equal(at(null, 0, { skipping: true }), 1);
  assert.equal(at(null), 1);
});

test("沒列入特例的流程不受影響；清單裡的流程會播到指定的對話，第一句有設定鏡頭", () => {
  const getDialogue = (id) => STORY_DIALOGUES[id];
  const target = createDialogueCameraTarget();
  assert.equal(target({ flowId: "chapter04-start-flow", skipping: false, playback: null, getDialogue }), 1);
  assert.equal(target({ flowId: null, skipping: false, playback: null, getDialogue }), 1);
  for (const { flowId, dialogueId } of DIALOGUE_CAMERA_LEAD_INS) {
    assert.ok(STORY_EVENT_FLOWS[flowId].actions.some((action) => action.type === "playDialogue" && action.dialogueId === dialogueId));
    assert.notEqual(createDialogueCameraTarget()({ flowId, skipping: false, playback: null, getDialogue }), 1);
  }
});

test("角色靠近地圖邊緣：拉近時鏡頭停在原位，不往角色移；拉遠才為了不露出地圖外往內讓", () => {
  // 地圖 1000、畫面標準時看得到 400：鏡頭中心只能在 200～800
  const at = (player, zoom) => getZoomedCameraCoordinate(player, 400, 1000, 1, zoom);
  for (const zoom of [1, 1.2, 1.5, 2.5]) {
    assert.equal(at(50, zoom), 200);
    assert.equal(at(980, zoom), 800);
    assert.equal(at(500, zoom), 500);
  }
  assert.equal(at(50, 0.8), 250);
  assert.equal(at(500, 0.8), 500);
});
