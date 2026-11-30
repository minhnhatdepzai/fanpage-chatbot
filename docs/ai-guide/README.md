# AI Fieldnotes — fanpage-chatbot

Trang học/phỏng vấn riêng cho project, tập trung RAG, LLM, LangGraph và
Langfuse: **https://minhnhatdepzai.github.io/fanpage-chatbot/**.

Mở `index.html` trực tiếp để dùng offline (giữ các file cạnh nhau), hoặc:

```bash
python3 -m http.server 4311 --bind 127.0.0.1 --directory docs/ai-guide
```

## Nội dung

- **Một sơ đồ chung lớn:** [mở bản tương tác](full-flow.html),
  [PNG](full-flow.png), [SVG](full-flow.svg). Có 31 khối và 34 đường nối:
  ingestion, API/queue/worker, LangGraph, RAG, LLM, kiểm đầu ra, giao tin,
  handoff, thiếu nguồn, checkpoint/resume và Langfuse tùy chọn. Bản đồ tách
  một số bước bên trong node để giải thích, không tạo thêm node backend.
  Có phóng to, kéo, chạy/dừng chuyển động, tìm bước và bấm xem source.
  Nội dung sơ đồ/các nút chính bằng tiếng Việt; một số menu khám phá nâng
  cao của viewer còn tiếng Anh. Trên điện thoại, nên phóng to và kéo xem.
- Phần **Học từ số 0** ngay đầu trang: 12 bài nền tảng, cùng một ví dụ trung
  tâm học giả định từ frontend/API/database đến RAG, LLM, LangGraph, Langfuse,
  đo chất lượng, xử lý lỗi và cách kể lại khi phỏng vấn. Nội dung bài là HTML
  tĩnh, đọc được ngay cả khi JavaScript bị tắt.
- Hai đường cơ bản tách biệt: chuẩn bị kho nguồn và xử lý lúc nhận câu hỏi.
  Player cho ba tình huống có nguồn (10 bước), thiếu nguồn (8 bước) và handoff
  đã bật (5 bước). Mỗi bước có đầu vào, xử lý, đầu ra, lý do, từ mới, bài liên
  quan và điều có thể quan sát. Chạy chậm mỗi 10 giây hoặc bấm thủ công; có
  nút bước tiếp ở cuối bài cho màn hình nhỏ.
- Sáu câu tự kiểm tra có giải thích cho cả đáp án đúng/sai, thử lại được.
- Sơ đồ tổng quan tải được bằng `architecture.svg`/`architecture.png`.
- Tám walkthrough, tổng cộng 54 bước: end-to-end turn, ingestion, retrieval,
  LLM, graph, resume/checkpoint, Langfuse và evaluation. Có chạy/dừng, tốc độ,
  chọn bước, dừng ngoài màn hình/ẩn tab và chế độ giảm chuyển động.
- RAG lab thể hiện rõ giới hạn vector-first hiện tại và union đề xuất; có
  filter public/internal trên corpus giả, không thay đổi quyền hay backend.
- Graph lab dùng bảy tên node thực, ba đường LLM/template/handoff và mô phỏng
  snapshot theo `turn:{turn_id}`. Không ghi checkpoint hoặc gửi tin thật.
- Trace lab gồm bốn tình huống synthetic, observation types, metadata,
  content capture đã che dữ liệu, lỗi retrieval/generation/citation.
- 48 câu hỏi (12 mỗi chủ đề), đáp án có căn cứ, follow-up, lỗi dễ nói sai,
  source links tới commit đã đọc, lưu tiến độ và luyện nói 90 giây.
- In/PDF mở đủ 48 đáp án và chi tiết của luồng đang chọn; sau in khôi phục
  trạng thái đọc/bộ lọc. Không tự động gọi model hoặc tạo trace.

## Bằng chứng nguồn và giới hạn

Đọc source commit `50e9956fd306e9a50367242697e3a75902331231` ngày 30/11/2026:

- `app/rag/{ingest,parsing,store,retriever}.py`: PDF/DOCX/OCR, chunk mặc định
  900 ký tự/overlap 150, embedding 1024 chiều, model/visibility SQL filters,
  cosine/HNSW, PostgreSQL full-text và RRF chỉ duyệt `vec_rows`.
- `app/conversation/{graph,state,prompts,output_check}.py`: bảy graph nodes,
  `_retrieve` bên trong `choose_response`, strict thiếu nguồn, provider call,
  output guard, thread theo turn và resume có checkpointer.
- `app/providers/llm.py`: provider contract, usage metadata, error mapping
  và retry ứng dụng; dùng giao thức OpenAI không đồng nghĩa dùng model OpenAI.
- `app/observability/tracing.py`, `app/workers/processor.py`,
  `app/admin/service.py`: root/observations, HMAC user, session conversation,
  deterministic trace ID, metadata-only mặc định và feedback score.
- `evaluation/scripts/compare.py`: scenario/check/gate harness, không phải
  bằng chứng mọi claim đều đúng hoặc benchmark production hiện tại.

Phiên bản đã đọc tại môi trường local: LangGraph `1.2.12`, checkpoint-postgres
`3.1.2`, Langfuse `4.15.4`, LangChain Core/OpenAI `1.6.4`. Không nâng SDK,
train, thay checkpoint, sửa retrieval/graph/tracing runtime trong công việc này.
`pyproject.toml` và `uv.lock` đã có thay đổi từ trước và được giữ nguyên.

Langfuse mặc định tắt và capture content mặc định tắt. Có code tích hợp không
chứng minh đã kết nối tài khoản hoặc đã có trace live. Các số về token, cosine,
rank, timing và nội dung trong lab là **dữ liệu giả để giải thích**. Union RRF,
cross-encoder reranker, managed prompt registry và experiment gate được ghi
rõ là đề xuất khi chưa nằm trong nhánh source được đọc.

Tài liệu chính thức được đọc qua LangChain Docs và Langfuse Docs; link nguồn
được giữ ở cuối trang. Không gửi tài liệu, hội thoại, media, trace hoặc dữ liệu
khách hàng thật tới dịch vụ ngoài để dựng/trình diễn trang.

## Phát hành

Workflow `.github/workflows/ai-guide-pages.yml` xuất bản bằng GitHub Pages,
chỉ đóng gói HTML/CSS/JS của guide, SVG/PNG, `.nojekyll` và version manifest.
Allowlist gồm cả `beginner.js` và `beginner.css` của phần học từ đầu.
Sơ đồ lớn chỉ phát hành `full-flow.html`, `full-flow.svg`, `full-flow.png`;
candidate JSON, provenance và báo cáo kiểm tra không vào gói public.
Nó không đóng gói backend, config, database, model, README hay deploy script.
`version.json` chứa source commit phát hành và SHA-256 để kiểm đúng revision.

Action nhận artifact ID trực tiếp từ upload và gọi Pages REST/OIDC qua
`deploy-pages.mjs`; không tìm lại artifact theo tên. Helper đã được dùng để
deploy trang trước và giữ token trong môi trường, không in token.
Update `docs/ai-guide/**` hoặc workflow trên `main` sẽ tự deploy lại.

Phát hành từ checkout riêng của remote main, không đụng branch/HEAD hay các
thay đổi đang dở trong workspace. Repo này không có AGENTS.md hay GitNexus
index tại lần kiểm; các source/backend function không được chỉnh sửa.

## Kiểm chứng trang

Evidence lưu tại `output/playwright/ai-guide/`, không nằm trong gói public.
Lượt local có **91 kiểm tra browser đã qua**, không có lỗi JavaScript; bản ghi
ở `qa-results.json`. Đã xem ảnh desktop/mobile của walkthrough, RAG lab,
trace, sơ đồ và sửa/kiểm riêng việc giữ bước hiện tại trong thanh cuộn khi
chuyển sang viewport điện thoại. Đã xuất PDF A4 28 trang trong lượt kiểm.
Kiểm browser bao gồm 48 câu, tám luồng, RRF/access lab, graph branches,
checkpoint demo, trace privacy/cases, search/filter/progress, timer, print,
offline, keyboard và widths 320/390/768/1024/1440. Đây là kiểm trang học trên
Chromium Linux với viewport mô phỏng, không phải test runtime chatbot/model,
Meta delivery, thiết bị Android/iOS thật hoặc cloud Langfuse.

### Bản mở rộng cho người mới — 2026.11.30.2

- 103 kiểm tra browser local đạt cho bài nền tảng, cả 23 bước thuộc ba tình
  huống, quiz đúng/sai, chạy/dừng/đổi tình huống, reduced motion, dừng ngoài
  màn hình, print restoration, offline và các phần thực hành/câu hỏi cũ.
- Bảy kiểm tra bổ sung đạt sau khi thêm nút ở cuối bài: next/previous, giới
  hạn bước, đưa tiêu đề mới về vùng nhìn được và không tràn ở 320px. Đã mở
  riêng browser context tắt JavaScript để kiểm đủ 12 bài và mở bài bằng
  HTML details thuần.
- Viewport Chromium Linux: 320, 390, 768, 1024 và 1440px; đã xem screenshot
  desktop/mobile cho phần mở đầu, bài học và flow. PDF A4 xuất thử 38 trang.
- Bằng chứng: `beginner-qa-results.json`, ảnh `beginner-*` và
  `fanpage-ai-beginner-fieldnotes.pdf` trong thư mục evidence trên.

### Sơ đồ tổng thể — 2026.11.30.3

Candidate được lưu ở `full-flow.workflow.json`. Tạo lại bằng Archify 3.2.0:

```bash
node /home/admin123/.codex/skills/archify/bin/archify.mjs finalize workflow \
  docs/ai-guide/full-flow.workflow.json docs/ai-guide/full-flow.html \
  --repo-root . --quality showcase --json
```

Trong môi trường này, browser-check dùng Chromium của Playwright qua biến
`ARCHIFY_CHROME`; Chromium Snap không đọc được file snapshot tạm. Không sửa
source/runtime Archify hoặc backend để vượt kiểm. Gate validate/deliver/check/
browser-check đều đạt; cảnh báo localization là các công cụ viewer chưa dịch
đủ, không phải lỗi sơ đồ. Đã xem bản sáng/tối desktop và ảnh xuất toàn bộ.
25 kiểm tra browser bổ sung đạt: 31 node/34 edge và các nhánh quan trọng,
motion/pause, chọn khối/source, tìm kiếm, theme, containment 320/390px,
preview/đường mở từ trang học, phần nội dung cũ và HTML offline. Bản đồ dày
được thiết kế đọc trên desktop bằng zoom/pan; ở mobile ảnh tổng thể thu nhỏ,
có thể dùng bản PNG/SVG để xem toàn cảnh. Không tuyên bố đã kiểm thiết bị thật.
Các file PNG/SVG được tải qua menu export chính thức của viewer để giữ đầy đủ
nội dung và loại phần điều khiển tạm thời. Diagram/animation là luồng giải
thích theo source, không phải trace chạy bot thật.
