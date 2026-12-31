import { easeCutsceneCamera } from "./cutscene.ts";

/** 對話的鏡頭遠近：每句台詞可各自設定，換到下一句時用這個秒數轉過去 */
export const DIALOGUE_CAMERA_ZOOM_SECONDS = 0.5;
/** 可填的百分比；章節腳本編輯器（DialogueEditorForm.cs）用同一組上下限 */
export const DIALOGUE_CAMERA_ZOOM_RANGE = [-50, 150] as const;

type ZoomLine = { cameraZoomPercent?: unknown };
type ZoomPlayback = { lineIndex: number; interactable: { dialogue?: { lines: readonly ZoomLine[] } | null } } | null;

/** 播放中的這一句要的鏡頭倍率（1＝標準）；沒有對話、沒設定都是標準 */
export function getDialogueCameraZoom(playback: ZoomPlayback): number {
  const percent = playback?.interactable.dialogue?.lines[playback.lineIndex]?.cameraZoomPercent;
  if (typeof percent !== "number" || !Number.isFinite(percent)) return 1;
  return 1 + Math.min(DIALOGUE_CAMERA_ZOOM_RANGE[1], Math.max(DIALOGUE_CAMERA_ZOOM_RANGE[0], percent)) / 100;
}

/** 每格推進一次；目標沒變就不動，途中換目標就從目前的遠近接著轉。instant：畫面全黑時直接到位 */
export function createDialogueCameraZoom() {
  let factor = 1, from = 1, to = 1, elapsed = DIALOGUE_CAMERA_ZOOM_SECONDS;
  return (deltaTime: number, target: number, instant = false) => {
    if (target !== to) { from = factor; to = target; elapsed = 0; }
    elapsed = instant ? DIALOGUE_CAMERA_ZOOM_SECONDS : Math.min(DIALOGUE_CAMERA_ZOOM_SECONDS, elapsed + deltaTime);
    factor = elapsed >= DIALOGUE_CAMERA_ZOOM_SECONDS ? to
      : from + (to - from) * easeCutsceneCamera(elapsed / DIALOGUE_CAMERA_ZOOM_SECONDS);
    return factor;
  };
}

/** 鏡頭中心在一個方向上的位置：盡量對準角色，但畫面不超出地圖 */
export function getCameraCoordinate(playerCoordinate: number, viewportSize: number, worldSize: number, zoom: number) {
  const visibleWorldSize = viewportSize / zoom;
  if (visibleWorldSize >= worldSize) return worldSize / 2;
  return Math.max(visibleWorldSize / 2, Math.min(worldSize - visibleWorldSize / 2, playerCoordinate));
}

/** 對話縮放中的鏡頭位置：停在標準遠近時的位置，只有拉遠會露出地圖外時才往內讓 */
export function getZoomedCameraCoordinate(
  playerCoordinate: number, viewportSize: number, worldSize: number, standardZoom: number, zoom: number,
) {
  return getCameraCoordinate(
    getCameraCoordinate(playerCoordinate, viewportSize, worldSize, standardZoom), viewportSize, worldSize, zoom,
  );
}
