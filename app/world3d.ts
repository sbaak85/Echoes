// 3D 版章節：遊戲本體（movement-lab）照常執行，只有「地圖空間」換成 3D 場景頁面。
// 3D 場景的視線方向與 2D 地圖相同，所以遊戲繼續用地圖座標（像素）計算鏡頭、小地圖、提示點、存檔；
// 3D 頁面（scenes-3d/Ship_Interior/src/hosted.js 的 window.world3d）負責走路、碰撞、尋路與畫出底圖。
//   setActiveWorld3d → 換上 3D 場景的站位、互動範圍；沒有設定時遊戲就是原本的 2D 版
import type { ShipFireEffect } from "./ship-fire.ts";

type Point = { x: number; y: number };
export type World3dSpot = Point & { facing: string };
export type World3dZone = { points: Point[]; body: Point[]; hint: Point | null };
export type World3dInput = {
  /** 畫面方向：x 向右、y 向下，長度 0～1 */
  x: number; y: number;
  /** 走路速度倍率（生存狀態） */
  mag: number;
  keys: boolean;
  fast: boolean;
  /** 介面或劇情佔用操作：站住不動 */
  blocked: boolean;
};
export type World3dStory = {
  flags: Record<string, boolean | undefined>;
  alert: boolean;
  entryTime: number | null;
  fire: Parameters<ShipFireEffect["frame"]>[2] | null;
  shake: Point;
  npcs: Record<string, { present: boolean; spot: string | null }>;
};
type FireMethods = Pick<ShipFireEffect, "onBoom" | "onLineIgnite" | "triggerLine" | "reset">;

/** 3D 頁面提供的介面；座標都是 2D 地圖的像素 */
export type World3dPage = {
  sceneId: string;
  canvas: HTMLCanvasElement;
  /** 地上道具畫在這裡：疊在地板之上、角色之下 */
  under: HTMLCanvasElement;
  /** 一公尺是幾個地圖像素 */
  metre: number;
  scene: () => {
    spawn: World3dSpot | null;
    zones: Record<string, World3dZone>;
    triggers: Record<string, { points: Point[] }>;
    teleports: Record<string, World3dSpot>;
    npcs: Record<string, World3dSpot>;
  };
  npcZone: (npcId: string) => World3dZone | null;
  touching: (recordId: string) => boolean;
  walkable: (point: Point) => boolean;
  /** 可走，而且與角色在同一個房間 */
  reachable: (point: Point) => boolean;
  /** 這塊地板在畫面上看得見，沒有被前面的牆擋住 */
  inSight: (point: Point) => boolean;
  place: (point: Point, facing?: string) => boolean;
  face: (facing: string) => void;
  press: (screen: Point, target?: { id?: string; spot?: Point }) => boolean;
  hold: (screen: Point | null) => void;
  approach: (recordId: string) => boolean;
  halt: () => void;
  /** 正在走去互動或做互動動作 */
  readonly going: boolean;
  /** 正在做互動動作（轉身、伸手），做完才能走 */
  readonly busy: boolean;
  readonly walking: boolean;
  speak: (npcId: string | null) => void;
  onArrive: ((recordIds: string[]) => void) | null;
  step: (deltaSeconds: number, input: World3dInput) => World3dSpot & { metres: number };
  draw: (deltaSeconds: number, camera: Point, width: number, height: number, story: World3dStory) => void;
  fit: () => void;
  fire: FireMethods;
};

export type World3d = World3dPage & {
  /** 畫面大小跟著遊戲畫布 */
  resize: (width: number, height: number) => void;
};

/** 3D 版角色在畫面上的高度（地圖像素）；2D 版角色圖比較大，走路距離換算成同樣的步伐感 */
export const WORLD3D_CHARACTER_HEIGHT = 104;
export const WORLD3D_STRIDE_SCALE = 1.5;

let active: World3d | null = null;
export const setActiveWorld3d = (world: World3d | null) => { active = world; };
/** 目前場景有 3D 空間時回傳它；其他場景（或 2D 版）回傳 null，照原本的 2D 地圖執行 */
export const getWorld3d = (sceneId: string) => active && active.sceneId === sceneId ? active : null;
export const isWorld3dEdition = () => active !== null;

// 遊戲會用「重新載入頁面」讀檔、重試與結束章節；下一次進入章節選單時要接回 3D 版
const RESUME_KEY = "echoes:resume-3d";
const NOTICE_KEY = "echoes:entry-notice";
export type EntryNotice = "chapter02-ended";
const store = (key: string, value: string) => { try { sessionStorage.setItem(key, value); } catch { /* 沒有儲存空間：回到章節選單 */ } };
const take = (key: string) => { try { const value = sessionStorage.getItem(key); sessionStorage.removeItem(key); return value; } catch { return null; } };
/** 讀檔或重試後重新載入：不停在章節選單，直接用 3D 版接續存檔 */
export const requestResumeIn3d = () => { if (active) store(RESUME_KEY, "1"); };
export const takeResumeIn3d = () => take(RESUME_KEY) === "1";
export const requestEntryNotice = (notice: EntryNotice) => store(NOTICE_KEY, notice);
export const takeEntryNotice = () => take(NOTICE_KEY) as EntryNotice | null;

type Record3d = {
  id: string; npcId?: string; points?: Point[]; body3d?: Point[]; interactionHintPoint?: Point;
  interactionPoint?: unknown; interactionPoints?: unknown;
};
type SceneLike = {
  playerSpawn: Point & { facing?: string };
  interactables?: Record3d[];
  storyTriggers?: { id: string; points: Point[] }[];
  teleportPoints?: (Point & { id: string; facing?: string })[];
  npcs?: (Point & { id: string; facing?: string })[];
  occluders?: unknown;
  foregroundLayers?: unknown;
};

/** 同一份劇情資料，只把「擺在哪裡」換成 3D 場景的位置。3D 沒有擺放的互動不會出現 */
export function placeSceneIn3d<Scene extends object>(source: Scene, world: World3dPage): Scene {
  const scene = source as Scene & SceneLike;
  const placed = world.scene();
  return {
    ...scene,
    playerSpawn: placed.spawn ? { ...scene.playerSpawn, ...placed.spawn } : scene.playerSpawn,
    interactables: (scene.interactables ?? []).flatMap((record) => {
      const zone = record.npcId ? world.npcZone(record.npcId) : placed.zones[record.id];
      return zone ? [{
        ...record, points: zone.points, body3d: zone.body, interactionHintPoint: zone.hint ?? undefined,
        interactionPoint: undefined, interactionPoints: undefined,
      }] : [];
    }),
    storyTriggers: (scene.storyTriggers ?? []).flatMap((zone) =>
      placed.triggers[zone.id] ? [{ ...zone, points: placed.triggers[zone.id].points }] : []),
    teleportPoints: (scene.teleportPoints ?? []).flatMap((point) =>
      placed.teleports[point.id] ? [{ ...point, ...placed.teleports[point.id], id: point.id }] : []),
    npcs: (scene.npcs ?? []).flatMap((npc) => placed.npcs[npc.id] ? [{ ...npc, ...placed.npcs[npc.id], id: npc.id }] : []),
    // 牆面遮擋由 3D 畫面處理
    occluders: [], foregroundLayers: [],
  };
}

/** 對話綁定的 NPC 換了站位時，互動範圍與提示點跟著他 */
export function followNpcsIn3d(interactables: readonly Record3d[], world: World3dPage) {
  const zones = new Map<string, World3dZone | null>();
  for (const record of interactables) {
    if (!record.npcId || !record.body3d) continue;
    if (!zones.has(record.npcId)) zones.set(record.npcId, world.npcZone(record.npcId));
    const zone = zones.get(record.npcId);
    if (!zone) continue;
    record.points = zone.points;
    record.body3d = zone.body;
    record.interactionHintPoint = zone.hint ?? undefined;
  }
}

/** 與 ShipFireEffect 相同的用法；火焰、爆炸畫在 3D 畫面裡，條件判斷仍由遊戲給 */
export function createWorld3dFire(world: World3dPage, data: ShipFireEffect["data"]) {
  let env: World3dStory["fire"] = null;
  let used = false;
  const effect = {
    data,
    set onBoom(listener: ShipFireEffect["onBoom"]) { world.fire.onBoom = listener; },
    set onLineIgnite(listener: ShipFireEffect["onLineIgnite"]) { world.fire.onLineIgnite = listener; },
    triggerLine: (...args: Parameters<ShipFireEffect["triggerLine"]>) => world.fire.triggerLine(...args),
    frame(_context: unknown, _time: number, next: NonNullable<World3dStory["fire"]>) { env = next; used = true; },
    reset() { if (used) world.fire.reset(); used = false; env = null; },
    // 起火後的阻擋圈由 3D 場景自己擋路
    activeBlockers: () => [],
    get env() { return env; },
  };
  return effect as unknown as ShipFireEffect & { readonly env: World3dStory["fire"] };
}
