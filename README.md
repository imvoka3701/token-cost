<div align="center">

<img src="./plugin/assets/logo.svg" alt="Antigravity Token Cost Logo" width="84" height="84" />

# Antigravity Token Cost & Quota Guard

### Kiểm soát từng % quota Google AI, chặn đứt gãy KV Cache và nuôi cả đội hình Chibi sống theo tiến trình AI — 100% chạy trên máy bạn.

<p>
  <a href="https://github.com/imvoka3701/token-cost/releases"><img src="https://img.shields.io/badge/release-v2.4.0-6366F1?style=for-the-badge" alt="Version v2.4.0" /></a>
  <a href="https://antigravity.google"><img src="https://img.shields.io/badge/Antigravity-App%20%C2%B7%20IDE%20%C2%B7%20CLI-0EA5E9?style=for-the-badge" alt="Antigravity App IDE CLI" /></a>
  <a href="https://modelcontextprotocol.io"><img src="https://img.shields.io/badge/MCP%20App-ext--apps%20v1-10B981?style=for-the-badge" alt="MCP App" /></a>
  <a href="#architecture"><img src="https://img.shields.io/badge/Telemetry-100%25%20Local-F59E0B?style=for-the-badge" alt="100% Local" /></a>
  <a href="./ide-extension/LICENSE"><img src="https://img.shields.io/badge/License-MIT-475569?style=for-the-badge" alt="MIT License" /></a>
</p>

<p>
  <a href="#quota-prompt"><strong>Quota & Prompt</strong></a> &nbsp;·&nbsp;
  <a href="#chibi-studio"><strong>Chibi Studio</strong></a> &nbsp;·&nbsp;
  <a href="#liquid-glass"><strong>Liquid Glass & So giá</strong></a> &nbsp;·&nbsp;
  <a href="#architecture"><strong>Kiến trúc</strong></a> &nbsp;·&nbsp;
  <a href="#install"><strong>Cài đặt 30 giây</strong></a> &nbsp;·&nbsp;
  <a href="#examples"><strong>Ví dụ sử dụng</strong></a>
</p>

<br />

<img src="./docs/assets/hero-showcase.png" alt="Antigravity Token Cost — Liquid Glass Overview & Chibi Studio Showcase" width="100%" />

</div>

<br />

<table>
  <tr>
    <td width="25%" align="center">
      <strong>Quota Guard Chủ Động</strong><br />
      <sub>Giảm ~25–35% hao quota qua <code>SessionStart</code>, giữ 99%+ độ khớp KV Cache</sub>
    </td>
    <td width="25%" align="center">
      <strong>Quét 19ms · O(Δ bytes)</strong><br />
      <sub>Đọc nối đuôi từng byte trên 400+ phiên, không khóa log, ~65 MB Node RAM</sub>
    </td>
    <td width="25%" align="center">
      <strong>7 Chibi · Squad 5 Bot</strong><br />
      <sub>Tự tách dự án theo từng cửa sổ (HWND), Zero-Bloat RAM Guard ≤ 85 MB</sub>
    </td>
    <td width="25%" align="center">
      <strong>100% Local · 0 Token</strong><br />
      <sub>Không gửi dữ liệu ra ngoài, tự nạp ngay lịch sử + quota thật khi vừa cài</sub>
    </td>
  </tr>
</table>

---

## Giải quyết đúng nỗi đau khi code nặng với Antigravity

Khi chạy **Gemini 4 Carbon** hoặc **Claude Opus 5.5** kéo dài 250K–500K ngữ cảnh, bạn rất dễ chạm trần cửa sổ 5 giờ hoặc cạn trần tuần giữa chừng mà không rõ nguyên nhân: quên `/compact`, nghỉ quá 5 phút làm trượt sạch KV Cache, tách nhiều subagent cold-start, hay dùng model hạng nặng cho một cú sửa CSS 3 dòng.

**Antigravity Token Cost** gắn thẳng vào vòng đời thực thi của **Antigravity App**, **Antigravity IDE** và **Antigravity CLI** để cho bạn nhìn thấy toàn bộ bức tranh ngay từ lần mở đầu tiên — hoàn toàn tự động theo tài khoản Google đang đăng nhập, tốn **0 token gọi model**.

---

<a id="quota-prompt"></a>
## 1. Quản lý Quota đa Pool, Kiểm toán KV Cache & Gọt Prompt 0-Token

<img src="./docs/assets/quota-optimizer.png" alt="Multi-Pool Live Quota, 7-Day KV-Cache Leak Forensics and Zero-Token Prompt Tightener" width="100%" />

<br />

### Những gì hoạt động tự động ngay khi vừa cài

- **Đọc trực tiếp hạn mức thật từ tài khoản Google (Song song ngay frame 1):** gọi song song `agy -p /usage`, `/credits` và `agy models` gối đầu lúc quét lịch sử để hiển thị tức thì cả 2 rổ hạn mức **Nhóm Gemini** và **Nhóm Claude & GPT** cùng **AI Credits**, bấm chuyển qua lại giữa 2 pill để soi riêng cửa sổ 5h, trần tuần và giờ nhả hạn mức của từng nhóm.
- **Quota Guard tự động tại `SessionStart` (`Tắt` · `Cân bằng` · `Tiết kiệm gắt`):** nạp bản đồ cấu trúc dự án gọn `<= 1.4 KB` đúng 1 lần đầu phiên để triệt tiêu các lượt dò file mù mà giữ nguyên **99%+ KV-Cache prefix** ở lượt 2..N; tự nhường nếu máy đã cài `agy-fast`; tự siết sang *Tiết kiệm gắt* khi quota còn `<= 35%` và phát nhắc inline `0 token` khi chạm mốc `/compact`.
- **Chẩn đoán Rò rỉ Quota 7 ngày từ transcript thật:** bóc tách thẳng 4 lỗ hổng đốt tiền thật trên máy bạn — **Độ khớp KV Cache** (số lần vỡ do nghỉ `>5 phút` hoặc đổi model giữa phiên), **Chỉ số gộp lệnh** (`lượt LLM / 10 tool`), **Bước vượt ngưỡng ngữ cảnh**, và **Lượt ngắn dùng dư Carbon/Opus**.
- **Gọt Prompt Thực chiến gắn `@file` thật (0 token, không văn mẫu):** tự khớp từ khóa với cây file thật của workspace để gắn chip `@file` 1 chạm, tự đọc đúng rổ quota của model bạn định dùng (`Claude` vs `Gemini`) để đề xuất hạ bậc hoặc chuyển pool còn dư địa cao, rồi viết lại câu lệnh tự nhiên gửi thẳng vào khung chat.

#### Ví dụ thực tế: Gọt prompt trước khi bấm gửi

| Trước khi gọt (`Claude Opus 5.5` · pool Claude còn `14%`) | Sau khi gọt (tự động ở `0 token`) |
| :--- | :--- |
| *"Xin chào bạn ơi giúp mình kiểm tra và refactor toàn bộ dự án, fix hết lỗi bảo mật và tối ưu lại tất cả các file giúp mình với nhé."* | *"Kiểm tra và refactor toàn bộ dự án, fix hết lỗi bảo mật và tối ưu lại tất cả các file. Chỉ khoanh vùng đọc và sửa đúng các file liên quan trực tiếp thay vì quét cả repo, sửa trực tiếp vào code và tóm tắt ngắn gọn thay đổi."* |
| **Điểm gọn:** `28/100` · **Vòng lặp ước tính:** `16 lượt` · **Chi phí:** `61,335₫` | **Model đề xuất:** `Gemini 4 Hydrogen` *(nhóm Gemini còn `69%`)* · **Vòng lặp:** `5 lượt` · **Tiết kiệm:** **`-96%`** (`2,702₫`) |

#### Hỗ trợ đầy đủ tất cả các gói Google Antigravity

| Gói tài khoản | Nhận diện tự động | Cửa sổ đo live | Ngưỡng nhắc `/compact` |
| :--- | :--- | :--- | :--- |
| **Individual (Free)** | Tự nhận gói trần tuần | Trần tuần (7 ngày) | `150K` token |
| **Google AI Plus** | Tự nhận gói tuần (chọn `Plus` 1 lần) | Trần tuần (7 ngày) | `150K` token |
| **Google AI Pro** | Tự nhận 5h + tuần | Cửa sổ 5 giờ + Trần tuần | `180K` token |
| **Google AI Ultra** | Tự nhận 5h + tuần (chọn `Ultra` 1 lần) | Cửa sổ 5 giờ + Trần tuần + AI Credits | `250K` token |
| **Gemini Enterprise** | Tự nhận qua cấu hình GCP / model | Cửa sổ 5 giờ + Trần tuần | `250K` token |
| **Direct Gemini API** | Tự nhận `modelProvider = gemini` | Chi phí trực tiếp USD & VND | `250K` token |

> **Lưu ý:** `%` quota thật, giờ reset và chi phí token luôn đọc trực tiếp từ tài khoản Google đang đăng nhập và transcript cục bộ — chính xác 100% trên mọi gói.

---

<a id="chibi-studio"></a>
## 2. Chibi Studio, Đội hình 5 Bot & Xưởng Tạo Nhân Vật

<img src="./docs/assets/chibi-studio.png" alt="Chibi Studio with HWND Window Isolation, 5-Chibi Squad, RAM Governor, and Zero-Token Avatar Lab" width="100%" />

<br />

<img src="./docs/assets/chibi-roster-showcase.png" alt="7 Built-in Studio Chibis and 8 Orbital Sidekick Gear Modules" width="100%" />

<br />

Không phải ảnh GIF lặp vô nghĩa — **Chibi Studio** nối thẳng vào **máy trạng thái hữu hạn (Turn-Locked FSM)** của Antigravity lifecycle hooks và định tuyến thông minh theo từng cửa sổ ứng dụng:

- **Tách biệt từng cửa sổ & từng dự án (`WindowProjectRouter` · HWND):** mở song song 2–3 cửa sổ Antigravity cho nhiều dự án khác nhau, Chibi tự bám đúng dự án, đúng model và đúng rổ quota (`Gemini` hay `Claude`) của cửa sổ bạn đang làm việc — không bao giờ hiển thị nhầm thông số của dự án đang chạy nền.
- **Đội hình tối đa 5 Chibi cùng lúc + Zero-Bloat RAM Engine:** thả cùng lúc 1 bot chính + 4 đồng đội lên cửa sổ Antigravity. Overlay Windows WPF biên dịch thuần `.NET Framework 4.x`, tắt DirectX 9 MILCore (`RenderMode.SoftwareOnly`), dùng bể giải mã LRU lười theo từng khung hình (`6–14` frame sống) và tự cảm biến áp lực RAM hệ thống — **chạy mượt 3 Chibi chỉ tốn `~46 MB RAM`**, có thanh trượt đặt trần RAM `60–180 MB` ngay trong Studio.
- **Bám sát viền cửa sổ thực, không bao giờ cướp chuột/phím:** dùng `DWMWA_EXTENDED_FRAME_BOUNDS` + `WS_EX_NOACTIVATE`, tự ẩn tức thì khi bạn `Alt+Tab` sang ứng dụng khác hoặc Desktop, không dùng `SetWindowsHookEx` / keylogger và có bộ lọc 6 lớp chống nhầm cuộn chuột thành gõ phím.
- **Xưởng tạo Chibi 0-Token (Avatar Lab):**
  - **Gen Z Vibe Auto-Builder:** gõ 1 dòng mô tả (*"hồ ly tóc trắng áo đỏ cầm kiếm katana"*) hoặc bấm 6 chip gu sẵn để lắp ngay Chibi Vector SVG sắc nét.
  - **Modular Anime SVG Studio:** tự phối đầu, tóc 2 tông màu ombre (`hairTipColor`), mắt, miệng, trang phục, đạo cụ và xuất file `.svg` sắc nét mọi kích thước.
  - **1 Ảnh / Link / `.ZIP` -> Đủ 12 Biểu Cảm Tự Động:** thả ảnh `.PNG/.JPG/.WebP/.SVG`, nhấn `Ctrl+V` dán trực tiếp từ clipboard/Pinterest, dán link `https://`, hoặc **nhập thẳng gói `.zip` / `.chibipack`** — bộ giải nén ZIP tích hợp tự tách nền sạch viền, dùng CV bắt cặp mắt để tái tạo đủ 12 biểu cảm sống động và đồng bộ ngay sang cả Panel lẫn Windows Overlay.

<details>
<summary><strong>Xem bảng phản xạ 12 trạng thái Hook FSM của Chibi</strong></summary>

<br />

| Sự kiện Antigravity | Tư thế Chibi | Kiểu bóng thoại | Dữ liệu thực hiển thị |
| :--- | :--- | :--- | :--- |
| `PreInvocation` | `thinking` (gãi cằm suy luận) | Đám mây suy nghĩ | Tên model + dự án hiện tại + ngữ cảnh `K tok` + `% cache` |
| `PostInvocation` / `PostToolUse` | `working` / `walk1` / `walk2` | Bóng thoại chuẩn | Tên tool đang chạy (`edit_file`, `run_command`...) + bước `#N` |
| `Stop: NO_TOOL_CALL` | `happy` (`4.2s` ăn mừng) | Bóng nổ manga | Tổng số bước + chi phí lượt vừa xong + `%` quota 5h còn lại |
| `Stop: ERROR` / Quota `<= 30%` | `alert` (báo động) | Bóng gai nhọn | Cảnh báo rổ quota sắp cạn (phân biệt rõ trần 5h vs trần tuần) |
| Đang gõ prompt nặng rủi ro | `typing` / `peek` | Bóng gai nhọn | Gợi ý cắt gọn tức thì khi phát hiện quét rộng / model quá nặng |
| Rảnh `>= 5 phút` | `sleep` (ngủ gật) | Đám mây nhẹ | Tạm nghỉ tiết kiệm CPU/FPS xuống nhịp thấp |

</details>

---

<a id="liquid-glass"></a>
## 3. Liquid Glass & So giá 15+ Model

<img src="./docs/assets/dashboard-overview.png" alt="Obsidian Cobalt Dark Liquid Glass vs Liquid Blue Light Glass" width="100%" />

<br />

Giao diện **iOS 26 Liquid Glass** đồng bộ 1:1 giữa Antigravity App và Antigravity IDE với **5 bộ nền kính mờ dựng sẵn** (*Liquid Blue, Aurora Mint, Warm Quartz, Pure Frost, Obsidian Cobalt*), bảng pha màu Gradient 2 cực, tự đổi màu nhấn chủ đạo kèm bảo vệ độ tương phản chữ tự động (`--accent-text`), tinh chỉnh độ mờ kính (`Blur`), độ đục (`Opacity`), viền kính và tải ảnh nền cá nhân.

<img src="./docs/assets/model-comparator.png" alt="15+ Antigravity Model Cost Comparator with Live USD/VND FX and >200K Long-Context Tier" width="100%" />

<br />

Đặt lên bàn cân toàn bộ **15+ model** của Antigravity (**Gemini 4 Hydrogen / Neon / Carbon / Argon**, **Gemini 3.8 / 3 / 2.5**, **Claude Sonnet / Opus 5.5 & 4.x**, **GPT-OSS 120B**) theo kịch bản mẫu hoặc dán trực tiếp prompt/mã nguồn — tự động áp bậc giá ngữ cảnh dài `>200K`, tính chiết khấu `95%` Prompt Cache và quy đổi song song **USD / VND** theo tỷ giá thị trường thực (`open.er-api.com`).

---

<a id="architecture"></a>
## Kiến trúc & Hiệu năng

```mermaid
flowchart LR
    subgraph AG["Google Antigravity (App · IDE · CLI)"]
        TR["transcript.jsonl\n(Appended JSONL)"]
        HK["Lifecycle Hooks\nSessionStart · Pre/PostInvocation · PostToolUse · Stop"]
        CL["agy /usage · /credits · models\n(Parallel Cold Fetch)"]
    end

    subgraph CORE["Unified Core (~/.gemini/plugin_data/token-cost/)"]
        IDX["Incremental Byte-Offset Indexer\nusage-index-v2.json · O(Δ bytes)"]
        PH["Turn-Locked FSM & Per-Project Buckets\nphase.json + live.json (Atomic + .bak)"]
        QT["Dual-Pool Quota & Circuit Breaker\nag-usage.json (Gemini + Claude/GPT)"]
    end

    subgraph SURFACES["Surfaces & Zero-Bloat Runtime"]
        APP["MCP App & IDE Webview\nSingle-File Liquid Glass UI + Native ZIP Importer"]
        OV["AntigravityChibiOverlay.exe (rev 266)\nWPF SoftwareOnly · HWND Router · 5-Chibi RAM Guard"]
    end

    TR -->|"Đọc nối đuôi O(Δ)"| IDX
    TR -->|"FileSystemWatcher <40ms"| OV
    HK -->|"Ghi nguyên tử <2ms"| PH
    CL -->|"Gọi song song gối đầu"| QT
    IDX --> APP
    QT --> APP
    PH --> APP
    PH -->|"Hot-Reload u-* + Pricing"| OV
    QT --> OV
```

<details>
<summary><strong>Chi tiết 5 nền tảng kỹ thuật chống lag, chống crash và bảo mật</strong></summary>

<br />

1. **Incremental Byte-Offset Scanner (`O(Δ bytes)`):** [`core/scanner.js`](./core/scanner.js) lưu vị trí `byteOffset` và tổng hợp theo từng khung giờ trong `usage-index-v2.json`. Mỗi lần làm mới chỉ `fs.readSync` đúng phần byte vừa nối thêm — quét 400+ phiên mất **`~19ms`** (nhanh hơn >100× so với parse toàn file).
2. **Mở lần đầu có ngay dữ liệu thật:** [`core/quota.js`](./core/quota.js) và [`plugin/src/server.mjs`](./plugin/src/server.mjs) chạy song song `/usage`, `/credits`, `agy models` gối đầu cùng lúc quét lịch sử nên người dùng mới cài mở lần đầu thấy luôn toàn bộ dự án, lịch sử và `%` quota thật của tài khoản Google ngay frame 1.
3. **Zero-Bloat Windows Overlay (rev 266):** [`overlay/AntigravityChibiOverlay.cs`](./overlay/AntigravityChibiOverlay.cs) biên dịch bằng `.NET Framework 4.x` sẵn có, dùng `RenderMode.SoftwareOnly`, Lazy LRU Texture Pool, tự nén WorkingSet và cô lập dự án theo `HWND` qua `WindowProjectRouter`.
4. **Global Crash Shields & Phục hồi file hỏng:** tích hợp lá chắn chống sập toàn cục trên mọi lớp (`DispatcherUnhandledException` + `AppDomain` trên WPF Overlay, `EPIPE`/`unhandledRejection` trên MCP Server, `emitHookOutputOnce` luôn trả `{}` trên Hooks, ghi nguyên tử `.tmp -> MoveFileEx/rename` kèm `.bak` tự hồi phục khi file JSON hỏng).
5. **Đóng gói chuẩn & An toàn tuyệt đối:** file ZIP plugin đóng gói thuần Node.js chuẩn POSIX (`0` đường dẫn `\`, UTF-8 `0x0800`), kiểm duyệt bằng `agy plugin validate --strict`; bộ tải link ảnh kiểm tra SSRF ở mọi hop redirect (`redirect: 'manual'`) và chặn tuyệt đối path-traversal (`../`) khi giải nén `.zip`.

</details>

---

<a id="install"></a>
## Cài đặt trong 30 giây

### Cách 1: Cài trực tiếp từ bản đóng gói sẵn (Khuyên dùng)

Tải 2 gói cài đặt tại mục [**Releases**](https://github.com/imvoka3701/token-cost/releases):

- **Cho Antigravity App** *(tải [`token-cost-plugin-2.4.0.zip`](https://github.com/imvoka3701/token-cost/releases) chuẩn POSIX rồi giải nén vào thư mục plugin)*:
  - **Windows:** `%USERPROFILE%\.gemini\config\plugins\token-cost`
  - **macOS / Linux:** `~/.gemini/config/plugins/token-cost` *(tự chạy Chibi gọn trong Panel)*
- **Cho Antigravity IDE / VS Code** *(tải [`antigravity-token-cost-2.4.0.vsix`](https://github.com/imvoka3701/token-cost/releases))*:
  ```bash
  antigravity --install-extension antigravity-token-cost-2.4.0.vsix --force
  ```
  Hoặc mở Command Palette (`Ctrl+Shift+P`) → `Extensions: Install from VSIX...`.

### Cách 2: Tự build & đồng bộ trực tiếp từ mã nguồn

Yêu cầu **Node.js >= 20** *(trên Windows tự dùng `csc.exe` tích hợp sẵn của `.NET Framework 4.x` để biên dịch thêm `AntigravityChibiOverlay.exe`)*:

```bash
git clone https://github.com/imvoka3701/token-cost.git
cd token-cost
npm install

# Build toàn bộ MCP Server, Hooks, Single-File UI, Overlay WPF, cài vào ~/.gemini/config/plugins/token-cost & đóng gói .zip + .vsix
npm run build:all

# Chạy toàn bộ test tích hợp (Storage, Pricing, Scanner, Live Quota, Prompt Optimizer, Chibi ZIP, Hook FSM, Overlay Routing, MCP Server)
npm test
```

---

<a id="examples"></a>
## Sử dụng qua Chat, MCP & CLI

### Hỏi trực tiếp trong khung chat Antigravity

- *"Mở bảng Token Cost"* hoặc bấm **Token Cost** từ thanh bên / menu `+` trong Aux Pane.
- *"Kiểm tra quota Plus/Pro/Ultra còn lại, nhịp dùng an toàn theo ngày và rò rỉ KV cache 7 ngày qua"*
- *"Bật Quota Guard chế độ tiết kiệm gắt và gọt gọn prompt gắn `@file` dự án này"*
- *"Hôm nay và 30 ngày qua mình tiêu hết bao nhiêu tiền token trên từng dự án?"*
- *"So sánh chi phí 45K input, 180K cache read và 12K output giữa tất cả các model"*

### Dùng qua dòng lệnh (CLI độc lập — không cần mở giao diện)

```bash
# Xem nhanh chi phí hôm nay / 30 ngày / theo từng dự án
node plugin/dist/cli.cjs today
node plugin/dist/cli.cjs summary --days 30 --surface all
node plugin/dist/cli.cjs projects --days 30

# Xem hạn mức quota & gọt prompt ngay từ terminal
node plugin/dist/cli.cjs quota
node plugin/dist/cli.cjs optimize --prompt "Refactor toàn bộ hệ thống auth" --model claude-opus-5-5

# So sánh chi phí đa model theo số token hoặc trực tiếp từ một file mã nguồn
node plugin/dist/cli.cjs compare --in 45000 --cache 180000 --out 12000
node plugin/dist/cli.cjs compare --file core/quota.js --baseline gemini-4-neon
```

---

## Cấu trúc dự án

```text
token-cost/
├── core/                  # Pricing 15+ model, Incremental Scanner O(Δ), Live Dual-Pool Quota, Autopilot, Prompt Optimizer, Storage v2
├── ui/                    # Liquid Glass UI, Chibi Studio, Avatar Lab (SVG v3 + CV 12-pose rig + ZIP extractor), MCP & VS Code bridges
├── overlay/               # AntigravityChibiOverlay.cs (WPF rev 266 · HWND Router · 5-Chibi Squad · RAM Guard) + 7 Chibi × 12 pose + 8 gear
├── plugin/                # Plugin gốc Antigravity App (plugin.json, mcp_config.json, hooks.json, MCP Server, Lifecycle Hooks, Skill)
├── ide-extension/         # Extension cho Antigravity IDE / VS Code (Status Bar, Sidebar View, Save Dialog export, Selection Estimator)
├── docs/assets/           # Bộ ảnh showcase giao diện thực tế & đội hình Chibi cho tài liệu
└── scripts/               # Trình build POSIX ZIP + VSIX + Overlay (build.mjs) & bộ test tích hợp toàn diện (test.mjs)
```

---

<div align="center">

Phát hành theo giấy phép [**MIT**](./ide-extension/LICENSE) · Mọi dữ liệu lịch sử, hạn mức và cấu hình nằm **100% cục bộ** tại `~/.gemini/plugin_data/token-cost/`.

</div>
