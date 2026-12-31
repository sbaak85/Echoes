import assert from "node:assert/strict";
import test from "node:test";
import { createDialogueCameraZoom, getDialogueCameraZoom, getZoomedCameraCoordinate } from "../app/dialogue-camera-zoom.ts";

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
