"use client";
// 走路動態測試頁：只有一片格子地面，可切換操作迴聲或主角（另一位站著當比例參考），不讀存檔、不影響遊戲進度。
// 主角的走路沿用遊戲規則：面向 18° 容許範圍、遊戲速度設定、26 fps 依實際速度調整播放。
// 游標與操作沿用遊戲本體（app/game-pointer-visuals.ts 共用游標、點擊特效、按住指示與時序；
// 虛擬搖桿外觀沿用 app/touch-joystick-view.ts）。
// 選項面板調整「動作播放倍數／位移速度倍數」，按「寫入專案」寫回 app/npc-walk-config.ts（與遊戲共用）。
import { useEffect, useRef, useState } from "react";
import npcCatalogData from "../../public/characters/npc-catalog.json";
import {
  NPC_DIRECTIONS, getBreathingScale, getNpcBodyHeight, getSceneNpcRenderData, normalizeNpcCatalog, walkFacingForMotion,
  type NpcDirection,
} from "../scene-npcs";
import { drawEchoContactShadow, getEchoShadowPose, getWalkGait } from "../echo-contact-shadow";
import {
  NPC_WALK_ANIMATION_RATE_RANGE, NPC_WALK_MOVE_RATE_RANGE, NPC_WALK_TUNING_STEP, getNpcWalkTuning, type NpcWalkTuning,
} from "../npc-walk-config";
import { resolveRuntimePublicAssetUrl } from "../public-asset-url";
import { cursorOwnership, type CursorOwner } from "../cursor-ownership";
import { CursorPresentationGuard } from "../cursor-presentation";
import { createTouchJoystickView } from "../touch-joystick-view";
import { getIdleSpriteSources, makeTransparentIdleSprite } from "../player-idle-sprites";
import {
  drawTransparentCharacterSprite, getWalkFrameSources, makeTransparentWalkSprites,
  type TransparentCharacterSprite, type TransparentWalkSprite,
} from "../player-walk-sprites";
import { drawCharacterGroundShadow } from "../character-ground-shadow";
import { PLAYER_VISUAL_PROJECT_CONFIG } from "../player-visual-config";
import {
  GAMEPAD_CURSOR_SPEED, POINTER_HOLD_INDICATOR_DELAY_SECONDS, POINTER_RETARGET_INTERVAL_SECONDS, POINTER_RETARGET_MIN_WORLD_DISTANCE,
  TOUCH_DRAG_THRESHOLD_PX, TOUCH_EFFECT_DURATION_MS, TOUCH_TAP_MAX_MS,
  drawGameHeldPointerIndicator, drawGamePointerCursor, drawGameTapEffect, getTouchJoystickInput,
} from "../game-pointer-visuals";

const CATALOG = normalizeNpcCatalog(npcCatalogData);
const ECHO = CATALOG.characters.echo;
const PLAYER_SIZE = CATALOG.defaultHeight;
const ZOOM_RANGE = [0.5, 3] as const;
// 主角起點：迴聲起點右側（左側會被選項面板擋住），尺寸、速度與影子都用遊戲的專案預設值
const PLAYER_START = { x: 110, y: 0, facing: "S" as NpcDirection };
type ControlledCharacter = "echo" | "player";
const CHARACTER_LABELS: Record<ControlledCharacter, string> = { echo: "迴聲", player: "主角" };
const CAMERA_SWITCH_SECONDS = 0.35;
// 與遊戲 movement-lab.tsx 相同的主角走路參數
const PLAYER_WALK_FPS = 26;
const PLAYER_WALK_ANIMATION_MULTIPLIER = 1.2;
const FOOTSTEP_REFERENCE_SPEED = 210;
const FOOTSTEP_MIN_MOVEMENT_SPEED = 6;
const CARDINAL_DIRECTION_TOLERANCE = Math.tan((18 * Math.PI) / 180);
/** 與遊戲 getDirection 相同：接近正上下左右 18° 內算正方向，其餘算斜向 */
function getPlayerDirection(x: number, y: number): NpcDirection {
  const absoluteX = Math.abs(x), absoluteY = Math.abs(y);
  if (absoluteX <= absoluteY * CARDINAL_DIRECTION_TOLERANCE) return y < 0 ? "N" : "S";
  if (absoluteY <= absoluteX * CARDINAL_DIRECTION_TOLERANCE) return x > 0 ? "E" : "W";
  if (x > 0) return y < 0 ? "NE" : "SE";
  return y < 0 ? "NW" : "SW";
}
// 與遊戲相同的操作參數
const GAMEPAD_DEAD_ZONE = 0.18;
const GAMEPAD_TRIGGER_ACTIVE_THRESHOLD = 0.35;
const GAMEPAD_CURSOR_TAKEOVER_THRESHOLD = 0.35;
const ACCELERATED_WALK_SPEED_MULTIPLIER = 1.4;
const CAMERA_FOCUS_HEIGHT_RATIO = 0.25;
/** 遊戲的鏡頭縮放（桌機）：依視窗大小 1.08～1.45 */
const getGameZoom = (width: number, height: number) => Math.min(1.45, Math.max(1.08, Math.min(width / 920, height / 650)));
const applyGamepadDeadZone = (value: number) => {
  const magnitude = Math.abs(value);
  if (magnitude <= GAMEPAD_DEAD_ZONE) return 0;
  return Math.sign(value) * Math.min(1, Math.max(0, (magnitude - GAMEPAD_DEAD_ZONE) / (1 - GAMEPAD_DEAD_ZONE)));
};

// 假 3D 等角格子：菱形格高寬比取自遊戲場景透視。
// 場景圖地面線條實測約 31–33°（map_test01/02、06B、ship_interior），
// 迴聲走路圖的斜向前進角度為 31°，tan(31°) ≈ 0.6。
const ISO_TILE_WIDTH = 64;
const ISO_RATIO = 0.6;
const ISO_TILE_HEIGHT = ISO_TILE_WIDTH * ISO_RATIO;
type Point = { x: number; y: number };
type ViewBounds = { left: number; right: number; top: number; bottom: number };
// 世界座標 → 格子索引：格 (i, j) 中心 = ((i − j)·W/2, (i + j)·H/2)
const isoCell = (x: number, y: number) => ({ i: y / ISO_TILE_HEIGHT + x / ISO_TILE_WIDTH, j: y / ISO_TILE_HEIGHT - x / ISO_TILE_WIDTH });
function diamond(context: CanvasRenderingContext2D, i: number, j: number) {
  const cx = (i - j) * ISO_TILE_WIDTH / 2, cy = (i + j) * ISO_TILE_HEIGHT / 2;
  context.moveTo(cx, cy - ISO_TILE_HEIGHT / 2);
  context.lineTo(cx + ISO_TILE_WIDTH / 2, cy);
  context.lineTo(cx, cy + ISO_TILE_HEIGHT / 2);
  context.lineTo(cx - ISO_TILE_WIDTH / 2, cy);
  context.closePath();
}
function drawIsoGround(context: CanvasRenderingContext2D, view: ViewBounds, footX: number, footY: number, pixel: number) {
  const corners = [isoCell(view.left, view.top), isoCell(view.right, view.top), isoCell(view.left, view.bottom), isoCell(view.right, view.bottom)];
  const i0 = Math.floor(Math.min(...corners.map(c => c.i))) - 1, i1 = Math.ceil(Math.max(...corners.map(c => c.i))) + 1;
  const j0 = Math.floor(Math.min(...corners.map(c => c.j))) - 1, j1 = Math.ceil(Math.max(...corners.map(c => c.j))) + 1;
  // 棋盤格明暗，讓地面有材質感
  context.fillStyle = "#1a242a";
  context.beginPath();
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) if (((i + j) & 1) === 0) diamond(context, i, j);
  context.fill();
  // 腳下所在格高亮（方便看步距與滑步）
  const foot = isoCell(footX, footY);
  context.fillStyle = "rgba(127, 227, 211, 0.12)";
  context.beginPath(); diamond(context, Math.round(foot.i), Math.round(foot.j)); context.fill();
  // 格線：兩組斜線 y = ±ratio·x + c，c 每格間隔 H；格線位在格子邊界（半格偏移）
  const lines = (sign: 1 | -1, major: boolean) => {
    const cs = [view.top - sign * ISO_RATIO * view.left, view.top - sign * ISO_RATIO * view.right,
      view.bottom - sign * ISO_RATIO * view.left, view.bottom - sign * ISO_RATIO * view.right];
    const n0 = Math.floor(Math.min(...cs) / ISO_TILE_HEIGHT - 0.5), n1 = Math.ceil(Math.max(...cs) / ISO_TILE_HEIGHT - 0.5);
    context.beginPath();
    for (let n = n0; n <= n1; n++) {
      if ((((n % 4) + 4) % 4 === 0) !== major) continue;
      const c = (n + 0.5) * ISO_TILE_HEIGHT;
      context.moveTo(view.left, sign * ISO_RATIO * view.left + c);
      context.lineTo(view.right, sign * ISO_RATIO * view.right + c);
    }
    context.stroke();
  };
  context.lineWidth = pixel;
  context.strokeStyle = "rgba(120, 190, 200, 0.14)";
  lines(1, false); lines(-1, false);
  context.lineWidth = 1.5 * pixel;
  context.strokeStyle = "rgba(120, 190, 200, 0.34)";
  lines(1, true); lines(-1, true);
  // 遠處漸暗，增加景深感
  const fog = context.createLinearGradient(0, view.top, 0, view.bottom);
  fog.addColorStop(0, "rgba(17, 23, 28, 0.75)");
  fog.addColorStop(0.35, "rgba(17, 23, 28, 0)");
  fog.addColorStop(1, "rgba(17, 23, 28, 0.2)");
  context.fillStyle = fog;
  context.fillRect(view.left, view.top, view.right - view.left, view.bottom - view.top);
}

const IMAGES = new Map<string, HTMLImageElement>();
function image(file: string) {
  let item = IMAGES.get(file);
  if (!item) {
    item = new Image();
    item.decoding = "async";
    item.src = resolveRuntimePublicAssetUrl(file);
    IMAGES.set(file, item);
  }
  return item;
}
const ready = (file: string) => { const item = image(file); return item.complete && item.naturalWidth > 0; };
const clamp = (value: number, minimum: number, maximum: number) => Math.min(maximum, Math.max(minimum, value));
const snap = (value: number) => Number((Math.round(value / NPC_WALK_TUNING_STEP) * NPC_WALK_TUNING_STEP).toFixed(2));

type PanelItem = "character" | "animationRate" | "moveRate" | "zoom" | "reset" | "save";
const PANEL_ITEMS: PanelItem[] = ["character", "animationRate", "moveRate", "zoom", "reset", "save"];

export default function EchoWalkPreview() {
  const mainRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cursorCanvasRef = useRef<HTMLCanvasElement>(null);
  const [tuning, setTuning] = useState<NpcWalkTuning>(() => getNpcWalkTuning("echo"));
  const [saved, setSaved] = useState<NpcWalkTuning>(() => getNpcWalkTuning("echo"));
  const [zoom, setZoom] = useState(1.3);
  const [panelOpen, setPanelOpen] = useState(true);
  const [selected, setSelected] = useState<PanelItem>("character");
  const [owner, setOwner] = useState<CursorOwner>(cursorOwnership.owner);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "failed">("idle");
  const [controlled, setControlled] = useState<ControlledCharacter>("echo");
  const [readout, setReadout] = useState({ facing: "S" as NpcDirection, natural: 0, speed: 0, loaded: 0 });
  const tuningRef = useRef(tuning); tuningRef.current = tuning;
  const controlledRef = useRef(controlled); controlledRef.current = controlled;
  const zoomRef = useRef(zoom); zoomRef.current = zoom;
  const panelOpenRef = useRef(panelOpen); panelOpenRef.current = panelOpen;
  const selectedRef = useRef(selected); selectedRef.current = selected;
  const dirtyRef = useRef(false);
  dirtyRef.current = tuning.animationRate !== saved.animationRate || tuning.moveRate !== saved.moveRate;
  const actionsRef = useRef<{
    adjust: (item: PanelItem, direction: number) => void;
    activate: (item: PanelItem) => void;
    setCharacter: (next: ControlledCharacter) => void;
    toggleCharacter: () => void;
  }>(null!);

  const setTuningValue = (field: keyof NpcWalkTuning, value: number) => {
    const [minimum, maximum] = field === "animationRate" ? NPC_WALK_ANIMATION_RATE_RANGE : NPC_WALK_MOVE_RATE_RANGE;
    setTuning(current => ({ ...current, [field]: clamp(snap(value), minimum, maximum) }));
    setSaveState("idle");
  };
  const save = async () => {
    if (saveState === "saving") return;
    setSaveState("saving");
    try {
      const response = await fetch("/api/npc-walk-config", {
        method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ characterId: "echo", tuning: tuningRef.current }),
      });
      if (!response.ok) throw new Error("write-failed");
      setSaved(tuningRef.current);
      setSaveState("idle");
    } catch {
      setSaveState("failed");
    }
  };
  // 鍵盤、手把十字鍵、手把游標 A、滑鼠點擊共用同一組動作
  const setCharacter = (next: ControlledCharacter) => { controlledRef.current = next; setControlled(next); };
  actionsRef.current = {
    setCharacter,
    toggleCharacter: () => setCharacter(controlledRef.current === "echo" ? "player" : "echo"),
    adjust: (item, direction) => {
      if (item === "character") setCharacter(direction < 0 ? "echo" : "player");
      else if (item === "animationRate" || item === "moveRate") setTuningValue(item, tuningRef.current[item] + direction * NPC_WALK_TUNING_STEP);
      else if (item === "zoom") setZoom(value => clamp(Number((value + direction * 0.1).toFixed(1)), ...ZOOM_RANGE));
    },
    activate: item => {
      if (item === "character") actionsRef.current.toggleCharacter();
      else if (item === "reset") {
        if (!dirtyRef.current) return;
        setTuning(saved); setSaveState("idle");
        // 按完後按鈕變成停用，選取移到「寫入專案」
        selectedRef.current = "save"; setSelected("save");
      } else if (item === "save") void save();
    },
  };

  useEffect(() => {
    // 遊戲的鏡頭縮放當作初始值（仍可用面板調整）
    setZoom(Number(getGameZoom(window.innerWidth, window.innerHeight).toFixed(1)));
    const presentation = new CursorPresentationGuard(document);
    presentation.reconcile(cursorOwnership.owner, cursorOwnership.lastMouse);
    const unsubscribe = cursorOwnership.subscribe(next => {
      setOwner(next);
      presentation.reconcile(next, cursorOwnership.lastMouse);
    });
    return () => {
      unsubscribe();
      presentation.reconcile("mouse", null);
      delete document.documentElement.dataset.cursorOwner;
    };
  }, []);

  useEffect(() => {
    const host = mainRef.current, canvas = canvasRef.current, cursorCanvas = cursorCanvasRef.current;
    if (!host || !canvas || !cursorCanvas || !ECHO?.walk) return;
    const context = canvas.getContext("2d"), cursorContext = cursorCanvas.getContext("2d");
    if (!context || !cursorContext) return;
    const walk = ECHO.walk;
    // 8 方向走路圖與待機圖全部預載
    const allFiles = [...NPC_DIRECTIONS.flatMap(direction => walk.frames[direction]),
      ...NPC_DIRECTIONS.flatMap(direction => ECHO.sprites[direction] ? [ECHO.sprites[direction]!.file] : [])];
    allFiles.forEach(image);
    const gaits = Object.fromEntries(NPC_DIRECTIONS.map(direction => [direction, getWalkGait(walk.frames[direction])]));
    const gait = (direction: NpcDirection) => gaits[direction];
    const pixelScale = (direction: NpcDirection) => {
      const sprite = ECHO.sprites[direction];
      return sprite ? getNpcBodyHeight(CATALOG, direction, 1, PLAYER_SIZE) / sprite.bodyHeight : 0;
    };
    const naturalSpeed = (direction: NpcDirection) => (gaits[direction]?.stride ?? 0) * pixelScale(direction) * walk.fps;

    // 主角：與遊戲 drawPlayer 相同的 8 方向待機圖／走路圖、尺寸（size＝畫出的高度）與腳底影子
    const playerIdle = new Map<NpcDirection, TransparentCharacterSprite>();
    const playerWalk = new Map<NpcDirection, TransparentWalkSprite[]>();
    const playerImages: HTMLImageElement[] = [];
    const loadPlayerImage = (source: string, onload: () => void) => {
      const item = new Image();
      item.decoding = "async";
      item.onload = onload;
      item.src = resolveRuntimePublicAssetUrl(source);
      playerImages.push(item);
      return item;
    };
    const idleSources = getIdleSpriteSources();
    for (const direction of NPC_DIRECTIONS) {
      const idleImage: HTMLImageElement = loadPlayerImage(idleSources[direction], () => {
        try { playerIdle.set(direction, makeTransparentIdleSprite(direction, idleImage)); } catch { /* 尺寸不符就不畫 */ }
      });
      // 走路圖 26 格全部載入後才建立序列（與遊戲相同，缺格時用待機圖）
      const sources = getWalkFrameSources(direction);
      let remaining = sources.length;
      const frames: HTMLImageElement[] = sources.map(source => loadPlayerImage(source, () => {
        if (--remaining > 0) return;
        try { playerWalk.set(direction, makeTransparentWalkSprites(direction, frames)); } catch { /* 尺寸不符就不畫 */ }
      }));
    }
    const player = { x: PLAYER_START.x, y: PLAYER_START.y, facing: PLAYER_START.facing, elapsed: 0, moving: false, speed: 0 };
    const drawPlayer = () => {
      const walkFrames = player.moving ? playerWalk.get(player.facing) : undefined;
      const sprite = walkFrames
        ? walkFrames[Math.floor(player.elapsed * PLAYER_WALK_FPS) % walkFrames.length]
        : playerIdle.get(player.facing);
      if (!sprite) return;
      const renderedHeight = PLAYER_VISUAL_PROJECT_CONFIG.size;
      const renderedWidth = renderedHeight * (sprite.width / Math.max(1, sprite.height));
      const left = player.x - renderedWidth / 2, top = player.y - renderedHeight;
      drawCharacterGroundShadow(context, {
        footX: player.x, footY: player.y, size: renderedHeight,
        box: { left, top, width: renderedWidth, height: renderedHeight },
        tuning: PLAYER_VISUAL_PROJECT_CONFIG.shadows[player.facing],
        bootAnchors: sprite.bootAnchors,
      });
      drawTransparentCharacterSprite(context, sprite, left, top, renderedWidth, renderedHeight);
    };

    const echo = { x: 0, y: 0, facing: "S" as NpcDirection, cursor: 0, moving: false, speed: 0 };
    const drawEcho = (now: number) => {
      const render = getSceneNpcRenderData({ id: "echo-preview", characterId: "echo", facing: echo.facing, x: echo.x, y: echo.y, scale: 1 },
        CATALOG, PLAYER_SIZE);
      if (!render) return;
      const frames = walk.frames[echo.facing];
      const index = Math.floor(echo.cursor);
      const walkFile = echo.moving ? frames[((index % frames.length) + frames.length) % frames.length] : null;
      const file = walkFile && ready(walkFile) ? walkFile : render.sprite.file;
      if (!ready(file)) return;
      const shadow = getEchoShadowPose(file, walkFile ? echo.cursor - index : 0);
      context.save();
      if (!walkFile) {
        const breathing = getBreathingScale("echo-preview", now);
        context.translate(echo.x, echo.y); context.scale(breathing.x, breathing.y); context.translate(-echo.x, -echo.y);
      }
      if (shadow) drawEchoContactShadow(context, shadow, render.left, render.top, render.pixelScale);
      context.drawImage(image(file), render.left, render.top, render.width, render.height);
      context.restore();
    };
    const actorOf = (character: ControlledCharacter) => character === "echo" ? echo : player;
    let activeCharacter: ControlledCharacter = controlledRef.current;
    let cameraPan: { x: number; y: number; t: number } | null = null;
    let destination: Point | null = null;
    const keys = new Set<string>();
    let viewportWidth = 0, viewportHeight = 0;
    const camera = { x: 0, y: 0, zoom: 1 };
    const screenToWorld = (point: Point): Point => ({
      x: (point.x - viewportWidth / 2) / camera.zoom + camera.x,
      y: (point.y - viewportHeight / 2) / camera.zoom + camera.y,
    });
    const toCanvasPoint = (event: PointerEvent): Point => {
      const bounds = canvas.getBoundingClientRect();
      return { x: clamp(event.clientX - bounds.left, 0, viewportWidth), y: clamp(event.clientY - bounds.top, 0, viewportHeight) };
    };

    // ── 游標（與遊戲相同：滑鼠在地面上顯示遊戲游標；右搖桿操作虛擬游標）
    const virtualCursor = { x: 0, y: 0 };
    let virtualCursorPositioned = false;
    let mouseOverGround = false;

    // ── 點擊／按住移動（與遊戲相同的時序）
    let heldPointerId: number | null = null;
    let heldPointerScreen: Point | null = null;
    let heldPointerDuration = 0, heldPointerRetargetElapsed = 0;
    let heldPointerContinuous = false;
    let lastHeldPointerWorldTarget: Point | null = null;
    let heldPointerFeedback: { point: Point; reachable: boolean } | null = null;
    let touchEffect: { point: Point; reachable: boolean; startedAt: number } | null = null;
    const assignHeldPointerAction = (force: boolean) => {
      if (!heldPointerScreen) return;
      if (!force && !heldPointerContinuous) return;
      const target = screenToWorld(heldPointerScreen);
      if (!force && lastHeldPointerWorldTarget &&
        Math.hypot(target.x - lastHeldPointerWorldTarget.x, target.y - lastHeldPointerWorldTarget.y) < POINTER_RETARGET_MIN_WORLD_DISTANCE) return;
      lastHeldPointerWorldTarget = target;
      destination = target;
      heldPointerFeedback = { point: target, reachable: true };
    };
    const startHeldPointer = (event: PointerEvent, screenPoint: Point) => {
      virtualCursor.x = screenPoint.x; virtualCursor.y = screenPoint.y;
      heldPointerId = event.pointerId;
      heldPointerScreen = screenPoint;
      heldPointerDuration = 0; heldPointerRetargetElapsed = 0;
      heldPointerContinuous = false;
      lastHeldPointerWorldTarget = null; heldPointerFeedback = null; touchEffect = null;
      if (!canvas.hasPointerCapture(event.pointerId)) canvas.setPointerCapture(event.pointerId);
      assignHeldPointerAction(true);
    };
    const endHeldPointer = (event: PointerEvent, showTapEffect: boolean) => {
      if (event.pointerId !== heldPointerId) return;
      if (showTapEffect && !heldPointerContinuous && heldPointerFeedback) {
        touchEffect = { ...heldPointerFeedback, startedAt: performance.now() };
      }
      heldPointerId = null; heldPointerScreen = null;
      heldPointerDuration = 0; heldPointerRetargetElapsed = 0;
      heldPointerContinuous = false; lastHeldPointerWorldTarget = null; heldPointerFeedback = null;
      if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
    };

    // ── 觸控虛擬搖桿（畫面下半部：100ms 內放開且未移動 8dp 為單點，否則轉成搖桿）
    const joystickView = createTouchJoystickView(host);
    const touchJoystick = { input: { x: 0, y: 0 }, origin: { x: 0, y: 0 }, knob: { x: 0, y: 0 } };
    let touchJoystickPointerId: number | null = null;
    let pendingTouchJoystick: { pointerId: number; origin: Point; timer: number } | null = null;
    const updateTouchJoystick = (point: Point) => {
      const { input, knob } = getTouchJoystickInput(point.x - touchJoystick.origin.x, point.y - touchJoystick.origin.y);
      touchJoystick.input = input; touchJoystick.knob = knob;
    };
    const cancelPendingTouchJoystick = () => {
      if (!pendingTouchJoystick) return;
      window.clearTimeout(pendingTouchJoystick.timer);
      pendingTouchJoystick = null;
    };
    const promotePendingTouchJoystick = (current?: Point) => {
      const pending = pendingTouchJoystick;
      if (!pending) return;
      cancelPendingTouchJoystick();
      touchJoystickPointerId = pending.pointerId;
      touchJoystick.origin = pending.origin; touchJoystick.knob = { x: 0, y: 0 }; touchJoystick.input = { x: 0, y: 0 };
      try { if (!canvas.hasPointerCapture(pending.pointerId)) canvas.setPointerCapture(pending.pointerId); } catch { /* 已放開 */ }
      if (current) updateTouchJoystick(current);
    };
    const endTouchJoystick = (event: PointerEvent) => {
      if (event.pointerId !== touchJoystickPointerId) return false;
      if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
      touchJoystickPointerId = null;
      touchJoystick.input = { x: 0, y: 0 };
      return true;
    };

    const onPointerDown = (event: PointerEvent) => {
      if (!event.isPrimary) return;
      if (event.pointerType === "mouse" && event.button !== 0) return;
      event.preventDefault();
      cursorOwnership.take(event.pointerType === "touch" ? "touch" : "mouse");
      const point = toCanvasPoint(event);
      if (event.pointerType === "touch" && point.y >= viewportHeight * 0.5) {
        cancelPendingTouchJoystick();
        const pointerId = event.pointerId;
        pendingTouchJoystick = {
          pointerId, origin: point,
          timer: window.setTimeout(() => { if (pendingTouchJoystick?.pointerId === pointerId) promotePendingTouchJoystick(); }, TOUCH_TAP_MAX_MS),
        };
        canvas.setPointerCapture(pointerId);
        return;
      }
      startHeldPointer(event, point);
    };
    const onPointerMove = (event: PointerEvent) => {
      if (pendingTouchJoystick?.pointerId === event.pointerId) {
        const point = toCanvasPoint(event), { origin } = pendingTouchJoystick;
        if (Math.hypot(point.x - origin.x, point.y - origin.y) >= TOUCH_DRAG_THRESHOLD_PX) promotePendingTouchJoystick(point);
        return;
      }
      if (event.pointerId === touchJoystickPointerId) { updateTouchJoystick(toCanvasPoint(event)); return; }
      if (event.pointerId === heldPointerId) {
        const bounds = canvas.getBoundingClientRect();
        heldPointerScreen = { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
      }
    };
    const onPointerUp = (event: PointerEvent) => {
      if (endTouchJoystick(event)) return;
      if (pendingTouchJoystick?.pointerId === event.pointerId) {
        // 單點：在按下的位置走一般點擊流程
        const { origin } = pendingTouchJoystick;
        cancelPendingTouchJoystick();
        startHeldPointer(event, origin);
      }
      if (event.pointerId === heldPointerId) {
        const bounds = canvas.getBoundingClientRect();
        heldPointerScreen = { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
      }
      endHeldPointer(event, true);
    };
    const onPointerCancel = (event: PointerEvent) => {
      if (endTouchJoystick(event)) return;
      if (pendingTouchJoystick?.pointerId === event.pointerId) {
        cancelPendingTouchJoystick();
        if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
        return;
      }
      endHeldPointer(event, false);
    };
    // 實體滑鼠：與遊戲相同，只有在地面（畫布）上才畫遊戲游標，移到面板上改用系統游標
    const onPhysicalPointerMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") { cursorOwnership.take("touch"); return; }
      if (event.pointerType !== "mouse") return;
      if (!cursorOwnership.recordMouse(event.clientX, event.clientY, event.type === "pointerdown")) return;
      const bounds = canvas.getBoundingClientRect();
      virtualCursor.x = clamp(event.clientX - bounds.left, 0, viewportWidth);
      virtualCursor.y = clamp(event.clientY - bounds.top, 0, viewportHeight);
      virtualCursorPositioned = true;
      mouseOverGround = event.target === canvas;
    };
    const onPointerLeaveWindow = () => { mouseOverGround = false; };

    // ── 鍵盤
    const movementKeys = new Set(["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright", "shift"]);
    const panelKey = (key: string) => panelOpenRef.current && ["arrowup", "arrowdown", "arrowleft", "arrowright", "enter", " "].includes(key);
    const moveSelection = (direction: number) => {
      // 停用中的按鈕（沒有改動時的「回到專案預設」）跳過
      const items = PANEL_ITEMS.filter(item => item !== "reset" || dirtyRef.current);
      const index = Math.max(0, items.indexOf(selectedRef.current));
      const next = items[(index + direction + items.length) % items.length];
      selectedRef.current = next;
      setSelected(next);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if (key === "escape" || key === "tab") {
        event.preventDefault();
        if (!event.repeat) setPanelOpen(open => !open);
        return;
      }
      if (key === "q") {
        event.preventDefault();
        if (!event.repeat) actionsRef.current.toggleCharacter();
        return;
      }
      // 面板開著時方向鍵操作面板（上下選擇、左右調整、Enter 確認）；WASD 一律操作目前角色
      if (panelKey(key)) {
        event.preventDefault();
        cursorOwnership.take("directional");
        (document.activeElement as HTMLElement | null)?.blur?.();
        if (key === "arrowup" || key === "arrowdown") moveSelection(key === "arrowup" ? -1 : 1);
        else if (key === "arrowleft" || key === "arrowright") actionsRef.current.adjust(selectedRef.current, key === "arrowleft" ? -1 : 1);
        else if (!event.repeat) actionsRef.current.activate(selectedRef.current);
        return;
      }
      if (movementKeys.has(key)) { event.preventDefault(); keys.add(key); }
    };
    const onKeyUp = (event: KeyboardEvent) => { keys.delete(event.key.toLowerCase()); };
    const onBlur = () => { keys.clear(); };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointercancel", onPointerCancel);
    window.addEventListener("pointermove", onPhysicalPointerMove);
    window.addEventListener("pointerdown", onPhysicalPointerMove);
    document.addEventListener("pointerleave", onPointerLeaveWindow);

    // ── 手把（左搖桿移動、LT 加速、右搖桿虛擬游標、A 點游標下的按鈕、Y 切換角色、十字鍵操作面板、START 開關面板）
    let previousPad = { a: false, y: false, start: false, up: false, down: false, left: false, right: false };
    let padRepeatAt = 0;
    const activateVirtualCursorUi = () => {
      const bounds = canvas.getBoundingClientRect();
      const element = document.elementFromPoint(bounds.left + virtualCursor.x, bounds.top + virtualCursor.y);
      if (!(element instanceof HTMLElement)) return;
      const row = element.closest<HTMLElement>("[data-panel-item]");
      const item = row?.dataset.panelItem as PanelItem | undefined;
      if (item && PANEL_ITEMS.includes(item)) { selectedRef.current = item; setSelected(item); }
      element.closest<HTMLButtonElement>("button:not(:disabled)")?.click();
    };
    const readGamepad = (now: number, deltaTime: number) => {
      const gamepad = [...(navigator.getGamepads?.() ?? [])].find((pad): pad is Gamepad => Boolean(pad));
      if (!gamepad) return { x: 0, y: 0, accelerate: false };
      const pressed = (index: number) => Boolean(gamepad.buttons[index]?.pressed);
      const pad = { a: pressed(0), y: pressed(3), start: pressed(9), up: pressed(12), down: pressed(13), left: pressed(14), right: pressed(15) };
      const edge = (name: keyof typeof pad) => pad[name] && !previousPad[name];
      const stickX = applyGamepadDeadZone(gamepad.axes[0] ?? 0), stickY = applyGamepadDeadZone(gamepad.axes[1] ?? 0);
      const cursorX = applyGamepadDeadZone(gamepad.axes[2] ?? 0), cursorY = applyGamepadDeadZone(gamepad.axes[3] ?? 0);
      const accelerate = (gamepad.buttons[6]?.value ?? 0) >= GAMEPAD_TRIGGER_ACTIVE_THRESHOLD || pressed(6);
      if (edge("start")) setPanelOpen(open => !open);
      if (edge("y")) actionsRef.current.toggleCharacter();
      // 右搖桿：接管成手把游標
      const cursorLength = Math.hypot(cursorX, cursorY);
      if (cursorOwnership.owner === "gamepad" ? cursorLength > 0 : cursorLength >= GAMEPAD_CURSOR_TAKEOVER_THRESHOLD) {
        cursorOwnership.take("gamepad");
        if (!virtualCursorPositioned) { virtualCursor.x = viewportWidth / 2; virtualCursor.y = viewportHeight / 2; virtualCursorPositioned = true; }
        const marginX = Math.min(16, viewportWidth / 2), marginY = Math.min(16, viewportHeight / 2);
        virtualCursor.x = clamp(virtualCursor.x + cursorX * GAMEPAD_CURSOR_SPEED * deltaTime, marginX, viewportWidth - marginX);
        virtualCursor.y = clamp(virtualCursor.y + cursorY * GAMEPAD_CURSOR_SPEED * deltaTime, marginY, viewportHeight - marginY);
      }
      // 十字鍵：面板方向選擇
      if (panelOpenRef.current) {
        if (edge("up") || edge("down")) { cursorOwnership.take("directional"); moveSelection(pad.up ? -1 : 1); }
        const horizontal = pad.left ? -1 : pad.right ? 1 : 0;
        if (horizontal && (edge("left") || edge("right") || now >= padRepeatAt)) {
          cursorOwnership.take("directional");
          actionsRef.current.adjust(selectedRef.current, horizontal);
          padRepeatAt = now + (edge("left") || edge("right") ? 320 : 120);
        }
      }
      // A：手把游標模式點游標下的按鈕；方向模式確認目前選取
      if (edge("a")) {
        if (cursorOwnership.owner === "gamepad") activateVirtualCursorUi();
        else if (panelOpenRef.current) { cursorOwnership.take("directional"); actionsRef.current.activate(selectedRef.current); }
      }
      previousPad = pad;
      return { x: stickX, y: stickY, accelerate };
    };

    const resize = () => {
      const ratio = window.devicePixelRatio || 1;
      viewportWidth = canvas.clientWidth; viewportHeight = canvas.clientHeight;
      for (const target of [canvas, cursorCanvas]) {
        target.width = Math.round(viewportWidth * ratio);
        target.height = Math.round(viewportHeight * ratio);
      }
    };
    resize();
    window.addEventListener("resize", resize);

    let raf = 0, previous = performance.now(), lastReadout = 0;
    const frame = (now: number) => {
      const deltaTime = Math.min(0.05, (now - previous) / 1000);
      previous = now;
      const ratio = window.devicePixelRatio || 1;
      // 切換角色：原本的角色停下，取消點擊目的地，鏡頭平移到新角色
      if (controlledRef.current !== activeCharacter) {
        activeCharacter = controlledRef.current;
        destination = null; heldPointerFeedback = null; touchEffect = null;
        echo.moving = false; echo.cursor = 0; echo.speed = 0;
        player.moving = false; player.elapsed = 0; player.speed = 0;
        cameraPan = { x: camera.x, y: camera.y, t: 0 };
      }
      const actor = actorOf(activeCharacter);
      camera.zoom = zoomRef.current;
      const focusX = actor.x, focusY = actor.y - PLAYER_SIZE * CAMERA_FOCUS_HEIGHT_RATIO;
      if (cameraPan) {
        cameraPan.t = Math.min(1, cameraPan.t + deltaTime / CAMERA_SWITCH_SECONDS);
        const eased = 1 - (1 - cameraPan.t) ** 3;
        camera.x = cameraPan.x + (focusX - cameraPan.x) * eased;
        camera.y = cameraPan.y + (focusY - cameraPan.y) * eased;
        if (cameraPan.t >= 1) cameraPan = null;
      } else {
        camera.x = focusX; camera.y = focusY;
      }

      // 按住指標：超過 0.18 秒轉成持續移動，每 0.12 秒重新指定目的地
      if (heldPointerScreen) {
        heldPointerDuration += deltaTime;
        if (!heldPointerContinuous && heldPointerDuration >= POINTER_HOLD_INDICATOR_DELAY_SECONDS) {
          heldPointerContinuous = true;
          touchEffect = null;
        }
        heldPointerRetargetElapsed += deltaTime;
        if (heldPointerRetargetElapsed >= POINTER_RETARGET_INTERVAL_SECONDS) {
          heldPointerRetargetElapsed = 0;
          assignHeldPointerAction(false);
        }
      }

      // 與遊戲相同：鍵盤＋左搖桿＋虛擬搖桿相加後各軸限制在 ±1；有方向輸入時取消點擊目的地
      const pad = readGamepad(now, deltaTime);
      const pressed = (...names: string[]) => names.some(name => keys.has(name));
      const keyboardHorizontal = Number(pressed("d") || (!panelOpenRef.current && pressed("arrowright"))) -
        Number(pressed("a") || (!panelOpenRef.current && pressed("arrowleft")));
      const keyboardVertical = Number(pressed("s") || (!panelOpenRef.current && pressed("arrowdown"))) -
        Number(pressed("w") || (!panelOpenRef.current && pressed("arrowup")));
      const horizontal = clamp(keyboardHorizontal + pad.x + touchJoystick.input.x, -1, 1);
      const vertical = clamp(keyboardVertical + pad.y + touchJoystick.input.y, -1, 1);
      const inputLength = Math.hypot(horizontal, vertical);
      const accelerate = keys.has("shift") || pad.accelerate ? ACCELERATED_WALK_SPEED_MULTIPLIER : 1;
      let direction: Point | null = null, strength = 0, remaining = Infinity;
      if (inputLength > 0) {
        destination = null;
        direction = { x: horizontal / inputLength, y: vertical / inputLength };
        strength = Math.min(1, inputLength);
      } else if (destination) {
        const dx = destination.x - actor.x, dy = destination.y - actor.y, distance = Math.hypot(dx, dy);
        if (distance < 0.5) destination = null;
        else { direction = { x: dx / distance, y: dy / distance }; strength = 1; remaining = distance; }
      }
      const tuningNow = tuningRef.current;
      if (activeCharacter === "echo") {
        if (direction) {
          // 面向依走路圖實際前進角度挑最接近的方向（與遊戲內迴聲走位相同）
          const facing = walkFacingForMotion(direction.x, direction.y, echo.facing, gait);
          if (facing !== echo.facing && !echo.moving) echo.cursor = 0;
          echo.facing = facing;
          const speed = naturalSpeed(facing) * tuningNow.moveRate * strength * accelerate;
          const step = Math.min(speed * deltaTime, remaining);
          echo.x += direction.x * step;
          echo.y += direction.y * step;
          if (step >= remaining) destination = null;
          // 動作播放與位移同比例變化（類比推桿推一半、加速時腳步不會滑）
          echo.cursor += deltaTime * walk.fps * tuningNow.animationRate * strength * accelerate;
          echo.moving = true;
          echo.speed = speed;
        } else {
          echo.moving = false;
          echo.cursor = 0;
          echo.speed = 0;
        }
      } else {
        // 主角：與遊戲相同，速度＝遊戲速度設定 × 推桿力道 × 加速；動畫依實際速度調整，換方向從第 1 格開始
        let moved = 0;
        if (direction) {
          const facing = getPlayerDirection(direction.x, direction.y);
          if (facing !== player.facing) player.elapsed = 0;
          player.facing = facing;
          moved = Math.min(PLAYER_VISUAL_PROJECT_CONFIG.speed * strength * accelerate * deltaTime, remaining);
          player.x += direction.x * moved;
          player.y += direction.y * moved;
          if (moved >= remaining) destination = null;
        }
        const actualSpeed = moved / Math.max(deltaTime, Number.EPSILON);
        player.moving = actualSpeed >= FOOTSTEP_MIN_MOVEMENT_SPEED;
        player.speed = player.moving ? actualSpeed : 0;
        if (player.moving) {
          player.elapsed += deltaTime * clamp(actualSpeed / FOOTSTEP_REFERENCE_SPEED, 0.55, 1.75) * PLAYER_WALK_ANIMATION_MULTIPLIER;
        } else {
          player.elapsed = 0;
        }
      }

      // ── 世界
      const scale = camera.zoom * ratio;
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.fillStyle = "#11171c";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.setTransform(scale, 0, 0, scale, canvas.width / 2 - camera.x * scale, canvas.height / 2 - camera.y * scale);
      const halfWidth = viewportWidth / 2 / camera.zoom, halfHeight = viewportHeight / 2 / camera.zoom;
      drawIsoGround(context, { left: camera.x - halfWidth, right: camera.x + halfWidth, top: camera.y - halfHeight, bottom: camera.y + halfHeight },
        actor.x, actor.y, 1 / camera.zoom);

      // 腳底較上方（較遠）的角色先畫
      if (player.y > echo.y) { drawEcho(now); drawPlayer(); }
      else { drawPlayer(); drawEcho(now); }
      if (touchEffect) {
        const elapsed = now - touchEffect.startedAt;
        if (elapsed >= TOUCH_EFFECT_DURATION_MS) touchEffect = null;
        else drawGameTapEffect(context, touchEffect.point.x, touchEffect.point.y, clamp(elapsed / TOUCH_EFFECT_DURATION_MS, 0, 1), touchEffect.reachable);
      }

      // ── 螢幕空間：按住指示、虛擬搖桿、游標
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      if (heldPointerContinuous && heldPointerScreen) drawGameHeldPointerIndicator(context, heldPointerScreen.x, heldPointerScreen.y, now);
      joystickView.update(touchJoystickPointerId !== null, touchJoystick.origin.x, touchJoystick.origin.y, touchJoystick.knob.x, touchJoystick.knob.y);
      cursorContext.setTransform(ratio, 0, 0, ratio, 0, 0);
      cursorContext.clearRect(0, 0, viewportWidth, viewportHeight);
      const cursorOwner = cursorOwnership.owner;
      const showCursor = virtualCursorPositioned && (cursorOwner === "gamepad" || (cursorOwner === "mouse" && mouseOverGround));
      if (showCursor) drawGamePointerCursor(cursorContext, virtualCursor.x, virtualCursor.y, now);

      if (now - lastReadout > 200) {
        lastReadout = now;
        const loadedCount = allFiles.filter(ready).length + playerImages.filter(item => item.complete && item.naturalWidth > 0).length;
        setReadout(activeCharacter === "echo"
          ? { facing: echo.facing, natural: naturalSpeed(echo.facing), speed: echo.speed, loaded: loadedCount / (allFiles.length + playerImages.length) }
          : { facing: player.facing, natural: PLAYER_VISUAL_PROJECT_CONFIG.speed, speed: player.speed, loaded: loadedCount / (allFiles.length + playerImages.length) });
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      cancelPendingTouchJoystick();
      joystickView.dispose();
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("resize", resize);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerCancel);
      window.removeEventListener("pointermove", onPhysicalPointerMove);
      window.removeEventListener("pointerdown", onPhysicalPointerMove);
      document.removeEventListener("pointerleave", onPointerLeaveWindow);
    };
  }, []);

  const ratio = tuning.moveRate / tuning.animationRate;
  const dirty = tuning.animationRate !== saved.animationRate || tuning.moveRate !== saved.moveRate;
  const directional = owner === "directional";
  const rowProps = (item: PanelItem) => ({
    "data-panel-item": item,
    "data-selected": directional && selected === item ? true : undefined,
  });
  const slider = (item: "animationRate" | "moveRate", label: string, range: readonly [number, number]) => (
    <label className="ewp-row" {...rowProps(item)}>
      <span>{label}</span>
      <output>×{tuning[item].toFixed(2)}</output>
      <input type="range" min={range[0]} max={range[1]} step={NPC_WALK_TUNING_STEP} value={tuning[item]} tabIndex={-1}
        onPointerDown={() => setSelected(item)}
        onChange={event => setTuningValue(item, Number(event.target.value))} />
    </label>
  );

  return (
    <main ref={mainRef} className="ewp" data-owner={owner}>
      <style>{`
        .ewp { position: fixed; inset: 0; background: #11171c; color: #dbe7ea; font-family: "Microsoft JhengHei UI", system-ui, sans-serif; overflow: hidden; user-select: none; }
        .ewp .game-canvas { position: absolute; inset: 0; }
        .ewp *:focus, .ewp *:focus-visible { outline: none !important; -webkit-tap-highlight-color: transparent; }
        .ewp-panel { position: absolute; z-index: 20; top: 16px; left: 16px; width: min(340px, calc(100vw - 32px)); padding: 14px 14px 12px; border-radius: 12px;
          background: rgba(12, 22, 27, 0.9); border: 1px solid rgba(120, 220, 210, 0.25); box-shadow: 0 10px 30px rgba(0,0,0,.35); backdrop-filter: blur(6px); }
        .ewp-panel h1 { margin: 0 0 2px; font-size: 15px; letter-spacing: .04em; }
        .ewp-panel p { margin: 0 0 10px; font-size: 12px; color: #9fb5ba; line-height: 1.5; }
        .ewp-row { display: grid; grid-template-columns: 1fr auto; gap: 4px 8px; padding: 8px 10px; margin: 0 -10px; border-radius: 8px; border: 1px solid transparent; }
        .ewp-row span { font-size: 13px; }
        .ewp-row output { font: 600 13px ui-monospace, monospace; color: #7fe3d3; }
        .ewp-row input { grid-column: 1 / -1; width: 100%; accent-color: #7fe3d3; }
        .ewp-row[data-selected], .ewp[data-owner="mouse"] .ewp-row:hover { background: rgba(127, 227, 211, 0.1); border-color: rgba(127, 227, 211, 0.55); }
        .ewp-key { font-size: 12px; color: #7f969b; }
        .ewp-switch { grid-column: 1 / -1; display: flex; gap: 6px; margin-top: 2px; }
        .ewp-switch button { flex: 1; padding: 6px 8px; border-radius: 7px; border: 1px solid rgba(127, 227, 211, 0.3); background: rgba(127, 227, 211, 0.06);
          color: #9fb5ba; font: inherit; font-size: 13px; }
        .ewp-switch button[aria-pressed="true"] { background: rgba(127, 227, 211, 0.26); border-color: #7fe3d3; color: #f2fbfa; font-weight: 600; }
        .ewp[data-owner="mouse"] .ewp-switch button:hover { border-color: #7fe3d3; color: #dbe7ea; }
        .ewp-section { margin: 10px 0 2px; padding-top: 10px; border-top: 1px solid rgba(127, 227, 211, 0.15); font-size: 12px; color: #9fb5ba; letter-spacing: .04em; }
        .ewp-info { font-size: 12px; color: #9fb5ba; margin: 6px 0 10px; line-height: 1.6; }
        .ewp-info b { color: #ffd27a; font-weight: 600; }
        .ewp-buttons { display: flex; gap: 8px; }
        .ewp-buttons button { flex: 1; padding: 8px 10px; border-radius: 8px; border: 1px solid rgba(127, 227, 211, 0.35); background: rgba(127, 227, 211, 0.08);
          color: #dbe7ea; font: inherit; font-size: 13px; }
        .ewp-buttons button:disabled { opacity: .45; }
        .ewp-buttons button[data-selected], .ewp[data-owner="mouse"] .ewp-buttons button:not(:disabled):hover { background: rgba(127, 227, 211, 0.22); border-color: #7fe3d3; }
        .ewp-toggle { position: absolute; z-index: 20; top: 16px; left: 16px; padding: 8px 12px; border-radius: 8px; border: 1px solid rgba(127, 227, 211, 0.35);
          background: rgba(12, 22, 27, 0.85); color: #dbe7ea; font: inherit; font-size: 13px; }
        .ewp[data-owner="mouse"] .ewp-toggle:hover { border-color: #7fe3d3; }
        .ewp-help { position: absolute; z-index: 20; bottom: 14px; left: 50%; transform: translateX(-50%); font-size: 12px; color: #7f969b; white-space: nowrap; pointer-events: none; }
      `}</style>
      <canvas ref={canvasRef} className="game-canvas" />
      {panelOpen ? (
        <section className="ewp-panel" aria-label="走路動態測試選項">
          <h1>走路動態測試</h1>
          <p>操作與遊戲相同：點擊／按住地面移動、WASD、左搖桿、手機下半部拖曳搖桿；Shift／LT 加速；Q／Y 切換角色。面板：方向鍵或十字鍵上下選擇、左右調整，Enter／A 確認；右搖桿為手把游標；Esc／Tab／START 收合。</p>
          <div className="ewp-row" {...rowProps("character")}>
            <span>操作角色</span>
            <span className="ewp-key">Q／Y 切換</span>
            <div className="ewp-switch">
              {(["echo", "player"] as const).map(id => (
                <button key={id} type="button" tabIndex={-1} aria-pressed={controlled === id}
                  onPointerDown={() => setSelected("character")}
                  onClick={() => actionsRef.current.setCharacter(id)}>{CHARACTER_LABELS[id]}</button>
              ))}
            </div>
          </div>
          <div className="ewp-section">迴聲走路動態（遊戲共用）</div>
          {slider("animationRate", "動作播放倍數", NPC_WALK_ANIMATION_RATE_RANGE)}
          {slider("moveRate", "位移速度倍數", NPC_WALK_MOVE_RATE_RANGE)}
          <label className="ewp-row" {...rowProps("zoom")}>
            <span>鏡頭縮放（只影響這個測試頁）</span>
            <output>×{zoom.toFixed(1)}</output>
            <input type="range" min={ZOOM_RANGE[0]} max={ZOOM_RANGE[1]} step={0.1} value={zoom} tabIndex={-1}
              onPointerDown={() => setSelected("zoom")}
              onChange={event => setZoom(Number(event.target.value))} />
          </label>
          <div className="ewp-info">
            位移／動作＝<b>{ratio.toFixed(2)}</b>
            {Math.abs(ratio - 1) < 0.001 ? "（腳步與位移一致）" : ratio > 1 ? "（大於 1：腳往後滑）" : "（小於 1：腳往前滑）"}<br />
            {controlled === "echo"
              ? `迴聲 ${readout.facing} 方向：自然 ${readout.natural.toFixed(1)} px/s → 實際 ${(readout.natural * tuning.moveRate).toFixed(1)} px/s`
              : `主角 ${readout.facing} 方向：遊戲速度 ${readout.natural.toFixed(0)} px/s（上面的倍數只影響迴聲）`}
            {readout.speed > 0 ? `（目前 ${readout.speed.toFixed(1)}）` : ""}
            {readout.loaded < 1 ? `　圖片載入 ${Math.round(readout.loaded * 100)}%` : ""}
          </div>
          <div className="ewp-buttons">
            <button type="button" tabIndex={-1} disabled={!dirty} {...rowProps("reset")}
              onClick={() => actionsRef.current.activate("reset")}>回到專案預設</button>
            <button type="button" tabIndex={-1} disabled={saveState === "saving"} {...rowProps("save")}
              onClick={() => actionsRef.current.activate("save")}>
              {saveState === "saving" ? "寫入中…" : saveState === "failed" ? "儲存失敗，再試一次" : dirty ? "寫入專案" : "已寫入專案"}
            </button>
          </div>
          <div className="ewp-info" style={{ marginBottom: 0 }}>
            專案預設：動作 ×{saved.animationRate.toFixed(2)}／位移 ×{saved.moveRate.toFixed(2)}（app/npc-walk-config.ts，遊戲共用）
          </div>
        </section>
      ) : (
        <button className="ewp-toggle" type="button" tabIndex={-1} onClick={() => setPanelOpen(true)}>選項</button>
      )}
      <div className="ewp-help">點擊／按住地面・WASD・左搖桿：移動{CHARACTER_LABELS[controlled]}　·　Shift／LT：加速　·　Q／Y：切換角色　·　Esc／Tab／START：選項</div>
      <canvas ref={cursorCanvasRef} className="cursor-layer" aria-hidden="true" />
    </main>
  );
}
