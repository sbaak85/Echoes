using System.Drawing;
using System.IO;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace Echoes.MapEditor;

/// <summary>
/// 3D 鋪設的整合測試：開真正的主視窗與 3D 頁面，用滑鼠事件操作，存檔後重新讀回。
/// 地圖先複製到 output/mapeditor-3d/verification，不會改到專案的場景檔。
/// </summary>
internal static class Scene3DSelfTest
{
    public static int Run(string projectRoot)
    {
        var folder = Path.Combine(projectRoot, "output", "mapeditor-3d", "verification");
        Directory.CreateDirectory(folder);
        var log = new List<string>();
        try
        {
            using var form = new MainForm
            {
                ShowInTaskbar = false, SuppressUnsavedPrompt = true,
                StartPosition = FormStartPosition.Manual, Location = new Point(-20000, -20000),
            };
            form.Show();
            Application.DoEvents();
            form.RunScene3DSelfTest(projectRoot, folder, log.Add);
            form.Close();
            log.Add("PASS");
            return 0;
        }
        catch (Exception exception)
        {
            log.Add("FAIL " + exception);
            return 1;
        }
        finally
        {
            File.WriteAllLines(Path.Combine(folder, "result.txt"), log);
        }
    }
}

public sealed partial class MainForm
{
    internal void RunScene3DSelfTest(string projectRoot, string folder, Action<string> log)
    {
        static void Require(bool condition, string message)
        {
            if (!condition) throw new InvalidOperationException(message);
        }
        static void Pump(Func<bool> done, int seconds, string what)
        {
            var limit = DateTime.UtcNow.AddSeconds(seconds);
            while (!done())
            {
                if (DateTime.UtcNow > limit) throw new TimeoutException(what);
                Application.DoEvents();
                Thread.Sleep(10);
            }
        }
        T Wait<T>(Task<T> task, string what)
        {
            Pump(() => task.IsCompleted, 30, what);
            return task.GetAwaiter().GetResult();
        }
        JsonNode? Script(string code) => JsonNode.Parse(Wait(_web3D!.CoreWebView2.ExecuteScriptAsync(code), code));
        void Click(double x, double y)
        {
            foreach (var type in new[] { "mouseMoved", "mousePressed", "mouseReleased" })
            {
                var data = JsonSerializer.Serialize(new { type, x, y, button = type == "mouseMoved" ? "none" : "left", clickCount = 1, pointerType = "mouse" });
                Wait(_web3D!.CoreWebView2.CallDevToolsProtocolMethodAsync("Input.dispatchMouseEvent", data), type);
            }
        }
        void ClickElement(string selector)
        {
            var at = Script($"(()=>{{const b=document.querySelector('{selector}').getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]}})()")!.AsArray();
            Click(at[0]!.GetValue<double>(), at[1]!.GetValue<double>());
        }

        var maps = Path.Combine(projectRoot, "public", "maps");
        foreach (var name in new[] { "map_test01.png", "map_test01.scene.json", "map_test01.scene3d.json" })
            File.Copy(Path.Combine(maps, name), Path.Combine(folder, name), overwrite: true);
        // 從空白的 3D 鋪設開始，測試不受專案目前鋪設內容影響
        File.WriteAllText(Path.Combine(folder, "map_test01.scene3d.json"), "{\"schemaVersion\":1,\"sceneId\":\"Scene_3\"}");
        var scenePath = Path.Combine(folder, "map_test01.scene.json");
        var path3D = Scene3DDocument.PathFor(scenePath);
        var original2D = File.ReadAllBytes(scenePath);
        LoadSceneFile(scenePath);
        SetMode3D(true);
        Require(_mode3D && _panel3D.Visible && !_split2D!.Visible, "沒有切換到 3D 畫面。");
        try { Pump(() => _web3DReady, 90, "3D 頁面沒有就緒：" + _panel3DMessage.Text); }
        catch (TimeoutException) when (_web3D?.CoreWebView2 is not null)
        {
            log("頁面狀態 " + Script("JSON.stringify([document.readyState,document.visibilityState,!!window.terrain,!!window.layout3d,!!window.capsuleWalk?.grid,location.href])"));
            throw;
        }
        Require(!HasUnsavedChanges, "只開啟 3D 就變成未儲存。");
        log("3D 頁面就緒");

        // 用滑鼠把貨櫃箱設成互動物件
        ClickElement("[data-act=view]");
        Pump(() => true, 1, "");
        ClickElement("[data-tool=object]");
        var cargo = Script("(()=>{const o=terrain.scene.getObjectByName('Cargo'),v=o.position.clone();v.y=.5;v.project(terrain.camera);return [(1+v.x)*innerWidth/2,(1-v.y)*innerHeight/2]})()")!.AsArray();
        Click(cargo[0]!.GetValue<double>(), cargo[1]!.GetValue<double>());
        JsonArray Items() => _scene3D!.Layout["interactables"]!.AsArray();
        Pump(() => _dirty3D && _scene3D!.Layout["interactables"] is JsonArray { Count: 1 }, 5, "主視窗沒有收到新的互動物件。");
        var added = Items()[^1]!;
        Require(added["objectId"]!.GetValue<string>() == "Cargo", "綁定的物件不對。");
        var placement = added["id"]!.GetValue<string>();
        log("滑鼠點選貨櫃箱 → " + placement);

        // 只改 3D 時存檔不得重寫 2D 場景
        Require(SaveDocument() && !HasUnsavedChanges, "3D 存檔失敗。");
        Require(File.ReadAllBytes(scenePath).SequenceEqual(original2D), "只改 3D 卻重寫了 2D 場景 JSON。");

        // 新增只在 3D 使用的劇情，並自動連結
        var story = (SceneInteractable)CreateStory("interactables", "貨櫃箱（3D 測試）");
        AddStory(story, placeIn2D: false, placement);
        Pump(() => Items().First(item => item!["id"]!.GetValue<string>() == placement)!["storyIds"]!.AsArray().Count == 1, 5, "新劇情沒有連結到物件。");
        Require(SaveDocument(), "存檔失敗。");
        var saved = Scene3DDocument.Load(path3D, "Scene_3");
        Require(((SceneInteractable)saved.Stories["interactables"][0]!).Id == story.Id && saved.Layout["interactables"]!.AsArray().Count == 1, "3D 專用劇情沒有存進檔案。");
        Require(File.ReadAllBytes(scenePath).SequenceEqual(original2D), "3D 專用劇情動到了 2D 場景 JSON。");
        log("3D 專用劇情 " + story.Id);

        // 改共用劇情：2D 那一份更新，3D 檔不複製
        var shared = StoryRecordForm.Clone(_canvas.Document.Interactables[0]);
        shared.Label = "營火（共用測試）";
        ApplyStory(shared, placeIn2D: false);
        PostStories();
        Require(_dirty && !_dirty3D && _canvas.CanUndo, "共用劇情沒有寫回 2D。");
        Pump(() => Script("layout3d.story.records.interactables[0].label")?.GetValue<string>() == shared.Label, 5, "3D 頁面沒有更新共用劇情名稱。");
        // 放到 2D：移到 2D 場景，兩邊共用
        ApplyStory(StoryRecordForm.Clone((SceneInteractable)_scene3D!.Stories["interactables"][0]!), placeIn2D: true);
        Require(_scene3D.Stories["interactables"].Count == 0 && _canvas.Document.Interactables.Any(item => item.Id == story.Id), "沒有移到 2D。");
        Require(SaveDocument(), "共用劇情存檔失敗。");
        Require(SceneJson.Load(scenePath).Interactables.Any(item => item.Id == story.Id), "2D 場景 JSON 沒有新劇情。");
        Require(!File.ReadAllText(path3D).Contains("\"stories\""), "3D 檔仍留著已移走的劇情。");
        log("共用劇情寫回 2D");

        // 場景串接的五種：各新增一筆 3D 專用紀錄，存檔讀回，再全部移到 2D
        foreach (var kind in StoryKinds.All.Skip(2))
        {
            var record = CreateStory(kind.Name, kind.Label + "測試");
            if (record is SceneConnection exit) { exit.TargetSceneId = "Scene_2"; exit.TargetEntryPointId = "entry-scene2-from-scene3"; }
            _scene3D.Stories[kind.Name].Add(record);
            ApplyStory(record, placeIn2D: false);
        }
        Require(SaveDocument(), "場景串接紀錄存檔失敗。");
        saved = Scene3DDocument.Load(path3D, "Scene_3");
        Require(StoryKinds.All.Skip(2).All(kind => saved.Stories[kind.Name].Count == 1), "場景串接紀錄沒有完整存回。");
        foreach (var kind in StoryKinds.All.Skip(2)) ApplyStory(_scene3D.Stories[kind.Name][0]!, placeIn2D: true);
        Require(SaveDocument(), "場景串接紀錄放到 2D 後無法存檔。");
        var flat = SceneJson.Load(scenePath);
        Require(StoryKinds.All.Skip(2).All(kind => kind.In(flat).Cast<object>().Any(record => StoryKinds.Id(record).Contains("-3d-"))), "場景串接紀錄沒有移到 2D。");
        PostStories();
        log("出入口、Entry Point、傳送點、物品點、引導線、NPC 可共用");

        // NPC 的路線只鋪在 3D 時，兩邊共用的出發方式仍要留在 2D 場景檔
        var person = StoryRecordForm.Clone(_canvas.Document.NpcList.First(npc => npc.Id.Contains("-3d-")));
        person.WalkPath = new SceneNpcWalkPath { StartByCutscene = true };
        person.AppearanceAction = "rummage";
        ApplyStory(person, placeIn2D: false);
        Require(SaveDocument(), "NPC 存檔失敗。");
        Require(SceneJson.Load(scenePath).NpcList.First(npc => npc.Id == person.Id) is { WalkPath: { StartByCutscene: true, Points.Count: 0 }, AppearanceAction: "rummage" },
            "NPC 的出發方式沒有保留。");
        PostStories();

        // 主選單的復原會轉到 3D 頁面
        Command3D("undo");
        Pump(() => Items().First(item => item!["id"]!.GetValue<string>() == placement)!["storyIds"]!.AsArray().Count == 0, 5, "復原沒有作用。");
        Thread.Sleep(80);
        Command3D("redo");
        Pump(() => Items().First(item => item!["id"]!.GetValue<string>() == placement)!["storyIds"]!.AsArray().Count == 1, 5, "重做沒有作用。");

        // 用滑鼠放 NPC、連結 2D 的迴聲、鋪兩個路線節點
        JsonArray Ground(double x, double z) => Script($"(()=>{{const v=terrain.camera.position.clone().set({x},0,{z}).project(terrain.camera);return [(1+v.x)*innerWidth/2,(1-v.y)*innerHeight/2]}})()")!.AsArray();
        void ClickGround(double x, double z) { var at = Ground(x, z); Click(at[0]!.GetValue<double>(), at[1]!.GetValue<double>()); }
        JsonNode? Person() => (_scene3D!.Layout["npcs"] as JsonArray)?.FirstOrDefault();
        ClickElement("[data-tool=npcs]");
        ClickGround(1.2, 3.2);
        Pump(() => Person() is not null, 5, "NPC 沒有放上去。");
        Script("(()=>{const s=document.querySelector('[data-story-add]');s.value='npc-echo-walktest-172810';s.dispatchEvent(new Event('change',{bubbles:true}))})()");
        Pump(() => Person()!["storyIds"]!.AsArray().Count == 1, 5, "NPC 沒有連結到 2D 的迴聲。");
        Require(Person()!["label"]!.GetValue<string>() == "迴聲（走位測試）", "NPC 沒有帶入名稱。");
        Script("document.querySelector('[data-act=npcPath]').click()");
        ClickGround(2.0, 4.2);
        ClickGround(3.0, 5.2);
        Pump(() => Person()!["path"]?["nodes"]!.AsArray().Count == 2, 5, "NPC 路線節點沒有加入。");
        Script("(()=>{const s=document.querySelector('[data-node-motion]');s.value='run';s.dispatchEvent(new Event('change',{bubbles:true}));layout3d.setTool('select')})()");
        Pump(() => Person()!["path"]!["nodes"]![1]!["motion"]?.GetValue<string>() == "run", 5, "節點動作沒有設定。");
        Require(SaveDocument(), "NPC 鋪設存檔失敗。");
        Require(Scene3DDocument.Load(path3D, "Scene_3").Layout["npcs"]!.AsArray()[0]!["path"]!["nodes"]!.AsArray().Count == 2, "NPC 路線沒有存進檔案。");
        Pump(() => Script("layout3d.npcs.at(layout3d.layout.npcs[0])?.body!=null")!.GetValue<bool>(), 20, "迴聲的 3D 模型沒有出現。");
        log("滑鼠放置 NPC、連結、鋪設路線");

        // 鏡頭點：滑鼠放置、從條件視窗收到條件、演出時間軸可選，存檔讀回
        JsonNode? Aim() => (_scene3D!.Layout["cameraPoints"] as JsonArray)?.FirstOrDefault();
        ClickElement("[data-tool=cameraPoints]");
        ClickGround(-1.5, 2.5);
        Pump(() => Aim() is not null, 5, "鏡頭點沒有放上去。");
        var aim = Aim()!["id"]!.GetValue<string>();
        PostCameraNeed(aim, new InteractionUseRequirement { Kind = "questStage", StageMode = "UnlockFromStage", QuestId = "QUEST_X", StageId = "STAGE_X" });
        Pump(() => Aim()!["need"]?["stageId"]?.GetValue<string>() == "STAGE_X", 5, "鏡頭點沒有收到條件。");
        Require(CameraPoints().Single().Id == aim, "時間軸的鏡頭點清單不正確。");
        using (var timeline = new CutsceneEditorForm(
            new StoryCutscene { Steps = { new CutsceneStep { Type = "cameraMove", Target = "point", Point3dId = aim } } },
            _canvas.Document.NpcList, _canvas.Document.TeleportPoints, _canvas.NpcActionChoices, CameraPoints()))
        {
            timeline.StartPosition = FormStartPosition.Manual;
            timeline.Location = new Point(-20000, -20000);
            timeline.Show(this);
            Application.DoEvents();
            using var picture = new Bitmap(timeline.Width, timeline.Height);
            timeline.DrawToBitmap(picture, new Rectangle(Point.Empty, timeline.Size));
            picture.Save(Path.Combine(folder, "form-timeline.png"));
            Require(timeline.Result!.Steps[0].Point3dId == aim, "時間軸沒有保留鏡頭點。");
            timeline.Hide();
        }
        var staged = StoryRecordForm.Clone(_canvas.Document.StoryTriggers[0]);
        staged.Cutscene = new StoryCutscene { Steps = { new CutsceneStep { Type = "cameraMove", Target = "point", Point3dId = aim } } };
        ApplyStory(staged, placeIn2D: false);
        Require(SaveDocument(), "鏡頭點存檔失敗。");
        Require(Scene3DDocument.Load(path3D, "Scene_3").Layout["cameraPoints"]!.AsArray()[0]!["need"]!["questId"]!.GetValue<string>() == "QUEST_X"
            && SceneJson.Load(scenePath).StoryTriggers.First(item => item.Id == staged.Id).Cutscene!.Steps[0].Point3dId == aim, "鏡頭點或時間軸沒有存進檔案。");
        PostStories();
        log("鏡頭點放置、條件、時間軸");

        void Capture(string file)
        {
            using var stream = File.Create(Path.Combine(folder, file));
            var task = _web3D!.CoreWebView2.CapturePreviewAsync(Microsoft.Web.WebView2.Core.CoreWebView2CapturePreviewImageFormat.Png, stream);
            Pump(() => task.IsCompleted, 20, "截圖");
            task.GetAwaiter().GetResult();
        }
        Capture("mode3d.png");
        foreach (var kind in StoryKinds.All)
        {
            using var window = CreateStoryForm(kind.In(_canvas.Document)[0]!, only3D: kind.Name == "itemPoints");
            window.StartPosition = FormStartPosition.Manual;
            window.Location = new Point(-20000, -20000);
            window.Show(this);
            Application.DoEvents();
            using var picture = new Bitmap(window.Width, window.Height);
            window.DrawToBitmap(picture, new Rectangle(Point.Empty, window.Size));
            picture.Save(Path.Combine(folder, $"form-{kind.Name}.png"));
            window.Hide();
        }
        using (var picture = new Bitmap(Width, Height))
        {
            DrawToBitmap(picture, new Rectangle(Point.Empty, Size));
            picture.Save(Path.Combine(folder, "window3d.png"));
        }

        // 切回 2D 再進 3D：內容保留；換到沒有 3D 的地圖會自動回到 2D
        SetMode3D(false);
        Require(_split2D!.Visible && _toolbar2DItems.All(item => item.Available), "沒有完整回到 2D 工具。");
        SetMode3D(true);
        Require(_web3DReady && Items().Count == 1, "重新進入 3D 後內容遺失。");
        // 專案的 2D 地圖都有 3D 了，用一份改了 sceneId 的複本代表沒有 3D 的地圖
        var flatOnly = Path.Combine(folder, "map_flat_only.scene.json");
        var flatScene = JsonNode.Parse(File.ReadAllText(scenePath))!;
        flatScene["sceneId"] = "Scene_FlatOnly";
        flatScene.AsObject().Remove("itemPoints");   // 物品點 ID 必須帶場景名稱
        File.WriteAllText(flatOnly, flatScene.ToJsonString());
        LoadSceneFile(flatOnly);
        Require(!_mode3D && !HasUnsavedChanges && _scene3D is null, "換到沒有 3D 的地圖時沒有切回 2D。");
        LoadSceneFile(scenePath);
        SetMode3D(true);
        Pump(() => _web3DReady, 90, "重新載入 3D 頁面逾時");
        Require(Script("layout3d.layout.interactables.length")!.GetValue<int>() == 1, "重新讀檔後互動物件不完整。");
        Require(Script("layout3d.layout.npcs[0].path.nodes.length")!.GetValue<int>() == 2, "重新讀檔後 NPC 路線不完整。");
        log("切換與重新載入正常");

        // 所有登記的 3D 場景都能在編輯器開啟；沒有 2D 地圖的不能切到 2D。只開啟、不存檔。
        foreach (var entry in Scene3DEntry.Load(projectRoot))
        {
            OpenScene3D(entry);
            Pump(() => _web3DReady, 120, entry.Id + " 沒有就緒：" + _panel3DMessage.Text);
            Require(_mode3D && !HasUnsavedChanges && _canvas.Document.SceneId == entry.Id, entry.Id + " 沒有正確開啟。");
            Require(Script("new URLSearchParams(location.search).get('scene')")!.GetValue<string>() == entry.Id
                && Script("layout3d.layout.sceneId")!.GetValue<string>() == entry.Id, entry.Id + " 載入了別的場景頁面。");
            var has2D = File.Exists(entry.ScenePath(projectRoot));
            Require(_only3DScene == !has2D, entry.Id + " 的 2D 地圖判斷錯誤。");
            if (!has2D)
            {
                SetMode3D(false);
                Require(_mode3D && _panel3D.Visible, entry.Id + " 沒有 2D 地圖卻離開了 3D。");
            }
            log($"{entry.Id} {entry.Name}：可開啟{(has2D ? "，共用 2D 內容" : "，只有 3D")}，獨立物件 {Script("layout3d.objectCount")}");
        }

        // 九宮格箭頭：01 → 04 → 07，再從 07 回到 04；08 是空格不能按
        void Go(string direction, string expected)
        {
            Pump(() => Script($"!!document.querySelector('#meGo [data-side={direction}]')")!.GetValue<bool>(), 5, "沒有箭頭 " + direction);
            ClickElement($"#meGo [data-side={direction}]");
            Pump(() => _canvas.Document.SceneId == expected && _web3DReady, 120, $"箭頭 {direction} 沒有切到 {expected}");
        }
        OpenScene3D(Scene3DEntry.Load(projectRoot).First(entry => entry.Id == "Scene_1"));
        Pump(() => _web3DReady, 120, "Scene_1 沒有就緒");
        Go("down", "Scene_4_Grove");
        Go("down", "Scene_7_Wreck");
        Pump(() => Script("document.querySelectorAll('#meGo button').length")!.GetValue<int>() == 2, 5, "07 的箭頭數量不對。");
        Require(Script("document.querySelector('#meGo [data-side=right]').disabled")!.GetValue<bool>(), "08 還沒有場景，箭頭卻能按。");
        Capture("arrows.png");
        Go("up", "Scene_4_Grove");
        Go("right", "Scene_5_Lagoon");
        Go("right", "Scene_6");
        Require(!_only3DScene && _mode3D, "切回有 2D 地圖的場景時狀態不對。");
        log("九宮格箭頭切換");

        // 沒有 2D 地圖的場景：新增出入口與落點，存到測試資料夾再讀回
        var alone = Path.Combine(folder, "Scene_7.scene.json");
        File.Delete(Scene3DDocument.PathFor(alone));
        OpenScene3D(Scene3DEntry.Load(projectRoot).First(entry => entry.Id == "Scene_7"));
        Pump(() => _web3DReady, 120, "Scene_7 沒有就緒");
        _scenePath = alone;
        AddStory(CreateStory("entryPoints", "測試落點"), placeIn2D: false, "");
        var way = (SceneConnection)CreateStory("connections", "測試出口");
        way.TargetSceneId = "Scene_3"; way.TargetEntryPointId = "entry-scene3-from-scene2";
        AddStory(way, placeIn2D: false, "");
        Require(SaveDocument() && !HasUnsavedChanges && !File.Exists(alone), "只有 3D 的場景存檔不正確。");
        var kept = Scene3DDocument.Load(Scene3DDocument.PathFor(alone), "Scene_7");
        Require(kept.Stories["entryPoints"].Count == 1 && kept.Stories["connections"].Count == 1, "只有 3D 的場景沒有存回內容。");
        Require(Scene3DEntry.Targets(projectRoot, true).ContainsKey("Sunken_Sanctum") && !Scene3DEntry.Targets(projectRoot, false).ContainsKey("Sunken_Sanctum"), "出入口目標清單不正確。");
        LoadSceneFile(Path.Combine(maps, "map_test02.scene.json"));
        Require(!_only3DScene && _mode2DButton.Enabled, "回到 2D 地圖後狀態沒有還原。");
        SetMode3D(false);
        log("只有 3D 的場景可單獨存檔");
    }
}
