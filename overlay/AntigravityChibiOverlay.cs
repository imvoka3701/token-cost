// Antigravity-Only Window-Scoped Shinnosuke Overlay v2.1 (Windows WPF, C# 5, zero external deps)
// - Strictly attaches to and clamps INSIDE the Antigravity App / Antigravity IDE window frame.
// - Instantly hides whenever Antigravity loses focus, is minimized, or you switch to Desktop/other apps.
// - Deterministic Hook FSM (`phase.json` + dual FileSystemWatcher on `plugin_data/token-cost` & active `transcript.jsonl`).
// - 6-Guard Anti-Scroll Human Typing Detector (`GetCursorInfo` + cadence gate rejects 100% of mouse-wheel & trackpad scrolls).
// - Data-Grounded Dialogue Engine quoting real Token Cost telemetry (session/today spend, cache hit, context K, explicit remaining quota %).
// - Lazy 1-costume decoded sprite loader (`DecodePixelWidth = 240`), 100% READ-ONLY on `pricing.json`.

using System;
using System.Collections;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Interop;
using System.Windows.Media;
using System.Windows.Media.Effects;
using System.Windows.Media.Imaging;
using System.Windows.Shapes;
using System.Windows.Threading;
using Forms = System.Windows.Forms;
using Drawing = System.Drawing;

namespace AntigravityChibiOverlay
{
    public class BotProfile
    {
        public string Id;
        public string Name;
        public string SubtitleVi;
        public Color Accent;
        public bool IsCustom = false;
        public string Catchphrase = "";
    }

    public class AccessorySpec
    {
        public string Id;
        public string NameVi;
        public double SizeRatio;
        public double SeatRatio;
        public double OffsetXRatio;
        public double FloatAmp;
    }

    public class BubbleThemeSpec
    {
        public string Id;
        public string NameVi;
        public Color Fill;
        public Color BurstFill;
        public Color Stroke;
        public Color Text;
        public Color PillBg;
        public Color PillFg;
        public Color ChipBg;
        public Color ChipFg;
    }

    public class PromptPeekInfo
    {
        public bool HasPrompt = false;
        public string BubbleKind = "oval";
        public string Signature = "";
        public bool HasBroadScope = false;
        public bool MissingFileAnchor = false;
        public bool MissingOutputGuard = false;
        public bool HeavyModelActive = false;
        public bool HighContext = false;
    }

    public class PetLiveSnapshot
    {
        public string State = "idle";
        public string ProjectName = "";
        public string Model = "";
        public string ModelLabel = "";
        public bool IsHeavyModel = false;
        public string LastTool = "";
        public int TurnToolCount = 0;
        public string ErrorText = "";
        public double TodayCostVnd = 0;
        public int TodaySteps = 0;
        public double TodayCacheSavedVnd = 0;
        public double TodayCacheHitPct = 0;
        public double SessionCostVnd = 0;
        public int SessionSteps = 0;
        public double SessionCacheSavedVnd = 0;
        public double SessionCacheHitPct = 0;
        public int LastTurnSteps = 0;
        public double LastTurnCostVnd = 0;
        public string QuotaSource = "unavailable";
        public double Quota5hPct = -1;
        public double Quota7dPct = -1;
        public int Reset5hMinutes = -1;
        public double CurrentContextTokens = 0;
        public PromptPeekInfo PromptPeek = new PromptPeekInfo();
    }

    public class Particle
    {
        public UIElement Element;
        public double X, Y, Vx, Vy, Life, MaxLife;
    }

    public class CliOptions
    {
        public string BotOverride = null;
        public string PoseOverride = null;
        public string BubbleOverride = null;
        public string TextOverride = null;
        public string AccOverride = null;
        public string ThemeOverride = null;
        public string AuraOverride = null;
        public string SnapshotPath = null;
    }

    public class OverlayWindow : Window
    {
        [StructLayout(LayoutKind.Sequential)]
        private struct LASTINPUTINFO
        {
            public uint cbSize;
            public uint dwTime;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct RECT
        {
            public int Left, Top, Right, Bottom;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct POINT
        {
            public int X;
            public int Y;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct CURSORINFO
        {
            public int cbSize;
            public int flags;
            public IntPtr hCursor;
            public POINT ptScreenPos;
        }

        private const int CURSOR_SHOWING = 0x00000001;
        private const uint GA_ROOT = 2;
        private const uint GA_ROOTOWNER = 3;
        private const int GWL_EXSTYLE = -20;
        private const int WS_EX_TOOLWINDOW = 0x00000080;
        private const int WS_EX_NOACTIVATE = 0x08000000;
        private const uint SWP_NOSIZE = 0x0001;
        private const uint SWP_NOMOVE = 0x0002;
        private const uint SWP_NOACTIVATE = 0x0010;
        private const uint SWP_SHOWWINDOW = 0x0040;
        private static readonly IntPtr HWND_TOPMOST = new IntPtr(-1);
        private const int DWMWA_EXTENDED_FRAME_BOUNDS = 9;
        private const int OVERLAY_REV = 253;
        private const double STAGE_WIDTH = 256.0;

        private delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

        [DllImport("user32.dll")]
        private static extern bool GetLastInputInfo(ref LASTINPUTINFO plii);

        [DllImport("user32.dll")]
        private static extern bool GetCursorInfo(ref CURSORINFO pci);

        [DllImport("user32.dll")]
        private static extern IntPtr GetForegroundWindow();

        [DllImport("user32.dll")]
        private static extern IntPtr GetAncestor(IntPtr hwnd, uint gaFlags);

        [DllImport("user32.dll")]
        private static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);

        [DllImport("user32.dll", SetLastError = true)]
        private static extern bool SetWindowPos(IntPtr hWnd, IntPtr hWndInsertAfter, int X, int Y, int cx, int cy, uint uFlags);

        [DllImport("user32.dll", SetLastError = true)]
        private static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);

        [DllImport("user32.dll", CharSet = CharSet.Unicode)]
        private static extern int GetWindowText(IntPtr hWnd, StringBuilder lpString, int nMaxCount);

        [DllImport("user32.dll")]
        private static extern bool IsWindow(IntPtr hWnd);

        [DllImport("user32.dll")]
        private static extern bool IsWindowVisible(IntPtr hWnd);

        [DllImport("user32.dll")]
        private static extern bool IsIconic(IntPtr hWnd);

        [DllImport("user32.dll")]
        private static extern bool GetWindowRect(IntPtr hWnd, out RECT lpRect);

        [DllImport("user32.dll")]
        private static extern int GetWindowLong(IntPtr hWnd, int nIndex);

        [DllImport("user32.dll")]
        private static extern int SetWindowLong(IntPtr hWnd, int nIndex, int dwNewLong);

        [DllImport("dwmapi.dll")]
        private static extern int DwmGetWindowAttribute(IntPtr hwnd, int dwAttribute, out RECT pvAttribute, int cbAttribute);

        private static readonly string[] BOT_IDS = { "shin-croc", "shin-dino", "shin-shiro", "shin-pajama", "anime-yuki", "anime-ren" };
        private static readonly string[] STATES = {
            "idle", "walk1", "walk2", "typing", "peek",
            "thinking", "working", "happy", "alert", "sleep",
            "butt", "shy"
        };
        private static readonly string[] HEAVY_MODELS = {
            "gemini-4-carbon", "gemini-4-argon", "claude-opus-5-5", "claude-opus-4-6"
        };

        private static readonly Regex RE_METADATA = new Regex(@"<ADDITIONAL_METADATA>[\s\S]*?</ADDITIONAL_METADATA>", RegexOptions.IgnoreCase | RegexOptions.Compiled);
        private static readonly Regex RE_SETTINGS_CHANGE = new Regex(@"<USER_SETTINGS_CHANGE>[\s\S]*?</USER_SETTINGS_CHANGE>", RegexOptions.IgnoreCase | RegexOptions.Compiled);
        private static readonly Regex RE_USER_REQ_TAG = new Regex(@"</?USER_REQUEST>", RegexOptions.IgnoreCase | RegexOptions.Compiled);
        private static readonly Regex RE_WHITESPACE = new Regex(@"\s+", RegexOptions.Compiled);
        private static readonly Regex RE_BROAD_SCOPE = new Regex(@"(toàn bộ|tất cả các file|cả dự án|cả repo|hết lỗi|fix all|entire codebase|whole project|all files|refactor everything)", RegexOptions.IgnoreCase | RegexOptions.Compiled);
        private static readonly Regex RE_FILE_ANCHOR = new Regex(@"@[a-zA-Z0-9_.\-\/]+|(?:[a-zA-Z0-9_\-]+\/)+[a-zA-Z0-9_.\-]+|\b[a-zA-Z0-9_\-]+\.(?:js|mjs|cjs|ts|tsx|jsx|py|go|rs|java|cpp|c|h|cs|php|rb|css|scss|html|json|md|sql|yaml|yml)\b|`[^`]+`", RegexOptions.IgnoreCase | RegexOptions.Compiled);
        private static readonly Regex RE_OUTPUT_GUARD = new Regex(@"(ngắn gọn|chỉ sửa|không giải thích|tóm tắt|tối đa|<= ?3|brief|concise|code only|diff|patch only)", RegexOptions.IgnoreCase | RegexOptions.Compiled);

        private readonly Dictionary<string, BotProfile> _bots = new Dictionary<string, BotProfile>();
        private readonly Dictionary<string, BitmapImage> _sprites = new Dictionary<string, BitmapImage>();
        private readonly Dictionary<string, BitmapImage> _accBitmaps = new Dictionary<string, BitmapImage>();
        private readonly Dictionary<string, AccessorySpec> _accessories = new Dictionary<string, AccessorySpec>();
        private readonly List<AccessorySpec> _accessoryOrder = new List<AccessorySpec>();
        private readonly Dictionary<string, BubbleThemeSpec> _bubbleThemes = new Dictionary<string, BubbleThemeSpec>();
        private readonly List<BubbleThemeSpec> _bubbleThemeOrder = new List<BubbleThemeSpec>();
        private readonly Dictionary<string, double> _poseTiltDeg = new Dictionary<string, double>();
        private readonly Dictionary<string, Dictionary<string, double[]>> _builtInSockets = new Dictionary<string, Dictionary<string, double[]>>();
        private readonly Dictionary<string, Dictionary<string, double[]>> _customSockets = new Dictionary<string, Dictionary<string, double[]>>();
        private string _loadedSpriteBot = "";
        private readonly List<Particle> _particles = new List<Particle>();
        private readonly Random _rng = new Random();
        private readonly JavaScriptSerializer _json = new JavaScriptSerializer();
        private readonly CliOptions _cli;
        private readonly int _myPid;

        private IntPtr _myHwnd = IntPtr.Zero;
        private IntPtr _attachedHwnd = IntPtr.Zero;
        private bool _isHostForeground = false;
        private Rect _agRect = Rect.Empty;
        private bool _isAttachedVisible = false;
        private DateTime _lastWindowProbeUtc = DateTime.MinValue;
        private DateTime _lastHostSeenUtc = DateTime.UtcNow;
        private DateTime _lastHostProcCheckUtc = DateTime.MinValue;
        private DateTime _launchGraceUntilUtc = DateTime.UtcNow.AddSeconds(3.0);
        private DateTime _lastTopmostAssertUtc = DateTime.MinValue;
        private long _lastWakeOverlayMs = 0;
        private DateTime _happyUntilUtc = DateTime.MinValue;
        private DateTime _alertUntilUtc = DateTime.MinValue;

        private double _relRight = 24.0;
        private double _relBottom = 42.0;

        private Border _shell;
        private Grid _root;
        private Grid _bubbleHost;
        private Canvas _bubbleBackdrop;
        private System.Windows.Shapes.Path _bubbleShadowPath;
        private System.Windows.Shapes.Path _bubblePath;
        private Ellipse _thoughtDot1;
        private Ellipse _thoughtDot2;
        private Border _topPill;
        private Ellipse _statusDot;
        private TextBlock _statusLbl;
        private Border _costPill;
        private TextBlock _costLbl;
        private StackPanel _bubbleContent;
        private TextBlock _msgLbl;
        private FontFamily _comicFont;
        private FontFamily _comicBoldFont;

        private Grid _avatarHost;
        private Ellipse _auraDisc;
        private RotateTransform _auraRotate;
        private Canvas _charStage;
        private Image _spriteImg;
        private Image _accImg;
        private RotateTransform _accRotate;
        private TranslateTransform _accBobTranslate;
        private DropShadowEffect _auraShadow;
        private ScaleTransform _flipScale;
        private ScaleTransform _animScale;
        private RotateTransform _animRotate;
        private TranslateTransform _animTranslate;
        private Canvas _fxCanvas;

        private DispatcherTimer _animTimer;
        private DispatcherTimer _pollTimer;
        private FileSystemWatcher _dataWatcher;
        private FileSystemWatcher _transcriptWatcher;
        private string _watchedTranscriptDir = "";
        private int _phaseEventQueued = 0;
        private int _refreshQueued = 0;
        private DateTime _lastTickUtc = DateTime.UtcNow;
        private double _phase = 0;

        private string _activeBot = "shin-croc";
        private string _accessory = "none";
        private double _accOffsetX = 0.0;
        private double _accOffsetY = 0.0;
        private double _accScale = 1.0;
        private string _fxStyle = "bolts";
        private string _bubbleTheme = "manga-classic";
        private string _auraStyle = "soft";
        private string _customName = "";
        private string _customCatchphrase = "";
        private long _lastCustomBotsMs = 0;
        private long _lastPricingSyncMs = 0;
        private DateTime _lastPricingPollCheckUtc = DateTime.MinValue;
        private string _lastAccRenderKey = "";
        private double _scale = 1.0;
        private bool _showBubble = true;
        private bool _roamEnabled = true;
        private string _quotaGuardMode = "smart";
        private long _lastPhaseSeq = 0;
        private long _transcriptPromotedSeq = -1;
        private long _lastTypingNonce = 0;
        private string _uiDraftTipVi = null;
        private string _uiDraftBubbleKind = null;

        // Deterministic user click / poke & preview state
        private string _manualPose = null;
        private DateTime _manualPoseUntil = DateTime.MinValue;
        private string _clickPose = null; // "happy" | "shy" | "butt"
        private string _clickQuip = null;
        private DateTime _clickUntil = DateTime.MinValue;
        private int _clickCount = 0;
        private readonly List<DateTime> _recentPokeTimes = new List<DateTime>();
        private int _dialogueSeed = 0;

        // 6-Guard Anti-Scroll Human Typing Detector
        private uint _lastInputTime = 0;
        private Drawing.Point _lastCursorPos;
        private DateTime _lastMouseMoveUtc = DateTime.UtcNow;
        private DateTime _scrollCooldownUntilUtc = DateTime.MinValue;
        private DateTime _peekCooldownUntilUtc = DateTime.MinValue;
        private DateTime _lastInputProbeUtc = DateTime.MinValue;
        private DateTime _lastTypingTickUtc = DateTime.MinValue;
        private DateTime _typingBurstStartUtc = DateTime.MinValue;
        private int _typingStreak = 0;
        private DateTime _typingUntil = DateTime.MinValue;
        private bool _typingPeekPending = false;
        private DateTime _peekUntil = DateTime.MinValue;
        private string _lastSeenUserInputSig = null;
        private bool _initialPollDone = false;

        // Paths in unified plugin_data
        private readonly string _geminiDir;
        private readonly string _dataDir;
        private readonly string _legacyConfigDir;
        private readonly string _posPath;
        private readonly string _legacyPosPath;
        private readonly string _pricingPath;
        private readonly string _legacyPricingPath;
        private readonly string _phasePath;
        private readonly string _legacyPhasePath;
        private readonly string _livePath;
        private readonly string _legacyLivePath;
        private readonly string _agUsagePath;
        private readonly string _legacyAgUsagePath;
        private readonly string _intentPath;
        private readonly string _alivePath;

        private string _activeTranscriptPath = null;
        private DateTime _lastFullBrainScanUtc = DateTime.MinValue;
        private DateTime _lastPhasePollUtc = DateTime.MinValue;
        private DateTime _lastPhaseWriteUtc = DateTime.MinValue;
        private long _lastPreviewNonce = 0;
        private volatile bool _shouldCloseFromPricing = false;

        // Calm idle discipline: rare stretch only once every 150-180s (2.5-3m), never forcing hidden bubble open
        private DateTime _buttUntil = DateTime.MinValue;
        private DateTime _nextButtUtc = DateTime.UtcNow.AddSeconds(150);

        // AI-coding running state (runs ONLY while _live.State == "working" and not hovered)
        private bool _isRunning = false;
        private int _walkDir = -1;
        private double _walkElapsedMs = 0;
        private bool _isHovered = false;
        private bool _menuOpen = false;

        private PetLiveSnapshot _live = new PetLiveSnapshot();
        private bool _dragging = false;
        private bool _moved = false;
        private Point _dragStartScreen;
        private double _dragStartRelRight, _dragStartRelBottom;

        private readonly string _baseDir;
        private DateTime _lastPricingWriteUtc = DateTime.MinValue;
        private string _lastRenderedSpriteKey = "";
        private string _lastRenderedBubbleKey = "";
        private string _currentBubbleStyle = "";
        private bool _snapshotTaken = false;

        public OverlayWindow(CliOptions cli)
        {
            _cli = cli ?? new CliOptions();
            _json.MaxJsonLength = 4 * 1024 * 1024;
            _myPid = Process.GetCurrentProcess().Id;

            _baseDir = AppDomain.CurrentDomain.BaseDirectory;
            _geminiDir = System.IO.Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),
                ".gemini");
            _dataDir = System.IO.Path.Combine(_geminiDir, "plugin_data", "token-cost");
            _legacyConfigDir = System.IO.Path.Combine(_geminiDir, "config");

            _posPath = System.IO.Path.Combine(_dataDir, "overlay-pos.json");
            _legacyPosPath = System.IO.Path.Combine(_legacyConfigDir, "token-cost-overlay-pos.json");
            _pricingPath = System.IO.Path.Combine(_dataDir, "pricing.json");
            _legacyPricingPath = System.IO.Path.Combine(_legacyConfigDir, "token-cost-pricing.json");
            _phasePath = System.IO.Path.Combine(_dataDir, "phase.json");
            _legacyPhasePath = System.IO.Path.Combine(_legacyConfigDir, "token-cost-phase.json");
            _livePath = System.IO.Path.Combine(_dataDir, "live.json");
            _legacyLivePath = System.IO.Path.Combine(_legacyConfigDir, "token-cost-live.json");
            _agUsagePath = System.IO.Path.Combine(_dataDir, "ag-usage.json");
            _legacyAgUsagePath = System.IO.Path.Combine(_legacyConfigDir, "token-cost-ag-usage.json");
            _intentPath = System.IO.Path.Combine(_dataDir, "overlay-intent.json");
            _alivePath = System.IO.Path.Combine(_dataDir, "overlay-alive.json");

            try { _lastCursorPos = Forms.Control.MousePosition; } catch { }
            _lastInputTime = QueryLastInputTick();

            Title = "Antigravity Shinnosuke Overlay";
            WindowStyle = WindowStyle.None;
            AllowsTransparency = true;
            Background = Brushes.Transparent;
            Topmost = true;
            ShowInTaskbar = false;
            ShowActivated = false;
            ResizeMode = ResizeMode.NoResize;
            SizeToContent = SizeToContent.WidthAndHeight;

            if (!string.IsNullOrEmpty(_cli.SnapshotPath))
            {
                Topmost = false;
            }

            InitBotCatalog();
            LoadOverlayPos();
            ReadPricingReadOnly(true);
            ApplyCliOverrides();
            EnsureBotSpritesLoaded(_activeBot);
            BuildUi();

            SourceInitialized += (s, e) =>
            {
                var helper = new WindowInteropHelper(this);
                _myHwnd = helper.Handle;
                if (_myHwnd != IntPtr.Zero)
                {
                    int ex = GetWindowLong(_myHwnd, GWL_EXSTYLE);
                    SetWindowLong(_myHwnd, GWL_EXSTYLE, ex | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE);
                }
            };

            if (!string.IsNullOrEmpty(_cli.SnapshotPath))
            {
                Left = -2400;
                Top = -2400;
                try { _live = ScanLiveSnapshot(); } catch { }
                ApplySpriteAndText();
                ContentRendered += OnSnapshotContentRendered;
            }
            else
            {
                Left = -10000;
                Top = -10000;
                Opacity = 0.0;
                _launchGraceUntilUtc = DateTime.UtcNow.AddSeconds(3.0);
                WriteAliveMarker();
                ApplySpriteAndText();
                StartDataWatcher();

                Loaded += (s, e) =>
                {
                    TrackAntigravityWindow(DateTime.UtcNow, true);
                };

                _animTimer = new DispatcherTimer(DispatcherPriority.Render);
                _animTimer.Interval = TimeSpan.FromMilliseconds(16);
                _animTimer.Tick += OnAnimTick;
                _animTimer.Start();

                _pollTimer = new DispatcherTimer(DispatcherPriority.Background);
                _pollTimer.Interval = TimeSpan.FromMilliseconds(4500);
                _pollTimer.Tick += (s, e) => RefreshLiveStateAsync();
                _pollTimer.Start();

                RefreshLiveStateAsync();
            }

            Closing += (s, e) =>
            {
                try { if (_dataWatcher != null) { _dataWatcher.EnableRaisingEvents = false; _dataWatcher.Dispose(); } } catch { }
                try { if (_transcriptWatcher != null) { _transcriptWatcher.EnableRaisingEvents = false; _transcriptWatcher.Dispose(); } } catch { }
                try { if (_animTimer != null) _animTimer.Stop(); } catch { }
                try { if (_pollTimer != null) _pollTimer.Stop(); } catch { }
                if (string.IsNullOrEmpty(_cli.SnapshotPath))
                {
                    SaveOverlayPos();
                    ClearAliveMarker();
                }
            };
        }

        private void WriteAliveMarker()
        {
            try
            {
                Directory.CreateDirectory(_dataDir);
                var data = new Dictionary<string, object>
                {
                    { "pid", _myPid },
                    { "rev", OVERLAY_REV }
                };
                string tmp = _alivePath + ".tmp." + _myPid;
                File.WriteAllText(tmp, _json.Serialize(data), Encoding.UTF8);
                File.Copy(tmp, _alivePath, true);
                try { File.Delete(tmp); } catch { }
            }
            catch { }
        }

        private void ClearAliveMarker()
        {
            try
            {
                if (!File.Exists(_alivePath)) return;
                string raw = ReadFileShared(_alivePath, 1);
                if (!string.IsNullOrWhiteSpace(raw))
                {
                    var doc = _json.Deserialize<Dictionary<string, object>>(raw);
                    if (doc != null && doc.ContainsKey("pid") && (int)GetDouble(doc, "pid") != _myPid) return;
                }
                File.Delete(_alivePath);
            }
            catch { }
        }

        private static string NormalizeCompactTranscriptPath(string rawPath)
        {
            if (string.IsNullOrEmpty(rawPath)) return null;
            if (rawPath.EndsWith("transcript_full.jsonl", StringComparison.OrdinalIgnoreCase))
            {
                string compact = rawPath.Substring(0, rawPath.Length - "transcript_full.jsonl".Length) + "transcript.jsonl";
                if (File.Exists(compact)) return compact;
            }
            return rawPath;
        }

        private void StartDataWatcher()
        {
            try
            {
                Directory.CreateDirectory(_dataDir);
                _dataWatcher = new FileSystemWatcher(_dataDir, "*.json");
                _dataWatcher.NotifyFilter = NotifyFilters.LastWrite | NotifyFilters.FileName | NotifyFilters.CreationTime;
                _dataWatcher.IncludeSubdirectories = false;
                _dataWatcher.Changed += OnWatcherEvent;
                _dataWatcher.Created += OnWatcherEvent;
                _dataWatcher.Renamed += (s, e) => HandleWatchedFileName(e != null ? e.Name : null);
                _dataWatcher.EnableRaisingEvents = true;
            }
            catch { }
        }

        private void EnsureTranscriptWatcher(string transcriptPath)
        {
            if (string.IsNullOrEmpty(transcriptPath) || !string.IsNullOrEmpty(_cli.SnapshotPath)) return;
            string dir = null;
            try { dir = System.IO.Path.GetDirectoryName(transcriptPath); } catch { }
            if (string.IsNullOrEmpty(dir) || string.Equals(dir, _watchedTranscriptDir, StringComparison.OrdinalIgnoreCase)) return;
            if (!Directory.Exists(dir)) return;

            _watchedTranscriptDir = dir;
            try
            {
                if (_transcriptWatcher != null)
                {
                    _transcriptWatcher.EnableRaisingEvents = false;
                    _transcriptWatcher.Dispose();
                    _transcriptWatcher = null;
                }
                _transcriptWatcher = new FileSystemWatcher(dir, "transcript.jsonl");
                _transcriptWatcher.NotifyFilter = NotifyFilters.LastWrite | NotifyFilters.Size | NotifyFilters.FileName;
                _transcriptWatcher.IncludeSubdirectories = false;
                _transcriptWatcher.Changed += (s, e) => QueueDebouncedRefresh(40);
                _transcriptWatcher.Created += (s, e) => QueueDebouncedRefresh(40);
                _transcriptWatcher.Renamed += (s, e) => QueueDebouncedRefresh(40);
                _transcriptWatcher.EnableRaisingEvents = true;
            }
            catch { }
        }

        private void QueueDebouncedRefresh(int delayMs)
        {
            if (Interlocked.CompareExchange(ref _refreshQueued, 1, 0) == 0)
            {
                ThreadPool.QueueUserWorkItem(_ =>
                {
                    Thread.Sleep(delayMs);
                    Interlocked.Exchange(ref _refreshQueued, 0);
                    RefreshLiveStateAsync();
                });
            }
        }

        private void OnWatcherEvent(object sender, FileSystemEventArgs e)
        {
            HandleWatchedFileName(e != null ? e.Name : null);
        }

        private void HandleWatchedFileName(string name)
        {
            if (string.IsNullOrEmpty(name)) return;
            string low = name.ToLowerInvariant();
            if (low.Contains(".tmp") || low == "overlay-pos.json" || low == "overlay-intent.json" || low == "overlay-alive.json" || low == "usage-index-v2.json") return;

            if (low == "phase.json")
            {
                if (Interlocked.Exchange(ref _phaseEventQueued, 1) == 0)
                {
                    Dispatcher.BeginInvoke(DispatcherPriority.Normal, new Action(() =>
                    {
                        Interlocked.Exchange(ref _phaseEventQueued, 0);
                        PollPhaseFile(DateTime.UtcNow, true);
                    }));
                }
                return;
            }

            if (low == "pricing.json")
            {
                Dispatcher.BeginInvoke(DispatcherPriority.Normal, new Action(() =>
                {
                    SyncPricingImmediate(true);
                }));
                return;
            }

            if (low == "live.json" || low == "ag-usage.json")
            {
                QueueDebouncedRefresh(35);
            }
        }

        private static string ResolveReadPath(string primary, string legacy)
        {
            if (File.Exists(primary)) return primary;
            if (!string.IsNullOrEmpty(legacy) && File.Exists(legacy)) return legacy;
            return primary;
        }

        private static uint QueryLastInputTick()
        {
            try
            {
                var lii = new LASTINPUTINFO { cbSize = (uint)Marshal.SizeOf(typeof(LASTINPUTINFO)) };
                if (GetLastInputInfo(ref lii)) return lii.dwTime;
            }
            catch { }
            return 0;
        }

        private static bool IsMouseCursorHiddenByTyping()
        {
            try
            {
                var ci = new CURSORINFO { cbSize = Marshal.SizeOf(typeof(CURSORINFO)) };
                if (GetCursorInfo(ref ci))
                {
                    return (ci.flags & CURSOR_SHOWING) == 0;
                }
            }
            catch { }
            return false;
        }

        private static string ReadFileShared(string path, int retries = 4)
        {
            for (int i = 0; i < retries; i++)
            {
                try
                {
                    if (!File.Exists(path)) return null;
                    using (var fs = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete))
                    using (var sr = new StreamReader(fs, Encoding.UTF8))
                    {
                        string txt = sr.ReadToEnd();
                        if (!string.IsNullOrWhiteSpace(txt)) return txt;
                    }
                }
                catch { }
                if (i < retries - 1) Thread.Sleep(18);
            }
            return null;
        }

        private bool IsAntigravityHostWindow(IntPtr hwnd)
        {
            if (hwnd == IntPtr.Zero || hwnd == _myHwnd) return false;
            if (!IsWindow(hwnd) || !IsWindowVisible(hwnd) || IsIconic(hwnd)) return false;

            uint pid = 0;
            GetWindowThreadProcessId(hwnd, out pid);
            if (pid == 0 || (int)pid == _myPid) return false;

            try
            {
                string pname = (Process.GetProcessById((int)pid).ProcessName ?? "").ToLowerInvariant();
                if (pname.Contains("antigravitychibioverlay")) return false;
                if (pname.Contains("antigravity")) return true;
                if (pname == "chrome" || pname == "msedge" || pname == "firefox" || pname == "brave" || pname == "opera" || pname == "explorer") return false;
                var sb = new StringBuilder(256);
                if (GetWindowText(hwnd, sb, sb.Capacity) > 0)
                {
                    string title = sb.ToString().ToLowerInvariant();
                    if (title.Contains("antigravity")) return true;
                }
            }
            catch { }

            return false;
        }

        private bool TryGetWindowDipRect(IntPtr hwnd, out Rect dipRect)
        {
            dipRect = Rect.Empty;
            RECT r;
            int hr = DwmGetWindowAttribute(hwnd, DWMWA_EXTENDED_FRAME_BOUNDS, out r, Marshal.SizeOf(typeof(RECT)));
            if (hr != 0)
            {
                if (!GetWindowRect(hwnd, out r)) return false;
            }

            double pxW = r.Right - r.Left;
            double pxH = r.Bottom - r.Top;
            if (pxW < 280 || pxH < 220) return false;

            double scaleX = 1.0, scaleY = 1.0;
            bool gotWpfScale = false;
            try
            {
                PresentationSource src = PresentationSource.FromVisual(this);
                if (src != null && src.CompositionTarget != null)
                {
                    Matrix m = src.CompositionTarget.TransformFromDevice;
                    scaleX = m.M11;
                    scaleY = m.M22;
                    gotWpfScale = true;
                }
            }
            catch { }
            if (!gotWpfScale)
            {
                try
                {
                    using (Drawing.Graphics g = Drawing.Graphics.FromHwnd(hwnd != IntPtr.Zero ? hwnd : IntPtr.Zero))
                    {
                        if (g.DpiX > 0) scaleX = 96.0 / g.DpiX;
                        if (g.DpiY > 0) scaleY = 96.0 / g.DpiY;
                    }
                }
                catch { }
            }

            dipRect = new Rect(r.Left * scaleX, r.Top * scaleY, pxW * scaleX, pxH * scaleY);
            return dipRect.Width >= 280 && dipRect.Height >= 200;
        }

        private bool AnyAntigravityProcessAlive()
        {
            try
            {
                foreach (Process p in Process.GetProcesses())
                {
                    try
                    {
                        if (p.Id == _myPid) continue;
                        string nm = (p.ProcessName ?? "").ToLowerInvariant();
                        if (nm.Contains("antigravity") && !nm.Contains("antigravitychibioverlay")) return true;
                    }
                    catch { }
                    finally { try { p.Dispose(); } catch { } }
                }
            }
            catch { }
            return false;
        }

        private IntPtr FindVisibleAntigravityWindow()
        {
            IntPtr best = IntPtr.Zero;
            double bestArea = 0;
            try
            {
                EnumWindows((hWnd, lParam) =>
                {
                    if (!IsAntigravityHostWindow(hWnd)) return true;
                    RECT r;
                    if (!GetWindowRect(hWnd, out r)) return true;
                    double w = r.Right - r.Left;
                    double h = r.Bottom - r.Top;
                    if (w < 320 || h < 240) return true;
                    double area = w * h;
                    if (area > bestArea)
                    {
                        bestArea = area;
                        best = hWnd;
                    }
                    return true;
                }, IntPtr.Zero);
            }
            catch { }
            return best;
        }

        private IntPtr ResolveForegroundAntigravityWindow(IntPtr fg, DateTime now)
        {
            if (fg != IntPtr.Zero)
            {
                if (IsAntigravityHostWindow(fg))
                {
                    IntPtr r = GetAncestor(fg, GA_ROOT);
                    return (r != IntPtr.Zero && IsAntigravityHostWindow(r)) ? r : fg;
                }

                // Walk cross-process WS_CHILD / owner chain (critical when focus is inside embedded WebView2!)
                IntPtr root = GetAncestor(fg, GA_ROOT);
                if (root != IntPtr.Zero && root != fg && IsAntigravityHostWindow(root)) return root;

                IntPtr rootOwner = GetAncestor(fg, GA_ROOTOWNER);
                if (rootOwner != IntPtr.Zero && rootOwner != fg && IsAntigravityHostWindow(rootOwner)) return rootOwner;

                // Handle out-of-process WebView2 child/popup surface physically hosted inside Antigravity
                uint fgPid = 0;
                GetWindowThreadProcessId(fg, out fgPid);
                if (fgPid != 0 && (int)fgPid != _myPid)
                {
                    try
                    {
                        string pname = (Process.GetProcessById((int)fgPid).ProcessName ?? "").ToLowerInvariant();
                        if (pname == "msedgewebview2")
                        {
                            IntPtr agMain = IsAntigravityHostWindow(_attachedHwnd) ? _attachedHwnd : FindVisibleAntigravityWindow();
                            if (agMain != IntPtr.Zero)
                            {
                                RECT agR, fgR;
                                if (GetWindowRect(agMain, out agR) && GetWindowRect(fg, out fgR))
                                {
                                    int cx = (fgR.Left + fgR.Right) / 2;
                                    int cy = (fgR.Top + fgR.Bottom) / 2;
                                    if (cx >= agR.Left - 16 && cx <= agR.Right + 16 && cy >= agR.Top - 16 && cy <= agR.Bottom + 16)
                                    {
                                        return agMain;
                                    }
                                }
                            }
                        }
                    }
                    catch { }
                }
            }
            else
            {
                // Transient fg == 0 right during process launch or click transition inside Antigravity
                if (_isAttachedVisible && IsAntigravityHostWindow(_attachedHwnd)) return _attachedHwnd;
                if (now <= _launchGraceUntilUtc)
                {
                    return FindVisibleAntigravityWindow();
                }
            }

            if (now <= _launchGraceUntilUtc && fg != IntPtr.Zero && fg == _myHwnd)
            {
                return IsAntigravityHostWindow(_attachedHwnd) ? _attachedHwnd : FindVisibleAntigravityWindow();
            }

            return IntPtr.Zero;
        }

        private void AssertTopmostNoActivate(bool showWindow)
        {
            if (_myHwnd == IntPtr.Zero) return;
            try
            {
                uint flags = SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | (showWindow ? SWP_SHOWWINDOW : 0u);
                SetWindowPos(_myHwnd, HWND_TOPMOST, 0, 0, 0, 0, flags);
            }
            catch { }
        }

        private void TrackAntigravityWindow(DateTime now, bool forceImmediate = false)
        {
            // Fast path: when attached & visible, track DWM bounds at 60 FPS (every 16ms tick) so dragging/resizing Antigravity has zero lag!
            // Slow path: when hidden/unattached, throttle window search to 120ms for 0% background CPU.
            if (!forceImmediate && !_isAttachedVisible && (now - _lastWindowProbeUtc).TotalMilliseconds < 120) return;
            _lastWindowProbeUtc = now;

            if ((now - _lastHostProcCheckUtc).TotalSeconds >= 3.0)
            {
                _lastHostProcCheckUtc = now;
                if (AnyAntigravityProcessAlive()) _lastHostSeenUtc = now;
                else if ((now - _lastHostSeenUtc).TotalSeconds >= 6.0)
                {
                    Close();
                    return;
                }
            }

            IntPtr fg = GetForegroundWindow();
            IntPtr target = IntPtr.Zero;
            _isHostForeground = false;

            IntPtr resolvedHost = ResolveForegroundAntigravityWindow(fg, now);
            if (resolvedHost != IntPtr.Zero)
            {
                _attachedHwnd = resolvedHost;
                target = resolvedHost;
                _isHostForeground = true;
            }
            else if ((fg == _myHwnd || _menuOpen || _dragging) && IsAntigravityHostWindow(_attachedHwnd))
            {
                target = _attachedHwnd;
            }

            if (target == IntPtr.Zero)
            {
                if (_isAttachedVisible)
                {
                    _isAttachedVisible = false;
                    _isRunning = false;
                    Opacity = 0.0;
                    Visibility = Visibility.Hidden;
                }
                return;
            }

            Rect rect;
            if (!TryGetWindowDipRect(target, out rect))
            {
                if (_isAttachedVisible)
                {
                    _isAttachedVisible = false;
                    Opacity = 0.0;
                    Visibility = Visibility.Hidden;
                }
                return;
            }

            _agRect = rect;
            PositionInsideAntigravity();

            if (!_isAttachedVisible)
            {
                _isAttachedVisible = true;
                Visibility = Visibility.Visible;
                Opacity = 1.0;
                AssertTopmostNoActivate(true);
                _lastTopmostAssertUtc = now;
            }
            else if (forceImmediate || (now - _lastTopmostAssertUtc).TotalSeconds >= 1.2)
            {
                if (Opacity < 0.99) Opacity = 1.0;
                if (Visibility != Visibility.Visible) Visibility = Visibility.Visible;
                AssertTopmostNoActivate(false);
                _lastTopmostAssertUtc = now;
            }
        }

        private void PositionInsideAntigravity()
        {
            if (_agRect.IsEmpty || _dragging) return;
            double stageW = Math.Max(STAGE_WIDTH, ActualWidth > 10 ? ActualWidth : STAGE_WIDTH);
            double stageH = Math.Max(180, ActualHeight > 10 ? ActualHeight : 230);

            double minLeft = _agRect.Left + 8;
            double maxLeft = Math.Max(minLeft, _agRect.Right - stageW - 8);
            double minTop = _agRect.Top + 36;
            double maxTop = Math.Max(minTop, _agRect.Bottom - stageH - 8);

            double desiredLeft = _agRect.Right - stageW - _relRight;
            double desiredTop = _agRect.Bottom - stageH - _relBottom;

            double clampedLeft = Clamp(desiredLeft, minLeft, maxLeft);
            double clampedTop = Clamp(desiredTop, minTop, maxTop);

            if (Math.Abs(Left - clampedLeft) > 0.5) Left = clampedLeft;
            if (Math.Abs(Top - clampedTop) > 0.5) Top = clampedTop;
        }

        private static Color ParseHexColor(string hex, Color fallback)
        {
            if (string.IsNullOrEmpty(hex)) return fallback;
            string s = hex.Trim();
            if (s.StartsWith("#")) s = s.Substring(1);
            if (s.Length != 6) return fallback;
            byte r, g, b;
            if (byte.TryParse(s.Substring(0, 2), NumberStyles.HexNumber, CultureInfo.InvariantCulture, out r) &&
                byte.TryParse(s.Substring(2, 2), NumberStyles.HexNumber, CultureInfo.InvariantCulture, out g) &&
                byte.TryParse(s.Substring(4, 2), NumberStyles.HexNumber, CultureInfo.InvariantCulture, out b))
            {
                return Color.FromRgb(r, g, b);
            }
            return fallback;
        }

        private void AddAccessorySpec(string id, string nameVi, double sizeRatio, double seatRatio, double offsetXRatio, double floatAmp)
        {
            var spec = new AccessorySpec
            {
                Id = id,
                NameVi = nameVi,
                SizeRatio = sizeRatio,
                SeatRatio = seatRatio,
                OffsetXRatio = offsetXRatio,
                FloatAmp = floatAmp
            };
            _accessories[id] = spec;
            _accessoryOrder.Add(spec);
        }

        private void AddBubbleTheme(string id, string nameVi, string fill, string burstFill, string stroke, string text, string pillBg, string pillFg, string chipBg, string chipFg)
        {
            var cDef = Color.FromRgb(17, 17, 17);
            var th = new BubbleThemeSpec
            {
                Id = id,
                NameVi = nameVi,
                Fill = ParseHexColor(fill, Colors.White),
                BurstFill = ParseHexColor(burstFill, Colors.White),
                Stroke = ParseHexColor(stroke, cDef),
                Text = ParseHexColor(text, cDef),
                PillBg = ParseHexColor(pillBg, cDef),
                PillFg = ParseHexColor(pillFg, Colors.White),
                ChipBg = ParseHexColor(chipBg, Color.FromRgb(253, 224, 71)),
                ChipFg = ParseHexColor(chipFg, cDef)
            };
            _bubbleThemes[id] = th;
            _bubbleThemeOrder.Add(th);
        }

        private static Dictionary<string, double[]> ParsePoseSocketMap(Dictionary<string, object> rawMap)
        {
            var res = new Dictionary<string, double[]>();
            if (rawMap == null) return res;
            foreach (KeyValuePair<string, object> kv in rawMap)
            {
                IList arr = kv.Value as IList;
                if (arr != null && arr.Count >= 2)
                {
                    try
                    {
                        double sx = Clamp(Convert.ToDouble(arr[0], CultureInfo.InvariantCulture), 0.15, 0.85);
                        double sy = Clamp(Convert.ToDouble(arr[1], CultureInfo.InvariantCulture), 0.0, 0.55);
                        res[kv.Key] = new double[] { sx, sy };
                    }
                    catch { }
                }
            }
            return res;
        }

        private void LoadBuiltInSockets()
        {
            try
            {
                string sockFp = System.IO.Path.Combine(_baseDir, "assets", "sockets.json");
                if (!File.Exists(sockFp)) return;
                string raw = ReadFileShared(sockFp, 2);
                if (string.IsNullOrWhiteSpace(raw)) return;
                var doc = _json.Deserialize<Dictionary<string, object>>(raw);
                if (doc == null) return;
                foreach (KeyValuePair<string, object> kv in doc)
                {
                    var poseMap = kv.Value as Dictionary<string, object>;
                    if (poseMap != null)
                    {
                        _builtInSockets[kv.Key] = ParsePoseSocketMap(poseMap);
                    }
                }
            }
            catch { }
        }

        private void ReloadCustomBotsCatalog()
        {
            var customIds = new List<string>();
            foreach (KeyValuePair<string, BotProfile> kv in _bots)
            {
                if (kv.Value != null && kv.Value.IsCustom) customIds.Add(kv.Key);
            }
            for (int i = 0; i < customIds.Count; i++) _bots.Remove(customIds[i]);
            _customSockets.Clear();

            try
            {
                string root = System.IO.Path.Combine(_dataDir, "custom-bots");
                if (!Directory.Exists(root)) return;
                foreach (string dir in Directory.GetDirectories(root))
                {
                    string folder = System.IO.Path.GetFileName(dir);
                    if (string.IsNullOrEmpty(folder) || !folder.StartsWith("u-")) continue;
                    string metaFp = System.IO.Path.Combine(dir, "meta.json");
                    string idleFp = System.IO.Path.Combine(dir, "idle.png");
                    if (!File.Exists(metaFp) || !File.Exists(idleFp)) continue;
                    string raw = ReadFileShared(metaFp, 2);
                    if (string.IsNullOrWhiteSpace(raw)) continue;
                    var doc = _json.Deserialize<Dictionary<string, object>>(raw);
                    if (doc == null) continue;

                    string id = GetStr(doc, "id").Trim().ToLowerInvariant();
                    if (string.IsNullOrEmpty(id) || !id.StartsWith("u-")) id = folder.ToLowerInvariant();
                    string nm = GetStr(doc, "name").Trim();
                    if (string.IsNullOrEmpty(nm)) nm = "Chibi Tự Tạo";
                    string sub = GetStr(doc, "subtitle").Trim();
                    if (string.IsNullOrEmpty(sub)) sub = "Nhân vật riêng";
                    Color acc = ParseHexColor(GetStr(doc, "accent"), Color.FromRgb(244, 114, 182));
                    string cp = GetStr(doc, "catchphrase").Trim();

                    _bots[id] = new BotProfile
                    {
                        Id = id,
                        Name = nm,
                        SubtitleVi = sub,
                        Accent = acc,
                        IsCustom = true,
                        Catchphrase = cp
                    };

                    if (doc.ContainsKey("sockets") && doc["sockets"] is Dictionary<string, object>)
                    {
                        _customSockets[id] = ParsePoseSocketMap((Dictionary<string, object>)doc["sockets"]);
                    }
                }
            }
            catch { }
        }

        private string NormalizeAccessoryId(string raw)
        {
            if (string.IsNullOrEmpty(raw)) return "none";
            string k = raw.Trim().ToLowerInvariant();
            if (_accessories.ContainsKey(k)) return k;
            if (k == "halo") return "aether-ring";
            if (k == "ufo") return "bit-drone";
            if (k == "crown") return "prism-crystal";
            if (k == "sprout") return "kitsune-flame";
            if (k == "duck") return "pixel-ghost";
            if (k == "beret") return "holo-hud";
            if (k == "devil") return "mecha-wing";
            if (k == "wizard") return "orbital-sat";
            return "none";
        }

        private void InitBotCatalog()
        {
            _bots["shin-croc"] = new BotProfile { Id = "shin-croc", Name = "Shin Cá Sấu", SubtitleVi = "Cá Sấu Hồng Waniyama", Accent = Color.FromRgb(244, 114, 182) };
            _bots["shin-dino"] = new BotProfile { Id = "shin-dino", Name = "Shin Khủng Long", SubtitleVi = "Khủng Long Xanh Rêu", Accent = Color.FromRgb(84, 122, 101) };
            _bots["shin-shiro"] = new BotProfile { Id = "shin-shiro", Name = "Shin & Bạch Tuyết", SubtitleVi = "Áo Đỏ + Bạch Tuyết", Accent = Color.FromRgb(239, 68, 68) };
            _bots["shin-pajama"] = new BotProfile { Id = "shin-pajama", Name = "Shin Siêu Nhân", SubtitleVi = "Pijama + Mũ Siêu Nhân", Accent = Color.FromRgb(245, 158, 11) };
            _bots["anime-yuki"] = new BotProfile { Id = "anime-yuki", Name = "Yuki Cyber", SubtitleVi = "Idol Twintail · Anime SVG", Accent = Color.FromRgb(6, 182, 212) };
            _bots["anime-ren"] = new BotProfile { Id = "anime-ren", Name = "Ren Kitsune", SubtitleVi = "Hồ Ly Đền Thờ · Anime SVG", Accent = Color.FromRgb(244, 63, 94) };

            AddAccessorySpec("none", "Không gắn module", 0.0, 0.0, 0.0, 0.0);
            AddAccessorySpec("bit-drone", "Drone Hộ Vệ MK-II", 0.34, 0.14, -0.31, 4.5);
            AddAccessorySpec("holo-hud", "Màn Hình Radar Code", 0.34, 0.16, 0.32, 3.6);
            AddAccessorySpec("aether-ring", "Vòng Quang Năng", 0.35, -0.14, 0.0, 3.8);
            AddAccessorySpec("kitsune-flame", "Linh Hỏa Hồ Ly", 0.33, 0.15, -0.34, 5.0);
            AddAccessorySpec("pixel-ghost", "Bóng Ma 8-Bit", 0.31, 0.15, 0.31, 4.4);
            AddAccessorySpec("prism-crystal", "Tinh Thể Lăng Kính", 0.33, 0.13, -0.30, 4.2);
            AddAccessorySpec("mecha-wing", "Cánh Quang Cơ Giáp", 0.38, 0.25, 0.28, 3.8);
            AddAccessorySpec("orbital-sat", "Vệ Tinh Viễn Thám", 0.34, 0.11, 0.32, 4.2);

            AddBubbleTheme("manga-classic", "Truyện Tranh Trắng", "#FFFFFF", "#FFFDF7", "#141414", "#111827", "#141414", "#FFFFFF", "#F1F5F9", "#111827");
            AddBubbleTheme("cream-retro", "Giấy Truyện Cổ Điển", "#FFFDF2", "#FEF3C7", "#27130A", "#231108", "#27130A", "#FEF3C7", "#FDE68A", "#27130A");
            AddBubbleTheme("sakura-blush", "Truyện Shoujo Hồng", "#FFF1F5", "#FFE4EC", "#4C0519", "#3B0714", "#4C0519", "#FFE4EC", "#FBCFE8", "#4C0519");
            AddBubbleTheme("mint-soda", "Giấy Bạc Hà", "#F0FDF4", "#DCFCE7", "#064E3B", "#052E16", "#064E3B", "#DCFCE7", "#A7F3D0", "#052E16");
            AddBubbleTheme("cyber-frost", "Đêm Neon", "#0F172A", "#172554", "#38BDF8", "#F8FAFC", "#16243E", "#7DD3FC", "#0EA5E9", "#082F49");

            _poseTiltDeg["idle"] = 0;
            _poseTiltDeg["walk1"] = -4;
            _poseTiltDeg["walk2"] = 4;
            _poseTiltDeg["typing"] = 3;
            _poseTiltDeg["peek"] = 6;
            _poseTiltDeg["thinking"] = -3;
            _poseTiltDeg["working"] = 2;
            _poseTiltDeg["happy"] = -4;
            _poseTiltDeg["alert"] = 0;
            _poseTiltDeg["sleep"] = -6;
            _poseTiltDeg["butt"] = 4;
            _poseTiltDeg["shy"] = -4;

            LoadBuiltInSockets();
            ReloadCustomBotsCatalog();
        }

        private BitmapImage EnsureAccessoryBitmap(string accId)
        {
            if (string.IsNullOrEmpty(accId) || accId == "none") return null;
            BitmapImage cached;
            if (_accBitmaps.TryGetValue(accId, out cached)) return cached;
            string fp = System.IO.Path.Combine(_baseDir, "assets", "accessories", accId + ".png");
            if (!File.Exists(fp)) return null;
            try
            {
                var bmp = new BitmapImage();
                bmp.BeginInit();
                bmp.CacheOption = BitmapCacheOption.OnLoad;
                bmp.DecodePixelWidth = 140;
                bmp.UriSource = new Uri(fp, UriKind.Absolute);
                bmp.EndInit();
                bmp.Freeze();
                _accBitmaps[accId] = bmp;
                return bmp;
            }
            catch { return null; }
        }

        private double[] ResolveCrownSocket(string botId, string pose)
        {
            Dictionary<string, double[]> map;
            double[] pt;
            if (_customSockets.TryGetValue(botId, out map) && map != null)
            {
                if (map.TryGetValue(pose, out pt) && pt != null && pt.Length >= 2) return pt;
                if (map.TryGetValue("idle", out pt) && pt != null && pt.Length >= 2) return pt;
            }
            if (_builtInSockets.TryGetValue(botId, out map) && map != null)
            {
                if (map.TryGetValue(pose, out pt) && pt != null && pt.Length >= 2) return pt;
                if (map.TryGetValue("idle", out pt) && pt != null && pt.Length >= 2) return pt;
            }
            if (_builtInSockets.TryGetValue("shin-croc", out map) && map != null)
            {
                if (map.TryGetValue(pose, out pt) && pt != null && pt.Length >= 2) return pt;
            }
            return new double[] { 0.52, 0.06 };
        }

        private void EnsureBotSpritesLoaded(string botIdRaw)
        {
            string botId = NormalizeBotId(botIdRaw);
            if (_loadedSpriteBot == botId && _sprites.ContainsKey(botId + ":idle")) return;

            if (_spriteImg != null) _spriteImg.Source = null;
            _sprites.Clear();

            string botDir = botId.StartsWith("u-")
                ? System.IO.Path.Combine(_dataDir, "custom-bots", botId)
                : System.IO.Path.Combine(_baseDir, "assets", botId);
            if (!Directory.Exists(botDir))
            {
                botId = "shin-croc";
                botDir = System.IO.Path.Combine(_baseDir, "assets", botId);
            }

            foreach (string st in STATES)
            {
                string fp = System.IO.Path.Combine(botDir, st + ".png");
                if (!File.Exists(fp)) continue;
                try
                {
                    var bmp = new BitmapImage();
                    bmp.BeginInit();
                    bmp.CacheOption = BitmapCacheOption.OnLoad;
                    bmp.DecodePixelWidth = 240;
                    bmp.UriSource = new Uri(fp, UriKind.Absolute);
                    bmp.EndInit();
                    bmp.Freeze();
                    _sprites[botId + ":" + st] = bmp;
                }
                catch { }
            }

            bool wasSwitch = !string.IsNullOrEmpty(_loadedSpriteBot) && _loadedSpriteBot != botId;
            _loadedSpriteBot = botId;
            if (wasSwitch)
            {
                try { GC.Collect(1, GCCollectionMode.Optimized); } catch { }
            }
        }

        private string NormalizeBotId(string raw)
        {
            if (string.IsNullOrEmpty(raw)) return "shin-croc";
            string k = raw.Trim().ToLowerInvariant();
            for (int i = 0; i < BOT_IDS.Length; i++) if (BOT_IDS[i] == k) return k;
            if (k == "bubu") return "shin-dino";
            if (k == "mochi") return "shin-shiro";
            if (k == "kapi") return "shin-pajama";
            if (k.StartsWith("u-"))
            {
                if (!_bots.ContainsKey(k)) ReloadCustomBotsCatalog();
                if (_bots.ContainsKey(k)) return k;
            }
            return "shin-croc";
        }

        private static string HumanModelLabel(string rawModel)
        {
            if (string.IsNullOrEmpty(rawModel)) return "Model";
            string low = rawModel.Trim().ToLowerInvariant();
            if (low.Contains("gemini-4-carbon")) return "Gemini 4 Carbon";
            if (low.Contains("gemini-4-neon")) return "Gemini 4 Neon";
            if (low.Contains("gemini-4-hydrogen")) return "Gemini 4 Hydrogen";
            if (low.Contains("gemini-4-argon")) return "Gemini 4 Argon";
            if (low.Contains("gemini-3.8") || low.Contains("gemini-3-8")) return "Gemini 3.8 Flash";
            if (low.Contains("gemini-3.1") || low.Contains("gemini-3-1")) return "Gemini 3.1 Pro";
            if (low.Contains("claude-opus-5")) return "Claude Opus 5.5";
            if (low.Contains("claude-sonnet-5")) return "Claude Sonnet 5.5";
            if (low.Contains("claude-opus-4")) return "Claude Opus 4.6";
            if (low.Contains("claude-sonnet-4")) return "Claude Sonnet 4.6";
            return rawModel;
        }

        private void LoadOverlayPos()
        {
            try
            {
                string fp = ResolveReadPath(_posPath, _legacyPosPath);
                string raw = ReadFileShared(fp, 2);
                if (string.IsNullOrWhiteSpace(raw)) return;
                var d = _json.Deserialize<Dictionary<string, object>>(raw);
                if (d == null) return;
                if (d.ContainsKey("relRight")) _relRight = Clamp(Convert.ToDouble(d["relRight"], CultureInfo.InvariantCulture), 8, 2000);
                if (d.ContainsKey("relBottom")) _relBottom = Clamp(Convert.ToDouble(d["relBottom"], CultureInfo.InvariantCulture), 6, 1200);
            }
            catch { }
        }

        private void SaveOverlayPos()
        {
            try
            {
                Directory.CreateDirectory(_dataDir);
                var data = new Dictionary<string, object>
                {
                    { "relRight", Math.Round(_relRight) },
                    { "relBottom", Math.Round(_relBottom) }
                };
                string tmp = _posPath + ".tmp." + _myPid;
                File.WriteAllText(tmp, _json.Serialize(data), Encoding.UTF8);
                File.Copy(tmp, _posPath, true);
                try { File.Delete(tmp); } catch { }
            }
            catch { }
        }

        // Two-way right-click menu sync via overlay-intent.json (NEVER touches _pricingPath!)
        private void WriteOverlayIntent(string key, object val)
        {
            try
            {
                Directory.CreateDirectory(_dataDir);
                Dictionary<string, object> doc = null;
                if (File.Exists(_intentPath))
                {
                    string existingRaw = ReadFileShared(_intentPath, 2);
                    if (!string.IsNullOrWhiteSpace(existingRaw))
                    {
                        doc = _json.Deserialize<Dictionary<string, object>>(existingRaw);
                    }
                }
                if (doc == null) doc = new Dictionary<string, object>();
                doc[key] = val;
                long unixMs = (long)(DateTime.UtcNow - new DateTime(1970, 1, 1, 0, 0, 0, DateTimeKind.Utc)).TotalMilliseconds;
                doc["updatedAtMs"] = unixMs;

                string tmp = _intentPath + ".tmp." + _myPid;
                File.WriteAllText(tmp, _json.Serialize(doc), Encoding.UTF8);
                File.Copy(tmp, _intentPath, true);
                try { File.Delete(tmp); } catch { }
            }
            catch { }
        }

        // STRICTLY READ-ONLY on pricing.json — NEVER writes a byte!
        private bool ReadPricingReadOnly(bool initial)
        {
            bool changed = false;
            try
            {
                string fp = ResolveReadPath(_pricingPath, _legacyPricingPath);
                if (!File.Exists(fp)) return false;
                DateTime wt = File.GetLastWriteTimeUtc(fp);
                if (!initial && wt <= _lastPricingWriteUtc) return false;

                string raw = ReadFileShared(fp, 3);
                if (string.IsNullOrWhiteSpace(raw)) return false;
                var doc = _json.Deserialize<Dictionary<string, object>>(raw);
                if (doc == null || !doc.ContainsKey("settings")) return false;
                _lastPricingWriteUtc = wt;
                var settings = doc["settings"] as Dictionary<string, object>;
                if (settings == null) return false;
                if (settings.ContainsKey("quotaGuard") && settings["quotaGuard"] is Dictionary<string, object>)
                {
                    var qg = (Dictionary<string, object>)settings["quotaGuard"];
                    string gm = GetStr(qg, "mode").Trim().ToLowerInvariant();
                    if ((gm == "off" || gm == "smart" || gm == "strict") && gm != _quotaGuardMode)
                    {
                        _quotaGuardMode = gm;
                        changed = true;
                    }
                }
                if (!settings.ContainsKey("pet")) return changed;
                var pet = settings["pet"] as Dictionary<string, object>;
                if (pet == null) return changed;

                string nextBot = NormalizeBotId(GetStr(pet, "skin"));
                if (nextBot != _activeBot) { _activeBot = nextBot; changed = true; }

                string nextAcc = NormalizeAccessoryId(GetStr(pet, "accessory"));
                if (nextAcc != _accessory) { _accessory = nextAcc; changed = true; }

                if (pet.ContainsKey("accOffsetX"))
                {
                    double ox = Clamp(Convert.ToDouble(pet["accOffsetX"], CultureInfo.InvariantCulture), -0.5, 0.5);
                    if (Math.Abs(ox - _accOffsetX) > 0.002) { _accOffsetX = ox; changed = true; }
                }
                if (pet.ContainsKey("accOffsetY"))
                {
                    double oy = Clamp(Convert.ToDouble(pet["accOffsetY"], CultureInfo.InvariantCulture), -0.4, 0.4);
                    if (Math.Abs(oy - _accOffsetY) > 0.002) { _accOffsetY = oy; changed = true; }
                }
                if (pet.ContainsKey("accScale"))
                {
                    double asc = Clamp(Convert.ToDouble(pet["accScale"], CultureInfo.InvariantCulture), 0.6, 1.5);
                    if (Math.Abs(asc - _accScale) > 0.009) { _accScale = asc; changed = true; }
                }

                string nextFx = GetStr(pet, "fxStyle").Trim().ToLowerInvariant();
                if (nextFx != "hearts" && nextFx != "stars" && nextFx != "bolts" && nextFx != "sakura" && nextFx != "coins") nextFx = "bolts";
                if (nextFx != _fxStyle) { _fxStyle = nextFx; changed = true; }

                string nextTheme = GetStr(pet, "bubbleTheme").Trim().ToLowerInvariant();
                if (string.IsNullOrEmpty(nextTheme) || !_bubbleThemes.ContainsKey(nextTheme)) nextTheme = "manga-classic";
                if (nextTheme != _bubbleTheme) { _bubbleTheme = nextTheme; changed = true; }

                string nextAura = GetStr(pet, "auraStyle").Trim().ToLowerInvariant();
                if (nextAura != "soft" && nextAura != "ring" && nextAura != "prism" && nextAura != "off") nextAura = "soft";
                if (nextAura != _auraStyle) { _auraStyle = nextAura; changed = true; }

                string nextCn = GetStr(pet, "customName").Trim();
                if (nextCn.Length > 24) nextCn = nextCn.Substring(0, 24);
                if (nextCn != _customName) { _customName = nextCn; changed = true; }

                string nextCp = GetStr(pet, "customCatchphrase").Trim();
                if (nextCp.Length > 80) nextCp = nextCp.Substring(0, 80);
                if (nextCp != _customCatchphrase) { _customCatchphrase = nextCp; changed = true; }

                if (pet.ContainsKey("scale"))
                {
                    double sc = Clamp(Convert.ToDouble(pet["scale"], CultureInfo.InvariantCulture), 0.6, 1.5);
                    if (Math.Abs(sc - _scale) > 0.009) { _scale = sc; changed = true; }
                }
                if (pet.ContainsKey("showBubble"))
                {
                    bool sb = Convert.ToBoolean(pet["showBubble"]);
                    if (sb != _showBubble) { _showBubble = sb; changed = true; }
                }
                if (pet.ContainsKey("roamEnabled"))
                {
                    bool rm = Convert.ToBoolean(pet["roamEnabled"]);
                    if (rm != _roamEnabled) { _roamEnabled = rm; changed = true; }
                }
                if (!initial)
                {
                    bool petEnabled = !pet.ContainsKey("enabled") || Convert.ToBoolean(pet["enabled"]);
                    string petMode = GetStr(pet, "mode").ToLowerInvariant();
                    if (!petEnabled || petMode == "panel")
                    {
                        _shouldCloseFromPricing = true;
                    }
                }
            }
            catch { }
            return changed;
        }

        private void SyncPricingImmediate(bool forceReload)
        {
            if (forceReload) _lastPricingWriteUtc = DateTime.MinValue;
            if (!ReadPricingReadOnly(false)) return;
            if (_shouldCloseFromPricing)
            {
                Close();
                return;
            }
            EnsureBotSpritesLoaded(_activeBot);
            ApplyScale();
            _lastRenderedSpriteKey = "";
            _lastAccRenderKey = "";
            _lastRenderedBubbleKey = "";
            if (_avatarHost != null)
            {
                var rebuiltMenu = BuildContextMenu();
                _avatarHost.ContextMenu = rebuiltMenu;
                if (_bubbleHost != null) _bubbleHost.ContextMenu = rebuiltMenu;
            }
            SpawnParticles(false);
            ApplySpriteAndText();
        }

        private void ResetTypingState()
        {
            _typingStreak = 0;
            _typingBurstStartUtc = DateTime.MinValue;
            _typingUntil = DateTime.MinValue;
            _typingPeekPending = false;
            _peekUntil = DateTime.MinValue;
        }

        private void PollPhaseFile(DateTime now, bool fromWatcher)
        {
            if (!fromWatcher && (now - _lastPhasePollUtc).TotalMilliseconds < 1500) return;
            _lastPhasePollUtc = now;

            string fp = ResolveReadPath(_phasePath, _legacyPhasePath);
            if (!File.Exists(fp)) return;

            try
            {
                DateTime wt = File.GetLastWriteTimeUtc(fp);
                if (!fromWatcher && wt <= _lastPhaseWriteUtc) return;

                string raw = ReadFileShared(fp, 2);
                if (string.IsNullOrWhiteSpace(raw)) return;
                var doc = _json.Deserialize<Dictionary<string, object>>(raw);
                if (doc == null) return;
                _lastPhaseWriteUtc = wt;

                string tp = NormalizeCompactTranscriptPath(GetStr(doc, "transcriptPath"));
                if (!string.IsNullOrEmpty(tp) && File.Exists(tp))
                {
                    _activeTranscriptPath = tp;
                    EnsureTranscriptWatcher(tp);
                }

                long nowUnixMs = (long)(now - new DateTime(1970, 1, 1, 0, 0, 0, DateTimeKind.Utc)).TotalMilliseconds;

                long reqRev = (long)GetDouble(doc, "requiredOverlayRev");
                if (reqRev > OVERLAY_REV)
                {
                    Close();
                    return;
                }

                long prSyncMs = (long)GetDouble(doc, "pricingUpdatedAtMs");
                if (prSyncMs > _lastPricingSyncMs)
                {
                    _lastPricingSyncMs = prSyncMs;
                    SyncPricingImmediate(true);
                    if (_shouldCloseFromPricing) return;
                }

                // 0. Explicit wake signal when user toggles "Hiện Shin Chibi" ON inside Token Cost WebView2
                long wakeMs = (long)GetDouble(doc, "wakeOverlayAtMs");
                if (wakeMs > _lastWakeOverlayMs && (nowUnixMs - wakeMs) <= 4000)
                {
                    _lastWakeOverlayMs = wakeMs;
                    _launchGraceUntilUtc = now.AddSeconds(3.0);
                    TrackAntigravityWindow(now, true);
                }

                // 0b. Reload custom Chibi catalog when user creates/edits/deletes a custom character
                long cbMs = (long)GetDouble(doc, "customBotsUpdatedAtMs");
                if (cbMs > _lastCustomBotsMs)
                {
                    _lastCustomBotsMs = cbMs;
                    ReloadCustomBotsCatalog();
                    if (_activeBot.StartsWith("u-"))
                    {
                        _loadedSpriteBot = "";
                        if (!_bots.ContainsKey(_activeBot)) _activeBot = "shin-croc";
                        EnsureBotSpritesLoaded(_activeBot);
                    }
                    _lastRenderedSpriteKey = "";
                    _lastAccRenderKey = "";
                    _lastRenderedBubbleKey = "";
                    if (_avatarHost != null)
                    {
                        var rebuiltMenu = BuildContextMenu();
                        _avatarHost.ContextMenu = rebuiltMenu;
                        if (_bubbleHost != null) _bubbleHost.ContextMenu = rebuiltMenu;
                    }
                    ApplySpriteAndText();
                }

                // 1. Live pose preview triggered from Settings 12-pose cards
                string prevPose = GetStr(doc, "previewPose").Trim().ToLowerInvariant();
                long prevNonce = (long)GetDouble(doc, "previewNonce");
                long prevUntilMs = (long)GetDouble(doc, "previewUntilMs");
                if (!string.IsNullOrEmpty(prevPose) && prevNonce > _lastPreviewNonce && prevUntilMs > nowUnixMs)
                {
                    for (int i = 0; i < STATES.Length; i++)
                    {
                        if (STATES[i] == prevPose)
                        {
                            _lastPreviewNonce = prevNonce;
                            _manualPose = prevPose;
                            _manualPoseUntil = now.AddMilliseconds(Clamp(prevUntilMs - nowUnixMs, 1000, 15000));
                            _clickPose = null;
                            ResetTypingState();
                            _buttUntil = DateTime.MinValue;
                            _dialogueSeed++;
                            _lastRenderedSpriteKey = "";
                            _lastRenderedBubbleKey = "";
                            if (prevPose == "happy" || prevPose == "shy") SpawnParticles(true);
                            else if (prevPose == "butt") SpawnParticles(false);
                            break;
                        }
                    }
                }

                // 1b. Live draft typing synced from Token Cost Prompt Tightener / Calculator
                long typingNonce = (long)GetDouble(doc, "typingNonce");
                long typingUntilMs = (long)GetDouble(doc, "typingUntilMs");
                if (typingNonce > _lastTypingNonce && typingUntilMs > nowUnixMs)
                {
                    _lastTypingNonce = typingNonce;
                    string curSt = (_live != null && !string.IsNullOrEmpty(_live.State)) ? _live.State : "idle";
                    if (curSt != "working" && curSt != "thinking" && curSt != "happy")
                    {
                        _uiDraftTipVi = null;
                        _uiDraftBubbleKind = null;
                        if (doc.ContainsKey("typingDraft") && doc["typingDraft"] is Dictionary<string, object>)
                        {
                            var td = (Dictionary<string, object>)doc["typingDraft"];
                            _uiDraftTipVi = GetStr(td, "tipVi");
                            _uiDraftBubbleKind = GetStr(td, "bubbleKind");
                        }
                        _buttUntil = DateTime.MinValue;
                        _peekUntil = DateTime.MinValue;
                        _typingUntil = now.AddSeconds(1.55);
                        _typingPeekPending = true;
                        _dialogueSeed++;
                        ApplySpriteAndText();
                    }
                }

                // 2. Deterministic hook FSM (`thinking`, `working`, `done_happy`, `alert`, `idle`)
                long seq = (long)GetDouble(doc, "seq");
                if (seq > 0) _lastPhaseSeq = seq;
                string ph = GetStr(doc, "phase").Trim().ToLowerInvariant();
                long phMs = (long)GetDouble(doc, "updatedAtMs");
                long happyUntilMs = (long)GetDouble(doc, "happyUntilMs");
                long alertUntilMs = (long)GetDouble(doc, "alertUntilMs");
                double ageSec = phMs > 0 ? Math.Max(0, (nowUnixMs - phMs) / 1000.0) : Math.Max(0, (now - wt).TotalSeconds);

                if (!string.IsNullOrEmpty(ph) && _live != null)
                {
                    string prevState = _live.State ?? "idle";
                    string tool = GetStr(doc, "activeTool");
                    string model = GetStr(doc, "modelName");
                    string err = GetStr(doc, "error");
                    int tCount = (int)Math.Round(GetDouble(doc, "turnToolCount"));
                    int ltSteps = (int)Math.Round(GetDouble(doc, "lastTurnSteps"));
                    double ltVnd = GetDouble(doc, "lastTurnCostVnd");

                    _live.TurnToolCount = Math.Max(0, tCount);
                    if (!string.IsNullOrEmpty(tool)) _live.LastTool = tool;
                    else if (ph == "thinking" && tCount == 0) _live.LastTool = "";
                    if (ltSteps > 0) _live.LastTurnSteps = ltSteps;
                    if (ltVnd >= 0 && doc.ContainsKey("lastTurnCostVnd")) _live.LastTurnCostVnd = ltVnd;
                    if (!string.IsNullOrEmpty(model))
                    {
                        _live.Model = model;
                        _live.ModelLabel = HumanModelLabel(model);
                    }

                    bool isTurnActive = doc.ContainsKey("turnActive") ? Convert.ToBoolean(doc["turnActive"]) : (ph == "thinking" || ph == "working");

                    if (isTurnActive && ageSec <= 180.0)
                    {
                        _happyUntilUtc = DateTime.MinValue;
                        _alertUntilUtc = DateTime.MinValue;
                        if (ph == "working" || (ph == "thinking" && seq > 0 && _transcriptPromotedSeq == seq))
                        {
                            _live.State = "working";
                            if (_live.TurnToolCount < 1) _live.TurnToolCount = 1;
                        }
                        else
                        {
                            _live.State = "thinking";
                        }
                        _live.ErrorText = "";
                    }
                    else
                    {
                        if (ph == "alert" && (nowUnixMs < alertUntilMs || ageSec <= 10.0))
                        {
                            _live.State = "alert";
                            _live.ErrorText = string.IsNullOrEmpty(err) ? "active_error" : err;
                            double remMs = alertUntilMs > nowUnixMs ? (alertUntilMs - nowUnixMs) : Math.Max(500, (10.0 - ageSec) * 1000.0);
                            _alertUntilUtc = now.AddMilliseconds(Clamp(remMs, 500, 12000));
                        }
                        else if (ph == "done_happy" && nowUnixMs < happyUntilMs)
                        {
                            _live.State = "happy";
                            _live.ErrorText = "";
                            _happyUntilUtc = now.AddMilliseconds(Clamp(happyUntilMs - nowUnixMs, 300, 8000));
                        }
                        else if (ageSec >= 300.0)
                        {
                            _live.State = "sleep";
                            _live.ErrorText = "";
                        }
                        else
                        {
                            _live.State = "idle";
                            _live.ErrorText = "";
                        }
                    }

                    if (_live.State != prevState)
                    {
                        if (_live.State == "thinking" || _live.State == "working")
                        {
                            ResetTypingState();
                            _buttUntil = DateTime.MinValue;
                        }
                        else if (_live.State == "happy")
                        {
                            ResetTypingState();
                            _buttUntil = DateTime.MinValue;
                            SpawnParticles(false);
                        }
                        _dialogueSeed++;
                    }
                    ApplySpriteAndText();
                }
            }
            catch { }
        }

        private void ApplyCliOverrides()
        {
            if (!string.IsNullOrEmpty(_cli.BotOverride)) _activeBot = NormalizeBotId(_cli.BotOverride);
            if (!string.IsNullOrEmpty(_cli.PoseOverride))
            {
                string p = _cli.PoseOverride.Trim().ToLowerInvariant();
                for (int i = 0; i < STATES.Length; i++) if (STATES[i] == p) { _manualPose = p; _manualPoseUntil = DateTime.MaxValue; break; }
            }
            if (!string.IsNullOrEmpty(_cli.AccOverride))
            {
                string ao = NormalizeAccessoryId(_cli.AccOverride);
                if (_accessories.ContainsKey(ao)) _accessory = ao;
            }
            if (!string.IsNullOrEmpty(_cli.ThemeOverride))
            {
                string to = _cli.ThemeOverride.Trim().ToLowerInvariant();
                if (_bubbleThemes.ContainsKey(to)) _bubbleTheme = to;
            }
            if (!string.IsNullOrEmpty(_cli.AuraOverride))
            {
                string au = _cli.AuraOverride.Trim().ToLowerInvariant();
                if (au == "soft" || au == "ring" || au == "prism" || au == "off") _auraStyle = au;
            }
            if (!string.IsNullOrEmpty(_cli.BubbleOverride) || !string.IsNullOrEmpty(_cli.TextOverride)) _showBubble = true;
        }

        private FontFamily LoadComicFont(bool bold)
        {
            try
            {
                string fontsDir = System.IO.Path.Combine(_baseDir, "assets", "fonts");
                if (Directory.Exists(fontsDir))
                {
                    string uriStr = new Uri(fontsDir + System.IO.Path.DirectorySeparatorChar).AbsoluteUri;
                    return new FontFamily(
                        new Uri(uriStr, UriKind.Absolute),
                        bold
                            ? "./#Mali, ./#Mali SemiBold, Comic Sans MS, Segoe Print"
                            : "./#Mali SemiBold, ./#Mali, Comic Sans MS, Segoe Print");
                }
            }
            catch { }
            return new FontFamily("Comic Sans MS, Segoe Print, Segoe UI");
        }

        private void BuildUi()
        {
            _comicFont = LoadComicFont(false);
            _comicBoldFont = LoadComicFont(true);

            _shell = new Border { Background = Brushes.Transparent, Padding = new Thickness(12, 32, 12, 4) };
            _root = new Grid { Width = STAGE_WIDTH, HorizontalAlignment = HorizontalAlignment.Center };
            _root.RowDefinitions.Add(new RowDefinition { Height = GridLength.Auto });
            _root.RowDefinitions.Add(new RowDefinition { Height = GridLength.Auto });

            _bubbleHost = new Grid
            {
                HorizontalAlignment = HorizontalAlignment.Center,
                Margin = new Thickness(0, 0, 0, 10),
                ClipToBounds = false
            };

            _bubbleShadowPath = new System.Windows.Shapes.Path
            {
                Fill = new SolidColorBrush(Color.FromArgb(62, 17, 24, 39)),
                RenderTransform = new TranslateTransform(2.4, 3.2),
                IsHitTestVisible = false
            };
            _bubblePath = new System.Windows.Shapes.Path
            {
                Fill = new SolidColorBrush(Colors.White),
                Stroke = new SolidColorBrush(Color.FromRgb(20, 20, 20)),
                StrokeThickness = 2.35,
                StrokeLineJoin = PenLineJoin.Round,
                IsHitTestVisible = false
            };
            _thoughtDot1 = new Ellipse { Width = 10, Height = 10, StrokeThickness = 2.1, Visibility = Visibility.Collapsed, IsHitTestVisible = false };
            _thoughtDot2 = new Ellipse { Width = 6.5, Height = 6.5, StrokeThickness = 2.0, Visibility = Visibility.Collapsed, IsHitTestVisible = false };

            _topPill = new Border { Visibility = Visibility.Collapsed };
            _costPill = new Border { Visibility = Visibility.Collapsed };
            _costLbl = new TextBlock();
            _statusDot = new Ellipse();
            _statusLbl = new TextBlock();

            _bubbleContent = new StackPanel
            {
                MinWidth = 154,
                MaxWidth = 222,
                VerticalAlignment = VerticalAlignment.Top,
                Margin = new Thickness(16, 12, 16, 22)
            };
            _bubbleContent.SizeChanged += (s, e) => UpdateBubbleGeometry();

            _msgLbl = new TextBlock
            {
                Text = "Đồng bộ dữ liệu thực từ Token Cost...",
                Foreground = new SolidColorBrush(Color.FromRgb(17, 24, 39)),
                FontFamily = _comicFont,
                FontSize = 12.6,
                FontWeight = FontWeights.Normal,
                TextWrapping = TextWrapping.Wrap,
                TextAlignment = TextAlignment.Center,
                LineHeight = 18.0
            };
            _bubbleContent.Children.Add(_msgLbl);

            _bubbleBackdrop = new Canvas { Width = 0, Height = 0, HorizontalAlignment = HorizontalAlignment.Left, VerticalAlignment = VerticalAlignment.Top, ClipToBounds = false, IsHitTestVisible = false };
            _bubbleBackdrop.Children.Add(_bubbleShadowPath);
            _bubbleBackdrop.Children.Add(_bubblePath);
            _bubbleBackdrop.Children.Add(_thoughtDot1);
            _bubbleBackdrop.Children.Add(_thoughtDot2);

            _bubbleHost.Children.Add(_bubbleBackdrop);
            _bubbleHost.Children.Add(_bubbleContent);

            Grid.SetRow(_bubbleHost, 0);
            _root.Children.Add(_bubbleHost);

            _avatarHost = new Grid { HorizontalAlignment = HorizontalAlignment.Center, Cursor = Cursors.Hand, Background = Brushes.Transparent };
            _avatarHost.MouseEnter += (s, e) =>
            {
                _isHovered = true;
                if (_live != null && _live.State == "working") ApplySpriteAndText();
            };
            _avatarHost.MouseLeave += (s, e) =>
            {
                _isHovered = false;
                if (_live != null && _live.State == "working") ApplySpriteAndText();
            };

            _auraShadow = new DropShadowEffect { Color = Color.FromRgb(43, 29, 25), BlurRadius = 14, ShadowDepth = 3, Opacity = 0.28 };
            _flipScale = new ScaleTransform(1, 1);
            _animScale = new ScaleTransform(1, 1);
            _animRotate = new RotateTransform(0);
            _animTranslate = new TranslateTransform(0, 0);
            var tg = new TransformGroup();
            tg.Children.Add(_flipScale);
            tg.Children.Add(_animScale);
            tg.Children.Add(_animRotate);
            tg.Children.Add(_animTranslate);

            _spriteImg = new Image { Stretch = Stretch.Uniform };
            RenderOptions.SetBitmapScalingMode(_spriteImg, BitmapScalingMode.HighQuality);

            _accRotate = new RotateTransform(0);
            _accBobTranslate = new TranslateTransform(0, 0);
            var accTg = new TransformGroup();
            accTg.Children.Add(_accRotate);
            accTg.Children.Add(_accBobTranslate);

            _accImg = new Image
            {
                Stretch = Stretch.Uniform,
                IsHitTestVisible = false,
                Visibility = Visibility.Collapsed,
                RenderTransformOrigin = new Point(0.5, 0.92),
                RenderTransform = accTg
            };
            RenderOptions.SetBitmapScalingMode(_accImg, BitmapScalingMode.HighQuality);

            _charStage = new Canvas
            {
                HorizontalAlignment = HorizontalAlignment.Center,
                VerticalAlignment = VerticalAlignment.Center,
                ClipToBounds = false,
                RenderTransformOrigin = new Point(0.5, 1.0),
                RenderTransform = tg,
                Effect = _auraShadow
            };
            Canvas.SetLeft(_spriteImg, 0);
            Canvas.SetTop(_spriteImg, 0);
            Panel.SetZIndex(_spriteImg, 2);
            Panel.SetZIndex(_accImg, 4);
            _charStage.Children.Add(_spriteImg);
            _charStage.Children.Add(_accImg);

            _auraRotate = new RotateTransform(0);
            _auraDisc = new Ellipse
            {
                HorizontalAlignment = HorizontalAlignment.Center,
                VerticalAlignment = VerticalAlignment.Bottom,
                Margin = new Thickness(0, 0, 0, 2),
                IsHitTestVisible = false,
                RenderTransformOrigin = new Point(0.5, 0.5),
                RenderTransform = _auraRotate
            };

            _fxCanvas = new Canvas { IsHitTestVisible = false, ClipToBounds = false };
            _avatarHost.Children.Add(_auraDisc);
            _avatarHost.Children.Add(_charStage);
            _avatarHost.Children.Add(_fxCanvas);

            _avatarHost.MouseLeftButtonDown += OnAvatarMouseDown;
            _avatarHost.MouseMove += OnAvatarMouseMove;
            _avatarHost.MouseLeftButtonUp += OnAvatarMouseUp;
            var initMenu = BuildContextMenu();
            _avatarHost.ContextMenu = initMenu;
            _bubbleHost.ContextMenu = initMenu;

            Grid.SetRow(_avatarHost, 1);
            _root.Children.Add(_avatarHost);

            _shell.Child = _root;
            ApplyScale();
            Content = _shell;
        }

        private void ApplyScale()
        {
            double px = Math.Round(152 * _scale);
            _avatarHost.Width = px;
            _avatarHost.Height = px;
            _charStage.Width = px;
            _charStage.Height = px;
            _spriteImg.Width = px;
            _spriteImg.Height = px;
            _auraDisc.Width = Math.Round(px * 0.72);
            _auraDisc.Height = Math.Round(px * 0.20);
            _fxCanvas.Width = px;
            _fxCanvas.Height = px;
            _lastAccRenderKey = "";
            UpdateAuraVisual();
        }

        private void UpdateAuraVisual()
        {
            if (_auraDisc == null || _auraShadow == null) return;
            BotProfile prof = GetActiveProfile();
            if (_auraStyle == "off")
            {
                _auraDisc.Visibility = Visibility.Collapsed;
                _auraShadow.Opacity = 0.14;
                return;
            }
            _auraShadow.Opacity = 0.28;
            _auraDisc.Visibility = Visibility.Visible;
            if (_auraStyle == "ring")
            {
                _auraDisc.Fill = new SolidColorBrush(Color.FromArgb(46, prof.Accent.R, prof.Accent.G, prof.Accent.B));
                _auraDisc.Stroke = new SolidColorBrush(Color.FromArgb(205, prof.Accent.R, prof.Accent.G, prof.Accent.B));
                _auraDisc.StrokeThickness = 2.0;
            }
            else if (_auraStyle == "prism")
            {
                var rg = new RadialGradientBrush();
                rg.GradientStops.Add(new GradientStop(Color.FromArgb(128, 56, 189, 248), 0.0));
                rg.GradientStops.Add(new GradientStop(Color.FromArgb(105, 168, 85, 247), 0.42));
                rg.GradientStops.Add(new GradientStop(Color.FromArgb(68, 244, 114, 182), 0.72));
                rg.GradientStops.Add(new GradientStop(Color.FromArgb(0, 244, 114, 182), 1.0));
                _auraDisc.Fill = rg;
                _auraDisc.Stroke = null;
                _auraDisc.StrokeThickness = 0;
            }
            else
            {
                var rg = new RadialGradientBrush();
                rg.GradientStops.Add(new GradientStop(Color.FromArgb(92, prof.Accent.R, prof.Accent.G, prof.Accent.B), 0.0));
                rg.GradientStops.Add(new GradientStop(Color.FromArgb(0, prof.Accent.R, prof.Accent.G, prof.Accent.B), 1.0));
                _auraDisc.Fill = rg;
                _auraDisc.Stroke = null;
                _auraDisc.StrokeThickness = 0;
            }
        }

        private ContextMenu BuildContextMenu()
        {
            var cm = new ContextMenu();
            cm.Opened += (s, e) => { _menuOpen = true; };
            cm.Closed += (s, e) => { _menuOpen = false; };

            var miBot = new MenuItem { Header = "Đổi nhân vật Chibi" };
            foreach (string bid in BOT_IDS)
            {
                string targetId = bid;
                BotProfile bp = _bots[targetId];
                var sub = new MenuItem
                {
                    Header = string.Format("{0} ({1})", bp.Name, bp.SubtitleVi),
                    IsCheckable = true,
                    IsChecked = (_activeBot == targetId)
                };
                sub.Click += (s, e) =>
                {
                    _activeBot = targetId;
                    EnsureBotSpritesLoaded(_activeBot);
                    _lastRenderedSpriteKey = "";
                    _lastAccRenderKey = "";
                    _lastRenderedBubbleKey = "";
                    UpdateAuraVisual();
                    WriteOverlayIntent("skin", _activeBot);
                    SpawnParticles(false);
                    ApplySpriteAndText();
                };
                miBot.Items.Add(sub);
            }
            bool addedCustomSep = false;
            foreach (KeyValuePair<string, BotProfile> kv in _bots)
            {
                if (kv.Value == null || !kv.Value.IsCustom) continue;
                if (!addedCustomSep)
                {
                    miBot.Items.Add(new Separator());
                    addedCustomSep = true;
                }
                string customId = kv.Key;
                BotProfile cbp = kv.Value;
                var csub = new MenuItem
                {
                    Header = string.Format("{0} (Tự tạo)", cbp.Name),
                    IsCheckable = true,
                    IsChecked = (_activeBot == customId)
                };
                csub.Click += (s, e) =>
                {
                    _activeBot = customId;
                    EnsureBotSpritesLoaded(_activeBot);
                    _lastRenderedSpriteKey = "";
                    _lastAccRenderKey = "";
                    _lastRenderedBubbleKey = "";
                    UpdateAuraVisual();
                    WriteOverlayIntent("skin", _activeBot);
                    SpawnParticles(false);
                    ApplySpriteAndText();
                };
                miBot.Items.Add(csub);
            }
            cm.Items.Add(miBot);

            var miAcc = new MenuItem { Header = "Module hộ vệ & Trang bị" };
            for (int i = 0; i < _accessoryOrder.Count; i++)
            {
                AccessorySpec spec = _accessoryOrder[i];
                string accVal = spec.Id;
                var subA = new MenuItem
                {
                    Header = spec.NameVi,
                    IsCheckable = true,
                    IsChecked = (_accessory == accVal)
                };
                subA.Click += (s, e) =>
                {
                    _accessory = accVal;
                    _lastAccRenderKey = "";
                    WriteOverlayIntent("accessory", _accessory);
                    SpawnParticles(false);
                    ApplySpriteAndText();
                };
                miAcc.Items.Add(subA);
            }
            cm.Items.Add(miAcc);

            var miTheme = new MenuItem { Header = "Giao diện bóng thoại" };
            for (int i = 0; i < _bubbleThemeOrder.Count; i++)
            {
                BubbleThemeSpec thSpec = _bubbleThemeOrder[i];
                string thVal = thSpec.Id;
                var subT = new MenuItem
                {
                    Header = thSpec.NameVi,
                    IsCheckable = true,
                    IsChecked = (_bubbleTheme == thVal)
                };
                subT.Click += (s, e) =>
                {
                    _bubbleTheme = thVal;
                    _lastRenderedBubbleKey = "";
                    WriteOverlayIntent("bubbleTheme", _bubbleTheme);
                    ApplySpriteAndText();
                };
                miTheme.Items.Add(subT);
            }
            cm.Items.Add(miTheme);

            var miGuard = new MenuItem { Header = "Quota Guard đầu phiên (Plus/Pro/Ultra)" };
            var guardOpts = new[] {
                new[] { "smart", "Cân bằng (Khuyên dùng)" },
                new[] { "strict", "Tiết kiệm gắt (Khoá gọn output)" },
                new[] { "off", "Tắt bảo vệ chủ động" }
            };
            foreach (var gopt in guardOpts)
            {
                string gmVal = gopt[0];
                var subG = new MenuItem { Header = gopt[1], IsCheckable = true, IsChecked = (_quotaGuardMode == gmVal) };
                subG.Click += (s, e) =>
                {
                    _quotaGuardMode = gmVal;
                    WriteOverlayIntent("quotaGuardMode", gmVal);
                    _dialogueSeed++;
                    _lastRenderedBubbleKey = "";
                    SpawnParticles(false);
                    ApplySpriteAndText();
                };
                miGuard.Items.Add(subG);
            }
            cm.Items.Add(miGuard);

            var miRoam = new MenuItem { Header = "Chạy khi AI đang thực thi tool", IsCheckable = true, IsChecked = _roamEnabled };
            miRoam.Click += (s, e) =>
            {
                _roamEnabled = miRoam.IsChecked;
                if (!_roamEnabled) _isRunning = false;
                WriteOverlayIntent("roamEnabled", _roamEnabled);
                ApplySpriteAndText();
            };
            cm.Items.Add(miRoam);

            var miBub = new MenuItem { Header = "Hiện bong bóng thoại dữ liệu", IsCheckable = true, IsChecked = _showBubble };
            miBub.Click += (s, e) =>
            {
                _showBubble = miBub.IsChecked;
                _lastRenderedBubbleKey = "";
                WriteOverlayIntent("showBubble", _showBubble);
                ApplySpriteAndText();
            };
            cm.Items.Add(miBub);

            var miScale = new MenuItem { Header = "Kích thước Shin" };
            foreach (double sc in new[] { 0.75, 1.0, 1.25, 1.45 })
            {
                double val = sc;
                var sub = new MenuItem { Header = string.Format("{0:0}%", val * 100) };
                sub.Click += (s, e) =>
                {
                    _scale = val;
                    WriteOverlayIntent("scale", _scale);
                    ApplyScale();
                    PositionInsideAntigravity();
                };
                miScale.Items.Add(sub);
            }
            cm.Items.Add(miScale);

            var miPose = new MenuItem { Header = "Xem thử hoạt ảnh (5s)" };
            foreach (string st in new[] { "idle", "butt", "walk1", "working", "typing", "peek", "thinking", "happy", "shy", "alert", "sleep" })
            {
                string key = st;
                var sub = new MenuItem { Header = key.ToUpperInvariant() };
                sub.Click += (s, e) =>
                {
                    _manualPose = key;
                    _manualPoseUntil = DateTime.UtcNow.AddSeconds(5.0);
                    _lastRenderedSpriteKey = "";
                    _lastRenderedBubbleKey = "";
                    ApplySpriteAndText();
                };
                miPose.Items.Add(sub);
            }
            cm.Items.Add(miPose);

            cm.Items.Add(new Separator());
            var miDock = new MenuItem { Header = "Đưa về gọn trong tab Token Cost" };
            miDock.Click += (s, e) =>
            {
                WriteOverlayIntent("mode", "panel");
                Close();
            };
            cm.Items.Add(miDock);

            var miReset = new MenuItem { Header = "Đưa về góc dưới phải Antigravity" };
            miReset.Click += (s, e) => { _relRight = 24; _relBottom = 42; SaveOverlayPos(); PositionInsideAntigravity(); };
            cm.Items.Add(miReset);

            var miQuit = new MenuItem { Header = "Ẩn Shin Chibi" };
            miQuit.Click += (s, e) =>
            {
                WriteOverlayIntent("enabled", false);
                Close();
            };
            cm.Items.Add(miQuit);
            return cm;
        }

        private void OnAvatarMouseDown(object sender, MouseButtonEventArgs e)
        {
            _dragging = true;
            _moved = false;
            _isRunning = false;
            _dragStartScreen = PointToScreen(e.GetPosition(this));
            _dragStartRelRight = _relRight;
            _dragStartRelBottom = _relBottom;
            _avatarHost.CaptureMouse();
        }

        private void OnAvatarMouseMove(object sender, MouseEventArgs e)
        {
            if (!_dragging || _agRect.IsEmpty) return;
            Point cur = PointToScreen(e.GetPosition(this));
            double scaleX = 1.0, scaleY = 1.0;
            try
            {
                PresentationSource src = PresentationSource.FromVisual(this);
                if (src != null && src.CompositionTarget != null)
                {
                    scaleX = src.CompositionTarget.TransformFromDevice.M11;
                    scaleY = src.CompositionTarget.TransformFromDevice.M22;
                }
            }
            catch { }

            double dx = (cur.X - _dragStartScreen.X) * scaleX;
            double dy = (cur.Y - _dragStartScreen.Y) * scaleY;
            if (!_moved && Math.Sqrt(dx * dx + dy * dy) >= 5.0) _moved = true;
            if (_moved)
            {
                double stageW = Math.Max(STAGE_WIDTH, ActualWidth > 10 ? ActualWidth : STAGE_WIDTH);
                double stageH = Math.Max(180, ActualHeight > 10 ? ActualHeight : 230);
                double maxRelRight = Math.Max(8, _agRect.Width - stageW - 8);
                double maxRelBottom = Math.Max(8, _agRect.Height - stageH - 36);

                _relRight = Clamp(_dragStartRelRight - dx, 8, maxRelRight);
                _relBottom = Clamp(_dragStartRelBottom - dy, 6, maxRelBottom);

                Left = _agRect.Right - stageW - _relRight;
                Top = _agRect.Bottom - stageH - _relBottom;
            }
        }

        private void OnAvatarMouseUp(object sender, MouseButtonEventArgs e)
        {
            if (!_dragging) return;
            _dragging = false;
            _avatarHost.ReleaseMouseCapture();
            if (_moved)
            {
                SaveOverlayPos();
            }
            else
            {
                DateTime now = DateTime.UtcNow;
                for (int i = _recentPokeTimes.Count - 1; i >= 0; i--)
                {
                    if ((now - _recentPokeTimes[i]).TotalMilliseconds > 2200) _recentPokeTimes.RemoveAt(i);
                }
                _recentPokeTimes.Add(now);
                _clickCount++;
                _dialogueSeed++;
                _manualPose = null;

                if (_recentPokeTimes.Count >= 3)
                {
                    _recentPokeTimes.Clear();
                    _clickPose = "butt";
                    _clickQuip = BuildPokeButtQuip();
                    SpawnParticles(false);
                }
                else
                {
                    bool isShy = (_clickCount % 2 == 0);
                    _clickPose = isShy ? "shy" : "happy";
                    _clickQuip = isShy ? BuildShyQuip() : BuildHappyClickQuip();
                    SpawnParticles(true);
                }

                _clickUntil = now.AddSeconds(3.0);
                _buttUntil = DateTime.MinValue;
                ApplySpriteAndText();
            }
        }

        private void SpawnParticles(bool preferPrimary)
        {
            double cx = _avatarHost.Width * 0.5;
            double cy = _avatarHost.Height * 0.25;
            BotProfile prof = GetActiveProfile();
            string mode = preferPrimary ? _fxStyle : (_fxStyle == "hearts" ? "stars" : _fxStyle);
            string geomStr;
            Color altCol;
            if (mode == "bolts")
            {
                geomStr = "M 7,0 L 1.5,7.2 L 6.2,7.2 L 5,13 L 11.5,5.6 L 6.8,5.6 Z";
                altCol = Color.FromRgb(56, 189, 248);
            }
            else if (mode == "sakura")
            {
                geomStr = "M 6,0 C 2.5,3.5 1,7.5 2.5,10.5 C 4,13 8,13 9.5,10.5 C 11,7.5 9.5,3.5 6,0 Z";
                altCol = Color.FromRgb(251, 113, 133);
            }
            else if (mode == "coins")
            {
                geomStr = "M 6,0 A 6,6 0 1 1 5.99,0 Z M 5.2,3 L 6.8,3 L 6.8,9 L 5.2,9 Z";
                altCol = Color.FromRgb(245, 158, 11);
            }
            else if (mode == "stars")
            {
                geomStr = "M 6,0 L 7.6,4.4 L 12,6 L 7.6,7.6 L 6,12 L 4.4,7.6 L 0,6 L 4.4,4.4 Z";
                altCol = Color.FromRgb(250, 204, 21);
            }
            else
            {
                geomStr = "M 7,12 L 1.5,6.5 A 3.5,3.5 0 0 1 7,2.5 A 3.5,3.5 0 0 1 12.5,6.5 Z";
                altCol = Color.FromRgb(244, 63, 94);
            }

            for (int i = 0; i < 6; i++)
            {
                Color c = (i % 2 == 0) ? prof.Accent : altCol;
                var shape = new System.Windows.Shapes.Path
                {
                    Data = Geometry.Parse(geomStr),
                    Fill = new SolidColorBrush(c),
                    Stroke = new SolidColorBrush(Color.FromRgb(43, 29, 25)),
                    StrokeThickness = 1.0,
                    Width = 14,
                    Height = 14,
                    Stretch = Stretch.Uniform
                };
                double sx = cx + (_rng.NextDouble() - 0.5) * 60;
                double sy = cy + (_rng.NextDouble() - 0.5) * 20;
                Canvas.SetLeft(shape, sx);
                Canvas.SetTop(shape, sy);
                _fxCanvas.Children.Add(shape);
                _particles.Add(new Particle
                {
                    Element = shape, X = sx, Y = sy,
                    Vx = (_rng.NextDouble() - 0.5) * 2.2,
                    Vy = -1.6 - _rng.NextDouble() * 1.8,
                    Life = 0, MaxLife = 40 + _rng.Next(18)
                });
            }
        }

        private BotProfile GetActiveProfile()
        {
            BotProfile bp;
            return _bots.TryGetValue(_activeBot, out bp) ? bp : _bots["shin-croc"];
        }

        private double GetActiveRemainingPct()
        {
            double minRem = 100.0;
            bool hasAny = false;
            if (_live != null && _live.Quota5hPct >= 0)
            {
                minRem = Math.Min(minRem, Math.Max(0.0, 100.0 - _live.Quota5hPct));
                hasAny = true;
            }
            if (_live != null && _live.Quota7dPct >= 0)
            {
                minRem = Math.Min(minRem, Math.Max(0.0, 100.0 - _live.Quota7dPct));
                hasAny = true;
            }
            return hasAny ? minRem : -1.0;
        }

        private bool IsActiveQuotaLow30()
        {
            if (_live == null || _live.QuotaSource == "unavailable") return false;
            double rem = GetActiveRemainingPct();
            return rem >= 0.0 && rem <= 30.0;
        }

        private string GetActivePose()
        {
            DateTime now = DateTime.UtcNow;
            if (!string.IsNullOrEmpty(_manualPose) && now < _manualPoseUntil) return _manualPose;

            string liveState = (_live != null && !string.IsNullOrEmpty(_live.State)) ? _live.State : "idle";

            // 1. Direct user click / poke combo
            if (_clickPose != null && now < _clickUntil) return _clickPose;
            // 2. AI executing tools: run (walk1/walk2) when roam on & not hovered; stand in 'working' when hovered or roam off!
            if (liveState == "working")
            {
                bool shouldRun = _roamEnabled && !_isHovered && !_menuOpen;
                if (!shouldRun) return "working";
                return (((int)(_walkElapsedMs / 165.0)) % 2 == 0) ? "walk1" : "walk2";
            }
            // 3. AI reasoning (PreInvocation)
            if (liveState == "thinking") return "thinking";
            // 4. Turn just completed cleanly (`Stop: NO_TOOL_CALL` -> 4.2s happy celebration)
            if (liveState == "happy") return "happy";
            // 5. Verified human typing inside Antigravity
            if (now < _typingUntil) return "typing";
            if (now < _peekUntil) return "peek";
            // 6. Active turn error or verified live quota <= 30%
            if (liveState == "alert" || IsActiveQuotaLow30()) return "alert";
            // 7. Quiet >= 5 minutes
            if (liveState == "sleep") return "sleep";
            // 8. Rare calm stretch during long idle
            if (now < _buttUntil) return "butt";

            return "idle";
        }

        // 6-Guard Anti-Scroll Human Typing Detector (zero OS hooks, zero false triggers on mouse wheel / trackpad scroll!)
        private void ProbeAntigravityTyping(DateTime now)
        {
            if ((now - _lastInputProbeUtc).TotalMilliseconds < 40) return;
            _lastInputProbeUtc = now;

            // Guard 1: Antigravity window must be genuine foreground focus
            if (!_isAttachedVisible || !_isHostForeground || _dragging || _menuOpen || !string.IsNullOrEmpty(_manualPose)) return;

            bool cursorMoved = false;
            bool mouseHeld = false;
            bool shortcutHeld = false;
            try
            {
                Drawing.Point curMouse = Forms.Control.MousePosition;
                if (Math.Abs(curMouse.X - _lastCursorPos.X) >= 4 || Math.Abs(curMouse.Y - _lastCursorPos.Y) >= 4)
                {
                    _lastCursorPos = curMouse;
                    _lastMouseMoveUtc = now;
                    cursorMoved = true;
                }
                if (Forms.Control.MouseButtons != Forms.MouseButtons.None)
                {
                    _lastMouseMoveUtc = now;
                    mouseHeld = true;
                }
                if ((Forms.Control.ModifierKeys & (Forms.Keys.Control | Forms.Keys.Alt)) != Forms.Keys.None)
                {
                    shortcutHeld = true;
                }
            }
            catch { }

            uint curTick = QueryLastInputTick();
            string liveState = (_live != null && !string.IsNullOrEmpty(_live.State)) ? _live.State : "idle";

            // Guard 2: Never trigger typing while AI is thinking, working, or celebrating turn completion
            if (liveState == "working" || liveState == "thinking" || liveState == "happy")
            {
                if (curTick != 0) _lastInputTime = curTick;
                if (_typingStreak > 0 || _typingUntil != DateTime.MinValue || _peekUntil != DateTime.MinValue)
                {
                    ResetTypingState();
                }
                return;
            }

            // Guard 3 & 4: Mouse motion, clicks, or Ctrl/Alt shortcuts immediately reset streak
            if (cursorMoved || mouseHeld || shortcutHeld)
            {
                if (curTick != 0) _lastInputTime = curTick;
                _typingStreak = 0;
                _typingBurstStartUtc = DateTime.MinValue;
                return;
            }

            if (curTick != 0 && curTick != _lastInputTime)
            {
                uint deltaTick = curTick >= _lastInputTime ? (curTick - _lastInputTime) : 50;
                _lastInputTime = curTick;

                if ((now - _lastMouseMoveUtc).TotalMilliseconds < 130) return;

                double gapMs = (_lastTypingTickUtc == DateTime.MinValue) ? 9999.0 : Math.Min((now - _lastTypingTickUtc).TotalMilliseconds, (double)deltaTick > 0 ? (double)deltaTick : 9999.0);
                _lastTypingTickUtc = now;

                // Guard 5 (Anti-Scroll Gate): Mouse wheel & trackpad 2-finger scroll emit rapid <38ms bursts (>26 Hz)!
                if (gapMs > 0 && gapMs < 38.0)
                {
                    _scrollCooldownUntilUtc = now.AddMilliseconds(520);
                    _typingStreak = 0;
                    _typingBurstStartUtc = DateTime.MinValue;
                    return;
                }

                if (now < _scrollCooldownUntilUtc)
                {
                    _typingStreak = 0;
                    return;
                }

                // Guard 6: Human keystroke cadence (38ms..850ms) + Windows cursor-hide / Electron 3-key streak
                bool cursorHidden = IsMouseCursorHiddenByTyping();
                if (_typingStreak == 0 || gapMs > 950.0)
                {
                    _typingStreak = 1;
                    _typingBurstStartUtc = now;
                }
                else if (gapMs >= 38.0 && gapMs <= 850.0)
                {
                    _typingStreak++;
                }

                int requiredStreak = cursorHidden ? 2 : 3;
                bool alreadyTyping = now < _typingUntil;
                if (alreadyTyping || _typingStreak >= requiredStreak)
                {
                    _buttUntil = DateTime.MinValue;
                    _peekUntil = DateTime.MinValue;
                    _typingUntil = now.AddSeconds(1.55);
                    _typingPeekPending = true;

                    if (!_agRect.IsEmpty)
                    {
                        _walkDir = (Left + STAGE_WIDTH * 0.5 < _agRect.Left + _agRect.Width * 0.5) ? 1 : -1;
                        _flipScale.ScaleX = _walkDir;
                    }
                    if (!alreadyTyping)
                    {
                        _dialogueSeed++;
                        ApplySpriteAndText();
                    }
                }
            }
        }

        private void OnAnimTick(object sender, EventArgs e)
        {
            DateTime now = DateTime.UtcNow;
            double dt = (now - _lastTickUtc).TotalSeconds;
            if (dt < 0.001) dt = 0.016;
            if (dt > 0.06) dt = 0.06;
            _lastTickUtc = now;

            if (_shouldCloseFromPricing)
            {
                Close();
                return;
            }

            if ((now - _lastPricingPollCheckUtc).TotalMilliseconds >= 450)
            {
                _lastPricingPollCheckUtc = now;
                SyncPricingImmediate(false);
                if (_shouldCloseFromPricing) return;
            }

            PollPhaseFile(now, false);
            if (_shouldCloseFromPricing) return;

            TrackAntigravityWindow(now);
            if (!_isAttachedVisible) return;

            _phase += dt * 3.2;
            ProbeAntigravityTyping(now);

            bool needRefresh = false;
            if (!string.IsNullOrEmpty(_manualPose) && now >= _manualPoseUntil) { _manualPose = null; needRefresh = true; }
            if (_clickPose != null && now >= _clickUntil) { _clickPose = null; _clickQuip = null; needRefresh = true; }
            if (_typingUntil != DateTime.MinValue && now >= _typingUntil)
            {
                _typingUntil = DateTime.MinValue;
                _typingStreak = 0;
                _typingBurstStartUtc = DateTime.MinValue;
                if (_typingPeekPending)
                {
                    _typingPeekPending = false;
                    string curLive = (_live != null && !string.IsNullOrEmpty(_live.State)) ? _live.State : "idle";
                    if (curLive != "working" && curLive != "thinking" && curLive != "happy" && now >= _peekCooldownUntilUtc)
                    {
                        _peekUntil = now.AddSeconds(3.5);
                        _peekCooldownUntilUtc = now.AddSeconds(15.0);
                        _dialogueSeed++;
                    }
                }
                needRefresh = true;
            }
            if (_peekUntil != DateTime.MinValue && now >= _peekUntil) { _peekUntil = DateTime.MinValue; _uiDraftTipVi = null; _uiDraftBubbleKind = null; needRefresh = true; }
            if (_buttUntil != DateTime.MinValue && now >= _buttUntil) { _buttUntil = DateTime.MinValue; needRefresh = true; }
            if (_happyUntilUtc != DateTime.MinValue && now >= _happyUntilUtc)
            {
                _happyUntilUtc = DateTime.MinValue;
                if (_live != null && _live.State == "happy") { _live.State = "idle"; _dialogueSeed++; needRefresh = true; }
            }
            if (_alertUntilUtc != DateTime.MinValue && now >= _alertUntilUtc)
            {
                _alertUntilUtc = DateTime.MinValue;
                if (_live != null && _live.State == "alert") { _live.State = "idle"; _live.ErrorText = ""; _dialogueSeed++; needRefresh = true; }
            }

            string liveState = (_live != null && !string.IsNullOrEmpty(_live.State)) ? _live.State : "idle";
            bool userInteracting = !string.IsNullOrEmpty(_manualPose) || _dragging || _clickPose != null;

            if (!userInteracting && liveState == "working")
            {
                _buttUntil = DateTime.MinValue;
                bool moveHoriz = _roamEnabled && !_isHovered && !_menuOpen && !_agRect.IsEmpty;
                _isRunning = moveHoriz;
                if (moveHoriz)
                {
                    _walkElapsedMs += dt * 1000.0;
                    double stageW = Math.Max(STAGE_WIDTH, ActualWidth > 10 ? ActualWidth : STAGE_WIDTH);
                    double maxRelRight = Math.Max(8, _agRect.Width - stageW - 8);
                    _relRight -= _walkDir * 74.0 * dt;
                    if (_relRight <= 8) { _relRight = 8; _walkDir = -1; }
                    else if (_relRight >= maxRelRight) { _relRight = maxRelRight; _walkDir = 1; }

                    PositionInsideAntigravity();
                    _flipScale.ScaleX = _walkDir;
                }
            }
            else
            {
                if (_isRunning) { _isRunning = false; needRefresh = true; }

                bool typingActive = now < _typingUntil || now < _peekUntil;
                if (!userInteracting && !typingActive && !_isHovered && !_menuOpen && liveState == "idle" && !IsActiveQuotaLow30() && now >= _buttUntil && now >= _nextButtUtc)
                {
                    _buttUntil = now.AddSeconds(2.8);
                    _nextButtUtc = now.AddSeconds(150.0 + _rng.NextDouble() * 30.0);
                    needRefresh = true;
                }
            }

            string pose = GetActivePose();
            string expectedSpriteKey = _activeBot + ":" + pose;
            if (expectedSpriteKey != _lastRenderedSpriteKey || needRefresh)
            {
                ApplySpriteAndText();
            }

            if (_dragging)
            {
                _animTranslate.X = 0; _animTranslate.Y = -4; _animScale.ScaleX = 1.04; _animScale.ScaleY = 1.04; _animRotate.Angle = -3.0;
            }
            else if (pose == "walk1" || pose == "walk2")
            {
                _animTranslate.X = 0; _animTranslate.Y = -Math.Abs(Math.Sin(_phase * 4.5)) * 6.5;
                _animScale.ScaleX = 1.0 + Math.Cos(_phase * 4.5) * 0.02; _animScale.ScaleY = 1.0 + Math.Abs(Math.Sin(_phase * 4.5)) * 0.03;
                _animRotate.Angle = _walkDir * Math.Sin(_phase * 4.5) * 2.8;
            }
            else if (pose == "working")
            {
                _animTranslate.X = 0; _animTranslate.Y = -Math.Abs(Math.Sin(_phase * 3.6)) * 2.5;
                _animScale.ScaleX = 1.0; _animScale.ScaleY = 1.0 + Math.Abs(Math.Sin(_phase * 3.6)) * 0.02; _animRotate.Angle = 0;
            }
            else if (pose == "butt")
            {
                _animTranslate.X = Math.Sin(_phase * 3.8) * 5.0; _animTranslate.Y = -Math.Abs(Math.Sin(_phase * 7.6)) * 4.5;
                _animScale.ScaleX = 1.0 + Math.Cos(_phase * 3.8) * 0.03; _animScale.ScaleY = 0.98 + Math.Abs(Math.Sin(_phase * 7.6)) * 0.04;
                _animRotate.Angle = Math.Sin(_phase * 3.8) * 6.0;
            }
            else if (pose == "shy")
            {
                _animTranslate.X = 0; _animTranslate.Y = Math.Sin(_phase * 2.0) * 2.0 - 1.0;
                _animScale.ScaleX = 1.01; _animScale.ScaleY = 1.0 + Math.Sin(_phase * 2.0) * 0.015; _animRotate.Angle = Math.Sin(_phase * 2.0) * 2.5;
            }
            else if (pose == "typing")
            {
                _animTranslate.X = 0; _animTranslate.Y = -Math.Abs(Math.Sin(_phase * 5.2)) * 3.5;
                _animScale.ScaleX = 1.02; _animScale.ScaleY = 0.98 + Math.Abs(Math.Sin(_phase * 5.2)) * 0.03; _animRotate.Angle = Math.Sin(_phase * 5.2) * 1.8;
            }
            else if (pose == "peek")
            {
                _animTranslate.X = _walkDir * 3.5; _animTranslate.Y = Math.Sin(_phase * 1.6) * 2.0 - 1.5;
                _animScale.ScaleX = 1.02; _animScale.ScaleY = 1.02; _animRotate.Angle = _walkDir * (3.5 + Math.Sin(_phase * 1.6) * 1.4);
            }
            else if (pose == "thinking")
            {
                _animTranslate.X = 0; _animTranslate.Y = Math.Sin(_phase * 1.1) * 3.2 - 1.6;
                _animScale.ScaleX = 1.0; _animScale.ScaleY = 1.0; _animRotate.Angle = Math.Sin(_phase * 0.85) * 1.8;
            }
            else if (pose == "happy")
            {
                _animTranslate.X = 0; _animTranslate.Y = -Math.Abs(Math.Sin(_phase * 3.0)) * 10.0;
                _animScale.ScaleX = 1.025; _animScale.ScaleY = 1.0 + Math.Abs(Math.Sin(_phase * 3.0)) * 0.04; _animRotate.Angle = Math.Sin(_phase * 3.0) * 3.0;
            }
            else if (pose == "alert")
            {
                _animTranslate.X = Math.Sin(_phase * 6.5) * 3.0; _animTranslate.Y = 0;
                _animScale.ScaleX = 1.0; _animScale.ScaleY = 1.0; _animRotate.Angle = Math.Sin(_phase * 6.5) * 1.8;
            }
            else if (pose == "sleep")
            {
                _animTranslate.X = 0; _animTranslate.Y = Math.Sin(_phase * 0.6) * 2.5 - 1.2;
                _animScale.ScaleX = 1.0; _animScale.ScaleY = 1.0 + Math.Sin(_phase * 0.6) * 0.012; _animRotate.Angle = 0;
            }
            else
            {
                // Calm, subtle idle breathing (zero nervous bouncing)
                _animTranslate.X = 0; _animTranslate.Y = Math.Sin(_phase * 0.7) * 1.2 - 0.6;
                _animScale.ScaleX = 1.0; _animScale.ScaleY = 1.0 + Math.Sin(_phase * 0.7) * 0.008; _animRotate.Angle = 0;
            }

            if (_auraStyle == "prism" && _auraRotate != null)
            {
                _auraRotate.Angle = (_phase * 28.0) % 360.0;
            }
            if (_accBobTranslate != null)
            {
                AccessorySpec accSpec;
                if (_accessory != "none" && _accessories.TryGetValue(_accessory, out accSpec) && accSpec.FloatAmp > 0)
                {
                    _accBobTranslate.Y = Math.Sin(_phase * 1.45) * accSpec.FloatAmp;
                }
                else if (_accBobTranslate.Y != 0)
                {
                    _accBobTranslate.Y = 0;
                }
            }

            for (int i = _particles.Count - 1; i >= 0; i--)
            {
                var p = _particles[i];
                p.Life += 1;
                p.X += p.Vx;
                p.Y += p.Vy;
                p.Vy *= 0.97;
                double t = p.Life / p.MaxLife;
                p.Element.Opacity = Math.Max(0, 1.0 - t * t);
                Canvas.SetLeft(p.Element, p.X);
                Canvas.SetTop(p.Element, p.Y);
                if (p.Life >= p.MaxLife) { _fxCanvas.Children.Remove(p.Element); _particles.RemoveAt(i); }
            }
        }

        private void ApplySpriteAndText()
        {
            EnsureBotSpritesLoaded(_activeBot);
            string pose = GetActivePose();
            string spriteKey = _activeBot + ":" + pose;
            if (spriteKey != _lastRenderedSpriteKey)
            {
                BitmapImage img;
                if (_sprites.TryGetValue(spriteKey, out img) || _sprites.TryGetValue(_activeBot + ":idle", out img))
                {
                    _spriteImg.Source = img;
                    _lastRenderedSpriteKey = spriteKey;
                }
            }

            double px = Math.Round(152 * _scale);
            string accKey = _activeBot + ":" + pose + ":" + px + ":" + _accessory + ":" + _accOffsetX + ":" + _accOffsetY + ":" + _accScale;
            if (_accImg != null && accKey != _lastAccRenderKey)
            {
                _lastAccRenderKey = accKey;
                AccessorySpec spec;
                BitmapImage accBmp = (_accessory != "none") ? EnsureAccessoryBitmap(_accessory) : null;
                if (accBmp == null || !_accessories.TryGetValue(_accessory, out spec) || spec.SizeRatio <= 0)
                {
                    _accImg.Visibility = Visibility.Collapsed;
                    _bubbleHost.Margin = new Thickness(0, 0, 0, 6);
                }
                else
                {
                    double[] sock = ResolveCrownSocket(_activeBot, pose);
                    double accPx = Math.Max(24.0, Math.Round(px * spec.SizeRatio * _accScale));
                    double cxPx = Math.Round((sock[0] + spec.OffsetXRatio + _accOffsetX) * px - accPx * 0.5);
                    double cyPx = Math.Round((sock[1] + spec.SeatRatio + _accOffsetY) * px - accPx * 0.55);
                    double tilt = 0;
                    _poseTiltDeg.TryGetValue(pose, out tilt);
                    _accImg.Source = accBmp;
                    _accImg.Width = accPx;
                    _accImg.Height = accPx;
                    Canvas.SetLeft(_accImg, cxPx);
                    Canvas.SetTop(_accImg, cyPx);
                    Panel.SetZIndex(_accImg, _accessory == "mecha-wing" ? 1 : 4);
                    _accRotate.Angle = tilt;
                    _accImg.Visibility = Visibility.Visible;
                    _bubbleHost.Margin = new Thickness(0, 0, 0, cyPx < 6 ? Math.Max(16.0, Math.Round(12.0 - cyPx)) : 8.0);
                }
            }

            string bubbleStyle, statusText;
            Color dotColor;
            string msg = PickDialogue(pose, out bubbleStyle, out statusText, out dotColor);

            if (!string.IsNullOrEmpty(_cli.BubbleOverride))
            {
                string bo = _cli.BubbleOverride.Trim().ToLowerInvariant();
                if (bo == "oval" || bo == "jagged" || bo == "thought" || bo == "burst") bubbleStyle = bo;
            }
            if (!string.IsNullOrEmpty(_cli.TextOverride)) msg = _cli.TextOverride;

            string costStr = FormatCompactVnd(_live != null ? _live.TodayCostVnd : 0);
            bool vis = _showBubble ||
                       (_clickPose != null && DateTime.UtcNow < _clickUntil) ||
                       DateTime.UtcNow < _typingUntil ||
                       DateTime.UtcNow < _peekUntil ||
                       (_live != null && _live.State == "happy") ||
                       pose == "alert" ||
                       !string.IsNullOrEmpty(_cli.BubbleOverride) ||
                       !string.IsNullOrEmpty(_cli.TextOverride);

            string bubbleKey = bubbleStyle + "|" + _bubbleTheme + "|" + _auraStyle + "|" + statusText + "|" + costStr + "|" + msg + "|" + (vis ? "1" : "0");
            if (bubbleKey == _lastRenderedBubbleKey) return;
            _lastRenderedBubbleKey = bubbleKey;

            BubbleThemeSpec bTheme;
            if (!_bubbleThemes.TryGetValue(_bubbleTheme, out bTheme)) bTheme = _bubbleThemes["manga-classic"];

            _msgLbl.Text = msg;

            ApplyBubbleStyle(bubbleStyle, bTheme);
            UpdateAuraVisual();
            _bubbleHost.Visibility = vis ? Visibility.Visible : Visibility.Collapsed;
            if (vis)
            {
                _bubbleContent.Measure(new Size(236, 360));
                UpdateBubbleGeometry();
            }
            PositionInsideAntigravity();
        }

        private void ApplyBubbleStyle(string style, BubbleThemeSpec th)
        {
            _currentBubbleStyle = style;
            Color strokeCol = (style == "jagged") ? Color.FromRgb(190, 18, 60) : th.Stroke;
            var fillBrush = new SolidColorBrush(style == "burst" ? th.BurstFill : th.Fill);
            var strokeBrush = new SolidColorBrush(strokeCol);

            _bubblePath.Fill = fillBrush;
            _bubblePath.Stroke = strokeBrush;
            _bubblePath.StrokeThickness = (style == "jagged") ? 2.6 : 2.35;
            _bubblePath.StrokeLineJoin = PenLineJoin.Round;
            _bubbleShadowPath.Fill = new SolidColorBrush(Color.FromArgb(62, strokeCol.R, strokeCol.G, strokeCol.B));

            if (style == "thought")
            {
                _thoughtDot1.Fill = fillBrush;
                _thoughtDot1.Stroke = strokeBrush;
                _thoughtDot2.Fill = fillBrush;
                _thoughtDot2.Stroke = strokeBrush;
                _thoughtDot1.Visibility = Visibility.Visible;
                _thoughtDot2.Visibility = Visibility.Visible;
                _bubbleContent.Margin = new Thickness(18, 14, 18, 25);
            }
            else if (style == "jagged" || style == "burst")
            {
                _thoughtDot1.Visibility = Visibility.Collapsed;
                _thoughtDot2.Visibility = Visibility.Collapsed;
                _bubbleContent.Margin = new Thickness(19, 14, 19, 24);
            }
            else
            {
                _thoughtDot1.Visibility = Visibility.Collapsed;
                _thoughtDot2.Visibility = Visibility.Collapsed;
                _bubbleContent.Margin = new Thickness(16, 12, 16, 22);
            }

            bool useBold = (style == "jagged" || style == "burst");
            _msgLbl.FontFamily = useBold ? _comicBoldFont : _comicFont;
            _msgLbl.FontWeight = useBold ? FontWeights.Bold : FontWeights.Normal;
            _msgLbl.FontStyle = (style == "thought") ? FontStyles.Italic : FontStyles.Normal;
            _msgLbl.FontSize = (style == "jagged") ? 12.4 : 12.7;
            _msgLbl.Foreground = new SolidColorBrush(th.Text);

            if (style == "jagged") _auraShadow.Color = Color.FromRgb(225, 29, 72);
            else if (style == "burst") _auraShadow.Color = Color.FromRgb(16, 185, 129);
            else _auraShadow.Color = Color.FromRgb(15, 23, 42);
        }

        private void UpdateBubbleGeometry()
        {
            double cw = _bubbleContent.ActualWidth > 10 ? _bubbleContent.ActualWidth : _bubbleContent.DesiredSize.Width;
            double ch = _bubbleContent.ActualHeight > 10 ? _bubbleContent.ActualHeight : _bubbleContent.DesiredSize.Height;
            if (cw < 146) cw = 162;
            if (ch < 22) ch = 28;

            double w = cw + _bubbleContent.Margin.Left + _bubbleContent.Margin.Right;
            double bodyH = _bubbleContent.Margin.Top + ch + 12.0;
            double tailTipY = bodyH + 11.5;

            Geometry geom;
            if (_currentBubbleStyle == "jagged") geom = BuildJaggedMangaGeometry(w, bodyH, tailTipY);
            else if (_currentBubbleStyle == "thought") geom = BuildThoughtBubbleGeometry(w, bodyH);
            else if (_currentBubbleStyle == "burst") geom = BuildBurstMangaGeometry(w, bodyH, tailTipY);
            else geom = BuildOvalBubbleGeometry(w, bodyH, tailTipY);

            geom.Freeze();
            _bubblePath.Data = geom;
            _bubbleShadowPath.Data = geom;

            if (_currentBubbleStyle == "thought")
            {
                double cx = w * 0.5;
                Canvas.SetLeft(_thoughtDot1, cx - 2.0);
                Canvas.SetTop(_thoughtDot1, bodyH + 2.5);
                Canvas.SetLeft(_thoughtDot2, cx - 7.5);
                Canvas.SetTop(_thoughtDot2, bodyH + 13.0);
            }
        }

        private static Geometry BuildOvalBubbleGeometry(double w, double h, double tailTipY)
        {
            double r = Math.Min(23.0, Math.Min(w * 0.26, h * 0.46));
            double cx = w * 0.5;
            var fig = new PathFigure { StartPoint = new Point(r + 2.0, 2.0), IsClosed = true, IsFilled = true };
            fig.Segments.Add(new LineSegment(new Point(w - r - 2.0, 2.0), true));
            fig.Segments.Add(new ArcSegment(new Point(w - 2.0, r + 2.0), new Size(r, r), 0, false, SweepDirection.Clockwise, true));
            fig.Segments.Add(new LineSegment(new Point(w - 2.0, h - r - 2.0), true));
            fig.Segments.Add(new ArcSegment(new Point(w - r - 2.0, h - 2.0), new Size(r, r), 0, false, SweepDirection.Clockwise, true));
            // Classic curved manga comic speech tail
            fig.Segments.Add(new LineSegment(new Point(cx + 9.5, h - 2.0), true));
            fig.Segments.Add(new QuadraticBezierSegment(new Point(cx + 4.5, h + 6.0), new Point(cx - 4.0, tailTipY), true));
            fig.Segments.Add(new QuadraticBezierSegment(new Point(cx - 2.0, h + 4.5), new Point(cx - 7.5, h - 2.0), true));
            fig.Segments.Add(new LineSegment(new Point(r + 2.0, h - 2.0), true));
            fig.Segments.Add(new ArcSegment(new Point(2.0, h - r - 2.0), new Size(r, r), 0, false, SweepDirection.Clockwise, true));
            fig.Segments.Add(new LineSegment(new Point(2.0, r + 2.0), true));
            fig.Segments.Add(new ArcSegment(new Point(r + 2.0, 2.0), new Size(r, r), 0, false, SweepDirection.Clockwise, true));
            var pg = new PathGeometry(); pg.Figures.Add(fig); return pg;
        }

        private static Geometry BuildJaggedMangaGeometry(double w, double h, double tailTipY)
        {
            double cx = w * 0.5;
            double ix0 = 7.0, iy0 = 7.0, ix1 = w - 7.0, iy1 = h - 7.0;
            Point[] pts = {
                new Point(ix0, iy0),
                new Point(w * 0.18, 0.5),
                new Point(w * 0.30, iy0),
                new Point(w * 0.44, 0.0),
                new Point(w * 0.56, iy0),
                new Point(w * 0.70, 0.0),
                new Point(w * 0.82, iy0),
                new Point(w - 2.0, 1.5),
                new Point(ix1, h * 0.28),
                new Point(w + 4.5, h * 0.50),
                new Point(ix1, h * 0.72),
                new Point(w - 2.0, h - 1.5),
                new Point(w * 0.78, iy1),
                new Point(w * 0.66, h + 2.0),
                new Point(cx + 9.0, iy1),
                new Point(cx - 3.0, tailTipY + 2.0),
                new Point(cx - 7.0, iy1),
                new Point(w * 0.34, h + 2.0),
                new Point(w * 0.22, iy1),
                new Point(2.0, h - 1.5),
                new Point(ix0, h * 0.72),
                new Point(-4.5, h * 0.50),
                new Point(ix0, h * 0.28),
                new Point(2.0, 1.5)
            };
            var fig = new PathFigure { StartPoint = pts[0], IsClosed = true, IsFilled = true };
            for (int i = 1; i < pts.Length; i++) fig.Segments.Add(new LineSegment(pts[i], true));
            var pg = new PathGeometry(); pg.Figures.Add(fig); return pg;
        }

        private static Geometry BuildBurstMangaGeometry(double w, double h, double tailTipY)
        {
            double cx = w * 0.5;
            double x0 = 6.0, y0 = 6.0, x1 = w - 6.0, y1 = h - 6.0;
            var fig = new PathFigure { StartPoint = new Point(x0 + 10.0, y0), IsClosed = true, IsFilled = true };
            fig.Segments.Add(new QuadraticBezierSegment(new Point(w * 0.28, -3.5), new Point(w * 0.40, y0), true));
            fig.Segments.Add(new QuadraticBezierSegment(new Point(w * 0.50, -4.5), new Point(w * 0.60, y0), true));
            fig.Segments.Add(new QuadraticBezierSegment(new Point(w * 0.72, -3.5), new Point(x1 - 10.0, y0), true));
            fig.Segments.Add(new QuadraticBezierSegment(new Point(x1 + 5.0, y0), new Point(x1, y0 + 14.0), true));
            fig.Segments.Add(new QuadraticBezierSegment(new Point(w + 4.5, h * 0.50), new Point(x1, y1 - 14.0), true));
            fig.Segments.Add(new QuadraticBezierSegment(new Point(x1 + 5.0, y1), new Point(x1 - 10.0, y1), true));
            fig.Segments.Add(new QuadraticBezierSegment(new Point(w * 0.72, h + 3.0), new Point(cx + 9.0, y1), true));
            fig.Segments.Add(new QuadraticBezierSegment(new Point(cx + 4.0, h + 5.0), new Point(cx - 3.5, tailTipY), true));
            fig.Segments.Add(new QuadraticBezierSegment(new Point(cx - 2.0, h + 4.0), new Point(cx - 7.5, y1), true));
            fig.Segments.Add(new QuadraticBezierSegment(new Point(w * 0.28, h + 3.0), new Point(x0 + 10.0, y1), true));
            fig.Segments.Add(new QuadraticBezierSegment(new Point(x0 - 5.0, y1), new Point(x0, y1 - 14.0), true));
            fig.Segments.Add(new QuadraticBezierSegment(new Point(-4.5, h * 0.50), new Point(x0, y0 + 14.0), true));
            fig.Segments.Add(new QuadraticBezierSegment(new Point(x0 - 5.0, y0), new Point(x0 + 10.0, y0), true));
            var pg = new PathGeometry(); pg.Figures.Add(fig); return pg;
        }

        private static Geometry BuildThoughtBubbleGeometry(double w, double h)
        {
            double x0 = 6.0, y0 = 6.0, x1 = w - 6.0, y1 = h - 6.0;
            var fig = new PathFigure { StartPoint = new Point(x0 + 12.0, y0), IsClosed = true, IsFilled = true };
            fig.Segments.Add(new QuadraticBezierSegment(new Point(w * 0.30, -5.0), new Point(w * 0.44, y0), true));
            fig.Segments.Add(new QuadraticBezierSegment(new Point(w * 0.56, -5.5), new Point(w * 0.70, y0), true));
            fig.Segments.Add(new QuadraticBezierSegment(new Point(w * 0.84, -4.0), new Point(x1 - 8.0, y0 + 2.0), true));
            fig.Segments.Add(new QuadraticBezierSegment(new Point(w + 5.0, h * 0.26), new Point(x1, h * 0.50), true));
            fig.Segments.Add(new QuadraticBezierSegment(new Point(w + 5.0, h * 0.76), new Point(x1 - 8.0, y1 - 2.0), true));
            fig.Segments.Add(new QuadraticBezierSegment(new Point(w * 0.82, h + 4.5), new Point(w * 0.68, y1), true));
            fig.Segments.Add(new QuadraticBezierSegment(new Point(w * 0.50, h + 5.5), new Point(w * 0.34, y1), true));
            fig.Segments.Add(new QuadraticBezierSegment(new Point(w * 0.18, h + 4.5), new Point(x0 + 8.0, y1 - 2.0), true));
            fig.Segments.Add(new QuadraticBezierSegment(new Point(-5.0, h * 0.76), new Point(x0, h * 0.50), true));
            fig.Segments.Add(new QuadraticBezierSegment(new Point(-5.0, h * 0.26), new Point(x0 + 12.0, y0), true));
            var pg = new PathGeometry(); pg.Figures.Add(fig); return pg;
        }

        private static string FormatResetMinutes(int mins)
        {
            if (mins <= 0) return null;
            if (mins < 60) return mins + "p";
            int h = mins / 60;
            int r = mins % 60;
            return r > 0 ? string.Format("{0}g {1}p", h, r) : (h + "g");
        }

        private string BuildQuotaPhrase()
        {
            if (_live == null || _live.QuotaSource == "unavailable") return null;
            if (_live.Quota5hPct >= 0)
            {
                int rem5 = (int)Math.Round(Math.Max(0.0, 100.0 - _live.Quota5hPct));
                string rst = FormatResetMinutes(_live.Reset5hMinutes);
                return rst != null
                    ? string.Format("quota 5h còn {0}% (làm mới sau {1})", rem5, rst)
                    : string.Format("quota 5h còn {0}%", rem5);
            }
            if (_live.Quota7dPct >= 0)
            {
                int rem7 = (int)Math.Round(Math.Max(0.0, 100.0 - _live.Quota7dPct));
                return string.Format("quota tuần còn {0}%", rem7);
            }
            return null;
        }

        private string BuildHappyClickQuip()
        {
            string qPhrase = BuildQuotaPhrase();
            string todayCost = FormatCompactVnd(_live != null ? _live.TodayCostVnd : 0);
            int cachePct = _live != null ? (int)Math.Round(_live.SessionCacheHitPct > 0 ? _live.SessionCacheHitPct : _live.TodayCacheHitPct) : 0;
            if (_live != null && _live.TodayCacheSavedVnd > 0 && (_clickCount % 3 != 0))
            {
                return string.Format("Quá êm! Nhờ cache đạt {0}% mà hôm nay tiết kiệm được hẳn {1}.", cachePct, FormatCompactVnd(_live.TodayCacheSavedVnd));
            }
            return string.Format("Trực chiến mượt! Hôm nay tiêu {0} ({1} lượt){2}.", todayCost, _live != null ? _live.TodaySteps : 0, qPhrase != null ? ", " + qPhrase : "");
        }

        private string BuildShyQuip()
        {
            int ctxK = _live != null ? (int)Math.Round(_live.CurrentContextTokens / 1000.0) : 0;
            int cachePct = _live != null ? (int)Math.Round(_live.SessionCacheHitPct > 0 ? _live.SessionCacheHitPct : _live.TodayCacheHitPct) : 0;
            if (ctxK > 0)
            {
                return string.Format("Báo cáo nhỏ: phiên này đang giữ {0}K tok ngữ cảnh ({1}% cache).", ctxK, cachePct);
            }
            string qPhrase = BuildQuotaPhrase();
            return string.Format("Đang tập trung canh quota nha! Hôm nay: {0}{1}.", FormatCompactVnd(_live != null ? _live.TodayCostVnd : 0), qPhrase != null ? ", " + qPhrase : "");
        }

        private string GetEffectiveName(BotProfile prof)
        {
            return !string.IsNullOrEmpty(_customName) ? _customName : prof.Name;
        }

        private string GetEffectiveCatchphrase(BotProfile prof)
        {
            return !string.IsNullOrEmpty(_customCatchphrase) ? _customCatchphrase : (prof.Catchphrase ?? "");
        }

        private string BuildPokeButtQuip()
        {
            BotProfile prof = GetActiveProfile();
            string qPhrase = BuildQuotaPhrase();
            return string.Format("Chọc liền 3 nhịp là {0} quẩy liền! Hôm nay: {1}{2}.",
                GetEffectiveName(prof), FormatCompactVnd(_live != null ? _live.TodayCostVnd : 0), qPhrase != null ? " · " + qPhrase : "");
        }

        private string PickDialogue(string pose, out string bubbleStyle, out string statusText, out Color dotColor)
        {
            BotProfile prof = GetActiveProfile();
            string dispName = GetEffectiveName(prof);
            string cp = GetEffectiveCatchphrase(prof);
            string cpPrefix = !string.IsNullOrEmpty(cp) ? (cp + " ") : "";
            bubbleStyle = "oval";
            dotColor = prof.Accent;
            statusText = dispName + " · Sẵn sàng";

            string todayCost = FormatCompactVnd(_live != null ? _live.TodayCostVnd : 0);
            string todaySaved = FormatCompactVnd(_live != null ? _live.TodayCacheSavedVnd : 0);
            string sessCost = FormatCompactVnd(_live != null ? _live.SessionCostVnd : 0);
            string sessSaved = FormatCompactVnd(_live != null ? _live.SessionCacheSavedVnd : 0);
            string turnCost = FormatCompactVnd(_live != null ? _live.LastTurnCostVnd : 0);
            int todaySteps = _live != null ? _live.TodaySteps : 0;
            int sessSteps = _live != null ? _live.SessionSteps : 0;
            int turnSteps = (_live != null && _live.LastTurnSteps > 0) ? _live.LastTurnSteps : 1;
            int turnTools = (_live != null && _live.TurnToolCount > 0) ? _live.TurnToolCount : 1;
            int cachePct = _live != null ? (int)Math.Round(_live.SessionCacheHitPct > 0 ? _live.SessionCacheHitPct : _live.TodayCacheHitPct) : 0;
            int ctxK = _live != null ? (int)Math.Round(_live.CurrentContextTokens / 1000.0) : 0;
            string proj = (_live != null && !string.IsNullOrEmpty(_live.ProjectName)) ? _live.ProjectName : null;
            string projHead = proj != null ? ("Dự án " + proj) : "Hôm nay";
            string model = (_live != null && !string.IsNullOrEmpty(_live.ModelLabel)) ? _live.ModelLabel : ((_live != null && !string.IsNullOrEmpty(_live.Model)) ? HumanModelLabel(_live.Model) : "Model");
            string tool = (_live != null && !string.IsNullOrEmpty(_live.LastTool)) ? _live.LastTool : "tool";
            bool isHeavy = _live != null && _live.IsHeavyModel;
            string qPhrase = BuildQuotaPhrase();

            if (_clickPose != null && DateTime.UtcNow < _clickUntil)
            {
                bubbleStyle = _clickPose == "butt" ? "oval" : "burst";
                dotColor = _clickPose == "butt" ? prof.Accent : Color.FromRgb(52, 211, 153);
                statusText = dispName + (_clickPose == "shy" ? " · Ngượng" : (_clickPose == "butt" ? " · Quẩy nhịp" : " · Hào hứng"));
                return _clickQuip ?? BuildHappyClickQuip();
            }

            if (pose == "shy")
            {
                bubbleStyle = "burst";
                dotColor = Color.FromRgb(244, 114, 182);
                statusText = dispName + " · Ngượng";
                return BuildShyQuip();
            }

            if (pose == "butt")
            {
                bubbleStyle = "oval";
                dotColor = prof.Accent;
                statusText = dispName + " · Giải lao";
                return string.Format("Giãn cơ 1 nhịp giữa ca trực! {0}: {1}{2}.", projHead, todayCost, qPhrase != null ? " · " + qPhrase : "");
            }

            if (pose == "alert")
            {
                bubbleStyle = "jagged";
                dotColor = Color.FromRgb(225, 29, 72);
                bool isErr = _live != null && _live.State == "alert" && !string.IsNullOrEmpty(_live.ErrorText);
                if (isErr)
                {
                    statusText = dispName + " · Lỗi lượt chạy!";
                    string snip = _live.ErrorText.Length > 54 ? _live.ErrorText.Substring(0, 54) : _live.ErrorText;
                    return string.Format("BÁO ĐỘNG! Lượt {0} vừa báo lỗi ({1}). Kiểm tra trước khi thử lại kẻo tốn {2}!", tool, snip, model);
                }
                int remActive = Math.Max(0, (int)Math.Round(GetActiveRemainingPct()));
                string rst = FormatResetMinutes(_live != null ? _live.Reset5hMinutes : -1);
                statusText = string.Format("{0} · Còn {1}% quota!", dispName, remActive);
                return string.Format("CẢNH BÁO QUOTA! Hạn mức chỉ còn {0}%{1} · nay đã tiêu {2}. Đổi từ {3} sang Hydrogen ngay!",
                    remActive, rst != null ? " (làm mới sau " + rst + ")" : "", todayCost, model);
            }

            if (pose == "typing")
            {
                bubbleStyle = "oval";
                dotColor = Color.FromRgb(56, 189, 248);
                statusText = dispName + " · Đang soạn";
                if (ctxK >= 220)
                {
                    return string.Format("Đang gõ ở ngữ cảnh cao ({0}K tok · {1}). Gắn rõ @tên_file hoặc /compact để giảm tiền mỗi bước!", ctxK, model);
                }
                if (isHeavy)
                {
                    return string.Format("Đang bật model nặng {0}{1} — chỉ đích danh file cần sửa cho đáng từng đồng token nha!", model, qPhrase != null ? " (" + qPhrase + ")" : "");
                }
                return string.Format("Đang soạn cho {0}{1} — gắn @tên_file cụ thể giúp giảm lượt đọc tìm!", model, ctxK > 0 ? " (ngữ cảnh " + ctxK + "K tok)" : "");
            }

            if (pose == "peek")
            {
                if (!string.IsNullOrEmpty(_uiDraftTipVi))
                {
                    bool draftJagged = _uiDraftBubbleKind == "jagged";
                    bubbleStyle = draftJagged ? "jagged" : "oval";
                    dotColor = draftJagged ? Color.FromRgb(245, 158, 11) : prof.Accent;
                    statusText = dispName + (draftJagged ? " · Cảnh báo Prompt!" : " · Gợi ý Prompt");
                    return _uiDraftTipVi;
                }
                PromptPeekInfo peek = _live != null ? _live.PromptPeek : null;
                bool isJagged = peek != null && peek.HasPrompt && peek.BubbleKind == "jagged";
                bubbleStyle = isJagged ? "jagged" : "oval";
                dotColor = isJagged ? Color.FromRgb(245, 158, 11) : prof.Accent;
                statusText = dispName + (isJagged ? " · Soi đốt token!" : " · Soi ngữ cảnh");
                if (peek != null && peek.HasPrompt)
                {
                    if (peek.HeavyModelActive && (peek.HasBroadScope || peek.MissingFileAnchor)) return "NÀY! Bật " + model + " mà prompt chung chung sẽ đốt token rất gắt — hạ Hydrogen hoặc gắn file!";
                    if (peek.HighContext) return string.Format("NGỮ CẢNH ĐẠT {0}K TOK RỒI! Mở chat mới hoặc /compact để giảm chi phí các lượt sau!", ctxK);
                    if (peek.HasBroadScope) return "KHOAN! Tránh gõ 'sửa toàn bộ / fix hết' — khoanh 1-2 file cụ thể tiết kiệm gấp 3 lần!";
                }
                if (ctxK >= 200)
                {
                    return string.Format("Soi nhanh: phiên {0} đang giữ {1}K tok ({2}% cache). Xong việc hiện tại nên /compact nhé!", proj ?? "này", ctxK, cachePct);
                }
                if (isHeavy)
                {
                    return string.Format("Soi nhanh: đang chọn {0}. Nếu chỉ chỉnh UI/bug gọn nhẹ, hạ sang Hydrogen sẽ giảm ~62% chi phí.", model);
                }
                return string.Format("Soi nhanh: {0} tiêu {1}{2}. Chốt rõ file đích trước khi gửi nhé!", projHead, todayCost, qPhrase != null ? ", " + qPhrase : "");
            }

            if (pose == "thinking")
            {
                bubbleStyle = "thought";
                dotColor = Color.FromRgb(167, 139, 250);
                statusText = dispName + " · AI suy luận";
                string ctxPart = ctxK > 0 ? string.Format(" · ngữ cảnh {0}K tok ({1}% cache)", ctxK, cachePct) : "";
                return string.Format("{0} đang suy luận{1}{2}...", model, proj != null ? " trên " + proj : "", ctxPart);
            }

            if (pose == "sleep")
            {
                bubbleStyle = "thought";
                dotColor = Color.FromRgb(148, 163, 184);
                statusText = dispName + " · Tạm nghỉ";
                return string.Format("Chế độ chờ · {0}: {1} ({2} lượt){3}.", projHead, todayCost, todaySteps, qPhrase != null ? " · " + qPhrase : "");
            }

            if (pose == "happy")
            {
                bubbleStyle = "burst";
                dotColor = Color.FromRgb(52, 211, 153);
                statusText = dispName + " · Xong lượt!";
                if (_live != null && _live.LastTurnCostVnd > 0)
                {
                    return string.Format("{0}Xong gọn lượt vừa rồi ({1} bước · {2})! Phiên đạt {3}{4}.", cpPrefix, turnSteps, turnCost, sessCost, qPhrase != null ? ", " + qPhrase : "");
                }
                if (sessSteps > 0)
                {
                    return string.Format("{0}Hoàn tất lượt! Phiên {1}: {2} bước ({3}), cache đỡ tốn {4}{5}.", cpPrefix, proj ?? "hiện tại", sessSteps, sessCost, sessSaved, qPhrase != null ? " · " + qPhrase : "");
                }
                return string.Format("{0}Hoàn tất lượt gọn gàng! {1}: {2}{3}.", cpPrefix, projHead, todayCost, qPhrase != null ? " · " + qPhrase : "");
            }

            if (pose == "walk1" || pose == "walk2" || pose == "working")
            {
                bubbleStyle = "oval";
                dotColor = Color.FromRgb(56, 189, 248);
                statusText = dispName + " · Thực thi";
                string spendPart = sessSteps > 0 ? (" · phiên " + sessCost) : (" · nay " + todayCost);
                return string.Format("AI đang chạy {0} (bước #{1} · {2}){3}!", tool, turnTools, model, spendPart);
            }

            // Default calm Idle — 100% real Token Cost readout
            var idleCandidates = new List<string>();
            if (!string.IsNullOrEmpty(cp))
            {
                idleCandidates.Add(string.Format("{0} — {1}: {2}{3}.", cp, projHead, todayCost, qPhrase != null ? " · " + qPhrase : ""));
            }
            if (qPhrase != null)
            {
                idleCandidates.Add(string.Format("{0}: tiêu {1} ({2} lượt) · {3}.", projHead, todayCost, todaySteps, qPhrase));
            }
            else
            {
                idleCandidates.Add(string.Format("{0}: đã tiêu {1} qua {2} lượt gọi API quy đổi.", projHead, todayCost, todaySteps));
            }

            if (ctxK >= 220)
            {
                idleCandidates.Add(string.Format("Phiên {0} đang giữ {1}K tok ngữ cảnh ({2} lượt · {3}). Xong việc nhớ /compact cho nhẹ ví!", proj ?? "hiện tại", ctxK, sessSteps, sessCost));
            }
            else if (cachePct >= 75 && _live != null && _live.TodayCacheSavedVnd > 0)
            {
                idleCandidates.Add(string.Format("Tỉ lệ cache đạt {0}%, giúp tiết kiệm {1} hôm nay{2}.", cachePct, todaySaved, qPhrase != null ? " · " + qPhrase : ""));
            }
            else if (sessSteps > 0)
            {
                idleCandidates.Add(string.Format("Phiên hiện tại: {0} lượt ({1}){2}{3}.", sessSteps, sessCost, ctxK > 0 ? " · ngữ cảnh " + ctxK + "K tok" : "", qPhrase != null ? " · " + qPhrase : ""));
            }

            return idleCandidates[Math.Abs(_dialogueSeed) % idleCandidates.Count];
        }

        private void RefreshLiveStateAsync()
        {
            ThreadPool.QueueUserWorkItem(_ =>
            {
                bool pricingChanged = ReadPricingReadOnly(false);
                var snap = ScanLiveSnapshot();
                Dispatcher.BeginInvoke(new Action(() =>
                {
                    if (_shouldCloseFromPricing)
                    {
                        Close();
                        return;
                    }
                    if (pricingChanged)
                    {
                        EnsureBotSpritesLoaded(_activeBot);
                        ApplyScale();
                        _lastRenderedSpriteKey = "";
                        _lastAccRenderKey = "";
                        _lastRenderedBubbleKey = "";
                        if (_avatarHost != null)
                        {
                            var rebuiltMenu = BuildContextMenu();
                            _avatarHost.ContextMenu = rebuiltMenu;
                            if (_bubbleHost != null) _bubbleHost.ContextMenu = rebuiltMenu;
                        }
                    }
                    if (snap != null && !string.IsNullOrEmpty(_activeTranscriptPath))
                    {
                        EnsureTranscriptWatcher(_activeTranscriptPath);
                    }
                    string prev = _live != null ? _live.State : "idle";
                    _live = snap;

                    if (snap != null && snap.PromptPeek != null && !string.IsNullOrEmpty(snap.PromptPeek.Signature))
                    {
                        string sig = snap.PromptPeek.Signature;
                        if (!_initialPollDone) _lastSeenUserInputSig = sig;
                        else if (sig != _lastSeenUserInputSig)
                        {
                            _lastSeenUserInputSig = sig;
                            ResetTypingState();
                            _buttUntil = DateTime.MinValue;
                            _dialogueSeed++;
                        }
                    }
                    if (snap != null && snap.State != prev)
                    {
                        if (snap.State == "thinking" || snap.State == "working")
                        {
                            ResetTypingState();
                            _buttUntil = DateTime.MinValue;
                        }
                        else if (snap.State == "happy")
                        {
                            ResetTypingState();
                            _buttUntil = DateTime.MinValue;
                            SpawnParticles(false);
                        }
                        _dialogueSeed++;
                    }
                    _initialPollDone = true;
                    ApplySpriteAndText();
                }));
            });
        }

        private PetLiveSnapshot ScanLiveSnapshot()
        {
            var snap = new PetLiveSnapshot();

            // 1. Read rich Token Cost telemetry from live.json
            try
            {
                string liveFp = ResolveReadPath(_livePath, _legacyLivePath);
                string rawLive = ReadFileShared(liveFp, 2);
                if (!string.IsNullOrWhiteSpace(rawLive))
                {
                    var doc = _json.Deserialize<Dictionary<string, object>>(rawLive);
                    if (doc != null)
                    {
                        string mName = GetStr(doc, "modelName");
                        if (!string.IsNullOrEmpty(mName)) snap.Model = mName;

                        if (doc.ContainsKey("activeProject") && doc["activeProject"] is Dictionary<string, object>)
                        {
                            var ap = (Dictionary<string, object>)doc["activeProject"];
                            snap.ProjectName = GetStr(ap, "name");
                        }
                        if (doc.ContainsKey("lastTurn") && doc["lastTurn"] is Dictionary<string, object>)
                        {
                            var lt = (Dictionary<string, object>)doc["lastTurn"];
                            snap.LastTurnSteps = (int)Math.Round(GetDouble(lt, "steps"));
                            snap.LastTurnCostVnd = GetDouble(lt, "costVnd");
                        }
                        if (doc.ContainsKey("today") && doc["today"] is Dictionary<string, object>)
                        {
                            var td = (Dictionary<string, object>)doc["today"];
                            snap.TodayCostVnd = GetDouble(td, "totalCostVnd");
                            snap.TodaySteps = (int)Math.Round(GetDouble(td, "steps"));
                            snap.TodayCacheHitPct = GetDouble(td, "cacheHitRate");
                            snap.TodayCacheSavedVnd = GetDouble(td, "cacheSavingsVnd");
                            if (snap.TodayCacheSavedVnd <= 0)
                            {
                                double savUsd = GetDouble(td, "cacheSavingsUsd");
                                if (savUsd > 0) snap.TodayCacheSavedVnd = savUsd * 26075.0;
                            }
                        }
                        if (doc.ContainsKey("activeSession") && doc["activeSession"] is Dictionary<string, object>)
                        {
                            var sd = (Dictionary<string, object>)doc["activeSession"];
                            snap.SessionCostVnd = GetDouble(sd, "totalCostVnd");
                            snap.SessionSteps = (int)Math.Round(GetDouble(sd, "stepCount"));
                            snap.SessionCacheHitPct = GetDouble(sd, "cacheHitRate");
                            snap.SessionCacheSavedVnd = GetDouble(sd, "cacheSavingsVnd");
                            if (snap.SessionCacheSavedVnd <= 0)
                            {
                                double savUsd = GetDouble(sd, "cacheSavingsUsd");
                                if (savUsd > 0) snap.SessionCacheSavedVnd = savUsd * 26075.0;
                            }
                            double pkCtx = GetDouble(sd, "peakContextTokens");
                            if (pkCtx > 0) snap.CurrentContextTokens = pkCtx;
                        }
                        if (doc.ContainsKey("quota") && doc["quota"] is Dictionary<string, object>)
                        {
                            var qd = (Dictionary<string, object>)doc["quota"];
                            string qs = GetStr(qd, "quotaSource");
                            if (!string.IsNullOrEmpty(qs)) snap.QuotaSource = qs;
                            if (qd.ContainsKey("pct5h") && qd["pct5h"] != null) snap.Quota5hPct = GetDouble(qd, "pct5h");
                            if (qd.ContainsKey("pct7d") && qd["pct7d"] != null) snap.Quota7dPct = GetDouble(qd, "pct7d");
                            if (qd.ContainsKey("nextReleaseInMinutes") && qd["nextReleaseInMinutes"] != null)
                                snap.Reset5hMinutes = (int)Math.Round(GetDouble(qd, "nextReleaseInMinutes"));
                        }
                    }
                }
            }
            catch { }

            // 2. Read phase.json (deterministic hook state + normalized compact transcriptPath)
            Dictionary<string, object> phaseDoc = null;
            DateTime phaseUtc = DateTime.MinValue;
            long phaseUnixMs = 0;
            try
            {
                string phaseFp = ResolveReadPath(_phasePath, _legacyPhasePath);
                if (File.Exists(phaseFp))
                {
                    string rawPhase = ReadFileShared(phaseFp, 2);
                    if (!string.IsNullOrWhiteSpace(rawPhase))
                    {
                        phaseDoc = _json.Deserialize<Dictionary<string, object>>(rawPhase);
                        if (phaseDoc != null)
                        {
                            string tp = NormalizeCompactTranscriptPath(GetStr(phaseDoc, "transcriptPath"));
                            if (!string.IsNullOrEmpty(tp) && File.Exists(tp)) _activeTranscriptPath = tp;
                            phaseUnixMs = (long)GetDouble(phaseDoc, "updatedAtMs");
                            phaseUtc = phaseUnixMs > 0
                                ? new DateTime(1970, 1, 1, 0, 0, 0, DateTimeKind.Utc).AddMilliseconds(phaseUnixMs)
                                : File.GetLastWriteTimeUtc(phaseFp);
                        }
                    }
                }
            }
            catch { }

            // 3. Locate compact transcript.jsonl (fast-path pointer first, slow fallback scan only on cold start / >25s stale)
            string newestPath = null;
            DateTime newestMtime = DateTime.MinValue;

            if (!string.IsNullOrEmpty(_activeTranscriptPath) && File.Exists(_activeTranscriptPath))
            {
                newestPath = NormalizeCompactTranscriptPath(_activeTranscriptPath);
                try { newestMtime = File.GetLastWriteTimeUtc(newestPath); } catch { }
            }

            bool needBrainScan = string.IsNullOrEmpty(newestPath) ||
                ((DateTime.UtcNow - phaseUtc).TotalSeconds > 20.0 && (DateTime.UtcNow - _lastFullBrainScanUtc).TotalSeconds >= 25.0);

            if (needBrainScan)
            {
                _lastFullBrainScanUtc = DateTime.UtcNow;
                foreach (string surf in new[] { "antigravity", "antigravity-ide", "antigravity-cli" })
                {
                    string brain = System.IO.Path.Combine(_geminiDir, surf, "brain");
                    if (!Directory.Exists(brain)) continue;
                    try
                    {
                        foreach (string dir in Directory.GetDirectories(brain))
                        {
                            string fp = System.IO.Path.Combine(dir, ".system_generated", "logs", "transcript.jsonl");
                            if (!File.Exists(fp)) continue;
                            DateTime mt = File.GetLastWriteTimeUtc(fp);
                            if (mt > newestMtime) { newestMtime = mt; newestPath = fp; }
                        }
                    }
                    catch { }
                }
                if (!string.IsNullOrEmpty(newestPath)) _activeTranscriptPath = newestPath;
            }

            string transcriptState = "idle";
            string anchorType = null;
            bool anchorHasTools = false;

            if (newestPath != null && newestMtime > DateTime.MinValue)
            {
                int age = Math.Max(0, (int)(DateTime.UtcNow - newestMtime).TotalSeconds);
                try
                {
                    string tail = ReadTail(newestPath, 65536);
                    string[] lines = tail.Split(new[] { '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries);
                    Dictionary<string, object> lastObj = null;
                    Dictionary<string, object> lastAnchorObj = null;
                    string latestUserInput = null;
                    string latestUserCreatedAt = null;
                    double latestCtxTokens = 0;
                    string transcriptModel = null;

                    for (int i = lines.Length - 1; i >= 0; i--)
                    {
                        string ln = lines[i].Trim();
                        if (!ln.StartsWith("{")) continue;
                        Dictionary<string, object> obj = null;
                        try { obj = _json.Deserialize<Dictionary<string, object>>(ln); }
                        catch { continue; }
                        if (obj == null) continue;

                        if (lastObj == null) lastObj = obj;
                        string stType = GetStr(obj, "type");
                        if (lastAnchorObj == null && (stType == "USER_INPUT" || stType == "PLANNER_RESPONSE"))
                            lastAnchorObj = obj;

                        if (string.IsNullOrEmpty(transcriptModel))
                        {
                            string m = GetStr(obj, "model");
                            if (!string.IsNullOrEmpty(m)) transcriptModel = m;
                        }
                        if (string.IsNullOrEmpty(snap.LastTool) && obj.ContainsKey("tool_calls"))
                        {
                            IList tcs = obj["tool_calls"] as IList;
                            if (tcs != null && tcs.Count > 0)
                            {
                                var lastTc = tcs[tcs.Count - 1] as Dictionary<string, object>;
                                if (lastTc != null)
                                {
                                    string tn = GetStr(lastTc, "name");
                                    if (string.IsNullOrEmpty(tn) && lastTc.ContainsKey("function") && lastTc["function"] is Dictionary<string, object>)
                                        tn = GetStr((Dictionary<string, object>)lastTc["function"], "name");
                                    if (!string.IsNullOrEmpty(tn)) snap.LastTool = tn;
                                }
                            }
                        }
                        if (latestUserInput == null && stType == "USER_INPUT")
                        {
                            string cleaned = CleanUserInput(obj.ContainsKey("content") ? obj["content"] : null);
                            if (!string.IsNullOrEmpty(cleaned)) { latestUserInput = cleaned; latestUserCreatedAt = GetStr(obj, "created_at"); }
                        }
                        if (latestCtxTokens <= 0 && (stType == "PLANNER_RESPONSE" || stType == "CHECKPOINT"))
                        {
                            double inT = GetDouble(obj, "input_tokens");
                            double caT = GetDouble(obj, "cache_read_tokens");
                            if (inT > 0 || caT > 0) latestCtxTokens = inT + caT;
                        }
                        if (lastObj != null && lastAnchorObj != null && !string.IsNullOrEmpty(transcriptModel) && !string.IsNullOrEmpty(snap.LastTool) && latestUserInput != null && latestCtxTokens > 0) break;
                    }

                    if (!string.IsNullOrEmpty(transcriptModel)) snap.Model = transcriptModel;
                    if (latestCtxTokens > 0) snap.CurrentContextTokens = latestCtxTokens;

                    if (lastObj != null)
                    {
                        string lastType = GetStr(lastObj, "type");
                        bool hasTools = lastObj.ContainsKey("tool_calls") && (lastObj["tool_calls"] is IList) && ((IList)lastObj["tool_calls"]).Count > 0;
                        bool hasErr = lastObj.ContainsKey("error") && lastObj["error"] != null && !string.IsNullOrEmpty(Convert.ToString(lastObj["error"]));
                        anchorType = lastAnchorObj != null ? GetStr(lastAnchorObj, "type") : null;
                        anchorHasTools = lastAnchorObj != null && lastAnchorObj.ContainsKey("tool_calls") && (lastAnchorObj["tool_calls"] is IList) && ((IList)lastAnchorObj["tool_calls"]).Count > 0;

                        if (hasErr && age < 12)
                        {
                            transcriptState = "alert";
                            snap.ErrorText = Convert.ToString(lastObj["error"]);
                        }
                        else if (age >= 300)
                        {
                            transcriptState = "sleep";
                        }
                        else if (lastType == "PLANNER_RESPONSE")
                        {
                            transcriptState = (hasTools && age <= 90) ? "working" : "idle";
                        }
                        else if (lastType == "USER_INPUT")
                        {
                            transcriptState = age <= 90 ? "thinking" : "idle";
                        }
                        else if (age <= 75)
                        {
                            if (anchorType == "PLANNER_RESPONSE" && anchorHasTools) transcriptState = "working";
                            else if (anchorType == "USER_INPUT") transcriptState = "thinking";
                            else transcriptState = "idle";
                        }
                        else
                        {
                            transcriptState = "idle";
                        }
                    }

                    if (!string.IsNullOrEmpty(latestUserInput))
                    {
                        snap.PromptPeek = AnalyzePromptPeek(latestUserInput, latestUserCreatedAt, snap.Model, snap.CurrentContextTokens, age);
                    }
                }
                catch { }
            }

            snap.State = transcriptState;

            // 4. Deterministic Hook FSM Resolution (`phase.json` is sole authority when present; prevents post-Stop bounce!)
            if (phaseDoc != null && phaseUtc > DateTime.MinValue)
            {
                try
                {
                    long nowUnixMs = (long)(DateTime.UtcNow - new DateTime(1970, 1, 1, 0, 0, 0, DateTimeKind.Utc)).TotalMilliseconds;
                    long seq = (long)GetDouble(phaseDoc, "seq");
                    string ph = GetStr(phaseDoc, "phase").Trim().ToLowerInvariant();
                    string tool = GetStr(phaseDoc, "activeTool");
                    string model = GetStr(phaseDoc, "modelName");
                    string err = GetStr(phaseDoc, "error");
                    long stoppedAtMs = (long)GetDouble(phaseDoc, "stoppedAtMs");
                    long happyUntilMs = (long)GetDouble(phaseDoc, "happyUntilMs");
                    long alertUntilMs = (long)GetDouble(phaseDoc, "alertUntilMs");
                    int tCount = (int)Math.Round(GetDouble(phaseDoc, "turnToolCount"));
                    int ltSteps = (int)Math.Round(GetDouble(phaseDoc, "lastTurnSteps"));
                    double ltVnd = GetDouble(phaseDoc, "lastTurnCostVnd");
                    double phaseAgeSec = Math.Max(0, (DateTime.UtcNow - phaseUtc).TotalSeconds);

                    snap.TurnToolCount = Math.Max(0, tCount);
                    if (!string.IsNullOrEmpty(tool)) snap.LastTool = tool;
                    else if (ph == "thinking" && tCount == 0 && !(newestMtime > phaseUtc.AddMilliseconds(80) && anchorType == "PLANNER_RESPONSE" && anchorHasTools))
                        snap.LastTool = "";
                    if (ltSteps > 0) snap.LastTurnSteps = ltSteps;
                    if (ltVnd > 0) snap.LastTurnCostVnd = ltVnd;
                    if (!string.IsNullOrEmpty(model) && string.IsNullOrEmpty(snap.Model)) snap.Model = model;

                    bool isTurnActive = phaseDoc.ContainsKey("turnActive") ? Convert.ToBoolean(phaseDoc["turnActive"]) : (ph == "thinking" || ph == "working");
                    long transcriptMtimeMs = newestMtime > DateTime.MinValue
                        ? (long)(newestMtime - new DateTime(1970, 1, 1, 0, 0, 0, DateTimeKind.Utc)).TotalMilliseconds
                        : 0;
                    bool externalStartedAfterStop = stoppedAtMs > 0 && transcriptMtimeMs > (stoppedAtMs + 2500) && (transcriptState == "thinking" || transcriptState == "working");

                    if (isTurnActive && phaseAgeSec <= 180.0)
                    {
                        if (ph == "working")
                        {
                            snap.State = "working";
                            snap.ErrorText = "";
                        }
                        else if (ph == "thinking")
                        {
                            if (newestMtime > phaseUtc.AddMilliseconds(80) && anchorType == "PLANNER_RESPONSE" && anchorHasTools)
                            {
                                snap.State = "working";
                                if (snap.TurnToolCount < 1) snap.TurnToolCount = 1;
                                if (seq > 0) _transcriptPromotedSeq = seq;
                            }
                            else
                            {
                                snap.State = "thinking";
                            }
                            snap.ErrorText = "";
                        }
                    }
                    else if (!externalStartedAfterStop)
                    {
                        if (ph == "alert" && (nowUnixMs < alertUntilMs || phaseAgeSec <= 10.0))
                        {
                            snap.State = "alert";
                            snap.ErrorText = string.IsNullOrEmpty(err) ? "active_error" : err;
                        }
                        else if (ph == "done_happy" && nowUnixMs < happyUntilMs)
                        {
                            snap.State = "happy";
                            snap.ErrorText = "";
                        }
                        else
                        {
                            DateTime lastAct = newestMtime > phaseUtc ? newestMtime : phaseUtc;
                            snap.State = (DateTime.UtcNow - lastAct).TotalSeconds >= 300.0 ? "sleep" : "idle";
                            snap.ErrorText = "";
                        }
                    }
                }
                catch { }
            }

            snap.ModelLabel = HumanModelLabel(snap.Model);
            string lowModCheck = (snap.Model ?? "").ToLowerInvariant();
            for (int i = 0; i < HEAVY_MODELS.Length; i++)
            {
                if (lowModCheck.Contains(HEAVY_MODELS[i])) { snap.IsHeavyModel = true; break; }
            }

            // 5. Prefer freshest live server-side Antigravity quota from ag-usage.json
            try
            {
                string agUsageFp = ResolveReadPath(_agUsagePath, _legacyAgUsagePath);
                if (File.Exists(agUsageFp))
                {
                    string rawUsage = ReadFileShared(agUsageFp, 2);
                    if (!string.IsNullOrWhiteSpace(rawUsage))
                    {
                        var udoc = _json.Deserialize<Dictionary<string, object>>(rawUsage);
                        if (udoc != null && udoc.ContainsKey("groups") && udoc["groups"] is IList)
                        {
                            snap.QuotaSource = (udoc.ContainsKey("stale") && Convert.ToBoolean(udoc["stale"])) ? "antigravity_cached" : "antigravity_live";
                            IList groups = (IList)udoc["groups"];
                            string wantId = (lowModCheck.Contains("claude") || lowModCheck.Contains("gpt")) ? "claude_gpt" : "gemini";
                            Dictionary<string, object> chosen = null;
                            foreach (object item in groups)
                            {
                                var g = item as Dictionary<string, object>;
                                if (g == null) continue;
                                if (chosen == null) chosen = g;
                                string gid = GetStr(g, "id");
                                if (gid == wantId) { chosen = g; break; }
                                if (gid == "gemini" && wantId != "claude_gpt") chosen = g;
                            }
                            if (chosen != null)
                            {
                                if (chosen.ContainsKey("fiveHour") && chosen["fiveHour"] is Dictionary<string, object>)
                                {
                                    var b5 = (Dictionary<string, object>)chosen["fiveHour"];
                                    if (b5.ContainsKey("usedPct") && b5["usedPct"] != null)
                                        snap.Quota5hPct = GetDouble(b5, "usedPct");
                                    string rAt = GetStr(b5, "resetAt");
                                    if (!string.IsNullOrEmpty(rAt))
                                    {
                                        DateTime rUtc;
                                        if (DateTime.TryParse(rAt, CultureInfo.InvariantCulture, DateTimeStyles.AdjustToUniversal | DateTimeStyles.AssumeUniversal, out rUtc) && rUtc > DateTime.UtcNow)
                                        {
                                            snap.Reset5hMinutes = Math.Max(1, (int)Math.Ceiling((rUtc - DateTime.UtcNow).TotalMinutes));
                                        }
                                    }
                                }
                                if (chosen.ContainsKey("weekly") && chosen["weekly"] is Dictionary<string, object>)
                                {
                                    var b7 = (Dictionary<string, object>)chosen["weekly"];
                                    if (b7.ContainsKey("usedPct") && b7["usedPct"] != null)
                                        snap.Quota7dPct = GetDouble(b7, "usedPct");
                                }
                            }
                        }
                    }
                }
            }
            catch { }

            return snap;
        }

        private static PromptPeekInfo AnalyzePromptPeek(string text, string createdAt, string model, double ctxTokens, int fallbackAgeSec)
        {
            string sig = (createdAt ?? "") + "|" + text.Substring(0, Math.Min(64, text.Length));
            double promptAgeSec = fallbackAgeSec;
            if (!string.IsNullOrEmpty(createdAt))
            {
                DateTime parsedUtc;
                if (DateTime.TryParse(createdAt, CultureInfo.InvariantCulture, DateTimeStyles.AdjustToUniversal | DateTimeStyles.AssumeUniversal, out parsedUtc))
                {
                    promptAgeSec = Math.Max(0.0, (DateTime.UtcNow - parsedUtc).TotalSeconds);
                }
            }

            if (promptAgeSec > 20.0)
            {
                return new PromptPeekInfo { HasPrompt = false, Signature = sig, BubbleKind = "oval" };
            }

            var info = new PromptPeekInfo { HasPrompt = true, Signature = sig };
            int words = text.Split(new[] { ' ', '\t', '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries).Length;
            string lowModel = (model ?? "").ToLowerInvariant();
            for (int i = 0; i < HEAVY_MODELS.Length; i++) if (lowModel.Contains(HEAVY_MODELS[i])) { info.HeavyModelActive = true; break; }
            info.HasBroadScope = RE_BROAD_SCOPE.IsMatch(text);
            info.MissingFileAnchor = words >= 8 && !RE_FILE_ANCHOR.IsMatch(text);
            info.MissingOutputGuard = words >= 10 && !RE_OUTPUT_GUARD.IsMatch(text);
            info.HighContext = ctxTokens >= 200000;
            info.BubbleKind = (info.HasBroadScope || info.HighContext || (info.HeavyModelActive && (info.HasBroadScope || info.MissingFileAnchor))) ? "jagged" : "oval";
            return info;
        }

        private static string CleanUserInput(object content)
        {
            string raw = "";
            if (content is string) raw = (string)content;
            else if (content is IList)
            {
                var sb = new StringBuilder();
                foreach (object part in (IList)content)
                {
                    if (part is string) sb.Append((string)part).Append(' ');
                    else if (part is Dictionary<string, object>)
                    {
                        var d = (Dictionary<string, object>)part;
                        string t = GetStr(d, "text");
                        if (string.IsNullOrEmpty(t)) t = GetStr(d, "content");
                        if (!string.IsNullOrEmpty(t)) sb.Append(t).Append(' ');
                    }
                }
                raw = sb.ToString();
            }
            if (string.IsNullOrEmpty(raw)) return "";
            raw = RE_METADATA.Replace(raw, " ");
            raw = RE_SETTINGS_CHANGE.Replace(raw, " ");
            raw = RE_USER_REQ_TAG.Replace(raw, " ");
            return RE_WHITESPACE.Replace(raw, " ").Trim();
        }

        private void OnSnapshotContentRendered(object sender, EventArgs e)
        {
            if (_snapshotTaken) return;
            _snapshotTaken = true;
            Dispatcher.BeginInvoke(DispatcherPriority.ApplicationIdle, new Action(() =>
            {
                try
                {
                    ApplySpriteAndText();
                    UpdateLayout();
                    int w = Math.Max(220, (int)Math.Ceiling(_shell.ActualWidth));
                    int h = Math.Max(220, (int)Math.Ceiling(_shell.ActualHeight));
                    _shell.Measure(new Size(w, h));
                    _shell.Arrange(new Rect(0, 0, w, h));
                    _shell.UpdateLayout();
                    var rtb = new RenderTargetBitmap(w, h, 96, 96, PixelFormats.Pbgra32);
                    rtb.Render(_shell);
                    var enc = new PngBitmapEncoder();
                    enc.Frames.Add(BitmapFrame.Create(rtb));
                    string dir = System.IO.Path.GetDirectoryName(_cli.SnapshotPath);
                    if (!string.IsNullOrEmpty(dir)) Directory.CreateDirectory(dir);
                    using (var fs = new FileStream(_cli.SnapshotPath, FileMode.Create, FileAccess.Write)) enc.Save(fs);
                }
                catch { }
                finally { Close(); }
            }));
        }

        private static string ReadTail(string fp, int maxBytes)
        {
            using (var fs = new FileStream(fp, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete))
            {
                long len = fs.Length;
                int size = (int)Math.Min(len, maxBytes);
                long start = Math.Max(0, len - size);
                fs.Seek(start, SeekOrigin.Begin);
                byte[] buf = new byte[size];
                int read = fs.Read(buf, 0, size);
                string s = Encoding.UTF8.GetString(buf, 0, read);
                if (start > 0) { int nl = s.IndexOf('\n'); if (nl >= 0) s = s.Substring(nl + 1); }
                return s;
            }
        }

        private static string GetStr(Dictionary<string, object> dict, string key)
        {
            return (dict == null || !dict.ContainsKey(key) || dict[key] == null) ? "" : Convert.ToString(dict[key]);
        }

        private static double GetDouble(Dictionary<string, object> dict, string key)
        {
            if (dict == null || !dict.ContainsKey(key) || dict[key] == null) return 0;
            try { return Convert.ToDouble(dict[key], CultureInfo.InvariantCulture); }
            catch { return 0; }
        }

        private static string FormatCompactVnd(double vnd)
        {
            long v = (long)Math.Round(Math.Max(0, vnd));
            if (v >= 1000000) return string.Format("{0:0.00}M₫", v / 1000000.0);
            if (v >= 1000) return string.Format("{0:0}K₫", Math.Round(v / 1000.0));
            return v + "₫";
        }

        private static double Clamp(double v, double lo, double hi) { return v < lo ? lo : (v > hi ? hi : v); }
    }

    public static class Program
    {
        private static CliOptions ParseCli(string[] args)
        {
            var opts = new CliOptions();
            if (args == null) return opts;
            for (int i = 0; i < args.Length; i++)
            {
                string a = args[i];
                string val = null;
                if (a.StartsWith("--") && a.Contains("=")) { int eq = a.IndexOf('='); val = a.Substring(eq + 1); a = a.Substring(0, eq); }
                else if (i + 1 < args.Length) val = args[++i];
                if (a == "--bot" || a == "--skin") opts.BotOverride = val;
                else if (a == "--pose") opts.PoseOverride = val;
                else if (a == "--bubble") opts.BubbleOverride = val;
                else if (a == "--text") opts.TextOverride = val;
                else if (a == "--acc" || a == "--accessory") opts.AccOverride = val;
                else if (a == "--theme") opts.ThemeOverride = val;
                else if (a == "--aura") opts.AuraOverride = val;
                else if (a == "--snapshot") opts.SnapshotPath = val;
            }
            return opts;
        }

        [STAThread]
        public static void Main(string[] args)
        {
            CliOptions cli = ParseCli(args);
            if (!string.IsNullOrEmpty(cli.SnapshotPath))
            {
                var app = new Application { ShutdownMode = ShutdownMode.OnMainWindowClose };
                app.Run(new OverlayWindow(cli));
                return;
            }
            bool createdNew;
            using (var mutex = new Mutex(true, "AntigravityShinnosukeWindowOverlaySingleInstance", out createdNew))
            {
                bool owned = createdNew;
                if (!owned)
                {
                    try { owned = mutex.WaitOne(800); }
                    catch (AbandonedMutexException) { owned = true; }
                    catch { owned = false; }
                }
                if (!owned) return;
                try
                {
                    var app = new Application { ShutdownMode = ShutdownMode.OnMainWindowClose };
                    app.Run(new OverlayWindow(cli));
                }
                finally
                {
                    try { mutex.ReleaseMutex(); } catch { }
                }
            }
        }
    }
}
