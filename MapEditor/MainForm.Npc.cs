namespace Echoes.MapEditor;

// 側欄 NPC 區塊：
//   - 選取 NPC：大小、角色／方向、出場條件、對話時轉向主角、待機呼吸，以及引用它的對話；
//   - 選取互動區：指定「對話對象」NPC（多段對話可以共用同一個 NPC）。
public sealed partial class MainForm
{
    private readonly GroupBox _npcGroup = CreateGroup("NPC", 125);
    private readonly Label _npcSummaryLabel = new() { ForeColor = Color.FromArgb(129, 222, 211) };
    private readonly NumericUpDown _npcScaleInput = new() { Minimum = 10, Maximum = 500, DecimalPlaces = 1, Increment = 5, Value = 100 };
    private readonly Button _npcApplyScaleButton = CreateButton("套用大小", 121, 72, 103, 30);
    private readonly Button _npcEditButton = CreateButton("編輯 NPC…", 232, 72, 103, 30);
    private readonly Button _npcPresenceButton = CreateButton("出場條件…", 10, 110, 259, 30);
    private readonly Button _npcClearPresenceButton = CreateButton("清除", 275, 110, 60, 30);
    private readonly CheckBox _npcFacePlayerCheck = new() { Text = "對話時轉向主角", AutoSize = true };
    private readonly CheckBox _npcBreathingCheck = new() { Text = "待機呼吸", AutoSize = true };
    private readonly Label _npcReferencesLabel = new() { ForeColor = Color.FromArgb(184, 194, 205) };
    private readonly Label _npcBlockerLabel = new() { Text = "阻擋圈半徑（全 NPC 共用）", ForeColor = Color.FromArgb(184, 194, 205) };
    private readonly NumericUpDown _npcBlockerInput = new() { Minimum = 0, Maximum = 500, DecimalPlaces = 2, Increment = 1, Value = 21.28m };
    private readonly Button _npcApplyBlockerButton = CreateButton("套用", 275, 220, 60, 30);
    private readonly Label _npcBindLabel = new() { Text = "對話對象", ForeColor = Color.FromArgb(184, 194, 205) };
    private readonly ComboBox _npcBindCombo = new()
    {
        DropDownStyle = ComboBoxStyle.DropDownList,
        BackColor = Color.FromArgb(35, 39, 47),
        ForeColor = Color.FromArgb(226, 230, 234),
        FlatStyle = FlatStyle.Flat,
    };
    // 移動路線（劇情走位）
    private readonly Label _npcWalkTitle = new() { Text = "移動路線", ForeColor = Color.FromArgb(255, 205, 96), Font = new Font("Microsoft JhengHei UI", 9.5f, FontStyle.Bold) };
    private readonly Label _npcWalkSummaryLabel = new() { ForeColor = Color.FromArgb(184, 194, 205) };
    private readonly Button _npcWalkEditButton = CreateButton("鋪設節點", 10, 312, 160, 30);
    private readonly Button _npcWalkClearButton = CreateButton("清除路線", 176, 312, 159, 30);
    private readonly Label _npcWalkPaceLabel = new() { Text = "步伐倍率", ForeColor = Color.FromArgb(184, 194, 205) };
    private readonly NumericUpDown _npcWalkPaceInput = new()
    {
        Minimum = (decimal)SceneNpcWalkPath.MinPace, Maximum = (decimal)SceneNpcWalkPath.MaxPace,
        DecimalPlaces = 2, Increment = 0.25m, Value = 1,
    };
    private readonly Label _npcWalkStrideLabel = new() { Text = "步距倍率", ForeColor = Color.FromArgb(184, 194, 205) };
    private readonly NumericUpDown _npcWalkStrideInput = new()
    {
        Minimum = (decimal)SceneNpcWalkPath.MinStride, Maximum = (decimal)SceneNpcWalkPath.MaxStride,
        DecimalPlaces = 2, Increment = 0.1m, Value = 1,
    };
    // 套用同時設定步伐倍率與步距倍率（跨兩列）
    private readonly Button _npcWalkApplyPaceButton = CreateButton("套用", 175, 348, 60, 64);
    private readonly Button _npcWalkStartButton = CreateButton("出發條件…", 10, 420, 259, 30);
    private readonly Button _npcWalkClearStartButton = CreateButton("清除", 275, 420, 60, 30);
    private readonly CheckBox _npcWalkByCutsceneCheck = new() { Text = "由劇情演出出發（等觸發區的「NPC 開始走位」）", AutoSize = true };
    private readonly Label _npcWalkWarningLabel = new() { ForeColor = Color.FromArgb(255, 140, 120) };
    private bool _syncingNpcSidebar;

    private sealed record NpcBindChoice(string? Id, string Text)
    {
        public override string ToString() => Text;
    }

    private void AddNpcSidebar(Control sidebar)
    {
        _npcSummaryLabel.SetBounds(10, 25, SidebarContentWidth, 22);
        var percentLabel = new Label { Text = "大小 %", ForeColor = Color.FromArgb(184, 194, 205) };
        percentLabel.SetBounds(10, 49, 103, 20);
        _npcScaleInput.SetBounds(10, 73, 103, 28);
        _npcApplyScaleButton.Click += (_, _) => _canvas.SetSelectedNpcScale((float)_npcScaleInput.Value / 100);
        _npcEditButton.Click += (_, _) => _canvas.EditSelectedNpc();
        _npcPresenceButton.Click += (_, _) => EditSelectedNpcPresence();
        _npcClearPresenceButton.Click += (_, _) => _canvas.SetSelectedNpcPresence(null);
        _npcFacePlayerCheck.SetBounds(10, 148, 160, 24);
        _npcBreathingCheck.SetBounds(176, 148, 150, 24);
        _npcFacePlayerCheck.CheckedChanged += (_, _) => ApplyNpcOptions();
        _npcBreathingCheck.CheckedChanged += (_, _) => ApplyNpcOptions();
        _npcReferencesLabel.SetBounds(10, 176, SidebarContentWidth, 40);
        // 所有 NPC 共用的腳底阻擋圈（遊戲中跟著 NPC 目前站的位置；0＝不阻擋）
        _npcBlockerLabel.SetBounds(10, 226, 180, 22);
        _npcBlockerInput.SetBounds(192, 222, 77, 28);
        _npcApplyBlockerButton.Click += (_, _) =>
        {
            _canvas.SetNpcBlockerRadius((float)_npcBlockerInput.Value);
            _statusLabel.Text = $"NPC 阻擋圈半徑：{_npcBlockerInput.Value:0.##}（所有 NPC 共用）";
        };
        // 選取互動區時只顯示「對話對象」
        _npcBindLabel.SetBounds(10, 28, 80, 22);
        _npcBindCombo.SetBounds(92, 24, SidebarContentWidth - 82, 28);
        _npcBindCombo.SelectedIndexChanged += (_, _) =>
        {
            if (_syncingNpcSidebar || _canvas.SelectedInteractable is null ||
                _npcBindCombo.SelectedItem is not NpcBindChoice choice) return;
            _canvas.BindInteractionNpc(_canvas.Selection.Index, choice.Id);
            RefreshLayers();
            RefreshSelectionUi();
        };
        // 移動路線：鋪設節點、步伐倍率、出發條件
        _npcWalkTitle.SetBounds(10, 262, 120, 22);
        _npcWalkSummaryLabel.SetBounds(10, 284, SidebarContentWidth, 24);
        _npcWalkEditButton.Click += (_, _) =>
        {
            if (_canvas.NpcPathAddMode) _canvas.EndNpcPathAdd(); else _canvas.BeginNpcPathAdd();
            _canvas.Focus();
        };
        _npcWalkClearButton.Click += (_, _) =>
        {
            if (_canvas.SelectedNpc?.WalkPath is null) return;
            if (MessageBox.Show(this, "清除這個 NPC 的整條移動路線？（可用 Ctrl+Z 復原）", "移動路線",
                    MessageBoxButtons.OKCancel, MessageBoxIcon.Question) != DialogResult.OK) return;
            _canvas.ClearSelectedNpcPath();
        };
        _npcWalkPaceLabel.SetBounds(10, 352, 80, 22);
        _npcWalkPaceInput.SetBounds(92, 348, 77, 28);
        _npcWalkStrideLabel.SetBounds(10, 386, 80, 22);
        _npcWalkStrideInput.SetBounds(92, 382, 77, 28);
        _npcWalkApplyPaceButton.Click += (_, _) =>
        {
            _canvas.SetSelectedNpcPathPace((float)_npcWalkPaceInput.Value, (float)_npcWalkStrideInput.Value);
            _statusLabel.Text = $"步伐 ×{_npcWalkPaceInput.Value:0.##}（動畫與移動一起加快）、步距 ×{_npcWalkStrideInput.Value:0.##}" +
                "（每步前進距離，動畫不變；大於 1 腳會略微滑步）。";
        };
        _npcWalkStartButton.Click += (_, _) => EditSelectedNpcWalkStart();
        _npcWalkClearStartButton.Click += (_, _) => _canvas.SetSelectedNpcPathStart(null);
        _npcWalkByCutsceneCheck.SetBounds(10, 456, SidebarContentWidth, 24);
        _npcWalkByCutsceneCheck.CheckedChanged += (_, _) =>
        {
            if (_syncingNpcSidebar) return;
            _canvas.SetSelectedNpcPathStartByCutscene(_npcWalkByCutsceneCheck.Checked);
            RefreshLayers();
            RefreshSelectionUi();
        };
        _npcWalkWarningLabel.SetBounds(10, 484, SidebarContentWidth, 40);
        _npcGroup.Controls.AddRange(new Control[]
        {
            _npcSummaryLabel, percentLabel, _npcScaleInput, _npcApplyScaleButton, _npcEditButton,
            _npcPresenceButton, _npcClearPresenceButton, _npcFacePlayerCheck, _npcBreathingCheck, _npcReferencesLabel,
            _npcBlockerLabel, _npcBlockerInput, _npcApplyBlockerButton,
            _npcWalkTitle, _npcWalkSummaryLabel, _npcWalkEditButton, _npcWalkClearButton,
            _npcWalkPaceLabel, _npcWalkPaceInput, _npcWalkStrideLabel, _npcWalkStrideInput, _npcWalkApplyPaceButton,
            _npcWalkStartButton, _npcWalkClearStartButton, _npcWalkByCutsceneCheck, _npcWalkWarningLabel,
            _npcBindLabel, _npcBindCombo,
        });
        _npcGroup.Visible = false;
        sidebar.Controls.Add(_npcGroup);
        _canvas.NpcPresenceEditRequested += (_, _) => EditSelectedNpcPresence();
        _canvas.NpcPathModeChanged += (_, _) => RefreshNpcSidebar();
    }

    private void EditSelectedNpcWalkStart()
    {
        if (_canvas.SelectedNpc is not { WalkPath: { } path } npc) return;
        var requirement = path.Start?.Clone() ?? new InteractionUseRequirement { Kind = "questStage", StageMode = "UnlockFromStage" };
        using var editor = new QuestStageRequirementEditorForm(
            QuestCatalog.Load(_projectRoot), QuestCatalog.LoadObjectives(_projectRoot), requirement)
        {
            Text = $"NPC 出發條件 · {npc.Label}（條件成立時沿移動路線出發，只走一次）",
        };
        if (editor.ShowDialog(this) != DialogResult.OK) return;
        _canvas.SetSelectedNpcPathStart(editor.Requirement);
        _statusLabel.Text = $"{npc.Label} 出發條件：{EditorCanvas.DescribeNpcWalkStart(path)}";
        RefreshLayers();
        RefreshSelectionUi();
    }

    private void ApplyNpcOptions()
    {
        if (_syncingNpcSidebar || _canvas.SelectedNpc is null) return;
        _canvas.SetSelectedNpcOptions(_npcFacePlayerCheck.Checked, _npcBreathingCheck.Checked);
    }

    private void RefreshNpcSidebar()
    {
        var npc = _canvas.SelectedNpc;
        var interactable = _canvas.SelectedInteractable;
        _npcGroup.Visible = npc is not null || interactable is not null;
        if (!_npcGroup.Visible) return;
        _syncingNpcSidebar = true;
        try
        {
            foreach (var control in _npcGroup.Controls.Cast<Control>())
                control.Visible = npc is not null ? !(control == _npcBindLabel || control == _npcBindCombo)
                    : control == _npcBindLabel || control == _npcBindCombo;
            if (npc is not null)
            {
                _npcGroup.Text = "NPC";
                _npcGroup.Height = 532;
                var walk = npc.WalkPath;
                _npcWalkSummaryLabel.Text = EditorCanvas.DescribeNpcWalk(npc);
                _npcWalkEditButton.Text = _canvas.NpcPathAddMode ? "結束鋪設（右鍵／Esc）" : walk is null ? "鋪設節點" : "繼續鋪設節點";
                _npcWalkClearButton.Enabled = walk is not null;
                _npcWalkPaceInput.Enabled = _npcWalkStrideInput.Enabled = _npcWalkApplyPaceButton.Enabled = walk is not null;
                _npcWalkPaceInput.Value = (decimal)Math.Clamp(walk?.Pace ?? 1, SceneNpcWalkPath.MinPace, SceneNpcWalkPath.MaxPace);
                _npcWalkStrideInput.Value = (decimal)Math.Clamp(walk?.Stride ?? 1, SceneNpcWalkPath.MinStride, SceneNpcWalkPath.MaxStride);
                _npcWalkStartButton.Enabled = walk is not null && !walk.StartByCutscene;
                _npcWalkByCutsceneCheck.Enabled = walk is not null;
                _npcWalkByCutsceneCheck.Checked = walk?.StartByCutscene == true;
                _npcWalkStartButton.Text = walk is null ? "出發條件…" : $"出發條件…（{EditorCanvas.DescribeNpcWalkStart(walk)}）";
                _npcWalkClearStartButton.Enabled = walk?.Start is not null && !walk.StartByCutscene;
                var warnings = new List<string>();
                if (walk is not null && !_canvas.NpcHasWalkAnimation(npc))
                    warnings.Add("這個角色沒有走路動畫，遊戲中不會沿路線移動。");
                if (_canvas.DescribeNpcPathProblems(npc) is { } problem) warnings.Add(problem + "，遊戲會停在最近的可走位置。");
                if (walk is not null && EditorCanvas.DescribeNpcPathFadeProblem(walk) is { } fadeProblem) warnings.Add(fadeProblem);
                if (walk?.Speed is { } speed) warnings.Add($"舊格式固定速度 {speed:0.#}：套用步伐倍率後改用步幅換算。");
                _npcWalkWarningLabel.Text = string.Join("\n", warnings);
                _npcBlockerInput.Value = (decimal)Math.Clamp(_canvas.Document.EffectiveNpcBlockerRadius, 0, 500);
                _npcSummaryLabel.Text = $"{npc.Label} · {_canvas.NpcCharacterName(npc)} · {npc.Facing}";
                _npcScaleInput.Value = (decimal)Math.Clamp(npc.Scale * 100, 10, 500);
                _npcPresenceButton.Text = $"出場條件…（{EditorCanvas.DescribeNpcPresence(npc)}）";
                _npcClearPresenceButton.Enabled = npc.Presence is not null;
                _npcFacePlayerCheck.Checked = npc.FacePlayer;
                _npcBreathingCheck.Checked = npc.Breathing;
                var references = _canvas.InteractionsUsingNpc(npc);
                _npcReferencesLabel.Text = references.Count == 0
                    ? "還沒有對話以這個 NPC 為對象（在互動區的側欄或右鍵選單指定）。"
                    : "對話：" + string.Join("、", references.Select(item => $"{item.Label}（{item.Id}）"));
            }
            else
            {
                _npcGroup.Text = "NPC 對話對象";
                _npcGroup.Height = 64;
                _npcBindCombo.Items.Clear();
                _npcBindCombo.Items.Add(new NpcBindChoice(null, "（不指定）"));
                foreach (var candidate in _canvas.Document.NpcList)
                    _npcBindCombo.Items.Add(new NpcBindChoice(candidate.Id, $"{candidate.Label}（{_canvas.NpcCharacterName(candidate)}）"));
                var bound = _canvas.FindNpc(interactable!.NpcId);
                _npcBindCombo.SelectedIndex = bound is null ? 0
                    : _npcBindCombo.Items.Cast<NpcBindChoice>().ToList().FindIndex(choice => choice.Id == bound.Id);
            }
        }
        finally { _syncingNpcSidebar = false; }
    }

    private void EditSelectedNpcPresence()
    {
        if (_canvas.SelectedNpc is not { } npc) return;
        var requirement = npc.Presence?.Clone() ?? new InteractionUseRequirement { Kind = "questStage", StageMode = "UnlockFromStage" };
        using var editor = new QuestStageRequirementEditorForm(
            QuestCatalog.Load(_projectRoot), QuestCatalog.LoadObjectives(_projectRoot), requirement)
        {
            Text = $"NPC 出場條件 · {npc.Label}（關閉或移除條件成立時離場）",
        };
        if (editor.ShowDialog(this) != DialogResult.OK) return;
        _canvas.SetSelectedNpcPresence(editor.Requirement);
        _statusLabel.Text = $"{npc.Label} 出場條件：{EditorCanvas.DescribeNpcPresence(npc)}";
        RefreshLayers();
        RefreshSelectionUi();
    }

    internal void RunNpcSidebarSelfTest(string output)
    {
        var scene = SceneDocument.CreateForImage("npc-main-form.png", 1100, 700);
        scene.Grid.Snap = false;
        scene.Interactables.Add(new SceneInteractable { Id = "npc-editor-review", Label = "艦長對話",
            Points = new() { new(270, 420), new(560, 420), new(560, 570), new(270, 570) },
            InteractionPoints = new() { new() { X = 410, Y = 480, Facing = "N" } } });
        var background = new Bitmap(1100, 700);
        using (var graphics = Graphics.FromImage(background)) graphics.Clear(Color.FromArgb(37, 43, 52));
        _canvas.SetScene(scene, background); Application.DoEvents(); _canvas.FitToView();
        var index = _canvas.CreateNpc("captain", "SE", new PointF(410, 390), new LayerSelection(SceneLayerKind.Interactable, 0), 1.5f);
        RefreshLayers(); RefreshSelectionUi();
        NpcSelfTest.Require(index == 0 && _npcGroup.Visible && _npcScaleInput.Value == 150 && _canvas.SelectedNpc is not null,
            "MainForm selection refresh lost NPC state.");
        NpcSelfTest.Require(_layersList.Items.Cast<LayerListItem>().Any(item => item.Selection.Kind == SceneLayerKind.Npc),
            "NPC missing from layer list.");
        _npcScaleInput.Value = 125;
        _npcApplyScaleButton.PerformClick();
        NpcSelfTest.Require(_canvas.SelectedNpc?.Scale == 1.25f && _npcScaleInput.Value == 125, "Sidebar precise percent failed.");
        _npcFacePlayerCheck.Checked = false;
        NpcSelfTest.Require(_canvas.SelectedNpc is { FacePlayer: false, Breathing: true }, "Sidebar face-player option failed.");
        _canvas.SetSelectedNpcPresence(new InteractionUseRequirement { Kind = "questStage", QuestId = "Q", StageId = "Q_STAGE_01", StageMode = "UnlockFromStage" });
        RefreshSelectionUi();
        NpcSelfTest.Require(_npcPresenceButton.Text.Contains("Q S01", StringComparison.Ordinal) && _npcClearPresenceButton.Enabled,
            "Presence summary not shown.");
        NpcSelfTest.Screenshot(this, System.IO.Path.Combine(output, "npc-main-form.png"));
        // 選取互動區：側欄顯示對話對象，可改成不指定再改回來
        _canvas.SelectLayer(new LayerSelection(SceneLayerKind.Interactable, 0)); RefreshSelectionUi();
        NpcSelfTest.Require(_npcGroup.Visible && _npcBindCombo.Visible && _npcBindCombo.SelectedIndex == 1, "Interaction sidebar lost talk target.");
        _npcBindCombo.SelectedIndex = 0;
        NpcSelfTest.Require(_canvas.Document.Interactables[0].NpcId is null, "Clearing talk target failed.");
        _npcBindCombo.SelectedIndex = 1;
        NpcSelfTest.Require(_canvas.Document.Interactables[0].NpcId == _canvas.Document.NpcList[0].Id, "Binding talk target failed.");
        NpcSelfTest.Screenshot(this, System.IO.Path.Combine(output, "npc-main-form-binding.png"));
        _canvas.SelectNpc(0);
        _canvas.DeleteSelectedNodeOrShape(); RefreshSelectionUi();
        NpcSelfTest.Require(_canvas.Document.Interactables.Count == 1 && _canvas.Document.NpcList.Count == 0 &&
            _canvas.Document.Interactables[0].NpcId is null && !_npcGroup.Visible,
            "NPC delete removed parent, kept dangling talk target or stale sidebar.");
        _canvas.Undo();
        NpcSelfTest.Require(_canvas.Document.NpcList.Count == 1 && _canvas.Document.Interactables[0].NpcId == _canvas.Document.NpcList[0].Id,
            "MainForm NPC delete undo failed.");
        RunVisibilitySelfTest();
        _visibilityChecks.Single(item => item.Kind == SceneLayerKind.Interactable).Check.Checked = false;
        NpcSelfTest.Screenshot(this, System.IO.Path.Combine(output, "visibility-bar.png"));
        _visibilityChecks.Single(item => item.Kind == SceneLayerKind.Interactable).Check.Checked = true;
    }
}
