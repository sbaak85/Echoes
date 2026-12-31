import type { World3dPosture } from "./world3d";

/** 第三章開場（3D 版）：主角受傷半躺，播到這句台詞時起身，之後站立待機 */
export const CHAPTER03_OPENING_DIALOGUE_ID = "chapter03-section-1";
export const CHAPTER03_RISE_LINE_ID = "chapter03-section-1-line-002";

type OpeningMoment = {
  /** 第三章開場流程進行中 */
  active: boolean;
  /** 長按略過劇情：畫面正被黑幕蓋住 */
  skipping: boolean;
  playback: {
    dialogueId: string; lineIndex: number;
    interactable: { dialogue?: { lines: readonly { lineId?: string }[] } | null };
  } | null;
};

/** 每一格問一次主角該是什麼姿勢；一旦起身就不會再躺回去。null＝開場以外，不干涉 */
export function createChapter03OpeningPosture() {
  let up = false;
  return ({ active, skipping, playback }: OpeningMoment): World3dPosture | null => {
    if (!active) { up = false; return null; }
    if (skipping) { up = true; return "stand"; }
    if (!up && playback?.dialogueId === CHAPTER03_OPENING_DIALOGUE_ID) {
      const lines = playback.interactable.dialogue?.lines ?? [];
      up = playback.lineIndex >= lines.findIndex((line) => line.lineId === CHAPTER03_RISE_LINE_ID);
    }
    return up ? "rise" : "injured";
  };
}
