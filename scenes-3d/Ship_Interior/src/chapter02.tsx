// Chapter 2 in the 3D ship. The story, its rules, its texts, sounds and screens are the 2D game's own modules
// (app/*), bundled into the page by build.cjs; this file does for the 3D scene what app/movement-lab.tsx does
// for the 2D map: it decides what can be used, plays it, and moves the chapter on. Progress is kept in memory
// only; the game's save data is never read or written.
import { useLayoutEffect, useReducer, useRef, useState, type CSSProperties } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import scene from "../../../public/maps/ship_interior.scene.json";
import questSource from "../../../public/quests/quest-data.json";
import { createChapter02StartFlow, CHAPTER02_BGM_START_DELAY_MS, CHAPTER02_BRIEFING_DONE_FLAG, CHAPTER02_BRIEFING_DONE_POINTS, CHAPTER02_START_DIALOGUE_ID, CHAPTER02_START_FLOW_ID } from "../../../app/chapter02-start-flow";
import { Chapter02WhiteRift, CHAPTER02_WARP_EXIT_FADE_IN_AUDIO_EVENT, CHAPTER02_WARP_EXIT_FADE_OUT_AUDIO_EVENT, CHAPTER02_WHITE_RIFT_FLOW, CHAPTER02_WHITE_RIFT_PENDING_FLAG, CHAPTER02_WHITE_RIFT_TRIGGER, CHAPTER02_WARP_EXITED_FLAG } from "../../../app/chapter02-white-rift";
import { WhiteRiftOverlay, type WhiteRiftOverlayHandle } from "../../../app/white-rift-overlay";
import { WarpExitSmearOverlay, type WarpExitSmearOverlayHandle } from "../../../app/warp-exit-smear-overlay";
import * as Countdown from "../../../app/chapter02-crash-countdown";
import { Chapter02CountdownOverlay } from "../../../app/chapter02-countdown-overlay";
import * as Circuit from "../../../app/chapter02-circuit-failure";
import * as Shake from "../../../app/camera-shake";
import { CHAPTER02_BRIDGE_ASSEMBLY_POINTS, CHAPTER02_ESCAPE_ASSEMBLY_FLAG, CHAPTER02_ESCAPE_ASSEMBLY_FLOW, CHAPTER02_ESCAPE_ASSEMBLY_POINTS, hasChapter02CrewDeparted } from "../../../app/chapter02-bridge-assembly";
import { CHAPTER02_EMERGENCY_BGM_EVENT_ID, CHAPTER02_ZERO_HOUR_BGM_EVENT_ID, isChapter02ZeroHourActive } from "../../../app/chapter02-emergency-flow";
import { CHAPTER02_END_SUBTITLE_EVENT_ID, CHAPTER02_ENDING_BLACKOUT, CHAPTER02_ENDING_DIALOGUE_ID } from "../../../app/chapter02-ending";
import { AtmosphereEntryTimeline, CHAPTER02_ATMOSPHERE_ENTRY_DIALOGUE_ID, CHAPTER02_ATMOSPHERE_ENTRY_END_SECONDS, CHAPTER02_ATMOSPHERE_ENTRY_SEGMENTS } from "../../../app/atmosphere-entry";
import { RED_ALERT_STORY_FLAG } from "../../../app/red-alert-lighting";
import * as Fire from "../../../app/ship-fire";
import { AUDIO_EVENT_CONFIG, AudioEventManager, getAcceptedInteractionAudioEvent, getSuccessfulInteractionAudioEvent, type AudioEventName } from "../../../app/audio-event-manager";
import { BgmDirector } from "../../../app/bgm-director";
import { BlackScreenOverlay, type BlackScreenOverlayHandle } from "../../../app/black-screen-overlay";
import { DialogueManager } from "../../../app/dialogue-manager";
import { createDialoguePlayer, type DialogueChoiceView, type DialoguePlayback, type DialogueTyping, type DialogueView } from "../../../app/dialogue-player";
import { DialoguePlayerView } from "../../../app/dialogue-player-view";
import type { DialogueHistoryView } from "../../../app/dialogue-history";
import { hasDialogueHistoryScrollbar } from "../../../app/dialogue-history";
import { ChapterFlowManager, type ChapterFlowAction } from "../../../app/chapter-flow-manager";
import { STORY_CHAPTERS, STORY_DIALOGUES, STORY_EVENT_FLOWS } from "../../../app/story-content";
import { createStorySubtitleFlow, findStorySubtitleEventById, findStorySubtitleEvents, getStorySubtitleCompletedCount } from "../../../app/story-subtitle-flow";
import { QUEST_OBJECTIVE_COMPLETION_RULES, QUEST_STAGE_EVENT_FLOWS } from "../../../app/chapter04-quest-flow";
import { QuestRuntimeManager, getQuestObjectiveRequiredAmount, type QuestDocument, type QuestRuntimeEntry } from "../../../app/quest-runtime-manager";
import { isQuestObjectiveCheckmarkVisible, isQuestObjectiveVisible } from "../../../app/quest-hud-timing";
import { buildQuestDebugScenarioPlan } from "../../../app/quest-debug-scenario";
import { ITEM_BY_ID, ITEM_DEFINITIONS, grantInventoryItem, removeInventoryItem, resolveItemId, type PlayerInventory } from "../../../app/item-database";
import * as Rules from "../../../app/interaction-flow";
import * as Survival from "../../../app/survival-manager";
import { createInitialStoryProgress, type StoryProgress } from "../../../app/story-progress";
import { MainObjectiveMarker } from "../../../app/main-objective-marker";
import { BusCardPuzzle } from "../../../app/bus-card-puzzle.tsx";
import { BUS_CARD_INTERACTION_ID } from "../../../app/bus-card-puzzle.ts";
import { NavTerminalMinigame } from "../../../app/nav-terminal-minigame.tsx";
import { NAV_TERMINAL_INTERACTION_ID } from "../../../app/nav-terminal-minigame.ts";
import { StarCardsGame } from "../../../app/star-cards-game.tsx";
import { getStarCardsMatchWinner, type StarCardsMatchResult } from "../../../app/star-cards-game.ts";
import * as Cards from "../../../app/star-cards-quest-flow";
import { cursorOwnership } from "../../../app/cursor-ownership";
import { resolveRuntimePublicAssetUrl } from "../../../app/public-asset-url";
import { hosted } from "./hosted";
import { createShipEffects, type Spot } from "./ship-effects";

const QUESTS = questSource as unknown as QuestDocument, CHAPTER = 2, SCENE = "ship_interior";
// The 2D game's own default (movement-lab.tsx, prologue-player.tsx).
const TEXT_SIZE = matchMedia("(max-width: 680px), (pointer: coarse)").matches ? "large" : "small";
const CARDS_DIALOGUE_DELAY = 450, SUBMIT_PREVIEW = 800;

type Script = { characterDelaySeconds?: number; speakers?: string[]; lines: { speaker: string; text: string; lineId?: string }[] };
type RecordType = {
  id: string; label: string; type?: string; npcId?: string; storyDialogueId?: string; interactionLimitMode?: string | null; dailyInteractionLimit?: number | null;
  allowAttemptWhenRequirementsUnmet?: boolean; itemRewards?: { itemId: string; quantity: number; delivery: "inventory" | "world" }[]; useRequirements?: never[];
  survivalEffects?: Survival.SurvivalEffects & Survival.InteractionTimeEffects; dialogue?: never; dialogueId?: string; startQuestIds?: string[]; completionTeleportPointId?: string; completionTeleportDelaySeconds?: number;
};
type Drop = { id: string; itemId: string; quantity: number; label: string; from: Spot; at: Spot; born: number };
type HudView = { id: string; stageId: string; title: string; category: string; objectives: { id: string; label: string; current: number; required: number; completed: boolean; failed: boolean; showProgress: boolean }[] };
type HudEvent = { kind: "accepted" | "next" | "completed" | "failed"; sequence: number };

export type Page = {
  canvas: HTMLCanvasElement;
  /** Where the player's feet are, and a free place on the floor near a point. */
  feet: () => Spot;
  freeSpot: (near: Spot) => Spot;
  start: (at?: Spot) => void;
  listen: (npcId: string, on: boolean) => void;
  notice: (text: string) => void;
  prepare: (alarm: boolean) => Promise<void>;
};

const interactables = scene.interactables as unknown as RecordType[], triggers = scene.storyTriggers as unknown as RecordType[];
const NEW_GAME = () => ({ story: { ...createInitialStoryProgress(), currentChapter: CHAPTER } as StoryProgress, survival: Survival.createInitialSurvivalState(), usage: Survival.createInteractionUsageState(Survival.createInitialSurvivalState().gameMinutes), inventory: {} as PlayerInventory });

function create(page: Page, { mount = true } = {}) {
  const effects = createShipEffects();
  let G = NEW_GAME(), running = false, drops: Drop[] = [], serial = 0, manager: QuestRuntimeManager = null!, run = 0;
  const flags = () => G.story.storyFlags;
  const heard = (id: string, waking = false) => (running || waking) && manager.hasDialogueCompleted(id);

  // ---- What React shows. One object, one redraw. ------------------------------------------------
  const ui = {
    menu: true, dialogue: null as DialogueView, history: null as DialogueHistoryView | null, choice: null as DialogueChoiceView,
    text: null as null | { lines: string[]; sizes?: (number | undefined)[]; fadeIn: number; hold: number; fadeOut: number; fadeOnly?: boolean; key: number },
    skipHint: false, paused: false, locked: false, flow: false, marker: null as null | { key: number; ms: number },
    hud: null as HudView | null, hudEvent: null as HudEvent | null, pops: {} as Record<string, number>, enters: {} as Record<string, number>, entering: false, pending: false, notice: null as null | { key: number; text: string; kind: string },
    countdown: "hidden" as Countdown.Chapter02CountdownView, countdownKey: 0, over: false, ended: false,
    game: null as null | "bus" | "nav" | "cards", cardsTutorial: false, submit: null as null | { record: RecordType; itemId: string; name: string; amount: number; done: boolean; pick: number }, gains: [] as { key: number; text: string }[],
    menuPick: 0, pad: false, wide: true,
  };
  let redraw: () => void = () => {};
  const set = (next: Partial<typeof ui>) => { Object.assign(ui, next); redraw(); };
  const refs = { black: { current: null as BlackScreenOverlayHandle | null }, rift: { current: null as WhiteRiftOverlayHandle | null }, smear: { current: null as WarpExitSmearOverlayHandle | null },
    box: { current: null as HTMLButtonElement | null }, scroll: { current: null as HTMLDivElement | null }, close: { current: null as HTMLButtonElement | null }, frame: { current: null as HTMLIFrameElement | null }, canvas: { current: page.canvas } };
  const timers = new Set<number>();
  /** Forgotten as soon as another moment of the story is chosen. */
  const later = (f: () => void, ms: number) => { const mine = run, id = window.setTimeout(() => { timers.delete(id); if (mine === run) f(); }, Math.max(0, ms)); timers.add(id); return id; };

  // ---- Sound -------------------------------------------------------------------------------------
  let audio: AudioEventManager | null = null, bgm: BgmDirector | null = null, bgmFrom = 0;
  const known = (name: string): name is AudioEventName => name in AUDIO_EVENT_CONFIG;
  const sound = (name: string, options: Parameters<AudioEventManager["play"]>[1] = { restart: true }) => { if (known(name)) void audio?.play(name, options).catch(() => {}); };
  const playBgm = () => { if (running && bgm && performance.now() >= bgmFrom) void bgm.play().catch(() => {}); };
  const syncBgm = () => bgm?.syncQuestSnapshot(manager.exportSave().quests);
  const ambience = new Fire.AudioRelayScheduler(Fire.SHIP_AMBIENCE_AUDIO_EVENTS, Fire.SHIP_AMBIENCE_HANDOFF_RATIO), fireLoop = new Fire.ShipFireLoopScheduler();
  const boomDone = (id: string) => flags()[Fire.shipBoomFlag(id)] === true;
  function loops() {
    if (!audio) return;
    const first = ambience.idle, a = ambience.update(heard(Fire.SHIP_AMBIENCE_START_DIALOGUE_ID), (n) => audio!.getAudio(n));
    if (a) sound(a, first ? { restart: true, fadeInSeconds: Fire.SHIP_AMBIENCE_FIRST_FADE_IN_SECONDS } : { restart: true });
    const f = fireLoop.update(boomDone(Fire.SHIP_FIRE_LOOP_START_BOOM_ID) || heard(Fire.SHIP_FIRE_LOOP_START_DIALOGUE_ID), (n) => audio!.getAudio(n));
    if (f) sound(f);
  }
  function hush() {
    ambience.reset(); fireLoop.reset();
    if (audio) for (const name of Object.keys(AUDIO_EVENT_CONFIG)) if (name.startsWith("chapter02") || name.startsWith("dialogue")) audio.stop(name as AudioEventName);
    audio?.clearDialogueLineSe(); audio?.resetEventGain(Fire.SHIP_FIRE_LOOP_AUDIO_EVENTS);
  }

  // ---- Black screen -----------------------------------------------------------------------------
  let black = 0, fading = 0;
  const setBlack = (v: number) => { black = v; refs.black.current?.setOpacity(v); };
  function fade(to: number, ms: number, done?: () => void) {
    cancelAnimationFrame(fading);
    const from = black, start = performance.now();
    const step = () => { const k = ms <= 0 ? 1 : Math.min(1, (performance.now() - start) / ms); setBlack(from + (to - from) * k); if (k < 1) fading = requestAnimationFrame(step); else done?.(); };
    step();
  }

  // ---- Shaking the picture ----------------------------------------------------------------------
  const always = new Shake.LoopingCameraShake(), warpShake = new Shake.ScriptedCameraShake(), circuitShake = new Shake.ScriptedCameraShake(Shake.CHAPTER02_CIRCUIT_SHAKE, Shake.CHAPTER02_CIRCUIT_SHAKE_FADE_PORTION);
  const boomShake = new Shake.ScriptedCameraShake({ amplitudeX: 12 * effects.data.explosion.shake, amplitudeY: 12 * effects.data.explosion.shake, durationSeconds: 0.9, count: 10 }, 0.6), aftershock = new Shake.RepeatingCameraShake();
  const impact = () => sound(Shake.CHAPTER02_SHAKE_AUDIO_EVENTS[Math.floor(Math.random() * Shake.CHAPTER02_SHAKE_AUDIO_EVENTS.length)]);
  always.onShakeStart = impact; warpShake.onShakeStart = impact;
  let suspended = false, scriptedBefore = false;
  function shakeAt(time: number) {
    const on = running && !suspended && flags()[Shake.CHAPTER02_SHAKE_FLAG] === true ? Shake.CHAPTER02_SHAKE_LEVELS[flags()[Shake.CHAPTER02_SHAKE_STRONG_FLAG] === true ? "strong" : "normal"] : null;
    let now = { x: 0, y: 0, active: false };
    for (const s of [boomShake, warpShake, circuitShake, aftershock]) { const o = s.offset(time); if (o.active && !now.active) now = o; }
    if (now.active) { scriptedBefore = true; always.offset(time, null); return now; }
    if (scriptedBefore) { scriptedBefore = false; if (on) always.restartAfterGap(time, on); }
    return always.offset(time, on);
  }

  // ---- Dialogue ---------------------------------------------------------------------------------
  const playback = { current: null as DialoguePlayback<RecordType> | null }, typing = { current: null as DialogueTyping | null }, historyOpen = { current: false };
  const entry = new AtmosphereEntryTimeline(CHAPTER02_ATMOSPHERE_ENTRY_SEGMENTS);
  const player = createDialoguePlayer<RecordType>({
    playback, typing, historyOpen, setView: (v) => set({ dialogue: v }), setHistory: (v) => set({ history: v }), setChoice: (v) => set({ choice: v }),
    onChoiceMove: () => sound("uiInput"), onChoiceConfirm: () => sound("uiInput"),
    setTimer: (f, ms) => window.setTimeout(f, ms), clearTimer: (id) => window.clearTimeout(id),
    onTypingStart: (restart) => sound("dialogueTyping", { restart }), onTypingStop: () => audio?.stop("dialogueTyping"),
    onLineSe: (id) => audio?.triggerDialogueLineSe(id), onLineBgm: (id) => bgm?.triggerDialogueLine(id),
    onLineStarted: (dialogueId, lineId) => {
      rift.lineStarted(dialogueId, lineId);
      effects.triggerLine(lineId, boomDone);
      if (dialogueId === CHAPTER02_ATMOSPHERE_ENTRY_DIALOGUE_ID) {
        entry.lineStarted(lineId);
        if (lineId === Fire.SHIP_FIRE_LOOP_FADE_LINE_ID) audio?.fadeEventGain(Fire.SHIP_FIRE_LOOP_AUDIO_EVENTS, Fire.SHIP_FIRE_LOOP_FADE_GAIN, Fire.SHIP_FIRE_LOOP_FADE_SECONDS);
      }
      if (dialogueId !== Circuit.CHAPTER02_CIRCUIT_DIALOGUE) return;
      if (lineId === Circuit.CHAPTER02_CIRCUIT_SHAKE_LINE_ID) { circuitShake.request(); aftershock.start(Shake.CHAPTER02_CIRCUIT_SHAKE.durationSeconds * 1000); }
      for (const name of Circuit.CHAPTER02_CIRCUIT_LINE_AUDIO_EVENTS[lineId] ?? []) sound(name);
      if (lineId === Circuit.CHAPTER02_CIRCUIT_BLACKOUT_LINE_ID) { aftershock.stop(); void flows.run(Circuit.CHAPTER02_CIRCUIT_BLACKOUT_FLOW); }
    },
    onStart: () => sound("dialogueOpened"), onClose: () => audio?.clearDialogueLineSe(),
    onHistoryOpen: () => { sound("uiInput"); requestAnimationFrame(() => { const h = refs.scroll.current; if (h) h.scrollTop = h.scrollHeight; }); }, onHistoryClose: () => sound("uiInput"),
  });
  const dialogues = new DialogueManager<RecordType>();
  for (const [id, script] of Object.entries(STORY_DIALOGUES)) dialogues.register(id, script);
  dialogues.setPresenter((request, complete) => {
    player.present(request.id, request.context, complete, request.script);
    tell({ type: "dialogueStarted", targetId: request.id });
    return player.close;
  });
  const teller = (id: string): RecordType => ({ id: "story:" + id, label: id, type: "dialogue" });
  const speak = (id: string) => dialogues.playRegistered(id, teller(id));
  dialogues.setCompletionListener((request) => {
    if (!running) return;
    const rifts = request.id === CHAPTER02_WHITE_RIFT_TRIGGER;
    if (rifts) startRift();
    if (request.id === CHAPTER02_ENDING_DIALOGUE_ID) finishChapter();
    if (request.id === Circuit.CHAPTER02_CIRCUIT_DIALOGUE) capCountdown();
    if (request.id === Countdown.CHAPTER02_COUNTDOWN_TRIGGER_DIALOGUE) later(startCountdown, Countdown.CHAPTER02_COUNTDOWN_DELAY_MS);
    tell({ type: "dialogueCompleted", targetId: request.id });
    manager.startAvailableAfterDialogueQuests(request.id, ...clock());
    if (!rifts) void subtitlesAfter(request.id);
  });
  async function subtitlesAfter(id: string) {
    for (const { chapterNumber, event } of findStorySubtitleEvents(STORY_CHAPTERS, "afterDialogue", id)) {
      const done = getStorySubtitleCompletedCount(G.story.completedEventIds, event.id);
      if (done < Math.max(1, event.triggerCount)) await flows.run(createStorySubtitleFlow(chapterNumber, event, done + 1));
    }
  }
  /** Said a moment later, with the player held in the meantime; waits its turn behind other dialogue. */
  function speakLater(id: string, ms: number) { set({ locked: true }); later(() => { set({ locked: flows.isActive() }); void speak(id); }, ms); }

  // ---- Flows: black screens, subtitles, the briefing ----------------------------------------------
  const setFlag = (id: string, value: boolean) => { if (flags()[id] !== value) G.story = { ...G.story, storyFlags: { ...flags(), [id]: value } }; };
  const rift = new Chapter02WhiteRift({
    setOpacity: (v) => refs.rift.current?.setOpacity(v), setSmear: (v) => refs.smear.current?.setAmount(v),
    setEmergencySuspended: (on) => { suspended = on; if (on) for (const e of Shake.CHAPTER02_SHAKE_AUDIO_EVENTS) audio?.stop(e); },
    playDialogue: speak, onFullWhite: () => setFlag(CHAPTER02_WARP_EXITED_FLAG, true), onCompleted: () => setFlag(CHAPTER02_WHITE_RIFT_PENDING_FLAG, false),
    onFadeInStart: () => sound(CHAPTER02_WARP_EXIT_FADE_IN_AUDIO_EVENT), onRevealStart: () => { warpShake.request(); sound(CHAPTER02_WARP_EXIT_FADE_OUT_AUDIO_EVENT); },
  });
  function startRift() {
    setFlag(CHAPTER02_WHITE_RIFT_PENDING_FLAG, true);
    void flows.run(CHAPTER02_WHITE_RIFT_FLOW).then(() => subtitlesAfter(CHAPTER02_WHITE_RIFT_TRIGGER));
  }
  const showText = (a: Extract<ChapterFlowAction, { type: "showCenteredText" | "showBlackSubtitle" }>) => set({ text: { lines: a.lines, sizes: a.fontSizesPx, fadeIn: a.fadeInMs, hold: a.holdMs, fadeOut: a.fadeOutMs, fadeOnly: a.fadeOnly, key: ++serial } });
  const flows = new ChapterFlowManager({
    playWhiteRiftTransition: () => rift.run(), cancelWhiteRiftTransition: () => rift.cancel(),
    setInputLocked: (locked) => set({ locked }), setBlack: (v) => { cancelAnimationFrame(fading); setBlack(v ? 255 : 0); },
    fadeToBlack: (ms) => fade(255, ms), fadeFromBlack: (ms) => fade(0, ms),
    triggerBgmEvent: (id) => bgm?.triggerEvent(id), clearBgmEvent: (id) => bgm?.clearEvent(id), setStoryFlag: setFlag,
    playAudioEvent: (name, ms) => { later(() => sound(name), ms); },
    showCenteredText: showText, hideCenteredText: () => set({ text: null }), setCenteredTextHoldSkipPrompt: (on) => set({ skipHint: on }),
    restartCenteredTextFadeOut: (ms) => { if (ui.text) set({ text: { ...ui.text, fadeIn: 0, hold: 0, fadeOut: Math.max(0, ms), key: ++serial } }); },
    waitForDialogueEnd: () => new Promise<void>((resolve) => { const check = () => { if (dialogues.isPlaying()) window.setTimeout(check, 50); else resolve(); }; check(); }),
    playDialogue: speak, startQuest: (id) => { manager.requestQuestStart(id, ...clock()); }, activateObjective: (id) => { manager.activateObjective(id, flows.getActiveFlowId() ?? undefined); },
    showMainObjectiveMarker: (ms) => { const key = ++serial; set({ marker: { key, ms } }); later(() => { if (ui.marker?.key === key) set({ marker: null }); }, ms); },
    cancelDialogue: () => dialogues.cancelCurrent(),
    markCompleted: (id) => { if (!G.story.completedEventIds.includes(id)) G.story = { ...G.story, completedEventIds: [...G.story.completedEventIds, id] }; },
    isCompleted: (id) => G.story.completedEventIds.includes(id),
    onActiveChanged: (active, _id, keepBlack) => {
      set({ flow: active });
      if (active || keepBlack) return;
      cancelAnimationFrame(fading); setBlack(0); set({ locked: false, paused: false, text: null, skipHint: false });
    },
    onPausedChanged: (paused) => { set({ paused }); rift.setPaused(paused); },
  });
  const flowOf = (id: string) => STORY_EVENT_FLOWS[id] ?? QUEST_STAGE_EVENT_FLOWS[id];
  const runEvent = async (id: string) => { const f = flowOf(id); if (f) return await flows.run(f) === true; if (!dialogues.get(id)) return false; return (await speak(id)).completed; };

  // ---- Countdown to the crash ---------------------------------------------------------------------
  const left = { current: Countdown.CHAPTER02_COUNTDOWN_START_MS }; let countFrom = 0, followUp = false, circuit = false, checkpoint: string | null = null, followBgm = false;
  const storeLeft = (ms: number) => { left.current = ms; G.story = Countdown.withChapter02CountdownRemaining(G.story, ms); };
  function showCountdown(view: Countdown.Chapter02CountdownView) {
    countFrom = view === "intro" ? performance.now() + Countdown.CHAPTER02_COUNTDOWN_FREEZE_AT_MS : 0;
    set({ countdown: view, countdownKey: ui.countdownKey + (view === "intro" ? 1 : 0) });
    if (view === "intro") sound(Countdown.CHAPTER02_COUNTDOWN_ALARM_EVENT);
  }
  function startCountdown() {
    if (flags()[Countdown.CHAPTER02_COUNTDOWN_ACTIVE_FLAG] === true) return;
    setFlag(Countdown.CHAPTER02_COUNTDOWN_ACTIVE_FLAG, true); storeLeft(Countdown.CHAPTER02_COUNTDOWN_START_MS);
    checkpoint = JSON.stringify({ ...G, quests: manager.exportSave(), drops }); checkpointAt = BEGIN_AT.QUEST_CH02_MAIN_006_STAGE_01; showCountdown("intro");
  }
  function capCountdown() { if (Countdown.isChapter02CountdownRunning(G.story)) storeLeft(Circuit.capChapter02CountdownAfterCircuit(Countdown.getChapter02CountdownRemaining(G.story))); }
  function restoreCountdown() { left.current = Countdown.getChapter02CountdownRemaining(G.story); showCountdown(Countdown.resolveChapter02CountdownView(G.story)); }
  function count(dt: number) {
    if (!Countdown.isChapter02CountdownRunning(G.story) || ui.over || held() || performance.now() < countFrom) return;
    storeLeft(Math.max(0, left.current - dt * 1000));
    if (left.current <= 0) { hush(); set({ over: true }); return; }
    if (followUp || !Countdown.shouldPlayChapter02CountdownFollowUp(G.story)) return;
    followUp = true; const mine = run;
    void speak(Countdown.CHAPTER02_COUNTDOWN_FOLLOW_UP_DIALOGUE).then((r) => {
      if (mine !== run) return;
      followUp = false; if (!r.completed) return;
      setFlag(Countdown.CHAPTER02_COUNTDOWN_FOLLOW_UP_DONE_FLAG, true); void flows.run(CHAPTER02_ESCAPE_ASSEMBLY_FLOW);
    });
  }
  function circuitFound() {
    if (circuit || !Circuit.shouldPlayChapter02CircuitDialogue(manager, (G.inventory[Circuit.CHAPTER02_CIRCUIT_ITEM_ID] ?? 0) > 0)) return;
    circuit = true;
    later(() => { if (dialogues.isPlaying()) { circuit = false; return; } void speak(Circuit.CHAPTER02_CIRCUIT_DIALOGUE).then(() => { aftershock.stop(); circuit = false; }); }, Circuit.CHAPTER02_CIRCUIT_DIALOGUE_DELAY_MS);
  }
  let ending = false;
  function finishChapter() {
    if (ending) return;
    ending = true; set({ locked: true });
    entry.finish(CHAPTER02_ATMOSPHERE_ENTRY_END_SECONDS, CHAPTER02_ENDING_BLACKOUT.fadeInMs / 1000);
    fade(255, CHAPTER02_ENDING_BLACKOUT.fadeInMs, () => later(async () => {
      const found = findStorySubtitleEventById(STORY_CHAPTERS, CHAPTER02_END_SUBTITLE_EVENT_ID), mine = run;
      if (found) await flows.run(createStorySubtitleFlow(found.chapterNumber, { ...found.event, keepBlack: true }, 1, { blackAlreadyVisible: true }));
      if (mine !== run) return;
      hush(); bgm?.pause(); set({ ended: true, menu: true, menuPick: 0, locked: false });
    }, CHAPTER02_ENDING_BLACKOUT.holdMs));
  }

  // ---- Quests and their panel ---------------------------------------------------------------------
  const clock = (): [number, number] => { const c = Survival.getGameClock(G.survival.gameMinutes); return [c.day, c.hour * 60 + c.minute]; };
  function tell(e: { type: string; targetId: string; itemId?: string; amount?: number }) { if (running) manager.handleEvent({ ...e, eventId: `${e.type}:${SCENE}:${e.targetId}:${Date.now()}:${++serial}` } as never); }
  function viewOf(id: string, e: QuestRuntimeEntry | undefined, pending = false): HudView | null {
    const quest = QUESTS.quests.find((q) => q.id === id); if (!quest || !e) return null;
    const stage = quest.stages.find((s) => s.id === e.currentStageId) ?? quest.stages[0], now = Date.now();
    if (!pending && e.state === "active" && (e.startPresentationAvailableAtEpochMs ?? 0) > now) return null;
    return { id, stageId: stage?.id ?? "", title: quest.name, category: quest.type === "main" || quest.type === "longTermMain" ? "MAIN OBJECTIVE" : "QUEST OBJECTIVE",
      objectives: ((e.stageAvailableAtEpochMs ?? 0) <= now ? stage?.objectives ?? [] : []).filter((o) => isQuestObjectiveVisible(e.objectives[o.id], now)).map((o) => ({
        id: o.id, label: o.displayText, current: e.objectives[o.id]?.currentAmount ?? 0, required: getQuestObjectiveRequiredAmount(o),
        completed: isQuestObjectiveCheckmarkVisible(e.objectives[o.id], o.completionPresentationDelaySeconds, now), failed: e.objectives[o.id]?.failed === true, showProgress: o.showProgress === true })) };
  }
  const entryOf = (id: string) => manager.exportSave().quests[id];
  const activeView = () => { const all = manager.exportSave().quests; for (const q of QUESTS.quests) if (q.chapterId === "CH02" && all[q.id]?.state === "active") { const v = viewOf(q.id, all[q.id]); if (v) return v; } return null; };
  let eventTimer = 0, heldStage: { quest: string; stage: string } | null = null; const activated = new Set<string>();
  function hudEvent(kind: HudEvent["kind"], view: HudView | null, ms: number, after?: () => void) {
    window.clearTimeout(eventTimer); timers.delete(eventTimer);
    set({ hud: view, hudEvent: { kind, sequence: ++serial } });
    if (kind === "completed") sound("questCompleted"); else if (kind !== "failed") sound("questStarted");
    if (kind === "accepted" || kind === "completed") { const key = ++serial; set({ notice: { key, kind, text: kind === "accepted" ? "已啟動任務目標" : "任務目標已完成" } }); later(() => { if (ui.notice?.key === key) set({ notice: null }); }, 3350); }
    eventTimer = later(() => { set({ hudEvent: null }); if (kind !== "accepted") set({ hud: activeView() }); after?.(); }, ms);
  }
  function pop(list: "pops" | "enters", id: string, ms: number) {
    const key = ++serial; set({ [list]: { ...ui[list], [id]: key } });
    later(() => { if (ui[list][id] === key) { const next = { ...ui[list] }; delete next[id]; set({ [list]: next }); } }, ms);
  }
  const seconds = (v?: number) => 1000 * Math.max(0, v ?? 0);
  const questOf = (id: string) => QUESTS.quests.find((q) => q.id === id);
  function newManager() {
    return new QuestRuntimeManager(QUESTS, {
      objectiveCompletionRules: QUEST_OBJECTIVE_COMPLETION_RULES,
      runCompletionTrigger: async (type, id) => type === "dialogue" ? (await speak(id)).completed : runEvent(id), runEventFlow: runEvent,
      setFlag,
      onStateChanged: (id, e) => { if (!manager) return; syncBgm(); if (e.state === "active") { const v = viewOf(id, e); if (v && !(heldStage?.quest === id && heldStage.stage !== v.stageId) && !ui.hudEvent) set({ hud: v }); } },
      onQuestStarted: (id) => { syncBgm(); later(() => { const v = viewOf(id, entryOf(id)); if (v) hudEvent("accepted", v, 2600); }, seconds(questOf(id)?.startPresentationDelaySeconds) + 20); },
      onObjectiveCompleted: (id, objective, stage, _e, o) => { later(() => {
        const e = entryOf(id); if (!e?.objectives[objective]?.completed) return;
        if (e.currentStageId !== stage && heldStage?.stage !== stage) return;
        const v = viewOf(id, { ...e, currentStageId: stage, stageAvailableAtEpochMs: 0 }); if (v && !ui.hudEvent) set({ hud: v });
        sound("questObjectiveCompleted"); pop("pops", objective, 1000);
      }, seconds(o.completionPresentationDelaySeconds)); },
      onObjectiveProgressed: () => sound("questObjectiveProgressed"),
      onObjectiveFailed: (id, objective, _s, e) => { const v = viewOf(id, e); if (v) set({ hud: v }); sound("questObjectiveFailed", { overlap: true }); pop("pops", objective, 1800); },
      onObjectiveActivated: (id, objective, stage, e) => {
        const key = `${id}:${stage}:${objective}`; if (activated.has(key)) return; activated.add(key);
        const due = e.objectives[objective]?.startPresentationAvailableAtEpochMs;
        later(() => { const now = entryOf(id), v = viewOf(id, now); if (!v || now.state !== "active" || now.currentStageId !== stage || now.objectives[objective]?.completed || !v.objectives.some((x) => x.id === objective)) return;
          if (!ui.hudEvent) set({ hud: v }); sound("questObjectiveAdded"); pop("enters", objective, 1000); }, (due == null ? 0 : Math.max(0, due - Date.now())) + 20);
      },
      onStageTransitionStarted: (id, from, to, e) => {
        const stages = questOf(id)?.stages, before = viewOf(id, { ...e, currentStageId: from, stageAvailableAtEpochMs: 0 }), mark = (heldStage = { quest: id, stage: from });
        if (before) set({ hud: before });
        const wait = Math.max(seconds(stages?.find((s) => s.id === from)?.completionPresentationDelaySeconds), ...(stages?.find((s) => s.id === from)?.objectives ?? []).map((o) => { const p = e.objectives[o.id]; return p?.completed && p.completionAvailableAtEpochMs != null ? p.completionAvailableAtEpochMs + seconds(o.completionPresentationDelaySeconds) + 1000 - Date.now() : 0; }));
        later(() => { if (heldStage !== mark) return; const now = entryOf(id); if (now?.state !== "active") { heldStage = null; return; }
          hudEvent("next", viewOf(id, { ...now, currentStageId: from, stageAvailableAtEpochMs: 0 }), 3300, () => { heldStage = null; set({ hud: activeView(), entering: true }); later(() => set({ entering: false }), 340); });
        }, wait); void to;
      },
      onQuestCompleted: (id, _e, done) => {
        const v = viewOf(id, entryOf(id));
        later(() => hudEvent("completed", v, 3300, done), seconds(questOf(id)?.completionPresentationDelaySeconds));
        queueMicrotask(() => { if (running) manager.startAvailableAutomaticQuests(...clock(), "CH02"); });
      },
      onQuestFailed: (id, e) => hudEvent("failed", viewOf(id, e), 3300),
    });
  }

  // ---- What can be used ---------------------------------------------------------------------------
  const needs = (r: RecordType) => Rules.normalizeInteractionUseRequirements(r.useRequirements, resolveItemId);
  const reached = (q: string, s: string) => manager.hasQuestReachedStage(q, s), objectiveIs = (q: string, o: string, s: never) => manager.hasObjectiveReachedState(q, o, s);
  function unmet(r: RecordType, purpose: "prompt" | "interaction" | "all") {
    const list = purpose === "all" ? needs(r) : Rules.filterInteractionRequirementsByPurpose(needs(r), purpose);
    return Rules.getUnmetInteractionUseRequirements(list, G.inventory, CHAPTER, (q) => manager.isQuestInState(q, "active"),
      (n) => Rules.evaluateInteractionStageRequirement(n, (q, s) => manager.isQuestAtStage(q, s), reached, objectiveIs as never), (q, s) => manager.isQuestInState(q, s as never), 0, heard).length > 0;
  }
  const retired = (r: RecordType) => Rules.isInteractionRetired(needs(r), reached, objectiveIs as never);
  const spent = (r: RecordType) => Survival.isInteractionLocked(G.usage, r.id, r.dailyInteractionLimit, r.interactionLimitMode);
  const offered = (r: RecordType) => (!r.npcId || api.present(r.npcId)) && !spent(r) && Rules.shouldExposeInteraction(unmet(r, "prompt"), r.allowAttemptWhenRequirementsUnmet === true, retired(r));
  function offer(ids: string[], clicked = false) { const list = interactables.filter((r) => ids.includes(r.id) && offered(r)); return Rules.selectPreferredInteractionTarget(clicked ? list.reverse() : list) ?? null; }
  const pick = (r: RecordType, which: "success" | "failure" | "completion") => Rules.selectInteractionDialogue(r as never, which) as Script | null | undefined;
  /** Resolves false when an answer called the matter off. */
  const converse = (r: RecordType, script: Script | null | undefined) => script?.lines?.some((l) => l.text?.trim())
    ? dialogues.playUnique("interaction:" + r.id, script as never, r).then((x) => x.completed && x.choiceAction !== "cancel") : Promise.resolve(true);

  async function use(ids: string[], clicked: boolean) {
    const r = offer(ids, clicked); if (!r || held()) return;
    const mine = run, still = () => mine === run; if (r.npcId) page.listen(r.npcId, true);
    try {
      if (unmet(r, "interaction")) { await converse(r, pick(r, "failure") ?? { lines: [{ speaker: "", text: "目前無法使用。" }] }); return; }
      const wanted = manager.getActiveItemSubmissionObjectives(r.id)[0]?.objective.itemRequirements?.[0];
      if (wanted) {
        if ((G.inventory[wanted.itemId] ?? 0) < wanted.requiredAmount) { await converse(r, pick(r, "failure")); return; }
        if (await converse(r, pick(r, "success")) && still()) set({ submit: { record: r, itemId: wanted.itemId, name: ITEM_BY_ID.get(wanted.itemId)?.name ?? wanted.itemId, amount: wanted.requiredAmount, done: false, pick: 0 } });
        return;
      }
      if (r.id === Cards.STAR_CARDS_REPLAY_INTERACTION_ID) { if (await converse(r, pick(r, "success")) && still()) openCards(r); return; }
      const plan = r.id === Cards.STAR_CARDS_INTERACTION_ID ? Cards.getStarCardsInteractionPlan(manager.isObjectiveInProgress(Cards.STAR_CARDS_QUEST_ID, Cards.STAR_CARDS_OBJECTIVE_ID), flags()) : null;
      if (plan && plan !== "dialogue-only") {
        const intro = plan === "intro-then-match" && !!dialogues.get(Cards.STAR_CARDS_INTRO_DIALOGUE_ID);
        const ok = intro || r.storyDialogueId ? (await dialogues.playRegistered(intro ? Cards.STAR_CARDS_INTRO_DIALOGUE_ID : r.storyDialogueId!, r)).completed : await converse(r, pick(r, "success"));
        if (!ok || !still()) return;
        if (intro) setFlag(Cards.STAR_CARDS_INTRO_PLAYED_FLAG, true);
        openCards(r); return;
      }
      if (r.id === NAV_TERMINAL_INTERACTION_ID || r.id === BUS_CARD_INTERACTION_ID) { if (await converse(r, pick(r, "success")) && still()) openGame(r.id === BUS_CARD_INTERACTION_ID ? "bus" : "nav", r); return; }
      const accepted = getAcceptedInteractionAudioEvent(r.id); if (accepted) sound(accepted);
      const ok = r.storyDialogueId && dialogues.get(r.storyDialogueId) ? (await dialogues.playRegistered(r.storyDialogueId, r)).completed : await converse(r, pick(r, "success"));
      if (ok && still()) await complete(r);
    } finally { if (r.npcId) page.listen(r.npcId, false); }
  }
  /** The interaction has succeeded: rewards, time, the quests, and what is said afterwards. */
  async function complete(r: RecordType) {
    if (retired(r) || spent(r)) return false;
    const mine = run, rewards = Rules.normalizeInteractionItemRewards(r.itemRewards, null, resolveItemId);
    for (const w of rewards) {
      const item = ITEM_BY_ID.get(resolveItemId(w.itemId) ?? w.itemId); if (!item) continue;
      if (w.delivery === "world") { const from = page.feet(), at = page.freeSpot(from); drops = [...drops, { id: `drop-${++serial}`, itemId: item.id, quantity: w.quantity, label: item.name, from, at, born: performance.now() }]; page.notice(`「${item.name}」出現在腳邊，走過去拾取`); }
      else gain(item.id, w.quantity);
    }
    const s = getSuccessfulInteractionAudioEvent(r.id); if (s) sound(s);
    const minutes = Survival.getInteractionCompletionElapsedMinutes(G.survival.gameMinutes, r.survivalEffects);
    const settle = () => { if (minutes > 0) G.survival = Survival.advanceSurvivalByGameMinutes(G.survival, minutes); G.survival = Survival.applySurvivalEffects(G.survival, r.survivalEffects); };
    G.usage = Survival.recordInteractionUse(Survival.ensureInteractionUsageCycle(G.usage, G.survival.gameMinutes), r.id, r.dailyInteractionLimit, r.interactionLimitMode);
    if (minutes >= 60) { set({ locked: true }); await new Promise<void>((done) => fade(255, 500, () => { settle(); later(() => fade(0, 500, done), Survival.getTimePassTransitionHoldMs(minutes)); })); if (mine !== run) return false; set({ locked: flows.isActive() }); } else settle();
    tell({ type: "interactionSucceeded", targetId: r.id });
    await converse(r, pick(r, "completion"));
    return mine === run;
  }
  function gain(itemId: string, amount: number) {
    G.inventory = grantInventoryItem(G.inventory, itemId, amount); manager.syncCurrentInventory(G.inventory);
    const key = ++serial; set({ gains: [...ui.gains, { key, text: `獲得「${ITEM_BY_ID.get(itemId)?.name ?? itemId}」×${amount}` }] }); later(() => set({ gains: ui.gains.filter((g) => g.key !== key) }), 2600);
  }
  function pickup(id: string) {
    const d = drops.find((x) => x.id === id); if (!d) return;
    drops = drops.filter((x) => x !== d); sound("worldItemPickedUp"); gain(d.itemId, d.quantity);
    manager.handleEvent({ type: "itemCollected", targetId: d.itemId, amount: d.quantity, eventId: "itemCollected:" + d.id }); if (d.itemId === Circuit.CHAPTER02_CIRCUIT_ITEM_ID) circuitFound();
  }
  function submit() {
    const s = ui.submit; if (!s || s.done) return;
    G.inventory = removeInventoryItem(G.inventory, s.itemId, s.amount); sound("uiInput");
    manager.handleEvent({ type: "itemSubmitted", targetId: s.record.id, itemId: s.itemId, amount: s.amount, eventId: `itemSubmitted:${s.record.id}:${++serial}` });
    set({ submit: { ...s, done: true } }); later(() => { set({ submit: null }); void complete(s.record); }, SUBMIT_PREVIEW);
  }
  /** Walking into a zone of the story. */
  function touch(ids: string[]) {
    if (held()) return;
    const r = triggers.find((t) => ids.includes(t.id) && !spent(t) && !unmet(t, "all")); if (!r) return;
    G.usage = Survival.recordInteractionUse(G.usage, r.id, null, "once");
    for (const q of r.startQuestIds ?? []) manager.requestQuestStart(q, ...clock());
    tell({ type: "storyTriggerCompleted", targetId: r.id }); if (r.dialogueId) void speak(r.dialogueId);
  }

  // ---- The small games ----------------------------------------------------------------------------
  let gameRecord: RecordType | null = null, cardsAfter: string | null = null, scan = false;
  const BGM_GAME = { bus: "bus-card", nav: "nav-terminal", cards: "star-cards" } as const;
  function openGame(game: "bus" | "nav" | "cards", r: RecordType) { gameRecord = r; bgm?.setMinigameState(BGM_GAME[game], "playing"); set({ game }); }
  function closeGame() { const g = ui.game; if (!g) return; bgm?.setMinigameState(BGM_GAME[g], null); set({ game: null }); gameRecord = null; page.canvas.focus?.(); }
  function openCards(r: RecordType) { const tutorial = Cards.shouldStartStarCardsTutorial(r.id, flags()); if (tutorial) setFlag(Cards.STAR_CARDS_TUTORIAL_STARTED_FLAG, true); set({ cardsTutorial: tutorial }); openGame("cards", r); }
  function solved() { const r = gameRecord; closeGame(); if (r) void complete(r).then((ok) => { if (ok) tell({ type: "puzzleCompleted", targetId: r.id }); }); }
  function matchDone(result: StarCardsMatchResult) {
    const r = gameRecord; if (!r) return; cardsAfter = Cards.getStarCardsPostMatchDialogueId(r.id, result);
    if (r.id !== Cards.STAR_CARDS_INTERACTION_ID || getStarCardsMatchWinner(result) === null) return;
    gameRecord = null; void complete(r).then((ok) => { if (ok) Cards.completeStarCardsQuestMatch(manager, r.id, result); });
  }
  function closeCards() { closeGame(); const id = cardsAfter; cardsAfter = null; if (id) speakLater(id, CARDS_DIALOGUE_DELAY); }
  const scanning = (on: boolean) => { if (scan !== on) { scan = on; audio?.setNavTerminalMatrixScanActive(on); } };

  // ---- Beginning, jumping, trying again -------------------------------------------------------------
  function clear() {
    run++; running = false; for (const id of timers) window.clearTimeout(id); timers.clear();
    rift.cancel(); flows.requestSkip(); dialogues.clearQueue(); dialogues.cancelCurrent(); player.close(); hush();
    for (const s of [boomShake, warpShake, circuitShake, aftershock]) s.cancel();
    if (ui.game) closeGame();
    entry.reset(); effects.reset(); activated.clear(); heldStage = null; followUp = circuit = ending = suspended = false; drops = []; cancelAnimationFrame(fading);
    set({ dialogue: null, history: null, choice: null, text: null, skipHint: false, locked: false, paused: false, marker: null, hud: null, hudEvent: null, pops: {}, enters: {}, entering: false, notice: null, over: false, ended: false, submit: null, gains: [], countdown: "hidden" });
  }
  function wake() {
    // Made on the first press of a button, so the browser lets it sound.
    audio ??= new AudioEventManager(); bgm ??= new BgmDirector();
    if (followBgm) { bgm.clearEvent(Circuit.CHAPTER02_FOLLOW_UP_BGM_EVENT_ID); followBgm = false; }
    bgm.setChapter(CHAPTER); bgm.setScene(SCENE);
    bgm.clearEvent(CHAPTER02_EMERGENCY_BGM_EVENT_ID);
    if (isChapter02ZeroHourActive(G.story)) bgm.triggerEvent(CHAPTER02_ZERO_HOUR_BGM_EVENT_ID); else bgm.clearEvent(CHAPTER02_ZERO_HOUR_BGM_EVENT_ID);
  }
  // From the end of one run to the start of the next: nothing may be used or touched in between.
  let switching = false, checkpointAt: Spot | undefined;
  const settled = () => new Promise((r) => setTimeout(r, 60));   // cancelled flows finish their last step first
  async function begin() {
    switching = true; clear(); setBlack(255); await settled(); switching = false; G = NEW_GAME(); manager = newManager(); running = true; wake(); syncBgm();
    bgmFrom = performance.now() + CHAPTER02_BGM_START_DELAY_MS; later(playBgm, CHAPTER02_BGM_START_DELAY_MS + 10);
    page.start(); set({ menu: false }); setBlack(255);
    const mine = run; await flows.run(createChapter02StartFlow()); if (mine === run) setBlack(0);
  }
  async function jump(questId: string, stageId: string) {
    switching = true; set({ menu: false }); clear(); setBlack(255); await settled(); switching = false; G = NEW_GAME();
    // One stage after the other from the beginning, so everything before counts as done.
    type State = Parameters<typeof buildQuestDebugScenarioPlan>[2];
    const go = (command: Parameters<typeof buildQuestDebugScenarioPlan>[1], state: State) => buildQuestDebugScenarioPlan(QUESTS, command, state, { itemSurvivalEffects: Object.fromEntries(ITEM_DEFINITIONS.map((i) => [i.id, i.survivalEffects])), objectiveCompletionRules: QUEST_OBJECTIVE_COMPLETION_RULES });
    let plan = go({ kind: "goto", questRef: chapterStages[0].quest, stageRef: chapterStages[0].stage }, { story: G.story, survival: G.survival, inventory: G.inventory, interactionUsage: G.usage, campPowerCurrent: 0 });
    for (const s of chapterStages.slice(1, 1 + chapterStages.findIndex((x) => x.quest === questId && x.stage === stageId))) plan = go({ kind: s.quest === plan.targetQuestId ? "stage-next" : "next" }, plan);
    G = { story: { ...plan.story, currentChapter: CHAPTER }, survival: { ...plan.survival, gameOverReason: null }, usage: plan.interactionUsage, inventory: plan.inventory };
    const said = SAID.filter(([id]) => stageId >= id).flatMap(([, ids]) => ids);
    manager = newManager(); manager.replaceSaveData({ ...plan.questSave, completedDialogueIds: [...new Set([...plan.questSave.completedDialogueIds ?? [], ...said])], objectiveFailureTriggersTracked: true }, false); manager.syncCurrentInventory(G.inventory, false);
    // What has been seen on the way there: the 2D jump leaves these to the player's save.
    setFlag(CHAPTER02_BRIEFING_DONE_FLAG, true);
    for (const r of interactables) if (r.interactionLimitMode === "once" && QUESTS.quests.some((q) => q.stages.some((st) => st.objectives.some((o) => (o.targetId === r.id || o.targetIds?.includes(r.id)) && manager.hasObjectiveReachedState(q.id, o.id, "completed"))))) G.usage = Survival.recordInteractionUse(G.usage, r.id, null, "once");
    for (const t of triggers) if (t.dialogueId && said.includes(t.dialogueId)) G.usage = Survival.recordInteractionUse(G.usage, t.id, null, "once");
    if (questId === "QUEST_CH02_MAIN_006") {
      setFlag(CHAPTER02_WARP_EXITED_FLAG, true); setFlag(Countdown.CHAPTER02_COUNTDOWN_ACTIVE_FLAG, true); storeLeft(Countdown.CHAPTER02_COUNTDOWN_START_MS); setFlag(Countdown.CHAPTER02_COUNTDOWN_FOLLOW_UP_DONE_FLAG, true);
      if (heard(Circuit.CHAPTER02_CIRCUIT_DIALOGUE, true)) { capCountdown(); for (const b of effects.data.booms) if (b.trigger === "line") setFlag(Fire.shipBoomFlag(b.id), true); }
    }
    running = true; wake(); syncBgm(); bgmFrom = 0; playBgm(); page.start(BEGIN_AT[stageId]);
    const mine = run; if (flags()[RED_ALERT_STORY_FLAG] === true) await page.prepare(true); if (mine !== run) return;
    later(() => fade(0, 350), 120); set({ menu: false, hud: activeView() });
    for (const w of plan.worldSpawns) { const from = page.feet(); drops = [...drops, { id: `drop-${++serial}`, itemId: w.itemId, quantity: w.quantity, label: ITEM_BY_ID.get(w.itemId)?.name ?? w.itemId, from, at: page.freeSpot(from), born: performance.now() }]; }
    if (flags()[Countdown.CHAPTER02_COUNTDOWN_ACTIVE_FLAG] === true) { checkpointAt = BEGIN_AT[stageId]; checkpoint = JSON.stringify({ ...G, quests: manager.exportSave(), drops }); }
    restoreCountdown(); circuitFound();
  }
  async function retry() {
    const saved = checkpoint ? JSON.parse(checkpoint) : null, mine = run + 1; switching = true; clear(); setBlack(255); await settled();
    if (mine !== run) return;
    switching = false; if (!saved) { void begin(); return; }
    G = { story: saved.story, survival: saved.survival, usage: saved.usage, inventory: saved.inventory }; drops = saved.drops;
    G.story = Countdown.withChapter02CountdownRemaining(G.story, Countdown.CHAPTER02_COUNTDOWN_START_MS);
    manager = newManager(); manager.replaceSaveData(saved.quests, false); manager.syncCurrentInventory(G.inventory, false);
    running = true; wake(); syncBgm(); playBgm(); page.start(checkpointAt); void page.prepare(true); later(() => fade(0, 350), 120); set({ hud: activeView() }); restoreCountdown();
  }
  function free() { switching = false; clear(); setBlack(0); bgm?.pause(); set({ menu: false }); }
  /** What has been said by the time a stage begins, as far as something depends on it. */
  const SAID: [string, string[]][] = [["QUEST_CH02_MAIN_001", [CHAPTER02_START_DIALOGUE_ID]], ["QUEST_CH02_MAIN_005", ["chapter02-section-11"]],
    ["QUEST_CH02_MAIN_006", [CHAPTER02_WHITE_RIFT_TRIGGER, Countdown.CHAPTER02_COUNTDOWN_TRIGGER_DIALOGUE, Countdown.CHAPTER02_COUNTDOWN_FOLLOW_UP_DIALOGUE]], ["QUEST_CH02_MAIN_006_STAGE_02", ["chapter02-section-15", Circuit.CHAPTER02_CIRCUIT_DIALOGUE, Circuit.CHAPTER02_FOLLOW_UP_BGM_DIALOGUE]]];
  // Where he would be coming from.
  const BEGIN_AT: Record<string, Spot> = { QUEST_CH02_MAIN_005_STAGE_01: { x: 0.82, y: 0.02, z: 2.76 }, QUEST_CH02_MAIN_006_STAGE_01: { x: -9.7, y: -0.455, z: 0.6 }, QUEST_CH02_MAIN_006_STAGE_02: { x: 10.2, y: 0.02, z: -3.3 } };
  const chapterStages = QUESTS.quests.filter((q) => q.chapterId === "CH02").flatMap((q, i) => q.stages.map((s, j) => ({ quest: q.id, stage: s.id, label: `${i + 1}-${j + 1}　${q.name}`, sub: s.name })));
  const menuItems = () => [
    ...(running && !ui.ended ? [{ label: "繼續", sub: "回到船艙", go: () => set({ menu: false }) }] : []),
    { label: ui.ended ? "再玩一次第二章" : "從第二章開頭開始", sub: "開場字幕、晨間簡報到迫降", go: () => void begin() }, ...chapterStages.map((s) => ({ label: s.label, sub: s.sub, go: () => void jump(s.quest, s.stage) })), { label: "自由走動", sub: "不跑劇情，只看船艙", go: free }];

  /** Anything on screen that keeps the player where he is. */
  const held = () => switching || ui.menu || ui.over || ui.locked || !!ui.game || !!ui.submit || !!playback.current || black > 0 || flows.isActive();

  // ---- Keys, mouse and gamepad for all of the above. Registered before the walker listens. -----------
  const owner = (pad: boolean) => { if (ui.pad !== pad) set({ pad }); document.documentElement.classList.toggle("ship-pad", pad); if (pad) cursorOwnership.take("directional"); };
  const eat = (e: Event) => { e.stopImmediatePropagation(); if (e.cancelable) e.preventDefault(); };
  function confirm() {
    if (ui.game) return false;
    if (playback.current) { player.advance(); return true; }
    if (ui.menu) { menuItems()[ui.menuPick]?.go(); return true; }
    if (ui.over) { void retry(); return true; }
    if (ui.submit) { if (ui.submit.pick) set({ submit: null }); else submit(); return true; }
    if (flows.isActive()) { flows.requestActiveCenteredTextHoldSkip(); return true; }
    return held();
  }
  function move(d: number, across = false) {
    if (playback.current) { if (!across) player.moveChoice(d); return; }
    if (ui.menu) { const n = menuItems().length; sound("uiInput"); set({ menuPick: (ui.menuPick + d + n) % n }); }
    else if (ui.submit && !ui.submit.done) set({ submit: { ...ui.submit, pick: 1 - ui.submit.pick } });
  }
  function back() { if (historyOpen.current) player.closeHistory(); else if (ui.submit && !ui.submit.done) set({ submit: null }); else if (ui.menu && running) set({ menu: false }); }
  if (mount) {
    addEventListener("keydown", (e) => {
      if (ui.game || e.ctrlKey || e.altKey || e.metaKey) return;
      playBgm(); const k = e.key; if (ui.pad) owner(false);
      if (k === "Escape" && !held() && !e.repeat) { eat(e); set({ menu: true, menuPick: 0 }); owner(false); return; }
      if (!held()) return;
      if (k.startsWith("F") && k.length > 1) return;
      eat(e);
      if (k === "ArrowUp" || k === "w") move(-1); else if (k === "ArrowDown" || k === "s") move(1); else if (k === "ArrowLeft" || k === "a") move(-1, !ui.submit); else if (k === "ArrowRight" || k === "d") move(1, !ui.submit);
      else if (!e.repeat && [" ", "Enter", "e", "E"].includes(k)) confirm(); else if (!e.repeat && k === "Escape") back(); else if (!e.repeat && (k === "h" || k === "H")) player.toggleHistory();
    }, true);
    // A click on the ship while someone speaks goes on, as in the 2D game; the ship itself does not see it.
    addEventListener("pointerdown", (e) => { owner(false); playBgm(); if (e.target !== page.canvas || !held()) return; eat(e); if (e.button === 2) { if (playback.current) player.toggleHistory(); } else if (e.button === 0 && !ui.menu && !ui.over && !ui.submit) confirm(); }, true);
    addEventListener("pointermove", (e) => { if (ui.pad && (Math.abs(e.movementX) > 1 || Math.abs(e.movementY) > 1)) owner(false); }, true);
    addEventListener("contextmenu", (e) => { if (held()) e.preventDefault(); }, true);
  }
  // As in the 2D game: nothing sounds while the tab is in the background.
  if (mount) document.addEventListener("visibilitychange", () => {
    if (document.hidden) { bgm?.pause(); audio?.stop("dialogueTyping", { reset: false }); audio?.setSuspended(true); } else { audio?.setSuspended(false); playBgm(); }
  });
  let before = new Set<number>(), stickBefore = 0, stickAt = 0, waitRelease = false;
  function gamepad(time: number) {
    const pad = document.hasFocus() ? Array.from(navigator.getGamepads?.() ?? []).find(Boolean) : null;
    if (!pad || ui.game) { before = new Set(pad?.buttons.flatMap((b, i) => b.pressed ? [i] : []) ?? []); return; }
    const down = new Set(pad.buttons.flatMap((b, i) => b.pressed ? [i] : [])), hit = (i: number) => down.has(i) && !before.has(i);
    const y = down.has(12) ? -1 : down.has(13) ? 1 : Math.abs(pad.axes[1] ?? 0) > 0.6 ? Math.sign(pad.axes[1]) : 0, x = down.has(14) ? -1 : down.has(15) ? 1 : Math.abs(pad.axes[0] ?? 0) > 0.6 ? Math.sign(pad.axes[0]) : 0;
    if (down.size || x || y) { owner(true); playBgm(); }
    if (held()) {
      const s = y || (ui.submit ? x : 0); if (s && (s !== stickBefore || time - stickAt > 260)) { stickAt = time + (s !== stickBefore ? 180 : 0); move(s); } stickBefore = s;
      if (hit(0)) confirm(); if (hit(1)) back(); if (hit(6)) player.toggleHistory(); waitRelease = down.has(0) || down.has(1);
    } else { if (hit(9)) set({ menu: true, menuPick: 0 }); if (!down.has(0) && !down.has(1)) waitRelease = false; }
    before = down;
  }

  manager = newManager();   // so the page can ask before the first start

  // ---- For the page ---------------------------------------------------------------------------------
  effects.onBoom = (boom) => {
    if (!running) return;
    setFlag(Fire.shipBoomFlag(boom.id), true); boomShake.request(); sound(Fire.pickShipBoomAudioEvent(), { overlap: true });
    if (boom.dialogueId) speakLater(boom.dialogueId, boom.dialogueDelayMs);
  };
  effects.onLineIgnite = (id) => { if (running) setFlag(Fire.shipFireLineFlag(id), true); };
  const crew = { hasObjectiveReachedState: (q: string, o: string, s: "completed") => manager.hasObjectiveReachedState(q, o, s), hasObjectiveFailed: (q: string, o: string) => manager.hasObjectiveFailed(q, o), hasQuestReachedStage: reached };
  const api = {
    effects,
    /** The chapter is on: what can be used, who stands where and what is burning follows it. */
    get active() { return running || switching; },
    /** Walking about without the story: its zones stay silent. */
    get quiet() { return mount && !running && !switching; },
    /** Holds the player still. */
    get busy() { return mount && (held() || waitRelease); },
    get drops() { return drops; },
    offer: (ids: string[], clicked: boolean) => !!offer(ids, clicked), use: (ids: string[], clicked: boolean) => void use(ids, clicked), touch, pickup,
    blockers: () => running ? effects.blockers() : [],
    present: (npc: string) => !hasChapter02CrewDeparted(npc, crew),
    /** The teleport point a crew member has been moved to; null: where he was placed. */
    spot(npc: string) {
      if (flags()[RED_ALERT_STORY_FLAG] === true) return (flags()[CHAPTER02_ESCAPE_ASSEMBLY_FLAG] === true ? CHAPTER02_ESCAPE_ASSEMBLY_POINTS : CHAPTER02_BRIDGE_ASSEMBLY_POINTS)[npc] ?? null;
      const briefed = flags()[CHAPTER02_BRIEFING_DONE_FLAG] === true || heard(CHAPTER02_START_DIALOGUE_ID) && flows.getActiveFlowId() !== CHAPTER02_START_FLOW_ID;
      return briefed ? CHAPTER02_BRIEFING_DONE_POINTS[npc] ?? null : null;
    },
    get alert() { return running && flags()[RED_ALERT_STORY_FLAG] === true; },
    frame(time: number, dt: number, view: Parameters<typeof effects.frame>[2]) {
      if (mount) gamepad(time);
      if (running) {
        count(dt); loops();
        const after = heard(Circuit.CHAPTER02_FOLLOW_UP_BGM_DIALOGUE); if (after !== followBgm) { followBgm = after; if (after) bgm?.triggerEvent(Circuit.CHAPTER02_FOLLOW_UP_BGM_EVENT_ID); else bgm?.clearEvent(Circuit.CHAPTER02_FOLLOW_UP_BGM_EVENT_ID); }
      }
      const time2 = entry.active ? entry.advance(dt) : null;
      effects.frame(time, dt, view, { flags: running ? flags() : {}, entryTime: running ? time2 : null, player: running && !playback.current && !flows.isActive() && !ui.locked ? page.feet() : null,
        fire: running ? { fireStarted: heard(Fire.SHIP_FIRE_START_DIALOGUE), warpExited: flags()[CHAPTER02_WARP_EXITED_FLAG] === true, isLineFired: (id) => flags()[Fire.shipFireLineFlag(id)] === true, isBoomDone: boomDone,
          isAreaConditionMet: (b) => effects.conditionMet(b, heard, reached) } : null });
      return shakeAt(time);
    },
    // For recorders and checks.
    begin, jump, free, retry, stages: chapterStages, confirm, move, solved, matchDone, closeCards, set, get ui() { return ui; }, get state() { return G; }, get quests() { return manager?.exportSave().quests; }, setLeft: storeLeft, get left() { return left.current; }, flows, dialogues,
  };

  // ---- Screens ----------------------------------------------------------------------------------------
  function Hud() {
    const [small, setSmall] = useState(false), v = ui.hud, e = ui.hudEvent; if (!v) return null;
    const done = v.objectives.filter((o) => o.completed).length, collapsed = small && !e;
    return <aside className={`quest-hud${collapsed ? " is-collapsed" : ""}${e ? ` is-event-${e.kind}` : ""}${ui.entering ? " is-stage-entering" : ""}`} aria-label={v.title} data-quest-hud-event={e?.kind ?? "idle"}>
      <span className="hud-frame-art" aria-hidden="true"><span className="hud-frame-glow" /></span>
      {e && (e.kind === "completed" || e.kind === "failed") ? <span className="quest-event-frame" aria-hidden="true" /> : null}
      <header className="quest-header"><span className="quest-type-icon" aria-hidden="true">◇</span>
        <span className="quest-mini-summary" aria-hidden="true"><output>{done}/{v.objectives.length}</output><span>{v.title}</span></span>
        <div className="quest-title"><small>{v.category}</small><strong>{v.title}</strong>{e && e.kind !== "accepted" ? <b className="quest-result-label">{e.kind === "next" ? "NEXT" : e.kind === "completed" ? "COMPLETE" : "FAILED"}</b> : null}</div>
        <output className="quest-summary-progress">{done}/{v.objectives.length}</output></header>
      <div className="quest-list-mask" aria-hidden={collapsed}><div className="quest-objectives" key={v.stageId}>{v.objectives.map((o) =>
        <div key={`${o.id}-${ui.pops[o.id] ?? 0}-${ui.enters[o.id] ?? 0}`} className={`quest-objective${ui.pops[o.id] ? (o.failed ? " is-failure-pop" : " is-completion-pop") : ""}${o.failed ? " is-failed" : ""}${ui.enters[o.id] ? " is-unlock-enter" : ""}`}>
          <span className={`quest-objective-check${o.completed ? " is-complete" : ""}${o.failed ? " is-failed" : ""}`} aria-hidden="true">{o.failed ? "☒" : o.completed ? "☑" : "☐"}</span><span className="quest-objective-label">{o.label}</span>
          {o.showProgress ? <output>[{Math.min(o.current, o.required)}/{o.required}]</output> : null}</div>)}</div></div>
      <button className="quest-collapse" type="button" aria-label={collapsed ? "展開任務提示" : "收合任務提示"} aria-expanded={!collapsed} onClick={() => setSmall(!small)}><span aria-hidden="true" /></button>
    </aside>;
  }
  /** A mouse that only lies there does not take the choice away from the keys. */
  const moved = (e: { movementX: number; movementY: number }) => !ui.pad && (e.movementX !== 0 || e.movementY !== 0);
  function Menu() {
    const list = useRef<HTMLDivElement>(null);
    useLayoutEffect(() => { list.current?.querySelector(".is-selected")?.scrollIntoView({ block: "nearest" }); }, [ui.menuPick]);
    return <section className="ship-menu" role="dialog" aria-modal="true" aria-label="第二章流程"><div>
      <header><small>CHAPTER 02 · ITHACA</small><h2>{ui.ended ? "第二章結束" : "第二章流程"}</h2><p>{ui.ended ? "接下來會進入第三章。可以再玩一次，或從任一段開始。" : "選一段開始。進度只留在這個頁面，不會動到遊戲存檔。"}</p></header>
      <div ref={list} className="ship-menu-list">{menuItems().map((m, i) => <button key={i} type="button" className={i === ui.menuPick ? "is-selected" : ""} onMouseMove={(e) => { if (moved(e) && ui.menuPick !== i) set({ menuPick: i }); }} onClick={m.go}><b>{m.label}</b><span>{m.sub}</span></button>)}</div>
      <footer>{ui.pad ? "左搖桿／十字鍵：選擇　A：確認" : "↑↓：選擇　Enter：確認"}{running ? (ui.pad ? "　B：回到船艙" : "　Esc：回到船艙") : ""}</footer></div></section>;
  }
  function Submit() {
    const s = ui.submit!;
    return <section className="ship-menu is-small" role="alertdialog" aria-modal="true" aria-label="投入道具"><div><header><small>{s.record.label}</small><h2>{s.done ? "已裝上" : "裝上"}「{s.name}」×{s.amount}{s.done ? "" : "？"}</h2></header>
      {s.done ? null : <div className="ship-menu-row">{["確認", "先不要"].map((label, i) => <button key={i} type="button" className={i === s.pick ? "is-selected" : ""} onMouseMove={(e) => { if (moved(e) && s.pick !== i) set({ submit: { ...s, pick: i } }); }} onClick={() => { if (i) set({ submit: null }); else submit(); }}><b>{label}</b></button>)}</div>}</div></section>;
  }
  function App() {
    const [, again] = useReducer((n: number) => n + 1, 0), shell = useRef<HTMLDivElement>(null); redraw = again;
    useLayoutEffect(() => { const fit = () => shell.current?.style.setProperty("--ui-scale", String(Math.max(0.6, Math.min(1, innerWidth / 1024, innerHeight / 576)))); fit(); addEventListener("resize", fit); return () => removeEventListener("resize", fit); }, []);
    const t = ui.text, owned = ui.pad ? "gamepad" : "mouse";
    return <div ref={shell} className={`game-shell is-fullscreen ship-story${ui.flow ? " is-story-flow" : ""}${ui.paused ? " is-story-flow-paused" : ""}`}>
      <WarpExitSmearOverlay ref={refs.smear} source={refs.canvas} />
      <BlackScreenOverlay ref={(h) => { const first = !refs.black.current; refs.black.current = h; if (h && first) h.setOpacity(black); }} virtualCursorControlsEnabled={false} />
      <WhiteRiftOverlay ref={refs.rift} paused={ui.paused} />
      <Chapter02CountdownOverlay view={ui.countdown} introKey={ui.countdownKey} getRemainingMs={() => left.current} />
      {t ? <section key={t.key} className={`story-centered-text${t.fadeOnly ? " is-fade-only" : ""}`} style={{ "--story-text-fade-in": `${t.fadeIn}ms`, "--story-text-fade-out": `${t.fadeOut}ms`, "--story-text-fade-out-delay": `${t.fadeIn + t.hold}ms` } as CSSProperties} aria-live="polite">{t.lines.map((l, i) => <p key={i} style={t.sizes?.[i] ? { fontSize: `max(${Math.min(t.sizes[i]!, 13)}px, calc(${t.sizes[i]}px * var(--story-text-scale, 1)))` } : undefined}>{l}</p>)}</section> : null}
      {ui.skipHint ? <div className="story-centered-text-hold-skip-prompt" role="status"><span aria-hidden="true">SKIP</span></div> : null}
      {ui.marker ? <MainObjectiveMarker key={ui.marker.key} durationMs={ui.marker.ms} /> : null}
      <DialoguePlayerView view={ui.dialogue} history={ui.history} historyScrollable={hasDialogueHistoryScrollbar(refs.scroll.current?.scrollHeight ?? 0, refs.scroll.current?.clientHeight ?? 0)} textSize={TEXT_SIZE} gamepadMode={ui.pad} boxRef={refs.box} historyScrollRef={refs.scroll} historyCloseRef={refs.close}
        onAdvance={player.advance} onOpenHistory={player.openHistory} onCloseHistory={player.closeHistory} choice={ui.choice} onChooseOption={(i) => player.confirmChoice(i)} onHoverOption={(i) => { if (!ui.pad) player.hoverChoice(i); }} />
      {ui.notice ? <section key={ui.notice.key} className={`time-elapsed-notice quest-event-notice is-${ui.notice.kind}`} role="status"><span className="hud-frame-art time-notice-surface" aria-hidden="true"><span className="time-notice-texture" /></span><div className="time-elapsed-notice-content"><span className="quest-event-notice-icon" aria-hidden="true">!</span><span>{ui.notice.text}</span></div></section> : null}
      {!ui.menu && !ui.game && !ui.over ? <Hud /> : null}
      {ui.gains.length ? <div className="ship-gains" role="status">{ui.gains.map((g) => <p key={g.key}>{g.text}</p>)}</div> : null}
      {ui.submit ? <Submit /> : null}
      {ui.game === "cards" ? <StarCardsGame onClose={closeCards} tutorialEnabled={ui.cardsTutorial} debugSuddenDeath={false} onMatchCompleted={matchDone} audioEvents={audio} initialGamepadMode={ui.pad} gamepadMode={ui.pad} /> : null}
      {ui.game === "bus" ? <BusCardPuzzle frameRef={refs.frame} initialOwner={owned} onCancel={closeGame} onComplete={solved} /> : null}
      {ui.game === "nav" ? <NavTerminalMinigame frameRef={refs.frame} initialOwner={owned} onInput={() => sound("uiInput")} onClear={() => sound("navTerminalCleared")} onInputRejected={() => sound("navTerminalInputRejected")} onBlockCalibrated={() => sound("navTerminalBlockCalibrated")} onMatrixScanChange={scanning} onCancel={closeGame} onComplete={solved} /> : null}
      {ui.over ? <section className="survival-game-over" role="alertdialog" aria-modal="true" aria-labelledby="survival-game-over-title"><div className="survival-game-over-blackout" aria-hidden="true" />
        <img className="survival-game-over-image" src={resolveRuntimePublicAssetUrl("ui/" + Countdown.CHAPTER02_CRASH_GAME_OVER_IMAGE)} alt="" aria-hidden="true" /><div className="survival-game-over-interference" aria-hidden="true" />
        <div className="survival-game-over-copy"><h2 id="survival-game-over-title" data-text="GAME OVER" aria-label="GAME OVER">GAME OVER</h2><p>未能在墜毀前撤離</p><small>IMPACT</small><button type="button" data-gamepad-selected="true" onClick={() => void retry()}>從倒數開始重新挑戰</button></div></section> : null}
      {ui.menu ? <Menu /> : null}
    </div>;
  }
  if (mount) {
    const holder = document.createElement("div"); holder.id = "chapter02"; document.body.append(holder);
    flushSync(() => createRoot(holder).render(<App />));
  } else ui.menu = false;
  return api;
}
(window as never as { Chapter02: unknown }).Chapter02 = { create, hosted };
