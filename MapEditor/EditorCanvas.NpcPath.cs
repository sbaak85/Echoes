using System.Drawing.Drawing2D;

namespace Echoes.MapEditor;

// NPC 移動路線（劇情走位）：
//   - 選取 NPC 後「鋪設節點」：在地圖上依序點擊新增節點，右鍵／Esc／Enter 結束；
//   - 節點可拖曳；右鍵節點設定停留秒數、停下面向、插入或刪除；Delete 刪除選取的節點；
//   - 節點之間遊戲會用 NavMesh／碰撞自動尋路，這裡畫的是直線示意。
//     節點不在可走範圍或在碰撞裡時標紅；直線穿過碰撞時畫成虛線（遊戲會繞路）。
public sealed partial class EditorCanvas
{
    private static readonly float[] NpcPathWaitPresets = { 0, 0.5f, 1, 2, 3, 5 };
    private bool _npcPathAddMode;
    private int _npcPathSelectedPoint = -1;
    private PointF _npcPathDragOffset;
    private readonly ContextMenuStrip _npcPathPointMenu = new();
    private readonly ToolStripMenuItem _npcPathWaitMenu = new("停留秒數");
    private readonly ToolStripMenuItem _npcPathFacingMenu = new("停下面向");
    private readonly ToolStripMenuItem _npcPathSpeedMenu = new("從這裡開始加速");
    private readonly ToolStripMenuItem _npcPathMotionMenu = new("從這裡開始改播動作");
    private readonly ToolStripMenuItem _npcPathFadeInStartItem = new("FadeIn 開始（離開這裡時開始淡入）");
    private readonly ToolStripMenuItem _npcPathFadeInEndItem = new("FadeIn 完畢（抵達時完全顯示）");
    private readonly ToolStripMenuItem _npcPathFadeStartItem = new("FadeOut 開始（離開這裡時開始淡出）");
    private readonly ToolStripMenuItem _npcPathFadeEndItem = new("FadeOut 完畢（抵達時完全消失並退場）");
    private readonly ToolStripMenuItem _npcPathInsertItem = new("在下一個節點之前插入節點");
    private readonly ToolStripMenuItem _npcPathDeleteItem = new("刪除節點");
    private readonly ToolStripMenuItem _npcPathEditItem = new("鋪設移動路線節點（點地圖新增）");

    /// <summary>移動路線改變（MainForm 更新側欄）</summary>
    public event EventHandler? NpcPathModeChanged;

    public bool NpcPathAddMode => _npcPathAddMode && SelectedNpc is not null;
    public int NpcPathSelectedPoint => SelectedNpc?.WalkPath is { } path && _npcPathSelectedPoint < path.Points.Count ? _npcPathSelectedPoint : -1;

    private void InitializeNpcPathMenus()
    {
        _npcPathPointMenu.BackColor = Color.FromArgb(35, 39, 47);
        _npcPathPointMenu.ForeColor = Color.WhiteSmoke;
        foreach (var seconds in NpcPathWaitPresets)
        {
            var item = new ToolStripMenuItem(seconds == 0 ? "不停留" : $"{seconds:0.#} 秒") { Tag = seconds };
            item.Click += (_, _) => SetNpcPathPoint(_npcPathSelectedPoint, wait: (float)item.Tag!);
            _npcPathWaitMenu.DropDownItems.Add(item);
        }
        var custom = new ToolStripMenuItem("自訂…");
        custom.Click += (_, _) =>
        {
            if (SelectedNpc?.WalkPath is not { } path || NpcPathSelectedPoint < 0) return;
            var value = PromptNumber("停留秒數", "走到這個節點後停留幾秒：", path.Points[_npcPathSelectedPoint].WaitSeconds, 0, 600, 1);
            if (value is { } seconds) SetNpcPathPoint(_npcPathSelectedPoint, wait: seconds);
        };
        _npcPathWaitMenu.DropDownItems.Add(custom);
        var keep = new ToolStripMenuItem("維持走路的方向") { Tag = "" };
        keep.Click += (_, _) => SetNpcPathPoint(_npcPathSelectedPoint, facing: "");
        _npcPathFacingMenu.DropDownItems.Add(keep);
        foreach (var direction in SceneNpc.Directions)
        {
            var item = new ToolStripMenuItem(direction) { Tag = direction };
            item.Click += (_, _) => SetNpcPathPoint(_npcPathSelectedPoint, facing: direction);
            _npcPathFacingMenu.DropDownItems.Add(item);
        }
        // 加速：從這個節點之後的路段生效，沿用到下一個有設定的節點；每個節點可設不同倍率做出漸進加速
        var inherit = new ToolStripMenuItem("沿用前段速度（不設定）") { Tag = 0f };
        inherit.Click += (_, _) => SetNpcPathPointSpeed(_npcPathSelectedPoint, null);
        _npcPathSpeedMenu.DropDownItems.Add(inherit);
        var normal = new ToolStripMenuItem("恢復一般速度（×1.0）") { Tag = 1f };
        normal.Click += (_, _) => SetNpcPathPointSpeed(_npcPathSelectedPoint, 1f);
        _npcPathSpeedMenu.DropDownItems.Add(normal);
        _npcPathSpeedMenu.DropDownItems.Add(new ToolStripSeparator());
        for (var step = 11; step <= 20; step++)
        {
            var multiplier = step / 10f;
            var item = new ToolStripMenuItem($"×{multiplier:0.0}") { Tag = multiplier };
            item.Click += (_, _) => SetNpcPathPointSpeed(_npcPathSelectedPoint, (float)item.Tag!);
            _npcPathSpeedMenu.DropDownItems.Add(item);
        }
        var customSpeed = new ToolStripMenuItem("自訂…");
        customSpeed.Click += (_, _) =>
        {
            if (SelectedNpc?.WalkPath is not { } path || NpcPathSelectedPoint < 0) return;
            var current = path.Points[_npcPathSelectedPoint].SpeedMultiplier ?? EffectiveNpcPathSpeed(path, _npcPathSelectedPoint);
            var value = PromptNumber("從這裡開始加速", "加速倍率（1.1～2.0，1＝一般速度）：",
                Math.Max(current, SceneNpcWaypoint.MinBoostMultiplier), SceneNpcWaypoint.MinSpeedMultiplier, SceneNpcWaypoint.MaxSpeedMultiplier, 2, 0.05m);
            if (value is { } multiplier) SetNpcPathPointSpeed(_npcPathSelectedPoint, multiplier);
        };
        _npcPathSpeedMenu.DropDownItems.Add(customSpeed);
        // 動作組：從這個節點之後改播走路或奔跑，沿用到下一個有設定的節點
        var inheritMotion = new ToolStripMenuItem("沿用前段動作（不設定）") { Tag = "" };
        inheritMotion.Click += (_, _) => SetNpcPathPointMotion(_npcPathSelectedPoint, null);
        _npcPathMotionMenu.DropDownItems.Add(inheritMotion);
        _npcPathMotionMenu.DropDownItems.Add(new ToolStripSeparator());
        foreach (var (id, name) in SceneNpcWaypoint.Motions)
        {
            var item = new ToolStripMenuItem(id == "walk" ? "走路" : "奔跑") { Tag = id };
            item.Click += (_, _) => SetNpcPathPointMotion(_npcPathSelectedPoint, (string)item.Tag!);
            _npcPathMotionMenu.DropDownItems.Add(item);
        }
        _npcPathInsertItem.Click += (_, _) => InsertNpcPathPointAfter(_npcPathSelectedPoint);
        _npcPathDeleteItem.Click += (_, _) => DeleteNpcPathPoint(_npcPathSelectedPoint);
        _npcPathFadeInStartItem.Click += (_, _) => ToggleNpcPathFade(_npcPathSelectedPoint, start: true, fadeIn: true);
        _npcPathFadeInEndItem.Click += (_, _) => ToggleNpcPathFade(_npcPathSelectedPoint, start: false, fadeIn: true);
        _npcPathFadeStartItem.Click += (_, _) => ToggleNpcPathFade(_npcPathSelectedPoint, start: true);
        _npcPathFadeEndItem.Click += (_, _) => ToggleNpcPathFade(_npcPathSelectedPoint, start: false);
        _npcPathPointMenu.Items.AddRange(new ToolStripItem[]
        {
            _npcPathWaitMenu, _npcPathFacingMenu, _npcPathSpeedMenu, _npcPathMotionMenu, new ToolStripSeparator(),
            _npcPathFadeInStartItem, _npcPathFadeInEndItem, _npcPathFadeStartItem, _npcPathFadeEndItem,
            new ToolStripSeparator(), _npcPathInsertItem, _npcPathDeleteItem,
        });
        _npcPathPointMenu.Opening += (_, _) => RefreshNpcPathPointMenu();

        // NPC 右鍵選單加入「鋪設移動路線節點」
        _npcPathEditItem.Click += (_, _) => BeginNpcPathAdd();
        _npcContextMenu.Items.Insert(3, _npcPathEditItem);
    }

    private void RefreshNpcPathPointMenu()
    {
        if (SelectedNpc?.WalkPath is not { } path || NpcPathSelectedPoint < 0) return;
        var point = path.Points[_npcPathSelectedPoint];
        _npcPathWaitMenu.Text = $"停留秒數（{(point.WaitSeconds > 0 ? $"{point.WaitSeconds:0.##} 秒" : "不停留")}）";
        foreach (ToolStripMenuItem item in _npcPathWaitMenu.DropDownItems)
            item.Checked = item.Tag is float seconds && Math.Abs(seconds - point.WaitSeconds) < 0.001f;
        _npcPathFacingMenu.Text = $"停下面向（{point.Facing ?? "維持走路的方向"}）";
        foreach (ToolStripMenuItem item in _npcPathFacingMenu.DropDownItems)
            item.Checked = (string)item.Tag! == (point.Facing ?? "");
        _npcPathInsertItem.Text = _npcPathSelectedPoint < path.Points.Count - 1 ? "在下一個節點之前插入節點" : "在此之後延伸一個節點";
        var speed = point.SpeedMultiplier;
        var inherited = EffectiveNpcPathSpeed(path, _npcPathSelectedPoint - 1);
        _npcPathSpeedMenu.Text = speed is { } value
            ? (value <= 1.0001f ? "從這裡開始加速（恢復一般速度）" : $"從這裡開始加速（×{value:0.0#}）")
            : $"從這裡開始加速（沿用前段 ×{inherited:0.0#}）";
        foreach (var item in _npcPathSpeedMenu.DropDownItems.OfType<ToolStripMenuItem>())
            item.Checked = item.Tag is float tag && (tag == 0f ? speed is null : speed is { } current && Math.Abs(current - tag) < 0.001f);
        var motion = point.Motion;
        var hasRun = NpcHasRunAnimation(SelectedNpc);
        _npcPathMotionMenu.Text = motion is not null
            ? $"從這裡開始改播動作（{SceneNpcWaypoint.MotionName(motion)}）"
            : $"從這裡開始改播動作（沿用前段：{SceneNpcWaypoint.MotionName(EffectiveNpcPathMotion(path, _npcPathSelectedPoint - 1))}）";
        foreach (var item in _npcPathMotionMenu.DropDownItems.OfType<ToolStripMenuItem>())
        {
            var tag = (string)item.Tag!;
            item.Checked = tag == (motion ?? "");
            if (tag == "run")
            {
                item.Enabled = hasRun || motion == "run";
                item.Text = hasRun ? "奔跑" : "奔跑（這個角色沒有奔跑圖）";
            }
        }
        _npcPathFadeInStartItem.Checked = point.FadeInStart;
        _npcPathFadeInEndItem.Checked = point.FadeInEnd;
        _npcPathFadeStartItem.Checked = point.FadeOutStart;
        _npcPathFadeEndItem.Checked = point.FadeOutEnd;
    }

    /// <summary>
    /// 切換淡入／淡出節點：一條路線的淡入、淡出各只有一個「開始」與一個「完畢」，設到別的節點時原本的自動取消；
    /// 同一個節點不能同時是同一組的開始與完畢。
    /// </summary>
    public void ToggleNpcPathFade(int index, bool start, bool fadeIn = false)
    {
        if (SelectedNpc?.WalkPath is not { } path || index < 0 || index >= path.Points.Count) return;
        var point = path.Points[index];
        bool Get(SceneNpcWaypoint p, bool isStart) => fadeIn ? (isStart ? p.FadeInStart : p.FadeInEnd) : (isStart ? p.FadeOutStart : p.FadeOutEnd);
        void Set(SceneNpcWaypoint p, bool isStart, bool value)
        {
            if (fadeIn) { if (isStart) p.FadeInStart = value; else p.FadeInEnd = value; }
            else { if (isStart) p.FadeOutStart = value; else p.FadeOutEnd = value; }
        }
        var enable = !Get(point, start);
        PerformMutation(() =>
        {
            foreach (var other in path.Points) Set(other, start, false);
            Set(point, start, enable);
            if (enable) Set(point, !start, false);
        });
        _npcPathSelectedPoint = index;
        SelectionChanged?.Invoke(this, EventArgs.Empty);
        var name = $"Fade{(fadeIn ? "In" : "Out")} {(start ? "開始" : "完畢")}";
        StatusChanged?.Invoke(this, !enable
            ? $"已取消第 {index + 1} 個節點的 {name}。"
            : $"第 {index + 1} 個節點：{name}（" + (fadeIn
                ? start ? "離開這個節點時開始淡入；出發前看不到 NPC）。" : "抵達時完全顯示）。"
                : start ? "離開這個節點時開始淡出）。" : "抵達時完全消失並退場，之後的節點不走）。"));
    }

    /// <summary>淡入／淡出設定的問題（側欄警告），沒有則 null</summary>
    public static string? DescribeNpcPathFadeProblem(SceneNpcWalkPath path)
    {
        var problems = new List<string>();
        var inEnd = path.Points.FindIndex(point => point.FadeInEnd);
        var inStart = path.Points.FindIndex(point => point.FadeInStart);
        var end = path.Points.FindIndex(point => point.FadeOutEnd);
        var start = path.Points.FindIndex(point => point.FadeOutStart);
        if (inEnd < 0 && inStart >= 0) problems.Add("有「FadeIn 開始」但沒有「FadeIn 完畢」節點，遊戲中不會淡入。");
        else if (inEnd >= 0 && inStart > inEnd) problems.Add($"「FadeIn 開始」在完畢節點之後，遊戲會從出發就開始淡入。");
        if (inEnd >= 0 && end >= 0 && inEnd > end) problems.Add("「FadeIn 完畢」在 FadeOut 完畢之後，走不到，遊戲中不會淡入。");
        if (end < 0 && start >= 0) problems.Add("有「FadeOut 開始」但沒有「FadeOut 完畢」節點，遊戲中不會淡出。");
        else if (end >= 0 && start > end) problems.Add($"「FadeOut 開始」在完畢節點之後，遊戲會只在第 {end + 1} 個節點前的最後一段淡出。");
        if (end >= 0 && end < path.Points.Count - 1) problems.Add($"第 {end + 1} 個節點 FadeOut 完畢後就退場，之後的 {path.Points.Count - end - 1} 個節點不會走。");
        return problems.Count == 0 ? null : string.Join("\n", problems);
    }

    /// <summary>走過第 index 個節點之後的速度倍率（index＜0＝起點，一般速度）</summary>
    public static float EffectiveNpcPathSpeed(SceneNpcWalkPath path, int index)
    {
        var speed = 1f;
        for (var i = 0; i <= index && i < path.Points.Count; i++)
            if (path.Points[i].SpeedMultiplier is { } value) speed = value;
        return speed;
    }

    /// <summary>走過第 index 個節點之後播的動作組（index＜0＝起點，走路）</summary>
    public static string EffectiveNpcPathMotion(SceneNpcWalkPath path, int index)
    {
        var motion = "walk";
        for (var i = 0; i <= index && i < path.Points.Count; i++)
            if (path.Points[i].Motion is { } value) motion = value;
        return motion;
    }

    /// <summary>角色有沒有 8 方向奔跑圖（catalog 裡 run-n～run-nw 動作都在）</summary>
    public bool NpcHasRunAnimation(SceneNpc? npc)
    {
        var actions = npc is null ? null : _npcCatalog?.Find(npc.CharacterId)?.Actions;
        return actions is not null && SceneNpc.Directions.All(direction =>
            actions.Any(action => action.Id == "run-" + direction.ToLowerInvariant()));
    }

    /// <summary>設定節點之後改播的動作組；null＝沿用前段，"walk"／"run"</summary>
    public void SetNpcPathPointMotion(int index, string? motion)
    {
        if (SelectedNpc?.WalkPath is not { } path || index < 0 || index >= path.Points.Count) return;
        if (motion is not null && !SceneNpcWaypoint.Motions.Any(item => item.Id == motion)) return;
        var point = path.Points[index];
        if (point.Motion == motion) return;
        PerformMutation(() => point.Motion = motion);
        _npcPathSelectedPoint = index;
        SelectionChanged?.Invoke(this, EventArgs.Empty);
        StatusChanged?.Invoke(this, motion is null
            ? $"第 {index + 1} 個節點：沿用前段動作（{SceneNpcWaypoint.MotionName(EffectiveNpcPathMotion(path, index))}）。"
            : $"第 {index + 1} 個節點之後的路段改播「{SceneNpcWaypoint.MotionName(motion)}」（移動速度不變，沿用到下一個有設定的節點）。" +
              (motion == "run" && !NpcHasRunAnimation(SelectedNpc) ? "這個角色沒有奔跑圖，遊戲中仍會播走路。" : ""));
    }

    /// <summary>設定節點加速倍率；null＝沿用前段速度，1＝恢復一般速度，1.1～2.0＝加速</summary>
    public void SetNpcPathPointSpeed(int index, float? multiplier)
    {
        if (SelectedNpc?.WalkPath is not { } path || index < 0 || index >= path.Points.Count) return;
        if (multiplier is { } value && !float.IsFinite(value)) return;
        var next = multiplier is { } raw
            ? MathF.Round(Math.Clamp(raw, SceneNpcWaypoint.MinSpeedMultiplier, SceneNpcWaypoint.MaxSpeedMultiplier) * 100) / 100
            : (float?)null;
        var point = path.Points[index];
        if (point.SpeedMultiplier == next) return;
        PerformMutation(() => point.SpeedMultiplier = next);
        _npcPathSelectedPoint = index;
        SelectionChanged?.Invoke(this, EventArgs.Empty);
        StatusChanged?.Invoke(this, next is null
            ? $"第 {index + 1} 個節點：沿用前段速度（×{EffectiveNpcPathSpeed(path, index):0.0#}）。"
            : $"第 {index + 1} 個節點之後的路段：{(next <= 1.0001f ? "恢復一般速度" : $"加速 ×{next:0.0#}")}（動畫與移動一起變快，沿用到下一個有設定的節點）。");
    }

    /// <summary>開始鋪設：之後在地圖上左鍵點擊依序新增節點</summary>
    public void BeginNpcPathAdd()
    {
        if (SelectedNpc is null) return;
        _npcPathAddMode = true;
        StatusChanged?.Invoke(this, "鋪設移動路線：在地圖上依序點擊新增節點；右鍵、Enter 或 Esc 結束。節點之間遊戲會自動繞開障礙。");
        NpcPathModeChanged?.Invoke(this, EventArgs.Empty);
        UpdateCursor();
        RequestRender();
    }

    public void EndNpcPathAdd()
    {
        if (!_npcPathAddMode) return;
        _npcPathAddMode = false;
        StatusChanged?.Invoke(this, SelectedNpc?.WalkPath is { } path
            ? $"移動路線：{path.Points.Count} 個節點。拖曳節點調整位置，右鍵節點設定停留秒數與停下面向。"
            : "已結束鋪設移動路線。");
        NpcPathModeChanged?.Invoke(this, EventArgs.Empty);
        UpdateCursor();
        RequestRender();
    }

    public void AddSelectedNpcPathPoint(PointF position)
    {
        if (SelectedNpc is not { } npc || !IsFinite(position) || !IsInsideWorld(position)) return;
        PerformMutation(() =>
        {
            npc.WalkPath ??= new SceneNpcWalkPath();
            npc.WalkPath.Points.Add(new SceneNpcWaypoint { X = position.X, Y = position.Y });
        });
        _npcPathSelectedPoint = npc.WalkPath!.Points.Count - 1;
        SelectionChanged?.Invoke(this, EventArgs.Empty);
        var warning = DescribeNpcPathPointProblem(position);
        StatusChanged?.Invoke(this, $"已新增第 {npc.WalkPath.Points.Count} 個節點" +
            (warning is null ? "；繼續點擊新增，右鍵／Enter／Esc 結束。" : $"（注意：{warning}）"));
    }

    /// <summary>修改節點：wait＝停留秒數；facing＝"" 表示維持走路方向</summary>
    public void SetNpcPathPoint(int index, float? wait = null, string? facing = null)
    {
        if (SelectedNpc?.WalkPath is not { } path || index < 0 || index >= path.Points.Count) return;
        if (facing is not null && facing != "" && !SceneNpc.Directions.Contains(facing)) return;
        PerformMutation(() =>
        {
            var point = path.Points[index];
            if (wait is { } seconds && float.IsFinite(seconds)) point.WaitSeconds = Math.Clamp(seconds, 0, 600);
            if (facing is not null) point.Facing = facing == "" ? null : facing;
        });
        _npcPathSelectedPoint = index;
        SelectionChanged?.Invoke(this, EventArgs.Empty);
    }

    public void InsertNpcPathPointAfter(int index)
    {
        if (SelectedNpc is not { WalkPath: { } path } npc || index < 0 || index >= path.Points.Count) return;
        var current = path.Points[index];
        var next = index + 1 < path.Points.Count ? path.Points[index + 1] : null;
        var previous = index > 0 ? new PointF(path.Points[index - 1].X, path.Points[index - 1].Y) : new PointF(npc.X, npc.Y);
        var position = next is not null
            ? new PointF((current.X + next.X) / 2, (current.Y + next.Y) / 2)
            : ClampToWorld(new PointF(current.X + (current.X - previous.X) * 0.5f + 40, current.Y + (current.Y - previous.Y) * 0.5f));
        PerformMutation(() => path.Points.Insert(index + 1, new SceneNpcWaypoint { X = position.X, Y = position.Y }));
        _npcPathSelectedPoint = index + 1;
        SelectionChanged?.Invoke(this, EventArgs.Empty);
    }

    public void DeleteNpcPathPoint(int index)
    {
        if (SelectedNpc is not { WalkPath: { } path } npc || index < 0 || index >= path.Points.Count) return;
        PerformMutation(() =>
        {
            path.Points.RemoveAt(index);
            if (path.Points.Count == 0) npc.WalkPath = null;
        });
        _npcPathSelectedPoint = npc.WalkPath is null ? -1 : Math.Min(index, npc.WalkPath.Points.Count - 1);
        SelectionChanged?.Invoke(this, EventArgs.Empty);
    }

    public void ClearSelectedNpcPath()
    {
        if (SelectedNpc is not { WalkPath: not null } npc) return;
        PerformMutation(() => npc.WalkPath = null);
        _npcPathSelectedPoint = -1;
        EndNpcPathAdd();
        SelectionChanged?.Invoke(this, EventArgs.Empty);
    }

    /// <summary>步伐倍率（動畫與移動一起加快）＋步距倍率（只放大每步前進距離）；stride 省略＝不變</summary>
    public void SetSelectedNpcPathPace(float pace, float? stride = null)
    {
        if (SelectedNpc?.WalkPath is not { } path || !float.IsFinite(pace)) return;
        pace = Math.Clamp(pace, SceneNpcWalkPath.MinPace, SceneNpcWalkPath.MaxPace);
        var nextStride = stride is { } value && float.IsFinite(value)
            ? Math.Clamp(value, SceneNpcWalkPath.MinStride, SceneNpcWalkPath.MaxStride) : path.Stride;
        if (Math.Abs(path.Pace - pace) < 0.0001f && Math.Abs(path.Stride - nextStride) < 0.0001f && path.Speed is null) return;
        // 改用步伐倍率時拿掉舊格式的固定速度，避免兩個設定互相蓋掉
        PerformMutation(() => { path.Pace = pace; path.Stride = nextStride; path.Speed = null; });
        SelectionChanged?.Invoke(this, EventArgs.Empty);
    }

    /// <summary>設定出發條件；null＝出場就出發</summary>
    public void SetSelectedNpcPathStart(InteractionUseRequirement? start)
    {
        if (SelectedNpc?.WalkPath is not { } path) return;
        PerformMutation(() => path.Start = start?.Clone());
        SelectionChanged?.Invoke(this, EventArgs.Empty);
    }

    /// <summary>路線改由劇情演出的「NPC 開始走位」步驟出發（勾選時忽略出發條件）</summary>
    public void SetSelectedNpcPathStartByCutscene(bool value)
    {
        if (SelectedNpc?.WalkPath is not { } path || path.StartByCutscene == value) return;
        PerformMutation(() => path.StartByCutscene = value);
        SelectionChanged?.Invoke(this, EventArgs.Empty);
    }

    /// <summary>NPC 角色可播的動作（演出時間軸的動作選單）</summary>
    public IReadOnlyList<(string Id, string Name)> NpcCharacterChoices() =>
        _npcCatalog?.Characters.Select(character => (character.Id, character.Name)).ToList()
        ?? new List<(string Id, string Name)>();

    public IReadOnlyList<(string Id, string Name)> NpcActionChoices(SceneNpc npc) =>
        _npcCatalog?.Find(npc.CharacterId)?.Actions.Select(action => (action.Id, action.Name)).ToList()
        ?? new List<(string Id, string Name)>();

    /// <summary>設定選取劇情觸發區的演出時間軸；null＝沒有演出（只播對話）</summary>
    public void UpdateSelectedStoryTriggerCutscene(StoryCutscene? cutscene)
    {
        if (SelectedStoryTrigger is not { } trigger) return;
        PerformMutation(() => trigger.Cutscene = cutscene is { Steps.Count: > 0 } ? cutscene.Copy() : null);
        SelectionChanged?.Invoke(this, EventArgs.Empty);
    }

    public bool NpcHasWalkAnimation(SceneNpc npc) => _npcCatalog?.Find(npc.CharacterId)?.Walk is not null;

    public static string DescribeNpcWalkStart(SceneNpcWalkPath path) =>
        path.StartByCutscene ? "由劇情演出出發" :
        path.Start is null ? "出場就出發" : DescribeNpcPresence(new SceneNpc { Presence = path.Start }).Replace(" 起", " 起出發");

    /// <summary>側欄摘要：節點數、直線總長、停留總秒數</summary>
    public static string DescribeNpcWalk(SceneNpc npc)
    {
        if (npc.WalkPath is not { Points.Count: > 0 } path) return "沒有移動路線";
        var length = 0f;
        var from = new PointF(npc.X, npc.Y);
        foreach (var point in path.Points)
        {
            length += Distance(from, new PointF(point.X, point.Y));
            from = new PointF(point.X, point.Y);
        }
        var wait = path.Points.Sum(point => point.WaitSeconds);
        var pace = path.Speed is { } speed ? $"固定速度 {speed:0.#}"
            : Math.Abs(path.Stride - 1) < 0.001f ? $"步伐 ×{path.Pace:0.##}" : $"步伐 ×{path.Pace:0.##} 步距 ×{path.Stride:0.##}";
        var boosts = path.Points.Where(point => point.SpeedMultiplier is > 1.0001f).Select(point => point.SpeedMultiplier!.Value).ToList();
        var boost = boosts.Count == 0 ? "" : boosts.Count == 1 ? $" · 加速 ×{boosts[0]:0.0#}" : $" · 加速 ×{boosts.Min():0.0#}～×{boosts.Max():0.0#}";
        var run = path.Points.Any(point => point.Motion == "run") ? " · 含奔跑段" : "";
        return $"{path.Points.Count} 個節點 · 直線約 {length:0} px · 停留 {wait:0.#} 秒 · {pace}{boost}{run}";
    }

    /// <summary>第一個有問題的節點（不在 NavMesh 或在碰撞裡），沒有則 null</summary>
    public string? DescribeNpcPathProblems(SceneNpc npc)
    {
        if (npc.WalkPath is not { } path) return null;
        for (var index = 0; index < path.Points.Count; index++)
            if (DescribeNpcPathPointProblem(new PointF(path.Points[index].X, path.Points[index].Y)) is { } problem)
                return $"第 {index + 1} 個節點{problem}";
        return null;
    }

    private string? DescribeNpcPathPointProblem(PointF point)
    {
        if (_document.NavMesh.Count > 0 && !IsPointInsideNavMesh(point)) return "不在 NavMesh 可走範圍內";
        if (IsPointInsideCollision(point)) return "在碰撞範圍裡";
        return null;
    }

    private bool IsPointInsideCollision(PointF point) => _document.Collisions.Any(collision =>
        collision.Shape == "circle" && collision.Center is { } center
            ? Distance(point, new PointF(center.X, center.Y)) < collision.Radius
            : PointInPolygon(point, collision.Points));

    private bool SegmentCrossesCollision(PointF start, PointF end)
    {
        var steps = Math.Max(1, (int)MathF.Ceiling(Distance(start, end) / 8f));
        for (var step = 1; step < steps; step++)
        {
            var t = step / (float)steps;
            if (IsPointInsideCollision(new PointF(start.X + (end.X - start.X) * t, start.Y + (end.Y - start.Y) * t))) return true;
        }
        return false;
    }

    private int HitNpcPathPoint(PointF world)
    {
        if (SelectedNpc?.WalkPath is not { } path) return -1;
        for (var index = path.Points.Count - 1; index >= 0; index--)
            if (Distance(world, new PointF(path.Points[index].X, path.Points[index].Y)) <= 9f / _zoom) return index;
        return -1;
    }

    /// <summary>左鍵：鋪設模式新增節點；否則按到節點就開始拖曳</summary>
    private bool TryHandleNpcPathMouseDown(PointF rawWorld, PointF world)
    {
        if (SelectedNpc is null) { _npcPathAddMode = false; return false; }
        if (_npcPathAddMode)
        {
            if (IsInsideWorld(rawWorld)) AddSelectedNpcPathPoint(world);
            return true;
        }
        var index = HitNpcPathPoint(rawWorld);
        if (index < 0) return false;
        var point = SelectedNpc.WalkPath!.Points[index];
        _npcPathSelectedPoint = index;
        _npcPathDragOffset = new PointF(point.X - world.X, point.Y - world.Y);
        BeginMutation();
        _dragMode = DragMode.NpcPathPoint;
        Capture = true;
        SelectionChanged?.Invoke(this, EventArgs.Empty);
        StatusChanged?.Invoke(this, $"已選取第 {index + 1} 個節點；拖曳調整位置，右鍵設定停留秒數與停下面向，Delete 刪除。");
        RequestRender();
        return true;
    }

    private bool UpdateNpcPathDrag(PointF world)
    {
        if (SelectedNpc?.WalkPath is not { } path || NpcPathSelectedPoint < 0) return false;
        var point = path.Points[_npcPathSelectedPoint];
        var next = ClampToWorld(new PointF(world.X + _npcPathDragOffset.X, world.Y + _npcPathDragOffset.Y));
        if (Math.Abs(point.X - next.X) + Math.Abs(point.Y - next.Y) < 0.001f) return false;
        point.X = next.X; point.Y = next.Y;
        return true;
    }

    /// <summary>右鍵：鋪設模式結束；按到節點開節點選單</summary>
    private bool TryHandleNpcPathRightClick(Point screen, PointF rawWorld)
    {
        if (_npcPathAddMode) { EndNpcPathAdd(); return true; }
        var index = HitNpcPathPoint(rawWorld);
        if (index < 0) return false;
        _npcPathSelectedPoint = index;
        RequestRender();
        _npcPathPointMenu.Show(this, screen);
        return true;
    }

    /// <summary>Delete：刪除選取的節點（回傳 true 表示已處理）</summary>
    private bool TryDeleteSelectedNpcPathPoint()
    {
        if (NpcPathSelectedPoint < 0) return false;
        DeleteNpcPathPoint(_npcPathSelectedPoint);
        return true;
    }

    private void DrawNpcPath(Graphics graphics, SceneNpc npc)
    {
        var path = npc.WalkPath;
        var points = path?.Points ?? new List<SceneNpcWaypoint>();
        var from = new PointF(npc.X, npc.Y);
        using var solid = new Pen(Color.FromArgb(230, 255, 196, 64), 2.2f / _zoom) { EndCap = LineCap.ArrowAnchor };
        using var crossing = new Pen(Color.FromArgb(230, 255, 150, 60), 2.2f / _zoom) { DashStyle = DashStyle.Dash, EndCap = LineCap.ArrowAnchor };
        using var font = new Font("Microsoft JhengHei UI", 8.5f / _zoom, FontStyle.Bold);
        using var label = new SolidBrush(Color.FromArgb(225, 22, 26, 32));
        for (var index = 0; index < points.Count; index++)
        {
            var point = new PointF(points[index].X, points[index].Y);
            graphics.DrawLine(SegmentCrossesCollision(from, point) ? crossing : solid, from, point);
            from = point;
        }
        if (NpcPathAddMode && IsInsideWorld(_draftCursor))
        {
            using var ghost = new Pen(Color.FromArgb(150, 255, 230, 150), 1.6f / _zoom) { DashStyle = DashStyle.Dot };
            graphics.DrawLine(ghost, from, _draftCursor);
            var problem = DescribeNpcPathPointProblem(_draftCursor);
            var radius = 6f / _zoom;
            using var cursorPen = new Pen(problem is null ? Color.FromArgb(200, 255, 230, 150) : Color.FromArgb(220, 255, 80, 80), 1.6f / _zoom);
            graphics.DrawEllipse(cursorPen, _draftCursor.X - radius, _draftCursor.Y - radius, radius * 2, radius * 2);
        }
        for (var index = 0; index < points.Count; index++)
        {
            var waypoint = points[index];
            var point = new PointF(waypoint.X, waypoint.Y);
            var bad = DescribeNpcPathPointProblem(point) is not null;
            var selected = index == _npcPathSelectedPoint;
            var radius = (selected ? 9f : 7.5f) / _zoom;
            using var fill = new SolidBrush(bad ? Color.FromArgb(235, 225, 60, 60) : selected ? Color.FromArgb(240, 82, 229, 255) : Color.FromArgb(235, 255, 196, 64));
            using var outline = new Pen(Color.FromArgb(240, 20, 23, 27), 1.4f / _zoom);
            graphics.FillEllipse(fill, point.X - radius, point.Y - radius, radius * 2, radius * 2);
            graphics.DrawEllipse(outline, point.X - radius, point.Y - radius, radius * 2, radius * 2);
            var number = (index + 1).ToString();
            var size = graphics.MeasureString(number, font);
            graphics.DrawString(number, font, Brushes.Black, point.X - size.Width / 2, point.Y - size.Height / 2);
            if (waypoint.Facing is { } facing) DrawNpcPathFacing(graphics, point, facing, radius);
            var notes = new List<string>();
            if (waypoint.WaitSeconds > 0) notes.Add($"停 {waypoint.WaitSeconds:0.#}s");
            if (waypoint.Facing is not null) notes.Add($"朝 {waypoint.Facing}");
            if (waypoint.SpeedMultiplier is { } boost) notes.Add(boost <= 1.0001f ? "恢復 ×1" : $"加速 ×{boost:0.0#}");
            if (waypoint.Motion is { } motion) notes.Add($"改播{SceneNpcWaypoint.MotionName(motion)}");
            if (waypoint.FadeInStart) notes.Add("淡入開始");
            if (waypoint.FadeInEnd) notes.Add("淡入完畢");
            if (waypoint.FadeOutStart) notes.Add("淡出開始");
            if (waypoint.FadeOutEnd) notes.Add("淡出完畢·退場");
            if (notes.Count == 0) continue;
            var text = string.Join(" · ", notes);
            var textSize = graphics.MeasureString(text, font);
            graphics.FillRectangle(label, point.X + radius + 2 / _zoom, point.Y - textSize.Height / 2, textSize.Width + 4 / _zoom, textSize.Height);
            graphics.DrawString(text, font, Brushes.White, point.X + radius + 4 / _zoom, point.Y - textSize.Height / 2);
        }
    }

    private void DrawNpcPathFacing(Graphics graphics, PointF point, string facing, float radius)
    {
        var index = Array.IndexOf(SceneNpc.Directions, facing);
        if (index < 0) return;
        // N 朝上，順時針每 45°
        var angle = (index * 45 - 90) * MathF.PI / 180;
        var length = radius + 20f / _zoom;
        using var pen = new Pen(Color.FromArgb(245, 120, 230, 255), 3f / _zoom) { EndCap = LineCap.ArrowAnchor };
        graphics.DrawLine(pen, point.X + MathF.Cos(angle) * radius, point.Y + MathF.Sin(angle) * radius,
            point.X + MathF.Cos(angle) * length, point.Y + MathF.Sin(angle) * length);
    }

    private static float? PromptNumber(string title, string message, float value, float minimum, float maximum, int decimals, decimal increment = 0.5m)
    {
        using var form = new Form
        {
            Text = title, FormBorderStyle = FormBorderStyle.FixedDialog, StartPosition = FormStartPosition.CenterParent,
            MinimizeBox = false, MaximizeBox = false, ClientSize = new Size(300, 112),
            BackColor = Color.FromArgb(30, 34, 41), ForeColor = Color.FromArgb(226, 230, 234),
        };
        var text = new Label { Text = message, AutoSize = false, Bounds = new Rectangle(12, 12, 276, 22) };
        var input = new NumericUpDown
        {
            Minimum = (decimal)minimum, Maximum = (decimal)maximum, DecimalPlaces = decimals, Increment = increment,
            Value = (decimal)Math.Clamp(value, minimum, maximum), Bounds = new Rectangle(12, 38, 120, 28),
        };
        var ok = new Button { Text = "確定", DialogResult = DialogResult.OK, Bounds = new Rectangle(126, 74, 78, 28) };
        var cancel = new Button { Text = "取消", DialogResult = DialogResult.Cancel, Bounds = new Rectangle(210, 74, 78, 28) };
        form.Controls.AddRange(new Control[] { text, input, ok, cancel });
        form.AcceptButton = ok; form.CancelButton = cancel;
        return form.ShowDialog() == DialogResult.OK ? (float)input.Value : null;
    }

    private void DisposeNpcPathResources() => _npcPathPointMenu.Dispose();
}
