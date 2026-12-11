/**
 * NPC 走路動態的專案預設值（依角色 id）。
 *
 * - animationRate：走路動作播放倍數（1＝走路圖原本的 fps）
 * - moveRate：位移速度倍數（1＝依走路圖步幅換算的自然速度，腳不滑步）
 *   兩者相同時腳步與位移一致；位移大於動作時腳會略微滑步。
 *
 * 本機開發時可在遊戲內由「選項 → 進階」調整並寫回此檔案；
 * 寫入後請連同其他專案修改一起 Commit／Push。
 */
export const NPC_WALK_PROJECT_CONFIG = {
  echo: { animationRate: 1.75, moveRate: 8 },
} as const;

export type NpcWalkTuning = { animationRate: number; moveRate: number };
export const NPC_WALK_ANIMATION_RATE_RANGE = [0.25, 4] as const;
export const NPC_WALK_MOVE_RATE_RANGE = [0.25, 10] as const;
export const NPC_WALK_TUNING_STEP = 0.05;

/** 範圍外或非數字回傳 null（寫入前驗證用） */
export function normalizeNpcWalkTuning(source: unknown): NpcWalkTuning | null {
  if (!source || typeof source !== "object") return null;
  const value = source as Partial<NpcWalkTuning>;
  const read = (input: unknown, [minimum, maximum]: readonly [number, number]) => {
    const numeric = Number(input);
    if (!Number.isFinite(numeric)) return null;
    const rounded = Math.round(numeric / NPC_WALK_TUNING_STEP) * NPC_WALK_TUNING_STEP;
    const fixed = Number(rounded.toFixed(2));
    return fixed >= minimum && fixed <= maximum ? fixed : null;
  };
  const animationRate = read(value.animationRate, NPC_WALK_ANIMATION_RATE_RANGE);
  const moveRate = read(value.moveRate, NPC_WALK_MOVE_RATE_RANGE);
  return animationRate === null || moveRate === null ? null : { animationRate, moveRate };
}

export function getNpcWalkTuning(characterId: string): NpcWalkTuning {
  return (NPC_WALK_PROJECT_CONFIG as Record<string, NpcWalkTuning>)[characterId] ?? { animationRate: 1, moveRate: 1 };
}
