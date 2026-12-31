"use client";
import { createChapter02StartFlow, CHAPTER02_BGM_START_DELAY_MS, CHAPTER02_BRIEFING_DONE_FLAG, CHAPTER02_START_DIALOGUE_ID, CHAPTER02_START_FLOW_ID, resolveChapter02BriefingDonePlacement } from "./chapter02-start-flow";
import { Chapter02WhiteRift, CHAPTER02_WARP_EXIT_FADE_IN_AUDIO_EVENT, CHAPTER02_WARP_EXIT_FADE_OUT_AUDIO_EVENT, CHAPTER02_WHITE_RIFT_FLOW, CHAPTER02_WHITE_RIFT_PENDING_FLAG, CHAPTER02_WHITE_RIFT_TRIGGER, CHAPTER02_WARP_EXITED_FLAG, resolveChapter02Backdrop, resolveChapter02HullStreams, shouldResumeChapter02WhiteRift } from "./chapter02-white-rift";
import { WhiteRiftOverlay, type WhiteRiftOverlayHandle } from "./white-rift-overlay";
import { WarpExitSmearOverlay, type WarpExitSmearOverlayHandle } from "./warp-exit-smear-overlay";
import {
  CHAPTER02_COUNTDOWN_ACTIVE_FLAG,
  CHAPTER02_COUNTDOWN_CHECKPOINT_KEY,
  CHAPTER02_COUNTDOWN_DELAY_MS,
  CHAPTER02_COUNTDOWN_FREEZE_AT_MS,
  CHAPTER02_COUNTDOWN_START_MS,
  CHAPTER02_COUNTDOWN_TRIGGER_DIALOGUE,
  CHAPTER02_CRASH_GAME_OVER_IMAGE,
  CHAPTER02_CRASH_GAME_OVER_REASON,
  CHAPTER02_COUNTDOWN_ALARM_EVENT,
  CHAPTER02_COUNTDOWN_FOLLOW_UP_DIALOGUE,
  CHAPTER02_COUNTDOWN_FOLLOW_UP_DONE_FLAG,
  getChapter02CountdownRemaining,
  shouldPlayChapter02CountdownFollowUp,
  isChapter02CountdownRunning,
  resolveChapter02CountdownView,
  withChapter02CountdownRemaining,
  type Chapter02CountdownView,
} from "./chapter02-crash-countdown";
import { Chapter02CountdownOverlay } from "./chapter02-countdown-overlay";
import { getIdleSpriteSources, makeTransparentIdleSprite } from "./player-idle-sprites";
import npcCatalogData from "../public/characters/npc-catalog.json";
import {
  collectSceneNpcs, compileSceneNpcWalk, facingStepDistance, facingToward, getBreathingScale, getNpcBlockerRadius, getNpcBodyHeight,
  getSceneNpcActionRenderData, getSceneNpcAppearanceAction, getSceneNpcRenderData, getSceneNpcWalkEnd,
  isPointOnNpcBody, isSceneNpcPresent, remapSceneNpcWalkElapsed,
  isSceneNpcVisible, normalizeNpcCatalog, sampleNpcAction, sampleSceneNpcWalk, stepFacing,
  getSceneNpcWalkOpacity, hasSceneNpcWalkFadeExit, hasSceneNpcWalkFadeIn, getNpcRunAsset, getSceneNpcWalkSequenceAsset,
  type NpcActionAsset, type NpcDirection, type NpcWalkAsset, type NpcWalkSegment, type SceneNpc, type SceneNpcDefinition,
} from "./scene-npcs";
import { drawCharacterGroundShadow } from "./character-ground-shadow";
import { drawEchoContactShadow, getEchoShadowPose, getWalkGait } from "./echo-contact-shadow";
import { normalizeSceneOccluders, occluderFoot, sortSceneDrawables, type SceneDrawable, type SceneOccluder } from "./scene-occluders";
import { getWalkFrameSources, makeTransparentWalkSprites, drawTransparentCharacterSprite, type TransparentCharacterSprite, type TransparentWalkSprite } from "./player-walk-sprites";
import { useResponsiveConfirmation } from "./responsive-confirmation";
import { createTouchJoystickView } from "./touch-joystick-view";
import {
  GAMEPAD_CURSOR_SPEED, POINTER_HOLD_INDICATOR_DELAY_SECONDS, POINTER_RETARGET_INTERVAL_SECONDS, POINTER_RETARGET_MIN_WORLD_DISTANCE,
  TOUCH_DRAG_THRESHOLD_PX, TOUCH_EFFECT_DURATION_MS, TOUCH_JOYSTICK_MAX_RADIUS, TOUCH_TAP_MAX_MS,
  drawGameHeldPointerIndicator, drawGamePointerCursor, drawGameTapEffect,
} from "./game-pointer-visuals";
import { useInteractionIllustration, InteractionIllustrationOverlay, type InteractionIllustration } from "./interaction-illustration";
import { runInteractionIllustrationFlow } from "./interaction-illustration-flow";
import { usePhototropicPuzzle, PhototropicPuzzleOverlay } from "./phototropic-puzzle-ui";
import { runPhototropicInteractionFlow } from "./phototropic-interaction-flow";
import { createPhototropicBgmFlow, PLANT_BGM_ID } from "./phototropic-bgm-flow";
import { filterPhototropicUseRequirements, plantSideForInteraction, PLANT_GLOW_STICK_ITEM_ID, PLANT_OBJECTIVE_ID, PLANT_QUEST_ID, PLANT_PUZZLE_ID, PLANT_SUCCESS_MESSAGE } from "./phototropic-puzzle";
import { completePhototropicQuestObjective } from "./phototropic-quest-flow";
import { getStarshipMenuFeatureLocks } from "./starship-menu-availability";
import { isQuestObjectiveVisible, isQuestObjectiveCheckmarkVisible } from "./quest-hud-timing";
import { canShareMobileHudSpace, changeMobileHudMode, cycleMobileHudMode, type MobileHudPanelMode } from "./mobile-hud-layout";
import { getMobileUiScale, getPhoneDensityFactor, isTabletDevice } from "./mobile-ui-scale";
import { detectStageFullscreen, subscribeStageFullscreenChanges } from "./stage-fullscreen";

import { cursorOwnership, GamepadHandoffGate } from "./cursor-ownership.ts";
import { CursorPresentationGuard, CURSOR_HANDOFF_VISIBLE_STORAGE_KEY, CURSOR_POSITION_STORAGE_KEY, parseCursorPosition } from "./cursor-presentation.ts";

import { InventoryHoverHint, useInventoryHoverHint } from "./inventory-hover-hint";
import { InventorySurvivalFloat } from "./inventory-survival-float";
import { RadarPlayerMarker } from "./radar-player-marker";
import { DEFAULT_BACKPACK_ID, backpackCapacity, canUpgradeBackpack, equipBackpack, loadEquippedBackpack, normalizeBackpackInventory, saveEquippedBackpack } from "./inventory-capacity";
import { BackpackContainer } from "./backpack-container";
import { createSceneStarfield, type SceneBackdropConfig } from "./scene-starfield";
import { createHullStreams, type HullStreamLane } from "./scene-hull-streams";
import { AssignFrame } from "./quick-assign-frame";
import { scheduleUiAssetWarmup } from "./ui-asset-warmup";
import { SurvivalNeedIcon } from "./survival-need-icon";
import { InventoryCategoryIcon } from "./inventory-category-icon";
import { GamepadButtonIcon, GamepadHint } from "./gamepad-button-icon";
import {
  StarshipInteractionMenu,
  type StarshipInteractionControlMode,
  type StarshipInteractionMenuController,
  type StarshipSleepOption,
} from "./starship-interaction-menu";
import { shouldStartStarshipCraftingTutorial, STARSHIP_CRAFTING_TUTORIAL_COMPLETED_FLAG } from "./starship-crafting-tutorial";
import { STARSHIP_CRAFTING_TUTORIAL_INTERACTION, completeStarshipCraftingTutorialObjective } from "./starship-crafting-quest-flow";
import { STARSHIP_CRAFTING_RETURN_DIALOGUE, isStarshipCraftingReturnPending, publishStarshipCraftWithReturnDialogue, completeStarshipCraftingReturnDialogue, createStarshipCraftingReturnDialogueController } from "./starship-crafting-return-dialogue";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent as ReactFormEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { getGamepadGlyphUrl } from "./gamepad-glyph";
import {
  getDialogueHistoryRightStickScrollDelta,
  hasDialogueHistoryRightStickInput,
  hasDialogueHistoryScrollbar,
  type DialogueHistoryView,
} from "./dialogue-history";
import mapTest01Scene from "../public/maps/map_test01.scene.json";
import mapTest02Scene from "../public/maps/map_test02.scene.json";
import mapScene06BScene from "../public/maps/map_scene_06B.scene.json";
import mapTest09Scene from "../public/maps/map_test09.scene.json";
import shipInteriorScene from "../public/maps/ship_interior.scene.json";
import shipInteriorEffects from "../public/effects/ship_interior.effects.json";
import chapter02AtmosphereEntryParams from "../public/effects/chapter02_atmosphere_entry.json";
import {
  ATMOSPHERE_ENTRY_BASE_PARAMS, AtmosphereEntryTimeline, CHAPTER02_ATMOSPHERE_ENTRY_DIALOGUE_ID, CHAPTER02_ATMOSPHERE_ENTRY_END_SECONDS,
  CHAPTER02_ATMOSPHERE_ENTRY_SEGMENTS, createAtmosphereBackdrop, createBowFlame, resolveAtmosphereEntryState, type AtmosphereEntryParams,
} from "./atmosphere-entry";
import questDocumentSource from "../public/quests/quest-data.json";
import {
  AUDIO_EVENT_CONFIG,
  AudioEventManager,
  DEFAULT_BGM_USER_VOLUME,
  getFrequencyFineAudioMix,
  getSuccessfulInteractionAudioEvent,
  getAcceptedInteractionAudioEvent,
  getSuccessfulItemUseAudioEvent,
  type AudioEventName,
} from "./audio-event-manager";
import {
  BlackScreenOverlay,
  type BlackScreenOverlayHandle,
} from "./black-screen-overlay";
import { BgmDirector } from "./bgm-director";
import {
  drawWorldItemIcon,
  drawWorldItemLabel,
  drawWorldItemPickupFlash,
  getWorldItemIconBounds,
  WORLD_ITEM_PICKUP_FLASH_SPAN,
} from "./world-item-icons.js";
import {
  getDayNightCssVariables,
  isDebugTimeCommand,
  loadDayNightEffectEnabled,
  parseDebugTimeCommand,
  saveDayNightEffectEnabled,
  setSurvivalTimeOfDay,
} from "./day-night-manager";
import {
  INITIAL_PLAYER_INVENTORY,
  ITEM_BY_ID,
  ITEM_DATABASE,
  ITEM_DEFINITIONS,
  calculateInventoryWeight,
  getItemDebugSpawnDelivery,
  getOwnedItemStacks,
  grantAllInventoryItems,
  grantInventoryItem,
  parseDebugGrantAllItemsCommand,
  loadPlayerInventory,
  parseDebugItemSpawnCommand,
  removeInventoryItem,
  resolveItemId,
  savePlayerInventory,
  useSurvivalInventoryItem,
  type ItemCategory,
  type ItemDefinition,
  type PlayerInventory,
} from "./item-database";
import {
  WORLD_ITEM_PLACEMENTS,
  loadCollectedWorldItemIds,
  loadDroppedWorldItems,
  saveCollectedWorldItemIds,
  saveDroppedWorldItems as storeDroppedWorldItems,
  type DroppedWorldItem,
} from "./world-item-placements";
import {
  getDpadToggleValue,
  OPTIONS_CURSOR_TAKEOVER_THRESHOLD,
  shouldOptionsCursorTakeControl,
  shouldUseOptionsCursor,
  type OptionsGamepadMode,
} from "./options-gamepad-control";
import {
  getClampedInventoryCategoryIndex,
  getInventoryCategoryOffsetForBumper,
  getInventoryHorizontalTarget,
  getVirtualCursorInventoryItemAction,
  moveInventorySelectedAction,
  type InventorySelectedAction,
} from "./inventory-gamepad-control";
import {
  formatItemUseActionEffect,
  moveItemUseConfirmationChoice,
  resolveItemUseActionVerb,
  type ItemUseConfirmationChoice,
} from "./item-use-confirmation";
import {
  DEFAULT_HOTBAR_ASSIGNMENTS,
  HOTBAR_SLOT_COUNT,
  assignHotbarSlot,
  getHotbarSelectionHintMode,
  loadHotbarAssignments,
  saveHotbarAssignments,
} from "./hotbar-assignments";
import {
  clearNewGameResetPending,
  createNewGameProgress,
  isNewGameResetPending,
  resetStoredNewGameProgress,
} from "./new-game-reset";
import {
  NewPlayerTutorialOverlay,
  type NewPlayerTutorialSpotlight,
} from "./new-player-tutorial-overlay";
import {
  getNextNewPlayerTutorialStep,
  getNewPlayerTutorialStep,
  type NewPlayerTutorialStepId,
} from "./new-player-tutorial";
import {
  evaluateInteractionStageRequirement,
  isInteractionRetired,
  filterInteractionRequirementsByPurpose,
  getUnmetInteractionUseRequirements,
  normalizeInteractionItemRewards,
  normalizeInteractionUseRequirements,
  selectInteractionDialogue,
  selectInteractionFeedbackPoint,
  selectPreferredInteractionTarget,
  shouldExposeInteraction,
  shouldCompleteAfterDialogue,
  type InteractionDialogueScript,
  type InteractionItemReward,
  type InteractionUseRequirement,
} from "./interaction-flow";
import {
  PowerRoutingPuzzle,
  type PowerRoutingPuzzleController,
} from "./power-routing-puzzle.tsx";
import { POWER_ROUTING_INTERACTION_ID } from "./power-routing-puzzle";
import {
  FrequencyCalibrationPuzzle,
  type FrequencyCalibrationPuzzleController,
} from "./frequency-calibration-puzzle.tsx";
import { FREQUENCY_CALIBRATION_COMPLETION_FLAG } from "./frequency-calibration-puzzle";
import { WeldingRoutePuzzle } from "./welding-route-puzzle.tsx";
import { BusCardPuzzle } from "./bus-card-puzzle.tsx";
import { BUS_CARD_INTERACTION_ID } from "./bus-card-puzzle.ts";
import { NavTerminalMinigame } from "./nav-terminal-minigame.tsx";
import { RedAlertLighting, RED_ALERT_SCENE_ID, RED_ALERT_STORY_FLAG } from "./red-alert-lighting.ts";
import { AudioRelayScheduler, SHIP_AMBIENCE_AUDIO_EVENTS, SHIP_AMBIENCE_FIRST_FADE_IN_SECONDS, SHIP_AMBIENCE_HANDOFF_RATIO, SHIP_AMBIENCE_START_DIALOGUE_ID, isBoomConditionMet, isShipEffectsScene, isShipFireActive, normalizeShipEffectsData, pickShipBoomAudioEvent, shipBoomFlag, SHIP_EFFECTS_UPDATED_EVENT, SHIP_FIRE_LOOP_AUDIO_EVENTS, SHIP_FIRE_LOOP_FADE_GAIN, SHIP_FIRE_LOOP_FADE_LINE_ID, SHIP_FIRE_LOOP_FADE_SECONDS, SHIP_FIRE_LOOP_START_BOOM_ID, SHIP_FIRE_LOOP_START_DIALOGUE_ID, ShipFireEffect, shipFireLineFlag, ShipFireLoopScheduler } from "./ship-fire.ts";

// 船艙火焰／火星／爆炸配置（tools/effect-editor 編輯）
let SHIP_EFFECTS_DATA = normalizeShipEffectsData(shipInteriorEffects);
// 開發時：配置工具按「儲存到遊戲」後由開發伺服器推送新配置，開著的遊戲直接套用（爆炸震動強度要重新整理才更新）
const shipEffectsHot = (import.meta as ImportMeta & { hot?: { on(event: string, callback: (data: unknown) => void): void } }).hot;
shipEffectsHot?.on(SHIP_EFFECTS_UPDATED_EVENT, (payload) => {
  try {
    SHIP_EFFECTS_DATA = normalizeShipEffectsData(payload);
  } catch (error) {
    console.error("[ship effects] 無法套用新的火焰／爆炸配置", error);
  }
});
import { CHAPTER02_ESCAPE_ASSEMBLY_FLAG, CHAPTER02_ESCAPE_ASSEMBLY_FLOW, hasChapter02CrewDeparted, resolveBridgeAssemblyPlacement } from "./chapter02-bridge-assembly.ts";
import { CHAPTER02_EMERGENCY_BGM_EVENT_ID, CHAPTER02_ZERO_HOUR_BGM_EVENT_ID, isChapter02ZeroHourActive } from "./chapter02-emergency-flow.ts";
import {
  CHAPTER02_CIRCUIT_BLACKOUT_FLOW,
  CHAPTER02_CIRCUIT_BLACKOUT_LINE_ID,
  CHAPTER02_CIRCUIT_DIALOGUE,
  CHAPTER02_CIRCUIT_DIALOGUE_DELAY_MS,
  CHAPTER02_FOLLOW_UP_BGM_DIALOGUE,
  CHAPTER02_FOLLOW_UP_BGM_EVENT_ID,
  CHAPTER02_CIRCUIT_LINE_AUDIO_EVENTS,
  CHAPTER02_CIRCUIT_ITEM_ID,
  CHAPTER02_CIRCUIT_SHAKE_LINE_ID,
  capChapter02CountdownAfterCircuit,
  shouldPlayChapter02CircuitDialogue,
} from "./chapter02-circuit-failure.ts";
import { CutsceneRunner, easeCutsceneCamera, getCutsceneStepDefaultDuration, normalizeCutscene, type Cutscene, type CutsceneStep } from "./cutscene.ts";
import { CHAPTER02_CIRCUIT_SHAKE, CHAPTER02_CIRCUIT_SHAKE_FADE_PORTION, CHAPTER02_SHAKE_AUDIO_EVENTS, CHAPTER02_SHAKE_FLAG, CHAPTER02_SHAKE_LEVELS, CHAPTER02_SHAKE_STRONG_FLAG, LoopingCameraShake, RepeatingCameraShake, ScriptedCameraShake } from "./camera-shake.ts";
import { NAV_TERMINAL_INTERACTION_ID, NAV_TERMINAL_MESSAGE_CHANNEL } from "./nav-terminal-minigame.ts";
import { STAR_CARDS_INTERACTION_ID, STAR_CARDS_REPLAY_INTERACTION_ID, STAR_CARDS_TUTORIAL_STARTED_FLAG, STAR_CARDS_QUEST_ID, STAR_CARDS_OBJECTIVE_ID, STAR_CARDS_INTRO_DIALOGUE_ID, STAR_CARDS_INTRO_PLAYED_FLAG, shouldStartStarCardsTutorial, completeStarCardsQuestMatch, getStarCardsPostMatchDialogueId, getStarCardsInteractionPlan } from "./star-cards-quest-flow.ts";
import { getStarCardsMatchWinner, type StarCardsMatchResult } from "./star-cards-game.ts";
import { StarCardsGame } from "./star-cards-game.tsx";
import {
  isDebugDeathCommand,
  isDebugGameCommand,
  parseDebugGameCommand,
} from "./debug-game-command";
import {
  CAMP_POWER_CAPACITY,
  CAMP_POWER_DAILY_CONSUMPTION_QUEST_ID,
  CAMP_POWER_REFILL_AMOUNT,
  CAMP_POWER_REFILL_ITEM_ID,
  CAMP_POWER_REFILL_ITEM_QUANTITY,
  CAMP_POWER_RESONATOR_INTERACTION_ID,
  activateCampPowerDailyConsumptionAfterQuest,
  advanceCampPowerToGameMinutes,
  canRefillCampPower,
  createInitialCampPowerState,
  loadCampPowerState,
  refillCampPower,
  saveCampPowerState,
  type CampPowerState,
} from "./camp-power-manager";
import {
  createInitialStoryProgress,
  loadStoryProgress,
  saveStoryProgress,
  type StoryProgress,
} from "./story-progress";
import { SurvivalTickAccumulator } from "./survival-tick";
import { allowsFullRecoveryForQuest } from "./quest-item-use";
import {
  advanceSurvivalByGameMinutes,
  applySurvivalEffects,
  createInitialSurvivalState,
  createInteractionUsageState,
  ensureInteractionUsageCycle,
  formatElapsedGameHours,
  getElapsedClockHandMotion,
  getCharacterStatuses,
  getGameClock,
  getInteractionCompletionElapsedMinutes,
  getInteractionCycle,
  getSurvivalDisplayValue,
  getSurvivalDeathWarning,
  getTimePassTransitionHoldMs,
  getUnmetSurvivalRequirements,
  getSurvivalSpeedMultiplier,
  hasConfiguredSurvivalEffects,
  isInteractionLocked,
  loadInteractionUsageState,
  loadSurvivalState,
  recordInteractionUse,
  saveInteractionUsageState,
  saveSurvivalState,
  shouldShowLockedInteractionHint,
  prepareDebugNaturalDeathFinalMoment,
  type InteractionUsageState,
  type InteractionTimeEffects,
  type SurvivalEffects,
  type SurvivalGameState,
  type SurvivalRequirements,
  type UnmetSurvivalRequirement,
} from "./survival-manager";
import {
  createWorldItemSpawnMotion,
  getWorldItemThrowDistanceBoost,
  getWorldItemSpawnPose,
  type WorldItemSpawnMotion,
} from "./world-item-spawn-motion";
import {
  buildMiniMapGeometry,
  buildMiniMapInteractionMarkers,
} from "./minimap-geometry";
import {
  createInitialItemPointProgress,
  isItemPointAvailable,
  loadItemPointProgress,
  normalizeSceneItemPoints,
  recordItemPointCollected,
  saveItemPointProgress,
  type ItemPointProgress,
  type SceneItemPoint,
} from "./item-point-manager";
import { DialogueManager } from "./dialogue-manager";
import { createDialogueCameraTarget, createDialogueCameraZoom, getCameraCoordinate, getZoomedCameraCoordinate } from "./dialogue-camera-zoom";
import { createDialoguePlayer, type DialoguePlayback as SharedDialoguePlayback, type DialogueChoiceView, type DialogueView, type DialogueTyping } from "./dialogue-player";
import { DialoguePlayerView } from "./dialogue-player-view";
import { StoryEventManager } from "./story-event-manager";
import { MainObjectiveMarker } from "./main-objective-marker";
import {
  enqueuePlayerInfoFloat as appendPlayerInfoFloat,
  getPlayerInfoFloatTotalMs,
  getPlayerInfoFloatToneColor,
  getPlayerInfoFloatVisuals,
  prunePlayerInfoFloats,
  type PlayerInfoFloatEntry,
  type PlayerInfoFloatSegment,
} from "./player-info-float";
import {
  buildSurvivalRequirementFloatRows,
  INTERACTION_REQUIREMENT_FLOAT_MOTION,
  shouldShowSurvivalRequirementFloats,
} from "./interaction-survival-feedback";
import {
  PLAYER_VISUAL_PROJECT_CONFIG,
  type PlayerShadowTuning,
  type PlayerShadowTuningValue,
  type PlayerVisualProjectConfig,
} from "./player-visual-config";
import {
  NPC_WALK_ANIMATION_RATE_RANGE,
  NPC_WALK_MOVE_RATE_RANGE,
  NPC_WALK_TUNING_STEP,
  getNpcWalkTuning,
  type NpcWalkTuning,
} from "./npc-walk-config";
import {
  type BootShadowAnchor,
} from "./boot-shadow-tracking";
import {
  ChapterFlowManager,
  type ChapterFlowAction,
} from "./chapter-flow-manager";
import {
  CHAPTER_3_START_FLOW,
  STORY_CHAPTERS,
  STORY_DIALOGUES,
  STORY_EVENT_FLOWS,
} from "./story-content";
import {
  CHAPTER04_ENTRY_SAVE_CHECKPOINT_ID,
  createStorySubtitleFlow,
  findStorySubtitleEventById,
  findStorySubtitleEvents,
  getChapterOpenScriptId,
  getStorySubtitleCompletedCount,
  type StorySubtitleEventDefinition,
} from "./story-subtitle-flow";
import { getChapterStartElapsedMinutes } from "./chapter-start-time";
import {
  CHAPTER04_ID,
  CHAPTER04_NAME,
  CHAPTER04_NUMBER,
  CHAPTER04_START_LOCATION,
  createChapter04EntryStoryProgress,
} from "./chapter04-transition";
import { QUEST_STAGE_EVENT_FLOWS, QUEST_OBJECTIVE_COMPLETION_RULES } from "./chapter04-quest-flow";
import { createScene6InvestigationStory } from "./scene6-investigation-story";
import {
  QuestRuntimeManager,
  getQuestObjectiveRequiredAmount,
  loadQuestSaveData,
  saveQuestSaveData,
  type QuestDocument,
  type QuestObjectiveDefinition,
  type QuestRuntimeEntry,
} from "./quest-runtime-manager";
import { recordWeldingToolHintInteractionFailure } from "./welding-objective-hint";
import { resolveRuntimePublicAssetUrl } from "./public-asset-url";
import { craftInventoryRecipe } from "./crafting-recipes";
import {
  buildQuestDebugScenarioPlan,
  isQuestDebugCommand,
  parseQuestDebugCommand,
  prepareQuestDebugItemAllInventory,
  validateQuestDebugConfiguration,
} from "./quest-debug-scenario";
import { createQuestSkipKeyController } from "./quest-debug-hotkey";
import { createChapter03OpeningPosture } from "./chapter03-opening";
import { convertPlacedItems, createWorld3dFire, followNpcsIn3d, getWorld3d, loadWorld3d, placeSceneIn3d, registerWorld3d, requestStartIn3d, WORLD3D_CHARACTER_HEIGHT, WORLD3D_STRIDE_SCALE, type World3d, type World3dFrame, type World3dInput, type World3dStory } from "./world3d";
import { LoadingHint } from "./loading-hint";
import WORLD3D_FRAMES from "./world3d-frames.json";
import { CHAPTER02_END_SUBTITLE_EVENT_ID, CHAPTER02_ENDING_BLACKOUT, CHAPTER02_ENDING_DIALOGUE_ID, requestChapterAutoStart, requestSavedGameResume } from "./chapter02-ending";
import {
  SAVE_DATA_FORMAT,
  SAVE_DATA_MANUAL_SLOT_COUNT,
  SAVE_DATA_SCHEMA_VERSION,
  applySaveDataToRuntimeStorage,
  deleteSaveDataSlot,
  normalizeEchoesSaveData,
  getManualSaveSlotId,
  listSaveDataSlots,
  readSaveDataSlot,
  writeSaveDataSlot,
  type EchoesSaveData,
  type SaveDataBackend,
  type SaveDataSlotId,
  type SaveDataSlotSummary,
} from "./save-data";

const QUEST_DOCUMENT = questDocumentSource as QuestDocument;
const FIRST_MAIN_QUEST_ID = "QUEST_CH03_MAIN_001";
const STARSHIP_INTERACTION_MENU_INTERACTION_IDS = new Set([
  "scene3-interaction-029", // Initial crafting tutorial entrance.
  "scene3-interaction-031", // Subsequent entrance; availability stays quest-controlled.
]);
const QUEST_DEBUG_ITEM_SURVIVAL_EFFECTS = Object.fromEntries(
  ITEM_DEFINITIONS.map((item) => [item.id, item.survivalEffects]),
);

type Direction = "N" | "NE" | "E" | "SE" | "S" | "SW" | "W" | "NW";
type Point = { x: number; y: number };
type QuestHudObjectiveView = {
  id: string;
  label: string;
  current: number;
  required: number;
  completed: boolean;
  /** 失敗：核取框打叉、整項變灰 */
  failed: boolean;
  showProgress: boolean;
};
type QuestPromptInputMode = "keyboard-mouse" | "gamepad" | "mobile";
type QuestHudView = {
  id: string;
  stageId: string;
  title: string;
  categoryLabel: string;
  objectives: QuestHudObjectiveView[];
};

function renderQuestObjectiveLabel(
  label: string,
  inputMode: QuestPromptInputMode,
) {
  if (inputMode === "gamepad") {
    return <GamepadHint text={label.replaceAll("[TAB]", "[B]")} />;
  }
  if (!label.includes("[TAB]")) return label;

  return label.split(/(\[TAB\])/g).map((part, index) => {
    if (part !== "[TAB]") return part;
    if (inputMode === "keyboard-mouse") {
      return <span className="quest-input-key-prompt" key={index}>[TAB]</span>;
    }

    return (
      <span
        className="quest-input-backpack-prompt"
        role="img"
        aria-label="背包按鈕"
        key={index}
      >
        <span aria-hidden="true">[</span>
        <span className="inventory-trigger-icon" aria-hidden="true">
          <i className="inventory-trigger-handle" />
          <i className="inventory-trigger-body" />
          <i className="inventory-trigger-pocket" />
        </span>
        <span aria-hidden="true">]</span>
      </span>
    );
  });
}
type QuestHistoryView = {
  id: string;
  title: string;
};
const EMPTY_QUEST_TITLE = "這個階段沒有任務";
type QuestHudEventKind = "accepted" | "next" | "completed" | "failed";
type QuestHudEvent = {
  kind: QuestHudEventKind;
  questId: string;
  sequence: number;
};
type QuestObjectiveTween = {
  questId: string;
  objectiveId: string;
  sequence: number;
};

function getQuestObjectiveTweenKey(questId: string, objectiveId: string) {
  return `${questId}:${objectiveId}`;
}

/** OBJ 失敗動畫：打叉 → 整項變紅 → 變灰（與 globals.css 的 quest-objective-failure-* 同長） */
const QUEST_OBJECTIVE_FAILURE_TWEEN_MS = 1800;

function buildQuestHudView(
  questId: string,
  entry: QuestRuntimeEntry,
  includePendingQuest = false,
): QuestHudView | null {
  const quest = QUEST_DOCUMENT.quests.find((candidate) => candidate.id === questId);
  if (!quest) return null;
  const stage = quest.stages.find((candidate) => candidate.id === entry.currentStageId)
    ?? quest.stages[0];
  const now = Date.now();
  if (!includePendingQuest && entry.state === "active" && (entry.startPresentationAvailableAtEpochMs ?? 0) > now) return null;
  const stageActive = (entry.stageAvailableAtEpochMs ?? 0) <= now;
  const activeObjectives = stageActive
    ? (stage?.objectives ?? []).filter(
        objective => {
          const progress = entry.objectives[objective.id];
          return isQuestObjectiveVisible(progress, now);
        },
      )
    : [];
  return {
    id: quest.id,
    stageId: stage?.id ?? "",
    title: quest.name,
    categoryLabel: quest.type === "main" || quest.type === "longTermMain"
      ? "MAIN OBJECTIVE"
      : "QUEST OBJECTIVE",
    objectives: activeObjectives.map((objective) => ({
      id: objective.id,
      label: objective.displayText,
      current: entry.objectives[objective.id]?.currentAmount ?? 0,
      required: getQuestObjectiveRequiredAmount(objective),
      completed: isQuestObjectiveCheckmarkVisible(entry.objectives[objective.id], objective.completionPresentationDelaySeconds, now),
      failed: entry.objectives[objective.id]?.failed === true,
      showProgress: objective.showProgress === true,
    })),
  };
}
type TouchEffect = {
  point: Point;
  reachable: boolean;
  startedAt: number;
  denialAudioPlayed?: boolean;
};
type PolygonCollider = {
  kind: "polygon";
  label: string;
  points: Point[];
};
type CircleCollider = {
  kind: "circle";
  label: string;
  x: number;
  y: number;
  radius: number;
};
type SceneCollider = PolygonCollider | CircleCollider;
type InteractionPoint = Point & { facing?: Direction };
type SceneInteractable = {
  id: string;
  label: string;
  /** 舊格式：互動區內嵌 NPC（讀取時轉成場景 npcs 的 npc-<互動區ID>） */
  npc?: SceneNpc;
  /** 對話對象：引用場景 npcs 的 id；同一個角色可被多段對話共用 */
  npcId?: string;
  shape?: "polygon";
  points?: Point[];
  /** 3D 版：物件在畫面上的外框（點擊判定用）；有值時接觸判定也由 3D 場景回答 */
  body3d?: Point[];
  position?: Point;
  interactionPoints?: InteractionPoint[];
  interactionPoint?: InteractionPoint;
  interactionHintPoint?: Point;
  showOnMinimap?: boolean;
  pickRadius?: number;
  activationDistance?: number;
  action?: string;
  type?:
    | "dialogue"
    | "operation"
    | "gather"
    | "move"
    | "interaction"
    | "check"
    | "investigate"
    | "use"
    | "enter"
    | "leave"
    | "place"
    | "insert"
    | "deposit"
    | "pickup";
  verb?: string;
  survivalRequirements?: SurvivalRequirements;
  survivalEffects?: SurvivalEffects & InteractionTimeEffects;
  dailyInteractionLimit?: number | null;
  interactionLimitMode?: "once" | null;
  itemRewards?: InteractionItemReward[];
  itemReward?: InteractionItemReward;
  useRequirements?: InteractionUseRequirement[];
  allowAttemptWhenRequirementsUnmet?: boolean;
  completionTeleportPointId?: string;
  completionTeleportDelaySeconds?: number;
  completionIllustration?: InteractionIllustration;
  itemId?: string;
  quantity?: number;
  worldItemId?: string;
  worldItemKind?: "placed" | "dropped" | "itemPoint";
  itemPointId?: string;
  skipSuccessDialogue?: boolean;
  storyDialogueId?: string;
  dialogue?: InteractionDialogueScript;
  failureDialogue?: InteractionDialogueScript;
  survivalFailureDialogue?: InteractionDialogueScript;
  completionDialogue?: InteractionDialogueScript;
};
type PendingInteraction = {
  interactable: SceneInteractable;
  interactionPoint?: InteractionPoint;
  source: "gamepad" | "pointer" | "keyboard" | "mobile";
  repathAttempts?: number;
};
type PowerPuzzleSession = Pick<PendingInteraction, "interactable" | "source">;
type PendingItemUseConfirmation = {
  itemId: string;
  feedbackSlotIndex: number;
};
const WELDING_ROUTE_INTERACTION_ID = "scene3-interaction-024";
const FREQUENCY_CALIBRATION_INTERACTION_ID = "scene3-interaction-025";
const FREQUENCY_CALIBRATION_FOLLOWUP_DIALOGUE_ID = "chapter03-section-9";
const FREQUENCY_CALIBRATION_FOLLOWUP_DIALOGUE_DELAY_MS = 1000;
const WELDING_FAILURE_MATERIAL_ITEM_ID = "R0009";
const WELDING_FAILURE_MATERIAL_QUANTITY = 1;
const WELDING_FAILURE_DIALOGUE_ID = "chapter03-special-1";
const COMMUNICATION_ARRAY_INTERACTION_ID = "scene3-interaction-023";
const uiAssetUrl = (assetPath: string) => resolveRuntimePublicAssetUrl(
  `ui/${assetPath}`,
);
const COMMUNICATION_ARRAY_TARGET_ICON_SRC =
  uiAssetUrl("interactions/communication-array-tower-icon.png");
const QUEST_ITEM_SUBMISSION_COMPLETION_PREVIEW_MS = 800;
type ItemChangeVisualState = "available" | "missing" | "submitted" | "result";
type ItemChangeVisualEntry = {
  item?: ItemDefinition | null;
  label: string;
  quantity?: number;
  quantityLabel?: string;
  state: ItemChangeVisualState;
  imageSrc?: string;
};
type ItemChangeQuantityPlacement = "inside" | "outside";
type QuestItemSubmissionRequirement = {
  objectiveId: string;
  itemId: string;
  itemName: string;
  quantity: number;
  completed: boolean;
};
type QuestItemSubmissionPrompt = {
  interactable: SceneInteractable;
  source: PendingInteraction["source"];
  questId: string;
  stageId: string;
  objective: QuestObjectiveDefinition;
  itemId: string;
  itemName: string;
  quantity: number;
  requirements: QuestItemSubmissionRequirement[];
};

function ItemChangeVisualCard({
  entry,
  quantityPlacement,
}: {
  entry: ItemChangeVisualEntry;
  quantityPlacement: ItemChangeQuantityPlacement;
}) {
  const quantity = Math.max(1, Math.floor(Number(entry.quantity) || 1));
  const quantityLabel = entry.quantityLabel ?? `×${quantity}`;
  return (
    <div
      className={`item-change-visual-card is-${entry.state} has-${quantityPlacement}-quantity`}
      aria-label={`${entry.label} ${quantityLabel}${
        entry.state === "submitted"
          ? "，已投入"
          : entry.state === "missing"
            ? "，目前缺少"
            : ""
      }`}
    >
      <span className="item-change-visual-icon">
        {entry.imageSrc ? (
          // This is a compact, transparent game HUD asset rather than page content.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={entry.imageSrc} alt="" draggable={false} />
        ) : entry.item?.backpackCapacityKg ? (
          <BackpackContainer percent={0} />
        ) : (
          <span aria-hidden="true">{entry.item?.symbol ?? "◇"}</span>
        )}
        {entry.quantity && quantityPlacement === "inside" ? (
          <b className="item-change-visual-quantity">{quantityLabel}</b>
        ) : null}
        {entry.state === "submitted" ? (
          <i className="item-change-visual-check" aria-hidden="true">✓</i>
        ) : null}
      </span>
      {entry.quantity && quantityPlacement === "outside" ? (
        <b className="item-change-visual-quantity is-outside">{quantityLabel}</b>
      ) : null}
      <small>{entry.label}</small>
    </div>
  );
}

function ItemChangeVisualization({
  sources,
  targets,
  className = "",
  quantityPlacement = "inside",
}: {
  sources: ItemChangeVisualEntry[];
  targets: ItemChangeVisualEntry[];
  className?: string;
  quantityPlacement?: ItemChangeQuantityPlacement;
}) {
  return (
    <div
      className={`item-change-visualization${className ? ` ${className}` : ""}`}
      aria-label="物件變化預覽"
      aria-live="polite"
    >
      <div className="item-change-visual-group is-source">
        {sources.map((entry, index) => (
          <ItemChangeVisualCard
            key={`${entry.label}:${index}`}
            entry={entry}
            quantityPlacement={quantityPlacement}
          />
        ))}
      </div>
      <span className="item-change-visual-arrow" aria-hidden="true">
        <i />
      </span>
      <div className="item-change-visual-group is-target">
        {targets.map((entry, index) => (
          <ItemChangeVisualCard
            key={`${entry.label}:${index}`}
            entry={entry}
            quantityPlacement={quantityPlacement}
          />
        ))}
      </div>
    </div>
  );
}
type DialoguePlayback = SharedDialoguePlayback<SceneInteractable>;
type InventoryDragState = {
  itemId: string;
  pointerId: number;
  pointerType: string;
  x: number;
  y: number;
};
type PendingInventoryDrag = {
  itemId: string;
  pointerId: number;
  pointerType: string;
  startX: number;
  startY: number;
  active: boolean;
  timerId: number | null;
};
type InventoryContextMenu =
  | { kind: "inventory"; x: number; y: number; databaseIndex: number }
  | { kind: "hotbar"; x: number; y: number; slotIndex: number };
type MovementGuide = {
  id: string;
  label: string;
  points: Point[];
  width?: number;
  bidirectional?: boolean;
};

type StoryTriggerZone = {
  id: string;
  label: string;
  points: Point[];
  once?: boolean;
  dialogueId: string;
  triggerDelaySeconds?: number;
  /** 演出時間軸（鏡頭、NPC、畫面、對話等步驟）；有步驟時取代 dialogueId，格式見 app/cutscene.ts */
  cutscene?: unknown;
  startQuestIds?: string[];
  activateObjectiveIds?: string[];
  survivalRequirements?: SurvivalRequirements;
  survivalEffects?: SurvivalEffects & InteractionTimeEffects;
  dailyInteractionLimit?: number | null;
  interactionLimitMode?: "once" | null;
  itemRewards?: InteractionItemReward[];
  itemReward?: InteractionItemReward;
  useRequirements?: InteractionUseRequirement[];
};

type SceneTeleportPoint = Point & {
  id: string;
  label: string;
  facing: Direction;
  blackoutEnabled: boolean;
  blackoutFadeSeconds: number;
  blackoutHoldSeconds: number;
};

type SceneFile = {
  sceneId: string;
  image: { file: string; width: number; height: number };
  /** 場景背景效果（例如船艙外的星空），畫在底圖下方；目前手動寫在場景 JSON */
  backdrop?: SceneBackdropConfig;
  /** 船身流動光痕的流動帶（後層畫在底圖下、前層畫在前景圖層上）；目前手動寫在場景 JSON */
  hullStreams?: HullStreamLane[];
  /** 前景圖層（MapEditor「前景圖片」）：畫在角色上方，例如牆面；座標與縮放以場景像素計 */
  foregroundLayers?: Array<{
    id?: string;
    label?: string;
    file: string;
    x?: number;
    y?: number;
    scale?: number;
    opacity?: number;
    visible?: boolean;
  }>;
  world: { width: number; height: number };
  worldLayout?: { x: number; y: number; layer?: number };
  playerSpawn: Point & { facing: string };
  navMesh?: Array<{ id: string; label: string; points: Point[] }>;
  collisions?: Array<{
    id: string;
    label: string;
    shape: "polygon" | "rectangle" | "circle";
    points?: Point[];
    center?: Point;
    radius?: number;
  }>;
  interactables?: SceneInteractable[];
  /** 場景中的獨立 NPC（角色、腳底位置、面向、大小、出場條件）；格式見 docs/scene-format.md */
  npcs?: unknown[];
  /** NPC 腳底阻擋圈半徑（所有 NPC 共用；沒寫用預設值，0＝不阻擋）。阻擋圈跟著 NPC 目前站的位置，NPC 離開就消失 */
  npcBlockerRadius?: number;
  /** 牆面遮擋片段（MapEditor「遮擋片段」）：前景圖切出的一段牆＋牆腳線；格式見 docs/scene-format.md */
  occluders?: unknown[];
  movementGuides?: MovementGuide[];
  storyTriggers?: StoryTriggerZone[];
  itemPoints?: SceneItemPoint[];
  teleportPoints?: Array<
    Point & {
      id: string;
      label: string;
      facing: string;
      blackoutEnabled?: boolean;
      blackoutFadeSeconds?: number;
      blackoutHoldSeconds?: number;
    }
  >;
  entryPoints?: Array<Point & { id: string; label: string; facing: string }>;
  connections?: Array<{
    id: string;
    label: string;
    type: "exit";
    area: Point[];
    targetSceneId: string;
    targetEntryPointId: string;
    /** 3D 版：手動出口在畫面上的外框 */
    body3d?: Point[];
    triggerMode?: "auto" | "manual" | "choice";
    transitionMode?: "seamless" | "blackout";
    transferMode?: "teleport" | "pathfind";
    cameraFocus?: "player" | "sceneRoot";
    interactionHintPoint?: Point;
    dialogue?: InteractionDialogueScript;
    failureDialogue?: InteractionDialogueScript;
    survivalFailureDialogue?: InteractionDialogueScript;
    completionDialogue?: InteractionDialogueScript;
    skipSuccessDialogue?: boolean;
    survivalRequirements?: SurvivalRequirements;
    useRequirements?: InteractionUseRequirement[];
  }>;
};

type SceneConnection = NonNullable<SceneFile["connections"]>[number];

const SCENE_REGISTRY = new Map<string, SceneFile>(
  [mapTest01Scene, mapTest02Scene, mapScene06BScene, mapTest09Scene, shipInteriorScene].map((scene) => {
    const typedScene = (scene.sceneId === "ship_interior"
      ? { ...scene, worldLayout: { x: 0, y: 0, layer: -2 } }
      : scene) as SceneFile;
    return [typedScene.sceneId, typedScene];
  }),
);
/**
 * 單場景預覽：網址加上 ?scene=<sceneId>（例如 ?scene=ship_interior&noSave）時，
 * 只載入該場景（不拼接同層的其他地圖），直接在它的出生點開始，不跑章節劇情。
 */
/** 星際牌關閉後，等畫面切回船艙再播放結果對話的時間 */
const STAR_CARDS_POST_MATCH_DIALOGUE_DELAY_MS = 450;

/** 除錯：?starCardsSuddenDeath=1 直接開一局星際牌，第 1 局即為驟死賽（只在 localhost） */
const STAR_CARDS_DEBUG_SUDDEN_DEATH = typeof window !== "undefined" &&
  (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1") &&
  new URLSearchParams(window.location.search).get("starCardsSuddenDeath") === "1";

const PREVIEW_SCENE_ID = (() => {
  if (typeof window === "undefined") return null;
  const sceneId = new URLSearchParams(window.location.search).get("scene");
  return sceneId && SCENE_REGISTRY.has(sceneId) ? sceneId : null;
})();
if (PREVIEW_SCENE_ID) {
  for (const sceneId of [...SCENE_REGISTRY.keys()]) {
    if (sceneId !== PREVIEW_SCENE_ID) SCENE_REGISTRY.delete(sceneId);
  }
}

// Keep only decoded scene background images warm.  NavMesh, collision and
// minimap data remain scene-local and are still activated only on transfer.
const SCENE_IMAGE_CACHE = new Map<string, HTMLImageElement>();

function getSceneImageSource(scene: SceneFile) {
  return `./maps/${scene.image.file}`;
}

// 前景圖層圖片快取（以檔名為鍵，第一次用到時載入）
const SCENE_FOREGROUND_IMAGE_CACHE = new Map<string, HTMLImageElement>();
// 每個場景的遮擋片段（依所屬前景圖層分組）
const SCENE_OCCLUDER_CACHE = new WeakMap<SceneFile, SceneOccluder[]>();
function getSceneOccluders(scene: SceneFile) {
  let occluders = SCENE_OCCLUDER_CACHE.get(scene);
  if (!occluders) {
    const layerIds = new Set((scene.foregroundLayers ?? []).flatMap(layer => layer.id ? [layer.id] : []));
    occluders = normalizeSceneOccluders(scene.occluders, layerIds);
    SCENE_OCCLUDER_CACHE.set(scene, occluders);
  }
  return occluders;
}

function getSceneForegroundImage(file: string) {
  if (typeof Image === "undefined") return null;
  let image = SCENE_FOREGROUND_IMAGE_CACHE.get(file);
  if (!image) {
    image = new Image();
    image.decoding = "async";
    image.src = `./maps/${file}`;
    SCENE_FOREGROUND_IMAGE_CACHE.set(file, image);
  }
  return image;
}

function preloadSceneImage(scene: SceneFile) {
  if (typeof Image === "undefined" || SCENE_IMAGE_CACHE.has(scene.sceneId)) {
    return;
  }

  const image = new Image();
  image.decoding = "async";
  image.addEventListener(
    "error",
    () => {
      if (SCENE_IMAGE_CACHE.get(scene.sceneId) === image) {
        SCENE_IMAGE_CACHE.delete(scene.sceneId);
      }
    },
    { once: true },
  );
  image.src = getSceneImageSource(scene);
  SCENE_IMAGE_CACHE.set(scene.sceneId, image);

  // decode() asks the browser to finish image decoding before a later scene
  // transfer needs to draw it. Loading errors stay non-fatal and are evicted
  // so a later scene render can retry.
  void image.decode().catch(() => undefined);
}

function preloadAdjacentSceneImages(scene: SceneFile) {
  const adjacentSceneIds = new Set(
    (scene.connections ?? []).map((connection) => connection.targetSceneId),
  );
  adjacentSceneIds.forEach((sceneId) => {
    const adjacentScene = SCENE_REGISTRY.get(sceneId);
    if (adjacentScene) preloadSceneImage(adjacentScene);
  });
}

function getSceneWorldLayout(scene: SceneFile) {
  return scene.worldLayout ?? { x: 0, y: 0, layer: 0 };
}

/** 同一層、與目前場景距離在此範圍內的場景圖保留（串流時鏡頭可能看到相鄰區域） */
const SCENE_IMAGE_KEEP_MARGIN = 1400;

/**
 * 釋放遠離目前場景的場景背景圖。保留：目前場景、有連線的相鄰場景、
 * 額外指定的場景（例如轉場中的來源場景），以及同一層且在 SCENE_IMAGE_KEEP_MARGIN 內的場景。
 */
function releaseDistantSceneImages(activeScene: SceneFile, keepSceneIds: readonly string[] = []) {
  const keep = new Set([
    activeScene.sceneId,
    ...keepSceneIds,
    ...(activeScene.connections ?? []).map((connection) => connection.targetSceneId),
  ]);
  const active = getSceneWorldLayout(activeScene);
  for (const sceneId of [...SCENE_IMAGE_CACHE.keys()]) {
    if (keep.has(sceneId)) continue;
    const scene = SCENE_REGISTRY.get(sceneId);
    if (scene) {
      const layout = getSceneWorldLayout(scene);
      const near = (layout.layer ?? 0) === (active.layer ?? 0) &&
        layout.x < active.x + activeScene.world.width + SCENE_IMAGE_KEEP_MARGIN &&
        layout.x + scene.world.width > active.x - SCENE_IMAGE_KEEP_MARGIN &&
        layout.y < active.y + activeScene.world.height + SCENE_IMAGE_KEEP_MARGIN &&
        layout.y + scene.world.height > active.y - SCENE_IMAGE_KEEP_MARGIN;
      if (near) continue;
    }
    const image = SCENE_IMAGE_CACHE.get(sceneId);
    SCENE_IMAGE_CACHE.delete(sceneId);
    image?.removeAttribute("src");
  }
}

function toStreamedWorldPoint(scene: SceneFile, point: Point): Point {
  const layout = getSceneWorldLayout(scene);
  return { x: layout.x + point.x, y: layout.y + point.y };
}

const DEFAULT_SCENE_ID = (mapTest01Scene as SceneFile).sceneId;
let SCENE_DATA = mapTest01Scene as SceneFile;
let WORLD = SCENE_DATA.world;
let MAP_SOURCE = getSceneImageSource(SCENE_DATA);
let SPAWN: Point = {
  x: SCENE_DATA.playerSpawn.x,
  y: SCENE_DATA.playerSpawn.y,
};
let SCENE_START_FACING = (
  ["N", "NE", "E", "SE", "S", "SW", "W", "NW"].includes(
    SCENE_DATA.playerSpawn.facing,
  )
    ? SCENE_DATA.playerSpawn.facing
    : "S"
) as Direction;
let SCENE_TELEPORT_POINTS: SceneTeleportPoint[] = (
  SCENE_DATA.teleportPoints ?? []
).flatMap((point) => {
  const id = typeof point.id === "string" ? point.id.trim() : "";
  if (!id || !Number.isFinite(point.x) || !Number.isFinite(point.y)) return [];
  const facing = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"].includes(point.facing)
    ? point.facing as Direction
    : "S";
  return [{
    ...point,
    id,
    facing,
    blackoutEnabled: point.blackoutEnabled === true,
    blackoutFadeSeconds: Math.max(0, Number(point.blackoutFadeSeconds ?? 0)),
    blackoutHoldSeconds: Math.max(0, Number(point.blackoutHoldSeconds ?? 0)),
  }];
});

// The map has one main plateau and two lower approach roads. The three
// polygons overlap only at the illustrated stairs, so their union is the
// complete walkable NavMesh.
const DEFAULT_NAV_REGIONS: Point[][] = [
  [
    { x: 600, y: 278 },
    { x: 700, y: 276 },
    { x: 725, y: 326 },
    { x: 734, y: 389 },
    { x: 782, y: 430 },
    { x: 849, y: 452 },
    { x: 905, y: 476 },
    { x: 953, y: 458 },
    { x: 971, y: 411 },
    { x: 946, y: 381 },
    { x: 966, y: 344 },
    { x: 1011, y: 351 },
    { x: 1018, y: 313 },
    { x: 1119, y: 289 },
    { x: 1170, y: 299 },
    { x: 1213, y: 347 },
    { x: 1223, y: 405 },
    { x: 1215, y: 500 },
    { x: 1193, y: 561 },
    { x: 1171, y: 608 },
    { x: 1224, y: 657 },
    { x: 1230, y: 712 },
    { x: 1204, y: 741 },
    { x: 1152, y: 746 },
    { x: 1112, y: 783 },
    { x: 1089, y: 831 },
    { x: 1023, y: 844 },
    { x: 1000, y: 893 },
    { x: 963, y: 918 },
    { x: 968, y: 958 },
    { x: 918, y: 993 },
    { x: 858, y: 986 },
    { x: 821, y: 1030 },
    { x: 761, y: 1037 },
    { x: 704, y: 1002 },
    { x: 677, y: 963 },
    { x: 596, y: 946 },
    { x: 556, y: 926 },
    { x: 507, y: 960 },
    { x: 441, y: 962 },
    { x: 389, y: 939 },
    { x: 342, y: 931 },
    { x: 301, y: 912 },
    { x: 260, y: 884 },
    { x: 214, y: 859 },
    { x: 166, y: 844 },
    { x: 124, y: 815 },
    { x: 90, y: 764 },
    { x: 53, y: 728 },
    { x: 27, y: 691 },
    { x: 30, y: 636 },
    { x: 59, y: 602 },
    { x: 101, y: 583 },
    { x: 132, y: 544 },
    { x: 172, y: 513 },
    { x: 211, y: 483 },
    { x: 257, y: 462 },
    { x: 302, y: 452 },
    { x: 349, y: 458 },
    { x: 380, y: 439 },
    { x: 414, y: 420 },
    { x: 449, y: 403 },
    { x: 453, y: 367 },
    { x: 442, y: 332 },
    { x: 467, y: 303 },
    { x: 509, y: 275 },
    { x: 551, y: 274 },
  ],
  [
    { x: 274, y: 956 },
    { x: 315, y: 914 },
    { x: 373, y: 939 },
    { x: 426, y: 974 },
    { x: 455, y: 1014 },
    { x: 430, y: 1050 },
    { x: 381, y: 1054 },
    { x: 348, y: 1087 },
    { x: 314, y: 1149 },
    { x: 264, y: 1196 },
    { x: 211, y: 1249 },
    { x: 0, y: 1249 },
    { x: 0, y: 1189 },
    { x: 38, y: 1138 },
    { x: 83, y: 1100 },
    { x: 119, y: 1060 },
    { x: 165, y: 1032 },
    { x: 222, y: 1000 },
  ],
  [
    { x: 756, y: 971 },
    { x: 813, y: 994 },
    { x: 858, y: 1019 },
    { x: 892, y: 1052 },
    { x: 943, y: 1087 },
    { x: 983, y: 1126 },
    { x: 1002, y: 1174 },
    { x: 1004, y: 1249 },
    { x: 739, y: 1249 },
    { x: 725, y: 1189 },
    { x: 738, y: 1135 },
    { x: 766, y: 1084 },
    { x: 788, y: 1044 },
  ],
];

const DEFAULT_SCENE_COLLIDERS: SceneCollider[] = [
  {
    kind: "polygon",
    label: "Tree roots",
    points: [
      { x: 250, y: 446 },
      { x: 313, y: 427 },
      { x: 371, y: 451 },
      { x: 407, y: 493 },
      { x: 419, y: 545 },
      { x: 385, y: 586 },
      { x: 319, y: 594 },
      { x: 267, y: 567 },
      { x: 246, y: 516 },
    ],
  },
  {
    kind: "polygon",
    label: "Crystal field",
    points: [
      { x: 429, y: 348 },
      { x: 460, y: 303 },
      { x: 517, y: 282 },
      { x: 568, y: 300 },
      { x: 600, y: 345 },
      { x: 601, y: 392 },
      { x: 567, y: 430 },
      { x: 501, y: 439 },
      { x: 451, y: 411 },
    ],
  },
  {
    kind: "polygon",
    label: "Aircraft shell",
    points: [
      { x: 710, y: 271 },
      { x: 755, y: 224 },
      { x: 829, y: 180 },
      { x: 980, y: 92 },
      { x: 1090, y: 53 },
      { x: 1150, y: 73 },
      { x: 1190, y: 125 },
      { x: 1181, y: 207 },
      { x: 1120, y: 281 },
      { x: 1104, y: 339 },
      { x: 1037, y: 326 },
      { x: 999, y: 375 },
      { x: 957, y: 414 },
      { x: 909, y: 407 },
      { x: 879, y: 378 },
      { x: 829, y: 365 },
      { x: 805, y: 341 },
      { x: 765, y: 342 },
      { x: 731, y: 319 },
    ],
  },
  {
    kind: "polygon",
    label: "Aircraft doorway",
    points: [
      { x: 728, y: 389 },
      { x: 812, y: 431 },
      { x: 806, y: 442 },
      { x: 723, y: 400 },
    ],
  },
  {
    kind: "circle",
    label: "Aircraft barrel",
    x: 696,
    y: 337,
    radius: 22,
  },
  {
    kind: "polygon",
    label: "Camp cargo",
    points: [
      { x: 633, y: 437 },
      { x: 708, y: 426 },
      { x: 729, y: 486 },
      { x: 771, y: 509 },
      { x: 774, y: 558 },
      { x: 724, y: 574 },
      { x: 687, y: 535 },
      { x: 636, y: 529 },
      { x: 615, y: 479 },
    ],
  },
  {
    kind: "circle",
    label: "Campfire",
    x: 816,
    y: 575,
    radius: 38,
  },
  {
    kind: "polygon",
    label: "Upper cargo A",
    points: [
      { x: 989, y: 291 },
      { x: 1037, y: 270 },
      { x: 1081, y: 304 },
      { x: 1074, y: 374 },
      { x: 1019, y: 393 },
      { x: 982, y: 355 },
    ],
  },
  {
    kind: "polygon",
    label: "Upper cargo B",
    points: [
      { x: 1084, y: 238 },
      { x: 1126, y: 220 },
      { x: 1166, y: 244 },
      { x: 1163, y: 304 },
      { x: 1113, y: 323 },
      { x: 1081, y: 292 },
    ],
  },
  {
    kind: "polygon",
    label: "Research station",
    points: [
      { x: 1005, y: 440 },
      { x: 1082, y: 424 },
      { x: 1128, y: 463 },
      { x: 1121, y: 548 },
      { x: 1061, y: 579 },
      { x: 1033, y: 626 },
      { x: 976, y: 642 },
      { x: 946, y: 606 },
      { x: 970, y: 560 },
      { x: 983, y: 478 },
    ],
  },
  {
    kind: "polygon",
    label: "Loose cargo",
    points: [
      { x: 1086, y: 636 },
      { x: 1121, y: 619 },
      { x: 1161, y: 645 },
      { x: 1157, y: 697 },
      { x: 1113, y: 715 },
      { x: 1076, y: 688 },
    ],
  },
  {
    kind: "polygon",
    label: "Supply chest",
    points: [
      { x: 1007, y: 719 },
      { x: 1063, y: 705 },
      { x: 1096, y: 731 },
      { x: 1087, y: 772 },
      { x: 1025, y: 786 },
      { x: 994, y: 756 },
    ],
  },
  {
    kind: "polygon",
    label: "Ruined wall",
    points: [
      { x: 768, y: 751 },
      { x: 894, y: 721 },
      { x: 959, y: 767 },
      { x: 943, y: 842 },
      { x: 833, y: 886 },
      { x: 758, y: 847 },
      { x: 741, y: 793 },
    ],
  },
  {
    kind: "polygon",
    label: "South railing",
    points: [
      { x: 548, y: 910 },
      { x: 586, y: 931 },
      { x: 636, y: 944 },
      { x: 682, y: 977 },
      { x: 733, y: 994 },
      { x: 763, y: 1018 },
      { x: 751, y: 1041 },
      { x: 718, y: 1023 },
      { x: 670, y: 1007 },
      { x: 626, y: 976 },
      { x: 576, y: 962 },
      { x: 538, y: 937 },
    ],
  },
];

let NAV_REGIONS =
  SCENE_DATA.navMesh?.map((region) => region.points) ?? DEFAULT_NAV_REGIONS;
let SCENE_COLLIDERS =
  SCENE_DATA.collisions?.map((collision): SceneCollider => {
    if (collision.shape === "circle") {
      return {
        kind: "circle",
        label: collision.label,
        x: collision.center?.x ?? 0,
        y: collision.center?.y ?? 0,
        radius: collision.radius ?? 0,
      };
    }

    return {
      kind: "polygon",
      label: collision.label,
      points: collision.points ?? [],
    };
  }) ?? DEFAULT_SCENE_COLLIDERS;
/** 地圖本身的碰撞；SCENE_COLLIDERS＝地圖碰撞＋各來源的動態阻擋（例：船艙起火後的阻擋圈、NPC 腳底阻擋圈） */
let STATIC_SCENE_COLLIDERS = SCENE_COLLIDERS;
const DYNAMIC_SCENE_COLLIDER_SOURCES = new Map<string, SceneCollider[]>();
function setDynamicSceneColliders(source: string, dynamic: SceneCollider[]) {
  if (dynamic.length) DYNAMIC_SCENE_COLLIDER_SOURCES.set(source, dynamic);
  else DYNAMIC_SCENE_COLLIDER_SOURCES.delete(source);
  const all = [...DYNAMIC_SCENE_COLLIDER_SOURCES.values()].flat();
  SCENE_COLLIDERS = all.length ? [...STATIC_SCENE_COLLIDERS, ...all] : STATIC_SCENE_COLLIDERS;
}
let MINI_MAP_GEOMETRY = buildMiniMapGeometry(
  WORLD,
  NAV_REGIONS,
  SCENE_COLLIDERS,
  192,
);
const MINI_MAP_GEOMETRY_CACHE = new Map<string, typeof MINI_MAP_GEOMETRY>([
  [SCENE_DATA.sceneId, MINI_MAP_GEOMETRY],
]);
let WORLD_ITEM_INTERACTABLES: SceneInteractable[] = WORLD_ITEM_PLACEMENTS
  .filter((placement) => placement.sceneId === SCENE_DATA.sceneId)
  .flatMap((placement) => {
    const item = ITEM_BY_ID.get(placement.itemId);
    if (!item) return [];
    return [
      {
        id: `world-item:${placement.id}`,
        label: item.name,
        position: placement.position,
        interactionPoint: placement.interactionPoint,
        pickRadius: placement.pickRadius,
        activationDistance: placement.activationDistance,
        type: "pickup",
        verb: "拾取",
        itemId: item.id,
        quantity: placement.quantity,
        worldItemId: placement.id,
        worldItemKind: "placed",
      },
    ];
  });
function getManualConnectionInteractables(scene: SceneFile): SceneInteractable[] {
  return (scene.connections ?? []).filter(c => c.triggerMode === "manual" && c.area.length >= 3).map(c => ({
    ...c, id: `exit:${c.id}`, shape: "polygon", points: c.area,
    type: "dialogue", verb: "前往", activationDistance: 52,
    interactionHintPoint: c.interactionHintPoint ?? {
      x: c.area.reduce((sum, p) => sum + p.x, 0) / c.area.length,
      y: c.area.reduce((sum, p) => sum + p.y, 0) / c.area.length,
    },
  }));
}
let STATIC_SCENE_INTERACTABLES = [
  ...(SCENE_DATA.interactables ?? []),
  ...getManualConnectionInteractables(SCENE_DATA),
  ...WORLD_ITEM_INTERACTABLES,
];
let SCENE_MOVEMENT_GUIDES = SCENE_DATA.movementGuides ?? [];
let SCENE_STORY_TRIGGERS = SCENE_DATA.storyTriggers ?? [];
let SCENE_ITEM_POINTS = normalizeSceneItemPoints(
  SCENE_DATA.itemPoints,
  resolveItemId,
  SCENE_DATA.sceneId,
);
let ITEM_POINT_RUNTIME_POSITIONS = new Map(
  SCENE_ITEM_POINTS.map((itemPoint) => [
    itemPoint.id,
    findNearestSafeItemPointPosition(itemPoint),
  ]),
);

function activateSceneRuntime(scene: SceneFile) {
  SCENE_DATA = scene;
  WORLD = scene.world;
  MAP_SOURCE = getSceneImageSource(scene);
  SPAWN = { x: scene.playerSpawn.x, y: scene.playerSpawn.y };
  SCENE_START_FACING = (
    ["N", "NE", "E", "SE", "S", "SW", "W", "NW"].includes(
      scene.playerSpawn.facing,
    )
      ? scene.playerSpawn.facing
      : "S"
  ) as Direction;
  SCENE_TELEPORT_POINTS = (scene.teleportPoints ?? []).flatMap((point) => {
    const id = typeof point.id === "string" ? point.id.trim() : "";
    if (!id || !Number.isFinite(point.x) || !Number.isFinite(point.y)) return [];
    const facing = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"].includes(
      point.facing,
    )
      ? (point.facing as Direction)
      : "S";
    return [{
      ...point,
      id,
      facing,
      blackoutEnabled: point.blackoutEnabled === true,
      blackoutFadeSeconds: Math.max(0, Number(point.blackoutFadeSeconds ?? 0)),
      blackoutHoldSeconds: Math.max(0, Number(point.blackoutHoldSeconds ?? 0)),
    }];
  });
  NAV_REGIONS = scene.navMesh?.map((region) => region.points) ?? DEFAULT_NAV_REGIONS;
  SCENE_COLLIDERS =
    scene.collisions?.map((collision): SceneCollider => {
      if (collision.shape === "circle") {
        return {
          kind: "circle",
          label: collision.label,
          x: collision.center?.x ?? 0,
          y: collision.center?.y ?? 0,
          radius: collision.radius ?? 0,
        };
      }
      return {
        kind: "polygon",
        label: collision.label,
        points: collision.points ?? [],
      };
    }) ?? DEFAULT_SCENE_COLLIDERS;
  STATIC_SCENE_COLLIDERS = SCENE_COLLIDERS;
  // 換地圖：動態阻擋全部清掉，各來源偵測到地圖碰撞換了會自己重新加
  DYNAMIC_SCENE_COLLIDER_SOURCES.clear();
  const cachedMiniMapGeometry = MINI_MAP_GEOMETRY_CACHE.get(scene.sceneId);
  MINI_MAP_GEOMETRY =
    cachedMiniMapGeometry ??
    buildMiniMapGeometry(WORLD, NAV_REGIONS, SCENE_COLLIDERS, 192, getWorld3d(scene.sceneId)?.groundMask);
  if (!cachedMiniMapGeometry) {
    MINI_MAP_GEOMETRY_CACHE.set(scene.sceneId, MINI_MAP_GEOMETRY);
  }
  WORLD_ITEM_INTERACTABLES = WORLD_ITEM_PLACEMENTS
    .filter((placement) => placement.sceneId === scene.sceneId)
    .flatMap((placement) => {
      const item = ITEM_BY_ID.get(placement.itemId);
      if (!item) return [];
      return [{
        id: `world-item:${placement.id}`,
        label: item.name,
        position: placement.position,
        interactionPoint: placement.interactionPoint,
        pickRadius: placement.pickRadius,
        activationDistance: placement.activationDistance,
        type: "pickup" as const,
        verb: "拾取",
        itemId: item.id,
        quantity: placement.quantity,
        worldItemId: placement.id,
        worldItemKind: "placed" as const,
      }];
    });
  STATIC_SCENE_INTERACTABLES = [
    ...(scene.interactables ?? []),
    ...getManualConnectionInteractables(scene),
    ...WORLD_ITEM_INTERACTABLES,
  ];
  SCENE_MOVEMENT_GUIDES = scene.movementGuides ?? [];
  SCENE_STORY_TRIGGERS = scene.storyTriggers ?? [];
  SCENE_ITEM_POINTS = normalizeSceneItemPoints(
    scene.itemPoints,
    resolveItemId,
    scene.sceneId,
  );
  ITEM_POINT_RUNTIME_POSITIONS = new Map(
    SCENE_ITEM_POINTS.map((itemPoint) => [
      itemPoint.id,
      findNearestSafeItemPointPosition(itemPoint),
    ]),
  );
}

function getItemPointInteractable(itemPoint: SceneItemPoint): SceneInteractable | null {
  const item = ITEM_BY_ID.get(itemPoint.itemId);
  if (!item) return null;
  const position = ITEM_POINT_RUNTIME_POSITIONS.get(itemPoint.id) ?? itemPoint;
  return {
    id: `item-point:${itemPoint.sceneId}:${itemPoint.id}`,
    label: item.name,
    position: { x: position.x, y: position.y },
    interactionPoint: { x: position.x, y: position.y, facing: "S" },
    pickRadius: 28,
    activationDistance: 48,
    type: "pickup",
    verb: "拾取",
    itemId: item.id,
    quantity: itemPoint.quantity,
    worldItemId: `item-point:${itemPoint.sceneId}:${itemPoint.id}`,
    worldItemKind: "itemPoint",
    itemPointId: itemPoint.id,
  };
}

function getDroppedWorldItemInteractable(
  placement: DroppedWorldItem,
): SceneInteractable | null {
  const item = ITEM_BY_ID.get(placement.itemId);
  if (!item) return null;
  return {
    id: `dropped-world-item:${placement.id}`,
    label: item.name,
    position: placement.position,
    interactionPoint: placement.interactionPoint,
    pickRadius: placement.pickRadius,
    activationDistance: placement.activationDistance,
    type: "pickup",
    verb: "拾取",
    itemId: item.id,
    quantity: placement.quantity,
    worldItemId: placement.id,
    worldItemKind: "dropped",
  };
}

function buildSceneInteractables(
  droppedWorldItems: readonly DroppedWorldItem[],
  itemPointProgress: ItemPointProgress,
  gameMinutes: number,
  sceneEntryCollectedIds: ReadonlySet<string>,
  stageQuery?: QuestRuntimeManager | null,
) {
  return [
    ...STATIC_SCENE_INTERACTABLES,
    ...SCENE_ITEM_POINTS.flatMap((itemPoint) => {
      if (!isItemPointAvailable(
        itemPoint,
        itemPointProgress,
        gameMinutes,
        sceneEntryCollectedIds,
        stageQuery,
      )) return [];
      const interactable = getItemPointInteractable(itemPoint);
      return interactable ? [interactable] : [];
    }),
    ...droppedWorldItems
      .filter((placement) => placement.sceneId === SCENE_DATA.sceneId)
      .flatMap((placement) => {
      const interactable = getDroppedWorldItemInteractable(placement);
      return interactable ? [interactable] : [];
      }),
  ];
}

const SPRITE_SOURCES: Record<Direction, string> = getIdleSpriteSources();
const NPC_CATALOG = normalizeNpcCatalog(npcCatalogData);
const NPC_IMAGE_CACHE = new Map<string, HTMLImageElement>();
const FAILED_NPC_IMAGES = new Set<string>();
function getNpcImage(file: string) {
  if (FAILED_NPC_IMAGES.has(file)) return null;
  let image = NPC_IMAGE_CACHE.get(file);
  if (!image) {
    image = new Image();
    image.decoding = "async";
    image.onerror = () => { FAILED_NPC_IMAGES.add(file); };
    image.src = resolveRuntimePublicAssetUrl(file);
    NPC_IMAGE_CACHE.set(file, image);
  }
  return image;
}
// Wait for the complete sequence before animating. A failed sequence falls back to idle.
const NPC_SEQUENCE_LOADS = new Map<readonly string[], boolean>();
function getNpcSequenceLoadState(files: readonly string[], width = 570, height = 720) {
  if (NPC_SEQUENCE_LOADS.has(files)) return NPC_SEQUENCE_LOADS.get(files);
  const images = files.map(getNpcImage);
  if (images.some(image => image && !image.complete)) return undefined;
  const ready = images.every(image => image?.naturalWidth === width && image.naturalHeight === height);
  NPC_SEQUENCE_LOADS.set(files, ready);
  return ready;
}
// 每個場景的 NPC（新格式 npcs＋互動區 npcId 綁定；舊格式互動區內嵌 npc 會自動轉換）
const SCENE_NPC_CACHE = new Map<string, ReturnType<typeof collectSceneNpcs>>();
function getSceneNpcs(scene: SceneFile) {
  let entry = SCENE_NPC_CACHE.get(scene.sceneId);
  if (!entry) {
    entry = collectSceneNpcs(scene);
    SCENE_NPC_CACHE.set(scene.sceneId, entry);
  }
  return entry;
}
/**
 * 預先載入場景 NPC 圖片。`facing`：只載入各角色擺放時的面向（載入畫面要等的部分）；
 * `all`：8 個方向全部（對話時轉向主角會用到，背景載入即可）。
 */
function preloadSceneNpcImages(scene: SceneFile, mode: "facing" | "all") {
  const files = new Set<string>();
  for (const npc of getSceneNpcs(scene).npcs.values()) {
    const sprites = NPC_CATALOG.characters[npc.characterId]?.sprites;
    if (!sprites) continue;
    for (const sprite of mode === "all" ? Object.values(sprites) : [sprites[npc.facing]]) {
      if (sprite) files.add(sprite.file);
    }
  }
  return Promise.all([...files].map(async file => {
    const image = getNpcImage(file);
    // 圖片失敗不影響進場與對話，只是不畫角色
    try { await image?.decode(); } catch { /* handled by getNpcImage onerror */ }
  }));
}
if (typeof window !== "undefined") {
  for (const scene of SCENE_REGISTRY.values()) {
    void preloadSceneNpcImages(scene, "facing").then(() => preloadSceneNpcImages(scene, "all"));
  }
}

const N_WALK_FRAME_SOURCES = getWalkFrameSources("N");
const N_WALK_REFERENCE_FPS = 26;
const NE_WALK_FRAME_SOURCES = getWalkFrameSources("NE");
const NE_WALK_REFERENCE_FPS = 26;
const NW_WALK_FRAME_SOURCES = getWalkFrameSources("NW");
const NW_WALK_REFERENCE_FPS = 26;
const E_WALK_FRAME_SOURCES = getWalkFrameSources("E");
const E_WALK_REFERENCE_FPS = 26;
const S_WALK_FRAME_SOURCES = getWalkFrameSources("S");
const S_WALK_REFERENCE_FPS = 26;
const SE_WALK_FRAME_SOURCES = getWalkFrameSources("SE");
const SE_WALK_REFERENCE_FPS = 26;
const SW_WALK_FRAME_SOURCES = getWalkFrameSources("SW");
const SW_WALK_REFERENCE_FPS = 26;
const W_WALK_FRAME_SOURCES = getWalkFrameSources("W");
const W_WALK_REFERENCE_FPS = 26;
const WALK_ANIMATION_SPEED_MULTIPLIER = 1.2;
const ACCELERATED_WALK_SPEED_MULTIPLIER = 1.4;

const DIRECTION_NAMES: Record<Direction, string> = {
  N: "N - 背面",
  NE: "NE - 右後",
  E: "E - 右側",
  SE: "SE - 右前",
  S: "S - 正面",
  SW: "SW - 左前",
  W: "W - 左側",
  NW: "NW - 左後",
};

const MOVEMENT_KEYS = new Set([
  "shift",
  "w",
  "a",
  "s",
  "d",
  "arrowup",
  "arrowleft",
  "arrowdown",
  "arrowright",
]);
const GAMEPAD_DEAD_ZONE = 0.18;
const GAMEPAD_TRIGGER_ACTIVE_THRESHOLD = 0.35;
const NATIVE_GAMEPAD_BRIDGE_URL = "/api/native-gamepad";
const NATIVE_GAMEPAD_POLL_INTERVAL_MS = 25;
const NATIVE_GAMEPAD_RETRY_INTERVAL_MS = 2000;
const PATHFINDING_GRID_SIZE = 18;
const FOOTSTEP_REFERENCE_SPEED = 210;
const FOOTSTEP_REFERENCE_PLAYBACK_RATE = 1.45;
const FOOTSTEP_MIN_MOVEMENT_SPEED = 6;
const CARDINAL_DIRECTION_TOLERANCE = Math.tan((18 * Math.PI) / 180);
const GAMEPAD_MENU_REPEAT_DELAY_SECONDS = 0.32;
const GAMEPAD_MENU_REPEAT_INTERVAL_SECONDS = 0.12;
const DEFAULT_PLAYER_SPEED = PLAYER_VISUAL_PROJECT_CONFIG.speed;
const DEFAULT_PLAYER_SIZE = PLAYER_VISUAL_PROJECT_CONFIG.size;
const PLAYER_DEFAULTS_STORAGE_KEY = "echoes:player-defaults";
const PLAYER_SHADOW_TUNING_STORAGE_KEY = "echoes:player-shadow-tuning";

type PlayerShadowTuningField = keyof PlayerShadowTuningValue;

const PLAYER_SHADOW_DIRECTIONS: Direction[] = [
  "N",
  "NE",
  "E",
  "SE",
  "S",
  "SW",
  "W",
  "NW",
];

const createDefaultPlayerShadowTuning = (): PlayerShadowTuning =>
  PLAYER_SHADOW_DIRECTIONS.reduce((result, direction) => {
    result[direction] = { ...PLAYER_VISUAL_PROJECT_CONFIG.shadows[direction] };
    return result;
  }, {} as PlayerShadowTuning);

const normalizePlayerShadowTuning = (source: unknown): PlayerShadowTuning => {
  const defaults = createDefaultPlayerShadowTuning();
  if (!source || typeof source !== "object") return defaults;
  const sourceRecord = source as Partial<
    Record<Direction, Partial<PlayerShadowTuningValue>>
  >;
  for (const direction of PLAYER_SHADOW_DIRECTIONS) {
    const candidate = sourceRecord[direction];
    if (!candidate || typeof candidate !== "object") continue;
    const readNumber = (
      field: PlayerShadowTuningField,
      minimum: number,
      maximum: number,
    ) => {
      const value = Number(candidate[field]);
      return Number.isFinite(value)
        ? clamp(Math.round(value), minimum, maximum)
        : defaults[direction][field];
    };
    defaults[direction] = {
      ambientOffsetX: readNumber("ambientOffsetX", -80, 80),
      ambientOffsetY: readNumber("ambientOffsetY", -80, 80),
      bootOffsetX: readNumber("bootOffsetX", -80, 80),
      bootOffsetY: readNumber("bootOffsetY", -80, 80),
      widthPercent: readNumber("widthPercent", 50, 300),
      heightPercent: readNumber("heightPercent", 50, 300),
    };
  }
  return defaults;
};

async function writePlayerVisualProjectConfig(
  config: PlayerVisualProjectConfig,
) {
  const response = await fetch("/api/player-visual-config", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(config),
  });
  return response.ok;
}

const OPTIONS_MENU_ITEMS = [
  "save-list",
  "dialogue-text-size",
  "character-size",
  "bgm-enabled",
  "bgm-volume",
  "virtual-cursor-controls",
  "movement-speed",
  "day-night-effect",
  "player-collision",
  "scene-collision",
  "collision-slide-tolerance",
  "shadow-ambient-x",
  "shadow-ambient-y",
  "shadow-boots-x",
  "shadow-boots-y",
  "shadow-width",
  "shadow-height",
  "apply-shadow-tuning",
  "apply-player-defaults",
  "echo-walk-animation",
  "echo-walk-move",
  "echo-walk-replay",
  "apply-echo-walk",
  "restart-game",
] as const;

type OptionsMenuItem = (typeof OPTIONS_MENU_ITEMS)[number];
type OptionsTab = "save" | "display" | "audio" | "controls" | "advanced";
type DialogueTextSize = "small" | "medium" | "large";
type SaveDataDialogMode = "save" | "actions" | "load" | "overwrite" | "delete";
type SaveDataDialog = { slotId: SaveDataSlotId; mode: SaveDataDialogMode };
type SaveDataDialogChoice = "cancel" | "load" | "overwrite" | "delete" | "confirm";
type Chapter04SaveChoice = "manual" | "autosave";
type ChapterStartRuntimeSnapshot = {
  elapsedMinutes: number;
  survival: SurvivalGameState;
  campPower: CampPowerState;
  interactionUsage: InteractionUsageState;
};

const SAVE_DATA_SLOT_IDS: SaveDataSlotId[] = [
  "autosave",
  ...Array.from({ length: SAVE_DATA_MANUAL_SLOT_COUNT }, (_, index) =>
    getManualSaveSlotId(index + 1)),
];

const OPTIONS_TABS: Array<{ id: OptionsTab; label: string }> = [
  { id: "save", label: "存檔" },
  { id: "display", label: "畫面" },
  { id: "audio", label: "音效" },
  { id: "controls", label: "操作" },
  { id: "advanced", label: "進階" },
];

const OPTIONS_TAB_ITEMS: Record<OptionsTab, OptionsMenuItem[]> = {
  save: ["save-list"],
  display: ["dialogue-text-size", "character-size"],
  audio: ["bgm-enabled", "bgm-volume"],
  controls: ["virtual-cursor-controls", "movement-speed"],
  advanced: [
    "restart-game",
    "day-night-effect",
    "player-collision",
    "scene-collision",
    "collision-slide-tolerance",
    "shadow-ambient-x",
    "shadow-ambient-y",
    "shadow-boots-x",
    "shadow-boots-y",
    "shadow-width",
    "shadow-height",
    "apply-shadow-tuning",
    "apply-player-defaults",
    "echo-walk-animation",
    "echo-walk-move",
    "echo-walk-replay",
    "apply-echo-walk",
  ],
};

const COMPASS_DIRECTIONS: Direction[] = [
  "N",
  "NW",
  "W",
  "SW",
  "S",
  "SE",
  "E",
  "NE",
];

const COMPASS_MINOR_TICK_POSITIONS = [
  15, 20, 25, 35, 40, 45, 55, 60, 65, 75, 80, 85,
];

const SURVIVAL_STATS = [
  { id: "stamina", label: "體力", symbol: "♥" },
  { id: "hunger", label: "飢餓", symbol: <SurvivalNeedIcon kind="hunger" /> },
  { id: "thirst", label: "口渴", symbol: <SurvivalNeedIcon kind="thirst" /> },
  { id: "spirit", label: "精神", symbol: "✦" },
] as const;

const SURVIVAL_VALUE_TWEEN_DURATION_MS = 2500;

type SurvivalMetricId = (typeof SURVIVAL_STATS)[number]["id"];
type SurvivalDisplayValues = Record<SurvivalMetricId, number>;

function getSurvivalDisplayValues(
  values: SurvivalGameState["values"],
): SurvivalDisplayValues {
  return {
    stamina: getSurvivalDisplayValue(values.stamina),
    hunger: getSurvivalDisplayValue(values.hunger),
    thirst: getSurvivalDisplayValue(values.thirst),
    spirit: getSurvivalDisplayValue(values.spirit),
  };
}

const SURVIVAL_EFFECT_LABELS = {
  stamina: "體力",
  hunger: "飢餓",
  thirst: "口渴",
  spirit: "精神",
} as const;

function formatSurvivalEffects(effects: SurvivalEffects) {
  const entries = Object.entries(SURVIVAL_EFFECT_LABELS).flatMap(
    ([metric, label]) => {
      const value = Number(effects[metric as keyof SurvivalEffects] ?? 0);
      return value === 0 ? [] : [`${label}${value > 0 ? "+" : ""}${value}`];
    },
  );
  return entries.length > 0 ? entries.join("、") : "尚無影響";
}

function formatInventoryItemInformationEffect(
  item: Pick<ItemDefinition, "survivalEffects" | "useAction" | "backpackCapacityKg">,
) {
  if (item.backpackCapacityKg) return item.backpackCapacityKg === 10
    ? "固定背包裝備格 · 負重上限 10kg"
    : `升級後負重上限 ${item.backpackCapacityKg}kg · 消耗此升級材料`;
  const useActionEffect = formatItemUseActionEffect(
    item.useAction,
    (itemId) => ITEM_BY_ID.get(itemId)?.name,
  );
  if (useActionEffect) return useActionEffect;

  const survivalEffect = formatSurvivalEffects(item.survivalEffects);
  return hasConfiguredSurvivalEffects(item.survivalEffects)
    ? `生存影響　${survivalEffect}`
    : survivalEffect;
}

function hasConfiguredInventoryItemInformationEffect(
  item: Pick<ItemDefinition, "survivalEffects" | "useAction" | "backpackCapacityKg">,
) {
  return Boolean(item.useAction || item.backpackCapacityKg) ||
    hasConfiguredSurvivalEffects(item.survivalEffects);
}

type InventoryDisplayCategory = Exclude<ItemCategory, "main">;
type InventoryCategory = "all" | InventoryDisplayCategory;

const INVENTORY_CATEGORIES: Array<{ id: InventoryCategory; label: string }> = [
  { id: "all", label: "全部" },
  { id: "food", label: "食物" },
  { id: "resource", label: "資源" },
  { id: "tool", label: "工具" },
  { id: "quest", label: "任務道具" },
];

type InventoryItemArtworkPreview = {
  iconPath: string;
  inspectPath: string;
};

type InventoryItemInspectView = {
  itemId: string;
  itemName: string;
  description: string;
  imagePath: string;
  closing: boolean;
};

// Preview-only artwork overrides. The old framed PNG and the original symbol
// renderer remain untouched, so removing an entry restores the previous UI.
const INVENTORY_ITEM_ARTWORK_PREVIEWS: Readonly<
  Record<string, InventoryItemArtworkPreview>
> = {
  R0036: {
    iconPath: uiAssetUrl("items/空試管瓶-icon-280.png"),
    inspectPath: uiAssetUrl("items/空試管瓶-inspect-640.png"),
  },
  R0019: {
    iconPath: uiAssetUrl("items/韌化藤皮-icon-280.png"),
    inspectPath: uiAssetUrl("items/韌化藤皮-inspect-640.png"),
  },
  R0020: {
    iconPath: uiAssetUrl("items/螢光包囊-icon-280.png"),
    inspectPath: uiAssetUrl("items/螢光包囊-inspect-640.png"),
  },
  R0022: {
    iconPath: uiAssetUrl("items/熱熔陶片-icon-280.png"),
    inspectPath: uiAssetUrl("items/熱熔陶片-inspect-640.png"),
  },
  R0001: {
    iconPath: uiAssetUrl("items/crystal-shard-icon-280.png"),
    inspectPath: uiAssetUrl("items/crystal-shard-inspect-640.png"),
  },
  R0002: {
    iconPath: uiAssetUrl("items/metal-parts-icon-280.png"),
    inspectPath: uiAssetUrl("items/metal-parts-inspect-640.png"),
  },
  R0003: {
    iconPath: uiAssetUrl("items/fiber-bundle-icon-280.png"),
    inspectPath: uiAssetUrl("items/fiber-bundle-inspect-640.png"),
  },
  R0004: {
    iconPath: uiAssetUrl("items/water-bottle-icon-280.png"),
    inspectPath: uiAssetUrl("items/water-bottle-inspect-640.png"),
  },
  R0005: {
    iconPath: uiAssetUrl("items/emergency-ration-icon-280.png"),
    inspectPath: uiAssetUrl("items/emergency-ration-inspect-640.png"),
  },
  R0006: {
    iconPath: uiAssetUrl("items/alien-spore-icon-280.png"),
    inspectPath: uiAssetUrl("items/alien-spore-inspect-640.png"),
  },
  R0007: {
    iconPath: uiAssetUrl("items/battery-icon-280.png"),
    inspectPath: uiAssetUrl("items/battery-inspect-640.png"),
  },
  R0009: {
    iconPath: uiAssetUrl("items/metal-scrap-icon-280.png"),
    inspectPath: uiAssetUrl("items/metal-scrap-inspect-640.png"),
  },
  R0010: {
    iconPath: uiAssetUrl("items/synthetic-cloth-icon-280.png"),
    inspectPath: uiAssetUrl("items/synthetic-cloth-inspect-640.png"),
  },
  R0012: {
    iconPath: uiAssetUrl("items/alien-fruit-icon-280.png"),
    inspectPath: uiAssetUrl("items/alien-fruit-inspect-640.png"),
  },
  R0013: {
    iconPath: uiAssetUrl("items/communication-array-panel-icon-280.png"),
    inspectPath: uiAssetUrl("items/communication-array-panel-inspect-640.png"),
  },
  R0014: {
    iconPath: uiAssetUrl("items/quantum-transmitter-icon-280.png"),
    inspectPath: uiAssetUrl("items/quantum-transmitter-inspect-640.png"),
  },
  R0015: {
    iconPath: uiAssetUrl("items/calibration-component-icon-280.png"),
    inspectPath: uiAssetUrl("items/calibration-component-inspect-640.png"),
  },
  R0016: {
    iconPath: uiAssetUrl("items/mental-focus-stimulant-icon-280.png"),
    inspectPath: uiAssetUrl("items/mental-focus-stimulant-inspect-640.png"),
  },
  R0017: {
    iconPath: uiAssetUrl("items/invigorating-supply-drink-icon-280.png"),
    inspectPath: uiAssetUrl("items/invigorating-supply-drink-inspect-640.png"),
  },
  R0018: {
    iconPath: uiAssetUrl("items/adhesive-rubber-icon-280.png"),
    inspectPath: uiAssetUrl("items/adhesive-rubber-inspect-640.png"),
  },
  R0023: {
    iconPath: uiAssetUrl("items/plain-grass-stem-icon-280.png"),
    inspectPath: uiAssetUrl("items/plain-grass-stem-inspect-640.png"),
  },
  R0024: {
    iconPath: uiAssetUrl("items/soft-core-moss-icon-280.png"),
    inspectPath: uiAssetUrl("items/soft-core-moss-inspect-640.png"),
  },
  R0025: {
    iconPath: uiAssetUrl("items/sodium-chloride-crystal-salt-icon-280.png"),
    inspectPath: uiAssetUrl("items/sodium-chloride-crystal-salt-inspect-640.png"),
  },
  R0026: {
    iconPath: uiAssetUrl("items/sweet-leaf-icon-280.png"),
    inspectPath: uiAssetUrl("items/sweet-leaf-inspect-640.png"),
  },
  R0027: {
    iconPath: uiAssetUrl("items/nutrient-gel-icon-280.png"),
    inspectPath: uiAssetUrl("items/nutrient-gel-inspect-640.png"),
  },
  R0028: {
    iconPath: uiAssetUrl("items/concentrated-sauce-packet-icon-280.png"),
    inspectPath: uiAssetUrl("items/concentrated-sauce-packet-inspect-640.png"),
  },
  R0029: {
    iconPath: uiAssetUrl("items/dried-starch-block-icon-280.png"),
    inspectPath: uiAssetUrl("items/dried-starch-block-inspect-640.png"),
  },
  R0030: {
    iconPath: uiAssetUrl("items/vacuum-dried-seeds-icon-280.png"),
    inspectPath: uiAssetUrl("items/vacuum-dried-seeds-inspect-640.png"),
  },
  R0031: {
    iconPath: uiAssetUrl("items/cultured-meat-powder-icon-280.png"),
    inspectPath: uiAssetUrl("items/cultured-meat-powder-inspect-640.png"),
  },
  R0032: {
    iconPath: uiAssetUrl("items/egg-powder-icon-280.png"),
    inspectPath: uiAssetUrl("items/egg-powder-inspect-640.png"),
  },
  R0033: {
    iconPath: uiAssetUrl("items/fermentation-powder-icon-280.png"),
    inspectPath: uiAssetUrl("items/fermentation-powder-inspect-640.png"),
  },
  R0034: {
    iconPath: uiAssetUrl("items/rock-mushroom-icon-280.png"),
    inspectPath: uiAssetUrl("items/rock-mushroom-inspect-640.png"),
  },
  R0050: {
    iconPath: uiAssetUrl("items/mixed-meat-mash-icon-280.png"),
    inspectPath: uiAssetUrl("items/mixed-meat-mash-inspect-640.png"),
  },
  R0051: {
    iconPath: uiAssetUrl("items/rock-mushroom-chowder-icon-280.png"),
    inspectPath: uiAssetUrl("items/rock-mushroom-chowder-inspect-640.png"),
  },
  R0052: {
    iconPath: uiAssetUrl("items/salt-roasted-rock-mushroom-icon-280.png"),
    inspectPath: uiAssetUrl("items/salt-roasted-rock-mushroom-inspect-640.png"),
  },
  R0053: {
    iconPath: uiAssetUrl("items/salted-soft-eggs-icon-280.png"),
    inspectPath: uiAssetUrl("items/salted-soft-eggs-inspect-640.png"),
  },
  R0054: {
    iconPath: uiAssetUrl("items/starch-flatbread-icon-280.png"),
    inspectPath: uiAssetUrl("items/starch-flatbread-inspect-640.png"),
  },
  R0055: {
    iconPath: uiAssetUrl("items/roasted-seed-crisps-icon-280.png"),
    inspectPath: uiAssetUrl("items/roasted-seed-crisps-inspect-640.png"),
  },
  R0056: {
    iconPath: uiAssetUrl("items/sweet-stewed-fruit-icon-280.png"),
    inspectPath: uiAssetUrl("items/sweet-stewed-fruit-inspect-640.png"),
  },
  R0058: {
    iconPath: uiAssetUrl("items/moss-algae-thick-soup-icon-280.png"),
    inspectPath: uiAssetUrl("items/moss-algae-thick-soup-inspect-640.png"),
  },
  R0060: {
    iconPath: uiAssetUrl("items/grass-stem-tea-icon-280.png"),
    inspectPath: uiAssetUrl("items/grass-stem-tea-inspect-640.png"),
  },
  R0035: {
    iconPath: uiAssetUrl("items/curled-tender-shoots-icon-280.png"),
    inspectPath: uiAssetUrl("items/curled-tender-shoots-inspect-640.png"),
  },
  T0001: {
    iconPath: uiAssetUrl("items/utility-rope-icon-280.png"),
    inspectPath: uiAssetUrl("items/utility-rope-inspect-640.png"),
  },
  T0003: {
    iconPath: uiAssetUrl("items/repair-kit-icon-280.png"),
    inspectPath: uiAssetUrl("items/repair-kit-inspect-640.png"),
  },
  T0004: {
    iconPath: uiAssetUrl("items/tracking-module-icon-280.png"),
    inspectPath: uiAssetUrl("items/tracking-module-inspect-640.png"),
  },
  T0005: {
    iconPath: uiAssetUrl("items/medkit-icon-280.png"),
    inspectPath: uiAssetUrl("items/medkit-inspect-640.png"),
  },
  T0006: {
    iconPath: uiAssetUrl("items/螢光棒-icon-280.png"),
    inspectPath: uiAssetUrl("items/螢光棒-inspect-640.png"),
  },
  T0007: {
    iconPath: uiAssetUrl("items/welding-tool-icon-280.png"),
    inspectPath: uiAssetUrl("items/welding-tool-inspect-640.png"),
  },
  T0008: {
    iconPath: uiAssetUrl("items/digging-shovel-icon-280.png"),
    inspectPath: uiAssetUrl("items/digging-shovel-inspect-640.png"),
  },
  T0009: {
    iconPath: uiAssetUrl("items/multifunction-folding-knife-icon-280.png"),
    inspectPath: uiAssetUrl("items/multifunction-folding-knife-inspect-640.png"),
  },
  T0010: {
    iconPath: uiAssetUrl("items/sharp-metal-fragment-icon-280.png"),
    inspectPath: uiAssetUrl("items/sharp-metal-fragment-inspect-640.png"),
  },
  Q0001: {
    iconPath: uiAssetUrl("items/navigation-data-icon-280.png"),
    inspectPath: uiAssetUrl("items/navigation-data-inspect-640.png"),
  },
  Q0002: {
    iconPath: uiAssetUrl("items/memory-charm-icon-280.png"),
    inspectPath: uiAssetUrl("items/memory-charm-inspect-640.png"),
  },
  Q0003: {
    iconPath: uiAssetUrl("items/ancient-plate-icon-280.png"),
    inspectPath: uiAssetUrl("items/ancient-plate-inspect-640.png"),
  },
  Q0004: {
    iconPath: uiAssetUrl("items/ruin-key-icon-280.png"),
    inspectPath: uiAssetUrl("items/ruin-key-inspect-640.png"),
  },
  M0001: {
    iconPath: uiAssetUrl("items/time-crystal-icon-280.png"),
    inspectPath: uiAssetUrl("items/time-crystal-inspect-640.png"),
  },
};

function getInventoryItemArtworkPreview(itemId: string) {
  const definition = ITEM_BY_ID.get(itemId);
  const artworkStem = ITEM_BY_ID.get(itemId)?.artworkStem;
  if (artworkStem) {
    return {
      iconPath: uiAssetUrl(`items/${artworkStem}-icon-280.png`),
      inspectPath: uiAssetUrl(`items/${artworkStem}-inspect-${definition?.artworkInspectSize ?? 640}.png`),
    };
  }
  return INVENTORY_ITEM_ARTWORK_PREVIEWS[itemId];
}

// Existing related artwork for legacy/test items that do not yet have dedicated art.
/** 世界掉落道具箱體 Icon 的接地點相對道具座標的下移量（世界像素） */
const WORLD_ITEM_ICON_GROUND_OFFSET = 8;
/** 拾取閃光：Icon 淡出時間（光暈為其 WORLD_ITEM_PICKUP_FLASH_SPAN 倍） */
const WORLD_ITEM_PICKUP_FLASH_DURATION_MS = 100;
/** 世界掉落道具箱體 Icon 的放大倍率（1 = 預覽頁的 1× 尺寸） */
const WORLD_ITEM_ICON_SCALE = 1.3;
/** 依世界道具 ID 錯開箱體 Icon 的明滅相位，避免同畫面的道具同步閃爍 */
function getWorldItemIconPhase(id: string) {
  let hash = 0;
  for (let index = 0; index < id.length; index += 1) {
    hash = (hash * 31 + id.charCodeAt(index)) | 0;
  }
  return Math.abs(hash) % 6000;
}

function getHotbarItemIcon(itemId: string) {
  const fallback: Record<string, string> = {
    T0002: "calibration-component", R0008: "battery",
    R0011: "metal-parts", R0100: "medkit",
  };
  return getInventoryItemArtworkPreview(itemId)?.iconPath
    ?? uiAssetUrl(`items/${fallback[itemId] ?? "repair-kit"}-icon-280.png`);
}

function getInventoryDisplayCategory(
  category: ItemCategory,
): InventoryDisplayCategory {
  return category === "main" ? "quest" : category;
}

function getInventoryCategoryPresentation(category: ItemCategory) {
  switch (getInventoryDisplayCategory(category)) {
    case "food": return { symbol: <SurvivalNeedIcon kind="hunger" />, label: "食物" };
    case "resource": return { symbol: <InventoryCategoryIcon kind="resource" />, label: "資源" };
    case "tool": return { symbol: <InventoryCategoryIcon kind="tool" />, label: "工具" };
    case "quest": return { symbol: "⚑", label: "任務道具" };
  }
}

const DEFAULT_SELECTED_INVENTORY_INDEX = Math.max(
  0,
  ITEM_DATABASE.findIndex((slot) => slot.item?.id === "T0005"),
);

function getCompassWindow(facing: Direction) {
  const currentIndex = COMPASS_DIRECTIONS.indexOf(facing);
  return [-2, -1, 0, 1, 2].map((offset) => ({
    direction:
      COMPASS_DIRECTIONS[
        (currentIndex + offset + COMPASS_DIRECTIONS.length) %
          COMPASS_DIRECTIONS.length
      ],
    offset,
  }));
}

function getOptionsTabForItem(item: OptionsMenuItem): OptionsTab {
  return (Object.keys(OPTIONS_TAB_ITEMS) as OptionsTab[]).find((tab) =>
    OPTIONS_TAB_ITEMS[tab].includes(item),
  ) ?? "display";
}

function getDefaultDialogueTextSize(): DialogueTextSize {
  if (typeof window === "undefined") return "small";
  return window.matchMedia("(max-width: 680px), (pointer: coarse)").matches
    ? "large"
    : "small";
}

/** 讀檔遲遲未完成時，BGM 最多等這麼久就照常開始 */
const BGM_HYDRATION_WAIT_MS = 3000;

const MOBILE_HUD_MEDIA_QUERY =
  "(max-width: 680px), (hover: none) and (pointer: coarse)";
/** 平板直向時生存／任務 UI 的放寬寬度（未縮放）；只有頂排放得下時鐘時才套用（見 --mobile-hud-mini-width） */
const TABLET_HUD_WIDE_WIDTH = 290;
/** 手機直向生存／任務 UI 的標準寬度（未縮放，與 globals.css 的 --mobile-hud-mini-width 相同） */
const MOBILE_HUD_MINI_WIDTH = 200;
/** 畫面太窄時面板最多縮到這個寬度（未縮放），再窄才讓時鐘換到第二行 */
const MOBILE_HUD_MIN_WIDTH = 170;
/**
 * 重複使用同一個 MediaQueryList（其 .matches 會即時反映目前狀態），
 * 避免地圖縮放、手型提示等每一幀都會呼叫的判斷反覆 matchMedia 產生新物件。
 */
const mediaQueryListCache = new Map<string, MediaQueryList>();
function matchesMediaQuery(query: string) {
  if (typeof window === "undefined") return false;
  let list = mediaQueryListCache.get(query);
  if (!list) {
    list = window.matchMedia(query);
    mediaQueryListCache.set(query, list);
  }
  return list.matches;
}
/** 手型互動提示點的半徑（UI 100% 時的畫面像素，實際再乘上手機 UI 比例） */
const MOBILE_HAND_HINT_RADIUS = 33;
// 手：Font Awesome Free「hand-holding」（CC BY 4.0，旋轉 180°）；箱子：Lucide「package」（ISC）。
// 座標系為 24×24 圖示框，見 THIRD_PARTY_NOTICES.md
const MOBILE_HAND_HINT_HAND_PATH =
  "M66.7 384l42.5-42.5c24-24 56.6-37.5 90.5-37.5L352 304c17.7 0 32 14.3 32 32s-14.3 32-32 32l-72 0c-13.3 0-24 10.7-24 24s10.7 24 24 24l112.6 0 119.7-88.2c17.8-13.1 42.8-9.3 55.9 8.5s9.3 42.8-8.5 55.9L433.1 485.5c-23.4 17.2-51.6 26.5-80.7 26.5L32 512c-17.7 0-32-14.3-32-32l0-64c0-17.7 14.3-32 32-32l34.7 0z";
const MOBILE_HAND_HINT_BOX_PATHS = [
  "M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z",
  "M12 22V12",
  "M3.29 7L12 12L20.71 7",
  "m7.5 4.27 9 5.15",
];
let mobileHandHintPaths: { hand: Path2D; box: Path2D[] } | null = null;

/**
 * 在目前座標原點畫手型互動提示點（圓底＋外框＋手心朝下拿箱子）。
 * emphasis 0～1：淡入並由小放大；顯示後外框與光暈從一般狀態往更亮呼吸（1.4 秒來回）。
 */
function drawMobileHandHint(
  context: CanvasRenderingContext2D,
  emphasis: number,
  time: number,
  zoom: number,
) {
  if (emphasis <= 0.001 || typeof Path2D === "undefined") return;
  mobileHandHintPaths ??= {
    hand: new Path2D(MOBILE_HAND_HINT_HAND_PATH),
    box: MOBILE_HAND_HINT_BOX_PATHS.map((d) => new Path2D(d)),
  };
  const paths = mobileHandHintPaths;
  const uiScale = getMobileUiScale();
  // 呼吸：0＝一般狀態，1＝最亮（平滑來回）
  const breath = 0.5 - Math.cos((time / 1400) * Math.PI) * 0.5;
  const radius = MOBILE_HAND_HINT_RADIUS;
  context.save();
  context.globalAlpha *= emphasis * 0.92;
  // 以畫面像素繪製：抵銷場景縮放，再套用手機 UI 比例與淡入縮放
  context.scale((uiScale * (0.5 + 0.5 * emphasis)) / zoom, (uiScale * (0.5 + 0.5 * emphasis)) / zoom);

  // 圓底與外框（外框加光暈呼吸）
  context.beginPath();
  context.arc(0, 0, radius, 0, Math.PI * 2);
  context.fillStyle = "rgba(7, 24, 28, 0.68)";
  context.fill();
  const sheen = context.createRadialGradient(-radius * 0.3, -radius * 0.44, 0, -radius * 0.3, -radius * 0.44, radius * 0.75);
  sheen.addColorStop(0, "rgba(214, 255, 248, 0.24)");
  sheen.addColorStop(1, "rgba(214, 255, 248, 0)");
  context.fillStyle = sheen;
  context.fill();
  context.fillStyle = `rgba(180, 255, 245, ${0.04 + 0.12 * breath})`;
  context.fill();
  context.shadowColor = `rgba(170, 255, 244, ${0.55 * breath})`;
  context.shadowBlur = 16 * breath;
  context.lineWidth = 2;
  context.strokeStyle = `rgba(${225 + 10 * breath}, 255, ${250 + 2 * breath}, ${0.48 + 0.47 * breath})`;
  context.stroke();

  // 圖示：24×24 框置中，內距與原按鈕相同（66px 圓內留 10px）
  const iconSize = radius * 2 - 20;
  context.translate(-iconSize / 2, -iconSize / 2);
  context.scale(iconSize / 24, iconSize / 24);
  context.shadowColor = `rgba(${197 + 13 * breath}, 255, ${247 + breath}, ${0.48 + 0.42 * breath})`;
  context.shadowBlur = (3 + 3 * breath) * (iconSize / 24);
  context.save();
  context.transform(-0.039931, 0, 0, -0.039931, 23.5, 21.445);
  context.fillStyle = `rgb(${232 + 23 * breath}, 255, ${251 + 4 * breath})`;
  context.fill(paths.hand);
  context.restore();
  context.save();
  context.translate(4.2, 9.3);
  context.scale(0.65, 0.65);
  context.lineWidth = 2;
  context.lineCap = "round";
  context.lineJoin = "round";
  context.fillStyle = "rgba(255, 214, 120, 0.18)";
  context.strokeStyle = `rgb(255, ${217 + 20 * breath}, ${138 + 50 * breath})`;
  context.fill(paths.box[0]);
  paths.box.forEach((path) => context.stroke(path));
  context.restore();
  context.restore();
}

/**
 * 小地圖動作按鈕（行動裝置）：小地圖外圈左上的金色 1/6 環，角色接觸可互動物件時浮出，點擊等同點手型提示。
 * 以小地圖未縮放半徑設計（整體再由 CSS 乘上 --ui-scale）；內圈線貼齊小地圖外緣 6px。
 * 手機用小版（環厚 64、72°），平板用大版（外環線外擴：環厚 84、82°）。
 */
function buildMinimapActionMarkup(minimapRadius: number, large: boolean) {
  const r0 = minimapRadius + 6;
  const r1 = r0 + (large ? 84 : 64);
  const span = large ? 82 : 72;
  const size = Math.ceil((r1 + 16) * 2);
  const c = size / 2;
  const a0 = 225 - span / 2;
  const a1 = 225 + span / 2;
  const point = (r: number, angle: number) => {
    const radians = (angle * Math.PI) / 180;
    return `${(c + r * Math.cos(radians)).toFixed(2)} ${(c + r * Math.sin(radians)).toFixed(2)}`;
  };
  const sector = (inner: number, outer: number, from: number, to: number) =>
    `M${point(outer, from)} A${outer} ${outer} 0 0 1 ${point(outer, to)} L${point(inner, to)} A${inner} ${inner} 0 0 0 ${point(inner, from)} Z`;
  const arc = (r: number) => `M${point(r, a0)} A${r} ${r} 0 0 1 ${point(r, a1)}`;
  // 頭尾漸層淡出：CSS conic 角度 0° 朝上、順時針（= SVG 角度 + 90°）
  const fadeLength = Math.min(14, span * 0.22);
  const fade = `conic-gradient(from ${a0 + 90}deg, transparent 0deg, #000 ${fadeLength}deg, #000 ${span - fadeLength}deg, transparent ${span}deg, transparent 360deg)`;
  const iconSize = large ? 52 : 46;
  const iconCenter = ((r0 + r1) / 2) * Math.SQRT1_2;
  const iconLeft = c - iconCenter - iconSize / 2;
  const iconTop = c - iconCenter - iconSize / 2;
  const svg =
    `<svg class="minimap-action-art" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" style="-webkit-mask:${fade};mask:${fade}">` +
    `<defs><linearGradient id="minimap-action-stroke" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3cf"/><stop offset=".4" stop-color="#f2c46b"/><stop offset="1" stop-color="#7a5a24"/></linearGradient>` +
    `<radialGradient id="minimap-action-fill" gradientUnits="userSpaceOnUse" cx="${c}" cy="${c}" r="${r1}"><stop offset="${(r0 / r1).toFixed(3)}" stop-color="#4a3512" stop-opacity=".88"/><stop offset="1" stop-color="#1c1307" stop-opacity=".9"/></radialGradient></defs>` +
    `<path d="${sector(r0, r1, a0, a1)}" fill="url(#minimap-action-fill)"/>` +
    `<path d="${arc(r1)}" fill="none" stroke="url(#minimap-action-stroke)" stroke-width="1.8"/>` +
    `<path d="${arc(r0)}" fill="none" stroke="#f2c46b" stroke-opacity=".5" stroke-width="1"/>` +
    `<svg x="${iconLeft.toFixed(2)}" y="${iconTop.toFixed(2)}" width="${iconSize}" height="${iconSize}" viewBox="0 0 24 24" overflow="visible" style="filter:drop-shadow(0 0 4px rgba(255,207,110,.53))">` +
    `<g transform="matrix(-0.039931,0,0,-0.039931,23.5,21.445)"><path fill="#fff6e2" d="${MOBILE_HAND_HINT_HAND_PATH}"/></g>` +
    `<g transform="translate(4.2 9.3) scale(.65)" fill="none" stroke="#ffcf6e" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">` +
    `<path fill="rgba(255,200,90,.28)" d="${MOBILE_HAND_HINT_BOX_PATHS[0]}"/>` +
    MOBILE_HAND_HINT_BOX_PATHS.slice(1).map((d) => `<path d="${d}"/>`).join("") +
    `</g></svg></svg>`;
  // 觸控判定區比外觀大一圈（手指容錯），內緣從小地圖邊緣起算
  const hit = { inner: minimapRadius, outer: r1 + 12, from: a0 - 6, to: a1 + 6 };
  const hitPath = sector(hit.inner, hit.outer, hit.from, hit.to);
  return { size, svg, hitPath, hit };
}

/** 手機直式背包：三區改為頁籤切換，點道具在格子下方彈出功能選單 */
const MOBILE_PORTRAIT_INVENTORY_QUERY =
  "(orientation: portrait) and (max-width: 680px), (orientation: portrait) and (hover: none) and (pointer: coarse)";
function isMobilePortraitInventory() {
  return typeof window !== "undefined" && window.matchMedia(MOBILE_PORTRAIT_INVENTORY_QUERY).matches;
}
type InventoryMobileTab = "summary" | "selected" | "catalog";
/**
 * 手機直式道具清單：固定 4 欄、寬度填滿，列數依清單區高度在 2～5 列之間自動選擇。
 * 格子高度最多為寬度的 1.2 倍；超過就多排一列。空間不足時格子可變成橫向長方形（以閱讀性為主），
 * 例如 390×844 → 4×5、375×667 → 4×4（近正方形）、含網址列的 iPhone SE → 4×3、更矮 → 4×2。
 */
const INVENTORY_PHONE_COLUMNS = 4;
const INVENTORY_PHONE_MIN_ROWS = 2;
const INVENTORY_PHONE_MAX_ROWS = 5;
const INVENTORY_PHONE_MAX_CELL_ASPECT = 1.2;
/**
 * 手機橫式道具清單：5 欄，預設 3 列（5×3），第 3 列放不下時改 2 列（5×2）。
 * 格子為橫向長方形：高度最多為寬度的 0.85 倍；每列至少要有寬度 0.6 倍（且不低於 48px）才算放得下。
 * 清單區較窄（5 欄時每格寬不到 60px，如 iPhone SE 橫向）改為 4 欄（4×3／4×2），格子較寬。
 * （清單區內容以 zoom .8 縮小顯示，48px 約等於畫面上 38px、60px 約 48px）
 */
const INVENTORY_PHONE_LANDSCAPE_COLUMNS = 5;
const INVENTORY_PHONE_LANDSCAPE_NARROW_COLUMNS = 4;
const INVENTORY_PHONE_LANDSCAPE_MIN_CELL_WIDTH = 60;
const INVENTORY_PHONE_LANDSCAPE_ROWS = 3;
const INVENTORY_PHONE_LANDSCAPE_MAX_CELL_ASPECT = 0.85;
const INVENTORY_PHONE_LANDSCAPE_MIN_CELL_ASPECT = 0.6;
const INVENTORY_PHONE_LANDSCAPE_MIN_ROW_HEIGHT = 48;
const MOBILE_LANDSCAPE_QUERY = "(orientation: landscape)";
const INVENTORY_MOBILE_TABS: ReadonlyArray<{ id: InventoryMobileTab; label: string }> = [
  { id: "summary", label: "生存背包" },
  { id: "selected", label: "選中道具" },
  { id: "catalog", label: "道具清單" },
];

function isMobileHudLayout() {
  return matchesMediaQuery(MOBILE_HUD_MEDIA_QUERY);
}


function getDefaultQuestCollapsed() {
  if (typeof window === "undefined") return false;
  return window.matchMedia(MOBILE_HUD_MEDIA_QUERY).matches;
}

const SURVIVAL_PANEL_STATE_STORAGE_KEY = "echoes:survival-panel-state";
const HUD_PANEL_TWEEN_DURATION_MS = 300;
const HUD_PANEL_TWEEN_FRAME_EVENT = "echoes:hud-panel-tween-frame";

type ActiveHudPanelTween = {
  frameId: number;
  height: number;
};

const activeHudPanelTweens = new WeakMap<HTMLElement, ActiveHudPanelTween>();

function easeInOutCubic(progress: number) {
  return progress < 0.5
    ? 4 * progress ** 3
    : 1 - (-2 * progress + 2) ** 3 / 2;
}

function playHudPanelHeightTween(
  element: HTMLElement | null,
  previousHeight: number | null,
  onProgress?: (progress: number) => void,
) {
  if (!element || typeof window === "undefined") return previousHeight;

  const previousTween = activeHudPanelTweens.get(element);
  if (previousTween) {
    window.cancelAnimationFrame(previousTween.frameId);
  }

  const startHeight = previousTween?.height ?? previousHeight;
  element.style.removeProperty("height");
  const targetHeight = element.offsetHeight;
  if (startHeight === null || Math.abs(targetHeight - startHeight) < 0.5) {
    element.style.removeProperty("will-change");
    activeHudPanelTweens.delete(element);
    onProgress?.(1);
    return targetHeight;
  }

  const tween: ActiveHudPanelTween = {
    frameId: 0,
    height: startHeight,
  };
  let startedAt: number | null = null;
  element.style.height = `${startHeight}px`;
  element.style.willChange = "height";

  const updateTween = (now: number) => {
    if (!element.isConnected) {
      activeHudPanelTweens.delete(element);
      return;
    }
    if (startedAt === null) startedAt = now;
    const progress = Math.min(
      1,
      (now - startedAt) / HUD_PANEL_TWEEN_DURATION_MS,
    );
    const eased = easeInOutCubic(progress);
    tween.height = startHeight + (targetHeight - startHeight) * eased;
    element.style.height = `${tween.height}px`;
    onProgress?.(progress);
    element.dispatchEvent(new Event(HUD_PANEL_TWEEN_FRAME_EVENT));

    if (progress < 1) {
      tween.frameId = window.requestAnimationFrame(updateTween);
      return;
    }

    element.style.removeProperty("height");
    element.style.removeProperty("will-change");
    element.dispatchEvent(new Event(HUD_PANEL_TWEEN_FRAME_EVENT));
    if (activeHudPanelTweens.get(element) === tween) {
      activeHudPanelTweens.delete(element);
    }
  };

  activeHudPanelTweens.set(element, tween);
  tween.frameId = window.requestAnimationFrame(updateTween);
  return targetHeight;
}

function getDefaultSurvivalExpanded() {
  if (typeof window === "undefined") return true;

  try {
    const savedState = window.localStorage.getItem(
      SURVIVAL_PANEL_STATE_STORAGE_KEY,
    );
    if (savedState === "expanded") return true;
    if (savedState === "collapsed") return false;
  } catch {
    // 無法使用本機儲存時，仍依目前裝置類型決定預設狀態。
  }

  return !window.matchMedia(MOBILE_HUD_MEDIA_QUERY).matches;
}

type GamepadInput = {
  acceleratePressed: boolean;
  actionPressed: boolean;
  backPressed: boolean;
  confirmPressed: boolean;
  connected: boolean;
  cursorX: number;
  cursorY: number;
  dpadX: number;
  dpadY: number;
  diagnostic: string | null;
  gamepad: Gamepad | null;
  hotbarUsePressed: boolean;
  label: string | null;
  leftBumperPressed: boolean;
  leftTriggerPressed: boolean;
  rightBumperPressed: boolean;
  rightTriggerPressed: boolean;
  secondaryActionPressed: boolean;
  selectPressed: boolean;
  startPressed: boolean;
  stickX: number;
  stickY: number;
  x: number;
  y: number;
};

type NativeGamepadState = {
  bridgeAvailable: boolean;
  buttons: number;
  connected: boolean;
  index: number;
  leftTrigger: number;
  leftX: number;
  leftY: number;
  packet: number;
  rightTrigger: number;
  rightX: number;
  rightY: number;
  source: "xinput";
};

const EMPTY_NATIVE_GAMEPAD_STATE: NativeGamepadState = {
  bridgeAvailable: false,
  buttons: 0,
  connected: false,
  index: 0,
  leftTrigger: 0,
  leftX: 0,
  leftY: 0,
  packet: 0,
  rightTrigger: 0,
  rightX: 0,
  rightY: 0,
  source: "xinput",
};

const XINPUT_DPAD_UP = 0x0001;
const XINPUT_DPAD_DOWN = 0x0002;
const XINPUT_DPAD_LEFT = 0x0004;
const XINPUT_DPAD_RIGHT = 0x0008;
const XINPUT_BUTTON_START = 0x0010;
const XINPUT_BUTTON_SELECT = 0x0020;
const XINPUT_BUTTON_LEFT_BUMPER = 0x0100;
const XINPUT_BUTTON_RIGHT_BUMPER = 0x0200;
const XINPUT_BUTTON_A = 0x1000;
const XINPUT_BUTTON_B = 0x2000;
const XINPUT_BUTTON_X = 0x4000;
const XINPUT_BUTTON_Y = 0x8000;

function clamp(value: number, minimum: number, maximum: number) {
  return Math.max(minimum, Math.min(maximum, value));
}

function applyGamepadDeadZone(value: number) {
  const magnitude = Math.abs(value);
  if (magnitude <= GAMEPAD_DEAD_ZONE) return 0;

  return (
    Math.sign(value) *
    clamp((magnitude - GAMEPAD_DEAD_ZONE) / (1 - GAMEPAD_DEAD_ZONE), 0, 1)
  );
}

function normalizeXInputAxis(value: number) {
  return clamp(value < 0 ? value / 32768 : value / 32767, -1, 1);
}

function getNativeGamepadInput(state: NativeGamepadState): GamepadInput {
  if (!state.connected) {
    return {
      acceleratePressed: false,
      actionPressed: false,
      backPressed: false,
      confirmPressed: false,
      connected: false,
      cursorX: 0,
      cursorY: 0,
      dpadX: 0,
      dpadY: 0,
      diagnostic: null,
      gamepad: null,
      hotbarUsePressed: false,
      label: null,
      leftBumperPressed: false,
      leftTriggerPressed: false,
      rightBumperPressed: false,
      rightTriggerPressed: false,
      secondaryActionPressed: false,
      selectPressed: false,
      startPressed: false,
      stickX: 0,
      stickY: 0,
      x: 0,
      y: 0,
    };
  }

  const dpadX =
    Number((state.buttons & XINPUT_DPAD_RIGHT) !== 0) -
    Number((state.buttons & XINPUT_DPAD_LEFT) !== 0);
  const dpadY =
    Number((state.buttons & XINPUT_DPAD_DOWN) !== 0) -
    Number((state.buttons & XINPUT_DPAD_UP) !== 0);
  const leftX = applyGamepadDeadZone(normalizeXInputAxis(state.leftX));
  const leftY = applyGamepadDeadZone(-normalizeXInputAxis(state.leftY));
  const rightX = applyGamepadDeadZone(normalizeXInputAxis(state.rightX));
  const rightY = applyGamepadDeadZone(-normalizeXInputAxis(state.rightY));
  const actionPressed =
    (state.buttons & (XINPUT_BUTTON_A | XINPUT_BUTTON_X)) !== 0;

  return {
    acceleratePressed:
      state.leftTrigger / 255 >= GAMEPAD_TRIGGER_ACTIVE_THRESHOLD,
    actionPressed,
    backPressed: (state.buttons & XINPUT_BUTTON_B) !== 0,
    confirmPressed: (state.buttons & XINPUT_BUTTON_A) !== 0,
    connected: true,
    cursorX: rightX,
    cursorY: rightY,
    dpadX,
    dpadY,
    diagnostic: `XInput · L ${leftX.toFixed(2)}, ${leftY.toFixed(2)} · R ${rightX.toFixed(2)}, ${rightY.toFixed(2)} · A/X ${actionPressed ? "ON" : "OFF"}`,
    gamepad: null,
    hotbarUsePressed: (state.buttons & XINPUT_BUTTON_Y) !== 0,
    label: `Windows XInput Controller ${state.index + 1}`,
    leftBumperPressed: (state.buttons & XINPUT_BUTTON_LEFT_BUMPER) !== 0,
    leftTriggerPressed:
      state.leftTrigger / 255 >= GAMEPAD_TRIGGER_ACTIVE_THRESHOLD,
    rightBumperPressed: (state.buttons & XINPUT_BUTTON_RIGHT_BUMPER) !== 0,
    rightTriggerPressed:
      state.rightTrigger / 255 >= GAMEPAD_TRIGGER_ACTIVE_THRESHOLD,
    secondaryActionPressed: (state.buttons & XINPUT_BUTTON_X) !== 0,
    selectPressed: (state.buttons & XINPUT_BUTTON_SELECT) !== 0,
    startPressed: (state.buttons & XINPUT_BUTTON_START) !== 0,
    stickX: leftX,
    stickY: leftY,
    x: leftX,
    y: leftY,
  };
}

function getGamepadInput(): GamepadInput {
  if (typeof navigator.getGamepads !== "function") {
    return {
      acceleratePressed: false,
      actionPressed: false,
      backPressed: false,
      confirmPressed: false,
      connected: false,
      cursorX: 0,
      cursorY: 0,
      dpadX: 0,
      dpadY: 0,
      diagnostic: null,
      gamepad: null,
      hotbarUsePressed: false,
      label: null,
      leftBumperPressed: false,
      leftTriggerPressed: false,
      rightBumperPressed: false,
      rightTriggerPressed: false,
      secondaryActionPressed: false,
      selectPressed: false,
      startPressed: false,
      stickX: 0,
      stickY: 0,
      x: 0,
      y: 0,
    };
  }

  const gamepads = navigator.getGamepads();
  const gamepad = Array.from(gamepads).find(
    (candidate): candidate is Gamepad => candidate !== null,
  );

  if (!gamepad) {
    return {
      acceleratePressed: false,
      actionPressed: false,
      backPressed: false,
      confirmPressed: false,
      connected: false,
      cursorX: 0,
      cursorY: 0,
      dpadX: 0,
      dpadY: 0,
      diagnostic: null,
      gamepad: null,
      hotbarUsePressed: false,
      label: null,
      leftBumperPressed: false,
      rightBumperPressed: false,
      secondaryActionPressed: false,
      selectPressed: false,
      startPressed: false,
      stickX: 0,
      stickY: 0,
      x: 0,
      y: 0,
    };
  }

  const dpadX =
    Number(gamepad.buttons[15]?.pressed) - Number(gamepad.buttons[14]?.pressed);
  const dpadY =
    Number(gamepad.buttons[13]?.pressed) - Number(gamepad.buttons[12]?.pressed);

  return {
    acceleratePressed:
      (gamepad.buttons[6]?.value ?? 0) >= GAMEPAD_TRIGGER_ACTIVE_THRESHOLD ||
      Boolean(gamepad.buttons[6]?.pressed),
    actionPressed:
      Boolean(gamepad.buttons[0]?.pressed) ||
      Boolean(gamepad.buttons[2]?.pressed),
    backPressed: Boolean(gamepad.buttons[1]?.pressed),
    confirmPressed: Boolean(gamepad.buttons[0]?.pressed),
    connected: true,
    cursorX: applyGamepadDeadZone(gamepad.axes[2] ?? 0),
    cursorY: applyGamepadDeadZone(gamepad.axes[3] ?? 0),
    dpadX,
    dpadY,
    diagnostic: null,
    gamepad,
    hotbarUsePressed: Boolean(gamepad.buttons[3]?.pressed),
    label: gamepad.id || `Gamepad ${gamepad.index + 1}`,
    leftBumperPressed: Boolean(gamepad.buttons[4]?.pressed),
    leftTriggerPressed:
      (gamepad.buttons[6]?.value ?? 0) >= GAMEPAD_TRIGGER_ACTIVE_THRESHOLD ||
      Boolean(gamepad.buttons[6]?.pressed),
    rightBumperPressed: Boolean(gamepad.buttons[5]?.pressed),
    rightTriggerPressed:
      (gamepad.buttons[7]?.value ?? 0) >= GAMEPAD_TRIGGER_ACTIVE_THRESHOLD ||
      Boolean(gamepad.buttons[7]?.pressed),
    secondaryActionPressed: Boolean(gamepad.buttons[2]?.pressed),
    selectPressed: Boolean(gamepad.buttons[8]?.pressed),
    startPressed: Boolean(gamepad.buttons[9]?.pressed),
    stickX: applyGamepadDeadZone(gamepad.axes[0] ?? 0),
    stickY: applyGamepadDeadZone(gamepad.axes[1] ?? 0),
    x: applyGamepadDeadZone(gamepad.axes[0] ?? 0),
    y: applyGamepadDeadZone(gamepad.axes[1] ?? 0),
  };
}

function getDirection(x: number, y: number): Direction {
  const absoluteX = Math.abs(x);
  const absoluteY = Math.abs(y);

  if (absoluteX <= absoluteY * CARDINAL_DIRECTION_TOLERANCE) {
    return y < 0 ? "N" : "S";
  }
  if (absoluteY <= absoluteX * CARDINAL_DIRECTION_TOLERANCE) {
    return x > 0 ? "E" : "W";
  }
  if (x > 0) return y < 0 ? "NE" : "SE";
  return y < 0 ? "NW" : "SW";
}

function getDirectionVector(direction: Direction): Point {
  const diagonal = Math.SQRT1_2;
  return {
    N: { x: 0, y: -1 },
    NE: { x: diagonal, y: -diagonal },
    E: { x: 1, y: 0 },
    SE: { x: diagonal, y: diagonal },
    S: { x: 0, y: 1 },
    SW: { x: -diagonal, y: diagonal },
    W: { x: -1, y: 0 },
    NW: { x: -diagonal, y: -diagonal },
  }[direction];
}

function getMovementGuideContact(point: Point, radius: number) {
  let nearest:
    | { guide: MovementGuide; nearest: Point; tangent: Point; distance: number }
    | null = null;

  for (const guide of SCENE_MOVEMENT_GUIDES) {
    const activationRadius = (guide.width ?? 36) / 2 + radius;
    for (let index = 0; index < guide.points.length - 1; index += 1) {
      const start = guide.points[index];
      const end = guide.points[index + 1];
      const contact = distanceToSegment(point, start, end);
      if (contact.distance > activationRadius) continue;
      const segmentLength = Math.hypot(end.x - start.x, end.y - start.y);
      if (segmentLength <= Number.EPSILON) continue;
      if (!nearest || contact.distance < nearest.distance) {
        nearest = {
          guide,
          nearest: contact.nearest,
          tangent: {
            x: (end.x - start.x) / segmentLength,
            y: (end.y - start.y) / segmentLength,
          },
          distance: contact.distance,
        };
      }
    }
  }

  return nearest;
}

/** 游標是否落在地上道具 3D 箱體的畫面範圍內（箱體比舊的點擊圓高，頂面會超出圓形範圍） */
function isPointOnWorldItemIcon(point: Point, interactable: SceneInteractable) {
  if (!interactable.worldItemKind || !interactable.itemId || !interactable.position) return false;
  const item = ITEM_BY_ID.get(interactable.itemId);
  const bounds = item ? getWorldItemIconBounds(item) : null;
  if (!bounds) return false;
  const padding = 2;
  const localX = (point.x - interactable.position.x) / WORLD_ITEM_ICON_SCALE;
  const localY = (point.y - interactable.position.y - WORLD_ITEM_ICON_GROUND_OFFSET) / WORLD_ITEM_ICON_SCALE;
  return localX >= bounds.left - padding && localX <= bounds.right + padding &&
    localY >= bounds.top - padding && localY <= bounds.bottom + padding;
}

function findInteractableAt(
  point: Point,
  interactables: readonly SceneInteractable[],
  collectedWorldItems?: ReadonlySet<string>,
  isSelectable: (interactable: SceneInteractable) => boolean = () => true,
  /** 額外的點擊範圍，例如對話綁定的 NPC 身體 */
  isPointOnActor: (point: Point, interactable: SceneInteractable) => boolean = () => false,
): SceneInteractable | null {
  const candidates: Array<{
    interactable: SceneInteractable;
    distance: number;
    sourceIndex: number;
  }> = [];

  interactables.forEach((interactable, sourceIndex) => {
    if (!isSelectable(interactable)) return;
    if (
      interactable.worldItemKind === "placed" &&
      interactable.worldItemId &&
      collectedWorldItems?.has(interactable.worldItemId)
    ) {
      return;
    }
    if (interactable.points && interactable.points.length >= 3) {
      if (pointInPolygon(point, interactable.body3d ?? interactable.points) || isPointOnActor(point, interactable)) {
        candidates.push({ interactable, distance: 0, sourceIndex });
      }
      return;
    }
    if (!interactable.position) return;
    const distance = Math.hypot(point.x - interactable.position.x, point.y - interactable.position.y);
    if (distance <= (interactable.pickRadius ?? 32)) {
      candidates.push({ interactable, distance, sourceIndex });
    } else if (isPointOnWorldItemIcon(point, interactable)) {
      candidates.push({ interactable, distance, sourceIndex });
    }
  });

  candidates.sort(
    (left, right) =>
      left.distance - right.distance || right.sourceIndex - left.sourceIndex,
  );
  return selectPreferredInteractionTarget(
    candidates.map((candidate) => candidate.interactable),
  );
}

function findInteractableTouching(
  point: Point,
  radius: number,
  interactables: readonly SceneInteractable[],
  collectedWorldItems?: ReadonlySet<string>,
  isSelectable: (interactable: SceneInteractable) => boolean = () => true,
) {
  const touchingTargets = interactables.filter(
    (interactable) =>
      isSelectable(interactable) &&
      (interactable.worldItemKind !== "placed" ||
        !interactable.worldItemId ||
        !collectedWorldItems?.has(interactable.worldItemId)) &&
      isTouchingInteractable(point, radius, interactable),
  );
  return selectPreferredInteractionTarget(touchingTargets);
}

function isTouchingInteractable(
  point: Point,
  radius: number,
  interactable: SceneInteractable,
) {
  if (interactable.body3d) return getWorld3d(SCENE_DATA.sceneId)?.touching(interactable.id) ?? false;
  if (interactable.points && interactable.points.length >= 3) {
    return circleIntersectsPolygon(point, radius, interactable.points);
  }
  if (!interactable.position) return false;
  return Math.hypot(point.x - interactable.position.x, point.y - interactable.position.y) <=
    radius + (interactable.pickRadius ?? 32);
}

function getInteractableCenter(interactable: SceneInteractable): Point {
  if (interactable.points && interactable.points.length > 0) {
    return {
      x: interactable.points.reduce((sum, point) => sum + point.x, 0) / interactable.points.length,
      y: interactable.points.reduce((sum, point) => sum + point.y, 0) / interactable.points.length,
    };
  }
  return interactable.position ?? { x: 0, y: 0 };
}

function getInteractionTweenPoint(interactable: SceneInteractable): Point {
  return selectInteractionFeedbackPoint(
    interactable.interactionHintPoint,
    getInteractableCenter(interactable),
  );
}

function getInteractionPoints(
  interactable: SceneInteractable,
): readonly InteractionPoint[] {
  if (interactable.interactionPoints?.length) {
    return interactable.interactionPoints;
  }
  return interactable.interactionPoint ? [interactable.interactionPoint] : [];
}

function findNearestInteractionPoint(
  interactable: SceneInteractable,
  origin: Point,
): InteractionPoint | undefined {
  const points = getInteractionPoints(interactable);
  let nearest = points[0];
  let nearestDistanceSquared = Number.POSITIVE_INFINITY;

  for (const point of points) {
    const deltaX = point.x - origin.x;
    const deltaY = point.y - origin.y;
    const distanceSquared = deltaX * deltaX + deltaY * deltaY;
    if (distanceSquared < nearestDistanceSquared) {
      nearest = point;
      nearestDistanceSquared = distanceSquared;
    }
  }

  return nearest;
}

function distanceToSegment(point: Point, start: Point, end: Point) {
  const segmentX = end.x - start.x;
  const segmentY = end.y - start.y;
  const lengthSquared = segmentX * segmentX + segmentY * segmentY;
  const rawT =
    lengthSquared === 0
      ? 0
      : ((point.x - start.x) * segmentX +
          (point.y - start.y) * segmentY) /
        lengthSquared;
  const t = clamp(rawT, 0, 1);
  const nearest = {
    x: start.x + segmentX * t,
    y: start.y + segmentY * t,
  };

  return {
    distance: Math.hypot(point.x - nearest.x, point.y - nearest.y),
    nearest,
    isCorner: t <= 0.001 || t >= 0.999,
  };
}

function pointInPolygon(point: Point, polygon: Point[]) {
  let inside = false;

  for (
    let current = 0, previous = polygon.length - 1;
    current < polygon.length;
    previous = current, current += 1
  ) {
    const start = polygon[previous];
    const end = polygon[current];

    if (distanceToSegment(point, start, end).distance < 0.01) return true;

    const crosses =
      end.y > point.y !== start.y > point.y &&
      point.x <
        ((start.x - end.x) * (point.y - end.y)) /
          (start.y - end.y || Number.EPSILON) +
          end.x;

    if (crosses) inside = !inside;
  }

  return inside;
}

function pointInNavMesh(point: Point) {
  return NAV_REGIONS.some((region) => pointInPolygon(point, region));
}

function circleIntersectsPolygon(
  center: Point,
  radius: number,
  polygon: Point[],
) {
  if (pointInPolygon(center, polygon)) return true;

  for (let index = 0; index < polygon.length; index += 1) {
    const next = (index + 1) % polygon.length;
    if (
      distanceToSegment(center, polygon[index], polygon[next]).distance <
      radius
    ) {
      return true;
    }
  }

  return false;
}

function circleIntersectsCollider(
  center: Point,
  radius: number,
  collider: SceneCollider,
) {
  if (collider.kind === "circle") {
    return (
      Math.hypot(center.x - collider.x, center.y - collider.y) <
      radius + collider.radius
    );
  }

  return circleIntersectsPolygon(center, radius, collider.points);
}

function getCollisionCenter(footPoint: Point, radius: number): Point {
  return { x: footPoint.x, y: footPoint.y - radius };
}

function isWalkable(footPoint: Point, radius: number) {
  const world3d = getWorld3d(SCENE_DATA.sceneId);
  if (world3d) return world3d.walkable(footPoint);
  const center = getCollisionCenter(footPoint, radius);
  const boundarySamples = 16;

  if (!pointInNavMesh(center)) return false;

  for (let index = 0; index < boundarySamples; index += 1) {
    const angle = (index / boundarySamples) * Math.PI * 2;
    if (
      !pointInNavMesh({
        x: center.x + Math.cos(angle) * radius,
        y: center.y + Math.sin(angle) * radius,
      })
    ) {
      return false;
    }
  }

  return !SCENE_COLLIDERS.some((collider) =>
    circleIntersectsCollider(center, radius, collider),
  );
}

/** 道具能不能放在這裡（3D 版：與角色同一個房間的地板；visibleOnly 時還要沒有被牆擋住） */
function canPlaceWorldItemAt(point: Point, visibleOnly: boolean) {
  const world3d = getWorld3d(SCENE_DATA.sceneId);
  return world3d
    ? world3d.reachable(point) && (!visibleOnly || world3d.inSight(point))
    : isWalkable(point, 8);
}

function findNearestSafeItemPointPosition(itemPoint: Point): Point {
  const origin = { x: itemPoint.x, y: itemPoint.y };
  if (isWalkable(origin, 8)) return origin;
  for (const distance of [10, 18, 28, 40, 56, 76, 100]) {
    for (let step = 0; step < 24; step += 1) {
      const angle = (step / 24) * Math.PI * 2;
      const candidate = {
        x: clamp(origin.x + Math.cos(angle) * distance, 0, WORLD.width),
        y: clamp(origin.y + Math.sin(angle) * distance, 0, WORLD.height),
      };
      if (isWalkable(candidate, 8)) return candidate;
    }
  }
  return origin;
}

const DROP_DIRECTIONS: readonly Direction[] = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];

function findDroppedWorldItemPlacement(
  origin: Point,
  facing: Direction,
  playerRadius: number,
  existingItems: readonly DroppedWorldItem[],
  /** 3D 版：先找看得見的地板，附近都沒有才放在被牆擋住的地方 */
  search: "visible" | "visible-ahead" | "any" = "visible",
): { position: Point; interactionPoint: Point & { facing: Direction } } | null {
  const forward = getDirectionVector(facing);
  const side = { x: -forward.y, y: forward.x };
  const lateralSteps = [0, 1, -1, 2, -2, 3, -3];
  const randomizedDistanceBoost = getWorldItemThrowDistanceBoost();
  const distanceBoosts = [randomizedDistanceBoost, 8, 16, 24];

  for (const distanceBoost of distanceBoosts) {
    for (let ring = 0; ring < 4; ring += 1) {
      const forwardDistance = 48 + distanceBoost + ring * 26;
      for (const lateralStep of lateralSteps) {
        const lateralDistance = lateralStep * 28;
        const position = {
          x: origin.x + forward.x * forwardDistance + side.x * lateralDistance,
          y: origin.y + forward.y * forwardDistance + side.y * lateralDistance,
        };
        if (!canPlaceWorldItemAt(position, search !== "any")) continue;
        if (
          existingItems.some(
            (item) =>
              Math.hypot(
                item.position.x - position.x,
                item.position.y - position.y,
              ) < 24,
          )
        ) {
          continue;
        }

        const directionFromOrigin = {
          x: position.x - origin.x,
          y: position.y - origin.y,
        };
        const distanceFromOrigin = Math.max(
          Number.EPSILON,
          Math.hypot(directionFromOrigin.x, directionFromOrigin.y),
        );
        const interactionPoint = {
          x: position.x - (directionFromOrigin.x / distanceFromOrigin) * 34,
          y: position.y - (directionFromOrigin.y / distanceFromOrigin) * 34,
        };
        if (!isWalkable(interactionPoint, playerRadius)) continue;

        return {
          position,
          interactionPoint: {
            ...interactionPoint,
            facing: getDirection(
              position.x - interactionPoint.x,
              position.y - interactionPoint.y,
            ),
          },
        };
      }
    }
  }
  if (search === "visible" && getWorld3d(SCENE_DATA.sceneId)) {
    const ahead = DROP_DIRECTIONS.indexOf(facing);
    for (const turn of [1, -1, 2, -2, 3, -3, 4]) {
      const placement = findDroppedWorldItemPlacement(
        origin, DROP_DIRECTIONS[(ahead + turn + 8) % 8], playerRadius, existingItems, "visible-ahead",
      );
      if (placement) return placement;
    }
    return findDroppedWorldItemPlacement(origin, facing, playerRadius, existingItems, "any");
  }
  return null;
}

function findSpawnedWorldItemPlacement(
  origin: Point,
  playerRadius: number,
  existingItems: readonly DroppedWorldItem[],
  visibleOnly = true,
): { position: Point; landing: Point; interactionPoint: Point & { facing: Direction } } | null {
  const seedAngle = Math.random() * Math.PI * 2;
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));

  // 互動提示點可能位於礦石或其他物件的圖形範圍內。拋物線本身可以
  // 越過物件，因此只要求最終落點與角色接近點可行走，不把空中的
  // 中途落點誤判成必須可行走的位置。
  const distanceBoost = getWorldItemThrowDistanceBoost();
  const finalDistances = [68, 84, 102, 122, 146, 174].map(
    (distance) => distance + distanceBoost,
  );
  const approachDistances = [34, 44, 54, 66];
  const approachAngleOffsets = [
    Math.PI,
    Math.PI * 0.75,
    Math.PI * 1.25,
    Math.PI * 0.5,
    Math.PI * 1.5,
    0,
  ];

  for (const finalDistance of finalDistances) {
    for (let attempt = 0; attempt < 24; attempt += 1) {
      const angle = seedAngle + attempt * goldenAngle;
      const direction = { x: Math.cos(angle), y: Math.sin(angle) };
      const slideDistance = 20;
      const landingDistance = Math.max(24, finalDistance - slideDistance);
      const landing = {
        x: origin.x + direction.x * landingDistance,
        y: origin.y + direction.y * landingDistance,
      };
      const position = {
        x: origin.x + direction.x * finalDistance,
        y: origin.y + direction.y * finalDistance,
      };
      if (!canPlaceWorldItemAt(position, visibleOnly)) continue;
      if (
        existingItems.some(
          (item) =>
            Math.hypot(
              item.position.x - position.x,
              item.position.y - position.y,
            ) < 24,
        )
      ) {
        continue;
      }

      for (const approachDistance of approachDistances) {
        for (const angleOffset of approachAngleOffsets) {
          const approachAngle = angle + angleOffset;
          const interactionPoint = {
            x: position.x + Math.cos(approachAngle) * approachDistance,
            y: position.y + Math.sin(approachAngle) * approachDistance,
          };
          if (!isWalkable(interactionPoint, playerRadius)) continue;

          return {
            position,
            landing,
            interactionPoint: {
              ...interactionPoint,
              facing: getDirection(
                position.x - interactionPoint.x,
                position.y - interactionPoint.y,
              ),
            },
          };
        }
      }
    }
  }

  // 3D 版附近都被牆擋住時，退回看不見但走得到的地板
  if (visibleOnly && getWorld3d(SCENE_DATA.sceneId)) {
    return findSpawnedWorldItemPlacement(origin, playerRadius, existingItems, false);
  }
  return null;
}

function hasWalkableLine(start: Point, end: Point, radius: number) {
  const distance = Math.hypot(end.x - start.x, end.y - start.y);
  const steps = Math.max(
    1,
    Math.ceil(distance / (PATHFINDING_GRID_SIZE * 0.45)),
  );

  for (let step = 1; step <= steps; step += 1) {
    const progress = step / steps;
    if (
      !isWalkable(
        {
          x: start.x + (end.x - start.x) * progress,
          y: start.y + (end.y - start.y) * progress,
        },
        radius,
      )
    ) {
      return false;
    }
  }

  return true;
}

function findPath(start: Point, requestedTarget: Point, radius: number) {
  const columns = Math.floor(WORLD.width / PATHFINDING_GRID_SIZE) + 1;
  const rows = Math.floor(WORLD.height / PATHFINDING_GRID_SIZE) + 1;
  const clampedTarget = {
    x: clamp(requestedTarget.x, 0, WORLD.width),
    y: clamp(requestedTarget.y, 0, WORLD.height),
  };

  if (
    isWalkable(clampedTarget, radius) &&
    hasWalkableLine(start, clampedTarget, radius)
  ) {
    return [clampedTarget];
  }

  const getGridPoint = (column: number, row: number): Point => ({
    x: clamp(column * PATHFINDING_GRID_SIZE, 0, WORLD.width),
    y: clamp(row * PATHFINDING_GRID_SIZE, 0, WORLD.height),
  });
  const getIndex = (column: number, row: number) => row * columns + column;
  const getGridNode = (index: number) => ({
    column: index % columns,
    row: Math.floor(index / columns),
  });
  const gridWalkability = new Map<number, boolean>();
  const isGridWalkable = (column: number, row: number) => {
    const index = getIndex(column, row);
    const cached = gridWalkability.get(index);
    if (cached !== undefined) return cached;

    const walkable = isWalkable(getGridPoint(column, row), radius);
    gridWalkability.set(index, walkable);
    return walkable;
  };

  const findNearestNode = (point: Point) => {
    let nearestIndex = -1;
    let nearestDistanceSquared = Number.POSITIVE_INFINITY;

    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        const gridPoint = getGridPoint(column, row);
        const deltaX = gridPoint.x - point.x;
        const deltaY = gridPoint.y - point.y;
        const distanceSquared = deltaX * deltaX + deltaY * deltaY;

        if (
          distanceSquared < nearestDistanceSquared &&
          isGridWalkable(column, row)
        ) {
          nearestIndex = getIndex(column, row);
          nearestDistanceSquared = distanceSquared;
        }
      }
    }

    return nearestIndex;
  };

  const startIndex = findNearestNode(start);
  const targetIndex = findNearestNode(clampedTarget);
  if (startIndex < 0 || targetIndex < 0) return null;

  const open = new Set<number>([startIndex]);
  const closed = new Set<number>();
  const cameFrom = new Map<number, number>();
  const pathCost = new Map<number, number>([[startIndex, 0]]);
  const estimatedCost = new Map<number, number>();
  const targetNode = getGridNode(targetIndex);
  const targetGridPoint = getGridPoint(targetNode.column, targetNode.row);
  const directions = [
    { x: -1, y: 0 },
    { x: 1, y: 0 },
    { x: 0, y: -1 },
    { x: 0, y: 1 },
    { x: -1, y: -1 },
    { x: 1, y: -1 },
    { x: -1, y: 1 },
    { x: 1, y: 1 },
  ];

  const heuristic = (point: Point) =>
    Math.hypot(point.x - targetGridPoint.x, point.y - targetGridPoint.y);

  estimatedCost.set(
    startIndex,
    heuristic(
      getGridPoint(
        getGridNode(startIndex).column,
        getGridNode(startIndex).row,
      ),
    ),
  );

  while (open.size > 0) {
    let currentIndex = -1;
    let lowestEstimatedCost = Number.POSITIVE_INFINITY;

    for (const candidateIndex of open) {
      const candidateCost =
        estimatedCost.get(candidateIndex) ?? Number.POSITIVE_INFINITY;
      if (candidateCost < lowestEstimatedCost) {
        currentIndex = candidateIndex;
        lowestEstimatedCost = candidateCost;
      }
    }

    if (currentIndex === targetIndex) {
      const reversedPath: Point[] = [];
      let pathIndex = currentIndex;

      while (pathIndex !== startIndex) {
        const node = getGridNode(pathIndex);
        reversedPath.push(getGridPoint(node.column, node.row));
        const previousIndex = cameFrom.get(pathIndex);
        if (previousIndex === undefined) return null;
        pathIndex = previousIndex;
      }

      const startNode = getGridNode(startIndex);
      const rawPath = [
        start,
        getGridPoint(startNode.column, startNode.row),
        ...reversedPath.reverse(),
      ];

      if (
        isWalkable(clampedTarget, radius) &&
        hasWalkableLine(rawPath[rawPath.length - 1], clampedTarget, radius)
      ) {
        rawPath.push(clampedTarget);
      }

      const smoothedPath: Point[] = [rawPath[0]];
      let anchorIndex = 0;

      while (anchorIndex < rawPath.length - 1) {
        let nextIndex = rawPath.length - 1;
        while (
          nextIndex > anchorIndex + 1 &&
          !hasWalkableLine(
            rawPath[anchorIndex],
            rawPath[nextIndex],
            radius,
          )
        ) {
          nextIndex -= 1;
        }

        smoothedPath.push(rawPath[nextIndex]);
        anchorIndex = nextIndex;
      }

      return smoothedPath.slice(1);
    }

    if (currentIndex < 0) break;
    open.delete(currentIndex);
    closed.add(currentIndex);

    const currentNode = getGridNode(currentIndex);
    const currentCost = pathCost.get(currentIndex) ?? Number.POSITIVE_INFINITY;

    for (const direction of directions) {
      const neighborColumn = currentNode.column + direction.x;
      const neighborRow = currentNode.row + direction.y;
      if (
        neighborColumn < 0 ||
        neighborColumn >= columns ||
        neighborRow < 0 ||
        neighborRow >= rows
      ) {
        continue;
      }

      const neighborIndex = getIndex(neighborColumn, neighborRow);
      if (closed.has(neighborIndex)) continue;

      const neighborPoint = getGridPoint(neighborColumn, neighborRow);
      if (!isGridWalkable(neighborColumn, neighborRow)) continue;

      const isDiagonal = direction.x !== 0 && direction.y !== 0;
      if (
        isDiagonal &&
        (!isGridWalkable(
          currentNode.column + direction.x,
          currentNode.row,
        ) ||
          !isGridWalkable(
            currentNode.column,
            currentNode.row + direction.y,
          ))
      ) {
        continue;
      }

      const tentativeCost =
        currentCost + PATHFINDING_GRID_SIZE * (isDiagonal ? Math.SQRT2 : 1);
      if (
        tentativeCost >=
        (pathCost.get(neighborIndex) ?? Number.POSITIVE_INFINITY)
      ) {
        continue;
      }

      cameFrom.set(neighborIndex, currentIndex);
      pathCost.set(neighborIndex, tentativeCost);
      estimatedCost.set(
        neighborIndex,
        tentativeCost + heuristic(neighborPoint),
      );
      open.add(neighborIndex);
    }
  }

  return null;
}

/**
 * NPC 移動路線的尋路：與主角相同的 NavMesh＋碰撞，但不算 NPC 的阻擋圈
 * （自己腳下的圈會擋住自己；其他 NPC 站的位置由劇情走位自行避開）。
 */
function findNpcRoute(start: Point, target: Point, radius: number) {
  const previous = SCENE_COLLIDERS;
  const others = [...DYNAMIC_SCENE_COLLIDER_SOURCES].filter(([source]) => source !== "npc").flatMap(([, colliders]) => colliders);
  SCENE_COLLIDERS = others.length ? [...STATIC_SCENE_COLLIDERS, ...others] : STATIC_SCENE_COLLIDERS;
  try {
    return findPath(start, target, radius);
  } finally {
    SCENE_COLLIDERS = previous;
  }
}

function getColliderContact(center: Point, collider: SceneCollider) {
  if (collider.kind === "circle") {
    const deltaX = center.x - collider.x;
    const deltaY = center.y - collider.y;
    const centerDistance = Math.hypot(deltaX, deltaY);

    if (centerDistance <= 0.001) return null;

    return {
      distance: centerDistance - collider.radius,
      normal: {
        x: deltaX / centerDistance,
        y: deltaY / centerDistance,
      },
      isCorner: true,
    };
  }

  if (pointInPolygon(center, collider.points)) return null;

  let nearestContact:
    | {
        distance: number;
        nearest: Point;
        isCorner: boolean;
      }
    | undefined;

  for (let index = 0; index < collider.points.length; index += 1) {
    const next = (index + 1) % collider.points.length;
    const candidate = distanceToSegment(
      center,
      collider.points[index],
      collider.points[next],
    );

    if (!nearestContact || candidate.distance < nearestContact.distance) {
      nearestContact = candidate;
    }
  }

  if (!nearestContact || nearestContact.distance <= 0.001) return null;

  return {
    distance: nearestContact.distance,
    normal: {
      x: (center.x - nearestContact.nearest.x) / nearestContact.distance,
      y: (center.y - nearestContact.nearest.y) / nearestContact.distance,
    },
    isCorner: nearestContact.isCorner,
  };
}

function getCollisionSlidePosition(
  currentFootPoint: Point,
  desiredFootPoint: Point,
  radius: number,
  velocity: Point,
  distance: number,
  assistance: number,
) {
  const currentCenter = getCollisionCenter(currentFootPoint, radius);
  const center = getCollisionCenter(desiredFootPoint, radius);
  const slideStrength = clamp(0.75 + assistance * 0.5, 0.8, 1.15);

  for (const collider of SCENE_COLLIDERS) {
    if (!circleIntersectsCollider(center, radius, collider)) continue;

    const contact =
      getColliderContact(currentCenter, collider) ??
      getColliderContact(center, collider);
    if (!contact) continue;

    const inwardMotion =
      velocity.x * contact.normal.x + velocity.y * contact.normal.y;
    if (inwardMotion >= -0.001) continue;

    const tangentMotion = {
      x: velocity.x - contact.normal.x * inwardMotion,
      y: velocity.y - contact.normal.y * inwardMotion,
    };
    const tangentLength = Math.hypot(tangentMotion.x, tangentMotion.y);
    if (tangentLength <= 0.02) continue;

    const slideDistance =
      distance * clamp(tangentLength * slideStrength, 0, 1);
    const clearance = Math.max(0, radius + 0.45 - contact.distance);
    const slidePosition = {
      x:
        currentFootPoint.x +
        (tangentMotion.x / tangentLength) * slideDistance +
        contact.normal.x * clearance,
      y:
        currentFootPoint.y +
        (tangentMotion.y / tangentLength) * slideDistance +
        contact.normal.y * clearance,
    };

    if (isWalkable(slidePosition, radius)) return slidePosition;
  }

  const maximumSteeringAngle =
    ((35 + clamp(assistance, 0, 1) * 53) * Math.PI) / 180;
  const steeringSteps = 8;

  for (let step = 1; step <= steeringSteps; step += 1) {
    const angle = (maximumSteeringAngle * step) / steeringSteps;

    for (const direction of [-1, 1]) {
      const rotation = angle * direction;
      const cosine = Math.cos(rotation);
      const sine = Math.sin(rotation);
      const steeredVelocity = {
        x: velocity.x * cosine - velocity.y * sine,
        y: velocity.x * sine + velocity.y * cosine,
      };
      const slidePosition = {
        x: currentFootPoint.x + steeredVelocity.x * distance,
        y: currentFootPoint.y + steeredVelocity.y * distance,
      };

      if (isWalkable(slidePosition, radius)) return slidePosition;
    }
  }

  return null;
}

/** 劇情演出在遊戲迴圈這一側的操作（鏡頭、NPC、主角、遊戲時間計時）；由遊戲迴圈的 effect 提供 */
type CutsceneWorldApi = {
  prepare: (cutscene: Cutscene) => void;
  wait: (seconds: number) => Promise<void>;
  cameraMove: (step: CutsceneStep, instant: boolean) => Promise<void>;
  cameraReturn: (durationSeconds: number, instant: boolean) => Promise<void>;
  endCamera: (instant: boolean) => void;
  npcAction: (step: CutsceneStep, instant: boolean) => Promise<void>;
  settleNpcAction: (npcId: string) => void;
  npcWalk: (npcId: string, instant: boolean) => Promise<void>;
  settleNpcWalk: (npcId: string) => void;
  npcFace: (npcId: string, facing: NpcDirection) => void;
  npcVisible: (npcId: string, visible: boolean, durationSeconds: number, instant: boolean) => Promise<void>;
  settleNpcVisible: (npcId: string) => void;
  playerFace: (facing: Direction) => void;
};

/** dialogueZoom 傳 1＝不計對話的鏡頭遠近 */
function getSceneZoom(viewportWidth: number, viewportHeight: number, dialogueZoom = dialogueZoomFactor) {
  // 窄螢幕手機：地圖也依螢幕短邊等比縮小，與 412 寬手機看到的範圍比例一致（見 getPhoneDensityFactor）
  const baseZoom = clamp(
    Math.min(viewportWidth / 920, viewportHeight / 650),
    1.08,
    1.45,
  ) * getPhoneDensityFactor();
  // 全螢幕等非 16:9 畫面可能比地圖還寬／高：放大到可視範圍不超過地圖，
  // 避免露出地圖外的空白或相鄰場景（一般 16:9 舞台不受影響）
  const coverZoom = Math.max(viewportWidth / WORLD.width, viewportHeight / WORLD.height);
  // 對話把鏡頭拉遠時，最遠也只到剛好蓋滿畫面
  return Math.max(Math.max(baseZoom, coverZoom) * cutsceneZoomFactor * dialogueZoom, coverZoom);
}

/** 劇情演出的鏡頭縮放倍率（1＝一般）；由演出的「鏡頭移動」步驟在遊戲迴圈中漸變，所有座標換算一起套用 */
let cutsceneZoomFactor = 1;
/** 對話中每句台詞設定的鏡頭遠近（1＝一般），與演出的倍率相乘；在遊戲迴圈中漸變 */
let dialogueZoomFactor = 1;

/** 攝影機焦點：腳底往上多少比例的角色高度（0 = 腳底、0.5 = 身體中間）。手機畫面較矮，角色需更置中 */
const CAMERA_FOCUS_HEIGHT_RATIO_DESKTOP = 0.25;
const CAMERA_FOCUS_HEIGHT_RATIO_MOBILE = 0.45;

/** 鏡頭要拍的位置：以沒有對話縮放時的位置為準，對話拉近拉遠只在原地縮放，不會再往靠邊的角色移過去 */
function getCameraTarget(focus: Point, viewportWidth: number, viewportHeight: number): Point {
  const standardZoom = getSceneZoom(viewportWidth, viewportHeight, 1);
  const zoom = getSceneZoom(viewportWidth, viewportHeight);
  return {
    x: getZoomedCameraCoordinate(focus.x, viewportWidth, WORLD.width, standardZoom, zoom),
    y: getZoomedCameraCoordinate(focus.y, viewportHeight, WORLD.height, standardZoom, zoom),
  };
}

function tracePolygon(
  context: CanvasRenderingContext2D,
  polygon: Point[],
) {
  context.beginPath();
  polygon.forEach((point, index) => {
    if (index === 0) context.moveTo(point.x, point.y);
    else context.lineTo(point.x, point.y);
  });
  context.closePath();
}

function drawMiniMapGeometry(canvas: HTMLCanvasElement) {
  const { columns, rows, mask, contours } = MINI_MAP_GEOMETRY;
  canvas.width = columns;
  canvas.height = rows;
  const context = canvas.getContext("2d");
  if (!context) return;

  const image = context.createImageData(columns, rows);
  for (let index = 0; index < mask.length; index += 1) {
    if (mask[index] !== 1) continue;
    const pixel = index * 4;
    image.data[pixel] = 97;
    image.data[pixel + 1] = 191;
    image.data[pixel + 2] = 180;
    image.data[pixel + 3] = 92;
  }
  context.putImageData(image, 0, 0);

  context.save();
  context.beginPath();
  for (const [start, end] of contours) {
    context.moveTo(start.x, start.y);
    context.lineTo(end.x, end.y);
  }
  context.strokeStyle = "rgba(244, 255, 253, 0.96)";
  context.lineWidth = 0.86;
  context.lineCap = "round";
  context.lineJoin = "round";
  context.shadowColor = "rgba(155, 255, 240, 0.62)";
  context.shadowBlur = 1.4;
  context.stroke();
  context.restore();
}

const INITIAL_SURVIVAL_STATE = createInitialSurvivalState();
/** 第二章迫降的大氣進入效果數值（預覽頁 /atmosphere-preview 調整後記在 JSON） */
const CHAPTER02_ATMOSPHERE_PARAMS: AtmosphereEntryParams = {
  ...ATMOSPHERE_ENTRY_BASE_PARAMS,
  ...(chapter02AtmosphereEntryParams as Partial<AtmosphereEntryParams>),
};

if (PREVIEW_SCENE_ID) activateSceneRuntime(SCENE_REGISTRY.get(PREVIEW_SCENE_ID)!);

/** 章節選單「3D 版」：在載入章節或存檔之前，把有 3D 空間的場景換成 3D 的站位。沒有呼叫就是原本的 2D 版 */
export function installWorld3d(world: World3d) {
  const scene = SCENE_REGISTRY.get(world.sceneId);
  if (!scene) throw new Error("找不到 3D 場景對應的地圖資料");
  registerWorld3d(world);
  const placed = placeSceneIn3d(scene, world, (WORLD3D_FRAMES as Record<string, World3dFrame>)[world.sceneId]);
  SCENE_REGISTRY.set(world.sceneId, placed);
  SCENE_NPC_CACHE.delete(world.sceneId);
  if (world.groundMask) MINI_MAP_GEOMETRY_CACHE.delete(world.sceneId);
  // 遊戲模組載入時已經先用 2D 地圖準備好預設場景
  if (SCENE_DATA.sceneId === world.sceneId) activateSceneRuntime(placed);
}

/** 地上的道具在存檔裡一律是 2D 地圖的位置（3D 版的地圖座標不同） */
const saveDroppedWorldItems = (items: readonly DroppedWorldItem[]) =>
  storeDroppedWorldItems(convertPlacedItems(items, WORLD3D_FRAMES, "2d"));
/** 讀回道具；2D 版丟的道具在 3D 場景可能落在石頭或水裡，移到旁邊走得到的地方 */
const restoreDroppedWorldItems = () =>
  convertPlacedItems(loadDroppedWorldItems(), WORLD3D_FRAMES, "3d").map((item) => {
    if (item.sceneId !== SCENE_DATA.sceneId || !getWorld3d(item.sceneId) || isWalkable(item.position, 8)) return item;
    const position = findNearestSafeItemPointPosition(item.position);
    return { ...item, position, interactionPoint: { ...item.interactionPoint, ...position } };
  });

/** Called by the lazy chapter selector before mounting any runtime or loading saved progress. */
export async function prepareChapterStart(chapter: 2 | 3) {
  const scene = SCENE_REGISTRY.get(chapter === 2 ? "ship_interior" : DEFAULT_SCENE_ID);
  if (!scene) throw new Error("找不到起始場景");
  await loadStartSceneImages(scene);
  resetStoredNewGameProgress(chapter);
  activateSceneRuntime(scene);
}

/** 讀檔後接續：畫面建立前先切到存檔的場景，角色才會站在那個場景的起點；進度由自動存檔讀回 */
export async function prepareSavedScene(sceneId: string) {
  const scene = SCENE_REGISTRY.get(sceneId);
  if (!scene) return;
  await loadStartSceneImages(scene);
  activateSceneRuntime(scene);
}

async function loadStartSceneImages(scene: SceneFile) {
  const loadImage = async (file: string) => {
    const image = new Image();
    image.src = `./maps/${file}`;
    await image.decode();
    return image;
  };
  // Wait for the map, every visible foreground and the scene's NPCs before clearing the loading screen.
  const [background, ...foregrounds] = await Promise.all([
    loadImage(scene.image.file),
    ...(scene.foregroundLayers ?? []).filter(layer => layer.visible !== false).map(async layer => ({
      file: layer.file, image: await loadImage(layer.file),
    })),
  ]);
  await preloadSceneNpcImages(scene, "facing");
  SCENE_IMAGE_CACHE.set(scene.sceneId, background as HTMLImageElement);
  for (const layer of foregrounds as { file: string; image: HTMLImageElement }[]) {
    SCENE_FOREGROUND_IMAGE_CACHE.set(layer.file, layer.image);
  }
}

export function MovementLab() {
  const itemUseResponsiveRef = useResponsiveConfirmation();
  const submissionResponsiveRef = useResponsiveConfirmation();
  const interactionIllustration = useInteractionIllustration(() => {
    void audioEventManagerRef.current?.play("signalDetectorIllustrationOpened", { restart: true }).catch(() => {
      // Audio availability must never block the illustration or dialogue flow.
    });
  });
  const illustrationController = interactionIllustration.controller;
  const [plantSuccessVisible, setPlantSuccessVisible] = useState(false);
  const plantPuzzle = usePhototropicPuzzle(() => {
    setPlantSuccessVisible(true);
    const manager = questRuntimeManagerRef.current;
    // Only a validated puzzle success completes OBJ20; ordinary interaction/exit does not.
    if (completePhototropicQuestObjective(manager, plantController.state)) {
      try { saveQuestSaveData(manager!.exportSave()); } catch { /* Retain session completion and request portable save below. */ }
    }
    requestPortableAutosaveRef.current("phototropic-solved");
  }, (inserted) => {
    // The controller has already committed placement, and the insertion
    // callback has already debited inventory; save a coherent pair now.
    if (inserted) {
      try { savePlayerInventory(playerInventoryRef.current); } catch { /* Portable save remains available. */ }
      try { questRuntimeManagerRef.current?.syncCurrentInventory(playerInventoryRef.current); } catch { /* Do not interrupt insertion. */ }
    }
    requestPortableAutosaveRef.current(inserted ? "phototropic-inserted" : "phototropic-placement");
  }, () => {
    const current = playerInventoryRef.current;
    if ((current[PLANT_GLOW_STICK_ITEM_ID] ?? 0) < 1) return false;
    const next = removeInventoryItem(current, PLANT_GLOW_STICK_ITEM_ID, 1);
    playerInventoryRef.current = next;
    setPlayerInventory(next);
    return true;
  });
  const plantController = plantPuzzle.controller;
  useEffect(() => {
    if (!plantSuccessVisible) return;
    const timer = window.setTimeout(() => setPlantSuccessVisible(false), 2600);
    return () => window.clearTimeout(timer);
  }, [plantSuccessVisible]);
  const [currentSceneId, setCurrentSceneId] = useState(SCENE_DATA.sceneId);
  const currentSceneData =
    SCENE_REGISTRY.get(currentSceneId) ?? SCENE_REGISTRY.get(PREVIEW_SCENE_ID ?? DEFAULT_SCENE_ID)!;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cursorCanvasRef = useRef<HTMLCanvasElement>(null);
  const minimapCanvasRef = useRef<HTMLCanvasElement>(null);
  const minimapPlayerMarkerRef = useRef<HTMLSpanElement>(null);
  const minimapActionRef = useRef<HTMLButtonElement>(null);
  const minimapInteractionMarkerRefs = useRef<Map<string, HTMLSpanElement>>(
    new Map(),
  );
  const gameShellRef = useRef<HTMLElement>(null);
  const survivalHudRef = useRef<HTMLElement>(null);
  const quickDockRef = useRef<HTMLElement>(null);
  const questHudRef = useRef<HTMLElement>(null);
  const blackScreenOverlayRef = useRef<BlackScreenOverlayHandle>(null);
  const blackScreenOpacityRef = useRef(255);
  const blackScreenAnimationRef = useRef<number | null>(null);
  const nativeGamepadRef = useRef<NativeGamepadState>(
    EMPTY_NATIVE_GAMEPAD_STATE,
  );
  const speedRef = useRef(DEFAULT_PLAYER_SPEED);
  const sizeRef = useRef(DEFAULT_PLAYER_SIZE);
  const playerShadowTuningRef = useRef<PlayerShadowTuning>(
    createDefaultPlayerShadowTuning(),
  );
  const savedPlayerShadowTuningRef = useRef<PlayerShadowTuning>(
    createDefaultPlayerShadowTuning(),
  );
  const playerPositionRef = useRef<Point>({ ...SPAWN });
  const playerFacingRef = useRef<Direction>(SCENE_START_FACING);
  const sceneArrivalLockedRef = useRef(false);
  const sceneTransitioningRef = useRef(false);
  const playerTeleportHandlerRef = useRef<(point: SceneTeleportPoint) => boolean>(
    () => false,
  );
  const pendingTeleportPointsRef = useRef<SceneTeleportPoint[]>([]);
  const teleportTimerIdsRef = useRef<Set<number>>(new Set());
  const collisionSlideToleranceRef = useRef(0.55);
  const showPlayerCollisionRef = useRef(false);
  const showSceneCollisionRef = useRef(false);
  const dayNightEffectEnabledRef = useRef(false);
  const bgmEnabledRef = useRef(true);
  const bgmVolumeRef = useRef<number>(DEFAULT_BGM_USER_VOLUME);
  const virtualCursorControlsEnabledRef = useRef(true);
  const questPromptInputModeRef = useRef<QuestPromptInputMode>("keyboard-mouse");
  const audioEventManagerRef = useRef<AudioEventManager | null>(null);
  // 遊戲開頭黑畫面中的對話視窗右上角提示「按 [□] 全螢幕」（僅手機版、尚未全螢幕時）；
  // 場景點亮後左下角的全螢幕鈕會出現，提示就不再顯示
  const [openingFullscreenPromptDismissed, setOpeningFullscreenPromptDismissed] = useState(false);
  const [blackScreenVisible, setBlackScreenVisible] = useState(true);
  /** 全黑中等待下一個 3D 場景載入 */
  const [sceneLoading, setSceneLoading] = useState(false);
  const deathWarningAudioReasonRef = useRef<string | null>(null);
  const gameOverAudioReasonRef = useRef<string | null>(null);
  const bgmDirectorRef = useRef<BgmDirector | null>(null);
  const plantBgm = useRef(createPhototropicBgmFlow(phase => {
    bgmDirectorRef.current?.setMinigameState(PLANT_BGM_ID, phase);
  })).current;
  const pendingBgmSubtitleRef = useRef<string | null>(null);
  const setNavTerminalMatrixScanAudioActive = useCallback((active: boolean) => {
    audioEventManagerRef.current?.setNavTerminalMatrixScanActive(active);
  }, []);
  const setWeldingSparkAudioActive = useCallback((active: boolean) => {
    audioEventManagerRef.current?.setWeldingSparksActive(active);
  }, []);
  const frequencyFineAudioFrameRef = useRef<number | null>(null);
  const frequencyFineAudioActiveUntilRef = useRef(0);
  const frequencyFineAudioStartedAtRef = useRef(0);
  const frequencyFineAudioStrengthRef = useRef(0);
  const frequencyFineAudioPlayingRef = useRef(false);
  const requestBgmPlaybackRef = useRef<() => void>(() => {});
  const optionsOpenRef = useRef(false);
  const debugItemSpawnerOpenRef = useRef(false);
  const debugItemSpawnHandlerRef = useRef<(command: string) => boolean>(
    () => false,
  );
  const debugItemInputRef = useRef<HTMLInputElement>(null);
  const lastDebugCommandRef = useRef("");
  const survivalFlowPausedRef = useRef(false);
  const [survivalTick] = useState(() => new SurvivalTickAccumulator());
  const settleNaturalSurvivalRef = useRef<() => void>(() => {});
  const restartConfirmationOpenRef = useRef(false);
  const newGameRestartInProgressRef = useRef(false);
  const restartConfirmationChoiceRef = useRef<"cancel" | "confirm">("cancel");
  const itemUseConfirmationOpenRef = useRef(false);
  const itemUseConfirmationChoiceRef = useRef<ItemUseConfirmationChoice>("cancel");
  const itemUseConfirmationGamepadModeRef = useRef<"cursor" | "dpad">("dpad");
  const itemUseConfirmationCursorRearmRequiredRef = useRef(false);
  const pendingItemUseConfirmationRef =
    useRef<PendingItemUseConfirmation | null>(null);
  const itemUseConfirmationTriggerRef = useRef<HTMLElement | null>(null);
  const confirmItemUseActionRef = useRef<() => void>(() => {});
  const sceneConnectionConfirmationOpenRef = useRef(false);
  const sceneConnectionConfirmationChoiceRef = useRef<"cancel" | "confirm">("cancel");
  const sceneConnectionConfirmationGamepadModeRef = useRef<"cursor" | "dpad">("dpad");
  const sceneConnectionConfirmationCursorRearmRequiredRef = useRef(false);
  const pendingSceneConnectionIdRef = useRef<string | null>(null);
  const sceneConnectionTransferRequestRef = useRef<(connectionId: string) => boolean>(
    () => false,
  );
  const quickAssignRef = useRef<{ itemId: string; slotIndex: number; cancel: boolean } | null>(null);
  const [quickAssign, setQuickAssign] = useState<typeof quickAssignRef.current>(null);
  const quickAssignDirectionRef = useRef(0);
  const quickAssignCursorRef = useRef(false);
  const inventoryOpenRef = useRef(false);
  const { hint: inventoryHoverHint, show: showInventoryHoverHint, clear: clearInventoryHoverHint } = useInventoryHoverHint();
  const inventoryItemInspectOpenRef = useRef(false);
  const inventoryItemInspectCloseTimerRef = useRef<number | null>(null);
  const powerPuzzleOpenRef = useRef(false);
  const busCardOpenRef = useRef(false);
  const busCardFrameRef = useRef<HTMLIFrameElement | null>(null);
  const busCardInitialOwnerRef = useRef<"mouse" | "keyboard" | "gamepad" | "touch">("mouse");
  const completeBusCardInteractionRef = useRef<() => void>(() => {});
  const [busCardOpen, setBusCardOpen] = useState(false);
  // 航線監測終端（019）：與匯流排小遊戲相同，以同源 iframe 嵌入，輸入由終端頁面接管
  const navTerminalOpenRef = useRef(false);
  const navTerminalFrameRef = useRef<HTMLIFrameElement | null>(null);
  const navTerminalInitialOwnerRef = useRef<"mouse" | "keyboard" | "gamepad" | "touch">("mouse");
  const completeNavTerminalInteractionRef = useRef<() => void>(() => {});
  const [navTerminalOpen, setNavTerminalOpen] = useState(false);
  const frequencyPuzzleOpenRef = useRef(false);
  const weldingPuzzleOpenRef = useRef(false);
  const starCardsOpenRef = useRef(false);
  const starCardsInputRearmRef = useRef(false);
  const starCardsSessionRef = useRef<PowerPuzzleSession | null>(null);
  const completeStarCardsMatchRef = useRef<(result: StarCardsMatchResult) => void>(() => {});
  /** 整場對決結束後、關閉牌局時要播放的劇情對話（勝：section-8，敗：section-9） */
  const starCardsPostMatchDialogueRef = useRef<string | null>(null);
  const playStarCardsPostMatchDialogueRef = useRef<(dialogueId: string) => void>(() => {});
  const starshipInteractionMenuOpenRef = useRef(false);
  const starshipInteractionMenuEntryIdRef = useRef<string | null>(null);
  const starshipInteractionMenuInputRearmRef = useRef(false);
  const startStarshipSleepRef = useRef<(option: StarshipSleepOption) => void>(() => {});
  const starshipInteractionMenuControllerRef =
    useRef<StarshipInteractionMenuController>(null);
  const starshipInteractionControlModeRef =
    useRef<StarshipInteractionControlMode>("pointer");
  const starshipInteractionCursorRearmRequiredRef = useRef(false);
  const starCardsInitialGamepadModeRef = useRef(false);
  const weldingPuzzleVirtualCursorAvailableRef = useRef(false);
  const powerPuzzleSessionRef = useRef<PowerPuzzleSession | null>(null);
  const powerPuzzleControllerRef = useRef<PowerRoutingPuzzleController | null>(null);
  const frequencyPuzzleControllerRef =
    useRef<FrequencyCalibrationPuzzleController | null>(null);
  const powerPuzzleGamepadModeRef = useRef<"cursor" | "dpad">("dpad");
  const powerPuzzleCursorRearmRequiredRef = useRef(false);
  const completePowerPuzzleInteractionRef = useRef<() => void>(() => {});
  const completeFrequencyPuzzleInteractionRef = useRef<() => void>(() => {});
  const completeWeldingPuzzleInteractionRef = useRef<() => void>(() => {});
  const campPowerStateRef = useRef<CampPowerState>(
    createInitialCampPowerState(INITIAL_SURVIVAL_STATE.gameMinutes),
  );
  const campPowerConfirmationOpenRef = useRef(false);
  const campPowerConfirmationChoiceRef = useRef<"cancel" | "confirm">("cancel");
  const campPowerConfirmationGamepadModeRef = useRef<"cursor" | "dpad">("dpad");
  const campPowerConfirmationCursorRearmRequiredRef = useRef(false);
  const questItemSubmissionCompletingRef = useRef(false);
  const questItemSubmissionCompletionTimerRef = useRef<number | null>(null);
  const confirmCampPowerRefillRef = useRef<() => void>(() => {});
  const optionsTabRef = useRef<OptionsTab>("save");
  const optionsMenuSelectionRef = useRef<OptionsMenuItem>(
    OPTIONS_MENU_ITEMS[0],
  );
  const selectedSaveSlotIndexRef = useRef(0);
  const saveDataDialogRef = useRef<SaveDataDialog | null>(null);
  const saveDataDialogChoiceRef = useRef<SaveDataDialogChoice>("cancel");
  const saveDataBusyRef = useRef(false);
  const chapter04SavePromptOpenRef = useRef(false);
  const chapter04SavePromptChoiceRef = useRef<Chapter04SaveChoice>("manual");
  const chapter04SavePromptGamepadModeRef = useRef<"cursor" | "dpad">("dpad");
  const chapter04SavePromptCursorRearmRequiredRef = useRef(false);
  const chapter04SaveCheckpointFlowIdRef = useRef("");
  const chapter04SaveCheckpointResolveRef = useRef<(() => void) | null>(null);
  const chapter04ManualSaveActiveRef = useRef(false);
  const chapter04TransitionCompletingRef = useRef(false);
  const chapter04TransitionBusyRef = useRef(false);
  const runChapter04SaveCheckpointRef = useRef<
    (checkpointId: string, flowId: string) => Promise<void>
  >(async () => {});
  const portableSaveHydratedRef = useRef(false);
  const portableSaveWriteRef = useRef(Promise.resolve());
  const portableAutosaveTimerRef = useRef<number | null>(null);
  const requestPortableAutosaveRef = useRef<(reason?: string) => void>(() => {});
  const debugSaveIsolationRef = useRef(false);
  const questDebugItemAllGrantedRef = useRef(false);
  const dialoguePlaybackRef = useRef<DialoguePlayback | null>(null);
  const dialogueTypingRef = useRef<DialogueTyping | null>(null);
  const dialogueHistoryOpenRef = useRef(false);
  const dialogueHistoryScrollRef = useRef<HTMLDivElement | null>(null);
  const dialogueHistoryCloseRef = useRef<HTMLButtonElement | null>(null);
  const dialogueBoxRef = useRef<HTMLButtonElement | null>(null);
  const hotbarFeedbackTimerRef = useRef<number | null>(null);
  const hotbarSelectionHintTimerRef = useRef<number | null>(null);
  const hotbarUseSequenceRef = useRef(0);
  const hotbarSelectionHintSequenceRef = useRef(0);
  const activeHotbarSlotRef = useRef(0);
  const hotbarAssignmentsRef = useRef<(string | null)[]>([
    ...DEFAULT_HOTBAR_ASSIGNMENTS,
  ]);
  const pendingInventoryDragRef = useRef<PendingInventoryDrag | null>(null);
  const suppressInventoryClickRef = useRef(false);
  const selectedInventoryIndexRef = useRef(
    DEFAULT_SELECTED_INVENTORY_INDEX,
  );
  const inventoryEquippedBackpackSelectedRef = useRef(false);
  const droppedWorldItemsRef = useRef<DroppedWorldItem[]>([]);
  const itemPointProgressRef = useRef<ItemPointProgress>(
    createInitialItemPointProgress(),
  );
  const sceneEntryCollectedItemPointIdsRef = useRef<Set<string>>(new Set());
  const worldItemSpawnMotionsRef = useRef<Map<string, WorldItemSpawnMotion>>(
    new Map(),
  );
  const worldItemLandingAudioPlayedRef = useRef<Set<string>>(new Set());
  // 拾取成功的閃光（Icon 淡出＋光暈擴散），由 drawWorldItemPickups 每幀播放
  const worldItemPickupFlashesRef = useRef<Array<{
    item: ItemDefinition;
    position: Point;
    phase: number;
    startedAt: number;
  }>>([]);
  const sceneInteractablesRef = useRef<SceneInteractable[]>(
    buildSceneInteractables(
      [],
      createInitialItemPointProgress(),
      INITIAL_SURVIVAL_STATE.gameMinutes,
      new Set(),
    ),
  );
  const mobileInteractionActionRef = useRef<() => void>(() => {});
  const droppedWorldItemSequenceRef = useRef(0);
  const optionsGamepadModeRef = useRef<OptionsGamepadMode>("dpad");
  const inventoryGamepadModeRef = useRef<"cursor" | "dpad">("dpad");
  const [inventoryGamepadMode, setInventoryGamepadMode] = useState<"cursor" | "dpad">("dpad");
  const inventoryCursorRearmRequiredRef = useRef(false);
  const inventoryDirectionRearmRequiredRef = useRef(false);
  const inventoryPointerItemIndexRef = useRef<number | null>(null);
  const inventoryPointerEquipmentHoverRef = useRef(false);
  const inventoryGamepadFocusRef = useRef<"items" | "actions">("items");
  const quickAssignReturnToInventoryRef = useRef(false);
  const inventorySelectedActionRef = useRef<InventorySelectedAction>("use");
  const inventoryCategoryRef = useRef<InventoryCategory>("all");
  const changeInventoryPageRef = useRef<(offset: number, selectLast?: boolean) => void>(() => {});
  const survivalStateRef = useRef<SurvivalGameState>(INITIAL_SURVIVAL_STATE);
  const previousSurvivalDisplayValuesRef = useRef<SurvivalDisplayValues | null>(
    null,
  );
  const survivalValueTweenSequenceRef = useRef(0);
  const survivalValueTweenExpiryTimerRef = useRef<number | null>(null);
  const playerInfoFloatsRef = useRef<PlayerInfoFloatEntry[]>([]);
  const playerInfoFloatSequenceRef = useRef(0);
  const interactionRequirementFloatsRef = useRef<PlayerInfoFloatEntry[]>([]);
  const interactionRequirementFloatAnchorRef = useRef<Point | null>(null);
  const timeElapsedNoticeTimerRef = useRef<number | null>(null);
  const timeElapsedNoticeSequenceRef = useRef(0);
  const timeElapsedNoticeActiveRef = useRef(false);
  const timeElapsedNoticeDismissingRef = useRef(false);
  const questHudEventSequenceRef = useRef(0);
  const questGameEventSequenceRef = useRef(0);
  const questHudEventTimerRef = useRef<number | null>(null);
  const questHudEventFinishedRef = useRef<(() => void) | null>(null);
  const questObjectiveTweenTimerRefs = useRef(new Map<string, number>());
  const questObjectiveUnlockTweenTimerRefs = useRef(new Map<string, number>());
  const questStageTransitionTimerRef = useRef<number | null>(null);
  const questStageEnteringTimerRef = useRef<number | null>(null);
  const questPresentationTimerRefs = useRef<number[]>([]);
  const questObjectiveActivationPresentationsRef = useRef(new Map<string, number | undefined>());
  // The runtime must advance immediately to prevent old Stage-gated interactions
  // from being used again.  The HUD, however, keeps a completed Stage snapshot
  // through its checkmark and NEXT presentation before it redraws the new Stage.
  const questHudStageTransitionPresentationRef = useRef<{
    questId: string;
    stageId: string;
  } | null>(null);
  const questEventNoticeTimerRef = useRef<number | null>(null);
  const timePassInputLockedRef = useRef(false);
  const timePassTransitionTimersRef = useRef<number[]>([]);
  const timePassTransitionWatchdogRef = useRef<number | null>(null);
  const interactionUsageRef = useRef<InteractionUsageState>(
    createInteractionUsageState(INITIAL_SURVIVAL_STATE.gameMinutes),
  );
  const currentStoryChapterRef = useRef(3);
  /** BGM 最早可開始播放的時間（performance.now）；讀檔確定章節前為 Infinity */
  const bgmStartHoldUntilRef = useRef(Number.POSITIVE_INFINITY);
  const storyProgressRef = useRef<StoryProgress>(createInitialStoryProgress());
  const questRuntimeManagerRef = useRef<QuestRuntimeManager | null>(null);
  const dialogueManagerRef = useRef<DialogueManager<SceneInteractable> | null>(null);
  const delayedStoryDialogueTimerRef = useRef<number | null>(null);
  const storyEventManagerRef = useRef<StoryEventManager | null>(null);
  const canActivateStoryTriggerRef = useRef<(zone: StoryTriggerZone) => boolean>(
    () => false,
  );
  const completeStoryTriggerRef = useRef<(zone: StoryTriggerZone) => boolean>(
    () => false,
  );
  const requestStoryTriggerContactCheckRef = useRef<() => void>(() => {});
  const chapterFlowManagerRef = useRef<ChapterFlowManager | null>(null);
  const whiteRiftRef = useRef<Chapter02WhiteRift | null>(null);
  // 白畫面開始淡出時的指定震動（進行中蓋過紅光船艙的循環震動）
  const warpExitCameraShakeRef = useRef<ScriptedCameraShake | null>(null);
  if (!warpExitCameraShakeRef.current) warpExitCameraShakeRef.current = new ScriptedCameraShake();
  // section-16 line-003 的指定震動（同樣蓋過紅光船艙的循環震動）
  const circuitCameraShakeRef = useRef<ScriptedCameraShake | null>(null);
  if (!circuitCameraShakeRef.current) {
    circuitCameraShakeRef.current = new ScriptedCameraShake(CHAPTER02_CIRCUIT_SHAKE, CHAPTER02_CIRCUIT_SHAKE_FADE_PORTION);
  }
  // line-003 主震動結束後的持續餘震（±3px、3 秒、間隔 0.5～1.5 秒），到 line-011 黑畫面為止
  // 船艙爆炸的鏡頭震動（震幅依爆炸設定的「畫面震動」）
  const shipBoomShakeRef = useRef<ScriptedCameraShake | null>(null);
  if (!shipBoomShakeRef.current) {
    const amplitude = 12 * SHIP_EFFECTS_DATA.explosion.shake;
    shipBoomShakeRef.current = new ScriptedCameraShake({ amplitudeX: amplitude, amplitudeY: amplitude, durationSeconds: 0.9, count: 10 }, 0.6);
  }
  const shipFireRef = useRef<ShipFireEffect | null>(null);
  const circuitAftershockRef = useRef<RepeatingCameraShake | null>(null);
  if (!circuitAftershockRef.current) circuitAftershockRef.current = new RepeatingCameraShake();
  const whiteRiftOverlayRef = useRef<WhiteRiftOverlayHandle>(null);
  const warpExitSmearOverlayRef = useRef<WarpExitSmearOverlayHandle>(null);
  const shipEmergencySuspendedRef = useRef(false);
  const [chapter02CountdownView, setChapter02CountdownView] = useState<Chapter02CountdownView>("hidden");
  /** 目前畫面上的倒數狀態（每幀比對劇情進度用） */
  const chapter02CountdownViewRef = useRef<Chapter02CountdownView>("hidden");
  /** 已告知 BGM 的 section-17 播完狀態（換了 BgmDirector 就重新告知） */
  const chapter02FollowUpBgmSyncRef = useRef<{ director: BgmDirector | null; active: boolean }>({ director: null, active: false });
  const [chapter02CountdownIntroKey, setChapter02CountdownIntroKey] = useState(0);
  const chapter02CountdownRemainingRef = useRef(CHAPTER02_COUNTDOWN_START_MS);
  /** performance.now() 時間：刷出動畫定格前不倒數 */
  const chapter02CountdownCountFromRef = useRef(0);
  const chapter02CountdownPersistElapsedRef = useRef(0);
  const chapter02CountdownFollowUpPendingRef = useRef(false);
  // 拾取迴路模組後排定的 section-16，進行中不重複觸發（OBJ 失敗與 section-17 由任務資料的失敗設定處理）
  const chapter02CircuitPendingRef = useRef(false);
  const chapter02CountdownRetryInProgressRef = useRef(false);
  const chapter02EndingStartedRef = useRef(false);
  // 章節交接：在最後的滑鼠位置畫出遊戲游標（滑鼠操作時），並記下來讓重新載入後的下一章沿用
  const holdPointerCursorForHandoffRef = useRef<(() => void) | null>(null);
  // section-18 迫降：大氣進入效果的時間軸（由台詞推進）
  const chapter02AtmosphereRef = useRef<AtmosphereEntryTimeline | null>(null);
  if (!chapter02AtmosphereRef.current) chapter02AtmosphereRef.current = new AtmosphereEntryTimeline(CHAPTER02_ATMOSPHERE_ENTRY_SEGMENTS);
  const storyReadyEmittedRef = useRef(false);
  const storyInputLockedRef = useRef(false);
  const storyFlowActiveRef = useRef(false);
  // 劇情觸發區的演出時間軸（app/cutscene.ts）
  const cutsceneRunnerRef = useRef<CutsceneRunner | null>(null);
  if (!cutsceneRunnerRef.current) cutsceneRunnerRef.current = new CutsceneRunner();
  const cutsceneActiveRef = useRef(false);
  const cutsceneWorldRef = useRef<CutsceneWorldApi | null>(null);
  const cutsceneShakeRef = useRef<ScriptedCameraShake | null>(null);
  if (!cutsceneShakeRef.current) cutsceneShakeRef.current = new ScriptedCameraShake({ amplitudeX: 6, amplitudeY: 6, durationSeconds: 0.6, count: 6 }, 0.4);
  const [cutsceneLetterbox, setCutsceneLetterbox] = useState({ visible: false, durationMs: 500 });
  const [cutsceneFlash, setCutsceneFlash] = useState<{ sequence: number; durationMs: number } | null>(null);
  const pendingChapterStartRef = useRef<{
    chapter: number;
    blackAlreadyVisible: boolean;
    chapterStartTimeAlreadyApplied?: boolean;
  } | null>(null);
  const storySkipHoldRef = useRef<{
    source: "keyboard" | "gamepad" | "touch";
    revealTimer: number;
    completeTimer: number | null;
    revealed: boolean;
  } | null>(null);
  const storySkipFinalizeTimerRef = useRef<number | null>(null);
  const mainObjectiveMarkerTimerRef = useRef<number | null>(null);
  const storySkipBlackoutGuardRef = useRef(false);
  const suppressNextStoryClickRef = useRef(false);
  const newPlayerTutorialOpenRef = useRef(false);
  const newPlayerTutorialReadyRef = useRef(false);
  const newPlayerTutorialStepRef = useRef<NewPlayerTutorialStepId | null>(null);
  const newPlayerTutorialStartTimerRef = useRef<number | null>(null);

  const [optionsOpen, setOptionsOpen] = useState(false);
  const [storyReady, setStoryReady] = useState(false);
  const [storyInputLocked, setStoryInputLocked] = useState(false);
  const [storyFlowActive, setStoryFlowActive] = useState(false);
  const [storyFlowPaused, setStoryFlowPaused] = useState(false);
  useEffect(() => () => {
    if (whiteRiftRef.current?.isActive()) {
      whiteRiftRef.current.cancel();
      chapterFlowManagerRef.current?.requestSkip();
    }
  }, []);
  const [storyCenteredText, setStoryCenteredText] = useState<{
    lines: string[];
    fontSizesPx?: number[];
    fadeInMs: number;
    holdMs: number;
    fadeOutMs: number;
    fadeOnly?: boolean;
    sequence: number;
  } | null>(null);
  const [centeredTextHoldSkipPromptVisible, setCenteredTextHoldSkipPromptVisible] =
    useState(false);
  const [storySkipVisible, setStorySkipVisible] = useState(false);
  const [storySkipSequence, setStorySkipSequence] = useState(0);
  const [mainObjectiveMarker, setMainObjectiveMarker] = useState<{
    sequence: number;
    durationMs: number;
  } | null>(null);
  const [newPlayerTutorialStep, setNewPlayerTutorialStep] =
    useState<NewPlayerTutorialStepId | null>(null);
  const [newPlayerTutorialSpotlight, setNewPlayerTutorialSpotlight] =
    useState<NewPlayerTutorialSpotlight | null>(null);
  const [debugItemSpawnerOpen, setDebugItemSpawnerOpen] = useState(false);
  const [debugItemSpawnCommand, setDebugItemSpawnCommand] = useState("");
  const [survivalFlowPaused, setSurvivalFlowPaused] = useState(false);
  const [restartConfirmationOpen, setRestartConfirmationOpen] = useState(false);
  const [restartConfirmationChoice, setRestartConfirmationChoice] =
    useState<"cancel" | "confirm">("cancel");
  const [itemUseConfirmation, setItemUseConfirmation] =
    useState<PendingItemUseConfirmation | null>(null);
  const [itemUseConfirmationChoice, setItemUseConfirmationChoice] =
    useState<ItemUseConfirmationChoice>("cancel");
  const [sceneConnectionConfirmation, setSceneConnectionConfirmation] = useState<{
    id: string;
    label: string;
    targetSceneId: string;
  } | null>(null);
  const [sceneConnectionConfirmationChoice, setSceneConnectionConfirmationChoice] =
    useState<"cancel" | "confirm">("cancel");
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [inventoryItemInspect, setInventoryItemInspect] =
    useState<InventoryItemInspectView | null>(null);
  const [powerPuzzleOpen, setPowerPuzzleOpen] = useState(false);
  const [frequencyPuzzleOpen, setFrequencyPuzzleOpen] = useState(false);
  const [weldingPuzzleOpen, setWeldingPuzzleOpen] = useState(false);
  const [starCardsOpen, setStarCardsOpen] = useState(false);
  const [starCardsTutorialStart, setStarCardsTutorialStart] = useState(false);
  const [starshipInteractionMenuOpen, setStarshipInteractionMenuOpen] =
    useState(false);
  const [starshipCraftingTutorialStart, setStarshipCraftingTutorialStart] = useState(false);
  const [starCardsInitialGamepadMode, setStarCardsInitialGamepadMode] = useState(false);
  const [weldingPuzzleVirtualCursorAvailable, setWeldingPuzzleVirtualCursorAvailable] =
    useState(false);
  const [weldingPuzzleSessionKey, setWeldingPuzzleSessionKey] = useState(0);
  const [campPowerState, setCampPowerState] = useState<CampPowerState>(() =>
    createInitialCampPowerState(INITIAL_SURVIVAL_STATE.gameMinutes),
  );
  const [campPowerConfirmationOpen, setCampPowerConfirmationOpen] = useState(false);
  const [campPowerConfirmationChoice, setCampPowerConfirmationChoice] =
    useState<"cancel" | "confirm">("cancel");
  const [questItemSubmissionPrompt, setQuestItemSubmissionPrompt] =
    useState<QuestItemSubmissionPrompt | null>(null);
  const [questItemSubmissionCompleting, setQuestItemSubmissionCompleting] =
    useState(false);
  const [stageFullscreen, setStageFullscreen] = useState(false);
  /** 不支援全螢幕 API 時（例如 iPhone Safari）改以撐滿視窗代替，記錄此狀態 */
  const stageFullscreenFallbackRef = useRef(false);
  const [optionsTab, setOptionsTab] = useState<OptionsTab>("save");
  const [optionsMenuSelection, setOptionsMenuSelection] =
    useState<OptionsMenuItem>(OPTIONS_MENU_ITEMS[0]);
  const [saveDataSlots, setSaveDataSlots] = useState<SaveDataSlotSummary[]>([]);
  const [saveDataBackend, setSaveDataBackend] = useState<SaveDataBackend>("local-files");
  const [selectedSaveSlotIndex, setSelectedSaveSlotIndex] = useState(0);
  const [saveDataBusy, setSaveDataBusy] = useState(false);
  const [saveDataStatus, setSaveDataStatus] = useState("正在讀取存檔清單…");
  const [saveDataDialog, setSaveDataDialog] = useState<SaveDataDialog | null>(null);
  const [saveDataDialogChoice, setSaveDataDialogChoice] =
    useState<SaveDataDialogChoice>("cancel");
  const [chapter04SavePromptOpen, setChapter04SavePromptOpen] = useState(false);
  const [chapter04SavePromptChoice, setChapter04SavePromptChoice] =
    useState<Chapter04SaveChoice>("manual");
  const [chapter04TransitionBusy, setChapter04TransitionBusy] = useState(false);
  const [chapter04TransitionStatus, setChapter04TransitionStatus] = useState("");
  const [showPlayerCollision, setShowPlayerCollision] = useState(false);
  const [showSceneCollision, setShowSceneCollision] = useState(false);
  const [dayNightEffectEnabled, setDayNightEffectEnabled] = useState(false);
  const [speed, setSpeed] = useState(DEFAULT_PLAYER_SPEED);
  const [size, setSize] = useState(DEFAULT_PLAYER_SIZE);
  const [savedPlayerDefaults, setSavedPlayerDefaults] = useState({
    speed: DEFAULT_PLAYER_SPEED,
    size: DEFAULT_PLAYER_SIZE,
  });
  const [playerShadowTuning, setPlayerShadowTuning] =
    useState<PlayerShadowTuning>(() => createDefaultPlayerShadowTuning());
  const [shadowTuningSaved, setShadowTuningSaved] = useState(true);
  const [shadowTuningSaving, setShadowTuningSaving] = useState(false);
  const [shadowTuningSaveFailed, setShadowTuningSaveFailed] = useState(false);
  // 迴聲走路動態（選項 → 進階）：即時套用到場上的迴聲；寫入專案後成為 app/npc-walk-config.ts 的預設值
  const [echoWalkTuning, setEchoWalkTuning] = useState<NpcWalkTuning>(() => getNpcWalkTuning("echo"));
  const echoWalkTuningRef = useRef<NpcWalkTuning>(getNpcWalkTuning("echo"));
  const [savedEchoWalkTuning, setSavedEchoWalkTuning] = useState<NpcWalkTuning>(() => getNpcWalkTuning("echo"));
  const [echoWalkSaving, setEchoWalkSaving] = useState(false);
  const [echoWalkSaveFailed, setEchoWalkSaveFailed] = useState(false);
  /** 每次調整 +1：遊戲迴圈看到就重新編譯走到一半的路線 */
  const npcWalkTuningRevisionRef = useRef(0);
  /** 每次按「重播走位」+1：遊戲迴圈看到就清掉本場景的出發旗標，從起點重走 */
  const npcWalkReplayRequestRef = useRef(0);
  const [playerDefaultsSaving, setPlayerDefaultsSaving] = useState(false);
  const [playerDefaultsSaveFailed, setPlayerDefaultsSaveFailed] =
    useState(false);
  const [collisionSlideTolerance, setCollisionSlideTolerance] = useState(55);
  const [bgmEnabled, setBgmEnabled] = useState(true);
  const [bgmVolume, setBgmVolume] = useState(
    Math.round(DEFAULT_BGM_USER_VOLUME * 100),
  );
  const [virtualCursorControlsEnabled, setVirtualCursorControlsEnabled] =
    useState(true);
  const [dialogueTextSize, setDialogueTextSize] =
    useState<DialogueTextSize>("small");
  const [facing, setFacing] = useState<Direction>(SCENE_START_FACING);
  const [gamepadConnected, setGamepadConnected] = useState(false);
  const [questPromptInputMode, setQuestPromptInputMode] =
    useState<QuestPromptInputMode>("keyboard-mouse");
  const [gamepadLabel, setGamepadLabel] = useState<string | null>(null);
  const [gamepadDiagnostic, setGamepadDiagnostic] = useState(
    "等待手把輸入…",
  );
  const [activeKeyboardKeys, setActiveKeyboardKeys] = useState<string[]>([]);
  // 手機直式背包目前顯示的分區（每次打開背包預設為道具清單）
  const [inventoryMobileTab, setInventoryMobileTab] = useState<InventoryMobileTab>("catalog");
  // 道具清單每頁格數：手機直式依清單區高度決定列數（4 欄 × 2～5 列）、手機橫式 5×3 或 5×2，其餘版面固定 16 格（4×4）
  const [inventoryPageSize, setInventoryPageSize] = useState(16);
  useLayoutEffect(() => {
    if (!inventoryOpen) return;
    const shell = gameShellRef.current;
    const viewport = shell?.querySelector<HTMLElement>(".inventory-grid-viewport");
    const items = shell?.querySelector<HTMLElement>(".inventory-items");
    if (!viewport || !items) return;
    const update = () => {
      const phone = isMobileHudLayout() && !isTabletDevice();
      const phonePortrait = phone && isMobilePortraitInventory();
      const phoneLandscape = phone && !phonePortrait && matchesMediaQuery(MOBILE_LANDSCAPE_QUERY);
      if (!phonePortrait && !phoneLandscape) {
        items.classList.remove("is-phone-fit");
        items.style.removeProperty("--inv-row-height");
        items.style.removeProperty("--inv-columns");
        setInventoryPageSize(16);
        return;
      }
      // 清單頁籤隱藏時量不到大小：保留上一次的結果
      const width = viewport.clientWidth;
      const height = viewport.clientHeight;
      if (!width || !height) return;
      const gap = parseFloat(getComputedStyle(items).rowGap) || 0;
      if (phoneLandscape) {
        const cellWidthFor = (columnCount: number) => (width - (columnCount - 1) * gap) / columnCount;
        const columns = cellWidthFor(INVENTORY_PHONE_LANDSCAPE_COLUMNS) >= INVENTORY_PHONE_LANDSCAPE_MIN_CELL_WIDTH
          ? INVENTORY_PHONE_LANDSCAPE_COLUMNS
          : INVENTORY_PHONE_LANDSCAPE_NARROW_COLUMNS;
        const cellWidth = cellWidthFor(columns);
        const minRowHeight = Math.max(
          INVENTORY_PHONE_LANDSCAPE_MIN_ROW_HEIGHT,
          cellWidth * INVENTORY_PHONE_LANDSCAPE_MIN_CELL_ASPECT,
        );
        const fitRowHeight = (rowCount: number) => (height - (rowCount - 1) * gap) / rowCount;
        const rows = fitRowHeight(INVENTORY_PHONE_LANDSCAPE_ROWS) >= minRowHeight
          ? INVENTORY_PHONE_LANDSCAPE_ROWS
          : INVENTORY_PHONE_LANDSCAPE_ROWS - 1;
        const rowHeight = Math.min(cellWidth * INVENTORY_PHONE_LANDSCAPE_MAX_CELL_ASPECT, fitRowHeight(rows));
        items.classList.add("is-phone-fit");
        items.style.setProperty("--inv-columns", String(columns));
        items.style.setProperty("--inv-row-height", `${Math.floor(rowHeight)}px`);
        setInventoryPageSize(columns * rows);
        return;
      }
      items.style.removeProperty("--inv-columns");
      const cellWidth = (width - (INVENTORY_PHONE_COLUMNS - 1) * gap) / INVENTORY_PHONE_COLUMNS;
      const maxCellHeight = cellWidth * INVENTORY_PHONE_MAX_CELL_ASPECT;
      const rows = clamp(
        Math.ceil((height + gap) / (maxCellHeight + gap)),
        INVENTORY_PHONE_MIN_ROWS,
        INVENTORY_PHONE_MAX_ROWS,
      );
      const rowHeight = Math.min(maxCellHeight, (height - (rows - 1) * gap) / rows);
      items.classList.add("is-phone-fit");
      items.style.setProperty("--inv-row-height", `${Math.floor(rowHeight)}px`);
      setInventoryPageSize(INVENTORY_PHONE_COLUMNS * rows);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(viewport);
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [inventoryOpen]);
  const [survivalState, setSurvivalState] = useState<SurvivalGameState>(
    INITIAL_SURVIVAL_STATE,
  );
  const [survivalValueTweens, setSurvivalValueTweens] = useState<
    Partial<
      Record<
        SurvivalMetricId,
        { delta: number; sequence: number; startedAt: number }
      >
    >
  >({});
  const [timeElapsedNotice, setTimeElapsedNotice] = useState<{
    startGameMinutes: number;
    gameMinutes: number;
    sequence: number;
    dismissing: boolean;
  } | null>(null);
  const [clockMinute, setClockMinute] = useState(Math.floor(INITIAL_SURVIVAL_STATE.gameMinutes));
  const gameClock = getGameClock(clockMinute);
  const itemPointRespawnCycle = getInteractionCycle(survivalState.gameMinutes);
  const [survivalExpanded, setSurvivalExpanded] = useState(false);
  const [questCollapsed, setQuestCollapsed] = useState(true);
  const [mobileHudLayout, setMobileHudLayout] = useState(false);
  const [mobileHudCanShare, setMobileHudCanShare] = useState(false);
  const mobileHudLastOpenedRef = useRef<"survival" | "quest">("survival");
  const measureMobileHudSpace = useCallback(() => {
    const probe = gameShellRef.current?.querySelector<HTMLElement>(".mobile-hud-space-probe");
    if (!probe || !isMobileHudLayout()) return false;
    const style = getComputedStyle(probe);
    // 面板以 --ui-scale 縮放顯示，判斷能否並排時用縮放後的實際寬度（橫向通常放得下、直向才互斥）
    const uiScale = getMobileUiScale();
    // 直向時一般版／展開版與 mini 同寬（只往下延展）
    const portrait = window.matchMedia("(orientation: portrait)").matches;
    const miniWidth = parseFloat(style.getPropertyValue("--mobile-hud-mini-width"));
    return canShareMobileHudSpace(
      parseFloat(style.width),
      (portrait ? miniWidth : parseFloat(style.getPropertyValue("--mobile-survival-width"))) * uiScale,
      (portrait ? miniWidth : parseFloat(style.getPropertyValue("--mobile-quest-width"))) * uiScale,
      parseFloat(style.getPropertyValue("--mobile-hud-gap")),
    );
  }, []);
  // One atomic state: collapse the opposite HUD only when both panels cannot fit.
  const [{ survival: survivalMobileMode, quest: questMobileMode }, setMobileHudModes] =
    useState<{ survival: MobileHudPanelMode; quest: MobileHudPanelMode }>({
      // 手機版預設一般版（collapsed）
      survival: "collapsed", quest: "collapsed",
    });
  const setSurvivalMobileMode = useCallback((mode: MobileHudPanelMode) => {
    if (mode !== "mini") mobileHudLastOpenedRef.current = "survival";
    const canShare = measureMobileHudSpace();
    setMobileHudCanShare(canShare);
    setMobileHudModes((current) => changeMobileHudMode(current, "survival", mode, canShare));
  }, [measureMobileHudSpace]);
  const setQuestMobileMode = useCallback((mode: MobileHudPanelMode) => {
    if (mode !== "mini") mobileHudLastOpenedRef.current = "quest";
    const canShare = measureMobileHudSpace();
    setMobileHudCanShare(canShare);
    setMobileHudModes((current) => changeMobileHudMode(current, "quest", mode, canShare));
  }, [measureMobileHudSpace]);
  useLayoutEffect(() => {
    const probe = gameShellRef.current?.querySelector<HTMLElement>(".mobile-hud-space-probe");
    if (!probe) return;
    const update = () => {
      const mobile = isMobileHudLayout();
      const canShare = measureMobileHudSpace();
      setMobileHudLayout(mobile);
      setMobileHudCanShare(canShare);
      if (mobile && !canShare) setMobileHudModes((current) => {
        if (current.survival === "mini" || current.quest === "mini") return current;
        const keep = mobileHudLastOpenedRef.current;
        return changeMobileHudMode(current, keep, current[keep], false);
      });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(probe);
    window.addEventListener("resize", update);
    return () => { observer.disconnect(); window.removeEventListener("resize", update); };
  }, [measureMobileHudSpace]);
  const [activeQuestHud, setActiveQuestHud] = useState<QuestHudView | null>(null);
  const [completedQuestHistory, setCompletedQuestHistory] = useState<QuestHistoryView[]>([]);
  const [questHudEvent, setQuestHudEvent] = useState<QuestHudEvent | null>(null);
  const [questObjectiveTweens, setQuestObjectiveTweens] = useState<
    Record<string, QuestObjectiveTween>
  >({});
  const [questObjectiveUnlockTweens, setQuestObjectiveUnlockTweens] = useState<
    Record<string, QuestObjectiveTween>
  >({});
  const [questStageEntering, setQuestStageEntering] = useState(false);
  const [questStageEntryPending, setQuestStageEntryPending] = useState(false);
  const [questEventNotice, setQuestEventNotice] = useState<{
    kind: "accepted" | "completed";
    sequence: number;
  } | null>(null);
  const hasActiveQuest = activeQuestHud !== null;
  // Inventory temporarily changes presentation, preserving both chosen HUD modes.
  const inventoryMobileHudMini = mobileHudLayout && inventoryOpen;
  const visibleSurvivalMobileMode = inventoryMobileHudMini ? "mini" : survivalMobileMode;
  const visibleQuestMobileMode = inventoryMobileHudMini ? "mini" : questMobileMode;
  const survivalPanelExpanded = mobileHudLayout
    ? visibleSurvivalMobileMode === "expanded"
    : survivalExpanded;
  const questPanelCollapsed = mobileHudLayout
    ? visibleQuestMobileMode !== "expanded"
    : questCollapsed;
  const previousSurvivalPanelHeightRef = useRef<number | null>(null);
  const [survivalInfoExpanded, setSurvivalInfoExpanded] = useState(survivalPanelExpanded);
  const previousQuestPanelHeightRef = useRef<number | null>(null);
  const [minimapCollapsed, setMinimapCollapsed] = useState(false);
  const hudAudioStateRef = useRef({
    questExpanded: !questPanelCollapsed,
    survivalExpanded: survivalPanelExpanded,
    minimapExpanded: !minimapCollapsed,
  });
  const [activeMinimapItemPoints, setActiveMinimapItemPoints] = useState<
    SceneItemPoint[]
  >(() => SCENE_ITEM_POINTS.filter((itemPoint) => itemPoint.showOnMinimap));
  const [playerInventory, setPlayerInventory] = useState<PlayerInventory>(
    () => ({ ...INITIAL_PLAYER_INVENTORY }),
  );
  const [collectedWorldItemIds, setCollectedWorldItemIds] = useState(
    () => new Set<string>(),
  );
  const playerInventoryRef = useRef(playerInventory);
  const [equippedBackpack, setEquippedBackpack] = useState(DEFAULT_BACKPACK_ID);
  const equippedBackpackRef = useRef(equippedBackpack);
  const observedBackpackInventoryRef = useRef(playerInventory);
  const [pendingBackpacks, setPendingBackpacks] = useState<string[]>([]);
  const collectedWorldItemIdsRef = useRef(collectedWorldItemIds);
  const [activeHotbarSlot, setActiveHotbarSlot] = useState(0);
  const [hotbarAssignments, setHotbarAssignments] = useState<(string | null)[]>(
    () => [...DEFAULT_HOTBAR_ASSIGNMENTS],
  );
  const [backpackDropTarget, setBackpackDropTarget] = useState(false);
  const [inventoryDrag, setInventoryDrag] = useState<InventoryDragState | null>(null);
  const [hotbarDropTarget, setHotbarDropTarget] = useState<number | null>(null);
  const [inventoryContextMenu, setInventoryContextMenu] =
    useState<InventoryContextMenu | null>(null);
  const [inventoryCategory, setInventoryCategory] = useState<InventoryCategory>("all");
  const [inventoryPage, setInventoryPage] = useState(0);
  const [selectedInventoryIndex, setSelectedInventoryIndex] = useState(
    DEFAULT_SELECTED_INVENTORY_INDEX,
  );
  const [selectedEquippedBackpack, setSelectedEquippedBackpack] = useState(false);
  const [inventoryGamepadFocus, setInventoryGamepadFocus] =
    useState<"items" | "actions">("items");
  const [inventorySelectedAction, setInventorySelectedAction] =
    useState<InventorySelectedAction>("use");
  const [hotbarFeedback, setHotbarFeedback] = useState<{
    message: string;
    sequence: number;
    slotIndex: number;
  } | null>(null);
  const [hotbarSelectionHint, setHotbarSelectionHint] = useState<{
    slotIndex: number;
    sequence: number;
    visible: boolean;
  } | null>(null);

  const activateQuestPromptInputMode = useCallback((mode: QuestPromptInputMode) => {
    if (questPromptInputModeRef.current === mode) return;
    questPromptInputModeRef.current = mode;
    setQuestPromptInputMode(mode);
  }, []);
  const clearNewPlayerTutorialStartTimer = () => {
    if (newPlayerTutorialStartTimerRef.current === null) return;
    window.clearTimeout(newPlayerTutorialStartTimerRef.current);
    newPlayerTutorialStartTimerRef.current = null;
  };
  const revealNewPlayerTutorialTarget = (stepId: NewPlayerTutorialStepId) => {
    if (stepId === "quest") {
      setQuestCollapsed(false);
      setQuestMobileMode("expanded");
    } else if (stepId === "survival") {
      setSurvivalExpanded(true);
      setSurvivalMobileMode("expanded");
    } else if (stepId === "minimap") {
      setMinimapCollapsed(false);
    }
  };
  // 行動裝置版教學：點擊鏤空的介面時在「展開」與「一般版」之間切換（與鍵盤 Q／R、手把 RB／LB 相同，只是不經過 mini）
  const toggleNewPlayerTutorialTarget = () => {
    const stepId = newPlayerTutorialStepRef.current;
    if (!newPlayerTutorialReadyRef.current) return;
    if (stepId === "quest") {
      const expand = questMobileMode !== "expanded";
      setQuestCollapsed(!expand);
      setQuestMobileMode(expand ? "expanded" : "collapsed");
    } else if (stepId === "survival") {
      const expand = survivalMobileMode !== "expanded";
      setSurvivalExpanded(expand);
      setSurvivalMobileMode(expand ? "expanded" : "collapsed");
    } else if (stepId === "minimap") {
      setMinimapCollapsed((collapsed) => !collapsed);
    }
  };
  const dismissNewPlayerTutorial = () => {
    clearNewPlayerTutorialStartTimer();
    newPlayerTutorialOpenRef.current = false;
    newPlayerTutorialReadyRef.current = false;
    newPlayerTutorialStepRef.current = null;
    setNewPlayerTutorialStep(null);
    setNewPlayerTutorialSpotlight(null);
    // 手機版：教學結束後兩個面板回到預設的一般版
    if (isMobileHudLayout()) {
      setQuestCollapsed(true);
      setQuestMobileMode("collapsed");
      setSurvivalExpanded(false);
      setSurvivalMobileMode("collapsed");
    }
  };
  const advanceNewPlayerTutorial = () => {
    if (
      !newPlayerTutorialOpenRef.current ||
      !newPlayerTutorialReadyRef.current ||
      !newPlayerTutorialStepRef.current
    ) {
      return;
    }
    const tutorialAudioEvents = audioEventManagerRef.current;
    if (tutorialAudioEvents) {
      void tutorialAudioEvents.play("uiInput", { restart: true }).catch(() => {
        // Browser autoplay policy may block an early tutorial input sound.
      });
    }
    const nextStep = getNextNewPlayerTutorialStep(
      newPlayerTutorialStepRef.current,
    );
    if (!nextStep) {
      dismissNewPlayerTutorial();
      return;
    }
    revealNewPlayerTutorialTarget(nextStep.id);
    newPlayerTutorialStepRef.current = nextStep.id;
    setNewPlayerTutorialSpotlight(null);
    setNewPlayerTutorialStep(nextStep.id);
  };
  const startNewPlayerQuestTutorial = () => {
    clearNewPlayerTutorialStartTimer();
    newPlayerTutorialOpenRef.current = true;
    newPlayerTutorialReadyRef.current = false;
    newPlayerTutorialStepRef.current = null;
    setNewPlayerTutorialSpotlight(null);
    setNewPlayerTutorialStep(null);
    newPlayerTutorialStartTimerRef.current = window.setTimeout(() => {
      newPlayerTutorialStartTimerRef.current = null;
      if (!newPlayerTutorialOpenRef.current) return;
      newPlayerTutorialReadyRef.current = true;
      // 手機版：教學期間任務與生存兩個面板都展開成大版
      if (isMobileHudLayout()) revealNewPlayerTutorialTarget("survival");
      revealNewPlayerTutorialTarget("quest");
      newPlayerTutorialStepRef.current = "quest";
      setNewPlayerTutorialStep("quest");
    }, 1000);
  };
  useEffect(
    () => () => {
      if (newPlayerTutorialStartTimerRef.current !== null) {
        window.clearTimeout(newPlayerTutorialStartTimerRef.current);
      }
    },
    [],
  );
  const [dialogueView, setDialogueView] = useState<DialogueView>(null);
  /** 對話選項視窗（最後一句之後）；null＝沒有開啟 */
  const [dialogueChoiceView, setDialogueChoiceView] = useState<DialogueChoiceView>(null);
  const dialogueChoiceGamepadDirectionRef = useRef(0);
  const [dialogueHistoryView, setDialogueHistoryView] =
    useState<DialogueHistoryView | null>(null);
  const [dialogueHistoryScrollable, setDialogueHistoryScrollable] =
    useState(false);
  const powerPuzzlePreviewStartedRef = useRef(false);
  const frequencyPuzzlePreviewStartedRef = useRef(false);
  const starCardsPreviewStartedRef = useRef(false);

  const applyCampPowerState = (nextState: CampPowerState) => {
    campPowerStateRef.current = nextState;
    setCampPowerState(nextState);
    try {
      saveCampPowerState(nextState);
    } catch {
      // 儲存空間不可用時，仍保留本次工作階段的營地電力。
    }
  };

  const syncCampPowerToGameMinutes = (gameMinutes: number) => {
    const nextState = advanceCampPowerToGameMinutes(
      campPowerStateRef.current,
      gameMinutes,
    );
    if (nextState !== campPowerStateRef.current) applyCampPowerState(nextState);
  };

  const setItemUseConfirmationChoiceValue = (
    choice: ItemUseConfirmationChoice,
  ) => {
    itemUseConfirmationChoiceRef.current = choice;
    setItemUseConfirmationChoice(choice);
  };

  const closeItemUseConfirmation = () => {
    const trigger = itemUseConfirmationTriggerRef.current;
    itemUseConfirmationOpenRef.current = false;
    itemUseConfirmationGamepadModeRef.current = "dpad";
    itemUseConfirmationCursorRearmRequiredRef.current = false;
    pendingItemUseConfirmationRef.current = null;
    itemUseConfirmationTriggerRef.current = null;
    setItemUseConfirmation(null);
    setItemUseConfirmationChoiceValue("cancel");
    window.queueMicrotask(() => {
      if (inventoryOpenRef.current && questPromptInputModeRef.current === "gamepad" && inventoryGamepadModeRef.current === "dpad") {
        returnInventoryActionToItems();
        return;
      }
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
      else canvasRef.current?.focus({ preventScroll: true });
    });
  };

  const confirmItemUseAction = () => {
    confirmItemUseActionRef.current();
  };

  const setCampPowerConfirmationChoiceValue = (
    choice: "cancel" | "confirm",
  ) => {
    campPowerConfirmationChoiceRef.current = choice;
    setCampPowerConfirmationChoice(choice);
  };

  const closeCampPowerConfirmation = (force = false) => {
    if (questItemSubmissionCompletingRef.current && !force) return;
    if (questItemSubmissionCompletionTimerRef.current !== null) {
      window.clearTimeout(questItemSubmissionCompletionTimerRef.current);
      questItemSubmissionCompletionTimerRef.current = null;
    }
    questItemSubmissionCompletingRef.current = false;
    campPowerConfirmationOpenRef.current = false;
    campPowerConfirmationGamepadModeRef.current = "dpad";
    campPowerConfirmationCursorRearmRequiredRef.current = false;
    setCampPowerConfirmationOpen(false);
    setQuestItemSubmissionPrompt(null);
    setQuestItemSubmissionCompleting(false);
    setCampPowerConfirmationChoiceValue("cancel");
  };

  const confirmCampPowerRefill = () => {
    confirmCampPowerRefillRef.current();
  };

  const closePowerRoutingPuzzle = () => {
    if (busCardOpenRef.current) {
      busCardOpenRef.current = false;
      setBusCardOpen(false);
      window.queueMicrotask(() => canvasRef.current?.focus({ preventScroll: true }));
    }
    if (navTerminalOpenRef.current) {
      navTerminalOpenRef.current = false;
      setNavTerminalOpen(false);
      window.queueMicrotask(() => canvasRef.current?.focus({ preventScroll: true }));
    }
    stopFrequencyFineTuningAudio(true);
    bgmDirectorRef.current?.setMinigameState("bus-card", null);
    bgmDirectorRef.current?.setMinigameState("nav-terminal", null);
    bgmDirectorRef.current?.setMinigameState("power-routing", null);
    bgmDirectorRef.current?.setMinigameState("frequency-calibration", null);
    bgmDirectorRef.current?.setMinigameState("welding-route", null);
    powerPuzzleOpenRef.current = false;
    frequencyPuzzleOpenRef.current = false;
    weldingPuzzleOpenRef.current = false;
    weldingPuzzleVirtualCursorAvailableRef.current = false;
    powerPuzzleSessionRef.current = null;
    powerPuzzleGamepadModeRef.current = "dpad";
    powerPuzzleCursorRearmRequiredRef.current = false;
    setPowerPuzzleOpen(false);
    setFrequencyPuzzleOpen(false);
    setWeldingPuzzleOpen(false);
    setWeldingPuzzleVirtualCursorAvailable(false);
  };

  const closeStarCardsGame = useCallback(() => {
    starCardsInputRearmRef.current = true;
    starCardsSessionRef.current = null;
    bgmDirectorRef.current?.setMinigameState("star-cards", null);
    starCardsOpenRef.current = false;
    setStarCardsOpen(false);
    // 整場已分出勝負（自動返回或玩家自行退出）才播放結果對話；中途放棄不播
    const postMatchDialogueId = starCardsPostMatchDialogueRef.current;
    starCardsPostMatchDialogueRef.current = null;
    if (postMatchDialogueId) playStarCardsPostMatchDialogueRef.current(postMatchDialogueId);
  }, []);

  const closeStarshipInteractionMenu = useCallback(() => {
    starshipInteractionMenuOpenRef.current = false;
    starshipInteractionMenuEntryIdRef.current = null;
    starshipInteractionMenuInputRearmRef.current = true;
    starshipInteractionCursorRearmRequiredRef.current = false;
    setStarshipInteractionMenuOpen(false);
    setStarshipCraftingTutorialStart(false);
    window.queueMicrotask(() => canvasRef.current?.focus({ preventScroll: true }));
  }, []);

  const openStarshipInteractionMenu = (interactionId: string) => {
    if (starshipInteractionMenuOpenRef.current) return;
    starshipInteractionMenuEntryIdRef.current = interactionId;
    if (interactionId === STARSHIP_CRAFTING_TUTORIAL_INTERACTION) {
      // Existing v2 saves already completed fabrication but may predate OBJ17 wiring.
      const manager = questRuntimeManagerRef.current;
      if (completeStarshipCraftingTutorialObjective(manager, interactionId,
        storyProgressRef.current.storyFlags[STARSHIP_CRAFTING_TUTORIAL_COMPLETED_FLAG] === true)) {
        try { saveQuestSaveData(manager!.exportSave()); } catch { /* Keep the in-memory completion. */ }
        requestPortableAutosaveRef.current("starship-crafting-tutorial-objective-restored");
      }
      setStarshipCraftingTutorialStart(shouldStartStarshipCraftingTutorial(
        questRuntimeManagerRef.current, storyProgressRef.current.storyFlags,
      ));
    } else setStarshipCraftingTutorialStart(false);
    dismissTimeElapsedNotice();
    clearInventoryHoverHint();
    optionsOpenRef.current = false;
    inventoryOpenRef.current = false;
    setOptionsOpen(false);
    setInventoryOpen(false);
    starshipInteractionMenuInputRearmRef.current =
      questPromptInputModeRef.current === "gamepad";
    const controlMode: StarshipInteractionControlMode =
      questPromptInputModeRef.current === "gamepad"
        ? "directional"
        : questPromptInputModeRef.current === "mobile"
          ? "touch"
          : "pointer";
    starshipInteractionControlModeRef.current = controlMode;
    starshipInteractionCursorRearmRequiredRef.current = controlMode === "directional";
    starshipInteractionMenuOpenRef.current = true;
    setStarshipInteractionMenuOpen(true);
    void audioEventManagerRef.current?.play("starshipMenuOpened", { restart: true }).catch(() => {
      // An audio failure must not block opening the menu.
    });
  };

  const openStarCardsGame = (session?: PowerPuzzleSession) => {
    if (starCardsOpenRef.current) return;
    starCardsSessionRef.current = session ?? null;
    const startTutorial = shouldStartStarCardsTutorial(
      session?.interactable.id, storyProgressRef.current.storyFlags,
    );
    setStarCardsTutorialStart(startTutorial);
    if (startTutorial) {
      // Claim at actual launch, after the interaction dialogue. Abandoning the
      // match must not replay the first-launch tutorial or count as a quest win.
      try { setStoryFlag(STAR_CARDS_TUTORIAL_STARTED_FLAG, true); }
      catch { /* setStoryFlag retains the in-memory flag even if storage fails. */ }
      requestPortableAutosaveRef.current("star-cards-tutorial-started");
    }
    closePowerRoutingPuzzle();
    dismissTimeElapsedNotice();
    optionsOpenRef.current = false;
    inventoryOpenRef.current = false;
    setOptionsOpen(false);
    setInventoryOpen(false);
    const openedWithGamepad = questPromptInputModeRef.current === "gamepad";
    starCardsInitialGamepadModeRef.current = openedWithGamepad;
    setStarCardsInitialGamepadMode(openedWithGamepad);
    starCardsOpenRef.current = true;
    setStarCardsOpen(true);
    bgmDirectorRef.current?.setMinigameState("star-cards", "playing");
  };

  const openWeldingPuzzle = (
    interactable?: SceneInteractable,
    source?: PendingInteraction["source"],
  ) => {
    const openedWithGamepad = source === "gamepad";
    optionsOpenRef.current = false;
    inventoryOpenRef.current = false;
    frequencyPuzzleOpenRef.current = false;
    weldingPuzzleOpenRef.current = true;
    weldingPuzzleVirtualCursorAvailableRef.current = true;
    powerPuzzleOpenRef.current = true;
    bgmDirectorRef.current?.setMinigameState("power-routing", null);
    bgmDirectorRef.current?.setMinigameState("frequency-calibration", null);
    bgmDirectorRef.current?.setMinigameState("welding-route", "playing");
    // Keep the virtual cursor available, but let the same control scheme that
    // opened the interaction retain ownership. A gamepad player can release
    // the opening A press and press A again on the selected briefing action;
    // intentional right-stick movement can still take cursor control later.
    powerPuzzleGamepadModeRef.current = openedWithGamepad ? "dpad" : "cursor";
    powerPuzzleCursorRearmRequiredRef.current = openedWithGamepad;
    powerPuzzleSessionRef.current = interactable && source
      ? { interactable, source }
      : null;
    setOptionsOpen(false);
    setInventoryOpen(false);
    setFrequencyPuzzleOpen(false);
    setWeldingPuzzleVirtualCursorAvailable(true);
    setWeldingPuzzleSessionKey((current) => current + 1);
    setWeldingPuzzleOpen(true);
    setPowerPuzzleOpen(true);
  };

  const openBusCardPuzzle = (interactable: SceneInteractable, source: PendingInteraction["source"]) => {
    dismissTimeElapsedNotice();
    clearInventoryHoverHint();
    optionsOpenRef.current = false;
    inventoryOpenRef.current = false;
    setOptionsOpen(false);
    setInventoryOpen(false);
    powerPuzzleSessionRef.current = { interactable, source };
    // Reuse the shared minigame world/persistence lock. Input belongs to the embedded board.
    powerPuzzleOpenRef.current = true;
    busCardOpenRef.current = true;
    busCardInitialOwnerRef.current = source === "gamepad" ? "gamepad" :
      cursorOwnership.owner === "touch" ? "touch" : source === "keyboard" ? "keyboard" : "mouse";
    // 地圖 BGM 淡出暫停；結束（closePowerRoutingPuzzle）時淡入續播
    bgmDirectorRef.current?.setMinigameState("bus-card", "playing");
    setPowerPuzzleOpen(true);
    setBusCardOpen(true);
  };

  const openNavTerminalMinigame = (interactable: SceneInteractable, source: PendingInteraction["source"]) => {
    dismissTimeElapsedNotice();
    clearInventoryHoverHint();
    optionsOpenRef.current = false;
    inventoryOpenRef.current = false;
    setOptionsOpen(false);
    setInventoryOpen(false);
    powerPuzzleSessionRef.current = { interactable, source };
    // 沿用小遊戲共用的世界／存檔鎖；輸入交給嵌入的終端頁面
    powerPuzzleOpenRef.current = true;
    navTerminalOpenRef.current = true;
    navTerminalInitialOwnerRef.current = source === "gamepad" ? "gamepad" :
      cursorOwnership.owner === "touch" ? "touch" : source === "keyboard" ? "keyboard" : "mouse";
    // 地圖 BGM 淡出暫停；結束（closePowerRoutingPuzzle）時淡入續播
    bgmDirectorRef.current?.setMinigameState("nav-terminal", "playing");
    setPowerPuzzleOpen(true);
    setNavTerminalOpen(true);
  };

  const handleWeldingPuzzleVirtualCursorAvailabilityChange = useCallback(
    (available: boolean) => {
      weldingPuzzleVirtualCursorAvailableRef.current = available;
      setWeldingPuzzleVirtualCursorAvailable(available);
      if (!available) {
        powerPuzzleCursorRearmRequiredRef.current = false;
      }
    },
    [],
  );

  const shouldWeldingPuzzleHandleGamepadConfirm = useCallback(
    () => powerPuzzleGamepadModeRef.current !== "cursor",
    [],
  );

  const showWeldingResultFeedback = (message: string) => {
    hotbarUseSequenceRef.current += 1;
    setHotbarFeedback({
      message,
      sequence: hotbarUseSequenceRef.current,
      slotIndex: -1,
    });
    if (hotbarFeedbackTimerRef.current !== null) {
      window.clearTimeout(hotbarFeedbackTimerRef.current);
    }
    hotbarFeedbackTimerRef.current = window.setTimeout(() => {
      setHotbarFeedback(null);
      hotbarFeedbackTimerRef.current = null;
    }, 1800);
  };

  const handleWeldingPuzzleFailure = () => {
    const failureDialogueContext =
      powerPuzzleSessionRef.current?.interactable ?? {
        id: `${WELDING_ROUTE_INTERACTION_ID}:failure`,
        label: "焊接失敗",
        type: "dialogue" as const,
      };
    closePowerRoutingPuzzle();

    const currentInventory = playerInventoryRef.current;
    const currentMaterialCount =
      currentInventory[WELDING_FAILURE_MATERIAL_ITEM_ID] ?? 0;
    if (currentMaterialCount < WELDING_FAILURE_MATERIAL_QUANTITY) {
      showWeldingResultFeedback(
        "焊接失敗，但背包中沒有可扣除的「金屬碎片」。",
      );
      return;
    }

    const nextInventory = removeInventoryItem(
      currentInventory,
      WELDING_FAILURE_MATERIAL_ITEM_ID,
      WELDING_FAILURE_MATERIAL_QUANTITY,
    );
    const remainingMaterialCount =
      nextInventory[WELDING_FAILURE_MATERIAL_ITEM_ID] ?? 0;
    playerInventoryRef.current = nextInventory;
    setPlayerInventory(nextInventory);
    try {
      savePlayerInventory(nextInventory);
    } catch {
      // 儲存空間不可用時，仍保留本次工作階段的消耗結果。
    }

    showWeldingResultFeedback(
      `焊接失敗，消耗「金屬碎片」×${WELDING_FAILURE_MATERIAL_QUANTITY}` +
        `（剩餘 ${remainingMaterialCount}）`,
    );

    const failureDialogue = dialogueManager.get(WELDING_FAILURE_DIALOGUE_ID);
    if (failureDialogue) {
      void dialogueManager.playUnique(
        WELDING_FAILURE_DIALOGUE_ID,
        failureDialogue,
        failureDialogueContext,
      );
    } else {
      console.warn(`找不到焊接失敗對話：${WELDING_FAILURE_DIALOGUE_ID}`);
    }
  };

  const openFrequencyCalibrationPuzzle = (
    interactable?: SceneInteractable,
    source?: PendingInteraction["source"],
  ) => {
    dismissTimeElapsedNotice();
    optionsOpenRef.current = false;
    inventoryOpenRef.current = false;
    setOptionsOpen(false);
    setInventoryOpen(false);
    powerPuzzleSessionRef.current = interactable && source
      ? { interactable, source }
      : null;
    weldingPuzzleOpenRef.current = false;
    powerPuzzleOpenRef.current = true;
    frequencyPuzzleOpenRef.current = true;
    bgmDirectorRef.current?.setMinigameState("power-routing", null);
    bgmDirectorRef.current?.setMinigameState("welding-route", null);
    bgmDirectorRef.current?.setMinigameState("frequency-calibration", "playing");
    powerPuzzleGamepadModeRef.current = "dpad";
    powerPuzzleCursorRearmRequiredRef.current = false;
    setFrequencyPuzzleOpen(true);
    setWeldingPuzzleOpen(false);
    setPowerPuzzleOpen(true);
  };

  const openPowerRoutingPuzzle = (
    interactable: SceneInteractable,
    source: PendingInteraction["source"],
  ) => {
    dismissTimeElapsedNotice();
    optionsOpenRef.current = false;
    inventoryOpenRef.current = false;
    setOptionsOpen(false);
    setInventoryOpen(false);
    frequencyPuzzleOpenRef.current = false;
    weldingPuzzleOpenRef.current = false;
    setFrequencyPuzzleOpen(false);
    setWeldingPuzzleOpen(false);
    powerPuzzleSessionRef.current = { interactable, source };
    powerPuzzleOpenRef.current = true;
    bgmDirectorRef.current?.setMinigameState("frequency-calibration", null);
    bgmDirectorRef.current?.setMinigameState("welding-route", null);
    bgmDirectorRef.current?.setMinigameState("power-routing", "playing");
    powerPuzzleGamepadModeRef.current = "dpad";
    powerPuzzleCursorRearmRequiredRef.current = false;
    setPowerPuzzleOpen(true);
  };

  useEffect(() => {
    if (powerPuzzlePreviewStartedRef.current) return;
    if (window.location.hostname !== "localhost" && window.location.hostname !== "127.0.0.1") {
      return;
    }
    if (new URLSearchParams(window.location.search).get("powerPuzzlePreview") !== "1") {
      return;
    }
    const interactable = SCENE_DATA.interactables.find(
      (candidate) => candidate.id === POWER_ROUTING_INTERACTION_ID,
    );
    if (!interactable) return;
    powerPuzzlePreviewStartedRef.current = true;
    openPowerRoutingPuzzle(interactable, "keyboard");
  }, []);

  useEffect(() => {
    if (frequencyPuzzlePreviewStartedRef.current) return;
    if (window.location.hostname !== "localhost" && window.location.hostname !== "127.0.0.1") {
      return;
    }
    if (new URLSearchParams(window.location.search).get("frequencyCalibrationPreview") !== "1") {
      return;
    }
    frequencyPuzzlePreviewStartedRef.current = true;
    openFrequencyCalibrationPuzzle();
  }, []);

  useEffect(() => {
    if (starCardsPreviewStartedRef.current) return;
    if (window.location.hostname !== "localhost" && window.location.hostname !== "127.0.0.1") {
      return;
    }
    if (
      new URLSearchParams(window.location.search).get("starCardsPreview") !== "1" &&
      !STAR_CARDS_DEBUG_SUDDEN_DEATH
    ) {
      return;
    }
    starCardsPreviewStartedRef.current = true;
    // 沒有互動來源的開局不會啟動新手教學，所以驟死賽除錯一開始就是一般牌組
    openStarCardsGame();
  }, []);

  useEffect(() => scheduleUiAssetWarmup(() =>
    !storyInputLockedRef.current && !newPlayerTutorialOpenRef.current &&
    !dialogueHistoryOpenRef.current && !inventoryOpenRef.current &&
    !optionsOpenRef.current && !powerPuzzleOpenRef.current && !starCardsOpenRef.current &&
    !dialoguePlaybackRef.current && !sceneTransitioningRef.current
  ), []);

  useEffect(() => {
    if (!dialogueHistoryView) {
      setDialogueHistoryScrollable(false);
      return;
    }

    const history = dialogueHistoryScrollRef.current;
    if (!history) return;
    const updateScrollableState = () => {
      setDialogueHistoryScrollable(
        hasDialogueHistoryScrollbar(history.scrollHeight, history.clientHeight),
      );
    };
    // Let the first overlay paint finish, then coalesce resize notifications.
    let frame = 0;
    const schedule = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        updateScrollableState();
      });
    };
    schedule();
    const resizeObserver = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(schedule);
    if (!resizeObserver) return () => window.cancelAnimationFrame(frame);
    resizeObserver.observe(history);
    Array.from(history.children).forEach((child) => resizeObserver.observe(child));
    return () => {
      window.cancelAnimationFrame(frame);
      resizeObserver.disconnect();
    };
  }, [dialogueHistoryView]);

  useLayoutEffect(() => {
    const hud = survivalHudRef.current;
    const clock = hud?.querySelector<HTMLElement>(".survival-clock-desktop");
    if (!hud || !clock) return;
    const updateFrameTop = () => hud.style.setProperty("--survival-frame-top", `${clock.offsetHeight + 6}px`);
    updateFrameTop();
    const observer = new ResizeObserver(updateFrameTop);
    observer.observe(clock);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    if (survivalPanelExpanded) setSurvivalInfoExpanded(true);
    previousSurvivalPanelHeightRef.current = playHudPanelHeightTween(
      survivalHudRef.current,
      previousSurvivalPanelHeightRef.current,
      (progress) => {
        if (!survivalPanelExpanded && progress >= 0.5) setSurvivalInfoExpanded(false);
      },
    );
  }, [survivalPanelExpanded, visibleSurvivalMobileMode]);

  useLayoutEffect(() => {
    const dock = quickDockRef.current;
    const host = dock?.parentElement;
    if (!dock || !host) return;
    const update = () => {
      // 整體 UI 縮放：手機固定 MOBILE_UI_SCALE；桌機在舞台小於 1024×576 時依比例縮小（下限 0.6）
      const mobileLayout = window.matchMedia(MOBILE_HUD_MEDIA_QUERY).matches;
      const uiScale = mobileLayout
        ? getMobileUiScale()
        : clamp(Math.min(host.clientWidth / 1024, host.clientHeight / 576), 0.6, 1);
      host.style.setProperty("--ui-scale", String(uiScale));
      // 平板判定交給 JS（螢幕短邊＋視窗大小），CSS 以 data-device-class 套用平板外觀
      const tablet = mobileLayout && isTabletDevice();
      host.dataset.deviceClass = tablet ? "tablet" : "phone";
      // 平板：生存／任務 UI 放寬，但只在「兩塊放寬面板＋時鐘」仍放得進頂排時才套用（時鐘不會被擠到第二行）；
      // 放不下或是手機一律維持 mini 寬度
      // 手機（或放不下放寬版的平板）：畫面太窄、兩塊面板＋時鐘超出頂排時，面板自動縮窄讓時鐘留在頂排
      // （例如系統顯示大小調大、瀏覽器縮放 100% 時視口只有約 365px 的手機）
      let hudWidth = MOBILE_HUD_MINI_WIDTH;
      if (mobileLayout) {
        const clock = host.querySelector<HTMLElement>(".survival-clock-mobile");
        const probe = host.querySelector<HTMLElement>(".mobile-hud-space-probe");
        const clockWidth = (clock?.offsetWidth ?? 0) * uiScale;
        const available = probe?.clientWidth ?? 0;
        // 時鐘排版要求與兩側面板各留 2px，這裡多留一點緩衝
        const sideGap = 4;
        const fitWidth = (available - clockWidth - 2 * sideGap) / 2 / uiScale;
        if (tablet && fitWidth >= TABLET_HUD_WIDE_WIDTH) hudWidth = TABLET_HUD_WIDE_WIDTH;
        else if (available > 0 && fitWidth < MOBILE_HUD_MINI_WIDTH) {
          hudWidth = Math.max(MOBILE_HUD_MIN_WIDTH, Math.floor(fitWidth));
        }
      }
      if (hudWidth !== MOBILE_HUD_MINI_WIDTH) host.style.setProperty("--mobile-hud-mini-width", `${hudWidth}px`);
      else host.style.removeProperty("--mobile-hud-mini-width");
      const style = getComputedStyle(dock);
      const centered = style.getPropertyValue("--dock-centered").trim() === "1";
      // Resolve the safe-area length through a real CSS length property.
      const safeSide = parseFloat(style.scrollPaddingLeft) || 8;
      const left = parseFloat(style.left) || 0;
      const available = Math.max(0, centered
        ? host.clientWidth - 2 * safeSide
        : host.clientWidth - left - safeSide);
      // --dock-scale 只負責「放不下時再縮」；--ui-scale 由 CSS scale 屬性另外套用
      const scale = Math.min(1, available / Math.max(1, dock.offsetWidth * uiScale));
      const visualScale = scale * uiScale;
      dock.style.setProperty("--dock-scale", String(scale));
      host.style.setProperty("--dock-scaled-stack", `${(dock.offsetHeight + 54 + 16) * visualScale}px`);
      // Settings is inside the scaled dock; fullscreen sits one gap above it.
      const settings = dock.querySelector<HTMLElement>(".options-trigger");
      if (settings) {
        const rect = settings.getBoundingClientRect();
        const hostRect = host.getBoundingClientRect();
        host.style.setProperty("--mobile-controls-scale", String(visualScale));
        host.style.setProperty("--mobile-fullscreen-left", `${rect.left - hostRect.left}px`);
        host.style.setProperty("--mobile-fullscreen-bottom", `${hostRect.bottom - rect.top + 8 * visualScale}px`);
        host.style.setProperty("--mobile-hud-controls-bottom", `${hostRect.bottom - rect.bottom}px`);
        // 手機直式開背包時，全螢幕鈕改排在設定鈕右側（同一列、間距一格）
        host.style.setProperty("--mobile-fullscreen-beside-left", `${rect.right - hostRect.left + 8 * visualScale}px`);
        host.style.setProperty("--mobile-fullscreen-beside-bottom", `${hostRect.bottom - rect.bottom}px`);
      }
      // 快捷列右側放得下小地圖（含左右邊距）時，小地圖直接貼齊右下角；放不下才墊高到快捷列上方
      const minimap = host.querySelector<HTMLElement>(".minimap-hud");
      if (minimap) {
        const edge = 14;
        const dockRight = dock.getBoundingClientRect().right - host.getBoundingClientRect().left;
        const minimapWidth = minimap.offsetWidth * uiScale;
        const fitsBeside = dockRight + edge + minimapWidth + edge <= host.clientWidth;
        host.dataset.minimapBesideDock = fitsBeside ? "true" : "false";
      }
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(host);
    observer.observe(dock);
    const minimapElement = host.querySelector<HTMLElement>(".minimap-hud");
    if (minimapElement) observer.observe(minimapElement);
    // 時鐘寬度（字型載入、時間文字）會影響面板是否需要縮窄
    const clockElement = host.querySelector<HTMLElement>(".survival-clock-mobile");
    if (clockElement) observer.observe(clockElement);
    window.addEventListener("resize", update);
    return () => { observer.disconnect(); window.removeEventListener("resize", update); };
  }, []);

  // 手機時鐘：頂排優先，盡量靠近畫面中線並在兩塊面板之間左右挪移；放不下才換到面板下方。
  // 方位條跟著時鐘中心、緊貼在時鐘下方。面板可能重新掛載，所以每次都取用目前的元素。
  useLayoutEffect(() => {
    const mediaQuery = window.matchMedia(MOBILE_HUD_MEDIA_QUERY);
    let frameId = 0;
    const observed = new Set<Element>();
    const tweenTargets = new Set<HTMLElement>();
    const observer = new ResizeObserver(() => schedule());
    const getElements = () => {
      const shell = gameShellRef.current;
      return {
        shell,
        survival: survivalHudRef.current,
        quest: questHudRef.current,
        clock: shell?.querySelector<HTMLElement>(".survival-clock-mobile") ?? null,
        compass: shell?.querySelector<HTMLElement>(".compass-strip") ?? null,
      };
    };
    const watch = (elements: ReturnType<typeof getElements>) => {
      [elements.shell, elements.survival, elements.quest, elements.clock].forEach((element) => {
        if (element && !observed.has(element)) { observed.add(element); observer.observe(element); }
      });
      // 面板展開／收合的補間事件不會冒泡，直接掛在兩個面板上
      [elements.survival, elements.quest].forEach((element) => {
        if (element && !tweenTargets.has(element)) {
          tweenTargets.add(element);
          element.addEventListener(HUD_PANEL_TWEEN_FRAME_EVENT, schedule);
        }
      });
    };
    const place = () => {
      frameId = 0;
      const elements = getElements();
      const { shell, survival, quest, clock, compass } = elements;
      if (!shell || !survival || !quest || !clock) return;
      watch(elements);
      if (!mediaQuery.matches) {
        clock.style.removeProperty("left");
        clock.style.removeProperty("top");
        clock.style.removeProperty("transform");
        compass?.style.removeProperty("top");
        compass?.style.removeProperty("left");
        return;
      }
      const gap = 8;
      const shellRect = shell.getBoundingClientRect();
      const survivalRect = survival.getBoundingClientRect();
      const questRect = quest.getBoundingClientRect();
      const clockWidth = clock.getBoundingClientRect().width;
      // 優先放在頂排：盡量靠近畫面中線，但在兩塊面板之間的空間內左右挪移；
      // 頂排真的放不下才換到面板下方（置中）
      const centerLeft = shellRect.left + shellRect.width / 2 - clockWidth / 2;
      const sideGap = 2; // 與左右面板的最小水平間距
      const minLeft = survivalRect.right + sideGap;
      const maxLeft = questRect.left - sideGap - clockWidth;
      const fitsTopRow = minLeft <= maxLeft + 0.5; // 容許次像素誤差
      const left = fitsTopRow ? Math.min(Math.max(centerLeft, minLeft), maxLeft) : centerLeft;
      clock.style.transform = "none";
      clock.style.left = `${left - shellRect.left}px`;
      clock.style.top = fitsTopRow
        ? `${survivalRect.top - shellRect.top}px`
        : `${Math.max(survivalRect.bottom, questRect.bottom) - shellRect.top + gap}px`;
      if (compass) {
        // 方位條跟著時鐘的中心，緊貼在時鐘下方
        const clockRect = clock.getBoundingClientRect();
        compass.style.left = `${clockRect.left + clockRect.width / 2 - shellRect.left}px`;
        compass.style.top = `${clockRect.bottom - shellRect.top + 4}px`;
      }
    };
    // 用短計時器而非 requestAnimationFrame：分頁在背景時 rAF 會暫停，計時器仍會執行
    function schedule() { if (!frameId) frameId = window.setTimeout(place, 16); }
    place();
    window.addEventListener("resize", schedule);
    // 面板的縮放、淡入等純視覺變化不會觸發 ResizeObserver：動畫結束時與載入後短時間內再校正幾次
    const shell = gameShellRef.current;
    shell?.addEventListener("transitionend", schedule);
    shell?.addEventListener("animationend", schedule);
    const settleTimers = [150, 600, 1500, 3000].map((delay) => window.setTimeout(schedule, delay));
    return () => {
      if (frameId) window.clearTimeout(frameId);
      observer.disconnect();
      window.removeEventListener("resize", schedule);
      shell?.removeEventListener("transitionend", schedule);
      shell?.removeEventListener("animationend", schedule);
      settleTimers.forEach((timer) => window.clearTimeout(timer));
      tweenTargets.forEach((element) => element.removeEventListener(HUD_PANEL_TWEEN_FRAME_EVENT, schedule));
    };
  }, []);

  // 平板直向背包：道具格受高度限制成正方形，視窗卻撐滿寬度、左右空一大截。
  // 量出「4 格＋間距」的寬度，讓整個背包視窗寬度貼齊道具格（--inventory-fit-width，見 globals.css）。
  // 生存背包／選中道具頁籤時清單區隱藏量不到，沿用上次量到的「視窗外框與清單區的差距」換算。
  useLayoutEffect(() => {
    if (!inventoryOpen) return;
    const shell = gameShellRef.current;
    const dialog = shell?.querySelector<HTMLElement>(".inventory-dialog");
    if (!shell || !dialog) return;
    let chrome: { width: number; height: number } | null = null;
    const update = () => {
      const tabletPortrait =
        shell.dataset.deviceClass === "tablet" && window.matchMedia("(orientation: portrait)").matches;
      if (!tabletPortrait) {
        dialog.style.removeProperty("--inventory-fit-width");
        return;
      }
      const viewport = dialog.querySelector<HTMLElement>(".inventory-grid-viewport");
      const items = dialog.querySelector<HTMLElement>(".inventory-items");
      const dialogRect = dialog.getBoundingClientRect();
      // 外框差距（標題、頁籤、工具列、翻頁列與內距）與視窗寬度無關，量一次即可換算
      if (viewport && items && viewport.offsetHeight > 0) {
        chrome = {
          width: dialog.offsetWidth - viewport.clientWidth,
          height: dialog.offsetHeight - viewport.clientHeight,
        };
      }
      if (!chrome || !(dialogRect.height > 0)) return;
      const gap = items ? parseFloat(getComputedStyle(items).columnGap) || 0 : 0;
      const cell = (dialog.offsetHeight - chrome.height - 3 * gap) / 4;
      if (!(cell > 0)) return;
      const fitWidth = Math.ceil(4 * cell + 3 * gap + chrome.width + 1);
      dialog.style.setProperty("--inventory-fit-width", `${fitWidth}px`);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(dialog);
    const viewport = dialog.querySelector<HTMLElement>(".inventory-grid-viewport");
    if (viewport) observer.observe(viewport);
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
      dialog.style.removeProperty("--inventory-fit-width");
    };
  }, [inventoryOpen]);

  useLayoutEffect(() => {
    if (!quickAssign) return;
    const dock = quickDockRef.current;
    const panel = dock?.querySelector<HTMLElement>(".quick-assign-panel");
    const slot = dock?.querySelector<HTMLElement>(`[data-hotbar-index="${quickAssign.slotIndex}"]`);
    if (!dock || !panel || !slot) return;
    const update = () => {
      // Convert viewport coordinates back into the scaled dock's local space.
      const dockRect = dock.getBoundingClientRect();
      const slotRect = slot.getBoundingClientRect();
      const scale = dockRect.width / dock.offsetWidth;
      if (!(scale > 0)) return;
      const target = (slotRect.left + slotRect.width / 2 - dockRect.left) / scale - dock.clientLeft;
      const left = Math.max(0, Math.min(target - panel.offsetWidth / 2, dock.clientWidth - panel.offsetWidth));
      panel.style.left = `${left}px`;
      panel.style.setProperty("--assign-arrow-left", `${target - left - panel.clientLeft - 8}px`);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(dock);
    observer.observe(panel);
    observer.observe(slot);
    if (dock.parentElement) observer.observe(dock.parentElement);
    window.addEventListener("resize", update);
    return () => { observer.disconnect(); window.removeEventListener("resize", update); };
  }, [quickAssign?.slotIndex, quickAssign?.itemId]);

  // 任務 UI 展開／收合的文字交換：外框補間期間保留舊狀態的文字（以複本疊在原位），
  // 外框接近新尺寸時再用 0.2 秒交叉淡入淡出，避免外框動畫中是空的或文字先跳到定位
  const questFadeSnapshotRef = useRef<{ html: string; height: number } | null>(null);
  const questFadeAnimatingRef = useRef(false);
  const questFadeStageRef = useRef<{ questId?: string; stageId?: string }>({});
  const captureQuestFadeSnapshot = useCallback(() => {
    const questHud = questHudRef.current;
    if (!questHud || questFadeAnimatingRef.current) return;
    questFadeSnapshotRef.current = { html: questHud.outerHTML, height: questHud.offsetHeight };
  }, []);
  useEffect(() => {
    const questHud = questHudRef.current;
    if (!questHud) return;
    captureQuestFadeSnapshot();
    // 靜止時內容（進度、目標文字）有變動就更新快照
    const observer = new MutationObserver(captureQuestFadeSnapshot);
    observer.observe(questHud, { subtree: true, childList: true, characterData: true });
    return () => observer.disconnect();
  }, [captureQuestFadeSnapshot]);

  useLayoutEffect(() => {
    const questHud = questHudRef.current;
    if (!questHud) return;
    const previousStage = questFadeStageRef.current;
    questFadeStageRef.current = { questId: activeQuestHud?.id, stageId: activeQuestHud?.stageId };
    // 同一任務換 Stage：NEXT 已讓舊 OBJ 淡出、新 Stage 有自己的進場動畫；
    // 再疊舊狀態的複本會讓已消失的舊 OBJ 又閃出來一次，所以只做外框補間
    const isStageSwitch = previousStage.questId !== undefined &&
      previousStage.questId === activeQuestHud?.id &&
      previousStage.stageId !== activeQuestHud?.stageId;
    const snapshot = isStageSwitch ? null : questFadeSnapshotRef.current;
    questHud.parentElement?.querySelectorAll(".quest-fade-ghost").forEach((ghost) => ghost.remove());
    let ghost: HTMLElement | null = null;
    if (snapshot && questHud.parentElement) {
      const holder = document.createElement("div");
      holder.innerHTML = snapshot.html;
      ghost = holder.firstElementChild as HTMLElement | null;
      if (ghost) {
        ghost.classList.add("quest-fade-ghost");
        ghost.removeAttribute("data-content-fade");
        ghost.setAttribute("aria-hidden", "true");
        ghost.style.height = `${snapshot.height}px`;
        ghost.querySelectorAll("button").forEach((button) => button.remove());
        questHud.after(ghost);
      }
    }
    questFadeAnimatingRef.current = true;
    questHud.dataset.contentFade = ghost ? "hidden" : "visible";
    let swapped = false;
    const swap = () => {
      if (swapped) return;
      swapped = true;
      questHud.dataset.contentFade = "visible";
      if (ghost) {
        const fadingGhost = ghost;
        fadingGhost.classList.add("is-fading");
        window.setTimeout(() => fadingGhost.remove(), 240);
      }
    };
    // 外框補間到約 60% 時開始交換；計時器作為保險（逐幀更新被延遲時仍會完成）
    const swapTimer = window.setTimeout(swap, HUD_PANEL_TWEEN_DURATION_MS * 0.6 + 40);
    const settleTimer = window.setTimeout(() => {
      swap();
      questFadeAnimatingRef.current = false;
      captureQuestFadeSnapshot();
    }, HUD_PANEL_TWEEN_DURATION_MS + 260);
    previousQuestPanelHeightRef.current = playHudPanelHeightTween(
      questHud,
      previousQuestPanelHeightRef.current,
      (progress) => { if (progress >= 0.6) swap(); },
    );
    return () => {
      window.clearTimeout(swapTimer);
      window.clearTimeout(settleTimer);
    };
  }, [questPanelCollapsed, visibleQuestMobileMode, activeQuestHud?.stageId, activeQuestHud?.objectives.length, completedQuestHistory.length, captureQuestFadeSnapshot]);

  useEffect(() => {
    const previous = hudAudioStateRef.current;
    const current = {
      questExpanded: !questPanelCollapsed,
      survivalExpanded: survivalPanelExpanded,
      minimapExpanded: !minimapCollapsed,
    };
    hudAudioStateRef.current = current;

    const expanded =
      (!previous.questExpanded && current.questExpanded) ||
      (!previous.survivalExpanded && current.survivalExpanded) ||
      (!previous.minimapExpanded && current.minimapExpanded);
    const collapsed =
      (previous.questExpanded && !current.questExpanded) ||
      (previous.survivalExpanded && !current.survivalExpanded) ||
      (previous.minimapExpanded && !current.minimapExpanded);
    const audioEvents = audioEventManagerRef.current;
    if (!audioEvents) return;
    if (expanded) {
      void audioEvents.play("hudExpanded", { restart: true }).catch(() => {});
    }
    if (collapsed) {
      void audioEvents.play("hudCollapsed", { restart: true }).catch(() => {});
    }
  }, [questPanelCollapsed, survivalPanelExpanded, minimapCollapsed]);

  useLayoutEffect(() => {
    if (!newPlayerTutorialStep) return;
    const shell = gameShellRef.current;
    const step = getNewPlayerTutorialStep(newPlayerTutorialStep);
    const target = shell?.querySelector<HTMLElement>(step.targetSelector) ?? null;
    if (!shell || !target) return;

    const updateSpotlight = () => {
      const shellRect = shell.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();
      const padding = step.spotlightPadding;
      const x = clamp(targetRect.left - shellRect.left - padding, 0, shellRect.width);
      const y = clamp(targetRect.top - shellRect.top - padding, 0, shellRect.height);
      const right = clamp(
        targetRect.right - shellRect.left + padding,
        x,
        shellRect.width,
      );
      const bottom = clamp(
        targetRect.bottom - shellRect.top + padding,
        y,
        shellRect.height,
      );
      const nextSpotlight = {
        x,
        y,
        width: Math.max(1, right - x),
        height: Math.max(1, bottom - y),
        viewportWidth: Math.max(1, shellRect.width),
        viewportHeight: Math.max(1, shellRect.height),
      };
      setNewPlayerTutorialSpotlight((previous) =>
        previous && (Object.keys(nextSpotlight) as Array<keyof NewPlayerTutorialSpotlight>)
          .every((key) => previous[key] === nextSpotlight[key])
          ? previous : nextSpotlight,
      );
    };

    let frameId = 0;
    const scheduleSpotlight = () => {
      if (frameId) return;
      frameId = window.requestAnimationFrame(() => {
        frameId = 0;
        updateSpotlight();
      });
    };
    scheduleSpotlight();
    const resizeObserver = new ResizeObserver(scheduleSpotlight);
    resizeObserver.observe(shell);
    resizeObserver.observe(target);
    target.addEventListener(HUD_PANEL_TWEEN_FRAME_EVENT, scheduleSpotlight);
    window.addEventListener("resize", scheduleSpotlight);
    return () => {
      window.cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      target.removeEventListener(HUD_PANEL_TWEEN_FRAME_EVENT, scheduleSpotlight);
      window.removeEventListener("resize", scheduleSpotlight);
    };
  }, [
    newPlayerTutorialStep,
    questPanelCollapsed,
    survivalPanelExpanded,
    minimapCollapsed,
    activeQuestHud?.stageId,
  ]);

  useEffect(() => {
    if (activeQuestHud !== null || questHudEvent !== null) return;
    setQuestCollapsed(true);
    setQuestMobileMode("collapsed");
  }, [activeQuestHud, questHudEvent]);

  useEffect(() => {
    const mediaQuery = window.matchMedia(MOBILE_HUD_MEDIA_QUERY);
    const updateMobileHudLayout = () => {
      const nextMobileHudLayout = mediaQuery.matches;
      setMobileHudLayout(nextMobileHudLayout);
      if (nextMobileHudLayout) {
        setQuestCollapsed(true);
        setQuestMobileMode("collapsed");
        setSurvivalExpanded(false);
        setSurvivalMobileMode("collapsed");
      }
    };
    updateMobileHudLayout();

    if (typeof mediaQuery.addEventListener === "function") {
      mediaQuery.addEventListener("change", updateMobileHudLayout);
      return () => mediaQuery.removeEventListener("change", updateMobileHudLayout);
    }

    mediaQuery.addListener(updateMobileHudLayout);
    return () => mediaQuery.removeListener(updateMobileHudLayout);
  }, []);

  const cancelBlackScreenFade = () => {
    if (blackScreenAnimationRef.current !== null) {
      window.cancelAnimationFrame(blackScreenAnimationRef.current);
      blackScreenAnimationRef.current = null;
    }
  };

  const setBlackScreenOpacity = (opacity255: number) => {
    const next = clamp(Math.round(opacity255), 0, 255);
    blackScreenOpacityRef.current = next;
    blackScreenOverlayRef.current?.setOpacity(next);
    setBlackScreenVisible(next > 0);
  };

  const fadeBlackScreen = (
    targetOpacity255: number,
    durationMs: number,
    onComplete?: () => void,
  ) => {
    cancelBlackScreenFade();
    const from = blackScreenOpacityRef.current;
    const target = clamp(Math.round(targetOpacity255), 0, 255);
    const duration = Math.max(0, durationMs);
    if (duration === 0 || from === target) {
      setBlackScreenOpacity(target);
      onComplete?.();
      return;
    }
    const startedAt = performance.now();
    const step = (now: number) => {
      const progress = clamp((now - startedAt) / duration, 0, 1);
      const eased = progress < 0.5
        ? 2 * progress * progress
        : 1 - ((-2 * progress + 2) ** 2) / 2;
      setBlackScreenOpacity(from + (target - from) * eased);
      if (progress >= 1) {
        blackScreenAnimationRef.current = null;
        setBlackScreenOpacity(target);
        onComplete?.();
        return;
      }
      blackScreenAnimationRef.current = window.requestAnimationFrame(step);
    };
    blackScreenAnimationRef.current = window.requestAnimationFrame(step);
  };

  const clearTimePassTransition = () => {
    if (timePassTransitionWatchdogRef.current !== null) {
      window.clearTimeout(timePassTransitionWatchdogRef.current);
      timePassTransitionWatchdogRef.current = null;
    }
    for (const timerId of timePassTransitionTimersRef.current) {
      window.clearTimeout(timerId);
    }
    timePassTransitionTimersRef.current = [];
  };

  const showTimeElapsedNotice = (
    startGameMinutes: number,
    gameMinutes: number,
  ) => {
    if (!(gameMinutes > 0)) return;
    if (timeElapsedNoticeTimerRef.current !== null) {
      window.clearTimeout(timeElapsedNoticeTimerRef.current);
    }
    timeElapsedNoticeActiveRef.current = true;
    timeElapsedNoticeDismissingRef.current = false;
    timeElapsedNoticeSequenceRef.current += 1;
    setTimeElapsedNotice({
      startGameMinutes,
      gameMinutes,
      sequence: timeElapsedNoticeSequenceRef.current,
      dismissing: false,
    });
    timeElapsedNoticeTimerRef.current = window.setTimeout(() => {
      timeElapsedNoticeTimerRef.current = null;
      timeElapsedNoticeActiveRef.current = false;
      timeElapsedNoticeDismissingRef.current = false;
      setTimeElapsedNotice(null);
    }, 3350);
  };

  const dismissTimeElapsedNotice = () => {
    if (
      !timeElapsedNoticeActiveRef.current ||
      timeElapsedNoticeDismissingRef.current
    ) return;
    timeElapsedNoticeDismissingRef.current = true;
    if (timeElapsedNoticeTimerRef.current !== null) {
      window.clearTimeout(timeElapsedNoticeTimerRef.current);
    }
    setTimeElapsedNotice((current) =>
      current ? { ...current, dismissing: true } : current,
    );
    timeElapsedNoticeTimerRef.current = window.setTimeout(() => {
      timeElapsedNoticeTimerRef.current = null;
      timeElapsedNoticeActiveRef.current = false;
      timeElapsedNoticeDismissingRef.current = false;
      setTimeElapsedNotice(null);
    }, 1000);
  };

  const getFirstActiveQuestHud = () => {
    const manager = questRuntimeManagerRef.current;
    if (!manager) return null;
    const save = manager.exportSave();
    for (const quest of QUEST_DOCUMENT.quests) {
      const entry = save.quests[quest.id];
      if (entry?.state !== "active") continue;
      const view = buildQuestHudView(quest.id, entry);
      if (view) return view;
    }
    return null;
  };

  const getCompletedQuestHistory = (): QuestHistoryView[] => {
    const manager = questRuntimeManagerRef.current;
    if (!manager) return [];
    return manager.getCompletedQuestIds(3).flatMap((questId) => {
      const quest = QUEST_DOCUMENT.quests.find((candidate) => candidate.id === questId);
      return quest ? [{ id: quest.id, title: quest.name }] : [];
    });
  };

  const showQuestEventNotice = (kind: "accepted" | "completed") => {
    if (questEventNoticeTimerRef.current !== null) {
      window.clearTimeout(questEventNoticeTimerRef.current);
    }
    questHudEventSequenceRef.current += 1;
    setQuestEventNotice({
      kind,
      sequence: questHudEventSequenceRef.current,
    });
    questEventNoticeTimerRef.current = window.setTimeout(() => {
      questEventNoticeTimerRef.current = null;
      setQuestEventNotice(null);
    }, 3350);
  };

  const revealQuestHudForAutomaticPresentation = () => {
    setQuestCollapsed(mobileHudLayout);
    setQuestMobileMode(mobileHudLayout ? "collapsed" : "expanded");
  };

  const triggerQuestHudVisual = (
    kind: QuestHudEventKind,
    view: QuestHudView,
    onFinished?: () => void,
  ) => {
    if (questHudEventTimerRef.current !== null) {
      window.clearTimeout(questHudEventTimerRef.current);
      questHudEventTimerRef.current = null;
      const finishPrevious = questHudEventFinishedRef.current;
      questHudEventFinishedRef.current = null;
      finishPrevious?.();
    }
    questHudEventSequenceRef.current += 1;
    setActiveQuestHud(view);
    revealQuestHudForAutomaticPresentation();
    setQuestHudEvent({
      kind,
      questId: view.id,
      sequence: questHudEventSequenceRef.current,
    });
    if (kind === "completed") {
      playOneShotAudio("questCompleted");
    } else if (kind === "accepted") {
      playOneShotAudio("questStarted");
    }
    if (kind === "accepted" || kind === "completed") {
      showQuestEventNotice(kind);
    }
    questHudEventFinishedRef.current = onFinished ?? null;
    questHudEventTimerRef.current = window.setTimeout(() => {
      questHudEventTimerRef.current = null;
      setQuestHudEvent(null);
      if (kind !== "accepted") setActiveQuestHud(getFirstActiveQuestHud());
      const finish = questHudEventFinishedRef.current;
      questHudEventFinishedRef.current = null;
      finish?.();
    }, kind === "accepted" ? 2600 : 3300);
  };

  const triggerQuestObjectiveTween = (
    view: QuestHudView,
    objectiveId: string,
    failed = false,
  ) => {
    const currentView = getFirstActiveQuestHud();
    const heldStage = questHudStageTransitionPresentationRef.current;
    const belongsToHeldStage = heldStage?.questId === view.id && heldStage.stageId === view.stageId;
    if (currentView?.id === view.id && currentView.stageId !== view.stageId && !belongsToHeldStage) {
      // The quest has already advanced. Do not restore an old Stage merely to
      // play its delayed visual; the NEXT presentation owns that transition.
      return;
    }
    if (!failed) playOneShotAudio("questObjectiveCompleted");
    // 每項 OBJ 打叉各播一聲：獨立音軌重疊播放，同時或連續打叉都不會互相截斷
    else void audioEventManagerRef.current?.play("questObjectiveFailed", { overlap: true }).catch(() => {});
    const unlockTweenKey = getQuestObjectiveTweenKey(view.id, objectiveId);
    const existingTimer = questObjectiveTweenTimerRefs.current.get(unlockTweenKey);
    if (existingTimer !== undefined) window.clearTimeout(existingTimer);
    const unlockTweenTimer = questObjectiveUnlockTweenTimerRefs.current.get(unlockTweenKey);
    if (unlockTweenTimer !== undefined) {
      window.clearTimeout(unlockTweenTimer);
      questObjectiveUnlockTweenTimerRefs.current.delete(unlockTweenKey);
      setQuestObjectiveUnlockTweens((current) => {
        if (!(unlockTweenKey in current)) return current;
        const next = { ...current };
        delete next[unlockTweenKey];
        return next;
      });
    }
    questHudEventSequenceRef.current += 1;
    setActiveQuestHud(view);
    revealQuestHudForAutomaticPresentation();
    const sequence = questHudEventSequenceRef.current;
    // Each OBJ retains its own animation and expiry even during a batched update.
    setQuestObjectiveTweens((current) => ({
      ...current,
      [unlockTweenKey]: { questId: view.id, objectiveId, sequence },
    }));
    const timer = window.setTimeout(() => {
      if (questObjectiveTweenTimerRefs.current.get(unlockTweenKey) === timer) {
        questObjectiveTweenTimerRefs.current.delete(unlockTweenKey);
      }
      setQuestObjectiveTweens((current) => {
        if (current[unlockTweenKey]?.sequence !== sequence) return current;
        const next = { ...current };
        delete next[unlockTweenKey];
        return next;
      });
    }, failed ? QUEST_OBJECTIVE_FAILURE_TWEEN_MS : 1000);
    questObjectiveTweenTimerRefs.current.set(unlockTweenKey, timer);
  };

  const triggerQuestObjectiveUnlockTween = (
    view: QuestHudView,
    objectiveId: string,
  ) => {
    const currentView = getFirstActiveQuestHud();
    if (currentView?.id === view.id && currentView.stageId !== view.stageId) return;
    const tweenKey = getQuestObjectiveTweenKey(view.id, objectiveId);
    const existingTimer = questObjectiveUnlockTweenTimerRefs.current.get(tweenKey);
    if (existingTimer !== undefined) {
      window.clearTimeout(existingTimer);
    }
    questHudEventSequenceRef.current += 1;
    const sequence = questHudEventSequenceRef.current;
    const tween = { questId: view.id, objectiveId, sequence };
    setActiveQuestHud(view);
    revealQuestHudForAutomaticPresentation();
    setQuestObjectiveUnlockTweens((current) => ({
      ...current,
      [tweenKey]: tween,
    }));
    const timer = window.setTimeout(() => {
      if (questObjectiveUnlockTweenTimerRefs.current.get(tweenKey) === timer) {
        questObjectiveUnlockTweenTimerRefs.current.delete(tweenKey);
      }
      setQuestObjectiveUnlockTweens((current) => {
        if (current[tweenKey]?.sequence !== sequence) return current;
        const next = { ...current };
        delete next[tweenKey];
        return next;
      });
    }, 1000);
    questObjectiveUnlockTweenTimerRefs.current.set(tweenKey, timer);
  };

  const triggerQuestStageTransition = (
    view: QuestHudView,
    completionPresentationDelaySeconds = 0,
    startPresentationDelaySeconds = 0,
  ) => {
    setQuestStageEntryPending(false);
    questHudStageTransitionPresentationRef.current = {
      questId: view.id,
      stageId: view.stageId,
    };
    const transitionToken = questHudStageTransitionPresentationRef.current;
    // Keep the completed Stage on screen immediately.  This lets its final OBJ
    // render as checked while the actual quest state has already moved on.
    setActiveQuestHud(view);
    if (questHudEventTimerRef.current !== null) {
      window.clearTimeout(questHudEventTimerRef.current);
      questHudEventTimerRef.current = null;
      const finishPrevious = questHudEventFinishedRef.current;
      questHudEventFinishedRef.current = null;
      finishPrevious?.();
    }
    if (questStageTransitionTimerRef.current !== null) {
      window.clearTimeout(questStageTransitionTimerRef.current);
      questStageTransitionTimerRef.current = null;
    }
    const startEffectDelay = Number.isFinite(startPresentationDelaySeconds)
      ? Math.max(0, startPresentationDelaySeconds * 1000)
      : 0;
    const showStageEntering = () => {
      setQuestStageEntering(true);
      if (questStageEnteringTimerRef.current !== null) {
        window.clearTimeout(questStageEnteringTimerRef.current);
      }
      questStageEnteringTimerRef.current = window.setTimeout(() => {
        questStageEnteringTimerRef.current = null;
        setQuestStageEntering(false);
      }, 340);
    };
    const finishStageEntry = () => {
      if (questHudStageTransitionPresentationRef.current !== transitionToken) return;
      setQuestStageEntryPending(false);
      const presentation = questHudStageTransitionPresentationRef.current;
      if (presentation?.questId === view.id && presentation.stageId === view.stageId) {
        questHudStageTransitionPresentationRef.current = null;
        // Runtime 已先進入下一 Stage，但新 OBJ 必須到效果延遲結束的
        // 同一刻才第一次顯示，避免先露出再重播一次進場 Tween。
        setActiveQuestHud(getFirstActiveQuestHud());
        showStageEntering();
      }
    };
    const presentTransition = () => {
      if (questHudStageTransitionPresentationRef.current !== transitionToken) return;
      const currentEntry = questRuntimeManagerRef.current?.exportSave().quests[view.id];
      if (!currentEntry || currentEntry.state !== "active") return;
      const completedStageView = buildQuestHudView(view.id, { ...currentEntry, currentStageId: view.stageId, stageAvailableAtEpochMs: 0 });
      if (completedStageView) setActiveQuestHud(completedStageView);
      questHudEventSequenceRef.current += 1;
      revealQuestHudForAutomaticPresentation();
      setQuestHudEvent({
        kind: "next",
        questId: view.id,
        sequence: questHudEventSequenceRef.current,
      });
      playOneShotAudio("questStarted");
      questHudEventTimerRef.current = window.setTimeout(() => {
        questHudEventTimerRef.current = null;
        setQuestHudEvent((current) =>
          current?.kind === "next" && current.questId === view.id ? null : current,
        );
        if (startEffectDelay <= 0) {
          finishStageEntry();
          return;
        }
        // NEXT 已結束，但仍在等待純視覺效果延遲；保持舊 Stage 快照，
        // 並隱藏其 OBJ 區，直到新 Stage 能連同 Tween 一次出現。
        setQuestStageEntryPending(true);
        questStageTransitionTimerRef.current = window.setTimeout(() => {
          questStageTransitionTimerRef.current = null;
          finishStageEntry();
        }, startEffectDelay);
      }, 3000);
    };
    const completionEffectDelay = Number.isFinite(completionPresentationDelaySeconds)
      ? Math.max(0, completionPresentationDelaySeconds * 1000)
      : 0;
    if (completionEffectDelay <= 0) presentTransition();
    else {
      const timer = window.setTimeout(() => {
        questPresentationTimerRefs.current = questPresentationTimerRefs.current.filter(
          (candidate) => candidate !== timer,
        );
        presentTransition();
      }, completionEffectDelay);
      questPresentationTimerRefs.current.push(timer);
    }
  };

  const scheduleQuestPresentation = (
    delaySeconds: number | undefined,
    callback: () => void,
  ) => {
    const delayMilliseconds = Number.isFinite(delaySeconds)
      ? Math.max(0, Number(delaySeconds) * 1000)
      : 0;
    if (delayMilliseconds <= 0) {
      callback();
      return;
    }
    const timer = window.setTimeout(() => {
      questPresentationTimerRefs.current = questPresentationTimerRefs.current.filter(
        (candidate) => candidate !== timer,
      );
      callback();
    }, delayMilliseconds);
    questPresentationTimerRefs.current.push(timer);
  };

  const scheduleQuestTeleport = (pointId: string, delayMilliseconds: number) => {
    const point = SCENE_TELEPORT_POINTS.find((candidate) =>
      candidate.id.toLocaleLowerCase() === pointId.trim().toLocaleLowerCase()
    );
    if (!point) {
      console.warn(`[QuestTeleport] Unknown teleport Point ID: ${pointId}`);
      return;
    }
    const applyTeleport = () => {
      if (!playerTeleportHandlerRef.current(point)) {
        pendingTeleportPointsRef.current.push(point);
      }
    };
    const safeDelay = Number.isFinite(delayMilliseconds)
      ? Math.max(0, delayMilliseconds)
      : 0;
    if (safeDelay <= 0) {
      applyTeleport();
      return;
    }
    const timerId = window.setTimeout(() => {
      teleportTimerIdsRef.current.delete(timerId);
      applyTeleport();
    }, safeDelay);
    teleportTimerIdsRef.current.add(timerId);
  };

  const applyDroppedWorldItems = (items: readonly DroppedWorldItem[]) => {
    const nextItems = [...items];
    droppedWorldItemsRef.current = nextItems;
    const gameMinutes = survivalStateRef.current.gameMinutes;
    sceneInteractablesRef.current = buildSceneInteractables(
      nextItems,
      itemPointProgressRef.current,
      gameMinutes,
      sceneEntryCollectedItemPointIdsRef.current,
      questRuntimeManagerRef.current,
    );
    setActiveMinimapItemPoints(
      SCENE_ITEM_POINTS.filter(
        (itemPoint) =>
          itemPoint.showOnMinimap &&
          isItemPointAvailable(
            itemPoint,
            itemPointProgressRef.current,
            gameMinutes,
            sceneEntryCollectedItemPointIdsRef.current,
            questRuntimeManagerRef.current,
          ),
      ),
    );
  };

  useEffect(() => {
    const hydrationTimer = window.setTimeout(async () => {
      // A New Game reload must never restore the portable autosave that the
      // player just replaced. Keep ignoring it until a fresh reset autosave
      // has been written successfully.
      const portableAutosave = isNewGameResetPending()
        ? { save: null, backend: "browser-session" as const }
        : await readSaveDataSlot("autosave");
      if (portableAutosave.save) {
        applySaveDataToRuntimeStorage(portableAutosave.save);
        setSaveDataBackend(portableAutosave.backend);
        const savedScene = SCENE_REGISTRY.get(portableAutosave.save.progress.sceneId);
        if (savedScene && savedScene.sceneId !== SCENE_DATA.sceneId) {
          activateSceneRuntime(savedScene);
          playerPositionRef.current = { ...SPAWN };
          playerFacingRef.current = SCENE_START_FACING;
          setFacing(SCENE_START_FACING);
          setCurrentSceneId(savedScene.sceneId);
        }
      }
      const loadedBackpack = loadEquippedBackpack();
      const loadedInventory = normalizeBackpackInventory(loadPlayerInventory(), loadedBackpack);
      equippedBackpackRef.current = loadedBackpack;
      setEquippedBackpack(loadedBackpack);
      observedBackpackInventoryRef.current = loadedInventory;
      const loadedCollectedWorldItemIds = loadCollectedWorldItemIds();
      const loadedDroppedWorldItems = restoreDroppedWorldItems();
      const loadedItemPointProgress = loadItemPointProgress();
      const loadedHotbarAssignments = loadHotbarAssignments();
      const loadedSurvivalState = loadSurvivalState();
      const loadedDayNightEffectEnabled = loadDayNightEffectEnabled();
      const loadedInteractionUsage = loadInteractionUsageState(
        loadedSurvivalState.gameMinutes,
      );
      const loadedStoryProgress = loadStoryProgress();
      plantController.hydrate();
      const loadedQuestSave = loadQuestSaveData();
      const loadedCampPowerState = activateCampPowerDailyConsumptionAfterQuest(
        loadCampPowerState(loadedSurvivalState.gameMinutes),
        loadedQuestSave?.quests[CAMP_POWER_DAILY_CONSUMPTION_QUEST_ID]?.state ===
          "completed",
        loadedSurvivalState.gameMinutes,
      );
      playerInventoryRef.current = loadedInventory;
      collectedWorldItemIdsRef.current = loadedCollectedWorldItemIds;
      droppedWorldItemsRef.current = loadedDroppedWorldItems;
      itemPointProgressRef.current = loadedItemPointProgress;
      hotbarAssignmentsRef.current = loadedHotbarAssignments;
      survivalTick.clear();
      survivalStateRef.current = loadedSurvivalState;
      campPowerStateRef.current = loadedCampPowerState;
      dayNightEffectEnabledRef.current = loadedDayNightEffectEnabled;
      previousSurvivalDisplayValuesRef.current = getSurvivalDisplayValues(
        loadedSurvivalState.values,
      );
      interactionUsageRef.current = loadedInteractionUsage;
      currentStoryChapterRef.current = loadedStoryProgress.currentChapter;
      storyProgressRef.current = loadedStoryProgress;
      // 章節確定後才開放 BGM：第二章延後 2 秒再開始
      bgmStartHoldUntilRef.current = loadedStoryProgress.currentChapter === 2
        ? performance.now() + CHAPTER02_BGM_START_DELAY_MS
        : 0;
      requestBgmPlaybackRef.current();
      questRuntimeManagerRef.current = new QuestRuntimeManager(
        QUEST_DOCUMENT,
        {
          runCompletionTrigger: async (type, triggerId) => {
            if (type === "dialogue") {
              const result = await dialogueManager.playRegistered(
                triggerId,
                {
                  id: `quest-completion:${triggerId}`,
                  label: triggerId,
                  type: "dialogue",
                },
              );
              return result.completed;
            }

            const flow = STORY_EVENT_FLOWS[triggerId] ??
              QUEST_STAGE_EVENT_FLOWS[triggerId];
            if (!flow) return false;
            return await chapterFlowManagerRef.current?.run(flow) === true;
          },
          // Objective / Stage completion fields historically accept either a
          // registered story flow ID or a registered dialogue ID. Resolve both
          // here so an Objective completion script is not silently discarded.
          objectiveCompletionRules: QUEST_OBJECTIVE_COMPLETION_RULES,
          runEventFlow: async (eventFlowId) => {
            const flow = STORY_EVENT_FLOWS[eventFlowId] ??
              QUEST_STAGE_EVENT_FLOWS[eventFlowId];
            if (flow) {
              return await chapterFlowManagerRef.current?.run(flow) === true;
            }

            if (!dialogueManager.get(eventFlowId)) {
              console.warn(`[QuestRuntime] Unknown completion event: ${eventFlowId}`);
              return false;
            }

            const result = await dialogueManager.playRegistered(
              eventFlowId,
              {
                id: `quest-objective-completion:${eventFlowId}`,
                label: eventFlowId,
                type: "dialogue",
              },
            );
            return result.completed;
          },
          requestTeleport: (pointId, delayMilliseconds) => {
            scheduleQuestTeleport(pointId, delayMilliseconds);
          },
          onStateChanged: (questId, entry) => {
            const bgmQuestManager = questRuntimeManagerRef.current;
            if (bgmQuestManager) {
              bgmDirectorRef.current?.syncQuestSnapshot(
                bgmQuestManager.exportSave().quests,
              );
            } else {
              bgmDirectorRef.current?.syncQuestState(
                questId,
                entry.state,
                entry.currentStageId,
                entry.objectives,
              );
            }
            if (
              questId === CAMP_POWER_DAILY_CONSUMPTION_QUEST_ID &&
              entry.state === "completed" &&
              !campPowerStateRef.current.dailyConsumptionEnabled
            ) {
              applyCampPowerState(
                activateCampPowerDailyConsumptionAfterQuest(
                  campPowerStateRef.current,
                  true,
                  survivalStateRef.current.gameMinutes,
                ),
              );
            }
            requestStoryTriggerContactCheckRef.current();
            const manager = questRuntimeManagerRef.current;
            if (manager)
            {
              saveQuestSaveData(manager.exportSave());
              applyDroppedWorldItems(droppedWorldItemsRef.current);
              requestPortableAutosaveRef.current("quest-state-changed");
            }
            if (entry.state === "active") {
              const view = buildQuestHudView(questId, entry);
              const presentation = questHudStageTransitionPresentationRef.current;
              const isHoldingCompletedStage = presentation?.questId === questId &&
                presentation.stageId !== view?.stageId;
              // Do not let the real Stage switch overwrite the completed Stage
              // snapshot while its checkmark / delayed NEXT visual is still shown.
              if (view && !isHoldingCompletedStage) setActiveQuestHud(view);
            }
            setCompletedQuestHistory(getCompletedQuestHistory());
          },
          onQuestStarted: (questId, entry) => {
            // Quest start is the authoritative moment for quest-scoped BGM
            // rules. Sync here as well as in the shared state-change callback
            // so presentation scheduling cannot leave audio one quest behind.
            const manager = questRuntimeManagerRef.current;
            if (manager) {
              bgmDirectorRef.current?.syncQuestSnapshot(
                manager.exportSave().quests,
              );
            } else {
              bgmDirectorRef.current?.syncQuestState(
                questId,
                entry.state,
                entry.currentStageId,
                entry.objectives,
              );
            }
            const view = buildQuestHudView(questId, entry, true);
            const presentationDelay = QUEST_DOCUMENT.quests.find(
              (quest) => quest.id === questId,
            )?.startPresentationDelaySeconds;
            if (view) {
              scheduleQuestPresentation(presentationDelay, () => {
                const current = questRuntimeManagerRef.current?.exportSave().quests[questId];
                if (!current || current.state !== "active" || current.currentStageId !== entry.currentStageId ||
                    current.startPresentationAvailableAtEpochMs !== entry.startPresentationAvailableAtEpochMs) return;
                const currentView = buildQuestHudView(questId, current);
                if (!currentView) return;
                if (questId === FIRST_MAIN_QUEST_ID) {
                  setSurvivalExpanded(!mobileHudLayout);
                  setSurvivalMobileMode(
                    mobileHudLayout ? "collapsed" : "expanded",
                  );
                }
                triggerQuestHudVisual("accepted", currentView);
                if (questId === FIRST_MAIN_QUEST_ID) {
                  startNewPlayerQuestTutorial();
                }
              });
            }
          },
          onObjectiveCompleted: (questId, objectiveId, _stageId, entry, objective) => {
            const view = buildQuestHudView(questId, entry);
            if (view) {
              scheduleQuestPresentation(objective.completionPresentationDelaySeconds, () => {
                const currentEntry = questRuntimeManagerRef.current
                  ?.exportSave().quests[questId];
                // A delayed completion belongs to its original Stage. NEXT owns
                // the transition; never use the new Stage to animate an old OBJ.
                const heldStage = questHudStageTransitionPresentationRef.current;
                const belongsToHeldStage = heldStage?.questId === questId && heldStage.stageId === _stageId;
                if (!currentEntry || (currentEntry.currentStageId !== _stageId && !belongsToHeldStage) ||
                    !currentEntry.objectives[objectiveId]?.completed ||
                    currentEntry.objectives[objectiveId]?.completionAvailableAtEpochMs !== entry.objectives[objectiveId]?.completionAvailableAtEpochMs) return;
                const currentView = currentEntry
                  ? buildQuestHudView(questId, { ...currentEntry, currentStageId: _stageId, stageAvailableAtEpochMs: 0 })
                  : null;
                triggerQuestObjectiveTween(currentView ?? view, objectiveId);
              });
            }
            if (
              objective.completionInterfaceAction &&
              objective.completionInterfaceAction !== "none" &&
              objective.completionInterfaceId
            ) {
              window.queueMicrotask(() => {
                const open = objective.completionInterfaceAction === "open";
                switch (objective.completionInterfaceId) {
                  case "Inventory":
                    setInventoryPanelOpen(open);
                    break;
                  case "Options":
                    setOptionsPanelOpen(open);
                    break;
                }
              });
            }
          },
          onObjectiveProgressed: () => {
            playOneShotAudio("questObjectiveProgressed");
          },
          onObjectiveFailed: (questId, objectiveId, _stageId, entry) => {
            const view = buildQuestHudView(questId, entry);
            if (view) triggerQuestObjectiveTween(view, objectiveId, true);
          },
          onObjectiveActivated: (questId, objectiveId, _stageId, entry) => {
            if (questId === PLANT_QUEST_ID && objectiveId === PLANT_OBJECTIVE_ID && plantController.state.solved) {
              queueMicrotask(() => {
                const manager = questRuntimeManagerRef.current;
                if (completePhototropicQuestObjective(manager, plantController.state)) {
                  try { saveQuestSaveData(manager!.exportSave()); } catch { /* Retain validated success in memory. */ }
                  requestPortableAutosaveRef.current("phototropic-objective-restored");
                }
              });
            }
            const presentationKey = `${questId}:${_stageId}:${objectiveId}`;
            const due = entry.objectives[objectiveId]?.startPresentationAvailableAtEpochMs;
            const presented = questObjectiveActivationPresentationsRef.current;
            if (presented.has(presentationKey) && presented.get(presentationKey) === due) return;
            presented.set(presentationKey, due);
            const view = buildQuestHudView(questId, entry);
            const objective = QUEST_DOCUMENT.quests
              .find((quest) => quest.id === questId)
              ?.stages.flatMap((stage) => stage.objectives)
              .find((candidate) => candidate.id === objectiveId);
            if (view) {
              scheduleQuestPresentation(due == null ? objective?.startPresentationDelaySeconds : Math.max(0, due - Date.now()) / 1000, () => {
                const currentEntry = questRuntimeManagerRef.current?.exportSave().quests[questId];
                if (!currentEntry || currentEntry.state !== "active" || currentEntry.currentStageId !== _stageId ||
                    currentEntry.objectives[objectiveId]?.completed ||
                    currentEntry.objectives[objectiveId]?.startPresentationAvailableAtEpochMs !== due) return;
                const currentView = buildQuestHudView(questId, currentEntry);
                if (!currentView?.objectives.some(candidate => candidate.id === objectiveId)) return;
                playOneShotAudio("questObjectiveAdded");
                triggerQuestObjectiveUnlockTween(currentView, objectiveId);
              });
            }
          },
          onStageTransitionStarted: (
            questId,
            currentStageId,
            nextStageId,
            entry,
          ) => {
            const view = buildQuestHudView(questId, entry);
            const quest = QUEST_DOCUMENT.quests.find((candidate) => candidate.id === questId);
            const currentStage = quest?.stages.find((stage) => stage.id === currentStageId);
            const nextStage = quest?.stages.find((stage) => stage.id === nextStageId);
            if (view) {
              // Runtime may advance immediately, but the departing Stage must
              // finish its last delayed checkmark before NEXT replaces its rows.
              const now = Date.now();
              const checkmarkWait = Math.max(0, ...(currentStage?.objectives ?? []).map(objective => {
                const progress = entry.objectives[objective.id];
                if (!progress?.completed || progress.completionAvailableAtEpochMs == null) return 0;
                return progress.completionAvailableAtEpochMs +
                  Math.max(0, objective.completionPresentationDelaySeconds ?? 0) * 1000 + 1000 - now;
              }));
              triggerQuestStageTransition(
                view,
                Math.max(currentStage?.completionPresentationDelaySeconds ?? 0, checkmarkWait / 1000),
                nextStage?.startPresentationDelaySeconds,
              );
            }
          },
          onQuestCompleted: (questId, _entry, completePresentation) => {
            const manager = questRuntimeManagerRef.current;
            const entry = manager?.exportSave().quests[questId];
            const view = entry ? buildQuestHudView(questId, entry) : null;
            const presentationDelay = QUEST_DOCUMENT.quests.find(
              (quest) => quest.id === questId,
            )?.completionPresentationDelaySeconds;
            if (view) {
              scheduleQuestPresentation(presentationDelay, () => {
                const current = questRuntimeManagerRef.current?.exportSave().quests[questId];
                if (!current || current.state !== "completed" || current.completedOrder !== entry?.completedOrder) return;
                triggerQuestHudVisual("completed", view, completePresentation);
              });
            } else {
              completePresentation();
            }
            window.queueMicrotask(() => {
              const currentManager = questRuntimeManagerRef.current;
              if (!currentManager) return;
              const clock = getGameClock(survivalStateRef.current.gameMinutes);
              currentManager.startAvailableAutomaticQuests(
                clock.day,
                clock.hour * 60 + clock.minute,
                `CH${String(currentStoryChapterRef.current).padStart(2, "0")}`,
              );
              saveQuestSaveData(currentManager.exportSave());
            });
          },
          onQuestFailed: (questId, entry) => {
            const view = buildQuestHudView(questId, entry);
            if (view) triggerQuestHudVisual("failed", view);
          },
          onQuestAbandoned: (questId, entry) => {
            const view = buildQuestHudView(questId, entry);
            if (view) triggerQuestHudVisual("failed", view);
          },
        },
        loadedQuestSave,
      );
      questRuntimeManagerRef.current.syncCurrentInventory(loadedInventory, false);
      // A genuine saved success may predate OBJ20 wiring; geometry alone is never enough.
      completePhototropicQuestObjective(questRuntimeManagerRef.current, plantController.state);
      const currentQuestSave = questRuntimeManagerRef.current.exportSave();
      saveQuestSaveData(currentQuestSave);
      bgmDirectorRef.current?.syncQuestSnapshot(currentQuestSave.quests);
      const initialQuestHud = getFirstActiveQuestHud();
      setActiveQuestHud(initialQuestHud);
      setCompletedQuestHistory(getCompletedQuestHistory());
      sceneInteractablesRef.current = buildSceneInteractables(
        loadedDroppedWorldItems,
        loadedItemPointProgress,
        loadedSurvivalState.gameMinutes,
        sceneEntryCollectedItemPointIdsRef.current,
        questRuntimeManagerRef.current,
      );
      setActiveMinimapItemPoints(
        SCENE_ITEM_POINTS.filter(
          (itemPoint) =>
            itemPoint.showOnMinimap &&
            isItemPointAvailable(
              itemPoint,
              loadedItemPointProgress,
              loadedSurvivalState.gameMinutes,
              sceneEntryCollectedItemPointIdsRef.current,
              questRuntimeManagerRef.current,
            ),
        ),
      );
      setPlayerInventory(loadedInventory);
      setCollectedWorldItemIds(loadedCollectedWorldItemIds);
      setHotbarAssignments(loadedHotbarAssignments);
      setSurvivalState(loadedSurvivalState);
      setCampPowerState(loadedCampPowerState);
      saveCampPowerState(loadedCampPowerState);
      setDayNightEffectEnabled(loadedDayNightEffectEnabled);
      setDialogueTextSize(getDefaultDialogueTextSize());
      const mobileHud = isMobileHudLayout();
      const firstMainQuestState =
        currentQuestSave.quests[FIRST_MAIN_QUEST_ID]?.state;
      const waitingForFirstMainQuest =
        firstMainQuestState === undefined ||
        firstMainQuestState === "locked" ||
        firstMainQuestState === "available";
      setMobileHudLayout(mobileHud);
      setQuestMobileMode(
        mobileHud || waitingForFirstMainQuest ? "collapsed" : "mini",
      );
      setSurvivalMobileMode(
        mobileHud || waitingForFirstMainQuest ? "collapsed" : "mini",
      );
      setQuestCollapsed(
        waitingForFirstMainQuest
          ? true
          : mobileHud
            ? true
            : initialQuestHud
              ? getDefaultQuestCollapsed()
              : true,
      );
      setSurvivalExpanded(
        waitingForFirstMainQuest
          ? false
          : mobileHud
            ? false
            : getDefaultSurvivalExpanded(),
      );
      portableSaveHydratedRef.current = true;
      void listSaveDataSlots().then((slots) => {
        setSaveDataSlots(slots);
        setSaveDataBackend(slots[0]?.backend ?? portableAutosave.backend);
        setSaveDataStatus("");
      }).catch((error) => {
        console.error("[Echoes SaveData] 無法讀取存檔清單：", error);
        setSaveDataStatus("無法讀取本機 SaveData，請查看啟動記錄。 ");
      });
      setStoryReady(true);
    }, 0);
    return () => {
      window.clearTimeout(hydrationTimer);
      for (const timerId of teleportTimerIdsRef.current) {
        window.clearTimeout(timerId);
      }
      teleportTimerIdsRef.current.clear();
    };
  }, []);

  useEffect(() => {
    if (!storyReady) return;
    requestPortableAutosaveRef.current("story-ready");
    const timer = window.setInterval(() => {
      requestPortableAutosaveRef.current("periodic-progress");
    }, 10_000);
    return () => window.clearInterval(timer);
  }, [storyReady]);

  useEffect(() => {
    if (!storyReady) return;
    requestPortableAutosaveRef.current("inventory-or-world-progress");
  }, [campPowerState, collectedWorldItemIds, playerInventory, equippedBackpack, storyReady]);

  useEffect(() => {
    if (!storyReady) return;
    const previous = observedBackpackInventoryRef.current;
    observedBackpackInventoryRef.current = playerInventory;
    const acquired = Object.keys(playerInventory).filter(id =>
      canUpgradeBackpack(equippedBackpackRef.current, id) && playerInventory[id] > (previous[id] ?? 0));
    if (acquired.length) setPendingBackpacks(queue => [...new Set([...queue, ...acquired])]);
  }, [playerInventory, storyReady]);

  useEffect(() => {
    if (!storyReady || !pendingBackpacks.length || itemUseConfirmation || dialogueView ||
        optionsOpen || restartConfirmationOpen || debugItemSpawnerOpen || powerPuzzleOpen ||
        frequencyPuzzleOpen || weldingPuzzleOpen || starCardsOpen || starshipInteractionMenuOpen ||
        campPowerConfirmationOpen || sceneConnectionConfirmation || chapter04SavePromptOpen ||
        questItemSubmissionPrompt || inventoryItemInspect) return;
    const [id, ...rest] = pendingBackpacks;
    setPendingBackpacks(rest);
    if ((playerInventoryRef.current[id] ?? 0) > 0) openItemUseConfirmation(id, -1);
  }, [storyReady, pendingBackpacks, itemUseConfirmation, dialogueView, optionsOpen,
    restartConfirmationOpen, debugItemSpawnerOpen, powerPuzzleOpen, frequencyPuzzleOpen,
    weldingPuzzleOpen, starCardsOpen, starshipInteractionMenuOpen, campPowerConfirmationOpen,
    sceneConnectionConfirmation, chapter04SavePromptOpen, questItemSubmissionPrompt, inventoryItemInspect]);

  useEffect(() => () => {
    if (portableAutosaveTimerRef.current !== null) {
      window.clearTimeout(portableAutosaveTimerRef.current);
    }
  }, []);

  useEffect(() => {
    playerInventoryRef.current = playerInventory;
    questRuntimeManagerRef.current?.syncCurrentInventory(playerInventory);
    requestStoryTriggerContactCheckRef.current();
    const selectedItem =
      ITEM_DATABASE[selectedInventoryIndexRef.current]?.item;
    if (selectedItem && (playerInventory[selectedItem.id] ?? 0) > 0) return;
    const firstOwnedItem = getOwnedItemStacks(playerInventory)[0];
    if (!firstOwnedItem) return;
    selectedInventoryIndexRef.current = firstOwnedItem.databaseIndex;
    const selectionTimer = window.setTimeout(() => {
      setSelectedInventoryIndex(firstOwnedItem.databaseIndex);
    }, 0);
    return () => window.clearTimeout(selectionTimer);
  }, [playerInventory]);

  useEffect(() => {
    collectedWorldItemIdsRef.current = collectedWorldItemIds;
  }, [collectedWorldItemIds]);

  useEffect(() => {
    applyDroppedWorldItems(droppedWorldItemsRef.current);
  }, [itemPointRespawnCycle]);

  useEffect(() => {
    // 手機版只認瀏覽器真正的全螢幕或撐滿視窗的替代模式（iPhone）；
    // 「畫面等於螢幕大小」的判斷只用來偵測 PC 的 F11（與序章畫面共用 stage-fullscreen.ts）
    const updateFullscreenState = () => {
      setStageFullscreen(detectStageFullscreen({
        fallback: stageFullscreenFallbackRef.current,
        mobileLayout: isMobileHudLayout(),
      }));
    };

    updateFullscreenState();
    return subscribeStageFullscreenChanges(updateFullscreenState);
  }, []);

  const toggleStageFullscreen = async () => {
    const fullscreenDocument = document as Document & {
      webkitExitFullscreen?: () => void | Promise<void>;
      webkitFullscreenElement?: Element | null;
    };
    const fullscreenElement = document.fullscreenElement ?? fullscreenDocument.webkitFullscreenElement;
    try {
      if (fullscreenElement) {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else {
          await fullscreenDocument.webkitExitFullscreen?.();
        }
        return;
      }

      const target = gameShellRef.current as (HTMLElement & {
        webkitRequestFullscreen?: () => void | Promise<void>;
      }) | null;
      // 替代模式（不支援全螢幕 API，例如 iPhone）已開啟時，再按一次就回復
      if (stageFullscreenFallbackRef.current) {
        stageFullscreenFallbackRef.current = false;
        setStageFullscreen(false);
        return;
      }
      if (target?.requestFullscreen) {
        await target.requestFullscreen();
      } else if (target?.webkitRequestFullscreen) {
        await target.webkitRequestFullscreen();
      } else {
        stageFullscreenFallbackRef.current = true;
        setStageFullscreen(true);
      }
    } catch {
      stageFullscreenFallbackRef.current = !stageFullscreenFallbackRef.current;
      setStageFullscreen(stageFullscreenFallbackRef.current);
    }
  };

  useEffect(() => () => {
    const pendingDrag = pendingInventoryDragRef.current;
    if (pendingDrag?.timerId !== null && pendingDrag?.timerId !== undefined) {
      window.clearTimeout(pendingDrag.timerId);
    }
    if (hotbarFeedbackTimerRef.current !== null) {
      window.clearTimeout(hotbarFeedbackTimerRef.current);
    }
    if (hotbarSelectionHintTimerRef.current !== null) {
      window.clearTimeout(hotbarSelectionHintTimerRef.current);
    }
    if (survivalValueTweenExpiryTimerRef.current !== null) {
      window.clearTimeout(survivalValueTweenExpiryTimerRef.current);
    }
    if (timeElapsedNoticeTimerRef.current !== null) {
      window.clearTimeout(timeElapsedNoticeTimerRef.current);
    }
    if (questHudEventTimerRef.current !== null) {
      window.clearTimeout(questHudEventTimerRef.current);
    }
    questHudEventFinishedRef.current = null;
    for (const timer of questObjectiveTweenTimerRefs.current.values()) {
      window.clearTimeout(timer);
    }
    questObjectiveTweenTimerRefs.current.clear();
    for (const timer of questObjectiveUnlockTweenTimerRefs.current.values()) {
      window.clearTimeout(timer);
    }
    questObjectiveUnlockTweenTimerRefs.current.clear();
    if (questStageTransitionTimerRef.current !== null) {
      window.clearTimeout(questStageTransitionTimerRef.current);
    }
    if (questStageEnteringTimerRef.current !== null) {
      window.clearTimeout(questStageEnteringTimerRef.current);
    }
    for (const timer of questPresentationTimerRefs.current) {
      window.clearTimeout(timer);
    }
    questPresentationTimerRefs.current = [];
    questObjectiveActivationPresentationsRef.current.clear();
    if (questEventNoticeTimerRef.current !== null) {
      window.clearTimeout(questEventNoticeTimerRef.current);
    }
    if (delayedStoryDialogueTimerRef.current !== null) {
      window.clearTimeout(delayedStoryDialogueTimerRef.current);
      delayedStoryDialogueTimerRef.current = null;
    }
    cancelBlackScreenFade();
    for (const timerId of timePassTransitionTimersRef.current) {
      window.clearTimeout(timerId);
    }
    timePassTransitionTimersRef.current = [];
    if (timePassTransitionWatchdogRef.current !== null) {
      window.clearTimeout(timePassTransitionWatchdogRef.current);
      timePassTransitionWatchdogRef.current = null;
    }
    timePassInputLockedRef.current = false;
    if (mainObjectiveMarkerTimerRef.current !== null) {
      window.clearTimeout(mainObjectiveMarkerTimerRef.current);
    }
  }, []);

  useEffect(() => {
    const currentValues = getSurvivalDisplayValues(survivalState.values);
    const previousValues = previousSurvivalDisplayValuesRef.current;
    previousSurvivalDisplayValuesRef.current = currentValues;
    if (!previousValues) return;

    const changes = SURVIVAL_STATS.flatMap(({ id }) => {
      const delta = currentValues[id] - previousValues[id];
      return delta === 0 ? [] : [{ id, delta }];
    });
    if (changes.length === 0) return;

    const startedAt = window.performance.now();
    setSurvivalValueTweens((current) => {
      const next = { ...current };
      for (const { id, delta } of changes) {
        survivalValueTweenSequenceRef.current += 1;
        next[id] = {
          delta,
          sequence: survivalValueTweenSequenceRef.current,
          startedAt,
        };
      }
      return next;
    });
    if (survivalValueTweenExpiryTimerRef.current !== null) {
      window.clearTimeout(survivalValueTweenExpiryTimerRef.current);
    }
    survivalValueTweenExpiryTimerRef.current = window.setTimeout(() => {
      setSurvivalValueTweens({});
      survivalValueTweenExpiryTimerRef.current = null;
    }, SURVIVAL_VALUE_TWEEN_DURATION_MS);
  }, [
    survivalState.values.hunger,
    survivalState.values.spirit,
    survivalState.values.stamina,
    survivalState.values.thirst,
  ]);

  const pushPlayerInfoFloat = (
    segments: PlayerInfoFloatSegment[],
    now = window.performance.now(),
  ) => {
    playerInfoFloatSequenceRef.current += 1;
    playerInfoFloatsRef.current = appendPlayerInfoFloat(
      playerInfoFloatsRef.current,
      segments,
      playerInfoFloatSequenceRef.current,
      now,
    );
  };

  const showPlayerItemGain = (itemName: string, quantity: number) => {
    pushPlayerInfoFloat([
      { text: `+${Math.max(1, Math.floor(quantity))}`, tone: "positive" },
      { text: ` ${itemName}`, tone: "neutral" },
    ]);
  };

  const showPlayerSurvivalIncreases = (
    previousValues: SurvivalGameState["values"],
    nextValues: SurvivalGameState["values"],
  ) => {
    const labels: Array<[keyof SurvivalGameState["values"], string]> = [
      ["stamina", "體力"],
      ["hunger", "飽足"],
      ["thirst", "飲水"],
      ["spirit", "精神"],
    ];
    const now = window.performance.now();
    for (const [metric, label] of labels) {
      const delta = Math.round((nextValues[metric] - previousValues[metric]) * 10) / 10;
      if (delta <= 0) continue;
      pushPlayerInfoFloat(
        [
          {
            text: `+${Number.isInteger(delta) ? delta : delta.toFixed(1)}`,
            tone: "positive",
          },
          { text: ` ${label}`, tone: "neutral" },
        ],
        now,
      );
    }
  };

  const showInventoryFeedback = (
    message: string,
    slotIndex = -1,
    duration = 1100,
  ) => {
    hotbarUseSequenceRef.current += 1;
    setHotbarFeedback({
      message,
      sequence: hotbarUseSequenceRef.current,
      slotIndex,
    });
    if (hotbarFeedbackTimerRef.current !== null) {
      window.clearTimeout(hotbarFeedbackTimerRef.current);
    }
    hotbarFeedbackTimerRef.current = window.setTimeout(() => {
      setHotbarFeedback(null);
      hotbarFeedbackTimerRef.current = null;
    }, duration);
  };

  const closeDebugItemSpawner = () => {
    debugItemSpawnerOpenRef.current = false;
    setDebugItemSpawnerOpen(false);
    setDebugItemSpawnCommand("");
    canvasRef.current?.focus();
  };

  const submitDebugItemSpawn = (event: ReactFormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const command = debugItemSpawnCommand.trim();
    if (command.length > 0) lastDebugCommandRef.current = command;
    const succeeded = debugItemSpawnHandlerRef.current(command);
    if (succeeded) {
      closeDebugItemSpawner();
      return;
    }
    window.setTimeout(() => {
      debugItemInputRef.current?.focus();
      debugItemInputRef.current?.select();
    }, 0);
  };

  useEffect(() => {
    if (!debugItemSpawnerOpen) return;
    const focusTimer = window.setTimeout(() => {
      debugItemInputRef.current?.focus();
    }, 0);
    return () => window.clearTimeout(focusTimer);
  }, [debugItemSpawnerOpen]);

  const setHotbarSlotAssignment = (slotIndex: number, itemId: string | null) => {
    if (itemId && ITEM_BY_ID.get(itemId)?.backpackCapacityKg) return;
    const next = assignHotbarSlot(
      hotbarAssignmentsRef.current,
      slotIndex,
      itemId,
    );
    hotbarAssignmentsRef.current = next;
    setHotbarAssignments(next);
    saveHotbarAssignments(next);
    const item = itemId ? ITEM_BY_ID.get(itemId) : null;
    showInventoryFeedback(
      item
        ? `已將「${item.name}」指派至快捷格 ${slotIndex + 1}`
        : `已清除快捷格 ${slotIndex + 1}`,
      slotIndex,
      1400,
    );
  };

  const updateQuickAssign = (value: typeof quickAssignRef.current) => {
    quickAssignRef.current = value;
    setQuickAssign(value);
    if (!value && quickAssignReturnToInventoryRef.current) {
      quickAssignReturnToInventoryRef.current = false;
      setInventoryPanelOpen(true, true);
      returnInventoryActionToItems();
    }
  };
  const beginQuickAssign = (itemId: string) => {
    if ((playerInventoryRef.current[itemId] ?? 0) <= 0 || ITEM_BY_ID.get(itemId)?.backpackCapacityKg) return;
    const empty = hotbarAssignmentsRef.current.findIndex((id) => id === null);
    const slotIndex = empty < 0 ? 0 : empty;
    quickAssignReturnToInventoryRef.current = inventoryOpenRef.current &&
      questPromptInputModeRef.current === "gamepad" && inventoryGamepadModeRef.current === "dpad";
    setInventoryPanelOpen(false);
    setInventoryContextMenu(null);
    hideHotbarSelectionHint();
    quickAssignDirectionRef.current = 0;
    quickAssignCursorRef.current = false;
    activeHotbarSlotRef.current = slotIndex;
    setActiveHotbarSlot(slotIndex);
    updateQuickAssign({ itemId, slotIndex, cancel: false });
  };
  const confirmQuickAssign = () => {
    const pending = quickAssignRef.current;
    if (!pending) return;
    if (!pending.cancel && (playerInventoryRef.current[pending.itemId] ?? 0) > 0) {
      setHotbarSlotAssignment(pending.slotIndex, pending.itemId);
      playOneShotAudio("hotbarItemAssigned");
    }
    updateQuickAssign(null);
  };
  const moveQuickAssign = (horizontal: number, vertical: number) => {
    const pending = quickAssignRef.current;
    if (!pending) return;
    quickAssignCursorRef.current = false;
    const slotIndex = (pending.slotIndex + horizontal + HOTBAR_SLOT_COUNT) % HOTBAR_SLOT_COUNT;
    activeHotbarSlotRef.current = slotIndex;
    setActiveHotbarSlot(slotIndex);
    updateQuickAssign({ ...pending, slotIndex, cancel: vertical ? !pending.cancel : false });
  };

  const activateHotbarItem = (slotIndex: number) => {
    if (
      quickAssignRef.current ||
      // 劇情鎖住操作時，滑鼠點快捷欄也不能用道具（與數字鍵 1–6 一致）
      storyInputLockedRef.current ||
      newPlayerTutorialOpenRef.current ||
      optionsOpenRef.current ||
      inventoryOpenRef.current ||
      itemUseConfirmationOpenRef.current ||
      dialoguePlaybackRef.current
    ) return;
    const itemId = hotbarAssignmentsRef.current[slotIndex];
    const item = itemId ? ITEM_BY_ID.get(itemId) : undefined;
    if (!item) {
      showInventoryFeedback("此快捷格尚未指派道具", slotIndex);
      return;
    }
    activeHotbarSlotRef.current = slotIndex;
    setActiveHotbarSlot(slotIndex);
    useInventoryItem(item.id, slotIndex);
  };

  const showHotbarSelectionHint = (slotIndex: number) => {
    hotbarSelectionHintSequenceRef.current += 1;
    const sequence = hotbarSelectionHintSequenceRef.current;
    setHotbarSelectionHint({ slotIndex, sequence, visible: true });
    if (hotbarSelectionHintTimerRef.current !== null) {
      window.clearTimeout(hotbarSelectionHintTimerRef.current);
    }
    hotbarSelectionHintTimerRef.current = window.setTimeout(() => {
      setHotbarSelectionHint((current) =>
        current?.sequence === sequence
          ? { ...current, visible: false }
          : current,
      );
      hotbarSelectionHintTimerRef.current = null;
    }, 10_000);
  };

  const hideHotbarSelectionHint = () => {
    if (hotbarSelectionHintTimerRef.current !== null) {
      window.clearTimeout(hotbarSelectionHintTimerRef.current);
      hotbarSelectionHintTimerRef.current = null;
    }
    setHotbarSelectionHint((current) =>
      current ? { ...current, visible: false } : current,
    );
  };

  const selectHotbarSlot = (offset: number) => {
    const next =
      (activeHotbarSlotRef.current + offset + HOTBAR_SLOT_COUNT) %
      HOTBAR_SLOT_COUNT;
    activeHotbarSlotRef.current = next;
    setActiveHotbarSlot(next);
    showHotbarSelectionHint(next);
  };

  const selectInventoryItem = (slotIndex: number) => {
    const item = ITEM_DATABASE[slotIndex]?.item;
    if (!item || (playerInventoryRef.current[item.id] ?? 0) <= 0) return;
    inventoryEquippedBackpackSelectedRef.current = false;
    setSelectedEquippedBackpack(false);
    selectedInventoryIndexRef.current = slotIndex;
    setSelectedInventoryIndex(slotIndex);
  };

  const selectEquippedBackpack = () => {
    inventoryEquippedBackpackSelectedRef.current = true;
    setSelectedEquippedBackpack(true);
    setInventoryGamepadFocusValue("items");
    setInventoryContextMenu(null);
    clearInventoryHoverHint();
  };

  const setInventoryGamepadFocusValue = (
    focus: "items" | "actions",
  ) => {
    inventoryGamepadFocusRef.current = focus;
    setInventoryGamepadFocus(focus);
  };

  const setInventorySelectedActionValue = (
    action: InventorySelectedAction,
  ) => {
    inventorySelectedActionRef.current = action;
    setInventorySelectedAction(action);
  };

  function returnInventoryActionToItems() {
    if (!inventoryOpenRef.current || questPromptInputModeRef.current !== "gamepad" ||
      inventoryGamepadModeRef.current !== "dpad") return;
    setInventoryGamepadFocusValue("items");
    inventoryDirectionRearmRequiredRef.current = true;
    inventoryCursorRearmRequiredRef.current = true;
    clearInventoryHoverHint();
    if (document.activeElement instanceof HTMLElement &&
      document.activeElement.closest(".inventory-selected-actions")) document.activeElement.blur();
    if (inventoryEquippedBackpackSelectedRef.current) return;
    const selected = ITEM_DATABASE[selectedInventoryIndexRef.current]?.item;
    if (selected && (playerInventoryRef.current[selected.id] ?? 0) > 0) return;
    const candidates = Array.from(document.querySelectorAll<HTMLElement>(".inventory-item[data-inventory-index]"))
      .map(button => Number(button.dataset.inventoryIndex))
      .filter(index => {
        const item = ITEM_DATABASE[index]?.item;
        return item && (playerInventoryRef.current[item.id] ?? 0) > 0;
      });
    const next = candidates.find(index => index >= selectedInventoryIndexRef.current) ?? candidates.at(-1);
    if (next !== undefined) selectInventoryItem(next);
  }

  const enterInventorySelectedActions = () => {
    if (inventoryEquippedBackpackSelectedRef.current) {
      if (!getInventoryItemArtworkPreview(equippedBackpackRef.current)) return;
      clearInventoryHoverHint();
      inventoryGamepadModeRef.current = "dpad";
      setInventoryGamepadMode("dpad");
      inventoryCursorRearmRequiredRef.current = true;
      setInventorySelectedActionValue("inspect");
      setInventoryGamepadFocusValue("actions");
      return;
    }
    const item = ITEM_DATABASE[selectedInventoryIndexRef.current]?.item;
    if (!item || (playerInventoryRef.current[item.id] ?? 0) <= 0) return;
    clearInventoryHoverHint();
    inventoryGamepadModeRef.current = "dpad";
    setInventoryGamepadMode("dpad");
    inventoryCursorRearmRequiredRef.current = true;
    setInventorySelectedActionValue("use");
    setInventoryGamepadFocusValue("actions");
  };

  const getEnabledInventorySelectedActions = () =>
    Array.from(
      document.querySelectorAll<HTMLButtonElement>(
        ".inventory-selected-actions button[data-inventory-action]",
      ),
    )
      .filter((button) => !button.disabled)
      .map((button) => button.dataset.inventoryAction)
      .filter((action): action is InventorySelectedAction =>
        action === "use" ||
        action === "inspect" ||
        action === "quick" ||
        action === "discard",
      );

  const moveInventorySelectedActionSelection = (
    horizontal: number,
    vertical: number,
  ) => {
    const next = moveInventorySelectedAction(
      inventorySelectedActionRef.current,
      horizontal,
      vertical,
      getEnabledInventorySelectedActions(),
    );
    setInventorySelectedActionValue(next);
  };

  const activateInventorySelectedAction = () => {
    const button = document.querySelector<HTMLButtonElement>(
      `.inventory-selected-actions button[data-inventory-action="${inventorySelectedActionRef.current}"]`,
    );
    if (!button || button.disabled) return;
    button.click();
  };

  const activateInventoryItem = (slotIndex: number) => {
    const item = ITEM_DATABASE[slotIndex]?.item;
    if (!item || (playerInventoryRef.current[item.id] ?? 0) <= 0) return;
    selectInventoryItem(slotIndex);
    useInventoryItem(item.id, -1);
  };

  const publishItemUsedQuestEvent = (itemId: string) => {
    const questManager = questRuntimeManagerRef.current;
    if (!questManager) return;
    questGameEventSequenceRef.current += 1;
    questManager.handleEvent({
      type: "itemUsed",
      targetId: itemId,
      amount: 1,
      eventId:
        `itemUsed:${itemId}:${Date.now()}:` +
        `${questGameEventSequenceRef.current}`,
    });
    saveQuestSaveData(questManager.exportSave());
  };

  function executeInventoryItemUseAction(
    itemId: string,
    feedbackSlotIndex: number,
  ) {
    const item = ITEM_BY_ID.get(itemId);
    const action = item?.useAction;
    if (!item || !action || action.type !== "grant-items") return;

    const verb = resolveItemUseActionVerb(action.verb);
    const consumeQuantity = Math.max(
      1,
      Math.floor(Number(action.consumeQuantity) || 1),
    );
    const currentInventory = playerInventoryRef.current;
    if ((currentInventory[item.id] ?? 0) < consumeQuantity) {
      showInventoryFeedback(`「${item.name}」數量不足`, feedbackSlotIndex);
      return;
    }

    const resolvedRewards = action.rewards.flatMap((reward) => {
      const rewardItem = ITEM_BY_ID.get(reward.itemId);
      const quantity = Math.floor(Number(reward.quantity));
      if (!rewardItem || !Number.isFinite(quantity) || quantity < 1) return [];
      return [{
        item: rewardItem,
        quantity: Math.min(99, quantity),
        delivery: reward.delivery === "world" ? "world" as const : "inventory" as const,
      }];
    });
    if (
      action.rewards.length === 0 ||
      resolvedRewards.length !== action.rewards.length
    ) {
      showInventoryFeedback(
        `「${item.name}」的使用產物設定不完整，未消耗道具`,
        feedbackSlotIndex,
        1800,
      );
      return;
    }

    const spawnOrigin = { ...playerPositionRef.current };
    const nearbyWorldItems = droppedWorldItemsRef.current.filter(
      (worldItem) => worldItem.sceneId === SCENE_DATA.sceneId,
    );
    const plannedWorldItems: Array<{
      item: DroppedWorldItem;
      motion: WorldItemSpawnMotion;
    }> = [];

    for (const reward of resolvedRewards) {
      if (reward.delivery !== "world") continue;
      for (let instanceIndex = 0; instanceIndex < reward.quantity; instanceIndex += 1) {
        const placement = findSpawnedWorldItemPlacement(
          spawnOrigin,
          sizeRef.current * 0.14,
          [...nearbyWorldItems, ...plannedWorldItems.map((entry) => entry.item)],
        );
        if (!placement) {
          showInventoryFeedback(
            `角色附近沒有空間生成「${reward.item.name}」，未消耗「${item.name}」`,
            feedbackSlotIndex,
            2100,
          );
          return;
        }

        let worldItemId = "";
        do {
          droppedWorldItemSequenceRef.current += 1;
          worldItemId =
            `item-use:${SCENE_DATA.sceneId}:${item.id}:` +
            `${droppedWorldItemSequenceRef.current}`;
        } while (
          droppedWorldItemsRef.current.some(
            (worldItem) => worldItem.id === worldItemId,
          ) ||
          plannedWorldItems.some((entry) => entry.item.id === worldItemId)
        );

        const worldItem: DroppedWorldItem = {
          id: worldItemId,
          sceneId: SCENE_DATA.sceneId,
          itemId: reward.item.id,
          quantity: 1,
          position: placement.position,
          interactionPoint: placement.interactionPoint,
          pickRadius: 26,
          activationDistance: 48,
          createdFromInventory: false,
        };
        plannedWorldItems.push({
          item: worldItem,
          motion: createWorldItemSpawnMotion(
            performance.now(),
            spawnOrigin,
            placement.landing,
            placement.position,
          ),
        });
      }
    }

    let nextInventory = removeInventoryItem(
      currentInventory,
      item.id,
      consumeQuantity,
    );
    for (const reward of resolvedRewards) {
      if (reward.delivery !== "inventory") continue;
      nextInventory = grantInventoryItem(
        nextInventory,
        reward.item.id,
        reward.quantity,
        equippedBackpackRef.current,
      );
    }

    playerInventoryRef.current = nextInventory;
    setPlayerInventory(nextInventory);
    try {
      savePlayerInventory(nextInventory);
    } catch {
      // localStorage 不可用時仍保留本次記憶體狀態。
    }

    for (const reward of resolvedRewards) {
      if (reward.delivery === "inventory") {
        showPlayerItemGain(reward.item.name, reward.quantity);
      }
    }

    if (plannedWorldItems.length > 0) {
      for (const entry of plannedWorldItems) {
        worldItemSpawnMotionsRef.current.set(entry.item.id, entry.motion);
        worldItemLandingAudioPlayedRef.current.delete(entry.item.id);
      }
      const nextDroppedWorldItems = [
        ...droppedWorldItemsRef.current,
        ...plannedWorldItems.map((entry) => entry.item),
      ];
      applyDroppedWorldItems(nextDroppedWorldItems);
      try {
        saveDroppedWorldItems(nextDroppedWorldItems);
      } catch {
        // localStorage 不可用時仍保留本次記憶體狀態。
      }
      setInventoryPanelOpen(false);
    }

    publishItemUsedQuestEvent(item.id);
    const resultDescription = resolvedRewards
      .map((reward) =>
        reward.delivery === "world"
          ? `附近生成「${reward.item.name}」×${reward.quantity}`
          : `取得「${reward.item.name}」×${reward.quantity}`,
      )
      .join("、");
    showInventoryFeedback(
      `已${verb}「${item.name}」· ${resultDescription}`,
      feedbackSlotIndex,
      2200,
    );
  }

  function openItemUseConfirmation(
    itemId: string,
    feedbackSlotIndex: number,
  ) {
    const item = ITEM_BY_ID.get(itemId);
    if (!item || (!item.useAction && !item.backpackCapacityKg) || itemUseConfirmationOpenRef.current) return;
    if ((playerInventoryRef.current[item.id] ?? 0) <= 0) {
      showInventoryFeedback(`尚未持有「${item.name}」`, feedbackSlotIndex);
      return;
    }
    if (item.backpackCapacityKg && !canUpgradeBackpack(equippedBackpackRef.current, item.id)) {
      const currentCapacity = backpackCapacity(equippedBackpackRef.current);
      showInventoryFeedback(
        item.backpackCapacityKg > currentCapacity
          ? `需先裝備前一階背包，才能使用「${item.name}」升級`
          : `目前背包已達 ${currentCapacity}kg，無法使用「${item.name}」升級`,
        feedbackSlotIndex,
      );
      return;
    }
    const pending = { itemId: item.id, feedbackSlotIndex };
    itemUseConfirmationTriggerRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    pendingItemUseConfirmationRef.current = pending;
    itemUseConfirmationOpenRef.current = true;
    itemUseConfirmationGamepadModeRef.current = "dpad";
    itemUseConfirmationCursorRearmRequiredRef.current = false;
    setItemUseConfirmationChoiceValue("cancel");
    setItemUseConfirmation(pending);
    setInventoryContextMenu(null);
    confirmItemUseActionRef.current = () => {
      const currentPending = pendingItemUseConfirmationRef.current;
      if (!currentPending) return;
      closeItemUseConfirmation();
      if (ITEM_BY_ID.get(currentPending.itemId)?.backpackCapacityKg) {
        const replacement = equipBackpack(playerInventoryRef.current, currentPending.itemId, equippedBackpackRef.current);
        if (!replacement) return;
        playerInventoryRef.current = replacement.inventory;
        equippedBackpackRef.current = replacement.equippedBackpack;
        setPlayerInventory(replacement.inventory);
        setEquippedBackpack(replacement.equippedBackpack);
        try {
          savePlayerInventory(replacement.inventory);
          saveEquippedBackpack(replacement.equippedBackpack);
        } catch { /* Keep session equipment if local storage is unavailable. */ }
        showInventoryFeedback(`背包已升級為「${ITEM_BY_ID.get(replacement.equippedBackpack)!.name}」· 升級材料已消耗`, currentPending.feedbackSlotIndex);
        return;
      }
      executeInventoryItemUseAction(
        currentPending.itemId,
        currentPending.feedbackSlotIndex,
      );
    };
  }

  function useInventoryItem(itemId: string, feedbackSlotIndex: number) {
    settleNaturalSurvivalRef.current();
    const item = ITEM_BY_ID.get(itemId);
    if (!item) return;
    if (item.useAction || item.backpackCapacityKg) {
      openItemUseConfirmation(item.id, feedbackSlotIndex);
      return;
    }
    const previousSurvivalValues = { ...survivalStateRef.current.values };
    const result = useSurvivalInventoryItem(
      playerInventoryRef.current,
      survivalStateRef.current,
      item.id,
      { allowFullRecovery: allowsFullRecoveryForQuest(item.id, questRuntimeManagerRef.current) },
    );
    let message: string;

    if (result.status === "not-owned") {
      message = `尚未持有「${item.name}」`;
    } else if (result.status === "interaction-only") {
      message = `「${item.name}」需要透過對應裝置使用`;
    } else if (result.status === "not-configured") {
      message = `嘗試使用「${item.name}」· 功能尚未開放`;
    } else if (result.status === "full") {
      message = "回復目標尚未缺少 1 點，未消耗道具";
    } else {
      survivalStateRef.current = result.survival;
      playerInventoryRef.current = result.inventory;
      setSurvivalState(result.survival);
      setPlayerInventory(result.inventory);
      showPlayerSurvivalIncreases(
        previousSurvivalValues,
        result.survival.values,
      );
      try {
        saveSurvivalState(result.survival);
        savePlayerInventory(result.inventory);
      } catch {
        // 無法使用本機儲存時，本次工作階段仍保留使用結果。
      }
      publishItemUsedQuestEvent(item.id);
      const successfulUseAudioEvent = getSuccessfulItemUseAudioEvent(item.id);
      if (successfulUseAudioEvent) {
        void audioEventManagerRef.current
          ?.play(successfulUseAudioEvent, { restart: true })
          .catch(() => {
            // 瀏覽器暫時阻擋音訊時，不影響已成功結算的道具使用。
          });
      }
      message = `已使用「${item.name}」· ${formatSurvivalEffects(item.survivalEffects)}`;
      returnInventoryActionToItems();
    }

    showInventoryFeedback(message, feedbackSlotIndex);
  }

  const getHotbarSlotAtPoint = (x: number, y: number) => {
    const element = document.elementFromPoint(x, y);
    const slot = element?.closest<HTMLElement>(".hotbar-slot[data-hotbar-index]");
    const index = Number(slot?.dataset.hotbarIndex);
    return Number.isInteger(index) && index >= 0 && index < HOTBAR_SLOT_COUNT
      ? index
      : null;
  };

  const getGameShellPointerPosition = (clientX: number, clientY: number) => {
    const shellRect = gameShellRef.current?.getBoundingClientRect();
    return {
      x: clientX - (shellRect?.left ?? 0),
      y: clientY - (shellRect?.top ?? 0),
    };
  };

  const isBackpackEquipmentAtPoint = (x: number, y: number) =>
    Boolean(document.elementFromPoint(x, y)?.closest("[data-inventory-equipment='true']"));

  const startInventoryDrag = (pending: PendingInventoryDrag, x: number, y: number) => {
    if (pendingInventoryDragRef.current !== pending) return;
    pending.active = true;
    if (pending.timerId !== null) {
      window.clearTimeout(pending.timerId);
      pending.timerId = null;
    }
    setInventoryContextMenu(null);
    // 拖曳預覽為 position: fixed，直接使用視窗座標
    setInventoryDrag({
      itemId: pending.itemId,
      pointerId: pending.pointerId,
      pointerType: pending.pointerType,
      x,
      y,
    });
    navigator.vibrate?.(12);
  };

  const beginInventoryDrag = (
    event: ReactPointerEvent<HTMLButtonElement>,
    itemId: string,
  ) => {
    if (event.button !== 0) return;
    const pending: PendingInventoryDrag = {
      itemId,
      pointerId: event.pointerId,
      pointerType: event.pointerType,
      startX: event.clientX,
      startY: event.clientY,
      active: false,
      timerId: null,
    };
    pendingInventoryDragRef.current = pending;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    if (event.pointerType !== "mouse") {
      pending.timerId = window.setTimeout(() => {
        startInventoryDrag(pending, pending.startX, pending.startY);
      }, 360);
    }
  };

  const moveInventoryDrag = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const pending = pendingInventoryDragRef.current;
    if (!pending || pending.pointerId !== event.pointerId) return;
    const distance = Math.hypot(
      event.clientX - pending.startX,
      event.clientY - pending.startY,
    );
    if (!pending.active && pending.pointerType === "mouse" && distance >= 5) {
      startInventoryDrag(pending, event.clientX, event.clientY);
    }
    if (!pending.active) return;
    event.preventDefault();
    setInventoryDrag((current) => current
      ? { ...current, x: event.clientX, y: event.clientY }
      : current);
    const backpack = Boolean(ITEM_BY_ID.get(pending.itemId)?.backpackCapacityKg);
    setBackpackDropTarget(backpack && isBackpackEquipmentAtPoint(event.clientX, event.clientY));
    setHotbarDropTarget(backpack ? null : getHotbarSlotAtPoint(event.clientX, event.clientY));
  };

  const finishInventoryDrag = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const pending = pendingInventoryDragRef.current;
    if (!pending || pending.pointerId !== event.pointerId) return;
    if (pending.timerId !== null) window.clearTimeout(pending.timerId);
    if (pending.active) {
      event.preventDefault();
      suppressInventoryClickRef.current = true;
      if (ITEM_BY_ID.get(pending.itemId)?.backpackCapacityKg) {
        if (isBackpackEquipmentAtPoint(event.clientX, event.clientY)) {
          const feedbackSlot = ITEM_DATABASE.findIndex(slot => slot.item?.id === pending.itemId);
          openItemUseConfirmation(pending.itemId, feedbackSlot);
        }
      } else {
        const slotIndex = getHotbarSlotAtPoint(event.clientX, event.clientY);
        if (slotIndex !== null) setHotbarSlotAssignment(slotIndex, pending.itemId);
      }
      window.setTimeout(() => {
        suppressInventoryClickRef.current = false;
      }, 0);
    }
    pendingInventoryDragRef.current = null;
    setInventoryDrag(null);
    setBackpackDropTarget(false);
    setHotbarDropTarget(null);
  };

  const cancelInventoryDrag = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const pending = pendingInventoryDragRef.current;
    if (!pending || pending.pointerId !== event.pointerId) return;
    if (pending.timerId !== null) window.clearTimeout(pending.timerId);
    pendingInventoryDragRef.current = null;
    setInventoryDrag(null);
    setBackpackDropTarget(false);
    setHotbarDropTarget(null);
  };

  const discardInventoryItem = (
    slotIndex: number,
    button: HTMLElement,
  ) => {
    const item = ITEM_DATABASE[slotIndex]?.item;
    const currentQuantity = item
      ? playerInventoryRef.current[item.id] ?? 0
      : 0;
    if (
      !item ||
      currentQuantity <= 0 ||
      !item.inventoryRules.discardable
    ) {
      return;
    }

    const placement = findDroppedWorldItemPlacement(
      playerPositionRef.current,
      playerFacingRef.current,
      sizeRef.current * 0.14,
      droppedWorldItemsRef.current.filter(
        (worldItem) => worldItem.sceneId === SCENE_DATA.sceneId,
      ),
    );
    if (!placement) {
      hotbarUseSequenceRef.current += 1;
      setHotbarFeedback({
        message: "角色附近沒有可放置道具的空間",
        sequence: hotbarUseSequenceRef.current,
        slotIndex: -1,
      });
      return;
    }

    let droppedWorldItemId = "";
    do {
      droppedWorldItemSequenceRef.current += 1;
      droppedWorldItemId =
        `inventory-drop:${SCENE_DATA.sceneId}:` +
        droppedWorldItemSequenceRef.current;
    } while (
      droppedWorldItemsRef.current.some(
        (worldItem) => worldItem.id === droppedWorldItemId,
      )
    );
    const droppedWorldItem: DroppedWorldItem = {
      id: droppedWorldItemId,
      sceneId: SCENE_DATA.sceneId,
      itemId: item.id,
      quantity: 1,
      position: placement.position,
      interactionPoint: placement.interactionPoint,
      pickRadius: 26,
      activationDistance: 48,
      createdFromInventory: true,
    };
    const dropDirection = {
      x: placement.position.x - playerPositionRef.current.x,
      y: placement.position.y - playerPositionRef.current.y,
    };
    const dropDistance = Math.max(
      1,
      Math.hypot(dropDirection.x, dropDirection.y),
    );
    const dropLanding = {
      x: placement.position.x - (dropDirection.x / dropDistance) * 20,
      y: placement.position.y - (dropDirection.y / dropDistance) * 20,
    };
    const facingVector = getDirectionVector(playerFacingRef.current);
    const dropStart = {
      x: playerPositionRef.current.x + facingVector.x * 8,
      y: playerPositionRef.current.y - (getWorld3d(SCENE_DATA.sceneId) ? WORLD3D_CHARACTER_HEIGHT : sizeRef.current) * 0.42,
    };
    worldItemSpawnMotionsRef.current.set(
      droppedWorldItemId,
      createWorldItemSpawnMotion(
        performance.now(),
        dropStart,
        dropLanding,
        placement.position,
      ),
    );
    worldItemLandingAudioPlayedRef.current.delete(droppedWorldItemId);
    const nextInventory = removeInventoryItem(
      playerInventoryRef.current,
      item.id,
      1,
    );
    const nextDroppedWorldItems = [
      ...droppedWorldItemsRef.current,
      droppedWorldItem,
    ];

    playerInventoryRef.current = nextInventory;
    applyDroppedWorldItems(nextDroppedWorldItems);
    setPlayerInventory(nextInventory);
    try {
      savePlayerInventory(nextInventory);
      saveDroppedWorldItems(nextDroppedWorldItems);
    } catch {
      // 無法使用本機儲存時，本次遊戲工作階段仍保留丟棄結果。
    }
    returnInventoryActionToItems();

    button.animate(
      [
        { transform: "scale(1)", filter: "brightness(1)" },
        {
          transform: "scale(0.86)",
          filter: "brightness(1.8) drop-shadow(0 0 8px #d65d53)",
          offset: 0.38,
        },
        { transform: "scale(1.04)", filter: "brightness(1.2)", offset: 0.72 },
        { transform: "scale(1)", filter: "brightness(1)" },
      ],
      { duration: 230, easing: "cubic-bezier(.2,.8,.2,1)" },
    );

    hotbarUseSequenceRef.current += 1;
    setHotbarFeedback({
      message:
        `已丟棄「${item.name}」×1` +
        ` · 目前持有 ${nextInventory[item.id] ?? 0}`,
      sequence: hotbarUseSequenceRef.current,
      slotIndex: -1,
    });
    if (hotbarFeedbackTimerRef.current !== null) {
      window.clearTimeout(hotbarFeedbackTimerRef.current);
    }
    hotbarFeedbackTimerRef.current = window.setTimeout(() => {
      setHotbarFeedback(null);
      hotbarFeedbackTimerRef.current = null;
    }, 1800);
  };

  const changeInventoryCategory = (category: InventoryCategory) => {
    setInventoryGamepadFocusValue("items");
    inventoryCategoryRef.current = category;
    setInventoryCategory(category);
    setInventoryPage(0);
    const currentItem = ITEM_DATABASE[selectedInventoryIndexRef.current]?.item;
    if (
      category !== "all" &&
      (!currentItem || getInventoryDisplayCategory(currentItem.category) !== category)
    ) {
      const nextItem = getOwnedItemStacks(playerInventoryRef.current).find(
        (stack) => getInventoryDisplayCategory(stack.definition.category) === category,
      );
      if (nextItem) selectInventoryItem(nextItem.databaseIndex);
    }
  };

  const changeInventoryCategoryByOffset = (offset: number) => {
    const currentIndex = INVENTORY_CATEGORIES.findIndex(
      (category) => category.id === inventoryCategoryRef.current,
    );
    const nextIndex = getClampedInventoryCategoryIndex(
      currentIndex,
      INVENTORY_CATEGORIES.length,
      offset,
    );
    if (nextIndex === currentIndex) return;
    changeInventoryCategory(INVENTORY_CATEGORIES[nextIndex].id);
  };

  const moveInventorySelection = (horizontal: number, vertical: number) => {
    const buttons = Array.from(
      document.querySelectorAll<HTMLButtonElement>(".inventory-item[data-inventory-index]"),
    );
    if (buttons.length === 0) {
      selectEquippedBackpack();
      return;
    }
    const grid = document.querySelector<HTMLElement>(".inventory-items");
    const columnCount = grid
      ? Math.max(1, window.getComputedStyle(grid).gridTemplateColumns.split(" ").length)
      : 4;
    if (inventoryEquippedBackpackSelectedRef.current) {
      if (horizontal > 0 || vertical > 0) {
        const nextIndex = Number(buttons[0].dataset.inventoryIndex);
        if (Number.isInteger(nextIndex)) selectInventoryItem(nextIndex);
      }
      return;
    }
    const currentPosition = Math.max(
      0,
      buttons.findIndex(
        (button) => Number(button.dataset.inventoryIndex) === selectedInventoryIndexRef.current,
      ),
    );
    let nextPosition = currentPosition;

    if (horizontal !== 0) {
      const pages = document.querySelector<HTMLElement>(".inventory-pages");
      if (horizontal < 0 && currentPosition % columnCount === 0 && Number(pages?.dataset.page) === 0) {
        selectEquippedBackpack();
        return;
      }
      const target = getInventoryHorizontalTarget(
        currentPosition, buttons.length, horizontal,
        Number(pages?.dataset.page) + 1 < Number(pages?.dataset.pageCount),
        Number(pages?.dataset.page) > 0,
      );
      if (target.pageOffset !== 0) {
        // Use the current rendered handler, not the game loop's initial page.
        changeInventoryPageRef.current(target.pageOffset, target.pageOffset < 0);
        return;
      }
      nextPosition = target.position;
    } else if (vertical !== 0) {
      const candidate = currentPosition + vertical * columnCount;
      if (candidate >= 0 && candidate < buttons.length) nextPosition = candidate;
    }

    const nextIndex = Number(buttons[nextPosition]?.dataset.inventoryIndex);
    if (Number.isInteger(nextIndex)) selectInventoryItem(nextIndex);
  };

  const playOneShotAudio = (eventName: AudioEventName) => {
    const audioEvents = audioEventManagerRef.current;
    if (!audioEvents) return;
    void audioEvents.play(eventName, { restart: true }).catch(() => {
      // A later interaction can retry from the beginning if browser autoplay
      // policy blocks this one-shot request.
    });
  };

  const playStarshipInteractionInput = useCallback(() => {
    const audioEvents = audioEventManagerRef.current;
    if (!audioEvents) return;
    void audioEvents.play("uiInput", { restart: true }).catch(() => {
      // Browser autoplay policy may block the first UI sound.
    });
  }, []);

  const handleStarshipInteractionControlModeChange = useCallback(
    (mode: StarshipInteractionControlMode) => {
      starshipInteractionControlModeRef.current = mode;
      if (mode === "pointer") activateQuestPromptInputMode("keyboard-mouse");
      else if (mode === "touch") activateQuestPromptInputMode("mobile");
      else if (mode === "cursor") activateQuestPromptInputMode("gamepad");
      // Directional focus is shared by keyboard and gamepad. Preserve the
      // owner selected immediately before this callback so keyboard arrows do
      // not turn the footer and interaction rules back into gamepad mode.
      else if (questPromptInputModeRef.current === "gamepad") {
        activateQuestPromptInputMode("gamepad");
      }
    },
    [activateQuestPromptInputMode],
  );

  const clearInventoryItemInspectImmediately = () => {
    if (inventoryItemInspectCloseTimerRef.current !== null) {
      window.clearTimeout(inventoryItemInspectCloseTimerRef.current);
      inventoryItemInspectCloseTimerRef.current = null;
    }
    inventoryItemInspectOpenRef.current = false;
    setInventoryItemInspect(null);
  };

  const openInventoryItemInspect = (
    item: Pick<ItemDefinition, "id" | "name" | "description">,
  ) => {
    const artwork = getInventoryItemArtworkPreview(item.id);
    if (!artwork) return;
    if (inventoryItemInspectCloseTimerRef.current !== null) {
      window.clearTimeout(inventoryItemInspectCloseTimerRef.current);
      inventoryItemInspectCloseTimerRef.current = null;
    }
    inventoryItemInspectOpenRef.current = true;
    inventoryDirectionRearmRequiredRef.current = true;
    clearInventoryHoverHint();
    setInventorySelectedActionValue("inspect");
    setInventoryGamepadFocusValue("actions");
    setInventoryContextMenu(null);
    setInventoryItemInspect({
      itemId: item.id,
      itemName: item.name,
      description: item.description,
      imagePath: artwork.inspectPath,
      closing: false,
    });
    playOneShotAudio("uiInput");
  };

  const closeInventoryItemInspect = () => {
    if (
      !inventoryItemInspectOpenRef.current ||
      inventoryItemInspectCloseTimerRef.current !== null
    ) {
      return;
    }
    playOneShotAudio("uiInput");
    setInventoryItemInspect((current) =>
      current ? { ...current, closing: true } : current,
    );
    inventoryItemInspectCloseTimerRef.current = window.setTimeout(() => {
      inventoryItemInspectCloseTimerRef.current = null;
      inventoryItemInspectOpenRef.current = false;
      if (inventoryOpenRef.current) {
        // The image owns input until its fade finishes; then return to items.
        const mode = questPromptInputModeRef.current === "gamepad" ? "dpad" : "cursor";
        inventoryGamepadModeRef.current = mode;
        setInventoryGamepadMode(mode);
        inventoryCursorRearmRequiredRef.current = true;
        inventoryDirectionRearmRequiredRef.current = true;
        setInventoryGamepadFocusValue("items");
        returnInventoryActionToItems();
        clearInventoryHoverHint();
      }
      setInventoryItemInspect(null);
    }, 200);
  };

  useEffect(() => {
    if (inventoryOpen) return;
    if (inventoryItemInspectCloseTimerRef.current !== null) {
      window.clearTimeout(inventoryItemInspectCloseTimerRef.current);
      inventoryItemInspectCloseTimerRef.current = null;
    }
    inventoryItemInspectOpenRef.current = false;
    setInventoryItemInspect(null);
    // The inspect layer belongs to the inventory and must not survive a
    // story/minigame transition that closes its parent panel directly.
  }, [inventoryOpen]);

  useEffect(
    () => () => {
      if (inventoryItemInspectCloseTimerRef.current !== null) {
        window.clearTimeout(inventoryItemInspectCloseTimerRef.current);
      }
    },
    [],
  );

  const stopFrequencyFineTuningAudio = (reset = false) => {
    if (frequencyFineAudioFrameRef.current !== null) {
      window.cancelAnimationFrame(frequencyFineAudioFrameRef.current);
      frequencyFineAudioFrameRef.current = null;
    }
    frequencyFineAudioActiveUntilRef.current = 0;
    frequencyFineAudioPlayingRef.current = false;
    const audioEvents = audioEventManagerRef.current;
    audioEvents?.stop("frequencyFineFar", { reset });
    audioEvents?.stop("frequencyFineNear", { reset });
  };

  const updateFrequencyFineTuningAudio = (time: number) => {
    const audioEvents = audioEventManagerRef.current;
    if (
      !audioEvents ||
      !frequencyPuzzleOpenRef.current ||
      time > frequencyFineAudioActiveUntilRef.current
    ) {
      stopFrequencyFineTuningAudio(false);
      return;
    }

    const elapsedSeconds = Math.max(
      0,
      (time - frequencyFineAudioStartedAtRef.current) / 1000,
    );
    const mix = getFrequencyFineAudioMix(
      frequencyFineAudioStrengthRef.current,
      (elapsedSeconds / 1.15) % 1,
    );
    audioEvents.setVolume("frequencyFineFar", mix.farVolume);
    audioEvents.setVolume("frequencyFineNear", mix.nearVolume);
    frequencyFineAudioFrameRef.current = window.requestAnimationFrame(
      updateFrequencyFineTuningAudio,
    );
  };

  const continueFrequencyFineTuningAudio = (strength: number) => {
    const audioEvents = audioEventManagerRef.current;
    if (!audioEvents) return;
    const now = performance.now();
    frequencyFineAudioStrengthRef.current = clamp(strength, 0, 100);
    frequencyFineAudioActiveUntilRef.current = now + 150;

    if (!frequencyFineAudioPlayingRef.current) {
      frequencyFineAudioPlayingRef.current = true;
      frequencyFineAudioStartedAtRef.current = now;
      const initialMix = getFrequencyFineAudioMix(strength, 0);
      audioEvents.setVolume("frequencyFineFar", initialMix.farVolume);
      audioEvents.setVolume("frequencyFineNear", initialMix.nearVolume);
      void audioEvents.play("frequencyFineFar").catch(() => {});
      void audioEvents.play("frequencyFineNear").catch(() => {});
    }

    if (frequencyFineAudioFrameRef.current === null) {
      frequencyFineAudioFrameRef.current = window.requestAnimationFrame(
        updateFrequencyFineTuningAudio,
      );
    }
  };

  const stopDialogueTypingAudio = () => {
    audioEventManagerRef.current?.stop("dialogueTyping");
  };

  const requestDialogueTypingAudioPlayback = (restart: boolean) => {
    const typing = dialogueTypingRef.current;
    const audioEvents = audioEventManagerRef.current;
    if (
      !audioEvents ||
      !typing ||
      typing.visibleCount >= typing.characters.length ||
      document.hidden
    ) {
      return;
    }
    void audioEvents.play("dialogueTyping", { restart }).catch(() => {
      // Browsers may wait for the next keyboard or pointer gesture before
      // allowing audio. The shared input retry handler requests playback again.
    });
  };

  const dialoguePlayer = createDialoguePlayer<SceneInteractable>({
    playback: dialoguePlaybackRef, typing: dialogueTypingRef, historyOpen: dialogueHistoryOpenRef,
    setView: setDialogueView, setHistory: setDialogueHistoryView,
    setChoice: setDialogueChoiceView,
    onChoiceMove: () => playOneShotAudio("uiInput"), onChoiceConfirm: () => playOneShotAudio("uiInput"),
    setTimer: (callback, delay) => window.setTimeout(callback, delay), clearTimer: timer => window.clearTimeout(timer),
    onTypingStart: requestDialogueTypingAudioPlayback, onTypingStop: stopDialogueTypingAudio,
    onLineSe: lineId => audioEventManagerRef.current?.triggerDialogueLineSe(lineId),
    onLineBgm: lineId => bgmDirectorRef.current?.triggerDialogueLine(lineId),
    onLineStarted: (dialogueId, lineId) => {
      whiteRiftRef.current?.lineStarted(dialogueId, lineId);
      // 綁定在這句台詞上的船艙爆炸
      if (isShipEffectsScene(SHIP_EFFECTS_DATA, SCENE_DATA.sceneId, currentStoryChapterRef.current)) {
        shipFireRef.current?.triggerLine(lineId, (boomId) => storyProgressRef.current.storyFlags[shipBoomFlag(boomId)] === true);
      }
      // section-18 迫降：指定台詞開始時推進大氣進入效果的時間軸（跳得快時會加速追上）
      if (dialogueId === CHAPTER02_ATMOSPHERE_ENTRY_DIALOGUE_ID && currentStoryChapterRef.current === 2) {
        chapter02AtmosphereRef.current?.lineStarted(lineId);
        // 迫降中：火焰聲 3 支在 5 秒內從目前音量減掉 6 成
        if (lineId === SHIP_FIRE_LOOP_FADE_LINE_ID) {
          audioEventManagerRef.current?.fadeEventGain(SHIP_FIRE_LOOP_AUDIO_EVENTS, SHIP_FIRE_LOOP_FADE_GAIN, SHIP_FIRE_LOOP_FADE_SECONDS);
        }
      }
      if (dialogueId === CHAPTER02_CIRCUIT_DIALOGUE && lineId === CHAPTER02_CIRCUIT_SHAKE_LINE_ID) {
        circuitCameraShakeRef.current?.request();
        // 主震動（1.5 秒）結束後接著持續餘震
        circuitAftershockRef.current?.start(CHAPTER02_CIRCUIT_SHAKE.durationSeconds * 1000);
      }
      if (dialogueId === CHAPTER02_CIRCUIT_DIALOGUE) {
        // section-16 各句的金屬哀鳴／船體破損音效
        for (const eventName of CHAPTER02_CIRCUIT_LINE_AUDIO_EVENTS[lineId] ?? []) {
          void audioEventManagerRef.current?.play(eventName as AudioEventName, { restart: true }).catch(() => {
            // 瀏覽器暫時封鎖播放時維持安靜，不中斷對話
          });
        }
      }
      if (dialogueId === CHAPTER02_CIRCUIT_DIALOGUE && lineId === CHAPTER02_CIRCUIT_BLACKOUT_LINE_ID) {
        circuitAftershockRef.current?.stop();
        void chapterFlowManagerRef.current?.run(CHAPTER02_CIRCUIT_BLACKOUT_FLOW)
          .catch(error => console.error("[Chapter02 section-16 blackout]", error));
      }
    },
    onStart: () => { hideHotbarSelectionHint(); document.documentElement.classList.add("dialogue-cursor-active"); playOneShotAudio("dialogueOpened"); },
    onClose: () => { audioEventManagerRef.current?.clearDialogueLineSe(); document.documentElement.classList.remove("dialogue-cursor-active"); },
    onHistoryOpen: () => {
      playOneShotAudio("uiInput");
      window.requestAnimationFrame(() => {
        const history = dialogueHistoryScrollRef.current;
        if (history) history.scrollTop = history.scrollHeight;
        dialogueHistoryCloseRef.current?.focus({ preventScroll: true });
      });
    },
    onHistoryClose: () => { playOneShotAudio("uiInput"); window.requestAnimationFrame(() => dialogueBoxRef.current?.focus({ preventScroll: true })); },
  });
  const stopDialogueTyping = dialoguePlayer.stopTyping;
  const pauseDialogueTyping = dialoguePlayer.pauseTyping;
  const resumeDialogueTyping = dialoguePlayer.resumeTyping;
  const openDialogueHistory = dialoguePlayer.openHistory;
  const closeDialogueHistory = dialoguePlayer.closeHistory;
  const toggleDialogueHistory = dialoguePlayer.toggleHistory;
  const closeDialogue = dialoguePlayer.close;
  const presentDialogue = dialoguePlayer.present;

  if (!dialogueManagerRef.current) {
    dialogueManagerRef.current = new DialogueManager<SceneInteractable>();
  }
  const dialogueManager = dialogueManagerRef.current;
  dialogueManager.setPresenter((request, complete) => {
    if (inventoryOpenRef.current) {
      setInventoryPanelOpen(false);
    }
    presentDialogue(request.id, request.context, complete, request.script);
    const questManager = questRuntimeManagerRef.current;
    if (questManager) {
      questGameEventSequenceRef.current += 1;
      questManager.handleEvent({
        type: "dialogueStarted",
        targetId: request.id,
        eventId: `dialogueStarted:${SCENE_DATA.sceneId}:${request.id}:${questGameEventSequenceRef.current}`,
      });
      saveQuestSaveData(questManager.exportSave());
    }
    return closeDialogue;
  });
  const runAfterDialogueSubtitleEvents = async (dialogueId: string) => {
    const triggeredEvents = findStorySubtitleEvents(
      STORY_CHAPTERS,
      "afterDialogue",
      dialogueId,
    );
    for (const { chapterNumber, event } of triggeredEvents) {
      const completedCount = getStorySubtitleCompletedCount(
        storyProgressRef.current.completedEventIds,
        event.id,
      );
      if (completedCount >= Math.max(1, event.triggerCount)) continue;
      const flow = createStorySubtitleFlow(
        chapterNumber,
        event,
        completedCount + 1,
      );
      await chapterFlowManagerRef.current?.run(flow);
    }
  };
  const startChapter02WhiteRift = () => {
    // Saved before anything is shown; cleared only once section-13 ends and the white layer is clear.
    setStoryFlag(CHAPTER02_WHITE_RIFT_PENDING_FLAG, true);
    void chapterFlowManagerRef.current?.run(CHAPTER02_WHITE_RIFT_FLOW)
      .then(() => runAfterDialogueSubtitleEvents(CHAPTER02_WHITE_RIFT_TRIGGER))
      .catch(error => console.error("[Chapter02 white rift]", error));
  };
  // ---------- 第二章墜落倒數 ----------
  const commitChapter02CountdownStory = (next: StoryProgress, persist: boolean) => {
    storyProgressRef.current = next;
    if (!persist) return;
    saveStoryProgress(next);
    requestPortableAutosaveRef.current("chapter02-countdown");
  };
  const showChapter02Countdown = (view: Chapter02CountdownView) => {
    chapter02CountdownViewRef.current = view;
    setChapter02CountdownView(view);
    if (view === "intro") {
      setChapter02CountdownIntroKey(key => key + 1);
      chapter02CountdownCountFromRef.current = performance.now() + CHAPTER02_COUNTDOWN_FREEZE_AT_MS;
      void audioEventManagerRef.current?.play(CHAPTER02_COUNTDOWN_ALARM_EVENT, { restart: true }).catch(() => {
        // Audio availability must never block the countdown.
      });
    } else {
      chapter02CountdownCountFromRef.current = 0;
    }
  };
  const startChapter02Countdown = () => {
    const current = storyProgressRef.current;
    if (current.currentChapter !== 2 || current.storyFlags[CHAPTER02_COUNTDOWN_ACTIVE_FLAG] === true) return;
    const next = withChapter02CountdownRemaining({
      ...current,
      storyFlags: { ...current.storyFlags, [CHAPTER02_COUNTDOWN_ACTIVE_FLAG]: true },
    }, CHAPTER02_COUNTDOWN_START_MS);
    chapter02CountdownRemainingRef.current = CHAPTER02_COUNTDOWN_START_MS;
    commitChapter02CountdownStory(next, true);
    // Game Over 重試時讀回的檢查點：倒數剛出現、剩 06:00:00 的完整存檔
    try {
      const checkpoint = buildPortableSave("auto", next);
      if (checkpoint) window.localStorage.setItem(CHAPTER02_COUNTDOWN_CHECKPOINT_KEY, JSON.stringify(checkpoint));
    } catch (error) {
      console.warn("[Chapter02 countdown] 無法寫入重試檢查點", error);
    }
    showChapter02Countdown("intro");
  };
  // ---------- 第二章任務 6：拾取迴路模組 → section-16（OBJ 失敗與 section-17 見任務資料的失敗設定） ----------
  const advanceChapter02Circuit = (hasCircuitItem: boolean) => {
    const questManager = questRuntimeManagerRef.current;
    if (!questManager || chapter02CircuitPendingRef.current) return;
    if (!shouldPlayChapter02CircuitDialogue(questManager, hasCircuitItem)) return;
    chapter02CircuitPendingRef.current = true;
    window.setTimeout(() => {
      // 剛好有別的對話在播：放棄這次，讀檔時會再補播
      if (dialogueManager.isPlaying()) {
        chapter02CircuitPendingRef.current = false;
        return;
      }
      void dialogueManager.playRegistered(CHAPTER02_CIRCUIT_DIALOGUE, {
        id: `story:${CHAPTER02_CIRCUIT_DIALOGUE}`,
        label: CHAPTER02_CIRCUIT_DIALOGUE,
        type: "dialogue",
      }).then(() => {
        // 保險：對話中斷或跳過、沒經過 line-011 時，餘震也要停
        circuitAftershockRef.current?.stop();
        chapter02CircuitPendingRef.current = false;
      });
    }, CHAPTER02_CIRCUIT_DIALOGUE_DELAY_MS);
  };
  const restoreChapter02Countdown = () => {
    // section-14 播完但黑畫面傳送前就讀檔：直接補上傳送
    if (
      storyProgressRef.current.storyFlags[CHAPTER02_COUNTDOWN_FOLLOW_UP_DONE_FLAG] === true &&
      storyProgressRef.current.storyFlags[CHAPTER02_ESCAPE_ASSEMBLY_FLAG] !== true
    ) setStoryFlag(CHAPTER02_ESCAPE_ASSEMBLY_FLAG, true);
    // section-16 已播完（黑畫面中讀檔、還沒來得及寫回）：倒數一樣壓到 02:00 以內
    if (
      isChapter02CountdownRunning(storyProgressRef.current) &&
      questRuntimeManagerRef.current?.hasDialogueCompleted(CHAPTER02_CIRCUIT_DIALOGUE)
    ) capChapter02CountdownAfterSection16();
    const story = storyProgressRef.current;
    chapter02CountdownRemainingRef.current = getChapter02CountdownRemaining(story);
    showChapter02Countdown(resolveChapter02CountdownView(story));
  };
  /** section-16 播完（黑畫面中）：倒數超過 02:00 直接跳到 02:00，不到 2 分鐘不動 */
  const capChapter02CountdownAfterSection16 = () => {
    if (!isChapter02CountdownRunning(storyProgressRef.current)) return;
    const remaining = getChapter02CountdownRemaining(storyProgressRef.current);
    const capped = capChapter02CountdownAfterCircuit(remaining);
    if (capped === remaining) return;
    chapter02CountdownRemainingRef.current = capped;
    commitChapter02CountdownStory(withChapter02CountdownRemaining(storyProgressRef.current, capped), true);
  };
  const expireChapter02Countdown = () => {
    chapter02CountdownRemainingRef.current = 0;
    commitChapter02CountdownStory(withChapter02CountdownRemaining(storyProgressRef.current, 0), true);
    const next = { ...survivalStateRef.current, gameOverReason: CHAPTER02_CRASH_GAME_OVER_REASON };
    survivalStateRef.current = next;
    setSurvivalState(next);
    saveSurvivalState(next);
  };
  /** 每幀呼叫：對話、劇情演出、選單開啟或刷出動畫定格前不倒數；約每秒寫回存檔 */
  // section-17 播完（第二章）後 BGM 換成 Cosmic Trajectory2；每幀比對對話紀錄，正常播完、讀檔、Debug 跳關都一致
  const syncChapter02FollowUpBgm = () => {
    const director = bgmDirectorRef.current;
    if (!director) return;
    const active = currentStoryChapterRef.current === 2 &&
      (questRuntimeManagerRef.current?.hasDialogueCompleted(CHAPTER02_FOLLOW_UP_BGM_DIALOGUE) ?? false);
    const sync = chapter02FollowUpBgmSyncRef.current;
    if (sync.director === director && sync.active === active) return;
    chapter02FollowUpBgmSyncRef.current = { director, active };
    if (active) director.triggerEvent(CHAPTER02_FOLLOW_UP_BGM_EVENT_ID);
    else director.clearEvent(CHAPTER02_FOLLOW_UP_BGM_EVENT_ID);
  };
  const advanceChapter02Countdown = (paused: boolean, deltaSeconds: number) => {
    // 劇情進度被換掉（Quest 除錯跳回第二章開頭、換章等，不經過重新整理）而倒數已不存在時，收起倒數 UI
    if (
      chapter02CountdownViewRef.current !== "hidden" &&
      resolveChapter02CountdownView(storyProgressRef.current) === "hidden"
    ) {
      showChapter02Countdown("hidden");
    }
    if (!isChapter02CountdownRunning(storyProgressRef.current) || survivalStateRef.current.gameOverReason) return;
    if (paused || performance.now() < chapter02CountdownCountFromRef.current) return;
    const elapsedMs = Math.min(deltaSeconds, 0.1) * 1000;
    chapter02CountdownRemainingRef.current = Math.max(0, chapter02CountdownRemainingRef.current - elapsedMs);
    if (chapter02CountdownRemainingRef.current <= 0) {
      expireChapter02Countdown();
      return;
    }
    chapter02CountdownPersistElapsedRef.current += elapsedMs;
    const persist = chapter02CountdownPersistElapsedRef.current >= 1000;
    if (persist) chapter02CountdownPersistElapsedRef.current = 0;
    commitChapter02CountdownStory(
      withChapter02CountdownRemaining(storyProgressRef.current, chapter02CountdownRemainingRef.current),
      persist,
    );
    // 倒數走到 05:56:50 時自動播 section-14（播放期間倒數跟著對話暫停）
    if (
      !chapter02CountdownFollowUpPendingRef.current &&
      !dialogueManager.isPlaying() &&
      shouldPlayChapter02CountdownFollowUp(storyProgressRef.current)
    ) {
      chapter02CountdownFollowUpPendingRef.current = true;
      void dialogueManager.playRegistered(CHAPTER02_COUNTDOWN_FOLLOW_UP_DIALOGUE, {
        id: `story:${CHAPTER02_COUNTDOWN_FOLLOW_UP_DIALOGUE}`,
        label: CHAPTER02_COUNTDOWN_FOLLOW_UP_DIALOGUE,
        type: "dialogue",
      }).then(result => {
        chapter02CountdownFollowUpPendingRef.current = false;
        if (!result.completed) return;
        setStoryFlag(CHAPTER02_COUNTDOWN_FOLLOW_UP_DONE_FLAG, true);
        // 短暫黑畫面，全黑時 4 名 NPC 傳送到逃生通道出口旁
        void chapterFlowManagerRef.current?.run(CHAPTER02_ESCAPE_ASSEMBLY_FLOW)
          .catch(error => console.error("[Chapter02 escape assembly]", error));
      });
    }
  };
  /** 倒數歸零的 Game Over：讀回倒數出現時的檢查點，從 06:00:00 重來 */
  const retryChapter02Countdown = async () => {
    if (chapter02CountdownRetryInProgressRef.current) return;
    chapter02CountdownRetryInProgressRef.current = true;
    let checkpoint: EchoesSaveData | null = null;
    try {
      const saved = window.localStorage.getItem(CHAPTER02_COUNTDOWN_CHECKPOINT_KEY);
      checkpoint = saved ? normalizeEchoesSaveData(JSON.parse(saved)) : null;
    } catch {
      checkpoint = null;
    }
    if (!checkpoint) {
      // 沒有檢查點（例如換了瀏覽器）：保留目前進度，只把倒數重設回 06:00:00
      const story = withChapter02CountdownRemaining(storyProgressRef.current, CHAPTER02_COUNTDOWN_START_MS);
      const fallback = buildPortableSave("auto", story);
      if (fallback) checkpoint = { ...fallback, progress: { ...fallback.progress, survival: { ...fallback.progress.survival, gameOverReason: null } } };
    }
    // 停掉之後的自動存檔，避免 Game Over 狀態蓋過檢查點
    portableSaveHydratedRef.current = false;
    if (portableAutosaveTimerRef.current !== null) {
      window.clearTimeout(portableAutosaveTimerRef.current);
      portableAutosaveTimerRef.current = null;
    }
    try {
      await portableSaveWriteRef.current;
      if (checkpoint) {
        await writeSaveDataSlot("autosave", { ...checkpoint, savedAt: new Date().toISOString(), slotKind: "auto" });
        applySaveDataToRuntimeStorage(checkpoint);
      }
    } catch (error) {
      console.error("[Chapter02 countdown] 重試檢查點讀回失敗：", error);
    } finally {
      requestStartIn3d();
      requestSavedGameResume(SCENE_DATA.sceneId);
      window.location.reload();
    }
  };
  /** 第二章結尾：section-18（迫降墜毀）播完 → 黑畫面淡入 2 秒、停 1 秒 → 以「選擇第三章」相同流程進入第三章 */
  const runChapter02Ending = () => {
    if (chapter02EndingStartedRef.current) return;
    chapter02EndingStartedRef.current = true;
    storyInputLockedRef.current = true;
    setStoryInputLocked(true);
    const handOff = async () => {
      // 停掉之後的自動存檔：第三章以新遊戲狀態開始，舊的第二章自動存檔不會被讀回
      portableSaveHydratedRef.current = false;
      if (portableAutosaveTimerRef.current !== null) {
        window.clearTimeout(portableAutosaveTimerRef.current);
        portableAutosaveTimerRef.current = null;
      }
      try {
        await portableSaveWriteRef.current;
      } catch (error) {
        console.error("[Chapter02 ending] 等待自動存檔完成時失敗：", error);
      } finally {
        // 3D 版的第三章也用 3D 場景
        requestStartIn3d();
        requestChapterAutoStart(3);
        holdPointerCursorForHandoffRef.current?.();
        window.location.reload();
      }
    };
    // 全黑停留後：「第二章結束」字幕（同 chapter03-End 的規格；黑畫面保持全黑），播完才進第三章
    const playEndSubtitle = async () => {
      const found = findStorySubtitleEventById(STORY_CHAPTERS, CHAPTER02_END_SUBTITLE_EVENT_ID);
      if (!found) return;
      try {
        await chapterFlowManagerRef.current?.run(createStorySubtitleFlow(
          found.chapterNumber,
          { ...found.event, keepBlack: true },
          1,
          { blackAlreadyVisible: true },
        ));
      } catch (error) {
        console.error("[Chapter02 ending] 第二章結束字幕播放失敗：", error);
      }
    };
    holdPointerCursorForHandoffRef.current?.();
    // 大氣進入效果若還沒走完（快速跳過台詞），在黑畫面淡入期間走完
    chapter02AtmosphereRef.current?.finish(CHAPTER02_ATMOSPHERE_ENTRY_END_SECONDS, CHAPTER02_ENDING_BLACKOUT.fadeInMs / 1000);
    fadeBlackScreen(255, CHAPTER02_ENDING_BLACKOUT.fadeInMs, () => {
      window.setTimeout(() => void playEndSubtitle().then(handOff), CHAPTER02_ENDING_BLACKOUT.holdMs);
    });
  };
  const confirmGameOverAction = () => {
    if (survivalStateRef.current.gameOverReason === CHAPTER02_CRASH_GAME_OVER_REASON) void retryChapter02Countdown();
    else void confirmRestartNewGame();
  };

  dialogueManager.setCompletionListener((request) => {
    const startsWhiteRift = request.id === CHAPTER02_WHITE_RIFT_TRIGGER && currentStoryChapterRef.current === 2;
    // Acquire the existing story input lock synchronously, before this completion returns.
    if (startsWhiteRift) startChapter02WhiteRift();
    if (request.id === CHAPTER02_ENDING_DIALOGUE_ID && currentStoryChapterRef.current === 2) runChapter02Ending();
    if (request.id === CHAPTER02_CIRCUIT_DIALOGUE && currentStoryChapterRef.current === 2) capChapter02CountdownAfterSection16();
    if (request.id === CHAPTER02_COUNTDOWN_TRIGGER_DIALOGUE && currentStoryChapterRef.current === 2) {
      window.setTimeout(startChapter02Countdown, CHAPTER02_COUNTDOWN_DELAY_MS);
    }
    if (request.id === STARSHIP_CRAFTING_RETURN_DIALOGUE) {
      storyProgressRef.current = completeStarshipCraftingReturnDialogue(storyProgressRef.current);
      try { saveStoryProgress(storyProgressRef.current); } catch { /* Preserve session completion if local storage is unavailable. */ }
      requestPortableAutosaveRef.current("crafting-return-dialogue-completed");
    }
    const manager = questRuntimeManagerRef.current;
    if (manager) {
      questGameEventSequenceRef.current += 1;
      manager.handleEvent({
        type: "dialogueCompleted",
        targetId: request.id,
        eventId:
          `dialogueCompleted:${SCENE_DATA.sceneId}:${request.id}:` +
          `${questGameEventSequenceRef.current}`,
      });
      const clock = getGameClock(survivalStateRef.current.gameMinutes);
      manager.startAvailableAfterDialogueQuests(
        request.id,
        clock.day,
        clock.hour * 60 + clock.minute,
      );
      saveQuestSaveData(manager.exportSave());
    }
    if (!startsWhiteRift) void runAfterDialogueSubtitleEvents(request.id);
  });
  Object.entries(STORY_DIALOGUES).forEach(([dialogueId, script]) => {
    dialogueManager.register(dialogueId, script);
  });

  // 牌局關閉後稍等畫面切回船艙再播結果對話（等待期間鎖住操作）
  playStarCardsPostMatchDialogueRef.current = (dialogueId) =>
    scheduleRegisteredStoryDialogue(dialogueId, STAR_CARDS_POST_MATCH_DIALOGUE_DELAY_MS);

  const scheduleRegisteredStoryDialogue = (
    dialogueId: string,
    delayMilliseconds: number,
  ) => {
    if (delayedStoryDialogueTimerRef.current !== null) {
      window.clearTimeout(delayedStoryDialogueTimerRef.current);
    }
    storyInputLockedRef.current = true;
    setStoryInputLocked(true);
    setInventoryPanelOpen(false);
    delayedStoryDialogueTimerRef.current = window.setTimeout(() => {
      delayedStoryDialogueTimerRef.current = null;
      storyInputLockedRef.current = false;
      setStoryInputLocked(false);
      void dialogueManager.playRegistered(
        dialogueId,
        {
          id: `story:${dialogueId}`,
          label: dialogueId,
          type: "dialogue",
        },
      );
    }, Math.max(0, delayMilliseconds));
  };

  const presentInteractionIllustration = (
    interactable: SceneInteractable,
    play: (() => Promise<{ completed: boolean }>) | null,
    complete: () => void,
  ) => {
    const config = interactable.completionIllustration;
    if (!config?.enabled || !config.imagePath?.trim()) return false;
    const side = plantSideForInteraction(interactable.id);
    if (side) {
      const imagePath = resolveRuntimePublicAssetUrl(config.imagePath.replace(/^\/+/, ""));
      const releasePlantBgm = plantBgm.begin(plantController.state.solved);
      void runPhototropicInteractionFlow(play, {
        showBackground: () => { void illustrationController.open(imagePath, true, 0.5); },
        hideBackground: () => illustrationController.cancel(),
        openPuzzle: () => plantController.open(side, imagePath),
        cancelPuzzle: () => { plantController.cancel(); releasePlantBgm(); },
      }, complete).catch(error => console.error("[Phototropic interaction]", error));
      return true;
    }
    void runInteractionIllustrationFlow(config.withDialogue === true, play, {
      open: (concurrent) => illustrationController.open(resolveRuntimePublicAssetUrl(config.imagePath.replace(/^\/+/, "")), concurrent),
      close: () => illustrationController.close(),
      cancel: () => illustrationController.cancel(),
    }, complete).catch(error => console.error("[Interaction illustration]", error));
    return true;
  };

  const openDialogue = (
    interactable: SceneInteractable,
    onComplete?: () => void,
    dialogue: InteractionDialogueScript | null | undefined = interactable.dialogue,
  ) => {
    // 插圖流程最後也會呼叫 complete；對話選了 cancel 的選項時要一樣跳過後續互動
    let choiceCancelled = false;
    if (dialogue === interactable.dialogue && presentInteractionIllustration(interactable,
      () => dialogueManager.playUnique(`interaction:${interactable.id}`, dialogue ?? { lines: [] }, interactable)
        .then((result) => {
          if (result.choiceAction === "cancel") choiceCancelled = true;
          return result;
        }),
      () => { if (!choiceCancelled) onComplete?.(); })) return;
    return dialogueManager.playUnique(
    `interaction:${interactable.id}`,
    dialogue ?? { lines: [{ speaker: "", text: "..." }] },
    interactable,
    onComplete,
    );
  };

  const advanceDialogue = dialoguePlayer.advance;

  const markStoryEventCompleted = (eventId: string) => {
    const current = storyProgressRef.current;
    if (current.completedEventIds.includes(eventId)) return;
    const next = {
      ...current,
      completedEventIds: [...current.completedEventIds, eventId],
    };
    storyProgressRef.current = next;
    saveStoryProgress(next);
    requestPortableAutosaveRef.current("story-event-completed");
  };

  const setStoryFlag = (flagId: string, value: boolean) => {
    const current = storyProgressRef.current;
    if (current.storyFlags[flagId] === value) return;
    const next = {
      ...current,
      storyFlags: { ...current.storyFlags, [flagId]: value },
    };
    storyProgressRef.current = next;
    saveStoryProgress(next);
    requestPortableAutosaveRef.current("story-flag-changed");
  };

  const createChapterStartRuntimeSnapshot = (
    event: StorySubtitleEventDefinition | null,
  ): ChapterStartRuntimeSnapshot => {
    settleNaturalSurvivalRef.current();
    const currentSurvival = survivalStateRef.current;
    const elapsedMinutes = event
      ? getChapterStartElapsedMinutes(currentSurvival.gameMinutes, event)
      : 0;
    const survival = elapsedMinutes > 0
      ? advanceSurvivalByGameMinutes(currentSurvival, elapsedMinutes)
      : currentSurvival;
    return {
      elapsedMinutes,
      survival,
      campPower: elapsedMinutes > 0
        ? advanceCampPowerToGameMinutes(campPowerStateRef.current, survival.gameMinutes)
        : campPowerStateRef.current,
      interactionUsage: elapsedMinutes > 0
        ? ensureInteractionUsageCycle(interactionUsageRef.current, survival.gameMinutes)
        : interactionUsageRef.current,
    };
  };

  const commitChapterStartRuntimeSnapshot = (
    snapshot: ChapterStartRuntimeSnapshot,
  ) => {
    survivalTick.clear();
    survivalStateRef.current = snapshot.survival;
    setSurvivalState(snapshot.survival);
    saveSurvivalState(snapshot.survival);
    campPowerStateRef.current = snapshot.campPower;
    setCampPowerState(snapshot.campPower);
    saveCampPowerState(snapshot.campPower);
    interactionUsageRef.current = snapshot.interactionUsage;
    saveInteractionUsageState(snapshot.interactionUsage);
    requestStoryTriggerContactCheckRef.current();
  };

  if (!whiteRiftRef.current) {
    whiteRiftRef.current = new Chapter02WhiteRift({
      setOpacity: value => whiteRiftOverlayRef.current?.setOpacity(value),
      setSmear: amount => warpExitSmearOverlayRef.current?.setAmount(amount),
      setEmergencySuspended: suspended => {
        shipEmergencySuspendedRef.current = suspended;
        if (suspended) for (const event of CHAPTER02_SHAKE_AUDIO_EVENTS) audioEventManagerRef.current?.stop(event);
      },
      playDialogue: dialogueId => dialogueManager.playRegistered(dialogueId, {
        id: `story:${dialogueId}`, label: dialogueId, type: "dialogue",
      }),
      onFullWhite: () => setStoryFlag(CHAPTER02_WARP_EXITED_FLAG, true),
      onCompleted: () => setStoryFlag(CHAPTER02_WHITE_RIFT_PENDING_FLAG, false),
      onFadeInStart: () => {
        void audioEventManagerRef.current?.play(CHAPTER02_WARP_EXIT_FADE_IN_AUDIO_EVENT, { restart: true }).catch(() => {});
      },
      onRevealStart: () => {
        warpExitCameraShakeRef.current?.request();
        void audioEventManagerRef.current?.play(CHAPTER02_WARP_EXIT_FADE_OUT_AUDIO_EVENT, { restart: true }).catch(() => {});
      },
    });
  }
  if (!chapterFlowManagerRef.current) {
    chapterFlowManagerRef.current = new ChapterFlowManager({
      playWhiteRiftTransition: () => whiteRiftRef.current!.run(),
      cancelWhiteRiftTransition: () => whiteRiftRef.current?.cancel(),
      setInputLocked: (locked) => {
        storyInputLockedRef.current = locked;
        setStoryInputLocked(locked);
        if (locked) setInventoryPanelOpen(false);
      },
      setBlack: (visible) => {
        if (storySkipBlackoutGuardRef.current) return;
        cancelBlackScreenFade();
        setBlackScreenOpacity(visible ? 255 : 0);
      },
      fadeToBlack: (durationMs) => {
        if (storySkipBlackoutGuardRef.current) return;
        fadeBlackScreen(255, durationMs);
      },
      triggerBgmEvent: (eventId) => bgmDirectorRef.current?.triggerEvent(eventId),
      setStoryFlag: (flagId, value) => setStoryFlag(flagId, value),
      playAudioEvent: (eventName, delayMs) => {
        if (!(eventName in AUDIO_EVENT_CONFIG)) return;
        window.setTimeout(() => playOneShotAudio(eventName as AudioEventName), delayMs);
      },
      clearBgmEvent: (eventId) => bgmDirectorRef.current?.clearEvent(eventId),
      fadeFromBlack: (durationMs) => {
        if (storySkipBlackoutGuardRef.current) return;
        fadeBlackScreen(0, durationMs);
      },
      showCenteredText: (action) => {
        // 只在第三章的第一張黑幕字幕實際呈現時發出重播事件。
        // 不掛在 chapterStarted，避免讀檔略過已完成字幕也重播。
        if (
          chapterFlowManagerRef.current?.getActiveFlowId() === CHAPTER_3_START_FLOW.id &&
          action === CHAPTER_3_START_FLOW.actions.find((item) => item.type === "showCenteredText")
        ) {
          if (bgmDirectorRef.current) {
            bgmDirectorRef.current.triggerStorySubtitle("chapter03-Open");
          } else {
            pendingBgmSubtitleRef.current = "chapter03-Open";
          }
          requestBgmPlaybackRef.current();
        }
        setStoryCenteredText({
          lines: action.lines,
          fontSizesPx: action.fontSizesPx,
          fadeInMs: action.fadeInMs,
          holdMs: action.holdMs,
          fadeOutMs: action.fadeOutMs,
          fadeOnly: action.fadeOnly,
          sequence: Date.now(),
        });
      },
      restartCenteredTextFadeOut: (durationMs) => {
        setStoryCenteredText((current) => current ? {
          ...current,
          fadeInMs: 0,
          holdMs: 0,
          fadeOutMs: Math.max(0, durationMs),
          sequence: current.sequence + 1,
        } : null);
      },
      hideCenteredText: () => setStoryCenteredText(null),
      setCenteredTextHoldSkipPrompt: setCenteredTextHoldSkipPromptVisible,
      waitForDialogueEnd: () => new Promise<void>((resolve) => {
        const check = () => {
          if (dialogueManager.isPlaying()) window.setTimeout(check, 50);
          else resolve();
        };
        check();
      }),
      playDialogue: (dialogueId) => dialogueManager.playRegistered(
        dialogueId,
        {
          id: `story:${dialogueId}`,
          label: dialogueId,
          type: "dialogue",
        },
      ),
      startQuest: (questId) => {
        const manager = questRuntimeManagerRef.current;
        if (!manager) return;
        const clock = getGameClock(survivalStateRef.current.gameMinutes);
        manager.requestQuestStart(
          questId,
          clock.day,
          clock.hour * 60 + clock.minute,
        );
      },
      activateObjective: (objectiveId) => {
        const manager = questRuntimeManagerRef.current;
        if (!manager) return;
        if (!manager.activateObjective(
          objectiveId,
          chapterFlowManagerRef.current?.getActiveFlowId() ?? undefined,
        )) return;
        saveQuestSaveData(manager.exportSave());
      },
      showMainObjectiveMarker: (durationMs) => {
        if (mainObjectiveMarkerTimerRef.current !== null) {
          window.clearTimeout(mainObjectiveMarkerTimerRef.current);
        }
        const sequence = Date.now();
        const safeDurationMs = Math.max(1, durationMs);
        setMainObjectiveMarker({ sequence, durationMs: safeDurationMs });
        mainObjectiveMarkerTimerRef.current = window.setTimeout(() => {
          mainObjectiveMarkerTimerRef.current = null;
          setMainObjectiveMarker((current) =>
            current?.sequence === sequence ? null : current,
          );
        }, safeDurationMs);
      },
      cancelDialogue: () => dialogueManager.cancelCurrent(),
      runBlackSubtitleCheckpoint: (checkpointId, flowId) =>
        runChapter04SaveCheckpointRef.current(checkpointId, flowId),
      markCompleted: markStoryEventCompleted,
      isCompleted: (flowId) =>
        storyProgressRef.current.completedEventIds.includes(flowId),
      onActiveChanged: (active, _flowId, keepBlackAfterComplete) => {
        storyFlowActiveRef.current = active;
        setStoryFlowActive(active);
        if (!active) {
          setCenteredTextHoldSkipPromptVisible(false);
          const pendingChapterStart = pendingChapterStartRef.current;
          if (pendingChapterStart && storyEventManagerRef.current) {
            pendingChapterStartRef.current = null;
            void storyEventManagerRef.current.emit(
              "chapterStarted",
              pendingChapterStart,
            );
            return;
          }
          if (keepBlackAfterComplete) return;
          // ChapterFlowManager 已結束就不應再留下任何劇情遮罩。
          // 這是 UI 層的最後保險，避免 SKIP 完成與 React 狀態更新
          // 發生競態時，進度已完成但黑幕仍停在畫面上。
          storyInputLockedRef.current = false;
          setStoryInputLocked(false);
          setStoryFlowPaused(false);
          setStoryCenteredText(null);
          setStorySkipVisible(false);
          cancelBlackScreenFade();
          setBlackScreenOpacity(0);
        }
      },
      onPausedChanged: paused => { setStoryFlowPaused(paused); whiteRiftRef.current?.setPaused(paused); },
    });
  }
  const chapterFlowManager = chapterFlowManagerRef.current;
  const startAutomaticQuestsForChapter = (chapter: number) => {
    const manager = questRuntimeManagerRef.current;
    if (!manager) return;
    const clock = getGameClock(survivalStateRef.current.gameMinutes);
    const started = manager.startAvailableAutomaticQuests(
      clock.day,
      clock.hour * 60 + clock.minute,
      `CH${String(chapter).padStart(2, "0")}`,
    );
    if (started.length > 0) saveQuestSaveData(manager.exportSave());
  };
  const resumeAfterSkippedChapterOpen = () => {
    fadeBlackScreen(0, 1000, () => {
      storyInputLockedRef.current = false;
      setStoryInputLocked(false);
      setBlackScreenOpacity(0);
    });
  };

  if (!storyEventManagerRef.current) {
    const events = new StoryEventManager();
    const checkScene6Investigation = createScene6InvestigationStory({
      isTargetStage: () => questRuntimeManagerRef.current?.isQuestAtStage(
        "QUEST_CH04_MAIN_001", "QUEST_CH04_MAIN_001_STAGE_01",
      ) ?? false,
      getFlags: () => storyProgressRef.current.storyFlags,
      setFlag: setStoryFlag,
      isCompleted: completionId => storyProgressRef.current.completedEventIds.includes(completionId),
      markCompleted: markStoryEventCompleted,
      play: dialogueId => dialogueManager.playRegistered(dialogueId, {
        id: dialogueId,
        label: dialogueId,
        type: "dialogue",
      }),
    });
    events.on("interactionSettled", ({ interactionId }) => checkScene6Investigation(interactionId));
    events.on("gameReady", () => checkScene6Investigation());
    events.on("gameReady", ({ currentChapter }) => {
      // 單場景預覽不跑章節劇情（開場字幕、黑幕、教學）：直接拿掉開場黑幕
      if (PREVIEW_SCENE_ID) {
        setBlackScreenOpacity(0);
        return;
      }
      events.emit("chapterStarted", { chapter: currentChapter });
    });
    events.on("chapterStarted", async ({
      chapter,
      blackAlreadyVisible,
      chapterStartTimeAlreadyApplied,
    }) => {
      bgmDirectorRef.current?.setChapter(chapter);
      requestStoryTriggerContactCheckRef.current();
      const scriptId = getChapterOpenScriptId(chapter);
      const script = findStorySubtitleEventById(STORY_CHAPTERS, scriptId);
      if (script && !chapterStartTimeAlreadyApplied) {
        commitChapterStartRuntimeSnapshot(
          createChapterStartRuntimeSnapshot(script.event),
        );
      }
      if (chapter === 3) {
        const started = await chapterFlowManager.run(CHAPTER_3_START_FLOW);
        startAutomaticQuestsForChapter(chapter);
        if (!started) resumeAfterSkippedChapterOpen();
        return;
      }

      if (chapter === 2) {
        try {
          const started = await chapterFlowManager.run(createChapter02StartFlow());
          if (!started) resumeAfterSkippedChapterOpen();
        } catch (error) {
          console.error("[Chapter02] 開場流程未完成：", error);
          resumeAfterSkippedChapterOpen();
        }
        // 白畫面或 section-13 播到一半時重新整理／讀檔：從白畫面淡入重播一次
        if (shouldResumeChapter02WhiteRift(storyProgressRef.current.storyFlags, chapter, SCENE_DATA.sceneId)) {
          startChapter02WhiteRift();
        }
        restoreChapter02Countdown();
        // 拾取迴路模組後 section-16 沒播完就讀檔：重播；播完但還沒失敗：直接補上失敗
        advanceChapter02Circuit((playerInventoryRef.current[CHAPTER02_CIRCUIT_ITEM_ID] ?? 0) > 0);
        return;
      }

      if (!script) {
        console.info(
          `[ChapterStart] No ${scriptId} script is registered; continuing without it.`,
        );
        startAutomaticQuestsForChapter(chapter);
        resumeAfterSkippedChapterOpen();
        return;
      }

      const completedCount = getStorySubtitleCompletedCount(
        storyProgressRef.current.completedEventIds,
        script.event.id,
      );
      if (completedCount >= Math.max(1, script.event.triggerCount)) {
        startAutomaticQuestsForChapter(chapter);
        resumeAfterSkippedChapterOpen();
        return;
      }
      const started = await chapterFlowManager.run(createStorySubtitleFlow(
        chapter,
        script.event,
        completedCount + 1,
        { blackAlreadyVisible },
      ));
      startAutomaticQuestsForChapter(chapter);
      if (!started) {
        resumeAfterSkippedChapterOpen();
      }
    });
    events.on("storyZoneEntered", async ({ zoneId }) => {
      const zone = SCENE_STORY_TRIGGERS.find((item) => item.id === zoneId);
      if (!zone || storyFlowActiveRef.current || cutsceneActiveRef.current) return;
      const completionId = `story-zone:${SCENE_DATA.sceneId}:${zone.id}`;
      if (
        zone.once &&
        storyProgressRef.current.completedEventIds.includes(completionId)
      ) {
        return;
      }
      // 有演出時間軸：先跑演出（或被跳過），再播觸發區設定的對話 ID（有填才播）；沒有演出時照舊只播對話
      const cutscene = normalizeCutscene(zone.cutscene);
      const playZoneDialogue = async () => (await dialogueManager.playRegistered(
        zone.dialogueId,
        {
          id: completionId,
          label: zone.label,
          type: "dialogue",
        },
      )).completed;
      let completed: boolean;
      if (cutscene) {
        completed = (await runStoryCutscene(cutscene, completionId)) !== null;
        if (completed && zone.dialogueId.trim()) completed = await playZoneDialogue();
      } else {
        completed = await playZoneDialogue();
      }
      if (!completed || !completeStoryTriggerRef.current(zone)) return;
      const questManager = questRuntimeManagerRef.current;
      if (questManager) {
        questGameEventSequenceRef.current += 1;
        questManager.handleEvent({
          type: "storyTriggerCompleted",
          targetId: zone.id,
          eventId:
            `storyTriggerCompleted:${SCENE_DATA.sceneId}:${zone.id}:` +
            `${questGameEventSequenceRef.current}`,
        });
        for (const objectiveId of zone.activateObjectiveIds ?? []) {
          questManager.activateObjective(objectiveId);
        }
        saveQuestSaveData(questManager.exportSave());
      }
      if (zone.once) markStoryEventCompleted(completionId);
    });
    storyEventManagerRef.current = events;
  }

  useEffect(() => {
    if (!storyReady || storyReadyEmittedRef.current) return;
    storyReadyEmittedRef.current = true;
    void storyEventManagerRef.current?.emit("gameReady", {
      currentChapter: storyProgressRef.current.currentChapter,
    });
  }, [storyReady]);

  /** 執行劇情觸發區的演出時間軸；已有演出在跑時回傳 null */
  const runStoryCutscene = async (cutscene: Cutscene, cutsceneId: string) => {
    const runner = cutsceneRunnerRef.current!;
    if (runner.isRunning) return null;
    const world = () => cutsceneWorldRef.current;
    const wait = (seconds: number) =>
      world()?.wait(seconds) ?? new Promise<void>((resolve) => window.setTimeout(resolve, seconds * 1000));
    const durationOf = (step: CutsceneStep) => step.durationSeconds ?? getCutsceneStepDefaultDuration(step.type);
    const execute = async (step: CutsceneStep, instant: boolean): Promise<void> => {
      const seconds = durationOf(step);
      switch (step.type) {
        case "wait":
          if (!instant) await wait(seconds);
          return;
        case "dialogue":
          // 跳過時不補播對話
          if (instant || !step.dialogueId) return;
          await dialogueManager.playRegistered(step.dialogueId, {
            id: `cutscene:${cutsceneId}:${step.dialogueId}`, label: step.dialogueId, type: "dialogue",
          });
          return;
        case "cameraMove":
          if (!instant) await world()?.cameraMove(step, false);
          return;
        case "cameraReturn":
          if (!instant) await world()?.cameraReturn(seconds, false);
          return;
        case "cameraShake":
          if (instant) return;
          cutsceneShakeRef.current?.requestWith({
            amplitudeX: step.amplitude ?? 6, amplitudeY: step.amplitude ?? 6,
            durationSeconds: Math.max(0.05, seconds), count: step.count ?? Math.max(1, Math.round(seconds * 10)),
          });
          await wait(seconds);
          return;
        case "npcAction":
          await world()?.npcAction(step, instant);
          return;
        case "npcWalk":
          if (step.npcId) await world()?.npcWalk(step.npcId, instant);
          return;
        case "npcFace":
          if (step.npcId && step.facing) world()?.npcFace(step.npcId, step.facing);
          return;
        case "npcVisible":
          if (step.npcId) await world()?.npcVisible(step.npcId, step.visible !== false, seconds, instant);
          return;
        case "playerFace":
          if (step.facing) world()?.playerFace(step.facing);
          return;
        case "fadeToBlack":
        case "fadeFromBlack":
          // 跳過時黑幕由跳過流程接手
          if (instant || storySkipBlackoutGuardRef.current) return;
          fadeBlackScreen(step.type === "fadeToBlack" ? 255 : 0, seconds * 1000);
          await wait(seconds);
          return;
        case "flashWhite":
          if (instant) return;
          setCutsceneFlash({ sequence: Date.now(), durationMs: seconds * 1000 });
          await wait(seconds);
          return;
        case "letterbox":
          setCutsceneLetterbox({ visible: step.visible !== false, durationMs: instant ? 0 : seconds * 1000 });
          if (!instant) await wait(seconds);
          return;
        case "subtitle": {
          if (instant || !step.text) return;
          const fadeMs = seconds * 1000;
          const holdMs = (step.holdSeconds ?? 2) * 1000;
          const sequence = Date.now();
          setStoryCenteredText({ lines: step.text.split("\n"), fadeInMs: fadeMs, holdMs, fadeOutMs: fadeMs, sequence });
          await wait((fadeMs * 2 + holdMs) / 1000);
          setStoryCenteredText((current) => current?.sequence === sequence ? null : current);
          return;
        }
        case "audio":
          if (!instant && step.eventName && step.eventName in AUDIO_EVENT_CONFIG) playOneShotAudio(step.eventName as AudioEventName);
          return;
        case "bgm":
          if (!step.eventId) return;
          if (step.clear) bgmDirectorRef.current?.clearEvent(step.eventId);
          else bgmDirectorRef.current?.triggerEvent(step.eventId);
          return;
        case "setFlag":
          if (step.flagId) setStoryFlag(step.flagId, step.value !== false);
          return;
        case "startQuest": {
          const manager = questRuntimeManagerRef.current;
          if (!manager || !step.questId) return;
          const clock = getGameClock(survivalStateRef.current.gameMinutes);
          manager.requestQuestStart(step.questId, clock.day, clock.hour * 60 + clock.minute);
          saveQuestSaveData(manager.exportSave());
          return;
        }
        case "activateObjective": {
          const manager = questRuntimeManagerRef.current;
          if (!manager || !step.objectiveId) return;
          if (manager.activateObjective(step.objectiveId)) saveQuestSaveData(manager.exportSave());
          return;
        }
      }
    };
    return runner.run(cutscene, {
      wait,
      begin: () => {
        cutsceneActiveRef.current = true;
        // 可跳過的演出沿用劇情長按跳過（storyFlowActive 開著時才接受長按）
        if (cutscene.skippable) {
          storyFlowActiveRef.current = true;
          setStoryFlowActive(true);
        }
        if (cutscene.lockInput) {
          storyInputLockedRef.current = true;
          setStoryInputLocked(true);
          setInventoryPanelOpen(false);
        }
        if (cutscene.letterbox) setCutsceneLetterbox({ visible: true, durationMs: 500 });
        world()?.prepare(cutscene);
      },
      execute: (step, context) => execute(step, context.instant),
      settle: (step) => {
        if (!step.npcId) return;
        if (step.type === "npcWalk") world()?.settleNpcWalk(step.npcId);
        else if (step.type === "npcAction") world()?.settleNpcAction(step.npcId);
        else if (step.type === "npcVisible") world()?.settleNpcVisible(step.npcId);
      },
      finish: (_, skipped) => {
        cutsceneActiveRef.current = false;
        setCutsceneLetterbox({ visible: false, durationMs: skipped ? 0 : 500 });
        world()?.endCamera(skipped);
        // 跳過時由跳過流程在黑幕退場後解除鎖定
        if (skipped) return;
        if (cutscene.lockInput) {
          storyInputLockedRef.current = false;
          setStoryInputLocked(false);
        }
        if (cutscene.skippable) {
          storyFlowActiveRef.current = false;
          setStoryFlowActive(false);
          cancelStorySkipHold();
        }
      },
    });
  };

  const cancelStorySkipHold = (suppressClick = false) => {
    const hold = storySkipHoldRef.current;
    if (!hold) return;
    window.clearTimeout(hold.revealTimer);
    if (hold.completeTimer !== null) window.clearTimeout(hold.completeTimer);
    if (suppressClick && hold.revealed) {
      suppressNextStoryClickRef.current = true;
    }
    storySkipHoldRef.current = null;
    setStorySkipVisible(false);
  };

  const completeStorySkip = (source: "keyboard" | "gamepad" | "touch") => {
    storySkipHoldRef.current = null;
    if (chapterFlowManager.getActiveFlowId() === CHAPTER02_START_FLOW_ID) {
      setStorySkipVisible(false);
      suppressNextStoryClickRef.current = source === "touch";
      // Chapter 2 skips the introduction, then completes its briefing before granting work.
      chapterFlowManager.requestSkip();
      return;
    }
    storySkipBlackoutGuardRef.current = true;
    setStorySkipVisible(false);
    suppressNextStoryClickRef.current = source === "touch";

    cancelBlackScreenFade();
    setBlackScreenOpacity(255);
    // 先建立不可被其他清理工作中斷的視覺結束路徑。即使對話、音效或
    // ChapterFlow 的取消發生例外，黑幕仍會在一秒後確實移除並歸還操作權。
    setStoryCenteredText(null);
    setStoryFlowPaused(false);
    if (storySkipFinalizeTimerRef.current !== null) {
      window.clearTimeout(storySkipFinalizeTimerRef.current);
    }
    fadeBlackScreen(0, 1000);
    storySkipFinalizeTimerRef.current = window.setTimeout(() => {
      storySkipFinalizeTimerRef.current = null;
      storyInputLockedRef.current = false;
      storyFlowActiveRef.current = false;
      setStoryInputLocked(false);
      setStoryFlowActive(false);
      setStoryFlowPaused(false);
      setStoryCenteredText(null);
      setStorySkipVisible(false);
      setBlackScreenOpacity(0);
      storySkipBlackoutGuardRef.current = false;
    }, 1050);

    // 關閉畫面內容後再通知各管理器取消；這些工作不能阻擋上面的黑幕退場。
    try {
      stopDialogueTyping();
      dialoguePlaybackRef.current = null;
      dialogueHistoryOpenRef.current = false;
      document.documentElement.classList.remove("dialogue-cursor-active");
      setDialogueView(null);
      setDialogueHistoryView(null);
      dialogueManager.cancelCurrent();
    } finally {
      cutsceneRunnerRef.current?.skip();
      chapterFlowManager.requestSkip();
    }
  };

  const beginStorySkipHold = (
    source: "keyboard" | "gamepad" | "touch",
  ) => {
    if (
      !storyFlowActiveRef.current ||
      optionsOpenRef.current ||
      chapter04SavePromptOpenRef.current ||
      storySkipHoldRef.current
    ) {
      return false;
    }
    const hold = {
      source,
      revealTimer: 0,
      completeTimer: null as number | null,
      revealed: false,
    };
    hold.revealTimer = window.setTimeout(() => {
      if (storySkipHoldRef.current !== hold) return;
      hold.revealed = true;
      setStorySkipSequence((current) => current + 1);
      setStorySkipVisible(true);
      hold.completeTimer = window.setTimeout(() => {
        if (storySkipHoldRef.current !== hold) return;
        completeStorySkip(source);
      }, 2000);
    }, 1000);
    storySkipHoldRef.current = hold;
    return true;
  };

  const getPortableSaveSummary = (
    storyProgress: StoryProgress = storyProgressRef.current,
  ) => {
    const questSave = questRuntimeManagerRef.current?.exportSave() ?? loadQuestSaveData() ?? {
      schemaVersion: 1 as const,
      quests: {},
    };
    const entries = Object.entries(questSave.quests);
    const selectedEntry = entries.find(([, entry]) => entry.state === "active" && entry.tracked) ??
      entries.find(([, entry]) => entry.state === "active") ??
      entries.find(([, entry]) => entry.state === "available");
    const quest = selectedEntry
      ? QUEST_DOCUMENT.quests.find((candidate) => candidate.id === selectedEntry[0])
      : undefined;
    const stage = quest?.stages.find((candidate) => candidate.id === selectedEntry?.[1].currentStageId);
    const chapter = QUEST_DOCUMENT.chapters.find((candidate) => candidate.id === quest?.chapterId);
    const enteringChapter04 = storyProgress.currentChapter === CHAPTER04_NUMBER;
    return {
      questSave,
      summary: {
        chapterId: enteringChapter04
          ? CHAPTER04_ID
          : chapter?.id ?? `chapter-${storyProgress.currentChapter}`,
        chapterName: enteringChapter04
          ? CHAPTER04_NAME
          : chapter?.name ?? `第 ${storyProgress.currentChapter} 章`,
        questId: quest?.id ?? "free-exploration",
        questName: quest?.name ?? "Camping",
        stageId: stage?.id ?? "",
        stageName: stage?.name ?? "",
      },
    };
  };

  const buildPortableSave = (
    slotKind: "auto" | "manual",
    storyProgress: StoryProgress = storyProgressRef.current,
    runtimeSnapshot?: ChapterStartRuntimeSnapshot,
  ): EchoesSaveData | null => {
    const manager = questRuntimeManagerRef.current;
    if (!portableSaveHydratedRef.current || !manager) return null;
    settleNaturalSurvivalRef.current();
    const { questSave, summary } = getPortableSaveSummary(storyProgress);
    return {
      format: SAVE_DATA_FORMAT,
      schemaVersion: SAVE_DATA_SCHEMA_VERSION,
      savedAt: new Date().toISOString(),
      slotKind,
      summary,
      progress: {
        sceneId: SCENE_DATA.sceneId,
        survival: runtimeSnapshot?.survival ?? survivalStateRef.current,
        inventory: playerInventoryRef.current,
        equippedBackpack: equippedBackpackRef.current,
        quest: questSave,
        story: storyProgress,
        campPower: runtimeSnapshot?.campPower ?? campPowerStateRef.current,
        interactionUsage:
          runtimeSnapshot?.interactionUsage ?? interactionUsageRef.current,
        itemPointProgress: itemPointProgressRef.current,
        collectedWorldItemIds: Array.from(collectedWorldItemIdsRef.current),
        droppedWorldItems: convertPlacedItems(droppedWorldItemsRef.current, WORLD3D_FRAMES, "2d"),
        phototropic: plantController.state,
      },
    };
  };

  const refreshSaveDataSlots = async () => {
    const slots = await listSaveDataSlots();
    setSaveDataSlots(slots);
    setSaveDataBackend(slots[0]?.backend ?? "browser-session");
    return slots;
  };

  const queuePortableSaveWrite = (
    slotId: SaveDataSlotId,
    slotKind: "auto" | "manual",
    storyProgress: StoryProgress = storyProgressRef.current,
    runtimeSnapshot?: ChapterStartRuntimeSnapshot,
  ) => {
    const save = buildPortableSave(slotKind, storyProgress, runtimeSnapshot);
    if (!save) return Promise.resolve<SaveDataBackend | null>(null);
    let result: SaveDataBackend | null = null;
    const operation = async () => {
      result = await writeSaveDataSlot(slotId, save);
      setSaveDataBackend(result);
    };
    portableSaveWriteRef.current = portableSaveWriteRef.current.then(operation, operation);
    return portableSaveWriteRef.current.then(() => result);
  };

  const setChapter04SavePromptChoiceValue = (choice: Chapter04SaveChoice) => {
    chapter04SavePromptChoiceRef.current = choice;
    setChapter04SavePromptChoice(choice);
  };

  const openChapter04SavePrompt = () => {
    const wasOpen = chapter04SavePromptOpenRef.current;
    chapter04SavePromptOpenRef.current = true;
    setChapter04SavePromptOpen(true);
    if (!wasOpen) playOneShotAudio("chapterEndSavePromptOpened");
  };

  const getPendingChapter04StoryProgress = () =>
    createChapter04EntryStoryProgress(
      storyProgressRef.current,
      chapter04SaveCheckpointFlowIdRef.current,
    );

  const getPendingChapter04RuntimeSnapshot = () => {
    const script = findStorySubtitleEventById(
      STORY_CHAPTERS,
      getChapterOpenScriptId(CHAPTER04_NUMBER),
    );
    return createChapterStartRuntimeSnapshot(script?.event ?? null);
  };

  const completeChapter04SaveCheckpoint = (
    nextStory: StoryProgress,
    runtimeSnapshot: ChapterStartRuntimeSnapshot,
  ) => {
    chapter04TransitionCompletingRef.current = true;
    // Quest fast-forward uses an isolated runtime so ordinary background
    // autosaves cannot overwrite the player's real progress. Reaching this
    // explicit save checkpoint is different: the player has chosen a save
    // method and the write already succeeded, so Chapter 4 becomes the new
    // committed runtime and later manual saves must work normally.
    debugSaveIsolationRef.current = false;
    chapter04ManualSaveActiveRef.current = false;
    chapter04SavePromptOpenRef.current = false;
    setChapter04SavePromptOpen(false);
    chapter04TransitionBusyRef.current = false;
    setChapter04TransitionBusy(false);
    setChapter04TransitionStatus("");
    currentStoryChapterRef.current = CHAPTER04_NUMBER;
    storyProgressRef.current = nextStory;
    saveStoryProgress(nextStory);
    commitChapterStartRuntimeSnapshot(runtimeSnapshot);
    bgmDirectorRef.current?.setChapter(CHAPTER04_NUMBER);
    if (SCENE_DATA.sceneId === CHAPTER04_START_LOCATION.sceneId) {
      scheduleQuestTeleport(CHAPTER04_START_LOCATION.teleportPointId, 0);
    } else {
      console.warn(
        `[ChapterStartTeleport] Expected scene ${CHAPTER04_START_LOCATION.sceneId}, ` +
          `but Chapter 4 started in ${SCENE_DATA.sceneId}.`,
      );
    }
    pendingChapterStartRef.current = {
      chapter: CHAPTER04_NUMBER,
      blackAlreadyVisible: true,
      chapterStartTimeAlreadyApplied: true,
    };
    requestStoryTriggerContactCheckRef.current();
    if (optionsOpenRef.current) setOptionsPanelOpen(false);
    const resolve = chapter04SaveCheckpointResolveRef.current;
    chapter04SaveCheckpointResolveRef.current = null;
    chapter04SaveCheckpointFlowIdRef.current = "";
    chapter04TransitionCompletingRef.current = false;
    resolve?.();
  };

  const chooseChapter04ManualSave = () => {
    if (chapter04TransitionBusyRef.current) return;
    playOneShotAudio("uiInput");
    chapter04SavePromptOpenRef.current = false;
    chapter04ManualSaveActiveRef.current = true;
    // Preserve the last gamepad ownership mode while moving from the chapter
    // checkpoint prompt into Options. Otherwise a visible retained cursor can
    // still leave A owned by the older D-pad selection mode.
    optionsGamepadModeRef.current = chapter04SavePromptGamepadModeRef.current;
    setChapter04SavePromptOpen(false);
    setChapter04TransitionStatus("");
    setOptionsPanelOpen(true);
  };

  const chooseChapter04Autosave = async () => {
    if (chapter04TransitionBusyRef.current) return;
    playOneShotAudio("uiInput");
    chapter04TransitionBusyRef.current = true;
    setChapter04TransitionBusy(true);
    setChapter04TransitionStatus("正在寫入自動存檔…");
    const nextStory = getPendingChapter04StoryProgress();
    const runtimeSnapshot = getPendingChapter04RuntimeSnapshot();
    try {
      const backend = await queuePortableSaveWrite(
        "autosave",
        "auto",
        nextStory,
        runtimeSnapshot,
      );
      if (!backend) throw new Error("chapter04-autosave-not-ready");
      void refreshSaveDataSlots().catch((error) => {
        console.warn("[Echoes SaveData] 第四章自動存檔完成，但清單重新整理失敗：", error);
      });
      completeChapter04SaveCheckpoint(nextStory, runtimeSnapshot);
    } catch (error) {
      console.error("[Echoes SaveData] 第四章自動存檔失敗：", error);
      chapter04TransitionBusyRef.current = false;
      setChapter04TransitionBusy(false);
      setChapter04TransitionStatus("自動存檔失敗，請重試或改用手動存檔。 ");
    }
  };

  const activateChapter04SaveChoice = () => {
    if (chapter04SavePromptChoiceRef.current === "autosave") {
      void chooseChapter04Autosave();
    } else {
      chooseChapter04ManualSave();
    }
  };

  runChapter04SaveCheckpointRef.current = (checkpointId, flowId) => {
    if (
      checkpointId !== CHAPTER04_ENTRY_SAVE_CHECKPOINT_ID ||
      storyProgressRef.current.currentChapter >= CHAPTER04_NUMBER
    ) {
      return Promise.resolve();
    }
    chapter04SaveCheckpointFlowIdRef.current = flowId;
    chapter04SavePromptGamepadModeRef.current = "dpad";
    chapter04SavePromptCursorRearmRequiredRef.current = false;
    chapter04ManualSaveActiveRef.current = false;
    setChapter04SavePromptChoiceValue("manual");
    chapter04TransitionBusyRef.current = false;
    setChapter04TransitionBusy(false);
    setChapter04TransitionStatus("");
    openChapter04SavePrompt();
    return new Promise<void>((resolve) => {
      chapter04SaveCheckpointResolveRef.current = resolve;
    });
  };

  requestPortableAutosaveRef.current = (reason) => {
    if (debugSaveIsolationRef.current || !portableSaveHydratedRef.current) return;
    if (portableAutosaveTimerRef.current !== null) {
      window.clearTimeout(portableAutosaveTimerRef.current);
      portableAutosaveTimerRef.current = null;
    }
    const write = () => {
      portableAutosaveTimerRef.current = null;
      void queuePortableSaveWrite("autosave", "auto")
        .then((backend) => {
          if (backend) clearNewGameResetPending();
        })
        .catch((error) => {
          console.error("[Echoes SaveData] 自動存檔失敗：", error);
          setSaveDataStatus("自動存檔失敗；原存檔未被覆蓋。 ");
        });
    };
    // First insertion is irreversible: capture inventory + placement before
    // a close/reload can cancel a debounced save. Dial updates stay debounced.
    if (reason === "phototropic-inserted") write();
    else portableAutosaveTimerRef.current = window.setTimeout(write, 250);
  };

  const getManualSaveBlockedReason = () => {
    // The chapter-end prompt is an explicit commit point even when the player
    // reached it through Quest debug fast-forward. Keep ordinary Debug
    // Scenario saves isolated, but allow the save that formally enters
    // Chapter 4; completeChapter04SaveCheckpoint then releases the isolation.
    if (chapter04ManualSaveActiveRef.current) return "";
    if (debugSaveIsolationRef.current) return "Debug Scenario 不會寫入正式存檔。";
    if (storyFlowActiveRef.current || dialoguePlaybackRef.current) return "對話／劇情播放期間無法手動存檔。";
    if (
      powerPuzzleOpenRef.current ||
      frequencyPuzzleOpenRef.current ||
      weldingPuzzleOpenRef.current ||
      starCardsOpenRef.current
    ) {
      return "小遊戲進行期間無法手動存檔。";
    }
    if (sceneTransitioningRef.current || timePassInputLockedRef.current || storyInputLockedRef.current) {
      return "場景或事件轉場期間無法手動存檔。";
    }
    if (blackScreenOpacityRef.current > 1) return "黑畫面事件進行期間無法手動存檔。";
    return "";
  };

  const setSelectedSaveSlotIndexValue = (index: number) => {
    const normalized = (index + SAVE_DATA_SLOT_IDS.length) % SAVE_DATA_SLOT_IDS.length;
    selectedSaveSlotIndexRef.current = normalized;
    setSelectedSaveSlotIndex(normalized);
    if (optionsGamepadModeRef.current === "dpad") {
      window.requestAnimationFrame(() => {
        document.querySelector<HTMLElement>(
          `#options-dialog [data-save-slot-index='${normalized}']`,
        )?.scrollIntoView({ block: "nearest", behavior: "auto" });
      });
    }
  };

  const setSaveDataDialogValue = (dialog: SaveDataDialog | null) => {
    saveDataDialogRef.current = dialog;
    setSaveDataDialog(dialog);
    saveDataDialogChoiceRef.current = "cancel";
    setSaveDataDialogChoice("cancel");
  };

  const setSaveDataDialogChoiceValue = (choice: SaveDataDialogChoice) => {
    saveDataDialogChoiceRef.current = choice;
    setSaveDataDialogChoice(choice);
  };

  const openSelectedSaveSlot = () => {
    if (saveDataBusyRef.current) return;
    const slotId = SAVE_DATA_SLOT_IDS[selectedSaveSlotIndexRef.current];
    const slot = saveDataSlots.find((candidate) => candidate.slotId === slotId);
    if (slot?.corrupted) {
      setSaveDataStatus("此存檔損毀或版本不相容；原檔與備份均已保留。 ");
      return;
    }
    if (slotId === "autosave") {
      if (slot?.exists) setSaveDataDialogValue({ slotId, mode: "load" });
      return;
    }
    setSaveDataDialogValue({ slotId, mode: slot?.exists ? "actions" : "save" });
  };

  const moveSaveDataDialogChoice = (direction: number) => {
    const dialog = saveDataDialogRef.current;
    if (!dialog) return;
    const choices: SaveDataDialogChoice[] = dialog.mode === "actions"
      ? ["cancel", "load", "overwrite", "delete"]
      : ["cancel", "confirm"];
    const current = Math.max(0, choices.indexOf(saveDataDialogChoiceRef.current));
    const next = (current + Math.sign(direction) + choices.length) % choices.length;
    setSaveDataDialogChoiceValue(choices[next]);
  };

  const executeSaveDataDialogChoice = async (
    explicitChoice?: SaveDataDialogChoice,
  ) => {
    const dialog = saveDataDialogRef.current;
    if (!dialog || saveDataBusyRef.current) return;
    const choice = explicitChoice ?? saveDataDialogChoiceRef.current;
    if (choice === "cancel") { setSaveDataDialogValue(null); return; }
    if (dialog.mode === "actions") {
      if (choice === "load" || choice === "overwrite" || choice === "delete") {
        setSaveDataDialogValue({ slotId: dialog.slotId, mode: choice });
      }
      return;
    }
    if (choice !== "confirm") return;
    saveDataBusyRef.current = true;
    setSaveDataBusy(true);
    try {
      if (dialog.mode === "save" || dialog.mode === "overwrite") {
        const blocked = getManualSaveBlockedReason();
        if (blocked) { setSaveDataStatus(blocked); return; }
        const chapter04Story = (
          chapter04ManualSaveActiveRef.current ||
          chapter04SaveCheckpointResolveRef.current !== null
        )
          ? getPendingChapter04StoryProgress()
          : null;
        const chapter04RuntimeSnapshot = chapter04Story
          ? getPendingChapter04RuntimeSnapshot()
          : undefined;
        setSaveDataStatus("正在儲存…");
        const backend = await queuePortableSaveWrite(
          dialog.slotId,
          "manual",
          chapter04Story ?? storyProgressRef.current,
          chapter04RuntimeSnapshot,
        );
        if (!backend) throw new Error("manual-save-not-ready");
        setSaveDataStatus(dialog.mode === "overwrite" ? "存檔已覆蓋。" : "存檔完成。 ");
        setSaveDataDialogValue(null);
        if (chapter04Story) {
          void refreshSaveDataSlots().catch((error) => {
            console.warn("[Echoes SaveData] 第四章手動存檔完成，但清單重新整理失敗：", error);
          });
          completeChapter04SaveCheckpoint(
            chapter04Story,
            chapter04RuntimeSnapshot!,
          );
        } else {
          await refreshSaveDataSlots();
        }
      } else if (dialog.mode === "delete") {
        await deleteSaveDataSlot(dialog.slotId);
        await refreshSaveDataSlots();
        setSaveDataStatus("存檔已刪除；刪除前版本已移至 backups。 ");
        setSaveDataDialogValue(null);
      } else if (dialog.mode === "load") {
        const loaded = await readSaveDataSlot(dialog.slotId);
        if (!loaded.save) throw new Error("save-slot-empty");
        const autosaveCopy: EchoesSaveData = {
          ...loaded.save,
          savedAt: new Date().toISOString(),
          slotKind: "auto",
        };
        await writeSaveDataSlot("autosave", autosaveCopy);
        applySaveDataToRuntimeStorage(loaded.save);
        setSaveDataStatus("讀檔完成，正在重新載入遊戲…");
        requestStartIn3d();
        requestSavedGameResume(loaded.save.progress.sceneId);
        window.location.reload();
      }
    } catch (error) {
      console.error("[Echoes SaveData] 存檔操作失敗：", error);
      setSaveDataStatus("存檔操作失敗；原存檔未被刪除，請查看啟動記錄。 ");
    } finally {
      saveDataBusyRef.current = false;
      setSaveDataBusy(false);
    }
  };

  const setOptionsPanelOpen = (open: boolean) => {
    settleNaturalSurvivalRef.current();
    const returnToChapter04Prompt =
      !open &&
      chapter04ManualSaveActiveRef.current &&
      !chapter04TransitionCompletingRef.current;
    if (open && (plantController.isOpen || powerPuzzleOpenRef.current || starCardsOpenRef.current)) return;
    if (open && storyFlowActiveRef.current) {
      cancelStorySkipHold();
      chapterFlowManager.pause();
      pauseDialogueTyping();
    } else if (!open && storyFlowActiveRef.current) {
      chapterFlowManager.resume();
      resumeDialogueTyping();
    }
    if (open) {
      dismissTimeElapsedNotice();
      inventoryOpenRef.current = false;
      setInventoryOpen(false);
    }
    optionsOpenRef.current = open;
    setOptionsOpen(open);

    if (!open) {
      restartConfirmationOpenRef.current = false;
      setRestartConfirmationOpen(false);
      setSaveDataDialogValue(null);
      chapter04ManualSaveActiveRef.current = false;
    }

    if (open) {
      optionsMenuSelectionRef.current = OPTIONS_MENU_ITEMS[0];
      setOptionsMenuSelection(OPTIONS_MENU_ITEMS[0]);
      optionsTabRef.current = "save";
      setOptionsTab("save");
      setSelectedSaveSlotIndexValue(0);
      setSaveDataStatus("正在讀取存檔清單…");
      void refreshSaveDataSlots()
        .then(() => setSaveDataStatus(""))
        .catch((error) => {
          console.error("[Echoes SaveData] 無法讀取存檔清單：", error);
          setSaveDataStatus("無法讀取本機 SaveData，請查看啟動記錄。 ");
        });
    }
    if (returnToChapter04Prompt) {
      chapter04SavePromptGamepadModeRef.current = "dpad";
      setChapter04SavePromptChoiceValue("manual");
      setChapter04TransitionStatus("尚未完成存檔，請選擇一種儲存方式。 ");
      openChapter04SavePrompt();
    }
  };

  const toggleOptionsPanel = () => {
    setOptionsPanelOpen(!optionsOpenRef.current);
  };

  const toggleSurvivalFlowPaused = () => {
    settleNaturalSurvivalRef.current();
    const paused = !survivalFlowPausedRef.current;
    survivalFlowPausedRef.current = paused;
    setSurvivalFlowPaused(paused);
  };

  // The long-lived keyboard/gamepad loop must not capture render-time HUD modes.
  const cycleMobileHudPanel = useCallback((panel: "survival" | "quest") => {
    if (inventoryOpenRef.current) return;
    const canShare = measureMobileHudSpace();
    mobileHudLastOpenedRef.current = panel;
    setMobileHudCanShare(canShare);
    setMobileHudModes((current) => cycleMobileHudMode(current, panel, canShare));
  }, [measureMobileHudSpace]);

  const toggleSurvivalPanel = useCallback(() => {
    if (isMobileHudLayout()) {
      cycleMobileHudPanel("survival");
      return;
    }

    setSurvivalExpanded((current) => {
      const nextState = !current;
      try {
        window.localStorage.setItem(
          SURVIVAL_PANEL_STATE_STORAGE_KEY,
          nextState ? "expanded" : "collapsed",
        );
      } catch {
        // 私密模式或禁止儲存時，至少保留本次頁面中的切換結果。
      }
      return nextState;
    });
  }, [cycleMobileHudPanel]);

  const toggleQuestPanel = useCallback(() => {
    if (isMobileHudLayout()) {
      cycleMobileHudPanel("quest");
      return;
    }

    setQuestCollapsed((current) => !current);
  }, [cycleMobileHudPanel]);

  const setInventoryPanelOpen = (open: boolean, preserveSelection = false) => {
    settleNaturalSurvivalRef.current();
    clearInventoryHoverHint();
    if (open && (powerPuzzleOpenRef.current || starCardsOpenRef.current)) return;
    if (open && storyInputLockedRef.current) return;
    if (open && newPlayerTutorialOpenRef.current) return;
    if (open) dismissTimeElapsedNotice();
    const wasOpen = inventoryOpenRef.current;
    inventoryPointerItemIndexRef.current = null;
    inventoryPointerEquipmentHoverRef.current = false;
    inventoryCursorRearmRequiredRef.current = true;
    inventoryGamepadModeRef.current = questPromptInputModeRef.current === "gamepad" ? "dpad" : "cursor";
    setInventoryGamepadMode(inventoryGamepadModeRef.current);
    setInventoryGamepadFocusValue("items");
    setInventorySelectedActionValue("use");
    inventoryOpenRef.current = open;
    if (open && !wasOpen) setInventoryMobileTab("catalog");
    if (open && !wasOpen && !preserveSelection) {
      inventoryCategoryRef.current = "all";
      setInventoryCategory("all");
      setInventoryPage(0);
      inventoryEquippedBackpackSelectedRef.current = false;
      setSelectedEquippedBackpack(false);
      // 1-1 是目前持有道具排序後的第一格，不是資料庫索引 0 或上次選取。
      const firstOwnedItem = getOwnedItemStacks(playerInventoryRef.current)[0];
      const firstIndex = firstOwnedItem?.databaseIndex ?? -1;
      selectedInventoryIndexRef.current = firstIndex;
      setSelectedInventoryIndex(firstIndex);
      inventoryDirectionRearmRequiredRef.current = true;
      setInventoryContextMenu(null);
    }
    if (!open) {
      clearInventoryItemInspectImmediately();
      const pendingDrag = pendingInventoryDragRef.current;
      if (pendingDrag?.timerId !== null && pendingDrag?.timerId !== undefined) {
        window.clearTimeout(pendingDrag.timerId);
      }
      pendingInventoryDragRef.current = null;
      setInventoryDrag(null);
      setBackpackDropTarget(false);
      setHotbarDropTarget(null);
      setInventoryContextMenu(null);
    }
    setInventoryOpen(open);
    if (open && !wasOpen) {
      const questManager = questRuntimeManagerRef.current;
      if (questManager) {
        questGameEventSequenceRef.current += 1;
        questManager.handleEvent({
          type: "interfaceOpened",
          targetId: "Inventory",
          eventId:
            `interfaceOpened:Inventory:${Date.now()}:` +
            `${questGameEventSequenceRef.current}`,
        });
        saveQuestSaveData(questManager.exportSave());
      }
    }
  };

  const setSpeedValue = (value: number) => {
    const nextValue = clamp(Math.round(value / 10) * 10, 100, 380);
    speedRef.current = nextValue;
    setSpeed(nextValue);
  };

  const setSizeValue = (value: number) => {
    const nextValue = clamp(Math.round(value / 4) * 4, 90, 220);
    sizeRef.current = nextValue;
    setSize(nextValue);
  };

  const applyPlayerDefaults = async () => {
    if (playerDefaultsSaving) return;
    const nextDefaults = {
      speed: speedRef.current,
      size: sizeRef.current,
    };
    setPlayerDefaultsSaving(true);
    setPlayerDefaultsSaveFailed(false);
    try {
      const saved = await writePlayerVisualProjectConfig({
        ...nextDefaults,
        shadows: savedPlayerShadowTuningRef.current,
      });
      if (!saved) throw new Error("project-config-write-failed");
      setSavedPlayerDefaults(nextDefaults);
      setPlayerDefaultsSaveFailed(false);
      window.localStorage.removeItem(PLAYER_DEFAULTS_STORAGE_KEY);
    } catch {
      setPlayerDefaultsSaveFailed(true);
    } finally {
      setPlayerDefaultsSaving(false);
    }
  };

  const setPlayerShadowTuningValue = (
    field: PlayerShadowTuningField,
    value: number,
  ) => {
    const direction = playerFacingRef.current;
    const isSizeField = field === "widthPercent" || field === "heightPercent";
    const nextValue = clamp(
      Math.round(value),
      isSizeField ? 50 : -80,
      isSizeField ? 300 : 80,
    );
    setPlayerShadowTuning((current) => {
      const next = {
        ...current,
        [direction]: {
          ...current[direction],
          [field]: nextValue,
        },
      };
      playerShadowTuningRef.current = next;
      return next;
    });
    setShadowTuningSaved(false);
    setShadowTuningSaveFailed(false);
  };

  const applyPlayerShadowTuning = async () => {
    if (shadowTuningSaving) return;
    const nextShadows = normalizePlayerShadowTuning(
      playerShadowTuningRef.current,
    );
    setShadowTuningSaving(true);
    setShadowTuningSaveFailed(false);
    try {
      const saved = await writePlayerVisualProjectConfig({
        speed: savedPlayerDefaults.speed,
        size: savedPlayerDefaults.size,
        shadows: nextShadows,
      });
      if (!saved) throw new Error("project-config-write-failed");
      savedPlayerShadowTuningRef.current = nextShadows;
      setShadowTuningSaved(true);
      setShadowTuningSaveFailed(false);
      window.localStorage.removeItem(PLAYER_SHADOW_TUNING_STORAGE_KEY);
    } catch {
      setShadowTuningSaveFailed(true);
    } finally {
      setShadowTuningSaving(false);
    }
  };

  const setEchoWalkTuningValue = (field: keyof NpcWalkTuning, value: number) => {
    const [minimum, maximum] = field === "animationRate" ? NPC_WALK_ANIMATION_RATE_RANGE : NPC_WALK_MOVE_RATE_RANGE;
    const nextValue = Number(clamp(Math.round(value / NPC_WALK_TUNING_STEP) * NPC_WALK_TUNING_STEP, minimum, maximum).toFixed(2));
    if (echoWalkTuningRef.current[field] === nextValue) return;
    const next = { ...echoWalkTuningRef.current, [field]: nextValue };
    echoWalkTuningRef.current = next;
    npcWalkTuningRevisionRef.current += 1;
    setEchoWalkTuning(next);
    setEchoWalkSaveFailed(false);
  };

  const applyEchoWalkTuning = async () => {
    if (echoWalkSaving) return;
    const tuning = echoWalkTuningRef.current;
    setEchoWalkSaving(true);
    setEchoWalkSaveFailed(false);
    try {
      const response = await fetch("/api/npc-walk-config", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ characterId: "echo", tuning }),
      });
      if (!response.ok) throw new Error("npc-walk-config-write-failed");
      setSavedEchoWalkTuning(tuning);
    } catch {
      setEchoWalkSaveFailed(true);
    } finally {
      setEchoWalkSaving(false);
    }
  };

  const replayNpcWalks = () => {
    npcWalkReplayRequestRef.current += 1;
  };

  const setCollisionSlideToleranceValue = (value: number) => {
    const nextValue = clamp(Math.round(value / 5) * 5, 20, 100);
    collisionSlideToleranceRef.current = nextValue / 100;
    setCollisionSlideTolerance(nextValue);
  };

  const setBgmEnabledValue = (enabled: boolean) => {
    bgmEnabledRef.current = enabled;
    setBgmEnabled(enabled);
    bgmDirectorRef.current?.setEnabled(enabled);
    if (enabled) requestBgmPlaybackRef.current();
  };

  const setBgmVolumeValue = (value: number) => {
    const nextValue = clamp(Math.round(value / 5) * 5, 0, 100);
    bgmVolumeRef.current = nextValue / 100;
    bgmDirectorRef.current?.setUserVolume(bgmVolumeRef.current);
    setBgmVolume(nextValue);
  };

  const setVirtualCursorControlsEnabledValue = (enabled: boolean) => {
    virtualCursorControlsEnabledRef.current = enabled;
    setVirtualCursorControlsEnabled(enabled);
  };

  const setDayNightEffectEnabledValue = (enabled: boolean) => {
    dayNightEffectEnabledRef.current = enabled;
    setDayNightEffectEnabled(enabled);
    saveDayNightEffectEnabled(enabled);
  };

  const setOptionsMenuSelectionValue = (item: OptionsMenuItem) => {
    optionsMenuSelectionRef.current = item;
    setOptionsMenuSelection(item);
    const tab = getOptionsTabForItem(item);
    optionsTabRef.current = tab;
    setOptionsTab(tab);
    if (
      optionsOpenRef.current &&
      optionsGamepadModeRef.current === "dpad"
    ) {
      window.requestAnimationFrame(() => {
        document
          .querySelector<HTMLElement>(
            "#options-dialog [data-gamepad-selected='true']",
          )
          ?.scrollIntoView({ block: "nearest", behavior: "auto" });
      });
    }
  };

  const setRestartConfirmationChoiceValue = (choice: "cancel" | "confirm") => {
    restartConfirmationChoiceRef.current = choice;
    setRestartConfirmationChoice(choice);
  };

  const openRestartConfirmation = () => {
    restartConfirmationOpenRef.current = true;
    setRestartConfirmationOpen(true);
    setRestartConfirmationChoiceValue("cancel");
  };

  const closeRestartConfirmation = () => {
    restartConfirmationOpenRef.current = false;
    setRestartConfirmationOpen(false);
    setRestartConfirmationChoiceValue("cancel");
  };

  const setSceneConnectionConfirmationChoiceValue = (
    choice: "cancel" | "confirm",
  ) => {
    sceneConnectionConfirmationChoiceRef.current = choice;
    setSceneConnectionConfirmationChoice(choice);
  };

  const closeSceneConnectionConfirmation = () => {
    sceneConnectionConfirmationOpenRef.current = false;
    sceneConnectionConfirmationGamepadModeRef.current = "dpad";
    sceneConnectionConfirmationCursorRearmRequiredRef.current = false;
    pendingSceneConnectionIdRef.current = null;
    setSceneConnectionConfirmation(null);
    setSceneConnectionConfirmationChoiceValue("cancel");
  };

  const openSceneConnectionConfirmation = (connection: SceneConnection) => {
    if (sceneConnectionConfirmationOpenRef.current) return;
    sceneConnectionConfirmationOpenRef.current = true;
    sceneConnectionConfirmationGamepadModeRef.current = "dpad";
    sceneConnectionConfirmationCursorRearmRequiredRef.current = false;
    pendingSceneConnectionIdRef.current = connection.id;
    setSceneConnectionConfirmation({
      id: connection.id,
      label: connection.label,
      targetSceneId: connection.targetSceneId,
    });
    setSceneConnectionConfirmationChoiceValue("cancel");
  };

  const confirmSceneConnectionTransfer = () => {
    const connectionId = pendingSceneConnectionIdRef.current;
    if (!connectionId) return;
    const transferred = sceneConnectionTransferRequestRef.current(connectionId);
    if (transferred) closeSceneConnectionConfirmation();
  };

  const moveOptionsMenuSelection = (direction: number) => {
    if (saveDataDialogRef.current) {
      moveSaveDataDialogChoice(direction);
      return;
    }
    if (restartConfirmationOpenRef.current) return;
    if (optionsTabRef.current === "save") {
      setSelectedSaveSlotIndexValue(selectedSaveSlotIndexRef.current + Math.sign(direction));
      return;
    }
    const items = OPTIONS_TAB_ITEMS[optionsTabRef.current];
    const currentIndex = items.indexOf(optionsMenuSelectionRef.current);
    const nextIndex = currentIndex + Math.sign(direction);
    if (nextIndex < 0 || nextIndex >= items.length) return;
    setOptionsMenuSelectionValue(items[nextIndex]);
  };

  const changeOptionsTab = (direction: number) => {
    if (restartConfirmationOpenRef.current || saveDataDialogRef.current) return;
    const currentIndex = OPTIONS_TABS.findIndex(
      (tab) => tab.id === optionsTabRef.current,
    );
    const nextIndex = clamp(
      currentIndex + Math.sign(direction),
      0,
      OPTIONS_TABS.length - 1,
    );
    if (nextIndex === currentIndex) return;
    const nextTab = OPTIONS_TABS[nextIndex].id;
    optionsTabRef.current = nextTab;
    setOptionsTab(nextTab);
    setOptionsMenuSelectionValue(OPTIONS_TAB_ITEMS[nextTab][0]);
  };

  const activateOptionsMenuSelection = () => {
    if (saveDataDialogRef.current) {
      void executeSaveDataDialogChoice();
      return;
    }
    if (restartConfirmationOpenRef.current) {
      if (restartConfirmationChoiceRef.current === "confirm") {
        confirmRestartNewGame();
      } else {
        closeRestartConfirmation();
      }
      return;
    }
    switch (optionsMenuSelectionRef.current) {
      case "save-list":
        openSelectedSaveSlot();
        break;
      case "dialogue-text-size":
        setDialogueTextSize((current) =>
          current === "small" ? "medium" : current === "medium" ? "large" : "small",
        );
        break;
      case "virtual-cursor-controls":
        setVirtualCursorControlsEnabledValue(
          !virtualCursorControlsEnabledRef.current,
        );
        break;
      case "player-collision":
        showPlayerCollisionRef.current = !showPlayerCollisionRef.current;
        setShowPlayerCollision(showPlayerCollisionRef.current);
        break;
      case "day-night-effect":
        setDayNightEffectEnabledValue(!dayNightEffectEnabledRef.current);
        break;
      case "scene-collision":
        showSceneCollisionRef.current = !showSceneCollisionRef.current;
        setShowSceneCollision(showSceneCollisionRef.current);
        break;
      case "bgm-enabled":
        setBgmEnabledValue(!bgmEnabledRef.current);
        break;
      case "apply-player-defaults":
        applyPlayerDefaults();
        break;
      case "apply-shadow-tuning":
        applyPlayerShadowTuning();
        break;
      case "echo-walk-replay":
        replayNpcWalks();
        break;
      case "apply-echo-walk":
        void applyEchoWalkTuning();
        break;
      case "restart-game":
        openRestartConfirmation();
        break;
    }
  };

  const adjustOptionsMenuSelection = (direction: number) => {
    if (saveDataDialogRef.current) {
      moveSaveDataDialogChoice(direction);
      return;
    }
    if (restartConfirmationOpenRef.current) {
      setRestartConfirmationChoiceValue(direction > 0 ? "confirm" : "cancel");
      return;
    }
    const toggleValue = getDpadToggleValue(direction);
    switch (optionsMenuSelectionRef.current) {
      case "dialogue-text-size": {
        const sizes: DialogueTextSize[] = ["small", "medium", "large"];
        const currentIndex = sizes.indexOf(dialogueTextSize);
        const nextIndex =
          (currentIndex + Math.sign(direction) + sizes.length) % sizes.length;
        setDialogueTextSize(sizes[nextIndex]);
        break;
      }
      case "bgm-enabled":
        if (toggleValue !== null) setBgmEnabledValue(toggleValue);
        break;
      case "virtual-cursor-controls":
        if (toggleValue !== null) {
          setVirtualCursorControlsEnabledValue(toggleValue);
        }
        break;
      case "player-collision":
        if (toggleValue !== null) {
          showPlayerCollisionRef.current = toggleValue;
          setShowPlayerCollision(toggleValue);
        }
        break;
      case "day-night-effect":
        if (toggleValue !== null) {
          setDayNightEffectEnabledValue(toggleValue);
        }
        break;
      case "scene-collision":
        if (toggleValue !== null) {
          showSceneCollisionRef.current = toggleValue;
          setShowSceneCollision(toggleValue);
        }
        break;
      case "bgm-volume":
        if (bgmEnabledRef.current) setBgmVolumeValue(bgmVolumeRef.current * 100 + direction * 5);
        break;
      case "movement-speed":
        setSpeedValue(speedRef.current + direction * 10);
        break;
      case "character-size":
        setSizeValue(sizeRef.current + direction * 4);
        break;
      case "collision-slide-tolerance":
        setCollisionSlideToleranceValue(
          collisionSlideToleranceRef.current * 100 + direction * 5,
        );
        break;
      case "echo-walk-animation":
        setEchoWalkTuningValue("animationRate", echoWalkTuningRef.current.animationRate + direction * NPC_WALK_TUNING_STEP);
        break;
      case "echo-walk-move":
        setEchoWalkTuningValue("moveRate", echoWalkTuningRef.current.moveRate + direction * NPC_WALK_TUNING_STEP);
        break;
      case "shadow-ambient-x":
        setPlayerShadowTuningValue(
          "ambientOffsetX",
          playerShadowTuningRef.current[playerFacingRef.current].ambientOffsetX +
            direction,
        );
        break;
      case "shadow-ambient-y":
        setPlayerShadowTuningValue(
          "ambientOffsetY",
          playerShadowTuningRef.current[playerFacingRef.current].ambientOffsetY +
            direction,
        );
        break;
      case "shadow-boots-x":
        setPlayerShadowTuningValue(
          "bootOffsetX",
          playerShadowTuningRef.current[playerFacingRef.current].bootOffsetX +
            direction,
        );
        break;
      case "shadow-boots-y":
        setPlayerShadowTuningValue(
          "bootOffsetY",
          playerShadowTuningRef.current[playerFacingRef.current].bootOffsetY +
            direction,
        );
        break;
      case "shadow-width":
        setPlayerShadowTuningValue(
          "widthPercent",
          playerShadowTuningRef.current[playerFacingRef.current].widthPercent +
            direction * 5,
        );
        break;
      case "shadow-height":
        setPlayerShadowTuningValue(
          "heightPercent",
          playerShadowTuningRef.current[playerFacingRef.current].heightPercent +
            direction * 5,
        );
        break;
    }
  };

  useEffect(() => {
    if (!["localhost", "127.0.0.1"].includes(window.location.hostname)) {
      return;
    }

    let disposed = false;
    let requestPending = false;
    let pollTimer: number | null = null;

    const scheduleNextPoll = (delayMs: number) => {
      if (disposed) return;
      pollTimer = window.setTimeout(() => {
        void pollNativeGamepad();
      }, delayMs);
    };

    const pollNativeGamepad = async () => {
      if (disposed || requestPending) return;
      requestPending = true;
      let nextPollDelay = NATIVE_GAMEPAD_RETRY_INTERVAL_MS;

      try {
        const response = await fetch(NATIVE_GAMEPAD_BRIDGE_URL, {
          cache: "no-store",
        });
        if (!response.ok) throw new Error("Gamepad bridge unavailable");

        const state = (await response.json()) as NativeGamepadState;
        if (!disposed) {
          nativeGamepadRef.current = state;
          nextPollDelay = state.bridgeAvailable
            ? NATIVE_GAMEPAD_POLL_INTERVAL_MS
            : NATIVE_GAMEPAD_RETRY_INTERVAL_MS;
        }
      } catch {
        if (!disposed) {
          nativeGamepadRef.current = EMPTY_NATIVE_GAMEPAD_STATE;
        }
      } finally {
        requestPending = false;
        scheduleNextPoll(nextPollDelay);
      }
    };

    void pollNativeGamepad();

    return () => {
      disposed = true;
      if (pollTimer !== null) window.clearTimeout(pollTimer);
    };
  }, []);

  useEffect(() => {
    const minimapCanvas = minimapCanvasRef.current;
    if (minimapCanvas) drawMiniMapGeometry(minimapCanvas);
  }, [currentSceneId]);

  useEffect(() => {
    try {
      const rawDefaults = window.localStorage.getItem(
        PLAYER_DEFAULTS_STORAGE_KEY,
      );
      if (!rawDefaults) return;
      const parsed = JSON.parse(rawDefaults) as {
        speed?: unknown;
        size?: unknown;
      };
      const savedSpeed = Number(parsed.speed);
      const savedSize = Number(parsed.size);
      if (!Number.isFinite(savedSpeed) || !Number.isFinite(savedSize)) return;

      setSpeedValue(savedSpeed);
      setSizeValue(savedSize);
    } catch {
      // 舊版瀏覽器設定失效時保留專案預設值，不阻止遊戲啟動。
    }
  }, []);

  useEffect(() => {
    try {
      const rawTuning = window.localStorage.getItem(
        PLAYER_SHADOW_TUNING_STORAGE_KEY,
      );
      if (!rawTuning) return;
      const nextTuning = normalizePlayerShadowTuning(JSON.parse(rawTuning));
      playerShadowTuningRef.current = nextTuning;
      setPlayerShadowTuning(nextTuning);
      setShadowTuningSaved(
        JSON.stringify(nextTuning) ===
          JSON.stringify(savedPlayerShadowTuningRef.current),
      );
      setShadowTuningSaveFailed(false);
    } catch {
      setShadowTuningSaveFailed(true);
    }
  }, []);

  useEffect(() => {
    speedRef.current = speed;
  }, [speed]);

  useEffect(() => {
    sizeRef.current = size;
  }, [size]);

  useEffect(() => {
    collisionSlideToleranceRef.current = collisionSlideTolerance / 100;
  }, [collisionSlideTolerance]);

  useEffect(() => {
    showPlayerCollisionRef.current = showPlayerCollision;
  }, [showPlayerCollision]);

  useEffect(() => {
    showSceneCollisionRef.current = showSceneCollision;
  }, [showSceneCollision]);

  useEffect(() => {
    bgmEnabledRef.current = bgmEnabled;
    bgmDirectorRef.current?.setEnabled(bgmEnabled);
    if (bgmEnabled) requestBgmPlaybackRef.current();
  }, [bgmEnabled]);

  useEffect(() => {
    bgmVolumeRef.current = bgmVolume / 100;
    bgmDirectorRef.current?.setUserVolume(bgmVolumeRef.current);
  }, [bgmVolume]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const cursorCanvas = cursorCanvasRef.current;
    const minimapPlayerMarker = minimapPlayerMarkerRef.current;
    if (!canvas || !cursorCanvas) return;

    const context = canvas.getContext("2d");
    const cursorContext = cursorCanvas.getContext("2d");
    if (!context || !cursorContext) return;

    preloadSceneImage(currentSceneData);
    preloadAdjacentSceneImages(currentSceneData);

    sceneTransitioningRef.current = false;
    sceneInteractablesRef.current = buildSceneInteractables(
      droppedWorldItemsRef.current,
      itemPointProgressRef.current,
      survivalStateRef.current.gameMinutes,
      sceneEntryCollectedItemPointIdsRef.current,
      questRuntimeManagerRef.current,
    );
    setActiveMinimapItemPoints(
      SCENE_ITEM_POINTS.filter(
        (itemPoint) =>
          itemPoint.showOnMinimap &&
          isItemPointAvailable(
            itemPoint,
            itemPointProgressRef.current,
            survivalStateRef.current.gameMinutes,
            sceneEntryCollectedItemPointIdsRef.current,
            questRuntimeManagerRef.current,
          ),
      ),
    );

    const pressedKeys = new Set<string>();
    const sprites = new Map<Direction, TransparentCharacterSprite>();
    let nWalkSprites: TransparentWalkSprite[] = [];
    let neWalkSprites: TransparentWalkSprite[] = [];
    let nwWalkSprites: TransparentWalkSprite[] = [];
    let eWalkSprites: TransparentWalkSprite[] = [];
    let sWalkSprites: TransparentWalkSprite[] = [];
    let seWalkSprites: TransparentWalkSprite[] = [];
    let swWalkSprites: TransparentWalkSprite[] = [];
    let wWalkSprites: TransparentWalkSprite[] = [];
    const walkBootShadowFrames: Partial<
      Record<Direction, Array<[BootShadowAnchor, BootShadowAnchor] | null>>
    > = {};
    const idleBootShadowFrames = new Map<
      Direction,
      [BootShadowAnchor, BootShadowAnchor] | null
    >();
    const player = { ...playerPositionRef.current };
    const camera = { ...playerPositionRef.current };
    // 攝影機對準角色身上（腳底往上一定比例的角色高，PC 與手機分開設定），而不是腳底
    const getCharacterHeight = () => getWorld3d(SCENE_DATA.sceneId) ? WORLD3D_CHARACTER_HEIGHT : sizeRef.current;
    const getCameraFocusY = (footY: number) => footY - getCharacterHeight() * (
      isMobileHudLayout() ? CAMERA_FOCUS_HEIGHT_RATIO_MOBILE : CAMERA_FOCUS_HEIGHT_RATIO_DESKTOP
    );
    let activeSceneImage =
      SCENE_IMAGE_CACHE.get(currentSceneData.sceneId) ?? new Image();
    if (!activeSceneImage.src) {
      activeSceneImage.decoding = "async";
      activeSceneImage.src = MAP_SOURCE;
      SCENE_IMAGE_CACHE.set(currentSceneData.sceneId, activeSceneImage);
    }
    const audioEvents = new AudioEventManager();
    audioEventManagerRef.current = audioEvents;
    const bgmDirector = new BgmDirector();
    bgmDirectorRef.current = bgmDirector;
    // 小遊戲啟動時才載入該小遊戲專用音效（開場不預載）
    bgmDirector.onMinigameStateChange = (minigameId, state) => {
      if (state) audioEvents.warmMinigameAudio(minigameId);
    };
    bgmDirector.setUserVolume(bgmVolumeRef.current);
    bgmDirector.setEnabled(bgmEnabledRef.current);
    bgmDirector.setScene(SCENE_DATA.sceneId);
    bgmDirector.setChapter(currentStoryChapterRef.current);
    const currentQuestSave = questRuntimeManagerRef.current?.exportSave();
    bgmDirector.syncQuestSnapshot(currentQuestSave?.quests ?? {});
    if (pendingBgmSubtitleRef.current) {
      bgmDirector.triggerStorySubtitle(pendingBgmSubtitleRef.current);
      pendingBgmSubtitleRef.current = null;
    }
    if (plantBgm.phase) {
      bgmDirector.setMinigameState(PLANT_BGM_ID, plantBgm.phase);
    } else if (starCardsOpenRef.current) {
      bgmDirector.setMinigameState("star-cards", "playing");
    } else if (weldingPuzzleOpenRef.current) {
      bgmDirector.setMinigameState("welding-route", "playing");
    } else if (frequencyPuzzleOpenRef.current) {
      bgmDirector.setMinigameState("frequency-calibration", "playing");
    } else if (busCardOpenRef.current) {
      bgmDirector.setMinigameState("bus-card", "playing");
    } else if (navTerminalOpenRef.current) {
      bgmDirector.setMinigameState("nav-terminal", "playing");
    } else if (powerPuzzleOpenRef.current) {
      bgmDirector.setMinigameState("power-routing", "playing");
    }
    const footstepAudio = audioEvents.getAudio("footsteps");

    let currentFacing: Direction = playerFacingRef.current;
    let wasMoving = false;
    let nWalkElapsedSeconds = 0;
    let neWalkElapsedSeconds = 0;
    let nwWalkElapsedSeconds = 0;
    let eWalkElapsedSeconds = 0;
    let sWalkElapsedSeconds = 0;
    let seWalkElapsedSeconds = 0;
    let swWalkElapsedSeconds = 0;
    let wWalkElapsedSeconds = 0;
    let animationFrame = 0;
    let lastTime = performance.now();
    let viewportWidth = 1;
    let viewportHeight = 1;
    let wasGamepadConnected = false;
    let lastGamepadDiagnostic = "";
    let gamepadDiagnosticElapsed = 0;
    let autoPath: Point[] = [];
    let autoDestination: Point | null = null;
    let touchEffect: TouchEffect | null = null;
    let pendingInteraction: PendingInteraction | null = null;
    let movementGuideSuppressedForPendingInteraction = false;
    let wasGamepadActionPressed = false;
    let wasGamepadBackPressed = false;
    let wasGamepadConfirmPressed = false;
    let wasGamepadSecondaryActionPressed = false;
    let wasGamepadHotbarUsePressed = false;
    let wasGamepadSelectPressed = false;
    let wasGamepadStartPressed = false;
    let wasGamepadLeftBumperPressed = false;
    let wasGamepadLeftTriggerPressed = false;
    let wasGamepadRightBumperPressed = false;
    let wasGamepadRightTriggerPressed = false;
    let heldGamepadDpadX = 0;
    let heldGamepadDpadY = 0;
    let gamepadDpadXRepeatSeconds = 0;
    let gamepadDpadYRepeatSeconds = 0;
    let gameplayHotbarDpadX = 0;
    const activeStoryTriggerZoneIds = new Set<string>();
    const eligibleStoryTriggerZoneIds = new Set<string>();
    const activeChoiceSceneConnectionIds = new Set<string>();
    let storyTriggerContactCheckRequested = false;
    requestStoryTriggerContactCheckRef.current = () => {
      storyTriggerContactCheckRequested = true;
    };
    type SceneStreamTransition = {
      blackout: boolean;
      sourceScene: SceneFile;
      sourceConnectionId: string;
      targetScene: SceneFile;
      targetEntry: Point & { id: string; label: string; facing: string };
      targetFacing: Direction;
      sourcePlayerGlobal: Point;
      targetPlayerGlobal: Point;
      sourceCameraGlobal: Point;
      targetCameraGlobal: Point;
      elapsedSeconds: number;
      durationSeconds: number;
    };
    let sceneStreamTransition: SceneStreamTransition | null = null;
    let sceneArrivalLockOrigin: Point | null = null;

    const refreshActiveSceneRuntime = () => {
      world3dPlayer = null;
      getWorld3d(SCENE_DATA.sceneId)?.resize(viewportWidth, viewportHeight);
      bgmDirector.setScene(SCENE_DATA.sceneId);
      activeSceneImage =
        SCENE_IMAGE_CACHE.get(SCENE_DATA.sceneId) ?? new Image();
      if (!activeSceneImage.src) {
        activeSceneImage.decoding = "async";
        activeSceneImage.src = MAP_SOURCE;
        SCENE_IMAGE_CACHE.set(SCENE_DATA.sceneId, activeSceneImage);
      }
      sceneInteractablesRef.current = buildSceneInteractables(
        droppedWorldItemsRef.current,
        itemPointProgressRef.current,
        survivalStateRef.current.gameMinutes,
        sceneEntryCollectedItemPointIdsRef.current,
        questRuntimeManagerRef.current,
      );
      setActiveMinimapItemPoints(
        SCENE_ITEM_POINTS.filter(
          (itemPoint) =>
            itemPoint.showOnMinimap &&
            isItemPointAvailable(
              itemPoint,
              itemPointProgressRef.current,
              survivalStateRef.current.gameMinutes,
              sceneEntryCollectedItemPointIdsRef.current,
              questRuntimeManagerRef.current,
            ),
        ),
      );
      activeStoryTriggerZoneIds.clear();
      eligibleStoryTriggerZoneIds.clear();
      activeChoiceSceneConnectionIds.clear();
      storyTriggerContactCheckRequested = true;
      lastMinimapPlayerX = Number.NaN;
      lastMinimapPlayerY = Number.NaN;
    };

    const transferToConnectedScene = (
      connection: NonNullable<SceneFile["connections"]>[number],
    ): boolean => {
      if (sceneTransitioningRef.current) return false;
      const loading3d = SCENE_REGISTRY.has(connection.targetSceneId) ? loadWorld3d(connection.targetSceneId) : null;
      if (loading3d) {
        // 第一次走進這個 3D 場景：黑畫面中載入，好了再走原本的轉場；載入失敗時那個場景照舊用 2D 地圖
        settleNaturalSurvivalRef.current();
        sceneTransitioningRef.current = true;
        pressedKeys.clear();
        heldPointerScreen = null;
        footstepShouldPlay = false;
        footstepAudio.pause();
        const go = () => { setSceneLoading(false); sceneTransitioningRef.current = false; if (!transferToConnectedScene(connection)) fadeBlackScreen(0, 300); };
        fadeBlackScreen(255, 300, () => { setSceneLoading(true); void loading3d.then(go, go); });
        return true;
      }
      const targetScene = SCENE_REGISTRY.get(connection.targetSceneId);
      if (!targetScene) {
        console.warn(
          `[SceneTransition] Unknown target scene: ${connection.targetSceneId}`,
        );
        return false;
      }
      const targetEntry = (targetScene.entryPoints ?? []).find(
        (entry) => entry.id === connection.targetEntryPointId,
      );
      if (!targetEntry) {
        console.warn(
          `[SceneTransition] Unknown entry point ${connection.targetEntryPointId} in ${targetScene.sceneId}`,
        );
        return false;
      }

      const targetFacing = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"].includes(
        targetEntry.facing,
      )
        ? (targetEntry.facing as Direction)
        : "S";
      preloadSceneImage(targetScene);
      preloadAdjacentSceneImages(targetScene);
      const sourceScene = SCENE_DATA;
      releaseDistantSceneImages(targetScene, [sourceScene.sceneId]);
      const sourceLayout = getSceneWorldLayout(sourceScene);
      const targetLayout = getSceneWorldLayout(targetScene);
      const zoom = getSceneZoom(viewportWidth, viewportHeight);
      const targetCameraLocal = {
        x: getCameraCoordinate(
          targetEntry.x,
          viewportWidth,
          targetScene.world.width,
          zoom,
        ),
        y: getCameraCoordinate(
          getCameraFocusY(targetEntry.y),
          viewportHeight,
          targetScene.world.height,
          zoom,
        ),
      };
      const sourcePlayerGlobal = toStreamedWorldPoint(sourceScene, player);
      const targetPlayerGlobal = toStreamedWorldPoint(targetScene, targetEntry);
      const travelDistance = Math.hypot(
        targetPlayerGlobal.x - sourcePlayerGlobal.x,
        targetPlayerGlobal.y - sourcePlayerGlobal.y,
      );
      settleNaturalSurvivalRef.current();
      sceneTransitioningRef.current = true;
      // 3D 場景的畫面無法接在 2D 地圖旁邊滑過去：進出 3D 場景一律用黑畫面
      const blackout = connection.transitionMode === "blackout" ||
        Boolean(getWorld3d(sourceScene.sceneId) || getWorld3d(targetScene.sceneId));
      const transition = {
        sourceScene,
        sourceConnectionId: connection.id,
        targetScene,
        targetEntry,
        targetFacing,
        sourcePlayerGlobal,
        targetPlayerGlobal,
        sourceCameraGlobal: {
          x: sourceLayout.x + camera.x,
          y: sourceLayout.y + camera.y,
        },
        targetCameraGlobal: {
          x: targetLayout.x + targetCameraLocal.x,
          y: targetLayout.y + targetCameraLocal.y,
        },
        elapsedSeconds: 0,
        durationSeconds: blackout ? 0.001 : clamp(travelDistance / 360, 0.42, 0.72),
        blackout,
      };
      if (transition.blackout) {
        fadeBlackScreen(255, 300, () => {
          const image = SCENE_IMAGE_CACHE.get(targetScene.sceneId);
          void (getWorld3d(targetScene.sceneId) ? Promise.resolve() : image ? image.decode() : Promise.reject(new Error("Missing scene image")))
            .then(() => { sceneStreamTransition = transition; })
            .catch(() => fadeBlackScreen(0, 300, () => { sceneTransitioningRef.current = false; }));
        });
      } else {
        sceneStreamTransition = transition;
      }
      pressedKeys.clear();
      autoPath = [];
      autoDestination = null;
      pendingInteraction = null;
      touchEffect = null;
      heldPointerScreen = null;
      footstepShouldPlay = false;
      footstepAudio.pause();
      wasMoving = false;
      return true;
    };
    sceneConnectionTransferRequestRef.current = (connectionId) => {
      const connection = (SCENE_DATA.connections ?? []).find(
        (candidate) => candidate.id === connectionId,
      );
      if (!connection) return false;
      if (!canActivateSceneConnection(connection)) {
        closeSceneConnectionConfirmation();
        const descriptor = getManualConnectionInteractables({ ...SCENE_DATA, connections: [{ ...connection, triggerMode: "manual" }] })[0];
        if (descriptor) openInteractionFailureDialogue(descriptor, "pointer");
        return false;
      }
      return transferToConnectedScene(connection);
    };
    const virtualCursor = { x: 0, y: 0 };
    let virtualCursorPositioned = false;
    let virtualCursorVisible = false;
    let gamepadCursorActive = false;
    let gamepadInputCursorHidden = false;
    let starCardsCursorShownForSession = false;
    let starCardsCursorRearmRequired = false;
    let powerPuzzleCursorShownForSession = false;
    let campPowerConfirmationCursorShownForSession = false;
    let chapter04SavePromptCursorShownForSession = false;
    const touchJoystick = {
      input: { x: 0, y: 0 },
      inputOrigin: { x: 0, y: 0 },
      knob: { x: 0, y: 0 },
      origin: { x: 0, y: 0 },
    };
    let touchJoystickPointerId: number | null = null;
    let touchJoystickVisible = false;
    // 畫面下半部的觸控先暫存判定：100ms 內放開且移動未達 8dp 為單點（走一般點擊流程），
    // 超過 100ms 或移動達 8dp 才轉成虛擬搖桿。8dp 即 8 個 CSS 像素。
    let pendingTouchJoystick: { pointerId: number; origin: Point; timer: number } | null = null;
    let heldPointerId: number | null = null;
    let heldPointerScreen: Point | null = null;
    let heldPointerRetargetElapsed = 0;
    let heldPointerDuration = 0;
    let heldPointerContinuous = false;
    let lastHeldPointerWorldTarget: Point | null = null;
    let heldPointerFeedback: { point: Point; reachable: boolean } | null = null;
    let pointerGestureConsumed = false;
    let pointerInteractionTriggeredId: string | null = null;
    let footstepPlaybackRate = 1;
    let footstepPlayPending = false;
    let footstepPlayBlocked = false;
    let footstepShouldPlay = false;
    let bgmPlayPending = false;
    let bgmPlayBlocked = false;
    let bgmDisposed = false;
    // BGM 開播閘門：讀檔確定章節前先不播（最多等 BGM_HYDRATION_WAIT_MS）；
    // 讀檔後若是第二章，再延後 CHAPTER02_BGM_START_DELAY_MS 才開始（之後照常 2 秒淡入）
    const bgmEffectStartedAt = performance.now();
    let bgmStartGateTimer = 0;
    let lastMovementGuideSign = 1;
    let lockedAutoMovementGuideId: string | null = null;
    let bypassedAutoMovementGuideId: string | null = null;
    let activeInteractionKeyLabel = "E";
    let activeInputMode: QuestPromptInputMode = "keyboard-mouse";
    let activePromptOwner: "player" | "cursor" | null = null;
    let activePromptTargetId: string | null = null;
    const worldItemHighlights = new Map<string, number>();
    // 道具屬性文字：掉落物圖層先記下，等角色畫完再畫，讓文字疊在角色上層
    const worldItemLabelQueue: {
      item: ItemDefinition;
      position: Point;
      rotation: number;
      scaleX: number;
      scaleY: number;
      highlight: number;
    }[] = [];
    let worldItemHighlightLastTime = 0;
    let previousPlayerPromptTargetId: string | null = null;
    let previousCursorPromptTargetId: string | null = null;
    // 手機版的「手型互動提示點」。
    // anchorId＝角色目前可互動的目標；fadeTarget＝正在顯示手型提示的目標（離開後保留到淡出結束）；
    // hitArea＝手型提示在畫面上的可點範圍（點到即互動，不觸發虛擬搖桿）
    let interactButtonAnchorId: string | null = null;
    let interactButtonFadeTarget: SceneInteractable | null = null;
    let mobileHandHintHitArea: { x: number; y: number; radius: number } | null = null;
    const interactionHintAnimation = new Map<
      string,
      { opacity: number; emphasis: number; lastTime: number }
    >();
    let keyboardInteractionKey = (localStorage.getItem("echoes:interaction-key") ?? "e").toLowerCase();
    let keyboardInteractionLabel = localStorage.getItem("echoes:interaction-key-label") ?? keyboardInteractionKey.toUpperCase();
    let survivalSaveElapsed = 0;
    let publishedClockMinute = Number.NaN;
    let minimapSyncElapsed = 0;
    let lastMinimapPlayerX = Number.NaN;
    let lastMinimapPlayerY = Number.NaN;

    const refreshInteractionUsageCycle = () => {
      const current = interactionUsageRef.current;
      const next = ensureInteractionUsageCycle(
        current,
        survivalStateRef.current.gameMinutes,
      );
      if (next !== current) {
        interactionUsageRef.current = next;
        saveInteractionUsageState(next);
        requestStoryTriggerContactCheckRef.current();
      }
      return next;
    };

    const settleNaturalSurvival = () => {
      const previous = survivalStateRef.current;
      const next = survivalTick.flush(previous);
      if (next === previous) return;
      const conditionBecameEligible = SCENE_STORY_TRIGGERS.some((zone) =>
        activeStoryTriggerZoneIds.has(zone.id) &&
        getUnmetSurvivalRequirements(previous.values, zone.survivalRequirements).length > 0 &&
        getUnmetSurvivalRequirements(next.values, zone.survivalRequirements).length === 0,
      );
      survivalStateRef.current = next;
      setSurvivalState(next);
      syncCampPowerToGameMinutes(next.gameMinutes);
      if (conditionBecameEligible) requestStoryTriggerContactCheckRef.current();
      refreshInteractionUsageCycle();
    };
    settleNaturalSurvivalRef.current = settleNaturalSurvival;

    const toStoryTriggerInteractable = (
      zone: StoryTriggerZone,
    ): SceneInteractable => ({
      // Story-trigger IDs are only unique inside a scene. Include the active
      // scene so a one-shot trigger in Scene_3 cannot lock an identically
      // named trigger in Scene_2 through the shared interaction-usage save.
      id: `story-trigger:${SCENE_DATA.sceneId}:${zone.id}`,
      label: zone.label,
      shape: "polygon",
      points: zone.points,
      type: "dialogue",
      survivalRequirements: zone.survivalRequirements,
      survivalEffects: zone.survivalEffects,
      dailyInteractionLimit: zone.dailyInteractionLimit,
      interactionLimitMode: zone.once ? "once" : zone.interactionLimitMode,
      itemRewards: zone.itemRewards,
      itemReward: zone.itemReward,
      useRequirements: zone.useRequirements,
    });

    const isInteractableLocked = (interactable: SceneInteractable) =>
      isInteractionLocked(
        refreshInteractionUsageCycle(),
        interactable.id,
        interactable.dailyInteractionLimit,
        interactable.interactionLimitMode,
      );

    const getInteractionRequirementFailures = (
      interactable: SceneInteractable,
    ) =>
      getUnmetSurvivalRequirements(
        survivalStateRef.current.values,
        interactable.survivalRequirements,
      );

    const hasInteractionRequirementFailures = (
      interactable: SceneInteractable,
    ) => getInteractionRequirementFailures(interactable).length > 0;

    const getInteractionUseRequirementFailure = (
      interactable: SceneInteractable,
      purpose: "prompt" | "interaction" | "all" = "interaction",
    ) => getUnmetInteractionUseRequirements(
      filterPhototropicUseRequirements(interactable.id, purpose === "all"
        ? normalizeInteractionUseRequirements(
            interactable.useRequirements,
            resolveItemId,
          )
        : filterInteractionRequirementsByPurpose(
            normalizeInteractionUseRequirements(
              interactable.useRequirements,
              resolveItemId,
            ),
            purpose,
          ), plantController.state),
      playerInventoryRef.current,
      currentStoryChapterRef.current,
      (questId) =>
        questRuntimeManagerRef.current?.isQuestActive(questId) ?? false,
      (requirement) => {
        return evaluateInteractionStageRequirement(
          requirement,
          (questId, stageId) =>
            questRuntimeManagerRef.current?.isQuestAtStage(questId, stageId) ?? false,
          (questId, stageId) =>
            questRuntimeManagerRef.current?.hasQuestReachedStage(questId, stageId) ?? false,
          (questId, objectiveId, state) =>
            questRuntimeManagerRef.current?.hasObjectiveReachedState(
              questId,
              objectiveId,
              state,
            ) ?? false,
        );
      },
      (questId, questState) =>
        questRuntimeManagerRef.current?.isQuestInState(questId, questState) ?? false,
      campPowerStateRef.current.current,
      (dialogueId) => questRuntimeManagerRef.current?.hasDialogueCompleted(dialogueId) ?? false,
    )[0];

    const getSceneConnectionRequirementFailure = (
      connection: SceneConnection,
    ) => getUnmetSurvivalRequirements(
      survivalStateRef.current.values,
      connection.survivalRequirements,
    )[0] ?? getUnmetInteractionUseRequirements(
      filterInteractionRequirementsByPurpose(
        normalizeInteractionUseRequirements(
          connection.useRequirements,
          resolveItemId,
        ),
        "interaction",
      ),
      playerInventoryRef.current,
      currentStoryChapterRef.current,
      (questId) =>
        questRuntimeManagerRef.current?.isQuestActive(questId) ?? false,
      (requirement) => evaluateInteractionStageRequirement(
        requirement,
        (questId, stageId) =>
          questRuntimeManagerRef.current?.isQuestAtStage(questId, stageId) ?? false,
        (questId, stageId) =>
          questRuntimeManagerRef.current?.hasQuestReachedStage(questId, stageId) ?? false,
        (questId, objectiveId, state) =>
          questRuntimeManagerRef.current?.hasObjectiveReachedState(
            questId,
            objectiveId,
            state,
          ) ?? false,
      ),
      (questId, questState) =>
        questRuntimeManagerRef.current?.isQuestInState(questId, questState) ?? false,
      campPowerStateRef.current.current,
      (dialogueId) => questRuntimeManagerRef.current?.hasDialogueCompleted(dialogueId) ?? false,
    )[0];

    const canActivateSceneConnection = (connection: SceneConnection) =>
      !getSceneConnectionRequirementFailure(connection);

    canActivateStoryTriggerRef.current = (zone) => {
      const trigger = toStoryTriggerInteractable(zone);
      return !isInteractableLocked(trigger) &&
        !hasInteractionRequirementFailures(trigger) &&
        !getInteractionUseRequirementFailure(trigger, "all");
    };

    const isInteractableRetired = (interactable: SceneInteractable) => isInteractionRetired(
      normalizeInteractionUseRequirements(interactable.useRequirements, resolveItemId),
      (questId, stageId) => questRuntimeManagerRef.current?.hasQuestReachedStage(questId, stageId) ?? false,
      (questId, objectiveId, state) => questRuntimeManagerRef.current?.hasObjectiveReachedState(questId, objectiveId, state) ?? false,
    );

    const npcStageQuery = {
      isQuestAtStage: (questId: string, stageId: string) => questRuntimeManagerRef.current?.isQuestAtStage(questId, stageId) ?? false,
      hasQuestReachedStage: (questId: string, stageId: string) => questRuntimeManagerRef.current?.hasQuestReachedStage(questId, stageId) ?? false,
      hasObjectiveReachedState: (questId: string, objectiveId: string, state: "unlocked" | "completed") =>
        questRuntimeManagerRef.current?.hasObjectiveReachedState(questId, objectiveId, state) ?? false,
    };
    const npcPresenceRequirements = new WeakMap<SceneNpcDefinition, ReturnType<typeof normalizeInteractionUseRequirements>>();
    // 執行中的 NPC 面向（對話時轉向主角，一次轉 45°）；key 為 `${sceneId}:${npcId}`
    const npcRuntimeFacing = new Map<string, { facing: NpcDirection; lastStepAt: number }>();
    const npcActionStates = new Map<SceneNpcDefinition, {
      action: NpcActionAsset;
      elapsed: number;
      pose: ReturnType<typeof sampleNpcAction>;
      /** 循環播放（出場動作循環、演出的循環動作） */
      loop?: boolean;
      /** 演出排在目前循環這一輪播完後接著播的動作 */
      next?: { action: NpcActionAsset; loop: boolean };
    }>();
    // 劇情演出：等 NPC 動作／走位做完的通知、演出要求出發的路線、演出的顯示／隱藏漸變
    const npcActionWaiters = new Map<string, Array<() => void>>();
    const npcWalkWaiters = new Map<string, Array<() => void>>();
    const npcWalkCutsceneRequests = new Set<string>();
    const npcVisibilityFades = new Map<string, { from: number; to: number; elapsed: number; duration: number; done: Array<() => void> }>();
    const getNpcHiddenFlag = (npcId: string, sceneId = SCENE_DATA.sceneId) => `npc-hidden:${sceneId}:${npcId}`;
    const resolveWaiters = (waiters: Map<string, Array<() => void>>, npcId: string) => {
      const list = waiters.get(npcId);
      if (!list) return;
      waiters.delete(npcId);
      for (const resolve of list) resolve();
    };
    // NPC 移動路線（劇情走位）：只處理目前場景的 NPC。離開場景時清掉，回來時已出發的 NPC 直接站在終點
    const npcWalkStates = new Map<SceneNpcDefinition, {
      segments: NpcWalkSegment[];
      elapsed: number;
      pose: ReturnType<typeof sampleSceneNpcWalk>;
      frame: string | null;
    }>();
    const npcWalkStartRequirements = new WeakMap<SceneNpcDefinition, ReturnType<typeof normalizeInteractionUseRequirements>>();
    let npcWalkSceneId = SCENE_DATA.sceneId;
    const crewDepartureQuery = {
      hasObjectiveReachedState: npcStageQuery.hasObjectiveReachedState,
      hasQuestReachedStage: npcStageQuery.hasQuestReachedStage,
      hasObjectiveFailed: (questId: string, objectiveId: string) =>
        questRuntimeManagerRef.current?.hasObjectiveFailed(questId, objectiveId) ?? false,
    };
    // 3D 版：NPC 走路與動作由 3D 場景演出，這裡只問他在哪裡、走到哪了
    const getNpcIn3d = (npcId: string, sceneId = SCENE_DATA.sceneId) =>
      sceneId === SCENE_DATA.sceneId ? getWorld3d(sceneId)?.npcAt(npcId) ?? null : null;
    // NPC 自己的出場條件（與對話條件無關）；舊格式沿用原本所屬互動區的條件
    const isSceneNpcOnStage = (npc: SceneNpcDefinition, sceneId = SCENE_DATA.sceneId) => {
      // 第二章任務 6 OBJ_02 完成當下，船艙的 4 名 NPC 完全離場
      if (sceneId === RED_ALERT_SCENE_ID && hasChapter02CrewDeparted(npc.id, crewDepartureQuery)) return false;
      // 劇情演出的「NPC 消失」：旗標記住，讀檔後也不出現（淡出進行中仍在場）
      if (storyProgressRef.current.storyFlags[getNpcHiddenFlag(npc.id, sceneId)] === true &&
          !(sceneId === SCENE_DATA.sceneId && npcVisibilityFades.has(npc.id))) return false;
      // 移動路線以淡出退場結束：已出發且（不在走或已走完）＝已退場；讀檔或回到場景也不再出現（重播走位會清掉旗標）
      if (hasSceneNpcWalkFadeExit(npc.walkPath) && storyProgressRef.current.storyFlags[`npc-walk:${sceneId}:${npc.id}`] === true) {
        if (getWorld3d(sceneId)) return getNpcIn3d(npc.id, sceneId)?.walking === true;
        const walking = sceneId === SCENE_DATA.sceneId ? npcWalkStates.get(npc) : undefined;
        if (!walking || walking.elapsed >= (walking.segments[0]?.fade?.end ?? 0)) return false;
      }
      let requirements = npcPresenceRequirements.get(npc);
      if (!requirements) {
        requirements = normalizeInteractionUseRequirements(
          npc.legacyRequirements !== undefined ? npc.legacyRequirements : npc.presence ? [npc.presence] : [],
          resolveItemId,
        );
        npcPresenceRequirements.set(npc, requirements);
      }
      return npc.legacyRequirements !== undefined
        ? isSceneNpcVisible(requirements, npcStageQuery)
        : isSceneNpcPresent(requirements, npcStageQuery);
    };
    // 第二章晨間簡報（chapter02-start）結束後的黑畫面全黑時，4 名 NPC 改站到 TeleportPoint（briefing-done-*）；
    // 舊存檔或跳關（簡報已播完、開場流程沒在跑）也直接用簡報後的站位
    const isChapter02BriefingDone = () =>
      storyProgressRef.current.storyFlags[CHAPTER02_BRIEFING_DONE_FLAG] === true ||
      ((questRuntimeManagerRef.current?.hasDialogueCompleted(CHAPTER02_START_DIALOGUE_ID) ?? false) &&
        chapterFlowManagerRef.current?.getActiveFlowId() !== CHAPTER02_START_FLOW_ID);
    // 第二章緊急事件：紅色警戒旗標開啟後（黑畫面全黑時），4 名 NPC 改站到駕駛艙的 TeleportPoint
    const placeSceneNpc = (scene: SceneFile, npc: SceneNpcDefinition): SceneNpcDefinition => {
      if (
        scene.sceneId !== RED_ALERT_SCENE_ID || scene.sceneId !== SCENE_DATA.sceneId ||
        currentStoryChapterRef.current !== 2
      ) return npc;
      if (storyProgressRef.current.storyFlags[RED_ALERT_STORY_FLAG] !== true) {
        if (!isChapter02BriefingDone()) return npc;
        const briefingPlacement = resolveChapter02BriefingDonePlacement(npc.id, SCENE_TELEPORT_POINTS);
        return briefingPlacement
          ? { ...npc, x: briefingPlacement.x, y: briefingPlacement.y, facing: briefingPlacement.facing as SceneNpcDefinition["facing"] }
          : npc;
      }
      const placement = resolveBridgeAssemblyPlacement(
        npc.id,
        SCENE_TELEPORT_POINTS,
        storyProgressRef.current.storyFlags[CHAPTER02_ESCAPE_ASSEMBLY_FLAG] === true,
      );
      return placement ? { ...npc, x: placement.x, y: placement.y, facing: placement.facing as SceneNpcDefinition["facing"] } : npc;
    };
    /**
     * 路線淡入／淡出的不透明度：走位中照時間軸；淡入路線還沒出發時看不到（0）。
     * 0 的 NPC 不畫、不能對話、不擋路（仍算在場，出發條件照常判斷）。
     */
    const getNpcCutsceneOpacity = (npcId: string) => {
      const fade = npcVisibilityFades.get(npcId);
      return fade ? fade.from + (fade.to - fade.from) * Math.min(1, fade.duration > 0 ? fade.elapsed / fade.duration : 1) : 1;
    };
    const getSceneNpcFadeOpacity = (npc: SceneNpcDefinition, sceneId = SCENE_DATA.sceneId) => {
      const cutsceneOpacity = sceneId === SCENE_DATA.sceneId ? getNpcCutsceneOpacity(npc.id) : 1;
      if (getWorld3d(sceneId)) return (getNpcIn3d(npc.id, sceneId)?.opacity ?? 1) * cutsceneOpacity;
      const state = sceneId === SCENE_DATA.sceneId ? npcWalkStates.get(npc) : undefined;
      if (state) return getSceneNpcWalkOpacity(state.segments, state.elapsed) * cutsceneOpacity;
      return hasSceneNpcWalkFadeIn(npc.walkPath) && storyProgressRef.current.storyFlags[`npc-walk:${sceneId}:${npc.id}`] !== true ? 0 : cutsceneOpacity;
    };
    const getSceneNpcPlacement = (scene: SceneFile, npc: SceneNpcDefinition): SceneNpcDefinition => {
      const placed = placeSceneNpc(scene, npc);
      if (placed !== npc) return placed;
      if (getWorld3d(scene.sceneId)) {
        const in3d = getNpcIn3d(npc.id, scene.sceneId);
        return in3d ? { ...npc, x: in3d.x, y: in3d.y, facing: in3d.facing as NpcDirection } : npc;
      }
      const pose = npcWalkStates.get(npc)?.pose;
      if (pose) return { ...npc, x: pose.x, y: pose.y, facing: pose.facing };
      const action = npcActionStates.get(npc);
      return action ? { ...npc, facing: action.pose ? action.action.startFacing : action.action.endFacing } : npc;
    };
    /** 出發條件：沒設定＝出場就出發；有設定時與出場條件相同的判斷（啟用條件成立） */
    const isNpcWalkStartReady = (npc: SceneNpcDefinition) => {
      // 由劇情演出出發：等演出的「NPC 開始走位」步驟
      if (npc.walkPath?.startByCutscene) return npcWalkCutsceneRequests.has(npc.id);
      const start = npc.walkPath?.start;
      if (!start) return true;
      let requirements = npcWalkStartRequirements.get(npc);
      if (!requirements) {
        requirements = normalizeInteractionUseRequirements([start], resolveItemId);
        npcWalkStartRequirements.set(npc, requirements);
      }
      return isSceneNpcPresent(requirements, npcStageQuery);
    };
    /** 存檔旗標：路線已出發（讀檔或回到場景時直接站在終點，不重播） */
    const getNpcWalkFlag = (npc: SceneNpcDefinition) => `npc-walk:${SCENE_DATA.sceneId}:${npc.id}`;
    const getNpcWalkRadius = () => Math.max(8, getNpcBlockerRadius(SCENE_DATA, sizeRef.current * 0.14));
    // 節點之間自動尋路；速度依各方向走路圖的步幅換算，腳不滑步
    const compileNpcWalk = (npc: SceneNpcDefinition, walk: NpcWalkAsset) => {
      const radius = getNpcWalkRadius();
      const action = npcActionStates.get(npc);
      return compileSceneNpcWalk(action && !action.pose ? { ...npc, facing: action.action.endFacing } : npc, {
        fps: walk.fps,
        // 迴聲用選項裡即時調整的值；其他角色用專案預設
        tuning: npc.characterId === "echo" ? echoWalkTuningRef.current : getNpcWalkTuning(npc.characterId),
        route: (from, to) => findNpcRoute(from, to, radius),
        gait: (facing) => getWalkGait(walk.frames[facing]),
        // 節點設「奔跑」時改播奔跑圖（角色有 run-n～run-nw 八方向奔跑動作才有）
        runFps: getNpcRunAsset(NPC_CATALOG.characters[npc.characterId])?.fps,
        pixelScale: (facing) => {
          const sprite = NPC_CATALOG.characters[npc.characterId]?.sprites[facing];
          return sprite ? getNpcBodyHeight(NPC_CATALOG, facing, npc.scale, sizeRef.current) / sprite.bodyHeight : NaN;
        },
      });
    };
    let npcWalkTuningRevision = npcWalkTuningRevisionRef.current;
    let npcWalkReplayRequest = npcWalkReplayRequestRef.current;
    /** 選單、對話、黑畫面時 NPC 停在路上 */
    const isNpcMotionPaused = () => {
      // 只開著選項（調整走路動態時）路線照走，邊調邊看；對話、劇情鎖定或其他介面仍會暫停
      const tuningInOptions = optionsOpenRef.current && !dialoguePlaybackRef.current && !storyInputLockedRef.current &&
        !restartConfirmationOpenRef.current && !saveDataDialogRef.current;
      // 劇情演出進行中：鎖操作、對話、黑畫面都不暫停 NPC（演出本來就要 NPC 在這些時候動），只有選單會暫停
      const cutsceneDriving = cutsceneActiveRef.current && !optionsOpenRef.current;
      return document.hidden || !portableSaveHydratedRef.current || sceneTransitioningRef.current ||
        (!cutsceneDriving && (blackScreenOpacityRef.current > 0 || (isWorldInteractionBlockedByUi() && !tuningInOptions)));
    };
    /** 3D 版：什麼時候出發、出發過沒有由遊戲記著（存檔旗標與 2D 版相同），走路本身由 3D 場景演出 */
    const updateSceneNpcWalksIn3d = (world: World3d) => {
      npcWalkTuningRevision = npcWalkTuningRevisionRef.current;
      const replay = npcWalkReplayRequest !== npcWalkReplayRequestRef.current;
      npcWalkReplayRequest = npcWalkReplayRequestRef.current;
      for (const npc of getSceneNpcs(SCENE_DATA).npcs.values()) {
        const in3d = npc.walkPath ? world.npcAt(npc.id) : null;
        if (!in3d?.route) continue;
        const flag = getNpcWalkFlag(npc);
        if (replay && storyProgressRef.current.storyFlags[flag] === true) setStoryFlag(flag, false);
        const departed = storyProgressRef.current.storyFlags[flag] === true;
        if (departed && !in3d.started) world.settle("npcWalk", { npcId: npc.id });
        else if (!departed && in3d.started) world.resetNpc(npc.id);
        else if (!departed && !isNpcMotionPaused() && isSceneNpcOnStage(npc) && isNpcWalkStartReady(npc) &&
            world.command("npcWalk", { npcId: npc.id }, () => resolveWaiters(npcWalkWaiters, npc.id))) {
          setStoryFlag(flag, true);
          npcWalkCutsceneRequests.delete(npc.id);
        }
      }
    };
    const updateSceneNpcWalks = (deltaTime: number) => {
      const world3d = getWorld3d(SCENE_DATA.sceneId);
      if (world3d) { updateSceneNpcWalksIn3d(world3d); return; }
      if (npcWalkSceneId !== SCENE_DATA.sceneId) {
        npcWalkStates.clear();
        npcActionStates.clear();
        npcWalkSceneId = SCENE_DATA.sceneId;
      }
      // 選項「重播走位」：清掉本場景所有路線的出發旗標，NPC 回到起點重新出發
      if (npcWalkReplayRequest !== npcWalkReplayRequestRef.current) {
        npcWalkReplayRequest = npcWalkReplayRequestRef.current;
        for (const npc of getSceneNpcs(SCENE_DATA).npcs.values()) {
          if (!npc.walkPath) continue;
          if (storyProgressRef.current.storyFlags[getNpcWalkFlag(npc)] === true) setStoryFlag(getNpcWalkFlag(npc), false);
          npcWalkStates.delete(npc);
          npcRuntimeFacing.delete(`${SCENE_DATA.sceneId}:${npc.id}`);
        }
      }
      // 選項調整走路動態：走到一半的路線用新速度重新編譯，從同一個進度接著走
      if (npcWalkTuningRevision !== npcWalkTuningRevisionRef.current) {
        npcWalkTuningRevision = npcWalkTuningRevisionRef.current;
        for (const [npc, state] of npcWalkStates) {
          const walk = NPC_CATALOG.characters[npc.characterId]?.walk;
          if (!walk) continue;
          const segments = compileNpcWalk(npc, walk);
          const elapsed = remapSceneNpcWalkElapsed(state.segments, segments, state.elapsed);
          state.segments = segments;
          state.elapsed = elapsed ?? 0;
        }
      }
      const paused = isNpcMotionPaused();
      for (const npc of getSceneNpcs(SCENE_DATA).npcs.values()) {
        if (!npc.walkPath && !npc.appearanceAction && !npcActionStates.has(npc)) continue;
        if (!isSceneNpcOnStage(npc) || placeSceneNpc(SCENE_DATA, npc) !== npc) {
          npcActionStates.delete(npc);
          continue;
        }
        const character = NPC_CATALOG.characters[npc.characterId];
        const walk = character?.walk;
        const flag = getNpcWalkFlag(npc);
        const departed = storyProgressRef.current.storyFlags[flag] === true;
        const action = npcActionStates.get(npc);
        if (action?.pose) {
          if (paused) continue;
          action.elapsed += deltaTime;
          action.pose = sampleNpcAction(action.action, action.elapsed);
          if (action.pose) continue;
          // 這一輪播完：演出排了下一個動作就接著播；循環動作在出發（或演出要求出發）前重播
          if (action.next) {
            action.action = action.next.action;
            action.loop = action.next.loop;
            action.next = undefined;
            action.elapsed = 0;
            action.pose = sampleNpcAction(action.action, 0);
            continue;
          }
          if (action.loop && !departed && !npcWalkCutsceneRequests.has(npc.id)) {
            action.elapsed = 0;
            action.pose = sampleNpcAction(action.action, 0);
            continue;
          }
          npcRuntimeFacing.set(`${SCENE_DATA.sceneId}:${npc.id}`, { facing: action.action.endFacing, lastStepAt: 0 });
          resolveWaiters(npcActionWaiters, npc.id);
        } else if (!action && !departed) {
          const configured = getSceneNpcAppearanceAction(npc, NPC_CATALOG);
          if (configured) {
            const sprite = character?.sprites[configured.startFacing];
            const ready = getNpcSequenceLoadState(configured.frames, sprite?.width, sprite?.height);
            if (ready === undefined || (ready && paused)) continue;
            if (ready) {
              npcActionStates.set(npc, {
                action: configured, elapsed: 0, pose: sampleNpcAction(configured, 0), loop: npc.appearanceActionLoop === true,
              });
              continue;
            }
          }
        }
        if (!npc.walkPath || !walk) continue;
        let state = npcWalkStates.get(npc);
        // 旗標被清掉（新遊戲等）：回到起點重新等出發條件
        if (state && !departed) { npcWalkStates.delete(npc); state = undefined; }
        if (!state) {
          if (!departed && (paused || !isNpcWalkStartReady(npc))) continue;
          const segments = compileNpcWalk(npc, walk);
          state = departed
            ? { segments, elapsed: segments.at(-1)?.dwellEnd ?? 0, pose: getSceneNpcWalkEnd(segments), frame: null }
            : { segments, elapsed: 0, pose: null, frame: null };
          npcWalkStates.set(npc, state);
          if (departed) continue;
          // 路線會用到的走路方向一次預載，轉角時不會停下來等圖
          const runAsset = getNpcRunAsset(character);
          for (const segment of segments) getNpcSequenceLoadState(getSceneNpcWalkSequenceAsset(segment, walk, runAsset).frames[segment.to.facing]);
          setStoryFlag(flag, true);
          npcWalkCutsceneRequests.delete(npc.id);
        }
        if (paused) { state.frame = null; continue; }
        const total = state.segments.at(-1)?.dwellEnd ?? 0;
        if (state.elapsed >= total) { state.frame = null; continue; }
        const nextTime = Math.min(total, state.elapsed + deltaTime);
        const run = getNpcRunAsset(character);
        const pose = sampleSceneNpcWalk(state.segments, nextTime, walk, run);
        if (!pose) continue;
        const current = state.pose ?? { x: npc.x, y: npc.y, facing: npc.facing, frame: null };
        if (pose.frame) {
          // 起步或轉角差超過 45°：先原地一次轉 45°（繪製時的轉身），轉到只差一格才開始走
          const shown = npcRuntimeFacing.get(`${SCENE_DATA.sceneId}:${npc.id}`)?.facing ?? current.facing;
          if (facingStepDistance(shown, pose.facing) > 1) {
            state.pose = { x: current.x, y: current.y, facing: pose.facing, frame: null };
            state.frame = null;
            continue;
          }
          // 主角擋在前進方向上：原地等主角讓開，不會穿過主角
          const playerRadius = sizeRef.current * 0.14;
          const gap = Math.hypot(player.x - pose.x, player.y - pose.y);
          if (gap < getNpcWalkRadius() + playerRadius + 2 && gap < Math.hypot(player.x - current.x, player.y - current.y)) {
            state.pose = { x: current.x, y: current.y, facing: current.facing, frame: null };
            state.frame = null;
            continue;
          }
        }
        const poseSegment = state.segments.find(segment => nextTime < segment.dwellEnd);
        const ready = pose.frame
          ? getNpcSequenceLoadState(getSceneNpcWalkSequenceAsset(poseSegment ?? {}, walk, run).frames[pose.facing])
          : false;
        if (ready === undefined) {
          state.frame = null;
          continue;
        }
        state.elapsed = nextTime;
        state.pose = pose;
        state.frame = ready ? pose.frame : null;
      }
    };
    // ── 劇情演出（劇情觸發區 cutscene）：遊戲迴圈這一側 ──
    // 計時用遊戲時間（選單開著時不前進）；鏡頭覆寫在 update 的鏡頭區塊套用
    const cutsceneTimers: Array<{ remaining: number; resolve: () => void }> = [];
    type CutsceneCameraState = {
      /** 目前要對準的世界座標（已含角色焦點高度）；null＝目標不見了，停在最後位置 */
      focus: () => Point | null;
      last: Point | null;
      from: Point;
      elapsed: number;
      duration: number;
      zoomFrom: number;
      zoomTo: number;
      /** 回到主角：轉場結束後交還一般跟隨 */
      releasing: boolean;
      done: Array<() => void>;
    };
    let cutsceneCamera: CutsceneCameraState | null = null;
    const findCutsceneNpc = (npcId: string | undefined) =>
      npcId ? getSceneNpcs(SCENE_DATA).npcs.get(npcId) ?? null : null;
    const getNpcCameraFocus = (npc: SceneNpcDefinition): Point => {
      const placed = getSceneNpcPlacement(SCENE_DATA, npc);
      return { x: placed.x, y: getCameraFocusY(placed.y) };
    };
    const setCutsceneCamera = (focus: () => Point | null, durationSeconds: number, zoomTo: number, releasing: boolean) =>
      new Promise<void>((resolve) => {
        const previous = cutsceneCamera;
        if (previous) for (const done of previous.done) done();
        cutsceneCamera = {
          focus, last: null, from: { x: camera.x, y: camera.y }, elapsed: 0, duration: Math.max(0, durationSeconds),
          zoomFrom: cutsceneZoomFactor, zoomTo, releasing, done: [resolve],
        };
      });
    /** 每幀：推進演出鏡頭，回傳要放的鏡頭位置；沒有演出鏡頭時回傳 null（一般跟隨主角） */
    const advanceCutsceneCamera = (deltaTime: number): Point | null => {
      const state = cutsceneCamera;
      if (!state) return null;
      if (!optionsOpenRef.current) state.elapsed += deltaTime;
      const progress = state.duration > 0 ? Math.min(1, state.elapsed / state.duration) : 1;
      const eased = easeCutsceneCamera(progress);
      cutsceneZoomFactor = state.zoomFrom + (state.zoomTo - state.zoomFrom) * eased;
      const focus = state.focus() ?? state.last ?? { x: camera.x, y: camera.y };
      state.last = focus;
      const target = getCameraTarget(focus, viewportWidth, viewportHeight);
      const position = progress < 1
        ? { x: state.from.x + (target.x - state.from.x) * eased, y: state.from.y + (target.y - state.from.y) * eased }
        : target;
      if (progress >= 1) {
        const done = state.done;
        state.done = [];
        for (const resolve of done) resolve();
        if (state.releasing && cutsceneCamera === state) cutsceneCamera = null;
      }
      return position;
    };
    /** 每幀：演出計時、NPC 顯示漸變、走位完成通知 */
    const updateCutsceneWorld = (deltaTime: number) => {
      if (optionsOpenRef.current || document.hidden) return;
      for (let index = cutsceneTimers.length - 1; index >= 0; index--) {
        const timer = cutsceneTimers[index];
        timer.remaining -= deltaTime;
        if (timer.remaining > 0) continue;
        cutsceneTimers.splice(index, 1);
        timer.resolve();
      }
      for (const [npcId, fade] of npcVisibilityFades) {
        fade.elapsed += deltaTime;
        if (fade.elapsed < fade.duration) continue;
        npcVisibilityFades.delete(npcId);
        if (fade.to <= 0) setStoryFlag(getNpcHiddenFlag(npcId), true);
        for (const resolve of fade.done) resolve();
      }
      for (const npcId of [...npcWalkWaiters.keys()]) {
        const npc = findCutsceneNpc(npcId);
        if (!npc) { resolveWaiters(npcWalkWaiters, npcId); continue; }
        if (npcWalkCutsceneRequests.has(npcId) && isSceneNpcOnStage(npc)) continue;
        if (getWorld3d(SCENE_DATA.sceneId)) {
          if (!getNpcIn3d(npcId)?.walking) resolveWaiters(npcWalkWaiters, npcId);
          continue;
        }
        const state = npcWalkStates.get(npc);
        const total = state?.segments.at(-1)?.dwellEnd ?? 0;
        if (!state || state.elapsed >= total || !isSceneNpcOnStage(npc)) resolveWaiters(npcWalkWaiters, npcId);
      }
    };
    const finishNpcActionInstantly = (npc: SceneNpcDefinition, action: NpcActionAsset) => {
      npcActionStates.set(npc, { action, elapsed: Number.MAX_SAFE_INTEGER, pose: null });
      npcRuntimeFacing.set(`${SCENE_DATA.sceneId}:${npc.id}`, { facing: action.endFacing, lastStepAt: 0 });
      resolveWaiters(npcActionWaiters, npc.id);
    };
    // 3D 版：每個 NPC 最近一次被要求的演出動作，跳過演出時直接到做完的樣子
    const npcActionSteps3d = new Map<string, { npcId: string; actionId: string; loop: boolean }>();
    cutsceneWorldRef.current = {
      prepare: (cutscene) => {
        if (getWorld3d(SCENE_DATA.sceneId)) return;
        // 演出會用到的動作圖先預載，播的時候不會停下來等圖
        for (const step of cutscene.steps) {
          if (step.type !== "npcAction") continue;
          const npc = findCutsceneNpc(step.npcId);
          const character = npc ? NPC_CATALOG.characters[npc.characterId] : undefined;
          const action = character?.actions?.find((item) => item.id === step.actionId);
          const sprite = action ? character?.sprites[action.startFacing] : undefined;
          if (action) getNpcSequenceLoadState(action.frames, sprite?.width, sprite?.height);
        }
      },
      wait: (seconds) => new Promise<void>((resolve) => {
        if (seconds <= 0) resolve(); else cutsceneTimers.push({ remaining: seconds, resolve });
      }),
      cameraMove: (step, instant) => {
        const zoom = step.zoom ?? 1;
        const duration = instant ? 0 : step.durationSeconds ?? 1;
        if (step.target === "npc") {
          const npc = findCutsceneNpc(step.npcId);
          if (!npc) { console.warn(`[Cutscene] 找不到 NPC ${step.npcId}`); return Promise.resolve(); }
          const fixed = getNpcCameraFocus(npc);
          return setCutsceneCamera(() => {
            if (!step.follow) return fixed;
            return isSceneNpcOnStage(npc) ? getNpcCameraFocus(npc) : null;
          }, duration, zoom, false);
        }
        if (step.target === "point") {
          const marker = step.pointId ? SCENE_TELEPORT_POINTS.find((point) => point.id === step.pointId) : undefined;
          if (step.pointId && !marker) console.warn(`[Cutscene] 找不到標記點 ${step.pointId}`);
          const point = marker ? { x: marker.x, y: marker.y } : { x: step.x ?? player.x, y: step.y ?? player.y };
          return setCutsceneCamera(() => point, duration, zoom, false);
        }
        return setCutsceneCamera(() => ({ x: player.x, y: getCameraFocusY(player.y) }), duration, zoom, false);
      },
      cameraReturn: (durationSeconds, instant) =>
        setCutsceneCamera(() => ({ x: player.x, y: getCameraFocusY(player.y) }), instant ? 0 : durationSeconds, 1, true),
      endCamera: (instant) => {
        if (instant || !cutsceneCamera) {
          if (cutsceneCamera) for (const resolve of cutsceneCamera.done) resolve();
          cutsceneCamera = null;
          cutsceneZoomFactor = 1;
          return;
        }
        if (!cutsceneCamera.releasing) {
          void setCutsceneCamera(() => ({ x: player.x, y: getCameraFocusY(player.y) }), 0.8, 1, true);
        }
      },
      npcAction: (step, instant) => {
        const npc = findCutsceneNpc(step.npcId);
        const action = npc ? NPC_CATALOG.characters[npc.characterId]?.actions?.find((item) => item.id === step.actionId) : undefined;
        if (!npc || !action) {
          console.warn(`[Cutscene] NPC ${step.npcId} 沒有動作 ${step.actionId}`);
          return Promise.resolve();
        }
        const world3d = getWorld3d(SCENE_DATA.sceneId);
        if (world3d) {
          const step3d = { npcId: npc.id, actionId: action.id, loop: step.loop === true, interrupt: step.interrupt === true };
          npcActionSteps3d.set(npc.id, step3d);
          if (instant) { world3d.settle("npcAction", step3d); return Promise.resolve(); }
          const accepted = world3d.command("npcAction", step3d, () => resolveWaiters(npcActionWaiters, npc.id));
          if (!accepted || step.loop) return Promise.resolve();
          return new Promise<void>((resolve) => {
            npcActionWaiters.set(npc.id, [...npcActionWaiters.get(npc.id) ?? [], resolve]);
          });
        }
        if (instant) {
          if (step.loop) npcActionStates.set(npc, { action, elapsed: 0, pose: sampleNpcAction(action, 0), loop: true });
          else finishNpcActionInstantly(npc, action);
          return Promise.resolve();
        }
        const loop = step.loop === true;
        const current = npcActionStates.get(npc);
        if (current?.pose && current.loop && !step.interrupt) {
          // 目前是循環動作（例如翻找待機）：等這一輪播完再接，動作不會中途跳格
          current.next = { action, loop };
        } else {
          npcActionStates.set(npc, { action, elapsed: 0, pose: sampleNpcAction(action, 0), loop });
        }
        if (loop) return Promise.resolve();
        return new Promise<void>((resolve) => {
          const list = npcActionWaiters.get(npc.id) ?? [];
          list.push(resolve);
          npcActionWaiters.set(npc.id, list);
        });
      },
      settleNpcAction: (npcId) => {
        const step3d = npcActionSteps3d.get(npcId);
        if (step3d) getWorld3d(SCENE_DATA.sceneId)?.settle("npcAction", step3d);
        const npc = findCutsceneNpc(npcId);
        const state = npc ? npcActionStates.get(npc) : undefined;
        if (!npc || !state) { resolveWaiters(npcActionWaiters, npcId); return; }
        finishNpcActionInstantly(npc, state.next?.action ?? state.action);
      },
      npcWalk: (npcId, instant) => {
        const npc = findCutsceneNpc(npcId);
        if (!npc?.walkPath || !NPC_CATALOG.characters[npc.characterId]?.walk) {
          console.warn(`[Cutscene] NPC ${npcId} 沒有移動路線或走路動畫`);
          return Promise.resolve();
        }
        const in3d = getNpcIn3d(npcId);
        if (storyProgressRef.current.storyFlags[getNpcWalkFlag(npc)] === true && !npcWalkStates.has(npc) && !in3d?.walking) return Promise.resolve();
        // 3D 場景沒有這條路線：視為已經走完，劇情照樣往下
        if (instant || (getWorld3d(SCENE_DATA.sceneId) && !in3d?.route)) {
          cutsceneWorldRef.current?.settleNpcWalk(npcId);
          return Promise.resolve();
        }
        if (!npcWalkStates.has(npc) && !in3d?.walking) npcWalkCutsceneRequests.add(npc.id);
        return new Promise<void>((resolve) => {
          const list = npcWalkWaiters.get(npc.id) ?? [];
          list.push(resolve);
          npcWalkWaiters.set(npc.id, list);
        });
      },
      settleNpcWalk: (npcId) => {
        // 直接到終點：記下已出發，下一幀以終點狀態重建（淡出退場的路線＝直接消失）
        const npc = findCutsceneNpc(npcId);
        npcWalkCutsceneRequests.delete(npcId);
        if (npc?.walkPath) {
          setStoryFlag(getNpcWalkFlag(npc), true);
          npcWalkStates.delete(npc);
          npcActionStates.delete(npc);
          getWorld3d(SCENE_DATA.sceneId)?.settle("npcWalk", { npcId });
        }
        resolveWaiters(npcWalkWaiters, npcId);
      },
      npcFace: (npcId, facing) => {
        const npc = findCutsceneNpc(npcId);
        if (!npc) return;
        getWorld3d(SCENE_DATA.sceneId)?.command("npcFace", { npcId, facing });
        const action = npcActionStates.get(npc);
        if (action && !action.pose) npcActionStates.delete(npc);
        npcRuntimeFacing.set(`${SCENE_DATA.sceneId}:${npc.id}`, { facing, lastStepAt: 0 });
      },
      npcVisible: (npcId, visible, durationSeconds, instant) => {
        const npc = findCutsceneNpc(npcId);
        if (!npc) return Promise.resolve();
        const previous = npcVisibilityFades.get(npcId);
        if (previous) { npcVisibilityFades.delete(npcId); for (const resolve of previous.done) resolve(); }
        if (instant || durationSeconds <= 0) {
          setStoryFlag(getNpcHiddenFlag(npcId), !visible);
          return Promise.resolve();
        }
        if (visible) setStoryFlag(getNpcHiddenFlag(npcId), false);
        return new Promise<void>((resolve) => {
          npcVisibilityFades.set(npcId, {
            from: visible ? 0 : 1, to: visible ? 1 : 0, elapsed: 0, duration: durationSeconds, done: [resolve],
          });
        });
      },
      settleNpcVisible: (npcId) => {
        const fade = npcVisibilityFades.get(npcId);
        if (!fade) return;
        npcVisibilityFades.delete(npcId);
        setStoryFlag(getNpcHiddenFlag(npcId), fade.to <= 0);
        for (const resolve of fade.done) resolve();
      },
      playerFace: (facing) => {
        playerFacingRef.current = facing;
      },
    };

    const getBoundSceneNpc = (interactable: SceneInteractable) => {
      const { npcs, bindings } = getSceneNpcs(SCENE_DATA);
      const npcId = bindings.get(interactable.id);
      return npcId ? npcs.get(npcId) ?? null : null;
    };
    // 對話對象不在場時，這段對話也不能互動（角色圖片載入失敗不影響，只看出場條件）
    const isNpcPresent = (interactable: SceneInteractable) => {
      const npc = getBoundSceneNpc(interactable);
      return !npc || (isSceneNpcOnStage(npc) && getSceneNpcFadeOpacity(npc) > 0);
    };
    // 點擊判定：點到在場 NPC 的身體也算點到綁定它的對話（實際觸發哪一段仍由對話條件決定）
    const isPointOnBoundNpcBody = (point: Point, interactable: SceneInteractable) => {
      if (interactable.body3d) return false; // 3D 版：外框已跟著 NPC（findInteractableAt）
      const boundNpc = getBoundSceneNpc(interactable);
      if (!boundNpc || !isSceneNpcOnStage(boundNpc) || getSceneNpcFadeOpacity(boundNpc) <= 0) return false;
      const npc = getSceneNpcPlacement(SCENE_DATA, boundNpc);
      const facing = npcRuntimeFacing.get(`${SCENE_DATA.sceneId}:${npc.id}`)?.facing ?? npc.facing;
      const action = npcActionStates.get(boundNpc);
      const render = action?.pose
        ? getSceneNpcActionRenderData(npc, action.action, action.pose.progress, NPC_CATALOG, sizeRef.current)
        : getSceneNpcRenderData({ ...npc, facing }, NPC_CATALOG, sizeRef.current);
      return Boolean(render && isPointOnNpcBody(point, render.body));
    };

    const isInteractableConditionActive = (
      interactable: SceneInteractable,
    ) => isNpcPresent(interactable) && shouldExposeInteraction(
      Boolean(getInteractionUseRequirementFailure(interactable, "prompt")),
      interactable.allowAttemptWhenRequirementsUnmet === true,
      isInteractableRetired(interactable),
    );

    const isInteractableSelectable = (interactable: SceneInteractable) =>
      isInteractableConditionActive(interactable) &&
      !isInteractableLocked(interactable);

    const showSurvivalRequirementFloats = (
      interactable: SceneInteractable,
      failures: UnmetSurvivalRequirement[],
      startedAt: number,
    ) => {
      let entries: PlayerInfoFloatEntry[] = [];
      for (const segments of buildSurvivalRequirementFloatRows(failures)) {
        playerInfoFloatSequenceRef.current += 1;
        entries = appendPlayerInfoFloat(
          entries,
          segments,
          playerInfoFloatSequenceRef.current,
          startedAt,
        );
      }
      interactionRequirementFloatsRef.current = entries;
      interactionRequirementFloatAnchorRef.current =
        getInteractionTweenPoint(interactable);
    };

    const openInteractionFailureDialogue = (
      interactable: SceneInteractable,
      source: PendingInteraction["source"],
      reason: "general" | "survival" = "general",
    ) => {
      if (isInteractableRetired(interactable)) return false;
      if (!isNpcPresent(interactable)) return false;
      const failureStartedAt = window.performance.now();
      if (source === "pointer") pointerGestureConsumed = true;
      const questManager = questRuntimeManagerRef.current;
      if (questManager) {
        recordWeldingToolHintInteractionFailure(questManager, interactable.id);
      }
      const survivalFailures = reason === "survival"
        ? getInteractionRequirementFailures(interactable)
        : [];
      const hasNonSurvivalFailure = reason === "survival" && (
        isInteractableLocked(interactable) ||
        Boolean(getInteractionUseRequirementFailure(interactable, "all"))
      );
      const isSurvivalOnlyFailure = shouldShowSurvivalRequirementFloats(
        survivalFailures,
        hasNonSurvivalFailure,
      );
      if (isSurvivalOnlyFailure) {
        showSurvivalRequirementFloats(
          interactable,
          survivalFailures,
          failureStartedAt,
        );
      } else {
        interactionRequirementFloatsRef.current = [];
        interactionRequirementFloatAnchorRef.current = null;
      }
      touchEffect = {
        point: getInteractionTweenPoint(interactable),
        reachable: false,
        startedAt: failureStartedAt,
      };
      const failureDialogue = selectInteractionDialogue(
        interactable,
        isSurvivalOnlyFailure ? "survivalFailure" : "failure",
      );
      openDialogue(interactable, undefined, failureDialogue);
      if (source === "pointer") pointerInteractionTriggeredId = interactable.id;
      return false;
    };

    const onControlBindingsChanged = () => {
      keyboardInteractionKey = (localStorage.getItem("echoes:interaction-key") ?? "e").toLowerCase();
      keyboardInteractionLabel = localStorage.getItem("echoes:interaction-key-label") ?? keyboardInteractionKey.toUpperCase();
    };

    let sharedCursorRearmRequired = false;
    const gamepadHandoffGate = new GamepadHandoffGate();
    const cursorPresentation = new CursorPresentationGuard(document);
    try {
      const savedPoint = parseCursorPosition(sessionStorage.getItem(CURSOR_POSITION_STORAGE_KEY), window.innerWidth, window.innerHeight);
      if (!cursorOwnership.lastMouse && savedPoint) cursorOwnership.recordMouse(savedPoint.x, savedPoint.y);
      // 章節交接重新載入：上一章結束時游標正顯示中 → 一開始就在同一位置畫出來
      const handoffVisible = sessionStorage.getItem(CURSOR_HANDOFF_VISIBLE_STORAGE_KEY) === "1";
      sessionStorage.removeItem(CURSOR_HANDOFF_VISIBLE_STORAGE_KEY);
      if (handoffVisible && savedPoint && cursorOwnership.owner === "mouse") {
        const bounds = canvas.getBoundingClientRect();
        virtualCursor.x = clamp(savedPoint.x - bounds.left, 0, Math.max(0, bounds.width));
        virtualCursor.y = clamp(savedPoint.y - bounds.top, 0, Math.max(0, bounds.height));
        virtualCursorPositioned = true;
        virtualCursorVisible = true;
      }
    } catch { /* Private/restricted storage must not prevent input initialization. */ }
    const rememberMousePosition = () => {
      try {
        if (cursorOwnership.lastMouse) sessionStorage.setItem(CURSOR_POSITION_STORAGE_KEY, JSON.stringify(cursorOwnership.lastMouse));
      } catch { /* Coordinate persistence is optional. */ }
    };
    window.addEventListener("pagehide", rememberMousePosition);
    holdPointerCursorForHandoffRef.current = () => {
      // 只處理滑鼠操作；手把／方向鍵／觸控照原本的規則
      if (cursorOwnership.owner !== "mouse" || !cursorOwnership.lastMouse) return;
      const bounds = canvas.getBoundingClientRect();
      virtualCursor.x = clamp(cursorOwnership.lastMouse.x - bounds.left, 0, viewportWidth);
      virtualCursor.y = clamp(cursorOwnership.lastMouse.y - bounds.top, 0, viewportHeight);
      virtualCursorPositioned = true;
      virtualCursorVisible = true;
      rememberMousePosition();
      try {
        sessionStorage.setItem(CURSOR_HANDOFF_VISIBLE_STORAGE_KEY, "1");
      } catch { /* Coordinate persistence is optional. */ }
    };
    const releaseCursorOwnership = cursorOwnership.subscribe((owner, previous) => {
      cursorPresentation.reconcile(owner, cursorOwnership.lastMouse);
      activeInputMode = owner === "mouse" ? "keyboard-mouse" : owner === "touch" ? "mobile" : "gamepad";
      activateQuestPromptInputMode(activeInputMode);
      if (owner === "gamepad" && previous === "mouse" && cursorOwnership.lastMouse) {
        const bounds = canvas.getBoundingClientRect();
        virtualCursor.x = clamp(cursorOwnership.lastMouse.x - bounds.left, 0, bounds.width);
        virtualCursor.y = clamp(cursorOwnership.lastMouse.y - bounds.top, 0, bounds.height);
        virtualCursorPositioned = true;
      }
      if (owner !== "gamepad") {
        gamepadCursorActive = false;
        virtualCursorVisible = false;
        document.documentElement.classList.remove("gamepad-cursor-active");
      }
      if (owner === "mouse" || owner === "touch") {
        gamepadHandoffGate.requireNeutral();
        sharedCursorRearmRequired = true;
        gamepadInputCursorHidden = false;
        document.documentElement.classList.remove("gamepad-input-active");
        clearInventoryHoverHint();
      }
    });
    cursorPresentation.reconcile(cursorOwnership.owner, cursorOwnership.lastMouse);

    const activateGamepadCursor = () => {
      cursorOwnership.take("gamepad");
      if (!cursorPresentation.reconcile("gamepad", cursorOwnership.lastMouse)) {
        virtualCursorVisible = false;
        return;
      }
      virtualCursorVisible = true;
      if (gamepadCursorActive) return;
      gamepadCursorActive = true;
      document.documentElement.classList.add("gamepad-cursor-active");
    };

    const deactivateGamepadCursor = () => {
      if (!gamepadCursorActive) return;
      gamepadCursorActive = false;
      document.documentElement.classList.remove("gamepad-cursor-active");
    };

    const activateDirectionalCursor = () => {
      cursorOwnership.take("directional");
      virtualCursorVisible = false;
      deactivateGamepadCursor();
      setGamepadInputCursorHidden(true);
    };

    const activateStarshipInteractionDirectionalMode = () => {
      starshipInteractionControlModeRef.current = "directional";
      starshipInteractionCursorRearmRequiredRef.current = true;
      activateDirectionalCursor();
      starshipInteractionMenuControllerRef.current?.setControlMode("directional");
    };

    const activateStarshipInteractionCursorMode = () => {
      starshipInteractionControlModeRef.current = "cursor";
      virtualCursorVisible = true;
      activateGamepadCursor();
      setGamepadInputCursorHidden(true);
      starshipInteractionMenuControllerRef.current?.setControlMode("cursor");
    };

    const activateOptionsDpadMode = () => {
      optionsGamepadModeRef.current = "dpad";
      activateDirectionalCursor();
      const focusedElement = document.activeElement;
      if (
        focusedElement instanceof HTMLElement &&
        focusedElement.closest(".options-dialog")
      ) {
        focusedElement.blur();
      }
    };

    const activateInventoryDpadMode = () => {
      if (inventoryGamepadModeRef.current === "cursor") {
        if (inventoryPointerEquipmentHoverRef.current) selectEquippedBackpack();
        else if (inventoryPointerItemIndexRef.current !== null) selectInventoryItem(inventoryPointerItemIndexRef.current);
      }
      clearInventoryHoverHint();
      inventoryGamepadModeRef.current = "dpad";
      setInventoryGamepadMode("dpad");
      inventoryCursorRearmRequiredRef.current = true;
      activateDirectionalCursor();
      const focusedElement = document.activeElement;
      if (
        focusedElement instanceof HTMLElement &&
        focusedElement.closest(".inventory-dialog")
      ) {
        focusedElement.blur();
      }
    };

    const activatePowerPuzzleDpadMode = () => {
      powerPuzzleGamepadModeRef.current = "dpad";
      powerPuzzleCursorRearmRequiredRef.current = true;
      activateDirectionalCursor();
      const focusedElement = document.activeElement;
      if (
        focusedElement instanceof HTMLElement &&
        focusedElement.closest(".power-puzzle-dialog")
      ) {
        focusedElement.blur();
      }
    };

    const activateFrequencyPuzzleControlMode = () => {
      powerPuzzleGamepadModeRef.current = "dpad";
      powerPuzzleCursorRearmRequiredRef.current = true;
      activateDirectionalCursor();
      const focusedElement = document.activeElement;
      if (
        focusedElement instanceof HTMLElement &&
        focusedElement.closest(".frequency-puzzle-dialog")
      ) {
        focusedElement.blur();
      }
    };

    const activateWeldingPuzzleDpadMode = () => {
      powerPuzzleGamepadModeRef.current = "dpad";
      powerPuzzleCursorRearmRequiredRef.current = true;
      activateDirectionalCursor();
      const focusedElement = document.activeElement;
      if (
        focusedElement instanceof HTMLElement &&
        focusedElement.closest(".welding-puzzle-dialog")
      ) {
        focusedElement.blur();
      }
    };

    const activateCurrentPuzzleControlMode = () => {
      if (frequencyPuzzleOpenRef.current) {
        activateFrequencyPuzzleControlMode();
      } else {
        activatePowerPuzzleDpadMode();
      }
    };

    const activateItemUseConfirmationDpadMode = () => {
      itemUseConfirmationGamepadModeRef.current = "dpad";
      itemUseConfirmationCursorRearmRequiredRef.current = true;
      activateDirectionalCursor();
      const focusedElement = document.activeElement;
      if (
        focusedElement instanceof HTMLElement &&
        focusedElement.closest(".item-use-confirmation")
      ) {
        focusedElement.blur();
      }
    };

    const activateCampPowerConfirmationDpadMode = () => {
      campPowerConfirmationGamepadModeRef.current = "dpad";
      campPowerConfirmationCursorRearmRequiredRef.current = true;
      activateDirectionalCursor();
      const focusedElement = document.activeElement;
      if (
        focusedElement instanceof HTMLElement &&
        focusedElement.closest(".camp-power-confirmation")
      ) {
        focusedElement.blur();
      }
    };

    const activateChapter04SavePromptDpadMode = () => {
      chapter04SavePromptGamepadModeRef.current = "dpad";
      chapter04SavePromptCursorRearmRequiredRef.current = true;
      activateDirectionalCursor();
      const focusedElement = document.activeElement;
      if (
        focusedElement instanceof HTMLElement &&
        focusedElement.closest(".chapter04-save-confirmation")
      ) {
        focusedElement.blur();
      }
    };

    const activateSceneConnectionConfirmationDpadMode = () => {
      sceneConnectionConfirmationGamepadModeRef.current = "dpad";
      sceneConnectionConfirmationCursorRearmRequiredRef.current = true;
      activateDirectionalCursor();
      const focusedElement = document.activeElement;
      if (
        focusedElement instanceof HTMLElement &&
        focusedElement.closest(".scene-connection-confirmation")
      ) {
        focusedElement.blur();
      }
    };

    const setGamepadInputCursorHidden = (hidden: boolean) => {
      if (hidden && cursorOwnership.owner === "mouse") cursorOwnership.take("directional");
      if (gamepadInputCursorHidden === hidden) return;
      gamepadInputCursorHidden = hidden;
      document.documentElement.classList.toggle("gamepad-input-active", hidden);
    };

    const requestFootstepPlayback = () => {
      if (
        !footstepShouldPlay ||
        !footstepAudio.paused ||
        footstepPlayPending ||
        footstepPlayBlocked
      ) {
        return;
      }

      footstepPlayPending = true;
      void audioEvents
        .play("footsteps")
        .catch(() => {
          footstepPlayBlocked = true;
        })
        .finally(() => {
          footstepPlayPending = false;
          if (!footstepShouldPlay) {
            audioEvents.stop("footsteps", { reset: false });
          }
        });
    };

    const requestBgmPlayback = () => {
      const holdUntil = Number.isFinite(bgmStartHoldUntilRef.current)
        ? bgmStartHoldUntilRef.current
        : bgmEffectStartedAt + BGM_HYDRATION_WAIT_MS;
      const gateRemainingMs = holdUntil - performance.now();
      if (!bgmDisposed && gateRemainingMs > 0) {
        // 閘門時間可能在讀檔後改變：每次都依最新的剩餘時間重新排程
        window.clearTimeout(bgmStartGateTimer);
        bgmStartGateTimer = window.setTimeout(() => {
          bgmStartGateTimer = 0;
          requestBgmPlayback();
        }, gateRemainingMs);
        return;
      }
      if (
        bgmDisposed ||
        !bgmEnabledRef.current ||
        document.hidden ||
        bgmDirector.isPlaying() ||
        bgmPlayPending ||
        bgmPlayBlocked
      ) {
        return;
      }

      bgmPlayPending = true;
      void bgmDirector
        .play()
        .catch(() => {
          bgmPlayBlocked = true;
        })
        .finally(() => {
          bgmPlayPending = false;
          if (bgmDisposed || !bgmEnabledRef.current || document.hidden) {
            bgmDirector.pause();
          }
        });
    };
    requestBgmPlaybackRef.current = requestBgmPlayback;

    const allowAudioPlaybackRetry = () => {
      footstepPlayBlocked = false;
      bgmPlayBlocked = false;
      requestFootstepPlayback();
      requestBgmPlayback();
      requestDialogueTypingAudioPlayback(false);
    };

    const stopFootsteps = () => {
      footstepShouldPlay = false;
      audioEvents.stop("footsteps", { reset: false });
    };

    const teleportPlayer = (point: SceneTeleportPoint) => {
      if (!isWalkable(point, sizeRef.current * 0.14)) {
        console.warn(`[QuestTeleport] Point is not walkable: ${point.id}`);
        return true;
      }
      autoPath = [];
      autoDestination = null;
      pendingInteraction = null;
      movementGuideSuppressedForPendingInteraction = false;
      lockedAutoMovementGuideId = null;
      bypassedAutoMovementGuideId = null;
      touchJoystickPointerId = null;
      touchJoystickVisible = false;
      touchJoystick.input = { x: 0, y: 0 };
      if (pendingTouchJoystick) {
        window.clearTimeout(pendingTouchJoystick.timer);
        pendingTouchJoystick = null;
      }
      heldPointerId = null;
      heldPointerScreen = null;
      heldPointerContinuous = false;
      activePromptOwner = null;
      activePromptTargetId = null;
      previousPlayerPromptTargetId = null;
      previousCursorPromptTargetId = null;
      activeStoryTriggerZoneIds.clear();
      eligibleStoryTriggerZoneIds.clear();
      player.x = point.x;
      player.y = point.y;
      const cameraTarget = getCameraTarget({ x: point.x, y: getCameraFocusY(point.y) }, viewportWidth, viewportHeight);
      camera.x = cameraTarget.x;
      camera.y = cameraTarget.y;
      currentFacing = point.facing;
      playerPositionRef.current = { x: point.x, y: point.y };
      playerFacingRef.current = point.facing;
      setFacing(point.facing);
      stopFootsteps();
      storyTriggerContactCheckRequested = true;
      return true;
    };

    const teleportPlayerWithTransition = (point: SceneTeleportPoint) => {
      if (!point.blackoutEnabled) return teleportPlayer(point);

      const fadeMilliseconds = Math.max(
        0,
        point.blackoutFadeSeconds * 1000,
      );
      const holdMilliseconds = Math.max(
        0,
        point.blackoutHoldSeconds * 1000,
      );
      timePassInputLockedRef.current = true;
      pressedKeys.clear();
      setActiveKeyboardKeys([]);

      const fadeBackToScene = () => {
        fadeBlackScreen(0, fadeMilliseconds, () => {
          timePassInputLockedRef.current = false;
        });
      };
      const teleportAtFullBlack = () => {
        teleportPlayer(point);
        if (holdMilliseconds <= 0) {
          fadeBackToScene();
          return;
        }
        const holdTimerId = window.setTimeout(() => {
          teleportTimerIdsRef.current.delete(holdTimerId);
          fadeBackToScene();
        }, holdMilliseconds);
        teleportTimerIdsRef.current.add(holdTimerId);
      };
      fadeBlackScreen(255, fadeMilliseconds, teleportAtFullBlack);
      return true;
    };
    playerTeleportHandlerRef.current = teleportPlayerWithTransition;
    const pendingTeleportPoints = pendingTeleportPointsRef.current.splice(0);
    for (const point of pendingTeleportPoints) {
      teleportPlayerWithTransition(point);
    }

    const scheduleInteractionTeleport = (interactable: SceneInteractable) => {
      const pointId = interactable.completionTeleportPointId?.trim();
      if (!pointId) return;
      const point = SCENE_TELEPORT_POINTS.find(
        (candidate) => candidate.id === pointId,
      );
      if (!point) {
        console.warn(
          `[InteractionTeleport] Unknown teleport Point ID: ${pointId}`,
        );
        return;
      }
      const delayMilliseconds = Math.max(
        0,
        Number(interactable.completionTeleportDelaySeconds ?? 0) * 1000,
      );
      if (delayMilliseconds === 0) {
        teleportPlayerWithTransition(point);
        return;
      }
      const timerId = window.setTimeout(() => {
        teleportTimerIdsRef.current.delete(timerId);
        teleportPlayerWithTransition(point);
      }, delayMilliseconds);
      teleportTimerIdsRef.current.add(timerId);
    };

    Object.entries(SPRITE_SOURCES).forEach(([direction, source]) => {
      const image = new Image();
      image.decoding = "async";
      image.onload = () => {
        const facing = direction as Direction;
        const sprite = makeTransparentIdleSprite(facing, image);
        sprites.set(facing, sprite);
        idleBootShadowFrames.set(facing, sprite.bootAnchors);
      };
      image.src = source;
    });

    const nWalkImages = new Array<HTMLImageElement>(
      N_WALK_FRAME_SOURCES.length,
    );
    let loadedNWalkFrameCount = 0;
    N_WALK_FRAME_SOURCES.forEach((source, index) => {
      const image = new Image();
      image.decoding = "async";
      image.onload = () => {
        nWalkImages[index] = image;
        loadedNWalkFrameCount += 1;
        if (loadedNWalkFrameCount === N_WALK_FRAME_SOURCES.length) {
          nWalkSprites = makeTransparentWalkSprites("N", nWalkImages);
          walkBootShadowFrames.N = nWalkSprites.map(sprite => sprite.bootAnchors);
        }
      };
      image.src = source;
    });

    const neWalkImages = new Array<HTMLImageElement>(
      NE_WALK_FRAME_SOURCES.length,
    );
    let loadedNeWalkFrameCount = 0;
    NE_WALK_FRAME_SOURCES.forEach((source, index) => {
      const image = new Image();
      image.decoding = "async";
      image.onload = () => {
        neWalkImages[index] = image;
        loadedNeWalkFrameCount += 1;
        if (loadedNeWalkFrameCount === NE_WALK_FRAME_SOURCES.length) {
          neWalkSprites = makeTransparentWalkSprites("NE", neWalkImages);
          walkBootShadowFrames.NE = neWalkSprites.map(sprite => sprite.bootAnchors);
        }
      };
      image.src = source;
    });

    const nwWalkImages = new Array<HTMLImageElement>(
      NW_WALK_FRAME_SOURCES.length,
    );
    let loadedNwWalkFrameCount = 0;
    NW_WALK_FRAME_SOURCES.forEach((source, index) => {
      const image = new Image();
      image.decoding = "async";
      image.onload = () => {
        nwWalkImages[index] = image;
        loadedNwWalkFrameCount += 1;
        if (loadedNwWalkFrameCount === NW_WALK_FRAME_SOURCES.length) {
          nwWalkSprites = makeTransparentWalkSprites("NW", nwWalkImages);
          walkBootShadowFrames.NW = nwWalkSprites.map(sprite => sprite.bootAnchors);
        }
      };
      image.src = source;
    });

    const eWalkImages = new Array<HTMLImageElement>(
      E_WALK_FRAME_SOURCES.length,
    );
    let loadedEWalkFrameCount = 0;
    E_WALK_FRAME_SOURCES.forEach((source, index) => {
      const image = new Image();
      image.decoding = "async";
      image.onload = () => {
        eWalkImages[index] = image;
        loadedEWalkFrameCount += 1;
        if (loadedEWalkFrameCount === E_WALK_FRAME_SOURCES.length) {
          eWalkSprites = makeTransparentWalkSprites("E", eWalkImages);
          walkBootShadowFrames.E = eWalkSprites.map(sprite => sprite.bootAnchors);
        }
      };
      image.src = source;
    });

    const sWalkImages = new Array<HTMLImageElement>(
      S_WALK_FRAME_SOURCES.length,
    );
    let loadedSWalkFrameCount = 0;
    S_WALK_FRAME_SOURCES.forEach((source, index) => {
      const image = new Image();
      image.decoding = "async";
      image.onload = () => {
        sWalkImages[index] = image;
        loadedSWalkFrameCount += 1;
        if (loadedSWalkFrameCount === S_WALK_FRAME_SOURCES.length) {
          sWalkSprites = makeTransparentWalkSprites("S", sWalkImages);
          walkBootShadowFrames.S = sWalkSprites.map(sprite => sprite.bootAnchors);
        }
      };
      image.src = source;
    });

    const seWalkImages = new Array<HTMLImageElement>(
      SE_WALK_FRAME_SOURCES.length,
    );
    let loadedSeWalkFrameCount = 0;
    SE_WALK_FRAME_SOURCES.forEach((source, index) => {
      const image = new Image();
      image.decoding = "async";
      image.onload = () => {
        seWalkImages[index] = image;
        loadedSeWalkFrameCount += 1;
        if (loadedSeWalkFrameCount === SE_WALK_FRAME_SOURCES.length) {
          seWalkSprites = makeTransparentWalkSprites("SE", seWalkImages);
          walkBootShadowFrames.SE = seWalkSprites.map(sprite => sprite.bootAnchors);
        }
      };
      image.src = source;
    });

    const swWalkImages = new Array<HTMLImageElement>(
      SW_WALK_FRAME_SOURCES.length,
    );
    let loadedSwWalkFrameCount = 0;
    SW_WALK_FRAME_SOURCES.forEach((source, index) => {
      const image = new Image();
      image.decoding = "async";
      image.onload = () => {
        swWalkImages[index] = image;
        loadedSwWalkFrameCount += 1;
        if (loadedSwWalkFrameCount === SW_WALK_FRAME_SOURCES.length) {
          swWalkSprites = makeTransparentWalkSprites("SW", swWalkImages);
          walkBootShadowFrames.SW = swWalkSprites.map(sprite => sprite.bootAnchors);
        }
      };
      image.src = source;
    });

    const wWalkImages = new Array<HTMLImageElement>(
      W_WALK_FRAME_SOURCES.length,
    );
    let loadedWWalkFrameCount = 0;
    W_WALK_FRAME_SOURCES.forEach((source, index) => {
      const image = new Image();
      image.decoding = "async";
      image.onload = () => {
        wWalkImages[index] = image;
        loadedWWalkFrameCount += 1;
        if (loadedWWalkFrameCount === W_WALK_FRAME_SOURCES.length) {
          wWalkSprites = makeTransparentWalkSprites("W", wWalkImages);
          walkBootShadowFrames.W = wWalkSprites.map(sprite => sprite.bootAnchors);
        }
      };
      image.src = source;
    });

    const resize = () => {
      const bounds = canvas.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      viewportWidth = Math.max(1, bounds.width);
      viewportHeight = Math.max(1, bounds.height);
      canvas.width = Math.round(viewportWidth * ratio);
      canvas.height = Math.round(viewportHeight * ratio);
      cursorCanvas.width = Math.round(viewportWidth * ratio);
      cursorCanvas.height = Math.round(viewportHeight * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      cursorContext.setTransform(ratio, 0, 0, ratio, 0, 0);
      getWorld3d(SCENE_DATA.sceneId)?.resize(viewportWidth, viewportHeight);

      const marginX = Math.min(16, viewportWidth / 2);
      const marginY = Math.min(16, viewportHeight / 2);
      if (!virtualCursorPositioned) {
        virtualCursor.x = clamp(
          viewportWidth / 2,
          marginX,
          viewportWidth - marginX,
        );
        virtualCursor.y = viewportHeight / 2;
        virtualCursorPositioned = true;
      } else {
        virtualCursor.x = clamp(
          virtualCursor.x,
          marginX,
          viewportWidth - marginX,
        );
        virtualCursor.y = clamp(
          virtualCursor.y,
          marginY,
          viewportHeight - marginY,
        );
      }
    };

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);
    resize();

    const isWorldInteractionBlockedByUi = () =>
      plantController.isOpen ||
      illustrationController.isOpen ||
      Boolean(quickAssignRef.current) ||
      storyInputLockedRef.current ||
      newPlayerTutorialOpenRef.current ||
      timePassInputLockedRef.current ||
      optionsOpenRef.current ||
      inventoryOpenRef.current ||
      inventoryItemInspectOpenRef.current ||
      dialoguePlaybackRef.current ||
      debugItemSpawnerOpenRef.current ||
      restartConfirmationOpenRef.current ||
      itemUseConfirmationOpenRef.current ||
      sceneConnectionConfirmationOpenRef.current ||
      campPowerConfirmationOpenRef.current ||
      chapter04SavePromptOpenRef.current ||
      powerPuzzleOpenRef.current ||
      frequencyPuzzleOpenRef.current ||
      weldingPuzzleOpenRef.current ||
      starCardsOpenRef.current ||
      starshipInteractionMenuOpenRef.current ||
      Boolean(survivalStateRef.current.gameOverReason);

    const canUseQuestSkipHotkey = () =>
      !plantController.isOpen &&
      !illustrationController.isOpen &&
      !timePassInputLockedRef.current &&
      !storyInputLockedRef.current &&
      !newPlayerTutorialOpenRef.current &&
      !storyFlowActiveRef.current &&
      !optionsOpenRef.current &&
      !inventoryOpenRef.current &&
      !inventoryItemInspectOpenRef.current &&
      !dialoguePlaybackRef.current &&
      !debugItemSpawnerOpenRef.current &&
      !restartConfirmationOpenRef.current &&
      !itemUseConfirmationOpenRef.current &&
      !sceneConnectionConfirmationOpenRef.current &&
      !campPowerConfirmationOpenRef.current &&
      !chapter04SavePromptOpenRef.current &&
      !powerPuzzleOpenRef.current &&
      !frequencyPuzzleOpenRef.current &&
      !weldingPuzzleOpenRef.current &&
      !starCardsOpenRef.current &&
      !starshipInteractionMenuOpenRef.current;

    const craftingReturnDialogueController = createStarshipCraftingReturnDialogueController({
      isPending: () => isStarshipCraftingReturnPending(storyProgressRef.current) &&
        !questRuntimeManagerRef.current?.hasDialogueCompleted(STARSHIP_CRAFTING_RETURN_DIALOGUE),
      isMenuOpen: () => starshipInteractionMenuOpenRef.current,
      isSceneAvailable: () => portableSaveHydratedRef.current && !document.hidden &&
        !isWorldInteractionBlockedByUi() && !storyFlowActiveRef.current &&
        !sceneTransitioningRef.current && !pendingChapterStartRef.current &&
        !saveDataBusyRef.current && blackScreenOpacityRef.current === 0 &&
        !dialogueManagerRef.current?.isPlaying(),
      playDialogue: () => dialogueManagerRef.current!.playRegistered(STARSHIP_CRAFTING_RETURN_DIALOGUE, {
        id: "story:" + STARSHIP_CRAFTING_RETURN_DIALOGUE,
        label: STARSHIP_CRAFTING_RETURN_DIALOGUE,
        type: "dialogue",
      }),
      setTimer: (callback, delayMs) => window.setTimeout(callback, delayMs),
      clearTimer: (timerId) => window.clearTimeout(timerId),
    });

    const questSkipKeyController = createQuestSkipKeyController({
      canTrigger: canUseQuestSkipHotkey,
      onStageNext: () => debugItemSpawnHandlerRef.current("Quest Stage Next"),
    });

    const onKeyDown = (event: KeyboardEvent) => {
      if (busCardOpenRef.current) {
        event.preventDefault();
        busCardFrameRef.current?.contentWindow?.focus();
        return;
      }
      if (navTerminalOpenRef.current) {
        event.preventDefault();
        navTerminalFrameRef.current?.contentWindow?.focus();
        return;
      }
      const key = event.key.toLowerCase();
      if (plantController.isOpen && !dialoguePlaybackRef.current) {
        event.preventDefault();
        if (["arrowleft", "arrowright", "arrowup", "arrowdown", "tab", "enter", " ", "escape"].includes(key)) activateDirectionalCursor();
        // Directional takeover also runs the shared owner listener; record the
        // actual device afterwards so keyboard input cannot acquire pad glyphs.
        activeInputMode = "keyboard-mouse";
        activateQuestPromptInputMode("keyboard-mouse");
        plantController.key(key, event.repeat);
        return;
      }
      const eventTarget = event.target;
      if (starshipInteractionMenuOpenRef.current) return;
      if (
        eventTarget instanceof HTMLInputElement ||
        eventTarget instanceof HTMLTextAreaElement ||
        eventTarget instanceof HTMLSelectElement ||
        (eventTarget instanceof HTMLElement && eventTarget.isContentEditable)
      ) {
        return;
      }
      activeInputMode = "keyboard-mouse";
      activateQuestPromptInputMode("keyboard-mouse");
      if (dialogueHistoryOpenRef.current) {
        event.preventDefault();
        if (
          !event.repeat &&
          (key === "escape" ||
            key === keyboardInteractionKey ||
            key === "enter" ||
            event.code === "Space")
        ) {
          closeDialogueHistory();
        } else if (key === "arrowup" || key === "pageup") {
          dialogueHistoryScrollRef.current?.scrollBy({
            top: -180,
            behavior: "smooth",
          });
        } else if (key === "arrowdown" || key === "pagedown") {
          dialogueHistoryScrollRef.current?.scrollBy({
            top: 180,
            behavior: "smooth",
          });
        }
        return;
      }
      // 對話選項視窗：↑↓／W S 移動、1～4 直接選、Enter／Space／E 確定（其他確認鍵走 advanceDialogue 也會確定）
      if (dialoguePlaybackRef.current && dialoguePlayer.isChoosing()) {
        const choiceDelta = key === "arrowup" || key === "w" ? -1 : key === "arrowdown" || key === "s" ? 1 : 0;
        if (choiceDelta) {
          event.preventDefault();
          dialoguePlayer.moveChoice(choiceDelta);
          return;
        }
        if (/^[1-4]$/.test(key)) {
          event.preventDefault();
          if (!event.repeat) dialoguePlayer.confirmChoice(Number(key) - 1);
          return;
        }
        if (["enter", " ", keyboardInteractionKey].includes(key)) {
          event.preventDefault();
          if (!event.repeat) dialoguePlayer.confirmChoice();
          return;
        }
      }
      if (plantController.isOpen && dialoguePlaybackRef.current) {
        event.preventDefault();
        if (!event.repeat && ["enter", " ", keyboardInteractionKey].includes(key)) advanceDialogue();
        return;
      }
      if (survivalStateRef.current.gameOverReason) {
        event.preventDefault();
        if (
          (event.code === "Enter" || event.code === "Space") &&
          !event.repeat
        ) {
          confirmGameOverAction();
        }
        return;
      }
      if (quickAssignRef.current) {
        event.preventDefault();
        if (!event.repeat) {
          if (key === "escape") updateQuickAssign(null);
          else if (key === "arrowleft") moveQuickAssign(-1, 0);
          else if (key === "arrowright") moveQuickAssign(1, 0);
          else if (key === "arrowup" || key === "arrowdown" || key === "tab") moveQuickAssign(0, 1);
          else if (key === "enter" || key === " ") confirmQuickAssign();
        }
        return;
      }
      if (inventoryItemInspectOpenRef.current) {
        event.preventDefault();
        if (
          !event.repeat &&
          (key === "escape" ||
            key === "enter" ||
            key === " " ||
            key === keyboardInteractionKey)
        ) {
          closeInventoryItemInspect();
        }
        return;
      }
      if (illustrationController.isOpen && !dialoguePlaybackRef.current) {
        event.preventDefault();
        if (!event.repeat && ["escape", "enter", " ", keyboardInteractionKey].includes(key)) {
          void illustrationController.close();
        }
        return;
      }
      if (
        timePassInputLockedRef.current &&
        !chapter04SavePromptOpenRef.current &&
        !optionsOpenRef.current
      ) {
        event.preventDefault();
        return;
      }
      if (chapter04SavePromptOpenRef.current) {
        event.preventDefault();
        if (
          (key === "arrowleft" || key === "arrowup" ||
            key === "arrowright" || key === "arrowdown") &&
          !event.repeat
        ) {
          playOneShotAudio("uiInput");
          setChapter04SavePromptChoiceValue(
            key === "arrowright" || key === "arrowdown" ? "autosave" : "manual",
          );
        } else if ((key === "enter" || key === " ") && !event.repeat) {
          activateChapter04SaveChoice();
        }
        return;
      }
      if (itemUseConfirmationOpenRef.current) {
        event.preventDefault();
        if (key === "escape" && !event.repeat) {
          playOneShotAudio("uiInput");
          closeItemUseConfirmation();
        } else if (
          (key === "arrowleft" ||
            key === "arrowup" ||
            key === "arrowright" ||
            key === "arrowdown") &&
          !event.repeat
        ) {
          playOneShotAudio("uiInput");
          setItemUseConfirmationChoiceValue(
            moveItemUseConfirmationChoice(
              itemUseConfirmationChoiceRef.current,
              key === "arrowright" || key === "arrowdown" ? 1 : -1,
            ),
          );
        } else if (
          (key === "enter" || key === " " || key === keyboardInteractionKey) &&
          !event.repeat
        ) {
          playOneShotAudio("uiInput");
          if (itemUseConfirmationChoiceRef.current === "confirm") {
            confirmItemUseAction();
          } else {
            closeItemUseConfirmation();
          }
        }
        return;
      }
      if (sceneConnectionConfirmationOpenRef.current) {
        event.preventDefault();
        if (key === "escape" && !event.repeat) {
          playOneShotAudio("uiInput");
          closeSceneConnectionConfirmation();
        } else if (
          (key === "arrowleft" ||
            key === "arrowup" ||
            key === "arrowright" ||
            key === "arrowdown") &&
          !event.repeat
        ) {
          playOneShotAudio("uiInput");
          setSceneConnectionConfirmationChoiceValue(
            key === "arrowright" || key === "arrowdown"
              ? "confirm"
              : "cancel",
          );
        } else if (
          (key === "enter" || key === " " || key === keyboardInteractionKey) &&
          !event.repeat
        ) {
          playOneShotAudio("uiInput");
          if (sceneConnectionConfirmationChoiceRef.current === "confirm") {
            confirmSceneConnectionTransfer();
          } else {
            closeSceneConnectionConfirmation();
          }
        }
        return;
      }
      if (campPowerConfirmationOpenRef.current) {
        event.preventDefault();
        if (questItemSubmissionCompletingRef.current) return;
        if (key === "escape" && !event.repeat) {
          playOneShotAudio("uiInput");
          closeCampPowerConfirmation();
        } else if (
          (key === "arrowleft" || key === "arrowright") &&
          !event.repeat
        ) {
          playOneShotAudio("uiInput");
          setCampPowerConfirmationChoiceValue(
            key === "arrowright" ? "confirm" : "cancel",
          );
        } else if (key === "enter" && !event.repeat) {
          playOneShotAudio("uiInput");
          if (campPowerConfirmationChoiceRef.current === "confirm") {
            confirmCampPowerRefill();
          } else {
            closeCampPowerConfirmation();
          }
        }
        return;
      }
      if (starCardsOpenRef.current) {
        if (
          eventTarget instanceof HTMLElement &&
          eventTarget.closest(".star-cards-dialog")
        ) {
          return;
        }
        event.preventDefault();
        // The StarCards capture handler owns Escape and its abandon confirmation.
        return;
      }
      if (powerPuzzleOpenRef.current) {
        if (
          eventTarget instanceof HTMLButtonElement &&
          (event.code === "Enter" || event.code === "Space")
        ) {
          return;
        }
        event.preventDefault();
        if (key === "escape" && !event.repeat) closePowerRoutingPuzzle();
        return;
      }
      if (event.code === "BracketRight" && canUseQuestSkipHotkey()) {
        event.preventDefault();
        if (!event.repeat) questSkipKeyController.begin();
        return;
      }
      if (
        event.code === "Backquote" &&
        !storyInputLockedRef.current &&
        !optionsOpenRef.current &&
        !inventoryOpenRef.current &&
        !dialoguePlaybackRef.current &&
        !restartConfirmationOpenRef.current
      ) {
        event.preventDefault();
        if (!event.repeat) {
          pressedKeys.clear();
          setActiveKeyboardKeys([]);
          debugItemSpawnerOpenRef.current = true;
          setDebugItemSpawnCommand("");
          setDebugItemSpawnerOpen(true);
        }
        return;
      }
      if (debugItemSpawnerOpenRef.current) {
        event.preventDefault();
        return;
      }
      if (optionsOpenRef.current) {
        event.preventDefault();
        if (key === "escape" && !event.repeat) {
          if (saveDataDialogRef.current) setSaveDataDialogValue(null);
          else if (restartConfirmationOpenRef.current) closeRestartConfirmation();
          else setOptionsPanelOpen(false);
        } else if ((key === "arrowup" || key === "arrowdown") && !event.repeat) {
          moveOptionsMenuSelection(key === "arrowdown" ? 1 : -1);
        } else if ((key === "arrowleft" || key === "arrowright") && !event.repeat) {
          adjustOptionsMenuSelection(key === "arrowright" ? 1 : -1);
        } else if ((key === "enter" || key === " ") && !event.repeat) {
          activateOptionsMenuSelection();
        }
        return;
      }
      if (newPlayerTutorialOpenRef.current && key !== "escape") {
        event.preventDefault();
        if (event.code === "Space" && !event.repeat) {
          advanceNewPlayerTutorial();
        } else if (
          newPlayerTutorialStepRef.current === "hotbar" &&
          (key === "arrowleft" || key === "arrowright") &&
          !event.repeat
        ) {
          selectHotbarSlot(key === "arrowright" ? 1 : -1);
        } else if (
          newPlayerTutorialStepRef.current === "minimap" &&
          key === "m" &&
          !event.repeat
        ) {
          setMinimapCollapsed((collapsed) => !collapsed);
        } else if (
          // 與手把 RB／LB 相同：任務步驟按 Q、生存步驟按 R 可實際收折／展開該介面
          newPlayerTutorialStepRef.current === "quest" &&
          key === "q" &&
          !event.repeat
        ) {
          toggleQuestPanel();
        } else if (
          newPlayerTutorialStepRef.current === "survival" &&
          key === "r" &&
          !event.repeat
        ) {
          toggleSurvivalPanel();
        }
        return;
      }
      if (
        key === "tab" &&
        !storyInputLockedRef.current &&
        !optionsOpenRef.current &&
        !dialoguePlaybackRef.current
      ) {
        event.preventDefault();
        if (!event.repeat) setInventoryPanelOpen(!inventoryOpenRef.current);
        return;
      }
      if (restartConfirmationOpenRef.current) {
        if (key === "escape") {
          event.preventDefault();
          closeRestartConfirmation();
        } else if (key === "arrowleft" || key === "arrowright") {
          event.preventDefault();
          setRestartConfirmationChoiceValue(
            key === "arrowright" ? "confirm" : "cancel",
          );
        } else if (key === "enter" && !event.repeat) {
          event.preventDefault();
          if (restartConfirmationChoiceRef.current === "confirm") {
            confirmRestartNewGame();
          } else {
            closeRestartConfirmation();
          }
        }
        return;
      }
      if (key === "escape") {
        event.preventDefault();
        if (newPlayerTutorialOpenRef.current) {
          if (!event.repeat) {
            pressedKeys.clear();
            setActiveKeyboardKeys([]);
            setOptionsPanelOpen(!optionsOpenRef.current);
          }
          return;
        }
        if (storyFlowActiveRef.current && !optionsOpenRef.current) {
          if (!event.repeat) beginStorySkipHold("keyboard");
          return;
        }
        if (!event.repeat) {
          pressedKeys.clear();
          setActiveKeyboardKeys([]);
          setOptionsPanelOpen(!optionsOpenRef.current);
        }
        return;
      }
      if (
        key === "m" &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        !storyInputLockedRef.current &&
        !optionsOpenRef.current &&
        !inventoryOpenRef.current &&
        !dialoguePlaybackRef.current
      ) {
        event.preventDefault();
        if (!event.repeat) setMinimapCollapsed((collapsed) => !collapsed);
        return;
      }
      if (
        (key === "q" || key === "r") &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        !storyInputLockedRef.current &&
        !optionsOpenRef.current &&
        !inventoryOpenRef.current &&
        !dialoguePlaybackRef.current
      ) {
        event.preventDefault();
        if (!event.repeat) {
          if (key === "q") toggleQuestPanel();
          else toggleSurvivalPanel();
        }
        return;
      }
      if (event.code === "Space" && dialoguePlaybackRef.current) {
        event.preventDefault();
        if (!event.repeat) advanceDialogue();
        return;
      }
      if (key === keyboardInteractionKey) {
        event.preventDefault();
        if (!event.repeat) {
          if (!advanceDialogue() && !storyInputLockedRef.current) {
            activateBestInteraction("keyboard");
          }
        }
        return;
      }
      if (
        /^[1-6]$/.test(key) &&
        !storyInputLockedRef.current &&
        !optionsOpenRef.current &&
        !inventoryOpenRef.current &&
        !dialoguePlaybackRef.current
      ) {
        event.preventDefault();
        if (!event.repeat) activateHotbarItem(Number(key) - 1);
        return;
      }
      if (!MOVEMENT_KEYS.has(key)) return;
      event.preventDefault();
      if (storyInputLockedRef.current) return;
      pressedKeys.add(key);
      setActiveKeyboardKeys(Array.from(pressedKeys));
    };

    const onKeyUp = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if (event.code === "BracketRight") {
        if (!questSkipKeyController.isHolding()) return;
        event.preventDefault();
        questSkipKeyController.release();
        return;
      }
      if (
        key === "escape" &&
        storySkipHoldRef.current?.source === "keyboard"
      ) {
        event.preventDefault();
        const revealed = storySkipHoldRef.current.revealed;
        cancelStorySkipHold();
        if (!revealed && storyFlowActiveRef.current) {
          setOptionsPanelOpen(true);
        }
        return;
      }
      if (!MOVEMENT_KEYS.has(key)) return;
      event.preventDefault();
      pressedKeys.delete(key);
      setActiveKeyboardKeys(Array.from(pressedKeys));
    };

    const onWindowBlur = () => {
      cursorOwnership.take("mouse");
      settleNaturalSurvival();
      questSkipKeyController.cancel();
      pressedKeys.clear();
      setActiveKeyboardKeys([]);
      deactivateGamepadCursor();
      setGamepadInputCursorHidden(false);
      virtualCursorVisible = false;
      stopFootsteps();
      audioEvents.stop("dialogueTyping", { reset: false });
      stopFrequencyFineTuningAudio(false);
    };

    const onVisibilityChange = () => {
      settleNaturalSurvival();
      lastTime = performance.now();
      if (document.hidden) {
        questSkipKeyController.cancel();
        stopFootsteps();
        bgmDirector.pause();
        audioEvents.stop("dialogueTyping", { reset: false });
        stopFrequencyFineTuningAudio(false);
        // 環境音、循環音效、延遲觸發的音效等一併暫停（回到前景從原位置繼續）
        audioEvents.setSuspended(true);
      } else {
        audioEvents.setSuspended(false);
        bgmPlayBlocked = false;
        requestBgmPlayback();
        requestDialogueTypingAudioPlayback(false);
      }
    };

    const onBgmControlEvent = (event: Event) => {
      const detail = (event as CustomEvent<{
        eventId?: string;
        state?: string;
        active?: boolean;
        durationSeconds?: number;
      }>).detail;
      const eventId = detail?.eventId?.trim();
      if (!eventId) return;
      if (detail.active === false) bgmDirector.clearEvent(eventId);
      else bgmDirector.triggerEvent(
        eventId,
        detail.state?.trim() || "triggered",
        detail.durationSeconds,
      );
    };

    const screenToWorld = (screenPoint: Point) => {
      const zoom = getSceneZoom(viewportWidth, viewportHeight);
      return {
        x: camera.x + (screenPoint.x - viewportWidth / 2) / zoom,
        y: camera.y + (screenPoint.y - viewportHeight / 2) / zoom,
      };
    };

    const showInteractionItemFeedback = (message: string) => {
      hotbarUseSequenceRef.current += 1;
      setHotbarFeedback({
        message,
        sequence: hotbarUseSequenceRef.current,
        slotIndex: -1,
      });
      if (hotbarFeedbackTimerRef.current !== null) {
        window.clearTimeout(hotbarFeedbackTimerRef.current);
      }
      hotbarFeedbackTimerRef.current = window.setTimeout(() => {
        setHotbarFeedback(null);
        hotbarFeedbackTimerRef.current = null;
      }, 1800);
    };

    debugItemSpawnHandlerRef.current = (command: string) => {
      settleNaturalSurvival();
      if (isDebugDeathCommand(command)) {
        const nextSurvival = prepareDebugNaturalDeathFinalMoment(
          survivalStateRef.current,
          "thirst",
        );
        survivalStateRef.current = nextSurvival;
        setSurvivalState(nextSurvival);
        saveSurvivalState(nextSurvival);
        showInteractionItemFeedback(
          "Debug：口渴死亡門檻剩最後 1 遊戲分鐘",
        );
        return true;
      }

      const questCommand = parseQuestDebugCommand(command);
      if (questCommand) {
        // Scenario fast-forward runs in an isolated debug state. It must never
        // overwrite the player's normal portable autosave.
        debugSaveIsolationRef.current = true;
        const manager = questRuntimeManagerRef.current;
        if (!manager) {
          showInteractionItemFeedback("Debug Scenario：任務系統尚未完成載入");
          return false;
        }

        const fixedProgress = questCommand.kind === "goto"
          ? createNewGameProgress()
          : null;
        const firstQuestDebugActivation = !questDebugItemAllGrantedRef.current;
        const debugItemAll = prepareQuestDebugItemAllInventory(
          fixedProgress?.inventory ?? playerInventoryRef.current,
          questDebugItemAllGrantedRef.current,
          fixedProgress !== null,
        );
        const sourceState = fixedProgress
          ? {
              questSave: undefined,
              inventory: debugItemAll.inventory,
              survival: fixedProgress.survival,
              story: fixedProgress.story,
              interactionUsage: fixedProgress.interactionUsage,
              campPowerCurrent: fixedProgress.campPower.current,
            }
          : {
              questSave: manager.exportSave(),
              inventory: debugItemAll.inventory,
              survival: survivalStateRef.current,
              story: storyProgressRef.current,
              interactionUsage: interactionUsageRef.current,
              campPowerCurrent: campPowerStateRef.current.current,
            };

        try {
          const plan = buildQuestDebugScenarioPlan(
            QUEST_DOCUMENT,
            questCommand,
            sourceState,
            {
              itemSurvivalEffects: QUEST_DEBUG_ITEM_SURVIVAL_EFFECTS,
              objectiveCompletionRules: QUEST_OBJECTIVE_COMPLETION_RULES,
            },
          );
          const validationIssues = validateQuestDebugConfiguration(
            QUEST_DOCUMENT,
            undefined,
            {
              itemIds: new Set(ITEM_DEFINITIONS.map((item) => item.id)),
              puzzleIds: new Set([PLANT_PUZZLE_ID, BUS_CARD_INTERACTION_ID, NAV_TERMINAL_INTERACTION_ID]),
              interactionIds: new Set(
                [...SCENE_REGISTRY.values()].flatMap((scene) =>
                  (scene.interactables ?? []).map((interactable) => interactable.id),
                ),
              ),
              teleportPointIds: new Set(
                [...SCENE_REGISTRY.values()].flatMap((scene) => [
                  ...(scene.teleportPoints ?? []).map((point) => point.id),
                  ...(scene.entryPoints ?? []).map((point) => point.id),
                ]),
              ),
            },
          );
          if (validationIssues.length > 0) {
            console.warn("[QuestDebugScenario] validation", validationIssues);
          }
          const completedQuestIds = new Set(plan.completedQuestIds);
          const blockingIssue = validationIssues.find((issue) =>
            issue.severity === "error" &&
            (
              completedQuestIds.has(issue.questId ?? "") ||
              (
                issue.questId === plan.targetQuestId &&
                (!issue.stageId || issue.stageId === plan.targetStageId)
              )
            )
          );
          if (blockingIssue) {
            showInteractionItemFeedback(
              `Debug Scenario 驗證失敗：${blockingIssue.message}`,
            );
            return false;
          }

          const scenarioDroppedWorldItems: DroppedWorldItem[] = [
            ...(fixedProgress?.droppedWorldItems ?? droppedWorldItemsRef.current),
          ];
          if (fixedProgress) droppedWorldItemSequenceRef.current = 0;
          for (const spawn of plan.worldSpawns) {
            const item = ITEM_BY_ID.get(spawn.itemId);
            if (!item) throw new Error(`生成設定引用了未知道具：${spawn.itemId}`);
            for (let index = 0; index < spawn.quantity; index += 1) {
              const placement = findDroppedWorldItemPlacement(
                player,
                currentFacing,
                sizeRef.current * 0.14,
                scenarioDroppedWorldItems.filter(
                  (worldItem) => worldItem.sceneId === SCENE_DATA.sceneId,
                ),
              );
              if (!placement) {
                throw new Error(`角色附近沒有足夠空間生成「${item.name}」`);
              }
              let worldItemId = "";
              do {
                droppedWorldItemSequenceRef.current += 1;
                worldItemId =
                  `debug-scenario:${SCENE_DATA.sceneId}:` +
                  `${droppedWorldItemSequenceRef.current}`;
              } while (
                scenarioDroppedWorldItems.some((worldItem) => worldItem.id === worldItemId)
              );
              scenarioDroppedWorldItems.push({
                id: worldItemId,
                sceneId: SCENE_DATA.sceneId,
                itemId: item.id,
                quantity: 1,
                position: placement.position,
                interactionPoint: placement.interactionPoint,
                pickRadius: 26,
                activationDistance: 48,
                createdFromInventory: false,
              });
            }
          }

          if (fixedProgress) {
            collectedWorldItemIdsRef.current = fixedProgress.collectedWorldItemIds;
            droppedWorldItemsRef.current = scenarioDroppedWorldItems;
            itemPointProgressRef.current = fixedProgress.itemPointProgress;
            hotbarAssignmentsRef.current = fixedProgress.hotbarAssignments;
            sceneEntryCollectedItemPointIdsRef.current.clear();
            worldItemSpawnMotionsRef.current.clear();
            worldItemLandingAudioPlayedRef.current.clear();
            activeHotbarSlotRef.current = 0;
            selectedInventoryIndexRef.current = DEFAULT_SELECTED_INVENTORY_INDEX;
            setCollectedWorldItemIds(fixedProgress.collectedWorldItemIds);
            setHotbarAssignments(fixedProgress.hotbarAssignments);
            setActiveHotbarSlot(0);
            setSelectedInventoryIndex(DEFAULT_SELECTED_INVENTORY_INDEX);
            setInventoryPage(0);
            setInventoryCategory("all");
            saveCollectedWorldItemIds(fixedProgress.collectedWorldItemIds);
            saveDroppedWorldItems(scenarioDroppedWorldItems);
            saveItemPointProgress(fixedProgress.itemPointProgress);
            saveHotbarAssignments(fixedProgress.hotbarAssignments);
          } else if (plan.worldSpawns.length > 0) {
            droppedWorldItemsRef.current = scenarioDroppedWorldItems;
            saveDroppedWorldItems(scenarioDroppedWorldItems);
          }

          const scenarioInventory = normalizeBackpackInventory(plan.inventory, equippedBackpackRef.current);
          playerInventoryRef.current = scenarioInventory;
          survivalStateRef.current = plan.survival;
          interactionUsageRef.current = plan.interactionUsage;
          storyProgressRef.current = plan.story;
          currentStoryChapterRef.current = plan.story.currentChapter;
          bgmDirector.setChapter(plan.story.currentChapter);
          // 倒數 UI 跟著跳轉後的劇情進度（Game Over 後跳回第二章開頭時收起）
          restoreChapter02Countdown();
          const baseCampPower = fixedProgress?.campPower ?? campPowerStateRef.current;
          const nextCampPower = activateCampPowerDailyConsumptionAfterQuest(
            {
              ...baseCampPower,
              current: Math.min(CAMP_POWER_CAPACITY, plan.campPowerCurrent),
            },
            plan.questSave.quests[CAMP_POWER_DAILY_CONSUMPTION_QUEST_ID]?.state ===
              "completed",
            plan.survival.gameMinutes,
          );

          setPlayerInventory(scenarioInventory);
          setSurvivalState(plan.survival);
          applyCampPowerState(nextCampPower);
          savePlayerInventory(scenarioInventory);
          saveSurvivalState(plan.survival);
          saveInteractionUsageState(plan.interactionUsage);
          saveStoryProgress(plan.story);

          questHudStageTransitionPresentationRef.current = null;
          for (const timer of questPresentationTimerRefs.current) {
            window.clearTimeout(timer);
          }
          questPresentationTimerRefs.current = [];
          questObjectiveActivationPresentationsRef.current.clear();
          for (const timer of questObjectiveTweenTimerRefs.current.values()) {
            window.clearTimeout(timer);
          }
          questObjectiveTweenTimerRefs.current.clear();
          for (const timer of questObjectiveUnlockTweenTimerRefs.current.values()) {
            window.clearTimeout(timer);
          }
          questObjectiveUnlockTweenTimerRefs.current.clear();
          for (const timerRef of [
            questHudEventTimerRef,
            questStageTransitionTimerRef,
            questStageEnteringTimerRef,
          ]) {
            if (timerRef.current !== null) window.clearTimeout(timerRef.current);
            timerRef.current = null;
          }
          setQuestHudEvent(null);
          setQuestObjectiveTweens({});
          setQuestObjectiveUnlockTweens({});
          setQuestStageEntering(false);
          setQuestStageEntryPending(false);

          manager.replaceSaveData(plan.questSave, false);
          manager.syncCurrentInventory(plan.inventory, false);
          const appliedQuestSave = manager.exportSave();
          bgmDirector.syncQuestSnapshot(appliedQuestSave.quests);
          // 跳到第二章紅色警戒（含之後）的 Stage 一併切到 Zero Hour（一般流程在警報黑畫面亮回時切換）；
          // 跳回警戒前則解除，回到原本的曲目
          bgmDirector.clearEvent(CHAPTER02_EMERGENCY_BGM_EVENT_ID);
          if (isChapter02ZeroHourActive(plan.story)) bgmDirector.triggerEvent(CHAPTER02_ZERO_HOUR_BGM_EVENT_ID);
          else bgmDirector.clearEvent(CHAPTER02_ZERO_HOUR_BGM_EVENT_ID);
          saveQuestSaveData(appliedQuestSave);
          applyDroppedWorldItems(droppedWorldItemsRef.current);
          requestStoryTriggerContactCheckRef.current();
          setActiveQuestHud(
            buildQuestHudView(
              plan.targetQuestId,
              plan.questSave.quests[plan.targetQuestId],
            ),
          );
          setCompletedQuestHistory(getCompletedQuestHistory());
          setQuestCollapsed(false);
          setQuestMobileMode("expanded");
          // 目標階段有開場事件時照常播放。先等別的劇情流程、Item All 帶出的背包升級視窗與新手提示
          // 都結束並維持 0.4 秒，否則開場會播不出來，或在視窗後面播掉
          let clearPolls = 0;
          const runStageStart = () => {
            if (questRuntimeManagerRef.current !== manager) return;
            const covered = chapterFlowManagerRef.current?.isActive() ||
              itemUseConfirmationOpenRef.current || newPlayerTutorialOpenRef.current;
            clearPolls = covered ? 0 : clearPolls + 1;
            if (clearPolls <= 4) window.setTimeout(runStageStart, 100);
            else manager.runPendingStageStart(plan.targetQuestId);
          };
          runStageStart();
          if (plan.teleportPointId) {
            const teleportPoint = SCENE_TELEPORT_POINTS.find(
              (point) => point.id === plan.teleportPointId,
            );
            if (teleportPoint && !playerTeleportHandlerRef.current(teleportPoint)) {
              pendingTeleportPointsRef.current.push(teleportPoint);
            }
          }
          questDebugItemAllGrantedRef.current = true;
          showInteractionItemFeedback(
            firstQuestDebugActivation
              ? `Debug Scenario：${plan.targetQuestName}／${plan.targetStageName} · Item All 已自動執行`
              : `Debug Scenario：${plan.targetQuestName}／${plan.targetStageName}`,
          );
          console.info("[QuestDebugScenario] applied", plan);
          return true;
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          showInteractionItemFeedback(`Debug Scenario：${message}`);
          return false;
        }
      }

      if (isQuestDebugCommand(command)) {
        showInteractionItemFeedback(
          "格式錯誤 · 請輸入：Quest Stage Next、Quest Next 或 Quest Goto 5 Stage 3",
        );
        return false;
      }

      const gameCommand = parseDebugGameCommand(command);
      if (gameCommand) {
        if (gameCommand.gameNumber === 1) {
          const interactable = [...SCENE_REGISTRY.values()]
            .flatMap((scene) => scene.interactables ?? [])
            .find((candidate) => candidate?.id === POWER_ROUTING_INTERACTION_ID);
          if (!interactable) {
            showInteractionItemFeedback("Debug：找不到電力分配小遊戲互動資料");
            return false;
          }
          openPowerRoutingPuzzle(interactable, "keyboard");
          return true;
        }
        if (gameCommand.gameNumber === 2) {
          openFrequencyCalibrationPuzzle();
          return true;
        }
        if (gameCommand.gameNumber === 3) {
          openWeldingPuzzle();
          return true;
        }
        if (gameCommand.gameNumber === 4) {
          openStarCardsGame();
          return true;
        }
        showInteractionItemFeedback("Debug：目前可用的小遊戲指令為 Game 1～4");
        return false;
      }

      if (isDebugGameCommand(command)) {
        showInteractionItemFeedback("格式錯誤 · 請輸入：Game 1、Game 2、Game 3 或 Game 4");
        return false;
      }

      const timeCommand = parseDebugTimeCommand(command);
      if (timeCommand) {
        const nextSurvival = setSurvivalTimeOfDay(
          survivalStateRef.current,
          timeCommand.minuteOfDay,
        );
        survivalStateRef.current = nextSurvival;
        setSurvivalState(nextSurvival);
        saveSurvivalState(nextSurvival);
        refreshInteractionUsageCycle();
        applyDroppedWorldItems(droppedWorldItemsRef.current);
        requestStoryTriggerContactCheckRef.current();
        showInteractionItemFeedback(
          `Debug：時間已切換至 ${timeCommand.label}`,
        );
        return true;
      }

      if (isDebugTimeCommand(command)) {
        showInteractionItemFeedback(
          "時間格式錯誤 · 請輸入：Time HHMM（例：Time 2000）",
        );
        return false;
      }

      const grantAllCommand = parseDebugGrantAllItemsCommand(command);
      if (grantAllCommand) {
        const nextInventory = grantAllInventoryItems(
          playerInventoryRef.current,
          grantAllCommand.quantity,
          equippedBackpackRef.current,
        );
        playerInventoryRef.current = nextInventory;
        setPlayerInventory(nextInventory);
        try {
          savePlayerInventory(nextInventory);
        } catch {
          // 儲存空間不可用時，仍保留本次遊玩階段的取得結果。
        }
        showInteractionItemFeedback(
          `Debug：已加入可持有道具；背包依裝備階級與唯一性規則處理`,
        );
        return true;
      }

      const parsed = parseDebugItemSpawnCommand(command);
      if (!parsed) {
        showInteractionItemFeedback(
          "格式錯誤 · 請輸入：Item All [數量] 或 道具ID 數量（1～999）",
        );
        return false;
      }

      const item = ITEM_BY_ID.get(parsed.itemId);
      if (!item) {
        showInteractionItemFeedback(`找不到道具 ID：${parsed.itemId}`);
        return false;
      }

      if (getItemDebugSpawnDelivery(item) === "inventory") {
        const previousCount = playerInventoryRef.current[item.id] ?? 0;
        const nextInventory = grantInventoryItem(
          playerInventoryRef.current,
          item.id,
          parsed.quantity,
          equippedBackpackRef.current,
        );
        playerInventoryRef.current = nextInventory;
        setPlayerInventory(nextInventory);
        try {
          savePlayerInventory(nextInventory);
        } catch {
          // 儲存空間不可用時，仍保留本次遊玩階段的生成結果。
        }
        showInteractionItemFeedback(
          (nextInventory[item.id] ?? 0) > previousCount
            ? `Debug：${item.name} ×${(nextInventory[item.id] ?? 0) - previousCount} 已放入背包`
            : `Debug：「${item.name}」已裝備或持有，未重複加入背包`,
        );
        return true;
      }

      const placement = findDroppedWorldItemPlacement(
        player,
        currentFacing,
        sizeRef.current * 0.14,
        droppedWorldItemsRef.current.filter(
          (worldItem) => worldItem.sceneId === SCENE_DATA.sceneId,
        ),
      );
      if (!placement) {
        showInteractionItemFeedback(
          `角色附近沒有足夠空間生成 ${item.name}`,
        );
        return false;
      }

      let worldItemId = "";
      do {
        droppedWorldItemSequenceRef.current += 1;
        worldItemId =
          `debug-spawn:${SCENE_DATA.sceneId}:` +
          `${droppedWorldItemSequenceRef.current}`;
      } while (
        droppedWorldItemsRef.current.some(
          (worldItem) => worldItem.id === worldItemId,
        )
      );

      const droppedWorldItem: DroppedWorldItem = {
        id: worldItemId,
        sceneId: SCENE_DATA.sceneId,
        itemId: item.id,
        quantity: parsed.quantity,
        position: placement.position,
        interactionPoint: placement.interactionPoint,
        pickRadius: 26,
        activationDistance: 48,
        createdFromInventory: false,
      };
      const spawnDirection = {
        x: placement.position.x - player.x,
        y: placement.position.y - player.y,
      };
      const spawnDistance = Math.max(
        1,
        Math.hypot(spawnDirection.x, spawnDirection.y),
      );
      const spawnLanding = {
        x: placement.position.x - (spawnDirection.x / spawnDistance) * 20,
        y: placement.position.y - (spawnDirection.y / spawnDistance) * 20,
      };
      const facingVector = getDirectionVector(currentFacing);
      const spawnStart = {
        x: player.x + facingVector.x * 8,
        y: player.y - getCharacterHeight() * 0.42,
      };
      worldItemSpawnMotionsRef.current.set(
        worldItemId,
        createWorldItemSpawnMotion(
          performance.now(),
          spawnStart,
          spawnLanding,
          placement.position,
        ),
      );
      worldItemLandingAudioPlayedRef.current.delete(worldItemId);
      const nextDroppedWorldItems = [
        ...droppedWorldItemsRef.current,
        droppedWorldItem,
      ];
      applyDroppedWorldItems(nextDroppedWorldItems);
      try {
        saveDroppedWorldItems(nextDroppedWorldItems);
      } catch {
        // 儲存空間不可用時，仍保留本次遊玩階段的生成結果。
      }
      showInteractionItemFeedback(
        `Debug：${item.name} ×${parsed.quantity} 已生成在角色旁`,
      );
      return true;
    };

    const grantInteractionItemRewards = (interactable: SceneInteractable) => {
      const configuredRewardCount = Array.isArray(interactable.itemRewards)
        ? interactable.itemRewards.length
        : interactable.itemReward
          ? 1
          : 0;
      if (configuredRewardCount === 0) return true;

      const rewards = normalizeInteractionItemRewards(
        interactable.itemRewards,
        interactable.itemReward,
        resolveItemId,
      );
      if (rewards.length !== configuredRewardCount) {
        showInteractionItemFeedback("互動獎勵設定不完整，未發放任何道具。");
        return false;
      }

      const resolvedRewards = rewards.flatMap((reward) => {
        const item = ITEM_BY_ID.get(reward.itemId);
        return item ? [{ reward, item }] : [];
      });
      if (resolvedRewards.length !== rewards.length) {
        showInteractionItemFeedback("互動獎勵包含未知道具，未發放任何道具。");
        return false;
      }

      const spawnOrigin = getInteractionTweenPoint(interactable);
      const plannedWorldItems: Array<{
        item: DroppedWorldItem;
        motion: WorldItemSpawnMotion;
      }> = [];
      const nearbyWorldItems = droppedWorldItemsRef.current.filter(
        (worldItem) => worldItem.sceneId === SCENE_DATA.sceneId,
      );

      for (const { reward, item } of resolvedRewards) {
        if (reward.delivery !== "world") continue;
        const placement = findSpawnedWorldItemPlacement(
          spawnOrigin,
          sizeRef.current * 0.14,
          [...nearbyWorldItems, ...plannedWorldItems.map((entry) => entry.item)],
        );
        if (!placement) {
          showInteractionItemFeedback(
            `「${item.name}」附近沒有足夠空間，未發放任何獎勵。`,
          );
          return false;
        }

        let rewardWorldItemId = "";
        do {
          droppedWorldItemSequenceRef.current += 1;
          rewardWorldItemId =
            `interaction-reward:${SCENE_DATA.sceneId}:` +
            `${interactable.id}:${droppedWorldItemSequenceRef.current}`;
        } while (
          droppedWorldItemsRef.current.some(
            (worldItem) => worldItem.id === rewardWorldItemId,
          ) ||
          plannedWorldItems.some((entry) => entry.item.id === rewardWorldItemId)
        );
        const droppedWorldItem: DroppedWorldItem = {
          id: rewardWorldItemId,
          sceneId: SCENE_DATA.sceneId,
          itemId: item.id,
          quantity: reward.quantity,
          position: placement.position,
          interactionPoint: placement.interactionPoint,
          pickRadius: 26,
          activationDistance: 48,
          createdFromInventory: false,
        };
        plannedWorldItems.push({
          item: droppedWorldItem,
          motion: createWorldItemSpawnMotion(
            performance.now(),
            spawnOrigin,
            placement.landing,
            placement.position,
          ),
        });
      }

      let nextInventory = playerInventoryRef.current;
      for (const { reward, item } of resolvedRewards) {
        if (reward.delivery !== "inventory") continue;
        nextInventory = grantInventoryItem(
          nextInventory,
          item.id,
          reward.quantity,
          equippedBackpackRef.current,
        );
      }
      if (nextInventory !== playerInventoryRef.current) {
        playerInventoryRef.current = nextInventory;
        setPlayerInventory(nextInventory);
        try {
          savePlayerInventory(nextInventory);
        } catch {
          // localStorage 不可用時仍保留本次記憶體狀態。
        }
        for (const { reward, item } of resolvedRewards) {
          if (reward.delivery === "inventory") {
            showPlayerItemGain(item.name, reward.quantity);
          }
        }
      }

      if (plannedWorldItems.length > 0) {
        for (const entry of plannedWorldItems) {
          worldItemSpawnMotionsRef.current.set(entry.item.id, entry.motion);
          worldItemLandingAudioPlayedRef.current.delete(entry.item.id);
        }
        const nextDroppedWorldItems = [
          ...droppedWorldItemsRef.current,
          ...plannedWorldItems.map((entry) => entry.item),
        ];
        applyDroppedWorldItems(nextDroppedWorldItems);
        try {
          saveDroppedWorldItems(nextDroppedWorldItems);
        } catch {
          // localStorage 不可用時仍保留本次記憶體狀態。
        }
      }

      showInteractionItemFeedback(
        `獲得 ${resolvedRewards
          .map(({ reward, item }) => `「${item.name}」×${reward.quantity}`)
          .join("、")}`,
      );
      return true;
    };

    const scheduleTimePassStep = (callback: () => void, delayMs: number) => {
      const timerId = window.setTimeout(() => {
        timePassTransitionTimersRef.current =
          timePassTransitionTimersRef.current.filter((current) => current !== timerId);
        callback();
      }, delayMs);
      timePassTransitionTimersRef.current.push(timerId);
    };

    const settleInteractionSurvival = (
      startGameMinutes: number,
      elapsedGameMinutes: number,
      effects: SurvivalEffects | undefined,
    ) => {
      settleNaturalSurvival();
      const previousSurvivalValues = { ...survivalStateRef.current.values };
      let nextSurvival = survivalStateRef.current;
      if (elapsedGameMinutes > 0) {
        nextSurvival = advanceSurvivalByGameMinutes(
          nextSurvival,
          elapsedGameMinutes,
        );
      }
      nextSurvival = applySurvivalEffects(nextSurvival, effects);
      survivalStateRef.current = nextSurvival;
      syncCampPowerToGameMinutes(nextSurvival.gameMinutes);
      setSurvivalState(nextSurvival);
      showPlayerSurvivalIncreases(
        previousSurvivalValues,
        nextSurvival.values,
      );
      saveSurvivalState(nextSurvival);
      requestStoryTriggerContactCheckRef.current();
      if (elapsedGameMinutes > 0) {
        showTimeElapsedNotice(startGameMinutes, elapsedGameMinutes);
      }
    };

    const runTimePassTransition = (
      startGameMinutes: number,
      elapsedGameMinutes: number,
      effects: SurvivalEffects | undefined,
      onComplete?: () => void,
    ) => {
      clearTimePassTransition();
      timePassInputLockedRef.current = true;
      pressedKeys.clear();
      setActiveKeyboardKeys([]);
      fadeBlackScreen(255, 500);

      const holdMs = getTimePassTransitionHoldMs(elapsedGameMinutes);
      let transitionFinished = false;
      const finishTimePassTransition = () => {
        if (transitionFinished) return;
        transitionFinished = true;
        clearTimePassTransition();
        timePassInputLockedRef.current = false;
        onComplete?.();
      };
      timePassTransitionWatchdogRef.current = window.setTimeout(() => {
        timePassTransitionWatchdogRef.current = null;
        cancelBlackScreenFade();
        setBlackScreenOpacity(0);
        finishTimePassTransition();
      }, 500 + holdMs + 500 + 250);

      scheduleTimePassStep(() => {
        try {
          settleInteractionSurvival(startGameMinutes, elapsedGameMinutes, effects);
        } catch (error) {
          console.error("Failed to settle time-passing interaction", error);
        } finally {
          scheduleTimePassStep(() => {
            fadeBlackScreen(0, 500, () => {
              finishTimePassTransition();
            });
          }, holdMs);
        }
      }, 500);
    };

    startStarshipSleepRef.current = (option) => {
      if (!starshipInteractionMenuOpenRef.current || timePassInputLockedRef.current) return;
      settleNaturalSurvival();
      const startGameMinutes = survivalStateRef.current.gameMinutes;
      const elapsedGameMinutes = getInteractionCompletionElapsedMinutes(
        startGameMinutes,
        option === "eight-hours"
          ? { timeMinutes: 8 * 60 }
          : { jumpToTimeMinutes: 6 * 60, jumpDayOffset: 1 },
      );
      closeStarshipInteractionMenu();
      const recovery = option === "eight-hours" ? 50 : 70;
      runTimePassTransition(startGameMinutes, elapsedGameMinutes, {
        stamina: recovery,
        spirit: recovery,
      });
    };

    completeStoryTriggerRef.current = (zone) => {
      const trigger = toStoryTriggerInteractable(zone);
      if (isInteractableLocked(trigger) || !grantInteractionItemRewards(trigger)) {
        return false;
      }

      const elapsedGameMinutes = getInteractionCompletionElapsedMinutes(
        survivalStateRef.current.gameMinutes,
        trigger.survivalEffects,
      );
      if (elapsedGameMinutes > 0 || trigger.survivalEffects) {
        const interactionStartGameMinutes = survivalStateRef.current.gameMinutes;
        if (elapsedGameMinutes >= 60) {
          runTimePassTransition(
            interactionStartGameMinutes,
            elapsedGameMinutes,
            trigger.survivalEffects,
          );
        } else {
          settleInteractionSurvival(
            interactionStartGameMinutes,
            elapsedGameMinutes,
            trigger.survivalEffects,
          );
        }
      }

      const usage = recordInteractionUse(
        refreshInteractionUsageCycle(),
        trigger.id,
        trigger.dailyInteractionLimit,
        trigger.interactionLimitMode,
      );
      if (usage !== interactionUsageRef.current) {
        interactionUsageRef.current = usage;
        saveInteractionUsageState(usage);
      }

      const manager = questRuntimeManagerRef.current;
      if (manager) {
        const clock = getGameClock(survivalStateRef.current.gameMinutes);
        for (const questId of zone.startQuestIds ?? []) {
          manager.requestQuestStart(
            questId,
            clock.day,
            clock.hour * 60 + clock.minute,
          );
        }
        saveQuestSaveData(manager.exportSave());
      }
      return true;
    };

    const completeInteraction = (
      interactable: SceneInteractable,
      source: PendingInteraction["source"],
      onCompletionDialogueComplete?: () => void,
    ) => {
      if (isInteractableRetired(interactable)) return false;
      // An accepted dialogue may advance a CurrentStageOnly gate before settlement.
      // Explicit retirement still cancels it, but disappearing artwork does not undo success.
      settleNaturalSurvival();
      if (isInteractableLocked(interactable)) {
        return openInteractionFailureDialogue(interactable, source);
      }

      if (interactable.type === "pickup" && interactable.itemId) {
        const pickupItem = ITEM_BY_ID.get(interactable.itemId);
        if (pickupItem?.backpackCapacityKg && grantInventoryItem(
          playerInventoryRef.current,
          pickupItem.id,
          1,
          equippedBackpackRef.current,
        ) === playerInventoryRef.current) {
          showInteractionItemFeedback(`「${pickupItem.name}」已裝備或持有，不能重複拾取。`);
          return false;
        }
      }

      // 有生成獎勵的互動必須先成功建立獎勵，才結算生存值與每日額度。
      // 找不到合法落點時，整次互動保持失敗，避免玩家白白被扣次數。
      if (
        interactable.type !== "pickup" &&
        !grantInteractionItemRewards(interactable)
      ) {
        return false;
      }
      const successfulInteractionAudioEvent =
        getSuccessfulInteractionAudioEvent(interactable.id);
      if (successfulInteractionAudioEvent) {
        void audioEvents
          .play(successfulInteractionAudioEvent, { restart: true })
          .catch(() => {
            // 音訊播放失敗不回滾已成功建立的互動獎勵。
          });
      }

      const elapsedGameMinutes = getInteractionCompletionElapsedMinutes(
        survivalStateRef.current.gameMinutes,
        interactable.survivalEffects,
      );
      let waitsForTimePassTransition = false;
      let deferredTimePassCompletion: (() => void) | null = null;
      if (elapsedGameMinutes > 0 || interactable.survivalEffects) {
        const interactionStartGameMinutes =
          survivalStateRef.current.gameMinutes;
        if (elapsedGameMinutes >= 60) {
          waitsForTimePassTransition = true;
          runTimePassTransition(
            interactionStartGameMinutes,
            elapsedGameMinutes,
            interactable.survivalEffects,
            () => deferredTimePassCompletion?.(),
          );
        } else {
          settleInteractionSurvival(
            interactionStartGameMinutes,
            elapsedGameMinutes,
            interactable.survivalEffects,
          );
        }
      }
      const usage = recordInteractionUse(
        refreshInteractionUsageCycle(),
        interactable.id,
        interactable.dailyInteractionLimit,
        interactable.interactionLimitMode,
      );
      if (usage !== interactionUsageRef.current) {
        interactionUsageRef.current = usage;
        saveInteractionUsageState(usage);
      }
      window.dispatchEvent(
        new CustomEvent("echoes:interaction", {
          detail: {
            action: interactable.type ?? interactable.action ?? "dialogue",
            id: interactable.id,
            label: interactable.label,
            source,
          },
        }),
      );
      void storyEventManagerRef.current?.emit("interactionCompleted", {
        interactionId: interactable.id,
      });

      if (
        interactable.type === "pickup" &&
        interactable.itemId &&
        interactable.worldItemId
      ) {
        const item = ITEM_BY_ID.get(interactable.itemId);
        if (
          item &&
          (interactable.worldItemKind !== "placed" ||
            !collectedWorldItemIdsRef.current.has(interactable.worldItemId))
        ) {
          const quantity = Math.max(
            1,
            Math.floor(interactable.quantity ?? 1),
          );
          const nextInventory = grantInventoryItem(
            playerInventoryRef.current,
            item.id,
            quantity,
            equippedBackpackRef.current,
          );
          playerInventoryRef.current = nextInventory;
          setPlayerInventory(nextInventory);

          if (
            interactable.worldItemKind === "itemPoint" &&
            interactable.itemPointId
          ) {
            const itemPoint = SCENE_ITEM_POINTS.find(
              (candidate) => candidate.id === interactable.itemPointId,
            );
            if (itemPoint) {
              const nextProgress = recordItemPointCollected(
                itemPoint,
                itemPointProgressRef.current,
                survivalStateRef.current.gameMinutes,
                sceneEntryCollectedItemPointIdsRef.current,
              );
              itemPointProgressRef.current = nextProgress;
              try {
                saveItemPointProgress(nextProgress);
              } catch {
                // 儲存空間不可用時，本次工作階段仍會移除 ItemPoint 道具。
              }
              applyDroppedWorldItems(droppedWorldItemsRef.current);
            }
          } else if (interactable.worldItemKind === "dropped") {
            worldItemSpawnMotionsRef.current.delete(interactable.worldItemId);
            worldItemLandingAudioPlayedRef.current.delete(
              interactable.worldItemId,
            );
            const nextDroppedWorldItems =
              droppedWorldItemsRef.current.filter(
                (worldItem) =>
                  worldItem.id !== interactable.worldItemId,
              );
            applyDroppedWorldItems(nextDroppedWorldItems);
            try {
              saveDroppedWorldItems(nextDroppedWorldItems);
            } catch {
              // 無法使用本機儲存時，本次工作階段仍會移除場上道具。
            }
          } else {
            const nextCollectedWorldItemIds = new Set(
              collectedWorldItemIdsRef.current,
            );
            nextCollectedWorldItemIds.add(interactable.worldItemId);
            collectedWorldItemIdsRef.current =
              nextCollectedWorldItemIds;
            setCollectedWorldItemIds(nextCollectedWorldItemIds);
            try {
              saveCollectedWorldItemIds(nextCollectedWorldItemIds);
            } catch {
              // 無法使用本機儲存時，本次工作階段仍會移除固定拾取物。
            }
          }

          try {
            savePlayerInventory(nextInventory);
          } catch {
            // 無法使用本機儲存時，本次遊戲工作階段仍保留真實數量。
          }
          const questManager = questRuntimeManagerRef.current;
          if (questManager) {
            questManager.handleEvent({
              type: "itemCollected",
              targetId: item.id,
              amount: quantity,
              eventId: `itemCollected:${interactable.worldItemId}`,
            });
            saveQuestSaveData(questManager.exportSave());
          }
          // 第二章任務 6：拾取迴路模組（OBJ_02 已由 itemCollected 打勾）0.5 秒後播 section-16，播完 1 秒 OBJ_01 失敗
          if (item.id === CHAPTER02_CIRCUIT_ITEM_ID) advanceChapter02Circuit(true);
          if (interactable.position) {
            worldItemPickupFlashesRef.current.push({
              item,
              position: { ...interactable.position },
              phase: getWorldItemIconPhase(interactable.worldItemId),
              startedAt: performance.now(),
            });
          }
          playOneShotAudio("worldItemPickedUp");
          showPlayerItemGain(item.name, quantity);

          hotbarUseSequenceRef.current += 1;
          setHotbarFeedback({
            message:
              `已拾取「${item.name}」×${quantity}` +
              ` · 目前持有 ${nextInventory[item.id]}`,
            sequence: hotbarUseSequenceRef.current,
            slotIndex: -1,
          });
          if (hotbarFeedbackTimerRef.current !== null) {
            window.clearTimeout(hotbarFeedbackTimerRef.current);
          }
          hotbarFeedbackTimerRef.current = window.setTimeout(() => {
            setHotbarFeedback(null);
            hotbarFeedbackTimerRef.current = null;
          }, 1800);
        }
        if (source === "pointer") {
          pointerInteractionTriggeredId = interactable.id;
        }
        return true;
      }

      if (source === "pointer") pointerInteractionTriggeredId = interactable.id;
      questGameEventSequenceRef.current += 1;
      const questManager = questRuntimeManagerRef.current;
      if (questManager) {
        questManager.handleEvent({
          type: "interactionSucceeded",
          targetId: interactable.id,
          eventId:
            `interactionSucceeded:${SCENE_DATA.sceneId}:${interactable.id}:` +
            `${Date.now()}:${questGameEventSequenceRef.current}`,
        });
        saveQuestSaveData(questManager.exportSave());
      }
      scheduleInteractionTeleport(interactable);
      const completionDialogue = selectInteractionDialogue(
        interactable,
        "completion",
      );
      const finishInteractionCompletionFlow = () => {
        const finish = () => {
          onCompletionDialogueComplete?.();
          void storyEventManagerRef.current?.emit("interactionSettled", {
            interactionId: interactable.id,
          });
        };
        if (completionDialogue) {
          openDialogue(
            interactable,
            finish,
            completionDialogue,
          );
        } else {
          finish();
        }
      };
      if (waitsForTimePassTransition) {
        // 一小時以上的完成效果會顯示阻擋黑幕；成功完成後的對話與
        // 後續回呼必須等到黑幕完全淡出，不能在黑幕下方提前播放。
        deferredTimePassCompletion = finishInteractionCompletionFlow;
      } else {
        finishInteractionCompletionFlow();
      }
      return true;
    };

    const publishPuzzleCompleted = (session: PowerPuzzleSession) => {
      questGameEventSequenceRef.current += 1;
      const questManager = questRuntimeManagerRef.current;
      if (!questManager) return;
      questManager.handleEvent({
        type: "puzzleCompleted",
        targetId: session.interactable.id,
        eventId:
          `puzzleCompleted:${SCENE_DATA.sceneId}:${session.interactable.id}:` +
          `${Date.now()}:${questGameEventSequenceRef.current}`,
      });
      saveQuestSaveData(questManager.exportSave());
    };

    completePowerPuzzleInteractionRef.current = () => {
      const session = powerPuzzleSessionRef.current;
      closePowerRoutingPuzzle();
      if (!session) return;
      completeInteraction(session.interactable, session.source);
    };

    completeFrequencyPuzzleInteractionRef.current = () => {
      const session = powerPuzzleSessionRef.current;
      if (session?.interactable.id !== FREQUENCY_CALIBRATION_INTERACTION_ID) return;
      completeInteraction(
        session.interactable,
        session.source,
        () => {
          publishPuzzleCompleted(session);
          scheduleRegisteredStoryDialogue(
            FREQUENCY_CALIBRATION_FOLLOWUP_DIALOGUE_ID,
            FREQUENCY_CALIBRATION_FOLLOWUP_DIALOGUE_DELAY_MS,
          );
        },
      );
    };

    completeWeldingPuzzleInteractionRef.current = () => {
      const session = powerPuzzleSessionRef.current;
      closePowerRoutingPuzzle();
      if (!session) return;
      completeInteraction(
        session.interactable,
        session.source,
        () => publishPuzzleCompleted(session),
      );
    };

    completeNavTerminalInteractionRef.current = () => {
      const session = powerPuzzleSessionRef.current;
      if (!navTerminalOpenRef.current || session?.interactable.id !== NAV_TERMINAL_INTERACTION_ID) return;
      closePowerRoutingPuzzle();
      if (completeInteraction(session.interactable, session.source)) {
        publishPuzzleCompleted(session);
        requestPortableAutosaveRef.current("nav-terminal-completed");
      }
    };

    completeBusCardInteractionRef.current = () => {
      const session = powerPuzzleSessionRef.current;
      if (!busCardOpenRef.current || session?.interactable.id !== BUS_CARD_INTERACTION_ID) return;
      closePowerRoutingPuzzle();
      if (completeInteraction(session.interactable, session.source)) {
        publishPuzzleCompleted(session);
        requestPortableAutosaveRef.current("bus-card-completed");
      }
    };

    completeStarCardsMatchRef.current = (result) => {
      const session = starCardsSessionRef.current;
      const manager = questRuntimeManagerRef.current;
      // 勝敗都要在回到船艙後播放對應劇情；只有 017 的正式對決會回傳對話 ID
      if (starCardsOpenRef.current) {
        starCardsPostMatchDialogueRef.current =
          getStarCardsPostMatchDialogueId(session?.interactable.id, result);
      }
      if (!starCardsOpenRef.current || !session || !manager ||
          session.interactable.id !== STAR_CARDS_INTERACTION_ID ||
          getStarCardsMatchWinner(result) === null) return;
      // 017 打完一整場（勝或敗）就完成這次互動與 OBJ_03；
      // Debug Game 4、預覽開局與中途退出都不會走到這裡，不消耗互動也不推進任務。
      starCardsSessionRef.current = null;
      if (completeInteraction(session.interactable, session.source) &&
          completeStarCardsQuestMatch(manager, session.interactable.id, result)) {
        saveQuestSaveData(manager.exportSave());
        requestPortableAutosaveRef.current("star-cards-match-completed");
      }
    };

    const openCampPowerRefillConfirmation = (
      interactable: SceneInteractable,
      source: PendingInteraction["source"],
    ) => {
      const ownedCrystalCount =
        playerInventoryRef.current[CAMP_POWER_REFILL_ITEM_ID] ?? 0;
      if (campPowerStateRef.current.current >= CAMP_POWER_CAPACITY) {
        showInteractionItemFeedback("營地電力已達 50/50，無法再灌入晶體。");
        return true;
      }
      if (!canRefillCampPower(campPowerStateRef.current, ownedCrystalCount)) {
        return openInteractionFailureDialogue(interactable, source);
      }

      campPowerConfirmationOpenRef.current = true;
      campPowerConfirmationGamepadModeRef.current = "dpad";
      campPowerConfirmationCursorRearmRequiredRef.current = false;
      setCampPowerConfirmationChoiceValue("cancel");
      setCampPowerConfirmationOpen(true);

      confirmCampPowerRefillRef.current = () => {
        const applyRefill = () => {
          const currentInventory = playerInventoryRef.current;
          const currentCrystalCount =
            currentInventory[CAMP_POWER_REFILL_ITEM_ID] ?? 0;
          if (
            !canRefillCampPower(
              campPowerStateRef.current,
              currentCrystalCount,
            )
          ) {
            closeCampPowerConfirmation();
            showInteractionItemFeedback(
              campPowerStateRef.current.current >= CAMP_POWER_CAPACITY
                ? "營地電力已達 50/50，無法再灌入晶體。"
                : "藍色晶體碎片數量不足。",
            );
            return;
          }

          const previousPower = campPowerStateRef.current.current;
          const nextInventory = removeInventoryItem(
            currentInventory,
            CAMP_POWER_REFILL_ITEM_ID,
            CAMP_POWER_REFILL_ITEM_QUANTITY,
          );
          const nextPower = refillCampPower(campPowerStateRef.current);
          playerInventoryRef.current = nextInventory;
          setPlayerInventory(nextInventory);
          applyCampPowerState(nextPower);
          try {
            savePlayerInventory(nextInventory);
          } catch {
            // 儲存空間不可用時，仍保留本次工作階段的消耗結果。
          }

          const actualGain = nextPower.current - previousPower;
          playOneShotAudio("campPowerCrystalInserted");
          showInteractionItemFeedback(
            `消耗「藍色晶體碎片」×${CAMP_POWER_REFILL_ITEM_QUANTITY} · ` +
              `營地電力 +${actualGain}（${nextPower.current}/${CAMP_POWER_CAPACITY}）`,
          );
          const questManager = questRuntimeManagerRef.current;
          if (questManager) {
            questGameEventSequenceRef.current += 1;
            questManager.handleEvent({
              type: "itemUsed",
              targetId: CAMP_POWER_REFILL_ITEM_ID,
              amount: CAMP_POWER_REFILL_ITEM_QUANTITY,
              eventId:
                `itemUsed:${CAMP_POWER_REFILL_ITEM_ID}:${Date.now()}:` +
                `${questGameEventSequenceRef.current}`,
            });
            saveQuestSaveData(questManager.exportSave());
          }
          completeInteraction(interactable, source);
        };

        closeCampPowerConfirmation();
        const dialogue = selectInteractionDialogue(interactable, "success");
        if (dialogue) openDialogue(interactable, applyRefill, dialogue);
        else applyRefill();
      };
      return true;
    };

    const getQuestItemSubmissionPrompt = (
      interactable: SceneInteractable,
      source: PendingInteraction["source"],
      requireOwnedItem: boolean,
    ): QuestItemSubmissionPrompt | null => {
      const questManager = questRuntimeManagerRef.current;
      if (!questManager) return null;
      const objectives = questManager.getActiveItemSubmissionObjectives(interactable.id);
      for (let index = 0; index < objectives.length; index += 1) {
        const entry = objectives[index];
        const requirement = entry.objective.itemRequirements?.[0];
        if (!requirement?.itemId || requirement.requiredAmount <= 0) continue;
        if (
          requireOwnedItem &&
          (playerInventoryRef.current[requirement.itemId] ?? 0) < requirement.requiredAmount
        ) continue;
        const item = ITEM_BY_ID.get(requirement.itemId);
        const requirements = questManager
          .getCurrentItemSubmissionObjectives(interactable.id)
          .filter(
            (candidate) =>
              candidate.questId === entry.questId && candidate.stageId === entry.stageId,
          )
          .flatMap((candidate): QuestItemSubmissionRequirement[] => {
            const candidateRequirement = candidate.objective.itemRequirements?.[0];
            if (
              !candidateRequirement?.itemId ||
              candidateRequirement.requiredAmount <= 0
            ) return [];
            const candidateItem = ITEM_BY_ID.get(candidateRequirement.itemId);
            return [{
              objectiveId: candidate.objective.id,
              itemId: candidateRequirement.itemId,
              itemName: candidateItem?.name ?? candidateRequirement.itemId,
              quantity: candidateRequirement.requiredAmount,
              completed: candidate.progress.completed,
            }];
          });
        return {
          interactable,
          source,
          questId: entry.questId,
          stageId: entry.stageId,
          objective: entry.objective,
          itemId: requirement.itemId,
          itemName: item?.name ?? requirement.itemId,
          quantity: requirement.requiredAmount,
          requirements,
        };
      }
      return null;
    };

    const showQuestItemSubmissionPrompt = (
      prompt: QuestItemSubmissionPrompt,
    ): void => {
      questItemSubmissionCompletingRef.current = false;
      setQuestItemSubmissionCompleting(false);
      setQuestItemSubmissionPrompt(prompt);
      campPowerConfirmationOpenRef.current = true;
      campPowerConfirmationGamepadModeRef.current = "dpad";
      campPowerConfirmationCursorRearmRequiredRef.current = false;
      setCampPowerConfirmationChoiceValue("cancel");
      setCampPowerConfirmationOpen(true);

      confirmCampPowerRefillRef.current = () => {
        if (questItemSubmissionCompletingRef.current) return;
        const questManager = questRuntimeManagerRef.current;
        const activeObjective = questManager
          ?.getActiveItemSubmissionObjectives(prompt.interactable.id)
          .find((entry) => entry.objective.id === prompt.objective.id);
        const currentInventory = playerInventoryRef.current;
        if (!questManager || !activeObjective) {
          closeCampPowerConfirmation();
          showInteractionItemFeedback("這項目標目前已無法投入。");
          return;
        }
        if ((currentInventory[prompt.itemId] ?? 0) < prompt.quantity) {
          setCampPowerConfirmationChoiceValue("cancel");
          showInteractionItemFeedback(`「${prompt.itemName}」數量不足。`);
          return;
        }

        const nextInventory = removeInventoryItem(
          currentInventory,
          prompt.itemId,
          prompt.quantity,
        );
        playerInventoryRef.current = nextInventory;
        setPlayerInventory(nextInventory);
        try {
          savePlayerInventory(nextInventory);
        } catch {
          // 儲存空間不可用時，仍保留本次工作階段的消耗結果。
        }

        questGameEventSequenceRef.current += 1;
        questManager.handleEvent({
          type: "itemSubmitted",
          targetId: prompt.interactable.id,
          itemId: prompt.itemId,
          amount: prompt.quantity,
          eventId:
            `itemSubmitted:${SCENE_DATA.sceneId}:${prompt.interactable.id}:` +
            `${prompt.itemId}:${Date.now()}:${questGameEventSequenceRef.current}`,
        });
        saveQuestSaveData(questManager.exportSave());
        showInteractionItemFeedback(`已投入「${prompt.itemName}」×${prompt.quantity}`);

        const refreshedRequirements = prompt.requirements.map((entry) => ({
          ...entry,
          completed: questManager.getObjectiveProgress(
            prompt.questId,
            entry.objectiveId,
          ).completed,
        }));
        const remaining = questManager
          .getActiveItemSubmissionObjectives(prompt.interactable.id)
          .filter(
            (entry) =>
              entry.questId === prompt.questId && entry.stageId === prompt.stageId,
          );
        if (remaining.length === 0) {
          setQuestItemSubmissionPrompt({
            ...prompt,
            requirements: refreshedRequirements,
          });
          questItemSubmissionCompletingRef.current = true;
          setQuestItemSubmissionCompleting(true);
          questItemSubmissionCompletionTimerRef.current = window.setTimeout(() => {
            questItemSubmissionCompletionTimerRef.current = null;
            questItemSubmissionCompletingRef.current = false;
            closeCampPowerConfirmation(true);
            completeInteraction(prompt.interactable, prompt.source);
          }, QUEST_ITEM_SUBMISSION_COMPLETION_PREVIEW_MS);
          return;
        }

        const nextEntry =
          remaining.find((entry) => {
            const requirement = entry.objective.itemRequirements?.[0];
            return Boolean(
              requirement?.itemId &&
              (nextInventory[requirement.itemId] ?? 0) >= requirement.requiredAmount,
            );
          }) ?? remaining[0];
        const nextRequirement = nextEntry.objective.itemRequirements?.[0];
        if (!nextRequirement?.itemId || nextRequirement.requiredAmount <= 0) {
          closeCampPowerConfirmation();
          return;
        }
        const nextItem = ITEM_BY_ID.get(nextRequirement.itemId);
        showQuestItemSubmissionPrompt({
          ...prompt,
          objective: nextEntry.objective,
          itemId: nextRequirement.itemId,
          itemName: nextItem?.name ?? nextRequirement.itemId,
          quantity: nextRequirement.requiredAmount,
          requirements: refreshedRequirements,
        });
      };
    };

    const openQuestItemSubmissionConfirmation = (
      interactable: SceneInteractable,
      source: PendingInteraction["source"],
    ) => {
      const questManager = questRuntimeManagerRef.current;
      const objectives = questManager?.getActiveItemSubmissionObjectives(interactable.id) ?? [];
      if (objectives.length === 0) return false;
      const prompt = getQuestItemSubmissionPrompt(interactable, source, true);
      if (!prompt) {
        openInteractionFailureDialogue(interactable, source);
        return true;
      }

      const openSubmissionPrompt = () => {
        showQuestItemSubmissionPrompt(prompt);
      };
      const successDialogue = selectInteractionDialogue(interactable, "success");
      if (successDialogue) {
        openDialogue(interactable, openSubmissionPrompt, successDialogue);
      } else {
        openSubmissionPrompt();
      }
      return true;
    };

    const triggerInteraction = (
      interactable: SceneInteractable,
      source: PendingInteraction["source"],
    ) => {
      if (isInteractableRetired(interactable)) return false;
      if (!isNpcPresent(interactable)) return false;
      settleNaturalSurvival();
      if (source === "pointer") pointerGestureConsumed = true;
      hideHotbarSelectionHint();
      if (isInteractableLocked(interactable)) {
        return openInteractionFailureDialogue(interactable, source);
      }
      if (!isInteractableConditionActive(interactable)) return false;
      if (getInteractionUseRequirementFailure(interactable)) {
        return openInteractionFailureDialogue(interactable, source);
      }
      if (hasInteractionRequirementFailures(interactable)) {
        return openInteractionFailureDialogue(interactable, source, "survival");
      }
      const exit = (SCENE_DATA.connections ?? []).find(c => `exit:${c.id}` === interactable.id);
      if (exit) {
        const script = selectInteractionDialogue(interactable, "success");
        if (script?.lines?.some(line => line.text.trim())) {
          openDialogue(interactable, () => openSceneConnectionConfirmation(exit), script);
        } else {
          openSceneConnectionConfirmation(exit);
        }
        return true;
      }
      if (openQuestItemSubmissionConfirmation(interactable, source)) return true;
      if (interactable.id === STAR_CARDS_REPLAY_INTERACTION_ID) {
        // 重玩：對話選項選「好啊」（continue）才開打；選「先不用」（cancel）只播回應台詞
        const startReplay = () => openStarCardsGame({ interactable, source });
        const dialogue = selectInteractionDialogue(interactable, "success");
        if (dialogue) openDialogue(interactable, startReplay, dialogue);
        else startReplay();
        if (source === "pointer") pointerInteractionTriggeredId = interactable.id;
        return true;
      }
      const starCardsPlan = interactable.id === STAR_CARDS_INTERACTION_ID
        ? getStarCardsInteractionPlan(
            questRuntimeManagerRef.current?.isObjectiveInProgress(STAR_CARDS_QUEST_ID, STAR_CARDS_OBJECTIVE_ID) ?? false,
            storyProgressRef.current.storyFlags,
          )
        : null;
      // 過了 OBJ_03 任務階段（plan＝dialogue-only）不開打，往下走一般互動，播 017 自己的對話
      if (starCardsPlan && starCardsPlan !== "dialogue-only") {
        const startMatch = () => openStarCardsGame({ interactable, source });
        if (starCardsPlan === "intro-then-match" && dialogueManager.get(STAR_CARDS_INTRO_DIALOGUE_ID)) {
          // 開場劇情只播一次：播完才記錄，對話被中斷就下次再播
          void dialogueManager.playRegistered(STAR_CARDS_INTRO_DIALOGUE_ID, interactable, () => {
            try { setStoryFlag(STAR_CARDS_INTRO_PLAYED_FLAG, true); }
            catch { /* setStoryFlag 仍會保留記憶體中的旗標 */ }
            requestPortableAutosaveRef.current("star-cards-intro-played");
            startMatch();
          });
        } else if (interactable.storyDialogueId && dialogueManager.get(interactable.storyDialogueId)) {
          // MapEditor 有指定劇情對話 ID 時沿用它，否則播 017 自己的對話
          void dialogueManager.playRegistered(interactable.storyDialogueId, interactable, startMatch);
        } else {
          const dialogue = selectInteractionDialogue(interactable, "success");
          if (dialogue) openDialogue(interactable, startMatch, dialogue);
          else startMatch();
        }
        if (source === "pointer") pointerInteractionTriggeredId = interactable.id;
        return true;
      }
      if (interactable.id === NAV_TERMINAL_INTERACTION_ID) {
        // 先播成功互動對話，播完才開啟航線監測終端；完成小遊戲才算互動成功
        const startNavTerminal = () => openNavTerminalMinigame(interactable, source);
        const successDialogue = selectInteractionDialogue(interactable, "success");
        if (successDialogue) {
          openDialogue(interactable, startNavTerminal, successDialogue);
        } else {
          startNavTerminal();
        }
        if (source === "pointer") pointerInteractionTriggeredId = interactable.id;
        return true;
      }
      if (interactable.id === BUS_CARD_INTERACTION_ID) {
        const startBusCardPuzzle = () => openBusCardPuzzle(interactable, source);
        const successDialogue = selectInteractionDialogue(interactable, "success");
        if (successDialogue) {
          openDialogue(interactable, startBusCardPuzzle, successDialogue);
        } else {
          startBusCardPuzzle();
        }
        if (source === "pointer") pointerInteractionTriggeredId = interactable.id;
        return true;
      }
      if (interactable.id === CAMP_POWER_RESONATOR_INTERACTION_ID) {
        return openCampPowerRefillConfirmation(interactable, source);
      }
      if (interactable.id === POWER_ROUTING_INTERACTION_ID) {
        openPowerRoutingPuzzle(interactable, source);
        if (source === "pointer") {
          pointerInteractionTriggeredId = interactable.id;
        }
        return true;
      }
      if (interactable.id === FREQUENCY_CALIBRATION_INTERACTION_ID) {
        const startFrequencyCalibrationPuzzle = () => {
          openFrequencyCalibrationPuzzle(interactable, source);
        };
        const availableDialogue = selectInteractionDialogue(interactable, "success");
        if (availableDialogue) {
          openDialogue(
            interactable,
            startFrequencyCalibrationPuzzle,
            availableDialogue,
          );
        } else {
          startFrequencyCalibrationPuzzle();
        }
        if (source === "pointer") {
          pointerInteractionTriggeredId = interactable.id;
        }
        return true;
      }
      if (interactable.id === WELDING_ROUTE_INTERACTION_ID) {
        const startWeldingPuzzle = () => {
          openWeldingPuzzle(interactable, source);
        };
        const successDialogue = selectInteractionDialogue(interactable, "success");
        if (successDialogue) {
          openDialogue(interactable, startWeldingPuzzle, successDialogue);
        } else {
          startWeldingPuzzle();
        }
        if (source === "pointer") {
          pointerInteractionTriggeredId = interactable.id;
        }
        return true;
      }

      const acceptedInteractionAudioEvent = getAcceptedInteractionAudioEvent(interactable.id);
      if (acceptedInteractionAudioEvent) {
        void audioEvents.play(acceptedInteractionAudioEvent, { restart: true }).catch(() => {
          // 音效失敗不阻擋成功對話；結算階段不再播放此事件。
        });
      }

      const completeTriggeredInteraction = () => completeInteraction(
        interactable,
        source,
        STARSHIP_INTERACTION_MENU_INTERACTION_IDS.has(interactable.id)
          ? () => openStarshipInteractionMenu(interactable.id)
          : undefined,
      );

      if (interactable.storyDialogueId) {
        const storyDialogue = dialogueManager.get(interactable.storyDialogueId);
        if (storyDialogue) {
          if (presentInteractionIllustration(interactable,
            () => dialogueManager.playRegistered(interactable.storyDialogueId!, interactable),
            completeTriggeredInteraction)) return true;
          void dialogueManager.playRegistered(
            interactable.storyDialogueId,
            interactable,
            completeTriggeredInteraction,
          );
          if (source === "pointer") {
            pointerInteractionTriggeredId = interactable.id;
          }
          return true;
        }
        console.warn(
          `找不到互動區 ${interactable.id} 指定的劇情對話：${interactable.storyDialogueId}`,
        );
      }

      const hasDialogueSequence = shouldCompleteAfterDialogue(interactable);
      if (hasDialogueSequence) {
        openDialogue(interactable, completeTriggeredInteraction);
        if (source === "pointer") pointerInteractionTriggeredId = interactable.id;
        return true;
      }

      if (presentInteractionIllustration(interactable, null, completeTriggeredInteraction)) return true;
      return completeTriggeredInteraction();
    };

    // ---- 3D 版：走路、碰撞、尋路由 3D 場景處理；這裡交給它輸入，拿回角色在地圖座標上的位置 ----
    let world3dPlayer: (Point & { facing: Direction }) | null = null;
    let world3dStepped = false;
    const advanceDialogueZoom = createDialogueCameraZoom();
    const getDialogueZoomTarget = createDialogueCameraTarget();
    let world3dReachable = false;
    let pendingWorld3dAction: { interactable: SceneInteractable; source: PendingInteraction["source"] } | null = null;
    const chapter03OpeningPosture = createChapter03OpeningPosture();
    /** 角色站在劇情觸發區或出口裡；3D 版由場景判斷，上下層才不會混在一起 */
    const isPlayerStandingIn = (recordId: string, polygon: Point[]) => {
      const world = getWorld3d(SCENE_DATA.sceneId);
      return world ? world.standingIn(recordId) : pointInPolygon(player, polygon);
    };
    const moveInWorld3d = (world: World3d, deltaTime: number, input: World3dInput) => {
      // 傳送、讀檔、換場景由遊戲決定位置：3D 角色跟著換過去
      if (!world3dPlayer || Math.hypot(player.x - world3dPlayer.x, player.y - world3dPlayer.y) > 0.5) {
        world.place(player, currentFacing);
      } else if (currentFacing !== world3dPlayer.facing) world.face(currentFacing);
      if (input.blocked || Math.hypot(input.x, input.y) > 0) pendingWorld3dAction = null;
      world.hold(heldPointerScreen && !pointerGestureConsumed && !input.blocked ? heldPointerScreen : null);
      // 走到定位、轉向物件後才互動
      world.onArrive = (recordIds) => {
        const pending = pendingWorld3dAction;
        if (!pending || !recordIds.includes(pending.interactable.id)) return;
        pendingWorld3dAction = null;
        triggerInteraction(pending.interactable, pending.source);
      };
      audioEvents.warmRandomSources("footstepSingle");
      const moved = world.step(deltaTime, {
        ...input,
        // 第三章開場：受傷半躺，指定台詞開始時起身
        posture: chapter03OpeningPosture({
          active: chapterFlowManagerRef.current?.getActiveFlowId() === CHAPTER_3_START_FLOW.id,
          skipping: storySkipBlackoutGuardRef.current,
          playback: dialoguePlaybackRef.current,
        }),
      });
      if (moved.steps > 0) void audioEvents.playRandomSource("footstepSingle").catch(() => {});
      world3dStepped = true;
      player.x = moved.x;
      player.y = moved.y;
      currentFacing = moved.facing as Direction;
      world3dPlayer = { x: moved.x, y: moved.y, facing: currentFacing };
      followNpcsIn3d(sceneInteractablesRef.current, world);
      const pending = pendingWorld3dAction;
      if (pending?.interactable.type === "pickup") {
        if (isTouchingInteractable(player, sizeRef.current * 0.14, pending.interactable)) {
          pendingWorld3dAction = null;
          world.halt();
          triggerInteraction(pending.interactable, pending.source);
        } else if (!world.walking) pendingWorld3dAction = null;
      } else if (pending && !world.going) pendingWorld3dAction = null;
      return moved.metres;
    };

    const findPathFromLimitedCandidates = (
      requestedCandidates: Point[],
      maximumFullSearches = 3,
    ) => {
      const radius = sizeRef.current * 0.14;
      const seen = new Set<string>();
      const candidates = requestedCandidates.filter((candidate) => {
        const key = `${Math.round(candidate.x * 10)},${Math.round(candidate.y * 10)}`;
        if (seen.has(key) || !isWalkable(candidate, radius)) return false;
        seen.add(key);
        return true;
      });

      for (const candidate of candidates.slice(0, 8)) {
        if (hasWalkableLine(player, candidate, radius)) return [candidate];
      }

      for (const candidate of candidates.slice(0, maximumFullSearches)) {
        const path = findPath(player, candidate, radius);
        if (path) return path;
      }
      return null;
    };

    const findReachablePickupApproach = (
      interactable: SceneInteractable,
      attempt = 0,
    ) => {
      const target = getInteractableCenter(interactable);
      const radius = sizeRef.current * 0.14;
      const contactDistance = Math.max(
        8,
        radius + (interactable.pickRadius ?? 32) - 4,
      );
      const baseAngle =
        Math.atan2(player.y - target.y, player.x - target.x) +
        attempt * (Math.PI / 6);
      const candidates: Point[] = [];
      const angleIndices = [
        0, 3, 6, 9, 12, 15, 18, 21,
        1, 2, 4, 5, 7, 8, 10, 11,
        13, 14, 16, 17, 19, 20, 22, 23,
      ];

      for (const ringScale of [0.92, 0.72]) {
        for (const angleIndex of angleIndices) {
          const angle = baseAngle + (angleIndex / 24) * Math.PI * 2;
          candidates.push({
            x: target.x + Math.cos(angle) * contactDistance * ringScale,
            y: target.y + Math.sin(angle) * contactDistance * ringScale,
          });
        }
      }

      const minimumPlayerDistance = attempt > 0 ? 8 : 0;
      const viableCandidates = candidates.filter(
        (candidate) =>
          Math.hypot(candidate.x - player.x, candidate.y - player.y) >
          minimumPlayerDistance,
      );
      const path = findPathFromLimitedCandidates(viableCandidates, 8);
      if (!path) return null;
      return {
        path,
        destination: path[path.length - 1],
      };
    };

    const findReachableInteractionPath = (target: Point) => {
      const candidates: Point[] = [target];
      for (const ring of [18, 30, 44, 60, 78]) {
        for (let index = 0; index < 16; index += 1) {
          const angle = (index / 16) * Math.PI * 2;
          candidates.push({
            x: target.x + Math.cos(angle) * ring,
            y: target.y + Math.sin(angle) * ring,
          });
        }
      }
      return findPathFromLimitedCandidates(candidates, 4);
    };

    const assignWorldAction = (
      requestedDestination: Point,
      source: PendingInteraction["source"],
      showTouchEffect = true,
      forcedInteractable?: SceneInteractable,
      playAcceptedInteractionSound = false,
      allowInteractableSelection = true,
    ) => {
      if (
        blackScreenOpacityRef.current > 0 ||
        // 劇情鎖住操作時（例如兩段對話之間的空檔），點到物件不能插播它的對話
        storyInputLockedRef.current ||
        powerPuzzleOpenRef.current ||
        starCardsOpenRef.current
      ) return;

      const selectedInteractable = allowInteractableSelection
        ? forcedInteractable ??
          findInteractableAt(
            requestedDestination,
            sceneInteractablesRef.current,
            collectedWorldItemIdsRef.current,
            isInteractableConditionActive,
            isPointOnBoundNpcBody,
          )
        : null;
      const interactable =
        selectedInteractable && isInteractableConditionActive(selectedInteractable)
          ? selectedInteractable
          : null;
      if (
        source === "pointer" &&
        interactable &&
        pointerInteractionTriggeredId === interactable.id
      ) {
        return;
      }
      if (interactable && isInteractableLocked(interactable)) {
        autoPath = [];
        autoDestination = null;
        pendingInteraction = null;
        openInteractionFailureDialogue(interactable, source);
        return;
      }
      if (interactable && getInteractionUseRequirementFailure(interactable)) {
        autoPath = [];
        autoDestination = null;
        pendingInteraction = null;
        openInteractionFailureDialogue(interactable, source);
        return;
      }
      if (interactable && hasInteractionRequirementFailures(interactable)) {
        autoPath = [];
        autoDestination = null;
        pendingInteraction = null;
        openInteractionFailureDialogue(interactable, source, "survival");
        return;
      }
      if (
        interactable?.type === "pickup" &&
        isTouchingInteractable(
          player,
          sizeRef.current * 0.14,
          interactable,
        )
      ) {
        autoPath = [];
        autoDestination = null;
        pendingInteraction = null;
        movementGuideSuppressedForPendingInteraction = false;
        lockedAutoMovementGuideId = null;
        bypassedAutoMovementGuideId = null;
        if (playAcceptedInteractionSound) {
          playOneShotAudio("interactionAccepted");
        }
        if (showTouchEffect) {
          touchEffect = {
            point: getInteractionTweenPoint(interactable),
            reachable: true,
            startedAt: performance.now(),
          };
        }
        triggerInteraction(interactable, source);
        return;
      }
      const world3d = getWorld3d(SCENE_DATA.sceneId);
      if (world3d) {
        // 正在做互動動作：這次點擊不算
        if (world3d.busy) return;
        const isPickup = interactable?.type === "pickup";
        const zoom = getSceneZoom(viewportWidth, viewportHeight);
        const screen = heldPointerScreen ?? {
          x: viewportWidth / 2 + (requestedDestination.x - camera.x) * zoom,
          y: viewportHeight / 2 + (requestedDestination.y - camera.y) * zoom,
        };
        const reachable = interactable && !isPickup && !heldPointerScreen
          ? world3d.approach(interactable.id)
          : world3d.press(screen, !interactable ? undefined
            : isPickup ? { spot: getInteractableCenter(interactable) } : { id: interactable.id });
        // 走不到定位但人已經在旁邊：直接互動，不讓流程卡住
        const direct = !reachable && interactable && !isPickup &&
          isTouchingInteractable(player, sizeRef.current * 0.14, interactable);
        world3dReachable = reachable || Boolean(direct);
        pendingWorld3dAction = interactable && reachable ? { interactable, source } : null;
        if (interactable && world3dReachable && playAcceptedInteractionSound) playOneShotAudio("interactionAccepted");
        if (showTouchEffect) {
          touchEffect = {
            point: interactable ? getInteractionTweenPoint(interactable) : requestedDestination,
            reachable: world3dReachable,
            startedAt: performance.now(),
          };
        }
        if (direct) triggerInteraction(interactable, source);
        return;
      }
      const interactionPoint = interactable
        ? findNearestInteractionPoint(interactable, player)
        : undefined;
      const pickupApproach = interactable?.type === "pickup"
        ? findReachablePickupApproach(interactable)
        : null;
      const destination =
        pickupApproach?.destination ?? interactionPoint ?? requestedDestination;
      const path = interactable?.type === "pickup"
        ? pickupApproach?.path ?? null
        : interactable
          ? interactionPoint
            ? findReachableInteractionPath(destination)
            : findPath(player, requestedDestination, sizeRef.current * 0.14)
          : findPath(player, destination, sizeRef.current * 0.14);

      autoPath = path ?? [];
      autoDestination = path !== null ? destination : null;
      pendingInteraction =
        interactable && path !== null
          ? { interactable, interactionPoint, source, repathAttempts: 0 }
          : null;
      if (
        interactable &&
        path !== null &&
        playAcceptedInteractionSound
      ) {
        playOneShotAudio("interactionAccepted");
      }
      movementGuideSuppressedForPendingInteraction = false;
      lockedAutoMovementGuideId = null;
      bypassedAutoMovementGuideId = null;
      if (showTouchEffect) {
        touchEffect = {
          point: interactable ? getInteractionTweenPoint(interactable) : requestedDestination,
          reachable: path !== null,
          startedAt: performance.now(),
        };
      }
    };

    const assignScreenAction = (
      screenPoint: Point,
      source: PendingInteraction["source"],
    ) => {
      assignWorldAction(screenToWorld(screenPoint), source);
    };

    const completePendingInteraction = () => {
      if (!pendingInteraction) {
        autoDestination = null;
        return;
      }

      const { interactable, interactionPoint, source } = pendingInteraction;
      const isPickup = interactable.type === "pickup";
      const closeEnough = isPickup
        ? isTouchingInteractable(
            player,
            sizeRef.current * 0.14,
            interactable,
          )
        : interactionPoint
          ? Math.hypot(
              player.x - interactionPoint.x,
              player.y - interactionPoint.y,
            ) <= (interactable.activationDistance ?? 52)
          : isTouchingInteractable(
              player,
              sizeRef.current * 0.14,
              interactable,
            );

      if (closeEnough) {
        if (!isPickup && interactionPoint?.facing) {
          currentFacing = interactionPoint.facing;
        }
        triggerInteraction(interactable, source);
      } else if (isPickup && (pendingInteraction.repathAttempts ?? 0) < 2) {
        const repathAttempts = (pendingInteraction.repathAttempts ?? 0) + 1;
        const pickupApproach = findReachablePickupApproach(
          interactable,
          repathAttempts,
        );
        if (pickupApproach) {
          pendingInteraction = {
            ...pendingInteraction,
            repathAttempts,
          };
          autoPath = pickupApproach.path;
          autoDestination = pickupApproach.destination;
          return;
        }
      }

      pendingInteraction = null;
      autoDestination = null;
      movementGuideSuppressedForPendingInteraction = false;
      lockedAutoMovementGuideId = null;
      bypassedAutoMovementGuideId = null;
    };

    const activateBestInteraction = (source: PendingInteraction["source"]) => {
      if (dialogueHistoryOpenRef.current) return;
      if (dialoguePlaybackRef.current) {
        advanceDialogue();
        return;
      }
      if (isWorldInteractionBlockedByUi()) return;
      if (blackScreenOpacityRef.current > 0) return;

      const canUseCursorForSource =
        source !== "gamepad" || virtualCursorControlsEnabledRef.current;
      const cursorTarget = canUseCursorForSource && virtualCursorVisible
          ? findInteractableAt(
              screenToWorld(virtualCursor),
              sceneInteractablesRef.current,
              collectedWorldItemIdsRef.current,
              isInteractableSelectable,
              isPointOnBoundNpcBody,
            )
        : null;
      const playerTarget = findInteractableTouching(
        player,
        sizeRef.current * 0.14,
        sceneInteractablesRef.current,
        collectedWorldItemIdsRef.current,
        isInteractableSelectable,
      );
      const lockedPlayerTarget =
        activePromptOwner === "player" &&
        playerTarget?.id === activePromptTargetId
          ? playerTarget
          : null;
      const lockedCursorTarget =
        activePromptOwner === "cursor" &&
        cursorTarget?.id === activePromptTargetId
          ? cursorTarget
          : null;
      const lockedTarget = lockedPlayerTarget ?? lockedCursorTarget;
      const target = lockedTarget ?? cursorTarget ?? playerTarget;
      const targetOwner = lockedTarget
        ? activePromptOwner
        : cursorTarget
          ? "cursor"
          : playerTarget
            ? "player"
            : null;
      if (!target) {
        const manualConnection = !sceneArrivalLockedRef.current
          ? (SCENE_DATA.connections ?? []).find(
              (connection) =>
                (connection.triggerMode ?? "auto") === "manual" &&
                connection.area.length >= 3 &&
                isPlayerStandingIn(connection.id, connection.area) &&
                canActivateSceneConnection(connection),
            )
          : null;
        if (manualConnection) {
          openSceneConnectionConfirmation(manualConnection);
          return;
        }
        if (
          source !== "keyboard" &&
          canUseCursorForSource &&
          virtualCursorVisible
        ) {
          assignScreenAction(virtualCursor, source);
        }
        return;
      }
      if (
        targetOwner === "player" &&
        (
          target.type === "pickup" ||
          (!target.body3d && getInteractionPoints(target).length === 0)
        )
      ) {
        if (source === "gamepad") {
          playOneShotAudio("interactionAccepted");
        }
        triggerInteraction(target, source);
        return;
      }
      assignWorldAction(
        targetOwner === "cursor"
          ? screenToWorld(virtualCursor)
          : getInteractableCenter(target),
        source,
        true,
        target,
        source === "gamepad",
      );
    };

    mobileInteractionActionRef.current = () => {
      if (dialogueHistoryOpenRef.current) {
        closeDialogueHistory();
        return;
      }
      if (dialoguePlaybackRef.current) {
        advanceDialogue();
        return;
      }
      if (isWorldInteractionBlockedByUi()) return;

      const target = findInteractableTouching(
        player,
        sizeRef.current * 0.14,
        sceneInteractablesRef.current,
        collectedWorldItemIdsRef.current,
        isInteractableSelectable,
      );
      if (!target) {
        const manualConnection = !sceneArrivalLockedRef.current
          ? (SCENE_DATA.connections ?? []).find(
              (connection) =>
                (connection.triggerMode ?? "auto") === "manual" &&
                connection.area.length >= 3 &&
                isPlayerStandingIn(connection.id, connection.area) &&
                canActivateSceneConnection(connection),
            )
          : null;
        if (manualConnection) openSceneConnectionConfirmation(manualConnection);
        return;
      }

      if (
        target.type === "pickup" ||
        (!target.body3d && getInteractionPoints(target).length === 0)
      ) {
        // The mobile button is a discrete action and must not share the
        // canvas pointer-hold de-duplication latch.
        triggerInteraction(target, "mobile");
        return;
      }

      assignWorldAction(
        getInteractableCenter(target),
        "mobile",
        true,
        target,
      );
    };

    const activateVirtualCursorUi = (): "activated" | "blocked" | "none" => {
      if (!virtualCursorControlsEnabledRef.current || !virtualCursorVisible) {
        return "none";
      }

      const bounds = canvas.getBoundingClientRect();
      const element = document.elementFromPoint(
        bounds.left + virtualCursor.x,
        bounds.top + virtualCursor.y,
      );
      if (starshipInteractionMenuOpenRef.current && starshipInteractionMenuControllerRef.current?.isTutorialActive?.()) {
        return starshipInteractionMenuControllerRef.current.activatePointerTarget?.(element) ? "activated" : "blocked";
      }
      if (plantController.isOpen && !dialoguePlaybackRef.current && element instanceof Element && element.closest(".plant-puzzle-overlay")) {
        if (element.closest(".plant-angle-dial")) {
          plantController.point(bounds.left + virtualCursor.x, bounds.top + virtualCursor.y);
        } else {
          element.closest<HTMLButtonElement>("button:not(:disabled)")?.click();
        }
        return "blocked";
      }
      if (!(element instanceof HTMLElement) || !element.closest(".game-shell")) {
        return "none";
      }

      const interactive = element.closest<HTMLElement>(
        "button:not(:disabled), input:not(:disabled), select:not(:disabled), [role='button'], .power-device-row[data-device-id]",
      );
      if (interactive) {
        interactive.focus({ preventScroll: true });
        if (
          interactive instanceof HTMLButtonElement ||
          interactive.getAttribute("role") === "button" ||
          interactive.matches(".power-device-row[data-device-id]")
        ) {
          interactive.click();
        }
        return "activated";
      }

      return element.closest(
        ".quick-assign-shield, .quick-assign-panel, .new-player-tutorial-overlay, .inventory-hotbar, .inventory-overlay, .inventory-dialog, .options-overlay, .options-dialog, .power-puzzle-overlay, .power-puzzle-dialog, .welding-puzzle-overlay, .welding-puzzle-dialog, .star-cards-overlay, .star-cards-dialog, .starship-interaction-menu, .scene-connection-confirmation-overlay, .scene-connection-confirmation, .survival-game-over, .dialogue-box, .dialogue-choice-list, .dialogue-history-trigger, .dialogue-fullscreen-trigger, .dialogue-history-overlay, .quest-hud",
      )
        ? "blocked"
        : "none";
    };

    const getVirtualCursorInventoryIndex = () => {
      if (!virtualCursorControlsEnabledRef.current || !virtualCursorVisible) {
        return null;
      }
      const bounds = canvas.getBoundingClientRect();
      const element = document.elementFromPoint(
        bounds.left + virtualCursor.x,
        bounds.top + virtualCursor.y,
      );
      const inventoryItem = element instanceof HTMLElement
        ? element.closest<HTMLElement>(".inventory-item[data-inventory-index]")
        : null;
      const index = Number(inventoryItem?.dataset.inventoryIndex);
      const item = Number.isInteger(index)
        ? ITEM_DATABASE[index]?.item
        : null;
      return item && (playerInventoryRef.current[item.id] ?? 0) > 0
        ? index
        : null;
    };

    const assignHeldPointerAction = (force: boolean) => {
      if (!heldPointerScreen || pointerGestureConsumed) return;
      if (!force && !heldPointerContinuous) return;
      const world3d = getWorld3d(SCENE_DATA.sceneId);
      // 3D 版按住不放：3D 場景自己跟著指到的地面走
      if (world3d && !force) return;

      const worldTarget = screenToWorld(heldPointerScreen);
      if (
        !force &&
        lastHeldPointerWorldTarget &&
        Math.hypot(
          worldTarget.x - lastHeldPointerWorldTarget.x,
          worldTarget.y - lastHeldPointerWorldTarget.y,
        ) < POINTER_RETARGET_MIN_WORLD_DISTANCE
      ) {
        return;
      }

      lastHeldPointerWorldTarget = worldTarget;
      const allowInteractableSelection = !heldPointerContinuous;
      const target = allowInteractableSelection
        ? findInteractableAt(
            worldTarget,
            sceneInteractablesRef.current,
            collectedWorldItemIdsRef.current,
            isInteractableConditionActive,
            isPointOnBoundNpcBody,
          )
        : null;
      assignWorldAction(
        worldTarget,
        "pointer",
        false,
        undefined,
        force,
        allowInteractableSelection,
      );
      heldPointerFeedback = {
        point: target ? getInteractionTweenPoint(target) : worldTarget,
        reachable: target
          ? pointerInteractionTriggeredId === target.id ||
            pendingInteraction?.interactable.id === target.id ||
            (Boolean(world3d) && world3dReachable)
          : world3d ? world3dReachable : autoDestination !== null,
      };
    };

    const updateTouchJoystick = (screenPoint: Point) => {
      const deltaX = screenPoint.x - touchJoystick.inputOrigin.x;
      const deltaY = screenPoint.y - touchJoystick.inputOrigin.y;
      const distance = Math.hypot(deltaX, deltaY);
      const maximumRadius = TOUCH_JOYSTICK_MAX_RADIUS;
      const directionX = distance > 0 ? deltaX / distance : 0;
      const directionY = distance > 0 ? deltaY / distance : 0;
      const visualDistance = Math.min(distance, maximumRadius);
      const inputStrength = clamp((distance - 8) / (maximumRadius - 8), 0, 1);

      touchJoystick.knob.x = touchJoystick.origin.x + directionX * visualDistance;
      touchJoystick.knob.y = touchJoystick.origin.y + directionY * visualDistance;
      touchJoystick.input.x = directionX * inputStrength;
      touchJoystick.input.y = directionY * inputStrength;
    };

    const cancelPendingTouchJoystick = () => {
      if (!pendingTouchJoystick) return;
      window.clearTimeout(pendingTouchJoystick.timer);
      pendingTouchJoystick = null;
    };

    // 長按或拖曳確定後，以按下的起點建立搖桿；current 為目前手指位置（拖曳時立即套用位移）
    const promotePendingTouchJoystick = (current?: Point) => {
      const pending = pendingTouchJoystick;
      if (!pending) return;
      cancelPendingTouchJoystick();
      beginTouchJoystick(pending.pointerId, pending.origin);
      if (current) updateTouchJoystick(current);
    };

    const beginTouchJoystick = (pointerId: number, screenPoint: Point) => {
      touchJoystickPointerId = pointerId;
      touchJoystickVisible = true;
      touchJoystick.inputOrigin.x = screenPoint.x;
      touchJoystick.inputOrigin.y = screenPoint.y;
      touchJoystick.origin.x = screenPoint.x;
      touchJoystick.origin.y = screenPoint.y;
      touchJoystick.knob.x = touchJoystick.origin.x;
      touchJoystick.knob.y = touchJoystick.origin.y;
      touchJoystick.input.x = 0;
      touchJoystick.input.y = 0;
      if (!canvas.hasPointerCapture(pointerId)) {
        try {
          canvas.setPointerCapture(pointerId);
        } catch {
          // The pointer already ended; pointerup/cancel will clear the joystick.
        }
      }
    };

    const endTouchJoystick = (event: PointerEvent) => {
      if (event.pointerId !== touchJoystickPointerId) return false;
      if (canvas.hasPointerCapture(event.pointerId)) {
        canvas.releasePointerCapture(event.pointerId);
      }
      touchJoystickPointerId = null;
      touchJoystickVisible = false;
      touchJoystick.input.x = 0;
      touchJoystick.input.y = 0;
      return true;
    };

    const onPointerDown = (event: PointerEvent) => {
      if (!event.isPrimary) return;
      if (event.pointerType === "mouse" && event.button !== 0) return;
      if (blackScreenOpacityRef.current > 0) {
        event.preventDefault();
        return;
      }

      event.preventDefault();
      activeInputMode =
        event.pointerType === "touch" ? "mobile" : "keyboard-mouse";
      activateQuestPromptInputMode(
        event.pointerType === "touch" ? "mobile" : "keyboard-mouse",
      );
      deactivateGamepadCursor();
      setGamepadInputCursorHidden(false);
      const bounds = canvas.getBoundingClientRect();
      const screenPoint = {
        x: clamp(event.clientX - bounds.left, 0, viewportWidth),
        y: clamp(event.clientY - bounds.top, 0, viewportHeight),
      };
      // 小地圖動作按鈕浮出時，其範圍優先於點擊地點與虛擬搖桿（按鈕本身已攔截；這裡防止落到畫布的情況）
      if (isPointInMinimapAction(event.clientX, event.clientY)) {
        canvas.focus({ preventScroll: true });
        mobileInteractionActionRef.current();
        return;
      }
      // 點到手型互動提示點即互動（此範圍不冒出虛擬搖桿）
      if (
        mobileHandHintHitArea &&
        Math.hypot(
          screenPoint.x - mobileHandHintHitArea.x,
          screenPoint.y - mobileHandHintHitArea.y,
        ) <= mobileHandHintHitArea.radius
      ) {
        canvas.focus({ preventScroll: true });
        mobileInteractionActionRef.current();
        return;
      }
      if (
        event.pointerType === "touch" &&
        screenPoint.y >= viewportHeight * 0.5
      ) {
        // 先不決定：100ms 內放開且未移動 8dp → 單點；否則轉成虛擬搖桿
        cancelPendingTouchJoystick();
        const pointerId = event.pointerId;
        pendingTouchJoystick = {
          pointerId,
          origin: screenPoint,
          timer: window.setTimeout(() => {
            // 只在同一根手指仍按著、尚未判定時轉成搖桿
            if (pendingTouchJoystick?.pointerId === pointerId) promotePendingTouchJoystick();
          }, TOUCH_TAP_MAX_MS),
        };
        canvas.setPointerCapture(pointerId);
        canvas.focus({ preventScroll: true });
        return;
      }
      startHeldPointer(event, screenPoint, {
        x: event.clientX - bounds.left,
        y: event.clientY - bounds.top,
      });
    };

    // 一般點擊／按住流程（上半部觸控、滑鼠，以及下半部判定為單點的觸控共用）
    const startHeldPointer = (event: PointerEvent, screenPoint: Point, pointerScreen: Point) => {
      virtualCursor.x = screenPoint.x;
      virtualCursor.y = screenPoint.y;
      virtualCursorVisible = event.pointerType === "mouse";
      heldPointerId = event.pointerId;
      heldPointerScreen = pointerScreen;
      heldPointerRetargetElapsed = 0;
      heldPointerDuration = 0;
      heldPointerContinuous = false;
      lastHeldPointerWorldTarget = null;
      heldPointerFeedback = null;
      pointerGestureConsumed = false;
      pointerInteractionTriggeredId = null;
      touchEffect = null;
      if (!canvas.hasPointerCapture(event.pointerId)) canvas.setPointerCapture(event.pointerId);
      assignHeldPointerAction(true);
      canvas.focus({ preventScroll: true });
    };

    const onDialoguePointerDown = (event: PointerEvent) => {
      if (!dialoguePlaybackRef.current || !event.isPrimary) return;
      if (dialogueHistoryOpenRef.current) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      if (event.pointerType === "mouse" && event.button !== 0) return;
      if (storyFlowActiveRef.current && event.pointerType === "touch") return;
      if (
        event.target instanceof Element &&
        event.target.closest(
          ".dialogue-box, .dialogue-choice-list, .dialogue-history-trigger, .dialogue-fullscreen-trigger, .dialogue-history-overlay",
        )
      ) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      advanceDialogue();
    };

    const onPointerMove = (event: PointerEvent) => {
      if (pendingTouchJoystick?.pointerId === event.pointerId) {
        event.preventDefault();
        const bounds = canvas.getBoundingClientRect();
        const point = {
          x: clamp(event.clientX - bounds.left, 0, viewportWidth),
          y: clamp(event.clientY - bounds.top, 0, viewportHeight),
        };
        const { origin } = pendingTouchJoystick;
        // 移動達 8dp：確定為拖曳，立即轉成搖桿並套用目前位移
        if (Math.hypot(point.x - origin.x, point.y - origin.y) >= TOUCH_DRAG_THRESHOLD_PX) {
          promotePendingTouchJoystick(point);
        }
        return;
      }
      if (event.pointerId === touchJoystickPointerId) {
        event.preventDefault();
        const bounds = canvas.getBoundingClientRect();
        updateTouchJoystick({
          x: clamp(event.clientX - bounds.left, 0, viewportWidth),
          y: clamp(event.clientY - bounds.top, 0, viewportHeight),
        });
        return;
      }
      if (event.pointerId !== heldPointerId) return;
      event.preventDefault();
      const bounds = canvas.getBoundingClientRect();
      heldPointerScreen = {
        x: event.clientX - bounds.left,
        y: event.clientY - bounds.top,
      };
    };

    const onPhysicalMouseMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") {
        cursorOwnership.take("touch");
        activeInputMode = "mobile";
        activateQuestPromptInputMode("mobile");
        return;
      }
      if (event.pointerType !== "mouse") return;
      if (!cursorOwnership.recordMouse(event.clientX, event.clientY, event.type === "pointerdown")) return;
      const mouseBounds = canvas.getBoundingClientRect();
      virtualCursor.x = clamp(event.clientX - mouseBounds.left, 0, viewportWidth);
      virtualCursor.y = clamp(event.clientY - mouseBounds.top, 0, viewportHeight);

      if (inventoryOpenRef.current) {
        inventoryCursorRearmRequiredRef.current = true;
        inventoryDirectionRearmRequiredRef.current = true;
        if (!inventoryItemInspectOpenRef.current && !itemUseConfirmationOpenRef.current) {
          inventoryGamepadModeRef.current = "cursor";
          setInventoryGamepadMode("cursor");
        }
      }

      activeInputMode = "keyboard-mouse";
      activateQuestPromptInputMode("keyboard-mouse");
      deactivateGamepadCursor();
      setGamepadInputCursorHidden(false);
      if (blackScreenOpacityRef.current > 0) {
        const bounds = canvas.getBoundingClientRect();
        virtualCursor.x = clamp(event.clientX - bounds.left, 0, viewportWidth);
        virtualCursor.y = clamp(event.clientY - bounds.top, 0, viewportHeight);
        virtualCursorVisible = true;
        return;
      }
      if (dialoguePlaybackRef.current) {
        const overDialogue =
          event.target instanceof Element &&
          event.target.closest(
            ".dialogue-box, .dialogue-choice-list, .dialogue-history-trigger, .dialogue-fullscreen-trigger, .dialogue-history-overlay",
          ) !== null;
        if (overDialogue) {
          virtualCursorVisible = false;
          return;
        }
        const bounds = canvas.getBoundingClientRect();
        virtualCursor.x = clamp(event.clientX - bounds.left, 0, viewportWidth);
        virtualCursor.y = clamp(event.clientY - bounds.top, 0, viewportHeight);
        virtualCursorVisible = true;
        return;
      }
      if (frequencyPuzzleOpenRef.current) {
        const bounds = canvas.getBoundingClientRect();
        virtualCursor.x = clamp(event.clientX - bounds.left, 0, viewportWidth);
        virtualCursor.y = clamp(event.clientY - bounds.top, 0, viewportHeight);
        virtualCursorVisible = true;
        return;
      }
      if (event.target !== canvas) {
        virtualCursorVisible = false;
        return;
      }

      const bounds = canvas.getBoundingClientRect();
      virtualCursor.x = clamp(event.clientX - bounds.left, 0, viewportWidth);
      virtualCursor.y = clamp(event.clientY - bounds.top, 0, viewportHeight);
      virtualCursorVisible = true;
    };

    const endHeldPointer = (event: PointerEvent, showTapEffect: boolean) => {
      if (event.pointerId !== heldPointerId) return;
      const releasedScreen = heldPointerScreen;
      const shouldShowTapEffect =
        showTapEffect && !heldPointerContinuous && releasedScreen !== null;
      const feedback = heldPointerFeedback;
      const hadPointerCapture = canvas.hasPointerCapture(event.pointerId);

      heldPointerId = null;
      heldPointerScreen = null;
      heldPointerRetargetElapsed = 0;
      heldPointerDuration = 0;
      heldPointerContinuous = false;
      lastHeldPointerWorldTarget = null;
      heldPointerFeedback = null;
      pointerGestureConsumed = false;
      pointerInteractionTriggeredId = null;

      if (hadPointerCapture) canvas.releasePointerCapture(event.pointerId);
      if (shouldShowTapEffect && feedback) {
        touchEffect = {
          point: feedback.point,
          reachable: feedback.reachable,
          startedAt: performance.now(),
        };
      }
    };

    const onPointerUp = (event: PointerEvent) => {
      if (endTouchJoystick(event)) return;
      if (pendingTouchJoystick?.pointerId === event.pointerId) {
        // 100ms 內放開且未移動 8dp：視為單點，在按下的位置走一般點擊流程（移動或互動），
        // 下方再以一般流程結束並顯示點擊特效
        const { origin } = pendingTouchJoystick;
        cancelPendingTouchJoystick();
        startHeldPointer(event, origin, origin);
      }
      if (event.pointerId === heldPointerId) {
        const bounds = canvas.getBoundingClientRect();
        heldPointerScreen = {
          x: event.clientX - bounds.left,
          y: event.clientY - bounds.top,
        };
      }
      endHeldPointer(event, true);
    };

    const onPointerCancel = (event: PointerEvent) => {
      if (endTouchJoystick(event)) return;
      if (pendingTouchJoystick?.pointerId === event.pointerId) {
        // 被取消的手勢不重播成單點
        cancelPendingTouchJoystick();
        if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
        return;
      }
      endHeldPointer(event, false);
    };

    const describeGamepad = (gamepad: Gamepad) => {
      const axes = gamepad.axes.map((value) => value.toFixed(2)).join(", ");
      const pressedButtons = gamepad.buttons
        .map((button, index) => (button.pressed ? index : -1))
        .filter((index) => index >= 0)
        .join(", ");

      return `Axes [${axes || "無"}] · Buttons [${pressedButtons || "無"}]`;
    };

    const onGamepadConnected = (event: GamepadEvent) => {
      wasGamepadConnected = true;
      setGamepadConnected(true);
      setGamepadLabel(event.gamepad.id || `Gamepad ${event.gamepad.index + 1}`);
      setGamepadDiagnostic(describeGamepad(event.gamepad));
    };

    const onGamepadDisconnected = () => {
      cursorOwnership.take("mouse");
      wasGamepadConnected = false;
      wasGamepadActionPressed = false;
      if (gamepadCursorActive) {
        deactivateGamepadCursor();
        virtualCursorVisible = false;
      }
      setGamepadInputCursorHidden(false);
      setGamepadConnected(false);
      setGamepadLabel(null);
      setGamepadDiagnostic("手把已中斷，請重新連線並按任一按鈕");
    };

    window.addEventListener("keydown", onKeyDown, { passive: false });
    window.addEventListener("keyup", onKeyUp, { passive: false });
    window.addEventListener("keydown", allowAudioPlaybackRetry);
    window.addEventListener("pointerdown", allowAudioPlaybackRetry, {
      passive: true,
    });
    window.addEventListener("pointerdown", onDialoguePointerDown, {
      capture: true,
      passive: false,
    });
    window.addEventListener("blur", onWindowBlur);
    window.addEventListener("pointermove", onPhysicalMouseMove, {
      passive: true,
      capture: true,
    });
    window.addEventListener("pointerdown", onPhysicalMouseMove, { passive: true, capture: true });
    window.addEventListener("gamepadconnected", onGamepadConnected);
    window.addEventListener("gamepaddisconnected", onGamepadDisconnected);
    window.addEventListener("echoes:control-bindings-changed", onControlBindingsChanged);
    window.addEventListener("echoes:bgm-control", onBgmControlEvent);
    document.addEventListener("visibilitychange", onVisibilityChange);
    canvas.addEventListener("pointerdown", onPointerDown, { passive: false });
    canvas.addEventListener("pointermove", onPointerMove, { passive: false });
    canvas.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointercancel", onPointerCancel);
    canvas.addEventListener("lostpointercapture", onPointerCancel);
    requestBgmPlayback();

    // 場景前景圖層（牆面等）：畫在角色上方。被「遮擋片段」切走的部分不在這裡畫，
    // 改由 drawSceneCharacters 依牆腳線和角色一起排序（見 app/scene-occluders.ts）
    const sceneStarfield = createSceneStarfield();
    const sceneHullStreams = createHullStreams();
    // 第二章迫降：大氣天空／雲朵（畫面座標）與艦首燃燒噴焰（地圖座標）
    const atmosphereBackdrop = createAtmosphereBackdrop();
    const atmosphereBowFlame = createBowFlame();
    let atmosphereLastTime: number | null = null;
    // 雲貼圖已在進入大氣前分批畫好
    let atmospherePrewarmed = false;
    type ForegroundLayer = NonNullable<SceneFile["foregroundLayers"]>[number];
    const drawForegroundLayerImage = (layer: ForegroundLayer, clip?: (path: Path2D) => void, fillRule?: CanvasFillRule) => {
      if (layer.visible === false || !layer.file) return;
      const image = getSceneForegroundImage(layer.file);
      if (!image?.complete || image.naturalWidth <= 0) return;
      const scale = layer.scale ?? 1;
      const x = layer.x ?? 0, y = layer.y ?? 0, width = image.naturalWidth * scale, height = image.naturalHeight * scale;
      context.save();
      if (clip) {
        const path = new Path2D();
        clip(path);
        context.clip(path, fillRule);
      }
      context.globalAlpha = clamp(layer.opacity ?? 1, 0, 1);
      context.drawImage(image, x, y, width, height);
      context.restore();
    };
    const tracePolygonPath = (path: Path2D, points: readonly { x: number; y: number }[]) => {
      points.forEach((point, index) => index ? path.lineTo(point.x, point.y) : path.moveTo(point.x, point.y));
      path.closePath();
    };
    const drawSceneForegroundLayers = () => {
      const layers = SCENE_DATA.foregroundLayers;
      if (!layers?.length) return;
      const occluders = getSceneOccluders(SCENE_DATA);
      for (const layer of layers) {
        const cut = occluders.filter(occluder => occluder.layerId === layer.id);
        if (!cut.length) { drawForegroundLayerImage(layer); continue; }
        // 整張圖的範圍減去所有片段（evenodd）：片段之外的牆照舊永遠在最上層
        drawForegroundLayerImage(layer, path => {
          path.rect(-1e5, -1e5, 2e5, 2e5);
          for (const occluder of cut) tracePolygonPath(path, occluder.points);
        }, "evenodd");
      }
    };

    // 場景 NPC：獨立於對話互動區，依出場條件顯示；與主角依腳底 y 排序前後遮擋、共用腳底影子。
    // 對話中轉向主角（一次轉 45°，結束後轉回原本面向），待機時輕微呼吸。
    const NPC_TURN_STEP_MILLISECONDS = 70;
    const drawSceneCharacters = (originScene: SceneFile | null) => {
      type Actor = SceneDrawable & { draw: () => void };
      const playerSize = sizeRef.current;
      const actors: Actor[] = [{
        id: "player", kind: "player", footX: player.x, footY: player.y, draw: drawPlayer,
        bounds: { left: player.x - playerSize * 0.4, right: player.x + playerSize * 0.4, top: player.y - playerSize * 1.08, bottom: player.y + playerSize * 0.05 },
      }];
      // 牆面遮擋片段：只在一般繪製（非地圖串流轉場）時和角色一起排序；前景圖本身已扣掉這些範圍
      if (originScene === SCENE_DATA) {
        const layers = SCENE_DATA.foregroundLayers ?? [];
        for (const occluder of getSceneOccluders(SCENE_DATA)) {
          const layer = layers.find(item => item.id === occluder.layerId);
          if (!layer) continue;
          const foot = occluderFoot(occluder);
          actors.push({
            id: `occluder:${occluder.id}`, kind: "occluder", footX: foot.x, footY: foot.y, bounds: occluder.bounds, occluder,
            draw: () => drawForegroundLayerImage(layer, path => tracePolygonPath(path, occluder.points)),
          });
        }
      }
      const activeLayer = getSceneWorldLayout(SCENE_DATA).layer ?? 0;
      const originLayout = originScene ? getSceneWorldLayout(originScene) : { x: 0, y: 0 };
      const now = window.performance.now();
      const talkingTo = dialoguePlaybackRef.current
        ? getSceneNpcs(SCENE_DATA).bindings.get(dialoguePlaybackRef.current.interactable.id) ?? null
        : null;
      const isImageReady = (file: string) => {
        const image = getNpcImage(file);
        return Boolean(image?.complete && image.naturalWidth > 0);
      };
      for (const scene of SCENE_REGISTRY.values()) {
        const layout = getSceneWorldLayout(scene);
        if ((layout.layer ?? 0) !== activeLayer) continue;
        const offset = { x: layout.x - originLayout.x, y: layout.y - originLayout.y };
        for (const sceneNpc of getSceneNpcs(scene).npcs.values()) {
          if (!isSceneNpcOnStage(sceneNpc, scene.sceneId)) continue;
          const npc = getSceneNpcPlacement(scene, sceneNpc);
          const walkState = scene === SCENE_DATA && npcWalkStates.get(sceneNpc);
          const walkFrame = walkState && placeSceneNpc(scene, sceneNpc) === sceneNpc ? walkState.frame : null;
          const action = scene === SCENE_DATA ? npcActionStates.get(sceneNpc) : undefined;
          const actionPose = action?.pose;
          const sprites = NPC_CATALOG.characters[npc.characterId]?.sprites;
          if (!sprites) continue;
          const x = npc.x + offset.x, y = npc.y + offset.y;
          const key = `${scene.sceneId}:${npc.id}`;
          const state = npcRuntimeFacing.get(key) ?? { facing: npc.facing, lastStepAt: 0 };
          npcRuntimeFacing.set(key, state);
          const talking = npc.facePlayer && scene.sceneId === SCENE_DATA.sceneId && talkingTo === npc.id;
          const desired = talking ? facingToward({ x, y }, player, npc.facing) : npc.facing;
          if (actionPose && action) {
            state.facing = actionPose.progress === 1 ? action.action.endFacing : action.action.startFacing;
          } else if (walkFrame) {
            state.facing = npc.facing;
          } else if (state.facing !== desired && now - state.lastStepAt >= NPC_TURN_STEP_MILLISECONDS) {
            const next = stepFacing(state.facing, desired);
            // 下一個方向的圖還沒載好就先停在目前方向，避免角色閃一下消失
            const nextSprite = sprites[next];
            if (nextSprite && isImageReady(nextSprite.file)) {
              state.facing = next;
              state.lastStepAt = now;
            }
          }
          const render = actionPose && action
            ? getSceneNpcActionRenderData(npc, action.action, actionPose.progress, NPC_CATALOG, sizeRef.current)
            : getSceneNpcRenderData({ ...npc, facing: state.facing }, NPC_CATALOG, sizeRef.current);
          if (!render) continue;
          const spriteFile = actionPose?.file ?? walkFrame ?? render.sprite.file;
          const image = getNpcImage(spriteFile);
          if (!image?.complete || image.naturalWidth !== render.sprite.width || image.naturalHeight !== render.sprite.height) continue;
          const walkPose = walkState && walkFrame ? walkState.pose : null;
          // 淡出退場中：角色與影子一起變透明
          const opacity = getSceneNpcFadeOpacity(sceneNpc, scene.sceneId);
          if (opacity <= 0) continue;
          const contactShadow = getEchoShadowPose(spriteFile, walkPose && "frameBlend" in walkPose ? walkPose.frameBlend : 0);
          const pad = 8;
          actors.push({
            id: key, kind: "npc", footX: x, footY: y,
            bounds: {
              left: render.body.left + offset.x - pad, right: render.body.left + offset.x + render.body.width + pad,
              top: render.body.top + offset.y - pad, bottom: y + render.bodyHeight * 0.05,
            },
            draw: () => {
              context.save();
              context.globalAlpha *= opacity;
              if (!contactShadow) drawCharacterGroundShadow(context, {
                footX: x,
                footY: y,
                size: render.bodyHeight,
                box: {
                  left: render.body.left + offset.x,
                  top: render.body.top + offset.y,
                  width: render.body.width,
                  height: render.body.height,
                },
                tuning: playerShadowTuningRef.current[state.facing],
                bootAnchors: render.sprite.bootAnchors,
              });
              context.save();
              if (npc.breathing && !walkFrame && !actionPose) {
                // 以腳底為基準縮放，腳不會離地
                const breathing = getBreathingScale(key, now);
                context.translate(x, y);
                context.scale(breathing.x, breathing.y);
                context.translate(-x, -y);
              }
              if (contactShadow) {
                drawEchoContactShadow(context, contactShadow, render.left + offset.x, render.top + offset.y, render.pixelScale);
              }
              context.drawImage(image, render.left + offset.x, render.top + offset.y, render.width, render.height);
              context.restore();
              context.restore();
            },
          });
        }
      }
      sortSceneDrawables(actors).forEach(actor => actor.draw());
    };

    const drawStreamedSceneImages = (originScene: SceneFile | null) => {
      const originLayout = originScene
        ? getSceneWorldLayout(originScene)
        : { x: 0, y: 0, layer: 0 };
      const activeLayer = getSceneWorldLayout(SCENE_DATA).layer ?? 0;
      for (const scene of SCENE_REGISTRY.values()) {
        const layout = getSceneWorldLayout(scene);
        if ((layout.layer ?? 0) !== activeLayer) continue;
        const image =
          scene.sceneId === SCENE_DATA.sceneId
            ? activeSceneImage
            : SCENE_IMAGE_CACHE.get(scene.sceneId);
        if (!image?.complete || image.naturalWidth <= 0) continue;
        context.drawImage(
          image,
          layout.x - originLayout.x,
          layout.y - originLayout.y,
          scene.world.width,
          scene.world.height,
        );
      }
    };

    const drawMap = () => {
      drawStreamedSceneImages(SCENE_DATA);
    };

    // 第二章緊急事件的鏡頭震動：黑畫面亮回後每 5～10 秒震一次，section-11 播完後加強（只動地圖鏡頭，介面不晃）
    const emergencyCameraShake = new LoopingCameraShake();
    // 每震一下隨機播一支撞擊聲
    emergencyCameraShake.onShakeStart = () => playOneShotAudio(
      CHAPTER02_SHAKE_AUDIO_EVENTS[Math.floor(Math.random() * CHAPTER02_SHAKE_AUDIO_EVENTS.length)],
    );
    const warpExitCameraShake = warpExitCameraShakeRef.current!;
    // 順序＝優先序：主震動進行中蓋過餘震；餘震循環期間（含空檔）都會暫停背景循環震動
    const scriptedCameraShakes = [shipBoomShakeRef.current!, warpExitCameraShake, circuitCameraShakeRef.current!, circuitAftershockRef.current!];
    warpExitCameraShake.onShakeStart = emergencyCameraShake.onShakeStart;
    let warpExitShakeWasActive = false;
    const getEmergencyShakeOffset = (time: number) => {
      const flags = storyProgressRef.current.storyFlags;
      const inEmergencyScene = SCENE_DATA.sceneId === RED_ALERT_SCENE_ID && currentStoryChapterRef.current === 2;
      if (!inEmergencyScene) for (const shake of scriptedCameraShakes) shake.cancel();
      const settings = !shipEmergencySuspendedRef.current && inEmergencyScene && flags[CHAPTER02_SHAKE_FLAG] === true
        ? (flags[CHAPTER02_SHAKE_STRONG_FLAG] === true ? CHAPTER02_SHAKE_LEVELS.strong : CHAPTER02_SHAKE_LEVELS.normal)
        : null;
      // 劇情演出的鏡頭震動：任何場景都能用，優先於其他震動
      const cutsceneShakeOffset = cutsceneShakeRef.current!.offset(time);
      if (cutsceneShakeOffset.active) return cutsceneShakeOffset;
      // 指定震動進行中以它為主；結束後循環震動重新隨機等一段間隔才接著震
      let scripted = { x: 0, y: 0, active: false };
      for (const shake of scriptedCameraShakes) {
        const offset = shake.offset(time);
        if (offset.active && !scripted.active) scripted = offset;
      }
      if (scripted.active) {
        warpExitShakeWasActive = true;
        emergencyCameraShake.offset(time, null);
        return scripted;
      }
      if (warpExitShakeWasActive) {
        warpExitShakeWasActive = false;
        if (settings) emergencyCameraShake.restartAfterGap(time, settings);
      }
      return emergencyCameraShake.offset(time, settings);
    };

    // 第二章緊急事件後的船艙紅色警戒光照：旗標開啟（黑畫面全黑時）後才烘焙一次，之後每幀合成
    let redAlertLighting: RedAlertLighting | null = null;
    const drawRedAlertLighting = (time: number) => {
      if (
        SCENE_DATA.sceneId !== RED_ALERT_SCENE_ID ||
        currentStoryChapterRef.current !== 2 ||
        storyProgressRef.current.storyFlags[RED_ALERT_STORY_FLAG] !== true
      ) return;
      if (!redAlertLighting) {
        const wallLayer = SCENE_DATA.foregroundLayers?.find((layer) => layer.visible !== false && layer.file);
        const wallImage = wallLayer?.file ? getSceneForegroundImage(wallLayer.file) : null;
        if (!activeSceneImage?.complete || !activeSceneImage.naturalWidth || !wallImage?.complete || !wallImage.naturalWidth) return;
        redAlertLighting = new RedAlertLighting(SCENE_DATA.world.width);
        redAlertLighting.prepare(activeSceneImage, wallImage);
      }
      redAlertLighting.draw(context, time);
    };

    // 第二章 section-16 播完（黑畫面期間）後船艙各處著火、面板噴火星，之後一直維持（讀檔依對話紀錄恢復）
    // 船艙火焰／火星／爆炸：配置見 public/effects/ship_interior.effects.json
    // 常駐火源在 startDialogue（section-16）播完後燒；爆炸由台詞或玩家走進範圍觸發，炸過記在劇情旗標
    const isShipBoomDone = (boomId: string) => storyProgressRef.current.storyFlags[shipBoomFlag(boomId)] === true;
    const hasDialogueCompleted = (dialogueId: string) => questRuntimeManagerRef.current?.hasDialogueCompleted(dialogueId) ?? false;
    // chapter02-start 播完後的船艙環境音：同一支音檔兩條音軌接力（頭尾 20% 淡入淡出），第一支 1.8 秒淡入；
    // section-16 之後照常持續，離開船艙或第二章結束就停
    const shipAmbienceRelay = new AudioRelayScheduler(SHIP_AMBIENCE_AUDIO_EVENTS, SHIP_AMBIENCE_HANDOFF_RATIO);
    let shipAmbienceRelayPlaying = false;
    const updateShipAmbienceRelay = (inScene: boolean) => {
      const audioEvents = audioEventManagerRef.current;
      if (!audioEvents) return;
      if (!inScene) {
        if (!shipAmbienceRelayPlaying) return;
        shipAmbienceRelayPlaying = false;
        shipAmbienceRelay.reset();
        for (const eventName of SHIP_AMBIENCE_AUDIO_EVENTS) audioEvents.stop(eventName);
        return;
      }
      const active = hasDialogueCompleted(SHIP_AMBIENCE_START_DIALOGUE_ID);
      const first = shipAmbienceRelay.idle;
      const next = shipAmbienceRelay.update(active, (eventName) => audioEvents.getAudio(eventName));
      if (!next) return;
      shipAmbienceRelayPlaying = true;
      void audioEvents.play(next, first ? { restart: true, fadeInSeconds: SHIP_AMBIENCE_FIRST_FADE_IN_SECONDS } : { restart: true }).catch(() => {
        // 瀏覽器暫時封鎖自動播放時維持安靜
      });
    };
    // BOOM_03 引爆後（section-16 播完後也一定）的火焰燃燒聲：三支隨機接力（每支頭尾 20% 淡入淡出），持續循環；離開船艙或第二章結束就停
    const shipFireLoop = new ShipFireLoopScheduler();
    let shipFireLoopPlaying = false;
    const updateShipFireLoop = (inScene: boolean) => {
      const audioEvents = audioEventManagerRef.current;
      if (!audioEvents) return;
      if (!inScene) {
        if (!shipFireLoopPlaying) return;
        shipFireLoopPlaying = false;
        shipFireLoop.reset();
        for (const eventName of SHIP_FIRE_LOOP_AUDIO_EVENTS) audioEvents.stop(eventName);
        return;
      }
      const active = isShipBoomDone(SHIP_FIRE_LOOP_START_BOOM_ID) || hasDialogueCompleted(SHIP_FIRE_LOOP_START_DIALOGUE_ID);
      const next = shipFireLoop.update(active, (eventName) => audioEvents.getAudio(eventName));
      if (!next) return;
      shipFireLoopPlaying = true;
      void audioEvents.play(next, { restart: true }).catch(() => {
        // 瀏覽器暫時封鎖自動播放時維持安靜
      });
    };
    // 起火後的阻擋圈：加進碰撞（玩家無法通過、尋路會繞開）；剛成立時玩家若站在圈內就推到圈外最近可走的位置
    let shipBlockerKey = "";
    let shipBlockerBase = STATIC_SCENE_COLLIDERS;
    const applyShipBlockers = (blockers: { id: string; x: number; y: number; radius: number }[]) => {
      const key = blockers.map((b) => `${b.id}:${b.x}:${b.y}:${b.radius}`).join("|");
      // 換地圖時地圖碰撞會整份重建（動態阻擋被清掉），回來要重新加
      if (key === shipBlockerKey && shipBlockerBase === STATIC_SCENE_COLLIDERS) return;
      shipBlockerKey = key;
      shipBlockerBase = STATIC_SCENE_COLLIDERS;
      setDynamicSceneColliders("ship", blockers.map((b) => ({ kind: "circle", label: `ship-blocker:${b.id}`, x: b.x, y: b.y, radius: b.radius })));
      pushPlayerOutOfBlockers(blockers);
    };
    // 阻擋圈剛成立時玩家若站在圈內，推到圈外最近可走的位置
    const pushPlayerOutOfBlockers = (blockers: readonly { x: number; y: number; radius: number }[]) => {
      const radius = sizeRef.current * 0.14;
      for (const blocker of blockers) {
        const center = getCollisionCenter(player, radius);
        const distance = Math.hypot(center.x - blocker.x, center.y - blocker.y);
        if (distance >= blocker.radius + radius) continue;
        const baseAngle = distance > 0.001 ? Math.atan2(center.y - blocker.y, center.x - blocker.x) : Math.PI / 2;
        for (let step = 0; step < 24; step++) {
          const angle = baseAngle + (step % 2 ? 1 : -1) * Math.ceil(step / 2) * (Math.PI / 12);
          const reach = blocker.radius + radius + 2;
          const foot = { x: blocker.x + Math.cos(angle) * reach, y: blocker.y + Math.sin(angle) * reach + radius };
          if (isWalkable(foot, radius)) {
            player.x = foot.x;
            player.y = foot.y;
            playerPositionRef.current.x = foot.x;
            playerPositionRef.current.y = foot.y;
            break;
          }
        }
      }
    };
    // NPC 腳底阻擋圈（虛線圈，MapEditor 設定半徑、所有 NPC 共用）：跟著 NPC 目前站的位置（含傳送點換位），
    // NPC 不在場就沒有阻擋，原本站的空地不會留下碰撞
    let npcBlockerKey = "";
    let npcBlockerBase = STATIC_SCENE_COLLIDERS;
    let npcBlockerCircles: { id: string; x: number; y: number; radius: number }[] = [];
    const updateNpcBlockers = () => {
      // 沒指定時跟主角的 Collision 一樣大
      const radius = getNpcBlockerRadius(SCENE_DATA, sizeRef.current * 0.14);
      const blockers = radius > 0
        ? [...getSceneNpcs(SCENE_DATA).npcs.values()]
          .filter((npc) => isSceneNpcOnStage(npc) && getSceneNpcFadeOpacity(npc) > 0)
          .map((npc) => getSceneNpcPlacement(SCENE_DATA, npc))
          // 腳底是圈的下緣（圓心在腳底上方一個半徑）
          .map((npc) => ({ id: npc.id, x: npc.x, y: npc.y - radius, radius }))
        : [];
      npcBlockerCircles = blockers;
      const key = `${SCENE_DATA.sceneId}|` + blockers.map((b) => `${b.id}:${b.x}:${b.y}:${b.radius}`).join("|");
      if (key === npcBlockerKey && npcBlockerBase === STATIC_SCENE_COLLIDERS) return;
      npcBlockerKey = key;
      npcBlockerBase = STATIC_SCENE_COLLIDERS;
      setDynamicSceneColliders("npc", blockers.map((b) => ({ kind: "circle", label: `npc-blocker:${b.id}`, x: b.x, y: b.y, radius: b.radius })));
      pushPlayerOutOfBlockers(blockers);
    };
    // 進階系統選單「角色 Collision 描繪」開啟時，NPC 的阻擋圈也畫出來（橘色虛線，與主角的青色區分）
    const drawNpcCollisionDebug = () => {
      if (!showPlayerCollisionRef.current || npcBlockerCircles.length === 0) return;
      context.save();
      context.setLineDash([8, 6]);
      context.strokeStyle = "#ffb062";
      context.lineWidth = 2.5;
      for (const circle of npcBlockerCircles) {
        context.beginPath();
        context.arc(circle.x, circle.y, circle.radius, 0, Math.PI * 2);
        context.stroke();
      }
      context.restore();
    };
    const drawShipFire = (time: number) => {
      if (!isShipEffectsScene(SHIP_EFFECTS_DATA, SCENE_DATA.sceneId, currentStoryChapterRef.current)) {
        shipFireRef.current?.reset();
        updateShipAmbienceRelay(false);
        updateShipFireLoop(false);
        if (shipBlockerKey) applyShipBlockers([]);
        return;
      }
      // 配置工具存檔後 SHIP_EFFECTS_DATA 會換成新的：重建特效直接套用（炸過的爆炸依旗標恢復）
      if (!shipFireRef.current || shipFireRef.current.data !== SHIP_EFFECTS_DATA) {
        const world3d = getWorld3d(SCENE_DATA.sceneId);
        shipFireRef.current = world3d
          ? createWorld3dFire(world3d, SHIP_EFFECTS_DATA)
          : new ShipFireEffect(SCENE_DATA.world.width, SHIP_EFFECTS_DATA);
      }
      const shipFire = shipFireRef.current;
      shipFire.onBoom = (boom) => {
        setStoryFlag(shipBoomFlag(boom.id), true);
        shipBoomShakeRef.current?.request();
        void audioEventManagerRef.current?.play(pickShipBoomAudioEvent(), { overlap: true }).catch(() => {});
        // 爆炸後播放指定對話（劇情多邊形台詞等已登記的對話 ID）；等待期間鎖住操作，播放中有其他對話時排隊
        if (boom.dialogueId) scheduleRegisteredStoryDialogue(boom.dialogueId, boom.dialogueDelayMs);
      };
      shipFire.onLineIgnite = (lineId) => setStoryFlag(shipFireLineFlag(lineId), true);
      const canTriggerArea = !dialoguePlaybackRef.current && !storyFlowActiveRef.current && !sceneTransitioningRef.current;
      const fireStarted = isShipFireActive(SHIP_EFFECTS_DATA, SCENE_DATA.sceneId, currentStoryChapterRef.current, hasDialogueCompleted);
      updateShipAmbienceRelay(true);
      updateShipFireLoop(true);
      shipFire.frame(context, time, {
        fireStarted,
        warpExited: storyProgressRef.current.storyFlags[CHAPTER02_WARP_EXITED_FLAG] === true,
        isLineFired: (lineId) => storyProgressRef.current.storyFlags[shipFireLineFlag(lineId)] === true,
        isBoomDone: isShipBoomDone,
        player: canTriggerArea ? playerPositionRef.current : null,
        isAreaConditionMet: (boom) => isBoomConditionMet(
          boom,
          hasDialogueCompleted,
          (questId, stageId) => questRuntimeManagerRef.current?.hasQuestReachedStage(questId, stageId) ?? false,
        ),
      });
      applyShipBlockers(shipFire.activeBlockers());
    };

    // 畫在角色之後：道具屬性文字永遠疊在角色上層
    const drawWorldItemLabels = () => {
      for (const label of worldItemLabelQueue) {
        context.save();
        context.translate(label.position.x, label.position.y + WORLD_ITEM_ICON_GROUND_OFFSET);
        context.rotate(label.rotation);
        context.scale(label.scaleX * WORLD_ITEM_ICON_SCALE, label.scaleY * WORLD_ITEM_ICON_SCALE);
        drawWorldItemLabel(context, label.item, label.highlight);
        context.restore();
      }
    };

    const stageContext = context;
    const drawWorldItemPickups = (time: number, context: CanvasRenderingContext2D = stageContext) => {
      // 外光暈與光束動態只在游標指向或角色進入互動距離（即目前的互動提示目標）時出現，約 0.12 秒淡入淡出
      const highlightElapsed = Math.max(0, Math.min(100, time - worldItemHighlightLastTime));
      worldItemHighlightLastTime = time;
      worldItemLabelQueue.length = 0;
      const pickups: {
        interactable: SceneInteractable;
        item: ItemDefinition;
        drawPosition: { x: number; y: number };
        drawRotation: number;
        drawScaleX: number;
        drawScaleY: number;
      }[] = [];
      sceneInteractablesRef.current.forEach((interactable) => {
        if (
          !interactable.position ||
          !interactable.itemId ||
          (interactable.worldItemKind === "placed" &&
            interactable.worldItemId &&
            collectedWorldItemIdsRef.current.has(interactable.worldItemId))
        ) {
          return;
        }

        const item = ITEM_BY_ID.get(interactable.itemId);
        if (!item) return;
        let drawPosition = interactable.position;
        let drawRotation = 0;
        let drawScaleX = 1;
        let drawScaleY = 1;
        if (
          interactable.worldItemKind === "dropped" &&
          interactable.worldItemId
        ) {
          const spawnMotion = worldItemSpawnMotionsRef.current.get(
            interactable.worldItemId,
          );
          if (spawnMotion) {
            const pose = getWorldItemSpawnPose(spawnMotion, time);
            drawPosition = pose.position;
            drawRotation = pose.rotation;
            drawScaleX = pose.scaleX;
            drawScaleY = pose.scaleY;
            if (
              pose.phase !== "flight" &&
              !worldItemLandingAudioPlayedRef.current.has(
                interactable.worldItemId,
              )
            ) {
              worldItemLandingAudioPlayedRef.current.add(
                interactable.worldItemId,
              );
              playOneShotAudio("worldItemLanded");
            }
            if (pose.finished) {
              worldItemSpawnMotionsRef.current.delete(interactable.worldItemId);
              worldItemLandingAudioPlayedRef.current.delete(
                interactable.worldItemId,
              );
            }
          }
        }
        pickups.push({
          interactable,
          item,
          drawPosition,
          drawRotation,
          drawScaleX,
          drawScaleY,
        });
      });

      // 依透視排序：畫面上越下方（越靠前）的道具越晚畫，圖層在上
      pickups.sort((a, b) => a.drawPosition.y - b.drawPosition.y);
      // 剛被拾取的道具：Icon 0.1 秒淡出，光暈 0.2 秒擴散淡出
      worldItemPickupFlashesRef.current = worldItemPickupFlashesRef.current.filter((flash) => {
        const progress = (time - flash.startedAt) / WORLD_ITEM_PICKUP_FLASH_DURATION_MS;
        if (progress > WORLD_ITEM_PICKUP_FLASH_SPAN) return false;
        context.save();
        context.translate(flash.position.x, flash.position.y + WORLD_ITEM_ICON_GROUND_OFFSET);
        context.scale(WORLD_ITEM_ICON_SCALE, WORLD_ITEM_ICON_SCALE);
        drawWorldItemPickupFlash(context, flash.item, time, flash.phase, Math.max(0, progress));
        context.restore();
        return true;
      });
      pickups.forEach(({
        interactable,
        item,
        drawPosition,
        drawRotation,
        drawScaleX,
        drawScaleY,
      }) => {
        // 3D 箱體 Icon（烤漆金屬）：原點為箱體接地中心，略低於道具座標，讓箱體視覺中心落在道具座標上
        context.save();
        context.translate(drawPosition.x, drawPosition.y + WORLD_ITEM_ICON_GROUND_OFFSET);
        context.rotate(drawRotation);
        context.scale(
          drawScaleX * WORLD_ITEM_ICON_SCALE,
          drawScaleY * WORLD_ITEM_ICON_SCALE,
        );
        const highlightTarget = activePromptTargetId === interactable.id ? 1 : 0;
        const previousHighlight = worldItemHighlights.get(interactable.id) ?? 0;
        const highlight = previousHighlight < highlightTarget
          ? Math.min(highlightTarget, previousHighlight + highlightElapsed / 120)
          : Math.max(highlightTarget, previousHighlight - highlightElapsed / 120);
        if (highlight > 0) worldItemHighlights.set(interactable.id, highlight);
        else worldItemHighlights.delete(interactable.id);
        const drewIcon = drawWorldItemIcon(
          context,
          item,
          time,
          getWorldItemIconPhase(interactable.worldItemId ?? interactable.id),
          highlight,
          { label: false },
        );
        context.restore();
        if (drewIcon && highlight > 0) {
          worldItemLabelQueue.push({
            item,
            position: drawPosition,
            rotation: drawRotation,
            scaleX: drawScaleX,
            scaleY: drawScaleY,
            highlight,
          });
        }
        if (drewIcon) return;

        const pulse = 0.82 + Math.sin(time / 420) * 0.12;
        const floatOffset = Math.sin(time / 620) * 2.2;
        context.save();
        context.translate(
          drawPosition.x,
          drawPosition.y + floatOffset,
        );
        context.rotate(drawRotation);
        context.scale(drawScaleX, drawScaleY);
        context.globalAlpha = 0.95;
        context.shadowColor = "#4ddcff";
        context.shadowBlur = 20 * pulse;

        if (item.id === "R0001") {
          context.fillStyle = "rgba(62, 205, 255, 0.96)";
          context.strokeStyle = "#c2f5ff";
          context.lineWidth = 1.5;
          context.beginPath();
          context.moveTo(0, -22);
          context.lineTo(12, -3);
          context.lineTo(6, 17);
          context.lineTo(-8, 13);
          context.lineTo(-13, -4);
          context.closePath();
          context.fill();
          context.stroke();

          context.fillStyle = "rgba(172, 244, 255, 0.72)";
          context.beginPath();
          context.moveTo(0, -18);
          context.lineTo(4, -2);
          context.lineTo(-2, 10);
          context.lineTo(-8, -3);
          context.closePath();
          context.fill();
        } else {
          context.fillStyle = "rgba(32, 57, 62, 0.9)";
          context.beginPath();
          context.arc(0, 0, 19, 0, Math.PI * 2);
          context.fill();
          context.fillStyle = "#dffefa";
          context.font = "700 22px system-ui";
          context.textAlign = "center";
          context.textBaseline = "middle";
          context.fillText(item.symbol, 0, 1);
        }

        context.shadowBlur = 0;
        context.fillStyle = "rgba(77, 220, 255, 0.18)";
        context.beginPath();
        context.ellipse(0, 20, 22 * pulse, 7 * pulse, 0, 0, Math.PI * 2);
        context.fill();
        context.restore();
      });
    };

    // 小地圖動作按鈕：只在顯示中才讀版面（中心對齊小地圖），尺寸或裝置類型改變才重建外觀
    let minimapActionVisible = false;
    let minimapActionShapeKey = "";
    // 顯示中的點擊範圍（未縮放半徑與角度），供畫布的 pointerdown 優先判定
    let minimapActionHit: { inner: number; outer: number; from: number; to: number } | null = null;
    const isPointInMinimapAction = (clientX: number, clientY: number) => {
      const element = minimapActionRef.current;
      if (!minimapActionVisible || !minimapActionHit || !element) return false;
      const rect = element.getBoundingClientRect();
      const scale = rect.width / Math.max(1, element.offsetWidth);
      const dx = clientX - (rect.left + rect.width / 2);
      const dy = clientY - (rect.top + rect.height / 2);
      const distance = Math.hypot(dx, dy) / scale;
      const angle = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;
      return (
        distance >= minimapActionHit.inner &&
        distance <= minimapActionHit.outer &&
        angle >= minimapActionHit.from &&
        angle <= minimapActionHit.to
      );
    };
    const syncMinimapActionButton = (active: boolean) => {
      const element = minimapActionRef.current;
      const host = element?.parentElement;
      const minimap = host?.querySelector<HTMLElement>(".minimap-hud");
      if (!element || !host || !minimap) return;
      const show =
        active &&
        !isWorldInteractionBlockedByUi() &&
        // 舊版 Safari（17.4 前）沒有 checkVisibility，視為可見
        (minimap.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) ?? true);
      if (!show) {
        if (minimapActionVisible) {
          minimapActionVisible = false;
          element.dataset.visible = "false";
        }
        return;
      }
      const radius = minimap.offsetWidth / 2;
      const large = isTabletDevice();
      const shapeKey = `${radius}:${large}`;
      if (shapeKey !== minimapActionShapeKey) {
        minimapActionShapeKey = shapeKey;
        const { size, svg, hitPath, hit } = buildMinimapActionMarkup(radius, large);
        minimapActionHit = hit;
        element.innerHTML = svg;
        element.style.width = `${size}px`;
        element.style.height = `${size}px`;
        element.style.clipPath = `path('${hitPath}')`;
      }
      const hostRect = host.getBoundingClientRect();
      const rect = minimap.getBoundingClientRect();
      element.style.left = `${rect.left - hostRect.left + rect.width / 2}px`;
      element.style.top = `${rect.top - hostRect.top + rect.height / 2}px`;
      if (!minimapActionVisible) {
        // 外觀與位置先就緒（隱藏狀態），下一個樣式計算才切成顯示，讓出現動畫一定播放
        minimapActionVisible = true;
        void element.offsetWidth;
        element.dataset.visible = "true";
      }
    };

    const syncMinimapInteractionMarker = (
      interactable: SceneInteractable,
      visible: boolean,
      opacity = 1,
      locked = false,
    ) => {
      if (!interactable.showOnMinimap) return;
      const marker = minimapInteractionMarkerRefs.current.get(interactable.id);
      if (!marker) return;
      const nextOpacity = visible
        ? String(Math.max(0, Math.min(1, opacity)))
        : "0";
      const nextLocked = locked ? "true" : "false";
      if (marker.style.opacity !== nextOpacity) marker.style.opacity = nextOpacity;
      if (marker.dataset.locked !== nextLocked) marker.dataset.locked = nextLocked;
    };

    const drawInteractionHintPoints = (time: number) => {
      const playerTarget = findInteractableTouching(
        player,
        sizeRef.current * 0.14,
        sceneInteractablesRef.current,
        collectedWorldItemIdsRef.current,
        isInteractableSelectable,
      );
      const manualSceneConnection = !playerTarget && !sceneArrivalLockedRef.current
        ? (SCENE_DATA.connections ?? []).find(
            (connection) =>
              (connection.triggerMode ?? "auto") === "manual" &&
              connection.area.length >= 3 &&
              isPlayerStandingIn(connection.id, connection.area) &&
              canActivateSceneConnection(connection),
          )
        : null;
      const activeDialogueTargetId =
        dialoguePlaybackRef.current?.interactable.id ?? null;
      const zoom = getSceneZoom(viewportWidth, viewportHeight);
      // 手機版的手型互動提示點（畫在遊戲畫面上，點它即互動）。
      // 互動多邊形：提示點的一般狀態照常繪製，可互動狀態改畫成手型（於下方提示點迴圈處理）。
      // 地上道具等沒有提示點的目標：3D Icon 照常顯示，可拾取時在道具位置額外疊一個手型提示點。
      // 桌機維持原本的提示點。
      const handHintEnabled = isMobileHudLayout();
      const nextHandHintAnchor = handHintEnabled
        ? playerTarget ??
          (manualSceneConnection
            ? sceneInteractablesRef.current.find(
                (interactable) => interactable.id === `exit:${manualSceneConnection.id}`,
              ) ?? null
            : null)
        : null;
      interactButtonAnchorId = nextHandHintAnchor?.id ?? null;
      if (nextHandHintAnchor) interactButtonFadeTarget = nextHandHintAnchor;
      if (!handHintEnabled) interactButtonFadeTarget = null;
      // 上一幀算出的手型提示可點範圍即「角色接觸可互動物件」，同步給小地圖動作按鈕
      syncMinimapActionButton(mobileHandHintHitArea !== null);
      mobileHandHintHitArea = null;
      // 目標已被拾取或移除（不在目前場景的可互動清單中）時，手型提示立即消失
      if (
        interactButtonFadeTarget &&
        interactButtonFadeTarget.id !== interactButtonAnchorId &&
        (!sceneInteractablesRef.current.some((interactable) => interactable.id === interactButtonFadeTarget?.id) ||
          (interactButtonFadeTarget.worldItemKind === "placed" &&
            interactButtonFadeTarget.worldItemId &&
            collectedWorldItemIdsRef.current.has(interactButtonFadeTarget.worldItemId)))
      ) {
        worldItemHighlights.delete(interactButtonFadeTarget.id);
        interactButtonFadeTarget = null;
      }
      const handHintTarget = interactButtonFadeTarget;
      if (handHintTarget && !handHintTarget.interactionHintPoint) {
        let anchorPoint: Point;
        let emphasis: number;
        if (handHintTarget.worldItemKind && handHintTarget.itemId && handHintTarget.position) {
          const item = ITEM_BY_ID.get(handHintTarget.itemId);
          const bounds = item ? getWorldItemIconBounds(item) : null;
          anchorPoint = {
            x: handHintTarget.position.x,
            y: handHintTarget.position.y + WORLD_ITEM_ICON_GROUND_OFFSET +
              (bounds ? ((bounds.top + bounds.bottom) / 2) * WORLD_ITEM_ICON_SCALE : 0),
          };
          // 沿用道具亮起的淡入淡出（約 0.12 秒）
          emphasis = worldItemHighlights.get(handHintTarget.id) ?? 0;
        } else {
          anchorPoint = getInteractionTweenPoint(handHintTarget);
          emphasis = handHintTarget.id === interactButtonAnchorId ? 1 : 0;
        }
        const smoothEmphasis = emphasis * emphasis * (3 - 2 * emphasis);
        const bob = Math.sin(time / 210) * (4 / zoom) * smoothEmphasis;
        context.save();
        context.translate(anchorPoint.x, anchorPoint.y + bob);
        drawMobileHandHint(context, smoothEmphasis, time, zoom);
        context.restore();
        if (handHintTarget.id === interactButtonAnchorId && smoothEmphasis > 0.5) {
          mobileHandHintHitArea = {
            x: viewportWidth / 2 + (anchorPoint.x - camera.x) * zoom,
            y: viewportHeight / 2 + (anchorPoint.y + bob - camera.y) * zoom,
            radius: MOBILE_HAND_HINT_RADIUS * getMobileUiScale() + 8,
          };
        }
        if (emphasis <= 0.001 && handHintTarget.id !== interactButtonAnchorId) interactButtonFadeTarget = null;
      }

      sceneInteractablesRef.current.forEach((interactable) => {
        const point = interactable.interactionHintPoint;
        if (!point) return;
        if (
          interactable.worldItemKind === "placed" &&
          interactable.worldItemId &&
          collectedWorldItemIdsRef.current.has(interactable.worldItemId)
        ) {
          syncMinimapInteractionMarker(interactable, false);
          return;
        }

        if (!isInteractableConditionActive(interactable)) {
          interactionHintAnimation.delete(interactable.id);
          syncMinimapInteractionMarker(interactable, false);
          return;
        }

        if (isInteractableLocked(interactable)) {
          if (!shouldShowLockedInteractionHint(interactable.interactionLimitMode)) {
            interactionHintAnimation.delete(interactable.id);
            syncMinimapInteractionMarker(interactable, false);
            return;
          }
          syncMinimapInteractionMarker(interactable, true, 1, true);
          const radius = 8 / zoom;
          context.save();
          context.translate(point.x, point.y);
          context.strokeStyle = "rgba(166, 173, 180, 0.88)";
          context.lineWidth = 3 / zoom;
          context.lineCap = "round";
          context.beginPath();
          context.moveTo(-radius, -radius);
          context.lineTo(radius, radius);
          context.moveTo(radius, -radius);
          context.lineTo(-radius, radius);
          context.stroke();
          context.restore();
          return;
        }

        const animation = interactionHintAnimation.get(interactable.id) ?? {
          opacity: 1,
          emphasis: 0,
          lastTime: time,
        };
        const elapsed = Math.max(0, Math.min(100, time - animation.lastTime));
        const targetOpacity =
          activeDialogueTargetId === interactable.id ? 0 : 1;
        const targetEmphasis =
          activePromptTargetId === interactable.id && targetOpacity > 0
            ? 1
            : 0;
        if (animation.opacity < targetOpacity) {
          animation.opacity = Math.min(
            targetOpacity,
            animation.opacity + elapsed / 100,
          );
        } else if (animation.opacity > targetOpacity) {
          animation.opacity = Math.max(
            targetOpacity,
            animation.opacity - elapsed / 100,
          );
        }
        if (animation.emphasis < targetEmphasis) {
          animation.emphasis = Math.min(
            targetEmphasis,
            animation.emphasis + elapsed / 100,
          );
        } else if (animation.emphasis > targetEmphasis) {
          animation.emphasis = Math.max(
            targetEmphasis,
            animation.emphasis - elapsed / 100,
          );
        }
        animation.lastTime = time;
        interactionHintAnimation.set(interactable.id, animation);
        syncMinimapInteractionMarker(
          interactable,
          animation.opacity > 0.001,
          animation.opacity,
        );
        if (animation.opacity <= 0.001) return;

        const emphasis =
          animation.emphasis * animation.emphasis *
          (3 - 2 * animation.emphasis);
        const breathing = 1 + Math.sin(time / 420) * 0.08;
        const activePulse = 1 + Math.sin(time / 180) * 0.035;
        const idleRadius = 6.4 * breathing;
        const activeRadius = 7.4 * 1.28 * activePulse;
        const radius =
          (idleRadius + (activeRadius - idleRadius) * emphasis) / zoom;
        const bob = Math.sin(time / 210) * (4 / zoom) * emphasis;
        const fillAlpha = 0.58 + (0.82 - 0.58) * emphasis;
        const outlineAlpha = 0.34 + (0.72 - 0.34) * emphasis;

        // 手機版可互動狀態改畫成手型提示——圓點隨亮起程度淡出，手型同步淡入
        const handReplacesHint = interactable.id === interactButtonFadeTarget?.id;
        if (handReplacesHint) {
          if (interactable.id === interactButtonAnchorId && emphasis > 0.5 && animation.opacity > 0.5) {
            mobileHandHintHitArea = {
              x: viewportWidth / 2 + (point.x - camera.x) * zoom,
              y: viewportHeight / 2 + (point.y + bob - camera.y) * zoom,
              radius: MOBILE_HAND_HINT_RADIUS * getMobileUiScale() + 8,
            };
          }
          if (emphasis <= 0.001 && interactable.id !== interactButtonAnchorId) {
            interactButtonFadeTarget = null;
          }
        }

        context.save();
        context.globalAlpha = animation.opacity * (handReplacesHint ? 1 - emphasis : 1);
        context.translate(point.x, point.y + bob);
        {
          context.shadowColor = "rgba(255, 255, 255, 0.82)";
          context.shadowBlur = (12 + (18 - 12) * emphasis) / zoom;
          context.fillStyle = `rgba(255, 255, 255, ${fillAlpha})`;
          context.beginPath();
          context.arc(0, 0, radius, 0, Math.PI * 2);
          context.fill();

          context.shadowBlur = 0;
          context.strokeStyle = `rgba(255, 255, 255, ${outlineAlpha})`;
          context.lineWidth = 1.2 / zoom;
          context.beginPath();
          context.arc(0, 0, radius * 1.85, 0, Math.PI * 2);
          context.stroke();
        }
        if (handReplacesHint) {
          context.globalAlpha = animation.opacity;
          drawMobileHandHint(context, emphasis, time, zoom);
        }

        const interactionName = interactable.label.trim();
        if (interactionName && emphasis > 0.001) {
          const labelOffset = 50 / zoom;
          context.globalAlpha = animation.opacity * emphasis;
          if (
            interactable.id === CAMP_POWER_RESONATOR_INTERACTION_ID ||
            interactable.id === "interaction-022"
          ) {
            const powerValue = campPowerStateRef.current.current;
            const columns = 10;
            const rows = 5;
            const powerUiScale = 1.2;
            const cellWidth = (8 * powerUiScale) / zoom;
            const cellHeight = (5 * powerUiScale) / zoom;
            const cellGap = (2 * powerUiScale) / zoom;
            const gridWidth =
              columns * cellWidth + (columns - 1) * cellGap;
            const gridHeight = rows * cellHeight + (rows - 1) * cellGap;
            const gridLeft = -gridWidth / 2;
            const gridTop = -120 / zoom;

            context.font = `700 ${(11 * powerUiScale) / zoom}px Consolas, monospace`;
            context.textAlign = "center";
            context.textBaseline = "bottom";
            context.lineWidth = 2.4 / zoom;
            context.strokeStyle = "rgba(3, 12, 17, 0.88)";
            context.strokeText(
              `營地電力 ${powerValue}/${CAMP_POWER_CAPACITY}`,
              0,
              gridTop - (5 * powerUiScale) / zoom,
            );
            context.fillStyle = "rgba(119, 242, 239, 0.98)";
            context.fillText(
              `營地電力 ${powerValue}/${CAMP_POWER_CAPACITY}`,
              0,
              gridTop - (5 * powerUiScale) / zoom,
            );

            for (let index = 0; index < CAMP_POWER_CAPACITY; index += 1) {
              const column = index % columns;
              const row = Math.floor(index / columns);
              const x = gridLeft + column * (cellWidth + cellGap);
              const y = gridTop + row * (cellHeight + cellGap);
              context.beginPath();
              context.rect(x, y, cellWidth, cellHeight);
              context.fillStyle =
                index < powerValue
                  ? "rgba(74, 239, 232, 0.96)"
                  : "rgba(5, 28, 34, 0.82)";
              context.fill();
              context.strokeStyle =
                index < powerValue
                  ? "rgba(186, 255, 251, 0.94)"
                  : "rgba(82, 177, 181, 0.46)";
              context.lineWidth = 0.8 / zoom;
              context.stroke();
            }

            context.strokeStyle = "rgba(77, 221, 223, 0.56)";
            context.lineWidth = 1 / zoom;
            context.strokeRect(
              gridLeft - (5 * powerUiScale) / zoom,
              gridTop - (5 * powerUiScale) / zoom,
              gridWidth + (10 * powerUiScale) / zoom,
              gridHeight + (10 * powerUiScale) / zoom,
            );
          }
          context.font = `600 ${16 / zoom}px "Microsoft JhengHei UI", system-ui, sans-serif`;
          context.textAlign = "center";
          context.textBaseline = "bottom";
          context.lineJoin = "round";
          context.lineWidth = 3 / zoom;
          context.strokeStyle = "rgba(5, 12, 18, 0.82)";
          context.strokeText(interactionName, 0, -labelOffset);
          context.shadowColor = "rgba(255, 255, 255, 0.48)";
          context.shadowBlur = 6 / zoom;
          context.fillStyle = "rgba(255, 255, 255, 0.98)";
          context.fillText(interactionName, 0, -labelOffset);
        }
        context.restore();
      });
    };

    const drawSceneCollision = () => {
      if (!showSceneCollisionRef.current) return;

      context.save();
      context.setLineDash([9, 7]);
      context.lineWidth = 2.5;

      context.fillStyle = "rgba(73, 255, 115, 0.12)";
      context.strokeStyle = "#65ff88";
      NAV_REGIONS.forEach((region) => {
        tracePolygon(context, region);
        context.fill();
        context.stroke();
      });

      context.fillStyle = "rgba(255, 80, 80, 0.16)";
      context.strokeStyle = "#ff6565";
      SCENE_COLLIDERS.forEach((collider) => {
        if (collider.kind === "circle") {
          context.beginPath();
          context.arc(
            collider.x,
            collider.y,
            collider.radius,
            0,
            Math.PI * 2,
          );
        } else {
          tracePolygon(context, collider.points);
        }
        context.fill();
        context.stroke();
      });

      context.fillStyle = "rgba(255, 226, 55, 0.16)";
      context.strokeStyle = "#ffe347";
      sceneInteractablesRef.current.forEach((interactable) => {
        if (
          interactable.worldItemKind === "placed" &&
          interactable.worldItemId &&
          collectedWorldItemIdsRef.current.has(interactable.worldItemId)
        ) {
          return;
        }
        if (!interactable.points || interactable.points.length < 3) return;
        tracePolygon(context, interactable.points);
        context.fill();
        context.stroke();
        getInteractionPoints(interactable).forEach((interactionPoint) => {
          context.beginPath();
          context.arc(interactionPoint.x, interactionPoint.y, 8, 0, Math.PI * 2);
          context.fill();
          context.stroke();
        });
      });

      SCENE_MOVEMENT_GUIDES.forEach((guide) => {
        if (guide.points.length < 2) return;
        context.beginPath();
        context.moveTo(guide.points[0].x, guide.points[0].y);
        guide.points.slice(1).forEach((point) => context.lineTo(point.x, point.y));
        context.setLineDash([]);
        context.lineCap = "round";
        context.lineJoin = "round";
        context.lineWidth = guide.width ?? 36;
        context.strokeStyle = "rgba(90, 205, 255, 0.18)";
        context.stroke();

        context.beginPath();
        context.moveTo(guide.points[0].x, guide.points[0].y);
        guide.points.slice(1).forEach((point) => context.lineTo(point.x, point.y));
        context.setLineDash([8, 6]);
        context.lineWidth = 2.5;
        context.strokeStyle = "#5cdaff";
        context.stroke();

        const drawArrowhead = (tip: Point, direction: Point) => {
          const size = 13;
          const perpendicular = { x: -direction.y, y: direction.x };
          context.beginPath();
          context.moveTo(tip.x, tip.y);
          context.lineTo(
            tip.x - direction.x * size + perpendicular.x * size * 0.55,
            tip.y - direction.y * size + perpendicular.y * size * 0.55,
          );
          context.lineTo(
            tip.x - direction.x * size - perpendicular.x * size * 0.55,
            tip.y - direction.y * size - perpendicular.y * size * 0.55,
          );
          context.closePath();
          context.fillStyle = "#5cdaff";
          context.fill();
        };
        const first = guide.points[0];
        const second = guide.points[1];
        const last = guide.points[guide.points.length - 1];
        const beforeLast = guide.points[guide.points.length - 2];
        const firstLength = Math.max(Math.hypot(first.x - second.x, first.y - second.y), Number.EPSILON);
        const lastLength = Math.max(Math.hypot(last.x - beforeLast.x, last.y - beforeLast.y), Number.EPSILON);
        drawArrowhead(first, {
          x: (first.x - second.x) / firstLength,
          y: (first.y - second.y) / firstLength,
        });
        drawArrowhead(last, {
          x: (last.x - beforeLast.x) / lastLength,
          y: (last.y - beforeLast.y) / lastLength,
        });
      });

      context.restore();
    };

    const drawPlayer = () => {
      const renderedHeight = sizeRef.current;
      const radius = renderedHeight * 0.14;
      let activeWalkElapsedSeconds = 0;
      let activeWalkReferenceFps = N_WALK_REFERENCE_FPS;
      let activeWalkFrameCount = N_WALK_FRAME_SOURCES.length;
      let activeWalkSprites = nWalkSprites;

      switch (currentFacing) {
        case "NE":
          activeWalkElapsedSeconds = neWalkElapsedSeconds;
          activeWalkReferenceFps = NE_WALK_REFERENCE_FPS;
          activeWalkFrameCount = NE_WALK_FRAME_SOURCES.length;
          activeWalkSprites = neWalkSprites;
          break;
        case "NW":
          activeWalkElapsedSeconds = nwWalkElapsedSeconds;
          activeWalkReferenceFps = NW_WALK_REFERENCE_FPS;
          activeWalkFrameCount = NW_WALK_FRAME_SOURCES.length;
          activeWalkSprites = nwWalkSprites;
          break;
        case "E":
          activeWalkElapsedSeconds = eWalkElapsedSeconds;
          activeWalkReferenceFps = E_WALK_REFERENCE_FPS;
          activeWalkFrameCount = E_WALK_FRAME_SOURCES.length;
          activeWalkSprites = eWalkSprites;
          break;
        case "S":
          activeWalkElapsedSeconds = sWalkElapsedSeconds;
          activeWalkReferenceFps = S_WALK_REFERENCE_FPS;
          activeWalkFrameCount = S_WALK_FRAME_SOURCES.length;
          activeWalkSprites = sWalkSprites;
          break;
        case "SE":
          activeWalkElapsedSeconds = seWalkElapsedSeconds;
          activeWalkReferenceFps = SE_WALK_REFERENCE_FPS;
          activeWalkFrameCount = SE_WALK_FRAME_SOURCES.length;
          activeWalkSprites = seWalkSprites;
          break;
        case "SW":
          activeWalkElapsedSeconds = swWalkElapsedSeconds;
          activeWalkReferenceFps = SW_WALK_REFERENCE_FPS;
          activeWalkFrameCount = SW_WALK_FRAME_SOURCES.length;
          activeWalkSprites = swWalkSprites;
          break;
        case "W":
          activeWalkElapsedSeconds = wWalkElapsedSeconds;
          activeWalkReferenceFps = W_WALK_REFERENCE_FPS;
          activeWalkFrameCount = W_WALK_FRAME_SOURCES.length;
          activeWalkSprites = wWalkSprites;
          break;
        case "N":
        default:
          activeWalkElapsedSeconds = nWalkElapsedSeconds;
          activeWalkSprites = nWalkSprites;
          break;
      }

      const walkFrame =
        activeWalkFrameCount > 0
          ? Math.floor(activeWalkElapsedSeconds * activeWalkReferenceFps) %
            activeWalkFrameCount
          : 0;
      const walkSprite =
        wasMoving && activeWalkSprites.length === activeWalkFrameCount
          ? activeWalkSprites[walkFrame]
          : null;
      const sprite = walkSprite ?? sprites.get(currentFacing);
      const renderedWidth = sprite
        ? renderedHeight * (sprite.width / Math.max(1, sprite.height))
        : renderedHeight;
      const trackedBootAnchors = walkSprite
        ? walkBootShadowFrames[currentFacing]?.[walkFrame] ?? null
        : idleBootShadowFrames.get(currentFacing) ?? null;
      // 腳底影子與 NPC 共用同一套繪製（drawSceneCharacters 也用這個函式）
      drawCharacterGroundShadow(context, {
        footX: player.x,
        footY: player.y,
        size: renderedHeight,
        box: {
          left: player.x - renderedWidth / 2,
          top: player.y - renderedHeight,
          width: renderedWidth,
          height: renderedHeight,
        },
        tuning: playerShadowTuningRef.current[currentFacing],
        bootAnchors: trackedBootAnchors,
      });

      if (sprite) {
        drawTransparentCharacterSprite(context, sprite,
          player.x - renderedWidth / 2, player.y - renderedHeight, renderedWidth, renderedHeight);
      } else {
        context.fillStyle = "#7be0d4";
        context.beginPath();
        context.arc(player.x, player.y - radius, radius, 0, Math.PI * 2);
        context.fill();
      }

      if (showPlayerCollisionRef.current) {
        context.save();
        context.setLineDash([8, 6]);
        context.strokeStyle = "#62e9ff";
        context.lineWidth = 2.5;
        context.beginPath();
        context.arc(
          player.x,
          player.y - radius,
          radius,
          0,
          Math.PI * 2,
        );
        context.stroke();
        context.restore();
      }
    };

    const drawPlayerStatuses = (time: number) => {
      const statuses = getCharacterStatuses(survivalStateRef.current.values);
      if (statuses.length === 0) return;
      const zoom = getSceneZoom(viewportWidth, viewportHeight);
      const fontSize = 14 / zoom;
      const rowHeight = 19 / zoom;
      const pulse = 1 + Math.sin(time / 430) * 0.055;
      context.save();
      context.translate(player.x, player.y - getCharacterHeight() - 14 / zoom);
      context.scale(pulse, pulse);
      context.font = `700 ${fontSize}px "Segoe UI", "Noto Sans TC", sans-serif`;
      context.textAlign = "center";
      context.textBaseline = "bottom";
      context.lineJoin = "round";
      context.lineWidth = 3 / zoom;
      statuses.forEach((status, index) => {
        const y = -((statuses.length - index - 1) * rowHeight);
        context.globalAlpha = 0.82 + Math.sin(time / 430 + index * 0.8) * 0.15;
        context.strokeStyle = "rgba(5, 12, 17, 0.9)";
        context.strokeText(status.label, 0, y);
        context.fillStyle = status.color;
        context.fillText(status.label, 0, y);
      });
      context.restore();
    };

    const drawTouchEffect = (time: number) => {
      if (!touchEffect) return;

      const elapsed = time - touchEffect.startedAt;
      if (elapsed >= TOUCH_EFFECT_DURATION_MS) {
        touchEffect = null;
        return;
      }

      if (!touchEffect.reachable && !touchEffect.denialAudioPlayed) {
        touchEffect.denialAudioPlayed = true;
        playOneShotAudio("interactionDenied");
      }

      drawGameTapEffect(context, touchEffect.point.x, touchEffect.point.y,
        clamp(elapsed / TOUCH_EFFECT_DURATION_MS, 0, 1), touchEffect.reachable);
    };

    const touchJoystickView = createTouchJoystickView(canvas.parentElement!);
    const drawTouchJoystick = (_time: number) => {
      touchJoystickView.update(
        touchJoystickVisible && !isWorldInteractionBlockedByUi(),
        touchJoystick.origin.x, touchJoystick.origin.y,
        touchJoystick.knob.x - touchJoystick.origin.x,
        touchJoystick.knob.y - touchJoystick.origin.y,
      );
    };

    const drawPointerCursor = (time: number) => {
      if (
        cursorOwnership.owner === "directional" || cursorOwnership.owner === "touch" ||
        !virtualCursorControlsEnabledRef.current ||
        !virtualCursorVisible
      ) {
        return;
      }

      // Rendering is a second safety boundary: repair lost DOM attributes or
      // newly opened overlays before allowing a gamepad cursor onto the canvas.
      if (cursorOwnership.owner === "gamepad" &&
        !cursorPresentation.reconcile("gamepad", cursorOwnership.lastMouse)) return;

      drawGamePointerCursor(cursorContext, virtualCursor.x, virtualCursor.y, time, Boolean(dialoguePlaybackRef.current));
    };

    const drawHeldPointerIndicator = (time: number) => {
      if (!heldPointerContinuous || !heldPointerScreen) return;

      drawGameHeldPointerIndicator(context, heldPointerScreen.x, heldPointerScreen.y, time);
    };

    // Approved mouse variant 5, copied directly from the confirmed SVG preview.
    const mouseLeftPromptImage = new Image();
    mouseLeftPromptImage.src = uiAssetUrl("input/mouse-left.svg");
    const drawMouseLeftClickIcon = (
      left: number,
      top: number,
      width = 20,
      height = 25,
    ) => {
      if (mouseLeftPromptImage.complete && mouseLeftPromptImage.naturalWidth > 0) {
        // Trim the preview padding while retaining the prompt's existing dimensions.
        context.drawImage(mouseLeftPromptImage, 6, 2, 28, 36, left, top, width, height);
      }
    };

    const gamepadPromptImage = new Image();
    gamepadPromptImage.src = getGamepadGlyphUrl("A");

    // The approved preview is a CSS surface so backdrop blur samples the world.
    const operationHint = document.createElement("div");
    operationHint.className = "world-operation-hint";
    operationHint.hidden = true;
    operationHint.setAttribute("aria-hidden", "true");
    operationHint.innerHTML = '<div class="hint-shell"><span class="hud-frame-art"><span class="hud-frame-glow"></span></span><span class="hint-texture"></span><span>按</span><span class="hint-input"><img alt="" /></span><span class="hint-copy"><span class="hint-action"></span> <strong></strong></span></div>';
    canvas.parentElement?.appendChild(operationHint);
    const hintInput = operationHint.querySelector<HTMLElement>(".hint-input")!;
    const hintImage = hintInput.querySelector<HTMLImageElement>("img")!;
    const hintAction = operationHint.querySelector<HTMLElement>(".hint-action")!;
    const hintTarget = operationHint.querySelector<HTMLElement>("strong")!;
    const hintKey = document.createElement("span");
    hintKey.className = "hint-key";
    hintInput.appendChild(hintKey);
    // 手機版身體接觸互動時，以手型＋箱子圖示取代 [E]（同手型互動提示點的圖案，不含外圈）
    const hintHand = document.createElement("span");
    hintHand.className = "hint-hand";
    hintHand.hidden = true;
    hintHand.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path class="hint-hand-palm" transform="matrix(-0.039931 0 0 -0.039931 23.5 21.445)" d="${MOBILE_HAND_HINT_HAND_PATH}"/><g class="hint-hand-box" transform="translate(4.2 9.3) scale(0.65)">${MOBILE_HAND_HINT_BOX_PATHS.map((d) => `<path d="${d}"/>`).join("")}</g></svg>`;
    hintInput.appendChild(hintHand);

    const drawPromptPill = (
      centerX: number,
      topY: number,
      verb: string,
      targetLabel: string,
      interactionKeyLabel: string | null,
      showMouseLeftIcon = false,
    ) => {
      const showGamepadIcon = activeInputMode === "gamepad" && interactionKeyLabel === "A";
      const action = `進行${verb}`;
      if (hintAction.textContent !== action) hintAction.textContent = action;
      if (hintTarget.textContent !== targetLabel) hintTarget.textContent = targetLabel;
      const keyText = interactionKeyLabel ? `[${interactionKeyLabel}]` : "";
      if (hintKey.textContent !== keyText) hintKey.textContent = keyText;
      // 行動裝置版：身體接觸互動（顯示按鍵的提示）改用手型＋箱子圖示
      const showHandIcon =
        !showMouseLeftIcon && !showGamepadIcon && interactionKeyLabel !== null && isMobileHudLayout();
      hintInput.className = showMouseLeftIcon ? "hint-input mouse-crop" : showGamepadIcon ? "hint-input hint-gamepad" : "hint-input";
      hintImage.hidden = !showMouseLeftIcon && !showGamepadIcon;
      hintKey.hidden = showMouseLeftIcon || showGamepadIcon || showHandIcon;
      hintHand.hidden = !showHandIcon;
      const source = showMouseLeftIcon ? mouseLeftPromptImage.src : gamepadPromptImage.src;
      if (!hintImage.hidden && hintImage.src !== source) hintImage.src = source;
      operationHint.hidden = false;
      operationHint.style.maxWidth = `${Math.max(1, viewportWidth - 16)}px`;
      const width = operationHint.offsetWidth;
      const height = operationHint.offsetHeight;
      operationHint.style.left = `${clamp(centerX - width / 2, 8, Math.max(8, viewportWidth - width - 8))}px`;
      operationHint.style.top = `${clamp(topY, 8, Math.max(8, viewportHeight - height - 8))}px`;
    };

    const drawPlayerInfoFloats = (time: number) => {
      playerInfoFloatsRef.current = prunePlayerInfoFloats(
        playerInfoFloatsRef.current,
        time,
      );
      if (playerInfoFloatsRef.current.length === 0) return;

      const zoom = getSceneZoom(viewportWidth, viewportHeight);
      const statuses = getCharacterStatuses(survivalStateRef.current.values);
      const fontSize = 18 / zoom;
      const rowHeight = 24;
      const anchorY =
        player.y -
        getCharacterHeight() -
        (24 + statuses.length * 19) / zoom;
      const visuals = getPlayerInfoFloatVisuals(
        playerInfoFloatsRef.current,
        time,
        rowHeight,
      );

      context.save();
      context.font = `800 ${fontSize}px "Segoe UI", "Noto Sans TC", sans-serif`;
      context.textBaseline = "bottom";
      context.textAlign = "left";
      context.lineJoin = "round";
      context.lineWidth = 3 / zoom;

      for (const visual of visuals) {
        if (visual.opacity <= 0) continue;
        const widths = visual.entry.segments.map((segment) =>
          context.measureText(segment.text).width,
        );
        const totalWidth = widths.reduce((sum, width) => sum + width, 0);

        context.save();
        context.globalAlpha = visual.opacity;
        context.translate(
          player.x,
          anchorY + visual.yOffset / zoom,
        );
        context.scale(visual.scale, visual.scale);
        let x = -totalWidth / 2;
        for (let index = 0; index < visual.entry.segments.length; index += 1) {
          const segment = visual.entry.segments[index];
          context.strokeStyle = "rgba(3, 10, 14, 0.94)";
          context.strokeText(segment.text, x, 0);
          context.fillStyle = getPlayerInfoFloatToneColor(segment.tone);
          context.fillText(segment.text, x, 0);
          x += widths[index];
        }
        context.restore();
      }
      context.restore();
    };

    const drawInteractionRequirementFloats = (time: number) => {
      interactionRequirementFloatsRef.current = prunePlayerInfoFloats(
        interactionRequirementFloatsRef.current,
        time,
        getPlayerInfoFloatTotalMs(INTERACTION_REQUIREMENT_FLOAT_MOTION),
      );
      const anchor = interactionRequirementFloatAnchorRef.current;
      if (!anchor || interactionRequirementFloatsRef.current.length === 0) {
        if (interactionRequirementFloatsRef.current.length === 0) {
          interactionRequirementFloatAnchorRef.current = null;
        }
        return;
      }

      const zoom = getSceneZoom(viewportWidth, viewportHeight);
      const fontSize = 16 / zoom;
      const rowHeight = 24;
      const anchorY = anchor.y - 44 / zoom;
      const visuals = getPlayerInfoFloatVisuals(
        interactionRequirementFloatsRef.current,
        time,
        rowHeight,
        INTERACTION_REQUIREMENT_FLOAT_MOTION,
      );

      context.save();
      context.font = `800 ${fontSize}px "Segoe UI", "Noto Sans TC", sans-serif`;
      context.textBaseline = "bottom";
      context.textAlign = "left";
      context.lineJoin = "round";
      context.lineWidth = 3 / zoom;

      for (const visual of visuals) {
        if (visual.opacity <= 0) continue;
        const widths = visual.entry.segments.map((segment) =>
          context.measureText(segment.text).width,
        );
        const totalWidth = widths.reduce((sum, width) => sum + width, 0);

        context.save();
        context.globalAlpha = visual.opacity;
        context.translate(anchor.x, anchorY + visual.yOffset / zoom);
        context.scale(visual.scale, visual.scale);
        let x = -totalWidth / 2;
        for (let index = 0; index < visual.entry.segments.length; index += 1) {
          const segment = visual.entry.segments[index];
          context.strokeStyle = "rgba(3, 10, 14, 0.94)";
          context.strokeText(segment.text, x, 0);
          context.fillStyle = getPlayerInfoFloatToneColor(segment.tone);
          context.fillText(segment.text, x, 0);
          x += widths[index];
        }
        context.restore();
      }
      context.restore();
    };

    const getInteractionPromptTargetLabel = (target: SceneInteractable) =>
      target.label.trim();

    const drawInteractionPrompts = () => {
      operationHint.hidden = true;
      if (isWorldInteractionBlockedByUi()) {
        activePromptOwner = null;
        activePromptTargetId = null;
        previousPlayerPromptTargetId = null;
        previousCursorPromptTargetId = null;
        return;
      }
      const radius = sizeRef.current * 0.14;
      const foundPlayerTarget = findInteractableTouching(
        player,
        radius,
        sceneInteractablesRef.current,
        collectedWorldItemIdsRef.current,
        isInteractableSelectable,
      );
      const foundCursorTarget = virtualCursorVisible
        ? findInteractableAt(
            screenToWorld(virtualCursor),
            sceneInteractablesRef.current,
            collectedWorldItemIdsRef.current,
            isInteractableSelectable,
            isPointOnBoundNpcBody,
          )
        : null;
      const playerTarget = foundPlayerTarget && !isInteractableLocked(foundPlayerTarget)
        ? foundPlayerTarget
        : null;
      const cursorTarget = foundCursorTarget && !isInteractableLocked(foundCursorTarget)
        ? foundCursorTarget
        : null;
      const playerTargetId = playerTarget?.id ?? null;
      const cursorTargetId = cursorTarget?.id ?? null;

      if (playerTargetId && playerTargetId !== previousPlayerPromptTargetId) {
        activePromptOwner = "player";
      }
      if (cursorTargetId && cursorTargetId !== previousCursorPromptTargetId) {
        activePromptOwner = "cursor";
      }

      if (activePromptOwner === "player" && !playerTarget) {
        activePromptOwner = cursorTarget ? "cursor" : null;
      } else if (activePromptOwner === "cursor" && !cursorTarget) {
        activePromptOwner = playerTarget ? "player" : null;
      } else if (!activePromptOwner) {
        activePromptOwner = cursorTarget ? "cursor" : playerTarget ? "player" : null;
      }

      previousPlayerPromptTargetId = playerTargetId;
      previousCursorPromptTargetId = cursorTargetId;
      activePromptTargetId =
        activePromptOwner === "player"
          ? playerTargetId
          : activePromptOwner === "cursor"
            ? cursorTargetId
            : null;
      if (dialoguePlaybackRef.current) return;

      if (activePromptOwner === "player" && playerTarget) {
        const zoom = getSceneZoom(viewportWidth, viewportHeight);
        const screenX = viewportWidth / 2 + (player.x - camera.x) * zoom;
        const screenY = viewportHeight / 2 + (player.y - camera.y) * zoom;
        drawPromptPill(
          screenX,
          screenY + 18,
          playerTarget.verb ?? "互動",
          getInteractionPromptTargetLabel(playerTarget),
          activeInteractionKeyLabel,
        );
      }

      if (activePromptOwner === "cursor" && cursorTarget) {
        if (activeInputMode === "gamepad") {
          drawPromptPill(
            virtualCursor.x,
            virtualCursor.y - 64,
            cursorTarget.verb ?? "互動",
            getInteractionPromptTargetLabel(cursorTarget),
            "A",
          );
        } else {
          drawPromptPill(
            virtualCursor.x,
            virtualCursor.y - 64,
            cursorTarget.verb ?? "互動",
            getInteractionPromptTargetLabel(cursorTarget),
            null,
            true,
          );
        }
      }
    };

    const updateFootstepAudio = (
      movementSpeed: number,
      deltaTime: number,
    ) => {
      if (movementSpeed < FOOTSTEP_MIN_MOVEMENT_SPEED || document.hidden) {
        stopFootsteps();
        return;
      }

      const isStartingFootsteps = !footstepShouldPlay;
      footstepShouldPlay = true;
      const targetPlaybackRate = clamp(
        (movementSpeed / FOOTSTEP_REFERENCE_SPEED) *
          FOOTSTEP_REFERENCE_PLAYBACK_RATE,
        0.5,
        3.2,
      );
      if (isStartingFootsteps) {
        footstepAudio.currentTime = 0;
        footstepPlaybackRate = targetPlaybackRate;
      } else {
        const playbackRateSmoothing = 1 - Math.exp(-deltaTime * 9);
        footstepPlaybackRate +=
          (targetPlaybackRate - footstepPlaybackRate) * playbackRateSmoothing;
      }
      footstepAudio.playbackRate = footstepPlaybackRate;
      requestFootstepPlayback();
    };

    const update = (deltaTime: number, survivalDeltaSeconds: number) => {
      if (sceneStreamTransition) {
        settleNaturalSurvival();
        sceneStreamTransition.elapsedSeconds = Math.min(
          sceneStreamTransition.durationSeconds,
          sceneStreamTransition.elapsedSeconds + deltaTime,
        );
        if (
          sceneStreamTransition.elapsedSeconds >=
          sceneStreamTransition.durationSeconds
        ) {
          const completedTransition = sceneStreamTransition;
          const targetLayout = getSceneWorldLayout(completedTransition.targetScene);
          activateSceneRuntime(completedTransition.targetScene);
          sceneEntryCollectedItemPointIdsRef.current.clear();
          player.x = completedTransition.targetEntry.x;
          player.y = completedTransition.targetEntry.y;
          playerPositionRef.current = { x: player.x, y: player.y };
          currentFacing = completedTransition.targetFacing;
          playerFacingRef.current = completedTransition.targetFacing;
          camera.x = completedTransition.targetCameraGlobal.x - targetLayout.x;
          camera.y = completedTransition.targetCameraGlobal.y - targetLayout.y;
          sceneArrivalLockedRef.current = true;
          sceneArrivalLockOrigin = {
            x: completedTransition.targetEntry.x,
            y: completedTransition.targetEntry.y,
          };
          refreshActiveSceneRuntime();
          setFacing(completedTransition.targetFacing);
          setCurrentSceneId(completedTransition.targetScene.sceneId);
          sceneStreamTransition = null;
          const finishTransfer = () => {
            sceneTransitioningRef.current = false;
            const connection = completedTransition.sourceScene.connections?.find(c => c.id === completedTransition.sourceConnectionId);
            if (connection?.completionDialogue?.lines?.some(line => line.text.trim())) {
              openDialogue({ id: `exit:${connection.id}`, label: connection.label, type: "dialogue", shape: "polygon", points: [] }, undefined, connection.completionDialogue);
            }
          };
          if (completedTransition.blackout) {
            fadeBlackScreen(0, 300, finishTransfer);
          } else {
            finishTransfer();
          }
          // Only notify after actual arrival, before the scene-change autosave.
          // UUIDs avoid replay collisions when a saved session resets local counters.
          questRuntimeManagerRef.current?.handleEvent({
            type: "sceneTransferCompleted",
            targetId: completedTransition.targetScene.sceneId,
            sourceSceneId: completedTransition.sourceScene.sceneId,
            sourceConnectionId: completedTransition.sourceConnectionId,
            eventId: `scene-transfer:${crypto.randomUUID()}`,
          });
          window.setTimeout(() => requestPortableAutosaveRef.current("scene-changed"), 0);
        }
        return;
      }

      if (sceneTransitioningRef.current) return;
      const movementStart = { x: player.x, y: player.y };
      const keyboardHorizontal =
        Number(pressedKeys.has("d") || pressedKeys.has("arrowright")) -
        Number(pressedKeys.has("a") || pressedKeys.has("arrowleft"));
      const keyboardVertical =
        Number(pressedKeys.has("s") || pressedKeys.has("arrowdown")) -
        Number(pressedKeys.has("w") || pressedKeys.has("arrowup"));

      if (heldPointerScreen) {
        heldPointerDuration += deltaTime;
        if (
          !heldPointerContinuous &&
          heldPointerDuration >= POINTER_HOLD_INDICATOR_DELAY_SECONDS
        ) {
          heldPointerContinuous = true;
          touchEffect = null;
        }

        heldPointerRetargetElapsed += deltaTime;
        if (
          heldPointerRetargetElapsed >= POINTER_RETARGET_INTERVAL_SECONDS
        ) {
          heldPointerRetargetElapsed = 0;
          assignHeldPointerAction(false);
        }
      }

      const browserGamepadInput = getGamepadInput();
      const nativeGamepadInput = getNativeGamepadInput(
        nativeGamepadRef.current,
      );
      if (busCardOpenRef.current || navTerminalOpenRef.current) {
        // Transfer browser AND native controller input; never let the same press reach the map.
        const embeddedFrame = busCardOpenRef.current ? busCardFrameRef.current : navTerminalFrameRef.current;
        const embeddedChannel = busCardOpenRef.current ? "echoes-bus-card" : NAV_TERMINAL_MESSAGE_CHANNEL;
        const pad = browserGamepadInput.connected ? browserGamepadInput : nativeGamepadInput;
        const buttons = Array.from({ length: 16 }, () => ({ pressed: false }));
        buttons[0].pressed = pad.confirmPressed;
        buttons[1].pressed = pad.backPressed;
        buttons[12].pressed = pad.dpadY < 0;
        buttons[13].pressed = pad.dpadY > 0;
        buttons[14].pressed = pad.dpadX < 0;
        buttons[15].pressed = pad.dpadX > 0;
        embeddedFrame?.contentWindow?.postMessage({ channel: embeddedChannel, type: "gamepad",
          pad: pad.connected ? { axes: [pad.stickX, pad.stickY], buttons } : null }, window.location.origin);
        gamepadHandoffGate.requireNeutral();
        pressedKeys.clear();
        pendingInteraction = null;
        autoPath = [];
        autoDestination = null;
        lockedAutoMovementGuideId = null;
        bypassedAutoMovementGuideId = null;
        heldPointerScreen = null;
        virtualCursorVisible = false;
        deactivateGamepadCursor();
        updateFootstepAudio(0, deltaTime);
        return;
      }
      if (starCardsInputRearmRef.current) {
        gamepadHandoffGate.requireNeutral();
        starCardsInputRearmRef.current = false;
      }
      const gamepadInput = gamepadHandoffGate.filter(browserGamepadInput.connected
        ? browserGamepadInput
        : nativeGamepadInput);
      if (starshipInteractionMenuInputRearmRef.current) {
        const hasHeldMenuInput =
          Math.abs(gamepadInput.stickX) > 0.2 ||
          Math.abs(gamepadInput.stickY) > 0.2 ||
          Math.abs(gamepadInput.dpadX) > 0 ||
          Math.abs(gamepadInput.dpadY) > 0 ||
          gamepadInput.actionPressed ||
          gamepadInput.confirmPressed ||
          gamepadInput.backPressed ||
          gamepadInput.startPressed ||
          gamepadInput.selectPressed;
        if (hasHeldMenuInput) {
          virtualCursorVisible = false;
          deactivateGamepadCursor();
          setGamepadInputCursorHidden(true);
        } else {
          starshipInteractionMenuInputRearmRef.current = false;
          if (starshipInteractionControlModeRef.current === "cursor") {
            virtualCursorVisible = true;
            activateGamepadCursor();
            setGamepadInputCursorHidden(true);
          } else {
            virtualCursorVisible = false;
            deactivateGamepadCursor();
            setGamepadInputCursorHidden(
              starshipInteractionControlModeRef.current !== "pointer",
            );
          }
        }
        updateFootstepAudio(0, deltaTime);
        return;
      }
      const acceleratedWalkActive =
        pressedKeys.has("shift") || gamepadInput.acceleratePressed;
      const effectiveMovementSpeed =
        speedRef.current *
        getSurvivalSpeedMultiplier(survivalStateRef.current.values) *
        (acceleratedWalkActive ? ACCELERATED_WALK_SPEED_MULTIPLIER : 1);
      const inventoryDirectionActive = Math.abs(gamepadInput.dpadX) > 0 || Math.abs(gamepadInput.dpadY) > 0 ||
        Math.abs(gamepadInput.stickX) >= 0.65 || Math.abs(gamepadInput.stickY) >= 0.65;
      const cursorInputLength = Math.hypot(gamepadInput.cursorX, gamepadInput.cursorY);
      const starCardsDirectionalInputActive = starCardsOpenRef.current &&
        gamepadInput.connected && inventoryDirectionActive;
      // Directional input wins even if the right stick is still held. Require
      // its release before allowing the shared cursor to take ownership again.
      if (!starCardsOpenRef.current) starCardsCursorRearmRequired = false;
      else if (starCardsDirectionalInputActive) {
        starCardsCursorRearmRequired = true;
        activateDirectionalCursor();
      } else if (cursorInputLength <= 0.1) starCardsCursorRearmRequired = false;
      if (cursorInputLength <= 0.1) sharedCursorRearmRequired = false;
      const dialogueHistoryRightStickActive =
        dialogueHistoryOpenRef.current &&
        hasDialogueHistoryRightStickInput(gamepadInput.cursorY);
      if (cursorInputLength <= 0.1) inventoryCursorRearmRequiredRef.current = false;
      if (!inventoryDirectionActive) inventoryDirectionRearmRequiredRef.current = false;
      // A held control is not a new takeover after the mouse or a modal has
      // claimed input. Require a fresh press or a stick returning from neutral.
      const inventoryHasGamepadActivity =
        (!inventoryDirectionRearmRequiredRef.current && inventoryDirectionActive) ||
        (!inventoryCursorRearmRequiredRef.current &&
          cursorInputLength >= OPTIONS_CURSOR_TAKEOVER_THRESHOLD) ||
        (gamepadInput.confirmPressed && !wasGamepadConfirmPressed) ||
        (gamepadInput.backPressed && !wasGamepadBackPressed) ||
        (gamepadInput.startPressed && !wasGamepadStartPressed) ||
        (gamepadInput.selectPressed && !wasGamepadSelectPressed) ||
        (gamepadInput.leftBumperPressed && !wasGamepadLeftBumperPressed) ||
        (gamepadInput.rightBumperPressed && !wasGamepadRightBumperPressed) ||
        (gamepadInput.leftTriggerPressed && !wasGamepadLeftTriggerPressed) ||
        (gamepadInput.rightTriggerPressed && !wasGamepadRightTriggerPressed);
      const dialogueHistoryHasGamepadActivity =
        dialogueHistoryRightStickActive ||
        (gamepadInput.confirmPressed && !wasGamepadConfirmPressed) ||
        (gamepadInput.backPressed && !wasGamepadBackPressed) ||
        (gamepadInput.leftTriggerPressed && !wasGamepadLeftTriggerPressed);
      const hasGamepadActivity = inventoryOpenRef.current
        ? inventoryHasGamepadActivity
        : dialogueHistoryOpenRef.current
          ? dialogueHistoryHasGamepadActivity
          : (
              Math.abs(gamepadInput.stickX) >= 0.45 ||
              Math.abs(gamepadInput.stickY) >= 0.45 ||
              Math.abs(gamepadInput.cursorX) >= 0.45 ||
              Math.abs(gamepadInput.cursorY) >= 0.45 ||
              Math.abs(gamepadInput.dpadX) > 0.01 ||
              Math.abs(gamepadInput.dpadY) > 0.01 ||
              gamepadInput.actionPressed ||
              gamepadInput.confirmPressed ||
              gamepadInput.selectPressed ||
              gamepadInput.secondaryActionPressed ||
              gamepadInput.hotbarUsePressed ||
              gamepadInput.backPressed ||
              gamepadInput.startPressed ||
              gamepadInput.leftBumperPressed ||
              gamepadInput.leftTriggerPressed ||
              gamepadInput.rightBumperPressed ||
              gamepadInput.rightTriggerPressed ||
              gamepadInput.acceleratePressed
            );
      if (gamepadInput.connected && hasGamepadActivity && (!plantController.isOpen || dialoguePlaybackRef.current)) {
        // A connected controller or held right stick must not reclaim the mouse.
        if (!sharedCursorRearmRequired && !starCardsCursorRearmRequired &&
          cursorInputLength >= OPTIONS_CURSOR_TAKEOVER_THRESHOLD) {
          cursorOwnership.take("gamepad");
        }
        if (inventoryOpenRef.current && !inventoryItemInspectOpenRef.current &&
          !itemUseConfirmationOpenRef.current && activeInputMode !== "gamepad" &&
          ((gamepadInput.confirmPressed && !wasGamepadConfirmPressed) ||
            (!inventoryDirectionRearmRequiredRef.current && inventoryDirectionActive) ||
            (gamepadInput.leftTriggerPressed && !wasGamepadLeftTriggerPressed) ||
            (gamepadInput.rightTriggerPressed && !wasGamepadRightTriggerPressed))) {
          activateInventoryDpadMode();
        }
        activeInputMode = "gamepad";
        if (cursorOwnership.owner === "mouse" || cursorOwnership.owner === "touch") {
          cursorOwnership.take("directional");
          if (optionsOpenRef.current) activateOptionsDpadMode();
          else if (itemUseConfirmationOpenRef.current) activateItemUseConfirmationDpadMode();
          else if (campPowerConfirmationOpenRef.current) activateCampPowerConfirmationDpadMode();
          else if (sceneConnectionConfirmationOpenRef.current) activateSceneConnectionConfirmationDpadMode();
          else if (chapter04SavePromptOpenRef.current) activateChapter04SavePromptDpadMode();
          else if (starshipInteractionMenuOpenRef.current) activateStarshipInteractionDirectionalMode();
          else if (weldingPuzzleOpenRef.current && weldingPuzzleVirtualCursorAvailableRef.current) activateWeldingPuzzleDpadMode();
          else if (powerPuzzleOpenRef.current && !weldingPuzzleOpenRef.current) activateCurrentPuzzleControlMode();
        }
        activateQuestPromptInputMode("gamepad");
      }
      if (frequencyPuzzleOpenRef.current) {
        virtualCursorVisible = activeInputMode === "keyboard-mouse";
      }
      if (!virtualCursorControlsEnabledRef.current && gamepadCursorActive) {
        deactivateGamepadCursor();
        virtualCursorVisible = false;
      }
      setGamepadInputCursorHidden(
        (dialogueHistoryOpenRef.current &&
          gamepadInput.connected &&
          activeInputMode === "gamepad") ||
          (!virtualCursorControlsEnabledRef.current &&
            gamepadInput.connected &&
            hasGamepadActivity),
      );
      activeInteractionKeyLabel =
        activeInputMode === "gamepad"
          ? "A"
          : activeInputMode === "mobile"
            ? "互動"
            : keyboardInteractionLabel;

      if (gamepadInput.connected !== wasGamepadConnected) {
        wasGamepadConnected = gamepadInput.connected;
        if (!gamepadInput.connected) {
          cursorOwnership.take("mouse");
          wasGamepadActionPressed = false;
          wasGamepadBackPressed = false;
          wasGamepadConfirmPressed = false;
          wasGamepadSecondaryActionPressed = false;
          wasGamepadHotbarUsePressed = false;
          wasGamepadSelectPressed = false;
          wasGamepadStartPressed = false;
          wasGamepadLeftBumperPressed = false;
          wasGamepadLeftTriggerPressed = false;
          wasGamepadRightBumperPressed = false;
          wasGamepadRightTriggerPressed = false;
          heldGamepadDpadX = 0;
          heldGamepadDpadY = 0;
          gamepadDpadXRepeatSeconds = 0;
          gamepadDpadYRepeatSeconds = 0;
          gameplayHotbarDpadX = 0;
        }
        setGamepadConnected(gamepadInput.connected);
        setGamepadLabel(gamepadInput.label);

        if (!gamepadInput.connected) {
          if (gamepadCursorActive) {
            deactivateGamepadCursor();
            virtualCursorVisible = false;
          }
          setGamepadInputCursorHidden(false);
          lastGamepadDiagnostic = "";
          setGamepadDiagnostic("等待手把輸入…");
        }
      }

      if (!powerPuzzleOpenRef.current) {
        powerPuzzleCursorShownForSession = false;
      } else if (
        weldingPuzzleOpenRef.current &&
        !weldingPuzzleVirtualCursorAvailableRef.current
      ) {
        powerPuzzleCursorShownForSession = false;
        powerPuzzleGamepadModeRef.current = "dpad";
        virtualCursorVisible = false;
        deactivateGamepadCursor();
      } else if (
        gamepadInput.connected &&
        cursorOwnership.owner === "gamepad" &&
        !frequencyPuzzleOpenRef.current &&
        !powerPuzzleCursorShownForSession
      ) {
        virtualCursorVisible = true;
        activateGamepadCursor();
        powerPuzzleCursorShownForSession = true;
      }
      if (!starCardsOpenRef.current) {
        starCardsCursorShownForSession = false;
      } else if (
        gamepadInput.connected &&
        starCardsInitialGamepadModeRef.current &&
        cursorOwnership.owner === "gamepad" &&
        !starCardsCursorRearmRequired &&
        !starCardsCursorShownForSession
      ) {
        virtualCursorVisible = true;
        activateGamepadCursor();
        starCardsCursorShownForSession = true;
      }
      if (!campPowerConfirmationOpenRef.current) {
        campPowerConfirmationCursorShownForSession = false;
      } else if (
        gamepadInput.connected &&
        cursorOwnership.owner === "gamepad" &&
        !campPowerConfirmationCursorShownForSession
      ) {
        virtualCursorVisible = true;
        activateGamepadCursor();
        campPowerConfirmationCursorShownForSession = true;
      }
      if (!chapter04SavePromptOpenRef.current) {
        chapter04SavePromptCursorShownForSession = false;
      } else if (
        gamepadInput.connected &&
        cursorOwnership.owner === "gamepad" &&
        !chapter04SavePromptCursorShownForSession
      ) {
        virtualCursorVisible = true;
        activateGamepadCursor();
        chapter04SavePromptCursorShownForSession = true;
      }

      if (
        itemUseConfirmationOpenRef.current &&
        itemUseConfirmationCursorRearmRequiredRef.current &&
        cursorInputLength <= 0.1
      ) {
        itemUseConfirmationCursorRearmRequiredRef.current = false;
      }
      const itemUseConfirmationDirectionalInputActive =
        itemUseConfirmationOpenRef.current &&
        (Math.abs(gamepadInput.dpadX) > 0 ||
          Math.abs(gamepadInput.stickX) >= 0.65);
      if (itemUseConfirmationDirectionalInputActive) {
        activateItemUseConfirmationDpadMode();
      }
      if (
        powerPuzzleOpenRef.current &&
        powerPuzzleCursorRearmRequiredRef.current &&
        cursorInputLength <= 0.1
      ) {
        powerPuzzleCursorRearmRequiredRef.current = false;
      }
      const powerPuzzleDirectionalInputActive =
        powerPuzzleOpenRef.current &&
        !weldingPuzzleOpenRef.current &&
        (Math.abs(gamepadInput.dpadX) > 0 ||
          Math.abs(gamepadInput.dpadY) > 0 ||
          Math.abs(gamepadInput.stickX) >= 0.65 ||
          Math.abs(gamepadInput.stickY) >= 0.65 ||
          (frequencyPuzzleOpenRef.current &&
            Math.abs(gamepadInput.cursorX) >= 0.18));
      if (powerPuzzleDirectionalInputActive) {
        activateCurrentPuzzleControlMode();
      }
      const weldingPuzzleDirectionalInputActive =
        weldingPuzzleOpenRef.current &&
        weldingPuzzleVirtualCursorAvailableRef.current &&
        (Math.abs(gamepadInput.dpadX) > 0 ||
          Math.abs(gamepadInput.dpadY) > 0 ||
          Math.abs(gamepadInput.stickX) >= 0.65 ||
          Math.abs(gamepadInput.stickY) >= 0.65);
      if (weldingPuzzleDirectionalInputActive) {
        activateWeldingPuzzleDpadMode();
      }
      if (
        campPowerConfirmationOpenRef.current &&
        campPowerConfirmationCursorRearmRequiredRef.current &&
        cursorInputLength <= 0.1
      ) {
        campPowerConfirmationCursorRearmRequiredRef.current = false;
      }
      const campPowerConfirmationDirectionalInputActive =
        campPowerConfirmationOpenRef.current &&
        (Math.abs(gamepadInput.dpadX) > 0 ||
          Math.abs(gamepadInput.stickX) >= 0.65);
      if (campPowerConfirmationDirectionalInputActive) {
        activateCampPowerConfirmationDpadMode();
      }
      if (
        chapter04SavePromptOpenRef.current &&
        chapter04SavePromptCursorRearmRequiredRef.current &&
        cursorInputLength <= 0.1
      ) {
        chapter04SavePromptCursorRearmRequiredRef.current = false;
      }
      const chapter04SavePromptDirectionalInputActive =
        chapter04SavePromptOpenRef.current &&
        (Math.abs(gamepadInput.dpadX) > 0 ||
          Math.abs(gamepadInput.stickX) >= 0.65);
      if (chapter04SavePromptDirectionalInputActive) {
        activateChapter04SavePromptDpadMode();
      }
      if (
        sceneConnectionConfirmationOpenRef.current &&
        sceneConnectionConfirmationCursorRearmRequiredRef.current &&
        cursorInputLength <= 0.1
      ) {
        sceneConnectionConfirmationCursorRearmRequiredRef.current = false;
      }
      const sceneConnectionConfirmationDirectionalInputActive =
        sceneConnectionConfirmationOpenRef.current &&
        (Math.abs(gamepadInput.dpadX) > 0 ||
          Math.abs(gamepadInput.stickX) >= 0.65);
      if (sceneConnectionConfirmationDirectionalInputActive) {
        activateSceneConnectionConfirmationDpadMode();
      }
      if (
        starshipInteractionMenuOpenRef.current &&
        starshipInteractionCursorRearmRequiredRef.current &&
        cursorInputLength <= 0.1
      ) {
        starshipInteractionCursorRearmRequiredRef.current = false;
      }
      const starshipInteractionDirectionalInputActive =
        starshipInteractionMenuOpenRef.current &&
        (Math.abs(gamepadInput.dpadX) > 0 ||
          Math.abs(gamepadInput.dpadY) > 0 ||
          Math.abs(gamepadInput.stickX) >= 0.65 ||
          Math.abs(gamepadInput.stickY) >= 0.65);
      if (starshipInteractionDirectionalInputActive) {
        activateStarshipInteractionDirectionalMode();
      } else if (starshipInteractionMenuOpenRef.current) {
        const starshipControlMode = starshipInteractionControlModeRef.current;
        if (starshipControlMode === "cursor") {
          virtualCursorVisible = true;
          activateGamepadCursor();
          setGamepadInputCursorHidden(true);
        } else {
          virtualCursorVisible = false;
          deactivateGamepadCursor();
          setGamepadInputCursorHidden(starshipControlMode !== "pointer");
        }
      }
      const menuCursorCanTakeControl =
        !plantController.isOpen &&
        !dialogueHistoryOpenRef.current &&
        (!inventoryOpenRef.current ||
          (!inventoryCursorRearmRequiredRef.current && (inventoryItemInspectOpenRef.current || !inventoryDirectionActive) &&
            ((inventoryGamepadModeRef.current === "cursor" && activeInputMode === "gamepad") ||
              cursorInputLength >= OPTIONS_CURSOR_TAKEOVER_THRESHOLD))) &&
        (!starCardsOpenRef.current ||
          (!starCardsCursorRearmRequired &&
            cursorInputLength >= OPTIONS_CURSOR_TAKEOVER_THRESHOLD)) &&
        (!starshipInteractionMenuOpenRef.current ||
          (!starshipInteractionDirectionalInputActive &&
            !starshipInteractionCursorRearmRequiredRef.current &&
            (starshipInteractionControlModeRef.current === "cursor" ||
              cursorInputLength >= OPTIONS_CURSOR_TAKEOVER_THRESHOLD))) &&
        (!optionsOpenRef.current ||
          shouldOptionsCursorTakeControl(
            optionsGamepadModeRef.current,
            cursorInputLength,
          )) &&
        (!powerPuzzleOpenRef.current ||
          (weldingPuzzleOpenRef.current
            ? weldingPuzzleVirtualCursorAvailableRef.current &&
              !weldingPuzzleDirectionalInputActive &&
              !powerPuzzleCursorRearmRequiredRef.current &&
              (powerPuzzleGamepadModeRef.current === "cursor" ||
                cursorInputLength >= OPTIONS_CURSOR_TAKEOVER_THRESHOLD)
            : !frequencyPuzzleOpenRef.current &&
              !powerPuzzleDirectionalInputActive &&
              !powerPuzzleCursorRearmRequiredRef.current &&
              (powerPuzzleGamepadModeRef.current === "cursor" ||
                cursorInputLength >= OPTIONS_CURSOR_TAKEOVER_THRESHOLD))) &&
        (!itemUseConfirmationOpenRef.current ||
          (!itemUseConfirmationDirectionalInputActive &&
            !itemUseConfirmationCursorRearmRequiredRef.current &&
            (itemUseConfirmationGamepadModeRef.current === "cursor" ||
              cursorInputLength >= OPTIONS_CURSOR_TAKEOVER_THRESHOLD))) &&
        (!campPowerConfirmationOpenRef.current ||
          (!campPowerConfirmationDirectionalInputActive &&
            !campPowerConfirmationCursorRearmRequiredRef.current &&
            (campPowerConfirmationGamepadModeRef.current === "cursor" ||
              cursorInputLength >= OPTIONS_CURSOR_TAKEOVER_THRESHOLD))) &&
        (!chapter04SavePromptOpenRef.current ||
          (!chapter04SavePromptDirectionalInputActive &&
            !chapter04SavePromptCursorRearmRequiredRef.current &&
            (chapter04SavePromptGamepadModeRef.current === "cursor" ||
              cursorInputLength >= OPTIONS_CURSOR_TAKEOVER_THRESHOLD))) &&
        (!sceneConnectionConfirmationOpenRef.current ||
          (!sceneConnectionConfirmationDirectionalInputActive &&
            !sceneConnectionConfirmationCursorRearmRequiredRef.current &&
            (sceneConnectionConfirmationGamepadModeRef.current === "cursor" ||
              cursorInputLength >= OPTIONS_CURSOR_TAKEOVER_THRESHOLD)));
      if (
        virtualCursorControlsEnabledRef.current &&
        gamepadInput.connected &&
        !sharedCursorRearmRequired &&
        (cursorOwnership.owner === "gamepad" ? cursorInputLength > 0 : cursorInputLength >= OPTIONS_CURSOR_TAKEOVER_THRESHOLD) &&
        menuCursorCanTakeControl
      ) {
        if (starshipInteractionMenuOpenRef.current) {
          activateStarshipInteractionCursorMode();
        } else if (chapter04SavePromptOpenRef.current) {
          chapter04SavePromptGamepadModeRef.current = "cursor";
        } else if (itemUseConfirmationOpenRef.current) {
          itemUseConfirmationGamepadModeRef.current = "cursor";
        } else if (optionsOpenRef.current) {
          optionsGamepadModeRef.current = "cursor";
        } else if (inventoryOpenRef.current && !inventoryItemInspectOpenRef.current) {
          inventoryGamepadModeRef.current = "cursor";
          setInventoryGamepadMode("cursor");
        } else if (powerPuzzleOpenRef.current) {
          powerPuzzleGamepadModeRef.current = "cursor";
        } else if (campPowerConfirmationOpenRef.current) {
          campPowerConfirmationGamepadModeRef.current = "cursor";
        } else if (sceneConnectionConfirmationOpenRef.current) {
          sceneConnectionConfirmationGamepadModeRef.current = "cursor";
        }
        activateGamepadCursor();
        const marginX = Math.min(16, viewportWidth / 2);
        const marginY = Math.min(16, viewportHeight / 2);
        virtualCursor.x = clamp(
          virtualCursor.x +
            gamepadInput.cursorX * GAMEPAD_CURSOR_SPEED * deltaTime,
          marginX,
          viewportWidth - marginX,
        );
        virtualCursor.y = clamp(
          virtualCursor.y +
            gamepadInput.cursorY * GAMEPAD_CURSOR_SPEED * deltaTime,
          marginY,
          viewportHeight - marginY,
        );
        if (starCardsOpenRef.current) {
          const cursorBounds = canvas.getBoundingClientRect();
          const cursorElement = document.elementFromPoint(
            cursorBounds.left + virtualCursor.x,
            cursorBounds.top + virtualCursor.y,
          );
          const handCard = cursorElement instanceof HTMLElement
            ? cursorElement.closest<HTMLElement>("[data-star-cards-hand-card-id]")
            : null;
          const exitChoice = cursorElement instanceof HTMLElement
            ? cursorElement.closest<HTMLElement>("[data-star-cards-exit-choice]")?.dataset.starCardsExitChoice
            : undefined;
          window.dispatchEvent(new CustomEvent("echoes:star-cards-cursor", {
            detail: {
              cardId: handCard?.dataset.starCardsHandCardId ?? null,
              exitChoice: exitChoice == null ? null : Number(exitChoice),
            },
          }));
        }
      }

      if (
        starshipInteractionMenuOpenRef.current &&
        starshipInteractionControlModeRef.current === "cursor" &&
        virtualCursorVisible
      ) {
        const cursorBounds = canvas.getBoundingClientRect();
        const cursorElement = document.elementFromPoint(
          cursorBounds.left + virtualCursor.x,
          cursorBounds.top + virtualCursor.y,
        );
        const menuButton = cursorElement instanceof HTMLElement
          ? cursorElement.closest<HTMLElement>("[data-starship-menu-index]")
          : null;
        const menuIndex = Number(menuButton?.dataset.starshipMenuIndex);
        starshipInteractionMenuControllerRef.current?.hover(
          Number.isInteger(menuIndex) ? menuIndex : null,
        );
      }

      if (inventoryOpenRef.current && !inventoryItemInspectOpenRef.current && !itemUseConfirmationOpenRef.current && activeInputMode === "gamepad" && inventoryGamepadModeRef.current === "cursor") {
        const bounds = canvas.getBoundingClientRect();
        const x = bounds.left + virtualCursor.x, y = bounds.top + virtualCursor.y;
        const target = document.elementFromPoint(x, y)?.closest<HTMLElement>(".inventory-item[data-inventory-item-id]");
        inventoryPointerEquipmentHoverRef.current = Boolean(document.elementFromPoint(x, y)?.closest("[data-inventory-equipment]"));
        const item = target ? ITEM_BY_ID.get(target.dataset.inventoryItemId ?? "") : null;
        inventoryPointerItemIndexRef.current = target ? Number(target.dataset.inventoryIndex) : null;
        const actionButton = document.elementFromPoint(x, y)?.closest<HTMLButtonElement>("button[data-inventory-action]");
        if (actionButton && !actionButton.disabled) {
          setInventorySelectedActionValue(actionButton.dataset.inventoryAction as InventorySelectedAction);
          setInventoryGamepadFocusValue("actions");
        } else {
          setInventoryGamepadFocusValue("items");
        }
        if (item && !inventoryItemInspectOpenRef.current && !itemUseConfirmationOpenRef.current) showInventoryHoverHint(item.id, formatInventoryItemInformationEffect(item), x, y, "gamepad");
        else clearInventoryHoverHint();
      }

      const selectJustPressed = gamepadInput.connected && gamepadInput.selectPressed && !wasGamepadSelectPressed;
      wasGamepadSelectPressed = gamepadInput.selectPressed;
      const startJustPressed =
        gamepadInput.connected &&
        gamepadInput.startPressed &&
        !wasGamepadStartPressed;
      if (
        startJustPressed &&
        !quickAssignRef.current &&
        !timePassInputLockedRef.current &&
        !inventoryItemInspectOpenRef.current &&
        !powerPuzzleOpenRef.current &&
        !starCardsOpenRef.current &&
        !starshipInteractionMenuOpenRef.current &&
        !plantController.isOpen &&
        !itemUseConfirmationOpenRef.current &&
        !campPowerConfirmationOpenRef.current &&
        !chapter04SavePromptOpenRef.current &&
        !sceneConnectionConfirmationOpenRef.current
      ) {
        toggleOptionsPanel();
      }
      wasGamepadStartPressed = gamepadInput.startPressed;

      const backJustPressed =
        gamepadInput.connected &&
        gamepadInput.backPressed &&
        !wasGamepadBackPressed;
      if (
        backJustPressed &&
        storyFlowActiveRef.current &&
        !dialogueHistoryOpenRef.current &&
        !newPlayerTutorialOpenRef.current &&
        !timePassInputLockedRef.current &&
        !optionsOpenRef.current &&
        !inventoryOpenRef.current &&
        !powerPuzzleOpenRef.current &&
        !starCardsOpenRef.current &&
        !starshipInteractionMenuOpenRef.current &&
        !itemUseConfirmationOpenRef.current &&
        !campPowerConfirmationOpenRef.current &&
        !chapter04SavePromptOpenRef.current &&
        !sceneConnectionConfirmationOpenRef.current
      ) {
        beginStorySkipHold("gamepad");
      }
      if (
        !gamepadInput.backPressed &&
        wasGamepadBackPressed &&
        storySkipHoldRef.current?.source === "gamepad"
      ) {
        cancelStorySkipHold();
      }
      const leftBumperJustPressed =
        gamepadInput.connected &&
        gamepadInput.leftBumperPressed &&
        !wasGamepadLeftBumperPressed;
      const rightBumperJustPressed =
        gamepadInput.connected &&
        gamepadInput.rightBumperPressed &&
        !wasGamepadRightBumperPressed;
      const leftTriggerJustPressed =
        gamepadInput.connected &&
        gamepadInput.leftTriggerPressed &&
        !wasGamepadLeftTriggerPressed;
      const rightTriggerJustPressed =
        gamepadInput.connected &&
        gamepadInput.rightTriggerPressed &&
        !wasGamepadRightTriggerPressed;
      let dialogueHistoryMenuOpen = dialogueHistoryOpenRef.current;
      if (dialoguePlaybackRef.current && leftTriggerJustPressed) {
        toggleDialogueHistory();
        dialogueHistoryMenuOpen = dialogueHistoryOpenRef.current;
      }
      const quickAssignMenuOpen = Boolean(quickAssignRef.current);
      let chapter04SavePromptMenuOpen = chapter04SavePromptOpenRef.current;
      const inventoryItemInspectMenuOpen =
        inventoryItemInspectOpenRef.current;
      let itemUseConfirmationMenuOpen = itemUseConfirmationOpenRef.current;
      let sceneConnectionConfirmationMenuOpen =
        sceneConnectionConfirmationOpenRef.current;
      let campPowerConfirmationMenuOpen = campPowerConfirmationOpenRef.current;
      let starCardsMenuOpen = starCardsOpenRef.current;
      let starshipInteractionMenuOpen = starshipInteractionMenuOpenRef.current;
      let powerPuzzleMenuOpen = powerPuzzleOpenRef.current;
      let optionsMenuOpen = optionsOpenRef.current;
      const newPlayerTutorialMenuOpen = newPlayerTutorialOpenRef.current;
      if (dialogueHistoryMenuOpen && backJustPressed) {
        closeDialogueHistory();
        dialogueHistoryMenuOpen = false;
      } else if (quickAssignRef.current && backJustPressed) {
        updateQuickAssign(null);
      } else if (chapter04SavePromptMenuOpen && backJustPressed) {
        playOneShotAudio("uiInput");
      } else if (inventoryItemInspectMenuOpen && backJustPressed) {
        closeInventoryItemInspect();
      } else if (itemUseConfirmationMenuOpen && backJustPressed) {
        playOneShotAudio("uiInput");
        closeItemUseConfirmation();
        itemUseConfirmationMenuOpen = false;
      } else if (inventoryOpenRef.current && backJustPressed) {
        playOneShotAudio("uiInput");
        if (
          inventoryGamepadFocusRef.current === "actions"
        ) {
          activateInventoryDpadMode();
          setInventoryGamepadFocusValue("items");
        } else {
          setInventoryPanelOpen(false);
        }
      } else if (sceneConnectionConfirmationMenuOpen && backJustPressed) {
        playOneShotAudio("uiInput");
        closeSceneConnectionConfirmation();
        sceneConnectionConfirmationMenuOpen = false;
      } else if (campPowerConfirmationMenuOpen && backJustPressed) {
        if (!questItemSubmissionCompletingRef.current) {
          playOneShotAudio("uiInput");
          closeCampPowerConfirmation();
          campPowerConfirmationMenuOpen = false;
        }
      } else if (starCardsMenuOpen && backJustPressed) {
        // StarCards owns B / Select edge detection and the confirmation overlay.
      } else if (starshipInteractionMenuOpen && backJustPressed) {
        starshipInteractionMenuControllerRef.current?.back();
        starshipInteractionMenuOpen = starshipInteractionMenuOpenRef.current;
      } else if (powerPuzzleMenuOpen && backJustPressed) {
        if (weldingPuzzleOpenRef.current) {
          closePowerRoutingPuzzle();
        } else if (frequencyPuzzleOpenRef.current) {
          frequencyPuzzleControllerRef.current?.cancel();
        } else {
          powerPuzzleControllerRef.current?.cancel();
        }
        powerPuzzleMenuOpen = false;
      } else if (optionsMenuOpen && backJustPressed) {
        if (restartConfirmationOpenRef.current) {
          closeRestartConfirmation();
        } else {
          setOptionsPanelOpen(false);
          optionsMenuOpen = false;
        }
      } else if (
        backJustPressed &&
        !plantController.isOpen &&
        !timePassInputLockedRef.current &&
        !storyInputLockedRef.current &&
        !newPlayerTutorialOpenRef.current &&
        !dialoguePlaybackRef.current
      ) {
        setInventoryPanelOpen(!inventoryOpenRef.current);
      }
      const inventoryMenuOpen = inventoryOpenRef.current;

      if (
        !chapter04SavePromptMenuOpen &&
        !itemUseConfirmationMenuOpen &&
        !sceneConnectionConfirmationMenuOpen &&
        !campPowerConfirmationMenuOpen &&
        !starCardsMenuOpen &&
        !starshipInteractionMenuOpen &&
        !powerPuzzleMenuOpen &&
        !optionsMenuOpen &&
        !newPlayerTutorialMenuOpen &&
        !inventoryMenuOpen &&
        !dialogueHistoryMenuOpen
      ) {
        heldGamepadDpadX = 0;
        heldGamepadDpadY = 0;
        gamepadDpadXRepeatSeconds = 0;
        gamepadDpadYRepeatSeconds = 0;
      }
      // 對話選項：十字鍵或左搖桿上下移動選取（回中才會再移動一格），A 由 advanceDialogue 確定
      const dialogueChoiceDirection =
        gamepadInput.connected && !dialogueHistoryMenuOpen && dialoguePlayer.isChoosing()
          ? Math.abs(gamepadInput.dpadY) > 0.5
            ? Math.sign(gamepadInput.dpadY)
            : Math.abs(gamepadInput.stickY) > 0.6
              ? Math.sign(gamepadInput.stickY)
              : 0
          : 0;
      if (dialogueChoiceDirection && dialogueChoiceDirection !== dialogueChoiceGamepadDirectionRef.current) {
        dialoguePlayer.moveChoice(dialogueChoiceDirection);
      }
      dialogueChoiceGamepadDirectionRef.current = dialogueChoiceDirection;
      if (dialogueHistoryMenuOpen) {
        virtualCursorVisible = false;
        if (gamepadInput.connected && activeInputMode === "gamepad") {
          setGamepadInputCursorHidden(true);
        }
        gameplayHotbarDpadX = 0;
        heldGamepadDpadX = 0;
        gamepadDpadXRepeatSeconds = 0;
        const historyScrollDelta = getDialogueHistoryRightStickScrollDelta(
          gamepadInput.cursorY,
          deltaTime,
        );
        if (historyScrollDelta !== 0) {
          dialogueHistoryScrollRef.current?.scrollBy({
            top: historyScrollDelta,
          });
        }
        if (
          gamepadInput.connected &&
          gamepadInput.confirmPressed &&
          !wasGamepadConfirmPressed
        ) {
          closeDialogueHistory();
          dialogueHistoryMenuOpen = false;
        }
      } else if (quickAssignMenuOpen) {
        const x = Math.abs(gamepadInput.stickX) > 0.5 ? Math.sign(gamepadInput.stickX) : Math.sign(gamepadInput.dpadX);
        const y = Math.abs(gamepadInput.stickY) > 0.5 ? Math.sign(gamepadInput.stickY) : Math.sign(gamepadInput.dpadY);
        const direction = x || y * 2;
        if (direction && direction !== quickAssignDirectionRef.current) moveQuickAssign(x, x ? 0 : y);
        quickAssignDirectionRef.current = direction;
        if (cursorInputLength > OPTIONS_CURSOR_TAKEOVER_THRESHOLD) quickAssignCursorRef.current = true;
        if (gamepadInput.confirmPressed && !wasGamepadConfirmPressed) {
          if (quickAssignCursorRef.current) activateVirtualCursorUi();
          else confirmQuickAssign();
        }
      } else if (plantController.isOpen && dialoguePlaybackRef.current) {
        // The retained puzzle is scenery now. A advances only the dialogue;
        // neither stick nor B may edit lamps, save early or close the puzzle.
        gameplayHotbarDpadX = 0;
        if (cursorInputLength > .1) sharedCursorRearmRequired = true;
        if (gamepadInput.confirmPressed && !wasGamepadConfirmPressed) advanceDialogue();
      } else if (plantController.isOpen) {
        gameplayHotbarDpadX = 0;
        const x = gamepadInput.stickX;
        const y = gamepadInput.dpadY || gamepadInput.stickY;
        const confirm = gamepadInput.confirmPressed && !wasGamepadConfirmPressed;
        // Right stick belongs exclusively to the dial while this puzzle is open.
        // Keep shared cursor coordinates, but require release before its return.
        if (cursorInputLength > .1) sharedCursorRearmRequired = true;
        const plantPadActive = plantController.pad(x, y, confirm, backJustPressed, deltaTime, gamepadInput.cursorX, gamepadInput.dpadX);
        if (plantPadActive) {
          activateDirectionalCursor();
          activeInputMode = "gamepad";
          activateQuestPromptInputMode("gamepad");
        }
      } else if (illustrationController.isOpen && !dialoguePlaybackRef.current) {
        gameplayHotbarDpadX = 0;
        if (backJustPressed || (gamepadInput.confirmPressed && !wasGamepadConfirmPressed)) {
          void illustrationController.close();
        }
      } else if (inventoryItemInspectMenuOpen) {
        gameplayHotbarDpadX = 0;
        heldGamepadDpadX = 0;
        heldGamepadDpadY = 0;
        gamepadDpadXRepeatSeconds = 0;
        gamepadDpadYRepeatSeconds = 0;
        if (
          gamepadInput.connected &&
          gamepadInput.confirmPressed &&
          !wasGamepadConfirmPressed
        ) {
          closeInventoryItemInspect();
        }
      } else if (starshipInteractionMenuOpen) {
        gameplayHotbarDpadX = 0;
        const craftingOwnsTriggers = starshipInteractionMenuControllerRef.current?.updateTriggers?.(
          gamepadInput.connected && gamepadInput.leftTriggerPressed,
          gamepadInput.connected && gamepadInput.rightTriggerPressed,
          performance.now(),
        ) ?? false;
        if (leftBumperJustPressed || rightBumperJustPressed) {
          activateStarshipInteractionDirectionalMode();
          starshipInteractionMenuControllerRef.current?.switchColumn?.(leftBumperJustPressed ? -1 : 1);
        }
        if (!craftingOwnsTriggers && (leftTriggerJustPressed || rightTriggerJustPressed)) {
          activateStarshipInteractionDirectionalMode();
          starshipInteractionMenuControllerRef.current?.changePage?.(leftTriggerJustPressed ? -1 : 1);
        }
        if (gamepadInput.connected && gamepadInput.hotbarUsePressed && !wasGamepadHotbarUsePressed) {
          starshipInteractionMenuControllerRef.current?.inspect?.();
        }
        if (gamepadInput.connected && gamepadInput.secondaryActionPressed && !wasGamepadSecondaryActionPressed) {
          activateStarshipInteractionDirectionalMode();
          starshipInteractionMenuControllerRef.current?.secondary?.();
        }
        const menuHorizontal = Math.sign(gamepadInput.dpadX || (Math.abs(gamepadInput.stickX) >= 0.65 ? gamepadInput.stickX : 0));
        if (menuHorizontal === 0) {
          heldGamepadDpadX = 0;
          gamepadDpadXRepeatSeconds = 0;
        } else if (menuHorizontal !== heldGamepadDpadX) {
          activateStarshipInteractionDirectionalMode();
          heldGamepadDpadX = menuHorizontal;
          gamepadDpadXRepeatSeconds = GAMEPAD_MENU_REPEAT_DELAY_SECONDS;
          starshipInteractionMenuControllerRef.current?.move(menuHorizontal > 0 ? "right" : "left");
        } else {
          gamepadDpadXRepeatSeconds -= deltaTime;
          if (gamepadDpadXRepeatSeconds <= 0) {
            starshipInteractionMenuControllerRef.current?.move(menuHorizontal > 0 ? "right" : "left");
            gamepadDpadXRepeatSeconds += GAMEPAD_MENU_REPEAT_INTERVAL_SECONDS;
          }
        }
        const menuVertical = Math.sign(
          gamepadInput.dpadY !== 0
            ? gamepadInput.dpadY
            : Math.abs(gamepadInput.stickY) >= 0.65
              ? gamepadInput.stickY
              : 0,
        );
        if (menuVertical === 0) {
          heldGamepadDpadY = 0;
          gamepadDpadYRepeatSeconds = 0;
        } else if (menuVertical !== heldGamepadDpadY) {
          activateStarshipInteractionDirectionalMode();
          heldGamepadDpadY = menuVertical;
          gamepadDpadYRepeatSeconds = GAMEPAD_MENU_REPEAT_DELAY_SECONDS;
          starshipInteractionMenuControllerRef.current?.move(
            menuVertical > 0 ? "down" : "up",
          );
        } else {
          gamepadDpadYRepeatSeconds -= deltaTime;
          if (gamepadDpadYRepeatSeconds <= 0) {
            starshipInteractionMenuControllerRef.current?.move(
              menuVertical > 0 ? "down" : "up",
            );
            gamepadDpadYRepeatSeconds += GAMEPAD_MENU_REPEAT_INTERVAL_SECONDS;
          }
        }
        if (
          gamepadInput.connected &&
          gamepadInput.confirmPressed &&
          !wasGamepadConfirmPressed
        ) {
          if (starshipInteractionControlModeRef.current === "cursor") {
            activateVirtualCursorUi();
          } else {
            activateStarshipInteractionDirectionalMode();
            starshipInteractionMenuControllerRef.current?.activate();
          }
        }
      } else if (starCardsMenuOpen) {
        gameplayHotbarDpadX = 0;
        heldGamepadDpadX = 0;
        heldGamepadDpadY = 0;
        gamepadDpadXRepeatSeconds = 0;
        gamepadDpadYRepeatSeconds = 0;
        if (
          gamepadInput.connected &&
          gamepadInput.confirmPressed &&
          !wasGamepadConfirmPressed &&
          cursorOwnership.owner === "gamepad" &&
          document.querySelector(".star-cards-dialog[data-navigation-mode='pointer']")
        ) {
          activateVirtualCursorUi();
        }
      } else if (chapter04SavePromptMenuOpen) {
        gameplayHotbarDpadX = 0;
        const horizontalInput =
          Math.abs(gamepadInput.dpadX) > 0
            ? gamepadInput.dpadX
            : Math.abs(gamepadInput.stickX) >= 0.65
              ? gamepadInput.stickX
              : 0;
        const menuHorizontal = Math.sign(horizontalInput);
        if (menuHorizontal === 0) {
          heldGamepadDpadX = 0;
          gamepadDpadXRepeatSeconds = 0;
        } else if (menuHorizontal !== heldGamepadDpadX) {
          activateChapter04SavePromptDpadMode();
          heldGamepadDpadX = menuHorizontal;
          gamepadDpadXRepeatSeconds = GAMEPAD_MENU_REPEAT_DELAY_SECONDS;
          playOneShotAudio("uiInput");
          setChapter04SavePromptChoiceValue(
            menuHorizontal > 0 ? "autosave" : "manual",
          );
        }

        if (
          !chapter04TransitionBusyRef.current &&
          gamepadInput.confirmPressed &&
          !wasGamepadConfirmPressed
        ) {
          if (chapter04SavePromptGamepadModeRef.current === "cursor") {
            activateVirtualCursorUi();
          } else {
            activateChapter04SaveChoice();
          }
        }
      } else if (itemUseConfirmationMenuOpen) {
        gameplayHotbarDpadX = 0;
        const horizontalInput =
          Math.abs(gamepadInput.dpadX) > 0
            ? gamepadInput.dpadX
            : Math.abs(gamepadInput.stickX) >= 0.65
              ? gamepadInput.stickX
              : 0;
        const menuHorizontal = Math.sign(horizontalInput);
        if (menuHorizontal === 0) {
          heldGamepadDpadX = 0;
          gamepadDpadXRepeatSeconds = 0;
        } else if (menuHorizontal !== heldGamepadDpadX) {
          activateItemUseConfirmationDpadMode();
          heldGamepadDpadX = menuHorizontal;
          gamepadDpadXRepeatSeconds = GAMEPAD_MENU_REPEAT_DELAY_SECONDS;
          playOneShotAudio("uiInput");
          setItemUseConfirmationChoiceValue(
            moveItemUseConfirmationChoice(
              itemUseConfirmationChoiceRef.current,
              menuHorizontal,
            ),
          );
        }

        if (gamepadInput.confirmPressed && !wasGamepadConfirmPressed) {
          if (itemUseConfirmationGamepadModeRef.current === "cursor") {
            activateVirtualCursorUi();
          } else {
            playOneShotAudio("uiInput");
            if (itemUseConfirmationChoiceRef.current === "confirm") {
              confirmItemUseAction();
            } else {
              closeItemUseConfirmation();
            }
          }
        }
      } else if (sceneConnectionConfirmationMenuOpen) {
        gameplayHotbarDpadX = 0;
        const horizontalInput =
          Math.abs(gamepadInput.dpadX) > 0
            ? gamepadInput.dpadX
            : Math.abs(gamepadInput.stickX) >= 0.65
              ? gamepadInput.stickX
              : 0;
        const menuHorizontal = Math.sign(horizontalInput);
        if (menuHorizontal === 0) {
          heldGamepadDpadX = 0;
          gamepadDpadXRepeatSeconds = 0;
        } else if (menuHorizontal !== heldGamepadDpadX) {
          activateSceneConnectionConfirmationDpadMode();
          heldGamepadDpadX = menuHorizontal;
          gamepadDpadXRepeatSeconds = GAMEPAD_MENU_REPEAT_DELAY_SECONDS;
          playOneShotAudio("uiInput");
          setSceneConnectionConfirmationChoiceValue(
            menuHorizontal > 0 ? "confirm" : "cancel",
          );
        }

        if (gamepadInput.confirmPressed && !wasGamepadConfirmPressed) {
          if (sceneConnectionConfirmationGamepadModeRef.current === "cursor") {
            activateVirtualCursorUi();
          } else {
            playOneShotAudio("uiInput");
            if (sceneConnectionConfirmationChoiceRef.current === "confirm") {
              confirmSceneConnectionTransfer();
            } else {
              closeSceneConnectionConfirmation();
            }
          }
        }
      } else if (campPowerConfirmationMenuOpen) {
        gameplayHotbarDpadX = 0;
        const horizontalInput =
          questItemSubmissionCompletingRef.current
            ? 0
            : Math.abs(gamepadInput.dpadX) > 0
            ? gamepadInput.dpadX
            : Math.abs(gamepadInput.stickX) >= 0.65
              ? gamepadInput.stickX
              : 0;
        const dpadHorizontal = Math.sign(horizontalInput);
        if (dpadHorizontal === 0) {
          heldGamepadDpadX = 0;
          gamepadDpadXRepeatSeconds = 0;
        } else if (dpadHorizontal !== heldGamepadDpadX) {
          activateCampPowerConfirmationDpadMode();
          heldGamepadDpadX = dpadHorizontal;
          gamepadDpadXRepeatSeconds = GAMEPAD_MENU_REPEAT_DELAY_SECONDS;
          playOneShotAudio("uiInput");
          setCampPowerConfirmationChoiceValue(
            dpadHorizontal > 0 ? "confirm" : "cancel",
          );
        }

        if (
          !questItemSubmissionCompletingRef.current &&
          gamepadInput.confirmPressed &&
          !wasGamepadConfirmPressed
        ) {
          if (campPowerConfirmationGamepadModeRef.current === "cursor") {
            activateVirtualCursorUi();
          } else if (campPowerConfirmationChoiceRef.current === "confirm") {
            playOneShotAudio("uiInput");
            confirmCampPowerRefill();
          } else {
            playOneShotAudio("uiInput");
            closeCampPowerConfirmation();
          }
        }
      } else if (starCardsMenuOpen) {
        // StarCards owns its own edge-detected directional selection and A
        // activation. This branch blocks gameplay actions behind the modal.
        gameplayHotbarDpadX = 0;
        heldGamepadDpadX = 0;
        heldGamepadDpadY = 0;
        gamepadDpadXRepeatSeconds = 0;
        gamepadDpadYRepeatSeconds = 0;
      } else if (powerPuzzleMenuOpen) {
        gameplayHotbarDpadX = 0;
        if (frequencyPuzzleOpenRef.current) {
          if (leftTriggerJustPressed) {
            frequencyPuzzleControllerRef.current?.resetFrequency();
          }
          if (rightTriggerJustPressed) {
            frequencyPuzzleControllerRef.current?.lockFrequency();
          }
          frequencyPuzzleControllerRef.current?.setGamepadAnalogInput({
            leftX: gamepadInput.stickX,
            leftY: gamepadInput.stickY,
            rightX: gamepadInput.cursorX,
            deltaTime,
          });
        } else if (!weldingPuzzleOpenRef.current && rightTriggerJustPressed) {
          powerPuzzleControllerRef.current?.applyPower();
        }
        const verticalInput =
          weldingPuzzleOpenRef.current
            ? 0
            : Math.abs(gamepadInput.dpadY) > 0
            ? gamepadInput.dpadY
            : !frequencyPuzzleOpenRef.current &&
                Math.abs(gamepadInput.stickY) >= 0.65
              ? gamepadInput.stickY
              : 0;
        const dpadVertical = Math.sign(verticalInput);
        if (dpadVertical === 0) {
          heldGamepadDpadY = 0;
          gamepadDpadYRepeatSeconds = 0;
        } else if (dpadVertical !== heldGamepadDpadY) {
          activateCurrentPuzzleControlMode();
          heldGamepadDpadY = dpadVertical;
          gamepadDpadYRepeatSeconds = GAMEPAD_MENU_REPEAT_DELAY_SECONDS;
          if (frequencyPuzzleOpenRef.current) {
            frequencyPuzzleControllerRef.current?.moveSelection(dpadVertical);
          } else {
            powerPuzzleControllerRef.current?.moveSelection(dpadVertical);
          }
        } else {
          gamepadDpadYRepeatSeconds -= deltaTime;
          if (gamepadDpadYRepeatSeconds <= 0) {
            activateCurrentPuzzleControlMode();
            if (frequencyPuzzleOpenRef.current) {
              frequencyPuzzleControllerRef.current?.moveSelection(dpadVertical);
            } else {
              powerPuzzleControllerRef.current?.moveSelection(dpadVertical);
            }
            gamepadDpadYRepeatSeconds += GAMEPAD_MENU_REPEAT_INTERVAL_SECONDS;
          }
        }

        const horizontalInput =
          weldingPuzzleOpenRef.current
            ? 0
            : Math.abs(gamepadInput.dpadX) > 0
            ? gamepadInput.dpadX
            : !frequencyPuzzleOpenRef.current &&
                Math.abs(gamepadInput.stickX) >= 0.65
              ? gamepadInput.stickX
              : 0;
        const dpadHorizontal = Math.sign(horizontalInput);
        if (dpadHorizontal === 0) {
          heldGamepadDpadX = 0;
          gamepadDpadXRepeatSeconds = 0;
        } else if (dpadHorizontal !== heldGamepadDpadX) {
          activateCurrentPuzzleControlMode();
          heldGamepadDpadX = dpadHorizontal;
          gamepadDpadXRepeatSeconds = GAMEPAD_MENU_REPEAT_DELAY_SECONDS;
          if (frequencyPuzzleOpenRef.current) {
            frequencyPuzzleControllerRef.current?.setSelectedDeviceActive(
              dpadHorizontal > 0,
            );
          } else {
            powerPuzzleControllerRef.current?.setSelectedDeviceActive(
              dpadHorizontal > 0,
            );
          }
        } else {
          gamepadDpadXRepeatSeconds -= deltaTime;
          if (gamepadDpadXRepeatSeconds <= 0) {
            activateCurrentPuzzleControlMode();
            if (frequencyPuzzleOpenRef.current) {
              frequencyPuzzleControllerRef.current?.setSelectedDeviceActive(
                dpadHorizontal > 0,
              );
            } else {
              powerPuzzleControllerRef.current?.setSelectedDeviceActive(
                dpadHorizontal > 0,
              );
            }
            gamepadDpadXRepeatSeconds += GAMEPAD_MENU_REPEAT_INTERVAL_SECONDS;
          }
        }

        if (
          gamepadInput.confirmPressed &&
          !wasGamepadConfirmPressed
        ) {
          if (weldingPuzzleOpenRef.current) {
            if (
              weldingPuzzleVirtualCursorAvailableRef.current &&
              powerPuzzleGamepadModeRef.current === "cursor"
            ) {
              activateVirtualCursorUi();
            }
            // Directional-selection confirmation is owned by the welding
            // component after the interaction-opening A press is released.
          } else if (powerPuzzleGamepadModeRef.current === "cursor") {
            activateVirtualCursorUi();
          } else if (frequencyPuzzleOpenRef.current) {
            frequencyPuzzleControllerRef.current?.activateSelection();
          } else {
            powerPuzzleControllerRef.current?.activateSelection();
          }
        }
      } else if (optionsMenuOpen) {
        gameplayHotbarDpadX = 0;
        if (leftBumperJustPressed) {
          activateOptionsDpadMode();
          changeOptionsTab(-1);
        }
        if (rightBumperJustPressed) {
          activateOptionsDpadMode();
          changeOptionsTab(1);
        }

        const dpadVertical = Math.sign(
          gamepadInput.dpadY !== 0
            ? gamepadInput.dpadY
            : Math.abs(gamepadInput.y) >= 0.55 ? gamepadInput.y : 0,
        );
        if (dpadVertical === 0) {
          heldGamepadDpadY = 0;
          gamepadDpadYRepeatSeconds = 0;
        } else if (dpadVertical !== heldGamepadDpadY) {
          activateOptionsDpadMode();
          heldGamepadDpadY = dpadVertical;
          gamepadDpadYRepeatSeconds = GAMEPAD_MENU_REPEAT_DELAY_SECONDS;
          moveOptionsMenuSelection(dpadVertical);
        } else {
          gamepadDpadYRepeatSeconds -= deltaTime;
          if (gamepadDpadYRepeatSeconds <= 0) {
            activateOptionsDpadMode();
            moveOptionsMenuSelection(dpadVertical);
            gamepadDpadYRepeatSeconds += GAMEPAD_MENU_REPEAT_INTERVAL_SECONDS;
          }
        }

        const dpadHorizontal = Math.sign(
          gamepadInput.dpadX !== 0
            ? gamepadInput.dpadX
            : Math.abs(gamepadInput.x) >= 0.55 ? gamepadInput.x : 0,
        );
        if (dpadHorizontal === 0) {
          heldGamepadDpadX = 0;
          gamepadDpadXRepeatSeconds = 0;
        } else if (dpadHorizontal !== heldGamepadDpadX) {
          activateOptionsDpadMode();
          heldGamepadDpadX = dpadHorizontal;
          gamepadDpadXRepeatSeconds = GAMEPAD_MENU_REPEAT_DELAY_SECONDS;
          adjustOptionsMenuSelection(dpadHorizontal);
        } else {
          gamepadDpadXRepeatSeconds -= deltaTime;
          if (gamepadDpadXRepeatSeconds <= 0) {
            activateOptionsDpadMode();
            adjustOptionsMenuSelection(dpadHorizontal);
            gamepadDpadXRepeatSeconds += GAMEPAD_MENU_REPEAT_INTERVAL_SECONDS;
          }
        }

        if (
          gamepadInput.confirmPressed &&
          !wasGamepadConfirmPressed
        ) {
          // Options follows the last active control method even while a
          // blocking confirmation is open. In cursor mode A clicks the button
          // under the cursor; in dpad mode A activates the selected choice.
          if (shouldUseOptionsCursor(optionsGamepadModeRef.current)) {
            const cursorResult = activateVirtualCursorUi();
            if (
              cursorResult !== "activated" &&
              (saveDataDialogRef.current || restartConfirmationOpenRef.current)
            ) {
              activateOptionsMenuSelection();
            }
          } else {
            activateOptionsMenuSelection();
          }
        }

        if (
          gamepadInput.connected &&
          gamepadInput.secondaryActionPressed &&
          !wasGamepadSecondaryActionPressed
        ) {
          if (saveDataDialogRef.current) setSaveDataDialogValue(null);
          else if (restartConfirmationOpenRef.current) closeRestartConfirmation();
          else setOptionsPanelOpen(false);
        }
      } else if (newPlayerTutorialMenuOpen) {
        virtualCursorVisible = false;
        deactivateGamepadCursor();
        if (
          newPlayerTutorialStepRef.current === "survival" &&
          leftBumperJustPressed
        ) {
          toggleSurvivalPanel();
        }
        if (
          newPlayerTutorialStepRef.current === "quest" &&
          rightBumperJustPressed
        ) {
          toggleQuestPanel();
        }
        if (newPlayerTutorialStepRef.current === "minimap" && selectJustPressed) {
          setMinimapCollapsed((collapsed) => !collapsed);
        }
        const tutorialHotbarDirection = Math.sign(gamepadInput.dpadX);
        if (
          newPlayerTutorialStepRef.current === "hotbar" &&
          tutorialHotbarDirection !== 0 &&
          gameplayHotbarDpadX === 0
        ) {
          selectHotbarSlot(tutorialHotbarDirection);
        }
        gameplayHotbarDpadX = newPlayerTutorialStepRef.current === "hotbar"
          ? tutorialHotbarDirection
          : 0;
        if (
          gamepadInput.connected &&
          gamepadInput.confirmPressed &&
          !wasGamepadConfirmPressed
        ) {
          advanceNewPlayerTutorial();
        }
      } else if (inventoryMenuOpen && (leftTriggerJustPressed || rightTriggerJustPressed)) {
        gameplayHotbarDpadX = 0;
        heldGamepadDpadX = 0;
        heldGamepadDpadY = 0;
        gamepadDpadXRepeatSeconds = 0;
        gamepadDpadYRepeatSeconds = 0;
        if (leftTriggerJustPressed !== rightTriggerJustPressed) {
          activateInventoryDpadMode();
          const step = rightTriggerJustPressed ? "next" : "previous";
          document.querySelector<HTMLButtonElement>(`.inventory-pages [data-page-step="${step}"]`)?.click();
        }
      } else if (inventoryMenuOpen) {
        gameplayHotbarDpadX = 0;
        if (leftBumperJustPressed) {
          activateInventoryDpadMode();
          setInventoryGamepadFocusValue("items");
          changeInventoryCategoryByOffset(
            getInventoryCategoryOffsetForBumper("LB"),
          );
        }
        if (rightBumperJustPressed) {
          activateInventoryDpadMode();
          setInventoryGamepadFocusValue("items");
          changeInventoryCategoryByOffset(
            getInventoryCategoryOffsetForBumper("RB"),
          );
        }

        const dpadVertical = inventoryDirectionRearmRequiredRef.current ? 0 : Math.sign(gamepadInput.dpadY || (Math.abs(gamepadInput.stickY) >= 0.65 ? gamepadInput.stickY : 0));
        if (dpadVertical === 0) {
          heldGamepadDpadY = 0;
          gamepadDpadYRepeatSeconds = 0;
        } else if (dpadVertical !== heldGamepadDpadY) {
          activateInventoryDpadMode();
          heldGamepadDpadY = dpadVertical;
          gamepadDpadYRepeatSeconds = GAMEPAD_MENU_REPEAT_DELAY_SECONDS;
          if (inventoryGamepadFocusRef.current === "actions") {
            moveInventorySelectedActionSelection(0, dpadVertical);
          } else {
            moveInventorySelection(0, dpadVertical);
          }
        } else {
          gamepadDpadYRepeatSeconds -= deltaTime;
          if (gamepadDpadYRepeatSeconds <= 0) {
            activateInventoryDpadMode();
            if (inventoryGamepadFocusRef.current === "actions") {
              moveInventorySelectedActionSelection(0, dpadVertical);
            } else {
              moveInventorySelection(0, dpadVertical);
            }
            gamepadDpadYRepeatSeconds += GAMEPAD_MENU_REPEAT_INTERVAL_SECONDS;
          }
        }

        const dpadHorizontal = inventoryDirectionRearmRequiredRef.current ? 0 : Math.sign(gamepadInput.dpadX || (Math.abs(gamepadInput.stickX) >= 0.65 ? gamepadInput.stickX : 0));
        if (dpadHorizontal === 0) {
          heldGamepadDpadX = 0;
          gamepadDpadXRepeatSeconds = 0;
        } else if (dpadHorizontal !== heldGamepadDpadX) {
          activateInventoryDpadMode();
          heldGamepadDpadX = dpadHorizontal;
          gamepadDpadXRepeatSeconds = GAMEPAD_MENU_REPEAT_DELAY_SECONDS;
          if (inventoryGamepadFocusRef.current === "actions") {
            moveInventorySelectedActionSelection(dpadHorizontal, 0);
          } else {
            moveInventorySelection(dpadHorizontal, 0);
          }
        } else {
          gamepadDpadXRepeatSeconds -= deltaTime;
          if (gamepadDpadXRepeatSeconds <= 0) {
            activateInventoryDpadMode();
            if (inventoryGamepadFocusRef.current === "actions") {
              moveInventorySelectedActionSelection(dpadHorizontal, 0);
            } else {
              moveInventorySelection(dpadHorizontal, 0);
            }
            gamepadDpadXRepeatSeconds += GAMEPAD_MENU_REPEAT_INTERVAL_SECONDS;
          }
        }

        if (
          gamepadInput.connected &&
          gamepadInput.confirmPressed &&
          !wasGamepadConfirmPressed
        ) {
          if (inventoryGamepadModeRef.current === "cursor") {
            const hoveredInventoryIndex = getVirtualCursorInventoryIndex();
            if (hoveredInventoryIndex !== null) {
              const cursorAction = getVirtualCursorInventoryItemAction(
                selectedInventoryIndexRef.current,
                hoveredInventoryIndex,
              );
              if (cursorAction === "select") {
                selectInventoryItem(hoveredInventoryIndex);
              } else {
                enterInventorySelectedActions();
              }
            } else {
              activateVirtualCursorUi();
            }
          } else {
            if (inventoryGamepadFocusRef.current === "actions") {
              activateInventorySelectedAction();
            } else {
              enterInventorySelectedActions();
            }
          }
        }
      } else {
        const centeredTextHoldSkipResult =
          gamepadInput.connected &&
          gamepadInput.confirmPressed &&
          !wasGamepadConfirmPressed
            ? chapterFlowManagerRef.current?.requestActiveCenteredTextHoldSkip()
              ?? "unavailable"
            : "unavailable";
        const canToggleGameplayHud =
          !storyInputLockedRef.current &&
          !timePassInputLockedRef.current &&
          !powerPuzzleOpenRef.current &&
          !starCardsOpenRef.current &&
          !dialoguePlaybackRef.current;
        if (canToggleGameplayHud && selectJustPressed) {
          setMinimapCollapsed((collapsed) => !collapsed);
        }
        if (canToggleGameplayHud && leftBumperJustPressed) {
          toggleSurvivalPanel();
        }
        if (canToggleGameplayHud && rightBumperJustPressed) {
          toggleQuestPanel();
        }

        const hotbarDpadHorizontal = Math.sign(gamepadInput.dpadX);
        if (
          !storyInputLockedRef.current &&
          !timePassInputLockedRef.current &&
          !powerPuzzleOpenRef.current &&
          !starCardsOpenRef.current &&
          hotbarDpadHorizontal !== 0 &&
          gameplayHotbarDpadX === 0
        ) {
          selectHotbarSlot(hotbarDpadHorizontal);
        }
        gameplayHotbarDpadX = hotbarDpadHorizontal;

        if (
          !storyInputLockedRef.current &&
          !timePassInputLockedRef.current &&
          !powerPuzzleOpenRef.current &&
          !starCardsOpenRef.current &&
          gamepadInput.connected &&
          gamepadInput.hotbarUsePressed &&
          !wasGamepadHotbarUsePressed
        ) {
          hideHotbarSelectionHint();
          activateHotbarItem(activeHotbarSlotRef.current);
        }

        if (
          survivalStateRef.current.gameOverReason &&
          gamepadInput.connected &&
          gamepadInput.actionPressed &&
          !wasGamepadActionPressed
        ) {
          confirmGameOverAction();
        } else if (
          !startJustPressed &&
          !timePassInputLockedRef.current &&
          gamepadInput.connected &&
          gamepadInput.actionPressed &&
          !wasGamepadActionPressed &&
          centeredTextHoldSkipResult === "unavailable"
        ) {
          if (storyInputLockedRef.current) {
            advanceDialogue();
          } else {
            const uiResult = activateVirtualCursorUi();
            if (uiResult === "none") {
              if (virtualCursorControlsEnabledRef.current) activateGamepadCursor();
              activateBestInteraction("gamepad");
            }
          }
        }
      }

      wasGamepadConfirmPressed = gamepadInput.confirmPressed;
      wasGamepadBackPressed = gamepadInput.backPressed;
      wasGamepadLeftBumperPressed = gamepadInput.leftBumperPressed;
      wasGamepadLeftTriggerPressed = gamepadInput.leftTriggerPressed;
      wasGamepadRightBumperPressed = gamepadInput.rightBumperPressed;
      wasGamepadRightTriggerPressed = gamepadInput.rightTriggerPressed;
      wasGamepadSecondaryActionPressed = gamepadInput.secondaryActionPressed;
      wasGamepadHotbarUsePressed = gamepadInput.hotbarUsePressed;
      wasGamepadActionPressed = gamepadInput.actionPressed;

      gamepadDiagnosticElapsed += deltaTime;
      if (gamepadInput.connected && gamepadDiagnosticElapsed >= 0.15) {
        gamepadDiagnosticElapsed = 0;
        const diagnostic = gamepadInput.gamepad
          ? describeGamepad(gamepadInput.gamepad)
          : gamepadInput.diagnostic;

        if (diagnostic && diagnostic !== lastGamepadDiagnostic) {
          lastGamepadDiagnostic = diagnostic;
          setGamepadDiagnostic(diagnostic);
        }
      }

      const gamepadMovementX = gamepadInput.stickX;
      const gamepadMovementY = gamepadInput.stickY;
      let movementBlocked = false;
      let horizontal = clamp(
        keyboardHorizontal + gamepadMovementX + touchJoystick.input.x,
        -1,
        1,
      );
      let vertical = clamp(
        keyboardVertical + gamepadMovementY + touchJoystick.input.y,
        -1,
        1,
      );
      if (
        quickAssignRef.current ||
        plantController.isOpen ||
        illustrationController.isOpen ||
        storyInputLockedRef.current ||
        newPlayerTutorialOpenRef.current ||
        timePassInputLockedRef.current ||
        dialoguePlaybackRef.current ||
        inventoryOpenRef.current ||
        powerPuzzleOpenRef.current ||
        starCardsOpenRef.current ||
        starshipInteractionMenuOpenRef.current ||
        itemUseConfirmationOpenRef.current ||
        campPowerConfirmationOpenRef.current ||
        chapter04SavePromptOpenRef.current ||
        sceneConnectionConfirmationOpenRef.current ||
        debugItemSpawnerOpenRef.current ||
        survivalStateRef.current.gameOverReason
      ) {
        movementBlocked = true;
        horizontal = 0;
        vertical = 0;
        autoPath = [];
        autoDestination = null;
        pendingInteraction = null;
        lockedAutoMovementGuideId = null;
        bypassedAutoMovementGuideId = null;
      }
      const world3d = getWorld3d(SCENE_DATA.sceneId);
      let world3dMetres = 0;
      if (world3d) {
        world3dMetres = moveInWorld3d(world3d, deltaTime, {
          x: horizontal, y: vertical,
          mag: getSurvivalSpeedMultiplier(survivalStateRef.current.values),
          keys: keyboardHorizontal !== 0 || keyboardVertical !== 0,
          fast: acceleratedWalkActive,
          blocked: movementBlocked,
        });
        horizontal = 0;
        vertical = 0;
      }
      let inputLength = Math.hypot(horizontal, vertical);
      let inputStrength = Math.min(1, inputLength);
      let followingAutoPath = false;

      if (inputLength > 0) {
        autoPath = [];
        autoDestination = null;
        pendingInteraction = null;
        movementGuideSuppressedForPendingInteraction = false;
        lockedAutoMovementGuideId = null;
        bypassedAutoMovementGuideId = null;
      } else {
        while (autoPath.length > 0) {
          const waypoint = autoPath[0];
          const distanceToWaypoint = Math.hypot(
            waypoint.x - player.x,
            waypoint.y - player.y,
          );

          if (distanceToWaypoint <= 2) {
            player.x = waypoint.x;
            player.y = waypoint.y;
            autoPath.shift();
            continue;
          }

          horizontal = (waypoint.x - player.x) / distanceToWaypoint;
          vertical = (waypoint.y - player.y) / distanceToWaypoint;
          inputLength = 1;
          followingAutoPath = true;
          inputStrength = Math.min(
            1,
            distanceToWaypoint /
              Math.max(effectiveMovementSpeed * deltaTime, Number.EPSILON),
          );
          break;
        }

        if (autoPath.length === 0) completePendingInteraction();
      }

      if (inputLength > 0) {
        const guideRadius = sizeRef.current * 0.14;
        const pendingInteractionPoint = pendingInteraction?.interactionPoint;
        if (
          pendingInteractionPoint &&
          Math.hypot(
            player.x - pendingInteractionPoint.x,
            player.y - pendingInteractionPoint.y,
          ) <= (pendingInteraction?.interactable.activationDistance ?? 52)
        ) {
          movementGuideSuppressedForPendingInteraction = true;
        }
        if (!pendingInteraction) {
          movementGuideSuppressedForPendingInteraction = false;
        }
        let guideContact = movementGuideSuppressedForPendingInteraction
          ? null
          : getMovementGuideContact(player, guideRadius);
        if (bypassedAutoMovementGuideId) {
          if (guideContact?.guide.id === bypassedAutoMovementGuideId) {
            guideContact = null;
          } else {
            bypassedAutoMovementGuideId = null;
          }
        }
        if (guideContact) {
          const normalizedInput = {
            x: horizontal / inputLength,
            y: vertical / inputLength,
          };
          const inputDot =
            normalizedInput.x * guideContact.tangent.x +
            normalizedInput.y * guideContact.tangent.y;
          if (followingAutoPath) {
            if (lockedAutoMovementGuideId !== guideContact.guide.id) {
              const finalTarget =
                autoDestination ?? autoPath[autoPath.length - 1];
              const finalTargetDot = finalTarget
                ? (finalTarget.x - player.x) * guideContact.tangent.x +
                  (finalTarget.y - player.y) * guideContact.tangent.y
                : 0;
              if (Math.abs(finalTargetDot) > 0.08) {
                lastMovementGuideSign = Math.sign(finalTargetDot);
              } else if (Math.abs(inputDot) > 0.08) {
                lastMovementGuideSign = Math.sign(inputDot);
              } else {
                const facingVector = getDirectionVector(currentFacing);
                const facingDot =
                  facingVector.x * guideContact.tangent.x +
                  facingVector.y * guideContact.tangent.y;
                if (Math.abs(facingDot) > 0.08) {
                  lastMovementGuideSign = Math.sign(facingDot);
                }
              }
              lockedAutoMovementGuideId = guideContact.guide.id;
            }
          } else {
            lockedAutoMovementGuideId = null;
            if (Math.abs(inputDot) > 0.08) {
              lastMovementGuideSign = Math.sign(inputDot);
            } else {
              const facingVector = getDirectionVector(currentFacing);
              const facingDot =
                facingVector.x * guideContact.tangent.x +
                facingVector.y * guideContact.tangent.y;
              if (Math.abs(facingDot) > 0.08) {
                lastMovementGuideSign = Math.sign(facingDot);
              }
            }
          }

          let releasedAtGuideEndpoint = false;
          if (
            followingAutoPath &&
            lockedAutoMovementGuideId === guideContact.guide.id &&
            autoDestination
          ) {
            const guideExit =
              lastMovementGuideSign >= 0
                ? guideContact.guide.points[guideContact.guide.points.length - 1]
                : guideContact.guide.points[0];
            const exitDistance = Math.hypot(
              guideExit.x - player.x,
              guideExit.y - player.y,
            );
            const exitReleaseDistance = Math.max(
              8,
              Math.min(18, guideRadius * 0.6),
            );
            if (exitDistance <= exitReleaseDistance) {
              const pickupApproach =
                pendingInteraction?.interactable.type === "pickup"
                  ? findReachablePickupApproach(
                      pendingInteraction.interactable,
                      pendingInteraction.repathAttempts ?? 0,
                    )
                  : null;
              const replannedPath = pickupApproach?.path ?? (
                pendingInteraction?.interactionPoint
                  ? findReachableInteractionPath(autoDestination)
                  : findPath(player, autoDestination, guideRadius)
              );
              autoPath = replannedPath ?? [];
              if (pickupApproach) {
                autoDestination = pickupApproach.destination;
              }
              bypassedAutoMovementGuideId = guideContact.guide.id;
              lockedAutoMovementGuideId = null;
              horizontal = 0;
              vertical = 0;
              inputLength = 0;
              releasedAtGuideEndpoint = true;
            }
          }

          if (!releasedAtGuideEndpoint) {
            const toLineX = guideContact.nearest.x - player.x;
            const toLineY = guideContact.nearest.y - player.y;
            const alongLine =
              toLineX * guideContact.tangent.x +
              toLineY * guideContact.tangent.y;
            const perpendicularX =
              toLineX - guideContact.tangent.x * alongLine;
            const perpendicularY =
              toLineY - guideContact.tangent.y * alongLine;
            const perpendicularDistance = Math.hypot(perpendicularX, perpendicularY);
            const centeringStrength = clamp(
              perpendicularDistance / Math.max((guideContact.guide.width ?? 36) / 2, 1),
              0,
              1,
            ) * 0.32;
            const correctionX =
              perpendicularDistance > 0.001
                ? (perpendicularX / perpendicularDistance) * centeringStrength
                : 0;
            const correctionY =
              perpendicularDistance > 0.001
                ? (perpendicularY / perpendicularDistance) * centeringStrength
                : 0;
            horizontal =
              guideContact.tangent.x * lastMovementGuideSign + correctionX;
            vertical =
              guideContact.tangent.y * lastMovementGuideSign + correctionY;
            inputLength = Math.hypot(horizontal, vertical);
          }
        } else {
          lockedAutoMovementGuideId = null;
        }
      }

      const isMoving = inputLength > 0;

      if (isMoving) {
        const velocityX = horizontal / inputLength;
        const velocityY = vertical / inputLength;
        const distance = effectiveMovementSpeed * deltaTime * inputStrength;
        const radius = sizeRef.current * 0.14;
        const desiredPosition = {
          x: player.x + velocityX * distance,
          y: player.y + velocityY * distance,
        };
        const startX = player.x;
        const startY = player.y;

        currentFacing = getDirection(horizontal, vertical);

        if (isWalkable(desiredPosition, radius)) {
          player.x = desiredPosition.x;
          player.y = desiredPosition.y;
        } else {
          if (Math.abs(velocityX) > 0.001) {
            const nextX = {
              x: player.x + velocityX * distance,
              y: player.y,
            };
            if (isWalkable(nextX, radius)) player.x = nextX.x;
          }

          if (Math.abs(velocityY) > 0.001) {
            const nextY = {
              x: player.x,
              y: player.y + velocityY * distance,
            };
            if (isWalkable(nextY, radius)) player.y = nextY.y;
          }

          const movedDistance = Math.hypot(
            player.x - startX,
            player.y - startY,
          );

          if (movedDistance < distance * 0.2) {
            const slidePosition = getCollisionSlidePosition(
              { x: startX, y: startY },
              desiredPosition,
              radius,
              { x: velocityX, y: velocityY },
              distance,
              collisionSlideToleranceRef.current,
            );

            if (slidePosition) {
              player.x = slidePosition.x;
              player.y = slidePosition.y;
            }
          }
        }
      }

      if (
        pendingInteraction?.interactable.type === "pickup" &&
        isTouchingInteractable(
          player,
          sizeRef.current * 0.14,
          pendingInteraction.interactable,
        )
      ) {
        autoPath = [];
        completePendingInteraction();
      }

      const actualMovementDistance = world3d
        ? world3dMetres * world3d.metre * WORLD3D_STRIDE_SCALE
        : Math.hypot(
          player.x - movementStart.x,
          player.y - movementStart.y,
        );
      const actualMovementSpeed =
        actualMovementDistance / Math.max(deltaTime, Number.EPSILON);
      const isActuallyMoving =
        actualMovementSpeed >= FOOTSTEP_MIN_MOVEMENT_SPEED;
      if (isActuallyMoving && currentFacing === "N") {
        nWalkElapsedSeconds +=
          deltaTime *
          clamp(actualMovementSpeed / FOOTSTEP_REFERENCE_SPEED, 0.55, 1.75) *
          WALK_ANIMATION_SPEED_MULTIPLIER;
      } else {
        nWalkElapsedSeconds = 0;
      }
      if (isActuallyMoving && currentFacing === "NE") {
        neWalkElapsedSeconds +=
          deltaTime *
          clamp(actualMovementSpeed / FOOTSTEP_REFERENCE_SPEED, 0.55, 1.75) *
          WALK_ANIMATION_SPEED_MULTIPLIER;
      } else {
        neWalkElapsedSeconds = 0;
      }
      if (isActuallyMoving && currentFacing === "NW") {
        nwWalkElapsedSeconds +=
          deltaTime *
          clamp(actualMovementSpeed / FOOTSTEP_REFERENCE_SPEED, 0.55, 1.75) *
          WALK_ANIMATION_SPEED_MULTIPLIER;
      } else {
        nwWalkElapsedSeconds = 0;
      }
      if (isActuallyMoving && currentFacing === "E") {
        eWalkElapsedSeconds +=
          deltaTime *
          clamp(actualMovementSpeed / FOOTSTEP_REFERENCE_SPEED, 0.55, 1.75) *
          WALK_ANIMATION_SPEED_MULTIPLIER;
      } else {
        eWalkElapsedSeconds = 0;
      }
      if (isActuallyMoving && currentFacing === "S") {
        sWalkElapsedSeconds +=
          deltaTime *
          clamp(actualMovementSpeed / FOOTSTEP_REFERENCE_SPEED, 0.55, 1.75) *
          WALK_ANIMATION_SPEED_MULTIPLIER;
      } else {
        sWalkElapsedSeconds = 0;
      }
      if (isActuallyMoving && currentFacing === "SE") {
        seWalkElapsedSeconds +=
          deltaTime *
          clamp(actualMovementSpeed / FOOTSTEP_REFERENCE_SPEED, 0.55, 1.75) *
          WALK_ANIMATION_SPEED_MULTIPLIER;
      } else {
        seWalkElapsedSeconds = 0;
      }
      if (isActuallyMoving && currentFacing === "SW") {
        swWalkElapsedSeconds +=
          deltaTime *
          clamp(actualMovementSpeed / FOOTSTEP_REFERENCE_SPEED, 0.55, 1.75) *
          WALK_ANIMATION_SPEED_MULTIPLIER;
      } else {
        swWalkElapsedSeconds = 0;
      }
      if (isActuallyMoving && currentFacing === "W") {
        wWalkElapsedSeconds +=
          deltaTime *
          clamp(actualMovementSpeed / FOOTSTEP_REFERENCE_SPEED, 0.55, 1.75) *
          WALK_ANIMATION_SPEED_MULTIPLIER;
      } else {
        wWalkElapsedSeconds = 0;
      }
      // 3D 版的腳步聲由動畫落腳點逐步播放（moveInWorld3d），不用這條循環音檔
      updateFootstepAudio(world3d ? 0 : actualMovementSpeed, deltaTime);

      const survivalPaused =
        document.hidden ||
        timePassInputLockedRef.current ||
        survivalFlowPausedRef.current ||
        storyFlowActiveRef.current ||
        optionsOpenRef.current ||
        inventoryOpenRef.current ||
        powerPuzzleOpenRef.current ||
        starCardsOpenRef.current ||
        starshipInteractionMenuOpenRef.current ||
        itemUseConfirmationOpenRef.current ||
        campPowerConfirmationOpenRef.current ||
        chapter04SavePromptOpenRef.current ||
        sceneConnectionConfirmationOpenRef.current ||
        debugItemSpawnerOpenRef.current ||
        Boolean(dialoguePlaybackRef.current);
      advanceChapter02Countdown(survivalPaused, survivalDeltaSeconds);
      syncChapter02FollowUpBgm();
      if (!survivalPaused && !survivalStateRef.current.gameOverReason) {
        const ready = survivalTick.accumulate(
          survivalDeltaSeconds,
          actualMovementDistance,
          actualMovementSpeed,
        );
        if (ready) settleNaturalSurvival();
      } else {
        // Settle only pre-pause time; paused frames never enter the accumulator.
        settleNaturalSurvival();
      }
      survivalSaveElapsed += survivalDeltaSeconds;
      if (survivalSaveElapsed >= 1) {
        survivalSaveElapsed = 0;
        settleNaturalSurvival();
        saveSurvivalState(survivalStateRef.current);
        saveInteractionUsageState(interactionUsageRef.current);
      }

      if (isActuallyMoving !== wasMoving) {
        wasMoving = isActuallyMoving;
      }

      setFacing((previous) =>
        previous === currentFacing ? previous : currentFacing,
      );
      playerPositionRef.current.x = player.x;
      playerPositionRef.current.y = player.y;
      playerFacingRef.current = currentFacing;
      const touchingSceneConnections = (SCENE_DATA.connections ?? []).filter(
        (connection) =>
          connection.area.length >= 3 && isPlayerStandingIn(connection.id, connection.area),
      );
      const touchingSceneConnectionIds = new Set(
        touchingSceneConnections.map((connection) => connection.id),
      );
      for (const connectionId of activeChoiceSceneConnectionIds) {
        if (!touchingSceneConnectionIds.has(connectionId)) {
          activeChoiceSceneConnectionIds.delete(connectionId);
        }
      }
      if (sceneArrivalLockedRef.current) {
        const distanceFromArrival = sceneArrivalLockOrigin
          ? Math.hypot(
              player.x - sceneArrivalLockOrigin.x,
              player.y - sceneArrivalLockOrigin.y,
            )
          : 0;
        if (
          touchingSceneConnections.length === 0 &&
          distanceFromArrival >= 48
        ) {
          sceneArrivalLockedRef.current = false;
          sceneArrivalLockOrigin = null;
        }
      } else if (
        !storyInputLockedRef.current &&
        !optionsOpenRef.current &&
        !inventoryOpenRef.current &&
        !powerPuzzleOpenRef.current &&
        !starCardsOpenRef.current &&
        !starshipInteractionMenuOpenRef.current &&
        !itemUseConfirmationOpenRef.current &&
        !dialoguePlaybackRef.current &&
        !sceneConnectionConfirmationOpenRef.current &&
        !sceneTransitioningRef.current
      ) {
        const automaticConnection = touchingSceneConnections.find(
          (connection) =>
            (connection.triggerMode ?? "auto") === "auto" &&
            canActivateSceneConnection(connection),
        );
        if (automaticConnection && transferToConnectedScene(automaticConnection)) {
          return;
        }
        const choiceConnection = touchingSceneConnections.find(
          (connection) =>
            (connection.triggerMode ?? "auto") === "choice" &&
            !activeChoiceSceneConnectionIds.has(connection.id) &&
            canActivateSceneConnection(connection),
        );
        if (choiceConnection) {
          activeChoiceSceneConnectionIds.add(choiceConnection.id);
          openSceneConnectionConfirmation(choiceConnection);
        }
      }
      if (
        !storyInputLockedRef.current &&
        !powerPuzzleOpenRef.current &&
        !starCardsOpenRef.current &&
        !starshipInteractionMenuOpenRef.current
      ) {
        const shouldRecheckTouchingStoryTriggers =
          storyTriggerContactCheckRequested;
        storyTriggerContactCheckRequested = false;
        const enteredNow = new Set<string>();
        for (const zone of SCENE_STORY_TRIGGERS) {
          if (!isPlayerStandingIn(zone.id, zone.points)) continue;
          enteredNow.add(zone.id);
          const wasTouching = activeStoryTriggerZoneIds.has(zone.id);
          if (!wasTouching || shouldRecheckTouchingStoryTriggers) {
            const wasEligible = eligibleStoryTriggerZoneIds.has(zone.id);
            const isEligible = canActivateStoryTriggerRef.current(zone);
            if (isEligible) {
              eligibleStoryTriggerZoneIds.add(zone.id);
            } else {
              eligibleStoryTriggerZoneIds.delete(zone.id);
            }
            if (!isEligible || wasEligible) continue;
            void storyEventManagerRef.current?.emit("storyZoneEntered", {
              zoneId: zone.id,
            });
          }
        }
        activeStoryTriggerZoneIds.clear();
        enteredNow.forEach((id) => activeStoryTriggerZoneIds.add(id));
        for (const zoneId of [...eligibleStoryTriggerZoneIds]) {
          if (!enteredNow.has(zoneId)) {
            eligibleStoryTriggerZoneIds.delete(zoneId);
          }
        }
      }
      minimapSyncElapsed += deltaTime;
      if (
        minimapPlayerMarker &&
        minimapSyncElapsed >= 1 / 30 &&
        (!Number.isFinite(lastMinimapPlayerX) ||
          Math.hypot(
            player.x - lastMinimapPlayerX,
            player.y - lastMinimapPlayerY,
          ) >= 0.5)
      ) {
        minimapSyncElapsed = 0;
        lastMinimapPlayerX = player.x;
        lastMinimapPlayerY = player.y;
        minimapPlayerMarker.style.left = `${clamp(player.x / WORLD.width, 0, 1) * 100}%`;
        minimapPlayerMarker.style.top = `${clamp(player.y / WORLD.height, 0, 1) * 100}%`;
      }

      const desiredCamera = getCameraTarget({ x: player.x, y: getCameraFocusY(player.y) }, viewportWidth, viewportHeight);
      // 劇情演出的鏡頭（對準 NPC／標記點、回到主角）優先；沒有時一般跟隨主角
      const cutsceneCameraPosition = advanceCutsceneCamera(deltaTime);
      if (cutsceneCameraPosition) {
        camera.x = cutsceneCameraPosition.x;
        camera.y = cutsceneCameraPosition.y;
      } else {
        const cameraFollow = 1 - Math.exp(-8 * deltaTime);
        camera.x += (desiredCamera.x - camera.x) * cameraFollow;
        camera.y += (desiredCamera.y - camera.y) * cameraFollow;
      }
    };

    // 3D 版的底圖：道具先畫在 3D 場景的地板層，再請 3D 場景畫一張，貼到遊戲畫布上（介面與提示照原本的畫法疊上去）
    const drawWorld3d = (
      world: World3d, time: number, deltaTime: number, ratio: number, zoom: number, shake: Point, entryTime: number | null,
    ) => {
      const under = world.under;
      const underContext = under.getContext("2d")!;
      if (under.width !== canvas.width || under.height !== canvas.height) {
        under.width = canvas.width;
        under.height = canvas.height;
      }
      const hasItems = worldItemPickupFlashesRef.current.length > 0 ||
        sceneInteractablesRef.current.some((interactable) => interactable.worldItemKind);
      under.dataset.used = hasItems ? "1" : "";
      underContext.setTransform(1, 0, 0, 1, 0, 0);
      if (hasItems) underContext.clearRect(0, 0, under.width, under.height);
      underContext.setTransform(
        ratio * zoom, 0, 0, ratio * zoom,
        ratio * (viewportWidth / 2 + (shake.x - camera.x) * zoom),
        ratio * (viewportHeight / 2 + (shake.y - camera.y) * zoom),
      );
      drawWorldItemPickups(time, underContext);
      drawShipFire(time);
      const flags = storyProgressRef.current.storyFlags;
      const { npcs, bindings } = getSceneNpcs(SCENE_DATA);
      const crew: World3dStory["npcs"] = {};
      for (const npc of npcs.values()) {
        const placed = placeSceneNpc(SCENE_DATA, npc);
        crew[npc.id] = {
          present: isSceneNpcOnStage(npc),
          opacity: getNpcCutsceneOpacity(npc.id),
          spot: placed === npc ? null
            : SCENE_TELEPORT_POINTS.find((point) => point.x === placed.x && point.y === placed.y)?.id ?? null,
        };
      }
      const talkingTo = dialoguePlaybackRef.current
        ? bindings.get(dialoguePlaybackRef.current.interactable.id) ?? null
        : null;
      world.speak(talkingTo);
      world.draw(deltaTime, camera, viewportWidth / zoom, viewportHeight / zoom, {
        flags,
        alert: currentStoryChapterRef.current === 2 && flags[RED_ALERT_STORY_FLAG] === true,
        entryTime,
        fire: isShipEffectsScene(SHIP_EFFECTS_DATA, SCENE_DATA.sceneId, currentStoryChapterRef.current)
          ? (shipFireRef.current as ReturnType<typeof createWorld3dFire> | null)?.env ?? null
          : null,
        shake,
        npcs: crew,
        paused: isNpcMotionPaused(),
      });
      context.save();
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.drawImage(world.canvas, 0, 0, viewportWidth, viewportHeight);
      context.restore();
    };

    const render = (time: number) => {
      const world3d = getWorld3d(SCENE_DATA.sceneId);
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const zoom = getSceneZoom(viewportWidth, viewportHeight);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      cursorContext.setTransform(ratio, 0, 0, ratio, 0, 0);
      cursorContext.clearRect(0, 0, viewportWidth, viewportHeight);
      context.clearRect(0, 0, viewportWidth, viewportHeight);
      context.fillStyle = "#06101b";
      context.fillRect(0, 0, viewportWidth, viewportHeight);
      // 場景背景星空（畫面座標，不隨地圖捲動）：底圖透明處會露出來
      // 第二章脫離曲速後（白畫面全白時切換）：星空保留曲速光痕但流速降為 ×0.2
      const sceneBackdrop = resolveChapter02Backdrop(
        SCENE_DATA.backdrop, storyProgressRef.current.storyFlags, currentStoryChapterRef.current, SCENE_DATA.sceneId,
      );
      // section-18 迫降：時間軸開始後，星空漸變成大氣天空、星空／星雲／光痕加速、艦首噴焰漸強
      const atmosphereDt = atmosphereLastTime === null ? 0 : Math.min(0.1, Math.max(0, (time - atmosphereLastTime) / 1000));
      atmosphereLastTime = time;
      const atmosphereTimeline = chapter02AtmosphereRef.current!;
      const atmosphereParams = atmosphereTimeline.active && currentStoryChapterRef.current === 2 && SCENE_DATA.sceneId === "ship_interior"
        ? { ...CHAPTER02_ATMOSPHERE_PARAMS, flowAngle: sceneBackdrop?.angle ?? CHAPTER02_ATMOSPHERE_PARAMS.flowAngle }
        : null;
      const atmosphereSeconds = atmosphereParams ? atmosphereTimeline.advance(atmosphereDt) : null;
      const atmosphereState = atmosphereParams && atmosphereSeconds !== null
        ? resolveAtmosphereEntryState(atmosphereParams, atmosphereSeconds)
        : null;
      // 第二章船艙中、迫降開始前：每幀花最多 3ms 預先畫好雲貼圖，line-001 開始時不再一口氣繪製而卡一下
      if (
        !world3d && !atmospherePrewarmed && !atmosphereParams && currentStoryChapterRef.current === 2 &&
        SCENE_DATA.sceneId === "ship_interior" && sceneBackdrop?.type === "starfield"
      ) {
        atmospherePrewarmed = atmosphereBackdrop.prewarm(
          { ...CHAPTER02_ATMOSPHERE_PARAMS, flowAngle: sceneBackdrop.angle ?? CHAPTER02_ATMOSPHERE_PARAMS.flowAngle }, 3,
        );
      }
      if (world3d) {
        // 星空、大氣、船身光痕都畫在 3D 場景裡
      } else if (sceneBackdrop?.type === "starfield" && atmosphereParams && atmosphereState) {
        const acceleratedBackdrop = { ...sceneBackdrop, speed: atmosphereState.speed };
        atmosphereBackdrop.draw(context, viewportWidth, viewportHeight, ratio, atmosphereDt, atmosphereParams, atmosphereState,
          (starContext) => sceneStarfield.draw(starContext, viewportWidth, viewportHeight, time, acceleratedBackdrop));
      } else if (sceneBackdrop?.type === "starfield") {
        sceneStarfield.draw(context, viewportWidth, viewportHeight, time, sceneBackdrop);
      } else {
        sceneStarfield.reset();
      }

      context.save();
      context.translate(viewportWidth / 2, viewportHeight / 2);
      context.scale(zoom, zoom);
      if (sceneStreamTransition) {
        const progress = clamp(
          sceneStreamTransition.elapsedSeconds /
            sceneStreamTransition.durationSeconds,
          0,
          1,
        );
        const easedProgress = progress * progress * (3 - 2 * progress);
        const transitionCamera = {
          x:
            sceneStreamTransition.sourceCameraGlobal.x +
            (sceneStreamTransition.targetCameraGlobal.x -
              sceneStreamTransition.sourceCameraGlobal.x) *
              easedProgress,
          y:
            sceneStreamTransition.sourceCameraGlobal.y +
            (sceneStreamTransition.targetCameraGlobal.y -
              sceneStreamTransition.sourceCameraGlobal.y) *
              easedProgress,
        };
        context.translate(-transitionCamera.x, -transitionCamera.y);
        drawStreamedSceneImages(null);
        const previousPlayerX = player.x;
        const previousPlayerY = player.y;
        player.x =
          sceneStreamTransition.sourcePlayerGlobal.x +
          (sceneStreamTransition.targetPlayerGlobal.x -
            sceneStreamTransition.sourcePlayerGlobal.x) *
            easedProgress;
        player.y =
          sceneStreamTransition.sourcePlayerGlobal.y +
          (sceneStreamTransition.targetPlayerGlobal.y -
            sceneStreamTransition.sourcePlayerGlobal.y) *
            easedProgress;
        drawSceneCharacters(null);
        player.x = previousPlayerX;
        player.y = previousPlayerY;
      } else {
        const shake = getEmergencyShakeOffset(time);
        if (world3d) drawWorld3d(world3d, time, atmosphereDt, ratio, zoom, shake, atmosphereSeconds);
        context.translate(-camera.x + shake.x, -camera.y + shake.y);
        if (!world3d) {
          // 船身流動光痕：後層在底圖下（被船殼遮住一部分），前層在牆面等前景圖層之上
          // 第二章脫離曲速後與星空同比例減速
          // 迫降時光痕跟星空同比例加速（星空倍率 ÷ 場景 backdrop.speed × 光痕額外倍率）
          const hullStreams = atmosphereParams && atmosphereState
            ? SCENE_DATA.hullStreams?.map((lane) => ({
              ...lane,
              speed: (lane.speed ?? 1) * (atmosphereState.speed / Math.max(0.01, SCENE_DATA.backdrop?.speed ?? 1)) * atmosphereParams.hullBoost,
            }))
            : resolveChapter02HullStreams(
              SCENE_DATA.hullStreams, SCENE_DATA.backdrop, storyProgressRef.current.storyFlags, currentStoryChapterRef.current, SCENE_DATA.sceneId,
            );
          sceneHullStreams.draw(context, hullStreams, "back", time, SCENE_DATA.backdrop?.mode);
          // 艦首燃燒噴焰（預設畫在船底圖下方，被船殼遮住只露出外側）
          if (atmosphereParams && atmosphereState && atmosphereParams.flameEnabled && atmosphereParams.flameLayer === "back") {
            atmosphereBowFlame.draw(context, atmosphereDt, time, atmosphereParams, atmosphereState.flameIntensity);
          }
          drawMap();
          drawWorldItemPickups(time);
          drawSceneCollision();
          drawSceneCharacters(SCENE_DATA);
          drawSceneForegroundLayers();
          drawRedAlertLighting(time);
          updateNpcBlockers();
          drawShipFire(time);
          drawNpcCollisionDebug();
          sceneHullStreams.draw(context, hullStreams, "front", time, SCENE_DATA.backdrop?.mode);
          if (atmosphereParams && atmosphereState && atmosphereParams.flameEnabled && atmosphereParams.flameLayer === "front") {
            atmosphereBowFlame.draw(context, atmosphereDt, time, atmosphereParams, atmosphereState.flameIntensity);
          }
        }
        drawWorldItemLabels();
        drawInteractionHintPoints(time);
        drawPlayerStatuses(time);
        drawPlayerInfoFloats(time);
        drawTouchEffect(time);
        drawInteractionRequirementFloats(time);
      }
      context.restore();
      drawHeldPointerIndicator(time);
      drawTouchJoystick(time);
      drawPointerCursor(time);
      drawInteractionPrompts();
    };

    const frame = (time: number) => {
      const survivalDeltaSeconds = Math.max(0, (time - lastTime) / 1000);
      const deltaTime = Math.min(survivalDeltaSeconds, 0.033);
      lastTime = time;
      updateSceneNpcWalks(deltaTime);
      updateCutsceneWorld(deltaTime);
      world3dStepped = false;
      // 每句台詞各自的鏡頭遠近；選單開著時停住，畫面全黑時直接到位
      const previousDialogueZoom = dialogueZoomFactor;
      dialogueZoomFactor = advanceDialogueZoom(
        optionsOpenRef.current ? 0 : deltaTime,
        getDialogueZoomTarget({
          flowId: chapterFlowManagerRef.current?.getActiveFlowId() ?? null,
          skipping: storySkipBlackoutGuardRef.current,
          playback: dialoguePlaybackRef.current,
          getDialogue: (dialogueId) => dialogueManagerRef.current?.get(dialogueId),
        }),
        blackScreenOpacityRef.current >= 255,
      );
      update(deltaTime, survivalDeltaSeconds);
      // 拉遠時看得到的範圍變大：鏡頭跟上之前也不能露出地圖外
      if (dialogueZoomFactor !== previousDialogueZoom && !sceneStreamTransition) {
        const zoom = getSceneZoom(viewportWidth, viewportHeight);
        camera.x = getCameraCoordinate(camera.x, viewportWidth, WORLD.width, zoom);
        camera.y = getCameraCoordinate(camera.y, viewportHeight, WORLD.height, zoom);
      }
      // 小遊戲等介面讓 update 提早結束時，3D 場景仍要繼續（角色與 NPC 站著呼吸）
      const world3d = getWorld3d(SCENE_DATA.sceneId);
      if (world3d && !world3dStepped) {
        moveInWorld3d(world3d, deltaTime, { x: 0, y: 0, mag: 1, keys: false, fast: false, blocked: true });
      }
      // Returning through an inner page does not close the outer menu. Start the
      // delay only once all blocking UI is gone, and recheck it at timer expiry.
      craftingReturnDialogueController.reconcile();
      // Clock boundaries are independent of the one-second survival settlement.
      // Publish only a changed minute; no survival calculation or per-frame render.
      const nextClockMinute = Math.floor(
        survivalTick.getClockGameMinutes(survivalStateRef.current.gameMinutes),
      );
      if (nextClockMinute !== publishedClockMinute) {
        publishedClockMinute = nextClockMinute;
        setClockMinute(nextClockMinute);
      }
      // Also covers tool cursors (welding) and directional mode, which may not
      // draw through drawPointerCursor during a blocking overlay.
      cursorPresentation.reconcile(cursorOwnership.owner, cursorOwnership.lastMouse);
      render(time);
      animationFrame = requestAnimationFrame(frame);
    };

    animationFrame = requestAnimationFrame(frame);

    return () => {
      craftingReturnDialogueController.dispose();
      completeStarCardsMatchRef.current = () => {};
      starCardsPostMatchDialogueRef.current = null;
      starCardsSessionRef.current = null;
      questSkipKeyController.cancel();
      startStarshipSleepRef.current = () => {};
      settleNaturalSurvival();
      settleNaturalSurvivalRef.current = () => {};
      saveSurvivalState(survivalStateRef.current);
      saveInteractionUsageState(interactionUsageRef.current);
      cancelAnimationFrame(animationFrame);
      operationHint.remove();
      cancelPendingTouchJoystick();
      touchJoystickView.dispose();
      resizeObserver.disconnect();
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("keydown", allowAudioPlaybackRetry);
      window.removeEventListener("pointerdown", allowAudioPlaybackRetry);
      window.removeEventListener("pointerdown", onDialoguePointerDown, true);
      window.removeEventListener("blur", onWindowBlur);
      window.removeEventListener("pointermove", onPhysicalMouseMove, true);
      window.removeEventListener("pointerdown", onPhysicalMouseMove, true);
      rememberMousePosition();
      window.removeEventListener("pagehide", rememberMousePosition);
      releaseCursorOwnership();
      cursorPresentation.dispose();
      cursorOwnership.reset();
      delete document.documentElement.dataset.cursorOwner;
      window.removeEventListener("gamepadconnected", onGamepadConnected);
      window.removeEventListener("gamepaddisconnected", onGamepadDisconnected);
      window.removeEventListener("echoes:control-bindings-changed", onControlBindingsChanged);
      window.removeEventListener("echoes:bgm-control", onBgmControlEvent);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerCancel);
      canvas.removeEventListener("lostpointercapture", onPointerCancel);
      bgmDisposed = true;
      window.clearTimeout(bgmStartGateTimer);
      requestBgmPlaybackRef.current = () => {};
      debugItemSpawnHandlerRef.current = () => false;
      mobileInteractionActionRef.current = () => {};
      sceneConnectionTransferRequestRef.current = () => false;
      canActivateStoryTriggerRef.current = () => false;
      completeStoryTriggerRef.current = () => false;
      cutsceneWorldRef.current = null;
      cutsceneZoomFactor = 1;
      dialogueZoomFactor = 1;
      // 遊戲迴圈重建時，進行中的演出步驟不能永遠等下去
      for (const timer of cutsceneTimers.splice(0)) timer.resolve();
      for (const npcId of [...npcActionWaiters.keys()]) resolveWaiters(npcActionWaiters, npcId);
      for (const npcId of [...npcWalkWaiters.keys()]) resolveWaiters(npcWalkWaiters, npcId);
      for (const fade of npcVisibilityFades.values()) for (const resolve of fade.done) resolve();
      npcVisibilityFades.clear();
      if (cutsceneCamera) for (const resolve of cutsceneCamera.done) resolve();
      cutsceneCamera = null;
      requestStoryTriggerContactCheckRef.current = () => {};
      if (playerTeleportHandlerRef.current === teleportPlayerWithTransition) {
        playerTeleportHandlerRef.current = () => false;
      }
      stopFootsteps();
      stopDialogueTyping();
      stopFrequencyFineTuningAudio(true);
      bgmDirector.dispose();
      if (bgmDirectorRef.current === bgmDirector) {
        bgmDirectorRef.current = null;
      }
      audioEvents.dispose();
      if (audioEventManagerRef.current === audioEvents) {
        audioEventManagerRef.current = null;
      }
      document.documentElement.classList.remove("gamepad-cursor-active");
      document.documentElement.classList.remove("gamepad-input-active");
      document.documentElement.classList.remove("dialogue-cursor-active");
    };
    // The game loop and prepared animation/audio resources stay alive while
    // Scene_2 and Scene_3 stream through the shared world canvas.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ownedInventoryItems = getOwnedItemStacks(playerInventory);
  const filteredInventoryItems = ownedInventoryItems
    .filter(
      (stack) =>
        inventoryCategory === "all" ||
        getInventoryDisplayCategory(stack.definition.category) === inventoryCategory,
    )
    .map((stack) => ({
      item: { ...stack.definition, count: stack.count },
      index: stack.databaseIndex,
    }));
  const inventoryPageCount = Math.max(1, Math.ceil(filteredInventoryItems.length / inventoryPageSize));
  const currentInventoryPage = Math.min(inventoryPage, inventoryPageCount - 1);
  const visibleInventoryItems = filteredInventoryItems.slice(
    currentInventoryPage * inventoryPageSize,
    currentInventoryPage * inventoryPageSize + inventoryPageSize,
  );
  const selectedInventoryStack = selectedEquippedBackpack
    ? null
    : ownedInventoryItems.find(
        (stack) => stack.databaseIndex === selectedInventoryIndex,
      ) ?? ownedInventoryItems[0] ?? null;
  const equippedBackpackItem = ITEM_BY_ID.get(equippedBackpack) ?? ITEM_BY_ID.get(DEFAULT_BACKPACK_ID)!;
  const selectedInventoryItem = selectedEquippedBackpack && equippedBackpackItem
    ? { ...equippedBackpackItem, count: 1 }
    : selectedInventoryStack
      ? { ...selectedInventoryStack.definition, count: selectedInventoryStack.count }
      : null;
  const inventoryWeight = calculateInventoryWeight(playerInventory);
  const inventoryCapacityKg = backpackCapacity(equippedBackpack);
  const inventoryWeightPercent = Math.min(
    100,
    (inventoryWeight / inventoryCapacityKg) * 100,
  );
  const inventoryCategoryCounts = ownedInventoryItems.reduce(
    (counts, stack) => {
      counts[getInventoryDisplayCategory(stack.definition.category)] += stack.count;
      return counts;
    },
    { food: 0, resource: 0, tool: 0, quest: 0 } as Record<InventoryDisplayCategory, number>,
  );

  const changeInventoryPage = (offset: number, selectLast = false) => {
    if (inventoryPageCount <= 1) return;
    clearInventoryHoverHint();
    inventoryPointerItemIndexRef.current = null;
    setInventoryContextMenu(null);
    setInventoryGamepadFocusValue("items");
    const nextPage =
      (currentInventoryPage + offset + inventoryPageCount) %
      inventoryPageCount;
    setInventoryPage(nextPage);
    const targetPosition = selectLast
      ? Math.min((nextPage + 1) * inventoryPageSize, filteredInventoryItems.length) - 1
      : nextPage * inventoryPageSize;
    const targetItem = filteredInventoryItems[targetPosition];
    if (targetItem) selectInventoryItem(targetItem.index);
  };
  changeInventoryPageRef.current = changeInventoryPage;

  const openInventoryItemContextMenu = (
    event: ReactMouseEvent<HTMLButtonElement>,
    databaseIndex: number,
  ) => {
    event.preventDefault();
    event.stopPropagation();
    const shellRect = gameShellRef.current?.getBoundingClientRect();
    const pointer = getGameShellPointerPosition(event.clientX, event.clientY);
    const menuWidth = 164;
    const menuHeight = 196;
    const menuOffsetX = 20;
    const menuOffsetY = 12;
    const menuEdgeGap = 8;
    selectInventoryItem(databaseIndex);
    // 位置先以舞台座標限制在舞台內，再加回舞台在視窗中的位移（選單為 position: fixed，以視窗為基準）
    setInventoryContextMenu({
      kind: "inventory",
      x: (shellRect?.left ?? 0) + Math.max(
        menuEdgeGap,
        Math.min(
          pointer.x + menuOffsetX,
          (shellRect?.width ?? window.innerWidth) - menuWidth - menuEdgeGap,
        ),
      ),
      y: (shellRect?.top ?? 0) + Math.max(
        menuEdgeGap,
        Math.min(
          pointer.y + menuOffsetY,
          (shellRect?.height ?? window.innerHeight) - menuHeight - menuEdgeGap,
        ),
      ),
      databaseIndex,
    });
  };

  // 手機直式：點道具後在該格子正下方彈出功能選單（下方放不下時改放在格子上方）
  const openInventoryItemMenuBelow = (cell: HTMLElement, databaseIndex: number) => {
    const shellRect = gameShellRef.current?.getBoundingClientRect();
    const cellRect = cell.getBoundingClientRect();
    const menuWidth = 164;
    const menuHeight = 196;
    const menuGap = 6;
    const menuEdgeGap = 8;
    const left = shellRect?.left ?? 0;
    const top = shellRect?.top ?? 0;
    const width = shellRect?.width ?? window.innerWidth;
    const height = shellRect?.height ?? window.innerHeight;
    const below = cellRect.bottom + menuGap;
    const y = below + menuHeight <= top + height - menuEdgeGap
      ? below
      : Math.max(top + menuEdgeGap, cellRect.top - menuGap - menuHeight);
    setInventoryContextMenu({
      kind: "inventory",
      x: Math.max(
        left + menuEdgeGap,
        Math.min(cellRect.left + cellRect.width / 2 - menuWidth / 2, left + width - menuWidth - menuEdgeGap),
      ),
      y,
      databaseIndex,
    });
  };

  const handleUiInputClickCapture = (event: ReactMouseEvent<HTMLElement>) => {
    if (!(event.target instanceof Element)) return;
    const inputTarget = event.target.closest(
      [
        ".inventory-dialog button",
        ".inventory-context-menu button",
        ".inventory-hotbar .hotbar-slot",
        ".inventory-trigger",
        ".quest-collapse",
        ".survival-toggle-hitbox",
        ".minimap-hud",
        ".options-trigger",
        ".options-close",
      ].join(","),
    );
    if (inputTarget) playOneShotAudio("uiInput");
  };

  const handleUiInputContextMenuCapture = (
    event: ReactMouseEvent<HTMLElement>,
  ) => {
    if (dialoguePlaybackRef.current) {
      event.preventDefault();
      event.stopPropagation();
      activateQuestPromptInputMode("keyboard-mouse");
      toggleDialogueHistory();
      return;
    }
    if (!(event.target instanceof Element)) return;
    if (event.target.closest(".inventory-item, .hotbar-slot")) {
      playOneShotAudio("uiInput");
    }
  };

  const openHotbarContextMenu = (
    event: ReactMouseEvent<HTMLButtonElement>,
    slotIndex: number,
  ) => {
    event.preventDefault();
    event.stopPropagation();
    if (storyInputLockedRef.current) return;
    const slotRect = event.currentTarget.getBoundingClientRect();
    const shellRect = gameShellRef.current?.getBoundingClientRect();
    const shellLeft = shellRect?.left ?? 0;
    const shellWidth = shellRect?.width ?? window.innerWidth;
    const menuHalfWidth = 75;
    const menuEdgeGap = 8;
    const slotCenterX = slotRect.left - shellLeft + slotRect.width / 2;
    activeHotbarSlotRef.current = slotIndex;
    setActiveHotbarSlot(slotIndex);
    // 位置先以舞台座標限制在舞台內，再加回舞台在視窗中的位移（選單為 position: fixed，以視窗為基準）
    setInventoryContextMenu({
      kind: "hotbar",
      x: shellLeft + Math.max(
        menuHalfWidth + menuEdgeGap,
        Math.min(
          slotCenterX,
          shellWidth - menuHalfWidth - menuEdgeGap,
        ),
      ),
      y: slotRect.top - menuEdgeGap,
      slotIndex,
    });
  };

  const showUnavailableInventoryAction = (label: string) => {
    showInventoryFeedback(`${label}功能暫未開放`);
    setInventoryContextMenu(null);
  };

  const confirmRestartNewGame = async () => {
    if (newGameRestartInProgressRef.current) return;
    newGameRestartInProgressRef.current = true;
    dismissNewPlayerTutorial();
    // Stop every older runtime snapshot from being queued after the reset.
    // Any write already in flight remains ahead of the fresh New Game save in
    // portableSaveWriteRef, so the reset snapshot is guaranteed to be last.
    portableSaveHydratedRef.current = false;
    if (portableAutosaveTimerRef.current !== null) {
      window.clearTimeout(portableAutosaveTimerRef.current);
      portableAutosaveTimerRef.current = null;
    }
    const progress = resetStoredNewGameProgress();
    questDebugItemAllGrantedRef.current = false;
    survivalTick.clear();
    survivalStateRef.current = progress.survival;
    interactionUsageRef.current = progress.interactionUsage;
    playerInventoryRef.current = progress.inventory;
    equippedBackpackRef.current = progress.equippedBackpack;
    setEquippedBackpack(progress.equippedBackpack);
    observedBackpackInventoryRef.current = progress.inventory;
    setPendingBackpacks([]);
    collectedWorldItemIdsRef.current = progress.collectedWorldItemIds;
    hotbarAssignmentsRef.current = progress.hotbarAssignments;
    currentStoryChapterRef.current = progress.story.currentChapter;
    bgmDirectorRef.current?.setChapter(progress.story.currentChapter);
    storyProgressRef.current = progress.story;
    campPowerStateRef.current = progress.campPower;
    droppedWorldItemSequenceRef.current = 0;
    itemPointProgressRef.current = progress.itemPointProgress;
    sceneEntryCollectedItemPointIdsRef.current.clear();
    worldItemSpawnMotionsRef.current.clear();
    worldItemLandingAudioPlayedRef.current.clear();
    activeHotbarSlotRef.current = 0;
    selectedInventoryIndexRef.current = DEFAULT_SELECTED_INVENTORY_INDEX;
    applyDroppedWorldItems(progress.droppedWorldItems);

    setSurvivalState(progress.survival);
    setCampPowerState(progress.campPower);
    setPlayerInventory(progress.inventory);
    setCollectedWorldItemIds(progress.collectedWorldItemIds);
    setHotbarAssignments(progress.hotbarAssignments);
    setActiveHotbarSlot(0);
    setSelectedInventoryIndex(DEFAULT_SELECTED_INVENTORY_INDEX);
    setInventoryPage(0);
    setInventoryCategory("all");
    setHotbarFeedback(null);
    setQuestCollapsed(true);
    setQuestMobileMode("collapsed");
    setSurvivalExpanded(false);
    setSurvivalMobileMode("collapsed");
    setOptionsPanelOpen(false);
    const freshSave: EchoesSaveData = {
      format: SAVE_DATA_FORMAT,
      schemaVersion: SAVE_DATA_SCHEMA_VERSION,
      savedAt: new Date().toISOString(),
      slotKind: "auto",
      summary: {
        chapterId: "chapter-3",
        chapterName: "第 3 章",
        questId: "free-exploration",
        questName: "新遊戲",
        stageId: "",
        stageName: "",
      },
      progress: {
        sceneId: DEFAULT_SCENE_ID,
        survival: progress.survival,
        inventory: progress.inventory,
        equippedBackpack: progress.equippedBackpack,
        quest: { schemaVersion: 1, quests: {} },
        story: progress.story,
        campPower: progress.campPower,
        interactionUsage: progress.interactionUsage,
        itemPointProgress: progress.itemPointProgress,
        collectedWorldItemIds: [],
        droppedWorldItems: [],
      },
    };
    applySaveDataToRuntimeStorage(freshSave);
    try {
      const writeFreshNewGame = async () => {
        await writeSaveDataSlot("autosave", freshSave);
      };
      portableSaveWriteRef.current = portableSaveWriteRef.current.then(
        writeFreshNewGame,
        writeFreshNewGame,
      );
      await portableSaveWriteRef.current;
      clearNewGameResetPending();
    } catch (error) {
      // Local runtime storage is already reset. Keep the pending marker so the
      // next hydration cannot revive the stale autosave; a later successful
      // autosave will clear it automatically.
      console.error("[Echoes SaveData] 新遊戲自動存檔寫入失敗：", error);
    } finally {
      window.location.reload();
    }
  };

  const handleStoryPointerDownCapture = (
    event: ReactPointerEvent<HTMLElement>,
  ) => {
    if (newPlayerTutorialOpenRef.current) return;
    if (timePassInputLockedRef.current) {
      if (
        event.target instanceof Element &&
        event.target.closest(
          ".chapter04-save-confirmation-overlay, .options-overlay",
        )
      ) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (event.pointerType !== "touch" || !event.isPrimary) return;
    beginStorySkipHold("touch");
  };

  const handleStoryPointerUpCapture = (
    event: ReactPointerEvent<HTMLElement>,
  ) => {
    if (newPlayerTutorialOpenRef.current) return;
    if (dialogueHistoryOpenRef.current) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (timePassInputLockedRef.current) {
      if (
        event.target instanceof Element &&
        event.target.closest(
          ".chapter04-save-confirmation-overlay, .options-overlay",
        )
      ) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (
      event.pointerType !== "touch" ||
      storySkipHoldRef.current?.source !== "touch"
    ) {
      return;
    }
    const revealed = storySkipHoldRef.current.revealed;
    cancelStorySkipHold(revealed);
    if (revealed) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (
      dialoguePlaybackRef.current &&
      event.target instanceof Element &&
      !event.target.closest(".dialogue-box, .dialogue-choice-list")
    ) {
      event.preventDefault();
      event.stopPropagation();
      // 選項視窗開啟時點空白處不做事，必須點選項（避免誤選）
      if (!dialoguePlayer.isChoosing()) advanceDialogue();
    }
  };

  const handleGameShellClickCapture = (
    event: ReactMouseEvent<HTMLElement>,
  ) => {
    const isChapterTransitionUiClick =
      event.target instanceof Element &&
      Boolean(
        event.target.closest(
          ".chapter04-save-confirmation-overlay, .options-overlay",
        ),
      );
    if (timePassInputLockedRef.current) {
      if (!isChapterTransitionUiClick) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
    }
    if (suppressNextStoryClickRef.current && !isChapterTransitionUiClick) {
      suppressNextStoryClickRef.current = false;
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    handleUiInputClickCapture(event);
  };

  const draggedInventoryItem = inventoryDrag
    ? ITEM_BY_ID.get(inventoryDrag.itemId) ?? null
    : null;
  const renderSurvivalValueTween = (metricId: SurvivalMetricId) => {
    const tween = survivalValueTweens[metricId];
    if (!tween) return null;
    const elapsedMilliseconds = Math.max(
      0,
      window.performance.now() - tween.startedAt,
    );
    if (elapsedMilliseconds >= SURVIVAL_VALUE_TWEEN_DURATION_MS) return null;
    return (
      <span
        className={`survival-value-tween is-${tween.delta > 0 ? "increase" : "decrease"}`}
        key={tween.sequence}
        style={{ animationDelay: `-${elapsedMilliseconds}ms` }}
        aria-hidden="true"
      >
        {tween.delta > 0 ? "+" : ""}{tween.delta}
      </span>
    );
  };
  const contextInventoryItem =
    inventoryContextMenu?.kind === "inventory"
      ? ITEM_DATABASE[inventoryContextMenu.databaseIndex]?.item ?? null
      : null;
  const contextHotbarItemId =
    inventoryContextMenu?.kind === "hotbar"
      ? hotbarAssignments[inventoryContextMenu.slotIndex] ?? null
      : null;
  const contextHotbarItem = contextHotbarItemId
    ? ITEM_BY_ID.get(contextHotbarItemId) ?? null
    : null;
  const itemUseConfirmationItem = itemUseConfirmation
    ? ITEM_BY_ID.get(itemUseConfirmation.itemId) ?? null
    : null;
  const campPowerRefillItem = ITEM_BY_ID.get(CAMP_POWER_REFILL_ITEM_ID) ?? null;
  const campPowerRefillArtwork = campPowerRefillItem
    ? getInventoryItemArtworkPreview(campPowerRefillItem.id)
    : null;
  const campPowerPreviewCurrent = Math.max(
    0,
    Math.min(CAMP_POWER_CAPACITY, Math.floor(campPowerState.current)),
  );
  const campPowerPreviewNext = Math.min(
    CAMP_POWER_CAPACITY,
    campPowerPreviewCurrent + CAMP_POWER_REFILL_AMOUNT,
  );
  const itemUseConfirmationAction = itemUseConfirmationItem?.useAction ?? null;
  const itemUseConfirmationVerb =
    resolveItemUseActionVerb(itemUseConfirmationAction?.verb);
  const itemUseConfirmationRewardText = itemUseConfirmationAction
    ? itemUseConfirmationAction.rewards
        .map((reward) => {
          const rewardItem = ITEM_BY_ID.get(reward.itemId);
          return `「${rewardItem?.name ?? reward.itemId}」×${reward.quantity}`;
        })
        .join("、")
    : "";
  const itemUseConfirmationDeliveryText = itemUseConfirmationAction
    ? (() => {
        const deliveries = new Set(
          itemUseConfirmationAction.rewards.map((reward) => reward.delivery),
        );
        if (deliveries.size > 1) return "取得的道具將依設定放入背包或生成於角色附近。";
        return deliveries.has("world")
          ? "取得的道具將生成於角色附近。"
          : "取得的道具將直接放入背包。";
      })()
    : "";
  const itemUseConfirmationSources: ItemChangeVisualEntry[] =
    itemUseConfirmationItem?.backpackCapacityKg
      ? [{
          item: equippedBackpackItem,
          label: equippedBackpackItem.name.replace(/^\d+kg\s*/, ""),
          quantity: 1,
          quantityLabel: `${equippedBackpackItem.backpackCapacityKg}kg`,
          state: "available",
          imageSrc: getInventoryItemArtworkPreview(equippedBackpackItem.id)?.iconPath,
        }]
      : itemUseConfirmationItem && itemUseConfirmationAction
      ? [{
          item: itemUseConfirmationItem,
          label: itemUseConfirmationItem.name,
          quantity: Math.max(
            1,
            Math.floor(Number(itemUseConfirmationAction.consumeQuantity) || 1),
          ),
          state: "available",
          imageSrc: getInventoryItemArtworkPreview(itemUseConfirmationItem.id)?.iconPath,
        }]
      : [];
  const itemUseConfirmationTargets: ItemChangeVisualEntry[] =
    itemUseConfirmationItem?.backpackCapacityKg
      ? [{
          item: itemUseConfirmationItem,
          label: itemUseConfirmationItem.name.replace(/^\d+kg\s*/, ""),
          quantity: 1,
          quantityLabel: `${itemUseConfirmationItem.backpackCapacityKg}kg`,
          state: "result",
          imageSrc: getInventoryItemArtworkPreview(itemUseConfirmationItem.id)?.iconPath,
        }]
      : itemUseConfirmationAction
      ? itemUseConfirmationAction.rewards.map((reward) => {
          const item = ITEM_BY_ID.get(reward.itemId) ?? null;
          return {
            item,
            label: item?.name ?? reward.itemId,
            quantity: reward.quantity,
            state: "result" as const,
            imageSrc: item
              ? getInventoryItemArtworkPreview(item.id)?.iconPath
              : undefined,
          };
        })
      : [];
  const questItemSubmissionSources: ItemChangeVisualEntry[] =
    questItemSubmissionPrompt?.requirements.map((requirement) => {
      const item = ITEM_BY_ID.get(requirement.itemId) ?? null;
      const artwork = item ? getInventoryItemArtworkPreview(item.id) : null;
      return {
        item,
        label: requirement.itemName,
        quantity: requirement.quantity,
        state: requirement.completed
          ? "submitted"
          : (playerInventory[requirement.itemId] ?? 0) >= requirement.quantity
            ? "available"
            : "missing",
        imageSrc: artwork?.iconPath,
      };
    }) ?? [];
  const questItemSubmissionTargets: ItemChangeVisualEntry[] = questItemSubmissionPrompt
    ? [{
        label:
          questItemSubmissionPrompt.interactable.id === COMMUNICATION_ARRAY_INTERACTION_ID
            ? "通訊陣列"
            : questItemSubmissionPrompt.interactable.label,
        state: "result",
        imageSrc:
          questItemSubmissionPrompt.interactable.id === COMMUNICATION_ARRAY_INTERACTION_ID
            ? COMMUNICATION_ARRAY_TARGET_ICON_SRC
            : questItemSubmissionPrompt.interactable.label.trim() === "趨光植物"
              ? "/ui/items/phototropic-plant.png"
              : undefined,
      }]
    : [];
  const canConfirmQuestItemSubmission = questItemSubmissionPrompt
    ? (playerInventory[questItemSubmissionPrompt.itemId] ?? 0) >=
      questItemSubmissionPrompt.quantity
    : true;
  const questItemSubmissionInventoryText = questItemSubmissionPrompt
    ? questItemSubmissionPrompt.requirements
        .map(
          (requirement) =>
            `${requirement.itemName} ×${playerInventory[requirement.itemId] ?? 0}`,
        )
        .join("　／　")
    : "";
  const timeElapsedClockMotion = timeElapsedNotice
    ? getElapsedClockHandMotion(
        timeElapsedNotice.startGameMinutes,
        timeElapsedNotice.gameMinutes,
      )
    : null;
  const timeElapsedClockStyle = timeElapsedClockMotion
    ? ({
        "--clock-minute-start": `${timeElapsedClockMotion.minuteStartDegrees}deg`,
        "--clock-minute-travel": `${timeElapsedClockMotion.minuteTravelDegrees}deg`,
        "--clock-hour-start": `${timeElapsedClockMotion.hourStartDegrees}deg`,
        "--clock-hour-travel": `${timeElapsedClockMotion.hourTravelDegrees}deg`,
      } as CSSProperties)
    : undefined;
  const questCompletedObjectiveCount = activeQuestHud?.objectives.filter(
    (objective) => !objective.failed && objective.current >= objective.required,
  ).length ?? 0;
  const questObjectiveCount = activeQuestHud?.objectives.length ?? 0;
  const activeQuestHudEvent = questHudEvent?.questId === activeQuestHud?.id
    ? questHudEvent
    : null;
  const activeNewPlayerTutorialStep = newPlayerTutorialStep
    ? getNewPlayerTutorialStep(newPlayerTutorialStep)
    : null;
  const survivalDeathWarning = getSurvivalDeathWarning(survivalState);
  useEffect(() => {
    const reason = survivalDeathWarning?.reason ?? null;
    if (!reason) {
      if (!survivalState.gameOverReason) {
        deathWarningAudioReasonRef.current = null;
        bgmDirectorRef.current?.clearEvent("survival-death-imminent");
      }
      return;
    }
    if (deathWarningAudioReasonRef.current === reason) return;
    deathWarningAudioReasonRef.current = reason;
    bgmDirectorRef.current?.triggerEvent("survival-death-imminent");
    playOneShotAudio("deathImminentBreathing");
  }, [survivalDeathWarning?.reason, survivalState.gameOverReason]);

  useEffect(() => {
    const reason = survivalState.gameOverReason;
    if (!reason) {
      gameOverAudioReasonRef.current = null;
      return;
    }
    if (gameOverAudioReasonRef.current === reason) return;
    gameOverAudioReasonRef.current = reason;
    bgmDirectorRef.current?.triggerEvent("survival-death-imminent");
    playOneShotAudio("gameOverImageRevealed");
  }, [survivalState.gameOverReason]);

  const dayNightStyle = getDayNightCssVariables(
    survivalState.gameMinutes,
  ) as CSSProperties;
  const activePlayerShadowTuning = playerShadowTuning[facing];
  const playerShadowTuningControls: Array<{
    id: OptionsMenuItem;
    field: PlayerShadowTuningField;
    label: string;
    minimum: number;
    maximum: number;
    step: number;
    suffix: string;
  }> = [
    { id: "shadow-ambient-x", field: "ambientOffsetX", label: "環境影 X", minimum: -80, maximum: 80, step: 1, suffix: "px" },
    { id: "shadow-ambient-y", field: "ambientOffsetY", label: "環境影 Y", minimum: -80, maximum: 80, step: 1, suffix: "px" },
    { id: "shadow-boots-x", field: "bootOffsetX", label: "靴底影 X", minimum: -80, maximum: 80, step: 1, suffix: "px" },
    { id: "shadow-boots-y", field: "bootOffsetY", label: "靴底影 Y", minimum: -80, maximum: 80, step: 1, suffix: "px" },
    { id: "shadow-width", field: "widthPercent", label: "陰影寬度", minimum: 50, maximum: 300, step: 5, suffix: "%" },
    { id: "shadow-height", field: "heightPercent", label: "陰影高度", minimum: 50, maximum: 300, step: 5, suffix: "%" },
  ];

  return (
    <div
      className="game-viewport"
      onContextMenu={(event) => event.preventDefault()}
      onPointerDownCapture={(event) => {
        activateQuestPromptInputMode(
          event.pointerType === "touch" ? "mobile" : "keyboard-mouse",
        );
      }}
      onPointerDown={(event) => {
        if (
          inventoryContextMenu &&
          !(event.target as Element).closest?.(".inventory-context-menu")
        ) {
          setInventoryContextMenu(null);
        }
      }}
    >
      <div
        className="game-backdrop"
        style={{ backgroundImage: `url(${MAP_SOURCE})` }}
        aria-hidden="true"
      />
      <main
        ref={gameShellRef}
        data-interaction-illustration={interactionIllustration.view ? "open" : undefined}
        data-mobile-hud-shared-space={mobileHudCanShare ? "true" : "false"}
        className={`game-shell${stageFullscreen ? " is-fullscreen" : ""}${storyFlowActive ? " is-story-flow" : ""}${storyFlowPaused ? " is-story-flow-paused" : ""}${storyInputLocked ? " is-story-input-locked" : ""}${newPlayerTutorialStep ? " is-new-player-tutorial" : ""}${survivalDeathWarning ? " is-death-imminent" : ""}`}
        onClickCapture={handleGameShellClickCapture}
        onPointerDownCapture={handleStoryPointerDownCapture}
        onPointerUpCapture={handleStoryPointerUpCapture}
        onPointerCancelCapture={() => cancelStorySkipHold(true)}
        onContextMenuCapture={handleUiInputContextMenuCapture}
      >
      <span className="mobile-hud-space-probe" aria-hidden="true" />
      {interactionIllustration.view && <InteractionIllustrationOverlay view={interactionIllustration.view}
        onClose={() => { void illustrationController.close(); }} onError={() => illustrationController.cancel()} />}
      {plantPuzzle.view && <PhototropicPuzzleOverlay key={plantPuzzle.view.id} ref={plantPuzzle.control} view={plantPuzzle.view} gamepadMode={questPromptInputMode === "gamepad"} onIntroduced={() => plantController.markIntroduced()} onReady={() => plantBgm.vinesReady()} onSuccessDialogueComplete={() => plantBgm.dialogueCompleted()} onInput={() => playOneShotAudio("uiInput")} onVineMotion={motion => audioEventManagerRef.current?.setPlantVineMotion(motion)} onSuccessDialogue={id => dialogueManager.playRegistered(id, { id, label: id, type: "dialogue" })} onChange={(slot, angle) => plantController.update(plantPuzzle.view!.id, slot, angle)} onFinish={(state, solved) => plantController.finish(state, solved, plantPuzzle.view!.id)} />}
      {plantSuccessVisible && <div className="plant-success-message" role="status"><span>{PLANT_SUCCESS_MESSAGE}</span></div>}
      <canvas
        ref={canvasRef}
        className={`game-canvas${virtualCursorControlsEnabled ? "" : " physical-cursor-enabled"}`}
        aria-label="八方向角色移動地圖測試場景"
        tabIndex={0}
      />
      <WarpExitSmearOverlay ref={warpExitSmearOverlayRef} source={canvasRef} />

      {dayNightEffectEnabled ? (
        <div
          className="day-night-overlay"
          style={dayNightStyle}
          data-time={`${String(gameClock.hour).padStart(2, "0")}:${String(gameClock.minute).padStart(2, "0")}`}
          aria-hidden="true"
        />
      ) : null}

      {/* 劇情演出：電影黑邊（在黑畫面與對話框之下）、閃白 */}
      <div
        className={`cutscene-letterbox${cutsceneLetterbox.visible ? " is-visible" : ""}`}
        style={{ "--cutscene-letterbox-ms": `${cutsceneLetterbox.durationMs}ms` } as CSSProperties}
        aria-hidden="true"
      >
        <i />
        <i />
      </div>
      {cutsceneFlash ? (
        <div
          key={cutsceneFlash.sequence}
          className="cutscene-flash"
          style={{ "--cutscene-flash-ms": `${cutsceneFlash.durationMs}ms` } as CSSProperties}
          onAnimationEnd={() => setCutsceneFlash((current) => current?.sequence === cutsceneFlash.sequence ? null : current)}
          aria-hidden="true"
        />
      ) : null}
      <BlackScreenOverlay
        ref={blackScreenOverlayRef}
        virtualCursorControlsEnabled={virtualCursorControlsEnabled}
      />
      {sceneLoading ? <LoadingHint /> : null}
      <WhiteRiftOverlay ref={whiteRiftOverlayRef} paused={storyFlowPaused} />
      <Chapter02CountdownOverlay
        view={chapter02CountdownView}
        introKey={chapter02CountdownIntroKey}
        getRemainingMs={() => chapter02CountdownRemainingRef.current}
      />

      {storyCenteredText ? (
        <section
          key={storyCenteredText.sequence}
          className={`story-centered-text${storyCenteredText.fadeOnly ? " is-fade-only" : ""}`}
          style={{
            "--story-text-fade-in": `${storyCenteredText.fadeInMs}ms`,
            "--story-text-fade-out": `${storyCenteredText.fadeOutMs}ms`,
            "--story-text-fade-out-delay": `${storyCenteredText.fadeInMs + storyCenteredText.holdMs}ms`,
          } as CSSProperties}
          aria-live="polite"
        >
          {storyCenteredText.lines.map((line, index) => {
            const fontSizePx = storyCenteredText.fontSizesPx?.[index];
            return (
              <p
                key={`${index}-${line}`}
                // 劇情資料指定的字級在手機版隨 --story-text-scale（＝UI 比例）縮小，保留最小 13px（PC 為 1，不變）
                style={fontSizePx ? { fontSize: `max(${Math.min(fontSizePx, 13)}px, calc(${fontSizePx}px * var(--story-text-scale, 1)))` } : undefined}
              >
                {line}
              </p>
            );
          })}
        </section>
      ) : null}

      {centeredTextHoldSkipPromptVisible ? (
        <div
          className="story-centered-text-hold-skip-prompt"
          role="status"
          aria-label="再次按 A 略過開場字幕"
        >
          <span aria-hidden="true">SKIP</span>
        </div>
      ) : null}

      {chapter04SavePromptOpen ? (
        <div className="chapter04-save-confirmation-overlay">
          <section
            className="chapter04-save-confirmation"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="chapter04-save-confirmation-title"
          >
            <div className="chapter04-save-emblem" aria-hidden="true">
              <i /><b><span>IV</span></b><i />
            </div>
            <small>CHAPTER 04 · SAVE CHECKPOINT</small>
            <h2 id="chapter04-save-confirmation-title">
              要手動儲存目前的遊戲進度嗎?
            </h2>
            <p>儲存完成後，將正式進入第四章。</p>
            <div className="chapter04-save-confirmation-actions">
              <button
                className={chapter04SavePromptChoice === "manual" ? "is-selected" : undefined}
                type="button"
                disabled={chapter04TransitionBusy}
                data-gamepad-selected={chapter04SavePromptChoice === "manual" || undefined}
                onFocus={() => setChapter04SavePromptChoiceValue("manual")}
                onMouseEnter={() => setChapter04SavePromptChoiceValue("manual")}
                onClick={chooseChapter04ManualSave}
              >
                <strong>確認</strong>
                <span>開啟存檔分頁，由玩家選擇欄位</span>
              </button>
              <button
                className={`is-autosave${chapter04SavePromptChoice === "autosave" ? " is-selected" : ""}`}
                type="button"
                disabled={chapter04TransitionBusy}
                data-gamepad-selected={chapter04SavePromptChoice === "autosave" || undefined}
                onFocus={() => setChapter04SavePromptChoiceValue("autosave")}
                onMouseEnter={() => setChapter04SavePromptChoiceValue("autosave")}
                onClick={() => void chooseChapter04Autosave()}
              >
                <strong>自動儲存</strong>
                <span>直接覆寫 AUTO，不再二次確認</span>
              </button>
            </div>
            <div className="chapter04-save-confirmation-status" aria-live="polite">
              {chapter04TransitionStatus}
            </div>
            <footer><GamepadHint enabled={questPromptInputMode === "gamepad"} text="十字鍵／左搖桿：選擇　A：確認　右搖桿：虛擬游標" /></footer>
          </section>
        </div>
      ) : null}

      {storySkipVisible ? (
        <section
          key={storySkipSequence}
          className="story-skip-progress"
          role="status"
          aria-label="正在跳過劇情"
        >
          <span>SKIP</span>
          <i><b /></i>
        </section>
      ) : null}

      {mainObjectiveMarker ? (
        <MainObjectiveMarker
          key={mainObjectiveMarker.sequence}
          durationMs={mainObjectiveMarker.durationMs}
        />
      ) : null}

      {debugItemSpawnerOpen ? (
        <form
          className="debug-item-spawner"
          aria-label="Debug 指令列"
          onSubmit={submitDebugItemSpawn}
        >
          <span className="debug-item-spawner-label">DEBUG COMMAND</span>
          <input
            ref={debugItemInputRef}
            value={debugItemSpawnCommand}
            onChange={(event) => setDebugItemSpawnCommand(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.preventDefault();
                closeDebugItemSpawner();
              } else if (event.key === "Enter") {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              } else if (event.key === "ArrowUp" && lastDebugCommandRef.current) {
                event.preventDefault();
                const recalledCommand = lastDebugCommandRef.current;
                const input = event.currentTarget;
                setDebugItemSpawnCommand(recalledCommand);
                window.setTimeout(() => {
                  input.setSelectionRange(recalledCommand.length, recalledCommand.length);
                }, 0);
              }
            }}
            placeholder="Dead／Quest Stage Next／Quest Next／Quest Goto 5 Stage 3／Game 4／Item All"
            aria-label="輸入 Debug 指令"
            autoComplete="off"
            spellCheck={false}
          />
          <button type="submit" aria-label="執行 Debug 指令">Enter</button>
        </form>
      ) : null}

      <header className="survival-clock survival-clock-mobile" aria-label="遊戲日期與時間">
        <span>
          <span className="hud-frame-art" aria-hidden="true"><span className="hud-frame-glow" /></span>
          Day <strong>{gameClock.day}</strong>
        </span>
        <span>
          <span className="hud-frame-art" aria-hidden="true"><span className="hud-frame-glow" /></span>
          <i aria-hidden="true">{gameClock.hour >= 6 && gameClock.hour < 18 ? "☀" : "☾"}</i>
          <strong>{String(gameClock.hour).padStart(2, "0")}:{String(gameClock.minute).padStart(2, "0")}</strong>
        </span>
      </header>

      <section
        className="compass-strip"
        aria-label={`角色目前面向：${DIRECTION_NAMES[facing]}`}
      >
        <div className="compass-minor-ticks" aria-hidden="true">
          {COMPASS_MINOR_TICK_POSITIONS.map((position) => (
            <i key={position} style={{ left: `${position}%` }} />
          ))}
        </div>
        <div className="compass-directions">
          {getCompassWindow(facing).map(({ direction, offset }) => (
            <span
              key={`${direction}-${offset}`}
              className={`compass-direction${offset === 0 ? " is-current" : ""}${["N", "S", "E", "W"].includes(direction) ? " is-cardinal" : ""}`}
            >
              {direction}
            </span>
          ))}
        </div>
      </section>

      <DialoguePlayerView view={dialogueView} history={dialogueHistoryView} historyScrollable={dialogueHistoryScrollable}
        textSize={dialogueTextSize} gamepadMode={questPromptInputMode === "gamepad"}
        boxRef={dialogueBoxRef} historyScrollRef={dialogueHistoryScrollRef} historyCloseRef={dialogueHistoryCloseRef}
        onAdvance={advanceDialogue} onOpenHistory={openDialogueHistory} onCloseHistory={closeDialogueHistory}
        choice={dialogueChoiceView} onChooseOption={index => dialoguePlayer.confirmChoice(index)} onHoverOption={index => dialoguePlayer.hoverChoice(index)}
        onFullscreen={!openingFullscreenPromptDismissed && blackScreenVisible && mobileHudLayout && !stageFullscreen ? () => {
          setOpeningFullscreenPromptDismissed(true);
          void toggleStageFullscreen();
        } : undefined} />

      {timeElapsedNotice ? (
        <section
          key={timeElapsedNotice.sequence}
          className={`time-elapsed-notice${timeElapsedNotice.dismissing ? " is-dismissing" : ""}`}
          role="status"
          aria-live="polite"
        >
          <span className="hud-frame-art time-notice-surface" aria-hidden="true"><span className="time-notice-texture" /></span>
          <div className="time-elapsed-notice-content">
            <span
              className="time-elapsed-clock-icon"
              style={timeElapsedClockStyle}
              aria-hidden="true"
            />
            <span>
              時間經過了 {formatElapsedGameHours(timeElapsedNotice.gameMinutes)} 小時
            </span>
          </div>
        </section>
      ) : null}

      {questEventNotice ? (
        <section
          key={questEventNotice.sequence}
          className={`time-elapsed-notice quest-event-notice is-${questEventNotice.kind}`}
          role="status"
          aria-live="polite"
          data-quest-event-notice={questEventNotice.kind}
        >
          <span className="hud-frame-art time-notice-surface" aria-hidden="true"><span className="time-notice-texture" /></span>
          <div className="time-elapsed-notice-content">
            <span className="quest-event-notice-icon" aria-hidden="true">!</span>
            <span>
              {questEventNotice.kind === "completed"
                ? "任務目標已完成"
                : "已啟動任務目標"}
            </span>
          </div>
        </section>
      ) : null}

      <p
        className={`gamepad-connection-status${gamepadConnected ? " is-connected" : ""}`}
        role="status"
        aria-live="polite"
      >
        🎮 {gamepadConnected ? "手把已連線" : "請按手把任一按鈕啟用"}
      </p>

      <aside
        ref={survivalHudRef}
        className={`survival-hud${survivalPanelExpanded ? " is-expanded" : ""}${
          // 手機版開背包時生存 UI 縮成 mini（桌機則隱藏，由背包內的生存背包欄顯示數值）
          mobileHudLayout && visibleSurvivalMobileMode === "mini" ? " is-mobile-mini" : ""
        }${inventoryOpen ? (mobileHudLayout ? " is-inventory-mini" : " is-inventory-open") : ""}${survivalInfoExpanded ? " is-info-expanded" : ""}`}
        aria-label="生存狀態指示表"
      >
        <header className="survival-clock survival-clock-desktop">
          <span>
            <span className="hud-frame-art" aria-hidden="true"><span className="hud-frame-glow" /></span>
            Day <strong>{gameClock.day}</strong>
          </span>
          <span>
            <span className="hud-frame-art" aria-hidden="true"><span className="hud-frame-glow" /></span>
            <i aria-hidden="true">{gameClock.hour >= 6 && gameClock.hour < 18 ? "☀" : "☾"}</i>
            <strong>{String(gameClock.hour).padStart(2, "0")}:{String(gameClock.minute).padStart(2, "0")}</strong>
          </span>
        </header>
        <div
          className="survival-mobile-minimal-panel"
          aria-hidden={!mobileHudLayout || visibleSurvivalMobileMode !== "mini"}
        >
          <span className="hud-frame-art" aria-hidden="true"><span className="hud-frame-glow" /></span>
          <span className="survival-mobile-mini-arrow" aria-hidden="true" />
          <i aria-hidden="true">{SURVIVAL_STATS[0].symbol}</i>
          <b aria-hidden="true">
            <em style={{ width: `${survivalState.values.stamina}%` }} />
          </b>
          {/* 手機 mini：四項生存數值以圓環顯示（取代原本的單一體力條） */}
          <span className="survival-mini-stats" aria-hidden="true">
            {SURVIVAL_STATS.map((stat) => {
              const value = survivalState.values[stat.id];
              return (
                <span
                  className={`survival-mini-stats-item is-${stat.id}${value <= 30 ? " is-low" : ""}`}
                  key={stat.id}
                  style={{ "--value": value } as CSSProperties}
                >
                  <i>{stat.symbol}</i>
                </span>
              );
            })}
          </span>
        </div>
        <div className="survival-frame-shell" aria-hidden="true">
          <span className="hud-frame-art"><span className="hud-frame-glow" /></span>
        </div>
        <div className="survival-content-mask">
        <div
          className="survival-mini-panel"
          aria-hidden={survivalInfoExpanded || visibleSurvivalMobileMode === "mini"}
        >
          {SURVIVAL_STATS.map((stat) => {
            const value = survivalState.values[stat.id];
            const critical = value <= 20;
            return (
            <span className={`survival-mini-stat is-${stat.id}${critical ? " is-critical" : ""}`} key={stat.id} title={`${stat.label} ${getSurvivalDisplayValue(value)}/100`}>
              <i aria-hidden="true">{stat.symbol}</i>
              <b aria-hidden="true"><em style={{ width: `${value}%` }} /></b>
              <small>{getSurvivalDisplayValue(value)}</small>
            </span>
          )})}
        </div>
        <div className="survival-panel" aria-hidden={!survivalInfoExpanded}>
          {SURVIVAL_STATS.map((stat) => {
            const value = survivalState.values[stat.id];
            const critical = value <= 20;
            return (
            <div className={`survival-stat is-${stat.id}${critical ? " is-critical" : ""}`} key={stat.id}>
              <span className="survival-stat-icon" aria-hidden="true">{stat.symbol}</span>
              <span className="survival-stat-label">{stat.label}</span>
              <output>{getSurvivalDisplayValue(value)}/100</output>
              <span className="survival-meter" aria-hidden="true">
                <i style={{ width: `${value}%` }} />
              </span>
            </div>
          )})}
        </div>
        </div>
        <div className="survival-value-layer" aria-hidden="true">
          {SURVIVAL_STATS.map((stat) => (
            <span
              className={`survival-value-slot is-${stat.id}`}
              key={stat.id}
            >
              {renderSurvivalValueTween(stat.id)}
            </span>
          ))}
        </div>
        <button
          className="survival-toggle-hitbox"
          type="button"
          aria-label={survivalPanelExpanded ? "收合生存狀態" : "展開生存狀態"}
          aria-expanded={survivalPanelExpanded}
          aria-keyshortcuts="R"
          disabled={inventoryOpen}
          onClick={toggleSurvivalPanel}
        />
      </aside>

      <aside
        ref={questHudRef}
        className={`quest-hud${questPanelCollapsed ? " is-collapsed" : ""}${
          mobileHudLayout && visibleQuestMobileMode === "mini" ? " is-mobile-mini" : ""
        }${inventoryMobileHudMini ? " is-inventory-mini" : ""}${
          hasActiveQuest ? "" : " is-history"
        }${activeQuestHudEvent ? ` is-event-${activeQuestHudEvent.kind}` : ""}${
          questStageEntering ? " is-stage-entering" : ""
        }${questStageEntryPending ? " is-stage-entry-pending" : ""
        }`}
        aria-label={hasActiveQuest ? activeQuestHud!.title : EMPTY_QUEST_TITLE}
        data-quest-hud-event={activeQuestHudEvent?.kind ?? "idle"}
      >
        <span className="hud-frame-art" aria-hidden="true"><span className="hud-frame-glow" /></span>
        {activeQuestHudEvent && (
          activeQuestHudEvent.kind === "completed" || activeQuestHudEvent.kind === "failed"
        ) ? (
          <span className="quest-event-frame" aria-hidden="true" />
        ) : null}
        <header className="quest-header">
          <span
            className={`quest-type-icon${hasActiveQuest ? "" : " is-empty"}`}
            aria-hidden="true"
          >
            {hasActiveQuest ? "◇" : null}
          </span>
          {hasActiveQuest ? (
            <span className="quest-mini-summary" aria-hidden="true">
              <output>{questCompletedObjectiveCount}/{questObjectiveCount}</output>
              <span>{activeQuestHud!.title}</span>
            </span>
          ) : null}
          <div className="quest-title">
            <small>{activeQuestHud?.categoryLabel ?? "MAIN OBJECTIVE"}</small>
            <strong>{activeQuestHud?.title ?? EMPTY_QUEST_TITLE}</strong>
            {activeQuestHudEvent && activeQuestHudEvent.kind !== "accepted" ? (
              <b className="quest-result-label">
                {activeQuestHudEvent.kind === "next"
                  ? "NEXT"
                  : activeQuestHudEvent.kind === "completed"
                    ? "COMPLETE"
                    : "FAILED"}
              </b>
            ) : null}
          </div>
          {hasActiveQuest ? (
            <output className="quest-summary-progress">
              {questCompletedObjectiveCount}/{questObjectiveCount}
            </output>
          ) : null}
        </header>
        <div className="quest-list-mask" aria-hidden={questPanelCollapsed}>
        {hasActiveQuest ? (
          <div className="quest-objectives" key={activeQuestHud!.stageId}>
            {activeQuestHud!.objectives.map((objective) => {
              const progress = Math.min(1, objective.current / objective.required);
              const objectiveCompletionTween = questObjectiveTweens[
                getQuestObjectiveTweenKey(activeQuestHud!.id, objective.id)
              ];
              const isCompletionPop = objectiveCompletionTween !== undefined;
              const objectiveUnlockTween = questObjectiveUnlockTweens[
                getQuestObjectiveTweenKey(activeQuestHud!.id, objective.id)
              ];
              const isUnlockEnter = objectiveUnlockTween !== undefined;
              return (
                <div
                  className={`quest-objective${isCompletionPop ? (objective.failed ? " is-failure-pop" : " is-completion-pop") : ""}${objective.failed ? " is-failed" : ""}${isUnlockEnter ? " is-unlock-enter" : ""}`}
                  key={`${objective.id}-${objectiveCompletionTween?.sequence ?? 0}-${objectiveUnlockTween?.sequence ?? 0}`}
                >
                  <span
                    className={`quest-objective-check${objective.completed ? " is-complete" : ""}${objective.failed ? " is-failed" : ""}`}
                    aria-hidden="true"
                  >
                    {objective.failed ? "☒" : objective.completed ? "☑" : "☐"}
                  </span>
                  <span className="quest-objective-label">
                    {renderQuestObjectiveLabel(objective.label, questPromptInputMode)}
                  </span>
                  {objective.showProgress ? (
                    <output>[{Math.min(objective.current, objective.required)}/{objective.required}]</output>
                  ) : null}
                  {objective.showProgress ? (
                    <i aria-hidden="true"><b style={{ width: `${progress * 100}%` }} /></i>
                  ) : null}
                </div>
              );
            })}
          </div>
        ) : null}
        {!hasActiveQuest ? (
          <div className="quest-history" aria-label="最近完成的任務">
            {completedQuestHistory.length > 0 ? (
              completedQuestHistory.map((quest) => (
                <div className="quest-history-item" key={quest.id}>
                  <span className="quest-history-check" aria-hidden="true">☑</span>
                  <span className="quest-history-title">{quest.title}</span>
                </div>
              ))
            ) : (
              <p className="quest-history-empty">尚無已完成的任務</p>
            )}
          </div>
        ) : null}
        </div>
        <button
          className="quest-collapse"
          type="button"
          aria-label={questPanelCollapsed ? "展開任務提示" : "收合任務提示"}
          aria-expanded={!questPanelCollapsed}
          aria-keyshortcuts="Q"
          disabled={inventoryMobileHudMini}
          onClick={() => {
            toggleQuestPanel();
          }}
        >
          <span aria-hidden="true" />
        </button>
      </aside>

      {activeNewPlayerTutorialStep ? (
        <NewPlayerTutorialOverlay
          inputMode={questPromptInputMode}
          spotlight={newPlayerTutorialSpotlight}
          step={activeNewPlayerTutorialStep}
          targetCollapsed={
            activeNewPlayerTutorialStep.id === "quest"
              ? questPanelCollapsed
              : activeNewPlayerTutorialStep.id === "survival"
                ? !survivalPanelExpanded
                : activeNewPlayerTutorialStep.id === "minimap"
                  ? minimapCollapsed
                  : false
          }
          hotbarIconPath={getInventoryItemArtworkPreview("R0005")?.iconPath}
          onToggleTarget={toggleNewPlayerTutorialTarget}
          onContinue={advanceNewPlayerTutorial}
        />
      ) : null}

      {quickAssign ? <div className="quick-assign-shield" onContextMenu={(event) => event.preventDefault()} /> : null}
      <section ref={quickDockRef} className={`inventory-hotbar${quickAssign ? " is-assigning" : ""}${inventoryOpen ? " is-inventory-open" : ""}`} aria-label="背包道具快捷工具列">
        <span className="quick-dock-texture" aria-hidden="true" />
        <button
          className="options-trigger"
          type="button"
          aria-label="開啟選項"
          aria-expanded={optionsOpen}
          aria-controls="options-dialog"
          disabled={!!quickAssign}
          onClick={toggleOptionsPanel}
        >
          <span aria-hidden="true">⚙</span>
        </button>
        {hotbarFeedback ? (
          <p className="hotbar-feedback" key={hotbarFeedback.sequence} aria-live="polite">
            {hotbarFeedback.message}
          </p>
        ) : null}
        <div className="hotbar-slots">
          {hotbarAssignments.map((itemId, index) => {
            const item = itemId ? ITEM_BY_ID.get(itemId) : null;
            const count = item ? playerInventory[item.id] ?? 0 : 0;
            const selectionHintMode = getHotbarSelectionHintMode(
              item?.id ?? null,
              count,
            );
            const isUsing = hotbarFeedback?.slotIndex === index;
            return (
              <button
                className={`hotbar-slot${activeHotbarSlot === index ? " is-selected" : ""}${isUsing ? " is-using" : ""}${count <= 0 ? " is-empty" : ""}${hotbarDropTarget === index ? " is-drop-target" : ""}`}
                key={`${index}-${item?.id ?? "empty"}-${isUsing ? hotbarFeedback.sequence : 0}`}
                type="button"
                data-hotbar-index={index}
                aria-label={
                  item && count > 0
                    ? `${index + 1}：使用${item.name}，持有 ${count}`
                    : item
                      ? `${index + 1}：${item.name}，尚未持有`
                      : `${index + 1}：尚未指派道具`
                }
                title={`${index + 1} · ${item?.name ?? "空白快捷格"}`}
                onContextMenu={(event) => { if (quickAssignRef.current) event.preventDefault(); else openHotbarContextMenu(event, index); }}
                onClick={() => {
                  if (quickAssignRef.current) {
                    const pending = quickAssignRef.current;
                    if (pending.slotIndex === index) confirmQuickAssign();
                    else {
                      updateQuickAssign({ ...pending, slotIndex: index, cancel: false });
                      activeHotbarSlotRef.current = index;
                      setActiveHotbarSlot(index);
                    }
                    return;
                  }
                  if (inventoryOpenRef.current) {
                    activeHotbarSlotRef.current = index;
                    setActiveHotbarSlot(index);
                    return;
                  }
                  activateHotbarItem(index);
                }}
              >
                <span className="hotbar-key" aria-hidden="true">{index + 1}</span>
                <span className="hotbar-item-icon" aria-hidden="true">{item ? <img src={getHotbarItemIcon(item.id)} alt="" draggable={false} /> : "＋"}</span>
                <span className="hotbar-count" aria-hidden="true">{item ? count > 0 ? count : "—" : ""}</span>
                {hotbarSelectionHint?.slotIndex === index ? (
                  <span
                    className={`hotbar-selection-hint${hotbarSelectionHint.visible ? " is-visible" : ""}`}
                    key={hotbarSelectionHint.sequence}
                    aria-live="polite"
                  >
                    <strong>{item?.name ?? "空白快捷格"}</strong>
                    {selectionHintMode === "use" ? (
                      <small>按 <GamepadButtonIcon button="Y" /> 進行使用</small>
                    ) : (
                      <small className="is-unavailable">
                        {selectionHintMode === "unavailable"
                          ? "暫無此道具"
                          : "尚未指派道具"}
                      </small>
                    )}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
        {quickAssign ? (
          <div className="quick-assign-panel" role="dialog" aria-label="快捷道具指派" aria-modal="true">
            <AssignFrame />
            <small className="assign-eyebrow">QUICK SLOT ASSIGNMENT</small>
            <img className="quick-assign-preview" src={getHotbarItemIcon(quickAssign.itemId)} alt={ITEM_BY_ID.get(quickAssign.itemId)?.name} />
            <strong>將道具指派在此 · 第 {quickAssign.slotIndex + 1} 格</strong>
            {hotbarAssignments[quickAssign.slotIndex] ? <small>取代「{ITEM_BY_ID.get(hotbarAssignments[quickAssign.slotIndex]!)?.name}」</small> : null}
            <div className="quick-assign-actions">
              <button type="button" data-gamepad-selected={questPromptInputMode === "gamepad" && !quickAssign.cancel || undefined} onClick={() => { const pending = quickAssignRef.current; if (pending) { updateQuickAssign({ ...pending, cancel: false }); confirmQuickAssign(); } }}>{questPromptInputMode === "gamepad" ? <GamepadButtonIcon button="A" /> : null}{hotbarAssignments[quickAssign.slotIndex] ? "取代" : "指派"}</button>
              <button type="button" data-gamepad-selected={questPromptInputMode === "gamepad" && quickAssign.cancel || undefined} onClick={() => updateQuickAssign(null)}>{questPromptInputMode === "gamepad" ? <GamepadButtonIcon button="B" /> : null}取消</button>
            </div>
            <small className="assign-control-hint">{questPromptInputMode === "gamepad" ? <GamepadHint text="左搖桿／十字鍵左右：選格 · 上下：選擇操作" /> : "點選快捷格選擇位置 · 指派／取消"}</small>
          </div>
        ) : null}
        <button
          className="inventory-trigger"
          type="button"
          aria-label={inventoryOpen ? "關閉背包" : "開啟背包"}
          aria-pressed={inventoryOpen}
          title={inventoryOpen ? "關閉背包" : "開啟背包"}
          onClick={(event) => {
            if (quickAssignRef.current) return;
            // Shared click path also covers virtual-cursor activation.
            const icon = event.currentTarget.querySelector(".inventory-trigger-icon");
            icon?.getAnimations().forEach((animation) => animation.cancel());
            icon?.animate(
              [{ transform: "scale(.86)" }, { transform: "scale(1.12)", offset: .6 }, { transform: "scale(1)" }],
              { duration: 220, easing: "ease-out" },
            );
            setInventoryPanelOpen(!inventoryOpenRef.current);
          }}
        >
          <span className="inventory-trigger-icon" aria-hidden="true">
            <i className="inventory-trigger-handle" />
            <i className="inventory-trigger-body" />
            <i className="inventory-trigger-pocket" />
          </span>
          <small className="hotbar-backpack-weight">{inventoryWeight.toFixed(1)}/{inventoryCapacityKg} kg</small>
        </button>
      </section>

      {inventoryOpen ? (
        <div
          className="inventory-overlay"
          onPointerDown={(event) => {
            if (
              event.target instanceof Element &&
              event.target.closest(".inventory-body, .inventory-close, .inventory-mobile-tabs")
            ) return;
            playOneShotAudio("uiInput");
            setInventoryPanelOpen(false);
          }}
        >
          <section
            className="inventory-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="背包"
            data-input-mode={questPromptInputMode}
            onPointerMove={(event) => {
              if (inventoryItemInspectOpenRef.current || itemUseConfirmationOpenRef.current) return;
              inventoryGamepadModeRef.current = "cursor";
              setInventoryGamepadMode("cursor");
              const target = event.target instanceof Element ? event.target : null;
              const item = target?.closest<HTMLElement>("[data-inventory-index]");
              inventoryPointerItemIndexRef.current = item ? Number(item.dataset.inventoryIndex) : null;
              inventoryPointerEquipmentHoverRef.current = Boolean(target?.closest("[data-inventory-equipment]"));
              const action = target?.closest<HTMLButtonElement>("button[data-inventory-action]");
              if (action && !action.disabled) {
                setInventorySelectedActionValue(action.dataset.inventoryAction as InventorySelectedAction);
                setInventoryGamepadFocusValue("actions");
              } else {
                setInventoryGamepadFocusValue("items");
              }
            }}
          >
            <header className="inventory-header">
              <div className="inventory-title-ornament" aria-hidden="true" />
              <h2>背包</h2>
              <p>Inventory</p>
              <button
                className="inventory-close"
                type="button"
                aria-label="關閉背包"
                onClick={() => setInventoryPanelOpen(false)}
              >
                ×
              </button>
            </header>

            {/* 手機直式：三區以頁籤切換（其他版面由 CSS 隱藏） */}
            <nav className="inventory-mobile-tabs" role="tablist" aria-label="背包分區">
              {INVENTORY_MOBILE_TABS.map((tab) => (
                <button
                  className={inventoryMobileTab === tab.id ? "is-active" : undefined}
                  type="button"
                  role="tab"
                  key={tab.id}
                  aria-selected={inventoryMobileTab === tab.id}
                  onClick={() => {
                    setInventoryContextMenu(null);
                    setInventoryMobileTab(tab.id);
                  }}
                >
                  {tab.label}
                </button>
              ))}
            </nav>

            <div className="inventory-body" data-mobile-tab={inventoryMobileTab}>
              <aside className="inventory-summary-panel">
                <div className="inventory-summary-content">
                  <h3>生存背包<small>BACKPACK</small></h3>
                  <section className="inventory-survival-panel" aria-label="背包生存狀態">
                    {SURVIVAL_STATS.map((stat) => {
                      const value = survivalState.values[stat.id];
                      const critical = value <= 20;
                      return (
                        <div className={`survival-stat is-${stat.id}${critical ? " is-critical" : ""}`} key={stat.id}>
                          <span className="survival-stat-icon" aria-hidden="true">{stat.symbol}</span>
                          <span className="survival-stat-label">{stat.label}</span>
                          <output>{getSurvivalDisplayValue(value)}/100</output>
                          <span className="survival-meter" aria-hidden="true">
                            <i style={{ width: `${value}%` }} />
                          </span>
                          <InventorySurvivalFloat>{renderSurvivalValueTween(stat.id)}</InventorySurvivalFloat>
                        </div>
                      );
                    })}
                  </section>
                  <div className="inventory-bag-art">
                    {equippedBackpackItem ? (
                      <button
                        className={`inventory-item inventory-backpack-equipment is-${equippedBackpackItem.category}${backpackDropTarget ? " is-drop-target" : ""}${selectedEquippedBackpack ? " is-selected" : ""}`}
                        type="button"
                        data-inventory-equipment="true"
                        aria-pressed={selectedEquippedBackpack}
                        aria-label={`已裝備背包：${equippedBackpackItem.name}，不可卸下或丟棄。點擊查看資訊`}
                        onPointerLeave={() => { inventoryPointerEquipmentHoverRef.current = false; }}
                        onContextMenu={(event) => { event.preventDefault(); selectEquippedBackpack(); }}
                        onClick={selectEquippedBackpack}
                      >
                        <span className="inventory-item-icon" aria-hidden="true">
                          {getInventoryItemArtworkPreview(equippedBackpackItem.id) ? (
                            <img src={getInventoryItemArtworkPreview(equippedBackpackItem.id)!.iconPath} alt="" draggable={false} />
                          ) : <BackpackContainer percent={0} />}
                        </span>
                      </button>
                    ) : null}
                    <BackpackContainer percent={inventoryWeightPercent} />
                  </div>
                  <div className="inventory-weight">
                    <svg className="inventory-weight-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <circle cx="12" cy="5" r="3" stroke="currentColor" strokeWidth="2" />
                      <path d="M7 8h10l4 13H3Z" fill="currentColor" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
                    </svg>
                    <strong>{inventoryWeight.toFixed(1)} / {inventoryCapacityKg.toFixed(1)} kg</strong>
                    <i><b style={{ width: `${inventoryWeightPercent}%` }} /></i>
                  </div>
                  <section className="inventory-category-stats">
                    {(["food", "resource", "tool", "quest"] as const).map((category) => (
                      <p key={category}>
                        <span className="inventory-category-stat-label">
                          <span className={`inventory-category-symbol is-${category}`} aria-hidden="true">
                            {getInventoryCategoryPresentation(category).symbol}
                          </span>
                          {getInventoryCategoryPresentation(category).label}
                        </span>
                        <strong>{inventoryCategoryCounts[category]}</strong>
                      </p>
                    ))}
                  </section>
                </div>
              </aside>

              <article className="inventory-selected-panel">
                <header><span>選中道具</span><small>SELECTED ITEM</small></header>
                {selectedInventoryItem ? (
                  <>
                    <div className="inventory-feature-art">
                      <span aria-hidden="true">
                        {getInventoryItemArtworkPreview(selectedInventoryItem.id) ? (
                          <img
                            src={getInventoryItemArtworkPreview(selectedInventoryItem.id)!.inspectPath}
                            alt=""
                            draggable={false}
                          />
                        ) : selectedInventoryItem.backpackCapacityKg ? <BackpackContainer percent={0} /> : selectedInventoryItem.symbol}
                      </span>
                    </div>
                    <section className="inventory-selected-copy">
                      <h3>{selectedInventoryItem.name}</h3>
                      <strong>
                        <span className={`inventory-category-symbol is-${getInventoryDisplayCategory(selectedInventoryItem.category)}`} aria-hidden="true">
                          {getInventoryCategoryPresentation(selectedInventoryItem.category).symbol}
                        </span>
                        {getInventoryCategoryPresentation(selectedInventoryItem.category).label}
                      </strong>
                      <p>{selectedInventoryItem.description}</p>
                      <p className={`inventory-survival-effects${hasConfiguredInventoryItemInformationEffect(selectedInventoryItem) ? " is-configured" : ""}`}>
                        {formatInventoryItemInformationEffect(selectedInventoryItem)}
                      </p>
                      <output>重量　{selectedInventoryItem.weight.toFixed(2)} kg　　{selectedEquippedBackpack ? "裝備中 · 不佔背包格" : `持有 ×${selectedInventoryItem.count}`}</output>
                    </section>
                    <div className="inventory-selected-actions">
                      <button
                        type="button"
                        data-inventory-action="use"
                        disabled={selectedEquippedBackpack}
                        data-gamepad-selected={
                          questPromptInputMode === "gamepad" &&
                          inventoryGamepadFocus === "actions" &&
                          inventorySelectedAction === "use" || undefined
                        }
                        onClick={() => activateInventoryItem(selectedInventoryStack?.databaseIndex ?? selectedInventoryIndex)}
                      >{selectedEquippedBackpack ? "已裝備" : selectedInventoryItem.backpackCapacityKg ? "裝備" : "使用"}</button>
                      <button
                        type="button"
                        data-inventory-action="inspect"
                        data-gamepad-selected={
                          questPromptInputMode === "gamepad" &&
                          inventoryGamepadFocus === "actions" &&
                          inventorySelectedAction === "inspect" || undefined
                        }
                        disabled={!getInventoryItemArtworkPreview(selectedInventoryItem.id)}
                        title={
                          getInventoryItemArtworkPreview(selectedInventoryItem.id)
                            ? `查看${selectedInventoryItem.name}大圖`
                            : "此道具目前沒有查看大圖"
                        }
                        onClick={() => openInventoryItemInspect(selectedInventoryItem)}
                      >
                        查看
                      </button>
                      <button
                        type="button"
                        data-inventory-action="quick"
                        disabled={selectedEquippedBackpack || !!selectedInventoryItem.backpackCapacityKg}
                        data-gamepad-selected={
                          questPromptInputMode === "gamepad" &&
                          inventoryGamepadFocus === "actions" &&
                          inventorySelectedAction === "quick" || undefined
                        }
                        onClick={() => beginQuickAssign(selectedInventoryItem.id)}
                      >快捷</button>
                      <button
                        className="is-danger"
                        type="button"
                        data-inventory-action="discard"
                        data-gamepad-selected={
                          questPromptInputMode === "gamepad" &&
                          inventoryGamepadFocus === "actions" &&
                          inventorySelectedAction === "discard" || undefined
                        }
                        disabled={selectedEquippedBackpack || !selectedInventoryItem.inventoryRules.discardable}
                        title={
                          selectedEquippedBackpack
                            ? "已裝備的背包不可丟棄"
                            : selectedInventoryItem.inventoryRules.discardable
                            ? "丟棄一個到角色附近"
                            : "此道具不可丟棄"
                        }
                        onClick={(event) =>
                          discardInventoryItem(
                            selectedInventoryStack?.databaseIndex ??
                              selectedInventoryIndex,
                            event.currentTarget,
                          )
                        }
                      >
                        丟棄
                      </button>
                    </div>
                  </>
                ) : (
                  <p className="inventory-empty-message">目前沒有持有任何道具</p>
                )}
              </article>

              <section className="inventory-catalog">
                <nav className="inventory-categories" aria-label="背包分類">
                  {INVENTORY_CATEGORIES.map((category) => (
                    <button
                      className={inventoryCategory === category.id ? "is-active" : undefined}
                      type="button"
                      key={category.id}
                      onClick={() => changeInventoryCategory(category.id)}
                    >
                      <span className={`inventory-category-tab-icon is-${category.id}`} aria-hidden="true">
                        {category.id === "all"
                          ? <InventoryCategoryIcon kind="all" />
                          : getInventoryCategoryPresentation(category.id).symbol}
                      </span>
                      {category.label}
                    </button>
                  ))}
                </nav>
                <div className="inventory-catalog-tools">
                  <button type="button">排序：預設排序　▼</button>
                  <button type="button">篩選：全部顯示　▼</button>
                  <label>
                    <input type="search" placeholder="搜尋道具…" aria-label="搜尋道具" />
                    <span aria-hidden="true">⌕</span>
                  </label>
                </div>
                <div className="inventory-grid-viewport">
                <div className="inventory-items" aria-label="背包道具">
                  {visibleInventoryItems.length === 0 ? (
                    <p className="inventory-empty-message">這個分類目前沒有持有道具</p>
                  ) : null}
                  {visibleInventoryItems.map(({ item, index }) => (
                    <button
                      className={`inventory-item is-${item.category}${(inventoryGamepadMode === "dpad" && questPromptInputMode === "gamepad" ? selectedInventoryIndex === index : inventoryHoverHint?.itemId === item.id || (inventoryContextMenu?.kind === "inventory" && inventoryContextMenu.databaseIndex === index)) ? " is-selected" : ""}`}
                      type="button"
                      key={item.id}
                      data-inventory-index={index}
                      data-inventory-item-id={item.id}
                      aria-label={`${item.name}，持有 ${item.count}，${formatInventoryItemInformationEffect(item)}`}
                      onPointerLeave={() => { inventoryPointerItemIndexRef.current = null; clearInventoryHoverHint(); }}
                      onPointerDown={(event) => { clearInventoryHoverHint(); beginInventoryDrag(event, item.id); }}
                      onPointerMove={(event) => {
                        moveInventoryDrag(event);
                        if (event.pointerType === "mouse" && !event.buttons) {
                          inventoryGamepadModeRef.current = "cursor";
                          showInventoryHoverHint(item.id, formatInventoryItemInformationEffect(item), event.clientX, event.clientY, "mouse");
                        }
                      }}
                      onPointerUp={finishInventoryDrag}
                      onPointerCancel={cancelInventoryDrag}
                      onLostPointerCapture={cancelInventoryDrag}
                      onContextMenu={(event) => openInventoryItemContextMenu(event, index)}
                      onClick={(event) => {
                        if (suppressInventoryClickRef.current) {
                          event.preventDefault();
                          return;
                        }
                        selectInventoryItem(index);
                        if (isMobilePortraitInventory()) openInventoryItemMenuBelow(event.currentTarget, index);
                      }}
                    >
                      <span className="inventory-item-kind" aria-hidden="true">{getInventoryCategoryPresentation(item.category).symbol}</span>
                      <span className="inventory-item-icon" aria-hidden="true">
                        {getInventoryItemArtworkPreview(item.id) ? (
                          <img
                            src={getInventoryItemArtworkPreview(item.id)!.iconPath}
                            alt=""
                            draggable={false}
                          />
                        ) : item.backpackCapacityKg ? <BackpackContainer percent={0} /> : item.symbol}
                      </span>
                      <span className="inventory-item-caption">
                        <strong>{item.name}</strong>
                        <small>×{item.count}</small>
                      </span>
                    </button>
                  ))}
                </div>
                </div>
                <InventoryHoverHint hint={inventoryHoverHint && visibleInventoryItems.some(({ item }) => item.id === inventoryHoverHint.itemId) ? inventoryHoverHint : null} />
                <footer className="inventory-pages" data-page={currentInventoryPage} data-page-count={inventoryPageCount}>
                  <button type="button" data-page-step="previous" disabled={inventoryPageCount <= 1} onClick={() => changeInventoryPage(-1)} aria-label="上一頁">
                    {questPromptInputMode === "gamepad" ? <GamepadButtonIcon button="LT" /> : null}
                    <span aria-hidden="true">◀</span>
                  </button>
                  <strong>{currentInventoryPage + 1} / {inventoryPageCount}</strong>
                  <button type="button" data-page-step="next" disabled={inventoryPageCount <= 1} onClick={() => changeInventoryPage(1)} aria-label="下一頁">
                    <span aria-hidden="true">▶</span>
                    {questPromptInputMode === "gamepad" ? <GamepadButtonIcon button="RT" /> : null}
                  </button>
                </footer>
              </section>
            </div>
          </section>

          <footer className="inventory-screen-footer">
            <div className="inventory-currency"><span>◉　23,450</span><span>▣　{inventoryWeight.toFixed(1)} / {inventoryCapacityKg.toFixed(1)} kg</span></div>
          </footer>
        </div>
      ) : null}

      {inventoryItemInspect ? (
        <button
          className={`inventory-item-inspect-overlay${inventoryItemInspect.closing ? " is-closing" : ""}`}
          type="button"
          aria-label={`關閉${inventoryItemInspect.itemName}查看大圖`}
          aria-describedby="inventory-inspect-description inventory-inspect-exit"
          onClick={closeInventoryItemInspect}
        >
          <span className="inventory-item-inspect-name">{inventoryItemInspect.itemName}</span>
          <img
            className="inventory-item-inspect-art"
            src={inventoryItemInspect.imagePath}
            alt={`${inventoryItemInspect.itemName}查看大圖`}
            draggable={false}
          />
          <span className="inventory-item-inspect-footer">
            <span id="inventory-inspect-description" className="inventory-item-inspect-description">
              {inventoryItemInspect.description}
            </span>
            <span id="inventory-inspect-exit" className="inventory-item-inspect-exit">
              {questPromptInputMode === "mobile" ? "輕觸畫面退出" : (
                <>
                  按
                  {questPromptInputMode === "gamepad"
                    ? <GamepadButtonIcon button="B" />
                    : <img className="inventory-inspect-mouse-icon" src={uiAssetUrl("input/mouse-left.svg")} alt="滑鼠左鍵" draggable={false} />}
                  退出
                </>
              )}
            </span>
          </span>
        </button>
      ) : null}

      {inventoryDrag && draggedInventoryItem ? (
        <div
          className="inventory-drag-ghost"
          style={{ left: inventoryDrag.x, top: inventoryDrag.y }}
          aria-hidden="true"
        >
          <span>
            {getInventoryItemArtworkPreview(draggedInventoryItem.id) ? (
              <img
                src={getInventoryItemArtworkPreview(draggedInventoryItem.id)!.iconPath}
                alt=""
                draggable={false}
              />
            ) : draggedInventoryItem.symbol}
          </span>
          <strong>{draggedInventoryItem.name}</strong>
          <small>{draggedInventoryItem.backpackCapacityKg ? "拖曳至背包裝備格" : "拖曳至快捷格"}</small>
        </div>
      ) : null}

      {inventoryContextMenu?.kind === "inventory" ? (
        <menu
          className="inventory-context-menu"
          style={{ left: inventoryContextMenu.x, top: inventoryContextMenu.y }}
          aria-label={`${contextInventoryItem?.name ?? "道具"}功能選單`}
        >
          <button
            type="button"
            onClick={() => {
              activateInventoryItem(inventoryContextMenu.databaseIndex);
              setInventoryContextMenu(null);
            }}
          >
            使用
          </button>
          <button
            type="button"
            disabled={!contextInventoryItem || !getInventoryItemArtworkPreview(contextInventoryItem.id)}
            onClick={() => {
              if (contextInventoryItem) {
                // 手機直式：查看時切到選中道具頁並開啟大圖
                if (isMobilePortraitInventory()) {
                  setInventoryMobileTab("selected");
                  setInventoryContextMenu(null);
                }
                openInventoryItemInspect(contextInventoryItem);
              } else showUnavailableInventoryAction("查看");
            }}
          >
            查看
          </button>
          <button type="button" disabled={!!contextInventoryItem?.backpackCapacityKg} onClick={() => { if (contextInventoryItem) beginQuickAssign(contextInventoryItem.id); }}>快捷</button>
          <button
            className="is-danger"
            type="button"
            disabled={!contextInventoryItem?.inventoryRules.discardable}
            onClick={(event) => {
              discardInventoryItem(
                inventoryContextMenu.databaseIndex,
                event.currentTarget,
              );
              setInventoryContextMenu(null);
            }}
          >
            丟棄
          </button>
        </menu>
      ) : null}

      {inventoryContextMenu?.kind === "hotbar" ? (
        <menu
          className="inventory-context-menu is-hotbar-menu"
          style={{ left: inventoryContextMenu.x, top: inventoryContextMenu.y }}
          aria-label={`快捷格 ${inventoryContextMenu.slotIndex + 1} 功能選單`}
        >
          <button
            type="button"
            disabled={!contextHotbarItem}
            onClick={() => {
              if (contextHotbarItem) {
                if (!storyInputLockedRef.current) useInventoryItem(contextHotbarItem.id, inventoryContextMenu.slotIndex);
              }
              setInventoryContextMenu(null);
            }}
          >
            使用
          </button>
          <button
            className="is-danger"
            type="button"
            disabled={!contextHotbarItemId}
            onClick={() => {
              setHotbarSlotAssignment(inventoryContextMenu.slotIndex, null);
              setInventoryContextMenu(null);
            }}
          >
            移除
          </button>
        </menu>
      ) : null}

      {starCardsOpen ? (
        <StarCardsGame
          onClose={closeStarCardsGame}
          tutorialEnabled={starCardsTutorialStart}
          debugSuddenDeath={STAR_CARDS_DEBUG_SUDDEN_DEATH}
          onMatchCompleted={(result) => completeStarCardsMatchRef.current(result)}
          audioEvents={audioEventManagerRef.current}
          initialGamepadMode={starCardsInitialGamepadMode}
          gamepadMode={questPromptInputMode === "gamepad"}
        />
      ) : null}

      {starshipInteractionMenuOpen ? (
        <StarshipInteractionMenu
          ref={starshipInteractionMenuControllerRef}
          tutorialStart={starshipCraftingTutorialStart}
          featureLocks={getStarshipMenuFeatureLocks(questRuntimeManagerRef.current, storyProgressRef.current.storyFlags)}
          onTutorialCompleted={() => {
            const manager = questRuntimeManagerRef.current;
            if (completeStarshipCraftingTutorialObjective(manager, starshipInteractionMenuEntryIdRef.current, true)) {
              try { saveQuestSaveData(manager!.exportSave()); } catch { /* Keep the in-memory completion. */ }
            }
            // Use the existing portable story flags, never the preview session key.
            try { setStoryFlag(STARSHIP_CRAFTING_TUTORIAL_COMPLETED_FLAG, true); }
            catch {
              // setStoryFlag updates memory before storage. Preserve that completion
              // and still request the portable save if localStorage is unavailable.
              requestPortableAutosaveRef.current("starship-crafting-tutorial-completed");
            }
            requestPortableAutosaveRef.current("starship-crafting-tutorial-completed");
            setStarshipCraftingTutorialStart(false);
          }}
          inputMode={questPromptInputMode}
          onInputModeChange={activateQuestPromptInputMode}
          onControlModeChange={handleStarshipInteractionControlModeChange}
          onInput={playStarshipInteractionInput}
          onCraftAudio={(event) => { void audioEventManagerRef.current?.play(event, { restart: true, overlap: event === "craftingItemShine" }).catch(() => {}); }}
          onWorkbenchHoverAudio={(event) => { void audioEventManagerRef.current?.playWorkbenchHover(event).catch(() => {}); }}
          onWorkbenchOpenAudio={(event) => { void audioEventManagerRef.current?.play(event).catch(() => {}); }}
          onSleep={(option) => startStarshipSleepRef.current(option)}
          inventory={playerInventory}
          onCraft={(recipeId, quantity = 1) => {
            if (!starshipInteractionMenuOpenRef.current) return { ok: false, reason: "製作介面已關閉" };
            const result = craftInventoryRecipe(playerInventoryRef.current, recipeId, quantity);
            if (!result.ok) return result;
            const craftedInventory = normalizeBackpackInventory(result.inventory, equippedBackpackRef.current);
            playerInventoryRef.current = craftedInventory;
            setPlayerInventory(craftedInventory);
            try { savePlayerInventory(craftedInventory); } catch { /* Keep the in-memory transaction if storage is unavailable. */ }
            questRuntimeManagerRef.current?.syncCurrentInventory(craftedInventory);
            const craftQuestManager = questRuntimeManagerRef.current;
            if (craftQuestManager) {
              const nextStory = publishStarshipCraftWithReturnDialogue(
                craftQuestManager, result, `itemCrafted:${crypto.randomUUID()}`, storyProgressRef.current,
              );
              if (nextStory !== storyProgressRef.current) {
                storyProgressRef.current = nextStory;
                try { saveStoryProgress(nextStory); } catch { /* Portable autosave below also retains the pending dialogue. */ }
              }
              try { saveQuestSaveData(craftQuestManager.exportSave()); } catch { /* Retain the successful crafting transaction. */ }
            }
            requestPortableAutosaveRef.current("item-crafted");
            showPlayerItemGain(ITEM_BY_ID.get(result.itemId)!.name, result.quantity);
            return { ok: true };
          }}
          onClose={closeStarshipInteractionMenu}
        />
      ) : null}

      {busCardOpen ? <BusCardPuzzle frameRef={busCardFrameRef} initialOwner={busCardInitialOwnerRef.current}
        onCancel={closePowerRoutingPuzzle} onComplete={() => completeBusCardInteractionRef.current()} /> : null}

      {navTerminalOpen ? <NavTerminalMinigame frameRef={navTerminalFrameRef} initialOwner={navTerminalInitialOwnerRef.current}
        onInput={() => playOneShotAudio("uiInput")}
        onClear={() => playOneShotAudio("navTerminalCleared")}
        onInputRejected={() => playOneShotAudio("navTerminalInputRejected")}
        onBlockCalibrated={() => playOneShotAudio("navTerminalBlockCalibrated")}
        onMatrixScanChange={setNavTerminalMatrixScanAudioActive}
        onCancel={closePowerRoutingPuzzle} onComplete={() => completeNavTerminalInteractionRef.current()} /> : null}

      {powerPuzzleOpen && !frequencyPuzzleOpen && !weldingPuzzleOpen && !busCardOpen && !navTerminalOpen ? (
        <PowerRoutingPuzzle
          ref={powerPuzzleControllerRef}
          availablePower={campPowerState.current}
          gamepadMode={questPromptInputMode === "gamepad"}
          onCancel={closePowerRoutingPuzzle}
          onComplete={() => completePowerPuzzleInteractionRef.current()}
          onInput={() => playOneShotAudio("uiInput")}
          onSuccessStart={() => {
            playOneShotAudio("generatorStartup1");
            playOneShotAudio("generatorStartup2");
            playOneShotAudio("generatorRunning");
          }}
        />
      ) : null}

      {frequencyPuzzleOpen ? (
        <FrequencyCalibrationPuzzle
          ref={frequencyPuzzleControllerRef}
          gamepadMode={questPromptInputMode === "gamepad"}
          onCancel={closePowerRoutingPuzzle}
          onCoarseStep={() => playOneShotAudio("frequencyCoarseTick")}
          onComplete={() => {
            setStoryFlag(FREQUENCY_CALIBRATION_COMPLETION_FLAG, true);
            completeFrequencyPuzzleInteractionRef.current();
          }}
          onFineTuning={continueFrequencyFineTuningAudio}
          onFineTuningStop={() => stopFrequencyFineTuningAudio(false)}
          onInput={() => playOneShotAudio("uiInput")}
          onLockAttempt={(success) => {
            playOneShotAudio(success ? "frequencyLocked" : "uiInput");
          }}
        />
      ) : null}

      {weldingPuzzleOpen ? (
        <WeldingRoutePuzzle
          key={weldingPuzzleSessionKey}
          onCancel={closePowerRoutingPuzzle}
          onComplete={() => completeWeldingPuzzleInteractionRef.current()}
          onFail={handleWeldingPuzzleFailure}
          onFailureShown={() => playOneShotAudio("weldingFailed")}
          onSuccessShown={() => playOneShotAudio("weldingSucceeded")}
          onPreviewCountdownTick={() => playOneShotAudio("weldingPreviewCountdown")}
          onRequestNextStage={() => false}
          onSparkActivityChange={setWeldingSparkAudioActive}
          onVirtualCursorAvailabilityChange={
            handleWeldingPuzzleVirtualCursorAvailabilityChange
          }
          shouldHandleGamepadConfirm={shouldWeldingPuzzleHandleGamepadConfirm}
        />
      ) : null}

      {itemUseConfirmation && itemUseConfirmationItem && (itemUseConfirmationAction || itemUseConfirmationItem.backpackCapacityKg) ? (
        <div
          className="scene-connection-confirmation-overlay item-use-confirmation-overlay"
          onMouseDown={(event) => {
            if (event.target !== event.currentTarget) return;
            playOneShotAudio("uiInput");
            closeItemUseConfirmation();
          }}
        >
          <section
            className="scene-connection-confirmation item-use-confirmation"
            ref={itemUseResponsiveRef}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="item-use-confirmation-title"
            aria-describedby="item-use-confirmation-consumption"
          >
            <small>ITEM USE CONFIRMATION</small>
            <h3 id="item-use-confirmation-title">
              {itemUseConfirmationItem.backpackCapacityKg
                ? <>是否升級成「{itemUseConfirmationItem.name}」?</>
                : <>確認{itemUseConfirmationVerb}「{itemUseConfirmationItem.name}」，以取得<span>{itemUseConfirmationRewardText}嗎？</span></>}
            </h3>
            <ItemChangeVisualization
              className="item-use-change-visualization"
              sources={itemUseConfirmationSources}
              targets={itemUseConfirmationTargets}
              quantityPlacement="outside"
            />
            <p
              className="item-use-confirmation-consumption"
              id="item-use-confirmation-consumption"
            >
              {itemUseConfirmationItem.backpackCapacityKg
                ? "升級後會改裝此背包，將與舊背包整合並提升負重能力。"
                : `${itemUseConfirmationVerb}「${itemUseConfirmationItem.name}」後將會消耗該物件。`}
            </p>
            <p className="item-use-confirmation-delivery">
              {itemUseConfirmationItem.backpackCapacityKg
                ? `可暫不升級，新背包會先存放在背包格並佔用${itemUseConfirmationItem.weight.toFixed(1)}kg重量。`
                : itemUseConfirmationDeliveryText}
            </p>
            <div className="scene-connection-confirmation-actions item-use-confirmation-actions">
              <button
                autoFocus
                className={itemUseConfirmationChoice === "cancel" ? "is-selected" : undefined}
                type="button"
                data-gamepad-selected={itemUseConfirmationChoice === "cancel" || undefined}
                onFocus={() => setItemUseConfirmationChoiceValue("cancel")}
                onMouseEnter={() => setItemUseConfirmationChoiceValue("cancel")}
                onClick={() => {
                  playOneShotAudio("uiInput");
                  closeItemUseConfirmation();
                }}
              >
                取消
              </button>
              <button
                className={`is-confirm${itemUseConfirmationChoice === "confirm" ? " is-selected" : ""}`}
                type="button"
                data-gamepad-selected={itemUseConfirmationChoice === "confirm" || undefined}
                onFocus={() => setItemUseConfirmationChoiceValue("confirm")}
                onMouseEnter={() => setItemUseConfirmationChoiceValue("confirm")}
                onClick={() => {
                  playOneShotAudio("uiInput");
                  confirmItemUseAction();
                }}
              >
                {itemUseConfirmationItem.backpackCapacityKg ? "升級背包" : `確認${itemUseConfirmationVerb}`}
              </button>
            </div>
            <footer><GamepadHint enabled={questPromptInputMode === "gamepad"} text="左搖桿／方向鍵：選擇　A／Enter：確認　B／Esc：取消" /></footer>
          </section>
        </div>
      ) : null}

      {sceneConnectionConfirmation ? (
        <div
          className="scene-connection-confirmation-overlay"
          onMouseDown={(event) => {
            if (event.target !== event.currentTarget) return;
            playOneShotAudio("uiInput");
            closeSceneConnectionConfirmation();
          }}
        >
          <section
            className="scene-connection-confirmation"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="scene-connection-confirmation-title"
          >
            <small>SCENE TRANSFER</small>
            <h3 id="scene-connection-confirmation-title">前往其他區域？</h3>
            <p>
              確定要前往「{sceneConnectionConfirmation.label.replace(/^前往\s*/, "")}」嗎？
            </p>
            <div className="scene-connection-confirmation-actions">
              <button
                className={sceneConnectionConfirmationChoice === "cancel" ? "is-selected" : undefined}
                type="button"
                data-gamepad-selected={sceneConnectionConfirmationChoice === "cancel" || undefined}
                onFocus={() => setSceneConnectionConfirmationChoiceValue("cancel")}
                onMouseEnter={() => setSceneConnectionConfirmationChoiceValue("cancel")}
                onClick={() => {
                  playOneShotAudio("uiInput");
                  closeSceneConnectionConfirmation();
                }}
              >
                取消
              </button>
              <button
                className={`is-confirm${sceneConnectionConfirmationChoice === "confirm" ? " is-selected" : ""}`}
                type="button"
                data-gamepad-selected={sceneConnectionConfirmationChoice === "confirm" || undefined}
                onFocus={() => setSceneConnectionConfirmationChoiceValue("confirm")}
                onMouseEnter={() => setSceneConnectionConfirmationChoiceValue("confirm")}
                onClick={() => {
                  playOneShotAudio("uiInput");
                  confirmSceneConnectionTransfer();
                }}
              >
                確定前往
              </button>
            </div>
            <footer><GamepadHint enabled={questPromptInputMode === "gamepad"} text="方向鍵／左搖桿：選擇　Enter／A：確認　Esc／B：取消" /></footer>
          </section>
        </div>
      ) : null}

      {campPowerConfirmationOpen ? (
        <div
          className="camp-power-confirmation-overlay"
          onMouseDown={(event) => {
            if (event.target !== event.currentTarget) return;
            if (questItemSubmissionCompleting) return;
            playOneShotAudio("uiInput");
            closeCampPowerConfirmation();
          }}
        >
          <section
            className={`camp-power-confirmation${
              questItemSubmissionPrompt
                ? " quest-item-submission-confirmation"
                : " is-resonator-refill"
            }`}
            style={questItemSubmissionPrompt ? {
              "--submission-item-count": Math.max(1, questItemSubmissionSources.length),
            } as CSSProperties : undefined}
            ref={questItemSubmissionPrompt ? submissionResponsiveRef : undefined}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="camp-power-confirmation-title"
          >
            <small>
              {questItemSubmissionPrompt
                ? questItemSubmissionPrompt.interactable.id === COMMUNICATION_ARRAY_INTERACTION_ID
                  ? "COMMUNICATION ARRAY ASSEMBLY"
                  : "ITEM SUBMISSION"
                : "CAMP POWER RESONATOR"}
            </small>
            <h3 id="camp-power-confirmation-title">
              {questItemSubmissionPrompt
                ? questItemSubmissionCompleting
                  ? questItemSubmissionPrompt.interactable.id === COMMUNICATION_ARRAY_INTERACTION_ID ? "所有元件已投入" : "所有道具已投入"
                  : `${questItemSubmissionPrompt.interactable.id === COMMUNICATION_ARRAY_INTERACTION_ID ? "安裝" : (questItemSubmissionPrompt.interactable.verb || "投入")}${questItemSubmissionPrompt.itemName}？`
                : "灌入藍色晶體碎片？"}
            </h3>
            <p>
              {questItemSubmissionPrompt ? (
                questItemSubmissionCompleting ? (
                  <>{questItemSubmissionPrompt.interactable.id === COMMUNICATION_ARRAY_INTERACTION_ID ? "通訊陣列組裝需求已完成。" : "道具投入需求已完成。"}</>
                ) : (
                  <>
                    是否消耗「{questItemSubmissionPrompt.itemName}」×
                    {questItemSubmissionPrompt.quantity}，{questItemSubmissionPrompt.interactable.id === COMMUNICATION_ARRAY_INTERACTION_ID ? "安裝至通訊陣列" : `投入至「${questItemSubmissionPrompt.interactable.label}」`}？
                  </>
                )
              ) : (
                <>
                  是否消耗「藍色晶體碎片」×{CAMP_POWER_REFILL_ITEM_QUANTITY}，
                  為營地補充 {CAMP_POWER_REFILL_AMOUNT} 點電力？
                </>
              )}
            </p>
            {questItemSubmissionPrompt ? (
              <ItemChangeVisualization
                className="quest-item-submission-visualization"
                sources={questItemSubmissionSources}
                targets={questItemSubmissionTargets}
              />
            ) : (
              <div
                className="camp-power-refill-visualization"
                aria-label={`藍色晶體碎片一個，灌入後營地電力將由 ${campPowerPreviewCurrent} 提升至 ${campPowerPreviewNext}，上限 ${CAMP_POWER_CAPACITY}`}
              >
                <div className="camp-power-refill-item">
                  <span className="camp-power-refill-item-icon" aria-hidden="true">
                    {campPowerRefillArtwork?.iconPath ? (
                      <img
                        src={campPowerRefillArtwork.iconPath}
                        alt=""
                        draggable={false}
                      />
                    ) : (
                      campPowerRefillItem?.symbol ?? "◆"
                    )}
                  </span>
                  <strong>{campPowerRefillItem?.name ?? "藍色晶體碎片"}</strong>
                </div>
                <span className="camp-power-refill-arrow" aria-hidden="true">
                  <i />
                </span>
                <div className="camp-power-refill-target">
                  <div className="camp-power-refill-grid" aria-hidden="true">
                    {Array.from({ length: CAMP_POWER_CAPACITY }, (_, index) => (
                      <i
                        key={`camp-power-preview-cell-${index}`}
                        className={
                          index < campPowerPreviewCurrent
                            ? "is-current"
                            : index < campPowerPreviewNext
                              ? "is-projected"
                              : undefined
                        }
                      />
                    ))}
                  </div>
                  <div className="camp-power-refill-value" aria-hidden="true">
                    <span>營地電力</span>
                    <strong className="camp-power-refill-value-cycle">
                      <i className="is-current">{campPowerPreviewCurrent}</i>
                      <i className="is-next">{campPowerPreviewNext}</i>
                      <em> / {CAMP_POWER_CAPACITY}</em>
                    </strong>
                  </div>
                </div>
              </div>
            )}
            <p className="camp-power-confirmation-owned">
              {questItemSubmissionPrompt
                ? questItemSubmissionCompleting
                  ? "所有需求道具均已成功投入"
                  : `目前持有：${questItemSubmissionInventoryText}`
                : `目前持有：藍色晶體碎片 ×${playerInventory[CAMP_POWER_REFILL_ITEM_ID] ?? 0}`}
            </p>
            <div className="camp-power-confirmation-actions">
              <button
                className={campPowerConfirmationChoice === "cancel" ? "is-selected" : undefined}
                type="button"
                disabled={questItemSubmissionCompleting}
                data-gamepad-selected={campPowerConfirmationChoice === "cancel" || undefined}
                onFocus={() => setCampPowerConfirmationChoiceValue("cancel")}
                onMouseEnter={() => setCampPowerConfirmationChoiceValue("cancel")}
                onClick={() => {
                  playOneShotAudio("uiInput");
                  closeCampPowerConfirmation();
                }}
              >
                取消
              </button>
              <button
                className={`is-confirm${campPowerConfirmationChoice === "confirm" ? " is-selected" : ""}`}
                type="button"
                disabled={Boolean(
                  questItemSubmissionPrompt &&
                    (questItemSubmissionCompleting || !canConfirmQuestItemSubmission),
                )}
                data-gamepad-selected={campPowerConfirmationChoice === "confirm" || undefined}
                onFocus={() => setCampPowerConfirmationChoiceValue("confirm")}
                onMouseEnter={() => setCampPowerConfirmationChoiceValue("confirm")}
                onClick={() => {
                  playOneShotAudio("uiInput");
                  confirmCampPowerRefill();
                }}
              >
                {questItemSubmissionPrompt ? "確認投入" : "確認灌入"}
              </button>
            </div>
            <footer><GamepadHint enabled={questPromptInputMode === "gamepad"} text="十字鍵／左搖桿：選擇　A：確認　B：取消" /></footer>
          </section>
        </div>
      ) : null}

      {optionsOpen ? (
        <div
          className="options-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              playOneShotAudio("uiInput");
              setOptionsPanelOpen(false);
            }
          }}
        >
          <section
            className="options-dialog"
            id="options-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="遊戲選項"
          >
            <header className="options-header">
              <div>
                <p>OPTIONS</p>
                <h2>選項</h2>
              </div>
              <button
                className="options-close"
                type="button"
                aria-label="關閉選項"
                onClick={() => setOptionsPanelOpen(false)}
              >
                ×
              </button>
            </header>

            <nav className="options-tabs" aria-label="選項分類">
              {OPTIONS_TABS.map((tab) => (
                <button
                  key={tab.id}
                  className={optionsTab === tab.id ? "is-active" : undefined}
                  type="button"
                  aria-selected={optionsTab === tab.id}
                  onClick={() => {
                    optionsTabRef.current = tab.id;
                    setOptionsTab(tab.id);
                    setOptionsMenuSelectionValue(OPTIONS_TAB_ITEMS[tab.id][0]);
                  }}
                >
                  {tab.label}
                </button>
              ))}
            </nav>

            <div className="options-content">
              {optionsTab === "save" ? (
                <>
                  <div className="options-section-heading save-data-heading">
                    <span>存檔</span>
                    <small>
                      {saveDataBackend === "local-files"
                        ? "本機可攜式 SaveData · 場景與地面物品位置會保存，角色座標／面向不保存"
                        : "網頁模式 · 僅保存在這次瀏覽器工作階段"}
                    </small>
                  </div>
                  <div className="save-data-list" role="list" aria-label="存檔清單">
                    {SAVE_DATA_SLOT_IDS.map((slotId, index) => {
                      const slot = saveDataSlots.find((candidate) => candidate.slotId === slotId);
                      const isAuto = slotId === "autosave";
                      const slotNumber = isAuto ? 0 : Number(slotId.slice(-2));
                      const dateLabel = slot?.savedAt
                        ? new Date(slot.savedAt).toLocaleString("zh-TW", {
                            year: "numeric", month: "2-digit", day: "2-digit",
                            hour: "2-digit", minute: "2-digit", second: "2-digit",
                            hour12: false,
                          })
                        : "";
                      return (
                        <button
                          key={slotId}
                          className={`save-data-row${slot?.exists ? " has-save" : " is-empty"}${slot?.corrupted ? " is-corrupted" : ""}`}
                          type="button"
                          role="listitem"
                          data-save-slot-index={index}
                          data-gamepad-selected={selectedSaveSlotIndex === index || undefined}
                          onFocus={() => {
                            setOptionsMenuSelectionValue("save-list");
                            setSelectedSaveSlotIndexValue(index);
                          }}
                          onClick={() => {
                            setOptionsMenuSelectionValue("save-list");
                            setSelectedSaveSlotIndexValue(index);
                            window.setTimeout(openSelectedSaveSlot, 0);
                          }}
                        >
                          <span className="save-data-slot-number">
                            {isAuto ? "AUTO" : String(slotNumber).padStart(2, "0")}
                          </span>
                          <span className="save-data-row-copy">
                            <strong>
                              {slot?.corrupted
                                ? "存檔損毀／版本不相容"
                                : slot?.exists
                                  ? `${slot.summary?.chapterName || "未知章節"} · ${slot.summary?.questName || "Camping"}`
                                  : isAuto ? "尚無自動存檔" : "空存檔"}
                            </strong>
                            <small>
                              {slot?.exists && !slot.corrupted
                                ? [slot.summary?.stageName, dateLabel].filter(Boolean).join(" · ")
                                : isAuto ? "重要進度會自動寫入" : "確認後可儲存到此欄位"}
                            </small>
                          </span>
                          <b>{isAuto ? "讀取" : slot?.exists ? "選項" : "儲存"}</b>
                        </button>
                      );
                    })}
                  </div>
                  <div className="save-data-status" aria-live="polite">
                    {saveDataBusy ? "處理中…" : saveDataStatus || getManualSaveBlockedReason()}
                  </div>
                </>
              ) : null}

              {optionsTab === "display" ? (
                <>
                  <div className="options-section-heading">
                    <span>畫面</span>
                    <small>調整對話與角色的閱讀／顯示比例</small>
                  </div>
                  <div
                    className="choice-row"
                    data-gamepad-selected={
                      optionsMenuSelection === "dialogue-text-size" || undefined
                    }
                  >
                    <div>
                      <strong>對話框文字大小</strong>
                      <span>行動裝置預設為「大」</span>
                    </div>
                    <div className="choice-buttons" aria-label="對話框文字大小">
                      {(["small", "medium", "large"] as DialogueTextSize[]).map((value) => (
                        <button
                          key={value}
                          className={dialogueTextSize === value ? "is-active" : undefined}
                          type="button"
                          onFocus={() => setOptionsMenuSelectionValue("dialogue-text-size")}
                          onClick={() => {
                            setOptionsMenuSelectionValue("dialogue-text-size");
                            setDialogueTextSize(value);
                          }}
                        >
                          {{ small: "小", medium: "中", large: "大" }[value]}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div
                    className="slider-row"
                    data-gamepad-selected={
                      optionsMenuSelection === "character-size" || undefined
                    }
                  >
                    <label htmlFor="character-size">角色顯示尺寸</label>
                    <output className="slider-value" htmlFor="character-size">{size}</output>
                    <input id="character-size" type="range" min="90" max="220" step="4" value={size} onFocus={() => setOptionsMenuSelectionValue("character-size")} onChange={(event) => setSizeValue(Number(event.target.value))} />
                  </div>
                </>
              ) : null}

              {optionsTab === "audio" ? (
                <>
                  <div className="options-section-heading">
                    <span>音效</span>
                    <small>管理背景音樂與播放音量</small>
                  </div>
                  <button
                    className="toggle-button"
                    type="button"
                    data-gamepad-selected={optionsMenuSelection === "bgm-enabled" || undefined}
                    aria-pressed={bgmEnabled}
                    onFocus={() => setOptionsMenuSelectionValue("bgm-enabled")}
                    onClick={() => {
                      setOptionsMenuSelectionValue("bgm-enabled");
                      activateOptionsMenuSelection();
                    }}
                  >
                    <span>BGM</span><span className="toggle-pill" aria-hidden="true" />
                  </button>
                  <div className="slider-row" data-gamepad-selected={optionsMenuSelection === "bgm-volume" || undefined}>
                    <label htmlFor="bgm-volume">BGM 音量</label>
                    <output className="slider-value" htmlFor="bgm-volume">{bgmVolume}%</output>
                    <input id="bgm-volume" type="range" min="0" max="100" step="5" value={bgmVolume} disabled={!bgmEnabled} onFocus={() => setOptionsMenuSelectionValue("bgm-volume")} onChange={(event) => setBgmVolumeValue(Number(event.target.value))} />
                  </div>
                </>
              ) : null}

              {optionsTab === "controls" ? (
                <>
                  <div className="options-section-heading">
                    <span>操作</span>
                    <small>移動手感與目前輸入裝置狀態</small>
                  </div>
                  <button
                    className="toggle-button"
                    type="button"
                    data-gamepad-selected={optionsMenuSelection === "virtual-cursor-controls" || undefined}
                    aria-pressed={virtualCursorControlsEnabled}
                    onFocus={() => setOptionsMenuSelectionValue("virtual-cursor-controls")}
                    onClick={() => {
                      setOptionsMenuSelectionValue("virtual-cursor-controls");
                      activateOptionsMenuSelection();
                    }}
                  >
                    <span>
                      <strong>開啟虛擬游標控制</strong>
                      <small><GamepadHint enabled={questPromptInputMode === "gamepad"} text="關閉後右搖桿不再控制遊戲內游標；實體滑鼠仍可使用" /></small>
                    </span>
                    <span className="toggle-pill" aria-hidden="true" />
                  </button>
                  <div className="slider-row" data-gamepad-selected={optionsMenuSelection === "movement-speed" || undefined}>
                    <label htmlFor="movement-speed">移動速度</label>
                    <output className="slider-value" htmlFor="movement-speed">{speed}</output>
                    <input id="movement-speed" type="range" min="100" max="380" step="10" value={speed} onFocus={() => setOptionsMenuSelectionValue("movement-speed")} onChange={(event) => setSpeedValue(Number(event.target.value))} />
                  </div>
                  <div className="gamepad-debug" aria-live="polite">
                    <strong>{gamepadConnected ? gamepadLabel || "手把已連線" : "尚未偵測到手把"}</strong>
                    <span>{gamepadDiagnostic}</span>
                    <span className="gamepad-menu-hint"><GamepadHint enabled={questPromptInputMode === "gamepad"} text="START：開啟／關閉 · LB／RB：切換頁籤 · 十字鍵上下：選擇 · 左右：調整／開關（左 OFF、右 ON）· A：確認 · B：關閉 · 左搖桿：角色移動" /></span>
                  </div>
                </>
              ) : null}

              {optionsTab === "advanced" ? (
                <>
                  <div className="options-section-heading">
                    <span>進階</span>
                    <small>Debug 顯示、測試場景碰撞與移動輔助設定</small>
                  </div>
                  <button
                    className="restart-game-option"
                    type="button"
                    data-gamepad-selected={optionsMenuSelection === "restart-game" || undefined}
                    onFocus={() => setOptionsMenuSelectionValue("restart-game")}
                    onClick={() => {
                      setOptionsMenuSelectionValue("restart-game");
                      openRestartConfirmation();
                    }}
                  >
                    <span>
                      <strong>重新開始</strong>
                      <small>重置生存狀態、日期時間、資源與遊戲進度</small>
                    </span>
                    <b>重新開始</b>
                  </button>
                  <button
                    className="toggle-button"
                    type="button"
                    data-gamepad-selected={optionsMenuSelection === "day-night-effect" || undefined}
                    aria-pressed={dayNightEffectEnabled}
                    onFocus={() => setOptionsMenuSelectionValue("day-night-effect")}
                    onClick={() => {
                      setOptionsMenuSelectionValue("day-night-effect");
                      activateOptionsMenuSelection();
                    }}
                  >
                    <span>
                      <strong>日夜漸層遮罩（Debug）</strong>
                      <small>預設關閉；開啟後依遊戲時間顯示日夜光線氛圍</small>
                    </span>
                    <span className="toggle-pill" aria-hidden="true" />
                  </button>
                  <button className="toggle-button" type="button" data-gamepad-selected={optionsMenuSelection === "player-collision" || undefined} aria-pressed={showPlayerCollision} onFocus={() => setOptionsMenuSelectionValue("player-collision")} onClick={() => { setOptionsMenuSelectionValue("player-collision"); activateOptionsMenuSelection(); }}>
                    <span>角色 Collision 描繪</span><span className="toggle-pill" aria-hidden="true" />
                  </button>
                  <button className="toggle-button" type="button" data-gamepad-selected={optionsMenuSelection === "scene-collision" || undefined} aria-pressed={showSceneCollision} onFocus={() => setOptionsMenuSelectionValue("scene-collision")} onClick={() => { setOptionsMenuSelectionValue("scene-collision"); activateOptionsMenuSelection(); }}>
                    <span>場景 Collision 描繪</span><span className="toggle-pill" aria-hidden="true" />
                  </button>
                  <div className="slider-row" data-gamepad-selected={optionsMenuSelection === "collision-slide-tolerance" || undefined}>
                    <label htmlFor="collision-slide-tolerance">碰撞滑動輔助</label>
                    <output className="slider-value" htmlFor="collision-slide-tolerance">{collisionSlideTolerance}%</output>
                    <input id="collision-slide-tolerance" type="range" min="20" max="100" step="5" value={collisionSlideTolerance} onFocus={() => setOptionsMenuSelectionValue("collision-slide-tolerance")} onChange={(event) => setCollisionSlideToleranceValue(Number(event.target.value))} />
                  </div>
                  <div className="options-section-heading shadow-tuning-heading">
                    <span>角色陰影校準 · {facing}</span>
                    <small>目前只調整角色正面朝向的這一組設定；移動角色改變方向後即可校準另一組。</small>
                  </div>
                  {playerShadowTuningControls.map((control) => (
                    <div
                      className="slider-row"
                      data-gamepad-selected={
                        optionsMenuSelection === control.id || undefined
                      }
                      key={control.id}
                    >
                      <label htmlFor={control.id}>{control.label}</label>
                      <output className="slider-value" htmlFor={control.id}>
                        {activePlayerShadowTuning[control.field]}
                        {control.suffix}
                      </output>
                      <input
                        id={control.id}
                        type="range"
                        min={control.minimum}
                        max={control.maximum}
                        step={control.step}
                        value={activePlayerShadowTuning[control.field]}
                        onFocus={() => setOptionsMenuSelectionValue(control.id)}
                        onChange={(event) => {
                          setOptionsMenuSelectionValue(control.id);
                          setPlayerShadowTuningValue(
                            control.field,
                            Number(event.target.value),
                          );
                        }}
                      />
                    </div>
                  ))}
                  <button
                    className="apply-player-defaults-option"
                    type="button"
                    disabled={shadowTuningSaving}
                    data-gamepad-selected={
                      optionsMenuSelection === "apply-shadow-tuning" || undefined
                    }
                    onFocus={() => setOptionsMenuSelectionValue("apply-shadow-tuning")}
                    onClick={() => {
                      setOptionsMenuSelectionValue("apply-shadow-tuning");
                      applyPlayerShadowTuning();
                    }}
                  >
                    <span>
                      <strong>儲存八方向陰影設定</strong>
                      <small>寫入 app/player-visual-config.ts，Commit 後可同步到其他電腦。</small>
                    </span>
                    <b>
                      {shadowTuningSaving
                        ? "寫入中…"
                        : shadowTuningSaveFailed
                        ? "儲存失敗"
                        : shadowTuningSaved
                          ? "已寫入專案"
                          : "寫入專案"}
                    </b>
                  </button>
                  <button
                    className="apply-player-defaults-option"
                    type="button"
                    disabled={playerDefaultsSaving}
                    data-gamepad-selected={optionsMenuSelection === "apply-player-defaults" || undefined}
                    onFocus={() => setOptionsMenuSelectionValue("apply-player-defaults")}
                    onClick={() => {
                      setOptionsMenuSelectionValue("apply-player-defaults");
                      applyPlayerDefaults();
                    }}
                  >
                    <span>
                      <strong>角色預設參數</strong>
                      <small>
                        專案預設：尺寸 {savedPlayerDefaults.size}／移動速度 {savedPlayerDefaults.speed}
                      </small>
                    </span>
                    <b>
                      {playerDefaultsSaving
                        ? "寫入中…"
                        : playerDefaultsSaveFailed
                        ? "儲存失敗"
                        : size === savedPlayerDefaults.size &&
                            speed === savedPlayerDefaults.speed
                          ? "已寫入專案"
                          : "寫入專案"}
                    </b>
                  </button>
                  <div className="options-section-heading">
                    <span>迴聲走路動態</span>
                    <small>
                      位移／動作＝{(echoWalkTuning.moveRate / echoWalkTuning.animationRate).toFixed(2)}
                      {Math.abs(echoWalkTuning.moveRate - echoWalkTuning.animationRate) < 0.001
                        ? "（腳步與位移一致）"
                        : echoWalkTuning.moveRate > echoWalkTuning.animationRate
                          ? "（大於 1：腳會往後滑）"
                          : "（小於 1：腳會往前滑）"}
                      ；調整後場上的迴聲立即套用。
                    </small>
                  </div>
                  {([
                    { id: "echo-walk-animation", field: "animationRate", label: "動作播放倍數", range: NPC_WALK_ANIMATION_RATE_RANGE },
                    { id: "echo-walk-move", field: "moveRate", label: "位移速度倍數", range: NPC_WALK_MOVE_RATE_RANGE },
                  ] as const).map((control) => (
                    <div
                      className="slider-row"
                      data-gamepad-selected={optionsMenuSelection === control.id || undefined}
                      key={control.id}
                    >
                      <label htmlFor={control.id}>{control.label}</label>
                      <output className="slider-value" htmlFor={control.id}>×{echoWalkTuning[control.field].toFixed(2)}</output>
                      <input
                        id={control.id}
                        type="range"
                        min={control.range[0]}
                        max={control.range[1]}
                        step={NPC_WALK_TUNING_STEP}
                        value={echoWalkTuning[control.field]}
                        onFocus={() => setOptionsMenuSelectionValue(control.id)}
                        onChange={(event) => {
                          setOptionsMenuSelectionValue(control.id);
                          setEchoWalkTuningValue(control.field, Number(event.target.value));
                        }}
                      />
                    </div>
                  ))}
                  <button
                    className="apply-player-defaults-option"
                    type="button"
                    data-gamepad-selected={optionsMenuSelection === "echo-walk-replay" || undefined}
                    onFocus={() => setOptionsMenuSelectionValue("echo-walk-replay")}
                    onClick={() => {
                      setOptionsMenuSelectionValue("echo-walk-replay");
                      replayNpcWalks();
                    }}
                  >
                    <span>
                      <strong>重播走位</strong>
                      <small>本場景有移動路線的 NPC 回到起點重新出發（清除已出發記錄）</small>
                    </span>
                    <b>重播</b>
                  </button>
                  <button
                    className="apply-player-defaults-option"
                    type="button"
                    disabled={echoWalkSaving}
                    data-gamepad-selected={optionsMenuSelection === "apply-echo-walk" || undefined}
                    onFocus={() => setOptionsMenuSelectionValue("apply-echo-walk")}
                    onClick={() => {
                      setOptionsMenuSelectionValue("apply-echo-walk");
                      void applyEchoWalkTuning();
                    }}
                  >
                    <span>
                      <strong>迴聲走路動態預設值</strong>
                      <small>
                        專案預設：動作 ×{savedEchoWalkTuning.animationRate.toFixed(2)}／位移 ×{savedEchoWalkTuning.moveRate.toFixed(2)}
                        ，寫入 app/npc-walk-config.ts
                      </small>
                    </span>
                    <b>
                      {echoWalkSaving
                        ? "寫入中…"
                        : echoWalkSaveFailed
                          ? "儲存失敗"
                          : echoWalkTuning.animationRate === savedEchoWalkTuning.animationRate &&
                              echoWalkTuning.moveRate === savedEchoWalkTuning.moveRate
                            ? "已寫入專案"
                            : "寫入專案"}
                    </b>
                  </button>
                </>
              ) : null}
            </div>

            <footer className="options-footer">
              <span><GamepadHint enabled={questPromptInputMode === "gamepad"} text="START／齒輪：關閉" /></span><span><GamepadHint enabled={questPromptInputMode === "gamepad"} text="LB／RB：切換頁籤 · 十字鍵：選擇／調整 · A：確認 · B：關閉" /></span>
            </footer>
          </section>
          {saveDataDialog ? (
            <div
              className="save-data-confirmation-backdrop"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget && !saveDataBusy) setSaveDataDialogValue(null);
              }}
            >
              <section
                className="save-data-confirmation"
                role="alertdialog"
                aria-modal="true"
                aria-labelledby="save-data-confirmation-title"
              >
                <small>SAVE DATA</small>
                <h3 id="save-data-confirmation-title">
                  {saveDataDialog.mode === "actions"
                    ? "選擇存檔操作"
                    : saveDataDialog.mode === "load"
                      ? "讀取這筆存檔？"
                      : saveDataDialog.mode === "overwrite"
                        ? "覆蓋這筆存檔？"
                        : saveDataDialog.mode === "delete"
                          ? "刪除這筆存檔？"
                          : "儲存到這個空欄位？"}
                </h3>
                <p>
                  {saveDataDialog.mode === "load"
                    ? "目前尚未另行存檔的進度會被取代；小遊戲與未完成對話會從頭開始。"
                    : saveDataDialog.mode === "delete"
                      ? "存檔將從清單移除，刪除前版本會保留在 backups 資料夾。"
                      : saveDataDialog.mode === "overwrite"
                        ? "原存檔會先備份，再以目前進度覆蓋。"
                        : saveDataDialog.mode === "save"
                          ? "將保存目前場景、地面物品位置、任務 OBJ、生存值與背包。"
                          : "可讀取、覆蓋或刪除這筆手動存檔。"}
                </p>
                <div className="save-data-confirmation-actions">
                  <button
                    className={saveDataDialogChoice === "cancel" ? "is-selected" : undefined}
                    type="button"
                    disabled={saveDataBusy}
                    onFocus={() => setSaveDataDialogChoiceValue("cancel")}
                    onMouseEnter={() => setSaveDataDialogChoiceValue("cancel")}
                    onClick={() => setSaveDataDialogValue(null)}
                  >取消</button>
                  {saveDataDialog.mode === "actions" ? (
                    <>
                      <button className={saveDataDialogChoice === "load" ? "is-selected" : undefined} type="button" onFocus={() => setSaveDataDialogChoiceValue("load")} onClick={() => setSaveDataDialogValue({ ...saveDataDialog, mode: "load" })}>讀檔</button>
                      <button className={saveDataDialogChoice === "overwrite" ? "is-selected" : undefined} type="button" onFocus={() => setSaveDataDialogChoiceValue("overwrite")} onClick={() => setSaveDataDialogValue({ ...saveDataDialog, mode: "overwrite" })}>覆蓋存檔</button>
                      <button className={`is-delete${saveDataDialogChoice === "delete" ? " is-selected" : ""}`} type="button" onFocus={() => setSaveDataDialogChoiceValue("delete")} onClick={() => setSaveDataDialogValue({ ...saveDataDialog, mode: "delete" })}>刪除</button>
                    </>
                  ) : (
                    <button
                      className={`is-confirm${saveDataDialog.mode === "delete" ? " is-delete" : ""}${saveDataDialogChoice === "confirm" ? " is-selected" : ""}`}
                      type="button"
                      disabled={saveDataBusy}
                      onFocus={() => setSaveDataDialogChoiceValue("confirm")}
                      onMouseEnter={() => setSaveDataDialogChoiceValue("confirm")}
                      onClick={() => void executeSaveDataDialogChoice("confirm")}
                    >
                      {saveDataBusy ? "處理中…" : saveDataDialog.mode === "load" ? "確認讀檔" : saveDataDialog.mode === "delete" ? "確認刪除" : "確認儲存"}
                    </button>
                  )}
                </div>
              </section>
            </div>
          ) : null}
          {restartConfirmationOpen ? (
            <div
              className="restart-confirmation-backdrop"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) closeRestartConfirmation();
              }}
            >
              <section
                className="restart-confirmation"
                role="alertdialog"
                aria-modal="true"
                aria-labelledby="restart-confirmation-title"
              >
                <small>NEW GAME</small>
                <h3 id="restart-confirmation-title">確定要重新開始新遊戲？</h3>
                <p>目前的生存狀態、日期時間、背包資源及場景進度都會被重置。</p>
                <div>
                  <button
                    className={restartConfirmationChoice === "cancel" ? "is-selected" : undefined}
                    type="button"
                    onFocus={() => setRestartConfirmationChoiceValue("cancel")}
                    onClick={closeRestartConfirmation}
                  >
                    取消
                  </button>
                  <button
                    className={`is-confirm${restartConfirmationChoice === "confirm" ? " is-selected" : ""}`}
                    type="button"
                    onFocus={() => setRestartConfirmationChoiceValue("confirm")}
                    onClick={confirmRestartNewGame}
                  >
                    確定
                  </button>
                </div>
              </section>
            </div>
          ) : null}
        </div>
      ) : null}

      {activeKeyboardKeys.length > 0 ? (
        <section className="keyboard-input-hint" aria-label="目前鍵盤移動輸入">
          <div className="key-group" aria-hidden="true">
            <span className={`keycap w${activeKeyboardKeys.includes("w") || activeKeyboardKeys.includes("arrowup") ? " is-active" : ""}`}>W</span>
            <span className={`keycap a${activeKeyboardKeys.includes("a") || activeKeyboardKeys.includes("arrowleft") ? " is-active" : ""}`}>A</span>
            <span className={`keycap s${activeKeyboardKeys.includes("s") || activeKeyboardKeys.includes("arrowdown") ? " is-active" : ""}`}>S</span>
            <span className={`keycap d${activeKeyboardKeys.includes("d") || activeKeyboardKeys.includes("arrowright") ? " is-active" : ""}`}>D</span>
          </div>
        </section>
      ) : null}

      <button
        className={`minimap-hud${minimapCollapsed ? " is-collapsed" : ""}`}
        type="button"
        aria-label={minimapCollapsed ? "展開小地圖" : "收折小地圖"}
        aria-expanded={!minimapCollapsed}
        aria-keyshortcuts="M"
        onPointerDown={(event) => event.stopPropagation()}
        onClick={(event) => {
          event.stopPropagation();
          setMinimapCollapsed((collapsed) => !collapsed);
        }}
      >
        <span className="minimap-frame" aria-hidden="true">
          <svg className="minimap-radar-grid" viewBox="0 0 360 360" aria-hidden="true">
            <g fill="none" stroke="#86d8f2" strokeWidth=".4" opacity=".15">
              {Array.from({length:14},(_,i)=>{const v=(i+1)*24;return <path key={i} d={`M${v} 0V360M0 ${v}H360`}/>;})}
            </g>
            <g fill="none" stroke="#86d8f2" opacity=".15">
              <circle cx="180" cy="180" r="65"/><circle cx="180" cy="180" r="115"/>
              <path d="M180 35V325M35 180H325" strokeDasharray="2 6"/>
            </g>
          </svg>
          <span className="minimap-soft-viewport">
          <span
            className="minimap-map-content"
            style={{
              width: `${88 * (WORLD.width / Math.max(WORLD.width, WORLD.height))}%`,
              height: `${88 * (WORLD.height / Math.max(WORLD.width, WORLD.height))}%`,
            }}
          >
            <canvas ref={minimapCanvasRef} className="minimap-map-layer" />
            {activeMinimapItemPoints.map((itemPoint) => (
              <span
                key={itemPoint.id}
                className="minimap-item-point-marker"
                style={{
                  left: `${clamp(
                    (ITEM_POINT_RUNTIME_POSITIONS.get(itemPoint.id)?.x ?? itemPoint.x) /
                      WORLD.width,
                    0,
                    1,
                  ) * 100}%`,
                  top: `${clamp(
                    (ITEM_POINT_RUNTIME_POSITIONS.get(itemPoint.id)?.y ?? itemPoint.y) /
                      WORLD.height,
                    0,
                    1,
                  ) * 100}%`,
                }}
              />
            ))}
            {buildMiniMapInteractionMarkers(currentSceneData.interactables ?? [])
              .map((marker) => {
                return (
                  <span
                    key={`interaction:${marker.id}`}
                    ref={(element) => {
                      if (element) {
                        minimapInteractionMarkerRefs.current.set(
                          marker.id,
                          element,
                        );
                      } else {
                        minimapInteractionMarkerRefs.current.delete(marker.id);
                      }
                    }}
                    className="minimap-interaction-marker"
                    data-interaction-id={marker.id}
                    data-locked="false"
                    style={{
                      left: `${clamp(marker.x / currentSceneData.world.width, 0, 1) * 100}%`,
                      top: `${clamp(marker.y / currentSceneData.world.height, 0, 1) * 100}%`,
                    }}
                  />
                );
              })}
            <span
              ref={minimapPlayerMarkerRef}
              className="minimap-player-marker"
              style={{
                left: `${clamp(playerPositionRef.current.x / WORLD.width, 0, 1) * 100}%`,
                top: `${clamp(playerPositionRef.current.y / WORLD.height, 0, 1) * 100}%`,
              }}
            ><svg viewBox="158 158 44 44" width="100%" height="100%"><RadarPlayerMarker direction={['N','NE','E','SE','S','SW','W','NW'].indexOf(facing)} /></svg></span>
          </span>
          <span className="minimap-rim-blur" />
          </span>
          <svg className="minimap-radar-ticks" viewBox="0 0 360 360" aria-hidden="true">
            <circle cx="180" cy="180" r="164" fill="none" stroke="#83c6d8" strokeOpacity=".2" strokeWidth=".6"/>
            <g stroke="#a8ddeb" strokeWidth="1">
              {Array.from({length:48},(_,i)=><path key={i} transform={`rotate(${i*7.5} 180 180)`} d={`M180 14V${i%4===0?23:18}`} opacity={i%4===0?.65:.22}/>)}
            </g>
          </svg>
          <span className="minimap-north">N</span>
          <span className="minimap-cardinal minimap-east">E</span><span className="minimap-cardinal minimap-south">S</span><span className="minimap-cardinal minimap-west">W</span>
          <span className="minimap-toggle-mark" />
        </span>
      </button>

      {/* 小地圖動作按鈕：顯示、位置與外觀由遊戲迴圈依手型互動提示同步（syncMinimapActionButton） */}
      <button
        ref={minimapActionRef}
        className="minimap-action"
        type="button"
        tabIndex={-1}
        aria-label="互動"
        data-visible="false"
        // 按下即觸發（與手型互動提示相同），不等 click：手指稍微移動或放開較慢也不會漏掉
        onPointerDown={(event) => {
          event.stopPropagation();
          if (event.currentTarget.dataset.visible !== "true") return;
          event.preventDefault();
          mobileInteractionActionRef.current();
        }}
        onClick={(event) => event.stopPropagation()}
      />

      {/* 背包開啟時全螢幕鈕照常顯示、可按（樣式上疊在背包遮罩之上） */}
      {!optionsOpen && !powerPuzzleOpen && !itemUseConfirmation && !dialogueView ? (
        <button
          className="fullscreen-trigger"
          type="button"
          aria-label={stageFullscreen ? "退出全螢幕" : "進入全螢幕"}
          aria-pressed={stageFullscreen}
          onClick={() => void toggleStageFullscreen()}
        >
          <span aria-hidden="true"><i /><i /><i /><i /></span>
        </button>
      ) : null}

      {survivalDeathWarning ? (
        <div className="survival-death-warning-blackout" aria-hidden="true" />
      ) : null}

      {survivalState.gameOverReason ? (
        <section
          className="survival-game-over"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="survival-game-over-title"
        >
          <div className="survival-game-over-blackout" aria-hidden="true" />
          <img
            className="survival-game-over-image"
            src={uiAssetUrl(
              survivalState.gameOverReason === CHAPTER02_CRASH_GAME_OVER_REASON
                ? CHAPTER02_CRASH_GAME_OVER_IMAGE
                : "gameover.png",
            )}
            alt=""
            aria-hidden="true"
          />
          <div className="survival-game-over-interference" aria-hidden="true" />
          <div className="survival-game-over-copy">
            <h2
              id="survival-game-over-title"
              data-text="GAME OVER"
              aria-label="GAME OVER"
            >
              GAME OVER
            </h2>
            {survivalState.gameOverReason === CHAPTER02_CRASH_GAME_OVER_REASON ? (
              <>
                <p>未能在墜毀前撤離</p>
                <small>IMPACT</small>
                <button
                  type="button"
                  data-gamepad-selected="true"
                  onClick={confirmGameOverAction}
                >
                  從倒數開始重新挑戰
                </button>
              </>
            ) : (
              <>
                <p>生命跡象中止</p>
                <small>SIGNAL LOST</small>
                <button
                  type="button"
                  data-gamepad-selected="true"
                  onClick={confirmRestartNewGame}
                >
                  重新開始冒險旅程
                </button>
              </>
            )}
          </div>
        </section>
      ) : null}

      <canvas
        ref={cursorCanvasRef}
        className={`cursor-layer${quickAssign || powerPuzzleOpen || itemUseConfirmation || campPowerConfirmationOpen || sceneConnectionConfirmation || chapter04SavePromptOpen || starshipInteractionMenuOpen ? " is-over-modal" : ""}${weldingPuzzleOpen && !weldingPuzzleVirtualCursorAvailable ? " is-hidden-for-welding" : ""}${starCardsOpen ? " is-over-star-cards" : ""}`}
        aria-hidden="true"
      />
      </main>
    </div>
  );
}
