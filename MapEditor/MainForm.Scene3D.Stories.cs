using System.Collections;
using System.IO;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace Echoes.MapEditor;

/// <summary>3D 鋪設裡會牽動其他地方的內容操作：刪除一段內容、修改 Entry Point 的 ID，以及只存在 3D 的傳送點。</summary>
public sealed partial class MainForm
{
    /// <summary>檔案裡原本的 Entry Point ID → 這次編輯後的 ID。存檔時才更新其他場景的出入口。</summary>
    private readonly Dictionary<string, string> _renamedEntries = new(StringComparer.OrdinalIgnoreCase);

    private static bool SameId(string? a, string? b) => string.Equals(a?.Trim(), b?.Trim(), StringComparison.OrdinalIgnoreCase);

    /// <summary>2D 那一份加上只存在 3D 檔的。</summary>
    private IEnumerable<T> Everywhere<T>(string kind) =>
        StoryKinds.Get(kind).In(_canvas.Document).Cast<T>().Concat(_scene3D!.Stories[kind].Cast<T>());

    // ---- 刪除

    private void AskDeleteStory(string kindName, string id)
    {
        var kind = StoryKinds.Get(kindName);
        var shared = StoryKinds.IndexOf(kind.In(_canvas.Document), id) >= 0;
        if (!shared && StoryKinds.IndexOf(_scene3D!.Stories[kindName], id) < 0) return;
        var uses = StoryUses(kindName, id);
        // 少了這三種，引用它的設定會失效，2D 場景也會無法存檔
        var blocked = uses.Count > 0 && kindName is ("entryPoints" or "teleportPoints" or "npcs");
        using var form = new DeleteStoryForm(kind.Label, StoryLabel(kindName, id), id, shared, uses, blocked);
        switch (form.ShowDialog(this))
        {
            case DialogResult.Yes: DeleteStory(kindName, id); break;
            case DialogResult.No: PostRelink(kindName, id, null); break;
        }
    }

    private string StoryLabel(string kindName, string id)
    {
        var record = Everywhere<object>(kindName).First(item => SameId(StoryKinds.Id(item), id));
        return record.GetType().GetProperty("Label")?.GetValue(record) as string ?? id;
    }

    /// <summary>刪除內容並取消 3D 的連結。2D 共用的那一份可在 2D 復原。</summary>
    internal void DeleteStory(string kindName, string id)
    {
        IList shared = StoryKinds.Get(kindName).In(_canvas.Document), only3D = _scene3D!.Stories[kindName];
        if (StoryKinds.IndexOf(shared, id) is var index and >= 0)
        {
            // 清單少一筆後，2D 畫面原本的選取會指到別的圖形
            _canvas.SelectLayer(LayerSelection.None);
            _canvas.MutateDocument(() => shared.RemoveAt(index));
        }
        else if (StoryKinds.IndexOf(only3D, id) is var at and >= 0)
        {
            only3D.RemoveAt(at);
            _dirty3D = true;
        }
        else return;
        UpdateTitle();
        PostRelink(kindName, id, null);
        Post3D(new JsonObject { ["type"] = "notice", ["text"] = $"已刪除 {id}；存檔後生效" });
    }

    /// <summary>還有哪些地方用到這段內容，給刪除與改 ID 的視窗列出。</summary>
    internal List<string> StoryUses(string kindName, string id)
    {
        var uses = new List<string>();
        var interactions = Everywhere<SceneInteractable>("interactables").ToList();
        var steps = Everywhere<StoryTriggerZone>("storyTriggers")
            .SelectMany(zone => (zone.Cutscene?.Steps ?? new()).Select((step, index) => (Where: $"演出「{zone.Label}」第 {index + 1} 步", Step: step)));
        switch (kindName)
        {
            case "teleportPoints":
                uses.AddRange(interactions.Where(item => SameId(item.CompletionTeleportPointId, id) || SameId(item.CompletionTeleportPoint3dId, id))
                    .Select(item => $"互動「{item.Label}」完成後傳送"));
                uses.AddRange(steps.Where(item => SameId(item.Step.PointId, id) || SameId(item.Step.Point3dId, id)).Select(item => item.Where));
                break;
            case "npcs":
                uses.AddRange(interactions.Where(item => SameId(item.NpcId, id)).Select(item => $"互動「{item.Label}」的對話對象"));
                uses.AddRange(steps.Where(item => SameId(item.Step.NpcId, id)).Select(item => item.Where));
                break;
            case "entryPoints":
                uses.AddRange(Everywhere<SceneConnection>("connections")
                    .Where(exit => SameId(exit.TargetSceneId, _canvas.Document.SceneId) && SameId(exit.TargetEntryPointId, id))
                    .Select(exit => $"這個場景的出入口「{exit.Label}」"));
                // 其他場景的檔案要到存檔才會跟著改名，所以用檔案裡的舊 ID 找
                var saved = _renamedEntries.FirstOrDefault(pair => SameId(pair.Value, id)).Key ?? id;
                foreach (var path in OtherSceneFiles())
                    uses.AddRange(ExitTargets.Labels(File.ReadAllBytes(path), _canvas.Document.SceneId, saved)
                        .Select(label => $"{Path.GetFileName(path)} 的出入口「{label}」"));
                break;
        }
        uses.AddRange(QuestsNaming(id).Select(name => $"任務「{name}」"));
        return uses.Distinct().ToList();
    }

    private IEnumerable<string> QuestsNaming(string id)
    {
        var path = _projectRoot is null ? "" : Path.Combine(_projectRoot, "public", "quests", "quest-data.json");
        if (!File.Exists(path)) yield break;
        static bool Names(JsonNode? node, string id) => node switch
        {
            JsonObject fields => fields.Any(field => Names(field.Value, id)),
            JsonArray items => items.Any(item => Names(item, id)),
            JsonValue value => value.TryGetValue<string>(out var text) && SameId(text, id),
            _ => false,
        };
        foreach (var quest in JsonNode.Parse(File.ReadAllText(path))?["quests"] as JsonArray ?? new JsonArray())
            if (Names(quest, id)) yield return quest!["name"]?.GetValue<string>() ?? quest["id"]?.GetValue<string>() ?? "";
    }

    // ---- Entry Point 的 ID

    /// <summary>新 ID 不能用的原因；可以用時是 null。</summary>
    private string? EntryIdProblem(string current, string next)
    {
        if (next.Length is 0 or > 80 || !next.All(letter => letter < 128 && char.IsLetterOrDigit(letter) || letter is '-' or '_'))
            return "Entry Point ID 只能用英文、數字、- 和 _，最多 80 個字。";
        return Everywhere<SceneEntryPoint>("entryPoints").Any(point => SameId(point.Id, next) && !SameId(point.Id, current))
            ? $"Entry Point ID 已存在：{next}" : null;
    }

    /// <summary>內容已換成新 ID 後呼叫：更新這個場景的出入口與 3D 連結，其他場景的出入口留到存檔時更新。</summary>
    private void EntryRenamed(string from, string to)
    {
        bool Leads(SceneConnection exit) => SameId(exit.TargetSceneId, _canvas.Document.SceneId) && SameId(exit.TargetEntryPointId, from);
        if (_canvas.Document.Connections.Any(Leads))
            _canvas.MutateDocument(() => { foreach (var exit in _canvas.Document.Connections.Where(Leads)) exit.TargetEntryPointId = to; });
        foreach (var exit in _scene3D!.Stories["connections"].Cast<SceneConnection>().Where(Leads))
        {
            exit.TargetEntryPointId = to;
            _dirty3D = true;
        }
        var original = _renamedEntries.FirstOrDefault(pair => SameId(pair.Value, from)).Key ?? from;
        if (original == to) _renamedEntries.Remove(original);
        else _renamedEntries[original] = to;
        PostRelink("entryPoints", from, to);
    }

    /// <summary>存檔後把其他場景連到舊 ID 的出入口改成新 ID。只替換那個字串，檔案其餘內容不動。</summary>
    private void UpdateExitTargets(string scenePath)
    {
        if (_renamedEntries.Count == 0) return;
        var ids = Everywhere<SceneEntryPoint>("entryPoints").Select(point => point.Id).ToList();
        // 在 2D 復原過的改名不再成立
        var renames = _renamedEntries.Where(pair => ids.Contains(pair.Value) && !ids.Contains(pair.Key)).ToList();
        foreach (var path in OtherSceneFiles(scenePath))
        {
            var file = File.ReadAllBytes(path);
            var changed = renames.Aggregate(file, (text, pair) => ExitTargets.Replace(text, _canvas.Document.SceneId, pair.Key, pair.Value));
            if (ReferenceEquals(changed, file)) continue;
            File.WriteAllBytes(path + ".tmp", changed);
            File.Move(path + ".tmp", path, overwrite: true);
        }
        _renamedEntries.Clear();
    }

    private IEnumerable<string> OtherSceneFiles(string? scenePath = null)
    {
        scenePath ??= _scenePath!;
        var own = new[] { Path.GetFullPath(scenePath), Path.GetFullPath(Scene3DDocument.PathFor(scenePath)) };
        var folder = Path.GetDirectoryName(own[0])!;
        return Directory.EnumerateFiles(folder, "*.scene.json").Concat(Directory.EnumerateFiles(folder, "*" + Scene3DDocument.FileSuffix))
            .Where(path => !own.Contains(Path.GetFullPath(path), StringComparer.OrdinalIgnoreCase)).ToList();
    }

    // ---- 只存在 3D 的傳送點

    /// <summary>內容放到 2D 時，2D 沒有的傳送點改記在 3D 專用欄位，2D 場景才不會指到不存在的點。</summary>
    private void KeepTeleportsOn3D(object record)
    {
        bool Missing(string? id) => !string.IsNullOrWhiteSpace(id) && !_canvas.Document.TeleportPoints.Any(point => SameId(point.Id, id));
        if (record is SceneInteractable item && Missing(item.CompletionTeleportPointId))
        {
            item.CompletionTeleportPoint3dId ??= item.CompletionTeleportPointId;
            item.CompletionTeleportPointId = null;
        }
        if (record is StoryTriggerZone { Cutscene: { } scene })
            foreach (var step in scene.Steps.Where(step => Missing(step.PointId)))
            {
                step.Point3dId ??= step.PointId;
                step.PointId = null;
            }
    }

    // ---- 3D 頁面

    /// <summary>只存在 3D 檔的 ID；頁面用來列出沒有使用的內容。</summary>
    private JsonObject DescribeOnly3D()
    {
        var result = new JsonObject();
        foreach (var kind in StoryKinds.All)
            result[kind.Name] = new JsonArray(_scene3D!.Stories[kind.Name].Cast<object>().Select(record => (JsonNode?)StoryKinds.Id(record)).ToArray());
        return result;
    }

    /// <summary>頁面把鋪設裡的連結從 from 換成 to；to 是 null 時取消連結。頁面的復原紀錄也一起改。</summary>
    private void PostRelink(string kindName, string from, string? to) => Post3D(new JsonObject
    {
        ["type"] = "relink", ["kind"] = kindName, ["from"] = from, ["to"] = to,
        ["stories"] = DescribeStories(), ["only3D"] = DescribeOnly3D(),
    });
}

/// <summary>在場景檔的位元組上找出入口的目標，替換時其餘內容與格式完全不變。</summary>
internal static class ExitTargets
{
    private struct Exit { public string? Scene, Entry, Label; public int At, Length; }

    private static List<Exit> Find(byte[] file, string sceneId, string entryId)
    {
        static bool Same(string? a, string b) => string.Equals(a?.Trim(), b.Trim(), StringComparison.OrdinalIgnoreCase);
        var start = file.Length > 2 && file[0] == 0xEF && file[1] == 0xBB && file[2] == 0xBF ? 3 : 0;
        var reader = new Utf8JsonReader(file.AsSpan(start), new JsonReaderOptions { AllowTrailingCommas = true, CommentHandling = JsonCommentHandling.Skip });
        var open = new Stack<Exit>();
        var found = new List<Exit>();
        string? property = null;
        while (reader.Read())
        {
            if (reader.TokenType == JsonTokenType.PropertyName) { property = reader.GetString(); continue; }
            if (reader.TokenType == JsonTokenType.StartObject) open.Push(default);
            else if (reader.TokenType == JsonTokenType.EndObject)
            {
                var exit = open.Pop();
                if (Same(exit.Scene, sceneId) && Same(exit.Entry, entryId)) found.Add(exit);
            }
            else if (reader.TokenType == JsonTokenType.String && property is ("targetSceneId" or "targetEntryPointId" or "label") && open.Count > 0)
            {
                var exit = open.Pop();
                var text = reader.GetString();
                if (property == "targetSceneId") exit.Scene = text;
                else if (property == "label") exit.Label = text;
                else (exit.Entry, exit.At, exit.Length) = (text, start + (int)reader.TokenStartIndex, reader.ValueSpan.Length + 2);
                open.Push(exit);
            }
            property = null;
        }
        return found;
    }

    public static IEnumerable<string> Labels(byte[] file, string sceneId, string entryId) =>
        Find(file, sceneId, entryId).Select(exit => exit.Label ?? "");

    /// <summary>沒有符合的出入口時回傳原本的陣列。</summary>
    public static byte[] Replace(byte[] file, string sceneId, string from, string to)
    {
        var value = JsonSerializer.SerializeToUtf8Bytes(to);
        foreach (var exit in Find(file, sceneId, from).OrderByDescending(exit => exit.At))
            file = file[..exit.At].Concat(value).Concat(file[(exit.At + exit.Length)..]).ToArray();
        return file;
    }
}

/// <summary>刪除一段內容前的確認。與 2D 共用時可以選擇兩邊都刪除，或只取消 3D 的連結。</summary>
internal sealed class DeleteStoryForm : Form
{
    public DeleteStoryForm(string kind, string label, string id, bool shared, IReadOnlyList<string> uses, bool blocked)
    {
        Text = $"刪除{kind}";
        Font = new Font("Microsoft JhengHei UI", 9);
        FormBorderStyle = FormBorderStyle.FixedDialog;
        MaximizeBox = MinimizeBox = ShowInTaskbar = false;
        StartPosition = FormStartPosition.CenterParent;
        BackColor = Color.FromArgb(27, 30, 37);
        ForeColor = Color.FromArgb(226, 230, 234);
        AutoSize = true;
        AutoSizeMode = AutoSizeMode.GrowAndShrink;

        var body = new FlowLayoutPanel { FlowDirection = FlowDirection.TopDown, WrapContents = false, AutoSize = true, Padding = new Padding(18, 16, 18, 14) };
        void Say(string text, Color color, bool bold = false) => body.Controls.Add(new Label
        {
            Text = text, AutoSize = true, MaximumSize = new Size(440, 0), MinimumSize = new Size(440, 0), ForeColor = color,
            Margin = new Padding(0, 0, 0, 10), Font = bold ? new Font(Font.FontFamily, 11, FontStyle.Bold) : null,
        });
        Say(blocked ? $"「{label}」還在使用中，不能刪除" : $"刪除「{label}」？", ForeColor, bold: true);
        Say(id, Color.FromArgb(155, 166, 176));
        if (uses.Count > 0)
            Say((blocked ? "請先把下面這些設定改成別的，再回來刪除：" : "下面這些地方會找不到它：")
                + string.Concat(uses.Take(8).Select(use => "\n・" + use)) + (uses.Count > 8 ? $"\n……共 {uses.Count} 處" : ""), Color.FromArgb(255, 205, 96));
        if (!blocked)
            Say(shared ? "這段內容與 2D 地圖共用。「兩邊都刪除」會連 2D 地圖上的範圍一起刪掉；存檔前可以切回 2D 復原。"
                : "這段內容只存在 3D 場景檔，刪除後無法用復原找回；存檔前關閉而不儲存可以取消。", Color.FromArgb(170, 180, 190));

        var row = new FlowLayoutPanel { FlowDirection = FlowDirection.RightToLeft, AutoSize = true, Anchor = AnchorStyles.Right, Margin = new Padding(0, 6, 0, 0) };
        Button Add(string text, DialogResult result)
        {
            var button = new Button
            {
                Text = text, DialogResult = result, AutoSize = true, MinimumSize = new Size(92, 32), FlatStyle = FlatStyle.Flat,
                BackColor = Color.FromArgb(48, 55, 66), ForeColor = Color.WhiteSmoke, Margin = new Padding(8, 0, 0, 0),
            };
            button.FlatAppearance.BorderColor = Color.FromArgb(76, 85, 98);
            row.Controls.Add(button);
            return button;
        }
        var cancel = Add(blocked ? "關閉" : "取消", DialogResult.Cancel);
        if (!blocked)
        {
            if (shared) Add("只取消 3D 連結", DialogResult.No);
            Add(shared ? "兩邊都刪除" : "刪除", DialogResult.Yes).BackColor = Color.FromArgb(112, 44, 48);
        }
        body.Controls.Add(row);
        Controls.Add(body);
        // Enter 與 Esc 都不會誤刪
        AcceptButton = CancelButton = cancel;
        ActiveControl = cancel;
    }
}
