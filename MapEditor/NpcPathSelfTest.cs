using Path = System.IO.Path;

namespace Echoes.MapEditor;

// NPC 移動路線的 MapEditor 自我測試（--npc-self-test 一併執行）
public sealed partial class EditorCanvas
{
    internal void RunNpcPathSelfTest(string output, List<string> checks)
    {
        void Check(bool condition, string message) => NpcSelfTest.Require(condition, message);
        Point Screen(PointF p) => new((int)Math.Round(RulerSize + _pan.X + p.X * _zoom), (int)Math.Round(RulerSize + _pan.Y + p.Y * _zoom));
        void Click(PointF world, MouseButtons button = MouseButtons.Left)
        {
            var point = Screen(world);
            OnMouseDown(new MouseEventArgs(button, 1, point.X, point.Y, 0));
            OnMouseUp(new MouseEventArgs(button, 1, point.X, point.Y, 0));
            Application.DoEvents();
        }
        void Key(Keys key) { OnKeyDown(new KeyEventArgs(key)); Application.DoEvents(); }

        var document = SceneDocument.CreateForImage("npc-path-test.png", 1000, 680);
        document.Grid.Snap = false;
        document.NavMesh.Add(new NavMeshRegion { Id = "walk", Label = "可走範圍",
            Points = new() { new(40, 200), new(960, 200), new(960, 640), new(40, 640) } });
        document.Collisions.Add(new CollisionShape { Id = "crate", Label = "箱子", Shape = "polygon",
            Points = new() { new(420, 360), new(520, 360), new(520, 460), new(420, 460) } });
        var background = new Bitmap(1000, 680);
        using (var g = Graphics.FromImage(background)) g.Clear(Color.FromArgb(37, 43, 52));
        SetScene(document, background); Application.DoEvents(); FitToView();
        var index = CreateNpc("echo", "E", new PointF(200, 420), LayerSelection.None);
        Check(index == 0 && SelectedNpc is { WalkPath: null }, "Echo NPC was not created.");
        Check(NpcHasWalkAnimation(SelectedNpc!) && !NpcHasWalkAnimation(new SceneNpc { CharacterId = "captain" }),
            "Walk animation detection is wrong.");

        // NPC 右鍵選單有「鋪設移動路線節點」；開始鋪設後左鍵依序新增節點（穿過箱子的那段畫虛線）
        Check(_npcContextMenu.Items.Contains(_npcPathEditItem), "NPC context menu lacks the walk-path item.");
        _npcPathEditItem.PerformClick();
        Check(NpcPathAddMode && Cursor == Cursors.Cross, "Walk-path add mode did not start.");
        Click(new PointF(700, 420));
        Click(new PointF(700, 560));
        Click(new PointF(470, 410));   // 在箱子裡：標紅
        // 螢幕座標取整數像素，換回世界座標會差不到 1
        static bool Near(float a, float b) => Math.Abs(a - b) < 1.5f;
        Check(SelectedNpc!.WalkPath is { Points.Count: 3 } && Near(SelectedNpc.WalkPath.Points[0].X, 700) &&
            Near(SelectedNpc.WalkPath.Points[1].Y, 560), $"Clicking in add mode did not append nodes. tool={_tool} add={_npcPathAddMode} " +
            $"selected={SelectedNpc?.Id} points={string.Join(";", SelectedNpc?.WalkPath?.Points.Select(p => $"{p.X},{p.Y}") ?? Array.Empty<string>())} zoom={_zoom} pan={_pan}");
        Check(SegmentCrossesCollision(new PointF(200, 420), new PointF(700, 420)) && !SegmentCrossesCollision(new PointF(700, 420), new PointF(700, 560)),
            "Collision crossing preview is wrong.");
        Check(DescribeNpcPathProblems(SelectedNpc) == "第 3 個節點在碰撞範圍裡", "Blocked node was not reported.");
        NpcSelfTest.Screenshot(this, Path.Combine(output, "npc-path-adding.png"));
        // 右鍵結束鋪設（不會開 NPC 選單）
        Click(new PointF(600, 300), MouseButtons.Right);
        Check(!NpcPathAddMode && SelectedNpc is not null, "Right click did not end add mode.");

        // 拖曳第 3 個節點離開箱子
        var from = Screen(new PointF(470, 410)); var to = Screen(new PointF(470, 300));
        OnMouseDown(new MouseEventArgs(MouseButtons.Left, 1, from.X, from.Y, 0));
        OnMouseMove(new MouseEventArgs(MouseButtons.Left, 0, to.X, to.Y, 0));
        OnMouseUp(new MouseEventArgs(MouseButtons.Left, 1, to.X, to.Y, 0));
        Application.DoEvents();
        var third = SelectedNpc!.WalkPath!.Points[2];
        Check(Math.Abs(third.X - 470) < 2 && Math.Abs(third.Y - 300) < 2 && NpcPathSelectedPoint == 2 && DescribeNpcPathProblems(SelectedNpc) is null,
            "Dragging a node failed.");

        // 停留秒數、停下面向、插入、Delete 刪除、Undo
        SetNpcPathPoint(1, wait: 2, facing: "NW");
        Check(SelectedNpc.WalkPath.Points[1] is { WaitSeconds: 2, Facing: "NW" }, "Wait/facing were not set.");
        _npcPathSelectedPoint = 1; RefreshNpcPathPointMenu();
        Check(_npcPathWaitMenu.Text.Contains("2 秒") && _npcPathFacingMenu.Text.Contains("NW"), "Node menu summary is stale.");
        InsertNpcPathPointAfter(0);
        Check(SelectedNpc.WalkPath.Points.Count == 4 && Near(SelectedNpc.WalkPath.Points[1].X, 700) && Near(SelectedNpc.WalkPath.Points[1].Y, 490),
            "Insert did not use the midpoint.");
        Key(Keys.Delete);
        Check(SelectedNpc.WalkPath.Points.Count == 3 && SelectedNpc.NpcPathFacing(1) == "NW", "Delete removed the wrong node.");
        Undo();
        // Undo／Redo 會清掉選取（編輯器既有行為），重新選回 NPC
        Check(!NpcPathAddMode && NpcPathSelectedPoint < 0, "Undo left stale path editing state.");
        SelectNpc(0);
        Check(SelectedNpc!.WalkPath!.Points.Count == 4, "Undo did not restore the deleted node.");
        Redo(); SelectNpc(0);

        // 步伐倍率、出發條件、存檔格式（舊格式 speed 改用倍率後拿掉）
        SelectedNpc!.WalkPath!.Speed = 110;
        SetSelectedNpcPathPace(9);
        Check(SelectedNpc.WalkPath.Pace == SceneNpcWalkPath.MaxPace && SelectedNpc.WalkPath.Speed is null, "Pace clamp or legacy speed removal failed.");
        SetSelectedNpcPathPace(1.5f, 9);
        Check(SelectedNpc.WalkPath.Stride == SceneNpcWalkPath.MaxStride, "Stride clamp failed.");
        SetSelectedNpcPathPace(1.5f, 1.25f);
        Check(SelectedNpc.WalkPath.Stride == 1.25f && DescribeNpcWalk(SelectedNpc).Contains("步距 ×1.25"), "Stride was not applied.");
        SetSelectedNpcPathStart(new InteractionUseRequirement { Kind = "questStage", QuestId = "Q", StageId = "Q_STAGE_02", StageMode = "UnlockFromStage" });
        Check(DescribeNpcWalkStart(SelectedNpc.WalkPath) == "從 Q S02 起出發", "Start summary is wrong: " + DescribeNpcWalkStart(SelectedNpc.WalkPath));
        var json = SceneJson.Serialize(_document);
        Check(json.Contains("\"walkPath\"", StringComparison.Ordinal) && json.Contains("\"pace\": 1.5", StringComparison.Ordinal) &&
            json.Contains("\"stride\": 1.25", StringComparison.Ordinal) &&
            json.Contains("\"facing\": \"NW\"", StringComparison.Ordinal) && json.Contains("\"start\"", StringComparison.Ordinal) &&
            !json.Contains("\"speed\"", StringComparison.Ordinal), "walkPath JSON is wrong.");
        var reloaded = SceneJson.Deserialize(json);
        SceneJson.Validate(reloaded);
        Check(SceneJson.Serialize(reloaded) == json, "walkPath does not roundtrip.");
        var invalid = SceneJson.Deserialize(json.Replace("\"pace\": 1.5", "\"pace\": -3").Replace("\"stride\": 1.25", "\"stride\": 0")
            .Replace("\"facing\": \"NW\"", "\"facing\": \"UP\""));
        SceneJson.Validate(invalid);
        Check(invalid.NpcList[0].WalkPath is { Pace: 1, Stride: 1 } walk &&walk.Points.All(point => point.Facing is null || point.Facing != "UP"),
            "Invalid pace/facing were not normalized.");
        // 從這裡開始加速：節點選單有加速子選單；倍率沿用到下一個設定、限制 1～2、可清除；存檔 roundtrip
        Check(_npcPathPointMenu.Items.Contains(_npcPathSpeedMenu) &&
              _npcPathSpeedMenu.DropDownItems.OfType<ToolStripMenuItem>().Count(item => item.Text.StartsWith("×")) == 10,
            "Node menu lacks the ×1.1–×2.0 speed items.");
        SetNpcPathPointSpeed(0, 1.3f);
        SetNpcPathPointSpeed(2, 9f);
        Check(SelectedNpc.WalkPath.Points[0].SpeedMultiplier == 1.3f && SelectedNpc.WalkPath.Points[2].SpeedMultiplier == SceneNpcWaypoint.MaxSpeedMultiplier,
            "Speed multiplier was not set/clamped.");
        Check(EffectiveNpcPathSpeed(SelectedNpc.WalkPath, -1) == 1f && EffectiveNpcPathSpeed(SelectedNpc.WalkPath, 1) == 1.3f &&
              EffectiveNpcPathSpeed(SelectedNpc.WalkPath, 2) == 2f, "Speed inheritance is wrong.");
        _npcPathSelectedPoint = 1; RefreshNpcPathPointMenu();
        Check(_npcPathSpeedMenu.Text.Contains("沿用前段 ×1.3"), "Speed menu summary is stale: " + _npcPathSpeedMenu.Text);
        Check(DescribeNpcWalk(SelectedNpc).Contains("加速 ×1.3～×2.0"), "Walk summary lacks boost: " + DescribeNpcWalk(SelectedNpc));
        var boostJson = SceneJson.Serialize(_document);
        Check(boostJson.Contains("\"speedMultiplier\": 1.3", StringComparison.Ordinal) &&
              boostJson.Contains("\"speedMultiplier\": 2", StringComparison.Ordinal), "speedMultiplier JSON is wrong.");
        var boostReloaded = SceneJson.Deserialize(boostJson.Replace("\"speedMultiplier\": 2", "\"speedMultiplier\": 0.4"));
        SceneJson.Validate(boostReloaded);
        Check(boostReloaded.NpcList[0].WalkPath!.Points[2].SpeedMultiplier == SceneNpcWaypoint.MinSpeedMultiplier, "speedMultiplier was not normalized.");
        // 從這裡開始改播動作：沿用到下一個設定、可清除；不認得的值正規化掉；存檔 roundtrip
        Check(_npcPathPointMenu.Items.Contains(_npcPathMotionMenu), "Node menu lacks the motion menu.");
        SetNpcPathPointMotion(1, "run");
        SetNpcPathPointMotion(2, "fly");
        Check(SelectedNpc.WalkPath.Points[1].Motion == "run" && SelectedNpc.WalkPath.Points[2].Motion is null, "Motion was not set/rejected.");
        Check(EffectiveNpcPathMotion(SelectedNpc.WalkPath, 0) == "walk" && EffectiveNpcPathMotion(SelectedNpc.WalkPath, 2) == "run",
            "Motion inheritance is wrong.");
        _npcPathSelectedPoint = 2; RefreshNpcPathPointMenu();
        Check(_npcPathMotionMenu.Text.Contains("沿用前段：奔跑"), "Motion menu summary is stale: " + _npcPathMotionMenu.Text);
        var motionJson = SceneJson.Serialize(_document);
        Check(motionJson.Contains("\"motion\": \"run\"", StringComparison.Ordinal), "motion JSON is wrong.");
        var motionReloaded = SceneJson.Deserialize(motionJson.Replace("\"motion\": \"run\"", "\"motion\": \"fly\""));
        SceneJson.Validate(motionReloaded);
        Check(motionReloaded.NpcList[0].WalkPath!.Points[1].Motion is null, "Unknown motion was not normalized.");
        Check(SelectedNpc.WalkPath.Points[1].Copy().Motion == "run", "Waypoint copy drops motion.");
        SetNpcPathPointMotion(1, null);
        Check(SelectedNpc.WalkPath.Points[1].Motion is null, "Motion was not cleared.");
        // 淡出退場：開始／完畢各只有一個，同一節點不能兼任；警告；存檔 roundtrip
        Check(_npcPathPointMenu.Items.Contains(_npcPathFadeStartItem) && _npcPathPointMenu.Items.Contains(_npcPathFadeEndItem),
            "Node menu lacks the FadeOut items.");
        ToggleNpcPathFade(0, start: true);
        Check(DescribeNpcPathFadeProblem(SelectedNpc.WalkPath)?.Contains("沒有「FadeOut 完畢」") == true, "Missing fade end was not warned.");
        ToggleNpcPathFade(1, start: false);
        Check(DescribeNpcPathFadeProblem(SelectedNpc.WalkPath)?.Contains("之後的 1 個節點不會走") == true, "Ignored nodes after fade end were not warned.");
        ToggleNpcPathFade(2, start: false);
        Check(!SelectedNpc.WalkPath.Points[1].FadeOutEnd && SelectedNpc.WalkPath.Points[2].FadeOutEnd &&
              DescribeNpcPathFadeProblem(SelectedNpc.WalkPath) is null, "Fade end did not move to the new node.");
        ToggleNpcPathFade(2, start: true);
        Check(SelectedNpc.WalkPath.Points[2] is { FadeOutStart: true, FadeOutEnd: false } && !SelectedNpc.WalkPath.Points[0].FadeOutStart,
            "A node became both fade start and end, or the old start stayed.");
        ToggleNpcPathFade(0, start: true); ToggleNpcPathFade(2, start: false);
        _npcPathSelectedPoint = 0; RefreshNpcPathPointMenu();
        Check(_npcPathFadeStartItem.Checked && !_npcPathFadeEndItem.Checked, "Fade menu check state is stale.");
        // 淡入：與淡出各自獨立（同一節點可同時是淡入完畢與淡出開始），同組開始／完畢不能同節點
        Check(_npcPathPointMenu.Items.Contains(_npcPathFadeInStartItem) && _npcPathPointMenu.Items.Contains(_npcPathFadeInEndItem),
            "Node menu lacks the FadeIn items.");
        ToggleNpcPathFade(1, start: true, fadeIn: true);
        Check(DescribeNpcPathFadeProblem(SelectedNpc.WalkPath)?.Contains("沒有「FadeIn 完畢」") == true, "Missing fade-in end was not warned.");
        ToggleNpcPathFade(1, start: false, fadeIn: true);
        Check(SelectedNpc.WalkPath.Points[1] is { FadeInStart: false, FadeInEnd: true }, "Fade-in start/end shared a node.");
        ToggleNpcPathFade(0, start: false, fadeIn: true);
        Check(SelectedNpc.WalkPath.Points[0] is { FadeInEnd: true, FadeOutStart: true } && !SelectedNpc.WalkPath.Points[1].FadeInEnd &&
              DescribeNpcPathFadeProblem(SelectedNpc.WalkPath) is null, "Fade-in end did not move or conflicted with fade-out start.");
        _npcPathSelectedPoint = 0; RefreshNpcPathPointMenu();
        Check(_npcPathFadeInEndItem.Checked && !_npcPathFadeInStartItem.Checked, "Fade-in menu check state is stale.");
        var fadeJson = SceneJson.Serialize(_document);
        Check(fadeJson.Contains("\"fadeInEnd\": true", StringComparison.Ordinal) && !fadeJson.Contains("\"fadeInStart\"", StringComparison.Ordinal),
            "Fade-in JSON is wrong.");
        Check(fadeJson.Contains("\"fadeOutStart\": true", StringComparison.Ordinal) && fadeJson.Contains("\"fadeOutEnd\": true", StringComparison.Ordinal) &&
              !fadeJson.Contains("\"fadeOutStart\": false", StringComparison.Ordinal), "Fade JSON is wrong.");
        var fadeReloaded = SceneJson.Deserialize(fadeJson);
        SceneJson.Validate(fadeReloaded);
        Check(SceneJson.Serialize(fadeReloaded) == fadeJson, "Fade flags do not roundtrip.");
        NpcSelfTest.Screenshot(this, Path.Combine(output, "npc-path-edited.png"));
        ToggleNpcPathFade(0, start: true); ToggleNpcPathFade(2, start: false); ToggleNpcPathFade(0, start: false, fadeIn: true);
        Check(SelectedNpc.WalkPath.Points.All(point => !point.FadeOutStart && !point.FadeOutEnd && !point.FadeInStart && !point.FadeInEnd),
            "Fade flags were not cleared.");
        SetNpcPathPointSpeed(2, null);
        Check(SelectedNpc.WalkPath.Points[2].SpeedMultiplier is null && !SceneJson.Serialize(_document).Contains("\"speedMultiplier\": 2", StringComparison.Ordinal),
            "Clearing the speed multiplier failed.");

        // 選別的東西會結束鋪設；清除路線可 Undo
        BeginNpcPathAdd();
        SelectLayer(LayerSelection.None);
        Check(!NpcPathAddMode && !_npcPathAddMode, "Changing selection did not end add mode.");
        SelectNpc(0);
        ClearSelectedNpcPath();
        Check(SelectedNpc!.WalkPath is null, "Clear path failed.");
        Undo(); SelectNpc(0);
        Check(SelectedNpc!.WalkPath is { Points.Count: 3 }, "Undo did not restore the path.");

        // 由劇情演出出發、出場動作循環、劇情觸發區的演出時間軸（編輯視窗新增步驟 → JSON 來回）
        SetSelectedNpcPathStartByCutscene(true);
        Check(SelectedNpc!.WalkPath!.StartByCutscene && DescribeNpcWalkStart(SelectedNpc.WalkPath) == "由劇情演出出發",
            "Start-by-cutscene was not set.");
        var cutsceneNpc = SelectedNpc;
        cutsceneNpc.AppearanceAction = "rummage";
        cutsceneNpc.AppearanceActionLoop = true;
        _document.StoryTriggers.Add(new StoryTriggerZone
        {
            Id = "cutscene-trigger", InteractionLimitMode = "once", Points = new() { new(100, 300), new(200, 300), new(150, 380) },
        });
        SelectLayer(new LayerSelection(SceneLayerKind.StoryTrigger, _document.StoryTriggers.Count - 1));
        using (var cutsceneForm = new CutsceneEditorForm(null, _document.NpcList, _document.TeleportPoints, NpcActionChoices))
        {
            cutsceneForm.CreateControl();
            cutsceneForm.AddStep("cameraMove");
            cutsceneForm.AddStep("npcAction");
            cutsceneForm.AddStep("npcWalk");
            cutsceneForm.AddStep("cameraReturn");
            var built = cutsceneForm.Result;
            Check(built is { Steps.Count: 4 } && built.Steps[0].Target == "npc" && built.Steps[0].NpcId == cutsceneNpc.Id &&
                  built.Steps[1].ActionId == NpcActionChoices(cutsceneNpc).FirstOrDefault().Id && built.Steps[2].Wait,
                $"Cutscene editor did not build the expected steps: {string.Join(" | ", built?.Steps.Select(step => step.Describe()) ?? Array.Empty<string>())}");
            UpdateSelectedStoryTriggerCutscene(built);
        }
        var cutsceneJson = SceneJson.Serialize(_document);
        Check(cutsceneJson.Contains("\"startByCutscene\": true", StringComparison.Ordinal) &&
              cutsceneJson.Contains("\"appearanceActionLoop\": true", StringComparison.Ordinal) &&
              cutsceneJson.Contains("\"type\": \"npcWalk\"", StringComparison.Ordinal) &&
              cutsceneJson.Contains("\"lockInput\": true", StringComparison.Ordinal) &&
              !cutsceneJson.Contains("\"interrupt\": false", StringComparison.Ordinal), "Cutscene JSON is wrong.");
        var cutsceneReloaded = SceneJson.Deserialize(cutsceneJson);
        SceneJson.Validate(cutsceneReloaded);
        Check(SceneJson.Serialize(cutsceneReloaded) == cutsceneJson, "Cutscene JSON does not roundtrip.");
        UpdateSelectedStoryTriggerCutscene(new StoryCutscene());
        Check(SelectedStoryTrigger?.Cutscene is null, "An empty cutscene was not removed.");
        _document.StoryTriggers.RemoveAt(_document.StoryTriggers.Count - 1);
        SelectNpc(0);
        SetSelectedNpcPathStartByCutscene(false);
        SelectedNpc!.AppearanceAction = null;
        SelectedNpc.AppearanceActionLoop = false;
        checks.Add("PASS: NPC walk path — add mode by click, collision/NavMesh warnings, node drag, wait/facing menu, insert/delete/undo, per-node speed multiplier, per-node walk/run motion, fade-in/fade-out nodes, pace clamp, start condition, start-by-cutscene, appearance loop, story-trigger cutscene editor, JSON roundtrip and normalization.");
    }
}

internal static class SceneNpcTestExtensions
{
    public static string? NpcPathFacing(this SceneNpc npc, int index) => npc.WalkPath?.Points[index].Facing;
}
