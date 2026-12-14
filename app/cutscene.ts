// 劇情演出時間軸（劇情觸發區的 `cutscene`）：踩到觸發區後依序排程鏡頭、NPC、畫面、聲音、對話等步驟。
// 格式見 docs/scene-format.md「劇情觸發區的演出時間軸」，由 MapEditor 劇情觸發區側欄的「演出時間軸…」編輯。
//
// 排程規則（像簡化的時間軸）：
// - 每個步驟在「前一個步驟開始」之後再等 delaySeconds 秒開始；
// - 勾了 wait（等待完成）的步驟，下一個步驟要等它做完才開始算 delaySeconds；
// - 全部步驟（包含沒等待的）都結束後演出才結束，最後自動解除鎖定、收起黑邊、鏡頭回到主角。
// 跳過演出時，還沒開始的步驟用「直接套用結果」的方式執行（NPC 直接到終點、旗標照設、鏡頭與畫面效果略過）。

export const CUTSCENE_STEP_TYPES = [
  "wait",
  "dialogue",
  "cameraMove",
  "cameraReturn",
  "cameraShake",
  "npcAction",
  "npcWalk",
  "npcFace",
  "npcVisible",
  "playerFace",
  "fadeToBlack",
  "fadeFromBlack",
  "flashWhite",
  "letterbox",
  "subtitle",
  "audio",
  "bgm",
  "setFlag",
  "startQuest",
  "activateObjective",
] as const;
export type CutsceneStepType = typeof CUTSCENE_STEP_TYPES[number];
export type CutsceneCameraTarget = "player" | "npc" | "point";
export const CUTSCENE_DIRECTIONS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"] as const;
export type CutsceneDirection = typeof CUTSCENE_DIRECTIONS[number];

/** 鏡頭縮放倍率範圍（1＝一般大小，只放大，避免露出地圖外） */
export const CUTSCENE_ZOOM_RANGE = [1, 2.5] as const;

export type CutsceneStep = {
  type: CutsceneStepType;
  /** 前一個步驟開始（或等待完成）後再等幾秒才開始 */
  delaySeconds: number;
  /** 等它做完才往下排下一個步驟 */
  wait: boolean;
  npcId?: string;
  actionId?: string;
  /** npcAction：立即打斷目前動作（沒勾＝目前是循環動作時，等這一輪播完再接） */
  interrupt?: boolean;
  /** npcAction：循環播放（直到其他動作或走位接手） */
  loop?: boolean;
  facing?: CutsceneDirection;
  target?: CutsceneCameraTarget;
  /** cameraMove target "point"：TeleportPoint ID（地圖上可拖曳的標記）；沒有就用 x、y */
  pointId?: string;
  x?: number;
  y?: number;
  /** cameraMove target "npc"：移到後持續跟著 NPC */
  follow?: boolean;
  durationSeconds?: number;
  zoom?: number;
  amplitude?: number;
  count?: number;
  dialogueId?: string;
  eventName?: string;
  eventId?: string;
  clear?: boolean;
  flagId?: string;
  value?: boolean;
  questId?: string;
  objectiveId?: string;
  visible?: boolean;
  text?: string;
  holdSeconds?: number;
};

export type Cutscene = {
  /** 演出期間鎖住操作（預設開啟） */
  lockInput: boolean;
  /** 演出開始時滑入電影黑邊、結束時收起（預設開啟） */
  letterbox: boolean;
  /** 可長按跳過（預設開啟） */
  skippable: boolean;
  steps: CutsceneStep[];
};

const object = (value: unknown): Record<string, unknown> | null =>
  value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown> : null;
const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const text = (value: unknown) => typeof value === "string" ? value.trim() : "";
const clampNumber = (value: unknown, fallback: number, minimum: number, maximum: number) =>
  finite(value) ? Math.min(maximum, Math.max(minimum, value)) : fallback;

/** 步驟預設的秒數（durationSeconds 沒寫時） */
export function getCutsceneStepDefaultDuration(type: CutsceneStepType) {
  switch (type) {
    case "cameraMove": case "cameraReturn": return 1;
    case "cameraShake": return 0.6;
    case "fadeToBlack": case "fadeFromBlack": return 0.8;
    case "flashWhite": return 0.4;
    case "letterbox": return 0.5;
    case "subtitle": return 0.6;
    case "npcVisible": return 0;
    case "wait": return 1;
    default: return 0;
  }
}

function normalizeStep(value: unknown): CutsceneStep | null {
  const raw = object(value);
  if (!raw || !CUTSCENE_STEP_TYPES.includes(raw.type as CutsceneStepType)) return null;
  const type = raw.type as CutsceneStepType;
  const step: CutsceneStep = {
    type,
    delaySeconds: clampNumber(raw.delaySeconds, 0, 0, 600),
    wait: raw.wait === true,
  };
  const npcId = text(raw.npcId);
  if (npcId) step.npcId = npcId;
  const actionId = text(raw.actionId);
  if (actionId) step.actionId = actionId;
  if (raw.interrupt === true) step.interrupt = true;
  if (raw.loop === true) step.loop = true;
  if (CUTSCENE_DIRECTIONS.includes(raw.facing as CutsceneDirection)) step.facing = raw.facing as CutsceneDirection;
  if (raw.target === "player" || raw.target === "npc" || raw.target === "point") step.target = raw.target;
  const pointId = text(raw.pointId);
  if (pointId) step.pointId = pointId;
  if (finite(raw.x)) step.x = raw.x;
  if (finite(raw.y)) step.y = raw.y;
  if (raw.follow === true) step.follow = true;
  if (finite(raw.durationSeconds)) step.durationSeconds = Math.min(600, Math.max(0, raw.durationSeconds));
  if (finite(raw.zoom)) step.zoom = Math.round(clampNumber(raw.zoom, 1, ...CUTSCENE_ZOOM_RANGE) * 100) / 100;
  if (finite(raw.amplitude)) step.amplitude = Math.min(80, Math.max(0, raw.amplitude));
  if (finite(raw.count)) step.count = Math.min(60, Math.max(1, Math.round(raw.count)));
  for (const key of ["dialogueId", "eventName", "eventId", "flagId", "questId", "objectiveId"] as const) {
    const value = text(raw[key]);
    if (value) step[key] = value;
  }
  if (raw.clear === true) step.clear = true;
  if (typeof raw.value === "boolean") step.value = raw.value;
  if (typeof raw.visible === "boolean") step.visible = raw.visible;
  if (typeof raw.text === "string" && raw.text.trim()) step.text = raw.text.replace(/\r\n/g, "\n");
  if (finite(raw.holdSeconds)) step.holdSeconds = Math.min(600, Math.max(0, raw.holdSeconds));
  return step;
}

/** 讀取觸發區的 cutscene；沒有步驟時回傳 null（觸發區照舊只播對話）。有演出時，觸發區的對話 ID 在演出結束後播放 */
export function normalizeCutscene(value: unknown): Cutscene | null {
  const raw = object(value);
  if (!raw || !Array.isArray(raw.steps)) return null;
  const steps = raw.steps.map(normalizeStep).filter((step): step is CutsceneStep => step !== null);
  if (!steps.length) return null;
  return {
    lockInput: raw.lockInput !== false,
    letterbox: raw.letterbox !== false,
    skippable: raw.skippable !== false,
    steps,
  };
}

export type CutsceneStepContext = {
  /** 跳過中：直接套用結果，不播動畫、不等待 */
  instant: boolean;
  index: number;
};

export type CutsceneHost = {
  /** 遊戲時間的等待（暫停選單時不前進） */
  wait: (seconds: number) => Promise<void>;
  /** 開始一個步驟；回傳的 Promise 在步驟做完時結束（wait 的步驟會等它） */
  execute: (step: CutsceneStep, context: CutsceneStepContext) => Promise<void> | void;
  /** 跳過時，已開始但還沒做完的步驟：直接套用結果（例如 NPC 走到終點） */
  settle?: (step: CutsceneStep, context: CutsceneStepContext) => void;
  begin?: (cutscene: Cutscene) => void;
  /** 演出結束（正常結束或跳過）：解除鎖定、收黑邊、鏡頭回主角 */
  finish?: (cutscene: Cutscene, skipped: boolean) => void;
};

export type CutsceneResult = { skipped: boolean };

/**
 * 執行一段演出。同一個 runner 同時只跑一段；skip() 會讓所有等待立即結束，
 * 還沒開始的步驟以 instant 執行、進行中的步驟交給 host.settle 收尾。
 */
export class CutsceneRunner {
  private skipping = false;
  private skipResolvers: Array<() => void> = [];
  private running = false;

  get isRunning() { return this.running; }
  get isSkipping() { return this.skipping; }

  skip() {
    if (!this.running || this.skipping) return;
    this.skipping = true;
    const resolvers = this.skipResolvers;
    this.skipResolvers = [];
    for (const resolve of resolvers) resolve();
  }

  private untilSkip() {
    return new Promise<void>((resolve) => {
      if (this.skipping) resolve(); else this.skipResolvers.push(resolve);
    });
  }

  private async delay(host: CutsceneHost, seconds: number) {
    if (seconds <= 0 || this.skipping) return;
    await Promise.race([host.wait(seconds), this.untilSkip()]);
  }

  async run(cutscene: Cutscene, host: CutsceneHost): Promise<CutsceneResult> {
    if (this.running) throw new Error("已有演出在進行中");
    this.running = true;
    this.skipping = false;
    this.skipResolvers = [];
    const pending: Promise<void>[] = [];
    try {
      host.begin?.(cutscene);
      let cursor: Promise<void> = Promise.resolve();
      cutscene.steps.forEach((step, index) => {
        const started = cursor.then(() => this.delay(host, step.delaySeconds));
        const done = started.then(async () => {
          const instant = this.skipping;
          const work = Promise.resolve(host.execute(step, { instant, index }));
          if (instant) { await work; return; }
          let finished = false;
          const tracked = work.then(() => { finished = true; });
          await Promise.race([tracked, this.untilSkip()]);
          if (!finished) host.settle?.(step, { instant: true, index });
        });
        // 一個步驟出錯不讓整段演出卡住
        const safe = done.catch((error) => { console.error("[Cutscene] 步驟失敗", step, error); });
        pending.push(safe);
        cursor = step.wait ? safe : started.catch(() => {});
      });
      await Promise.all(pending);
      return { skipped: this.skipping };
    } finally {
      const skipped = this.skipping;
      this.running = false;
      this.skipping = false;
      this.skipResolvers = [];
      host.finish?.(cutscene, skipped);
    }
  }
}

/** 鏡頭轉場的緩入緩出 */
export const easeCutsceneCamera = (t: number) => {
  const clamped = Math.min(1, Math.max(0, t));
  return clamped * clamped * (3 - 2 * clamped);
};

/** 編輯器與除錯用的步驟說明 */
export function describeCutsceneStep(step: CutsceneStep): string {
  switch (step.type) {
    case "wait": return `等待 ${step.durationSeconds ?? 1} 秒`;
    case "dialogue": return `播放對話 ${step.dialogueId ?? "（未指定）"}`;
    case "cameraMove": return `鏡頭 → ${step.target === "npc" ? `NPC ${step.npcId ?? "?"}${step.follow ? "（跟隨）" : ""}` :
      step.target === "point" ? `標記點 ${step.pointId ?? `${step.x ?? 0},${step.y ?? 0}`}` : "主角"}`;
    case "cameraReturn": return "鏡頭回到主角";
    case "cameraShake": return `鏡頭震動 ${step.amplitude ?? 6}px`;
    case "npcAction": return `NPC ${step.npcId ?? "?"} 動作 ${step.actionId ?? "?"}${step.loop ? "（循環）" : ""}`;
    case "npcWalk": return `NPC ${step.npcId ?? "?"} 開始走位`;
    case "npcFace": return `NPC ${step.npcId ?? "?"} 轉向 ${step.facing ?? "?"}`;
    case "npcVisible": return `NPC ${step.npcId ?? "?"} ${step.visible === false ? "消失" : "出現"}`;
    case "playerFace": return `主角轉向 ${step.facing ?? "?"}`;
    case "fadeToBlack": return "淡出到黑畫面";
    case "fadeFromBlack": return "從黑畫面淡入";
    case "flashWhite": return "閃白";
    case "letterbox": return step.visible === false ? "收起電影黑邊" : "滑入電影黑邊";
    case "subtitle": return `字幕「${(step.text ?? "").split("\n")[0]}」`;
    case "audio": return `音效 ${step.eventName ?? "?"}`;
    case "bgm": return `BGM 事件 ${step.eventId ?? "?"}${step.clear ? "（解除）" : ""}`;
    case "setFlag": return `旗標 ${step.flagId ?? "?"} = ${step.value !== false}`;
    case "startQuest": return `開始任務 ${step.questId ?? "?"}`;
    case "activateObjective": return `啟動目標 ${step.objectiveId ?? "?"}`;
  }
}
