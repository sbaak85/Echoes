using System.Text.Json;
using System.Text.Json.Serialization;
using System.IO;

namespace Echoes.MapEditor;

public sealed class SceneDocument
{
    public int SchemaVersion { get; set; } = 1;
    public string SceneId { get; set; } = "new_scene";
    public string DisplayName { get; set; } = "New scene";
    public SceneImage Image { get; set; } = new();
    /// <summary>場景背景效果（例如船艙外的星空）。編輯器目前不提供介面，只在讀寫時保留，避免存檔遺失手動設定。</summary>
    public SceneBackdrop? Backdrop { get; set; }
    /// <summary>船身流動光痕的流動帶。編輯器目前不提供介面，只在讀寫時保留，避免存檔遺失手動設定。</summary>
    public List<HullStreamLane>? HullStreams { get; set; }
    public List<ForegroundImageLayer> ForegroundLayers { get; set; } = new();

    private List<SceneOccluder>? _occluders;
    /// <summary>
    /// 牆面遮擋片段：把前景圖的一部分切出來，依「牆腳基準線」和角色一起排序繪製。
    /// 沒有片段的場景不寫出 occluders 欄位，舊場景格式維持不變。
    /// </summary>
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public List<SceneOccluder>? Occluders
    {
        get => _occluders is { Count: > 0 } ? _occluders : null;
        set => _occluders = value;
    }
    /// <summary>編輯器使用的遮擋片段清單（永遠不為 null）</summary>
    [JsonIgnore]
    public List<SceneOccluder> OccluderList => _occluders ??= new();
    public SceneWorld World { get; set; } = new();
    public GridSettings Grid { get; set; } = new();
    public PlayerSpawn PlayerSpawn { get; set; } = new();
    public List<SceneTeleportPoint> TeleportPoints { get; set; } = new();
    public List<SceneEntryPoint> EntryPoints { get; set; } = new();
    public List<NavMeshRegion> NavMesh { get; set; } = new();
    public List<CollisionShape> Collisions { get; set; } = new();
    public List<SceneInteractable> Interactables { get; set; } = new();

    private List<SceneNpc>? _npcs;
    /// <summary>場景中的獨立 NPC。沒有 NPC 的場景不寫出 npcs 欄位，舊場景格式維持不變。</summary>
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public List<SceneNpc>? Npcs
    {
        get => _npcs is { Count: > 0 } ? _npcs : null;
        set => _npcs = value;
    }
    /// <summary>編輯器使用的 NPC 清單（永遠不為 null）</summary>
    [JsonIgnore]
    public List<SceneNpc> NpcList => _npcs ??= new();
    /// <summary>
    /// NPC 腳底阻擋圈半徑（場景像素，所有 NPC 共用；0＝不阻擋）。沒設定時不寫出欄位，遊戲用預設值。
    /// 遊戲中阻擋圈跟著 NPC 目前站的位置（含傳送點換位），NPC 離開就消失。
    /// </summary>
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public float? NpcBlockerRadius { get; set; }
    /// <summary>
    /// 與遊戲 app/scene-npcs.ts 的 DEFAULT_NPC_BLOCKER_RADIUS 一致：跟主角 Collision 一樣大（預設大小 152 × 0.14）。
    /// 遊戲中沒指定時會跟著主角大小選項變動。
    /// </summary>
    public const float DefaultNpcBlockerRadius = 21.28f;
    [JsonIgnore]
    public float EffectiveNpcBlockerRadius => NpcBlockerRadius is { } radius && float.IsFinite(radius) && radius >= 0
        ? radius : DefaultNpcBlockerRadius;
    public List<MovementGuide> MovementGuides { get; set; } = new();
    public List<StoryTriggerZone> StoryTriggers { get; set; } = new();
    public List<SceneItemPoint> ItemPoints { get; set; } = new();
    public WorldLayout WorldLayout { get; set; } = new();
    public List<SceneConnection> Connections { get; set; } = new();

    public static SceneDocument CreateForImage(string imagePath, int width, int height)
    {
        var sceneId = Path.GetFileNameWithoutExtension(imagePath);
        return new SceneDocument
        {
            SceneId = sceneId,
            DisplayName = sceneId,
            Image = new SceneImage
            {
                File = Path.GetFileName(imagePath),
                Width = width,
                Height = height,
            },
            World = new SceneWorld { Width = width, Height = height },
            PlayerSpawn = new PlayerSpawn
            {
                X = width / 2f,
                Y = height / 2f,
                Facing = "S",
            },
        };
    }
}

/// <summary>
/// 場景中的獨立 NPC（場景 JSON 的 npcs）。對話互動區以 NpcId 引用，同一個角色可被多段對話共用；
/// X/Y 是腳底世界座標。Presence 是出場條件（questStage 需求），null＝一直在場。
/// 放在共用的 SceneModels.cs，讓只引用場景模型的 ChapterScriptEditor 也能編譯。
/// </summary>
public sealed class SceneNpc : ScenePoint
{
    public static readonly string[] Directions = { "N", "NE", "E", "SE", "S", "SW", "W", "NW" };
    public string Id { get; set; } = "";
    public string Label { get; set; } = "";
    public string CharacterId { get; set; } = "";
    public string Facing { get; set; } = "S";
    public float Scale { get; set; } = 1;
    /// <summary>對話時轉向主角，結束後轉回原本面向</summary>
    public bool FacePlayer { get; set; } = true;
    /// <summary>待機時輕微呼吸</summary>
    public bool Breathing { get; set; } = true;
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string? AppearanceAction { get; set; }
    /// <summary>出場動作循環播放（例如翻找待機），直到路線出發或劇情演出換成別的動作</summary>
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)]
    public bool AppearanceActionLoop { get; set; }
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public InteractionUseRequirement? Presence { get; set; }
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public SceneNpcWalkPath? WalkPath { get; set; }
    public SceneNpc Copy() => new()
    {
        Id = Id, Label = Label, CharacterId = CharacterId, Facing = Facing, X = X, Y = Y, Scale = Scale,
        FacePlayer = FacePlayer, Breathing = Breathing, AppearanceAction = AppearanceAction,
        AppearanceActionLoop = AppearanceActionLoop, Presence = Presence?.Clone(), WalkPath = WalkPath?.Copy(),
    };
}

/// <summary>
/// NPC 移動路線（劇情走位）。Points 是依序經過的節點，節點之間遊戲會用 NavMesh／碰撞自動尋路。
/// Pace 是步伐倍率（1＝依走路圖步幅自然前進，腳不滑步）；Stride 是步距倍率（每步前進距離的倍數，動畫速度不變）；
/// Speed 是舊格式的固定速度，有值時優先。
/// Start 是出發條件（questStage 需求，與出場條件相同格式），null＝出場就出發。
/// </summary>
public sealed class SceneNpcWalkPath
{
    public const float MinPace = 0.25f, MaxPace = 4f;
    public const float MinStride = 0.5f, MaxStride = 3f;
    public float Pace { get; set; } = 1;
    public float Stride { get; set; } = 1;
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public float? Speed { get; set; }
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public InteractionUseRequirement? Start { get; set; }
    /// <summary>由劇情演出的「NPC 開始走位」步驟出發（有勾時忽略 Start）</summary>
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)]
    public bool StartByCutscene { get; set; }
    public List<SceneNpcWaypoint> Points { get; set; } = new();
    public SceneNpcWalkPath Copy() => new()
    {
        Pace = Pace, Stride = Stride, Speed = Speed, Start = Start?.Clone(), StartByCutscene = StartByCutscene,
        Points = Points.Select(point => point.Copy()).ToList(),
    };
}

public sealed class SceneNpcWaypoint : ScenePoint
{
    /// <summary>走到這裡後停留的秒數</summary>
    public float WaitSeconds { get; set; }
    /// <summary>停下後轉向的方向；null＝維持走路的方向</summary>
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string? Facing { get; set; }
    /// <summary>
    /// 從這個節點開始的加速倍率（動畫與移動一起加快，腳不滑步），沿用到下一個有設定的節點；
    /// 1＝恢復一般速度，null＝沿用前面的倍率。
    /// </summary>
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public float? SpeedMultiplier { get; set; }
    public const float MinSpeedMultiplier = 1f, MinBoostMultiplier = 1.1f, MaxSpeedMultiplier = 2f;
    /// <summary>
    /// 從這個節點開始改播的動作組（"walk"＝走路、"run"＝奔跑），沿用到下一個有設定的節點；null＝沿用前段（起點是走路）。
    /// 奔跑需要角色有 run-n～run-nw 八個方向的奔跑動作；移動速度不變，只換動作。
    /// </summary>
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string? Motion { get; set; }
    public static readonly (string Id, string Name)[] Motions = { ("walk", "走路"), ("run", "奔跑") };
    public static string MotionName(string? motion) => Motions.FirstOrDefault(item => item.Id == motion).Name ?? "走路";
    /// <summary>FadeIn 開始：離開這個節點（停留結束）時開始淡入；有淡入的路線，出發前看不到 NPC</summary>
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)]
    public bool FadeInStart { get; set; }
    /// <summary>FadeIn 完畢：抵達這個節點時完全顯示</summary>
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)]
    public bool FadeInEnd { get; set; }
    /// <summary>FadeOut 開始：離開這個節點（停留結束）時開始淡出</summary>
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)]
    public bool FadeOutStart { get; set; }
    /// <summary>FadeOut 完畢：抵達這個節點時完全消失並退場；之後的節點不走</summary>
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)]
    public bool FadeOutEnd { get; set; }
    public SceneNpcWaypoint Copy() => new()
    {
        X = X, Y = Y, WaitSeconds = WaitSeconds, Facing = Facing, SpeedMultiplier = SpeedMultiplier, Motion = Motion,
        FadeInStart = FadeInStart, FadeInEnd = FadeInEnd, FadeOutStart = FadeOutStart, FadeOutEnd = FadeOutEnd,
    };
}

/// <summary>
/// 牆面遮擋片段：Points 是前景圖上要切出的範圍（世界座標），BaselineStart／BaselineEnd 是這段牆的牆腳線。
/// 遊戲中角色腳底在牆腳線南側（畫面下方）時角色蓋住這段牆，在北側時這段牆蓋住角色；
/// 沒被任何片段切到的前景圖照舊永遠畫在最上層。
/// </summary>
public sealed class SceneOccluder
{
    public string Id { get; set; } = "";
    public string Label { get; set; } = "";
    /// <summary>所屬前景圖層的 Id</summary>
    public string LayerId { get; set; } = "";
    public List<ScenePoint> Points { get; set; } = new();
    public ScenePoint BaselineStart { get; set; } = new();
    public ScenePoint BaselineEnd { get; set; } = new();

    public SceneOccluder Copy() => new()
    {
        Id = Id, Label = Label, LayerId = LayerId,
        Points = Points.Select(point => point.Clone()).ToList(),
        BaselineStart = BaselineStart.Clone(), BaselineEnd = BaselineEnd.Clone(),
    };

    /// <summary>
    /// 預設牆腳線：多邊形最下方的那條邊，左端為起點。
    /// 只在比 45° 平緩的邊裡挑（等角視角的牆腳線是水平或 ±0.5 斜率），避免斜牆時挑到垂直的側邊；
    /// 沒有平緩的邊時才退回所有邊。
    /// </summary>
    public void ResetBaselineToBottomEdge()
    {
        if (Points.Count < 2) return;
        var best = -1;
        var bestY = float.MinValue;
        foreach (var flatOnly in new[] { true, false })
        {
            for (var index = 0; index < Points.Count; index++)
            {
                var next = Points[(index + 1) % Points.Count];
                var dx = Math.Abs(next.X - Points[index].X);
                var dy = Math.Abs(next.Y - Points[index].Y);
                if (dx + dy < 0.5f || (flatOnly && dy > dx)) continue;
                var averageY = (Points[index].Y + next.Y) / 2;
                if (averageY > bestY) { bestY = averageY; best = index; }
            }
            if (best >= 0) break;
        }
        if (best < 0) return;
        var a = Points[best];
        var b = Points[(best + 1) % Points.Count];
        (BaselineStart, BaselineEnd) = a.X <= b.X ? (a.Clone(), b.Clone()) : (b.Clone(), a.Clone());
    }
}

public sealed class SceneImage
{
    public string File { get; set; } = "";
    public int Width { get; set; }
    public int Height { get; set; }
}

public sealed class ForegroundImageLayer
{
    public string Id { get; set; } = Guid.NewGuid().ToString("N");
    public string Label { get; set; } = "前景圖片";
    public string File { get; set; } = "";
    public float X { get; set; }
    public float Y { get; set; }
    public float Scale { get; set; } = 1;
    public float Opacity { get; set; } = 1;
    public bool Visible { get; set; } = true;
    public ForegroundImageLayer Copy() => (ForegroundImageLayer)MemberwiseClone();
}

public sealed class SceneWorld
{
    public float Width { get; set; }
    public float Height { get; set; }
}

public sealed class GridSettings
{
    public int Size { get; set; } = 18;
    public bool Visible { get; set; } = true;
    public bool Snap { get; set; } = true;
}

public sealed class PlayerSpawn
{
    public float X { get; set; }
    public float Y { get; set; }
    public string Facing { get; set; } = "S";
}

public class ScenePoint
{
    public ScenePoint()
    {
    }

    public ScenePoint(float x, float y)
    {
        X = x;
        Y = y;
    }

    public float X { get; set; }
    public float Y { get; set; }

    public ScenePoint Clone() => new(X, Y);
}

public sealed class NavMeshRegion
{
    public string Id { get; set; } = "";
    public string Label { get; set; } = "NavMesh";
    public List<ScenePoint> Points { get; set; } = new();
}

public sealed class CollisionShape
{
    public string Id { get; set; } = "";
    public string Label { get; set; } = "Collision";
    public string Shape { get; set; } = "polygon";

    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public List<ScenePoint>? Points { get; set; }

    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public ScenePoint? Center { get; set; }

    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)]
    public float Radius { get; set; }
}

public sealed class SceneBackdrop
{
    public string Type { get; set; } = "starfield";
    public string? Mode { get; set; }
    public float? Speed { get; set; }
    public float? Density { get; set; }
    public float? Angle { get; set; }
    /// <summary>流動星雲（多色星雲沿流動方向循環飄過）</summary>
    public bool? Clouds { get; set; }
    public float? CloudOpacity { get; set; }
}

/// <summary>船身流動光痕的一條流動帶（遊戲端：app/scene-hull-streams.ts）。</summary>
public sealed class HullStreamLane
{
    /// <summary>"front"：畫在船與前景圖層之上；"back"：畫在船底圖之下。</summary>
    public string Layer { get; set; } = "front";
    public ScenePoint From { get; set; } = new();
    public ScenePoint To { get; set; } = new();
    public float Width { get; set; } = 180;
    public float? Density { get; set; }
    public float? Speed { get; set; }
    public float? Opacity { get; set; }
    /// <summary>false 時保留資料但不顯示。</summary>
    public bool? Visible { get; set; }
}

public sealed class WorldLayout
{
    public float X { get; set; }
    public float Y { get; set; }
    public int Layer { get; set; }
}

public interface ITriggerConfiguration
{
    string Id { get; }
    SurvivalRequirements SurvivalRequirements { get; set; }
    SurvivalEffects SurvivalEffects { get; set; }
    int? DailyInteractionLimit { get; set; }
    string? InteractionLimitMode { get; set; }
    List<InteractionItemReward>? ItemRewards { get; set; }
    InteractionItemReward? ItemReward { get; set; }
    List<InteractionUseRequirement>? UseRequirements { get; set; }
    void NormalizeItemRewards();
}

public sealed class SceneTeleportPoint : ScenePoint
{
    public string Id { get; set; } = "";
    public string Label { get; set; } = "傳送點";
    public string Facing { get; set; } = "S";
    public bool BlackoutEnabled { get; set; }
    public float BlackoutFadeSeconds { get; set; } = 0.3f;
    public float BlackoutHoldSeconds { get; set; }
}

public sealed class SceneEntryPoint : ScenePoint
{
    public string Id { get; set; } = "";
    public string Label { get; set; } = "地圖 Entry Point";
    public string Facing { get; set; } = "S";
}

public sealed class SceneInteractable : ITriggerConfiguration
{
    public string Id { get; set; } = "";
    public string Label { get; set; } = "Interactable";
    public string Shape { get; set; } = "polygon";
    public List<ScenePoint> Points { get; set; } = new();
    public string Type { get; set; } = "dialogue";

    /// <summary>舊格式：互動區內嵌 NPC。讀檔時會轉成場景 npcs 並改用 NpcId，存檔後不再出現。</summary>
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public SceneNpc? Npc { get; set; }

    /// <summary>對話對象：引用場景 npcs 的 Id；多段對話可以共用同一個 NPC。</summary>
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string? NpcId { get; set; }
    public string Verb { get; set; } = "對話";
    public SurvivalRequirements SurvivalRequirements { get; set; } = new();
    public SurvivalEffects SurvivalEffects { get; set; } = new();

    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public int? DailyInteractionLimit { get; set; }

    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string? InteractionLimitMode { get; set; }

    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public List<InteractionItemReward>? ItemRewards { get; set; }

    // Legacy schema support. Validation migrates the former single reward into
    // ItemRewards so newly saved scenes use the array format.
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public InteractionItemReward? ItemReward { get; set; }

    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public List<InteractionUseRequirement>? UseRequirements { get; set; }

    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)]
    public bool AllowAttemptWhenRequirementsUnmet { get; set; }

    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string? CompletionTeleportPointId { get; set; }

    /// <summary>3D 完成後改傳送到這個只存在 3D 場景的傳送點（.scene3d.json）；2D 遊戲不讀，仍用 CompletionTeleportPointId</summary>
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string? CompletionTeleportPoint3dId { get; set; }

    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)]
    public float CompletionTeleportDelaySeconds { get; set; }

    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public InteractionIllustration? CompletionIllustration { get; set; }

    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public List<InteractionPoint>? InteractionPoints { get; set; }

    // Legacy schema support. Validation migrates this single point into
    // InteractionPoints so all newly saved scenes use the array format.
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public InteractionPoint? InteractionPoint { get; set; }

    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public ScenePoint? InteractionHintPoint { get; set; }

    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)]
    public bool ShowOnMinimap { get; set; }

    public float ActivationDistance { get; set; } = 52;

    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)]
    public bool SkipSuccessDialogue { get; set; }

    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string? StoryDialogueId { get; set; }

    public DialogueScript Dialogue { get; set; } = DialogueScript.CreateDefault();
    public DialogueScript FailureDialogue { get; set; } = DialogueScript.CreateFailureDefault();

    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public DialogueScript? SurvivalFailureDialogue { get; set; }

    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public DialogueScript? CompletionDialogue { get; set; }

    [JsonIgnore]
    public IReadOnlyList<InteractionPoint> EffectiveInteractionPoints
    {
        get
        {
            if (InteractionPoints is { Count: > 0 } points) return points;
            if (InteractionPoint is { } legacyPoint) return new[] { legacyPoint };
            return Array.Empty<InteractionPoint>();
        }
    }

    public List<InteractionPoint> EnsureInteractionPoints()
    {
        InteractionPoints ??= new List<InteractionPoint>();
        if (InteractionPoint is not null)
        {
            InteractionPoints.Add(InteractionPoint);
            InteractionPoint = null;
        }
        return InteractionPoints;
    }

    public void NormalizeInteractionPoints()
    {
        if (InteractionPoint is not null)
        {
            EnsureInteractionPoints();
        }
        if (InteractionPoints is { Count: 0 })
        {
            InteractionPoints = null;
        }
    }

    public List<InteractionItemReward> EnsureItemRewards()
    {
        ItemRewards ??= new List<InteractionItemReward>();
        if (ItemReward is not null)
        {
            ItemRewards.Insert(0, ItemReward);
            ItemReward = null;
        }
        return ItemRewards;
    }

    public void NormalizeItemRewards()
    {
        if (ItemReward is not null) EnsureItemRewards();
        if (ItemRewards is { Count: 0 }) ItemRewards = null;
    }
}

public sealed class SceneItemPoint : ScenePoint
{
    public string Id { get; set; } = "";
    public string Label { get; set; } = "ItemPoint";
    public string ItemId { get; set; } = "R0001";
    public int Quantity { get; set; } = 1;
    public string SpawnPolicy { get; set; } = "once";
    public bool ShowOnMinimap { get; set; }

    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public ItemPointSpawnRequirement? SpawnRequirement { get; set; }
}

public sealed class ItemPointSpawnRequirement
{
    public string QuestId { get; set; } = "";
    public string StageId { get; set; } = "";
    public string StageMode { get; set; } = "CurrentStageOnly";

    public ItemPointSpawnRequirement Clone() => new()
    {
        QuestId = QuestId,
        StageId = StageId,
        StageMode = StageMode,
    };
}

public sealed class InteractionIllustration
{
    public bool Enabled { get; set; }
    public string ImagePath { get; set; } = "";
    public bool WithDialogue { get; set; }
    public InteractionIllustration Clone() => new() { Enabled = Enabled, ImagePath = ImagePath, WithDialogue = WithDialogue };
}

public sealed class SurvivalEffects
{
    public float Stamina { get; set; }
    public float Hunger { get; set; }
    public float Thirst { get; set; }
    public float Spirit { get; set; }
    public float TimeMinutes { get; set; }

    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public int? JumpToTimeMinutes { get; set; }

    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)]
    public int JumpDayOffset { get; set; }

    public SurvivalEffects Clone() => new()
    {
        Stamina = Stamina,
        Hunger = Hunger,
        Thirst = Thirst,
        Spirit = Spirit,
        TimeMinutes = TimeMinutes,
        JumpToTimeMinutes = JumpToTimeMinutes,
        JumpDayOffset = JumpDayOffset,
    };
}

public sealed class SurvivalRequirementRule
{
    public string Comparison { get; set; } = "atLeast";
    public float Value { get; set; }

    public SurvivalRequirementRule Clone() => new()
    {
        Comparison = Comparison,
        Value = Value,
    };
}

public sealed class SurvivalRequirements
{
    public string Mode { get; set; } = "all";

    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public SurvivalRequirementRule? Stamina { get; set; }

    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public SurvivalRequirementRule? Hunger { get; set; }

    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public SurvivalRequirementRule? Thirst { get; set; }

    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public SurvivalRequirementRule? Spirit { get; set; }

    public SurvivalRequirements Clone() => new()
    {
        Mode = Mode,
        Stamina = Stamina?.Clone(),
        Hunger = Hunger?.Clone(),
        Thirst = Thirst?.Clone(),
        Spirit = Spirit?.Clone(),
    };
}

public sealed class InteractionItemReward
{
    public string ItemId { get; set; } = "";
    public int Quantity { get; set; } = 1;
    public string Delivery { get; set; } = "inventory";

    public InteractionItemReward Clone() => new()
    {
        ItemId = ItemId,
        Quantity = Quantity,
        Delivery = Delivery,
    };
}

public sealed class InteractionUseRequirement
{
    public string DialogueId { get; set; } = "";
    public string Kind { get; set; } = "item";
    public string Scope { get; set; } = "both";
    public string ItemId { get; set; } = "";
    public string QuestId { get; set; } = "";
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string? QuestState { get; set; }
    public string StageId { get; set; } = "";
    public string StageMode { get; set; } = "CurrentStageOnly";
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string? ObjectiveId { get; set; }
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string? ObjectiveState { get; set; }
    public string DisableQuestId { get; set; } = "";
    public string DisableStageId { get; set; } = "";
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string? DisableObjectiveId { get; set; }
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string? DisableObjectiveState { get; set; }
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)]
    public bool RemoveWhenDisabled { get; set; }
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string? RemoveQuestId { get; set; }
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string? RemoveStageId { get; set; }
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string? RemoveObjectiveId { get; set; }
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string? RemoveObjectiveState { get; set; }
    public int Quantity { get; set; } = 1;
    public int Chapter { get; set; } = 1;
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)]
    public int MinimumPower { get; set; }

    public InteractionUseRequirement Clone() => new()
    {
        DialogueId = DialogueId,
        Kind = Kind,
        Scope = Scope,
        ItemId = ItemId,
        QuestId = QuestId,
        QuestState = QuestState,
        StageId = StageId,
        StageMode = StageMode,
        ObjectiveId = ObjectiveId,
        ObjectiveState = ObjectiveState,
        DisableQuestId = DisableQuestId,
        DisableStageId = DisableStageId,
        DisableObjectiveId = DisableObjectiveId,
        DisableObjectiveState = DisableObjectiveState,
        RemoveWhenDisabled = RemoveWhenDisabled,
        RemoveQuestId = RemoveQuestId,
        RemoveStageId = RemoveStageId,
        RemoveObjectiveId = RemoveObjectiveId,
        RemoveObjectiveState = RemoveObjectiveState,
        Quantity = Quantity,
        Chapter = Chapter,
        MinimumPower = MinimumPower,
    };

    public void NormalizeRemovalCondition()
    {
        // Migrate the previous combined checkbox once; subsequent edits are independent.
        if (RemoveWhenDisabled && string.IsNullOrWhiteSpace(RemoveQuestId) &&
            string.IsNullOrWhiteSpace(RemoveStageId) && StageMode == "UnlockUntilCondition")
        {
            RemoveQuestId = DisableQuestId;
            RemoveStageId = DisableStageId;
            RemoveObjectiveId = DisableObjectiveId;
            RemoveObjectiveState = DisableObjectiveState;
        }
        RemoveWhenDisabled = false;
        RemoveQuestId = RemoveQuestId?.Trim();
        RemoveStageId = RemoveStageId?.Trim();
        if (string.IsNullOrWhiteSpace(RemoveQuestId) || string.IsNullOrWhiteSpace(RemoveStageId))
        {
            RemoveQuestId = RemoveStageId = RemoveObjectiveId = RemoveObjectiveState = null;
            return;
        }
        RemoveObjectiveId = RemoveObjectiveId?.Trim();
        if (string.IsNullOrWhiteSpace(RemoveObjectiveId))
            RemoveObjectiveId = RemoveObjectiveState = null;
        else
            RemoveObjectiveState = RemoveObjectiveState == "unlocked" ? "unlocked" : "completed";
    }
}

public sealed record ItemCatalogEntry(string Id, string Name)
{
    public override string ToString() => string.IsNullOrWhiteSpace(Id) ? Name : $"{Id}｜{Name}";
}

public static class ItemCatalog
{
    private static readonly IReadOnlyDictionary<string, string> LegacyIds =
        new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            ["crystal-shard"] = "R0001",
            ["metal-parts"] = "R0002",
            ["fiber-bundle"] = "R0003",
            ["water-bottle"] = "R0004",
            ["emergency-ration"] = "R0005",
            ["alien-spore"] = "R0006",
            ["battery"] = "R0007",
            ["energy-cell"] = "R0008",
            ["metal-scrap"] = "R0009",
            ["synthetic-cloth"] = "R0010",
            ["transistor"] = "R0011",
            ["communication-array-panel"] = "R0013",
            ["quantum-transmitter"] = "R0014",
            ["calibration-component"] = "R0015",
            ["mental-focus-stimulant"] = "R0016",
            ["invigorating-supply-drink"] = "R0017",
            ["adhesive-rubber"] = "R0018",
            ["toughened-vine-bark"] = "R0019",
            ["luminescent-sac"] = "R0020",
            ["phase-conductor"] = "R0021",
            ["heat-fused-ceramic-shard"] = "R0022",
            ["plain-grass-stem"] = "R0023",
            ["soft-core-moss"] = "R0024",
            ["sodium-chloride-crystal-salt"] = "R0025",
            ["sweet-leaf"] = "R0026",
            ["nutrient-gel"] = "R0027",
            ["concentrated-sauce-packet"] = "R0028",
            ["dried-starch-block"] = "R0029",
            ["vacuum-dried-seeds"] = "R0030",
            ["cultured-meat-powder"] = "R0031",
            ["egg-powder"] = "R0032",
            ["fermentation-powder"] = "R0033",
            ["rock-mushroom"] = "R0034",
            ["curled-tender-shoots"] = "R0035",
            ["empty-test-tube"] = "R0036",
            ["mixed-meat-mash"] = "R0050",
            ["rock-mushroom-chowder"] = "R0051",
            ["salt-roasted-rock-mushroom"] = "R0052",
            ["salted-soft-eggs"] = "R0053",
            ["starch-flatbread"] = "R0054",
            ["roasted-seed-crisps"] = "R0055",
            ["sweet-stewed-fruit"] = "R0056",
            ["shoot-and-seed-salad"] = "R0057",
            ["moss-algae-thick-soup"] = "R0058",
            ["sweet-seed-energy-bar"] = "R0059",
            ["grass-stem-tea"] = "R0060",
            ["mixed-compressed-ration-bar"] = "R0061",
            ["full-recovery-test-item"] = "R0100",
            ["utility-rope"] = "T0001",
            ["scanner-parts"] = "T0002",
            ["repair-kit"] = "T0003",
            ["tracking-module"] = "T0004",
            ["medkit"] = "T0005",
            ["lantern"] = "T0006",
            ["welding-tool"] = "T0007",
            ["digging-shovel"] = "T0008",
            ["multifunction-folding-knife"] = "T0009",
            ["sharp-metal-fragment"] = "T0010",
            ["basic-backpack"] = "T0011",
            ["survival-backpack"] = "T0012",
            ["powered-backpack"] = "T0013",
            ["faint-torch"] = "T0014",
            ["uc-cargo-clamp"] = "T0015",
            ["navigation-data"] = "Q0001",
            ["memory-charm"] = "Q0002",
            ["ancient-plate"] = "Q0003",
            ["ruin-key"] = "Q0004",
            ["emergency-circuit-component"] = "Q0005",
            ["time-crystal"] = "M0001",
        };

    public static readonly IReadOnlyList<ItemCatalogEntry> All = new ItemCatalogEntry[]
    {
        new("R0001", "藍色晶體碎片"),
        new("R0002", "金屬零件"),
        new("R0003", "纖維束"),
        new("R0004", "淨水瓶"),
        new("R0005", "緊急口糧"),
        new("R0006", "外星種子"),
        new("R0007", "電池組"),
        new("R0008", "能量單元"),
        new("R0009", "金屬碎片"),
        new("R0010", "合成布料"),
        new("R0011", "電晶體"),
        new("R0012", "外星果實"),
        new("R0013", "通訊陣列面板"),
        new("R0014", "量子傳輸器"),
        new("R0015", "校正元件"),
        new("R0016", "精神專注劑"),
        new("R0017", "提神補給飲料"),
        new("R0018", "黏性橡膠"),
        new("R0019", "韌化藤皮"),
        new("R0020", "螢光包囊"),
        new("R0021", "相位導體"),
        new("R0022", "熱熔陶片"),
        new("R0023", "樸素草莖"),
        new("R0024", "柔芯苔藻"),
        new("R0025", "氯化鈉晶鹽"),
        new("R0026", "甜味葉片"),
        new("R0027", "營養膠"),
        new("R0028", "濃縮醬包"),
        new("R0029", "乾燥澱粉塊"),
        new("R0030", "真空種子乾"),
        new("R0031", "培養肉粉"),
        new("R0032", "蛋粉"),
        new("R0033", "發酵粉"),
        new("R0034", "岩菇"),
        new("R0035", "卷嫩芽"),
        new("R0036", "空試管瓶"),
        new("R0050", "雜燉肉泥"),
        new("R0051", "岩菇濃湯"),
        new("R0052", "鹽烤岩菇"),
        new("R0053", "鹽味嫩蛋"),
        new("R0054", "澱粉烤餅"),
        new("R0055", "烤種子脆片"),
        new("R0056", "甜煮果實"),
        new("R0057", "嫩芽種子拌菜"),
        new("R0058", "苔藻芡湯"),
        new("R0059", "甜味種子能量棒"),
        new("R0060", "草莖茶"),
        new("R0061", "綜合壓縮棒"),
        new("R0100", "全回復道具（測試用）"),
        new("T0001", "繩索"),
        new("T0002", "掃描器零件"),
        new("T0003", "多功能工具箱"),
        new("T0004", "訊號探測儀"),
        new("T0005", "醫療包"),
        new("T0006", "螢光棒"),
        new("T0007", "銲槍工具"),
        new("T0008", "挖掘鏟"),
        new("T0009", "多功能折刀"),
        new("T0010", "鋒利的金屬片"),
        new("T0011", "10kg 基礎背包"),
        new("T0012", "30kg 生存背包"),
        new("T0013", "50kg 動力背包"),
        new("T0014", "微弱的火把"),
        new("T0015", "UC型扣具"),
        new("Q0001", "飛船導航資料"),
        new("Q0002", "遺留下的記憶物"),
        new("Q0003", "古代符號板"),
        new("Q0004", "遺跡鑰匙"),
        new("Q0005", "迴路模組"),
        new("M0001", "時間定位晶體"),
    };

    public static ItemCatalogEntry? Find(string? id)
    {
        if (string.IsNullOrWhiteSpace(id)) return null;
        var currentId = LegacyIds.TryGetValue(id.Trim(), out var migratedId)
            ? migratedId
            : id.Trim();
        return All.FirstOrDefault(item =>
            item.Id.Equals(currentId, StringComparison.OrdinalIgnoreCase));
    }
}

public sealed record QuestStageCatalogEntry(string Id, string Name)
{
    public override string ToString() => string.IsNullOrWhiteSpace(Name)
        ? Id
        : $"{Id}｜{Name}";
}

public sealed record QuestObjectiveCatalogEntry(
    string Id,
    string Name,
    string QuestId,
    string StageId)
{
    public override string ToString() => string.IsNullOrWhiteSpace(Name)
        ? Id
        : $"{Id}｜{Name}";
}

public sealed record QuestCatalogEntry(
    string Id,
    string Name,
    IReadOnlyList<QuestStageCatalogEntry>? Stages = null)
{
    public IReadOnlyList<QuestStageCatalogEntry> StageEntries =>
        Stages ?? Array.Empty<QuestStageCatalogEntry>();

    public override string ToString() => string.IsNullOrWhiteSpace(Name)
        ? Id
        : $"{Id}｜{Name}";
}

public static class QuestCatalog
{
    public static IReadOnlyList<QuestCatalogEntry> Load(string? projectRoot)
    {
        if (string.IsNullOrWhiteSpace(projectRoot)) return Array.Empty<QuestCatalogEntry>();
        var path = Path.Combine(projectRoot, "public", "quests", "quest-data.json");
        if (!File.Exists(path)) return Array.Empty<QuestCatalogEntry>();
        try
        {
            using var document = JsonDocument.Parse(File.ReadAllText(path));
            if (!document.RootElement.TryGetProperty("quests", out var quests) ||
                quests.ValueKind != JsonValueKind.Array)
            {
                return Array.Empty<QuestCatalogEntry>();
            }
            return quests.EnumerateArray()
                .Select(quest => new QuestCatalogEntry(
                    quest.TryGetProperty("id", out var id)
                        ? id.GetString()?.Trim() ?? ""
                        : "",
                    quest.TryGetProperty("name", out var name)
                        ? name.GetString()?.Trim() ?? ""
                        : "",
                    quest.TryGetProperty("stages", out var stages) &&
                    stages.ValueKind == JsonValueKind.Array
                        ? stages.EnumerateArray()
                            .Select(stage => new QuestStageCatalogEntry(
                                stage.TryGetProperty("id", out var stageId)
                                    ? stageId.GetString()?.Trim() ?? ""
                                    : "",
                                stage.TryGetProperty("name", out var stageName)
                                    ? stageName.GetString()?.Trim() ?? ""
                                    : ""))
                            .Where(stage => !string.IsNullOrWhiteSpace(stage.Id))
                            .ToArray()
                        : Array.Empty<QuestStageCatalogEntry>()))
                .Where(quest => !string.IsNullOrWhiteSpace(quest.Id))
                .GroupBy(quest => quest.Id, StringComparer.OrdinalIgnoreCase)
                .Select(group => group.First())
                .OrderBy(quest => quest.Id, StringComparer.OrdinalIgnoreCase)
                .ToArray();
        }
        catch
        {
            return Array.Empty<QuestCatalogEntry>();
        }
    }

    public static IReadOnlyList<QuestObjectiveCatalogEntry> LoadObjectives(string? projectRoot)
    {
        if (string.IsNullOrWhiteSpace(projectRoot)) return Array.Empty<QuestObjectiveCatalogEntry>();
        var path = Path.Combine(projectRoot, "public", "quests", "quest-data.json");
        if (!File.Exists(path)) return Array.Empty<QuestObjectiveCatalogEntry>();
        try
        {
            using var document = JsonDocument.Parse(File.ReadAllText(path));
            if (!document.RootElement.TryGetProperty("quests", out var quests) ||
                quests.ValueKind != JsonValueKind.Array)
            {
                return Array.Empty<QuestObjectiveCatalogEntry>();
            }

            var result = new List<QuestObjectiveCatalogEntry>();
            foreach (var quest in quests.EnumerateArray())
            {
                var questId = quest.TryGetProperty("id", out var questIdElement)
                    ? questIdElement.GetString()?.Trim() ?? ""
                    : "";
                if (!quest.TryGetProperty("stages", out var stages) || stages.ValueKind != JsonValueKind.Array)
                    continue;
                foreach (var stage in stages.EnumerateArray())
                {
                    var stageId = stage.TryGetProperty("id", out var stageIdElement)
                        ? stageIdElement.GetString()?.Trim() ?? ""
                        : "";
                    if (!stage.TryGetProperty("objectives", out var objectives) || objectives.ValueKind != JsonValueKind.Array)
                        continue;
                    foreach (var objective in objectives.EnumerateArray())
                    {
                        var id = objective.TryGetProperty("id", out var idElement)
                            ? idElement.GetString()?.Trim() ?? ""
                            : "";
                        if (id.Length == 0) continue;
                        var name = objective.TryGetProperty("displayText", out var nameElement)
                            ? nameElement.GetString()?.Trim() ?? ""
                            : "";
                        result.Add(new QuestObjectiveCatalogEntry(id, name, questId, stageId));
                    }
                }
            }
            return result
                .GroupBy(objective => objective.Id, StringComparer.OrdinalIgnoreCase)
                .Select(group => group.First())
                .OrderBy(objective => objective.Id, StringComparer.OrdinalIgnoreCase)
                .ToArray();
        }
        catch
        {
            return Array.Empty<QuestObjectiveCatalogEntry>();
        }
    }
}

public sealed record InteractionTypeDefaults(
    string Id,
    string Label,
    string Verb,
    SurvivalEffects Effects,
    int? DailyLimit)
{
    public static readonly IReadOnlyList<InteractionTypeDefaults> All = new InteractionTypeDefaults[]
    {
        new("dialogue", "對話", "對話", new SurvivalEffects(), null),
        new("operation", "操作", "操作", new SurvivalEffects { Stamina = -5, Hunger = -3, Thirst = -3 }, null),
        new("gather", "採集", "採集", new SurvivalEffects { Stamina = -4, Hunger = -2, Thirst = -2, Spirit = -1 }, 3),
        new("move", "移動", "移動", new SurvivalEffects(), null),
        new("interaction", "互動", "互動", new SurvivalEffects { Stamina = -1, Hunger = -1, Thirst = -1 }, null),
        new("check", "檢查", "檢查", new SurvivalEffects(), null),
        new("investigate", "調查", "調查", new SurvivalEffects(), null),
        new("use", "使用", "使用", new SurvivalEffects(), null),
        new("enter", "進入", "進入", new SurvivalEffects(), null),
        new("leave", "離開", "離開", new SurvivalEffects(), null),
        new("place", "放置", "放置", new SurvivalEffects(), null),
        new("insert", "投入", "投入", new SurvivalEffects(), null),
        new("deposit", "存入", "存入", new SurvivalEffects(), null),
    };

    public static InteractionTypeDefaults Get(string? id) =>
        All.FirstOrDefault(item => string.Equals(item.Id, id, StringComparison.OrdinalIgnoreCase)) ?? All[0];
}

public sealed class InteractionPoint : ScenePoint
{
    public string Facing { get; set; } = "S";
}

public sealed class DialogueScript
{
    public float CharacterDelaySeconds { get; set; } = 0.02f;
    public List<string> Speakers { get; set; } = new() { "Sbaak", "Echo" };
    public List<DialogueLine> Lines { get; set; } = new();
    /// <summary>最後一句之後顯示的對話選項；沒有選項時為 null（不寫入 JSON）。</summary>
    public DialogueChoice? Choice { get; set; }

    public static DialogueScript CreateDefault() => new()
    {
        Speakers = new List<string> { "Sbaak", "Echo" },
        Lines = new List<DialogueLine>
        {
            new() { Speaker = "Sbaak", Text = "..." },
        },
    };

    public static DialogueScript CreateFailureDefault() => new()
    {
        Speakers = new List<string> { "Sbaak", "Echo" },
        Lines = new List<DialogueLine>
        {
            new() { Speaker = "Sbaak", Text = "目前無法使用。" },
        },
    };

    public DialogueScript Clone() => new()
    {
        CharacterDelaySeconds = CharacterDelaySeconds,
        Speakers = Speakers.ToList(),
        Lines = Lines.Select(line => line.Clone()).ToList(),
        Choice = Choice?.Clone(),
    };
}

/// <summary>
/// 對話選項（app/interaction-flow.ts 的 InteractionDialogueChoice）。
/// 選後動作 continue＝繼續原本的互動；cancel＝只播回應台詞，不結算互動、不消耗次數。
/// </summary>
public sealed class DialogueChoice
{
    public const int MaxOptions = 4;
    public List<DialogueChoiceOption> Options { get; set; } = new();

    public DialogueChoice Clone() => new() { Options = Options.Select(option => option.Clone()).ToList() };
}

public sealed class DialogueChoiceOption
{
    public const string ContinueAction = "continue";
    public const string CancelAction = "cancel";
    public string Id { get; set; } = "";
    public string Label { get; set; } = "";
    public List<DialogueLine> ReplyLines { get; set; } = new();
    public string Action { get; set; } = ContinueAction;

    public DialogueChoiceOption Clone() => new()
    {
        Id = Id,
        Label = Label,
        ReplyLines = ReplyLines.Select(line => line.Clone()).ToList(),
        Action = Action,
    };
}

public sealed class DialogueLine
{
    public string LineId { get; set; } = "";
    public string Speaker { get; set; } = "";
    public string Text { get; set; } = "...";
    public string? RandomGroupId { get; set; }
    public int? Weight { get; set; }
    /// <summary>播這一句時的鏡頭遠近（百分比）：20＝放大 20%，-20＝拍得更廣；null＝標準。</summary>
    public int? CameraZoomPercent { get; set; }

    // 與遊戲 app/dialogue-camera-zoom.ts 的 DIALOGUE_CAMERA_ZOOM_RANGE 相同。
    public const int DefaultCameraZoomPercent = 20;
    public const int MinCameraZoomPercent = -50;
    public const int MaxCameraZoomPercent = 150;

    public DialogueLine Clone() => new()
    {
        LineId = LineId,
        Speaker = Speaker,
        Text = Text,
        RandomGroupId = RandomGroupId,
        Weight = Weight,
        CameraZoomPercent = CameraZoomPercent,
    };
}

public sealed class MovementGuide
{
    public string Id { get; set; } = "";
    public string Label { get; set; } = "Movement guide";
    public List<ScenePoint> Points { get; set; } = new();
    public float Width { get; set; } = 36;
    public bool Bidirectional { get; set; } = true;
}

public sealed class StoryTriggerZone : ITriggerConfiguration
{
    public string Id { get; set; } = "";
    public string Label { get; set; } = "劇情觸發區";
    public List<ScenePoint> Points { get; set; } = new();
    public bool Once { get; set; } = true;
    public string DialogueId { get; set; } = "";

    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)]
    public float TriggerDelaySeconds { get; set; }

    /// <summary>演出時間軸；有步驟時先跑演出，結束後才播 DialogueId（有填才播）。格式見 app/cutscene.ts</summary>
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public StoryCutscene? Cutscene { get; set; }

    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public List<string>? StartQuestIds { get; set; }

    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public List<string>? ActivateObjectiveIds { get; set; }

    public SurvivalRequirements SurvivalRequirements { get; set; } = new();
    public SurvivalEffects SurvivalEffects { get; set; } = new();

    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public int? DailyInteractionLimit { get; set; }

    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string? InteractionLimitMode { get; set; }

    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public List<InteractionItemReward>? ItemRewards { get; set; }

    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public InteractionItemReward? ItemReward { get; set; }

    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public List<InteractionUseRequirement>? UseRequirements { get; set; }

    public List<InteractionItemReward> EnsureItemRewards()
    {
        ItemRewards ??= new List<InteractionItemReward>();
        if (ItemReward is not null)
        {
            ItemRewards.Insert(0, ItemReward);
            ItemReward = null;
        }
        return ItemRewards;
    }

    public void NormalizeItemRewards()
    {
        if (ItemReward is not null) EnsureItemRewards();
        if (ItemRewards is { Count: 0 }) ItemRewards = null;
    }
}

/// <summary>
/// 劇情觸發區的演出時間軸。每個步驟在前一個步驟開始後再等 DelaySeconds 秒開始；
/// 勾了 Wait 的步驟，下一個步驟要等它做完才開始算。全部做完後自動解鎖、收黑邊、鏡頭回主角。
/// </summary>
public sealed class StoryCutscene
{
    public bool LockInput { get; set; } = true;
    public bool Letterbox { get; set; } = true;
    public bool Skippable { get; set; } = true;
    public List<CutsceneStep> Steps { get; set; } = new();
    public StoryCutscene Copy() => new()
    {
        LockInput = LockInput, Letterbox = Letterbox, Skippable = Skippable,
        Steps = Steps.Select(step => step.Copy()).ToList(),
    };
}

/// <summary>演出步驟；依 Type 使用不同欄位，沒用到的欄位不寫入 JSON</summary>
public sealed class CutsceneStep
{
    public string Type { get; set; } = "wait";
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)]
    public float DelaySeconds { get; set; }
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)]
    public bool Wait { get; set; }
    public string? NpcId { get; set; }
    public string? ActionId { get; set; }
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)]
    public bool Interrupt { get; set; }
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)]
    public bool Loop { get; set; }
    public string? Facing { get; set; }
    public string? Target { get; set; }
    public string? PointId { get; set; }
    /// <summary>3D 場景裡的鏡頭點（.scene3d.json 的 cameraPoints）；只有 3D 使用，2D 遊戲不讀</summary>
    public string? Point3dId { get; set; }
    public float? X { get; set; }
    public float? Y { get; set; }
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)]
    public bool Follow { get; set; }
    public float? DurationSeconds { get; set; }
    public float? Zoom { get; set; }
    public float? Amplitude { get; set; }
    public int? Count { get; set; }
    public string? DialogueId { get; set; }
    public string? EventName { get; set; }
    public string? EventId { get; set; }
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)]
    public bool Clear { get; set; }
    public string? FlagId { get; set; }
    public bool? Value { get; set; }
    public string? QuestId { get; set; }
    public string? ObjectiveId { get; set; }
    public bool? Visible { get; set; }
    public string? Text { get; set; }
    public float? HoldSeconds { get; set; }

    public CutsceneStep Copy() => (CutsceneStep)MemberwiseClone();

    /// <summary>與遊戲端 app/cutscene.ts 的 CUTSCENE_STEP_TYPES 一致</summary>
    public static readonly (string Type, string Name)[] Types =
    {
        ("wait", "等待"),
        ("dialogue", "播放對話"),
        ("cameraMove", "鏡頭移動／取景"),
        ("cameraReturn", "鏡頭回到主角"),
        ("cameraShake", "鏡頭震動"),
        ("npcAction", "NPC 播放動作"),
        ("npcWalk", "NPC 開始走位"),
        ("npcFace", "NPC 轉向"),
        ("npcVisible", "NPC 出現／消失"),
        ("playerFace", "主角轉向"),
        ("fadeToBlack", "淡出到黑畫面"),
        ("fadeFromBlack", "從黑畫面淡入"),
        ("flashWhite", "閃白"),
        ("letterbox", "電影黑邊"),
        ("subtitle", "畫面中央字幕"),
        ("audio", "音效"),
        ("bgm", "BGM 事件"),
        ("setFlag", "設定劇情旗標"),
        ("startQuest", "開始任務"),
        ("activateObjective", "啟動任務目標"),
    };

    public static string TypeName(string type) =>
        Types.FirstOrDefault(item => item.Type == type).Name ?? type;

    /// <summary>清單上的一行說明</summary>
    public string Describe()
    {
        var detail = Type switch
        {
            "wait" => $"{DurationSeconds ?? 1:0.##} 秒",
            "dialogue" => DialogueId ?? "（未指定）",
            "cameraMove" => (Target switch
            {
                "npc" => $"NPC {NpcId}{(Follow ? " 跟隨" : "")}",
                "point" => (Point3dId is { Length: > 0 } ? $"3D 鏡頭點 {Point3dId}" : "")
                    + (PointId is { Length: > 0 } ? $" 標記點 {PointId}" : X is null && Y is null && Point3dId is { Length: > 0 } ? "" : $" 座標 {X:0},{Y:0}"),
                _ => "主角",
            }) + $" · {DurationSeconds ?? 1:0.##}s · ×{Zoom ?? 1:0.##}",
            "cameraReturn" => $"{DurationSeconds ?? 1:0.##}s",
            "cameraShake" => $"{Amplitude ?? 6:0.#}px · {DurationSeconds ?? 0.6f:0.##}s",
            "npcAction" => $"{NpcId} · {ActionId}{(Loop ? " 循環" : "")}{(Interrupt ? " 立即" : "")}",
            "npcWalk" or "npcFace" => $"{NpcId}{(Facing is { } facing ? $" → {facing}" : "")}",
            "npcVisible" => $"{NpcId} {(Visible == false ? "消失" : "出現")} {DurationSeconds ?? 0:0.##}s",
            "playerFace" => Facing ?? "",
            "fadeToBlack" or "fadeFromBlack" => $"{DurationSeconds ?? 0.8f:0.##}s",
            "flashWhite" => $"{DurationSeconds ?? 0.4f:0.##}s",
            "letterbox" => $"{(Visible == false ? "收起" : "滑入")} {DurationSeconds ?? 0.5f:0.##}s",
            "subtitle" => (Text ?? "").Split('\n')[0],
            "audio" => EventName ?? "",
            "bgm" => $"{EventId}{(Clear ? "（解除）" : "")}",
            "setFlag" => $"{FlagId} = {(Value != false ? "true" : "false")}",
            "startQuest" => QuestId ?? "",
            "activateObjective" => ObjectiveId ?? "",
            _ => "",
        };
        var timing = DelaySeconds > 0 ? $"+{DelaySeconds:0.##}s " : "";
        return $"{timing}{TypeName(Type)}　{detail}{(Wait ? "　⏸等完成" : "")}";
    }
}

public sealed class SceneConnection
{
    public ScenePoint? InteractionHintPoint { get; set; }
    public DialogueScript Dialogue { get; set; } = new();
    public DialogueScript FailureDialogue { get; set; } = DialogueScript.CreateFailureDefault();
    public DialogueScript? SurvivalFailureDialogue { get; set; }
    public DialogueScript? CompletionDialogue { get; set; }
    public bool SkipSuccessDialogue { get; set; }
    public string Id { get; set; } = "";
    public string Label { get; set; } = "地圖出入口";
    public string Type { get; set; } = "exit";
    public List<ScenePoint> Area { get; set; } = new();
    public string TargetSceneId { get; set; } = "";
    public string TargetEntryPointId { get; set; } = "";
    public string TriggerMode { get; set; } = "auto";
    public string TransitionMode { get; set; } = "seamless";
    public string TransferMode { get; set; } = "teleport";
    public string CameraFocus { get; set; } = "player";
    public SurvivalRequirements SurvivalRequirements { get; set; } = new();

    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public List<InteractionUseRequirement>? UseRequirements { get; set; }

    // Legacy placeholders retained for reading older drafts. New editor data
    // targets a named Entry Point instead of duplicating the landing position.
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public PlayerSpawn? TargetSpawn { get; set; }

    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public WorldLayout? TargetRelativePosition { get; set; }
}

public static class SceneJson
{
    public static readonly JsonSerializerOptions Options = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        PropertyNameCaseInsensitive = true,
        WriteIndented = true,
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
    };

    public static SceneDocument Load(string path)
    {
        return Deserialize(File.ReadAllText(path));
    }

    public static SceneDocument Deserialize(string json)
    {
        var document = JsonSerializer.Deserialize<SceneDocument>(json, Options)
            ?? throw new InvalidDataException("場景 JSON 沒有有效內容。");
        MigrateLegacyNpcs(document);
        return document;
    }

    /// <summary>
    /// 舊格式（互動區內嵌 npc）轉成獨立 NPC：Id 為 npc-&lt;互動區 ID&gt;，互動區改用 NpcId 引用。
    /// 出場條件沿用原本互動區的任務階段啟用／移除條件（舊版「關閉」不會讓角色離場，所以不帶過來）。
    /// 回傳轉換了幾個 NPC。
    /// </summary>
    public static int MigrateLegacyNpcs(SceneDocument document)
    {
        var migrated = 0;
        foreach (var interactable in document.Interactables)
        {
            if (interactable.Npc is not { } legacy) continue;
            interactable.Npc = null;
            if (!string.IsNullOrWhiteSpace(interactable.NpcId)) continue;
            var id = UniqueNpcId(document, $"npc-{interactable.Id}".Trim());
            var npc = legacy.Copy();
            npc.Id = id;
            npc.Label = string.IsNullOrWhiteSpace(interactable.Label) ? id : interactable.Label.Trim();
            npc.Presence = LegacyPresence(interactable);
            document.NpcList.Add(npc);
            interactable.NpcId = id;
            migrated++;
        }
        return migrated;
    }

    private static InteractionUseRequirement? LegacyPresence(SceneInteractable interactable)
    {
        var stage = interactable.UseRequirements?.FirstOrDefault(requirement =>
            requirement.Kind.Equals("questStage", StringComparison.OrdinalIgnoreCase));
        // 沒有任務條件，或條件只限制「互動成功」：舊版角色一直在場
        if (stage is null || "interaction".Equals(stage.Scope, StringComparison.OrdinalIgnoreCase)) return null;
        var presence = stage.Clone();
        presence.DisableQuestId = "";
        presence.DisableStageId = "";
        presence.DisableObjectiveId = null;
        presence.DisableObjectiveState = null;
        if (presence.StageMode == "UnlockUntilCondition") presence.StageMode = "UnlockFromStage";
        return presence;
    }

    public static string UniqueNpcId(SceneDocument document, string baseId)
    {
        var id = string.IsNullOrWhiteSpace(baseId) ? "npc" : baseId;
        var candidate = id;
        for (var suffix = 2; document.NpcList.Any(npc => npc.Id.Equals(candidate, StringComparison.OrdinalIgnoreCase)); suffix++)
            candidate = $"{id}-{suffix}";
        return candidate;
    }

    public static string Serialize(SceneDocument document)
    {
        return JsonSerializer.Serialize(document, Options) + Environment.NewLine;
    }

    public static void Save(string path, SceneDocument document)
    {
        Validate(document);
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        File.WriteAllText(path, Serialize(document));
    }

    public static void Validate(SceneDocument document)
    {
        if (document.SchemaVersion != 1)
        {
            throw new InvalidDataException($"不支援場景格式版本 {document.SchemaVersion}。");
        }

        if (string.IsNullOrWhiteSpace(document.SceneId))
        {
            throw new InvalidDataException("sceneId 不可空白。");
        }
        document.SceneId = document.SceneId.Trim();
        document.DisplayName = string.IsNullOrWhiteSpace(document.DisplayName)
            ? document.SceneId
            : document.DisplayName.Trim();
        document.WorldLayout ??= new WorldLayout();
        document.ForegroundLayers ??= new();
        var foregroundIds = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var layer in document.ForegroundLayers)
        {
            if (layer is null || string.IsNullOrWhiteSpace(layer.Id) || !foregroundIds.Add(layer.Id) ||
                string.IsNullOrWhiteSpace(layer.File) || !float.IsFinite(layer.X) || !float.IsFinite(layer.Y) ||
                !float.IsFinite(layer.Scale) || layer.Scale <= 0 ||
                !float.IsFinite(layer.Opacity) || layer.Opacity < 0 || layer.Opacity > 1)
                throw new InvalidDataException("前景圖層的 ID、圖片、位置、縮放或透明度無效。");
        }
        var occluderIds = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var occluder in document.OccluderList)
        {
            if (occluder is null || string.IsNullOrWhiteSpace(occluder.Id) || !occluderIds.Add(occluder.Id.Trim()))
                throw new InvalidDataException("遮擋片段的 ID 不可空白或重複。");
            occluder.Id = occluder.Id.Trim();
            occluder.Label = string.IsNullOrWhiteSpace(occluder.Label) ? occluder.Id : occluder.Label.Trim();
            if (!document.ForegroundLayers.Any(layer => layer.Id.Equals(occluder.LayerId, StringComparison.OrdinalIgnoreCase)))
                throw new InvalidDataException($"遮擋片段 {occluder.Id} 所屬的前景圖層不存在。");
            if (occluder.Points is null || occluder.Points.Count < 3 ||
                occluder.Points.Any(point => point is null || !float.IsFinite(point.X) || !float.IsFinite(point.Y)))
                throw new InvalidDataException($"遮擋片段 {occluder.Id} 至少需要 3 個有效的 Node。");
            if (occluder.BaselineStart is null || occluder.BaselineEnd is null ||
                !float.IsFinite(occluder.BaselineStart.X) || !float.IsFinite(occluder.BaselineStart.Y) ||
                !float.IsFinite(occluder.BaselineEnd.X) || !float.IsFinite(occluder.BaselineEnd.Y) ||
                Math.Abs(occluder.BaselineStart.X - occluder.BaselineEnd.X) + Math.Abs(occluder.BaselineStart.Y - occluder.BaselineEnd.Y) < 1)
                throw new InvalidDataException($"遮擋片段 {occluder.Id} 的牆腳線需要兩個不同的端點。");
        }
        document.EntryPoints ??= new List<SceneEntryPoint>();
        document.Connections ??= new List<SceneConnection>();

        if (document.World.Width <= 0 || document.World.Height <= 0)
        {
            throw new InvalidDataException("場景寬度與高度必須大於零。");
        }

        if (document.NavMesh.Any(region => region.Points.Count < 3))
        {
            throw new InvalidDataException("每個 NavMesh 至少需要三個頂點。");
        }

        foreach (var collision in document.Collisions)
        {
            if (collision.Shape.Equals("circle", StringComparison.OrdinalIgnoreCase))
            {
                if (collision.Center is null || collision.Radius <= 0)
                {
                    throw new InvalidDataException($"圓形 Collision {collision.Id} 缺少中心或半徑。");
                }
            }
            else if (collision.Points is null || collision.Points.Count < 3)
            {
                throw new InvalidDataException($"Collision {collision.Id} 至少需要三個頂點。");
            }
        }

        MigrateLegacyNpcs(document);
        var npcIds = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var npc in document.NpcList)
        {
            if (npc is null || string.IsNullOrWhiteSpace(npc.Id) || !npcIds.Add(npc.Id.Trim()))
                throw new InvalidDataException("NPC 的 ID 不可空白或重複。");
            npc.Id = npc.Id.Trim();
            npc.Label = string.IsNullOrWhiteSpace(npc.Label) ? npc.Id : npc.Label.Trim();
            if (string.IsNullOrWhiteSpace(npc.CharacterId) || !float.IsFinite(npc.X) ||
                !float.IsFinite(npc.Y) || !float.IsFinite(npc.Scale) || npc.Scale <= 0 ||
                !SceneNpc.Directions.Contains(npc.Facing))
                throw new InvalidDataException($"NPC {npc.Id} 的角色、位置、方向或縮放無效。");
            npc.CharacterId = npc.CharacterId.Trim();
            if (npc.Presence is { } presence &&
                (!presence.Kind.Equals("questStage", StringComparison.OrdinalIgnoreCase) ||
                 string.IsNullOrWhiteSpace(presence.QuestId) || string.IsNullOrWhiteSpace(presence.StageId)))
                throw new InvalidDataException($"NPC {npc.Id} 的出場條件需要指定任務與階段。");
            if (npc.WalkPath is { } walk)
            {
                walk.Points ??= new();
                walk.Points.RemoveAll(point => point is null);
                // 路線可以只鋪在 3D：沒有 2D 節點時，仍保留兩邊共用的出發方式
                if (walk.Points.Count == 0 && walk.Start is null && !walk.StartByCutscene) { npc.WalkPath = null; continue; }
                if (walk.Points.Any(point => !float.IsFinite(point.X) || !float.IsFinite(point.Y)))
                    throw new InvalidDataException($"NPC {npc.Id} 的移動路線節點座標無效。");
                foreach (var point in walk.Points)
                {
                    point.WaitSeconds = float.IsFinite(point.WaitSeconds) ? Math.Max(0, point.WaitSeconds) : 0;
                    if (point.Facing is not null && !SceneNpc.Directions.Contains(point.Facing)) point.Facing = null;
                    if (point.Motion is not null && !SceneNpcWaypoint.Motions.Any(item => item.Id == point.Motion)) point.Motion = null;
                    point.SpeedMultiplier = point.SpeedMultiplier is { } boost && float.IsFinite(boost) && boost > 0
                        ? MathF.Round(Math.Clamp(boost, SceneNpcWaypoint.MinSpeedMultiplier, SceneNpcWaypoint.MaxSpeedMultiplier) * 100) / 100
                        : null;
                }
                walk.Pace = float.IsFinite(walk.Pace) && walk.Pace > 0
                    ? Math.Clamp(walk.Pace, SceneNpcWalkPath.MinPace, SceneNpcWalkPath.MaxPace) : 1;
                walk.Stride = float.IsFinite(walk.Stride) && walk.Stride > 0
                    ? Math.Clamp(walk.Stride, SceneNpcWalkPath.MinStride, SceneNpcWalkPath.MaxStride) : 1;
                if (walk.Speed is { } speed && (!float.IsFinite(speed) || speed <= 0)) walk.Speed = null;
                if (walk.Start is { } start &&
                    (!start.Kind.Equals("questStage", StringComparison.OrdinalIgnoreCase) ||
                     string.IsNullOrWhiteSpace(start.QuestId) || string.IsNullOrWhiteSpace(start.StageId)))
                    throw new InvalidDataException($"NPC {npc.Id} 的出發條件需要指定任務與階段。");
            }
        }

        var duplicateInteractionId = document.Interactables
            .Where(interactable => !string.IsNullOrWhiteSpace(interactable.Id))
            .GroupBy(interactable => interactable.Id.Trim(), StringComparer.OrdinalIgnoreCase)
            .FirstOrDefault(group => group.Count() > 1)
            ?.Key;
        if (duplicateInteractionId is not null)
        {
            throw new InvalidDataException($"互動多邊形 ID 重複：{duplicateInteractionId}");
        }

        foreach (var interactable in document.Interactables)
        {
            if (string.IsNullOrWhiteSpace(interactable.Id))
            {
                throw new InvalidDataException("互動多邊形 ID 不可空白。");
            }
            interactable.Id = interactable.Id.Trim();
            if (interactable.Points.Count < 3)
            {
                throw new InvalidDataException($"互動多邊形 {interactable.Id} 至少需要 3 個 Node。");
            }

            interactable.NormalizeInteractionPoints();
            if (!string.IsNullOrWhiteSpace(interactable.NpcId))
            {
                interactable.NpcId = interactable.NpcId.Trim();
                if (!document.NpcList.Any(npc => npc.Id.Equals(interactable.NpcId, StringComparison.OrdinalIgnoreCase)))
                    throw new InvalidDataException($"互動區 {interactable.Id} 的對話對象 NPC「{interactable.NpcId}」不存在。");
            }
            else interactable.NpcId = null;
            interactable.SurvivalRequirements ??= new SurvivalRequirements();
            interactable.SurvivalEffects ??= new SurvivalEffects();
            interactable.SurvivalRequirements.Mode =
                "any".Equals(
                    interactable.SurvivalRequirements.Mode,
                    StringComparison.OrdinalIgnoreCase)
                    ? "any"
                    : "all";
            NormalizeRequirement(interactable.SurvivalRequirements.Stamina);
            NormalizeRequirement(interactable.SurvivalRequirements.Hunger);
            NormalizeRequirement(interactable.SurvivalRequirements.Thirst);
            NormalizeRequirement(interactable.SurvivalRequirements.Spirit);
            interactable.SurvivalEffects.TimeMinutes = Math.Clamp(
                interactable.SurvivalEffects.TimeMinutes,
                0,
                7 * 24 * 60);
            NormalizeCompletionTimeJump(interactable.SurvivalEffects);
            interactable.InteractionLimitMode = "once".Equals(
                interactable.InteractionLimitMode,
                StringComparison.OrdinalIgnoreCase)
                ? "once"
                : null;
            interactable.DailyInteractionLimit = interactable.InteractionLimitMode == "once"
                ? null
                : interactable.DailyInteractionLimit is null
                    ? null
                    : Math.Clamp(interactable.DailyInteractionLimit.Value, 1, 10);
            interactable.NormalizeItemRewards();
            if (interactable.ItemRewards is { Count: > 0 })
            {
                foreach (var reward in interactable.ItemRewards)
                {
                    var rewardItem = ItemCatalog.Find(reward.ItemId);
                    if (rewardItem is null)
                    {
                        throw new InvalidDataException(
                            $"互動多邊形 {interactable.Id} 設定了未知道具 {reward.ItemId}。");
                    }
                    reward.ItemId = rewardItem.Id;
                    reward.Quantity = Math.Clamp(reward.Quantity, 1, 99);
                    reward.Delivery = reward.Delivery.Equals(
                        "world",
                        StringComparison.OrdinalIgnoreCase)
                        ? "world"
                        : "inventory";
                }
            }
            if (interactable.UseRequirements is { Count: > 0 })
            {
                foreach (var requirement in interactable.UseRequirements)
                {
                    requirement.Scope = requirement.Scope switch
                    {
                        "prompt" => "prompt",
                        "interaction" => "interaction",
                        _ => "both",
                    };
                    if (requirement.Kind.Equals("dialogueCompleted", StringComparison.OrdinalIgnoreCase))
                    {
                        requirement.Kind = "dialogueCompleted";
                        requirement.DialogueId = requirement.DialogueId.Trim();
                        if (requirement.DialogueId.Length == 0)
                            throw new InvalidDataException("對話播完條件必須填入對話 ID。");
                        continue;
                    }
                    requirement.Kind = requirement.Kind.Equals(
                        "chapter",
                        StringComparison.OrdinalIgnoreCase)
                        ? "chapter"
                        : requirement.Kind.Equals(
                            "campPower",
                            StringComparison.OrdinalIgnoreCase)
                            ? "campPower"
                        : requirement.Kind.Equals(
                            "quest",
                            StringComparison.OrdinalIgnoreCase)
                            ? "quest"
                            : requirement.Kind.Equals(
                                "questState",
                                StringComparison.OrdinalIgnoreCase)
                                ? "questState"
                            : requirement.Kind.Equals(
                                "questStage",
                                StringComparison.OrdinalIgnoreCase)
                                ? "questStage"
                                : "item";
                    if (requirement.Kind == "campPower")
                    {
                        requirement.ItemId = "";
                        requirement.QuestId = "";
                        requirement.QuestState = null;
                        requirement.StageId = "";
                        requirement.DisableQuestId = "";
                        requirement.DisableStageId = "";
                        requirement.Quantity = 1;
                        requirement.Chapter = 1;
                        requirement.MinimumPower = Math.Clamp(requirement.MinimumPower, 1, 50);
                        continue;
                    }
                    if (requirement.Kind == "chapter")
                    {
                        requirement.ItemId = "";
                        requirement.QuestId = "";
                        requirement.StageId = "";
                        requirement.DisableQuestId = "";
                        requirement.DisableStageId = "";
                        requirement.Chapter = Math.Clamp(requirement.Chapter, 1, 99);
                        requirement.Quantity = 1;
                        requirement.MinimumPower = 0;
                        continue;
                    }
                    if (requirement.Kind == "quest")
                    {
                        requirement.ItemId = "";
                        requirement.QuestId = requirement.QuestId.Trim();
                        requirement.StageId = "";
                        requirement.DisableQuestId = "";
                        requirement.DisableStageId = "";
                        requirement.Quantity = 1;
                        requirement.Chapter = 1;
                        requirement.MinimumPower = 0;
                        if (requirement.QuestId.Length == 0)
                        {
                            throw new InvalidDataException(
                                $"互動多邊形 {interactable.Id} 的需求任務 ID 不可空白。");
                        }
                        continue;
                    }
                    if (requirement.Kind == "questState")
                    {
                        requirement.ItemId = "";
                        requirement.QuestId = requirement.QuestId.Trim();
                        requirement.QuestState = requirement.QuestState switch
                        {
                            "locked" => "locked",
                            "available" => "available",
                            "active" => "active",
                            "failed" => "failed",
                            "abandoned" => "abandoned",
                            _ => "completed",
                        };
                        requirement.StageId = "";
                        requirement.DisableQuestId = "";
                        requirement.DisableStageId = "";
                        requirement.Quantity = 1;
                        requirement.Chapter = 1;
                        requirement.MinimumPower = 0;
                        if (requirement.QuestId.Length == 0)
                        {
                            throw new InvalidDataException(
                                $"互動多邊形 {interactable.Id} 的任務狀態條件不可空白。");
                        }
                        continue;
                    }
                    if (requirement.Kind == "questStage")
                    {
                        requirement.ItemId = "";
                        requirement.QuestId = requirement.QuestId.Trim();
                        requirement.StageId = requirement.StageId.Trim();
                        requirement.StageMode = requirement.StageMode switch
                        {
                            "UnlockFromStage" => "UnlockFromStage",
                            "UnlockUntilCondition" => "UnlockUntilCondition",
                            _ => "CurrentStageOnly",
                        };
                        requirement.ObjectiveId = requirement.ObjectiveId?.Trim();
                        if (string.IsNullOrWhiteSpace(requirement.ObjectiveId))
                        {
                            requirement.ObjectiveId = null;
                            requirement.ObjectiveState = null;
                        }
                        else
                        {
                            requirement.ObjectiveState = requirement.ObjectiveState == "completed"
                                ? "completed"
                                : "unlocked";
                        }
                        requirement.NormalizeRemovalCondition();
                        requirement.DisableQuestId = requirement.DisableQuestId.Trim();
                        requirement.DisableStageId = requirement.DisableStageId.Trim();
                        requirement.DisableObjectiveId = requirement.DisableObjectiveId?.Trim();
                        if (string.IsNullOrWhiteSpace(requirement.DisableObjectiveId))
                        {
                            requirement.DisableObjectiveId = null;
                            requirement.DisableObjectiveState = null;
                        }
                        else
                        {
                            requirement.DisableObjectiveState =
                                requirement.DisableObjectiveState == "unlocked"
                                    ? "unlocked"
                                    : "completed";
                        }
                        requirement.Quantity = 1;
                        requirement.Chapter = 1;
                        requirement.MinimumPower = 0;
                        if (requirement.QuestId.Length == 0 || requirement.StageId.Length == 0)
                        {
                            throw new InvalidDataException(
                                $"互動多邊形 {interactable.Id} 的任務階段條件不可空白。");
                        }
                        if (requirement.StageMode != "UnlockUntilCondition" ||
                            requirement.DisableQuestId.Length == 0 ||
                            requirement.DisableStageId.Length == 0)
                        {
                            requirement.DisableQuestId = "";
                            requirement.DisableStageId = "";
                            requirement.DisableObjectiveId = null;
                            requirement.DisableObjectiveState = null;
                            requirement.RemoveWhenDisabled = false;
                        }
                        continue;
                    }
                    var requiredItem = ItemCatalog.Find(requirement.ItemId);
                    if (requiredItem is null)
                    {
                        throw new InvalidDataException(
                            $"互動多邊形 {interactable.Id} 設定了未知需求道具 {requirement.ItemId}。");
                    }
                    requirement.ItemId = requiredItem.Id;
                    requirement.QuestId = "";
                    requirement.StageId = "";
                    requirement.DisableQuestId = "";
                    requirement.DisableStageId = "";
                    requirement.Quantity = Math.Clamp(requirement.Quantity, 1, 99);
                    requirement.Chapter = 1;
                    requirement.MinimumPower = 0;
                }
            }
            else
            {
                interactable.UseRequirements = null;
            }
            interactable.Dialogue ??= DialogueScript.CreateDefault();
            interactable.FailureDialogue ??= DialogueScript.CreateFailureDefault();
            interactable.StoryDialogueId = string.IsNullOrWhiteSpace(interactable.StoryDialogueId)
                ? null
                : interactable.StoryDialogueId.Trim();
            NormalizeDialogue(interactable.Dialogue, "...");
            NormalizeDialogue(interactable.FailureDialogue, "目前無法使用。");
            if (interactable.SurvivalFailureDialogue is not null)
            {
                NormalizeOptionalDialogue(interactable.SurvivalFailureDialogue);
                if (interactable.SurvivalFailureDialogue.Lines.Count == 0)
                {
                    interactable.SurvivalFailureDialogue = null;
                }
            }
            if (interactable.CompletionDialogue is not null)
            {
                NormalizeOptionalDialogue(interactable.CompletionDialogue);
                if (interactable.CompletionDialogue.Lines.Count == 0)
                {
                    interactable.CompletionDialogue = null;
                }
            }
        }

        foreach (var guide in document.MovementGuides)
        {
            if (guide.Points.Count < 2)
            {
                throw new InvalidDataException($"強制引導線 {guide.Id} 至少需要 2 個 Node。");
            }
            if (guide.Width <= 0)
            {
                throw new InvalidDataException($"強制引導線 {guide.Id} 的生效寬度必須大於 0。");
            }
        }

        foreach (var trigger in document.StoryTriggers)
        {
            if (trigger.Points.Count < 3)
            {
                throw new InvalidDataException($"劇情觸發區 {trigger.Id} 至少需要 3 個 Node。");
            }
            trigger.Label = string.IsNullOrWhiteSpace(trigger.Label)
                ? "劇情觸發區"
                : trigger.Label.Trim();
            trigger.DialogueId = trigger.DialogueId?.Trim() ?? "";
            trigger.TriggerDelaySeconds = Math.Clamp(trigger.TriggerDelaySeconds, 0, 3600);
            if (trigger.Cutscene is { } cutscene)
            {
                cutscene.Steps.RemoveAll(step => CutsceneStep.Types.All(item => item.Type != step.Type));
                foreach (var step in cutscene.Steps) step.DelaySeconds = Math.Clamp(step.DelaySeconds, 0, 600);
                if (cutscene.Steps.Count == 0) trigger.Cutscene = null;
            }
            trigger.StartQuestIds = trigger.StartQuestIds?
                .Select(questId => questId.Trim())
                .Where(questId => questId.Length > 0)
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .ToList();
            if (trigger.StartQuestIds is { Count: 0 }) trigger.StartQuestIds = null;
            trigger.ActivateObjectiveIds = trigger.ActivateObjectiveIds?
                .Select(objectiveId => objectiveId.Trim())
                .Where(objectiveId => objectiveId.Length > 0)
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .ToList();
            if (trigger.ActivateObjectiveIds is { Count: 0 }) trigger.ActivateObjectiveIds = null;
            if (trigger.Once)
            {
                trigger.InteractionLimitMode = "once";
            }
            NormalizeTriggerConfiguration(trigger, "Story trigger");
            trigger.Once = trigger.InteractionLimitMode == "once";
        }

        var itemPointIds = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var itemPointIdPrefix = CreateSceneScopedIdPrefix(document.SceneId, "item-point");
        for (var index = 0; index < document.ItemPoints.Count; index++)
        {
            var itemPoint = document.ItemPoints[index];
            var item = ItemCatalog.Find(itemPoint.ItemId);
            if (item is null)
            {
                throw new InvalidDataException(
                    $"ItemPoint {itemPoint.Id} 設定了未知道具 {itemPoint.ItemId}。");
            }
            itemPoint.Id = string.IsNullOrWhiteSpace(itemPoint.Id)
                ? $"{itemPointIdPrefix}-{index + 1:000}"
                : itemPoint.Id.Trim();
            if (!itemPoint.Id.StartsWith(
                    $"{itemPointIdPrefix}-",
                    StringComparison.OrdinalIgnoreCase))
            {
                throw new InvalidDataException(
                    $"ItemPoint ID 必須包含目前 Scene：{itemPoint.Id}，預期前綴 {itemPointIdPrefix}-");
            }
            if (!itemPointIds.Add(itemPoint.Id))
            {
                throw new InvalidDataException($"ItemPoint ID 重複：{itemPoint.Id}");
            }
            itemPoint.Label = string.IsNullOrWhiteSpace(itemPoint.Label)
                ? $"ItemPoint {index + 1}"
                : itemPoint.Label.Trim();
            itemPoint.ItemId = item.Id;
            itemPoint.Quantity = Math.Clamp(itemPoint.Quantity, 1, 99);
            itemPoint.SpawnPolicy = itemPoint.SpawnPolicy switch
            {
                "daily" => "daily",
                "sceneEntry" => "sceneEntry",
                _ => "once",
            };
            if (itemPoint.SpawnRequirement is not null)
            {
                itemPoint.SpawnRequirement.QuestId = itemPoint.SpawnRequirement.QuestId.Trim();
                itemPoint.SpawnRequirement.StageId = itemPoint.SpawnRequirement.StageId.Trim();
                if (itemPoint.SpawnRequirement.QuestId.Length == 0 ||
                    itemPoint.SpawnRequirement.StageId.Length == 0)
                {
                    throw new InvalidDataException(
                        $"ItemPoint {itemPoint.Id} 的 Spawn 任務階段需求不完整。");
                }
                itemPoint.SpawnRequirement.StageMode =
                    itemPoint.SpawnRequirement.StageMode.Equals(
                        "UnlockFromStage",
                        StringComparison.OrdinalIgnoreCase)
                        ? "UnlockFromStage"
                        : "CurrentStageOnly";
            }
            itemPoint.X = Math.Clamp(itemPoint.X, 0, document.World.Width);
            itemPoint.Y = Math.Clamp(itemPoint.Y, 0, document.World.Height);
            if (!document.NavMesh.Any(region => PointInPolygon(itemPoint, region.Points)))
            {
                throw new InvalidDataException(
                    $"ItemPoint {itemPoint.Id} 必須放在 NavMesh 範圍內。");
            }
        }

        var teleportPointIds = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        for (var index = 0; index < document.TeleportPoints.Count; index++)
        {
            var teleportPoint = document.TeleportPoints[index];
            teleportPoint.Id = string.IsNullOrWhiteSpace(teleportPoint.Id)
                ? $"teleport-point-{index + 1:000}"
                : teleportPoint.Id.Trim();
            if (!teleportPointIds.Add(teleportPoint.Id))
            {
                throw new InvalidDataException($"傳送 Point ID 重複：{teleportPoint.Id}");
            }
            teleportPoint.Label = string.IsNullOrWhiteSpace(teleportPoint.Label)
                ? $"傳送點 {index + 1}"
                : teleportPoint.Label.Trim();
            teleportPoint.Facing = NormalizeFacing(teleportPoint.Facing);
            teleportPoint.BlackoutFadeSeconds = Math.Clamp(
                teleportPoint.BlackoutFadeSeconds,
                0,
                30);
            teleportPoint.BlackoutHoldSeconds = Math.Clamp(
                teleportPoint.BlackoutHoldSeconds,
                0,
                3600);
            teleportPoint.X = Math.Clamp(teleportPoint.X, 0, document.World.Width);
            teleportPoint.Y = Math.Clamp(teleportPoint.Y, 0, document.World.Height);
            if (!document.NavMesh.Any(region => PointInPolygon(teleportPoint, region.Points)))
            {
                throw new InvalidDataException(
                    $"傳送 Point {teleportPoint.Id} 必須位於 NavMesh 內。");
            }
        }

        foreach (var interactable in document.Interactables)
        {
            interactable.CompletionTeleportPointId =
                string.IsNullOrWhiteSpace(interactable.CompletionTeleportPointId)
                    ? null
                    : interactable.CompletionTeleportPointId.Trim();
            interactable.CompletionTeleportDelaySeconds = Math.Clamp(
                interactable.CompletionTeleportDelaySeconds,
                0,
                3600);
            if (interactable.CompletionTeleportPointId is not null &&
                !teleportPointIds.Contains(interactable.CompletionTeleportPointId))
            {
                throw new InvalidDataException(
                    $"互動多邊形 {interactable.Id} 指定了未知傳送 Point {interactable.CompletionTeleportPointId}。");
            }
        }

        var entryPointIds = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        for (var index = 0; index < document.EntryPoints.Count; index++)
        {
            var entryPoint = document.EntryPoints[index];
            entryPoint.Id = string.IsNullOrWhiteSpace(entryPoint.Id)
                ? $"entry-point-{index + 1:000}"
                : entryPoint.Id.Trim();
            if (!entryPointIds.Add(entryPoint.Id))
            {
                throw new InvalidDataException($"地圖 Entry Point ID 重複：{entryPoint.Id}");
            }
            entryPoint.Label = string.IsNullOrWhiteSpace(entryPoint.Label)
                ? $"地圖 Entry Point {index + 1}"
                : entryPoint.Label.Trim();
            entryPoint.Facing = NormalizeFacing(entryPoint.Facing);
            entryPoint.X = Math.Clamp(entryPoint.X, 0, document.World.Width);
            entryPoint.Y = Math.Clamp(entryPoint.Y, 0, document.World.Height);
            if (!document.NavMesh.Any(region => PointInPolygon(entryPoint, region.Points)))
            {
                throw new InvalidDataException(
                    $"地圖 Entry Point {entryPoint.Id} 必須位於 NavMesh 內。");
            }
        }

        var connectionIds = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        for (var index = 0; index < document.Connections.Count; index++)
        {
            var connection = document.Connections[index];
            connection.Id = string.IsNullOrWhiteSpace(connection.Id)
                ? $"scene-exit-{index + 1:000}"
                : connection.Id.Trim();
            if (!connectionIds.Add(connection.Id))
            {
                throw new InvalidDataException($"地圖出入口 ID 重複：{connection.Id}");
            }
            connection.Label = string.IsNullOrWhiteSpace(connection.Label)
                ? $"地圖出入口 {index + 1}"
                : connection.Label.Trim();
            connection.Type = "exit";
            connection.Dialogue ??= new DialogueScript();
            connection.FailureDialogue ??= DialogueScript.CreateFailureDefault();
            NormalizeOptionalDialogue(connection.Dialogue);
            NormalizeDialogue(connection.FailureDialogue, "目前無法使用。");
            if (connection.SurvivalFailureDialogue is not null) NormalizeOptionalDialogue(connection.SurvivalFailureDialogue);
            if (connection.CompletionDialogue is not null) NormalizeOptionalDialogue(connection.CompletionDialogue);
            connection.Area ??= new List<ScenePoint>();
            if (connection.Area.Count < 3)
            {
                throw new InvalidDataException(
                    $"地圖出入口 {connection.Id} 至少需要 3 個 Node。");
            }
            connection.TargetSceneId = connection.TargetSceneId?.Trim() ?? "";
            connection.TargetEntryPointId = connection.TargetEntryPointId?.Trim() ?? "";
            if (connection.TargetSceneId.Length == 0 || connection.TargetEntryPointId.Length == 0)
            {
                throw new InvalidDataException(
                    $"地圖出入口 {connection.Id} 必須指定目標地圖與 Entry Point。");
            }
            connection.TriggerMode = connection.TriggerMode switch
            {
                "manual" => "manual",
                "choice" => "choice",
                _ => "auto",
            };
            connection.TransitionMode = connection.TransitionMode == "blackout"
                ? "blackout"
                : "seamless";
            connection.TransferMode = connection.TransferMode == "pathfind"
                ? "pathfind"
                : "teleport";
            connection.CameraFocus = connection.CameraFocus == "sceneRoot"
                ? "sceneRoot"
                : "player";
            connection.SurvivalRequirements ??= new SurvivalRequirements();
            connection.UseRequirements = connection.UseRequirements?
                .Where(requirement => requirement is not null)
                .Select(requirement => requirement.Clone())
                .ToList();
            if (connection.UseRequirements is { Count: 0 })
            {
                connection.UseRequirements = null;
            }
        }
    }

    internal static string CreateSceneScopedIdPrefix(string? sceneId, string entityPrefix)
    {
        var sceneToken = string.Concat(
            (sceneId ?? "")
                .Trim()
                .ToLowerInvariant()
                .Where(char.IsLetterOrDigit));
        if (sceneToken.Length == 0) sceneToken = "scene";

        var normalizedEntityPrefix = entityPrefix.Trim().ToLowerInvariant();
        return $"{sceneToken}-{normalizedEntityPrefix}";
    }

    private static bool PointInPolygon(ScenePoint point, IReadOnlyList<ScenePoint> polygon)
    {
        if (polygon.Count < 3) return false;
        var inside = false;
        for (int current = 0, previous = polygon.Count - 1;
             current < polygon.Count;
             previous = current++)
        {
            var a = polygon[current];
            var b = polygon[previous];
            if ((a.Y > point.Y) == (b.Y > point.Y)) continue;
            var intersectionX =
                (b.X - a.X) * (point.Y - a.Y) / (b.Y - a.Y) + a.X;
            if (point.X < intersectionX) inside = !inside;
        }
        return inside;
    }

    private static string NormalizeFacing(string? facing)
    {
        var normalized = facing?.Trim().ToUpperInvariant() ?? "S";
        return normalized is "N" or "NE" or "E" or "SE" or "S" or "SW" or "W" or "NW"
            ? normalized
            : "S";
    }

    private static void NormalizeRequirement(SurvivalRequirementRule? rule)
    {
        if (rule is null) return;
        rule.Comparison = rule.Comparison.Equals("below", StringComparison.OrdinalIgnoreCase)
            ? "below"
            : rule.Comparison.Equals("atMost", StringComparison.OrdinalIgnoreCase)
                ? "atMost"
                : "atLeast";
        rule.Value = Math.Clamp(rule.Value, 0, 100);
    }

    private static void NormalizeCompletionTimeJump(SurvivalEffects effects)
    {
        if (effects.JumpToTimeMinutes is int targetMinutes)
        {
            effects.JumpToTimeMinutes = Math.Clamp(targetMinutes, 0, 24 * 60 - 1);
            effects.JumpDayOffset = Math.Clamp(effects.JumpDayOffset, 0, 30);
            return;
        }

        effects.JumpDayOffset = 0;
    }

    private static void NormalizeTriggerConfiguration(
        ITriggerConfiguration trigger,
        string ownerLabel)
    {
        trigger.SurvivalRequirements ??= new SurvivalRequirements();
        trigger.SurvivalEffects ??= new SurvivalEffects();
        trigger.SurvivalRequirements.Mode = "any".Equals(
            trigger.SurvivalRequirements.Mode,
            StringComparison.OrdinalIgnoreCase)
            ? "any"
            : "all";
        NormalizeRequirement(trigger.SurvivalRequirements.Stamina);
        NormalizeRequirement(trigger.SurvivalRequirements.Hunger);
        NormalizeRequirement(trigger.SurvivalRequirements.Thirst);
        NormalizeRequirement(trigger.SurvivalRequirements.Spirit);
        trigger.SurvivalEffects.TimeMinutes = Math.Clamp(
            trigger.SurvivalEffects.TimeMinutes,
            0,
            7 * 24 * 60);
        NormalizeCompletionTimeJump(trigger.SurvivalEffects);
        trigger.InteractionLimitMode = "once".Equals(
            trigger.InteractionLimitMode,
            StringComparison.OrdinalIgnoreCase)
            ? "once"
            : null;
        trigger.DailyInteractionLimit = trigger.InteractionLimitMode == "once"
            ? null
            : trigger.DailyInteractionLimit is null
                ? null
                : Math.Clamp(trigger.DailyInteractionLimit.Value, 1, 10);

        trigger.NormalizeItemRewards();
        if (trigger.ItemRewards is { Count: > 0 })
        {
            foreach (var reward in trigger.ItemRewards)
            {
                var rewardItem = ItemCatalog.Find(reward.ItemId);
                if (rewardItem is null)
                {
                    throw new InvalidDataException(
                        $"{ownerLabel} {trigger.Id} has an unknown item reward: {reward.ItemId}.");
                }
                reward.ItemId = rewardItem.Id;
                reward.Quantity = Math.Clamp(reward.Quantity, 1, 99);
                reward.Delivery = reward.Delivery.Equals(
                    "world",
                    StringComparison.OrdinalIgnoreCase)
                    ? "world"
                    : "inventory";
            }
        }

        if (trigger.UseRequirements is not { Count: > 0 })
        {
            trigger.UseRequirements = null;
            return;
        }

        foreach (var requirement in trigger.UseRequirements)
        {
            requirement.Scope = requirement.Scope switch
            {
                "prompt" => "prompt",
                "interaction" => "interaction",
                _ => "both",
            };
            if (requirement.Kind.Equals("dialogueCompleted", StringComparison.OrdinalIgnoreCase))
            {
                requirement.Kind = "dialogueCompleted";
                requirement.DialogueId = requirement.DialogueId.Trim();
                if (requirement.DialogueId.Length == 0)
                    throw new InvalidDataException("對話播完條件必須填入對話 ID。");
                continue;
            }
            requirement.Kind = requirement.Kind.Equals(
                "chapter",
                StringComparison.OrdinalIgnoreCase)
                ? "chapter"
                : requirement.Kind.Equals(
                    "campPower",
                    StringComparison.OrdinalIgnoreCase)
                    ? "campPower"
                : requirement.Kind.Equals(
                    "quest",
                    StringComparison.OrdinalIgnoreCase)
                    ? "quest"
                    : requirement.Kind.Equals(
                        "questState",
                        StringComparison.OrdinalIgnoreCase)
                        ? "questState"
                        : requirement.Kind.Equals(
                        "questStage",
                        StringComparison.OrdinalIgnoreCase)
                        ? "questStage"
                        : "item";
            if (requirement.Kind == "campPower")
            {
                requirement.ItemId = "";
                requirement.QuestId = "";
                requirement.QuestState = null;
                requirement.StageId = "";
                requirement.DisableQuestId = "";
                requirement.DisableStageId = "";
                requirement.Quantity = 1;
                requirement.Chapter = 1;
                requirement.MinimumPower = Math.Clamp(requirement.MinimumPower, 1, 50);
                continue;
            }
            if (requirement.Kind == "chapter")
            {
                requirement.ItemId = "";
                requirement.QuestId = "";
                requirement.QuestState = null;
                requirement.StageId = "";
                requirement.DisableQuestId = "";
                requirement.DisableStageId = "";
                requirement.Chapter = Math.Clamp(requirement.Chapter, 1, 99);
                requirement.Quantity = 1;
                requirement.MinimumPower = 0;
                continue;
            }
            if (requirement.Kind == "quest")
            {
                requirement.ItemId = "";
                requirement.QuestId = requirement.QuestId.Trim();
                requirement.QuestState = null;
                requirement.StageId = "";
                requirement.DisableQuestId = "";
                requirement.DisableStageId = "";
                requirement.Quantity = 1;
                requirement.Chapter = 1;
                requirement.MinimumPower = 0;
                if (requirement.QuestId.Length == 0)
                {
                    throw new InvalidDataException(
                        $"{ownerLabel} {trigger.Id} has an empty quest requirement.");
                }
                continue;
            }
            if (requirement.Kind == "questState")
            {
                requirement.ItemId = "";
                requirement.QuestId = requirement.QuestId.Trim();
                requirement.QuestState = requirement.QuestState switch
                {
                    "locked" => "locked",
                    "available" => "available",
                    "active" => "active",
                    "failed" => "failed",
                    "abandoned" => "abandoned",
                    _ => "completed",
                };
                requirement.StageId = "";
                requirement.DisableQuestId = "";
                requirement.DisableStageId = "";
                requirement.Quantity = 1;
                requirement.Chapter = 1;
                requirement.MinimumPower = 0;
                if (requirement.QuestId.Length == 0)
                {
                    throw new InvalidDataException(
                        $"{ownerLabel} {trigger.Id} has an empty quest-state requirement.");
                }
                continue;
            }
            if (requirement.Kind == "questStage")
            {
                requirement.ItemId = "";
                requirement.QuestId = requirement.QuestId.Trim();
                requirement.QuestState = null;
                requirement.StageId = requirement.StageId.Trim();
                requirement.StageMode = requirement.StageMode switch
                {
                    "UnlockFromStage" => "UnlockFromStage",
                    "UnlockUntilCondition" => "UnlockUntilCondition",
                    _ => "CurrentStageOnly",
                };
                requirement.ObjectiveId = requirement.ObjectiveId?.Trim();
                if (string.IsNullOrWhiteSpace(requirement.ObjectiveId))
                {
                    requirement.ObjectiveId = null;
                    requirement.ObjectiveState = null;
                }
                else
                {
                    requirement.ObjectiveState = requirement.ObjectiveState == "completed"
                        ? "completed"
                        : "unlocked";
                }
                requirement.NormalizeRemovalCondition();
                requirement.DisableQuestId = requirement.DisableQuestId.Trim();
                requirement.DisableStageId = requirement.DisableStageId.Trim();
                requirement.DisableObjectiveId = requirement.DisableObjectiveId?.Trim();
                if (string.IsNullOrWhiteSpace(requirement.DisableObjectiveId))
                {
                    requirement.DisableObjectiveId = null;
                    requirement.DisableObjectiveState = null;
                }
                else
                {
                    requirement.DisableObjectiveState =
                        requirement.DisableObjectiveState == "unlocked"
                            ? "unlocked"
                            : "completed";
                }
                requirement.Quantity = 1;
                requirement.Chapter = 1;
                requirement.MinimumPower = 0;
                if (requirement.QuestId.Length == 0 || requirement.StageId.Length == 0)
                {
                    throw new InvalidDataException(
                        $"{ownerLabel} {trigger.Id} has an incomplete quest-stage requirement.");
                }
                if (requirement.StageMode != "UnlockUntilCondition" ||
                    requirement.DisableQuestId.Length == 0 ||
                    requirement.DisableStageId.Length == 0)
                {
                    requirement.DisableQuestId = "";
                    requirement.DisableStageId = "";
                    requirement.DisableObjectiveId = null;
                    requirement.DisableObjectiveState = null;
                    requirement.RemoveWhenDisabled = false;
                }
                continue;
            }

            var requiredItem = ItemCatalog.Find(requirement.ItemId);
            if (requiredItem is null)
            {
                throw new InvalidDataException(
                    $"{ownerLabel} {trigger.Id} has an unknown item requirement: {requirement.ItemId}.");
            }
            requirement.ItemId = requiredItem.Id;
            requirement.QuestId = "";
            requirement.QuestState = null;
            requirement.StageId = "";
            requirement.DisableQuestId = "";
            requirement.DisableStageId = "";
            requirement.Quantity = Math.Clamp(requirement.Quantity, 1, 99);
            requirement.Chapter = 1;
            requirement.MinimumPower = 0;
        }
    }

    private static void NormalizeDialogue(DialogueScript dialogue, string defaultText)
    {
        dialogue.CharacterDelaySeconds = Math.Clamp(dialogue.CharacterDelaySeconds, 0, 2);
        dialogue.Speakers ??= new List<string>();
        dialogue.Lines ??= new List<DialogueLine>();
        dialogue.Speakers = dialogue.Speakers
            .Where(speaker => !string.IsNullOrWhiteSpace(speaker))
            .Select(speaker => speaker.Trim())
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();
        if (dialogue.Speakers.Count == 0)
        {
            dialogue.Speakers.AddRange(new[] { "Sbaak", "Echo" });
        }
        if (dialogue.Lines.Count == 0)
        {
            dialogue.Lines.Add(new DialogueLine
            {
                Speaker = dialogue.Speakers[0],
                Text = defaultText,
            });
        }
        NormalizeDialogueRandomGroups(dialogue.Lines);
    }

    private static void NormalizeOptionalDialogue(DialogueScript dialogue)
    {
        dialogue.CharacterDelaySeconds = Math.Clamp(dialogue.CharacterDelaySeconds, 0, 2);
        dialogue.Speakers ??= new List<string>();
        dialogue.Lines ??= new List<DialogueLine>();
        dialogue.Speakers = dialogue.Speakers
            .Where(speaker => !string.IsNullOrWhiteSpace(speaker))
            .Select(speaker => speaker.Trim())
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();
        if (dialogue.Speakers.Count == 0)
        {
            dialogue.Speakers.AddRange(new[] { "Sbaak", "Echo" });
        }
        dialogue.Lines = dialogue.Lines
            .Where(line => !string.IsNullOrWhiteSpace(line.Text))
            .Select(line => new DialogueLine
            {
                Speaker = line.Speaker?.Trim() ?? "",
                Text = line.Text.Trim(),
                RandomGroupId = string.IsNullOrWhiteSpace(line.RandomGroupId)
                    ? null
                    : line.RandomGroupId.Trim(),
                Weight = line.Weight,
                CameraZoomPercent = line.CameraZoomPercent,
            })
            .ToList();
        NormalizeDialogueRandomGroups(dialogue.Lines);
    }

    private static void NormalizeDialogueRandomGroups(List<DialogueLine> lines)
    {
        foreach (var line in lines)
        {
            line.Speaker = line.Speaker?.Trim() ?? "";
            line.Text = string.IsNullOrWhiteSpace(line.Text) ? "..." : line.Text.Trim();
            line.RandomGroupId = string.IsNullOrWhiteSpace(line.RandomGroupId)
                ? null
                : line.RandomGroupId.Trim();
            line.Weight = line.RandomGroupId is null
                ? null
                : Math.Clamp(line.Weight ?? 1, 1, 999);
        }

        var validGroups = lines
            .Where(line => line.RandomGroupId is not null)
            .GroupBy(line => line.RandomGroupId!, StringComparer.OrdinalIgnoreCase)
            .Where(group => group.Count() >= 2)
            .Select(group => group.Key)
            .ToHashSet(StringComparer.OrdinalIgnoreCase);
        foreach (var line in lines.Where(line =>
                     line.RandomGroupId is not null &&
                     !validGroups.Contains(line.RandomGroupId)))
        {
            line.RandomGroupId = null;
            line.Weight = null;
        }
    }
}

public static class ProjectPaths
{
    public static string? FindProjectRoot(string startPath)
    {
        var directory = new DirectoryInfo(startPath);
        while (directory is not null)
        {
            if (
                File.Exists(Path.Combine(directory.FullName, "package.json")) &&
                Directory.Exists(Path.Combine(directory.FullName, "public", "maps")))
            {
                return directory.FullName;
            }

            directory = directory.Parent;
        }

        var currentDirectory = Environment.CurrentDirectory;
        if (
            File.Exists(Path.Combine(currentDirectory, "package.json")) &&
            Directory.Exists(Path.Combine(currentDirectory, "public", "maps")))
        {
            return currentDirectory;
        }

        return null;
    }
}
