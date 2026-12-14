import {
  evaluateInteractionStageRequirement,
  isInteractionRetired,
  type InteractionObjectiveState,
  type InteractionUseRequirement,
} from "./interaction-flow.ts";
import type { BootShadowAnchor } from "./boot-shadow-tracking.ts";

export const NPC_DIRECTIONS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"] as const;
export type NpcDirection = typeof NPC_DIRECTIONS[number];
export type NpcWalkAsset = { fps: number; frames: Record<NpcDirection, string[]> };
export type NpcActionAsset = { id: string; name: string; fps: number; startFacing: NpcDirection; endFacing: NpcDirection; frames: string[] };
/**
 * 路線節點：走到這裡停 waitSeconds 秒；有 facing 時停下後轉向該方向。
 * speedMultiplier：從這個節點開始的加速倍率（走路動畫與移動一起加快，腳不滑步），一直沿用到下一個有設定的節點；
 * 1＝恢復一般速度，沒有＝沿用前面的倍率。可在每個節點設不同值做出漸進加速。
 * fadeOutStart／fadeOutEnd：淡出退場。離開「FadeOut 開始」節點（停留結束）時開始變透明，
 * 抵達「FadeOut 完畢」節點時完全消失並退場（之後的節點不走，完畢節點的停留秒數不計）。
 * fadeInStart／fadeInEnd：淡入登場。有淡入的路線，NPC 出發前看不到；離開「FadeIn 開始」節點時開始出現
 * （沒設開始＝出發就開始），抵達「FadeIn 完畢」節點時完全顯示。
 */
/** 移動時播的動作組：walk＝走路圖、run＝奔跑圖（角色要有 run-n～run-nw 八個方向的奔跑動作） */
export type NpcWalkMotion = "walk" | "run";
export const NPC_WALK_MOTIONS = ["walk", "run"] as const;
export type NpcWaypoint = {
  x: number; y: number; waitSeconds: number; facing?: NpcDirection; speedMultiplier?: number;
  /** 從這個節點開始改播的動作組，沿用到下一個有設定的節點（沒設定＝沿用前段，起點是走路） */
  motion?: NpcWalkMotion;
  fadeInStart?: true; fadeInEnd?: true; fadeOutStart?: true; fadeOutEnd?: true;
};
/**
 * NPC 移動路線（劇情走位）。節點之間由遊戲用 NavMesh／碰撞自動尋路。
 * - pace：步伐倍率，1＝依走路圖的步幅自然前進（腳不滑步），2＝走路動畫與移動速度都加快 2 倍
 * - stride：步距倍率，每一步實際前進的距離倍數（動畫速度不變）；1＝與走路圖步幅一致，大於 1 腳會略微滑步
 * - speed：舊格式的固定速度（場景像素／秒），有寫時優先，動畫倍率自動配合
 * - start：出發條件（questStage 需求，同出場條件格式）；沒有＝出場就出發
 * - startByCutscene：由劇情演出的「NPC 開始走位」步驟出發（忽略 start）
 */
export type NpcWalkPath = {
  pace: number; stride: number; speed?: number; start: Record<string, unknown> | null; startByCutscene?: true; points: NpcWaypoint[];
};
/** 走路圖的步伐：stride＝著地腳每格在原圖上移動的像素，angle＝角色前進的畫面方向（弧度，0＝右、順時針） */
export type NpcWalkGait = { stride: number; angle: number };
type WalkPoint = { x: number; y: number };
export const NPC_WALK_DEFAULT_SPEED = 110;
/**
 * 奔跑圖每格前進距離約為走路圖的幾倍（迴聲：量著地觸手尖每格的位移，側面 ≈17.5 px、走路 3.24 px；
 * 正面／背面 ≈13～14 px、走路 2.06 px，平均約 6 倍）。奔跑沿用走路的移動速度，只換動作並用這個比例
 * 換算播放速度，讓觸手大致貼地不滑步。
 */
export const NPC_RUN_STRIDE_RATIO = 6;

/** 角色的奔跑圖：catalog 有 run-n～run-nw 八個方向的奔跑動作時組成一組移動動作，否則 undefined */
export function getNpcRunAsset(character: { actions?: NpcActionAsset[] } | undefined): NpcWalkAsset | undefined {
  const actions = character?.actions;
  if (!actions) return undefined;
  const frames = {} as NpcWalkAsset["frames"];
  let fps = 0;
  for (const direction of NPC_DIRECTIONS) {
    const action = actions.find(item => item.id === `run-${direction.toLowerCase()}`);
    if (!action || action.startFacing !== direction || action.endFacing !== direction) return undefined;
    if (fps && action.fps !== fps) return undefined;
    fps = action.fps;
    frames[direction] = action.frames;
  }
  return { fps, frames };
}
export const NPC_WALK_PACE_RANGE = [0.25, 4] as const;
export const NPC_WALK_STRIDE_RANGE = [0.5, 3] as const;
/** 節點加速倍率：1＝一般速度，加速 1.1～2.0 */
export const NPC_WALK_SPEED_MULTIPLIER_RANGE = [1, 2] as const;

/** Position is the actual ground-contact anchor, not the PNG's top-left corner. */
export type SceneNpc = {
  characterId: string;
  x: number;
  y: number;
  facing: NpcDirection;
  scale: number;
};
/**
 * 場景中的獨立 NPC（場景 JSON 的 `npcs`）。對話互動區以 `npcId` 引用，
 * 同一個角色可以被多段對話共用；出場／離場由 `presence` 自己決定，不再跟著某一段對話。
 */
export type SceneNpcDefinition = SceneNpc & {
  id: string;
  label: string;
  /** 出場條件（questStage 需求，可設關閉／移除條件）。沒有設定＝一直在場。 */
  presence: unknown | null;
  /** 對話時轉向主角，結束後轉回原本面向（預設開啟） */
  facePlayer: boolean;
  /** 待機呼吸（預設開啟） */
  breathing: boolean;
  appearanceAction?: string;
  /** 出場動作循環播放（例如翻找待機），直到路線出發或劇情演出換成別的動作 */
  appearanceActionLoop?: true;
  walkPath?: NpcWalkPath;
  /** 舊格式（互動區內嵌 npc）轉換而來：沿用所屬互動區的條件決定是否在場 */
  legacyRequirements?: unknown;
};
export type NpcSprite = {
  file: string;
  width: number;
  height: number;
  anchorX: number;
  anchorY: number;
  bodyHeight: number;
  bodyBounds: { x: number; y: number; width: number; height: number };
  bootAnchors: [BootShadowAnchor, BootShadowAnchor] | null;
};
export type NpcCatalog = {
  defaultHeight: number;
  /** 主角站立圖「可見身高／裁切框高度」：NPC 100% 時與主角同高 */
  bodyRatio: Record<NpcDirection, number>;
  characters: Record<string, { name: string; sprites: Partial<Record<NpcDirection, NpcSprite>>; walk?: NpcWalkAsset; actions?: NpcActionAsset[] }>;
};
export type NpcStageQuery = {
  isQuestAtStage: (questId: string, stageId: string) => boolean;
  hasQuestReachedStage: (questId: string, stageId: string) => boolean;
  hasObjectiveReachedState: (questId: string, objectiveId: string, state: InteractionObjectiveState) => boolean;
};

const object = (value: unknown): Record<string, unknown> | null =>
  value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown> : null;
const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const ratio = (value: unknown) => finite(value) && value >= 0 && value <= 1;
const isDirection = (value: unknown): value is NpcDirection => NPC_DIRECTIONS.includes(value as NpcDirection);
const isActionId = (value: unknown): value is string => typeof value === "string" && /^[a-z][a-z0-9_-]*$/.test(value);

function isNpcActionFrame(file: unknown, actionId: string, startFacing: NpcDirection, endFacing: NpcDirection) {
  if (typeof file !== "string") return false;
  if (/^characters\/actions\/[\w-]+\/[\w-]+\/[\w-]+\.png$/.test(file)) return true;
  if (actionId !== `run-${startFacing.toLowerCase()}` || startFacing !== endFacing) return false;
  const match = /^characters\/Run\/[\w-]+\/\d{2}_([A-Z]+)_[\w-]+\/[\w-]+_([A-Z]+)_\d{2}\.png$/.exec(file);
  return match?.[1] === startFacing && match[2] === startFacing;
}

function normalizeNpcActions(value: unknown, sprites: Partial<Record<NpcDirection, NpcSprite>>): NpcActionAsset[] {
  if (!Array.isArray(value)) return [];
  const ids = new Set<string>();
  const actions: NpcActionAsset[] = [];
  for (const candidate of value) {
    const action = object(candidate);
    if (!action || !isActionId(action.id) || ids.has(action.id) || typeof action.name !== "string" || !action.name.trim() ||
        !finite(action.fps) || action.fps <= 0 || !isDirection(action.startFacing) || !sprites[action.startFacing] ||
        !isDirection(action.endFacing) || !sprites[action.endFacing] || !Array.isArray(action.frames) || action.frames.length < 2 ||
        new Set(action.frames).size !== action.frames.length) continue;
    const { id, startFacing, endFacing } = action;
    if (!action.frames.every(file => isNpcActionFrame(file, id, startFacing, endFacing))) continue;
    ids.add(action.id);
    actions.push({ id: action.id, name: action.name, fps: action.fps, startFacing: action.startFacing,
      endFacing: action.endFacing, frames: action.frames });
  }
  return actions;
}

function normalizeNpcWalkAsset(value: unknown, sprites: Partial<Record<NpcDirection, NpcSprite>>): NpcWalkAsset | undefined {
  const walk = object(value), rawFrames = object(walk?.frames);
  if (!walk || !rawFrames || !finite(walk.fps) || walk.fps <= 0) return undefined;
  const frames = {} as NpcWalkAsset["frames"];
  for (const direction of NPC_DIRECTIONS) {
    const sequence = rawFrames[direction];
    if (!sprites[direction] || !Array.isArray(sequence) || sequence.length !== 26 ||
        new Set(sequence).size !== 26 || !sequence.every(file =>
          typeof file === "string" && /^characters\/walk\/[\w/-]+\.png$/.test(file))) return undefined;
    frames[direction] = sequence;
  }
  return { fps: walk.fps, frames };
}

function normalizeNpcWalkPath(value: unknown): NpcWalkPath | undefined {
  const raw = object(value);
  if (!raw || !Array.isArray(raw.points)) return undefined;
  const points = raw.points.flatMap(value => {
    const point = object(value);
    if (!point || !finite(point.x) || !finite(point.y)) return [];
    const waypoint: NpcWaypoint = { x: point.x, y: point.y,
      waitSeconds: finite(point.waitSeconds) ? Math.max(0, point.waitSeconds) : 0 };
    if (isDirection(point.facing)) waypoint.facing = point.facing;
    if (finite(point.speedMultiplier) && point.speedMultiplier > 0) {
      const [minimum, maximum] = NPC_WALK_SPEED_MULTIPLIER_RANGE;
      waypoint.speedMultiplier = Math.round(Math.min(maximum, Math.max(minimum, point.speedMultiplier)) * 100) / 100;
    }
    if (point.motion === "walk" || point.motion === "run") waypoint.motion = point.motion;
    if (point.fadeInStart === true) waypoint.fadeInStart = true;
    if (point.fadeInEnd === true) waypoint.fadeInEnd = true;
    if (point.fadeOutStart === true) waypoint.fadeOutStart = true;
    if (point.fadeOutEnd === true) waypoint.fadeOutEnd = true;
    return [waypoint];
  });
  if (!points.length) return undefined;
  const pace = finite(raw.pace) && raw.pace > 0
    ? Math.min(NPC_WALK_PACE_RANGE[1], Math.max(NPC_WALK_PACE_RANGE[0], raw.pace)) : 1;
  const stride = finite(raw.stride) && raw.stride > 0
    ? Math.min(NPC_WALK_STRIDE_RANGE[1], Math.max(NPC_WALK_STRIDE_RANGE[0], raw.stride)) : 1;
  const path: NpcWalkPath = { pace, stride, start: object(raw.start), points };
  if (raw.startByCutscene === true) path.startByCutscene = true;
  if (finite(raw.speed) && raw.speed > 0) path.speed = raw.speed;
  return path;
}

function normalizeBootAnchors(value: unknown): NpcSprite["bootAnchors"] {
  if (!Array.isArray(value) || value.length !== 2) return null;
  const anchors = value.map(object);
  if (!anchors.every(anchor => anchor && ratio(anchor.xRatio) && ratio(anchor.yRatio) && ratio(anchor.contact))) return null;
  return anchors.map(anchor => ({ xRatio: anchor!.xRatio as number, yRatio: anchor!.yRatio as number,
    contact: anchor!.contact as number })) as [BootShadowAnchor, BootShadowAnchor];
}

/** A malformed character or direction is omitted without breaking other scene assets. */
export function normalizeNpcCatalog(value: unknown): NpcCatalog {
  const raw = object(value);
  const catalog: NpcCatalog = {
    defaultHeight: 152,
    bodyRatio: Object.fromEntries(NPC_DIRECTIONS.map(direction => [direction, 1])) as Record<NpcDirection, number>,
    characters: Object.create(null),
  };
  if (!raw || (raw.version !== 1 && raw.version !== 2)) return catalog;
  if (finite(raw.defaultHeight) && raw.defaultHeight > 0) catalog.defaultHeight = raw.defaultHeight;
  const bodyRatio = object(object(raw.reference)?.bodyRatio);
  for (const direction of NPC_DIRECTIONS) {
    const value = bodyRatio?.[direction];
    if (finite(value) && value > 0.5 && value <= 1) catalog.bodyRatio[direction] = value;
  }
  for (const candidate of Array.isArray(raw.characters) ? raw.characters : []) {
    const character = object(candidate), sprites = object(character?.sprites);
    if (!character || typeof character.id !== "string" || !/^[a-z][a-z0-9_-]*$/.test(character.id) || !sprites) continue;
    const validSprites: Partial<Record<NpcDirection, NpcSprite>> = {};
    for (const direction of NPC_DIRECTIONS) {
      const sprite = object(sprites[direction]);
      if (!sprite || typeof sprite.file !== "string" || !sprite.file.startsWith("characters/idle/") ||
          sprite.file.includes("..") || /[\\?#]/.test(sprite.file) || !sprite.file.endsWith(".png") ||
          !finite(sprite.width) || sprite.width <= 0 || !finite(sprite.height) || sprite.height <= 0 ||
          !finite(sprite.anchorX) || sprite.anchorX < 0 || sprite.anchorX > sprite.width ||
          !finite(sprite.anchorY) || sprite.anchorY < 0 || sprite.anchorY > sprite.height ||
          !finite(sprite.bodyHeight) || sprite.bodyHeight <= 0 || sprite.bodyHeight > sprite.height) continue;
      const bounds = object(sprite.bodyBounds);
      const bodyBounds = bounds && finite(bounds.x) && finite(bounds.y) && finite(bounds.width) && finite(bounds.height) &&
        bounds.width > 0 && bounds.height > 0
        ? { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height }
        // 舊目錄沒有身體範圍：以腳底為中心、可見身高為高度推估
        : { x: sprite.anchorX - sprite.bodyHeight * 0.17, y: sprite.anchorY - sprite.bodyHeight,
            width: sprite.bodyHeight * 0.34, height: sprite.bodyHeight };
      validSprites[direction] = {
        file: sprite.file, width: sprite.width, height: sprite.height,
        anchorX: sprite.anchorX, anchorY: sprite.anchorY, bodyHeight: sprite.bodyHeight,
        bodyBounds, bootAnchors: normalizeBootAnchors(sprite.bootAnchors),
      };
    }
    const actions = normalizeNpcActions(character.actions, validSprites);
    catalog.characters[character.id] = {
      name: typeof character.name === "string" ? character.name : character.id,
      sprites: validSprites, walk: normalizeNpcWalkAsset(character.walk, validSprites),
      ...(actions.length ? { actions } : {}),
    };
  }
  return catalog;
}

function normalizeNpcBody(raw: Record<string, unknown>): SceneNpc | null {
  if (typeof raw.characterId !== "string" || !finite(raw.x) || !finite(raw.y) ||
      !isDirection(raw.facing) || !finite(raw.scale) || raw.scale <= 0) return null;
  return { characterId: raw.characterId.trim(), x: raw.x, y: raw.y, facing: raw.facing, scale: raw.scale };
}

/**
 * 讀取場景的 NPC：新格式 `npcs` 清單＋互動區的 `npcId` 綁定。
 * 舊格式（互動區內嵌 `npc`）會轉成 `npc-<互動區ID>` 並沿用該互動區的條件，舊存檔與舊場景照常顯示。
 */
export function collectSceneNpcs(scene: { npcs?: unknown; interactables?: readonly unknown[] }) {
  const npcs = new Map<string, SceneNpcDefinition>();
  const bindings = new Map<string, string>();
  for (const candidate of Array.isArray(scene.npcs) ? scene.npcs : []) {
    const raw = object(candidate);
    const body = raw && normalizeNpcBody(raw);
    if (!raw || !body || typeof raw.id !== "string" || !raw.id.trim() || npcs.has(raw.id.trim())) continue;
    const id = raw.id.trim();
    npcs.set(id, {
      ...body, id,
      label: typeof raw.label === "string" && raw.label.trim() ? raw.label.trim() : id,
      presence: object(raw.presence),
      facePlayer: raw.facePlayer !== false,
      breathing: raw.breathing !== false,
      ...(isActionId(raw.appearanceAction) ? { appearanceAction: raw.appearanceAction } : {}),
      ...(isActionId(raw.appearanceAction) && raw.appearanceActionLoop === true ? { appearanceActionLoop: true as const } : {}),
      walkPath: normalizeNpcWalkPath(raw.walkPath),
    });
  }
  for (const candidate of scene.interactables ?? []) {
    const interactable = object(candidate);
    if (!interactable || typeof interactable.id !== "string") continue;
    if (typeof interactable.npcId === "string" && npcs.has(interactable.npcId.trim())) {
      bindings.set(interactable.id, interactable.npcId.trim());
      continue;
    }
    const legacy = object(interactable.npc), body = legacy && normalizeNpcBody(legacy);
    if (!body) continue;
    const id = `npc-${interactable.id}`;
    if (!npcs.has(id)) {
      npcs.set(id, { ...body, id, label: typeof interactable.label === "string" ? interactable.label : id,
        presence: null, facePlayer: true, breathing: true, legacyRequirements: interactable.useRequirements ?? [] });
    }
    bindings.set(interactable.id, id);
  }
  return { npcs, bindings };
}

/** Closing an interaction keeps the actor present. Only its independent removal retires it. */
export function isSceneNpcVisible(requirements: readonly InteractionUseRequirement[], query: NpcStageQuery): boolean {
  if (isInteractionRetired(requirements, query.hasQuestReachedStage, query.hasObjectiveReachedState)) return false;
  return requirements.every(requirement => {
    if (requirement.kind !== "questStage" || requirement.scope === "interaction") return true;
    return evaluateInteractionStageRequirement(
      { ...requirement, disableQuestId: undefined, disableStageId: undefined },
      query.isQuestAtStage, query.hasQuestReachedStage, query.hasObjectiveReachedState,
    );
  });
}

/**
 * 獨立 NPC 的出場條件：沒有設定＝一直在場；
 * 有設定時，啟用條件成立才出場，「關閉」或「移除」條件成立就離場。
 */
export function isSceneNpcPresent(presence: readonly InteractionUseRequirement[], query: NpcStageQuery): boolean {
  return presence.every(requirement => requirement.kind !== "questStage" || (
    evaluateInteractionStageRequirement(requirement, query.isQuestAtStage, query.hasQuestReachedStage, query.hasObjectiveReachedState) &&
    !isInteractionRetired([requirement], query.hasQuestReachedStage, query.hasObjectiveReachedState)
  ));
}

/** 角色可見身高（世界像素）：100% 時與主角在同一方向的可見身高一致，並跟著主角大小設定變動 */
export function getNpcBodyHeight(catalog: NpcCatalog, facing: NpcDirection, scale: number, playerSize = catalog.defaultHeight) {
  return playerSize * catalog.bodyRatio[facing] * scale;
}

export function getSceneNpcRenderData(value: unknown, catalog: NpcCatalog, playerSize = catalog.defaultHeight) {
  const raw = object(value);
  const npc = raw && normalizeNpcBody(raw);
  if (!npc) return null;
  const sprite = catalog.characters[npc.characterId]?.sprites[npc.facing];
  if (!sprite || !finite(playerSize) || playerSize <= 0) return null;
  const bodyHeight = getNpcBodyHeight(catalog, npc.facing, npc.scale, playerSize);
  const pixelScale = bodyHeight / sprite.bodyHeight;
  const width = sprite.width * pixelScale, height = sprite.height * pixelScale;
  const left = npc.x - sprite.anchorX * pixelScale;
  const top = npc.y - sprite.anchorY * pixelScale;
  if (![bodyHeight, width, height, left, top].every(Number.isFinite)) return null;
  const body = {
    left: left + sprite.bodyBounds.x * pixelScale, top: top + sprite.bodyBounds.y * pixelScale,
    width: sprite.bodyBounds.width * pixelScale, height: sprite.bodyBounds.height * pixelScale,
  };
  return { npc, sprite, bodyHeight, pixelScale, left, top, width, height, body };
}

export function getSceneNpcAppearanceAction(npc: SceneNpcDefinition, catalog: NpcCatalog) {
  return catalog.characters[npc.characterId]?.actions?.find(action => action.id === npc.appearanceAction);
}

export function sampleNpcAction(action: NpcActionAsset, elapsed: number) {
  if (!finite(elapsed)) return null;
  const index = Math.floor(Math.max(0, elapsed) * action.fps);
  return index >= action.frames.length ? null : { file: action.frames[index], progress: index / (action.frames.length - 1) };
}

// The PNGs share one canvas. Ease the ground anchor toward the ending idle
// alignment as the turn completes, without fitting each silhouette separately.
export function getSceneNpcActionRenderData(npc: SceneNpc, action: NpcActionAsset, progress: number,
  catalog: NpcCatalog, playerSize: number) {
  const start = getSceneNpcRenderData({ ...npc, facing: action.startFacing }, catalog, playerSize);
  if (!start || action.startFacing === action.endFacing || progress === 0) return start;
  const end = getSceneNpcRenderData({ ...npc, facing: action.endFacing }, catalog, playerSize);
  if (!end || progress === 1) return end ?? start;
  const mix = (a: number, b: number) => a + (b - a) * progress;
  return { ...start, left: mix(start.left, end.left), top: mix(start.top, end.top),
    width: mix(start.width, end.width), height: mix(start.height, end.height),
    pixelScale: mix(start.pixelScale, end.pixelScale), bodyHeight: mix(start.bodyHeight, end.bodyHeight),
    body: { left: mix(start.body.left, end.body.left), top: mix(start.body.top, end.body.top),
      width: mix(start.body.width, end.body.width), height: mix(start.body.height, end.body.height) } };
}

/** 點擊判定：角色可見身體範圍（左右各留一點餘裕，方便手指點選） */
export function isPointOnNpcBody(point: { x: number; y: number }, body: { left: number; top: number; width: number; height: number }, padding = 6) {
  return point.x >= body.left - padding && point.x <= body.left + body.width + padding &&
    point.y >= body.top - padding && point.y <= body.top + body.height + padding;
}

/** 從 NPC 看向目標的 8 方向（每 45° 一格，與角色圖的方向一致） */
export function facingToward(from: { x: number; y: number }, to: { x: number; y: number }, fallback: NpcDirection): NpcDirection {
  const dx = to.x - from.x, dy = to.y - from.y;
  if (Math.hypot(dx, dy) < 1) return fallback;
  // 0 = E，順時針（畫面 y 向下）
  const sector = Math.round(Math.atan2(dy, dx) / (Math.PI / 4));
  return (["E", "SE", "S", "SW", "W", "NW", "N", "NE"] as const)[((sector % 8) + 8) % 8];
}

/** 前進方向（dx, dy）對應的角色面向：有走路圖步伐資料時，選畫面上前進方向最接近的那張走路圖 */
export function walkFacingForMotion(dx: number, dy: number, fallback: NpcDirection,
  gait?: (facing: NpcDirection) => NpcWalkGait | undefined): NpcDirection {
  if (Math.hypot(dx, dy) < 1e-6) return fallback;
  const angles = gait && NPC_DIRECTIONS.map(direction => [direction, gait(direction)?.angle] as const);
  if (!angles || angles.some(([, angle]) => angle === undefined || !Number.isFinite(angle))) {
    return facingToward({ x: 0, y: 0 }, { x: dx, y: dy }, fallback);
  }
  const motion = Math.atan2(dy, dx);
  let best = fallback, bestDifference = Infinity;
  for (const [direction, angle] of angles) {
    const difference = Math.abs(Math.atan2(Math.sin(motion - angle!), Math.cos(motion - angle!)));
    if (difference < bestDifference) { best = direction; bestDifference = difference; }
  }
  return best;
}

/** 兩個面向之間差幾個 45°（0～4） */
export function facingStepDistance(a: NpcDirection, b: NpcDirection) {
  const ring = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"] as const;
  const difference = Math.abs(ring.indexOf(a) - ring.indexOf(b)) % 8;
  return Math.min(difference, 8 - difference);
}

export type NpcWalkCompileOptions = {
  /** 兩點之間的路線（不含起點、最後一點是終點）；回傳 null＝找不到路，改走直線 */
  route?: (from: WalkPoint, to: WalkPoint) => WalkPoint[] | null;
  /** 各方向走路圖的步伐（沒有＝不知道步幅，用固定速度） */
  gait?: (facing: NpcDirection) => NpcWalkGait | undefined;
  /** 各方向原圖像素換算成場景像素的倍率（跟著 NPC 大小與主角大小設定） */
  pixelScale?: (facing: NpcDirection) => number;
  /** 走路圖每秒格數（迴聲 26） */
  fps?: number;
  /** 角色層級的走路動態（npc-walk-config）：動作播放倍數、位移速度倍數；路線的 pace／stride 再乘上去 */
  tuning?: { animationRate: number; moveRate: number };
  /** 奔跑圖每秒格數；沒有＝角色沒有奔跑圖，節點設「奔跑」時照樣播走路 */
  runFps?: number;
};
type WalkPose = { x: number; y: number; facing: NpcDirection };
export type NpcWalkSegment = {
  from: WalkPose; to: WalkPose;
  /** 開始走、走到、停留結束的秒數 */
  start: number; end: number; dwellEnd: number;
  /** 走路動畫倍率（1＝原速 fps） */
  rate: number;
  /** 這段開始時走路動畫已經播到第幾格（同一段連續走路跨轉角不會從第 1 格重來） */
  phase: number;
  /** 這段播奔跑圖（沒有＝走路圖） */
  motion?: "run";
  /** 停留時的面向（節點有指定面向時轉過去，否則維持走路的方向） */
  stopFacing: NpcDirection;
  /** 淡出退場的時間窗（每一段共用同一個）：start 開始變透明，end 完全消失並退場 */
  fade?: { start: number; end: number };
  /** 淡入登場的時間窗（每一段共用同一個）：start 之前看不到，end 起完全顯示 */
  fadeIn?: { start: number; end: number };
};

/**
 * 把 NPC 的移動路線編成時間軸：節點之間用 route 尋路（繞開障礙），每一小段依面向決定速度。
 * 有步伐資料時：速度＝步幅 × 縮放 × fps × 步伐倍率 × 步距倍率（步距倍率 1 時腳不會滑步）；舊格式 speed 則反過來調整動畫倍率。
 */
export function compileSceneNpcWalk(npc: SceneNpcDefinition, options: NpcWalkCompileOptions = {}): NpcWalkSegment[] {
  const path = npc.walkPath;
  if (!path) return [];
  const fps = options.fps ?? 26;
  const positive = (value: number | undefined) => value !== undefined && Number.isFinite(value) && value > 0 ? value : 1;
  const animationRate = positive(options.tuning?.animationRate);
  const moveRate = positive(options.tuning?.moveRate);
  const naturalSpeed = (facing: NpcDirection) => {
    const gait = options.gait?.(facing);
    const scale = options.pixelScale?.(facing);
    const speed = gait && scale !== undefined ? gait.stride * scale * fps : NaN;
    return Number.isFinite(speed) && speed > 0 ? speed : undefined;
  };
  const segments: NpcWalkSegment[] = [];
  let from: WalkPose = { x: npc.x, y: npc.y, facing: npc.facing };
  let time = 0;
  let phase = 0;
  // 節點加速倍率：走過設定的節點後才生效，動畫與移動同比例（像主角按 LT 加速）
  let boost = 1;
  // 節點動作組：走過設定「奔跑」的節點後改播奔跑圖（角色沒有奔跑圖時維持走路）
  let motion: NpcWalkMotion = "walk";
  const runFps = options.runFps !== undefined && Number.isFinite(options.runFps) && options.runFps > 0 ? options.runFps : undefined;
  // 淡出退場：路線走到「FadeOut 完畢」節點為止
  const fadeEndIndex = path.points.findIndex(point => point.fadeOutEnd);
  const points = fadeEndIndex >= 0 ? path.points.slice(0, fadeEndIndex + 1) : path.points;
  const segmentNodes: number[] = [];
  for (const [nodeIndex, node] of points.entries()) {
    const routed = options.route?.(from, node) ?? null;
    const corners = [...(routed?.length ? routed : [node])];
    // 尋路的終點可能被夾到地圖邊界內；路線最後一定接回節點本身（節點在牆裡時停在最後一個可走點）
    const last = corners.at(-1)!;
    if (!routed && Math.hypot(last.x - node.x, last.y - node.y) > 0.5) corners.push(node);
    let leg = 0;
    for (const corner of corners) {
      const dx = corner.x - from.x, dy = corner.y - from.y;
      const distance = Math.hypot(dx, dy);
      if (distance < 1) continue;
      const facing = walkFacingForMotion(dx, dy, from.facing, options.gait);
      const natural = naturalSpeed(facing);
      // 位移＝自然速度 × 位移倍數 × 步伐 × 步距；動作＝動作倍數 × 步伐（步距只放大前進距離）
      const stride = path.stride ?? 1;
      const speed = (path.speed ?? (natural ?? NPC_WALK_DEFAULT_SPEED) * moveRate * path.pace * stride) * boost;
      const running = motion === "run" && runFps !== undefined;
      // 奔跑：移動速度跟走路一樣，播放速度依奔跑步幅換算（觸手貼地）；不知道步幅時照走路的倍率
      const runNatural = running && natural ? natural / fps * NPC_RUN_STRIDE_RATIO * runFps : undefined;
      const rate = running
        ? (runNatural ? speed / runNatural : (path.speed ? boost : animationRate * path.pace * boost))
        : path.speed ? (natural ? speed / natural : boost) : animationRate * path.pace * boost;
      const to = { x: corner.x, y: corner.y, facing };
      const end = time + distance / speed;
      segments.push({ from, to, start: time, end, dwellEnd: end, rate, phase, stopFacing: facing, ...(running ? { motion: "run" as const } : {}) });
      segmentNodes.push(nodeIndex);
      phase += (end - time) * (running ? runFps : fps) * rate;
      from = to;
      time = end;
      leg += 1;
    }
    if (node.speedMultiplier !== undefined) boost = node.speedMultiplier;
    // 換動作組時從新動作的第 1 格開始
    if (node.motion !== undefined && node.motion !== motion) { motion = node.motion; phase = 0; }
    if (!leg) continue;
    const arrived = segments.at(-1)!;
    arrived.dwellEnd = arrived.end + node.waitSeconds;
    arrived.stopFacing = node.facing ?? arrived.to.facing;
    time = arrived.dwellEnd;
    // 有停留就從第 1 格重新起步
    if (node.waitSeconds > 0 || node.facing) phase = 0;
    if (node.facing) from = { ...from, facing: node.facing };
  }
  if (fadeEndIndex >= 0 && segments.length) {
    // 完畢節點：抵達就消失，不停留
    const last = segments.at(-1)!;
    last.dwellEnd = last.end;
    // 開始時間＝離開「FadeOut 開始」節點的時刻；沒設定（或設在完畢節點之後）時只在最後一段淡出
    let startIndex = -1;
    for (let index = fadeEndIndex - 1; index >= 0; index--) if (path.points[index].fadeOutStart) { startIndex = index; break; }
    const firstAfterStart = segmentNodes.findIndex(node => node > startIndex);
    const lastLeg = segmentNodes.findIndex(node => node === segmentNodes.at(-1));
    let start = (startIndex >= 0 && firstAfterStart >= 0 ? segments[firstAfterStart] : segments[lastLeg]).start;
    if (!(start < last.end)) start = last.start;
    const fade = { start, end: last.end };
    for (const segment of segments) segment.fade = fade;
  }
  // 淡入：開始＝離開「FadeIn 開始」節點的時刻（沒設＝出發時），完畢＝抵達「FadeIn 完畢」節點
  const fadeInEndIndex = points.findIndex(point => point.fadeInEnd);
  const fadeInLegs = segmentNodes.flatMap((node, index) => node === fadeInEndIndex ? [index] : []);
  if (fadeInEndIndex >= 0 && fadeInLegs.length) {
    let startIndex = -1;
    for (let index = fadeInEndIndex - 1; index >= 0; index--) if (points[index].fadeInStart) { startIndex = index; break; }
    const firstAfterStart = segmentNodes.findIndex(node => node > startIndex);
    const end = segments[fadeInLegs.at(-1)!].end;
    const start = startIndex >= 0 && firstAfterStart >= 0 ? segments[firstAfterStart].start : 0;
    const fadeIn = { start: Math.min(start, end), end };
    for (const segment of segments) segment.fadeIn = fadeIn;
  }
  return segments;
}

/** 淡入／淡出時的不透明度（1＝完全顯示，0＝看不到）；沒有設定則一直是 1 */
export function getSceneNpcWalkOpacity(segments: readonly NpcWalkSegment[], seconds: number) {
  const ramp = (window: { start: number; end: number } | undefined, fallback: number) => {
    if (!window) return fallback;
    if (seconds <= window.start) return 0;
    if (seconds >= window.end) return 1;
    return (seconds - window.start) / (window.end - window.start);
  };
  return ramp(segments[0]?.fadeIn, 1) * (1 - ramp(segments[0]?.fade, 0));
}

/** 路線是否以淡入登場（出發前 NPC 看不到） */
export function hasSceneNpcWalkFadeIn(path: NpcWalkPath | undefined) {
  return Boolean(path?.points.some(point => point.fadeInEnd));
}

/** 路線是否以淡出退場結束（走完後 NPC 不在場） */
export function hasSceneNpcWalkFadeExit(path: NpcWalkPath | undefined) {
  return Boolean(path?.points.some(point => point.fadeOutEnd));
}

/**
 * 走到一半改了走路動態（重新編譯時間軸）：同一段、同一個進度比例接著走，停留中則保留已停的秒數。
 * 兩份時間軸段數不同（路線變了）時回傳 null，由呼叫端重新出發。
 */
export function remapSceneNpcWalkElapsed(previous: readonly NpcWalkSegment[], next: readonly NpcWalkSegment[], elapsed: number) {
  if (previous.length !== next.length) return null;
  const index = previous.findIndex(segment => elapsed < segment.dwellEnd);
  if (index < 0) return next.at(-1)?.dwellEnd ?? 0;
  const from = previous[index], to = next[index];
  if (elapsed < from.start) return to.start;
  if (elapsed < from.end) return to.start + (to.end - to.start) * ((elapsed - from.start) / (from.end - from.start));
  return Math.min(to.dwellEnd, to.end + (elapsed - from.end));
}

/** 路線走完後的位置與面向 */
export function getSceneNpcWalkEnd(segments: readonly NpcWalkSegment[]) {
  const last = segments.at(-1);
  return last ? { x: last.to.x, y: last.to.y, facing: last.stopFacing, frame: null } : null;
}

/** 這一段要播的移動動作組（奔跑段沒有奔跑圖時退回走路圖） */
export function getSceneNpcWalkSequenceAsset(segment: Pick<NpcWalkSegment, "motion">, walk: NpcWalkAsset, run?: NpcWalkAsset) {
  return segment.motion === "run" && run ? run : walk;
}

export function sampleSceneNpcWalk(segments: readonly NpcWalkSegment[], seconds: number, walk: NpcWalkAsset, run?: NpcWalkAsset) {
  const segment = segments.find(item => seconds < item.dwellEnd);
  if (!segment) return getSceneNpcWalkEnd(segments);
  if (seconds >= segment.end) return { x: segment.to.x, y: segment.to.y, facing: segment.stopFacing, frame: null };
  const elapsed = Math.max(0, seconds - segment.start);
  const t = elapsed / (segment.end - segment.start);
  const asset = getSceneNpcWalkSequenceAsset(segment, walk, run);
  const cursor = segment.phase + elapsed * asset.fps * segment.rate;
  const frame = Math.floor(cursor);
  const frames = asset.frames[segment.to.facing];
  return {
    x: segment.from.x + (segment.to.x - segment.from.x) * t,
    y: segment.from.y + (segment.to.y - segment.from.y) * t,
    facing: segment.to.facing,
    frame: frames[((frame % frames.length) + frames.length) % frames.length],
    frameBlend: cursor - frame,
  };
}

/** 轉身時一次只轉 45°，從目前方向往目標方向走最短的一邊 */
export function stepFacing(current: NpcDirection, target: NpcDirection): NpcDirection {
  const ring = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"] as const;
  const from = ring.indexOf(current), to = ring.indexOf(target);
  if (from === to) return current;
  const clockwise = (to - from + 8) % 8;
  return ring[(from + (clockwise <= 4 ? 1 : 7)) % 8];
}

/** NPC 腳底的阻擋圈半徑預設值（場景 JSON 沒寫 npcBlockerRadius 時使用；0＝不阻擋） */
export const DEFAULT_NPC_BLOCKER_RADIUS = 21.28;

/**
 * 場景的 NPC 阻擋圈半徑（所有 NPC 共用，MapEditor「阻擋圈半徑」）。
 * 沒指定時跟主角的 Collision 一樣大（主角大小 × 0.14；預設大小 152 → 21.28），主角大小選項改了也會跟著變。
 */
export function getNpcBlockerRadius(scene: { npcBlockerRadius?: unknown }, playerCollisionRadius = DEFAULT_NPC_BLOCKER_RADIUS) {
  const value = scene.npcBlockerRadius === undefined || scene.npcBlockerRadius === null ? NaN : Number(scene.npcBlockerRadius);
  return Number.isFinite(value) && value >= 0 ? value : playerCollisionRadius;
}

/** 待機呼吸：垂直 ±0.3%、水平反向 ∓0.1%，週期約 3.4 秒；每個角色用 ID 錯開節奏 */
export function getBreathingScale(id: string, timeMilliseconds: number) {
  let hash = 0;
  for (let index = 0; index < id.length; index++) hash = (hash * 31 + id.charCodeAt(index)) | 0;
  const phase = ((hash >>> 0) % 1000) / 1000 * Math.PI * 2;
  const period = 3200 + ((hash >>> 10) % 600);
  const wave = Math.sin(timeMilliseconds / period * Math.PI * 2 + phase);
  return { x: 1 - wave * 0.001, y: 1 + wave * 0.003 };
}

/** Farther feet draw first. Keep equal-depth NPCs deterministic and the player on top. */
export function sortSceneActors<T extends { id: string; kind: "npc" | "player"; footY: number }>(actors: readonly T[]): T[] {
  return [...actors].sort((a, b) => a.footY - b.footY ||
    (a.kind === b.kind ? a.id.localeCompare(b.id) : a.kind === "npc" ? -1 : 1));
}
