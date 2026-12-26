using System.Collections;
using System.Drawing;
using System.IO;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Echoes.MapEditor;

// 2D／3D 鋪設切換。3D 畫面是場景本身的頁面（scenes-3d/<場景>/<場景>.html?mapeditor=1），
// 範圍與點在頁面裡編輯；這裡負責載入、存檔，以及開啟與 2D 共用的劇情視窗。
public sealed partial class MainForm
{
    private const string Scene3DHost = "echoes-3d.local";
    private readonly Panel _panel3D = new() { Dock = DockStyle.Fill, Visible = false, BackColor = Color.FromArgb(14, 17, 22) };
    private readonly Label _panel3DMessage = new()
    {
        Dock = DockStyle.Fill,
        TextAlign = ContentAlignment.MiddleCenter,
        ForeColor = Color.FromArgb(200, 208, 216),
        Font = new Font("Microsoft JhengHei UI", 11),
    };
    private readonly ToolStripButton _mode2DButton = new("2D 鋪設") { Checked = true, ToolTipText = "在地圖圖片上鋪設" };
    private readonly ToolStripButton _mode3DButton = new("3D 鋪設") { ToolTipText = "在 3D 場景上鋪設；劇情內容與 2D 共用" };
    private readonly ToolStripDropDownButton _scene3DMenu = new("3D 場景") { ToolTipText = "直接開啟任何一個 3D 場景，包括沒有 2D 地圖的" };
    private readonly List<ToolStripItem> _toolbar2DItems = new();
    private Control? _split2D;
    private Control? _visibilityBar;
    private WebView2? _web3D;
    private Scene3DDocument? _scene3D;
    private bool _mode3D;
    /// <summary>目前開啟的場景沒有 2D 地圖，所有內容都存在 .scene3d.json。</summary>
    private bool _only3DScene;
    private bool _web3DReady;
    private bool _dirty3D;
    /// <summary>每次開頁都換一個網址：同一個網址只差 #walk 時，瀏覽器只會頁內跳轉，不會重新載入。</summary>
    private int _visit3D;

    private bool HasUnsavedChanges => _dirty || _dirty3D;

    private void InitializeScene3D(Control split, Control visibilityBar)
    {
        _split2D = split;
        _visibilityBar = visibilityBar;
        _toolbar2DItems.AddRange(_mode2DButton.Owner!.Items.Cast<ToolStripItem>().Where(item => item.Text == "前景圖層"));
        _panel3D.Controls.Add(_panel3DMessage);
        Controls.Add(_panel3D);
        Controls.SetChildIndex(_panel3D, 0);
        _mode2DButton.Click += (_, _) => SetMode3D(false);
        _mode3DButton.Click += (_, _) => SetMode3D(true);
        // 九宮格的場景依格號排前面，試做場景與地下城放在分隔線下面
        var separated = false;
        foreach (var entry in Scene3DEntry.Load(_projectRoot).OrderBy(entry => entry.Cell == 0 ? int.MaxValue : entry.Cell))
        {
            if (entry.Cell == 0 && !separated)
            {
                separated = true;
                _scene3DMenu.DropDownItems.Add(new ToolStripSeparator());
            }
            var has2D = File.Exists(entry.ScenePath(_projectRoot!));
            var item = new ToolStripMenuItem($"{(entry.Cell > 0 ? $"{entry.Cell:00}　" : "")}{entry.Name}　{entry.Id}{(has2D ? "" : "（只有 3D）")}") { Tag = entry.Id };
            item.Click += (_, _) => OpenScene3D(entry);
            _scene3DMenu.DropDownItems.Add(item);
        }
        _scene3DMenu.DropDownOpening += (_, _) =>
        {
            foreach (var item in _scene3DMenu.DropDownItems.OfType<ToolStripMenuItem>())
                item.Checked = _imagePath is not null && item.Tag is string id && id.Equals(_canvas.Document.SceneId, StringComparison.OrdinalIgnoreCase);
        };
    }

    /// <summary>開啟 3D 場景。有 2D 地圖的載入那張地圖再切到 3D；沒有的建立只存 3D 檔的場景。</summary>
    internal void OpenScene3D(Scene3DEntry entry)
    {
        if (!ConfirmDiscardChanges()) return;
        var scenePath = entry.ScenePath(_projectRoot!);
        if (File.Exists(scenePath)) LoadSceneFile(scenePath);
        else
        {
            var document = SceneDocument.CreateForImage(entry.Map + ".png", 1254, 1254);
            document.SceneId = entry.Id;
            document.DisplayName = entry.Name;
            _only3DScene = true;
            ApplyLoadedScene(document, new Bitmap(1254, 1254), Path.ChangeExtension(scenePath, null), scenePath, only3D: true);
        }
        SetMode3D(true);
    }

    internal void SetMode3D(bool enabled)
    {
        if (!enabled && _only3DScene)
        {
            _mode2DButton.Checked = false;
            _mode3DButton.Checked = true;
            _statusLabel.Text = $"{_canvas.Document.SceneId} 沒有 2D 地圖，只能用 3D 鋪設";
            return;
        }
        if (enabled && FindScene3DPage(out var problem) is null)
        {
            MessageBox.Show(this, problem, "無法開啟 3D 鋪設", MessageBoxButtons.OK, MessageBoxIcon.Information);
            enabled = false;
        }
        _mode2DButton.Checked = !enabled;
        _mode3DButton.Checked = enabled;
        if (_mode3D == enabled) return;
        if (enabled && !LoadScene3DDocument())
        {
            _mode2DButton.Checked = true;
            _mode3DButton.Checked = false;
            return;
        }
        _mode3D = enabled;
        SuspendLayout();
        foreach (var item in _toolbar2DItems) item.Visible = !enabled;
        _visibilityBar!.Visible = !enabled;
        _split2D!.Visible = !enabled;
        _panel3D.Visible = enabled;
        ResumeLayout();
        if (enabled)
        {
            _statusLabel.Text = "3D 鋪設：工具在場景上方，設定在右側；Ctrl+S 儲存";
            if (_web3DReady) PostStories();
            else _ = OpenScene3DPageAsync();
            _web3D?.Focus();
        }
        else
        {
            SetActiveTool(EditorTool.Select);
        }
    }

    /// <summary>目前地圖對應的 3D 頁面；scenes-3d/editor-scenes.json 登記支援 3D 鋪設的場景。</summary>
    private string? FindScene3DPage(out string problem)
    {
        problem = "";
        if (_projectRoot is null || _scenePath is null)
        {
            problem = "請先開啟專案內已儲存的地圖。";
            return null;
        }
        var sceneId = _canvas.Document.SceneId;
        var entry = Scene3DEntry.Load(_projectRoot).FirstOrDefault(item => item.Id.Equals(sceneId, StringComparison.OrdinalIgnoreCase));
        if (entry is null)
        {
            problem = $"地圖 {sceneId} 沒有對應的 3D 場景。工具列「3D 場景」列出所有可用的場景。";
            return null;
        }
        var page = Path.GetFullPath(Path.Combine(_projectRoot, "scenes-3d", entry.Page));
        if (!File.Exists(page))
        {
            problem = $"還沒有產生 {sceneId} 的 3D 場景檔。\n請先在 scenes-3d/{entry.Source} 執行 node build.cjs。";
            return null;
        }
        return page;
    }

    private bool LoadScene3DDocument()
    {
        if (_scene3D is not null) return true;
        try
        {
            _scene3D = Scene3DDocument.Load(Scene3DDocument.PathFor(_scenePath!), _canvas.Document.SceneId);
            _dirty3D = false;
            return true;
        }
        catch (Exception exception)
        {
            ShowError("無法開啟 3D 鋪設資料", exception);
            return false;
        }
    }

    /// <summary>換地圖時呼叫：丟掉上一張地圖的 3D 資料，仍在 3D 模式就載入新的。</summary>
    private void ResetScene3D()
    {
        _scene3D = null;
        _dirty3D = false;
        _renamedEntries.Clear();
        _web3DReady = false;
        _mode2DButton.Enabled = !_only3DScene;
        if (!_mode3D) return;
        if (FindScene3DPage(out _) is null || !LoadScene3DDocument())
        {
            SetMode3D(false);
            _statusLabel.Text = "這張地圖還沒有 3D 場景，已切回 2D 鋪設";
            return;
        }
        _ = OpenScene3DPageAsync();
    }

    private async Task OpenScene3DPageAsync()
    {
        try
        {
            _web3DReady = false;
            ShowPanel3DMessage("正在載入 3D 場景…");
            if (_web3D is null)
            {
                var web = new WebView2 { Dock = DockStyle.Fill, DefaultBackgroundColor = Color.FromArgb(14, 17, 22) };
                _panel3D.Controls.Add(web);
                // 頁面要保持可見才會繪圖並就緒；載入期間由提示文字蓋在上面。
                _panel3DMessage.BringToFront();
                _web3D = web;
                var environment = await CoreWebView2Environment.CreateAsync(
                    userDataFolder: Path.Combine(_projectRoot!, "MapEditor", "runtime", "webview3d"),
                    // 視窗被其他程式蓋住時也繼續載入
                    options: new CoreWebView2EnvironmentOptions("--disable-features=CalculateNativeWinOcclusion"));
                await web.EnsureCoreWebView2Async(environment);
                var core = web.CoreWebView2;
                core.Settings.AreDefaultContextMenusEnabled = false;
                core.Settings.IsZoomControlEnabled = false;
                // F5／Ctrl+R 會重新載入頁面並遺失未存的鋪設
                core.Settings.AreBrowserAcceleratorKeysEnabled = false;
                core.NavigationStarting += (_, args) =>
                {
                    if (!Uri.TryCreate(args.Uri, UriKind.Absolute, out var target) || target.Host != Scene3DHost) args.Cancel = true;
                };
                core.NewWindowRequested += (_, args) => args.Handled = true;
                core.WebMessageReceived += OnScene3DMessage;
                core.ProcessFailed += (_, args) => ShowPanel3DMessage(
                    $"3D 畫面停止運作（{args.ProcessFailedKind}）。\n已編輯的內容仍在，可先儲存，再切回 2D 後重新進入。");
            }
            if (_web3D.CoreWebView2 is null || FindScene3DPage(out _) is not { } page) return;
            // 只開放這個場景頁面所在的資料夾
            _web3D.CoreWebView2.SetVirtualHostNameToFolderMapping(Scene3DHost,
                Path.GetDirectoryName(page)!, CoreWebView2HostResourceAccessKind.Deny);
            var stamp = File.GetLastWriteTimeUtc(page).Ticks;
            // #walk：預設停在展示視角的場景也啟用行走
            _web3D.CoreWebView2.Navigate(
                $"https://{Scene3DHost}/{Uri.EscapeDataString(Path.GetFileName(page))}?mapeditor=1&scene={Uri.EscapeDataString(_canvas.Document.SceneId)}&v={stamp}-{++_visit3D}#walk");
        }
        catch (Exception exception)
        {
            EditorDiagnostics.Log("Scene3D", exception);
            ShowPanel3DMessage(exception is WebView2RuntimeNotFoundException
                ? "這台電腦沒有 Microsoft Edge WebView2 執行環境，無法顯示 3D 場景。"
                : $"無法載入 3D 場景：{exception.Message}");
        }
    }

    private void ShowPanel3DMessage(string text)
    {
        _panel3DMessage.Text = text;
        _panel3DMessage.Visible = true;
        _panel3DMessage.BringToFront();
        _web3DReady = false;
    }

    private void OnScene3DMessage(object? sender, CoreWebView2WebMessageReceivedEventArgs args)
    {
        if (JsonNode.Parse(args.WebMessageAsJson) is not JsonObject message) return;
        // 視窗要在訊息處理結束後才開，否則 WebView2 會卡住。
        BeginInvoke(() =>
        {
            try { HandleScene3DMessage(message); }
            catch (Exception exception) { ShowError("3D 鋪設操作失敗", exception); }
        });
    }

    private void HandleScene3DMessage(JsonObject message)
    {
        if (_scene3D is null) return;
        string Text(string key) => message[key]?.GetValue<string>() ?? "";
        switch (Text("type"))
        {
            case "ready":
                _web3DReady = true;
                Post3D(new JsonObject
                {
                    ["type"] = "load",
                    ["layout"] = JsonNode.Parse(_scene3D.Layout.ToJsonString()),
                    ["stories"] = DescribeStories(),
                    ["only3D"] = DescribeOnly3D(),
                    ["pages"] = DescribePages(),
                });
                _panel3DMessage.Visible = false;
                if (_mode3D) _web3D!.Focus();
                break;
            case "change" when _web3DReady && message["layout"] is JsonObject layout:
                message.Remove("layout");
                _scene3D.Layout = layout;
                _dirty3D = true;
                UpdateTitle();
                break;
            case "save":
                SaveDocument();
                break;
            case "editStory":
                EditStory(Text("kind"), Text("id"));
                break;
            case "deleteStory":
                AskDeleteStory(Text("kind"), Text("id"));
                break;
            case "goPage":
                if (Scene3DEntry.Load(_projectRoot).FirstOrDefault(entry => entry.Id == Text("id")) is { } next) OpenScene3D(next);
                break;
            case "askNeed":
                AskCameraNeed(Text("id"), Text("label"), message["need"] as JsonObject);
                break;
            case "newStory":
                NewStory(Text("kind"), Text("label"), Text("placementId"));
                break;
        }
    }

    /// <summary>九宮格上下左右的場景，頁面用來顯示切換箭頭；空格沒有 id。</summary>
    private JsonArray DescribePages()
    {
        var result = new JsonArray();
        var entries = Scene3DEntry.Load(_projectRoot);
        if (entries.FirstOrDefault(entry => entry.Id.Equals(_canvas.Document.SceneId, StringComparison.OrdinalIgnoreCase)) is not { } here) return result;
        foreach (var direction in Enum.GetValues<MapPageDirection>())
        {
            var cell = here.CellToward(direction);
            if (cell == 0) continue;
            var there = entries.FirstOrDefault(entry => entry.Cell == cell);
            result.Add(new JsonObject
            {
                ["direction"] = direction.ToString().ToLowerInvariant(), ["cell"] = cell, ["id"] = there?.Id, ["name"] = there?.Name,
            });
        }
        return result;
    }

    private void Post3D(JsonObject message)
    {
        if (_web3DReady) _web3D?.CoreWebView2?.PostWebMessageAsJson(message.ToJsonString());
    }

    private void Command3D(string name) => Post3D(new JsonObject { ["type"] = "command", ["name"] = name });

    private void PostStories(string? kind = null, string? created = null, string? placementId = null)
    {
        if (_scene3D is null) return;
        var message = new JsonObject { ["type"] = "stories", ["stories"] = DescribeStories(), ["only3D"] = DescribeOnly3D() };
        if (created is not null)
        {
            message["kind"] = kind;
            message["created"] = created;
            message["placementId"] = placementId;
        }
        Post3D(message);
    }

    /// <summary>頁面用遊戲同一套規則判斷條件並播放對話，所以傳完整內容；修改仍由這裡的視窗進行。</summary>
    private JsonObject DescribeStories()
    {
        var result = new JsonObject();
        foreach (var kind in StoryKinds.All)
            result[kind.Name] = new JsonArray(kind.In(_canvas.Document).Cast<object>()
                .Concat(_scene3D!.Stories[kind.Name].Cast<object>())
                .Select(record => JsonSerializer.SerializeToNode(record, kind.Type, SceneJson.Options)).ToArray());
        return result;
    }

    private void EditStory(string kindName, string id)
    {
        var kind = StoryKinds.Get(kindName);
        IList shared = kind.In(_canvas.Document), only3D = _scene3D!.Stories[kindName];
        var index = StoryKinds.IndexOf(shared, id);
        var source = index >= 0 ? shared[index] : StoryKinds.IndexOf(only3D, id) is var at and >= 0 ? only3D[at] : null;
        if (source is null) return;
        using var form = CreateStoryForm(source, only3D: index < 0);
        if (form.ShowDialog(this) != DialogResult.OK) return;
        AcceptStory(form, id);
    }

    private void AcceptStory(StoryRecordForm form, string id)
    {
        ApplyStory(form.Record, form.PlaceIn2D, id);
        if (StoryKinds.Id(form.Record) is var renamed && renamed != id) EntryRenamed(id, renamed);
        else PostStories();
    }

    private void NewStory(string kind, string label, string placementId)
    {
        using var form = CreateStoryForm(CreateStory(kind, label), only3D: true);
        if (form.ShowDialog(this) != DialogResult.OK) return;
        AddStory(form.Record, form.PlaceIn2D, placementId);
    }

    private StoryRecordForm CreateStoryForm(object record, bool only3D) =>
        new(record, only3D, has2DMap: !_only3DScene, _projectRoot, _canvas.Document, CollectSceneSpeakers(), _canvas.NpcActionChoices,
            _scene3D!.Stories["npcs"].Cast<SceneNpc>().ToList(), _canvas.NpcCharacterChoices(), CameraPoints(),
            _scene3D.Stories["teleportPoints"].Cast<SceneTeleportPoint>().ToList(), EntryIdProblem, id => StoryUses("entryPoints", id));

    /// <summary>3D 頁面放好的鏡頭點（編號、名稱）。</summary>
    private IReadOnlyList<(string Id, string Name)> CameraPoints() =>
        (_scene3D?.Layout["cameraPoints"] as JsonArray)?.OfType<JsonObject>()
            .Select(point => (point["id"]!.GetValue<string>(), point["label"]?.GetValue<string>() ?? "")).ToList()
        ?? new List<(string, string)>();

    /// <summary>用任務條件視窗設定鏡頭點的啟用條件，結果交回頁面寫入（可用頁面的復原還原）。</summary>
    private void AskCameraNeed(string id, string label, JsonObject? current)
    {
        var need = current?.Deserialize<InteractionUseRequirement>(SceneJson.Options)
            ?? new InteractionUseRequirement { Kind = "questStage", StageMode = "UnlockFromStage" };
        using var editor = new QuestStageRequirementEditorForm(QuestCatalog.Load(_projectRoot), QuestCatalog.LoadObjectives(_projectRoot), need)
        {
            Text = $"鏡頭點啟用條件 · {label}",
        };
        if (editor.ShowDialog(this) == DialogResult.OK) PostCameraNeed(id, editor.Requirement);
    }

    private void PostCameraNeed(string id, InteractionUseRequirement need) => Post3D(new JsonObject
    {
        ["type"] = "need", ["id"] = id, ["need"] = JsonSerializer.SerializeToNode(need, SceneJson.Options),
    });

    internal object CreateStory(string kindName, string label)
    {
        // ID 用 3d- 前綴，之後在 2D 新增圖形時不會撞到同一個 ID。
        var kind = StoryKinds.Get(kindName);
        var prefix = SceneJson.CreateSceneScopedIdPrefix(_canvas.Document.SceneId, kind.IdPrefix);
        IList shared = kind.In(_canvas.Document), only3D = _scene3D!.Stories[kindName];
        var number = 1;
        string id;
        do id = $"{prefix}-{number++:000}";
        while (StoryKinds.IndexOf(shared, id) >= 0 || StoryKinds.IndexOf(only3D, id) >= 0);
        var defaults = InteractionTypeDefaults.Get("dialogue");
        return kindName switch
        {
            "storyTriggers" => new StoryTriggerZone { Id = id, Label = label, Once = true, InteractionLimitMode = "once" },
            "connections" => new SceneConnection { Id = id, Label = label, TriggerMode = "choice", TransitionMode = "blackout" },
            "entryPoints" => new SceneEntryPoint { Id = id, Label = label, Facing = "S" },
            "teleportPoints" => new SceneTeleportPoint { Id = id, Label = label, Facing = "S", BlackoutFadeSeconds = 0.3f },
            "itemPoints" => new SceneItemPoint { Id = id, Label = label, ItemId = ItemCatalog.All.First().Id },
            "movementGuides" => new MovementGuide { Id = id, Label = label },
            // 先選有 3D 模型的迴聲；沒有就用目錄的第一個角色
            "npcs" => new SceneNpc
            {
                Id = id, Label = label,
                CharacterId = _canvas.NpcCharacterChoices() is { Count: > 0 } characters
                    ? (characters.Any(entry => entry.Id == "echo") ? "echo" : characters[0].Id) : "echo",
            },
            _ => new SceneInteractable
            {
                Id = id,
                Label = label,
                Type = defaults.Id,
                Verb = defaults.Verb,
                SurvivalEffects = defaults.Effects.Clone(),
                DailyInteractionLimit = defaults.DailyLimit,
                Dialogue = DialogueScript.CreateDefault(),
            },
        };
    }

    private void AddStory(object record, bool placeIn2D, string placementId)
    {
        var kind = StoryKinds.Of(record);
        _scene3D!.Stories[kind.Name].Add(record);
        ApplyStory(record, placeIn2D);
        PostStories(kind.Name, StoryKinds.Id(record), placementId);
    }

    /// <summary>寫回編輯後的內容：2D 已有的改 2D 那一份（可在 2D 復原），其餘留在 3D 檔。改過 ID 時傳入原本的 ID。</summary>
    private void ApplyStory(object record, bool placeIn2D, string? originalId = null)
    {
        var kind = StoryKinds.Of(record);
        var document = _canvas.Document;
        var id = originalId ?? StoryKinds.Id(record);
        IList shared = kind.In(document), only3D = _scene3D!.Stories[kind.Name];
        var index = StoryKinds.IndexOf(shared, id);
        if (index >= 0)
        {
            _canvas.MutateDocument(() => shared[index] = record);
        }
        else
        {
            var at = StoryKinds.IndexOf(only3D, id);
            if (placeIn2D)
            {
                KeepTeleportsOn3D(record);
                StoryKinds.PlaceNear(record, document.PlayerSpawn.X, document.PlayerSpawn.Y);
                _canvas.MutateDocument(() => shared.Add(record));
                only3D.RemoveAt(at);
            }
            else only3D[at] = record;
            _dirty3D = true;
        }
        UpdateTitle();
    }

    private void SaveScene3D(string scenePath)
    {
        if (_scene3D is null) return;
        WriteScene3D(scenePath);
        UpdateExitTargets(scenePath);
    }

    private void WriteScene3D(string scenePath)
    {
        var path = Scene3DDocument.PathFor(scenePath);
        if (!_dirty3D && File.Exists(path)) return;
        // 只開過 3D 畫面、沒有鋪設內容時不產生空檔。
        if (!_dirty3D && _scene3D!.Layout.Count <= 2) return;
        _scene3D!.Save(path);
        _dirty3D = false;
    }

    /// <summary>只有 3D 鋪設改過時，不重寫 2D 場景 JSON。</summary>
    private bool SaveOnlyScene3D()
    {
        try
        {
            SaveScene3D(_scenePath!);
            _statusLabel.Text = $"已儲存 {Path.GetFileName(Scene3DDocument.PathFor(_scenePath!))}";
            Post3D(new JsonObject { ["type"] = "notice", ["text"] = _statusLabel.Text });
            UpdateTitle();
            return true;
        }
        catch (Exception exception)
        {
            ShowError("無法儲存 3D 鋪設", exception);
            return false;
        }
    }
}
