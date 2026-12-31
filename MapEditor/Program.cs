using System.Runtime.InteropServices;
using System.Text;
using System.IO;
using Echoes.AudioEventTools;

namespace Echoes.MapEditor;

internal static class Program
{
    [DllImport("kernel32.dll")]
    private static extern bool AttachConsole(uint processId);

    private const uint AttachParentProcess = 0xFFFFFFFF;
    private static int _errorDialogVisible;

    /// <summary>互動物的對話腳本編輯器：每一頁都能設定鏡頭遠近；順便輸出畫面供人檢查。</summary>
    private static void RunCameraZoomSmokeTest(string? projectRoot)
    {
        static DialogueScript Script(params DialogueLine[] lines) => new() { Lines = lines.ToList() };
        static DialogueLine Line(string text, int? zoom = null) => new() { Speaker = "Sbaak", Text = text, CameraZoomPercent = zoom };
        var success = Script(Line("蓋板有點凹掉了耶……那可能要用力扳這裡……"), Line("啊啊……大力……出……奇蹟～！（鏘！）"), Line("（把面板掰斷了……）"));
        success.Choice = new DialogueChoice
        {
            Options = new List<DialogueChoiceOption>
            {
                new() { Id = "a", Label = "用力扳開", ReplyLines = new() { Line("開了。"), Line("第二句。", 25) } },
                new() { Id = "b", Label = "先不要", ReplyLines = new() { Line("晚點再來。", 35) }, Action = DialogueChoiceOption.CancelAction },
            },
        };
        for (var pass = 0; pass < 2; pass++)
        {
            using var editor = new DialogueEditorForm(success.Clone(), Script(Line("目前無法使用。")), Script(Line("太累了。")),
                Script(Line("完成了。")), false, "interaction-test")
            {
                ShowInTaskbar = false,
                StartPosition = FormStartPosition.Manual,
                Location = new Point(-20000, -20000),
            };
            editor.Show();
            System.Windows.Forms.Application.DoEvents();
            if (pass == 0) editor.RunCameraZoomUiSelfTest();
            else editor.RunInteractionCameraZoomUiSelfTest();
            if (projectRoot is not null)
            {
                using var bitmap = new Bitmap(editor.Width, editor.Height);
                editor.DrawToBitmap(bitmap, new Rectangle(Point.Empty, bitmap.Size));
                Directory.CreateDirectory(Path.Combine(projectRoot, "output"));
                bitmap.Save(Path.Combine(projectRoot, "output", $"dialogue-camera-zoom-{pass}.png"), System.Drawing.Imaging.ImageFormat.Png);
            }
            editor.Close();
        }
    }

    [STAThread]
    private static int Main(string[] args)
    {
        if (args.Length > 0 && args[0] == "--npc-self-test")
        {
            ConfigureWindowsForms();
            return NpcSelfTest.Run(args.Skip(1).FirstOrDefault() ?? ProjectPaths.FindProjectRoot(AppContext.BaseDirectory)!);
        }
        if (args.Length > 0 && args[0] == "--scene3d-self-test")
        {
            ConfigureWindowsForms();
            return Scene3DSelfTest.Run(args.Skip(1).FirstOrDefault() ?? ProjectPaths.FindProjectRoot(AppContext.BaseDirectory)!);
        }
        if (args.Length > 0 && args[0] == "--foreground-self-test")
        {
            ConfigureWindowsForms();
            var root = args.Skip(1).FirstOrDefault() ?? ProjectPaths.FindProjectRoot(AppContext.BaseDirectory)!;
            try
            {
                using var form = new MainForm { ShowInTaskbar = false, SuppressUnsavedPrompt = true,
                    StartPosition = FormStartPosition.Manual, Location = new Point(-20000, -20000) };
                form.Show(); Application.DoEvents(); form.RunForegroundSelfTest(root); form.Close(); return 0;
            }
            catch (Exception exception)
            {
                var folder = Path.Combine(root, "output", "mapeditor-foreground", "verification");
                Directory.CreateDirectory(folder); File.WriteAllText(Path.Combine(folder, "failure.txt"), exception.ToString()); return 1;
            }
        }
        if (args.Length > 0 && args[0].Equals("--self-test", StringComparison.OrdinalIgnoreCase))
        {
            try
            {
                AttachConsole(AttachParentProcess);
                Console.OutputEncoding = Encoding.UTF8;
                Console.SetOut(new StreamWriter(Console.OpenStandardOutput(), new UTF8Encoding(false)) { AutoFlush = true });
            }
            catch (IOException)
            {
                // A GUI executable can still run the validation when its parent
                // process does not expose a console handle.
            }

            try
            {
                return EditorSelfTest.Run(args.Skip(1).FirstOrDefault());
            }
            catch (Exception exception)
            {
                Console.Error.WriteLine(exception);
                return 1;
            }
        }

        ConfigureExceptionHandling();
        ConfigureWindowsForms();

        if (args.Length > 0 && args[0].Equals("--drag-stress-test", StringComparison.OrdinalIgnoreCase))
        {
            try
            {
                return EditorDragStressTest.Run(args.Skip(1).FirstOrDefault());
            }
            catch (Exception exception)
            {
                EditorDiagnostics.Log("Drag stress test failure", exception);
                return 1;
            }
        }

        if (args.Length > 0 && args[0].Equals("--ui-smoke-test", StringComparison.OrdinalIgnoreCase))
        {
            Exception? smokeTestFailure = null;
            using var form = new MainForm
            {
                ShowInTaskbar = false,
                WindowState = FormWindowState.Minimized,
                Opacity = 0,
                SuppressUnsavedPrompt = true,
            };
            var projectRoot = ProjectPaths.FindProjectRoot(AppContext.BaseDirectory);
            using var audioEditor = projectRoot is null
                ? null
                : new AudioEventEditorForm(projectRoot)
                {
                    ShowInTaskbar = false,
                    WindowState = FormWindowState.Minimized,
                    Opacity = 0,
                };
            using var requirementsEditor = new SurvivalEffectEditorForm(
                "gather",
                new SurvivalRequirements
                {
                    Stamina = new SurvivalRequirementRule
                    {
                        Comparison = "atLeast",
                        Value = 20,
                    },
                },
                new SurvivalEffects { Stamina = -4, Hunger = -2, Thirst = -2 },
                3,
                null,
                new[]
                {
                    new InteractionUseRequirement
                    {
                        Kind = "item",
                        ItemId = "R0011",
                        Quantity = 3,
                    },
                    new InteractionUseRequirement { Kind = "chapter", Chapter = 4 },
                    new InteractionUseRequirement { Kind = "campPower", MinimumPower = 8 },
                },
                new[]
                {
                    new InteractionItemReward
                    {
                        ItemId = "R0005",
                        Quantity = 2,
                        Delivery = "inventory",
                    },
                    new InteractionItemReward
                    {
                        ItemId = "R0004",
                        Quantity = 2,
                        Delivery = "world",
                    },
                },
                QuestCatalog.Load(projectRoot),
                showCompletionTeleportOption: true,
                completionIllustration: new InteractionIllustration
                {
                    Enabled = true,
                    ImagePath = "/ui/interaction-illustrations/訊號探測儀_B.png",
                    WithDialogue = true,
                })
            {
                ShowInTaskbar = false,
                WindowState = FormWindowState.Minimized,
                Opacity = 0,
            };
            using var itemPointSpawnRequirementEditor =
                new ItemPointSpawnRequirementEditorForm(
                    new[]
                    {
                        new QuestCatalogEntry(
                            "QUEST_UI_TEST",
                            "UI 測試任務",
                            new[]
                            {
                                new QuestStageCatalogEntry(
                                    "QUEST_UI_TEST_STAGE_01",
                                    "第一階段"),
                            }),
                    },
                    new ItemPointSpawnRequirement
                    {
                        QuestId = "QUEST_UI_TEST",
                        StageId = "QUEST_UI_TEST_STAGE_01",
                        StageMode = "CurrentStageOnly",
                    })
                {
                    ShowInTaskbar = false,
                    WindowState = FormWindowState.Minimized,
                    Opacity = 0,
                };
            using var questObjectiveRequirementEditor =
                new QuestStageRequirementEditorForm(
                    new[]
                    {
                        new QuestCatalogEntry(
                            "QUEST_UI_TEST",
                            "UI 測試任務",
                            new[]
                            {
                                new QuestStageCatalogEntry(
                                    "QUEST_UI_TEST_STAGE_01",
                                    "第一階段"),
                                new QuestStageCatalogEntry("QUEST_UI_TEST_STAGE_02", "移除階段"),
                            }),
                    },
                    new[]
                    {
                        new QuestObjectiveCatalogEntry(
                            "QUEST_UI_TEST_OBJ_02",
                            "第二目標",
                            "QUEST_UI_TEST",
                            "QUEST_UI_TEST_STAGE_01"),
                    },
                    new InteractionUseRequirement
                    {
                        Kind = "questStage",
                        QuestId = "QUEST_UI_TEST",
                        StageId = "QUEST_UI_TEST_STAGE_01",
                        StageMode = "UnlockUntilCondition",
                        ObjectiveId = "QUEST_UI_TEST_OBJ_02",
                        ObjectiveState = "completed",
                    })
                {
                    ShowInTaskbar = false,
                    WindowState = FormWindowState.Minimized,
                    Opacity = 0,
                };
            using var dialogueEditor = new DialogueEditorForm(
                new DialogueScript
                {
                    Speakers = new List<string> { "Sbaak", "Echo" },
                    Lines = new List<DialogueLine>
                    {
                        new()
                        {
                            Speaker = "Sbaak",
                            Text = "今天似乎會有不同的事發生。",
                            RandomGroupId = "random-group-1",
                            Weight = 1,
                        },
                        new()
                        {
                            Speaker = "Echo",
                            Text = "也許只是你的錯覺。",
                            RandomGroupId = "random-group-1",
                            Weight = 3,
                        },
                    },
                },
                DialogueScript.CreateFailureDefault(),
                null,
                new DialogueScript
                {
                    Lines = new List<DialogueLine>
                    {
                        new() { Speaker = "Sbaak", Text = "互動已完成。" },
                    },
                })
            {
                ShowInTaskbar = false,
                WindowState = FormWindowState.Minimized,
                Opacity = 0,
            };
            using var timer = new System.Windows.Forms.Timer { Interval = 1800 };
            timer.Tick += (_, _) =>
            {
                timer.Stop();
                audioEditor?.Close();
                form.Close();
                System.Windows.Forms.Application.ExitThread();
            };
            form.Shown += (_, _) =>
            {
                try
                {
                    form.RunLayerRenameUiSelfTest();
                    form.RunMapPageNavigationUiSelfTest();
                    // Exercise polygon context menus even while map artwork and its
                    // metadata are being edited independently of each other.
                    if (projectRoot is not null)
                    {
                        using var contextCanvas = new EditorCanvas();
                        contextCanvas.RunNodeEditingSelfTest(SceneJson.Load(
                            Path.Combine(projectRoot, "public", "maps", "map_test01.scene.json")));
                    }
                    requirementsEditor.Show();
                    if (requirementsEditor.CompletionIllustration is not
                        { Enabled: true, WithDialogue: true, ImagePath: "/ui/interaction-illustrations/訊號探測儀_B.png" })
                        throw new InvalidDataException("互動插圖設定未正確載入完成效果編輯器。");
                    System.Windows.Forms.Application.DoEvents();
                    requirementsEditor.Close();
                    itemPointSpawnRequirementEditor.Show();
                    System.Windows.Forms.Application.DoEvents();
                    itemPointSpawnRequirementEditor.Close();
                    questObjectiveRequirementEditor.Show();
                    System.Windows.Forms.Application.DoEvents();
                    var objectiveCombo = questObjectiveRequirementEditor.Controls
                        .Find("enableObjective", true)
                        .OfType<ComboBox>()
                        .Single();
                    var objectiveStateCombo = questObjectiveRequirementEditor.Controls
                        .Find("enableObjectiveState", true)
                        .OfType<ComboBox>()
                        .Single();
                    var disableQuestCombo = questObjectiveRequirementEditor.Controls
                        .Find("disableQuest", true)
                        .OfType<ComboBox>()
                        .Single();
                    if (objectiveCombo.SelectedItem is not QuestObjectiveCatalogEntry
                            { Id: "QUEST_UI_TEST_OBJ_02" } ||
                        !objectiveStateCombo.Enabled ||
                        !objectiveStateCombo.Text.Contains("完成", StringComparison.Ordinal) ||
                        !disableQuestCombo.Enabled ||
                        !disableQuestCombo.Text.Contains("尚未指定", StringComparison.Ordinal))
                    {
                        throw new InvalidDataException(
                            "任務階段啟用條件未正確載入 OBJ，或不能保留待設定的關閉條件。");
                    }
                    var removeQuestCombo = questObjectiveRequirementEditor.Controls
                        .Find("removeQuest", true).OfType<ComboBox>().Single();
                    var removeStageCombo = questObjectiveRequirementEditor.Controls
                        .Find("removeStage", true).OfType<ComboBox>().Single();
                    if (!removeQuestCombo.Enabled || removeQuestCombo.SelectedIndex != 0)
                        throw new InvalidDataException("獨立移除條件應可設定且預設空白。");
                    disableQuestCombo.SelectedIndex = 1;
                    var disableStageCombo = questObjectiveRequirementEditor.Controls
                        .Find("disableStage", true).OfType<ComboBox>().Single();
                    disableStageCombo.SelectedIndex = 1;
                    removeQuestCombo.SelectedIndex = 1;
                    removeStageCombo.SelectedIndex = 2;
                    var modeCombo = questObjectiveRequirementEditor.Controls
                        .Find("stageMode", true).OfType<ComboBox>().Single();
                    modeCombo.SelectedIndex = 0;
                    if (!removeQuestCombo.Enabled || !removeStageCombo.Enabled)
                        throw new InvalidDataException("移除條件不可受啟用模式限制。");
                    modeCombo.SelectedIndex = 2;
                    questObjectiveRequirementEditor.Location = new Point(-20000, -20000);
                    questObjectiveRequirementEditor.WindowState = FormWindowState.Normal;
                    System.Windows.Forms.Application.DoEvents();
                    if (projectRoot is not null)
                    {
                        var previewPath = Path.Combine(projectRoot, "output", "interaction-retirement-editor.png");
                        Directory.CreateDirectory(Path.GetDirectoryName(previewPath)!);
                        using var bitmap = new Bitmap(questObjectiveRequirementEditor.Width, questObjectiveRequirementEditor.Height);
                        questObjectiveRequirementEditor.DrawToBitmap(bitmap, new Rectangle(Point.Empty, bitmap.Size));
                        bitmap.Save(previewPath, System.Drawing.Imaging.ImageFormat.Png);
                    }
                    ((Button)questObjectiveRequirementEditor.AcceptButton!).PerformClick();
                    if (questObjectiveRequirementEditor.Requirement.RemoveQuestId != "QUEST_UI_TEST" ||
                        questObjectiveRequirementEditor.Requirement.RemoveStageId != "QUEST_UI_TEST_STAGE_02" ||
                        questObjectiveRequirementEditor.Requirement.DisableQuestId != "QUEST_UI_TEST" ||
                        questObjectiveRequirementEditor.Requirement.DisableStageId != "QUEST_UI_TEST_STAGE_01")
                        throw new InvalidDataException("移除與關閉條件未獨立保存。");
                    questObjectiveRequirementEditor.Close();
                    dialogueEditor.Show();
                    System.Windows.Forms.Application.DoEvents();
                    dialogueEditor.RunCellEditingUiSelfTest();
                    dialogueEditor.Close();
                    RunCameraZoomSmokeTest(projectRoot);
                    audioEditor?.Show();
                    timer.Start();
                }
                catch (Exception exception)
                {
                    smokeTestFailure = exception;
                    timer.Stop();
                    audioEditor?.Close();
                    form.Close();
                    System.Windows.Forms.Application.ExitThread();
                }
            };
            System.Windows.Forms.Application.Run(form);
            if (smokeTestFailure is null) return 0;
            EditorDiagnostics.Log("UI smoke test failure", smokeTestFailure);
            return 1;
        }

        System.Windows.Forms.Application.Run(new MainForm());
        return 0;
    }

    private static void ConfigureWindowsForms()
    {
        System.Windows.Forms.Application.SetHighDpiMode(HighDpiMode.PerMonitorV2);
        System.Windows.Forms.Application.EnableVisualStyles();
        System.Windows.Forms.Application.SetCompatibleTextRenderingDefault(false);
    }

    private static void ConfigureExceptionHandling()
    {
        System.Windows.Forms.Application.SetUnhandledExceptionMode(
            UnhandledExceptionMode.CatchException);
        System.Windows.Forms.Application.ThreadException += (_, eventArgs) =>
        {
            EditorDiagnostics.Log("Unhandled Windows Forms exception", eventArgs.Exception);
            RecoverEditorCanvases();

            if (Interlocked.Exchange(ref _errorDialogVisible, 1) != 0) return;
            try
            {
                MessageBox.Show(
                    "編輯器已攔截一個錯誤並取消這次拖曳，場景仍可繼續編輯。\r\n\r\n" +
                    "若問題再次發生，請把 MapEditor\\runtime\\MapEditor.log 交給 Codex 檢查。",
                    "MapEditor 已恢復",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Warning);
            }
            finally
            {
                Interlocked.Exchange(ref _errorDialogVisible, 0);
            }
        };

        AppDomain.CurrentDomain.UnhandledException += (_, eventArgs) =>
        {
            if (eventArgs.ExceptionObject is Exception exception)
            {
                EditorDiagnostics.Log("Unhandled application exception", exception);
            }
        };
    }

    private static void RecoverEditorCanvases()
    {
        foreach (Form form in System.Windows.Forms.Application.OpenForms)
        {
            RecoverEditorCanvases(form);
        }
    }

    private static void RecoverEditorCanvases(Control parent)
    {
        foreach (Control control in parent.Controls)
        {
            if (control is EditorCanvas canvas)
            {
                canvas.RecoverAfterException();
            }

            if (control.HasChildren) RecoverEditorCanvases(control);
        }
    }
}

internal static class EditorDragStressTest
{
    public static int Run(string? projectRoot)
    {
        projectRoot ??= ProjectPaths.FindProjectRoot(AppContext.BaseDirectory)
            ?? throw new InvalidOperationException("找不到 Echoes 專案資料夾。");

        var scenePath = Path.Combine(projectRoot, "public", "maps", "map_test01.scene.json");
        var imagePath = Path.Combine(projectRoot, "Assets", "map", "map_test01.png");
        var scene = SceneJson.Load(scenePath);
        var image = ImageLoader.Load(imagePath);

        using var form = new Form
        {
            ShowInTaskbar = false,
            StartPosition = FormStartPosition.Manual,
            Location = new Point(-32000, -32000),
            ClientSize = new Size(1200, 760),
            Opacity = 0,
        };
        var canvas = new EditorCanvas { Dock = DockStyle.Fill };
        form.Controls.Add(canvas);
        form.Show();
        System.Windows.Forms.Application.DoEvents();

        canvas.SetScene(scene, image);
        System.Windows.Forms.Application.DoEvents();
        canvas.FitToView();
        canvas.RunNodeDragStressTest(25000);
        form.Close();
        return 0;
    }
}

internal static class EditorSelfTest
{
    public static int Run(string? projectRoot)
    {
        projectRoot ??= ProjectPaths.FindProjectRoot(AppContext.BaseDirectory)
            ?? throw new InvalidOperationException("找不到 Echoes 專案根目錄。");

        var scenePath = Path.Combine(projectRoot, "public", "maps", "map_test01.scene.json");
        var imagePath = Path.Combine(projectRoot, "Assets", "map", "map_test01.png");
        var scene = SceneJson.Load(scenePath);
        SceneJson.Validate(scene);
        if (
            ItemCatalog.All.Count != 70 ||
            ItemCatalog.Find("emergency-circuit-component")?.Id != "Q0005" ||
            ItemCatalog.Find("Q0005")?.Name != "迴路模組" ||
            ItemCatalog.Find("uc-cargo-clamp")?.Id != "T0015" ||
            ItemCatalog.Find("T0015")?.Name != "UC型扣具" ||
            ItemCatalog.Find("faint-torch")?.Id != "T0014" ||
            ItemCatalog.Find("T0014")?.Name != "微弱的火把" ||
            ItemCatalog.Find("empty-test-tube")?.Id != "R0036" ||
            ItemCatalog.Find("R0036")?.Name != "空試管瓶" ||
            ItemCatalog.Find("crystal-shard")?.Id != "R0001" ||
            ItemCatalog.Find("R0012")?.Name != "外星果實" ||
            ItemCatalog.Find("R0015")?.Name != "校正元件" ||
            ItemCatalog.Find("mental-focus-stimulant")?.Id != "R0016" ||
            ItemCatalog.Find("R0016")?.Name != "精神專注劑" ||
            ItemCatalog.Find("invigorating-supply-drink")?.Id != "R0017" ||
            ItemCatalog.Find("R0017")?.Name != "提神補給飲料" ||
            ItemCatalog.Find("adhesive-rubber")?.Id != "R0018" ||
            ItemCatalog.Find("R0018")?.Name != "黏性橡膠" ||
            ItemCatalog.Find("phase-conductor")?.Id != "R0021" ||
            ItemCatalog.Find("R0021")?.Name != "相位導體" ||
            ItemCatalog.Find("sweet-leaf")?.Id != "R0026" ||
            ItemCatalog.Find("R0026")?.Name != "甜味葉片" ||
            ItemCatalog.Find("nutrient-gel")?.Id != "R0027" ||
            ItemCatalog.Find("R0028")?.Name != "濃縮醬包" ||
            ItemCatalog.Find("curled-tender-shoots")?.Id != "R0035" ||
            ItemCatalog.Find("R0035")?.Name != "卷嫩芽" ||
            ItemCatalog.Find("T0009")?.Name != "多功能折刀" ||
            ItemCatalog.Find("T0010")?.Name != "鋒利的金屬片" ||
            ItemCatalog.Find("R0100")?.Name != "全回復道具（測試用）"
        )
        {
            throw new InvalidDataException("MapEditor 道具目錄數量、名稱或舊 ID 遷移不正確。");
        }

        using var image = ImageLoader.Load(imagePath);
        if (image.Width != scene.Image.Width || image.Height != scene.Image.Height)
        {
            throw new InvalidDataException("場景圖片尺寸與 JSON 不一致。");
        }

        var roundTrip = SceneJson.Deserialize(SceneJson.Serialize(scene));
        SceneJson.Validate(roundTrip);
        var navigationCurrent = SceneDocument.CreateForImage("current.png", 1254, 1254);
        navigationCurrent.WorldLayout = new WorldLayout { X = 1254, Y = 0, Layer = 0 };
        var navigationLeft = SceneDocument.CreateForImage("left.png", 1254, 1254);
        navigationLeft.SceneId = "Scene_Left";
        navigationLeft.WorldLayout = new WorldLayout { X = 0, Y = 0, Layer = 0 };
        var navigationCatalog = new[]
        {
            new MapPageRecord(
                Path.GetFullPath(Path.Combine(projectRoot, "current.scene.json")),
                navigationCurrent),
            new MapPageRecord(
                Path.GetFullPath(Path.Combine(projectRoot, "left.scene.json")),
                navigationLeft),
        };
        var leftNeighbor = MapPageNavigation.FindNeighbor(
            navigationCurrent,
            navigationCatalog[0].ScenePath,
            MapPageDirection.Left,
            navigationCatalog);
        var rightNeighbor = MapPageNavigation.FindNeighbor(
            navigationLeft,
            navigationCatalog[1].ScenePath,
            MapPageDirection.Right,
            navigationCatalog);
        var newDownLayout = MapPageNavigation.CreateAdjacentLayout(
            navigationCurrent,
            1536,
            1536,
            MapPageDirection.Down);
        if (
            leftNeighbor?.Document.SceneId != "Scene_Left" ||
            rightNeighbor?.Document != navigationCurrent ||
            newDownLayout.X != 1254 ||
            newDownLayout.Y != 1254 ||
            newDownLayout.Layer != 0
        )
        {
            throw new InvalidDataException(
                "MapEditor 地圖頁鄰接查找或新頁世界座標不正確。");
        }
        if (roundTrip.TeleportPoints.SingleOrDefault(point => point.Id == "teleport-point-center") is not
            { X: 730, Y: 680, Facing: "S" })
        {
            throw new InvalidDataException("傳送 Point 未能正確讀取或通過場景 JSON round-trip。");
        }
        if (roundTrip.EntryPoints.SingleOrDefault(point => point.Id == "entry-scene3-from-scene2") is not
            { X: 100, Y: 1145, Facing: "NE" })
        {
            throw new InvalidDataException("地圖 Entry Point 未能正確讀取或通過場景 JSON round-trip。");
        }
        if (roundTrip.Connections.SingleOrDefault(connection => connection.Id == "exit-scene3-to-scene2") is not
            {
                TargetSceneId: "Scene_2",
                TargetEntryPointId: "entry-scene2-from-scene3",
                TriggerMode: "choice",
                TransitionMode: "seamless",
                TransferMode: "teleport",
                CameraFocus: "player",
                UseRequirements: not null,
            } configuredScene3Exit ||
            configuredScene3Exit.UseRequirements.SingleOrDefault() is not
            {
                Kind: "questStage",
                QuestId: "QUEST_CH03_MAIN_005",
                StageId: "QUEST_CH03_MAIN_005_STAGE_03",
                StageMode: "UnlockFromStage",
            })
        {
            throw new InvalidDataException("Scene_3 出入口設定未能正確通過場景 JSON round-trip。");
        }
        var scene2 = SceneJson.Load(Path.Combine(
            projectRoot,
            "public",
            "maps",
            "map_test02.scene.json"));
        SceneJson.Validate(scene2);
        var duplicateInteractionId = scene.Interactables
            .Concat(scene2.Interactables)
            .GroupBy(interactable => interactable.Id, StringComparer.OrdinalIgnoreCase)
            .FirstOrDefault(group => group.Count() > 1)
            ?.Key;
        if (duplicateInteractionId is not null)
        {
            throw new InvalidDataException(
                $"跨場景互動多邊形 ID 重複：{duplicateInteractionId}");
        }
        var scene2Entry = scene2.EntryPoints.SingleOrDefault(
            point => point.Id == "entry-scene2-from-scene3");
        var scene2Exit = scene2.Connections.SingleOrDefault(
            connection => connection.Id == "exit-scene2-to-scene3");
        if (
            scene2Entry is not { Facing: "NW" } ||
            scene2Exit is not
            {
                TargetSceneId: "Scene_3",
                TargetEntryPointId: "entry-scene3-from-scene2",
            })
        {
            throw new InvalidDataException("Scene_2 與 Scene_3 的雙向出入口設定不完整。");
        }
        var cliffUpperPoint = scene2.TeleportPoints.SingleOrDefault(
            point => point.Id == "teleport-point-scene2-cliff-upper");
        var cliffLowerPoint = scene2.TeleportPoints.SingleOrDefault(
            point => point.Id == "teleport-point-scene2-cliff-lower");
        var cliffUpperInteraction = scene2.Interactables.SingleOrDefault(
            interactable => interactable.Id == "scene2-interaction-001");
        var cliffLowerInteraction = scene2.Interactables.SingleOrDefault(
            interactable => interactable.Id == "scene2-interaction-002");
        if (
            cliffUpperPoint is not { Facing: "NE", BlackoutEnabled: true } ||
            cliffLowerPoint is not { Facing: "SW", BlackoutEnabled: true } ||
            Math.Abs(cliffUpperPoint.BlackoutFadeSeconds - 0.3f) > 0.0001f ||
            Math.Abs(cliffUpperPoint.BlackoutHoldSeconds) > 0.0001f ||
            Math.Abs(cliffLowerPoint.BlackoutFadeSeconds - 0.3f) > 0.0001f ||
            Math.Abs(cliffLowerPoint.BlackoutHoldSeconds) > 0.0001f ||
            cliffUpperInteraction?.CompletionTeleportPointId != cliffLowerPoint.Id ||
            cliffLowerInteraction?.CompletionTeleportPointId != cliffUpperPoint.Id ||
            cliffUpperInteraction.UseRequirements?.Any(requirement =>
                requirement.Kind == "item" && requirement.ItemId == "T0001") != true ||
            cliffLowerInteraction.UseRequirements?.Any(requirement =>
                requirement.Kind == "item" && requirement.ItemId == "T0001") != true)
        {
            throw new InvalidDataException(
                "Scene_2 石壁上下層傳送 Point、往返互動或繩索需求設定不完整。");
        }
        var itemPointDocument = SceneJson.Deserialize(SceneJson.Serialize(roundTrip));
        itemPointDocument.ItemPoints.Add(new SceneItemPoint
        {
            Id = "scene3-item-point-self-test",
            Label = "測試道具點",
            X = itemPointDocument.PlayerSpawn.X,
            Y = itemPointDocument.PlayerSpawn.Y,
            ItemId = "R0001",
            Quantity = 3,
            SpawnPolicy = "daily",
            ShowOnMinimap = true,
            SpawnRequirement = new ItemPointSpawnRequirement
            {
                QuestId = "QUEST_SELF_TEST",
                StageId = "QUEST_SELF_TEST_STAGE_02",
                StageMode = "UnlockFromStage",
            },
        });
        var itemPointRoundTrip = SceneJson.Deserialize(SceneJson.Serialize(itemPointDocument));
        SceneJson.Validate(itemPointRoundTrip);
        if (itemPointRoundTrip.ItemPoints.SingleOrDefault(item => item.Id == "scene3-item-point-self-test") is not
            {
                Id: "scene3-item-point-self-test",
                ItemId: "R0001",
                Quantity: 3,
                SpawnPolicy: "daily",
                ShowOnMinimap: true,
                SpawnRequirement:
                {
                    QuestId: "QUEST_SELF_TEST",
                    StageId: "QUEST_SELF_TEST_STAGE_02",
                    StageMode: "UnlockFromStage",
                },
            })
        {
            throw new InvalidDataException("ItemPoint 未能正確通過場景 JSON round-trip。");
        }
        if (
            roundTrip.StoryTriggers.FirstOrDefault() is not
                {
                    Id: "story-trigger-001",
                    Once: true,
                    DialogueId: "chapter03-lower-left-not-ready",
                }
        )
        {
            throw new InvalidDataException("劇情觸發區未能正確讀取或通過 JSON round-trip。");
        }

        var storyConfigurationDocument = SceneJson.Deserialize(SceneJson.Serialize(roundTrip));
        var configuredStoryTrigger = storyConfigurationDocument.StoryTriggers.First();
        configuredStoryTrigger.Once = false;
        configuredStoryTrigger.SurvivalRequirements = new SurvivalRequirements
        {
            Mode = "any",
            Stamina = new SurvivalRequirementRule
            {
                Comparison = "atMost",
                Value = 60,
            },
        };
        configuredStoryTrigger.SurvivalEffects = new SurvivalEffects
        {
            Stamina = 10,
            Hunger = -5,
            TimeMinutes = 120,
            JumpToTimeMinutes = 6 * 60,
            JumpDayOffset = 1,
        };
        configuredStoryTrigger.DailyInteractionLimit = 2;
        configuredStoryTrigger.InteractionLimitMode = null;
        configuredStoryTrigger.TriggerDelaySeconds = 1.5f;
        configuredStoryTrigger.StartQuestIds = new List<string>
        {
            "QUEST_STORY_NEXT",
        };
        configuredStoryTrigger.ActivateObjectiveIds = new List<string>
        {
            "QUEST_STORY_ACTIVE_OBJ_02",
            "QUEST_STORY_ACTIVE_OBJ_03",
        };
        configuredStoryTrigger.UseRequirements = new List<InteractionUseRequirement>
        {
            new() { Kind = "item", ItemId = "R0011", Quantity = 3 },
            new() { Kind = "chapter", Chapter = 4 },
            new() { Kind = "quest", QuestId = "QUEST_STORY_ACTIVE" },
            new()
            {
                Kind = "questState",
                QuestId = "QUEST_STORY_REQUIRED",
                QuestState = "completed",
            },
            new()
            {
                Kind = "questStage",
                QuestId = "QUEST_STORY_ACTIVE",
                StageId = "QUEST_STORY_ACTIVE_STAGE_02",
                StageMode = "CurrentStageOnly",
            },
        };
        configuredStoryTrigger.ItemRewards = new List<InteractionItemReward>
        {
            new() { ItemId = "R0004", Quantity = 2, Delivery = "inventory" },
            new() { ItemId = "R0005", Quantity = 1, Delivery = "world" },
        };
        var storyConfigurationRoundTrip = SceneJson.Deserialize(
            SceneJson.Serialize(storyConfigurationDocument));
        SceneJson.Validate(storyConfigurationRoundTrip);
        if (
            storyConfigurationRoundTrip.StoryTriggers.FirstOrDefault() is not
                {
                    Once: false,
                    DailyInteractionLimit: 2,
                    InteractionLimitMode: null,
                    TriggerDelaySeconds: 1.5f,
                    SurvivalRequirements:
                    {
                        Mode: "any",
                        Stamina: { Comparison: "atMost", Value: 60 },
                    },
                    SurvivalEffects:
                    {
                        Stamina: 10,
                        Hunger: -5,
                        TimeMinutes: 120,
                        JumpToTimeMinutes: 360,
                        JumpDayOffset: 1,
                    },
                } storyRoundTripTrigger ||
            storyRoundTripTrigger.StartQuestIds is not { Count: 1 } ||
            storyRoundTripTrigger.StartQuestIds[0] != "QUEST_STORY_NEXT" ||
            storyRoundTripTrigger.ActivateObjectiveIds is not { Count: 2 } ||
            storyRoundTripTrigger.ActivateObjectiveIds[0] != "QUEST_STORY_ACTIVE_OBJ_02" ||
            storyRoundTripTrigger.ActivateObjectiveIds[1] != "QUEST_STORY_ACTIVE_OBJ_03" ||
            storyRoundTripTrigger.UseRequirements?.Count != 5 ||
            storyRoundTripTrigger.UseRequirements?[0] is not
                { Kind: "item", ItemId: "R0011", Quantity: 3 } ||
            storyRoundTripTrigger.UseRequirements?[1] is not
                { Kind: "chapter", Chapter: 4 } ||
            storyRoundTripTrigger.UseRequirements?[2] is not
                { Kind: "quest", QuestId: "QUEST_STORY_ACTIVE" } ||
            storyRoundTripTrigger.UseRequirements?[3] is not
                {
                    Kind: "questState",
                    QuestId: "QUEST_STORY_REQUIRED",
                    QuestState: "completed",
                } ||
            storyRoundTripTrigger.UseRequirements?[4] is not
                {
                    Kind: "questStage",
                    QuestId: "QUEST_STORY_ACTIVE",
                    StageId: "QUEST_STORY_ACTIVE_STAGE_02",
                    StageMode: "CurrentStageOnly",
                } ||
            storyRoundTripTrigger.ItemRewards?.Count != 2 ||
            storyRoundTripTrigger.ItemRewards?[0] is not
                { ItemId: "R0004", Quantity: 2, Delivery: "inventory" } ||
            storyRoundTripTrigger.ItemRewards?[1] is not
                { ItemId: "R0005", Quantity: 1, Delivery: "world" }
        )
        {
            throw new InvalidDataException(
                "Story trigger requirements, completion effects, limits, or rewards did not survive JSON round-trip.");
        }

        var multiPointDocument = SceneJson.Deserialize(SceneJson.Serialize(roundTrip));
        var multiPointInteractable = multiPointDocument.Interactables.FirstOrDefault()
            ?? throw new InvalidDataException("Interaction Point self-test requires an interactable.");
        if (multiPointInteractable.Dialogue.Lines.Count == 0)
        {
            multiPointInteractable.Dialogue.Lines.Add(new DialogueLine
            {
                Speaker = "",
                Text = "無發話者旁白。",
            });
        }
        else
        {
            multiPointInteractable.Dialogue.Lines[0].Speaker = "";
        }
        var interactionPoints = multiPointInteractable.EnsureInteractionPoints();
        if (interactionPoints.Count == 0)
        {
            interactionPoints.Add(new InteractionPoint { X = 100, Y = 100, Facing = "S" });
        }
        interactionPoints.Add(new InteractionPoint { X = 200, Y = 200, Facing = "N" });
        multiPointInteractable.InteractionHintPoint = new ScenePoint(150, 150);
        multiPointInteractable.ShowOnMinimap = true;
        multiPointInteractable.Type = "gather";
        multiPointInteractable.SurvivalRequirements = new SurvivalRequirements
        {
            Mode = "any",
            Stamina = new SurvivalRequirementRule
            {
                Comparison = "atMost",
                Value = 99,
            },
            Spirit = new SurvivalRequirementRule
            {
                Comparison = "below",
                Value = 50,
            },
        };
        multiPointInteractable.SurvivalEffects = new SurvivalEffects
        {
            Stamina = -4,
            Hunger = -2,
            Thirst = -2,
            Spirit = -1,
            TimeMinutes = 480,
        };
        multiPointInteractable.DailyInteractionLimit = null;
        multiPointInteractable.InteractionLimitMode = "once";
        multiPointInteractable.ItemReward = new InteractionItemReward
        {
            ItemId = "R0002",
            Quantity = 4,
            Delivery = "world",
        };
        multiPointInteractable.ItemRewards = new List<InteractionItemReward>
        {
            new()
            {
                ItemId = "R0004",
                Quantity = 2,
                Delivery = "inventory",
            },
        };
        multiPointInteractable.FailureDialogue = new DialogueScript
        {
            CharacterDelaySeconds = 0.03f,
            Speakers = new List<string> { "Sbaak", "Echo" },
            Lines = new List<DialogueLine>
            {
                new()
                {
                    Speaker = "Echo",
                    Text = "條件尚未達成。",
                    RandomGroupId = "random-group-1",
                    Weight = 1,
                    CameraZoomPercent = -20,
                },
                new()
                {
                    Speaker = "Sbaak",
                    Text = "現在還不行。",
                    RandomGroupId = "random-group-1",
                    Weight = 4,
                },
            },
        };
        multiPointInteractable.CompletionDialogue = new DialogueScript
        {
            CharacterDelaySeconds = 0.02f,
            Speakers = new List<string> { "Sbaak", "Echo" },
            Lines = new List<DialogueLine>
            {
                new() { Speaker = "Sbaak", Text = "互動已完成。" },
            },
        };
        multiPointInteractable.SkipSuccessDialogue = true;
        multiPointInteractable.UseRequirements = new List<InteractionUseRequirement>
        {
            new() { Kind = "item", Scope = "interaction", ItemId = "R0011", Quantity = 3 },
            new() { Kind = "chapter", Scope = "prompt", Chapter = 4 },
            new() { Kind = "quest", QuestId = "QUEST_TEST_ACTIVE" },
            new() { Kind = "campPower", MinimumPower = 8 },
            new()
            {
                Kind = "questStage",
                QuestId = "QUEST_TEST_ACTIVE",
                StageId = "QUEST_TEST_ACTIVE_STAGE_02",
                StageMode = "UnlockUntilCondition",
                ObjectiveId = "QUEST_TEST_ACTIVE_OBJ_02",
                ObjectiveState = "completed",
                DisableQuestId = "QUEST_TEST_CLOSE",
                DisableStageId = "QUEST_TEST_CLOSE_STAGE_01",
                DisableObjectiveId = "QUEST_TEST_CLOSE_OBJ_01",
                DisableObjectiveState = "unlocked",
                RemoveQuestId = "QUEST_TEST_REMOVE",
                RemoveStageId = "QUEST_TEST_REMOVE_STAGE_03",
                RemoveObjectiveId = "QUEST_TEST_REMOVE_OBJ_03",
                RemoveObjectiveState = "completed",
            },
        };
        multiPointInteractable.AllowAttemptWhenRequirementsUnmet = true;
        var expectedInteractionPointCount = interactionPoints.Count;
        var multiPointRoundTrip = SceneJson.Deserialize(SceneJson.Serialize(multiPointDocument));
        SceneJson.Validate(multiPointRoundTrip);
        if (
            multiPointRoundTrip.Interactables[0].EffectiveInteractionPoints.Count !=
            expectedInteractionPointCount ||
            multiPointRoundTrip.Interactables[0].Dialogue.Lines[0].Speaker != "" ||
            multiPointRoundTrip.Interactables[0].InteractionHintPoint is not { X: 150, Y: 150 } ||
            !multiPointRoundTrip.Interactables[0].ShowOnMinimap ||
            multiPointRoundTrip.Interactables[0].SurvivalRequirements is not
                { Mode: "any", Stamina: { Comparison: "atMost", Value: 99 } } ||
            multiPointRoundTrip.Interactables[0].SurvivalEffects.Stamina != -4 ||
            multiPointRoundTrip.Interactables[0].SurvivalEffects.TimeMinutes != 480 ||
            multiPointRoundTrip.Interactables[0].InteractionLimitMode != "once" ||
            multiPointRoundTrip.Interactables[0].DailyInteractionLimit is not null ||
            multiPointRoundTrip.Interactables[0].ItemReward is not null ||
            multiPointRoundTrip.Interactables[0].ItemRewards?.Count != 2 ||
            multiPointRoundTrip.Interactables[0].ItemRewards?.FirstOrDefault() is not
                { ItemId: "R0002", Quantity: 4, Delivery: "world" } ||
            multiPointRoundTrip.Interactables[0].ItemRewards?.ElementAtOrDefault(1) is not
                { ItemId: "R0004", Quantity: 2, Delivery: "inventory" } ||
            multiPointRoundTrip.Interactables[0].FailureDialogue.Lines.FirstOrDefault() is not
                {
                    Speaker: "Echo",
                    Text: "條件尚未達成。",
                    RandomGroupId: "random-group-1",
                    Weight: 1,
                    CameraZoomPercent: -20,
                } ||
            multiPointRoundTrip.Interactables[0].FailureDialogue.Lines.ElementAtOrDefault(1) is not
                {
                    Speaker: "Sbaak",
                    Text: "現在還不行。",
                    RandomGroupId: "random-group-1",
                    Weight: 4,
                    CameraZoomPercent: null,
                } ||
            multiPointRoundTrip.Interactables[0].CompletionDialogue?.Lines.FirstOrDefault() is not
                { Speaker: "Sbaak", Text: "互動已完成。" } ||
            !multiPointRoundTrip.Interactables[0].SkipSuccessDialogue ||
            !multiPointRoundTrip.Interactables[0].AllowAttemptWhenRequirementsUnmet ||
            multiPointRoundTrip.Interactables[0].UseRequirements?.Count != 5 ||
            multiPointRoundTrip.Interactables[0].UseRequirements?[0] is not
                { Kind: "item", Scope: "interaction", ItemId: "R0011", Quantity: 3 } ||
            multiPointRoundTrip.Interactables[0].UseRequirements?[1] is not
                { Kind: "chapter", Scope: "prompt", Chapter: 4 } ||
            multiPointRoundTrip.Interactables[0].UseRequirements?[2] is not
                { Kind: "quest", QuestId: "QUEST_TEST_ACTIVE" } ||
            multiPointRoundTrip.Interactables[0].UseRequirements?[3] is not
                { Kind: "campPower", MinimumPower: 8 } ||
            multiPointRoundTrip.Interactables[0].UseRequirements?[4] is not
                {
                    Kind: "questStage",
                    QuestId: "QUEST_TEST_ACTIVE",
                    StageId: "QUEST_TEST_ACTIVE_STAGE_02",
                    StageMode: "UnlockUntilCondition",
                    ObjectiveId: "QUEST_TEST_ACTIVE_OBJ_02",
                    ObjectiveState: "completed",
                    DisableQuestId: "QUEST_TEST_CLOSE",
                    DisableStageId: "QUEST_TEST_CLOSE_STAGE_01",
                    DisableObjectiveId: "QUEST_TEST_CLOSE_OBJ_01",
                    DisableObjectiveState: "unlocked",
                    RemoveQuestId: "QUEST_TEST_REMOVE",
                    RemoveStageId: "QUEST_TEST_REMOVE_STAGE_03",
                    RemoveObjectiveId: "QUEST_TEST_REMOVE_OBJ_03",
                    RemoveObjectiveState: "completed",
                }
        )
        {
            throw new InvalidDataException(
                "Interaction Points, hint Point, survival settings, item reward, requirements, dialogue phases, or weighted dialogue groups did not survive JSON round-trip.");
        }

        var legacyRemovalRequirement = new InteractionUseRequirement
        {
            Kind = "questStage", StageMode = "UnlockUntilCondition",
            RemoveWhenDisabled = true, DisableQuestId = "Q", DisableStageId = "S2",
            DisableObjectiveId = "O2", DisableObjectiveState = "completed",
        };
        legacyRemovalRequirement.NormalizeRemovalCondition();
        if (legacyRemovalRequirement is not
            { RemoveWhenDisabled: false, RemoveQuestId: "Q", RemoveStageId: "S2",
              RemoveObjectiveId: "O2", RemoveObjectiveState: "completed" })
            throw new InvalidDataException("舊版移除條件未轉換成獨立條件。");
        legacyRemovalRequirement.StageMode = "CurrentStageOnly";
        legacyRemovalRequirement.DisableQuestId = legacyRemovalRequirement.DisableStageId = "";
        legacyRemovalRequirement.NormalizeRemovalCondition();
        if (legacyRemovalRequirement.RemoveStageId != "S2")
            throw new InvalidDataException("移除條件不應依賴啟用模式或關閉條件。");
        legacyRemovalRequirement.RemoveStageId = "";
        legacyRemovalRequirement.NormalizeRemovalCondition();
        if (legacyRemovalRequirement is not
            { RemoveQuestId: null, RemoveStageId: null, RemoveObjectiveId: null, RemoveObjectiveState: null })
            throw new InvalidDataException("不完整移除條件未清理。");

        var pendingCloseDocument = SceneJson.Deserialize(SceneJson.Serialize(multiPointRoundTrip));
        var pendingCloseRequirement = pendingCloseDocument.Interactables[0]
            .UseRequirements![4];
        pendingCloseRequirement.DisableQuestId = "QUEST_NOT_FINISHED_YET";
        pendingCloseRequirement.DisableStageId = "";
        pendingCloseRequirement.DisableObjectiveId = "QUEST_NOT_FINISHED_YET_OBJ_01";
        pendingCloseRequirement.DisableObjectiveState = "completed";
        var normalizedPendingClose = SceneJson.Deserialize(
            SceneJson.Serialize(pendingCloseDocument));
        SceneJson.Validate(normalizedPendingClose);
        if (normalizedPendingClose.Interactables[0].UseRequirements?[4] is not
            {
                StageMode: "UnlockUntilCondition",
                DisableQuestId: "",
                DisableStageId: "",
                DisableObjectiveId: null,
                DisableObjectiveState: null,
                RemoveWhenDisabled: false,
                RemoveStageId: "QUEST_TEST_REMOVE_STAGE_03",
            })
        {
            throw new InvalidDataException(
                "UnlockUntilCondition 未能保留待設定狀態，或殘留了不完整關閉條件。");
        }

        using (var requirementsEditor = new SurvivalEffectEditorForm(
            multiPointRoundTrip.Interactables[0].Type,
            multiPointRoundTrip.Interactables[0].SurvivalRequirements,
            multiPointRoundTrip.Interactables[0].SurvivalEffects,
            multiPointRoundTrip.Interactables[0].DailyInteractionLimit,
            multiPointRoundTrip.Interactables[0].InteractionLimitMode,
            multiPointRoundTrip.Interactables[0].UseRequirements,
            multiPointRoundTrip.Interactables[0].ItemRewards,
            new[]
            {
                new QuestCatalogEntry(
                    "QUEST_TEST_ACTIVE",
                    "測試進行中任務",
                    new[]
                    {
                        new QuestStageCatalogEntry(
                            "QUEST_TEST_ACTIVE_STAGE_02",
                            "測試啟用階段"),
                    }),
                new QuestCatalogEntry(
                    "QUEST_TEST_CLOSE",
                    "測試關閉任務",
                    new[]
                    {
                        new QuestStageCatalogEntry(
                            "QUEST_TEST_CLOSE_STAGE_01",
                            "測試關閉階段"),
                    }),
            },
            new[] { "QUEST_TEST_CLOSE" },
            showQuestStartOptions: true,
            allowAttemptWhenRequirementsUnmet:
                multiPointRoundTrip.Interactables[0].AllowAttemptWhenRequirementsUnmet,
            objectives: new[]
            {
                new QuestObjectiveCatalogEntry(
                    "QUEST_TEST_ACTIVE_OBJ_02",
                    "啟用目標",
                    "QUEST_TEST_ACTIVE",
                    "QUEST_TEST_ACTIVE_STAGE_02"),
                new QuestObjectiveCatalogEntry(
                    "QUEST_TEST_CLOSE_OBJ_01",
                    "關閉目標",
                    "QUEST_TEST_CLOSE",
                    "QUEST_TEST_CLOSE_STAGE_01"),
            }))
        {
            if (
                !requirementsEditor.AllowAttemptWhenRequirementsUnmet ||
                requirementsEditor.UseRequirements.Count != 5 ||
                requirementsEditor.UseRequirements[0].Scope != "interaction" ||
                requirementsEditor.UseRequirements[1].Scope != "prompt" ||
                requirementsEditor.UseRequirements[2] is not
                    { Kind: "quest", QuestId: "QUEST_TEST_ACTIVE" } ||
                requirementsEditor.UseRequirements[3] is not
                    { Kind: "campPower", MinimumPower: 8 } ||
                requirementsEditor.UseRequirements[4] is not
                    {
                        Kind: "questStage",
                        QuestId: "QUEST_TEST_ACTIVE",
                        StageId: "QUEST_TEST_ACTIVE_STAGE_02",
                        StageMode: "UnlockUntilCondition",
                        ObjectiveId: "QUEST_TEST_ACTIVE_OBJ_02",
                        ObjectiveState: "completed",
                        DisableQuestId: "QUEST_TEST_CLOSE",
                        DisableStageId: "QUEST_TEST_CLOSE_STAGE_01",
                        DisableObjectiveId: "QUEST_TEST_CLOSE_OBJ_01",
                        DisableObjectiveState: "unlocked",
                        RemoveQuestId: "QUEST_TEST_REMOVE",
                    RemoveStageId: "QUEST_TEST_REMOVE_STAGE_03",
                    RemoveObjectiveId: "QUEST_TEST_REMOVE_OBJ_03",
                    RemoveObjectiveState: "completed",
                    } ||
                requirementsEditor.ItemRewards.Count != 2 ||
                requirementsEditor.ItemRewards[0] is not
                    { ItemId: "R0002", Quantity: 4, Delivery: "world" } ||
                requirementsEditor.ItemRewards[1] is not
                    { ItemId: "R0004", Quantity: 2, Delivery: "inventory" } ||
                requirementsEditor.StartQuestIds.Count != 1 ||
                requirementsEditor.StartQuestIds[0] != "QUEST_TEST_CLOSE" ||
                requirementsEditor.InteractionLimitMode != "once" ||
                requirementsEditor.DailyLimit is not null ||
                requirementsEditor.Requirements.Mode != "any" ||
                requirementsEditor.Requirements.Stamina is not
                    { Comparison: "atMost", Value: 99 })
            {
                throw new InvalidDataException(
                    "Requirement editor did not preserve match mode, comparison, or multiple conditions.");
            }
        }

        var audioConfigPath = Path.Combine(projectRoot, "app", "audio-event-manager.ts");
        var audioSource = File.ReadAllText(audioConfigPath, Encoding.UTF8);
        var audioEvents = AudioEventConfigDocument.ParseEvents(audioSource);
        var rewrittenAudioSource = AudioEventConfigDocument.RewriteSource(
            audioSource,
            audioEvents);
        var roundTripAudioEvents = AudioEventConfigDocument.ParseEvents(rewrittenAudioSource);
        if (
            audioEvents.Count != roundTripAudioEvents.Count ||
            !rewrittenAudioSource.Contains(
                "export class AudioEventManager",
                StringComparison.Ordinal)
        )
        {
            throw new InvalidDataException(
                "Audio Event config rewrite did not preserve the manager implementation.");
        }

        var audioSaveTestDirectory = Path.Combine(
            projectRoot,
            "output",
            "mapeditor-foreground",
            "audio-save-self-test");
        var audioSaveTestPath = Path.Combine(
            audioSaveTestDirectory,
            "audio-event-manager.ts");
        var audioSaveBackupPath = Path.Combine(
            audioSaveTestDirectory,
            "audio-event-manager.ts.bak");
        Directory.CreateDirectory(audioSaveTestDirectory);
        try
        {
            File.WriteAllText(audioSaveTestPath, audioSource, new UTF8Encoding(false));
            var audioSaveDocument = AudioEventConfigDocument.Load(
                audioSaveTestPath,
                audioSaveBackupPath);
            audioSaveDocument.Save();
            if (
                !File.Exists(audioSaveBackupPath) ||
                AudioEventConfigDocument.ParseEvents(
                    File.ReadAllText(audioSaveTestPath, Encoding.UTF8)).Count !=
                    audioEvents.Count
            )
            {
                throw new InvalidDataException(
                    "Audio Event file save or backup self-test failed.");
            }
        }
        finally
        {
            if (File.Exists(audioSaveTestPath)) File.Delete(audioSaveTestPath);
            if (File.Exists(audioSaveBackupPath)) File.Delete(audioSaveBackupPath);
            if (
                Directory.Exists(audioSaveTestDirectory) &&
                !Directory.EnumerateFileSystemEntries(audioSaveTestDirectory).Any()
            )
            {
                Directory.Delete(audioSaveTestDirectory);
            }
        }

        var exitScriptFixture = SceneJson.Deserialize(SceneJson.Serialize(roundTrip));
        exitScriptFixture.Connections.Add(new SceneConnection {
            Id = "exit-script-roundtrip", TargetSceneId = "Scene_6", TargetEntryPointId = "test-entry",
            TriggerMode = "manual", TransitionMode = "blackout",
            Area = new() { new(1, 1), new(5, 1), new(5, 5) },
            InteractionHintPoint = new(3, 2),
            UseRequirements = new()
            {
                new() { Kind = "chapter", Chapter = 4, Scope = "prompt" },
                new() { Kind = "item", ItemId = "R0008", Quantity = 1, Scope = "interaction" },
            },
            FailureDialogue = new() { Lines = new() { new() { Text = "缺少道具" } } },
            SurvivalFailureDialogue = new() { Lines = new() { new() { Text = "體力不足" } } },
            CompletionDialogue = new() { Lines = new() { new() { Text = "抵達" } } },
        });
        var savedExit = SceneJson.Deserialize(SceneJson.Serialize(exitScriptFixture)).Connections.Last();
        if (savedExit.InteractionHintPoint?.X != 3 || savedExit.FailureDialogue.Lines[0].Text != "缺少道具" ||
            savedExit.SurvivalFailureDialogue?.Lines[0].Text != "體力不足" ||
            savedExit.CompletionDialogue?.Lines[0].Text != "抵達" || savedExit.TransitionMode != "blackout" ||
            savedExit.UseRequirements?.Count != 2 ||
            savedExit.UseRequirements[0] is not { Kind: "chapter", Scope: "prompt" } ||
            savedExit.UseRequirements[1] is not
                { Kind: "item", ItemId: "R0008", Scope: "interaction" })
            throw new InvalidDataException("Exit scripts and hint point did not survive serialization.");
        using (var exitRequirementsEditor = new SurvivalEffectEditorForm(
            "interaction",
            savedExit.SurvivalRequirements,
            new SurvivalEffects(),
            null,
            "unlimited",
            savedExit.UseRequirements,
            Array.Empty<InteractionItemReward>(),
            Array.Empty<QuestCatalogEntry>(),
            showAllowAttemptOption: false,
            showRequirementScope: true,
            showEffectsPage: false))
        {
            if (!exitRequirementsEditor.ShowsRequirementScope ||
                exitRequirementsEditor.UseRequirements.Count != 2 ||
                exitRequirementsEditor.UseRequirements[0] is not
                    { Kind: "chapter", Scope: "prompt" } ||
                exitRequirementsEditor.UseRequirements[1] is not
                    { Kind: "item", ItemId: "R0008", Scope: "interaction" })
            {
                throw new InvalidDataException(
                    "Exit requirement editor did not expose or preserve requirement purposes.");
            }
        }
        savedExit.UseRequirements!.Add(new InteractionUseRequirement { Kind = "dialogueCompleted", DialogueId = "D_TEST" });
        using (var dialogueRequirementsEditor = new SurvivalEffectEditorForm(
            "interaction", savedExit.SurvivalRequirements, new SurvivalEffects(), null,
            "unlimited", savedExit.UseRequirements, Array.Empty<InteractionItemReward>(),
            Array.Empty<QuestCatalogEntry>()))
        {
            dialogueRequirementsEditor.RunDialogueRequirementSelfTest();
        }
        var dialogueRoundTrip = SceneJson.Deserialize(SceneJson.Serialize(roundTrip));
        SceneJson.Validate(dialogueRoundTrip);
        foreach (var (typeId, verb) in new[] { ("place", "放置"), ("insert", "投入"), ("deposit", "存入") })
        {
            var defaults = InteractionTypeDefaults.Get(typeId);
            if (defaults.Id != typeId || defaults.Label != verb || defaults.Verb != verb || defaults.DailyLimit is not null)
                throw new InvalidDataException($"Interaction type {typeId} is not registered correctly.");
        }
        using var canvas = new EditorCanvas();
        canvas.RunNodeEditingSelfTest(roundTrip);
        Console.WriteLine(
            $"MapEditor self-test OK | {image.Width}x{image.Height} | " +
            $"NavMesh {roundTrip.NavMesh.Count} | Collision {roundTrip.Collisions.Count} | " +
            $"InteractionPoints {expectedInteractionPointCount} | " +
            $"AudioEvents {audioEvents.Count}");
        return 0;
    }
}
