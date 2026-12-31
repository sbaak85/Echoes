import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { CHAPTER03_OPENING_DIALOGUE_ID, CHAPTER03_RISE_LINE_ID, createChapter03OpeningPosture } from "../app/chapter03-opening.ts";
import { CHAPTER_3_START_DIALOGUE_ID, STORY_DIALOGUES } from "../app/story-content.ts";

const dialogue = STORY_DIALOGUES[CHAPTER03_OPENING_DIALOGUE_ID];
const at = (lineIndex, dialogueId = CHAPTER03_OPENING_DIALOGUE_ID) => ({ dialogueId, lineIndex, interactable: { dialogue: STORY_DIALOGUES[dialogueId] } });
const on = { active: true, skipping: false, playback: null };

test("第三章開場：半躺到 line-002 才起身，之後不會再躺回去", () => {
  const posture = createChapter03OpeningPosture();
  assert.equal(dialogue.lines[1].lineId, CHAPTER03_RISE_LINE_ID);
  assert.equal(posture(on), "injured");
  assert.equal(posture({ ...on, playback: at(3, CHAPTER_3_START_DIALOGUE_ID) }), "injured");
  assert.equal(posture({ ...on, playback: at(0) }), "injured");
  assert.equal(posture({ ...on, playback: at(1) }), "rise");
  assert.equal(posture({ ...on, playback: at(4) }), "rise");
  // 對話結束、流程收尾的那幾格
  assert.equal(posture(on), "rise");
  assert.equal(posture({ ...on, active: false }), null);
});

test("第三章開場：略過劇情時直接站好；開場以外不干涉姿勢", () => {
  const posture = createChapter03OpeningPosture();
  assert.equal(posture({ ...on, active: false, playback: at(0) }), null);
  assert.equal(posture(on), "injured");
  assert.equal(posture({ ...on, skipping: true }), "stand");
  assert.notEqual(posture(on), "injured");
});

test("遊戲用的 Holt 模型帶有受傷半躺與起身兩段動作", () => {
  const { clips } = JSON.parse(readFileSync(new URL("../scenes-3d/_shared/holt/Holt-game.json", import.meta.url), "utf8"));
  assert.equal(clips.InjuredIdle.cyclic, true);
  assert.equal(clips.InjuredIdle_to_Idle_b.cyclic, false);
});
