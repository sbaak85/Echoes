namespace Echoes.MapEditor;

/// <summary>
/// 劇情觸發區的「演出時間軸」編輯視窗：左邊是步驟清單（新增、刪除、複製、上下移），
/// 右邊依步驟類型顯示要填的欄位。排程規則：每個步驟在前一個步驟開始後再等「延遲」秒；
/// 勾「等它做完再往下」時，下一個步驟從它做完才開始算。
/// </summary>
internal sealed class CutsceneEditorForm : Form
{
    private sealed record Choice(string? Id, string Text)
    {
        public override string ToString() => Text;
    }

    private readonly StoryCutscene _draft;
    private readonly IReadOnlyList<SceneNpc> _npcs;
    private readonly IReadOnlyList<SceneTeleportPoint> _points;
    private readonly Func<SceneNpc, IReadOnlyList<(string Id, string Name)>> _actionsFor;
    /// <summary>3D 場景的鏡頭點；從 2D 開啟時是 null</summary>
    private readonly IReadOnlyList<(string Id, string Name)>? _cameraPoints;
    /// <summary>這段演出還沒放到 2D，不必設定 2D 的對準位置</summary>
    private readonly bool _only3D;
    private readonly ListBox _list = new() { Dock = DockStyle.Fill, IntegralHeight = false, Font = new Font("Microsoft JhengHei UI", 9.5f) };
    private readonly ComboBox _addType = new() { DropDownStyle = ComboBoxStyle.DropDownList, Width = 170 };
    private readonly TableLayoutPanel _fields = new() { Dock = DockStyle.Top, AutoSize = true, ColumnCount = 2, Padding = new Padding(0, 4, 0, 0) };
    private readonly Label _hint = new() { Dock = DockStyle.Top, AutoSize = true, MaximumSize = new Size(380, 0), ForeColor = Color.FromArgb(255, 205, 96), Padding = new Padding(0, 10, 0, 0) };
    private readonly CheckBox _lockInput = new() { Text = "演出期間鎖住操作", AutoSize = true };
    private readonly CheckBox _letterbox = new() { Text = "電影黑邊（開始滑入、結束收起）", AutoSize = true };
    private readonly CheckBox _skippable = new() { Text = "可長按跳過", AutoSize = true };
    private bool _loading;

    public StoryCutscene? Result => _draft.Steps.Count == 0 ? null : _draft.Copy();

    public CutsceneEditorForm(
        StoryCutscene? cutscene,
        IReadOnlyList<SceneNpc> npcs,
        IReadOnlyList<SceneTeleportPoint> points,
        Func<SceneNpc, IReadOnlyList<(string Id, string Name)>> actionsFor,
        IReadOnlyList<(string Id, string Name)>? cameraPoints = null,
        bool only3D = false)
    {
        _cameraPoints = cameraPoints;
        _only3D = only3D;
        _draft = cutscene?.Copy() ?? new StoryCutscene();
        _npcs = npcs;
        _points = points;
        _actionsFor = actionsFor;
        Text = "演出時間軸";
        Font = new Font("Microsoft JhengHei UI", 9);
        ClientSize = new Size(940, 620);
        MinimumSize = new Size(820, 480);
        StartPosition = FormStartPosition.CenterParent;
        MinimizeBox = false;
        BackColor = Color.FromArgb(27, 31, 38);
        ForeColor = Color.WhiteSmoke;

        var root = new TableLayoutPanel { Dock = DockStyle.Fill, Padding = new Padding(14), RowCount = 3, ColumnCount = 2 };
        root.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 55));
        root.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 45));
        root.RowStyles.Add(new RowStyle(SizeType.Absolute, 58));
        root.RowStyles.Add(new RowStyle(SizeType.Percent, 100));
        root.RowStyles.Add(new RowStyle(SizeType.Absolute, 44));

        var options = new FlowLayoutPanel { Dock = DockStyle.Fill, WrapContents = true };
        options.Controls.AddRange(new Control[] { _lockInput, _letterbox, _skippable });
        options.Controls.Add(new Label
        {
            Text = "每個步驟在「前一個步驟開始」後等延遲秒數開始；勾「等完成」的步驟，下一步從它做完才算。全部做完後自動解鎖、收黑邊、鏡頭回主角。",
            AutoSize = true, MaximumSize = new Size(900, 0), ForeColor = Color.FromArgb(184, 194, 205),
        });
        root.Controls.Add(options, 0, 0);
        root.SetColumnSpan(options, 2);
        _lockInput.Checked = _draft.LockInput;
        _letterbox.Checked = _draft.Letterbox;
        _skippable.Checked = _draft.Skippable;
        _lockInput.CheckedChanged += (_, _) => _draft.LockInput = _lockInput.Checked;
        _letterbox.CheckedChanged += (_, _) => _draft.Letterbox = _letterbox.Checked;
        _skippable.CheckedChanged += (_, _) => _draft.Skippable = _skippable.Checked;

        var left = new TableLayoutPanel { Dock = DockStyle.Fill, RowCount = 2, ColumnCount = 1 };
        left.RowStyles.Add(new RowStyle(SizeType.Percent, 100));
        left.RowStyles.Add(new RowStyle(SizeType.Absolute, 74));
        _list.BackColor = Color.FromArgb(20, 23, 29);
        _list.ForeColor = Color.FromArgb(226, 230, 234);
        _list.BorderStyle = BorderStyle.FixedSingle;
        _list.SelectedIndexChanged += (_, _) => { if (!_loading) BuildFields(); };
        left.Controls.Add(_list, 0, 0);
        var buttons = new FlowLayoutPanel { Dock = DockStyle.Fill, WrapContents = true, Padding = new Padding(0, 6, 0, 0) };
        foreach (var (type, name) in CutsceneStep.Types) _addType.Items.Add(new Choice(type, name));
        _addType.SelectedIndex = 0;
        buttons.Controls.Add(_addType);
        buttons.Controls.Add(MakeButton("新增步驟", AddStep));
        buttons.Controls.Add(MakeButton("複製", DuplicateStep));
        buttons.Controls.Add(MakeButton("刪除", RemoveStep));
        buttons.Controls.Add(MakeButton("上移", () => MoveStep(-1)));
        buttons.Controls.Add(MakeButton("下移", () => MoveStep(1)));
        left.Controls.Add(buttons, 0, 1);
        root.Controls.Add(left, 0, 1);

        var right = new Panel { Dock = DockStyle.Fill, AutoScroll = true, Padding = new Padding(14, 0, 0, 0) };
        _fields.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 120));
        _fields.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 250));
        right.Controls.Add(_hint);
        right.Controls.Add(_fields);
        root.Controls.Add(right, 1, 1);

        var footer = new FlowLayoutPanel { Dock = DockStyle.Fill, FlowDirection = FlowDirection.RightToLeft };
        var accept = new Button { Text = "套用", DialogResult = DialogResult.OK, Width = 100, Height = 30 };
        var cancel = new Button { Text = "取消", DialogResult = DialogResult.Cancel, Width = 100, Height = 30 };
        var clear = MakeButton("清除全部步驟", () =>
        {
            if (_draft.Steps.Count == 0) return;
            if (MessageBox.Show(this, "清除這個觸發區的所有演出步驟？", "演出時間軸", MessageBoxButtons.OKCancel) != DialogResult.OK) return;
            _draft.Steps.Clear();
            RefreshList(-1);
        });
        footer.Controls.AddRange(new Control[] { accept, cancel, clear });
        root.Controls.Add(footer, 0, 2);
        root.SetColumnSpan(footer, 2);
        AcceptButton = accept;
        CancelButton = cancel;
        Controls.Add(root);
        RefreshList(_draft.Steps.Count > 0 ? 0 : -1);
    }

    private static Button MakeButton(string text, Action onClick)
    {
        var button = new Button { Text = text, AutoSize = true, Height = 28, FlatStyle = FlatStyle.Flat, ForeColor = Color.WhiteSmoke };
        button.Click += (_, _) => onClick();
        return button;
    }

    private CutsceneStep? Selected => _list.SelectedIndex >= 0 && _list.SelectedIndex < _draft.Steps.Count
        ? _draft.Steps[_list.SelectedIndex] : null;

    private void RefreshList(int select)
    {
        _loading = true;
        try
        {
            _list.Items.Clear();
            for (var index = 0; index < _draft.Steps.Count; index++)
                _list.Items.Add($"{index + 1,2}. {_draft.Steps[index].Describe()}");
            _list.SelectedIndex = select >= 0 && select < _list.Items.Count ? select : -1;
        }
        finally { _loading = false; }
        BuildFields();
    }

    private void RefreshSelectedText()
    {
        if (Selected is not { } step) return;
        _loading = true;
        try { _list.Items[_list.SelectedIndex] = $"{_list.SelectedIndex + 1,2}. {step.Describe()}"; }
        finally { _loading = false; }
        UpdateHint(step);
    }

    /// <summary>新增步驟：常用欄位先給預設值，讓存檔的 JSON 一看就懂</summary>
    internal CutsceneStep CreateStep(string type)
    {
        var step = new CutsceneStep { Type = type };
        var npc = _npcs.FirstOrDefault();
        switch (type)
        {
            case "wait": step.Wait = true; step.DurationSeconds = 1; break;
            case "dialogue": step.Wait = true; break;
            case "cameraMove":
                step.Target = npc is null ? "player" : "npc"; step.NpcId = npc?.Id; step.DurationSeconds = 1; step.Zoom = 1; break;
            case "cameraReturn": step.Wait = true; step.DurationSeconds = 1; break;
            case "cameraShake": step.Amplitude = 6; step.DurationSeconds = 0.6f; step.Count = 6; break;
            case "npcAction":
                step.Wait = true; step.NpcId = npc?.Id;
                step.ActionId = npc is null ? null : _actionsFor(npc).FirstOrDefault().Id;
                break;
            case "npcWalk": step.Wait = true; step.NpcId = npc?.Id; break;
            case "npcFace": step.NpcId = npc?.Id; step.Facing = "S"; break;
            case "npcVisible": step.NpcId = npc?.Id; step.Visible = false; step.DurationSeconds = 0.6f; break;
            case "playerFace": step.Facing = "S"; break;
            case "fadeToBlack": case "fadeFromBlack": step.Wait = true; step.DurationSeconds = 0.8f; break;
            case "flashWhite": step.DurationSeconds = 0.4f; break;
            case "letterbox": step.Visible = true; step.DurationSeconds = 0.5f; break;
            case "subtitle": step.Wait = true; step.Text = ""; step.DurationSeconds = 0.6f; step.HoldSeconds = 2; break;
            case "setFlag": step.Value = true; break;
        }
        return step;
    }

    internal void AddStep(string type)
    {
        var index = _list.SelectedIndex >= 0 ? _list.SelectedIndex + 1 : _draft.Steps.Count;
        _draft.Steps.Insert(index, CreateStep(type));
        RefreshList(index);
    }

    private void AddStep()
    {
        if (_addType.SelectedItem is Choice { Id: { } type }) AddStep(type);
    }

    private void DuplicateStep()
    {
        if (Selected is not { } step) return;
        var index = _list.SelectedIndex + 1;
        _draft.Steps.Insert(index, step.Copy());
        RefreshList(index);
    }

    private void RemoveStep()
    {
        if (Selected is null) return;
        var index = _list.SelectedIndex;
        _draft.Steps.RemoveAt(index);
        RefreshList(Math.Min(index, _draft.Steps.Count - 1));
    }

    private void MoveStep(int offset)
    {
        var index = _list.SelectedIndex;
        var target = index + offset;
        if (Selected is not { } step || target < 0 || target >= _draft.Steps.Count) return;
        _draft.Steps.RemoveAt(index);
        _draft.Steps.Insert(target, step);
        RefreshList(target);
    }

    // ── 右側欄位 ──
    private void BuildFields()
    {
        _fields.SuspendLayout();
        foreach (Control control in _fields.Controls) control.Dispose();
        _fields.Controls.Clear();
        _fields.RowStyles.Clear();
        _fields.RowCount = 0;
        var step = Selected;
        if (step is null)
        {
            AddRow("", new Label { Text = "選取左邊的步驟，或新增一個步驟。", AutoSize = true, ForeColor = Color.FromArgb(184, 194, 205) });
            _hint.Text = "";
            _fields.ResumeLayout();
            return;
        }
        AddRow("類型", new Label { Text = CutsceneStep.TypeName(step.Type), AutoSize = true, Font = new Font(Font, FontStyle.Bold), Padding = new Padding(0, 4, 0, 0) });
        AddNumber("延遲（秒）", step.DelaySeconds, 0, 600, 0.1m, value => step.DelaySeconds = value);
        AddCheck("等它做完再往下", step.Wait, value => step.Wait = value);
        switch (step.Type)
        {
            case "wait":
                AddNumber("等待（秒）", step.DurationSeconds ?? 1, 0, 600, 0.1m, value => step.DurationSeconds = value);
                break;
            case "dialogue":
                AddText("對話 ID", step.DialogueId, value => step.DialogueId = value);
                break;
            case "cameraMove":
                AddCombo("對準", new[] { new Choice("npc", "NPC"), new Choice("point", _cameraPoints is null ? "標記點（傳送點）／座標" : "鏡頭點／標記點"), new Choice("player", "主角") },
                    step.Target ?? "player", value => { step.Target = value; BuildFieldsLater(); });
                if (step.Target == "npc")
                {
                    AddNpc(step);
                    AddCheck("持續跟著 NPC", step.Follow, value => step.Follow = value);
                }
                else if (step.Target == "point")
                {
                    if (_cameraPoints is not null)
                    {
                        var spots = new List<Choice> { new(null, "（不使用）") };
                        spots.AddRange(_cameraPoints.Select(point => new Choice(point.Id, $"{point.Name}（{point.Id}）")));
                        AddCombo("3D 鏡頭點", spots, step.Point3dId, value => { step.Point3dId = value; BuildFieldsLater(); });
                        if (_only3D && !string.IsNullOrEmpty(step.Point3dId)) goto framing;
                    }
                    var choices = new List<Choice> { new(null, _only3D ? "（未指定）" : "（用下面的座標）") };
                    choices.AddRange(_points.Select(point => new Choice(point.Id, $"{point.Label}（{point.Id}）")));
                    AddCombo(_cameraPoints is null || _only3D ? "標記點" : "2D 標記點", choices, step.PointId, value => { step.PointId = value; BuildFieldsLater(); });
                    if (string.IsNullOrEmpty(step.PointId) && !_only3D)
                    {
                        AddNumber("X", step.X ?? 0, -100000, 100000, 5, value => step.X = value);
                        AddNumber("Y", step.Y ?? 0, -100000, 100000, 5, value => step.Y = value);
                    }
                }
                framing:
                AddNumber("移動時間（秒）", step.DurationSeconds ?? 1, 0, 60, 0.1m, value => step.DurationSeconds = value);
                AddNumber("縮放 ×", step.Zoom ?? 1, 1, 2.5m, 0.05m, value => step.Zoom = value);
                break;
            case "cameraReturn":
                AddNumber("移動時間（秒）", step.DurationSeconds ?? 1, 0, 60, 0.1m, value => step.DurationSeconds = value);
                break;
            case "cameraShake":
                AddNumber("強度（px）", step.Amplitude ?? 6, 0, 80, 1, value => step.Amplitude = value);
                AddNumber("秒數", step.DurationSeconds ?? 0.6f, 0.05m, 30, 0.05m, value => step.DurationSeconds = value);
                AddNumber("來回次數", step.Count ?? 6, 1, 60, 1, value => step.Count = (int)value);
                break;
            case "npcAction":
                AddNpc(step, rebuild: true);
                var npc = FindNpc(step.NpcId);
                var actions = npc is null ? new List<Choice>() : _actionsFor(npc).Select(action => new Choice(action.Id, action.Name)).ToList();
                AddCombo("動作", actions, step.ActionId, value => step.ActionId = value);
                AddCheck("循環播放", step.Loop, value => step.Loop = value);
                AddCheck("立即打斷目前動作", step.Interrupt, value => step.Interrupt = value);
                break;
            case "npcWalk":
                AddNpc(step);
                break;
            case "npcFace":
                AddNpc(step);
                AddFacing(step);
                break;
            case "npcVisible":
                AddNpc(step);
                AddCombo("顯示", new[] { new Choice("show", "出現"), new Choice("hide", "消失") }, step.Visible == false ? "hide" : "show",
                    value => step.Visible = value != "hide");
                AddNumber("淡入／淡出（秒）", step.DurationSeconds ?? 0, 0, 30, 0.1m, value => step.DurationSeconds = value);
                break;
            case "playerFace":
                AddFacing(step);
                break;
            case "fadeToBlack":
            case "fadeFromBlack":
            case "flashWhite":
                AddNumber("秒數", step.DurationSeconds ?? 0.8f, 0, 30, 0.1m, value => step.DurationSeconds = value);
                break;
            case "letterbox":
                AddCombo("黑邊", new[] { new Choice("show", "滑入"), new Choice("hide", "收起") }, step.Visible == false ? "hide" : "show",
                    value => step.Visible = value != "hide");
                AddNumber("秒數", step.DurationSeconds ?? 0.5f, 0, 10, 0.1m, value => step.DurationSeconds = value);
                break;
            case "subtitle":
                AddText("字幕（可換行）", step.Text, value => step.Text = value, multiline: true);
                AddNumber("淡入／淡出（秒）", step.DurationSeconds ?? 0.6f, 0, 10, 0.1m, value => step.DurationSeconds = value);
                AddNumber("停留（秒）", step.HoldSeconds ?? 2, 0, 60, 0.1m, value => step.HoldSeconds = value);
                break;
            case "audio":
                AddText("音效事件名稱", step.EventName, value => step.EventName = value);
                break;
            case "bgm":
                AddText("BGM 事件 ID", step.EventId, value => step.EventId = value);
                AddCheck("解除這個事件", step.Clear, value => step.Clear = value);
                break;
            case "setFlag":
                AddText("旗標 ID", step.FlagId, value => step.FlagId = value);
                AddCheck("設為 true", step.Value != false, value => step.Value = value);
                break;
            case "startQuest":
                AddText("任務 ID", step.QuestId, value => step.QuestId = value);
                break;
            case "activateObjective":
                AddText("任務目標 ID", step.ObjectiveId, value => step.ObjectiveId = value);
                break;
        }
        _fields.ResumeLayout();
        UpdateHint(step);
    }

    private void BuildFieldsLater() => BeginInvoke(new Action(() => { RefreshSelectedText(); BuildFields(); }));

    private SceneNpc? FindNpc(string? id) => id is null ? null : _npcs.FirstOrDefault(npc => npc.Id == id);

    private void UpdateHint(CutsceneStep step)
    {
        var npc = FindNpc(step.NpcId);
        var hints = new List<string>();
        if (step.Type is "cameraMove" or "npcAction" or "npcWalk" or "npcFace" or "npcVisible" &&
            (step.Type != "cameraMove" || step.Target == "npc") && npc is null)
            hints.Add("請選擇 NPC。");
        if (step.Type == "npcWalk" && npc is not null)
        {
            if (npc.WalkPath is null) hints.Add("這個 NPC 沒有移動路線。");
            else if (!npc.WalkPath.StartByCutscene)
                hints.Add("這個 NPC 的路線沒有勾「由劇情演出出發」，它會依原本的出發條件自己出發；要等演出才走，請在 NPC 側欄勾選。");
        }
        if (step.Type == "npcAction" && string.IsNullOrEmpty(step.ActionId)) hints.Add("請選擇動作（角色沒有動作圖時清單是空的）。");
        if (step.Type == "dialogue" && string.IsNullOrWhiteSpace(step.DialogueId)) hints.Add("請填對話 ID。");
        if (step.Type == "wait" && !step.Wait) hints.Add("「等待」沒勾「等它做完再往下」時不會延後後面的步驟。");
        if (step.Type == "cameraMove" && step.Target == "npc" && step.Follow)
            hints.Add("跟隨會一直持續到下一個鏡頭步驟（或演出結束自動回到主角）。");
        if (step.Type == "cameraMove" && step.Target == "point" && _cameraPoints is not null)
        {
            if (string.IsNullOrEmpty(step.Point3dId))
                hints.Add(_cameraPoints.Count == 0 ? "這個 3D 場景還沒有鏡頭點；用工具列的「鏡頭點」放一個，就能在這裡選。" : "沒有選 3D 鏡頭點時，3D 會用標記點；兩個都沒有就略過這一步。");
            else if (!_only3D && string.IsNullOrEmpty(step.PointId) && step.X is null && step.Y is null)
                hints.Add("2D 版還沒設定對準位置，2D 遊戲會對著主角；要對準別處，請選 2D 標記點或填座標。");
        }
        _hint.Text = string.Join("\n", hints);
    }

    private void AddRow(string label, Control control)
    {
        var row = _fields.RowCount++;
        _fields.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        _fields.Controls.Add(new Label { Text = label, AutoSize = true, ForeColor = Color.FromArgb(184, 194, 205), Padding = new Padding(0, 6, 0, 0) }, 0, row);
        control.Margin = new Padding(0, 2, 0, 4);
        _fields.Controls.Add(control, 1, row);
    }

    private void AddNumber(string label, float value, decimal minimum, decimal maximum, decimal increment, Action<float> apply)
    {
        var input = new NumericUpDown
        {
            Minimum = minimum, Maximum = maximum, Increment = increment, DecimalPlaces = increment < 1 ? 2 : 0, Width = 120,
            Value = Math.Clamp((decimal)value, minimum, maximum),
        };
        input.ValueChanged += (_, _) => { apply((float)input.Value); RefreshSelectedText(); };
        AddRow(label, input);
    }

    private void AddCheck(string label, bool value, Action<bool> apply)
    {
        var check = new CheckBox { Text = label, AutoSize = true, Checked = value };
        check.CheckedChanged += (_, _) => { apply(check.Checked); RefreshSelectedText(); };
        AddRow("", check);
    }

    private void AddText(string label, string? value, Action<string?> apply, bool multiline = false)
    {
        var box = new TextBox
        {
            Width = 240, Text = (value ?? "").Replace("\n", "\r\n"), Multiline = multiline, Height = multiline ? 76 : 24,
            ScrollBars = multiline ? ScrollBars.Vertical : ScrollBars.None, AcceptsReturn = multiline,
        };
        box.TextChanged += (_, _) =>
        {
            var text = box.Text.Replace("\r\n", "\n").Trim();
            apply(text.Length == 0 ? null : text);
            RefreshSelectedText();
        };
        AddRow(label, box);
    }

    private void AddCombo(string label, IEnumerable<Choice> choices, string? selected, Action<string?> apply)
    {
        var combo = new ComboBox { DropDownStyle = ComboBoxStyle.DropDownList, Width = 240 };
        foreach (var choice in choices) combo.Items.Add(choice);
        var index = combo.Items.Cast<Choice>().ToList().FindIndex(choice => choice.Id == selected);
        if (index < 0 && combo.Items.Count > 0 && selected is not null)
        {
            combo.Items.Add(new Choice(selected, $"{selected}（找不到）"));
            index = combo.Items.Count - 1;
        }
        combo.SelectedIndex = index < 0 && combo.Items.Count > 0 ? 0 : index;
        if (index < 0 && combo.SelectedItem is Choice first) apply(first.Id);
        combo.SelectedIndexChanged += (_, _) =>
        {
            if (combo.SelectedItem is Choice choice) { apply(choice.Id); RefreshSelectedText(); }
        };
        AddRow(label, combo);
    }

    private void AddNpc(CutsceneStep step, bool rebuild = false) =>
        AddCombo("NPC", _npcs.Select(npc => new Choice(npc.Id, $"{npc.Label}（{npc.Id}）")), step.NpcId, value =>
        {
            step.NpcId = value;
            if (rebuild) BuildFieldsLater();
        });

    private void AddFacing(CutsceneStep step) =>
        AddCombo("面向", SceneNpc.Directions.Select(direction => new Choice(direction, direction)), step.Facing ?? "S",
            value => step.Facing = value);
}
