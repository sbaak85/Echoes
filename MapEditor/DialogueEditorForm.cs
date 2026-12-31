namespace Echoes.MapEditor;

public sealed class DialogueEditorForm : Form
{
    private const string AddSpeakerOption = "＋ 新增發話者…";
    // 下拉選單中的明確「旁白」選項；選取後實際儲存為空白發話者。
    internal const string NarrationOption = "（旁白／無發話者）";
    private const string NarrationPlaceholder = "— 旁白 —";
    private const string DefaultNewLineSpeaker = "Sbaak";
    // 遊戲對話框每頁約 96 字（app/dialogue-player.ts splitDialoguePages）。
    internal const int DialoguePageCharacters = 96;
    private const int LineIdColumnIndex = 0;
    private const int SpeakerColumnIndex = 1;
    private const int TextColumnIndex = 2;
    private const int GroupColumnIndex = 3;
    private const int WeightColumnIndex = 4;
    private const int CharCountColumnIndex = 5;
    // 「鏡頭拉近」只在章節段落模式顯示；其他模式隱藏，但既有的值會原樣保留。
    // 台詞表格與「對話選項」表格都有這兩欄，位置不同，用名稱取用
    private const string CameraZoomColumn = "cameraZoom";
    private const string CameraZoomPercentColumn = "cameraZoomPercent";
    // 本次執行期間記住使用者調整過的視窗寬度。
    private static int? s_rememberedWidth;
    private readonly List<string> _knownSpeakers;
    private readonly Label _copyFeedback = new()
    {
        AutoSize = true,
        ForeColor = Color.FromArgb(145, 235, 221),
        Margin = new Padding(12, 8, 4, 0),
    };
    private readonly System.Windows.Forms.Timer _copyFeedbackTimer = new() { Interval = 2200 };
    private readonly TabControl _tabs = new();
    private readonly DataGridView _successGrid = new();
    private readonly DataGridView _failureGrid = new();
    private readonly DataGridView _survivalFailureGrid = new();
    private readonly DataGridView _completionGrid = new();
    private readonly DataGridViewComboBoxColumn _successSpeakerColumn = new();
    private readonly DataGridViewComboBoxColumn _failureSpeakerColumn = new();
    private readonly DataGridViewComboBoxColumn _survivalFailureSpeakerColumn = new();
    private readonly DataGridViewComboBoxColumn _completionSpeakerColumn = new();
    // 「對話選項」頁（只在互動／出入口的對話編輯中出現；章節段落模式會移除這頁）
    private const string ChoiceActionContinueText = "繼續互動";
    private const string ChoiceActionCancelText = "結束、不互動";
    private readonly DataGridView _choiceGrid = new();
    private readonly DataGridViewComboBoxColumn _choiceSpeakerColumn = new();
    private readonly List<Button> _lineButtons = new();
    private readonly DialogueChoice? _originalChoice;
    private TabPage? _choicePage;
    private readonly NumericUpDown _successDelayInput = CreateDelayInput();
    private readonly NumericUpDown _failureDelayInput = CreateDelayInput();
    private readonly NumericUpDown _survivalFailureDelayInput = CreateDelayInput();
    private readonly NumericUpDown _completionDelayInput = CreateDelayInput();
    private readonly CheckBox _skipSuccessDialogue = new()
    {
        Text = "成功時不播放腳本／直接結算",
        AutoSize = true,
        ForeColor = Color.FromArgb(226, 230, 234),
    };
    private readonly List<string> _speakers;
    private readonly Dictionary<DataGridView, HashSet<int>> _selectedRows = new();
    private bool _syncingSelection;
    private readonly Dictionary<DataGridView, string> _lineIdPrefixes = new();
    private readonly string _lineIdPrefix;
    private bool _handlingSpeakerChoice;

    public DialogueScript SuccessDialogue { get; private set; }
    /// <summary>按「上一組／下一組」關閉時為 -1／+1（內容已照「儲存腳本」寫回）；其他情況為 0。</summary>
    public int SectionNavigationOffset { get; private set; }
    private readonly Button _previousSectionButton = CreateButton("▲ 上一組", (_, _) => { });
    private readonly Button _nextSectionButton = CreateButton("▼ 下一組", (_, _) => { });
    private readonly ToolTip _sectionNavigationTip = new();
    public DialogueScript FailureDialogue { get; private set; }
    public DialogueScript? SurvivalFailureDialogue { get; private set; }
    public DialogueScript? CompletionDialogue { get; private set; }
    public bool SkipSuccessDialogue { get; private set; }

    private DataGridView ActiveGrid => _tabs.SelectedIndex switch
    {
        1 => _failureGrid,
        2 => _survivalFailureGrid,
        3 => _completionGrid,
        _ => _successGrid,
    };

    public DialogueEditorForm(
        DialogueScript successDialogue,
        DialogueScript failureDialogue,
        DialogueScript? survivalFailureDialogue,
        DialogueScript? completionDialogue,
        bool skipSuccessDialogue = false,
        string? lineIdPrefix = null,
        IEnumerable<string>? knownSpeakers = null)
    {
        Text = "對話腳本編輯器";
        StartPosition = FormStartPosition.CenterParent;
        var workingArea = Screen.FromPoint(Cursor.Position).WorkingArea;
        MinimumSize = new Size(Math.Min(980, workingArea.Width), 460);
        ClientSize = new Size(1188, 612);
        if (s_rememberedWidth is int rememberedWidth) Width = rememberedWidth;
        Width = Math.Min(Width, workingArea.Width);
        Height = Math.Min(Height, workingArea.Height);
        KeyPreview = true;
        BackColor = Color.FromArgb(25, 28, 34);
        ForeColor = Color.FromArgb(226, 230, 234);

        SuccessDialogue = successDialogue.Clone();
        FailureDialogue = failureDialogue.Clone();
        SurvivalFailureDialogue = survivalFailureDialogue?.Clone();
        CompletionDialogue = completionDialogue?.Clone();
        SkipSuccessDialogue = skipSuccessDialogue;
        _lineIdPrefix = NormalizeLineIdPrefix(lineIdPrefix);
        _skipSuccessDialogue.Checked = skipSuccessDialogue;
        var editableSurvivalFailureDialogue = SurvivalFailureDialogue ?? new DialogueScript();
        var editableCompletionDialogue = CompletionDialogue ?? new DialogueScript();
        _speakers = SuccessDialogue.Speakers
            .Concat(FailureDialogue.Speakers)
            .Concat(editableSurvivalFailureDialogue.Speakers)
            .Concat(editableCompletionDialogue.Speakers)
            .Concat(SuccessDialogue.Lines.Select(line => line.Speaker))
            .Concat(FailureDialogue.Lines.Select(line => line.Speaker))
            .Concat(editableSurvivalFailureDialogue.Lines.Select(line => line.Speaker))
            .Concat(editableCompletionDialogue.Lines.Select(line => line.Speaker))
            .Concat(SuccessDialogue.Choice?.Options.SelectMany(option => option.ReplyLines).Select(line => line.Speaker)
                ?? Enumerable.Empty<string>())
            .Where(speaker => !string.IsNullOrWhiteSpace(speaker))
            .Select(speaker => speaker.Trim())
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();
        if (!_speakers.Contains("Sbaak", StringComparer.OrdinalIgnoreCase))
        {
            _speakers.Insert(0, "Sbaak");
        }
        if (!_speakers.Contains("Echo", StringComparer.OrdinalIgnoreCase))
        {
            _speakers.Insert(Math.Min(1, _speakers.Count), "Echo");
        }
        // 其他段落／場景用過的發話者只放進下拉選單，避免手打出名稱變體；
        // 實際使用時才會寫入這段對話的 Speakers 清單。
        _knownSpeakers = CollectSpeakerNames(knownSpeakers ?? Array.Empty<string>())
            .Where(speaker => !_speakers.Contains(speaker, StringComparer.OrdinalIgnoreCase))
            .ToList();

        EnsureDialogueHasLine(SuccessDialogue, "...");
        EnsureDialogueHasLine(FailureDialogue, "目前無法使用。");
        _successDelayInput.Value = (decimal)Math.Clamp(
            SuccessDialogue.CharacterDelaySeconds,
            0,
            2);
        _failureDelayInput.Value = (decimal)Math.Clamp(
            FailureDialogue.CharacterDelaySeconds,
            0,
            2);
        _survivalFailureDelayInput.Value = (decimal)Math.Clamp(
            editableSurvivalFailureDialogue.CharacterDelaySeconds,
            0,
            2);
        _completionDelayInput.Value = (decimal)Math.Clamp(
            editableCompletionDialogue.CharacterDelaySeconds,
            0,
            2);

        ConfigureGrid(
            _successGrid,
            _successSpeakerColumn,
            SuccessDialogue.Lines,
            $"{_lineIdPrefix}-line");
        ConfigureGrid(
            _failureGrid,
            _failureSpeakerColumn,
            FailureDialogue.Lines,
            $"{_lineIdPrefix}-failure-line");
        ConfigureGrid(
            _survivalFailureGrid,
            _survivalFailureSpeakerColumn,
            editableSurvivalFailureDialogue.Lines,
            $"{_lineIdPrefix}-survival-failure-line");
        ConfigureGrid(
            _completionGrid,
            _completionSpeakerColumn,
            editableCompletionDialogue.Lines,
            $"{_lineIdPrefix}-completion-line");

        _tabs.Dock = DockStyle.Fill;
        _tabs.Padding = new Point(18, 7);
        var successPage = CreateDialoguePage(
            "可互動時的對話",
            "條件成立並開始互動時播放；對話結束後才會執行互動。",
            _successGrid,
            _successDelayInput,
            _skipSuccessDialogue);
        var failurePage = CreateDialoguePage(
            "不可互動時的對話",
            "缺少道具、任務／章節條件未達或每日次數用完時播放；不會結算互動。",
            _failureGrid,
            _failureDelayInput);
        var survivalFailurePage = CreateDialoguePage(
            "生存條件不足時的對話",
            "體力、飢餓、口渴或精神門檻不足時播放；留空則沿用不可互動時的對話。",
            _survivalFailureGrid,
            _survivalFailureDelayInput);
        var completionPage = CreateDialoguePage(
            "互動成功完成後的對話",
            "互動效果、次數與獎勵結算完成後播放；可留空以直接結束。",
            _completionGrid,
            _completionDelayInput);
        _tabs.TabPages.Add(successPage);
        _tabs.TabPages.Add(failurePage);
        _tabs.TabPages.Add(survivalFailurePage);
        _tabs.TabPages.Add(completionPage);
        _originalChoice = SuccessDialogue.Choice?.Clone();
        ConfigureChoiceGrid(SuccessDialogue.Choice);
        _choicePage = CreateChoicePage();
        _tabs.TabPages.Add(_choicePage);
        _tabs.SelectedIndex = 0;

        var buttons = new FlowLayoutPanel
        {
            Dock = DockStyle.Bottom,
            Height = 52,
            Padding = new Padding(8),
            FlowDirection = FlowDirection.LeftToRight,
            BackColor = Color.FromArgb(31, 35, 42),
        };
        _lineButtons.AddRange(new[]
        {
            CreateButton("新增一句", (_, _) => AddLine()),
            CreateButton("綁定為抽選群組", (_, _) => BindRandomGroup()),
            CreateButton("解除抽選群組", (_, _) => UnbindRandomGroup()),
            CreateButton("刪除", (_, _) => DeleteLine()),
            CreateButton("上移", (_, _) => MoveLine(-1)),
            CreateButton("下移", (_, _) => MoveLine(1)),
            CreateButton("複製 Line ID", (_, _) => CopyCurrentLineId()),
        });
        foreach (var lineButton in _lineButtons) buttons.Controls.Add(lineButton);
        // 台詞用的按鈕只作用在台詞表格；切到「對話選項」頁時停用，改用該頁自己的按鈕
        _tabs.SelectedIndexChanged += (_, _) =>
        {
            var onChoicePage = _choicePage is not null && _tabs.SelectedTab == _choicePage;
            foreach (var lineButton in _lineButtons) lineButton.Enabled = !onChoicePage;
        };

        var cancel = CreateButton("取消", (_, _) => DialogResult = DialogResult.Cancel);
        var save = CreateButton("儲存腳本 (Ctrl+S)", (_, _) => SaveDialogues());
        cancel.Margin = new Padding(26, 0, 4, 0);
        buttons.Controls.Add(cancel);
        buttons.Controls.Add(save);
        // 切換到同一區塊的上一組／下一組對話（由呼叫端以 EnableSectionNavigation 開啟）
        _previousSectionButton.Margin = new Padding(26, 0, 4, 0);
        _previousSectionButton.Visible = false;
        _nextSectionButton.Visible = false;
        _previousSectionButton.Click += (_, _) => NavigateSection(-1);
        _nextSectionButton.Click += (_, _) => NavigateSection(1);
        buttons.Controls.Add(_previousSectionButton);
        buttons.Controls.Add(_nextSectionButton);
        buttons.Controls.Add(_copyFeedback);
        _copyFeedbackTimer.Tick += (_, _) =>
        {
            _copyFeedbackTimer.Stop();
            _copyFeedback.Text = "";
        };

        Controls.Add(_tabs);
        Controls.Add(buttons);
        AcceptButton = save;
        CancelButton = cancel;
        Shown += (_, _) =>
        {
            FitWidthToContent();
            FitHeightToContent(growOnly: false);
        };
        FormClosed += (_, _) =>
        {
            if (WindowState == FormWindowState.Normal) s_rememberedWidth = Width;
            _copyFeedbackTimer.Dispose();
        };
    }

    public DialogueEditorForm(
        DialogueScript dialogue,
        string sectionName,
        string hintText,
        string? sectionId = null,
        IEnumerable<string>? knownSpeakers = null)
        : this(dialogue, DialogueScript.CreateFailureDefault(), null, null, false, sectionId, knownSpeakers)
    {
        Text = $"章節對話腳本編輯器 · {sectionName}";
        _skipSuccessDialogue.Visible = false;
        while (_tabs.TabPages.Count > 1)
        {
            _tabs.TabPages.RemoveAt(_tabs.TabPages.Count - 1);
        }
        _tabs.TabPages[0].Text = sectionName;
        var hint = _tabs.TabPages[0]
            .Controls
            .Cast<Control>()
            .SelectMany(EnumerateControls)
            .OfType<Label>()
            .FirstOrDefault();
        if (hint is not null) hint.Text = hintText;
    }

    private static IEnumerable<Control> EnumerateControls(Control control)
    {
        foreach (Control child in control.Controls)
        {
            yield return child;
            foreach (var descendant in EnumerateControls(child)) yield return descendant;
        }
    }

    private static NumericUpDown CreateDelayInput() => new()
    {
        Minimum = 0,
        Maximum = 2,
        DecimalPlaces = 2,
        Increment = 0.01M,
        Width = 76,
        BackColor = Color.FromArgb(18, 21, 27),
        ForeColor = Color.WhiteSmoke,
    };

    private void ConfigureGrid(
        DataGridView grid,
        DataGridViewComboBoxColumn speakerColumn,
        IEnumerable<DialogueLine> lines,
        string lineIdPrefix)
    {
        var editableLines = lines.ToList();
        EnsureLineIds(editableLines, lineIdPrefix);
        _lineIdPrefixes[grid] = lineIdPrefix;
        grid.Dock = DockStyle.Fill;
        grid.AllowUserToAddRows = false;
        grid.AllowUserToDeleteRows = false;
        // 列高依文案自動調整，避免超過三行的台詞被截掉而看不到。
        grid.AllowUserToResizeRows = false;
        grid.AutoSizeRowsMode = DataGridViewAutoSizeRowsMode.AllCells;
        grid.ClipboardCopyMode = DataGridViewClipboardCopyMode.Disable;
        grid.AutoGenerateColumns = false;
        grid.BackgroundColor = Color.FromArgb(18, 21, 27);
        grid.BorderStyle = BorderStyle.None;
        grid.GridColor = Color.FromArgb(58, 64, 73);
        grid.RowHeadersVisible = false;
        grid.SelectionMode = DataGridViewSelectionMode.FullRowSelect;
        grid.MultiSelect = true;
        grid.EditMode = DataGridViewEditMode.EditOnEnter;
        grid.DefaultCellStyle.BackColor = Color.FromArgb(27, 30, 37);
        grid.DefaultCellStyle.ForeColor = Color.WhiteSmoke;
        grid.DefaultCellStyle.SelectionBackColor = Color.FromArgb(43, 94, 91);
        grid.DefaultCellStyle.SelectionForeColor = Color.White;
        grid.DefaultCellStyle.WrapMode = DataGridViewTriState.True;
        grid.ColumnHeadersDefaultCellStyle.BackColor = Color.FromArgb(37, 41, 49);
        grid.ColumnHeadersDefaultCellStyle.ForeColor = Color.WhiteSmoke;
        grid.EnableHeadersVisualStyles = false;
        grid.RowTemplate.Height = 40;
        grid.RowTemplate.MinimumHeight = 36;

        grid.Columns.Add(new DataGridViewTextBoxColumn
        {
            Name = "lineId",
            HeaderText = "Line ID（唯讀）",
            Width = 210,
            ReadOnly = true,
            SortMode = DataGridViewColumnSortMode.NotSortable,
        });
        speakerColumn.Name = "speaker";
        speakerColumn.HeaderText = "發話者（空白＝旁白）";
        speakerColumn.ToolTipText = "選「" + NarrationOption + "」或清空即為旁白；可直接輸入新名字。";
        speakerColumn.Width = 190;
        speakerColumn.SortMode = DataGridViewColumnSortMode.NotSortable;
        speakerColumn.FlatStyle = FlatStyle.Flat;
        speakerColumn.DisplayStyle = DataGridViewComboBoxDisplayStyle.ComboBox;
        grid.Columns.Add(speakerColumn);
        grid.Columns.Add(new DataGridViewTextBoxColumn
        {
            Name = "text",
            HeaderText = "文案內容",
            AutoSizeMode = DataGridViewAutoSizeColumnMode.Fill,
            SortMode = DataGridViewColumnSortMode.NotSortable,
            // 編輯框貼滿整格（內建行為會把多行編輯框往下置中，在部分縮放比例下文字掉出格子而看起來一片黑）
            CellTemplate = new DialogueTextCell(),
        });
        grid.Columns.Add(new DataGridViewTextBoxColumn
        {
            Name = "randomGroup",
            HeaderText = "抽選群組",
            Width = 112,
            ReadOnly = true,
            SortMode = DataGridViewColumnSortMode.NotSortable,
        });
        grid.Columns.Add(new DataGridViewTextBoxColumn
        {
            Name = "weight",
            HeaderText = "權重",
            Width = 68,
            SortMode = DataGridViewColumnSortMode.NotSortable,
        });
        grid.Columns.Add(new DataGridViewTextBoxColumn
        {
            Name = "charCount",
            HeaderText = "字數",
            Width = 76,
            ReadOnly = true,
            SortMode = DataGridViewColumnSortMode.NotSortable,
            ToolTipText = $"遊戲對話框每頁約 {DialoguePageCharacters} 字，超過會自動分頁。",
        });
        AddCameraZoomColumns(grid);

        foreach (var line in editableLines)
        {
            var rowIndex = grid.Rows.Add(
                line.LineId,
                string.IsNullOrWhiteSpace(line.Speaker) ? null : line.Speaker,
                line.Text,
                GetGroupDisplayName(line.RandomGroupId),
                line.RandomGroupId is null ? null : Math.Clamp(line.Weight ?? 1, 1, 999));
            SetCameraZoom(grid.Rows[rowIndex], line.CameraZoomPercent);
            grid.Rows[rowIndex].Tag = string.IsNullOrWhiteSpace(line.RandomGroupId)
                ? null
                : line.RandomGroupId.Trim();
        }
        _selectedRows[grid] = new HashSet<int>();
        grid.CurrentCellDirtyStateChanged += (_, _) =>
        {
            if (grid.IsCurrentCellDirty && grid.CurrentCell is DataGridViewComboBoxCell or DataGridViewCheckBoxCell)
            {
                grid.CommitEdit(DataGridViewDataErrorContexts.Commit);
            }
        };
        grid.CellValueChanged += GridOnCellValueChanged;
        grid.CellMouseDown += GridOnCellMouseDown;
        grid.SelectionChanged += GridOnSelectionChanged;
        grid.MouseUp += (_, _) => SyncGridSelection(grid);
        grid.CellMouseUp += GridOnCellMouseUp;
        grid.CellBeginEdit += GridOnCellBeginEdit;
        grid.CellParsing += GridOnCellParsing;
        grid.CellValidating += GridOnCellValidating;
        grid.CellEndEdit += GridOnCellEndEdit;
        grid.CellDoubleClick += GridOnCellDoubleClick;
        grid.CellPainting += GridOnCellPainting;
        grid.ContextMenuStrip = CreateGridContextMenu(grid);
        grid.EditingControlShowing += GridOnEditingControlShowing;
        grid.DataError += (_, eventArgs) => eventArgs.ThrowException = false;
        RefreshGroupPresentation(grid);
        if (grid.Rows.Count > 0) ApplyGridSelection(grid, new[] { 0 });
        RefreshSpeakerOptions();
    }

    private void ConfigureChoiceGrid(DialogueChoice? choice)
    {
        var grid = _choiceGrid;
        grid.Dock = DockStyle.Fill;
        grid.AllowUserToAddRows = false;
        grid.AllowUserToDeleteRows = false;
        grid.AllowUserToResizeRows = false;
        grid.AutoSizeRowsMode = DataGridViewAutoSizeRowsMode.AllCells;
        grid.AutoGenerateColumns = false;
        grid.BackgroundColor = Color.FromArgb(18, 21, 27);
        grid.BorderStyle = BorderStyle.None;
        grid.GridColor = Color.FromArgb(58, 64, 73);
        grid.RowHeadersVisible = false;
        grid.SelectionMode = DataGridViewSelectionMode.FullRowSelect;
        grid.MultiSelect = false;
        grid.EditMode = DataGridViewEditMode.EditOnEnter;
        grid.DefaultCellStyle.BackColor = Color.FromArgb(27, 30, 37);
        grid.DefaultCellStyle.ForeColor = Color.WhiteSmoke;
        grid.DefaultCellStyle.SelectionBackColor = Color.FromArgb(43, 94, 91);
        grid.DefaultCellStyle.SelectionForeColor = Color.White;
        grid.DefaultCellStyle.WrapMode = DataGridViewTriState.True;
        grid.ColumnHeadersDefaultCellStyle.BackColor = Color.FromArgb(37, 41, 49);
        grid.ColumnHeadersDefaultCellStyle.ForeColor = Color.WhiteSmoke;
        grid.EnableHeadersVisualStyles = false;
        grid.RowTemplate.Height = 40;
        grid.RowTemplate.MinimumHeight = 36;
        grid.Columns.Add(new DataGridViewTextBoxColumn
        {
            Name = "label",
            HeaderText = "選項文字",
            Width = 200,
            SortMode = DataGridViewColumnSortMode.NotSortable,
        });
        _choiceSpeakerColumn.Name = "speaker";
        _choiceSpeakerColumn.HeaderText = "回應發話者";
        _choiceSpeakerColumn.Width = 170;
        _choiceSpeakerColumn.SortMode = DataGridViewColumnSortMode.NotSortable;
        _choiceSpeakerColumn.FlatStyle = FlatStyle.Flat;
        _choiceSpeakerColumn.DisplayStyle = DataGridViewComboBoxDisplayStyle.ComboBox;
        _choiceSpeakerColumn.Items.Add("");
        _choiceSpeakerColumn.Items.Add(NarrationOption);
        foreach (var speaker in _speakers.Concat(_knownSpeakers)) _choiceSpeakerColumn.Items.Add(speaker);
        grid.Columns.Add(_choiceSpeakerColumn);
        grid.Columns.Add(new DataGridViewTextBoxColumn
        {
            Name = "reply",
            HeaderText = "選擇後播放的回應台詞（可留空）",
            AutoSizeMode = DataGridViewAutoSizeColumnMode.Fill,
            SortMode = DataGridViewColumnSortMode.NotSortable,
            CellTemplate = new DialogueTextCell(),
        });
        var actionColumn = new DataGridViewComboBoxColumn
        {
            Name = "action",
            HeaderText = "選後動作",
            Width = 150,
            SortMode = DataGridViewColumnSortMode.NotSortable,
            FlatStyle = FlatStyle.Flat,
            DisplayStyle = DataGridViewComboBoxDisplayStyle.ComboBox,
        };
        actionColumn.Items.Add(ChoiceActionContinueText);
        actionColumn.Items.Add(ChoiceActionCancelText);
        grid.Columns.Add(actionColumn);
        AddCameraZoomColumns(grid);
        grid.Columns[CameraZoomColumn].ToolTipText = "勾選後，播放這個選項的回應台詞時鏡頭轉為右邊的遠近；沒有回應台詞時不作用。";
        foreach (var option in choice?.Options ?? new List<DialogueChoiceOption>())
        {
            var reply = option.ReplyLines.FirstOrDefault();
            var speaker = reply?.Speaker?.Trim() ?? "";
            if (speaker.Length > 0 && !_choiceSpeakerColumn.Items.Contains(speaker)) _choiceSpeakerColumn.Items.Add(speaker);
            var rowIndex = grid.Rows.Add(
                option.Label,
                reply is null ? DefaultNewLineSpeaker : speaker.Length == 0 ? NarrationOption : speaker,
                reply?.Text ?? "",
                option.Action == DialogueChoiceOption.CancelAction ? ChoiceActionCancelText : ChoiceActionContinueText);
            // 保留原本的選項 ID、回應 Line ID 與第二句之後的回應台詞（此頁只編輯第一句）
            grid.Rows[rowIndex].Tag = option.Clone();
            SetCameraZoom(grid.Rows[rowIndex], reply?.CameraZoomPercent);
        }
        grid.CurrentCellDirtyStateChanged += (_, _) =>
        {
            if (grid.IsCurrentCellDirty && grid.CurrentCell is DataGridViewComboBoxCell or DataGridViewCheckBoxCell)
            {
                grid.CommitEdit(DataGridViewDataErrorContexts.Commit);
            }
        };
        grid.DataError += (_, eventArgs) => eventArgs.ThrowException = false;
    }

    private TabPage CreateChoicePage()
    {
        var page = new TabPage("對話選項")
        {
            BackColor = Color.FromArgb(25, 28, 34),
            ForeColor = Color.FromArgb(226, 230, 234),
            Padding = new Padding(0),
        };
        var settings = new Panel
        {
            Dock = DockStyle.Top,
            Height = 76,
            Padding = new Padding(12, 9, 12, 7),
            BackColor = Color.FromArgb(31, 35, 42),
        };
        var hint = new Label
        {
            Text = "「可互動時的對話」最後一句播完後跳出選項（最多 4 個，不需要選項時刪光即可）。",
            AutoSize = false,
            ForeColor = Color.FromArgb(170, 181, 190),
        };
        hint.SetBounds(12, 9, 900, 23);
        var actionHint = new Label
        {
            Text = "選後動作：「繼續互動」＝接著執行原本的互動（開始小遊戲、發放獎勵、結算）；「結束、不互動」＝只播回應台詞，不結算也不消耗次數。",
            AutoSize = false,
            ForeColor = Color.FromArgb(205, 180, 112),
        };
        actionHint.SetBounds(12, 40, 1000, 23);
        settings.Controls.Add(hint);
        settings.Controls.Add(actionHint);
        var choiceButtons = new FlowLayoutPanel
        {
            Dock = DockStyle.Bottom,
            Height = 44,
            Padding = new Padding(8, 6, 8, 4),
            FlowDirection = FlowDirection.LeftToRight,
            BackColor = Color.FromArgb(31, 35, 42),
        };
        choiceButtons.Controls.Add(CreateButton("新增選項", (_, _) => AddChoiceOption()));
        choiceButtons.Controls.Add(CreateButton("刪除選項", (_, _) => DeleteChoiceOption()));
        choiceButtons.Controls.Add(CreateButton("上移", (_, _) => MoveChoiceOption(-1)));
        choiceButtons.Controls.Add(CreateButton("下移", (_, _) => MoveChoiceOption(1)));
        page.Controls.Add(_choiceGrid);
        page.Controls.Add(choiceButtons);
        page.Controls.Add(settings);
        return page;
    }

    private void AddChoiceOption()
    {
        if (_choiceGrid.Rows.Count >= DialogueChoice.MaxOptions)
        {
            MessageBox.Show(this, $"對話選項最多 {DialogueChoice.MaxOptions} 個。", Text, MessageBoxButtons.OK, MessageBoxIcon.Information);
            return;
        }
        var rowIndex = _choiceGrid.Rows.Add("", DefaultNewLineSpeaker, "", ChoiceActionContinueText);
        SetCameraZoom(_choiceGrid.Rows[rowIndex], null);
        _choiceGrid.CurrentCell = _choiceGrid.Rows[rowIndex].Cells["label"];
        _choiceGrid.BeginEdit(true);
    }

    private void DeleteChoiceOption()
    {
        if (_choiceGrid.CurrentRow is not { } row) return;
        _choiceGrid.Rows.Remove(row);
    }

    private void MoveChoiceOption(int delta)
    {
        if (_choiceGrid.CurrentRow is not { } row) return;
        var index = row.Index;
        var target = index + delta;
        if (target < 0 || target >= _choiceGrid.Rows.Count) return;
        _choiceGrid.EndEdit();
        _choiceGrid.Rows.RemoveAt(index);
        _choiceGrid.Rows.Insert(target, row);
        _choiceGrid.CurrentCell = _choiceGrid.Rows[target].Cells["label"];
    }

    /// <summary>讀回「對話選項」頁；章節段落模式（沒有這頁）沿用原本的選項。選項文字空白但有回應台詞時提示錯誤。</summary>
    private bool TryReadChoice(out DialogueChoice? choice)
    {
        choice = _originalChoice?.Clone();
        if (_choicePage is null || !_tabs.TabPages.Contains(_choicePage)) return true;
        _choiceGrid.EndEdit();
        var options = new List<DialogueChoiceOption>();
        foreach (DataGridViewRow row in _choiceGrid.Rows)
        {
            var label = Convert.ToString(row.Cells["label"].Value)?.Trim() ?? "";
            var reply = Convert.ToString(row.Cells["reply"].Value)?.Trim() ?? "";
            if (label.Length == 0)
            {
                if (reply.Length == 0) continue;
                _tabs.SelectedTab = _choicePage;
                _choiceGrid.CurrentCell = row.Cells["label"];
                MessageBox.Show(this, "對話選項的「選項文字」不可空白。", Text, MessageBoxButtons.OK, MessageBoxIcon.Warning);
                return false;
            }
            var source = row.Tag as DialogueChoiceOption;
            var id = string.IsNullOrWhiteSpace(source?.Id)
                ? $"{_lineIdPrefix}-choice-{options.Count + 1:000}"
                : source!.Id;
            var speaker = Convert.ToString(row.Cells["speaker"].Value)?.Trim() ?? "";
            if (speaker == NarrationOption || speaker == AddSpeakerOption) speaker = "";
            var replyLines = new List<DialogueLine>();
            if (reply.Length > 0)
            {
                replyLines.Add(new DialogueLine
                {
                    LineId = source?.ReplyLines.FirstOrDefault()?.LineId is { Length: > 0 } existingLineId
                        ? existingLineId
                        : $"{id}-line-001",
                    Speaker = speaker,
                    Text = reply,
                    CameraZoomPercent = ReadCameraZoom(row),
                });
                replyLines.AddRange(source?.ReplyLines.Skip(1).Select(line => line.Clone()) ?? Enumerable.Empty<DialogueLine>());
            }
            options.Add(new DialogueChoiceOption
            {
                Id = id,
                Label = label,
                ReplyLines = replyLines,
                Action = Convert.ToString(row.Cells["action"].Value) == ChoiceActionCancelText
                    ? DialogueChoiceOption.CancelAction
                    : DialogueChoiceOption.ContinueAction,
            });
            if (options.Count >= DialogueChoice.MaxOptions) break;
        }
        choice = options.Count == 0 ? null : new DialogueChoice { Options = options };
        return true;
    }

    private static TabPage CreateDialoguePage(
        string title,
        string hintText,
        DataGridView grid,
        NumericUpDown delayInput,
        CheckBox? extraSetting = null)
    {
        var page = new TabPage(title)
        {
            BackColor = Color.FromArgb(25, 28, 34),
            ForeColor = Color.FromArgb(226, 230, 234),
            Padding = new Padding(0),
        };
        var settings = new Panel
        {
            Dock = DockStyle.Top,
            Height = 121,
            Padding = new Padding(12, 9, 12, 7),
            BackColor = Color.FromArgb(31, 35, 42),
        };
        var hint = new Label
        {
            Text = hintText,
            AutoSize = false,
            ForeColor = Color.FromArgb(170, 181, 190),
        };
        hint.SetBounds(12, 9, 760, 23);
        var delayLabel = new Label
        {
            Text = "文字刷出速度",
            AutoSize = false,
            ForeColor = Color.FromArgb(210, 218, 224),
        };
        delayLabel.SetBounds(12, 42, 96, 24);
        delayInput.SetBounds(112, 39, 76, 27);
        var unitLabel = new Label
        {
            Text = "秒／每字（0 = 瞬間顯示）",
            AutoSize = false,
            ForeColor = Color.FromArgb(155, 166, 176),
        };
        unitLabel.SetBounds(196, 42, 230, 24);
        var groupHint = new Label
        {
            Text = "Shift＋點擊可複選句子；綁定後每組只依權重隨機播放一句（預設權重 1）。",
            AutoSize = false,
            ForeColor = Color.FromArgb(205, 180, 112),
        };
        groupHint.SetBounds(12, 69, 820, 22);
        settings.Controls.Add(hint);
        settings.Controls.Add(delayLabel);
        settings.Controls.Add(delayInput);
        settings.Controls.Add(unitLabel);
        if (extraSetting is not null)
        {
            extraSetting.SetBounds(438, 41, 290, 25);
            settings.Controls.Add(extraSetting);
        }
        settings.Controls.Add(groupHint);
        var zoomHint = new Label
        {
            Text = "鏡頭拉近：20＝放大 20%，-20＝拍得更廣，沒勾＝標準鏡頭；換句時以 0.5 秒轉過去。",
            AutoSize = false,
            ForeColor = Color.FromArgb(145, 205, 196),
        };
        zoomHint.SetBounds(12, 92, 820, 22);
        settings.Controls.Add(zoomHint);
        page.Controls.Add(grid);
        page.Controls.Add(settings);
        return page;
    }

    private static void EnsureDialogueHasLine(DialogueScript dialogue, string defaultText)
    {
        if (dialogue.Lines.Count == 0)
        {
            dialogue.Lines.Add(new DialogueLine { Text = defaultText });
        }
    }

    private static string NormalizeLineIdPrefix(string? value)
    {
        var source = string.IsNullOrWhiteSpace(value) ? "dialogue" : value.Trim();
        var normalized = new string(source
            .Where(character => char.IsLetterOrDigit(character) || character is '-' or '_')
            .ToArray());
        return string.IsNullOrWhiteSpace(normalized) ? "dialogue" : normalized;
    }

    private static void EnsureLineIds(IReadOnlyList<DialogueLine> lines, string prefix)
    {
        var allIds = lines
            .Select(line => line.LineId?.Trim() ?? "")
            .Where(id => id.Length > 0)
            .ToHashSet(StringComparer.OrdinalIgnoreCase);
        var acceptedIds = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var nextSequence = 1;
        foreach (var line in lines)
        {
            var current = line.LineId?.Trim() ?? "";
            if (current.Length > 0 && acceptedIds.Add(current))
            {
                line.LineId = current;
                continue;
            }
            string candidate;
            do candidate = $"{prefix}-{nextSequence++:000}";
            while (allIds.Contains(candidate) || acceptedIds.Contains(candidate));
            line.LineId = candidate;
            allIds.Add(candidate);
            acceptedIds.Add(candidate);
        }
    }

    private string CreateNextLineId(DataGridView grid)
    {
        var prefix = _lineIdPrefixes.TryGetValue(grid, out var configuredPrefix)
            ? configuredPrefix
            : $"{_lineIdPrefix}-line";
        var used = grid.Rows
            .Cast<DataGridViewRow>()
            .Select(row => Convert.ToString(row.Cells[LineIdColumnIndex].Value)?.Trim() ?? "")
            .Where(id => id.Length > 0)
            .ToHashSet(StringComparer.OrdinalIgnoreCase);
        var sequencePrefix = prefix + "-";
        var sequence = used
            .Where(id => id.StartsWith(sequencePrefix, StringComparison.OrdinalIgnoreCase))
            .Select(id => int.TryParse(id[sequencePrefix.Length..], out var parsed) ? parsed : 0)
            .DefaultIfEmpty(0)
            .Max() + 1;
        string candidate;
        do candidate = $"{prefix}-{sequence++:000}";
        while (used.Contains(candidate));
        return candidate;
    }

    private static Button CreateButton(string text, EventHandler click)
    {
        var button = new Button
        {
            Text = text,
            AutoSize = true,
            Height = 32,
            FlatStyle = FlatStyle.Flat,
            BackColor = Color.FromArgb(45, 50, 59),
            ForeColor = Color.WhiteSmoke,
            Margin = new Padding(4, 0, 4, 0),
        };
        button.FlatAppearance.BorderColor = Color.FromArgb(79, 88, 99);
        button.Click += click;
        return button;
    }

    private void AddLine()
    {
        var grid = ActiveGrid;
        grid.EndEdit();
        var index = grid.Rows.Add(
            CreateNextLineId(grid),
            GetSpeakerForNewLine(grid),
            "...",
            null,
            null);
        SetCameraZoom(grid.Rows[index], null);
        grid.Rows[index].Tag = null;
        UpdateCharCount(grid.Rows[index]);
        ApplyGridSelection(grid, new[] { index });
        grid.CurrentCell = grid.Rows[index].Cells[TextColumnIndex];
        FitHeightToContent(growOnly: true);
        grid.BeginEdit(true);
    }

    /// <summary>新句子沿用目前（或最後一句）的發話者；連續同一角色發言時不必每句重選。</summary>
    private static string GetSpeakerForNewLine(DataGridView grid)
    {
        var source = grid.CurrentRow ?? (grid.Rows.Count > 0 ? grid.Rows[^1] : null);
        if (source is null) return DefaultNewLineSpeaker;
        return Convert.ToString(source.Cells[SpeakerColumnIndex].Value)?.Trim() ?? "";
    }

    /// <summary>依目前頁籤的句數與列高調整視窗高度：最少為螢幕可用高度的 50%，最多 90%。</summary>
    /// <summary>
    /// 開啟時把視窗加寬到每句文案都能一行放下（只在台詞本身有換行時才換行），最多到螢幕工作區寬度；
    /// 目前已經夠寬（例如記住的寬度較寬）時不縮小。
    /// </summary>
    private void FitWidthToContent()
    {
        var grid = ActiveGrid;
        if (!IsHandleCreated || !grid.IsHandleCreated || WindowState != FormWindowState.Normal ||
            grid.Rows.Count == 0)
        {
            return;
        }
        var column = grid.Columns[TextColumnIndex];
        var font = column.DefaultCellStyle.Font ?? grid.DefaultCellStyle.Font ?? grid.Font;
        var padding = column.DefaultCellStyle.Padding.Horizontal + grid.DefaultCellStyle.Padding.Horizontal;
        var widest = grid.Rows.Cast<DataGridViewRow>()
            .SelectMany(row => (Convert.ToString(row.Cells[TextColumnIndex].Value) ?? "")
                .Replace("\r\n", "\n", StringComparison.Ordinal)
                .Split('\n'))
            .Select(line => TextRenderer.MeasureText(line, font, Size.Empty, TextFormatFlags.NoPadding).Width)
            .DefaultIfEmpty(0)
            .Max();
        // 儲存格內文字左右留白、格線與量測誤差
        var needed = widest + padding + 24;
        var delta = needed - column.Width;
        if (delta <= 0) return;
        var area = Screen.FromControl(this).WorkingArea;
        var target = Math.Min(Width + delta, area.Width);
        if (target <= Width) return;
        var center = Left + Width / 2;
        Width = target;
        Left = Math.Clamp(center - Width / 2, area.Left, area.Right - Width);
    }

    private void FitHeightToContent(bool growOnly)
    {
        var grid = ActiveGrid;
        if (!IsHandleCreated || !grid.IsHandleCreated || WindowState != FormWindowState.Normal) return;
        var needed = grid.ColumnHeadersHeight +
                     grid.Rows.Cast<DataGridViewRow>().Sum(row => row.Height) +
                     SystemInformation.HorizontalScrollBarHeight + 4;
        var delta = needed - grid.ClientSize.Height;
        if (growOnly && delta <= 0) return;
        var area = Screen.FromControl(this).WorkingArea;
        // 句數很少時也至少保持螢幕高度的 50%，避免視窗縮得太扁不易閱讀。
        var minHeight = Math.Max(MinimumSize.Height, (int)(area.Height * 0.5));
        var maxHeight = Math.Max(minHeight, (int)(area.Height * 0.9));
        var target = Math.Clamp(Height + delta, minHeight, maxHeight);
        if (target == Height) return;
        Height = target;
        if (Bottom > area.Bottom) Top = Math.Max(area.Top, area.Bottom - Height);
        if (Top < area.Top) Top = area.Top;
    }

    private void DeleteLine()
    {
        var grid = ActiveGrid;
        var selectedIndexes = GetSelectedRowIndexes(grid);
        if (selectedIndexes.Count == 0 && grid.CurrentRow is not null)
        {
            selectedIndexes.Add(grid.CurrentRow.Index);
        }
        if (selectedIndexes.Count == 0) return;
        if (ReferenceEquals(grid, _completionGrid))
        {
            foreach (var index in selectedIndexes.OrderByDescending(index => index))
            {
                grid.Rows.RemoveAt(index);
            }
        }
        else if (grid.Rows.Count == 1)
        {
            grid.Rows[0].Cells[SpeakerColumnIndex].Value = "";
            grid.Rows[0].Cells[TextColumnIndex].Value =
                ReferenceEquals(grid, _failureGrid)
                    ? "目前無法使用。"
                    : "...";
            SetCameraZoom(grid.Rows[0], null);
            grid.Rows[0].Tag = null;
        }
        else
        {
            foreach (var index in selectedIndexes.OrderByDescending(index => index))
            {
                if (grid.Rows.Count <= 1) break;
                grid.Rows.RemoveAt(index);
            }
        }
        RefreshGroupPresentation(grid);
        if (grid.Rows.Count > 0)
        {
            ApplyGridSelection(
                grid,
                new[] { Math.Min(selectedIndexes[0], grid.Rows.Count - 1) });
        }
        else
        {
            ApplyGridSelection(grid, Array.Empty<int>());
        }
    }

    private void MoveLine(int offset)
    {
        var grid = ActiveGrid;
        if (grid.CurrentRow is null) return;
        var source = grid.CurrentRow.Index;
        var target = source + offset;
        if (target < 0 || target >= grid.Rows.Count) return;

        var speaker = grid.Rows[source].Cells[SpeakerColumnIndex].Value;
        var lineId = grid.Rows[source].Cells[LineIdColumnIndex].Value;
        var text = grid.Rows[source].Cells[TextColumnIndex].Value;
        var groupId = grid.Rows[source].Tag as string;
        var weight = grid.Rows[source].Cells[WeightColumnIndex].Value;
        var cameraZoom = grid.Rows[source].Cells[CameraZoomColumn].Value;
        var cameraZoomPercent = grid.Rows[source].Cells[CameraZoomPercentColumn].Value;
        grid.Rows.RemoveAt(source);
        grid.Rows.Insert(
            target,
            lineId,
            speaker,
            text,
            GetGroupDisplayName(groupId),
            weight,
            null,
            cameraZoom,
            cameraZoomPercent);
        StyleCameraZoom(grid.Rows[target]);
        grid.Rows[target].Tag = groupId;
        RefreshGroupPresentation(grid);
        ApplyGridSelection(grid, new[] { target });
        grid.CurrentCell = grid.Rows[target].Cells[SpeakerColumnIndex];
    }

    private void BindRandomGroup()
    {
        var grid = ActiveGrid;
        grid.EndEdit();
        var selectedIndexes = GetSelectedRowIndexes(grid);
        if (selectedIndexes.Count < 2)
        {
            MessageBox.Show(
                this,
                "請先按住 Shift 點選至少兩句，再建立抽選群組。",
                "抽選群組",
                MessageBoxButtons.OK,
                MessageBoxIcon.Information);
            return;
        }

        var selectedSet = selectedIndexes.ToHashSet();
        var rows = grid.Rows
            .Cast<DataGridViewRow>()
            .Select(ReadRowData)
            .ToList();
        var insertionIndex = Enumerable.Range(0, selectedIndexes[0])
            .Count(index => !selectedSet.Contains(index));
        var groupId = CreateRandomGroupId(grid);
        var groupedRows = selectedIndexes
            .Select(index => rows[index] with
            {
                RandomGroupId = groupId,
                Weight = 1,
            })
            .ToList();
        var remainingRows = rows
            .Where((_, index) => !selectedSet.Contains(index))
            .ToList();
        remainingRows.InsertRange(insertionIndex, groupedRows);
        ReplaceGridRows(grid, remainingRows);
        ApplyGridSelection(
            grid,
            Enumerable.Range(insertionIndex, groupedRows.Count));
    }

    private void UnbindRandomGroup()
    {
        var grid = ActiveGrid;
        var selectedGroupIds = GetSelectedRowIndexes(grid)
            .Select(index => grid.Rows[index].Tag as string)
            .Where(groupId => !string.IsNullOrWhiteSpace(groupId))
            .Cast<string>()
            .ToHashSet(StringComparer.OrdinalIgnoreCase);
        if (selectedGroupIds.Count == 0)
        {
            MessageBox.Show(
                this,
                "請先選取抽選群組中的任一句。",
                "抽選群組",
                MessageBoxButtons.OK,
                MessageBoxIcon.Information);
            return;
        }

        var affectedRows = new List<int>();
        foreach (DataGridViewRow row in grid.Rows)
        {
            if (
                row.Tag is not string groupId ||
                !selectedGroupIds.Contains(groupId)
            )
            {
                continue;
            }
            row.Tag = null;
            row.Cells[GroupColumnIndex].Value = null;
            row.Cells[WeightColumnIndex].Value = null;
            affectedRows.Add(row.Index);
        }
        RefreshGroupPresentation(grid);
        ApplyGridSelection(grid, affectedRows);
    }

    private static DialogueRowData ReadRowData(DataGridViewRow row)
    {
        var groupId = string.IsNullOrWhiteSpace(row.Tag as string)
            ? null
            : ((string)row.Tag).Trim();
        return new DialogueRowData(
            Convert.ToString(row.Cells[LineIdColumnIndex].Value) ?? "",
            row.Cells[SpeakerColumnIndex].Value,
            Convert.ToString(row.Cells[TextColumnIndex].Value) ?? "...",
            groupId,
            groupId is null ? null : ReadWeight(row),
            ReadCameraZoom(row));
    }

    /// <summary>這一句的鏡頭遠近；沒勾選為 null（標準鏡頭，不寫入檔案）。</summary>
    /// <summary>加上「鏡頭拉近」勾選與百分比兩欄，連同輸入時的檢查。</summary>
    private static void AddCameraZoomColumns(DataGridView grid)
    {
        grid.Columns.Add(new DataGridViewCheckBoxColumn
        {
            Name = CameraZoomColumn,
            HeaderText = "鏡頭拉近",
            Width = 78,
            SortMode = DataGridViewColumnSortMode.NotSortable,
            ToolTipText = "勾選後，播到這句時鏡頭以 0.5 秒轉為右邊的遠近；沒勾＝標準鏡頭。",
        });
        grid.Columns.Add(new DataGridViewTextBoxColumn
        {
            Name = CameraZoomPercentColumn,
            HeaderText = "拉近 %",
            Width = 70,
            SortMode = DataGridViewColumnSortMode.NotSortable,
            ToolTipText = $"20＝放大 20%，50＝更特寫，-20＝拍得更廣（{DialogueLine.MinCameraZoomPercent}～{DialogueLine.MaxCameraZoomPercent}）。改了數字會自動勾選。",
        });
        bool IsPercent(int rowIndex, int columnIndex) =>
            rowIndex >= 0 && columnIndex >= 0 && grid.Columns[columnIndex].Name == CameraZoomPercentColumn;
        grid.CellBeginEdit += (_, eventArgs) =>
        {
            if (!IsPercent(eventArgs.RowIndex, eventArgs.ColumnIndex)) return;
            // 記住改之前的值，編輯結束時才知道有沒有真的改
            var cell = grid.Rows[eventArgs.RowIndex].Cells[CameraZoomPercentColumn];
            cell.Tag = cell.Value;
        };
        grid.CellValueChanged += (_, eventArgs) =>
        {
            if (eventArgs.RowIndex < 0) return;
            var row = grid.Rows[eventArgs.RowIndex];
            if (IsPercent(eventArgs.RowIndex, eventArgs.ColumnIndex))
            {
                // 使用者改了數字就視為要用這個遠近。在數值提交時判斷：打完直接 Ctrl+S 不會觸發結束編輯
                var cell = row.Cells[CameraZoomPercentColumn];
                if (!grid.IsCurrentCellInEditMode || !ReferenceEquals(grid.CurrentCell, cell) ||
                    ParseCameraZoom(cell.Value) is not int typed || typed == ParseCameraZoom(cell.Tag)) return;
                cell.Tag = cell.Value;
                row.Cells[CameraZoomColumn].Value = true;
            }
            else if (grid.Columns[eventArgs.ColumnIndex].Name == CameraZoomColumn)
            {
                StyleCameraZoom(row);
            }
        };
        grid.CellEndEdit += (_, eventArgs) =>
        {
            if (!IsPercent(eventArgs.RowIndex, eventArgs.ColumnIndex)) return;
            // 不是數字時還原，超出範圍收回上下限
            var cell = grid.Rows[eventArgs.RowIndex].Cells[CameraZoomPercentColumn];
            cell.Value = $"{ReadCameraZoomPercent(cell)}%";
        };
    }

    private static int? ReadCameraZoom(DataGridViewRow row) =>
        row.Cells[CameraZoomColumn].Value is true
            ? ReadCameraZoomPercent(row.Cells[CameraZoomPercentColumn])
            : null;

    /// <summary>格子裡的百分比；打的不是數字時用改之前的值（GridOnCellBeginEdit 記在 Tag）。</summary>
    private static int ReadCameraZoomPercent(DataGridViewCell cell) =>
        ParseCameraZoom(cell.Value) ?? ParseCameraZoom(cell.Tag) ?? DialogueLine.DefaultCameraZoomPercent;

    private static int? ParseCameraZoom(object? value) =>
        int.TryParse(
            (Convert.ToString(value) ?? "").Replace("％", "%", StringComparison.Ordinal).Trim().TrimEnd('%').Trim(),
            out var percent)
                ? Math.Clamp(percent, DialogueLine.MinCameraZoomPercent, DialogueLine.MaxCameraZoomPercent)
                : null;

    private static void SetCameraZoom(DataGridViewRow row, int? percent)
    {
        row.Cells[CameraZoomColumn].Value = percent is not null;
        row.Cells[CameraZoomPercentColumn].Value =
            $"{ParseCameraZoom(percent) ?? DialogueLine.DefaultCameraZoomPercent}%";
        StyleCameraZoom(row);
    }

    /// <summary>沒勾選的百分比以灰色顯示，表示目前沒有作用。</summary>
    private static void StyleCameraZoom(DataGridViewRow row)
    {
        var enabled = row.Cells[CameraZoomColumn].Value is true;
        var style = row.Cells[CameraZoomPercentColumn].Style;
        style.ForeColor = enabled ? Color.FromArgb(145, 235, 221) : Color.FromArgb(104, 113, 122);
        style.SelectionForeColor = enabled ? Color.White : Color.FromArgb(150, 170, 172);
    }

    private static int ReadWeight(DataGridViewRow row)
    {
        return int.TryParse(
            Convert.ToString(row.Cells[WeightColumnIndex].Value),
            out var weight)
                ? Math.Clamp(weight, 1, 999)
                : 1;
    }

    private void ReplaceGridRows(
        DataGridView grid,
        IEnumerable<DialogueRowData> rows)
    {
        grid.Rows.Clear();
        foreach (var row in rows)
        {
            var index = grid.Rows.Add(
                row.LineId,
                row.Speaker,
                row.Text,
                GetGroupDisplayName(row.RandomGroupId),
                row.RandomGroupId is null ? null : row.Weight ?? 1);
            SetCameraZoom(grid.Rows[index], row.CameraZoomPercent);
            grid.Rows[index].Tag = row.RandomGroupId;
        }
        RefreshGroupPresentation(grid);
    }

    private static string CreateRandomGroupId(DataGridView grid)
    {
        var nextNumber = grid.Rows
            .Cast<DataGridViewRow>()
            .Select(row => row.Tag as string)
            .Where(groupId => groupId?.StartsWith(
                "random-group-",
                StringComparison.OrdinalIgnoreCase) == true)
            .Select(groupId => int.TryParse(
                groupId!["random-group-".Length..],
                out var number)
                    ? number
                    : 0)
            .DefaultIfEmpty(0)
            .Max() + 1;
        return $"random-group-{nextNumber}";
    }

    private static string? GetGroupDisplayName(string? groupId)
    {
        if (string.IsNullOrWhiteSpace(groupId)) return null;
        const string prefix = "random-group-";
        return groupId.StartsWith(prefix, StringComparison.OrdinalIgnoreCase)
            ? $"抽選群組 {groupId[prefix.Length..]}"
            : "抽選群組";
    }

    private void RefreshGroupPresentation(DataGridView grid)
    {
        var validGroups = grid.Rows
            .Cast<DataGridViewRow>()
            .Where(row => row.Tag is string groupId && !string.IsNullOrWhiteSpace(groupId))
            .GroupBy(row => (string)row.Tag!, StringComparer.OrdinalIgnoreCase)
            .Where(group => group.Count() >= 2)
            .Select(group => group.Key)
            .ToHashSet(StringComparer.OrdinalIgnoreCase);

        foreach (DataGridViewRow row in grid.Rows)
        {
            UpdateCharCount(row);
            var groupId = row.Tag as string;
            var grouped = !string.IsNullOrWhiteSpace(groupId) &&
                          validGroups.Contains(groupId);
            if (!grouped)
            {
                row.Tag = null;
                row.Cells[GroupColumnIndex].Value = null;
                row.Cells[WeightColumnIndex].Value = null;
                row.Cells[WeightColumnIndex].ReadOnly = true;
                row.DefaultCellStyle.BackColor = Color.FromArgb(27, 30, 37);
                continue;
            }

            row.Cells[GroupColumnIndex].Value = GetGroupDisplayName(groupId);
            row.Cells[WeightColumnIndex].Value = ReadWeight(row);
            row.Cells[WeightColumnIndex].ReadOnly = false;
            row.DefaultCellStyle.BackColor = Color.FromArgb(34, 45, 51);
            row.Cells[GroupColumnIndex].Style.ForeColor = Color.FromArgb(247, 202, 102);
            row.Cells[WeightColumnIndex].Style.ForeColor = Color.FromArgb(145, 235, 221);
        }
    }

    private List<int> GetSelectedRowIndexes(DataGridView grid)
    {
        return grid.SelectedRows
            .Cast<DataGridViewRow>()
            .Select(row => row.Index)
            .OrderBy(index => index)
            .ToList();
    }

    private void ApplyGridSelection(
        DataGridView grid,
        IEnumerable<int> indexes)
    {
        var validIndexes = indexes
            .Where(index => index >= 0 && index < grid.Rows.Count)
            .Distinct()
            .OrderBy(index => index)
            .ToHashSet();
        _selectedRows[grid] = validIndexes;
        grid.ClearSelection();
        foreach (var index in validIndexes)
        {
            grid.Rows[index].Selected = true;
        }
        if (validIndexes.Count > 0)
        {
            var currentIndex = validIndexes.Max();
            grid.CurrentCell = grid.Rows[currentIndex].Cells[TextColumnIndex];
        }
    }

    private sealed record DialogueRowData(
        string LineId,
        object? Speaker,
        string Text,
        string? RandomGroupId,
        int? Weight,
        int? CameraZoomPercent);

    /// <summary>驗證鏡頭拉近欄：預設不勾、改數字自動勾選、超出範圍收回、移動與綁定群組後不會掉、取消勾選不寫入。</summary>
    internal void RunCameraZoomUiSelfTest()
    {
        static void Check(bool ok, string message)
        {
            if (!ok) throw new InvalidOperationException("Camera zoom: " + message);
        }
        List<DialogueLine> Saved() => ReadLines(_successGrid)!;
        void Type(int rowIndex, string text)
        {
            var target = _successGrid;
            target.CurrentCell = target.Rows[rowIndex].Cells[CameraZoomPercentColumn];
            Check(target.BeginEdit(true) && target.EditingControl is TextBox, "the percentage cannot be edited.");
            target.EditingControl!.Text = text;
            target.NotifyCurrentCellDirty(true);
            Check(target.EndEdit(), "the percentage was not accepted.");
        }

        var grid = _successGrid;
        Check(grid.Rows.Count >= 3, "the test requires three lines.");
        Check(grid.Columns[CameraZoomColumn].Visible && grid.Columns[CameraZoomPercentColumn].Visible,
            "the columns must show.");
        Check(Saved().All(line => line.CameraZoomPercent is null), "lines must start without a zoom.");
        Check(Convert.ToString(grid.Rows[0].Cells[CameraZoomPercentColumn].Value) == "20%", "20% must be the default.");

        grid.Rows[0].Cells[CameraZoomColumn].Value = true;
        Type(2, "-20");
        var lines = Saved();
        Check(lines[0].CameraZoomPercent == 20 && lines[1].CameraZoomPercent is null && lines[2].CameraZoomPercent == -20,
            "ticked and typed values were not saved.");
        Type(2, "900%");
        Check(Saved()[2].CameraZoomPercent == DialogueLine.MaxCameraZoomPercent, "the value was not kept in range.");
        Type(2, "abc");
        Check(Saved()[2].CameraZoomPercent == DialogueLine.MaxCameraZoomPercent, "text that is no number must keep the old value.");

        grid.CurrentCell = grid.Rows[2].Cells[TextColumnIndex];
        MoveLine(-1);
        Check(Saved()[1].CameraZoomPercent == DialogueLine.MaxCameraZoomPercent && Saved()[2].CameraZoomPercent is null,
            "the value was lost after moving a line.");
        Check(Convert.ToString(grid.Rows[1].Cells[CameraZoomPercentColumn].Value) == "150%", "the value must show with a percent sign.");
        ApplyGridSelection(grid, new[] { 0, 1 });
        // 沒有滑鼠放開事件時，設定目前格會把複選收成一列
        SyncGridSelection(grid);
        Check(GetSelectedRowIndexes(grid).Count == 2, "two lines must be selected before binding.");
        BindRandomGroup();
        Check(Saved()[0].CameraZoomPercent == 20 && Saved()[1].CameraZoomPercent == DialogueLine.MaxCameraZoomPercent,
            "the value was lost after binding a group.");
        grid.Rows[0].Cells[CameraZoomColumn].Value = false;
        Check(Saved()[0].CameraZoomPercent is null, "an unticked line must not store a zoom.");
        Check(Saved()[1].Clone().CameraZoomPercent == DialogueLine.MaxCameraZoomPercent, "copies must keep the value.");
    }

    /// <summary>驗證互動物的每一頁都能設定鏡頭，按「儲存腳本」後各自寫入；沒設定的台詞與第二句之後的回應台詞不受影響。</summary>
    internal void RunInteractionCameraZoomUiSelfTest()
    {
        static void Check(bool ok, string message)
        {
            if (!ok) throw new InvalidOperationException("Interaction camera zoom: " + message);
        }
        void Set(TabPage page, DataGridView grid, int rowIndex, string text)
        {
            _tabs.SelectedTab = page;
            Application.DoEvents();
            Check(grid.Columns[CameraZoomColumn].Displayed && grid.Columns[CameraZoomPercentColumn].Displayed, $"{page.Text}: columns are not visible.");
            grid.CurrentCell = grid.Rows[rowIndex].Cells[CameraZoomPercentColumn];
            Check(grid.BeginEdit(true) && grid.EditingControl is TextBox, $"{page.Text}: the percentage cannot be edited.");
            grid.EditingControl!.Text = text;
            grid.NotifyCurrentCellDirty(true);
            // 最後一格不結束編輯就儲存，等同打完直接 Ctrl+S
        }

        var pages = _tabs.TabPages;
        Set(pages[0], _successGrid, 1, "50");
        Set(pages[1], _failureGrid, 0, "-20");
        Set(pages[2], _survivalFailureGrid, 0, "30");
        Set(pages[3], _completionGrid, 0, "40");
        Set(pages[4], _choiceGrid, 0, "60");
        SaveDialogues();
        var options = SuccessDialogue.Choice!.Options;
        Check(SuccessDialogue.Lines[0].CameraZoomPercent is null && SuccessDialogue.Lines[1].CameraZoomPercent == 50, "success lines.");
        Check(FailureDialogue.Lines[0].CameraZoomPercent == -20, "failure lines.");
        Check(SurvivalFailureDialogue!.Lines[0].CameraZoomPercent == 30, "survival lines.");
        Check(CompletionDialogue!.Lines[0].CameraZoomPercent == 40, "completion lines.");
        Check(options[0].ReplyLines[0].CameraZoomPercent == 60 && options[0].ReplyLines[1].CameraZoomPercent == 25, "reply lines.");
        Check(options[1].ReplyLines[0].CameraZoomPercent == 35, "an untouched reply lost its value.");
    }

    internal void RunCellEditingUiSelfTest()
    {
        var grid = _successGrid;
        if (grid.Rows.Count < 2 || grid.Rows[0].Tag is not string)
        {
            throw new InvalidOperationException(
                "Dialogue cell editing UI self-test requires a weighted group.");
        }

        grid.CurrentCell = grid.Rows[0].Cells[SpeakerColumnIndex];
        GridOnCellMouseDown(
            grid,
            new DataGridViewCellMouseEventArgs(
                SpeakerColumnIndex,
                0,
                4,
                4,
                new MouseEventArgs(MouseButtons.Left, 1, 4, 4, 0)));
        System.Windows.Forms.Application.DoEvents();
        if (
            grid.CurrentCell?.ColumnIndex != SpeakerColumnIndex ||
            !grid.BeginEdit(true) ||
            grid.EditingControl is not DataGridViewComboBoxEditingControl speakerEditor
        )
        {
            throw new InvalidOperationException(
                "Speaker dropdown cannot enter edit mode after a normal click.");
        }
        speakerEditor.DroppedDown = true;
        System.Windows.Forms.Application.DoEvents();
        speakerEditor.DroppedDown = false;
        if (speakerEditor.DropDownStyle != ComboBoxStyle.DropDown)
        {
            throw new InvalidOperationException(
                "Speaker dropdown did not remain directly editable.");
        }
        const string customSpeaker = "自訂測試發話者";
        speakerEditor.Text = customSpeaker;
        grid.NotifyCurrentCellDirty(true);
        if (
            !grid.EndEdit() ||
            !string.Equals(
                Convert.ToString(grid.Rows[0].Cells[SpeakerColumnIndex].Value),
                customSpeaker,
                StringComparison.Ordinal)
        )
        {
            throw new InvalidOperationException(
                "Speaker dropdown did not preserve a directly typed name.");
        }

        grid.CurrentCell = grid.Rows[0].Cells[SpeakerColumnIndex];
        if (
            !grid.BeginEdit(true) ||
            grid.EditingControl is not DataGridViewComboBoxEditingControl blankSpeakerEditor
        )
        {
            throw new InvalidOperationException(
                "Speaker dropdown cannot re-enter edit mode for clearing.");
        }
        blankSpeakerEditor.Text = "";
        grid.NotifyCurrentCellDirty(true);
        var enterArgs = new KeyEventArgs(Keys.Enter);
        SpeakerEditorOnKeyDown(blankSpeakerEditor, enterArgs);
        if (
            !enterArgs.Handled ||
            !enterArgs.SuppressKeyPress ||
            !string.IsNullOrEmpty(
                Convert.ToString(grid.Rows[0].Cells[SpeakerColumnIndex].Value)
            )
        )
        {
            throw new InvalidOperationException(
                "Speaker dropdown did not accept an explicitly cleared speaker.");
        }

        const string menuSpeaker = "新增選單測試發話者";
        ApplySpeakerChoice(grid, 0, menuSpeaker);
        if (
            !string.Equals(
                Convert.ToString(grid.Rows[0].Cells[SpeakerColumnIndex].Value),
                menuSpeaker,
                StringComparison.Ordinal
            ) ||
            !_speakers.Contains(menuSpeaker) ||
            !_successSpeakerColumn.Items.Contains(menuSpeaker) ||
            !_failureSpeakerColumn.Items.Contains(menuSpeaker) ||
            !_survivalFailureSpeakerColumn.Items.Contains(menuSpeaker) ||
            !_completionSpeakerColumn.Items.Contains(menuSpeaker)
        )
        {
            throw new InvalidOperationException(
                "The add-speaker option did not register and assign the new name.");
        }
        grid.CurrentCell = grid.Rows[0].Cells[SpeakerColumnIndex];
        if (
            !grid.BeginEdit(true) ||
            grid.EditingControl is not DataGridViewComboBoxEditingControl menuSpeakerEditor ||
            !menuSpeakerEditor.Items.Contains(menuSpeaker)
        )
        {
            throw new InvalidOperationException(
                "Speaker dropdown became invalid after adding a new speaker.");
        }
        grid.EndEdit();
        var menuSpeakerLines = ReadLines(grid)
            ?? throw new InvalidOperationException("Added speaker dialogue could not be read for saving.");
        if (!string.Equals(menuSpeakerLines[0].Speaker, menuSpeaker, StringComparison.Ordinal))
        {
            throw new InvalidOperationException(
                "The newly added speaker name was not preserved by the save path.");
        }

        grid.CurrentCell = grid.Rows[0].Cells[WeightColumnIndex];
        GridOnCellMouseDown(
            grid,
            new DataGridViewCellMouseEventArgs(
                WeightColumnIndex,
                0,
                4,
                4,
                new MouseEventArgs(MouseButtons.Left, 1, 4, 4, 0)));
        System.Windows.Forms.Application.DoEvents();
        if (
            grid.CurrentCell?.ColumnIndex != WeightColumnIndex ||
            !grid.BeginEdit(true) ||
            grid.EditingControl is not DataGridViewTextBoxEditingControl weightEditor
        )
        {
            throw new InvalidOperationException(
                "Weighted dialogue cell cannot enter edit mode after a normal click.");
        }
        weightEditor.Text = "7";
        if (!grid.EndEdit() || ReadWeight(grid.Rows[0]) != 7)
        {
            throw new InvalidOperationException(
                "Weighted dialogue cell did not preserve the edited value.");
        }
    }

    internal void RunLineIdUiSelfTest()
    {
        var grid = _successGrid;
        if (grid.Rows.Count < 10) throw new InvalidOperationException("Line ID test requires ten lines.");
        var targetLineId = Convert.ToString(grid.Rows[9].Cells[LineIdColumnIndex].Value);
        var targetText = Convert.ToString(grid.Rows[9].Cells[TextColumnIndex].Value);
        grid.CurrentCell = grid.Rows[9].Cells[TextColumnIndex];
        MoveLine(-1);
        if (Convert.ToString(grid.Rows[8].Cells[LineIdColumnIndex].Value) != targetLineId ||
            Convert.ToString(grid.Rows[8].Cells[TextColumnIndex].Value) != targetText)
        {
            throw new InvalidOperationException("Line ID changed or detached after moving a line upward.");
        }
        MoveLine(1);
        if (Convert.ToString(grid.Rows[9].Cells[LineIdColumnIndex].Value) != targetLineId ||
            Convert.ToString(grid.Rows[9].Cells[TextColumnIndex].Value) != targetText)
        {
            throw new InvalidOperationException("Line ID changed or detached after restoring line order.");
        }

        var existingIds = grid.Rows.Cast<DataGridViewRow>()
            .Select(row => Convert.ToString(row.Cells[LineIdColumnIndex].Value) ?? "")
            .ToHashSet(StringComparer.OrdinalIgnoreCase);
        AddLine();
        grid.EndEdit();
        var addedId = Convert.ToString(
            grid.Rows[grid.Rows.Count - 1].Cells[LineIdColumnIndex].Value) ?? "";
        if (addedId.Length == 0 || existingIds.Contains(addedId))
        {
            throw new InvalidOperationException("New dialogue line did not receive a unique Line ID.");
        }
        var savedLines = ReadLines(grid)
            ?? throw new InvalidOperationException("Line ID test dialogue could not be read.");
        if (savedLines[9].LineId != targetLineId || savedLines[^1].LineId != addedId)
        {
            throw new InvalidOperationException("Line IDs were not preserved by the editor save path.");
        }
    }

    /// <summary>驗證旁白選項、共用發話者清單、沿用發話者與字數欄位。</summary>
    internal void RunSpeakerUxSelfTest(string knownSpeaker)
    {
        var grid = _successGrid;
        if (grid.Rows.Count == 0) throw new InvalidOperationException("Speaker UX test requires lines.");
        if (!_successSpeakerColumn.Items.Contains(NarrationOption) ||
            !_successSpeakerColumn.Items.Contains(knownSpeaker))
        {
            throw new InvalidOperationException("Speaker dropdown lacks the narration option or shared speakers.");
        }
        if (grid.AutoSizeRowsMode != DataGridViewAutoSizeRowsMode.AllCells ||
            !grid.Columns.Contains("charCount"))
        {
            throw new InvalidOperationException("Dialogue rows must auto-size and show a character count.");
        }

        grid.Rows[0].Cells[SpeakerColumnIndex].Value = NarrationOption;
        if (!string.IsNullOrEmpty(Convert.ToString(grid.Rows[0].Cells[SpeakerColumnIndex].Value)))
        {
            throw new InvalidOperationException("Choosing the narration option must store a blank speaker.");
        }

        var canonical = RegisterSpeakerOption(knownSpeaker.ToLowerInvariant());
        if (!string.Equals(canonical, knownSpeaker, StringComparison.Ordinal))
        {
            throw new InvalidOperationException("A shared speaker typed in another case must reuse the existing spelling.");
        }

        grid.Rows[0].Cells[SpeakerColumnIndex].Value = knownSpeaker;
        grid.CurrentCell = grid.Rows[0].Cells[TextColumnIndex];
        if (GetSpeakerForNewLine(grid) != knownSpeaker)
        {
            throw new InvalidOperationException("A new line must inherit the current line's speaker.");
        }

        grid.Rows[0].Cells[TextColumnIndex].Value = new string('字', DialoguePageCharacters + 4);
        if (!Convert.ToString(grid.Rows[0].Cells[CharCountColumnIndex].Value)!.Contains("頁", StringComparison.Ordinal))
        {
            throw new InvalidOperationException("Over-long lines must be flagged in the character count column.");
        }
        var savedLines = ReadLines(grid)
            ?? throw new InvalidOperationException("Speaker UX dialogue could not be read.");
        if (savedLines[0].Speaker != knownSpeaker)
        {
            throw new InvalidOperationException("The shared speaker was not preserved by the save path.");
        }
    }

    /// <summary>顯示「上一組／下一組」按鈕；傳入 null 表示該方向沒有對話組（按鈕停用）。</summary>
    public void EnableSectionNavigation(string? previousSectionName, string? nextSectionName)
    {
        _previousSectionButton.Visible = true;
        _nextSectionButton.Visible = true;
        _previousSectionButton.Enabled = previousSectionName is not null;
        _nextSectionButton.Enabled = nextSectionName is not null;
        _sectionNavigationTip.SetToolTip(_previousSectionButton,
            previousSectionName is null ? "已經是第一組" : $"儲存這組並切換到：{previousSectionName}（Ctrl+PageUp）");
        _sectionNavigationTip.SetToolTip(_nextSectionButton,
            nextSectionName is null ? "已經是最後一組" : $"儲存這組並切換到：{nextSectionName}（Ctrl+PageDown）");
    }

    /// <summary>先照「儲存腳本」檢查並寫回這組，成功才關閉視窗、讓呼叫端開啟相鄰的對話組。</summary>
    private void NavigateSection(int offset)
    {
        var button = offset < 0 ? _previousSectionButton : _nextSectionButton;
        if (!button.Visible || !button.Enabled) return;
        SectionNavigationOffset = offset;
        SaveDialogues();
        if (DialogResult != DialogResult.OK) SectionNavigationOffset = 0;
    }

    private void SaveDialogues()
    {
        var successLines = ReadLines(_successGrid);
        if (successLines is null) return;
        var failureLines = ReadLines(_failureGrid);
        if (failureLines is null) return;
        var survivalFailureLines = ReadLines(_survivalFailureGrid, allowEmpty: true)!;
        var completionLines = ReadLines(_completionGrid, allowEmpty: true)!;
        if (!TryReadChoice(out var choice)) return;
        var choiceReplyLines = choice?.Options.SelectMany(option => option.ReplyLines) ?? Enumerable.Empty<DialogueLine>();

        // 從共用清單選到、但原本不屬於這段對話的發話者，也要寫回 Speakers。
        var speakers = _speakers
            .Concat(successLines.Concat(failureLines)
                .Concat(survivalFailureLines)
                .Concat(completionLines)
                .Concat(choiceReplyLines)
                .Select(line => line.Speaker))
            .Where(speaker => !string.IsNullOrWhiteSpace(speaker))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();
        SuccessDialogue = new DialogueScript
        {
            CharacterDelaySeconds = (float)_successDelayInput.Value,
            Speakers = speakers.ToList(),
            Lines = successLines,
            Choice = choice,
        };
        FailureDialogue = new DialogueScript
        {
            CharacterDelaySeconds = (float)_failureDelayInput.Value,
            Speakers = speakers.ToList(),
            Lines = failureLines,
        };
        SurvivalFailureDialogue = survivalFailureLines.Count == 0
            ? null
            : new DialogueScript
            {
                CharacterDelaySeconds = (float)_survivalFailureDelayInput.Value,
                Speakers = speakers.ToList(),
                Lines = survivalFailureLines,
            };
        CompletionDialogue = completionLines.Count == 0
            ? null
            : new DialogueScript
            {
                CharacterDelaySeconds = (float)_completionDelayInput.Value,
                Speakers = speakers.ToList(),
                Lines = completionLines,
            };
        SkipSuccessDialogue = _skipSuccessDialogue.Checked;
        DialogResult = DialogResult.OK;
    }

    private List<DialogueLine>? ReadLines(
        DataGridView grid,
        bool allowEmpty = false)
    {
        grid.EndEdit();
        RefreshGroupPresentation(grid);
        var result = new List<DialogueLine>();
        foreach (DataGridViewRow row in grid.Rows)
        {
            var speaker = Convert.ToString(row.Cells[SpeakerColumnIndex].Value)?.Trim() ?? "";
            if (speaker == NarrationOption || speaker == AddSpeakerOption) speaker = "";
            var text = Convert.ToString(row.Cells[TextColumnIndex].Value)?.Trim() ?? "";
            if (text.Length == 0) continue;
            var groupId = string.IsNullOrWhiteSpace(row.Tag as string)
                ? null
                : ((string)row.Tag).Trim();
            result.Add(new DialogueLine
            {
                LineId = Convert.ToString(row.Cells[LineIdColumnIndex].Value)?.Trim() ?? "",
                Speaker = speaker,
                Text = text,
                RandomGroupId = groupId,
                Weight = groupId is null ? null : ReadWeight(row),
                CameraZoomPercent = ReadCameraZoom(row),
            });
        }
        if (result.Count == 0)
        {
            if (allowEmpty) return result;
            MessageBox.Show(
                this,
                "「可互動時」與「不可互動時」頁籤都必須至少保留一句非空白的對話。",
                "對話腳本",
                MessageBoxButtons.OK,
                MessageBoxIcon.Information);
            return null;
        }
        return result;
    }

    private void RefreshSpeakerOptions()
    {
        foreach (var column in new[]
        {
            _successSpeakerColumn,
            _failureSpeakerColumn,
            _survivalFailureSpeakerColumn,
            _completionSpeakerColumn,
        })
        {
            column.Items.Clear();
            // 空白是合法值，而且每一句都明確代表不顯示發話者。
            column.Items.Add("");
            column.Items.Add(NarrationOption);
            foreach (var speaker in _speakers) column.Items.Add(speaker);
            foreach (var speaker in _knownSpeakers) column.Items.Add(speaker);
            column.Items.Add(AddSpeakerOption);
        }
    }

    /// <summary>
    /// 從多段對話收集「實際有台詞使用」的發話者（去除空白與大小寫重複），供下拉選單共用。
    /// 只看台詞而不看 Speakers 宣告清單，避免已改名或不再使用的舊名稱繼續出現在選單裡。
    /// </summary>
    public static IReadOnlyList<string> CollectSpeakers(IEnumerable<DialogueScript?> scripts) =>
        CollectSpeakerNames(scripts
            .Where(script => script is not null)
            .SelectMany(script => script!.Lines.Select(line => line.Speaker)));

    private static List<string> CollectSpeakerNames(IEnumerable<string?> names) => names
        .Where(name => !string.IsNullOrWhiteSpace(name))
        .Select(name => name!.Trim())
        .Where(name => name != NarrationOption && name != AddSpeakerOption)
        .Distinct(StringComparer.OrdinalIgnoreCase)
        .ToList();

    private string RegisterSpeakerOption(
        string speaker,
        DataGridViewComboBoxCell? activeCell = null)
    {
        var normalized = speaker.Trim();
        var existing = _speakers.FirstOrDefault(item =>
            item.Equals(normalized, StringComparison.OrdinalIgnoreCase));
        if (existing is not null) return existing;
        // 其他段落已有的名字（含大小寫不同的輸入）一律採用既有寫法，避免名稱分歧。
        var known = _knownSpeakers.FirstOrDefault(item =>
            item.Equals(normalized, StringComparison.OrdinalIgnoreCase));
        if (known is not null)
        {
            _knownSpeakers.Remove(known);
            _speakers.Add(known);
            return known;
        }

        _speakers.Add(normalized);
        foreach (var column in new[]
        {
            _successSpeakerColumn,
            _failureSpeakerColumn,
            _survivalFailureSpeakerColumn,
            _completionSpeakerColumn,
        })
        {
            if (column.Items.Contains(normalized)) continue;
            var addOptionIndex = column.Items.IndexOf(AddSpeakerOption);
            column.Items.Insert(
                addOptionIndex >= 0 ? addOptionIndex : column.Items.Count,
                normalized);
        }
        if (activeCell is not null && !activeCell.Items.Contains(normalized))
        {
            var addOptionIndex = activeCell.Items.IndexOf(AddSpeakerOption);
            activeCell.Items.Insert(
                addOptionIndex >= 0 ? addOptionIndex : activeCell.Items.Count,
                normalized);
        }
        return normalized;
    }

    private void GridOnCellMouseDown(
        object? sender,
        DataGridViewCellMouseEventArgs eventArgs)
    {
        if (
            sender is not DataGridView grid ||
            eventArgs.Button != MouseButtons.Left ||
            eventArgs.RowIndex < 0
        )
        {
            return;
        }

        var selected = _selectedRows.TryGetValue(grid, out var remembered)
            ? remembered.ToHashSet()
            : new HashSet<int>();
        if ((ModifierKeys & Keys.Shift) != Keys.Shift)
        {
            _selectedRows[grid] = new HashSet<int> { eventArgs.RowIndex };
            return;
        }

        if (!selected.Add(eventArgs.RowIndex))
        {
            selected.Remove(eventArgs.RowIndex);
        }
        _selectedRows[grid] = selected;

        BeginInvoke(new Action(() =>
        {
            if (!IsDisposed && !grid.IsDisposed)
            {
                ApplyGridSelection(grid, selected);
            }
        }));
    }

    /// <summary>
    /// 沒按 Shift 的滑鼠點擊只能選到被點的那一列。按下滑鼠的瞬間若列高改變（前一句結束編輯後縮回），
    /// 游標底下會換成別列，表格會當成拖曳而一次選取很多列；這裡把選取拉回點擊時記下的列。
    /// </summary>
    private void GridOnSelectionChanged(object? sender, EventArgs eventArgs)
    {
        if (
            sender is DataGridView grid &&
            (MouseButtons & MouseButtons.Left) == MouseButtons.Left &&
            (ModifierKeys & Keys.Shift) != Keys.Shift
        )
        {
            SyncGridSelection(grid);
        }
    }

    /// <summary>
    /// 點一下文案格子就把游標插在點到的位置（內建行為會全選整段文字，想插入文字時得再點一次，
    /// 第二下又容易被當成雙擊而選取一大段）。用鍵盤移到格子時仍維持全選。
    /// </summary>
    private static void GridOnCellMouseUp(object? sender, DataGridViewCellMouseEventArgs eventArgs)
    {
        if (
            sender is not DataGridView grid ||
            eventArgs.Button != MouseButtons.Left ||
            eventArgs.RowIndex < 0 ||
            eventArgs.ColumnIndex != TextColumnIndex ||
            (ModifierKeys & Keys.Shift) == Keys.Shift ||
            !grid.IsCurrentCellInEditMode ||
            grid.CurrentCell?.RowIndex != eventArgs.RowIndex ||
            grid.EditingControl is not DataGridViewTextBoxEditingControl editor ||
            editor.SelectionLength != editor.TextLength
        )
        {
            return;
        }
        PlaceCaretAtCursor(editor);
        // 列高在編輯開始後才調整（FitEditingRowToText），調整後依新的排版再放一次
        editor.BeginInvoke(new Action(() => PlaceCaretAtCursor(editor)));
    }

    private static void PlaceCaretAtCursor(TextBox editor)
    {
        if (editor.IsDisposed || !editor.Visible) return;
        var point = editor.PointToClient(Cursor.Position);
        if (!editor.ClientRectangle.Contains(point)) return;
        var index = editor.GetCharIndexFromPosition(point);
        // 點在最後一個字的右半邊時，游標放到結尾
        var charPos = editor.GetPositionFromCharIndex(index);
        if (index == editor.TextLength - 1 && point.X > charPos.X + editor.Font.Height / 2) index = editor.TextLength;
        editor.Select(Math.Clamp(index, 0, editor.TextLength), 0);
        editor.ScrollToCaret();
    }

    private void SyncGridSelection(DataGridView grid)
    {
        if (
            _syncingSelection ||
            (ModifierKeys & Keys.Shift) == Keys.Shift ||
            !_selectedRows.TryGetValue(grid, out var remembered) ||
            remembered.Count == 0 ||
            remembered.Any(index => index >= grid.Rows.Count)
        )
        {
            return;
        }

        _syncingSelection = true;
        try
        {
            foreach (DataGridViewRow row in grid.Rows)
            {
                var shouldSelect = remembered.Contains(row.Index);
                if (row.Selected != shouldSelect) row.Selected = shouldSelect;
            }
        }
        finally
        {
            _syncingSelection = false;
        }
    }

    private static void GridOnCellBeginEdit(
        object? sender,
        DataGridViewCellCancelEventArgs eventArgs)
    {
        if (
            sender is DataGridView grid &&
            eventArgs.ColumnIndex == WeightColumnIndex &&
            grid.Rows[eventArgs.RowIndex].Tag is not string
        )
        {
            eventArgs.Cancel = true;
        }
    }

    private static void GridOnCellParsing(
        object? sender,
        DataGridViewCellParsingEventArgs eventArgs)
    {
        if (
            sender is DataGridView &&
            eventArgs.RowIndex >= 0 &&
            eventArgs.ColumnIndex == TextColumnIndex &&
            eventArgs.Value is string editedText
        )
        {
            // 編輯框使用 \r\n；存回時統一成 \n，與遊戲資料格式一致
            eventArgs.Value = editedText.Replace("\r\n", "\n", StringComparison.Ordinal);
            eventArgs.ParsingApplied = true;
            return;
        }

        if (
            sender is not DataGridView ||
            eventArgs.RowIndex < 0 ||
            eventArgs.ColumnIndex != SpeakerColumnIndex ||
            !string.IsNullOrWhiteSpace(Convert.ToString(eventArgs.Value))
        )
        {
            return;
        }

        // ComboBox 儲存格原本會拒絕不在清單內的空字串，造成 Enter 無法結束編輯。
        eventArgs.Value = "";
        eventArgs.ParsingApplied = true;
    }

    private void GridOnCellValidating(
        object? sender,
        DataGridViewCellValidatingEventArgs eventArgs)
    {
        if (
            sender is DataGridView speakerGrid &&
            eventArgs.RowIndex >= 0 &&
            eventArgs.ColumnIndex == SpeakerColumnIndex
        )
        {
            var speaker = Convert.ToString(eventArgs.FormattedValue)?.Trim() ?? "";
            var cell = (DataGridViewComboBoxCell)speakerGrid
                .Rows[eventArgs.RowIndex]
                .Cells[SpeakerColumnIndex];
            if (speaker.Length == 0 || speaker == NarrationOption)
            {
                cell.Value = "";
                if (speakerGrid.EditingControl is DataGridViewComboBoxEditingControl blankEditor)
                {
                    blankEditor.Text = "";
                }
                return;
            }
            if (
                !speaker.Equals(AddSpeakerOption, StringComparison.Ordinal)
            )
            {
                var registered = RegisterSpeakerOption(speaker, cell);
                cell.Value = registered;
                if (speakerGrid.EditingControl is DataGridViewComboBoxEditingControl editor)
                {
                    editor.Text = registered;
                }
            }
            return;
        }

        if (
            sender is not DataGridView grid ||
            eventArgs.RowIndex < 0 ||
            eventArgs.ColumnIndex != WeightColumnIndex ||
            grid.Rows[eventArgs.RowIndex].Tag is not string
        )
        {
            return;
        }
        if (
            !int.TryParse(Convert.ToString(eventArgs.FormattedValue), out var weight) ||
            weight is < 1 or > 999
        )
        {
            grid.Rows[eventArgs.RowIndex].ErrorText = "權重必須是 1～999 的整數。";
            eventArgs.Cancel = true;
        }
        else
        {
            grid.Rows[eventArgs.RowIndex].ErrorText = "";
        }
    }

    private static void GridOnEditingControlShowing(
        object? sender,
        DataGridViewEditingControlShowingEventArgs eventArgs)
    {
        if (sender is DataGridView styledGrid) EnsureEditingColors(styledGrid, eventArgs);
        if (
            sender is DataGridView textGrid &&
            textGrid.CurrentCell?.ColumnIndex == TextColumnIndex &&
            eventArgs.Control is DataGridViewTextBoxEditingControl textEditor
        )
        {
            textEditor.TextChanged -= TextEditorOnTextChanged;
            textEditor.TextChanged += TextEditorOnTextChanged;
            // 開始編輯時先依目前內容撐開一次（含原本已有的多行台詞）
            // 編輯框尚未建立視窗（例如表單還沒顯示的自我測試）時不能 BeginInvoke，直接計算
            if (textGrid.IsHandleCreated) textGrid.BeginInvoke(new Action(() => FitEditingRowToText(textEditor)));
            else FitEditingRowToText(textEditor);
            return;
        }

        if (
            sender is not DataGridView grid ||
            grid.CurrentCell?.ColumnIndex != SpeakerColumnIndex ||
            eventArgs.Control is not DataGridViewComboBoxEditingControl editor
        )
        {
            return;
        }

        editor.DropDownStyle = ComboBoxStyle.DropDown;
        // 深色主題下下拉清單原本是黑底黑字，只有選取項看得到；改為自行繪製清單項目。
        editor.DrawMode = DrawMode.OwnerDrawFixed;
        editor.DrawItem -= SpeakerEditorOnDrawItem;
        editor.DrawItem += SpeakerEditorOnDrawItem;
        editor.MaxDropDownItems = 14;
        editor.IntegralHeight = false;
        editor.DropDownHeight = Math.Max(editor.ItemHeight, 18) * Math.Min(Math.Max(editor.Items.Count, 1), 14) + 4;
        editor.AutoCompleteMode = AutoCompleteMode.None;
        editor.AutoCompleteSource = AutoCompleteSource.None;
        editor.KeyDown -= SpeakerEditorOnKeyDown;
        editor.KeyDown += SpeakerEditorOnKeyDown;
    }

    /// <summary>
    /// 上移／下移會重新插入一列；之後第一次進入該列的格子時，表格給編輯框的樣式沒有底色
    /// （Color.Empty），編輯框會變成黑底黑字、整格看起來一片黑。這裡補回表格原本的配色。
    /// </summary>
    private static void EnsureEditingColors(
        DataGridView grid,
        DataGridViewEditingControlShowingEventArgs eventArgs)
    {
        var style = eventArgs.CellStyle;
        var rowStyle = grid.CurrentRow?.DefaultCellStyle;
        var backColor = style.BackColor.A == 255
            ? style.BackColor
            : rowStyle is { BackColor.A: 255 } ? rowStyle.BackColor : grid.DefaultCellStyle.BackColor;
        var foreColor = style.BackColor.A == 255 && !style.ForeColor.IsEmpty
            ? style.ForeColor
            : grid.DefaultCellStyle.ForeColor;
        style.BackColor = backColor;
        style.ForeColor = foreColor;
        if (eventArgs.Control is DataGridViewTextBoxEditingControl editor)
        {
            editor.BackColor = backColor;
            editor.ForeColor = foreColor;
            grid.EditingPanel.BackColor = backColor;
        }
    }

    private static void TextEditorOnTextChanged(object? sender, EventArgs eventArgs)
    {
        if (sender is DataGridViewTextBoxEditingControl editor) FitEditingRowToText(editor);
    }

    [System.Runtime.InteropServices.DllImport("user32.dll")]
    private static extern IntPtr SendMessage(IntPtr hwnd, int message, IntPtr wParam, IntPtr lParam);
    private const int EmLineScroll = 0x00B6;
    private const int EmGetFirstVisibleLine = 0x00CE;

    /// <summary>
    /// 文案編輯中即時依內容調整列高（Shift+Enter 換行時格子跟著長高、刪行時縮回），
    /// 並讓視窗跟著長高；內容全部放得下時把捲動拉回第一行，避免前一句被推出格子外。
    /// 自動列高（AllCells）只看已提交的值、編輯途中也不會重算，所以編輯文案時暫停自動列高、
    /// 直接設定這一列的高度；編輯結束（GridOnCellEndEdit）再恢復自動列高。
    /// </summary>
    private static void FitEditingRowToText(DataGridViewTextBoxEditingControl editor)
    {
        if (editor.IsDisposed || editor.EditingControlDataGridView is not { } grid ||
            !grid.IsCurrentCellInEditMode || !ReferenceEquals(grid.EditingControl, editor) ||
            grid.CurrentRow is not { } row || grid.CurrentCell?.ColumnIndex != TextColumnIndex)
        {
            return;
        }
        var text = editor.Text;
        // 結尾是換行時，最後一個空行也要算進高度
        if (text.Length == 0 || text.EndsWith('\n')) text += " ";
        // 用文案欄的欄寬計算，不用編輯框目前的寬度：編輯框剛出現、還沒擺進格子時寬度是舊值
        // （預設 100px 或上一格的寬度），會把一行字算成好幾行，使整列突然變得很高。
        var width = Math.Max(20, grid.Columns[TextColumnIndex].Width - 12);
        var measured = TextRenderer.MeasureText(
            text,
            editor.Font,
            new Size(width, int.MaxValue),
            TextFormatFlags.WordBreak | TextFormatFlags.TextBoxControl | TextFormatFlags.NoPadding);
        var needed = Math.Max(grid.RowTemplate.MinimumHeight, measured.Height + 12);
        if (row.Height != needed)
        {
            if (grid.AutoSizeRowsMode != DataGridViewAutoSizeRowsMode.None)
            {
                grid.AutoSizeRowsMode = DataGridViewAutoSizeRowsMode.None;
            }
            row.Height = needed;
            if (grid.FindForm() is DialogueEditorForm form) form.FitHeightToContent(growOnly: true);
        }
        if (editor.IsHandleCreated && editor.ClientSize.Height >= measured.Height)
        {
            var firstVisible = (int)SendMessage(editor.Handle, EmGetFirstVisibleLine, IntPtr.Zero, IntPtr.Zero);
            if (firstVisible > 0) SendMessage(editor.Handle, EmLineScroll, IntPtr.Zero, (IntPtr)(-firstVisible));
        }
    }

    /// <summary>
    /// 文案欄專用儲存格：編輯框一律貼滿整格（不使用內建的往下置中位置），
    /// 並把台詞裡的 \n 轉成編輯框能顯示的換行（存回時由 CellParsing 轉回 \n）。
    /// </summary>
    private sealed class DialogueTextCell : DataGridViewTextBoxCell
    {
        public override void InitializeEditingControl(
            int rowIndex,
            object? initialFormattedValue,
            DataGridViewCellStyle dataGridViewCellStyle)
        {
            var value = initialFormattedValue as string;
            if (value is not null && value.Contains('\n') && !value.Contains("\r\n", StringComparison.Ordinal))
            {
                value = value.Replace("\n", "\r\n", StringComparison.Ordinal);
            }
            base.InitializeEditingControl(rowIndex, value ?? initialFormattedValue, dataGridViewCellStyle);
        }

        public override void PositionEditingControl(
            bool setLocation,
            bool setSize,
            Rectangle cellBounds,
            Rectangle cellClip,
            DataGridViewCellStyle cellStyle,
            bool singleVerticalBorderAdded,
            bool singleHorizontalBorderAdded,
            bool isFirstDisplayedColumn,
            bool isFirstDisplayedRow)
        {
            base.PositionEditingControl(
                setLocation, setSize, cellBounds, cellClip, cellStyle,
                singleVerticalBorderAdded, singleHorizontalBorderAdded,
                isFirstDisplayedColumn, isFirstDisplayedRow);
            if (DataGridView?.EditingControl is not Control editor) return;
            var panel = DataGridView.EditingPanel.ClientSize;
            editor.Bounds = new Rectangle(3, 3, Math.Max(1, panel.Width - 5), Math.Max(1, panel.Height - 4));
        }
    }

    private static void SpeakerEditorOnDrawItem(object? sender, DrawItemEventArgs eventArgs)
    {
        if (sender is not ComboBox editor || eventArgs.Index < 0) return;
        var selected = (eventArgs.State & DrawItemState.Selected) == DrawItemState.Selected;
        using (var background = new SolidBrush(selected ? Color.FromArgb(43, 94, 91) : Color.FromArgb(27, 30, 37)))
        {
            eventArgs.Graphics.FillRectangle(background, eventArgs.Bounds);
        }
        var value = Convert.ToString(editor.Items[eventArgs.Index]) ?? "";
        var isHint = value.Length == 0 || value == NarrationOption || value == AddSpeakerOption;
        var text = value.Length == 0 ? "（空白）" : value;
        var color = isHint && !selected ? Color.FromArgb(150, 162, 172) : Color.WhiteSmoke;
        if (value == AddSpeakerOption && !selected) color = Color.FromArgb(205, 180, 112);
        TextRenderer.DrawText(
            eventArgs.Graphics,
            text,
            eventArgs.Font ?? editor.Font,
            Rectangle.Inflate(eventArgs.Bounds, -4, 0),
            color,
            TextFormatFlags.VerticalCenter | TextFormatFlags.Left | TextFormatFlags.EndEllipsis);
    }

    private static void SpeakerEditorOnKeyDown(object? sender, KeyEventArgs eventArgs)
    {
        if (
            eventArgs.KeyCode != Keys.Enter ||
            sender is not DataGridViewComboBoxEditingControl editor ||
            editor.DroppedDown ||
            editor.EditingControlDataGridView is not { } grid
        )
        {
            return;
        }

        grid.NotifyCurrentCellDirty(true);
        if (!grid.EndEdit()) return;
        eventArgs.Handled = true;
        eventArgs.SuppressKeyPress = true;
        grid.Focus();
    }

    private static void GridOnCellDoubleClick(
        object? sender,
        DataGridViewCellEventArgs eventArgs)
    {
        if (
            sender is not DataGridView grid ||
            eventArgs.RowIndex < 0 ||
            eventArgs.ColumnIndex != SpeakerColumnIndex
        )
        {
            return;
        }

        grid.CurrentCell = grid.Rows[eventArgs.RowIndex].Cells[SpeakerColumnIndex];
        if (!grid.BeginEdit(true) ||
            grid.EditingControl is not DataGridViewComboBoxEditingControl editor)
        {
            return;
        }
        editor.DroppedDown = false;
        editor.Focus();
        editor.SelectAll();
    }

    private static void GridOnCellEndEdit(
        object? sender,
        DataGridViewCellEventArgs eventArgs)
    {
        if (
            sender is DataGridView textGrid &&
            eventArgs.RowIndex >= 0 &&
            eventArgs.ColumnIndex == TextColumnIndex
        )
        {
            // 編輯期間暫停的自動列高恢復，改由已提交的文案重新計算
            if (textGrid.AutoSizeRowsMode != DataGridViewAutoSizeRowsMode.AllCells)
            {
                textGrid.AutoSizeRowsMode = DataGridViewAutoSizeRowsMode.AllCells;
            }
            return;
        }

        if (
            sender is not DataGridView grid ||
            eventArgs.RowIndex < 0 ||
            eventArgs.ColumnIndex != WeightColumnIndex
        )
        {
            return;
        }
        var row = grid.Rows[eventArgs.RowIndex];
        row.ErrorText = "";
        if (row.Tag is string)
        {
            row.Cells[WeightColumnIndex].Value = ReadWeight(row);
        }
    }

    private void GridOnCellValueChanged(object? sender, DataGridViewCellEventArgs eventArgs)
    {
        if (_handlingSpeakerChoice) return;
        if (sender is not DataGridView grid) return;
        if (eventArgs.RowIndex < 0) return;
        if (eventArgs.ColumnIndex == TextColumnIndex)
        {
            UpdateCharCount(grid.Rows[eventArgs.RowIndex]);
            return;
        }
        if (eventArgs.ColumnIndex != SpeakerColumnIndex) return;
        var cell = grid.Rows[eventArgs.RowIndex].Cells[eventArgs.ColumnIndex];
        var value = Convert.ToString(cell.Value);
        var isNarration = string.Equals(value, NarrationOption, StringComparison.Ordinal);
        if (!isNarration && !string.Equals(value, AddSpeakerOption, StringComparison.Ordinal)) return;

        _handlingSpeakerChoice = true;
        try
        {
            var newSpeaker = isNarration ? "" : PromptForSpeakerName();
            ApplySpeakerChoice(grid, eventArgs.RowIndex, newSpeaker);
        }
        finally
        {
            _handlingSpeakerChoice = false;
        }
    }

    private void ApplySpeakerChoice(DataGridView grid, int rowIndex, string? speaker)
    {
        var cell = (DataGridViewComboBoxCell)grid.Rows[rowIndex].Cells[SpeakerColumnIndex];
        var value = string.IsNullOrWhiteSpace(speaker)
            ? ""
            : RegisterSpeakerOption(speaker, cell);

        // 不要在 ComboBox 尚在編輯時呼叫 RefreshSpeakerOptions 清空整個清單；
        // 只增量加入新名字，才能保留目前的編輯控制項與選取值。
        if (grid.EditingControl is DataGridViewComboBoxEditingControl editor)
        {
            if (!editor.Items.Contains(value))
            {
                var addOptionIndex = editor.Items.IndexOf(AddSpeakerOption);
                editor.Items.Insert(
                    addOptionIndex >= 0 ? addOptionIndex : editor.Items.Count,
                    value);
            }
            editor.SelectedItem = value;
            editor.Text = value;
        }
        cell.Value = value;
    }

    /// <summary>字數欄：超過遊戲單頁字數時以橘色標示並提示約略頁數。</summary>
    private static void UpdateCharCount(DataGridViewRow row)
    {
        if (row.Cells.Count <= CharCountColumnIndex) return;
        var text = (Convert.ToString(row.Cells[TextColumnIndex].Value) ?? "")
            .Replace("\r", "", StringComparison.Ordinal);
        var length = text.Trim().Length;
        var cell = row.Cells[CharCountColumnIndex];
        if (length > DialoguePageCharacters)
        {
            var pages = (int)Math.Ceiling(length / (double)DialoguePageCharacters);
            cell.Value = $"{length}（約{pages}頁）";
            cell.Style.ForeColor = Color.FromArgb(245, 170, 80);
            cell.ToolTipText = $"超過 {DialoguePageCharacters} 字，遊戲中會自動分頁（約 {pages} 頁）。";
        }
        else
        {
            cell.Value = length;
            cell.Style.ForeColor = Color.FromArgb(155, 166, 176);
            cell.ToolTipText = "";
        }
    }

    /// <summary>空白發話者顯示灰色「旁白」提示，與「忘了填」區分；實際儲存值仍為空白。</summary>
    private static void GridOnCellPainting(object? sender, DataGridViewCellPaintingEventArgs eventArgs)
    {
        if (
            sender is not DataGridView grid ||
            eventArgs.RowIndex < 0 ||
            eventArgs.ColumnIndex != SpeakerColumnIndex ||
            !string.IsNullOrWhiteSpace(Convert.ToString(eventArgs.Value)) ||
            (grid.IsCurrentCellInEditMode &&
             grid.CurrentCell?.RowIndex == eventArgs.RowIndex &&
             grid.CurrentCell?.ColumnIndex == eventArgs.ColumnIndex) ||
            eventArgs.Graphics is null
        )
        {
            return;
        }

        eventArgs.Paint(eventArgs.ClipBounds, DataGridViewPaintParts.All);
        using var font = new Font(eventArgs.CellStyle?.Font ?? grid.Font, FontStyle.Italic);
        var bounds = Rectangle.Inflate(eventArgs.CellBounds, -6, 0);
        bounds.Width = Math.Max(0, bounds.Width - 18); // 保留下拉箭頭位置
        TextRenderer.DrawText(
            eventArgs.Graphics,
            NarrationPlaceholder,
            font,
            bounds,
            Color.FromArgb(128, 138, 148),
            TextFormatFlags.VerticalCenter | TextFormatFlags.Left | TextFormatFlags.EndEllipsis);
        eventArgs.Handled = true;
    }

    private ContextMenuStrip CreateGridContextMenu(DataGridView grid)
    {
        var menu = new ContextMenuStrip();
        menu.Items.Add("複製 Line ID", null, (_, _) => CopyCurrentLineId());
        menu.Items.Add("複製文案", null, (_, _) =>
        {
            if (grid.CurrentRow is { } row)
                CopyToClipboard(Convert.ToString(row.Cells[TextColumnIndex].Value) ?? "", "文案");
        });
        menu.Items.Add("設為旁白（無發話者）", null, (_, _) =>
        {
            grid.EndEdit();
            foreach (var index in GetSelectedRowIndexes(grid).DefaultIfEmpty(grid.CurrentRow?.Index ?? -1))
            {
                if (index >= 0) ApplySpeakerChoice(grid, index, "");
            }
        });
        grid.CellMouseDown += (_, eventArgs) =>
        {
            // 右鍵先選中該列，選單動作才會作用在滑鼠所指的句子上。
            if (eventArgs.Button != MouseButtons.Right || eventArgs.RowIndex < 0) return;
            if (!grid.Rows[eventArgs.RowIndex].Selected)
            {
                ApplyGridSelection(grid, new[] { eventArgs.RowIndex });
            }
        };
        return menu;
    }

    private void CopyCurrentLineId()
    {
        var grid = ActiveGrid;
        if (grid.CurrentRow is not { } row) return;
        CopyToClipboard(Convert.ToString(row.Cells[LineIdColumnIndex].Value) ?? "", "Line ID");
    }

    private void CopyToClipboard(string value, string label)
    {
        if (string.IsNullOrEmpty(value)) return;
        try
        {
            Clipboard.SetText(value);
            _copyFeedback.Text = $"已複製{label}：{(value.Length > 40 ? value[..40] + "…" : value)}";
        }
        catch (System.Runtime.InteropServices.ExternalException)
        {
            _copyFeedback.Text = "剪貼簿暫時被其他程式占用，請再試一次。";
        }
        _copyFeedbackTimer.Stop();
        _copyFeedbackTimer.Start();
    }

    protected override bool ProcessCmdKey(ref Message message, Keys keyData)
    {
        if (keyData == (Keys.Control | Keys.S))
        {
            SaveDialogues();
            return true;
        }
        if (keyData == (Keys.Control | Keys.PageUp) && _previousSectionButton.Visible)
        {
            NavigateSection(-1);
            return true;
        }
        if (keyData == (Keys.Control | Keys.PageDown) && _nextSectionButton.Visible)
        {
            NavigateSection(1);
            return true;
        }
        return base.ProcessCmdKey(ref message, keyData);
    }

    private string? PromptForSpeakerName()
    {
        using var prompt = new Form
        {
            Text = "新增發話者",
            StartPosition = FormStartPosition.CenterParent,
            FormBorderStyle = FormBorderStyle.FixedDialog,
            MinimizeBox = false,
            MaximizeBox = false,
            ClientSize = new Size(390, 142),
            BackColor = Color.FromArgb(25, 28, 34),
            ForeColor = Color.WhiteSmoke,
        };
        var label = new Label
        {
            Text = "輸入新的發話者名稱：",
            AutoSize = false,
            ForeColor = Color.FromArgb(190, 200, 208),
        };
        label.SetBounds(14, 14, 350, 24);
        var input = new TextBox
        {
            BackColor = Color.FromArgb(18, 21, 27),
            ForeColor = Color.WhiteSmoke,
        };
        input.SetBounds(14, 42, 360, 27);
        var cancel = CreateButton("取消", (_, _) => prompt.DialogResult = DialogResult.Cancel);
        cancel.SetBounds(206, 91, 80, 32);
        var confirm = CreateButton("新增", (_, _) => prompt.DialogResult = DialogResult.OK);
        confirm.SetBounds(294, 91, 80, 32);
        prompt.Controls.Add(label);
        prompt.Controls.Add(input);
        prompt.Controls.Add(cancel);
        prompt.Controls.Add(confirm);
        prompt.AcceptButton = confirm;
        prompt.CancelButton = cancel;
        prompt.Shown += (_, _) => input.Focus();
        return prompt.ShowDialog(this) == DialogResult.OK
            ? input.Text.Trim()
            : null;
    }
}
