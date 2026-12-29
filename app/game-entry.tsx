"use client";

import { useCallback, useEffect, useRef, useState, type ComponentType } from "react";
import "./game-entry.css";
import {
  CHAPTER_AUTO_START_INLINE_SCRIPT,
  hideChapterHandoffCover,
  showChapterHandoffCover,
  takeChapterAutoStart,
  takeSavedGameResume,
} from "./chapter02-ending";
import { LoadingHint } from "./loading-hint";
import { cursorOwnership } from "./cursor-ownership";
import { PROLOGUE_NEXT_CHAPTER } from "./prologue-flow";
import { preloadPrologueIllustrations, stopPrologueIllustrationPreload } from "./prologue-preload";
import { setWorld3dLoader, takeStartIn3d } from "./world3d";
import { getScene3dChapterStart, getScene3dForResume, hasScene3d, hasScene3dChapter, openScene3d, type Scene3dSession } from "./scene3d-frame";
import { isDocumentFullscreen, subscribeStageFullscreenChanges } from "./stage-fullscreen";

const endChapterHandoff = () => hideChapterHandoffCover();

type FullscreenDocument = Document & {
  webkitFullscreenEnabled?: boolean;
  webkitExitFullscreen?: () => void | Promise<void>;
};
type FullscreenElement = HTMLElement & { webkitRequestFullscreen?: () => void | Promise<void> };

/** 瀏覽器是否支援全螢幕 API（iPhone Safari 不支援，按鈕就不顯示） */
const canRequestFullscreen = () => {
  const doc = document as FullscreenDocument;
  return Boolean(doc.fullscreenEnabled || doc.webkitFullscreenEnabled);
};

/**
 * 章節選單的全螢幕切換：對整個頁面（html）開全螢幕，
 * 進入序章或遊戲後仍維持全螢幕（遊戲內的全螢幕鈕也認得這個狀態，可再按一次退出）。
 */
async function toggleEntryFullscreen() {
  const doc = document as FullscreenDocument;
  try {
    if (isDocumentFullscreen()) {
      if (doc.exitFullscreen) await doc.exitFullscreen();
      else await doc.webkitExitFullscreen?.();
      return;
    }
    const root = document.documentElement as FullscreenElement;
    if (root.requestFullscreen) await root.requestFullscreen({ navigationUI: "hide" });
    else await root.webkitRequestFullscreen?.();
  } catch {
    // 使用者或瀏覽器拒絕：維持原狀即可
  }
}

/** 章節選單（由上而下）：序章、第二章、第三章 */
const ENTRY_OPTIONS = [
  { id: "prologue", kicker: "PROLOGUE", title: "序章", subtitle: "人類的希望" },
  { id: 2, kicker: "CHAPTER 02", title: "第二章", subtitle: "突如其來的意外" },
  { id: 3, kicker: "CHAPTER 03", title: "第三章", subtitle: "存活的準備" },
] as const;
type EntryOptionId = (typeof ENTRY_OPTIONS)[number]["id"];

/** 章節選單的兩個分頁：章節與流程相同，差別只在序章之後進入 2D 地圖或 3D 場景。序章兩邊共用 */
const EDITIONS = [
  { id: "2d", title: "2D 版" },
  { id: "3d", title: "3D 版" },
] as const;
type Edition = (typeof EDITIONS)[number]["id"];
/** 3D 版還沒做好的章節不能選 */
const isOptionAvailable = (edition: Edition, id: EntryOptionId) =>
  edition === "2d" || id === "prologue" || hasScene3dChapter(id);
/** 序章播出開場字幕後才在背景載入 3D 場景：載入時的短暫停頓落在黑畫面字幕期間 */
const SCENE3D_PRELOAD_DELAY_MS = 600;

export function GameEntry() {
  const [Game, setGame] = useState<ComponentType | null>(null);
  const [ProloguePlayer, setProloguePlayer] = useState<ComponentType<{ onComplete: () => void; initialGamepadMode?: boolean }> | null>(null);
  const [selected, setSelected] = useState(0);
  const [owner, setOwner] = useState("directional");
  const [gamepadMode, setGamepadMode] = useState(false);
  const takeDirectional = useCallback((gamepad = false) => {
    cursorOwnership.take("directional"); setOwner("directional"); setGamepadMode(gamepad);
  }, []);
  const [loading, setLoading] = useState(false);
  /** 序章播完、下一章還在載入：畫面全黑，顯示載入中 */
  const [prologueEnded, setPrologueEnded] = useState(false);
  // 行動裝置版右下角的全螢幕鈕（只在支援全螢幕 API 時顯示；手機版版面由 CSS 決定是否出現）
  const [fullscreenSupported, setFullscreenSupported] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  useEffect(() => {
    setFullscreenSupported(canRequestFullscreen());
    const update = () => setFullscreen(isDocumentFullscreen());
    update();
    return subscribeStageFullscreenChanges(update);
  }, []);
  const [error, setError] = useState("");
  const [edition, setEdition] = useState<Edition>("2d");
  const editionRef = useRef<Edition>("2d");
  // 3D 版：同一個遊戲本體，地圖空間換成 3D 場景（scene3d-frame.ts 載入、world3d.ts 銜接）
  const scene3dRef = useRef<Scene3dSession | null>(null);
  const busy = useRef(false);
  const selectedRef = useRef(0);
  const autoStartChapterRef = useRef<2 | 3 | null | undefined>(undefined);
  const savedSceneRef = useRef<string | null>(null);
  const startIn3dRef = useRef(false);
  /** chapter 為 null：不開新遊戲；有 savedSceneId 時接續存檔，從存檔的場景開始 */
  const choose = useCallback(async (chapter: 2 | 3 | null, savedSceneId: string | null = null) => {
    if (busy.current) return;
    busy.current = true;
    setLoading(true);
    setError("");
    // 不播序章（或序章已播完）：停止還沒下載的序章插圖，頻寬讓給地圖與遊戲模組
    stopPrologueIllustrationPreload();
    try {
      // No game/scene/story module is requested before a chapter is selected.
      const gameModule = await import("./movement-lab");
      if (chapter !== null) await gameModule.prepareChapterStart(chapter);
      else if (savedSceneId) await gameModule.prepareSavedScene(savedSceneId);
      setGame(() => gameModule.MovementLab);
    } catch (cause) {
      endChapterHandoff();
      setError(`載入失敗，請重新選擇章節。${cause instanceof Error ? cause.message : ""}`);
      busy.current = false;
      setLoading(false);
    }
  }, []);
  // 遊戲中走到的其他 3D 場景：載入後留著，來回不必再等
  const visitedScenes3dRef = useRef<Scene3dSession[]>([]);
  useEffect(() => () => {
    setWorld3dLoader(null);
    for (const session of [scene3dRef.current, ...visitedScenes3dRef.current]) session?.dispose();
    scene3dRef.current = null;
    visitedScenes3dRef.current = [];
  }, []);
  /** 在背景載入 3D 場景；序章期間先呼叫一次，進場時沿用同一個 */
  const prepareScene3d = useCallback((sceneId: string) => {
    if (scene3dRef.current?.sceneId !== sceneId) {
      scene3dRef.current?.dispose();
      scene3dRef.current = openScene3d(sceneId);
    }
    return scene3dRef.current;
  }, []);
  /** 進入 3D 版：等場景備妥，把它交給遊戲當地圖，之後與 2D 版完全相同。chapter 為 null：接續 savedSceneId 的存檔，不開新遊戲 */
  const enterScene3d = useCallback(async (sceneId: string, chapter: 2 | 3 | null, savedSceneId: string | null = null) => {
    if (busy.current) return;
    busy.current = true;
    setLoading(true);
    setError("");
    stopPrologueIllustrationPreload();
    try {
      const [world, gameModule] = await Promise.all([prepareScene3d(sceneId).ready, import("./movement-lab")]);
      gameModule.installWorld3d(world);
      const failed = new Set<string>();
      setWorld3dLoader((nextSceneId) => {
        if (!hasScene3d(nextSceneId) || failed.has(nextSceneId)) return null;
        const session = openScene3d(nextSceneId);
        return session.ready.then((next) => {
          visitedScenes3dRef.current.push(session);
          gameModule.installWorld3d(next);
        }, (cause) => {
          // 這個場景改用 2D 地圖，不讓流程卡住
          console.error(`[3D] ${nextSceneId} 載入失敗，改用 2D 地圖：`, cause);
          failed.add(nextSceneId);
          session.dispose();
        });
      });
      if (chapter !== null) await gameModule.prepareChapterStart(chapter);
      else if (savedSceneId) await gameModule.prepareSavedScene(savedSceneId);
      setGame(() => gameModule.MovementLab);
    } catch (cause) {
      scene3dRef.current?.dispose();
      scene3dRef.current = null;
      setProloguePlayer(null);
      endChapterHandoff();
      setError(`載入失敗，請重新選擇章節。${cause instanceof Error ? cause.message : ""}`);
      busy.current = false;
      setLoading(false);
    }
  }, [prepareScene3d]);
  /** 上下移動時跳過目前分頁不能選的章節 */
  const step = useCallback((from: number, direction: number) => {
    let next = from;
    do next = (next + direction + ENTRY_OPTIONS.length) % ENTRY_OPTIONS.length;
    while (!isOptionAvailable(editionRef.current, ENTRY_OPTIONS[next].id));
    return next;
  }, []);
  const select = useCallback((index: number) => {
    selectedRef.current = (index + ENTRY_OPTIONS.length) % ENTRY_OPTIONS.length;
    setSelected(selectedRef.current);
    // 橫式手機等矮螢幕：選單超出畫面時，方向鍵／手把選到的選項自動捲進可視範圍
    document.querySelectorAll<HTMLElement>(".chapter-entry-options button")[selectedRef.current]
      ?.scrollIntoView({ block: "nearest" });
  }, []);
  const showEdition = useCallback((next: Edition) => {
    if (busy.current || editionRef.current === next) return;
    editionRef.current = next;
    setEdition(next);
    setError("");
    if (!isOptionAvailable(next, ENTRY_OPTIONS[selectedRef.current].id)) select(step(selectedRef.current, -1));
  }, [select, step]);
  const switchEdition = useCallback((direction: number) => {
    const index = EDITIONS.findIndex((item) => item.id === editionRef.current);
    showEdition(EDITIONS[(index + direction + EDITIONS.length) % EDITIONS.length].id);
  }, [showEdition]);
  // 序章：不載入地圖，直接播放序章劇情畫面；播完（序章結束字幕之後）照「選擇第二章」的流程進入第二章
  const startPrologue = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setLoading(true);
    setError("");
    try {
      const prologueModule = await import("./prologue-player");
      setProloguePlayer(() => prologueModule.ProloguePlayer);
      // 序章播放期間先在背景載入遊戲模組，序章結束後能直接接上第二章
      if (editionRef.current === "3d") window.setTimeout(() => prepareScene3d(getScene3dChapterStart(PROLOGUE_NEXT_CHAPTER)), SCENE3D_PRELOAD_DELAY_MS);
      else void import("./movement-lab").catch(() => {});
    } catch (cause) {
      setError(`載入失敗，請重新選擇章節。${cause instanceof Error ? cause.message : ""}`);
      busy.current = false;
      setLoading(false);
    }
  }, [prepareScene3d]);
  const chooseOption = useCallback((id: EntryOptionId) => {
    if (!isOptionAvailable(editionRef.current, id)) return;
    if (id === "prologue") void startPrologue();
    else if (editionRef.current === "3d") void enterScene3d(getScene3dChapterStart(id), id);
    else void choose(id);
  }, [choose, enterScene3d, startPrologue]);
  const finishPrologue = useCallback(() => {
    setPrologueEnded(true);
    busy.current = false;
    if (editionRef.current === "3d") void enterScene3d(getScene3dChapterStart(PROLOGUE_NEXT_CHAPTER), PROLOGUE_NEXT_CHAPTER);
    else void choose(PROLOGUE_NEXT_CHAPTER);
  }, [choose, enterScene3d]);

  // 遊戲畫面換上來之後才收掉全黑，中間不會閃出選單
  useEffect(() => { if (Game) endChapterHandoff(); }, [Game]);
  useEffect(() => {
    // 章節結尾交接（例：第二章墜毀後）：重新載入後不顯示選單，全黑直接開始下一章
    // 讀檔或重試後的重新載入：同樣全黑，直接接續存檔
    // 標記只讀一次（StrictMode 重跑 effect 時沿用同一個結果）
    if (autoStartChapterRef.current === undefined) {
      autoStartChapterRef.current = takeChapterAutoStart();
      savedSceneRef.current = takeSavedGameResume();
      startIn3dRef.current = takeStartIn3d();
      // 之後若載入失敗回到選單，仍停在 3D 版分頁
      if (startIn3dRef.current) {
        editionRef.current = "3d";
        setEdition("3d");
      }
    }
    const chapter = autoStartChapterRef.current, savedSceneId = savedSceneRef.current;
    if (chapter === null && !savedSceneId) { endChapterHandoff(); return; }
    showChapterHandoffCover();
    const frame = requestAnimationFrame(() => {
      if (savedSceneId) {
        if (startIn3dRef.current) void enterScene3d(getScene3dForResume(savedSceneId), null, savedSceneId);
        else void choose(null, savedSceneId);
      } else if (chapter === null) return;
      else if (startIn3dRef.current) void enterScene3d(getScene3dChapterStart(chapter), chapter);
      else void choose(chapter);
    });
    return () => cancelAnimationFrame(frame);
  }, [choose, enterScene3d]);

  useEffect(() => {
    // Preserve the existing dedicated scene-preview URL contract.
    if (!new URLSearchParams(location.search).has("scene")) return;
    const frame = requestAnimationFrame(() => { void choose(null); });
    return () => cancelAnimationFrame(frame);
  }, [choose]);

  useEffect(() => {
    // 章節選單一出現就依播放順序預載序章插圖（章節交接自動開始、場景預覽網址不會停在選單，不預載）
    if (autoStartChapterRef.current || savedSceneRef.current || new URLSearchParams(location.search).has("scene")) return;
    preloadPrologueIllustrations();
  }, []);

  useEffect(() => {
    if (Game || ProloguePlayer) return;
    let frame = 0, armed = false, nextMove = 0, lastDirection = 0, lastSide = 0;
    const tick = (time: number) => {
      const pad = Array.from(navigator.getGamepads?.() ?? []).find((entry) => entry?.connected);
      const confirm = !!pad?.buttons[0]?.pressed;
      const axis = pad?.axes[1] ?? 0;
      const direction = pad?.buttons[12]?.pressed || axis < -.55 ? -1
        : pad?.buttons[13]?.pressed || axis > .55 ? 1 : 0;
      // 左右（十字鍵、左搖桿、LB／RB）切換 2D／3D 分頁；斜推時以上下為主
      const sideAxis = pad?.axes[0] ?? 0;
      const side = direction ? 0 : pad?.buttons[14]?.pressed || pad?.buttons[4]?.pressed || sideAxis < -.55 ? -1
        : pad?.buttons[15]?.pressed || pad?.buttons[5]?.pressed || sideAxis > .55 ? 1 : 0;
      if (!confirm && !direction && !side) armed = true;
      if (armed && !busy.current) {
        if (direction && (!lastDirection || direction !== lastDirection || time >= nextMove)) {
          takeDirectional(true);
          select(step(selectedRef.current, direction));
          nextMove = time + (lastDirection === direction ? 180 : 350);
        }
        if (side && !lastSide) {
          takeDirectional(true);
          switchEdition(side);
        }
        if (confirm) {
          armed = false;
          takeDirectional(true);
          chooseOption(ENTRY_OPTIONS[selectedRef.current].id);
        }
      }
      lastDirection = direction;
      lastSide = side;
      frame = requestAnimationFrame(tick);
    };
    const blur = () => { armed = false; lastDirection = 0; lastSide = 0; };
    const key = (event: KeyboardEvent) => {
      if (busy.current || event.repeat) return;
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault(); takeDirectional();
        switchEdition(event.key === "ArrowLeft" ? -1 : 1);
      } else if (["ArrowUp", "ArrowDown", "Tab"].includes(event.key)) {
        event.preventDefault(); takeDirectional();
        select(step(selectedRef.current, event.key === "ArrowUp" || event.shiftKey ? -1 : 1));
      } else if (event.key === "Enter" || event.key === " ") {
        event.preventDefault(); takeDirectional();
        chooseOption(ENTRY_OPTIONS[selectedRef.current].id);
      }
    };
    window.addEventListener("keydown", key);
    window.addEventListener("blur", blur);
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("keydown", key); window.removeEventListener("blur", blur); };
  }, [Game, ProloguePlayer, chooseOption, select, step, switchEdition, takeDirectional]);

  if (Game) return <Game />;
  if (ProloguePlayer) return <>
    <ProloguePlayer onComplete={finishPrologue} initialGamepadMode={gamepadMode} />
    {prologueEnded && <LoadingHint />}
  </>;
  return <main className="chapter-entry" data-owner={owner} aria-busy={loading}
    onPointerMove={(event) => {
      if (event.pointerType !== "mouse") return;
      setGamepadMode(false);
      setOwner("mouse");
      // 記下滑鼠位置：進入序章或遊戲後，遊戲游標從同一位置開始
      cursorOwnership.recordMouse(event.clientX, event.clientY);
    }}
    onPointerDown={(event) => {
      setGamepadMode(false);
      if (event.pointerType !== "mouse") cursorOwnership.take("touch");
      setOwner(event.pointerType === "touch" ? "touch" : "mouse");
      if (event.pointerType === "mouse") cursorOwnership.recordMouse(event.clientX, event.clientY, true);
    }}>
    {/* 在 HTML 解析時同步執行：有章節交接標記就先全黑，避免重新載入時閃出選單 */}
    <script dangerouslySetInnerHTML={{ __html: CHAPTER_AUTO_START_INLINE_SCRIPT }} />
    <section aria-labelledby="chapter-entry-title">
      <p className="chapter-entry-kicker">遠星迴聲</p>
      <h1 id="chapter-entry-title">選擇起始章節</h1>
      <div className="chapter-entry-tabs" role="tablist" aria-label="遊戲版本">
        {EDITIONS.map((item) => <button key={item.id} type="button" role="tab" id={`chapter-entry-tab-${item.id}`}
          aria-selected={edition === item.id} aria-controls="chapter-entry-options" tabIndex={-1}
          disabled={loading} onClick={() => showEdition(item.id)}>{item.title}</button>)}
      </div>
      <div className="chapter-entry-options" id="chapter-entry-options" role="tabpanel" aria-labelledby={`chapter-entry-tab-${edition}`}>
        {ENTRY_OPTIONS.map((option, index) => {
          const available = isOptionAvailable(edition, option.id);
          return <button key={option.id} type="button"
            disabled={loading || !available} data-selected={selected === index} data-unavailable={available ? undefined : ""}
            onFocus={() => select(index)} onClick={() => chooseOption(option.id)}>
            <span>{option.kicker}</span>
            <strong>{option.title}</strong>
            <small>{available ? option.subtitle : "3D 版製作中"}</small>
          </button>;
        })}
      </div>
      <p className="chapter-entry-note" role="status">{loading ? "正在載入場景…" : <>上下選擇章節開始新遊戲，左右切換 2D／3D 版。<br />可使用滑鼠、觸控、方向鍵或手把操作。</>}</p>
      {error && <p role="alert">{error}</p>}
    </section>
    {/* 章節交接或讀檔的全黑畫面才顯示（CHAPTER_AUTO_START_CSS） */}
    <LoadingHint />
    {/* 行動裝置版右下角：全螢幕切換。全螢幕需要真的點擊才能開啟，所以不加入方向鍵／手把的選項循環 */}
    {fullscreenSupported && <button type="button" className="chapter-entry-fullscreen"
      aria-label={fullscreen ? "退出全螢幕" : "進入全螢幕"} aria-pressed={fullscreen} tabIndex={-1}
      onClick={() => void toggleEntryFullscreen()}>
      <span aria-hidden="true"><i /><i /><i /><i /></span>
    </button>}
  </main>;
}
