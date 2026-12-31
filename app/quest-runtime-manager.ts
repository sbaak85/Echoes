export type QuestState =
  | "locked"
  | "available"
  | "active"
  | "completed"
  | "failed"
  | "abandoned";

export type QuestObjectiveType =
  | "collectItem"
  | "compoundCollectItem"
  | "submitItemAtInteraction"
  | "haveItem"
  | "interfaceOpened"
  | "itemUsed"
  | "interactionStarted"
  | "interactionSucceeded"
  | "enterArea"
  | "sceneTransferCompleted"
  | "puzzleCompleted"
  | "dialogueCompleted"
  | "objectStateReached"
  | "dayOrTimeReached"
  | "flagCondition"
  | "customProgress"
  /** 劇情控制：不由玩家行動完成，只由劇情程式或失敗條件改變狀態 */
  | "scripted";

export type QuestItemRequirement = {
  itemId: string;
  requiredAmount: number;
};

export type QuestObjectiveDefinition = {
  id: string;
  displayText: string;
  startDelaySeconds?: number;
  completionDelaySeconds?: number;
  startPresentationDelaySeconds?: number;
  completionPresentationDelaySeconds?: number;
  startTeleportPointId?: string;
  startTeleportDelaySeconds?: number;
  completionTeleportPointId?: string;
  completionTeleportDelaySeconds?: number;
  type: QuestObjectiveType;
  targetId: string;
  /** Distinct accepted targets for an accumulated interaction objective. */
  targetIds?: string[];
  /** Scene transfer destination is targetId; blank source filters allow any route. */
  sourceSceneId?: string;
  sourceConnectionId?: string;
  itemRequirements?: QuestItemRequirement[];
  /** Omitted means all requirements. anyN counts distinct items meeting their own quantity. */
  compoundMatchMode?: "all" | "anyN";
  targetState?: string;
  requiredAmount: number;
  countMode: "accumulated" | "currentInventory";
  interactionMode: "started" | "succeeded";
  showProgress: boolean;
  showHintIcon: boolean;
  completionEventFlowId?: string;
  completionInterfaceAction?: "none" | "open" | "close";
  completionInterfaceId?: string;
  activationMode?:
    | "immediate"
    | "event"
    | "objectiveActivated"
    | "objectiveCompleted"
    | "dialogueStarted"
    | "dialogueCompleted";
  activationEventId?: string;
  blocksStageCompletion?: boolean;
  /** 失敗條件：Stage 進行中此事件／對話發生後，等 failureDelaySeconds 讓 OBJ 失敗 */
  failureTriggerType?: "none" | "event" | "dialogueStarted" | "dialogueCompleted";
  failureTriggerId?: string;
  failureDelaySeconds?: number;
  /** OBJ 失敗後（不論原因）只觸發一次的對話或事件流程 */
  failedTriggerType?: "none" | "dialogue" | "eventFlow";
  failedTriggerId?: string;
  failedTriggerDelaySeconds?: number;
  /** Keep this objective hidden and inactive until this dialogue finishes. */
  unlockDialogueId?: string;
};

export type QuestStageDefinition = {
  id: string;
  name: string;
  startDelaySeconds?: number;
  completionDelaySeconds?: number;
  startPresentationDelaySeconds?: number;
  completionPresentationDelaySeconds?: number;
  startTeleportPointId?: string;
  startTeleportDelaySeconds?: number;
  completionTeleportPointId?: string;
  completionTeleportDelaySeconds?: number;
  completionMode: "all" | "any";
  startEventFlowId?: string;
  completionEventFlowId?: string;
  /** 提前結束：Stage 進行中此事件／對話發生時，不論 OBJ 完成或失敗都結束此 Stage（仍套用完成延遲） */
  endTriggerType?: "none" | "event" | "dialogueStarted" | "dialogueCompleted";
  endTriggerId?: string;
  nextStageId?: string;
  objectives: QuestObjectiveDefinition[];
};

export type QuestDefinition = {
  id: string;
  name: string;
  description: string;
  chapterId: string;
  type: "main" | "side" | "longTermMain";
  prerequisiteQuestIds: string[];
  startDelaySeconds?: number;
  startPresentationDelaySeconds?: number;
  completionPresentationDelaySeconds?: number;
  startTeleportPointId?: string;
  startTeleportDelaySeconds?: number;
  completionTeleportPointId?: string;
  completionTeleportDelaySeconds?: number;
  grantMethod: "automatic" | "interaction" | "afterDialogue";
  grantSourceId?: string;
  grantCondition?: string;
  canAbandon: boolean;
  canReaccept: boolean;
  displayMode: "standard" | "mainProgress";
  completionFlagId?: string;
  completionTriggerType?: "none" | "dialogue" | "eventFlow";
  completionTriggerId?: string;
  completionTriggerDelaySeconds?: number;
  /** @deprecated Use completionTriggerType/eventFlow + completionTriggerId. */
  completionEventFlowId?: string;
  rewardItemId?: string;
  rewardItemAmount?: number;
  failureDeadline?: string;
  failureEventId?: string;
  failureMode?: "permanent" | "restartQuest";
  onFailedEventFlowId?: string;
  stages: QuestStageDefinition[];
};

export type QuestChapterDefinition = {
  id: string;
  name: string;
  startCondition?: string;
  openingEventFlowId?: string;
  completionQuestIds: string[];
  endingEventFlowId?: string;
  nextChapterId?: string;
};

export type QuestDocument = {
  schemaVersion: number;
  chapters: QuestChapterDefinition[];
  quests: QuestDefinition[];
};

export type QuestGameEvent = {
  type:
    | "itemCollected"
    | "inventoryChanged"
    | "interfaceOpened"
    | "itemUsed"
    | "itemSubmitted"
    | "interactionStarted"
    | "interactionSucceeded"
    | "areaEntered"
    | "sceneTransferCompleted"
    | "puzzleCompleted"
    | "dialogueCompleted"
    | "storyTriggerCompleted"
    | "dialogueStarted"
    | "objectStateChanged"
    | "dayChanged"
    | "timeChanged"
    | "flagChanged"
    | "customQuestProgressAdded"
    | "objectiveActivated"
    | "objectiveCompleted"
    | "questCompleted";
  targetId: string;
  itemId?: string;
  sourceSceneId?: string;
  sourceConnectionId?: string;
  amount?: number;
  result?: string | number | boolean;
  questId?: string;
  objectiveId?: string;
  eventId?: string;
};

export type QuestObjectiveRuntime = {
  currentAmount: number;
  completed: boolean;
  state?: "locked" | "active" | "completed" | "failed";
  /** OBJ 失敗：保留在清單上（打叉變灰），不再接受進度，也不會完成 */
  failed?: boolean;
  /** 失敗條件已成立、等待失敗延遲的到期時間（存檔，讀檔後接著倒數） */
  failureDueAtEpochMs?: number;
  failedTriggerAvailableAtEpochMs?: number;
  /** false：失敗後觸發還沒完整跑完，讀檔時重試 */
  failedTriggerCompleted?: boolean;
  unlocked?: boolean;
  /** Snapshot of the activation rule used when this progress was last normalized. */
  activationDefinitionKey?: string;
  /** Event target that actually unlocked this objective. */
  activatedByEventId?: string;
  dialogueActivationDue?: number;
  dialogueActivationKey?: string;
  itemAmounts?: Record<string, number>;
  /** Distinct interaction IDs already counted for a multi-target objective. */
  matchedTargetIds?: string[];
  availableAtEpochMs?: number;
  /** UI reveal deadline, separate from gameplay activation. */
  startPresentationAvailableAtEpochMs?: number;
  completionAvailableAtEpochMs?: number;
  completionPresented?: boolean;
  /** True only after the Objective completion dialogue/event has really finished. */
  completionEventCompleted?: boolean;
  startActionsPresented?: boolean;
};

export type QuestObjectiveCompletionRule = {
  id: string;
  questId: string;
  objectiveIds: readonly string[];
  delaySeconds: number;
  eventFlowId: string;
};

export type QuestRuntimeEntry = {
  state: QuestState;
  currentStageId: string;
  objectives: Record<string, QuestObjectiveRuntime>;
  tracked: boolean;
  startedAtDay: number | null;
  startedAtTime: number | null;
  rewardClaimed: boolean;
  completedOrder?: number;
  stageAvailableAtEpochMs?: number;
  startPresentationAvailableAtEpochMs?: number;
  stageStartEventExecutedForId?: string;
  stageCompletionAvailableAtEpochMs?: number;
  stageCompletionEventExecutedForId?: string;
  /** 這個 Stage 的提前結束條件已成立（存檔，讀檔後仍會切換） */
  stageEndTriggeredForId?: string;
  questCompletionPresented?: boolean;
  completionTriggerAvailableAtEpochMs?: number;
  completionTriggerCompleted?: boolean;
  /** Persistent counters used by conditional objective activation rules. */
  eventCounters?: Record<string, number>;
  /** Once-only grouped OBJ handoffs, including the saved deadline for reloads. */
  objectiveCompletionRules?: Record<string, {
    availableAtEpochMs: number;
    completed: boolean;
  }>;
};

export type QuestSaveData = {
  completedDialogueIds?: string[];
  /** 這份存檔由會記錄 OBJ 失敗倒數的版本寫出；沒有這個標記就是舊版存檔，讀取時補排失敗 */
  objectiveFailureTriggersTracked?: true;
  schemaVersion: 1;
  quests: Record<string, QuestRuntimeEntry>;
  processedEventIds?: string[];
  completionSequence?: number;
};

export const QUEST_RUNTIME_STORAGE_KEY = "echoes:quest-runtime:v1";

export function loadQuestSaveData(): QuestSaveData | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    const parsed = JSON.parse(window.localStorage.getItem(QUEST_RUNTIME_STORAGE_KEY) ?? "null");
    if (!parsed || parsed.schemaVersion !== 1 || typeof parsed.quests !== "object") {
      return undefined;
    }
    return parsed as QuestSaveData;
  } catch {
    return undefined;
  }
}

export function saveQuestSaveData(saveData: QuestSaveData): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(QUEST_RUNTIME_STORAGE_KEY, JSON.stringify(saveData));
}

export type QuestRuntimeHost = {
  objectiveCompletionRules?: readonly QuestObjectiveCompletionRule[];
  requestTeleport?: (
    pointId: string,
    delayMilliseconds: number,
    source: {
      questId: string;
      stageId?: string;
      objectiveId?: string;
      phase: "start" | "completion";
    },
  ) => void;
  runEventFlow?: (eventFlowId: string) => boolean | void | Promise<boolean | void>;
  runCompletionTrigger?: (
    type: "dialogue" | "eventFlow",
    triggerId: string,
    sourceQuestId: string,
  ) => boolean | void | Promise<boolean | void>;
  giveItem?: (itemId: string, amount: number) => void;
  setFlag?: (flagId: string, value: boolean) => void;
  onStateChanged?: (questId: string, entry: QuestRuntimeEntry) => void;
  onQuestStarted?: (questId: string, entry: QuestRuntimeEntry) => void;
  onQuestCompleted?: (
    questId: string,
    entry: QuestRuntimeEntry,
    completePresentation: () => void,
  ) => void;
  onQuestFailed?: (questId: string, entry: QuestRuntimeEntry) => void;
  onQuestAbandoned?: (questId: string, entry: QuestRuntimeEntry) => void;
  scheduleQuestStart?: (delayMilliseconds: number, start: () => void) => void;
  now?: () => number;
  onObjectiveCompleted?: (
    questId: string,
    objectiveId: string,
    stageId: string,
    entry: QuestRuntimeEntry,
    objective: QuestObjectiveDefinition,
  ) => void;
  onObjectiveActivated?: (
    questId: string,
    objectiveId: string,
    stageId: string,
    entry: QuestRuntimeEntry,
    objective: QuestObjectiveDefinition,
  ) => void;
  onObjectiveFailed?: (
    questId: string,
    objectiveId: string,
    stageId: string,
    entry: QuestRuntimeEntry,
    objective: QuestObjectiveDefinition,
  ) => void;
  onObjectiveProgressed?: (
    questId: string,
    objectiveId: string,
    stageId: string,
    entry: QuestRuntimeEntry,
    objective: QuestObjectiveDefinition,
    previousAmount: number,
    currentAmount: number,
  ) => void;
  onStageTransitionStarted?: (
    questId: string,
    currentStageId: string,
    nextStageId: string,
    entry: QuestRuntimeEntry,
  ) => void;
};

const emptySave = (): QuestSaveData => ({
  schemaVersion: 1,
  quests: {},
  processedEventIds: [],
});

export class QuestRuntimeManager {
  private readonly definitions = new Map<string, QuestDefinition>();
  private readonly host: QuestRuntimeHost;
  private readonly startingQuestIds = new Set<string>();
  private readonly pendingQuestStarts = new Set<string>();
  private readonly pendingObjectiveCompletionRules = new Map<string, QuestRuntimeEntry>();
  // 以任務實例（Quest / OBJ 進度物件）識別：重新開始任務或讀檔後是新的物件，
  // 舊實例的排程不會擋住新排程，也不會替新實例標記完成。
  /** 值為正在等待完成延遲的 Stage ID */
  private pendingStageCompletionDelays = new WeakMap<QuestRuntimeEntry, string>();
  private pendingCompletionTriggers = new WeakSet<QuestRuntimeEntry>();
  private pendingObjectiveCompletionEvents = new WeakSet<QuestObjectiveRuntime>();
  private pendingObjectiveFailedTriggers = new WeakSet<QuestObjectiveRuntime>();
  private currentInventorySnapshot: Readonly<Record<string, number>> | null = null;
  private schedulingGeneration = 0;
  private saveData: QuestSaveData;

  constructor(
    document: QuestDocument,
    host: QuestRuntimeHost = {},
    restoredSave?: QuestSaveData,
  ) {
    this.host = host;
    for (const quest of document.quests) this.definitions.set(quest.id, quest);
    this.saveData = restoredSave
      ? structuredClone(restoredSave)
      : emptySave();
    this.saveData.processedEventIds ??= [];
    const legacyFailureSave = restoredSave !== undefined && restoredSave.objectiveFailureTriggersTracked !== true;
    this.saveData.objectiveFailureTriggersTracked = true;
    for (const quest of document.quests) this.ensureEntry(quest);
    this.saveData.completionSequence = Math.max(
      this.saveData.completionSequence ?? 0,
      ...Object.values(this.saveData.quests).map(entry => entry.completedOrder ?? 0),
    );
    this.refreshAvailability();
    for (const definition of document.quests) {
      const entry = this.saveData.quests[definition.id];
      if (!entry) continue;
      this.reconcileObjectiveLifecycleActivations(definition, entry);
      if (entry.state === "active") this.restoreStageActivation(definition, entry);
      this.restoreCompletionScheduling(definition, entry);
      this.restoreObjectiveFailureScheduling(definition, entry, legacyFailureSave);
      this.scheduleObjectiveCompletionRules(definition.id, entry);
    }
  }

  exportSave(): QuestSaveData {
    return structuredClone(this.saveData);
  }

  hasDialogueCompleted(dialogueId: string): boolean {
    return !!dialogueId && (this.saveData.completedDialogueIds ?? []).includes(dialogueId);
  }

  /**
   * Replace the current inventory snapshot and immediately re-evaluate every
   * active `haveItem` objective in the active Quest stages. Locked event
   * objectives keep the snapshot without progressing until they are unlocked.
   */
  syncCurrentInventory(
    inventory: Readonly<Record<string, number>>,
    notifyProgress = true,
  ): void {
    this.currentInventorySnapshot = Object.fromEntries(
      Object.entries(inventory).map(([itemId, amount]) => [
        itemId,
        Math.max(0, Math.floor(Number(amount) || 0)),
      ]),
    );
    for (const definition of this.definitions.values()) {
      const entry = this.requireEntry(definition.id);
      if (entry.state !== "active") continue;
      this.refreshCurrentInventoryObjectives(definition, entry, notifyProgress);
    }
  }

  /**
   * Atomically replace the runtime snapshot without replaying quest dialogue,
   * rewards, teleports, or delayed presentation callbacks. Debug scenarios use
   * this to materialize the final state that normal play would have produced.
   */
  replaceSaveData(saveData: QuestSaveData, notify = true): void {
    this.schedulingGeneration += 1;
    this.pendingQuestStarts.clear();
    this.pendingObjectiveCompletionRules.clear();
    this.pendingStageCompletionDelays = new WeakMap();
    this.pendingCompletionTriggers = new WeakSet();
    this.pendingObjectiveCompletionEvents = new WeakSet();
    this.pendingObjectiveFailedTriggers = new WeakSet();
    this.saveData = structuredClone(saveData);
    this.saveData.processedEventIds ??= [];
    // Debug 情境直接指定最終狀態，不補播也不補排舊版存檔的失敗
    this.saveData.objectiveFailureTriggersTracked = true;
    for (const definition of this.definitions.values()) {
      this.ensureEntry(definition);
      this.reconcileObjectiveLifecycleActivations(
        definition,
        this.saveData.quests[definition.id],
      );
    }
    this.saveData.completionSequence = Math.max(
      this.saveData.completionSequence ?? 0,
      ...Object.values(this.saveData.quests).map(entry => entry.completedOrder ?? 0),
    );
    this.refreshAvailability();
    if (notify) {
      for (const definition of this.definitions.values()) this.notify(definition.id);
    }
  }

  /**
   * replaceSaveData 不會重播開場；Debug 跳到有開場事件的階段後呼叫，補跑尚未執行的那一次。
   * 已執行過或任務不在進行中時不做事，回傳 false。
   */
  runPendingStageStart(questId: string): boolean {
    const definition = this.requireDefinition(questId);
    const entry = this.requireEntry(questId);
    if (entry.state !== "active") return false;
    const stage = definition.stages.find(candidate => candidate.id === entry.currentStageId);
    if (!stage?.startEventFlowId || entry.stageStartEventExecutedForId === stage.id) return false;
    this.scheduleStageActivation(definition, entry, stage);
    return true;
  }

  getQuestState(questId: string): QuestState {
    return this.requireEntry(questId).state;
  }

  isQuestActive(questId: string): boolean {
    return this.saveData.quests[questId]?.state === "active";
  }

  isQuestInState(questId: string, state: QuestState): boolean {
    return this.saveData.quests[questId]?.state === state;
  }

  getCurrentStage(questId: string): string {
    return this.requireEntry(questId).currentStageId;
  }

  isQuestAtStage(questId: string, stageId: string): boolean {
    return this.isQuestActive(questId) &&
      this.saveData.quests[questId]?.currentStageId === stageId;
  }

  hasQuestReachedStage(questId: string, stageId: string): boolean {
    const definition = this.definitions.get(questId);
    const entry = this.saveData.quests[questId];
    if (!definition || !entry || entry.state === "locked" || entry.state === "available") {
      return false;
    }
    const targetIndex = definition.stages.findIndex(stage => stage.id === stageId);
    const currentIndex = definition.stages.findIndex(stage => stage.id === entry.currentStageId);
    return targetIndex >= 0 && currentIndex >= targetIndex;
  }

  getObjectiveProgress(questId: string, objectiveId: string): QuestObjectiveRuntime {
    const progress = this.requireEntry(questId).objectives[objectiveId];
    if (!progress) throw new Error(`Unknown objective: ${questId}/${objectiveId}`);
    return structuredClone(progress);
  }

  isObjectiveInProgress(questId: string, objectiveId: string): boolean {
    const entry = this.saveData.quests[questId];
    if (!entry || entry.state !== "active") return false;
    const stage = this.definitions.get(questId)?.stages.find(stage => stage.id === entry.currentStageId);
    const progress = entry.objectives[objectiveId];
    return Boolean(stage?.objectives.some(objective => objective.id === objectiveId) &&
      progress && !progress.completed && progress.state !== "completed" &&
      this.isObjectiveActive(entry, progress));
  }

  hasObjectiveReachedState(
    questId: string,
    objectiveId: string,
    state: "unlocked" | "completed",
  ): boolean {
    const progress = this.saveData.quests[questId]?.objectives[objectiveId];
    if (!progress) return false;
    if (state === "completed") {
      return progress.completed === true && progress.completionPresented !== false;
    }
    return this.isObjectiveUnlocked(progress) &&
      (progress.availableAtEpochMs ?? 0) <= this.now();
  }

  getEventCounter(questId: string, counterId: string): number {
    const normalizedId = counterId.trim();
    if (!normalizedId) return 0;
    return Math.max(0, this.requireEntry(questId).eventCounters?.[normalizedId] ?? 0);
  }

  incrementEventCounter(questId: string, counterId: string, amount = 1): number {
    const normalizedId = counterId.trim();
    const normalizedAmount = Math.max(0, Math.floor(Number(amount) || 0));
    const entry = this.requireEntry(questId);
    if (!normalizedId || normalizedAmount <= 0 || entry.state !== "active") {
      return this.getEventCounter(questId, normalizedId);
    }
    entry.eventCounters ??= {};
    const next = this.getEventCounter(questId, normalizedId) + normalizedAmount;
    entry.eventCounters[normalizedId] = next;
    this.notify(questId);
    return next;
  }

  /** OBJ 已被判定失敗（失敗會清掉「已完成」，需要記住「曾經完成」時一併檢查） */
  hasObjectiveFailed(questId: string, objectiveId: string): boolean {
    return this.saveData.quests[questId]?.objectives[objectiveId]?.failed === true;
  }

  getActiveItemSubmissionObjectives(interactionId: string): Array<{
    questId: string;
    stageId: string;
    objective: QuestObjectiveDefinition;
    progress: QuestObjectiveRuntime;
  }> {
    return this.getCurrentItemSubmissionObjectives(interactionId).filter(
      entry => !entry.progress.completed,
    );
  }

  getCurrentItemSubmissionObjectives(interactionId: string): Array<{
    questId: string;
    stageId: string;
    objective: QuestObjectiveDefinition;
    progress: QuestObjectiveRuntime;
  }> {
    const normalizedInteractionId = interactionId.trim();
    if (!normalizedInteractionId) return [];
    const matches: Array<{
      questId: string;
      stageId: string;
      objective: QuestObjectiveDefinition;
      progress: QuestObjectiveRuntime;
    }> = [];
    for (const definition of this.definitions.values()) {
      const entry = this.saveData.quests[definition.id];
      if (!entry || entry.state !== "active" || !this.isStageActive(entry)) continue;
      const stage = definition.stages.find(candidate => candidate.id === entry.currentStageId);
      if (!stage) continue;
      for (const objective of stage.objectives) {
        const progress = entry.objectives[objective.id];
        if (
          objective.type !== "submitItemAtInteraction" ||
          !matchesItemSubmissionTarget(objective, normalizedInteractionId) ||
          !progress ||
          (!progress.completed && !this.isObjectiveActive(entry, progress))
        ) continue;
        matches.push({
          questId: definition.id,
          stageId: stage.id,
          objective: structuredClone(objective),
          progress: structuredClone(progress),
        });
      }
    }
    return matches;
  }

  activateObjective(objectiveId: string, activatedByEventId?: string): boolean {
    const normalizedId = objectiveId.trim();
    if (!normalizedId) return false;
    for (const definition of this.definitions.values()) {
      const entry = this.requireEntry(definition.id);
      if (entry.state !== "active") continue;
      const objectiveStage = definition.stages.find(stage =>
        stage.objectives.some(candidate => candidate.id === normalizedId)
      );
      const objective = objectiveStage?.objectives.find(candidate => candidate.id === normalizedId);
      if (!objective) continue;
      const progress = entry.objectives[objective.id];
      if (!progress || progress.completed || this.isObjectiveUnlocked(progress)) return false;
      progress.unlocked = true;
      progress.state = "active";
      progress.activationDefinitionKey = this.objectiveActivationDefinitionKey(objective);
      progress.activatedByEventId = activatedByEventId?.trim() || undefined;
      progress.startPresentationAvailableAtEpochMs = Math.max(this.now(), progress.availableAtEpochMs ?? 0) +
        this.delayMilliseconds(objective.startPresentationDelaySeconds);
      this.scheduleObjectivePresentationRefresh(definition.id, entry, objective.id);
      this.host.onObjectiveActivated?.(
        definition.id,
        objective.id,
        objectiveStage.id,
        structuredClone(entry),
        structuredClone(objective),
      );
      this.refreshCurrentInventoryObjective(definition, entry, objective);
      this.notify(definition.id);
      this.handleEvent({
        type: "objectiveActivated",
        targetId: objective.id,
        questId: definition.id,
        objectiveId: objective.id,
      });
      this.advanceIfComplete(definition, entry);
      return true;
    }
    return false;
  }

  startQuest(questId: string, day: number | null = null, time: number | null = null): boolean {
    const definition = this.requireDefinition(questId);
    const entry = this.requireEntry(questId);
    if (!["available", "abandoned"].includes(entry.state)) return false;
    if (entry.state === "abandoned" && !definition.canReaccept) return false;
    this.pendingQuestStarts.delete(questId);
    entry.state = "active";
    entry.startPresentationAvailableAtEpochMs = this.now() + this.delayMilliseconds(definition.startPresentationDelaySeconds);
    entry.startedAtDay = day;
    entry.startedAtTime = time;
    entry.currentStageId = definition.stages[0]?.id ?? "";
    entry.tracked = true;
    this.requestTeleport(definition.startTeleportPointId, definition.startTeleportDelaySeconds, {
      questId: definition.id,
      phase: "start",
    });
    this.startingQuestIds.add(questId);
    try {
      this.configureStageActivation(definition, entry);
      this.host.onQuestStarted?.(questId, structuredClone(entry));
    } finally {
      this.startingQuestIds.delete(questId);
    }
    this.refreshCurrentInventoryObjectives(definition, entry);
    this.notify(questId);
    return true;
  }

  getCompletedQuestIds(limit = 3): string[] {
    const safeLimit = Math.max(0, Math.floor(limit));
    const definitionOrder = new Map(
      [...this.definitions.keys()].map((questId, index) => [questId, index]),
    );
    return [...this.definitions.keys()]
      .filter(questId => this.saveData.quests[questId]?.state === "completed")
      .sort((left, right) => {
        const leftEntry = this.saveData.quests[left];
        const rightEntry = this.saveData.quests[right];
        const leftOrder = leftEntry.completedOrder == null
          ? definitionOrder.get(left) ?? 0
          : 1_000_000 + leftEntry.completedOrder;
        const rightOrder = rightEntry.completedOrder == null
          ? definitionOrder.get(right) ?? 0
          : 1_000_000 + rightEntry.completedOrder;
        return rightOrder - leftOrder;
      })
      .slice(0, safeLimit);
  }

  requestQuestStart(
    questId: string,
    day: number | null = null,
    time: number | null = null,
  ): boolean {
    const definition = this.requireDefinition(questId);
    const entry = this.requireEntry(questId);
    if (!["available", "abandoned"].includes(entry.state)) return false;
    if (entry.state === "abandoned" && !definition.canReaccept) return false;
    if (this.pendingQuestStarts.has(questId)) return false;

    const delaySeconds = Number.isFinite(definition.startDelaySeconds)
      ? Math.max(0, definition.startDelaySeconds ?? 0)
      : 0;
    if (delaySeconds <= 0) return this.startQuest(questId, day, time);

    this.pendingQuestStarts.add(questId);
    const start = () => {
      if (!this.pendingQuestStarts.has(questId) || this.saveData.quests[questId] !== entry) return;
      this.pendingQuestStarts.delete(questId);
      this.startQuest(questId, day, time);
    };
    this.scheduleAfter(delaySeconds * 1000, start);
    return true;
  }

  startAvailableAutomaticQuests(
    day: number | null = null,
    time: number | null = null,
    chapterId?: string,
  ): string[] {
    const started: string[] = [];
    const normalizedChapterId = chapterId?.trim().toLocaleLowerCase() ?? "";
    for (const definition of this.definitions.values()) {
      if (definition.grantMethod !== "automatic") continue;
      if (
        normalizedChapterId &&
        definition.chapterId.trim().toLocaleLowerCase() !== normalizedChapterId
      ) continue;
      const entry = this.requireEntry(definition.id);
      if (entry.state !== "available") continue;
      if (this.requestQuestStart(definition.id, day, time)) started.push(definition.id);
    }
    return started;
  }

  startAvailableAfterDialogueQuests(
    dialogueId: string,
    day: number | null = null,
    time: number | null = null,
  ): string[] {
    const started: string[] = [];
    for (const definition of this.definitions.values()) {
      if (definition.grantMethod !== "afterDialogue") continue;
      if ((definition.grantSourceId ?? "").toLocaleLowerCase() !== dialogueId.toLocaleLowerCase()) continue;
      const entry = this.requireEntry(definition.id);
      if (entry.state !== "available") continue;
      if (this.requestQuestStart(definition.id, day, time)) started.push(definition.id);
    }
    return started;
  }

  completeQuest(questId: string): boolean {
    const definition = this.requireDefinition(questId);
    const entry = this.requireEntry(questId);
    if (entry.state === "completed") return false;
    this.recordQuestCompletion(definition, entry);
    this.presentQuestCompletion(definition, entry);
    return true;
  }

  private recordQuestCompletion(
    definition: QuestDefinition,
    entry: QuestRuntimeEntry,
  ) {
    entry.state = "completed";
    this.saveData.completionSequence = (this.saveData.completionSequence ?? 0) + 1;
    entry.completedOrder = this.saveData.completionSequence;
    entry.questCompletionPresented = false;
    if (!entry.rewardClaimed) {
      if (definition.rewardItemId && (definition.rewardItemAmount ?? 0) > 0)
        this.host.giveItem?.(definition.rewardItemId, definition.rewardItemAmount ?? 0);
      if (definition.completionFlagId) this.host.setFlag?.(definition.completionFlagId, true);
      entry.rewardClaimed = true;
    }
    this.refreshAvailability();
    const trigger = this.getCompletionTrigger(definition);
    if (trigger) {
      entry.completionTriggerCompleted = false;
      entry.completionTriggerAvailableAtEpochMs = undefined;
    } else {
      entry.completionTriggerCompleted = true;
      entry.completionTriggerAvailableAtEpochMs = undefined;
    }
    this.notify(definition.id);
  }

  private presentQuestCompletion(
    definition: QuestDefinition,
    entry: QuestRuntimeEntry,
  ) {
    if (entry.questCompletionPresented) return;
    entry.questCompletionPresented = true;
    this.requestTeleport(definition.completionTeleportPointId,
      definition.completionTeleportDelaySeconds, {
        questId: definition.id,
        phase: "completion",
      });
    let presentationCompleted = false;
    const completePresentation = () => {
      if (presentationCompleted) return;
      presentationCompleted = true;
      if (this.saveData.quests[definition.id] !== entry || entry.state !== "completed") return;
      this.armQuestCompletionTrigger(definition, entry);
    };
    if (this.host.onQuestCompleted) {
      this.host.onQuestCompleted(
        definition.id,
        structuredClone(entry),
        completePresentation,
      );
    } else {
      completePresentation();
    }
    this.notify(definition.id);
  }

  failQuest(questId: string): boolean {
    const definition = this.requireDefinition(questId);
    const entry = this.requireEntry(questId);
    if (entry.state !== "active") return false;
    if (definition.failureMode === "restartQuest") {
      this.host.onQuestFailed?.(questId, structuredClone(entry));
      return this.restartQuest(questId);
    }
    entry.state = "failed";
    if (definition.onFailedEventFlowId) this.host.runEventFlow?.(definition.onFailedEventFlowId);
    this.host.onQuestFailed?.(questId, structuredClone(entry));
    this.notify(questId);
    return true;
  }

  /** 讓目前 Stage 內的 OBJ 失敗：保留在清單上（打叉變灰），不再接受進度；已完成（打勾）的 OBJ 也會改成失敗 */
  failObjective(questId: string, objectiveId: string): boolean {
    const definition = this.requireDefinition(questId);
    const entry = this.requireEntry(questId);
    if (entry.state !== "active") return false;
    const stage = definition.stages.find(candidate => candidate.id === entry.currentStageId);
    const objective = stage?.objectives.find(candidate => candidate.id === objectiveId);
    const progress = entry.objectives[objectiveId];
    if (!stage || !objective || !progress || progress.failed) return false;
    progress.completed = false;
    progress.failed = true;
    progress.state = "failed";
    progress.unlocked = true;
    progress.dialogueActivationDue = undefined;
    progress.failureDueAtEpochMs = undefined;
    if (getObjectiveFailedTrigger(objective)) {
      progress.failedTriggerCompleted = false;
      progress.failedTriggerAvailableAtEpochMs = this.now() +
        this.delayMilliseconds(objective.failedTriggerDelaySeconds);
    }
    this.host.onObjectiveFailed?.(questId, objectiveId, stage.id, structuredClone(entry), structuredClone(objective));
    this.notify(questId);
    this.scheduleObjectiveFailedTrigger(definition, objective);
    return true;
  }

  abandonQuest(questId: string): boolean {
    const definition = this.requireDefinition(questId);
    const entry = this.requireEntry(questId);
    if (entry.state !== "active" || !definition.canAbandon) return false;
    entry.state = "abandoned";
    entry.tracked = false;
    this.host.onQuestAbandoned?.(questId, structuredClone(entry));
    this.notify(questId);
    return true;
  }

  restartQuest(questId: string): boolean {
    const definition = this.requireDefinition(questId);
    this.saveData.quests[questId] = this.createEntry(definition);
    this.saveData.quests[questId].state = "available";
    this.notify(questId);
    return true;
  }

  completeObjective(questId: string, objectiveId: string): boolean {
    const definition = this.requireDefinition(questId);
    const entry = this.requireEntry(questId);
    if (entry.state !== "active") return false;
    const objective = this.findObjective(definition, objectiveId);
    const progress = entry.objectives[objectiveId];
    if (!this.isObjectiveActive(entry, progress)) return false;
    if (progress.completed) return false;
    progress.currentAmount = Math.max(progress.currentAmount, getQuestObjectiveRequiredAmount(objective));
    if (objective.type === "compoundCollectItem") {
      progress.itemAmounts = Object.fromEntries(
        normalizeItemRequirements(objective).map((requirement) => [
          requirement.itemId,
          requirement.requiredAmount,
        ]),
      );
    }
    progress.completed = true;
    this.recordObjectiveCompletion(definition, entry, objective);
    return true;
  }

  addObjectiveProgress(questId: string, objectiveId: string, amount: number): boolean {
    const current = this.getObjectiveProgress(questId, objectiveId).currentAmount;
    return this.setObjectiveProgress(questId, objectiveId, current + amount);
  }

  setObjectiveProgress(questId: string, objectiveId: string, amount: number): boolean {
    const definition = this.requireDefinition(questId);
    const entry = this.requireEntry(questId);
    if (entry.state !== "active") return false;
    const objective = this.findObjective(definition, objectiveId);
    const progress = entry.objectives[objectiveId];
    if (!this.isObjectiveActive(entry, progress)) return false;
    const previousAmount = progress.currentAmount;
    progress.currentAmount = Math.max(0, amount);
    this.notifyObjectiveProgressed(definition, entry, objective, previousAmount);
    let completedNow = false;
    if (!progress.completed && progress.currentAmount >= objective.requiredAmount) {
      progress.completed = true;
      completedNow = true;
    }
    if (completedNow) {
      this.recordObjectiveCompletion(definition, entry, objective);
    } else {
      this.notify(questId);
    }
    return true;
  }

  handleEvent(event: QuestGameEvent): void {
    if (event.type === "dialogueCompleted" && event.targetId?.trim()) {
      this.saveData.completedDialogueIds = [...new Set([
        ...(this.saveData.completedDialogueIds ?? []), event.targetId.trim(),
      ])];
    }
    if (event.eventId && this.saveData.processedEventIds?.includes(event.eventId)) return;
    let matchedObjective = false;
    for (const definition of this.definitions.values()) {
      const entry = this.requireEntry(definition.id);
      if (entry.state !== "active") continue;
      const stage = definition.stages.find(candidate => candidate.id === entry.currentStageId);
      if (!stage || !this.isStageActive(entry)) continue;
      if (entry.stageEndTriggeredForId !== stage.id &&
          matchesQuestTriggerEvent(stage.endTriggerType, stage.endTriggerId, event)) {
        entry.stageEndTriggeredForId = stage.id;
        matchedObjective = true;
        this.advanceIfComplete(definition, entry);
        this.notify(definition.id);
        if (entry.currentStageId !== stage.id) continue;
      }
      for (const objective of stage.objectives) {
        const progress = entry.objectives[objective.id];
        if (!progress) continue;
        if (!progress.failed && progress.failureDueAtEpochMs == null &&
            matchesObjectiveFailureEvent(objective, event)) {
          // 先存下到期時間再倒數：延遲中讀檔會接著倒數，不會漏掉失敗。
          progress.failureDueAtEpochMs = this.now() + this.delayMilliseconds(objective.failureDelaySeconds);
          matchedObjective = true;
          this.notify(definition.id);
          this.scheduleObjectiveFailure(definition, entry, stage, objective);
        }
        const dialogueMode = objective.activationMode === "dialogueStarted" ||
          objective.activationMode === "dialogueCompleted";
        if (dialogueMode && !this.isObjectiveUnlocked(progress) &&
            this.matchesObjectiveActivationEvent(objective, event)) {
          if (progress.dialogueActivationDue == null) {
            progress.dialogueActivationDue = this.now() + this.delayMilliseconds(objective.startDelaySeconds);
            progress.dialogueActivationKey = this.objectiveActivationDefinitionKey(objective);
            this.scheduleDialogueActivation(definition, entry, stage, objective);
            this.notify(definition.id);
          }
          continue;
        }
        const legacyDialogueMatch = !dialogueMode && event.type === "dialogueCompleted" &&
          objective.unlockDialogueId === event.targetId;
        if (!this.isObjectiveUnlocked(progress) &&
            (!dialogueMode && this.matchesObjectiveActivationEvent(objective, event) ||
             legacyDialogueMatch)) {
          progress.unlocked = true;
          progress.state = "active";
          progress.activationDefinitionKey = this.objectiveActivationDefinitionKey(objective);
          progress.activatedByEventId = event.targetId;
          progress.startPresentationAvailableAtEpochMs = Math.max(this.now(), progress.availableAtEpochMs ?? 0) +
            this.delayMilliseconds(objective.startPresentationDelaySeconds);
          this.scheduleObjectivePresentationRefresh(definition.id, entry, objective.id);
          matchedObjective = true;
          this.host.onObjectiveActivated?.(
            definition.id,
            objective.id,
            stage.id,
            structuredClone(entry),
            structuredClone(objective),
          );
          this.refreshCurrentInventoryObjective(definition, entry, objective);
          this.notify(definition.id);
          this.handleEvent({
            type: "objectiveActivated",
            targetId: objective.id,
            questId: definition.id,
            objectiveId: objective.id,
          });
        }
        if (entry.state !== "active" || entry.currentStageId !== stage.id) continue;
        if (!this.isObjectiveActive(entry, progress)) continue;
        if (objective.type === "sceneTransferCompleted" && progress.completed) continue;
        if (objective.type === "compoundCollectItem") {
          if (event.type !== "itemCollected") continue;
          const requirement = normalizeItemRequirements(objective).find(
            (candidate) => candidate.itemId === event.targetId,
          );
          if (!requirement) continue;
          matchedObjective = true;
          this.addCompoundItemProgress(
            definition,
            entry,
            objective,
            event.targetId,
            event.amount ?? 1,
          );
          continue;
        }
        if ((objective.type === "interactionStarted" || objective.type === "interactionSucceeded") &&
            normalizeObjectiveTargetIds(objective).length > 0) {
          const expectedEvent = objective.type === "interactionStarted"
            ? "interactionStarted"
            : "interactionSucceeded";
          if (event.type !== expectedEvent ||
              !normalizeObjectiveTargetIds(objective).includes(event.targetId)) continue;
          matchedObjective = true;
          this.addDistinctInteractionProgress(definition, entry, objective, event.targetId);
          continue;
        }
        const update = evaluateQuestObjective(objective, event);
        if (update === null) continue;
        matchedObjective = true;
        if (update.mode === "add") this.addObjectiveProgress(definition.id, objective.id, update.amount);
        else if (update.mode === "set") this.setObjectiveProgress(definition.id, objective.id, update.amount);
        else this.completeObjective(definition.id, objective.id);
      }
    }
    if (event.eventId && matchedObjective) {
      this.saveData.processedEventIds = [
        ...(this.saveData.processedEventIds ?? []),
        event.eventId,
      ].slice(-500);
    }
  }

  private addDistinctInteractionProgress(
    definition: QuestDefinition,
    entry: QuestRuntimeEntry,
    objective: QuestObjectiveDefinition,
    interactionId: string,
  ) {
    const progress = entry.objectives[objective.id];
    if (!progress || progress.completed) return;
    const targetIds = normalizeObjectiveTargetIds(objective);
    if (!targetIds.includes(interactionId)) return;
    const matched = new Set(
      (progress.matchedTargetIds ?? []).filter(id => targetIds.includes(id)),
    );
    if (matched.has(interactionId)) return;
    const previousAmount = progress.currentAmount;
    matched.add(interactionId);
    progress.matchedTargetIds = [...matched];
    progress.currentAmount = matched.size;
    this.notifyObjectiveProgressed(definition, entry, objective, previousAmount);
    if (progress.currentAmount >= getQuestObjectiveRequiredAmount(objective)) {
      this.recordObjectiveCompletion(definition, entry, objective);
      return;
    }
    this.notify(definition.id);
  }

  private addCompoundItemProgress(
    definition: QuestDefinition,
    entry: QuestRuntimeEntry,
    objective: QuestObjectiveDefinition,
    itemId: string,
    amount: number,
  ) {
    const progress = entry.objectives[objective.id];
    if (!progress || progress.completed) return;
    const requirements = normalizeItemRequirements(objective);
    const requirement = requirements.find((candidate) => candidate.itemId === itemId);
    if (!requirement) return;
    const previousAmount = progress.currentAmount;
    progress.itemAmounts ??= {};
    progress.itemAmounts[itemId] = Math.min(
      requirement.requiredAmount,
      Math.max(0, (progress.itemAmounts[itemId] ?? 0) + Math.max(0, amount)),
    );
    const result = getCompoundItemProgress(objective, progress.itemAmounts);
    progress.currentAmount = result.currentAmount;
    this.notifyObjectiveProgressed(definition, entry, objective, previousAmount);
    if (result.completed) {
      progress.completed = true;
      this.recordObjectiveCompletion(definition, entry, objective);
      return;
    }
    this.advanceIfComplete(definition, entry);
    this.notify(definition.id);
  }

  private recordObjectiveCompletion(
    definition: QuestDefinition,
    entry: QuestRuntimeEntry,
    objective: QuestObjectiveDefinition,
  ) {
    const progress = entry.objectives[objective.id];
    if (!progress) return;
    progress.completed = true;
    progress.unlocked = true;
    progress.state = "completed";
    progress.completionPresented = false;
    progress.completionEventCompleted = !(objective.completionEventFlowId ?? "").trim();
    progress.completionAvailableAtEpochMs = this.now() +
      this.delayMilliseconds(objective.completionDelaySeconds);

    // 先保存「條件已完成」，延遲只影響核取演出與後續流程。
    this.notify(definition.id);
    this.advanceIfComplete(definition, entry);
    this.scheduleObjectiveCompletion(definition, entry, objective);
  }

  private scheduleObjectiveCompletion(
    definition: QuestDefinition,
    entry: QuestRuntimeEntry,
    objective: QuestObjectiveDefinition,
  ) {
    const due = entry.objectives[objective.id]?.completionAvailableAtEpochMs ?? 0;
    const stageId = entry.currentStageId;
    this.scheduleAt(due, () => {
      const current = this.saveData.quests[definition.id];
      const progress = current?.objectives[objective.id];
      // 重新開始任務後是新的實例，由新實例自己的排程依它的延遲演出
      if (current !== entry || !progress || !progress.completed || progress.completionPresented) return;
      if (current.state !== "active" && current.state !== "completed") return;
      // This is an Objective completion presentation, not a Stage completion
      // presentation. It must still run if another Objective already advanced
      // the Stage while this Objective's own delay was counting down.
      progress.completionPresented = true;
      this.requestTeleport(objective.completionTeleportPointId,
        objective.completionTeleportDelaySeconds, {
          questId: definition.id,
          stageId,
          objectiveId: objective.id,
          phase: "completion",
        });
      if ((objective.completionEventFlowId ?? "").trim()) {
        this.scheduleObjectiveCompletionEvent(definition, objective);
      }
      // Unlock lifecycle-dependent objectives before handing the completion
      // snapshot to presentation code. Otherwise a delayed completion Tween can
      // later restore the pre-unlock HUD (for example OBJ_05's old 2/2 view)
      // over the newly activated objective.
      this.handleEvent({
        type: "objectiveCompleted",
        targetId: objective.id,
        questId: definition.id,
        objectiveId: objective.id,
      });
      this.notifyObjectiveCompleted(definition, current, objective.id);
      this.advanceIfComplete(definition, current);
      this.notify(definition.id);
    });
  }

  private advanceIfComplete(definition: QuestDefinition, entry: QuestRuntimeEntry) {
    const stage = definition.stages.find(candidate => candidate.id === entry.currentStageId);
    if (!stage) return;
    // 提前結束條件成立時不看 OBJ（失敗或未完成的也一樣），只套用完成延遲。
    const endTriggered = entry.stageEndTriggeredForId === stage.id;
    if (stage.objectives.length === 0 && !endTriggered) return;
    const completionObjectives = stage.objectives.filter((objective) => {
      const progress = entry.objectives[objective.id];
      return this.isObjectiveUnlocked(progress) || objective.blocksStageCompletion !== false;
    });
    if (completionObjectives.length === 0 && !endTriggered) return;
    const states = completionObjectives.map(
      objective => entry.objectives[objective.id]?.completed === true,
    );
    const completed = endTriggered ||
      (stage.completionMode === "any" ? states.some(Boolean) : states.every(Boolean));
    if (!completed) return;
    const next = definition.stages.find(candidate => candidate.id === stage.nextStageId)
      ?? definition.stages[definition.stages.indexOf(stage) + 1];

    entry.stageCompletionAvailableAtEpochMs ??= this.now() +
      this.delayMilliseconds(stage.completionDelaySeconds);

    // 最終階段達標時，Quest 與完成旗標立即寫入；完成 UI 仍依延遲播放。
    if (!next && entry.state !== "completed") {
      this.recordQuestCompletion(definition, entry);
    }

    const presentationStates = completionObjectives.map((objective) => {
      const progress = entry.objectives[objective.id];
      return progress?.completed === true &&
        progress.completionPresented !== false &&
        progress.completionEventCompleted !== false;
    });
    const completionPresented = endTriggered || (stage.completionMode === "any"
      ? presentationStates.some(Boolean)
      : presentationStates.every(Boolean));
    if (!completionPresented) return;

    const remainingDelay = (entry.stageCompletionAvailableAtEpochMs ?? 0) - this.now();
    if (remainingDelay > 1) {
      if (this.pendingStageCompletionDelays.get(entry) !== stage.id) {
        this.pendingStageCompletionDelays.set(entry, stage.id);
        this.scheduleAt(entry.stageCompletionAvailableAtEpochMs ?? 0, () => {
          if (this.pendingStageCompletionDelays.get(entry) === stage.id) {
            this.pendingStageCompletionDelays.delete(entry);
          }
          if (this.saveData.quests[definition.id] !== entry || entry.currentStageId !== stage.id) return;
          if (entry.state !== "active" && entry.state !== "completed") return;
          this.advanceIfComplete(definition, entry);
        });
      }
      return;
    }

    if (entry.stageCompletionEventExecutedForId !== stage.id) {
      entry.stageCompletionEventExecutedForId = stage.id;
      this.requestTeleport(stage.completionTeleportPointId,
        stage.completionTeleportDelaySeconds, {
          questId: definition.id,
          stageId: stage.id,
          phase: "completion",
        });
      if (stage.completionEventFlowId) this.host.runEventFlow?.(stage.completionEventFlowId);
    }
    if (!next) {
      this.presentQuestCompletion(definition, entry);
      return;
    }
    // Visual presentation must never hold the real quest state at the old Stage.
    // Once all completion conditions and configured real delays are satisfied,
    // advance immediately so stage-gated interactions cannot be triggered again.
    try {
      this.host.onStageTransitionStarted?.(
        definition.id,
        stage.id,
        next.id,
        structuredClone(entry),
      );
    } catch {
      // UI callbacks are optional presentation; a failure must not block progression.
    }
    entry.currentStageId = next.id;
    this.configureStageActivation(definition, entry);
    this.notify(definition.id);
  }

  private notifyObjectiveCompleted(
    definition: QuestDefinition,
    entry: QuestRuntimeEntry,
    objectiveId: string,
  ) {
    const objective = this.findObjective(definition, objectiveId);
    const stageId = definition.stages.find(stage => stage.objectives.some(candidate => candidate.id === objectiveId))?.id
      ?? entry.currentStageId;
    this.host.onObjectiveCompleted?.(
      definition.id,
      objectiveId,
      stageId,
      { ...structuredClone(entry), currentStageId: stageId, stageAvailableAtEpochMs: 0 },
      structuredClone(objective),
    );
  }

  private refreshAvailability() {
    for (const definition of this.definitions.values()) {
      const entry = this.requireEntry(definition.id);
      if (entry.state !== "locked") continue;
      if (definition.prerequisiteQuestIds.every(id => this.saveData.quests[id]?.state === "completed"))
        entry.state = "available";
    }
  }

  private reconcileObjectiveLifecycleActivations(
    definition: QuestDefinition,
    entry: QuestRuntimeEntry,
  ) {
    if (entry.state !== "active") return;
    const stage = definition.stages.find(candidate => candidate.id === entry.currentStageId);
    if (!stage) return;
    let changed: boolean;
    do {
      changed = false;
      for (const objective of stage.objectives) {
        if (objective.activationMode !== "objectiveActivated" &&
            objective.activationMode !== "objectiveCompleted") continue;
        const progress = entry.objectives[objective.id];
        if (!progress || progress.completed || this.isObjectiveUnlocked(progress)) continue;
        const sourceId = this.objectiveActivationEventId(objective);
        const sourceProgress = entry.objectives[sourceId];
        if (!sourceProgress) continue;
        const sourceReached = objective.activationMode === "objectiveActivated"
          ? this.isObjectiveUnlocked(sourceProgress)
          : sourceProgress.completed && sourceProgress.completionPresented !== false;
        if (!sourceReached) continue;
        progress.unlocked = true;
        progress.state = "active";
        progress.activationDefinitionKey = this.objectiveActivationDefinitionKey(objective);
        progress.activatedByEventId = sourceId;
        changed = true;
      }
    } while (changed);
  }

  private ensureEntry(definition: QuestDefinition) {
    this.saveData.quests[definition.id] ??= this.createEntry(definition);
    const entry = this.saveData.quests[definition.id];
    for (const stage of definition.stages) {
      for (const objective of stage.objectives) {
        entry.objectives[objective.id] ??= this.createObjectiveEntry(objective);
        const progress = entry.objectives[objective.id];
        const activationDefinitionKey = this.objectiveActivationDefinitionKey(objective);
        const previousActivationDefinitionKey = progress.activationDefinitionKey;
        if (progress.dialogueActivationKey !== activationDefinitionKey) {
          progress.dialogueActivationDue = undefined;
          progress.dialogueActivationKey = undefined;
        }
        const eventActivated = this.isConditionallyActivatedObjective(objective);
        const activationEventId = this.objectiveActivationEventId(objective);
        const hasObjectiveProgress = progress.completed || progress.failed === true || progress.currentAmount > 0;
        const hasConfirmedActivation =
          progress.activatedByEventId === activationEventId ||
          (objective.activationMode === "event" &&
            this.hasProcessedActivationEvent(activationEventId));

        if (!eventActivated) {
          // Changing an objective back to immediate activation must not leave an old event lock behind.
          progress.unlocked = true;
          progress.activatedByEventId = undefined;
        } else if (!hasObjectiveProgress && (
          (previousActivationDefinitionKey != null &&
            previousActivationDefinitionKey !== activationDefinitionKey) ||
          (previousActivationDefinitionKey == null &&
            progress.unlocked === true &&
            !hasConfirmedActivation)
        )) {
          // An objective edited from immediate to event activation may still be marked active in
          // an existing browser save. Re-lock only untouched objectives unless the activating event
          // is known to have run, so genuine unlocked/completed progress remains intact.
          progress.unlocked = false;
          progress.activatedByEventId = undefined;
        } else if (progress.unlocked === undefined) {
          progress.unlocked = hasObjectiveProgress || hasConfirmedActivation;
        }
        progress.activationDefinitionKey = activationDefinitionKey;
        progress.state = progress.completed
          ? "completed"
          : progress.failed === true
            ? "failed"
            : progress.unlocked === false
            ? "locked"
            : "active";
        if (objective.type === "compoundCollectItem") {
          progress.itemAmounts ??= {};
          if (!progress.completed) {
            progress.currentAmount = getCompoundItemProgress(objective, progress.itemAmounts).currentAmount;
          }
        }
        const targetIds = normalizeObjectiveTargetIds(objective);
        if ((objective.type === "interactionStarted" || objective.type === "interactionSucceeded") &&
            targetIds.length > 0) {
          const matched = [...new Set(progress.matchedTargetIds ?? [])]
            .filter(id => targetIds.includes(id));
          progress.matchedTargetIds = matched;
          if (!progress.completed) progress.currentAmount = matched.length;
        } else {
          progress.matchedTargetIds = undefined;
        }
      }
    }
  }

  private now(): number {
    return this.host.now?.() ?? Date.now();
  }

  private delayMilliseconds(seconds?: number): number {
    return Number.isFinite(seconds) ? Math.max(0, Number(seconds) * 1000) : 0;
  }

  private requestTeleport(
    pointId: string | undefined,
    delaySeconds: number | undefined,
    source: {
      questId: string;
      stageId?: string;
      objectiveId?: string;
      phase: "start" | "completion";
    },
  ) {
    const normalizedPointId = (pointId ?? "").trim();
    if (!normalizedPointId) return;
    this.host.requestTeleport?.(
      normalizedPointId,
      this.delayMilliseconds(delaySeconds),
      source,
    );
  }

  private getCompletionTrigger(definition: QuestDefinition): {
    type: "dialogue" | "eventFlow";
    id: string;
  } | null {
    const type = definition.completionTriggerType ?? "none";
    const id = (definition.completionTriggerId ?? "").trim();
    if ((type === "dialogue" || type === "eventFlow") && id) return { type, id };

    // Read old quest files without replaying two separate completion mechanisms.
    const legacyEventFlowId = (definition.completionEventFlowId ?? "").trim();
    return legacyEventFlowId ? { type: "eventFlow", id: legacyEventFlowId } : null;
  }

  private scheduleObjectiveCompletionEvent(
    definition: QuestDefinition,
    objective: QuestObjectiveDefinition,
  ) {
    const eventFlowId = (objective.completionEventFlowId ?? "").trim();
    const progress = this.saveData.quests[definition.id]?.objectives[objective.id];
    if (!eventFlowId || !progress || progress.completionEventCompleted !== false) return;
    if (this.pendingObjectiveCompletionEvents.has(progress)) return;
    const runner = this.host.runEventFlow;
    if (!runner) return;

    this.pendingObjectiveCompletionEvents.add(progress);
    void Promise.resolve(runner(eventFlowId))
      .then((completed) => {
        this.pendingObjectiveCompletionEvents.delete(progress);
        if (completed === false) return;
        // 重新開始任務後，舊實例的事件流程播完不算新 OBJ 的完成事件
        const latestEntry = this.saveData.quests[definition.id];
        if (latestEntry?.objectives[objective.id] !== progress || !progress.completed) return;
        progress.completionEventCompleted = true;
        this.advanceIfComplete(definition, latestEntry);
        this.notify(definition.id);
      })
      .catch(() => {
        // Keep the incomplete flag. Restoring this save will safely retry the event.
        this.pendingObjectiveCompletionEvents.delete(progress);
      });
  }

  private scheduleObjectiveFailure(
    definition: QuestDefinition,
    entry: QuestRuntimeEntry,
    stage: QuestStageDefinition,
    objective: QuestObjectiveDefinition,
  ) {
    const progress = entry.objectives[objective.id];
    const due = progress?.failureDueAtEpochMs;
    if (due == null) return;
    this.scheduleAt(due, () => {
      if (this.saveData.quests[definition.id] !== entry || entry.state !== "active" ||
          entry.currentStageId !== stage.id || progress.failed ||
          progress.failureDueAtEpochMs !== due) return;
      this.failObjective(definition.id, objective.id);
    });
  }

  private scheduleObjectiveFailedTrigger(
    definition: QuestDefinition,
    objective: QuestObjectiveDefinition,
  ) {
    const trigger = getObjectiveFailedTrigger(objective);
    const progress = this.saveData.quests[definition.id]?.objectives[objective.id];
    if (!trigger || !progress?.failed || progress.failedTriggerCompleted !== false) return;
    if (this.pendingObjectiveFailedTriggers.has(progress)) return;

    this.pendingObjectiveFailedTriggers.add(progress);
    this.scheduleAt(progress.failedTriggerAvailableAtEpochMs ?? this.now(), () => {
      const runner = this.host.runCompletionTrigger ?? (
        trigger.type === "eventFlow" && this.host.runEventFlow
          ? (_type: "dialogue" | "eventFlow", triggerId: string) => this.host.runEventFlow?.(triggerId)
          : undefined
      );
      const isCurrent = () => this.saveData.quests[definition.id]?.objectives[objective.id] === progress &&
        progress.failed === true && progress.failedTriggerCompleted === false;
      if (!runner || !isCurrent()) {
        this.pendingObjectiveFailedTriggers.delete(progress);
        return;
      }
      // 對話播放中時 DialogueManager 會排隊，等目前的對話播完再播。
      void Promise.resolve(runner(trigger.type, trigger.id, definition.id))
        .then((completed) => {
          this.pendingObjectiveFailedTriggers.delete(progress);
          if (completed === false || !isCurrent()) return;
          progress.failedTriggerCompleted = true;
          this.notify(definition.id);
        })
        .catch(() => {
          // Keep the incomplete flag in the save. A later reload can safely retry it.
          this.pendingObjectiveFailedTriggers.delete(progress);
        });
    });
  }

  private restoreObjectiveFailureScheduling(
    definition: QuestDefinition,
    entry: QuestRuntimeEntry,
    legacySave: boolean,
  ) {
    for (const stage of definition.stages) {
      for (const objective of stage.objectives) {
        const progress = entry.objectives[objective.id];
        if (!progress) continue;
        if (!progress.failed) {
          if (entry.state === "active" && entry.currentStageId === stage.id) {
            // 舊版存檔沒有失敗倒數：觸發對話若已播完（例如 section-16 播完、OBJ 還沒失敗時存檔），
            // 讀檔就立即失敗，與舊版讀檔補上失敗的行為相同。新版存檔只看倒數，不靠對話紀錄補算。
            if (legacySave && progress.failureDueAtEpochMs == null &&
                (objective.failureTriggerType ?? "none") === "dialogueCompleted" &&
                this.hasDialogueCompleted((objective.failureTriggerId ?? "").trim())) {
              progress.failureDueAtEpochMs = this.now();
            }
            this.scheduleObjectiveFailure(definition, entry, stage, objective);
          }
          continue;
        }
        const trigger = getObjectiveFailedTrigger(objective);
        if (!trigger) continue;
        if (progress.failedTriggerCompleted == null) {
          // Saves failed before this setting existed: replay only a dialogue
          // that has never finished; never replay an unknown event flow.
          const pending = trigger.type === "dialogue" && !this.hasDialogueCompleted(trigger.id);
          progress.failedTriggerCompleted = !pending;
          if (pending) {
            progress.failedTriggerAvailableAtEpochMs = this.now() +
              this.delayMilliseconds(objective.failedTriggerDelaySeconds);
          }
        }
        this.scheduleObjectiveFailedTrigger(definition, objective);
      }
    }
  }

  private hasAvailableAfterDialogueQuest(dialogueId: string): boolean {
    const normalizedId = dialogueId.trim().toLocaleLowerCase();
    if (!normalizedId) return false;
    for (const definition of this.definitions.values()) {
      if (definition.grantMethod !== "afterDialogue") continue;
      if ((definition.grantSourceId ?? "").trim().toLocaleLowerCase() !== normalizedId) continue;
      if (this.saveData.quests[definition.id]?.state === "available") return true;
    }
    return false;
  }

  private scheduleQuestCompletionTrigger(
    definition: QuestDefinition,
    entry: QuestRuntimeEntry,
  ) {
    const trigger = this.getCompletionTrigger(definition);
    if (!trigger || entry.state !== "completed" || entry.completionTriggerCompleted !== false) return;
    if (this.pendingCompletionTriggers.has(entry)) return;

    this.pendingCompletionTriggers.add(entry);
    const due = entry.completionTriggerAvailableAtEpochMs ?? this.now();
    const isCurrent = () => this.saveData.quests[definition.id] === entry && entry.state === "completed";
    this.scheduleAt(due, () => {
      if (!isCurrent() || entry.completionTriggerCompleted !== false) {
        this.pendingCompletionTriggers.delete(entry);
        return;
      }

      const runner = this.host.runCompletionTrigger ?? (
        trigger.type === "eventFlow" && this.host.runEventFlow
          ? (_type: "dialogue" | "eventFlow", triggerId: string) => this.host.runEventFlow?.(triggerId)
          : undefined
      );
      if (!runner) {
        this.pendingCompletionTriggers.delete(entry);
        return;
      }

      void Promise.resolve(runner(trigger.type, trigger.id, definition.id))
        .then((completed) => {
          this.pendingCompletionTriggers.delete(entry);
          if (completed === false || !isCurrent()) return;
          entry.completionTriggerCompleted = true;
          this.notify(definition.id);
        })
        .catch(() => {
          // Keep the incomplete flag in the save. A later reload can safely retry it.
          this.pendingCompletionTriggers.delete(entry);
        });
    });
  }

  private armQuestCompletionTrigger(
    definition: QuestDefinition,
    entry: QuestRuntimeEntry,
  ) {
    if (entry.completionTriggerCompleted !== false) return;
    entry.completionTriggerAvailableAtEpochMs ??= this.now() +
      this.delayMilliseconds(definition.completionTriggerDelaySeconds);
    this.notify(definition.id);
    this.scheduleQuestCompletionTrigger(definition, entry);
  }

  private isStageActive(entry: QuestRuntimeEntry): boolean {
    return (entry.stageAvailableAtEpochMs ?? 0) <= this.now();
  }

  private isObjectiveActive(
    entry: QuestRuntimeEntry,
    progress: QuestObjectiveRuntime,
  ): boolean {
    return progress.failed !== true &&
      this.isObjectiveUnlocked(progress) &&
      this.isStageActive(entry) &&
      (progress.availableAtEpochMs ?? 0) <= this.now();
  }

  private isObjectiveUnlocked(progress?: QuestObjectiveRuntime): boolean {
    return progress?.state === "completed" ||
      progress?.state === "active" ||
      progress?.state === "failed" ||
      (progress?.state == null && progress?.unlocked !== false);
  }

  private isConditionallyActivatedObjective(objective: QuestObjectiveDefinition): boolean {
    return (objective.activationMode != null && objective.activationMode !== "immediate") ||
      this.objectiveActivationEventId(objective).length > 0;
  }

  private objectiveActivationEventId(objective: QuestObjectiveDefinition): string {
    return (objective.activationEventId ?? objective.unlockDialogueId ?? "").trim();
  }

  private objectiveActivationDefinitionKey(objective: QuestObjectiveDefinition): string {
    if (!this.isConditionallyActivatedObjective(objective)) return "immediate";
    const mode = objective.activationMode && objective.activationMode !== "immediate"
      ? objective.activationMode
      : "event";
    return `${mode}:${this.objectiveActivationEventId(objective)}`;
  }

  private matchesObjectiveActivationEvent(
    objective: QuestObjectiveDefinition,
    event: QuestGameEvent,
  ): boolean {
    const activationEventId = this.objectiveActivationEventId(objective);
    if (!activationEventId || activationEventId !== event.targetId) return false;
    if (objective.activationMode === "objectiveActivated") {
      return event.type === "objectiveActivated";
    }
    if (objective.activationMode === "objectiveCompleted") {
      return event.type === "objectiveCompleted";
    }
    if (objective.activationMode === "immediate") return false;
    if (objective.activationMode === "dialogueStarted" || objective.activationMode === "dialogueCompleted") {
      return event.type === objective.activationMode;
    }
    return event.type !== "objectiveActivated" && event.type !== "objectiveCompleted" &&
      event.type !== "dialogueStarted";
  }

  private hasProcessedActivationEvent(activationEventId: string): boolean {
    if (!activationEventId) return false;
    return (this.saveData.processedEventIds ?? []).some((eventId) =>
      eventId === activationEventId ||
      eventId.includes(`:${activationEventId}:`) ||
      eventId.endsWith(`:${activationEventId}`)
    );
  }

  private scheduleDialogueActivation(
    definition: QuestDefinition, entry: QuestRuntimeEntry,
    stage: QuestStageDefinition, objective: QuestObjectiveDefinition,
  ) {
    const progress = entry.objectives[objective.id];
    const due = progress?.dialogueActivationDue;
    if (due == null) return;
    this.scheduleAt(due, () => {
      if (this.saveData.quests[definition.id] !== entry || entry.state !== "active" ||
          entry.currentStageId !== stage.id || progress.dialogueActivationDue !== due ||
          progress.dialogueActivationKey !== this.objectiveActivationDefinitionKey(objective) ||
          this.isObjectiveUnlocked(progress)) return;
      progress.dialogueActivationDue = undefined;
      progress.availableAtEpochMs = due;
      if (!progress.startActionsPresented) {
        progress.startActionsPresented = true;
        this.requestTeleport(objective.startTeleportPointId, objective.startTeleportDelaySeconds,
          { questId: definition.id, stageId: stage.id, objectiveId: objective.id, phase: "start" });
      }
      this.activateObjective(objective.id, this.objectiveActivationEventId(objective));
    });
  }

  private scheduleObjectivePresentationRefresh(questId: string, entry: QuestRuntimeEntry, objectiveId: string) {
    const due = entry.objectives[objectiveId]?.startPresentationAvailableAtEpochMs;
    if (due == null || due <= this.now()) return;
    const stageId = entry.currentStageId;
    this.scheduleAt(due, () => {
      const current = this.saveData.quests[questId];
      if (current !== entry || current.state !== "active" || current.currentStageId !== stageId ||
          current.objectives[objectiveId]?.startPresentationAvailableAtEpochMs !== due) return;
      this.notify(questId);
    });
  }

  private scheduleAfter(delayMilliseconds: number, callback: () => void) {
    const generation = this.schedulingGeneration;
    const run = () => {
      if (generation === this.schedulingGeneration) callback();
    };
    if (delayMilliseconds <= 0) {
      run();
      return;
    }
    if (this.host.scheduleQuestStart) {
      this.host.scheduleQuestStart(delayMilliseconds, run);
    } else {
      globalThis.setTimeout(run, delayMilliseconds);
    }
  }

  private scheduleAt(epochMilliseconds: number, callback: () => void) {
    const runWhenDue = () => {
      const remaining = epochMilliseconds - this.now();
      if (remaining > 1) {
        this.scheduleAfter(remaining, runWhenDue);
        return;
      }
      callback();
    };
    runWhenDue();
  }

  private configureStageActivation(
    definition: QuestDefinition,
    entry: QuestRuntimeEntry,
  ) {
    const stage = definition.stages.find(candidate => candidate.id === entry.currentStageId);
    if (!stage) return;
    const now = this.now();
    entry.stageAvailableAtEpochMs = now + this.delayMilliseconds(stage.startDelaySeconds);
    entry.stageStartEventExecutedForId = undefined;
    entry.stageCompletionAvailableAtEpochMs = undefined;
    entry.stageCompletionEventExecutedForId = undefined;
    for (const objective of stage.objectives) {
      const progress = entry.objectives[objective.id];
      if (!progress) continue;
      progress.availableAtEpochMs = entry.stageAvailableAtEpochMs +
        this.delayMilliseconds(objective.startDelaySeconds);
      progress.startPresentationAvailableAtEpochMs = progress.availableAtEpochMs +
        this.delayMilliseconds(objective.startPresentationDelaySeconds);
      progress.startActionsPresented = false;
    }
    this.scheduleStageActivation(definition, entry, stage);
  }

  private restoreStageActivation(
    definition: QuestDefinition,
    entry: QuestRuntimeEntry,
  ) {
    const stage = definition.stages.find(candidate => candidate.id === entry.currentStageId);
    if (!stage) return;

    // 舊版存檔沒有啟動時間；視為已啟動，避免更新後把既有進度重新延遲。
    if (entry.stageAvailableAtEpochMs == null) {
      entry.stageAvailableAtEpochMs = 0;
      entry.stageStartEventExecutedForId = stage.id;
      for (const objective of stage.objectives) {
        const progress = entry.objectives[objective.id];
        if (progress) {
          if (progress.availableAtEpochMs == null) progress.availableAtEpochMs = 0;
          progress.startActionsPresented = true;
        }
      }
      return;
    }

    for (const objective of stage.objectives) {
      const progress = entry.objectives[objective.id];
      if (progress && progress.availableAtEpochMs == null) {
        progress.availableAtEpochMs = entry.stageAvailableAtEpochMs;
      }
      if (progress && progress.startActionsPresented == null) {
        progress.startActionsPresented = (progress.availableAtEpochMs ?? 0) <= this.now();
      }
    }
    this.scheduleStageActivation(definition, entry, stage);
  }

  private restoreCompletionScheduling(
    definition: QuestDefinition,
    entry: QuestRuntimeEntry,
  ) {
    for (const stage of definition.stages) {
      for (const objective of stage.objectives) {
        const progress = entry.objectives[objective.id];
        if (!progress?.completed) continue;
        const completionEventId = (objective.completionEventFlowId ?? "").trim();
        if (!completionEventId) {
          progress.completionEventCompleted = true;
        } else if (progress.completionEventCompleted == null) {
          // Old saves did not distinguish "dialogue opened" from "dialogue really
          // finished". Replay only when a matching after-dialogue quest is still
          // waiting, which repairs the broken handoff without replaying every old event.
          progress.completionEventCompleted =
            !this.hasAvailableAfterDialogueQuest(completionEventId);
        }
        if (progress.completionAvailableAtEpochMs == null) {
          // 舊版存檔的完成項目已經播過，不重新播放完成演出。
          progress.completionPresented = true;
          if (progress.completionEventCompleted === false) {
            this.scheduleObjectiveCompletionEvent(definition, objective);
          }
          continue;
        }
        if (progress.completionPresented !== true) {
          this.scheduleObjectiveCompletion(definition, entry, objective);
        } else if (progress.completionEventCompleted === false) {
          this.scheduleObjectiveCompletionEvent(definition, objective);
        }
      }
    }

    if (entry.state === "completed") {
      if (entry.completionTriggerCompleted == null) {
        // Existing saves predate completion triggers; never replay old completed quests after updating.
        entry.completionTriggerCompleted = true;
      } else if (entry.completionTriggerCompleted === false) {
        if (entry.completionTriggerAvailableAtEpochMs != null) {
          this.scheduleQuestCompletionTrigger(definition, entry);
        } else if (entry.questCompletionPresented === true) {
          // The COMPLETE presentation was interrupted by a reload. Resume from its end boundary.
          this.armQuestCompletionTrigger(definition, entry);
        }
      }
      if (entry.questCompletionPresented == null) {
        entry.questCompletionPresented = true;
        if (entry.completionTriggerCompleted === false) {
          this.armQuestCompletionTrigger(definition, entry);
        }
        return;
      }
    }

    const stage = definition.stages.find(candidate => candidate.id === entry.currentStageId);
    if (!stage) return;
    const completionObjectives = stage.objectives.filter((objective) => {
      const progress = entry.objectives[objective.id];
      return this.isObjectiveUnlocked(progress) || objective.blocksStageCompletion !== false;
    });
    const rawStates = completionObjectives.map(
      objective => entry.objectives[objective.id]?.completed === true,
    );
    const rawCompleted = entry.stageEndTriggeredForId === stage.id || (stage.completionMode === "any"
      ? rawStates.some(Boolean)
      : rawStates.length > 0 && rawStates.every(Boolean));
    if (!rawCompleted) return;

    if (entry.stageCompletionAvailableAtEpochMs == null) {
      // 舊版在切換演出期間關閉時，完成事件已執行過；只補完階段切換。
      entry.stageCompletionAvailableAtEpochMs = 0;
      entry.stageCompletionEventExecutedForId = stage.id;
    }
    if (entry.state === "active" || entry.questCompletionPresented === false) {
      this.advanceIfComplete(definition, entry);
    }
  }

  private scheduleStageActivation(
    definition: QuestDefinition,
    entry: QuestRuntimeEntry,
    stage: QuestStageDefinition,
  ) {
    const questId = definition.id;
    const stageId = stage.id;
    const stageDue = entry.stageAvailableAtEpochMs ?? 0;
    const questPresentationDue = entry.startPresentationAvailableAtEpochMs ?? 0;
    if (questPresentationDue > this.now()) this.scheduleAt(questPresentationDue, () => {
      if (this.saveData.quests[questId] === entry && entry.state === "active") this.notify(questId);
    });
    this.scheduleAt(stageDue, () => {
      const current = this.saveData.quests[questId];
      if (!current || current.state !== "active" || current.currentStageId !== stageId) return;
      if (current.stageStartEventExecutedForId !== stageId) {
        current.stageStartEventExecutedForId = stageId;
        this.requestTeleport(stage.startTeleportPointId, stage.startTeleportDelaySeconds, {
          questId,
          stageId,
          phase: "start",
        });
        if (stage.startEventFlowId) this.host.runEventFlow?.(stage.startEventFlowId);
      }
      if (!this.startingQuestIds.has(questId)) {
        this.refreshCurrentInventoryObjectives(definition, current);
      }
      this.notify(questId);
    });

    for (const objective of stage.objectives) {
      const due = entry.objectives[objective.id]?.availableAtEpochMs ?? stageDue;
      if (objective.activationMode === "dialogueStarted" || objective.activationMode === "dialogueCompleted") {
        this.scheduleDialogueActivation(definition, entry, stage, objective);
        this.scheduleObjectivePresentationRefresh(questId, entry, objective.id);
        continue;
      }
      this.scheduleObjectivePresentationRefresh(questId, entry, objective.id);
      this.scheduleAt(due, () => {
        const current = this.saveData.quests[questId];
        if (!current || current.state !== "active" || current.currentStageId !== stageId) return;
        const progress = current.objectives[objective.id];
        if (!progress || progress.startActionsPresented) return;
        progress.startActionsPresented = true;
        this.requestTeleport(objective.startTeleportPointId,
          objective.startTeleportDelaySeconds, {
            questId,
            stageId,
            objectiveId: objective.id,
            phase: "start",
          });
        if (!this.startingQuestIds.has(questId)) {
          this.refreshCurrentInventoryObjective(definition, current, objective);
        }
        this.notify(questId);
        if (this.isObjectiveUnlocked(progress) && !progress.completed &&
            !this.isConditionallyActivatedObjective(objective)) {
          this.handleEvent({
            type: "objectiveActivated",
            targetId: objective.id,
            questId,
            objectiveId: objective.id,
          });
        }
      });
    }
  }

  private refreshCurrentInventoryObjectives(
    definition: QuestDefinition,
    entry: QuestRuntimeEntry,
    notifyProgress = false,
  ) {
    if (!this.currentInventorySnapshot || entry.state !== "active") return;
    const stage = definition.stages.find(candidate => candidate.id === entry.currentStageId);
    if (!stage) return;
    for (const objective of stage.objectives) {
      this.refreshCurrentInventoryObjective(definition, entry, objective, notifyProgress);
      if (entry.state !== "active" || entry.currentStageId !== stage.id) return;
    }
  }

  private refreshCurrentInventoryObjective(
    definition: QuestDefinition,
    entry: QuestRuntimeEntry,
    objective: QuestObjectiveDefinition,
    notifyProgress = false,
  ) {
    if (!this.currentInventorySnapshot || objective.type !== "haveItem") return;
    const targetId = (objective.targetId ?? "").trim();
    if (!targetId) return;
    const progress = entry.objectives[objective.id];
    if (!progress || progress.completed || !this.isObjectiveActive(entry, progress)) return;
    const amount = Math.max(
      0,
      Math.floor(Number(this.currentInventorySnapshot[targetId]) || 0),
    );
    if (progress.currentAmount === amount && amount < objective.requiredAmount) return;
    if (notifyProgress) {
      this.setObjectiveProgress(definition.id, objective.id, amount);
      return;
    }
    const previousAmount = progress.currentAmount;
    progress.currentAmount = Math.max(0, amount);
    if (!progress.completed && progress.currentAmount >= objective.requiredAmount) {
      progress.completed = true;
      this.recordObjectiveCompletion(definition, entry, objective);
    } else if (progress.currentAmount !== previousAmount) {
      this.notify(definition.id);
    }
  }

  private notifyObjectiveProgressed(
    definition: QuestDefinition,
    entry: QuestRuntimeEntry,
    objective: QuestObjectiveDefinition,
    previousAmount: number,
  ) {
    const currentAmount = entry.objectives[objective.id]?.currentAmount ?? previousAmount;
    if (
      !objective.showProgress ||
      getQuestObjectiveRequiredAmount(objective) <= 1 ||
      currentAmount <= previousAmount
    ) return;
    this.host.onObjectiveProgressed?.(
      definition.id,
      objective.id,
      entry.currentStageId,
      structuredClone(entry),
      structuredClone(objective),
      previousAmount,
      currentAmount,
    );
  }

  private createEntry(definition: QuestDefinition): QuestRuntimeEntry {
    const objectives: Record<string, QuestObjectiveRuntime> = {};
    for (const stage of definition.stages)
      for (const objective of stage.objectives)
        objectives[objective.id] = this.createObjectiveEntry(objective);
    return {
      state: definition.prerequisiteQuestIds.length === 0 ? "available" : "locked",
      currentStageId: definition.stages[0]?.id ?? "",
      objectives,
      tracked: false,
      startedAtDay: null,
      startedAtTime: null,
      rewardClaimed: false,
    };
  }

  private createObjectiveEntry(objective: QuestObjectiveDefinition): QuestObjectiveRuntime {
    return {
      currentAmount: 0,
      completed: false,
      state: this.isConditionallyActivatedObjective(objective) ? "locked" : "active",
      unlocked: !this.isConditionallyActivatedObjective(objective),
      activationDefinitionKey: this.objectiveActivationDefinitionKey(objective),
      ...(objective.type === "compoundCollectItem" ? { itemAmounts: {} } : {}),
      ...(normalizeObjectiveTargetIds(objective).length > 0 ? { matchedTargetIds: [] } : {}),
    };
  }

  private requireDefinition(questId: string): QuestDefinition {
    const definition = this.definitions.get(questId);
    if (!definition) throw new Error(`Unknown quest: ${questId}`);
    return definition;
  }

  private requireEntry(questId: string): QuestRuntimeEntry {
    const entry = this.saveData.quests[questId];
    if (!entry) throw new Error(`Missing quest runtime state: ${questId}`);
    return entry;
  }

  private findObjective(definition: QuestDefinition, objectiveId: string): QuestObjectiveDefinition {
    for (const stage of definition.stages) {
      const objective = stage.objectives.find(candidate => candidate.id === objectiveId);
      if (objective) return objective;
    }
    throw new Error(`Unknown objective: ${definition.id}/${objectiveId}`);
  }

  private scheduleObjectiveCompletionRules(questId: string, entry: QuestRuntimeEntry) {
    if (entry.state !== "active" || !this.host.runEventFlow) return;
    for (const rule of this.host.objectiveCompletionRules ?? []) {
      if (rule.questId !== questId || rule.objectiveIds.length === 0) continue;
      const ready = () => rule.objectiveIds.every((id) => {
        const progress = entry.objectives[id];
        return progress?.completed === true && progress.completionPresented !== false;
      });
      if (!ready()) continue;
      entry.objectiveCompletionRules ??= {};
      const state = entry.objectiveCompletionRules[rule.id] ??= {
        availableAtEpochMs: this.now() + this.delayMilliseconds(rule.delaySeconds),
        completed: false,
      };
      const key = `${questId}:${rule.id}`;
      if (state.completed || this.pendingObjectiveCompletionRules.has(key)) continue;
      this.pendingObjectiveCompletionRules.set(key, entry);
      this.scheduleAt(state.availableAtEpochMs, () => {
        // A restart/debug jump replaces the entry; its old timer must do nothing.
        if (this.saveData.quests[questId] !== entry || entry.state !== "active" || !ready()) {
          if (this.pendingObjectiveCompletionRules.get(key) === entry) {
            this.pendingObjectiveCompletionRules.delete(key);
          }
          return;
        }
        void Promise.resolve().then(() => {
          if (this.saveData.quests[questId] !== entry || entry.state !== "active") return false;
          return this.host.runEventFlow!(rule.eventFlowId);
        })
          .then((completed) => {
            if (this.saveData.quests[questId] !== entry || completed === false) return;
            state.completed = true;
            this.notify(questId);
          })
          .catch(() => {
            // A cancelled/failed dialogue remains retryable, without unlocking its OBJ.
          })
          .finally(() => {
            if (this.pendingObjectiveCompletionRules.get(key) === entry) {
              this.pendingObjectiveCompletionRules.delete(key);
            }
          });
      });
    }
  }

  private notify(questId: string) {
    const entry = this.requireEntry(questId);
    this.scheduleObjectiveCompletionRules(questId, entry);
    this.host.onStateChanged?.(questId, structuredClone(entry));
  }
}

function matchesObjectiveFailureEvent(
  objective: QuestObjectiveDefinition,
  event: QuestGameEvent,
): boolean {
  return matchesQuestTriggerEvent(objective.failureTriggerType, objective.failureTriggerId, event);
}

/** OBJ 失敗條件與 Stage 提前結束共用：對話模式只比對同類對話事件，事件模式與「事件啟用」相同。 */
function matchesQuestTriggerEvent(
  triggerType: "none" | "event" | "dialogueStarted" | "dialogueCompleted" | undefined,
  rawTriggerId: string | undefined,
  event: QuestGameEvent,
): boolean {
  const type = triggerType ?? "none";
  const triggerId = (rawTriggerId ?? "").trim();
  if (type === "none" || !triggerId || triggerId !== event.targetId) return false;
  if (type === "dialogueStarted" || type === "dialogueCompleted") return event.type === type;
  return event.type !== "objectiveActivated" && event.type !== "objectiveCompleted" &&
    event.type !== "dialogueStarted";
}

function getObjectiveFailedTrigger(objective: QuestObjectiveDefinition): {
  type: "dialogue" | "eventFlow";
  id: string;
} | null {
  const type = objective.failedTriggerType ?? "none";
  const id = (objective.failedTriggerId ?? "").trim();
  return (type === "dialogue" || type === "eventFlow") && id ? { type, id } : null;
}

function normalizeItemRequirements(
  objective: QuestObjectiveDefinition,
): QuestItemRequirement[] {
  if (!Array.isArray(objective.itemRequirements)) return [];
  const distinctRequirements = new Map<string, QuestItemRequirement>();
  for (const requirement of objective.itemRequirements) {
    const itemId = typeof requirement?.itemId === "string"
      ? requirement.itemId.trim()
      : "";
    const requiredAmount = Math.max(1, Math.floor(Number(requirement?.requiredAmount) || 1));
    if (!itemId) continue;
    // Defensive handling for hand-edited JSON: duplicate IDs never count as extra kinds.
    const existing = distinctRequirements.get(itemId);
    distinctRequirements.set(itemId, {
      itemId,
      requiredAmount: Math.max(existing?.requiredAmount ?? 0, requiredAmount),
    });
  }
  return [...distinctRequirements.values()];
}

/** Submission locations are alternatives; retain the legacy single-target fallback. */
export function matchesItemSubmissionTarget(
  objective: QuestObjectiveDefinition,
  interactionId: string,
): boolean {
  const id = interactionId.trim();
  if (!id) return false;
  const targets = normalizeObjectiveTargetIds(objective);
  return targets.length > 0
    ? targets.includes(id)
    : (objective.targetId ?? "").trim() === id;
}

export function normalizeObjectiveTargetIds(
  objective: QuestObjectiveDefinition,
): string[] {
  if (!Array.isArray(objective.targetIds)) return [];
  return [...new Set(objective.targetIds
    .map(targetId => typeof targetId === "string" ? targetId.trim() : "")
    .filter(Boolean))];
}

export function getQuestObjectiveRequiredAmount(objective: QuestObjectiveDefinition): number {
  if (objective.type === "compoundCollectItem" && objective.compoundMatchMode !== "anyN") {
    return Math.max(1, normalizeItemRequirements(objective).reduce(
      (total, requirement) => total + requirement.requiredAmount, 0,
    ));
  }
  return Math.max(1, Math.floor(Number(objective.requiredAmount) || 1));
}

export function getCompoundItemProgress(
  objective: QuestObjectiveDefinition,
  itemAmounts: Readonly<Record<string, number>>,
) {
  const requirements = normalizeItemRequirements(objective);
  const anyN = objective.compoundMatchMode === "anyN";
  const currentAmount = requirements.reduce((total, requirement) => {
    const amount = Math.max(0, itemAmounts[requirement.itemId] ?? 0);
    return total + (anyN
      ? Number(amount >= requirement.requiredAmount)
      : Math.min(requirement.requiredAmount, amount));
  }, 0);
  const requiredAmount = getQuestObjectiveRequiredAmount(objective);
  return {
    currentAmount,
    requiredAmount,
    completed: requirements.length > 0 && currentAmount >= requiredAmount,
  };
}

type ObjectiveUpdate =
  | { mode: "add"; amount: number }
  | { mode: "set"; amount: number }
  | { mode: "complete" };

export function evaluateQuestObjective(
  objective: QuestObjectiveDefinition,
  event: QuestGameEvent,
): ObjectiveUpdate | null {
  if (objective.type === "submitItemAtInteraction") {
    if (event.type !== "itemSubmitted" || !matchesItemSubmissionTarget(objective, event.targetId)) return null;
    const requirement = normalizeItemRequirements(objective)[0];
    if (!requirement || requirement.itemId !== event.itemId) return null;
    return { mode: "add", amount: event.amount ?? 1 };
  }
  // An unfinished target setting is not a wildcard. Compound collection uses
  // its own item requirements and is handled separately by handleEvent.
  const targetId = (objective.targetId ?? "").trim();
  if (!targetId || targetId !== event.targetId) return null;
  switch (objective.type) {
    case "collectItem":
      return event.type === "itemCollected" ? { mode: "add", amount: event.amount ?? 1 } : null;
    case "compoundCollectItem":
      return null;
    case "haveItem":
      return event.type === "inventoryChanged" ? { mode: "set", amount: event.amount ?? 0 } : null;
    case "interfaceOpened":
      return event.type === "interfaceOpened" ? { mode: "complete" } : null;
    case "itemUsed":
      return event.type === "itemUsed" ? { mode: "add", amount: event.amount ?? 1 } : null;
    case "interactionStarted":
      return event.type === "interactionStarted" ? { mode: "complete" } : null;
    case "interactionSucceeded":
      return event.type === "interactionSucceeded" ? { mode: "complete" } : null;
    case "enterArea":
      return event.type === "areaEntered" ? { mode: "complete" } : null;
    case "sceneTransferCompleted": {
      if (event.type !== "sceneTransferCompleted") return null;
      const sourceSceneId = (objective.sourceSceneId ?? "").trim();
      const sourceConnectionId = (objective.sourceConnectionId ?? "").trim();
      // Exit IDs are scoped to their scene, never global wildcard IDs.
      if (sourceConnectionId && !sourceSceneId) return null;
      if (sourceSceneId && sourceSceneId !== event.sourceSceneId) return null;
      if (sourceConnectionId && sourceConnectionId !== event.sourceConnectionId) return null;
      return { mode: "add", amount: 1 };
    }
    case "puzzleCompleted":
      return event.type === "puzzleCompleted" ? { mode: "complete" } : null;
    case "dialogueCompleted":
      return event.type === "dialogueCompleted" ? { mode: "complete" } : null;
    case "objectStateReached":
      return event.type === "objectStateChanged" && String(event.result ?? "") === (objective.targetState ?? "")
        ? { mode: "complete" }
        : null;
    case "dayOrTimeReached":
      return (event.type === "dayChanged" || event.type === "timeChanged") &&
        Number(event.result ?? event.amount ?? 0) >= objective.requiredAmount
        ? { mode: "complete" }
        : null;
    case "flagCondition":
      return event.type === "flagChanged" && String(event.result) === (objective.targetState || "true")
        ? { mode: "complete" }
        : null;
    case "customProgress":
      return event.type === "customQuestProgressAdded" ? { mode: "add", amount: event.amount ?? 0 } : null;
    case "scripted":
      return null;
  }
}
