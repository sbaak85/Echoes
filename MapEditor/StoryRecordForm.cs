using System.Drawing;
using System.IO;
using System.Text.Json;

namespace Echoes.MapEditor;

/// <summary>
/// 3D 鋪設用的內容視窗：編輯一段與 2D 共用的紀錄（互動、劇情觸發、出入口、落點、物品、引導線、NPC），
/// 沿用 2D 的對話、需求與演出視窗。編輯的是複本，按「套用」後由 MainForm 寫回；位置不會改變。
/// </summary>
public sealed class StoryRecordForm : Form
{
    private const int Row = 36;
    private readonly string? _projectRoot;
    private readonly SceneDocument _scene;
    private readonly bool _only3D;
    /// <summary>還沒放到 2D 的 NPC</summary>
    private readonly IReadOnlyList<SceneNpc> _npcs3D;
    private readonly IReadOnlyList<(string Id, string Name)> _cameraPoints;
    /// <summary>還沒放到 2D 的傳送點</summary>
    private readonly IReadOnlyList<SceneTeleportPoint> _teleports3D;
    private readonly Label _summary = new();
    private readonly TextBox _label = new();
    /// <summary>套用時把欄位寫回紀錄；回傳錯誤訊息時不關閉視窗。</summary>
    private readonly List<Func<string?>> _apply = new();
    private int _top = 42;
    private bool _placingIn2D;

    /// <summary>編輯後的複本，型別與傳入的紀錄相同。</summary>
    public object Record { get; }
    public bool PlaceIn2D { get; private set; }

    public StoryRecordForm(
        object record,
        bool only3D,
        bool has2DMap,
        string? projectRoot,
        SceneDocument scene,
        IReadOnlyList<string> speakers,
        Func<SceneNpc, IReadOnlyList<(string Id, string Name)>> actionsFor,
        IReadOnlyList<SceneNpc>? npcs3D = null,
        IReadOnlyList<(string Id, string Name)>? characters = null,
        IReadOnlyList<(string Id, string Name)>? cameraPoints = null,
        IReadOnlyList<SceneTeleportPoint>? teleports3D = null,
        Func<string, string, string?>? entryIdProblem = null,
        Func<string, IReadOnlyList<string>>? entryUses = null)
    {
        _teleports3D = teleports3D ?? Array.Empty<SceneTeleportPoint>();
        _cameraPoints = cameraPoints ?? Array.Empty<(string, string)>();
        _only3D = only3D;
        _npcs3D = npcs3D ?? Array.Empty<SceneNpc>();
        Record = JsonSerializer.Deserialize(JsonSerializer.Serialize(record, record.GetType(), SceneJson.Options), record.GetType(), SceneJson.Options)!;
        _projectRoot = projectRoot;
        _scene = scene;
        Text = $"{StoryKinds.Of(Record).Label}內容 · {StoryKinds.Id(Record)}";
        Font = new Font("Microsoft JhengHei UI", 9);
        FormBorderStyle = FormBorderStyle.FixedDialog;
        MaximizeBox = MinimizeBox = false;
        StartPosition = FormStartPosition.CenterParent;
        BackColor = Color.FromArgb(27, 30, 37);
        ForeColor = Color.FromArgb(226, 230, 234);

        var note = new Label
        {
            Text = !has2DMap ? "這個場景只有 3D 版，內容存在 3D 場景檔。"
                : only3D ? "目前只有 3D 版使用；放到 2D 地圖後兩邊共用。" : "與 2D 地圖共用，修改後兩邊都會更新。",
            ForeColor = Color.FromArgb(129, 222, 211),
        };
        note.SetBounds(16, 12, 408, 22);
        Controls.Add(note);

        switch (Record)
        {
            case SceneInteractable item: BuildInteraction(item, speakers); break;
            case StoryTriggerZone item: BuildTrigger(item, actionsFor); break;
            case SceneConnection item: BuildExit(item, only3D, speakers); break;
            case SceneEntryPoint item: BuildEntry(item, entryIdProblem, entryUses); break;
            case SceneTeleportPoint item: BuildTeleport(item); break;
            case SceneItemPoint item: BuildItemPoint(item); break;
            case SceneNpc item: BuildNpc(item, characters ?? Array.Empty<(string, string)>(), actionsFor); break;
            case MovementGuide item:
                BuildLabel(item.Label, value => item.Label = value);
                var both = AddCheck("雙向都會引導", item.Bidirectional);
                _apply.Add(() => { item.Bidirectional = both.Checked; return null; });
                break;
        }

        _summary.SetBounds(16, _top + 4, 408, 66);
        _summary.ForeColor = Color.FromArgb(170, 180, 190);
        Controls.Add(_summary);
        var bottom = _top + (_summary.Text.Length > 0 ? 78 : 18);
        if (only3D && has2DMap) AddButton("套用並放到 2D 出生點旁", 16, bottom, 200, (_, _) => Accept(placeIn2D: true));
        AcceptButton = AddButton("套用", 232, bottom, 92, (_, _) => Accept(placeIn2D: false));
        CancelButton = AddButton("取消", 332, bottom, 92, (_, _) => DialogResult = DialogResult.Cancel);
        ClientSize = new Size(440, bottom + 48);
    }

    private void Accept(bool placeIn2D)
    {
        _placingIn2D = placeIn2D;
        foreach (var apply in _apply)
        {
            if (apply() is not { } problem) continue;
            MessageBox.Show(this, problem, "還不能套用", MessageBoxButtons.OK, MessageBoxIcon.Information);
            return;
        }
        PlaceIn2D = placeIn2D;
        DialogResult = DialogResult.OK;
    }

    private void BuildLabel(string value, Action<string> write)
    {
        _label.Text = value;
        AddField("名稱", _label);
        _apply.Add(() =>
        {
            var text = _label.Text.Trim();
            if (text.Length == 0) return "請填寫名稱。";
            write(text);
            return null;
        });
    }

    private void BuildInteraction(SceneInteractable item, IReadOnlyList<string> speakers)
    {
        BuildLabel(item.Label, value => item.Label = value);
        var type = AddChoice("互動類型", InteractionTypeDefaults.All.Select(entry => new Choice(entry.Id, entry.Label)), item.Type);
        var verb = new TextBox { Text = item.Verb };
        AddField("提示動詞", verb);
        type.SelectedIndexChanged += (_, _) => verb.Text = InteractionTypeDefaults.Get(Selected(type)).Verb;
        // 2D 共用的對話只能指定 2D 也有的 NPC，否則 2D 場景檔會找不到人
        var people = _scene.NpcList.Concat(_only3D ? _npcs3D : Array.Empty<SceneNpc>()).ToList();
        var teller = AddChoice("對話對象", people.Select(npc => new Choice(npc.Id, $"{npc.Label}（{npc.Id}）")).Prepend(new Choice("", "（不指定）")), item.NpcId ?? "");
        void Summary() => ShowSummary(item, Lines(item.Dialogue) + TeleportNote(item));
        AddButton("對話腳本…", 16, _top + 6, 200, (_, _) =>
        {
            using var editor = new DialogueEditorForm(item.Dialogue, item.FailureDialogue, item.SurvivalFailureDialogue,
                item.CompletionDialogue, item.SkipSuccessDialogue, item.Id, speakers);
            if (editor.ShowDialog(this) != DialogResult.OK) return;
            item.Dialogue = editor.SuccessDialogue.Clone();
            item.FailureDialogue = editor.FailureDialogue.Clone();
            item.SurvivalFailureDialogue = editor.SurvivalFailureDialogue?.Clone();
            item.CompletionDialogue = editor.CompletionDialogue?.Clone();
            item.SkipSuccessDialogue = editor.SkipSuccessDialogue;
            Summary();
        });
        AddButton("需求與完成效果…", 224, _top + 6, 200, (_, _) =>
        {
            using var editor = new SurvivalEffectEditorForm(Selected(type), item.SurvivalRequirements.Clone(),
                item.SurvivalEffects.Clone(), item.DailyInteractionLimit, item.InteractionLimitMode,
                Requirements(item.UseRequirements), Rewards(item), QuestCatalog.Load(_projectRoot),
                allowAttemptWhenRequirementsUnmet: item.AllowAttemptWhenRequirementsUnmet,
                teleportPoints: TeleportChoices(),
                completionTeleportPointId: item.CompletionTeleportPoint3dId ?? item.CompletionTeleportPointId,
                completionTeleportDelaySeconds: item.CompletionTeleportDelaySeconds,
                showCompletionTeleportOption: true,
                completionIllustration: item.CompletionIllustration,
                objectives: QuestCatalog.LoadObjectives(_projectRoot));
            if (editor.ShowDialog(this) != DialogResult.OK) return;
            ApplyEffects(item, editor);
            item.AllowAttemptWhenRequirementsUnmet = editor.AllowAttemptWhenRequirementsUnmet;
            var target = string.IsNullOrWhiteSpace(editor.CompletionTeleportPointId) ? null : editor.CompletionTeleportPointId.Trim();
            // 共用的互動選了只有 3D 的傳送點：只改 3D，2D 維持原本的設定
            var only3DPoint = !_only3D && target is not null && _teleports3D.Any(point => point.Id.Equals(target, StringComparison.OrdinalIgnoreCase));
            item.CompletionTeleportPoint3dId = only3DPoint ? target : null;
            if (!only3DPoint) item.CompletionTeleportPointId = target;
            item.CompletionTeleportDelaySeconds = target is null
                ? 0 : Math.Clamp(editor.CompletionTeleportDelaySeconds, 0, 3600);
            item.CompletionIllustration = editor.CompletionIllustration?.Clone();
            Summary();
        });
        _top += 42;
        Summary();
        _apply.Add(() =>
        {
            var npcId = Selected(teller);
            if (_placingIn2D && npcId.Length > 0 && !_scene.NpcList.Any(npc => npc.Id.Equals(npcId, StringComparison.OrdinalIgnoreCase)))
                return "這段對話的 NPC 只在 3D 版，請先把那個 NPC 放到 2D，或改成不指定。";
            item.NpcId = npcId.Length > 0 ? npcId : null;
            item.Type = Selected(type);
            item.Verb = string.IsNullOrWhiteSpace(verb.Text) ? InteractionTypeDefaults.Get(item.Type).Verb : verb.Text.Trim();
            return null;
        });
    }

    /// <summary>這個場景的所有傳送點；共用的內容會標出 2D 沒有的。</summary>
    private IReadOnlyList<SceneTeleportPoint> TeleportChoices() => _scene.TeleportPoints
        .Concat(_teleports3D.Select(point => new SceneTeleportPoint { Id = point.Id, Label = _only3D ? point.Label : point.Label + "（只有 3D）" })).ToList();

    private static string TeleportNote(SceneInteractable item)
    {
        var flat = item.CompletionTeleportPointId;
        if (item.CompletionTeleportPoint3dId is { } own) return $"\n完成後傳送：3D 到 {own}，2D {(flat is null ? "不傳送" : "到 " + flat)}";
        return flat is null ? "" : $"\n完成後傳送到 {flat}";
    }

    private void BuildEntry(SceneEntryPoint item, Func<string, string, string?>? problem, Func<string, IReadOnlyList<string>>? uses)
    {
        BuildLabel(item.Label, value => item.Label = value);
        var current = item.Id;
        var id = new TextBox { Text = current };
        AddField("ID", id);
        var links = uses?.Invoke(current) ?? Array.Empty<string>();
        _summary.Text = links.Count == 0 ? "目前沒有出入口連到這裡，可以直接改 ID。"
            : $"改 ID 後，存檔時會一起更新連到這裡的 {links.Count} 處：\n{string.Join("、", links.Take(3))}{(links.Count > 3 ? "…" : "")}";
        _apply.Add(() =>
        {
            var next = id.Text.Trim();
            if (next == current) return null;
            if (problem?.Invoke(current, next) is { } reason) return reason;
            item.Id = next;
            return null;
        });
    }

    private void BuildTrigger(StoryTriggerZone item, Func<SceneNpc, IReadOnlyList<(string Id, string Name)>> actionsFor)
    {
        BuildLabel(item.Label, value => item.Label = value);
        var dialogue = new TextBox { Text = item.DialogueId };
        AddField("對話 ID", dialogue);
        var delay = AddNumber("延遲秒數", item.TriggerDelaySeconds, 0, 3600, 1);
        var once = AddCheck("只能觸發一次", item.Once);
        void Summary() => ShowSummary(item, item.Cutscene is { Steps.Count: > 0 } scene ? $"演出 {scene.Steps.Count} 個步驟" : "沒有演出步驟");
        AddButton("演出時間軸…", 16, _top + 6, 200, (_, _) =>
        {
            // 共用的演出：2D 標記點只列 2D 有的，只有 3D 的傳送點和鏡頭點一起選
            var spots = _only3D ? _cameraPoints : _cameraPoints.Concat(_teleports3D.Select(point => (point.Id, "傳送點 " + point.Label))).ToList();
            using var editor = new CutsceneEditorForm(item.Cutscene, _scene.NpcList.Concat(_only3D ? _npcs3D : Array.Empty<SceneNpc>()).ToList(),
                _only3D ? TeleportChoices() : _scene.TeleportPoints, actionsFor, spots, _only3D)
            {
                Text = $"演出時間軸 · {item.Label}（{item.Id}）",
            };
            if (editor.ShowDialog(this) != DialogResult.OK) return;
            item.Cutscene = editor.Result;
            Summary();
        });
        AddButton("需求與完成效果…", 224, _top + 6, 200, (_, _) =>
        {
            using var editor = new SurvivalEffectEditorForm("dialogue", item.SurvivalRequirements.Clone(),
                item.SurvivalEffects.Clone(), item.DailyInteractionLimit, once.Checked ? "once" : item.InteractionLimitMode,
                Requirements(item.UseRequirements), Rewards(item), QuestCatalog.Load(_projectRoot), item.StartQuestIds,
                showQuestStartOptions: true, showAllowAttemptOption: false,
                objectives: QuestCatalog.LoadObjectives(_projectRoot), activateObjectiveIds: item.ActivateObjectiveIds)
            {
                Text = "劇情觸發需求與完成效果",
            };
            if (editor.ShowDialog(this) != DialogResult.OK) return;
            ApplyEffects(item, editor);
            once.Checked = item.InteractionLimitMode == "once";
            item.StartQuestIds = CleanIds(editor.StartQuestIds);
            item.ActivateObjectiveIds = CleanIds(editor.ActivateObjectiveIds);
            Summary();
        });
        _top += 42;
        Summary();
        _apply.Add(() =>
        {
            item.DialogueId = dialogue.Text.Trim();
            item.TriggerDelaySeconds = (float)delay.Value;
            // 與 2D 側欄「只能觸發一次」相同的規則
            item.Once = once.Checked;
            item.InteractionLimitMode = item.Once ? "once" : null;
            if (item.Once) item.DailyInteractionLimit = null;
            return null;
        });
    }

    private void BuildExit(SceneConnection item, bool allow3D, IReadOnlyList<string> speakers)
    {
        BuildLabel(item.Label, value => item.Label = value);
        var targets = Scene3DEntry.Targets(_projectRoot, allow3D);
        var target = new ComboBox { DropDownStyle = ComboBoxStyle.DropDown, Text = item.TargetSceneId };
        foreach (var id in targets.Keys)
            if (!id.Equals(_scene.SceneId, StringComparison.OrdinalIgnoreCase)) target.Items.Add(id);
        AddField("目標地圖", target);
        var entry = new ComboBox { DropDownStyle = ComboBoxStyle.DropDown };
        List<string>? Entries() => targets.TryGetValue(target.Text.Trim(), out var list) ? list : null;
        void FillEntries()
        {
            var current = entry.Text;
            entry.Items.Clear();
            foreach (var id in Entries() ?? new()) entry.Items.Add(id);
            entry.Text = current;
        }
        entry.Text = item.TargetEntryPointId;
        FillEntries();
        target.TextChanged += (_, _) => FillEntries();
        AddField("目標 Entry Point", entry);
        var trigger = AddChoice("啟動方式", new Choice[] { new("auto", "自動（角色進入）"), new("manual", "手動操作"), new("choice", "跳出選項確認") }, item.TriggerMode);
        var transition = AddChoice("轉場", new Choice[] { new("seamless", "無縫滑動"), new("blackout", "黑幕轉場") }, item.TransitionMode);
        var transfer = AddChoice("移動方式", new Choice[] { new("teleport", "瞬移到 Entry Point"), new("pathfind", "自動尋路到 Entry Point") }, item.TransferMode);
        var camera = AddChoice("鏡頭", new Choice[] { new("player", "對準角色"), new("sceneRoot", "對準地圖 Root") }, item.CameraFocus);
        void Summary() => _summary.Text = Lines(item.Dialogue) + Environment.NewLine + $"使用條件 {item.UseRequirements?.Count ?? 0} 項";
        AddButton("對話腳本…", 16, _top + 6, 200, (_, _) =>
        {
            using var editor = new DialogueEditorForm(item.Dialogue, item.FailureDialogue, item.SurvivalFailureDialogue,
                item.CompletionDialogue, item.SkipSuccessDialogue, item.Id, speakers);
            if (editor.ShowDialog(this) != DialogResult.OK) return;
            item.Dialogue = editor.SuccessDialogue.Clone();
            item.FailureDialogue = editor.FailureDialogue.Clone();
            item.SurvivalFailureDialogue = editor.SurvivalFailureDialogue?.Clone();
            item.CompletionDialogue = editor.CompletionDialogue?.Clone();
            item.SkipSuccessDialogue = editor.SkipSuccessDialogue;
            Summary();
        });
        AddButton("通行需求…", 224, _top + 6, 200, (_, _) =>
        {
            using var editor = new SurvivalEffectEditorForm("interaction", item.SurvivalRequirements?.Clone() ?? new(),
                new SurvivalEffects(), null, "unlimited", Requirements(item.UseRequirements),
                Array.Empty<InteractionItemReward>(), QuestCatalog.Load(_projectRoot), showAllowAttemptOption: false,
                showRequirementScope: true, showEffectsPage: false, objectives: QuestCatalog.LoadObjectives(_projectRoot));
            if (editor.ShowDialog(this) != DialogResult.OK) return;
            item.SurvivalRequirements = editor.Requirements.Clone();
            item.UseRequirements = NullIfEmpty(editor.UseRequirements.Select(entry => entry.Clone()));
            Summary();
        });
        _top += 42;
        Summary();
        _apply.Add(() =>
        {
            var sceneId = target.Text.Trim();
            if (Entries() is not { } entries) return $"找不到目標地圖「{sceneId}」。";
            if (entries.Count == 0) return $"{sceneId} 還沒有 Entry Point，請先到那個場景放置並存檔。";
            if (!entries.Contains(entry.Text.Trim(), StringComparer.OrdinalIgnoreCase))
                return $"{sceneId} 沒有 Entry Point「{entry.Text.Trim()}」。";
            item.TargetSceneId = targets.Keys.First(id => id.Equals(sceneId, StringComparison.OrdinalIgnoreCase));
            if (_placingIn2D && !(Scene3DEntry.Targets(_projectRoot, false).TryGetValue(sceneId, out var flat)
                    && flat.Contains(entry.Text.Trim(), StringComparer.OrdinalIgnoreCase)))
                return $"{sceneId} 的這個 Entry Point 只在 3D 版，這個出入口還不能放到 2D 地圖。";
            item.TargetEntryPointId = entry.Text.Trim();
            item.TriggerMode = Selected(trigger);
            item.TransitionMode = Selected(transition);
            item.TransferMode = Selected(transfer);
            item.CameraFocus = Selected(camera);
            return null;
        });
    }

    private void BuildTeleport(SceneTeleportPoint item)
    {
        BuildLabel(item.Label, value => item.Label = value);
        var blackout = AddCheck("使用黑幕轉場", item.BlackoutEnabled);
        var fade = AddNumber("Fade 秒數", item.BlackoutFadeSeconds, 0, 30, 1);
        var hold = AddNumber("全黑停留秒數", item.BlackoutHoldSeconds, 0, 3600, 1);
        void Sync() => fade.Enabled = hold.Enabled = blackout.Checked;
        blackout.CheckedChanged += (_, _) => Sync();
        Sync();
        _apply.Add(() =>
        {
            item.BlackoutEnabled = blackout.Checked;
            item.BlackoutFadeSeconds = (float)fade.Value;
            item.BlackoutHoldSeconds = (float)hold.Value;
            return null;
        });
    }

    private void BuildItemPoint(SceneItemPoint item)
    {
        BuildLabel(item.Label, value => item.Label = value);
        var goods = AddChoice("道具", ItemCatalog.All.Select(entry => new Choice(entry.Id, $"{entry.Id}　{entry.Name}")), item.ItemId);
        var quantity = AddNumber("數量", item.Quantity, 1, 99, 0);
        var policy = AddChoice("生成週期", new Choice[]
        {
            new("once", "唯一生成一次"), new("daily", "每日 06:00 重新生成"), new("sceneEntry", "進入地圖時重新生成"),
        }, item.SpawnPolicy);
        var minimap = AddCheck("在小地圖標記", item.ShowOnMinimap);
        void Summary() => _summary.Text = item.SpawnRequirement is { } need
            ? $"生成條件：{need.StageId}（{(need.StageMode == "UnlockFromStage" ? "到達後持續" : "僅此階段")}）"
            : "生成條件：不限";
        AddButton("Spawn 需求設定…", 16, _top + 6, 408, (_, _) =>
        {
            using var editor = new ItemPointSpawnRequirementEditorForm(QuestCatalog.Load(_projectRoot), item.SpawnRequirement);
            if (editor.ShowDialog(this) != DialogResult.OK) return;
            item.SpawnRequirement = editor.Requirement?.Clone();
            Summary();
        });
        _top += 42;
        Summary();
        _apply.Add(() =>
        {
            item.ItemId = Selected(goods);
            item.Quantity = (int)quantity.Value;
            item.SpawnPolicy = Selected(policy);
            item.ShowOnMinimap = minimap.Checked;
            return null;
        });
    }

    private void BuildNpc(SceneNpc item, IReadOnlyList<(string Id, string Name)> characters, Func<SceneNpc, IReadOnlyList<(string Id, string Name)>> actionsFor)
    {
        BuildLabel(item.Label, value => item.Label = value);
        var character = AddChoice("角色", characters.Select(entry => new Choice(entry.Id, entry.Name)).DefaultIfEmpty(new Choice(item.CharacterId, item.CharacterId)), item.CharacterId);
        var action = AddChoice("出場動作", new Choice[] { new("", "無") }, "");
        var loop = AddCheck("循環播放（直到出發或演出接手）", item.AppearanceActionLoop);
        void FillActions(string selected)
        {
            action.Items.Clear();
            action.Items.Add(new Choice("", "無"));
            // 奔跑的八個方向是移動用的，不當成動作
            foreach (var (id, name) in actionsFor(new SceneNpc { CharacterId = Selected(character) }).Where(entry => !entry.Id.StartsWith("run-", StringComparison.Ordinal)))
                action.Items.Add(new Choice(id, name));
            action.SelectedItem = action.Items.Cast<Choice>().FirstOrDefault(choice => choice.Id == selected) ?? action.Items[0];
        }
        action.SelectedIndexChanged += (_, _) => loop.Enabled = action.SelectedItem is Choice { Id.Length: > 0 };
        character.SelectedIndexChanged += (_, _) => FillActions("");
        FillActions(item.AppearanceAction ?? "");
        var face = AddCheck("對話時轉向主角", item.FacePlayer);
        var walk = item.WalkPath?.Copy() ?? new SceneNpcWalkPath();
        var start = AddChoice("路線出發", new Choice[]
        {
            new("now", "出場就出發"), new("quest", "任務條件成立時"), new("cutscene", "由劇情演出出發"),
        }, walk.StartByCutscene ? "cutscene" : walk.Start is not null ? "quest" : "now");

        InteractionUseRequirement? Ask(InteractionUseRequirement? current, string title)
        {
            using var editor = new QuestStageRequirementEditorForm(QuestCatalog.Load(_projectRoot), QuestCatalog.LoadObjectives(_projectRoot),
                current?.Clone() ?? new InteractionUseRequirement { Kind = "questStage", StageMode = "UnlockFromStage" }) { Text = title };
            return editor.ShowDialog(this) == DialogResult.OK ? editor.Requirement : current;
        }
        void Summary() => _summary.Text = string.Join(Environment.NewLine,
            "出場：" + EditorCanvas.DescribeNpcPresence(item),
            "出發：" + (Selected(start) == "cutscene" ? "由劇情演出的「NPC 開始走位」出發" : Selected(start) == "now" ? "出場就出發"
                : walk.Start is null ? "還沒設定條件" : EditorCanvas.DescribeNpcWalkStart(new SceneNpcWalkPath { Start = walk.Start })),
            "位置、面向、大小與路線節點在鋪設畫面設定");
        AddButton("出場條件…", 16, _top + 6, 130, (_, _) => { item.Presence = Ask(item.Presence, $"NPC 出場條件 · {item.Label}"); Summary(); });
        AddButton("清除出場條件", 152, _top + 6, 130, (_, _) => { item.Presence = null; Summary(); });
        var need = AddButton("出發條件…", 288, _top + 6, 136, (_, _) => { walk.Start = Ask(walk.Start, $"NPC 出發條件 · {item.Label}"); Summary(); });
        void Sync() { need.Enabled = Selected(start) == "quest"; Summary(); }
        start.SelectedIndexChanged += (_, _) => Sync();
        _top += 42;
        Sync();
        _apply.Add(() =>
        {
            if (Selected(start) == "quest" && walk.Start is null) return "請按「出發條件…」指定任務與階段。";
            item.CharacterId = Selected(character);
            item.AppearanceAction = Selected(action) is { Length: > 0 } id ? id : null;
            item.AppearanceActionLoop = item.AppearanceAction is not null && loop.Checked;
            item.FacePlayer = face.Checked;
            walk.StartByCutscene = Selected(start) == "cutscene";
            if (Selected(start) == "now") walk.Start = null;
            item.WalkPath = walk.Points.Count > 0 || walk.Start is not null || walk.StartByCutscene ? walk : null;
            return null;
        });
    }

    private static void ApplyEffects(ITriggerConfiguration target, SurvivalEffectEditorForm editor)
    {
        target.SurvivalRequirements = editor.Requirements.Clone();
        target.SurvivalEffects = editor.Effects.Clone();
        target.InteractionLimitMode = "once".Equals(editor.InteractionLimitMode, StringComparison.OrdinalIgnoreCase) ? "once" : null;
        target.DailyInteractionLimit = target.InteractionLimitMode is not null || editor.DailyLimit is null
            ? null : Math.Clamp(editor.DailyLimit.Value, 1, 10);
        target.UseRequirements = NullIfEmpty(editor.UseRequirements.Select(item => item.Clone()));
        target.ItemRewards = NullIfEmpty(editor.ItemRewards.Select(item => item.Clone()));
        target.ItemReward = null;
    }

    private void ShowSummary(ITriggerConfiguration target, string first) => _summary.Text = string.Join(Environment.NewLine,
        first,
        $"使用條件 {target.UseRequirements?.Count ?? 0} 項，獎勵 {target.ItemRewards?.Count ?? 0} 項",
        target.InteractionLimitMode == "once" ? "只能觸發一次"
            : target.DailyInteractionLimit is { } limit ? $"每日 {limit} 次" : "次數不限");

    private static string Lines(DialogueScript dialogue)
    {
        var text = dialogue.Lines.FirstOrDefault()?.Text.Replace("\n", " ") ?? "";
        return $"對話 {dialogue.Lines.Count} 句" + (text.Length == 0 ? "" : $"：「{(text.Length > 24 ? text[..24] + "…" : text)}」");
    }

    private static InteractionUseRequirement[] Requirements(IEnumerable<InteractionUseRequirement>? items) =>
        items?.Select(item => item.Clone()).ToArray() ?? Array.Empty<InteractionUseRequirement>();
    private static InteractionItemReward[] Rewards(ITriggerConfiguration target) =>
        target.ItemRewards?.Select(item => item.Clone()).ToArray()
        ?? (target.ItemReward is null ? Array.Empty<InteractionItemReward>() : new[] { target.ItemReward.Clone() });
    private static List<T>? NullIfEmpty<T>(IEnumerable<T> items) => items.ToList() is { Count: > 0 } list ? list : null;
    private static List<string>? CleanIds(IEnumerable<string> ids) =>
        NullIfEmpty(ids.Select(id => id.Trim()).Where(id => id.Length > 0).Distinct(StringComparer.OrdinalIgnoreCase));
    internal static T Clone<T>(T value) => JsonSerializer.Deserialize<T>(JsonSerializer.Serialize(value, SceneJson.Options), SceneJson.Options)!;

    private void AddField(string text, Control input)
    {
        var caption = new Label { Text = text, ForeColor = Color.FromArgb(155, 166, 176) };
        caption.SetBounds(16, _top + 4, 112, 22);
        input.SetBounds(132, _top, 292, 27);
        input.BackColor = Color.FromArgb(37, 42, 50);
        input.ForeColor = Color.WhiteSmoke;
        Controls.Add(caption);
        Controls.Add(input);
        _top += Row;
    }

    private ComboBox AddChoice(string text, IEnumerable<Choice> choices, string selected)
    {
        var combo = new ComboBox { DropDownStyle = ComboBoxStyle.DropDownList, FlatStyle = FlatStyle.Flat };
        foreach (var choice in choices) combo.Items.Add(choice);
        var match = combo.Items.Cast<Choice>().FirstOrDefault(item => item.Id.Equals(selected, StringComparison.OrdinalIgnoreCase));
        // 舊資料的其他值照樣保留，不會被改成清單第一項
        if (match is null && selected.Length > 0) combo.Items.Add(match = new Choice(selected, selected));
        combo.SelectedItem = match ?? combo.Items[0];
        AddField(text, combo);
        return combo;
    }

    private NumericUpDown AddNumber(string text, float value, decimal minimum, decimal maximum, int decimals)
    {
        var input = new NumericUpDown { Minimum = minimum, Maximum = maximum, DecimalPlaces = decimals, Increment = decimals > 0 ? 0.1m : 1 };
        input.Value = Math.Clamp((decimal)value, minimum, maximum);
        AddField(text, input);
        input.Width = 110;
        return input;
    }

    private CheckBox AddCheck(string text, bool value)
    {
        var check = new CheckBox { Text = text, Checked = value, AutoSize = true };
        check.Location = new Point(132, _top + 2);
        Controls.Add(check);
        _top += 30;
        return check;
    }

    private static string Selected(ComboBox combo) => ((Choice)combo.SelectedItem!).Id;

    private Button AddButton(string text, int left, int top, int width, EventHandler handler)
    {
        var button = new Button
        {
            Text = text, FlatStyle = FlatStyle.Flat, BackColor = Color.FromArgb(48, 55, 66), ForeColor = Color.WhiteSmoke,
        };
        button.FlatAppearance.BorderColor = Color.FromArgb(76, 85, 98);
        button.SetBounds(left, top, width, 32);
        button.Click += handler;
        Controls.Add(button);
        return button;
    }

    private sealed record Choice(string Id, string Label)
    {
        public override string ToString() => Label;
    }
}
