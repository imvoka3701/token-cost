<div align="center">

<img src="./plugin/assets/logo.svg" alt="Antigravity Token Cost Logo" width="88" height="88" />

# Antigravity Token Cost & Quota Guard

**Bảo vệ chủ động từng % quota gói Plus · Pro · Ultra ngay từ đầu phiên, bắt tận gốc các điểm đứt gãy KV Cache và đo chính xác từng đồng token ngay lúc đang code.**

[![Version](https://img.shields.io/badge/version-v2.4.0-3B82F6?style=flat-square)](https://github.com/imvoka3701/token-cost/releases)
[![Platform](https://img.shields.io/badge/Antigravity-App%20%C2%B7%20IDE%20%C2%B7%20CLI-7C3AED?style=flat-square)](https://antigravity.google)
[![Protocol](https://img.shields.io/badge/MCP%20App-ext--apps%20v1-10B981?style=flat-square)](https://modelcontextprotocol.io)
[![Zero Cloud](https://img.shields.io/badge/telemetry-100%25%20local-F59E0B?style=flat-square)](#kiến-trúc--điểm-nhấn-kỹ-thuật)
[![License: MIT](https://img.shields.io/badge/license-MIT-64748B?style=flat-square)](./ide-extension/LICENSE)

</div>

---

## Vì sao mình viết plugin này?

Ai dùng Antigravity cường độ cao cũng từng gặp cảnh này: đang bật **Gemini 4 Carbon** hoặc **Claude Opus 5.5** kéo một mạch 300K–500K ngữ cảnh cực kỳ mượt, đùng một cái chạm trần cửa sổ 5 giờ mà không rõ bước nào vừa đốt mạnh nhất — do quên `/compact`, do gọi thừa subagent làm mất prompt cache, hay do dùng model hạng nặng cho việc sửa 3 dòng CSS.

**Antigravity Token Cost** giải quyết thẳng bài toán đó trên cả **3 bề mặt (Antigravity App, Antigravity IDE và Antigravity CLI)** mà **không tốn thêm bất kỳ token nào của model** và **không gửi một byte dữ liệu nào ra ngoài máy bạn**:

- **Quota Guard chủ động tại `SessionStart` (`Tắt` · `Cân bằng` · `Tiết kiệm gắt`):** nạp bản đồ thư mục nén (`<=1.4 KB`) một lần duy nhất đầu phiên để triệt tiêu các lượt dò file mù mà vẫn giữ **99%+ độ khớp tiền tố KV Cache** ở mọi lượt sau; ép đọc file theo vùng `<=200` dòng song song, chặn nạp ảnh trực tiếp trong phiên `>150K` token và tự nhường không lặp snapshot nếu máy bạn đang cài song song `agy-fast`.
- **Điều phối nhịp độ chuẩn riêng cho từng gói `Plus`, `Pro` và `Google AI Ultra`:** đọc trực tiếp cả 2 nhóm hạn mức **Gemini Models** và **Claude / GPT Models** từ `agy /usage` + `/credits`, tính thẳng **Định mức an toàn theo ngày (`<= X% / ngày`)** để gói Plus/Pro không hụt hơi giữa tuần và tự động siết sang chế độ *Tiết kiệm gắt* khi hạn mức còn `<= 35%`.
- **Kiểm toán rò rỉ Quota 7 ngày từ Transcript thật:** đo trực tiếp tỷ lệ khớp KV Cache, đếm số lần vỡ cache do nghỉ quá 5 phút hoặc đổi model giữa phiên, chỉ số gộp lệnh (`lượt LLM / 10 tool`), bước vượt ngưỡng nén và lượt dùng dư model nặng.
- **Gọt Prompt thực chiến gắn `@file` thật từ dự án (0 token, không văn mẫu máy móc):** tự động quét và gợi ý chip `@file` thực tế trong workspace đang mở, gọt thành câu lệnh tự nhiên đi thẳng vào trọng tâm — tuyệt đối không sinh các khung văn mẫu cứng nhắc kiểu `@[điền tên file...]`.
- **Bóc tách chi phí USD & VND chính xác từng bước + Trợ lý Chibi Shinnosuke** (4 trang phục × 12 tư thế) bám sát vòng đời thực thi thực tế của AI.

![Giao diện Tổng quan Liquid Glass & Tách mức Effort](./docs/assets/dashboard-overview.png)

---

## Những thứ bạn có ngay khi cài xong

### 1. Quota Guard chủ động cho Plus · Pro · Ultra & Gọt Prompt gắn `@file` thật
Thay vì chỉ vẽ biểu đồ thụ động rồi để người dùng tự xoay xở khi chạm trần, tab **Quota & Prompt** tích hợp cơ chế bảo vệ kép từ đầu phiên tới từng câu lệnh:

- **1-Click Quota Guard (`SessionStart`):** tự động bơm sơ đồ cấu trúc repo tinh gọn và bộ quy tắc đọc file theo dòng, gộp lệnh song song, bảo vệ KV Cache ngay lượt mở màn (tiết kiệm ~25–35% lượng tiêu hao mỗi phiên mà không cần copy-paste thủ công). Khi hạn mức 5h hoặc tuần tụt xuống `<= 35%`, Guard tự động siết sang chế độ *Tiết kiệm gắt* và gửi nhắc nhở inline `0 token` (`systemMessage: ""`).
- **Định mức nhịp ngày & Nhìn xuyên 2 rổ hạn mức:** hiển thị song song hạn mức còn lại của cả **Gemini Models** lẫn **Claude / GPT Models** (+ **AI Credits**), kèm con số **An toàn `<= X% / ngày`** tính theo thời điểm reset tuần thực tế của tài khoản.
- **Chẩn đoán 4 lỗ hổng đốt quota từ lịch sử thật:** chỉ rõ bạn vừa mất bao nhiêu tiền quy đổi vì vỡ KV Cache sau các quãng nghỉ `>5 phút`, gọi lẻ từng tool mỗi lượt, quên `/compact` khi vượt `180K` token, hoặc bật `Carbon / Opus` cho các lượt trả lời ngắn.
- **Gọt Prompt 0-Token không AI Slop:** tự khớp từ khoá với danh sách file thật trong dự án để hiển thị dãy chip `@file` bấm ghim 1 chạm, định tuyến model theo đúng phần trăm quota đang còn và xuất ra câu lệnh tự nhiên, súc tích gửi thẳng vào khung chat.

![Đồng bộ Live Quota & Tối ưu Prompt 0-Token](./docs/assets/quota-optimizer.png)

### 2. Trợ lý Chibi Shinnosuke — Hoạt động theo Hook thật, không nhảy vô tội vạ
Không phải một tấm GIF trang trí đứng lặp vô nghĩa. Shinnosuke (với 4 trang phục: **Shin Cá Sấu**, **Shin Khủng Long**, **Shin & Bạch Tuyết**, **Shin Siêu Nhân**) được nối thẳng vào máy trạng thái hữu hạn (FSM) từ lifecycle hooks của Antigravity:

- **AI đang suy luận (`PreInvocation`):** đứng gãi cằm suy nghĩ (`thinking`), báo tên model và dung lượng ngữ cảnh hiện tại (`K tok`).
- **AI phát lệnh gọi tool (`PostInvocation` / `PostToolUse`):** chạy loăng quăng hoặc gõ bàn phím (`walk1`/`walk2`/`working` — tự dừng lại đứng gõ ngay khi bạn rê chuột vào), hiển thị đúng tên tool đang thực thi (`edit_file`, `run_command`...) và bước thứ `#N` trong lượt.
- **Hoàn tất lượt (`Stop: NO_TOOL_CALL`):** nhảy mừng (`happy`) đúng `4.2 giây` tổng kết số bước + chi phí vừa tiêu và phần trăm quota 5h còn lại, sau đó tự đứng nghỉ bình tĩnh.
- **Cảnh báo nóng (`alert` / `peek`):** đổi sang khung thoại gai nhọn kiểu manga khi quota tụt dưới `30%` hoặc khi phát hiện bạn đang gõ một câu nhắc dễ đốt sạch ngữ cảnh.
- **Gắn chặt trong khung cửa sổ Antigravity:** ở chế độ *Khắp Antigravity* (Windows), Shin tự bám theo viền cửa sổ thực của Antigravity và **ẩn tức thì** ngay khoảnh khắc bạn `Alt+Tab` sang ứng dụng khác hoặc ra ngoài Desktop.
- **Xưởng Chibi (Chibi Atelier) — Phối đồ & Tự tạo nhân vật riêng:** trang bị **8 phụ kiện vẽ tay Cel-Shaded** (*Mầm Tài Lộc, Vương Miện Mini, Vòng Thiên Thần, Vịt Vàng Đội Đầu, Mũ Nồi Hoạ Sĩ, Sừng Tiểu Quỷ, Mũ Phù Thuỷ, Đĩa Bay Hộ Vệ*) tự bám khớp toạ độ đỉnh đầu qua đủ 48 khung hình, **5 giao diện bóng thoại Manga**, **5 hiệu ứng hạt vector**, **4 kiểu hào quang dưới chân**, đặt biệt danh/câu cửa miệng riêng, hoặc **tự tải từ 1–4 bức ảnh bất kỳ** để hệ thống tự khử nền màu trơn, căn chân chạm đất, sinh đủ 12 tư thế chạy thực tế trên cả Panel lẫn Windows Overlay và đóng gói chia sẻ định dạng `.chibipack`.

![4 Trang phục Shinnosuke & Bong bóng thoại dữ liệu thực](./docs/assets/shinnosuke-companion.png)

### 3. Bảng so giá 15+ Model & Studio Liquid Glass tuỳ biến sâu
Nhập số lượng token hoặc dán thẳng một đoạn mã nguồn để đặt lên bàn cân toàn bộ dải model của Antigravity (**Gemini 4 Hydrogen / Neon / Carbon / Argon**, **Gemini 3.8 Flash / 3.1 Pro**, **Claude Sonnet / Opus 5.5 & 4.x**), tự tính bậc giá ngữ cảnh dài `>200K` và tỷ lệ chênh lệch so với model chuẩn bạn đang chọn. Giao diện hỗ trợ đổi màu chủ đạo, preset kính mờ iOS 26 hoặc tải ảnh nền cá nhân (tự động đo độ sáng ảnh để đảo tương phản chữ sáng/tối).

![Bảng so sánh chi phí đa Model](./docs/assets/model-comparator.png)

---

## Kiến trúc & Điểm nhấn kỹ thuật

Plugin được thiết kế để chạy nền hàng giờ liền bên cạnh Antigravity mà không gây rò rỉ RAM, không khoá file log và không can thiệp trái phép vào hệ điều hành:

```mermaid
flowchart LR
    subgraph AG["Google Antigravity (App · IDE · CLI)"]
        TR["transcript.jsonl\n(Appended JSONL)"]
        HK["Lifecycle Hooks\nSessionStart · Pre/PostInvocation · PostToolUse · Stop"]
        CL["agy /usage & /credits"]
    end

    subgraph CORE["Unified Core (~/.gemini/plugin_data/token-cost/)"]
        IDX["Incremental Byte-Offset Indexer\nusage-index-v2.json · O(Δ bytes)"]
        PH["Turn-Locked FSM\nphase.json + live.json (Atomic .tmp -> rename + .bak)"]
        QT["Live Quota & Circuit Breaker\nag-usage.json"]
    end

    subgraph UI["Surfaces"]
        APP["MCP App & IDE Webview\nSingle-file Liquid Glass UI"]
        OV["AntigravityChibiOverlay.exe\nWPF + Dual FileSystemWatcher + DWM Bounds"]
    end

    TR -->|"Đọc phần đuôi tăng thêm"| IDX
    TR -->|"FileSystemWatcher (<40ms)"| OV
    HK -->|"Cập nhật <2ms"| PH
    CL -->|"Đồng bộ nền có khoá"| QT
    IDX --> APP
    QT --> APP
    PH --> APP
    PH -->|"FileSystemWatcher"| OV
    QT --> OV
```

1. **Bộ lập chỉ mục tăng trưởng theo Byte (`O(Δ bytes)` Incremental Scanner):**
   Thay vì đọc và `JSON.parse` lại hàng trăm megabyte lịch sử mỗi lần mở bảng, [`core/scanner.js`](./core/scanner.js) lưu vị trí `byteOffset` đã xử lý của từng phiên vào `usage-index-v2.json` và gộp sẵn vào các bucket theo giờ (`epochHour|model|isCheckpoint|isLong200k`). Mỗi lần làm mới chỉ `fs.readSync` đúng phần byte mới nối thêm ở cuối file và kiểm tra tính toàn vẹn dòng JSON trước khi dịch con trỏ — hạ thời gian quét 370+ phiên (hàng trăm triệu token) từ `~2,170ms` xuống còn **`~19ms`** (nhanh hơn **110 lần**), giữ mức RAM của tiến trình Node ở ngưỡng `~65 MB`.
2. **Máy trạng thái Hook khoá theo lượt & Chống dội ngược (`Turn-Locked FSM`):**
   [`hook-track-cost.js`](./plugin/src/hook-track-cost.js) chuẩn hoá đường dẫn `transcript_full.jsonl` sang bản rút gọn `transcript.jsonl`, tự phát hiện `tool_calls` ngay tại `PostInvocation` để chuyển trạng thái tức thì mà **không đụng vào `PreToolUse`** (tránh làm ảnh hưởng hộp thoại xin quyền công cụ gốc của Antigravity). Cờ khoá `turnActive` + `stoppedAtMs` triệt tiêu hoàn toàn hiện tượng log trễ làm bot nhảy ngược lại trạng thái đang chạy sau khi lượt đã kết thúc.
3. **Overlay Windows chuẩn sạch — Không Hook bàn phím, bám sát khung DWM & WebView2:**
   [`AntigravityChibiOverlay.cs`](./overlay/AntigravityChibiOverlay.cs) biên dịch trực tiếp bằng `.NET Framework 4.x` có sẵn trên Windows (không cần cài thêm runtime ngoài, chỉ giải mã duy nhất 1 bộ trang phục đang mặc ở `DecodePixelWidth = 240`).
   - Sử dụng `DwmGetWindowAttribute(DWMWA_EXTENDED_FRAME_BOUNDS)` kết hợp chuỗi `GetAncestor(..., GA_ROOT / GA_ROOTOWNER)` để nhận diện chính xác khung cửa sổ Antigravity kể cả khi tiêu điểm chuột đang nằm sâu trong tiến trình con `msedgewebview2.exe`, kết hợp `WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE` để không bao giờ cướp tiêu điểm gõ phím.
   - **Bộ lọc gõ phím 6 lớp chống nhầm cuộn chuột:** tuyệt đối **không** dùng `SetWindowsHookEx` hay `GetAsyncKeyState` (không đọc phím hệ thống). Kết hợp nhịp `GetLastInputInfo`, trạng thái ẩn con trỏ khi gõ chữ của Windows (`GetCursorInfo` / `CURSOR_SHOWING == 0`) và cổng chặn xung tần số cao `<42ms` để loại bỏ 100% thao tác lăn chuột / vuốt hai ngón trackpad.
4. **Lưu trữ nguyên tử chống hỏng file (`Atomic Persistence + Backup Recovery`):**
   Mọi trạng thái người dùng nằm gọn trong chuẩn `~/.gemini/plugin_data/token-cost/` ([`core/storage.js`](./core/storage.js)). Cấu hình được ghi qua file tạm `.tmp` rồi `rename` nguyên tử kèm bản sao `.bak` tự khôi phục nếu mất điện hoặc tắt ngang; tiến trình C# chỉ đọc `pricing.json` một chiều và gửi thay đổi menu chuột phải qua `overlay-intent.json` để triệt tiêu hoàn toàn xung đột ghi đè đa tiến trình.

---

## Cài đặt trong 30 giây

### Cách 1: Cài trực tiếp từ bản đóng gói sẵn (Khuyên dùng)

Tải 2 gói cài đặt tại mục [**Releases**](https://github.com/imvoka3701/token-cost/releases):

- **Cho Antigravity App:** giải nén `token-cost-plugin-2.3.0.zip` vào thư mục:
  - **Windows:** `%USERPROFILE%\.gemini\config\plugins\token-cost`
  - **macOS / Linux:** `~/.gemini/config/plugins/token-cost`
- **Cho Antigravity IDE / VS Code:** mở Command Palette -> `Extensions: Install from VSIX...` và chọn file `antigravity-token-cost-2.3.0.vsix` (hoặc cài qua dòng lệnh):
  ```bash
  antigravity --install-extension antigravity-token-cost-2.3.0.vsix --force
  ```

### Cách 2: Tự build và đồng bộ trực tiếp từ mã nguồn

Yêu cầu **Node.js >= 20** (trên Windows sẽ tự dùng `csc.exe` tích hợp sẵn của `.NET Framework` để biên dịch thêm `AntigravityChibiOverlay.exe`):

```bash
git clone https://github.com/imvoka3701/token-cost.git
cd token-cost
npm install

# Đóng gói toàn bộ bundle, biên dịch Overlay, cài thẳng plugin vào ~/.gemini/config/plugins/token-cost và xuất .zip + .vsix
npm run build:all

# Chạy bộ kiểm thử tự động (Storage, Pricing, Incremental Scanner, Live Quota, Hook FSM, MCP Server)
npm test
```

---

## Cách sử dụng

- **Mở bảng điều khiển trực quan:** bấm biểu tượng **Token Cost** ở thanh bên trái, mở từ menu `+` trong khung chat phụ (*Aux Pane*), hoặc nhắn trực tiếp trong Antigravity:
  - *"Mở bảng Token Cost"*
  - *"Hôm nay và tháng này mình tiêu hết bao nhiêu tiền token trên từng dự án?"*
  - *"Phiên hội thoại hiện tại tốn bao nhiêu và tiết kiệm được bao nhiêu nhờ cache?"*
  - *"So sánh chi phí 80K input, 300K cache read và 12K output giữa tất cả các model"*
- **Dùng qua dòng lệnh (CLI độc lập không cần mở giao diện):**
  ```bash
  node plugin/dist/cli.cjs today
  node plugin/dist/cli.cjs summary --days 30 --surface all
  node plugin/dist/cli.cjs session
  node plugin/dist/cli.cjs compare --in 50000 --cache 200000 --out 8000
  ```

---

## Cấu trúc thư mục

```text
token-cost/
├── core/                  # Nhân tính giá 15+ model, Incremental Scanner, Live Quota, Prompt Optimizer, Storage v2
├── ui/                    # Giao diện Liquid Glass dùng chung + Bộ điều khiển & hội thoại Shinnosuke
├── overlay/               # Ứng dụng WPF C# gắn khung cửa sổ Antigravity + 48 sprite PNG tách nền chuẩn
├── plugin/                # Plugin gốc cho Antigravity App (plugin.json, MCP Server, Lifecycle Hooks, Skill)
├── ide-extension/         # Extension cho Antigravity IDE / VS Code (Status Bar, Sidebar View, Estimator)
├── docs/assets/           # Ảnh chụp giao diện thực tế phục vụ tài liệu
└── scripts/               # Trình đóng gói một lệnh (build.mjs) & bộ test tích hợp (test.mjs)
```

## Giấy phép

Phát hành theo giấy phép [MIT](./ide-extension/LICENSE). Mọi dữ liệu thống kê, lịch sử hội thoại và cấu hình đều nằm cục bộ 100% trên thiết bị của bạn.
