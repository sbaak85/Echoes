using System.Collections;
using System.IO;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace Echoes.MapEditor;

/// <summary>
/// 3D 鋪設資料（public/maps/&lt;地圖&gt;.scene3d.json）。位置由 3D 頁面（scenes-3d/_shared/scene-layout3d.js）
/// 編輯，這裡原樣保存；劇情內容放在 2D 場景 JSON，用 storyIds 引用。
/// 還沒有放到 2D 地圖的劇情暫存在 stories，格式與 2D 場景 JSON 的同名清單相同。
/// </summary>
public sealed class Scene3DDocument
{
    public const string FileSuffix = ".scene3d.json";
    public JsonObject Layout { get; set; } = new();
    /// <summary>還沒有 2D 位置的紀錄；key 見 StoryKinds。</summary>
    public Dictionary<string, IList> Stories { get; } = StoryKinds.All.ToDictionary(kind => kind.Name, kind => kind.NewList());

    public static string PathFor(string scenePath)
    {
        const string suffix = ".scene.json";
        var stem = scenePath.EndsWith(suffix, StringComparison.OrdinalIgnoreCase)
            ? scenePath[..^suffix.Length]
            : Path.Combine(Path.GetDirectoryName(scenePath) ?? "", Path.GetFileNameWithoutExtension(scenePath));
        return stem + FileSuffix;
    }

    public static Scene3DDocument Load(string path, string sceneId)
    {
        var result = new Scene3DDocument();
        if (File.Exists(path))
        {
            result.Layout = JsonNode.Parse(File.ReadAllText(path)) as JsonObject
                ?? throw new InvalidDataException("3D 場景 JSON 沒有有效內容。");
            if (result.Layout["schemaVersion"]?.GetValue<int>() is not 1)
                throw new InvalidDataException("不支援這個 3D 場景格式版本。");
            if (result.Layout["stories"] is JsonObject stories)
            {
                foreach (var kind in StoryKinds.All)
                    if (stories[kind.Name] is JsonArray records)
                        foreach (var record in records)
                            result.Stories[kind.Name].Add(record.Deserialize(kind.Type, SceneJson.Options)!);
            }
            result.Layout.Remove("stories");
        }
        else
        {
            result.Layout["schemaVersion"] = 1;
            result.Layout["sceneId"] = sceneId;
        }
        return result;
    }

    public string Serialize()
    {
        var output = JsonNode.Parse(Layout.ToJsonString())!.AsObject();
        output.Remove("stories");
        var stories = new JsonObject();
        foreach (var kind in StoryKinds.All)
            if (Stories[kind.Name].Count > 0)
                stories[kind.Name] = JsonSerializer.SerializeToNode(Stories[kind.Name], SceneJson.Options);
        if (stories.Count > 0) output["stories"] = stories;
        var options = new JsonSerializerOptions(SceneJson.Options)
        {
            Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
        };
        return output.ToJsonString(options).Replace("\r\n", "\n") + "\n";
    }

    public void Save(string path)
    {
        // 先寫暫存檔再換上，寫到一半失敗也不會弄壞原檔。
        var temporary = path + ".tmp";
        File.WriteAllText(temporary, Serialize());
        File.Move(temporary, path, overwrite: true);
    }
}

/// <summary>2D 與 3D 共用同一份內容的種類。Name 同時是場景 JSON 的清單名稱與 3D 鋪設資料的清單名稱。</summary>
internal sealed record StoryKind(string Name, string Label, string IdPrefix, Type Type, Func<SceneDocument, IList> In)
{
    public IList NewList() => (IList)Activator.CreateInstance(typeof(List<>).MakeGenericType(Type))!;
}

internal static class StoryKinds
{
    public static readonly StoryKind[] All =
    {
        new("interactables", "互動", "3d-interaction", typeof(SceneInteractable), scene => scene.Interactables),
        new("storyTriggers", "劇情觸發區", "3d-story-trigger", typeof(StoryTriggerZone), scene => scene.StoryTriggers),
        new("connections", "出入口", "3d-exit", typeof(SceneConnection), scene => scene.Connections),
        new("entryPoints", "Entry Point", "3d-entry", typeof(SceneEntryPoint), scene => scene.EntryPoints),
        new("teleportPoints", "傳送點", "3d-teleport", typeof(SceneTeleportPoint), scene => scene.TeleportPoints),
        new("itemPoints", "物品點", "item-point-3d", typeof(SceneItemPoint), scene => scene.ItemPoints),
        new("movementGuides", "引導線", "3d-guide", typeof(MovementGuide), scene => scene.MovementGuides),
        new("npcs", "NPC", "3d-npc", typeof(SceneNpc), scene => scene.NpcList),
    };

    public static StoryKind Get(string name) => All.First(kind => kind.Name == name);
    public static StoryKind Of(object record) => All.First(kind => kind.Type == record.GetType());

    public static string Id(object record) => record switch
    {
        SceneInteractable item => item.Id, StoryTriggerZone item => item.Id, SceneConnection item => item.Id,
        SceneEntryPoint item => item.Id, SceneTeleportPoint item => item.Id, SceneItemPoint item => item.Id,
        MovementGuide item => item.Id, SceneNpc item => item.Id, _ => throw new ArgumentException(record.GetType().Name),
    };

    public static int IndexOf(IList list, string id)
    {
        for (var index = 0; index < list.Count; index++)
            if (Id(list[index]!).Equals(id, StringComparison.OrdinalIgnoreCase)) return index;
        return -1;
    }

    /// <summary>放到 2D 地圖時的起始位置：玩家出生點旁（一定在可走範圍內），之後在 2D 調整。</summary>
    public static void PlaceNear(object record, float x, float y)
    {
        List<ScenePoint> Square() => new() { new(x - 40, y - 40), new(x + 40, y - 40), new(x + 40, y + 40), new(x - 40, y + 40) };
        switch (record)
        {
            case SceneInteractable item: item.Points = Square(); break;
            case StoryTriggerZone item: item.Points = Square(); break;
            case SceneConnection item: item.Area = Square(); break;
            case MovementGuide item: item.Points = new() { new(x - 30, y), new(x + 30, y) }; break;
            case ScenePoint item: item.X = x; item.Y = y; break;
        }
    }
}

/// <summary>scenes-3d/editor-scenes.json 登記的 3D 場景。Map 是 public/maps 裡的檔名（不含副檔名）。
/// Cell 是九宮格大地圖的格號（1～9，左上到右下）；0 表示不在九宮格裡（試做或地下城）。</summary>
internal sealed record Scene3DEntry(string Id, string Name, string Page, string Source, string Map, int Cell)
{
    private const int GridSize = 3;

    /// <summary>九宮格裡某個方向的格號；超出邊界或目前場景不在九宮格時是 0。</summary>
    public int CellToward(MapPageDirection direction)
    {
        if (Cell is < 1 or > GridSize * GridSize) return 0;
        var (column, row) = ((Cell - 1) % GridSize, (Cell - 1) / GridSize);
        (column, row) = direction switch
        {
            MapPageDirection.Up => (column, row - 1),
            MapPageDirection.Down => (column, row + 1),
            MapPageDirection.Left => (column - 1, row),
            _ => (column + 1, row),
        };
        return column is < 0 or >= GridSize || row is < 0 or >= GridSize ? 0 : row * GridSize + column + 1;
    }

    public static IReadOnlyList<Scene3DEntry> Load(string? projectRoot)
    {
        var path = projectRoot is null ? "" : Path.Combine(projectRoot, "scenes-3d", "editor-scenes.json");
        if (!File.Exists(path) || JsonNode.Parse(File.ReadAllText(path)) is not JsonObject scenes) return Array.Empty<Scene3DEntry>();
        string Text(JsonNode? entry, string key) => entry?[key]?.GetValue<string>() ?? "";
        return scenes.Select(pair => new Scene3DEntry(pair.Key, Text(pair.Value, "name"), Text(pair.Value, "page"),
            Text(pair.Value, "source"), Text(pair.Value, "map"), pair.Value?["cell"]?.GetValue<int>() ?? 0)).ToList();
    }

    public string ScenePath(string projectRoot) => Path.Combine(projectRoot, "public", "maps", Map + ".scene.json");

    /// <summary>出入口可選的目標：2D 地圖的 Entry Point；allow3D 時再加上只存在 3D 檔的。</summary>
    public static SortedDictionary<string, List<string>> Targets(string? projectRoot, bool allow3D)
    {
        var result = new SortedDictionary<string, List<string>>(StringComparer.OrdinalIgnoreCase);
        if (projectRoot is null) return result;
        List<string> At(string id) => result.TryGetValue(id, out var list) ? list : result[id] = new();
        foreach (var page in MapPageNavigation.LoadCatalog(Path.Combine(projectRoot, "public", "maps")))
            At(page.Document.SceneId).AddRange(page.Document.EntryPoints.Select(point => point.Id));
        if (!allow3D) return result;
        foreach (var entry in Load(projectRoot))
        {
            var path = Scene3DDocument.PathFor(entry.ScenePath(projectRoot));
            var list = At(entry.Id);
            if (!File.Exists(path)) continue;
            try { list.AddRange(Scene3DDocument.Load(path, entry.Id).Stories["entryPoints"].Cast<SceneEntryPoint>().Select(point => point.Id)); }
            catch (Exception exception) when (exception is JsonException or InvalidDataException) { EditorDiagnostics.Log("Scene3D targets", exception); }
        }
        return result;
    }
}
