// 3D 版章節：遊戲本體（movement-lab）照常執行，只有「地圖空間」換成 3D 場景頁面。
// 3D 場景的視線方向與 2D 地圖相同，所以遊戲繼續用地圖座標（像素）計算鏡頭、小地圖、提示點、存檔；
// 3D 頁面（scenes-3d/_shared/scene-hosted3d.js 的 window.world3d）負責走路、碰撞、尋路與畫出底圖。
//   registerWorld3d → 換上 3D 場景的站位、互動範圍；一個都沒有時遊戲就是原本的 2D 版
import type { ShipFireEffect } from "./ship-fire.ts";

type Point = { x: number; y: number };
export type World3dSpot = Point & { facing: string };
export type World3dZone = { points: Point[]; body: Point[]; hint: Point | null };
export type World3dNpcState = World3dSpot & {
  /** 路線的淡入淡出（0～1） */
  opacity: number;
  /** 已經出發（走完也算）、還在路上、在 3D 場景裡有沒有路線 */
  started: boolean; walking: boolean; route: boolean;
};
type NpcCommand = "npcWalk" | "npcAction" | "npcFace";
type NpcStep = { npcId: string; actionId?: string; loop?: boolean; interrupt?: boolean; facing?: string };
export type World3dInput = {
  /** 畫面方向：x 向右、y 向下，長度 0～1 */
  x: number; y: number;
  /** 走路速度倍率（生存狀態） */
  mag: number;
  keys: boolean;
  fast: boolean;
  /** 介面或劇情佔用操作：站住不動 */
  blocked: boolean;
  /** 劇情指定的主角姿勢；null＝不指定 */
  posture?: World3dPosture | null;
};
/** injured：受傷半躺待機；rise：從半躺起身，做完就站立待機；stand：立刻站好 */
export type World3dPosture = "injured" | "rise" | "stand";
export type World3dStory = {
  flags: Record<string, boolean | undefined>;
  alert: boolean;
  entryTime: number | null;
  fire: Parameters<ShipFireEffect["frame"]>[2] | null;
  shake: Point;
  npcs: Record<string, { present: boolean; spot: string | null; opacity: number }>;
  /** 選單等介面開著：NPC 停在路上等 */
  paused: boolean;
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
  /** 這個場景自己的地圖大小；null＝與 2D 地圖相同 */
  size: { width: number; height: number } | null;
  scene: () => {
    spawn: World3dSpot | null;
    zones: Record<string, World3dZone>;
    triggers: Record<string, { points: Point[] }>;
    exits: Record<string, World3dZone>;
    teleports: Record<string, World3dSpot>;
    entries: Record<string, World3dSpot>;
    items: Record<string, Point>;
    npcs: Record<string, World3dSpot>;
  };
  /** 小地圖：每一格是不是走得到的地面；null＝沿用 2D 地圖的形狀 */
  groundMask: ((columns: number, rows: number) => Uint8Array) | null;
  npcZone: (npcId: string) => World3dZone | null;
  touching: (recordId: string) => boolean;
  /** 站在劇情觸發區或出口裡（上下層分開算） */
  standingIn: (recordId: string) => boolean;
  walkable: (point: Point) => boolean;
  /** 可走，而且就在角色附近走得到（船艙：同一個房間） */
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
  /** 正在做互動動作（轉身、伸手）、半躺或起身，做完才能走 */
  readonly busy: boolean;
  readonly walking: boolean;
  speak: (npcId: string | null) => void;
  npcAt: (npcId: string) => World3dNpcState | null;
  /** 劇情演出要 NPC 做的事；做完呼叫 done。false＝現在不能做 */
  command: (type: NpcCommand, step: NpcStep, done?: () => void) => boolean;
  /** 直接到做完的樣子 */
  settle: (type: NpcCommand, step: NpcStep) => void;
  /** 回到原位，路線重新等出發 */
  resetNpc: (npcId: string) => void;
  onArrive: ((recordIds: string[]) => void) | null;
  /** steps：這一格裡主角的腳落地幾次（0 或 1），由走路／奔跑動畫的落腳幀決定 */
  step: (deltaSeconds: number, input: World3dInput) => World3dSpot & { metres: number; steps: number };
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

const worlds = new Map<string, World3d>();
export const registerWorld3d = (world: World3d) => { worlds.set(world.sceneId, world); };
export const clearWorlds3d = () => worlds.clear();
/** 目前場景有 3D 空間時回傳它；其他場景（或 2D 版）回傳 null，照原本的 2D 地圖執行 */
export const getWorld3d = (sceneId: string) => worlds.get(sceneId) ?? null;
export const isWorld3dEdition = () => worlds.size > 0;

/** 載入並登記一個場景的 3D 空間；沒有 3D 版的場景回傳 null（game-entry 設定） */
type World3dLoader = (sceneId: string) => Promise<void> | null;
let loader: World3dLoader | null = null;
export const setWorld3dLoader = (next: World3dLoader | null) => { loader = next; };
/** 3D 版走進還沒載入的場景之前先等它；null＝不必等（2D 版、已載入，或那個場景沒有 3D 版） */
export const loadWorld3d = (sceneId: string) => !isWorld3dEdition() || worlds.has(sceneId) ? null : loader?.(sceneId) ?? null;

// 遊戲會用「重新載入頁面」讀檔、重試與結束章節；下一次進入章節選單時要接回 3D 版
const START_KEY = "echoes:start-3d";
const store = (key: string, value: string) => { try { sessionStorage.setItem(key, value); } catch { /* 沒有儲存空間：回到章節選單 */ } };
const take = (key: string) => { try { const value = sessionStorage.getItem(key); sessionStorage.removeItem(key); return value; } catch { return null; } };
/** 讀檔、重試或直接接下一章而重新載入時，之後也用 3D 版 */
export const requestStartIn3d = () => { if (isWorld3dEdition()) store(START_KEY, "1"); };
export const takeStartIn3d = () => take(START_KEY) === "1";

/** 3D 場景的地圖比 2D 大，兩邊的座標以此互換（app/world3d-frames.json） */
export type World3dFrame = { metre: number; origin: number[]; width: number; height: number; map2d: { metre: number; origin: number[] } };
/** 2D 地圖的位置在 3D 場景地圖上的哪裡（to 為 2d 時反過來） */
export function convertPoint<P extends Point>(point: P, frame: World3dFrame, to: "2d" | "3d"): P {
  const [from, into] = to === "2d" ? [frame, frame.map2d] : [frame.map2d, frame];
  return {
    ...point,
    x: into.origin[0] + (point.x - from.origin[0]) / from.metre * into.metre,
    y: into.origin[1] + (point.y - from.origin[1]) / from.metre * into.metre,
  };
}
type Placed = { sceneId: string; position: Point; interactionPoint: Point };
/** 地上的道具：存檔一律記 2D 地圖的位置，兩個版本讀同一份存檔都在對的地方。回傳新的一份 */
export function convertPlacedItems<Item extends Placed>(items: readonly Item[], frames: Readonly<Record<string, World3dFrame>>, to: "2d" | "3d"): Item[] {
  return items.map((item) => {
    const frame = isWorld3dEdition() && Object.hasOwn(frames, item.sceneId) ? frames[item.sceneId] : null;
    if (!frame) return item;
    return { ...item, position: convertPoint(item.position, frame, to), interactionPoint: convertPoint(item.interactionPoint, frame, to) };
  });
}

type Record3d = {
  id: string; npcId?: string; points?: Point[]; body3d?: Point[]; interactionHintPoint?: Point;
  interactionPoint?: unknown; interactionPoints?: unknown;
};
type SceneLike = {
  world?: { width: number; height: number };
  connections?: { id: string; area: Point[]; interactionHintPoint?: Point }[];
  entryPoints?: (Point & { id: string; facing?: string })[];
  itemPoints?: (Point & { id: string })[];
  movementGuides?: unknown;
  playerSpawn: Point & { facing?: string };
  interactables?: Record3d[];
  storyTriggers?: { id: string; points: Point[] }[];
  teleportPoints?: (Point & { id: string; facing?: string })[];
  npcs?: (Point & { id: string; facing?: string })[];
  occluders?: unknown;
  foregroundLayers?: unknown;
};

/**
 * 同一份劇情資料，只把「擺在哪裡」換成 3D 場景的位置。3D 沒有擺放的互動不會出現。
 * 開新章節與讀檔的起點是 MapEditor 3D 模式擺的玩家出生點；沒擺的場景才換算 2D 版的位置
 */
export function placeSceneIn3d<Scene extends object>(source: Scene, world: World3dPage, frame?: World3dFrame): Scene {
  const scene = source as Scene & SceneLike;
  const placed = world.scene();
  const at = <P extends Point & { id: string }>(points: P[] | undefined, spots: Record<string, Point>) =>
    (points ?? []).flatMap((point) => spots[point.id] ? [{ ...point, ...spots[point.id], id: point.id }] : []);
  return {
    ...scene,
    ...(world.size && { world: { ...scene.world, ...world.size } }),
    playerSpawn: placed.spawn ? { ...scene.playerSpawn, ...placed.spawn } : frame ? convertPoint(scene.playerSpawn, frame, "3d") : scene.playerSpawn,
    interactables: (scene.interactables ?? []).flatMap((record) => {
      const zone = record.npcId ? world.npcZone(record.npcId) : placed.zones[record.id];
      return zone ? [{
        ...record, points: zone.points, body3d: zone.body, interactionHintPoint: zone.hint ?? undefined,
        interactionPoint: undefined, interactionPoints: undefined,
      }] : [];
    }),
    storyTriggers: (scene.storyTriggers ?? []).flatMap((zone) =>
      placed.triggers[zone.id] ? [{ ...zone, points: placed.triggers[zone.id].points }] : []),
    connections: (scene.connections ?? []).flatMap((exit) => {
      const zone = placed.exits[exit.id];
      return zone ? [{ ...exit, area: zone.points, body3d: zone.body, interactionHintPoint: zone.hint ?? undefined }] : [];
    }),
    teleportPoints: at(scene.teleportPoints, placed.teleports),
    entryPoints: at(scene.entryPoints, placed.entries),
    itemPoints: at(scene.itemPoints, placed.items),
    npcs: at(scene.npcs, placed.npcs),
    // 遮擋與強制引導線由 3D 場景處理
    occluders: [], foregroundLayers: [], movementGuides: [],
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
