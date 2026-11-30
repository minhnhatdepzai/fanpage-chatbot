# fanpage-chatbot · chatbot có nguồn và StudyScope

[![CI](https://github.com/minhnhatdepzai/fanpage-chatbot/actions/workflows/ci.yml/badge.svg)](https://github.com/minhnhatdepzai/fanpage-chatbot/actions/workflows/ci.yml)
[![Container](https://img.shields.io/badge/container-GHCR-blue?logo=docker)](https://github.com/minhnhatdepzai/fanpage-chatbot/pkgs/container/fanpage-chatbot)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)

Chatbot AI tiếng Việt cho Facebook Fanpage Messenger và khung chat website: FastAPI (webhook/API) → PostgreSQL
(hàng đợi bền vững + pgvector) → worker → LangGraph → Qwen3-4B-Instruct-2507 + adapter VeRA chạy local trên GPU
(dự phòng: Ollama Q4) → kiểm tra đầu ra → Send API / widget. Hiểu ảnh bằng OCR + YOLO và VLM Qwen3-VL tùy chọn;
tra cứu web có nguồn qua Brave LLM Context hoặc DDGS + MediaWiki khi không có API key.

Mục tiêu: giảm câu trả lời thiếu căn cứ bằng kho kiến thức có nguồn
(`config/knowledge/`) hoặc thông tin fanpage (`config/fanpage_profile.yaml`), tự gắn link nguồn khi trích dẫn;
câu hỏi kiến thức không có nguồn thì bị gắn ghi chú "chưa có nguồn kiểm chứng" (hoặc từ chối trả lời đoán ở chế độ
`strict`). Xem [Độ chính xác](#độ-chính-xác-và-nguồn).

Tiến độ chi tiết và việc còn dở: [docs/progress.md](docs/progress.md). Môi trường máy: [docs/environment-report.md](docs/environment-report.md).

**Sổ tay RAG · LLM · LangGraph · Langfuse:**
[Mở trang công khai](https://minhnhatdepzai.github.io/fanpage-chatbot/) hoặc
[bản HTML offline](docs/ai-guide/index.html). Có 12 bài từ số 0, luồng cơ bản
cho ba tình huống và sáu câu tự kiểm tra. Phần đào sâu có tám luồng chuyển
động, ví dụ đầu vào/đầu ra, lab RRF và quyền nguồn, graph phân nhánh/checkpoint, đọc trace
Langfuse và 48 câu hỏi phỏng vấn đào sâu. Các lab dùng dữ liệu giả, phân biệt
code đang có với kiến trúc đề xuất và không gọi model/tài khoản Langfuse thật.
GitHub Actions chỉ phát hành các file tĩnh của guide; xem
[cách cập nhật và phạm vi kiểm chứng](docs/ai-guide/README.md).

**Sơ đồ chung toàn hệ thống:** [mở bản lớn tương tác](https://minhnhatdepzai.github.io/fanpage-chatbot/full-flow.html)
hoặc tải [PNG](docs/ai-guide/full-flow.png) / [SVG](docs/ai-guide/full-flow.svg).

**Phạm vi sản phẩm:** repository này phục vụ chatbot Messenger/website và các trang học Toán, Ngữ văn, Tiếng Anh.
Nó **không có AI thử đồ**: không nhận ảnh người cùng ảnh quần áo để ghép trang phục, không có mô hình virtual try-on
hay endpoint sinh ảnh người mặc đồ. Computer vision trong dự án dùng để **đọc chữ, nhận diện đồ vật và hiểu nội dung ảnh**;
trực quan hóa Toán là **SVG dựng bằng mã từ lời giải**, không phải ảnh do mô hình sinh ra. Đây là hai luồng khác nhau.

## Đọc README theo vai trò

README đi từ bức tranh sản phẩm đến phần triển khai sâu. Người mới không cần hiểu toàn bộ AI ngay từ đầu.

| Bạn là ai? | Nên đọc theo thứ tự | Sau khi đọc cần trả lời được |
|---|---|---|
| Người mới học full-stack | Ứng dụng hoạt động → Chatbot → Database → Docker | request đi đâu, dữ liệu lưu ở đâu, vì sao cần worker |
| Frontend developer | StudyScope → Widget → API web → SVG | browser tạo session, gửi dữ liệu và nhận kết quả thế nào |
| Backend developer | Webhook → Queue → LangGraph → Outbox | transaction, retry, idempotency và handoff hoạt động ra sao |
| AI/ML engineer | RAG → Model → Fine-tuning → Evaluation | khi nào dùng RAG, khi nào train, adapter nào được phép chạy |
| DevOps/reviewer | Cài đặt → Docker → CI/CD → Vận hành | artifact được build, kiểm thử, phát hành và rollback thế nào |

> **Mô hình tư duy cho người mới:** hãy xem hệ thống như một nhà hàng. API là nhân viên nhận món; PostgreSQL là
> sổ gọi món không bị mất khi nhân viên đổi ca; worker là bếp; LangGraph là quy trình chế biến; model AI là một
> đầu bếp chuyên môn; guardrail là bước kiểm món; outbox là khay món đã đánh số trước khi giao. Cách ví này giúp
> hiểu luồng chính, nhưng database lock, timeout và API bên ngoài vẫn phải được xử lý bằng code cụ thể.

### Quy ước thuật ngữ trong tài liệu

- Thuật ngữ tiếng Anh được giữ lại vì xuất hiện trực tiếp trong code và tài liệu kỹ thuật.
- Lần đầu xuất hiện, thuật ngữ quan trọng có phần giải nghĩa tiếng Việt hoặc nằm trong bảng
  [Thuật ngữ](#15-thuật-ngữ-phải-định-nghĩa-được).
- **Đã triển khai** nghĩa là có code trong repository. **Đã kiểm thử** nghĩa là có test hoặc lần chạy được ghi rõ.
  **Đề xuất** chưa phải tính năng đang chạy. **Chưa đo** không được trình bày như chỉ số production.
- Tên model, adapter và dataset là ba khái niệm khác nhau: model là mạng nền; adapter là phần trọng số bổ sung;
  dataset là dữ liệu dùng để huấn luyện hoặc đánh giá.

## Mục lục

- [Đọc README theo vai trò](#đọc-readme-theo-vai-trò)
- [Ứng dụng hoạt động như thế nào?](#ứng-dụng-hoạt-động-như-thế-nào)
- [Chatbot: từ tin nhắn đến câu trả lời](#chatbot-từ-tin-nhắn-đến-câu-trả-lời)
- [RAG được dùng ở đâu và hoạt động ra sao?](#rag-được-dùng-ở-đâu-và-hoạt-động-ra-sao)
- [Computer vision và ảnh người dùng](#computer-vision-và-ảnh-người-dùng)
- [Vì sao app vẽ được lời giải Toán?](#vì-sao-app-vẽ-được-lời-giải-toán)
- [Fine-tuning: đã train gì, dùng ở đâu?](#fine-tuning-đã-train-gì-dùng-ở-đâu)
- [Lý do chọn các kỹ thuật này](#lý-do-chọn-các-kỹ-thuật-này)
- [Cài đặt từ máy mới](#cài-đặt-từ-máy-mới)
- [Chạy bot](#chạy-bot)
- [Độ chính xác và nguồn](#độ-chính-xác-và-nguồn)
- [Fine-tune và đánh giá](#fine-tune-và-đánh-giá)
- [Tài liệu PDF/Word](#tài-liệu-pdfword-rag-pgvector-và-trợ-lý-nội-bộ)
- [StudyScope: Toán, Ngữ văn và Tiếng Anh](#studyscope-toán-ngữ-văn-và-tiếng-anh)
- [Khung chat website](#khung-chat-website-typescript)
- [Ảnh: OCR + YOLO + VLM](#ảnh-ocr--yolo--vlm)
- [Tra cứu web có nguồn](#tra-cứu-web-có-nguồn)
- [Ollama dự phòng](#ollama-model-4-bit-dự-phòng)
- [Docker cho API/worker](#docker-cho-apiworker)
- [Dataset Kaggle](#dataset-kaggle)
- [Vận hành, sao lưu và xử lý lỗi](#vận-hành-sao-lưu-và-xử-lý-lỗi)
- [Đóng góp và CI/CD](#đóng-góp-và-cicd)
- [Cấu trúc mã nguồn](#cấu-trúc-mã-nguồn)
- [Kiến trúc full-stack chuyên sâu](#kiến-trúc-full-stack-chuyên-sâu)

## Ứng dụng hoạt động như thế nào?

| Bề mặt | Người dùng làm gì | Thành phần xử lý chính | Kết quả |
|---|---|---|---|
| Facebook Messenger | Nhắn chữ, gửi ảnh, hỏi tiếp hoặc xin gặp người thật | Meta webhook → FastAPI → PostgreSQL → worker → LangGraph | Tin trả lời qua Meta Send API; luồng handoff có thể ngừng bot |
| Widget và `/web/chat` | Trò chuyện trên website | API và cùng worker/graph với Messenger | Câu trả lời, lịch sử, nguồn trích dẫn, vị trí hàng đợi |
| `/web/math` | Chọn đề hoặc nhập/gửi ảnh đề Toán | Router → bộ giải xác định/SymPy → kiểm chứng → renderer SVG | Đáp số, bước giải, hình tương tác; bài chưa kiểm chứng không được chốt đáp án |
| `/web/literature`, `/web/english` | Hỏi Văn/Anh, nộp bài viết | Router môn học → prompt chuyên biệt → LLM, nguồn và kiểm tra đầu ra | Giải thích, nhận xét, bài tham khảo; audio tùy tính năng |
| Quản trị tài liệu | Nạp PDF/DOCX public hoặc internal | Parser/OCR → embedding → PostgreSQL/pgvector | Các đoạn có thể tra cứu cho RAG, có phạm vi truy cập |

```text
Messenger / widget ──> FastAPI ──> PostgreSQL: tin đến + hàng đợi bền vững
                                      │
                                      ▼
                            worker / LangGraph
                          ┌───────────┼───────────┐
                       lịch sử      RAG/ảnh       Qwen local
                          └───────────┼───────────┘
                                      ▼
                         kiểm tra đầu ra + nguồn
                                      ▼
                           Send API / widget

Trang Toán ──> /web/math/route|solve|read-image ──> bộ giải và kiểm chứng
                                                  └──> JSON `steps` + `visual` ──> SVG trong trình duyệt
```

Mã chỉ dẫn: [webhook](app/api/webhook.py), [API web](app/api/web.py), [worker](app/workers/processor.py),
[graph](app/conversation/graph.py), [API Toán](app/api/math_tutor.py). API nhận sự kiện và ghi hàng đợi; worker
xử lý sau, nhờ vậy việc gửi tin không phụ thuộc vào một request HTTP phải chờ LLM. Graph lưu tiến trình bằng
PostgreSQL checkpointer theo `turn_id`; worker gửi kết quả với idempotency key để giảm rủi ro gửi trùng khi retry.
`/health` và `/ready` chỉ kiểm tra một phần hạ tầng; muốn xác nhận chatbot chạy thực sự phải gửi một lượt chat và
quan sát worker/model trả về.

## Chatbot: từ tin nhắn đến câu trả lời

1. Webhook Messenger kiểm tra sự kiện; web chat dùng phiên ký HMAC. Tin đến được ghi vào PostgreSQL. Worker lấy việc
   bằng cơ chế khóa hàng, giữ thứ tự trong một cuộc hội thoại và cho phép các cuộc khác chạy song song.
2. [LangGraph](app/conversation/graph.py) chạy các nút `load_state → check_handoff → prepare_history →
   choose_response → call_model → check_output → prepare_result`. Nó đọc lịch sử, kiểm tra yêu cầu chuyển cho người
   thật, nhận diện ảnh/môn học và chọn câu trả lời mẫu hoặc LLM. LangGraph là **bộ điều phối**, không phải một model
   được fine-tune.
3. Một số việc có đáp án xác định đi thẳng vào mã: phép tính đơn giản ở
   [mathcalc.py](app/conversation/mathcalc.py), ngày/thứ ở [datecalc.py](app/conversation/datecalc.py). Trong graph,
   đề Toán chưa có đường kiểm chứng phù hợp được đánh dấu `math_unverified`; trang `/web/math` có bộ giải riêng để
   xuất lời giải có cấu trúc.
4. Với câu cần kiến thức, graph lấy các đoạn từ kho YAML, tài liệu và có thể từ web. Prompt gồm hồ sơ Fanpage,
   lịch sử được giới hạn/summarize, câu hỏi và các đoạn nguồn đánh số. [Qwen3-4B-Instruct-2507](serving/runtime.py)
   sinh bản nháp qua model server local; nếu cấu hình, Ollama Q4 là dự phòng khi model server gặp lỗi. Adapter
   LoRA/VeRA chỉ được nạp nếu registry và file trọng số tại máy chạy có sẵn.
5. [output_check.py](app/conversation/output_check.py) loại token định dạng thừa, bí mật, URL và số trích dẫn
   không thuộc danh sách nguồn; hệ thống tự gắn link nguồn hợp lệ. Với câu hỏi thiếu nguồn, chế độ `strict` mặc định
   không để LLM đoán. Lớp này giảm lỗi có thể phát hiện bằng luật, **không chứng minh mọi câu có nguồn đều đúng**.

Các prompt và chính sách câu trả lời nằm trong [prompts.py](app/conversation/prompts.py), cấu hình trong
[settings.py](app/config/settings.py), hồ sơ Page trong [fanpage_profile.yaml](config/fanpage_profile.yaml).
Handoff, chặn trả lời quá hạn, chống lặp câu và fallback là một phần của graph/worker, không phải khả năng tự phát
của LLM.

## RAG được dùng ở đâu và hoạt động ra sao?

**RAG (Retrieval-Augmented Generation)** ở đây nghĩa là tìm thông tin tại thời điểm hỏi, đưa đoạn tìm được vào
prompt cùng nguồn, rồi mới sinh câu trả lời. Nó không sửa trọng số Qwen. `graph._retrieve()` gộp ba nguồn sau;
trợ lý nội bộ `botctl ask` cũng dùng kho tài liệu nhưng có quyền đọc `internal`:

| Nguồn | Nạp/chỉ mục | Cách tìm khi hỏi | Khi nào phù hợp |
|---|---|---|---|
| YAML có nguồn ở `config/knowledge/*.yaml` | Mỗi entry cần `id`, `title`, `source`, `content`; `keywords` định tuyến | Chuẩn hóa tiếng Việt không dấu; chỉ xét entry có cụm keyword khớp nguyên vẹn rồi xếp BM25 theo từ đơn/cặp từ | Kiến thức đã biên tập, quy tắc/hồ sơ Page, chủ đề hẹp cần kiểm soát nguồn |
| PDF/DOCX trong PostgreSQL | PDF/DOCX → đọc/OCR trang scan → làm sạch → đoạn 900 ký tự, chồng 150 ký tự → embedding 1024 chiều → pgvector | Vector cosine qua HNSW, lọc `visibility` trong SQL; lấy thêm thứ hạng từ khóa PostgreSQL và cộng điểm RRF cho các ứng viên vector; ngưỡng similarity mặc định 0,40 | Tài liệu dài, câu hỏi diễn đạt khác chữ trong văn bản |
| Web có URL | Không lập chỉ mục lâu dài; tìm theo yêu cầu/cấu hình | Brave LLM Context hoặc DDGS + MediaWiki, lọc URL và đưa đoạn kết quả vào cùng khối nguồn | Sự kiện mới hoặc kho cục bộ không có câu trả lời |

Chi tiết nhánh tài liệu: [parsing.py](app/rag/parsing.py), [ingest.py](app/rag/ingest.py),
[embedding.py](serving/embedding.py), [store.py](app/rag/store.py), [retriever.py](app/rag/retriever.py).
Embedding `AITeamVN/Vietnamese_Embedding` là model bên ngoài đã được tác giả của nó fine-tune từ BGE-M3;
**dự án này không fine-tune embedding**. Server lấy vector từ CLS, chuẩn hóa L2; CSDL lưu model ID để tránh so
vector từ hai không gian khác nhau. Cách ghép RRF hiện tại chỉ tăng điểm cho **ứng viên đã xuất hiện trong kết quả
vector**; một đoạn chỉ trúng tìm kiếm từ khóa sẽ không tự đi vào kết quả cuối. Không nên gọi đây là hybrid retrieval
bao phủ cả hai tập ứng viên.

Tài liệu `public` mới được tìm trong Messenger/widget; `internal` dành cho lệnh hoặc API quản trị. Tài liệu public
có dấu hiệu chứa dữ liệu cá nhân bị chặn khi nạp. Mỗi hit mang tiêu đề/URL hoặc tên tài liệu/số trang để hệ thống
gắn nguồn. [knowledge.py](app/conversation/knowledge.py) chọn tối đa `knowledge_top_k`,
[DocSearch](app/rag/retriever.py) chọn tối đa `doc_top_k`; web chỉ chạy khi chính sách cho phép và cần nguồn mới hoặc
thiếu nguồn cục bộ. Nội dung nguồn là dữ liệu không tin cậy: prompt và kiểm tra đầu ra cố hạn chế lệnh chèn trong
tài liệu/web, song trích nguồn **không đồng nghĩa** xác thực được mọi mệnh đề của bản nháp.

**Vì sao có cả keyword và embedding?** YAML nhỏ và có chủ đề rõ nên cụm keyword giúp tránh lấy nhầm bài có một từ
chung; BM25 xếp hạng nhanh và giải thích được. Tài liệu dài có nhiều cách hỏi nên embedding tăng khả năng tìm đoạn
cùng nghĩa; tìm từ khóa bổ sung tín hiệu cho tên, số hiệu và thuật ngữ. Web giải quyết độ mới mà một checkpoint
LLM hay file YAML cố định không có. RAG giúp cập nhật thông tin bằng cách đổi nguồn, không phải train lại model mỗi
khi dữ kiện đổi. Ngưỡng 0,40 được hiệu chỉnh trên tập nhỏ của dự án, không phải ngưỡng đúng cho mọi tài liệu.

## Computer vision và ảnh người dùng

Luồng ảnh thật trong repo: ảnh Messenger/widget → kiểm tra nguồn, định dạng/kích thước →
[EasyOCR](serving/vision.py) đọc chữ Việt/Anh → YOLO phát hiện các lớp đồ vật và độ tin cậy → VLM tùy chọn mô tả
cảnh → [context.py](app/vision/context.py) biến kết quả thành ngữ cảnh chữ có giới hạn → chatbot trả lời. Ảnh được
xử lý trong bộ nhớ; kết quả đã che thông tin cá nhân có thể được giữ trong lịch sử để người dùng hỏi tiếp. OCR là
**nhận dạng ký tự**, YOLO là **phát hiện vật thể bằng hộp bao**; cả hai không tự hiểu toàn bộ cảnh hay tự sinh ảnh.

Model COCO mặc định nhận 80 lớp phổ thông. Máy có trọng số YOLO26n riêng có thể nạp thêm 91 lớp học tập/giải trí
qua `VISION_CUSTOM_WEIGHTS`; trọng số đó ở `artifacts/vision/`, bị `.gitignore` loại khỏi Git. File train là
[train_yolo.py](training/vision/train_yolo.py); dữ liệu được chuẩn bị bởi
[prepare_yolo_v2.py](training/vision/prepare_yolo_v2.py). Kết quả test lịch sử cho trọng số v3 nằm ở
[phần ảnh](#ảnh-ocr--yolo--vlm); clone GitHub mới **không tự có checkpoint custom**. `VISION_VLM_ENABLED=false`
mặc định. Khi bật VLM Qwen3-VL qua endpoint tương thích OpenAI, nó trả mô tả màu sắc, vị trí, quan hệ và số lượng;
OCR/YOLO vẫn là tín hiệu đối chiếu và fallback. Dùng OCR/VLM đọc đề trong ảnh Toán chỉ là bước **nhập đề**;
bộ giải xác định vẫn phải tính và kiểm tra lại.

Ảnh mờ, vật bị che, lớp ngoài tập YOLO hoặc OCR sai dấu có thể cho kết quả sai. Khi không đọc được chữ/vật thể đủ
chắc và VLM không có nội dung dùng được, graph trả lời rằng chưa nhận diện đủ thay vì để Qwen suy đoán. Dự án
**không có phân đoạn cơ thể, ước lượng tư thế người, warping quần áo, diffusion/inpainting hay sinh ảnh thử đồ**.

## Vì sao app vẽ được lời giải Toán?

Đây là pipeline **tính toán và đồ họa vector**, không phải AI tạo ảnh. `POST /web/math/route` nhận biết đề Toán;
`POST /web/math/solve` gọi [solver.py](app/math_tutor/solver.py) và các bộ giải bài toán có lời văn ở
[school.py](app/math_tutor/school.py). Đầu vào biểu thức dùng parser AST với tên, phép toán và hàm được cho phép;
không chạy `eval`/`sympify` trực tiếp trên chữ người dùng. Số học chính xác và đại số ký hiệu dùng SymPy; nghiệm
được thế ngược hoặc kiểm tra bằng phép tính độc lập theo từng họ bài.

Kết quả gồm `answer`, danh sách `steps`, thông tin `verification` và payload `visual` có `type` cùng tham số số học.
[validation.py](app/math_tutor/validation.py) kiểm tra trường bắt buộc và số hữu hạn trước khi gắn trạng thái
`verified`. Trình duyệt đọc payload đó tại [math.js](app/web/static/math.js) và
[math-scenes.js](app/web/static/math-scenes.js), tạo SVG bằng `createElementNS`: trục số, phân số, đồ thị, nhóm đồ
vật, biểu đồ, hình học, dòng thời gian... Các phần tử có `data-step` để hiện theo bước giải, tạm dừng/phát lại và
phóng lớn. Ví dụ, với `visual.type = "arithmetic_sequence"`, số ghế/hàng và số hàng từ bộ giải quyết định số hình
ghế được vẽ; nếu quá nhiều, SVG chỉ vẽ một phần và ghi rõ số lượng thật.

Vì vậy hình đổi đúng theo dữ kiện bài toán mà không phải “LLM tự vẽ”. Lợi ích là đáp án và hình dùng chung dữ liệu,
có thể kiểm thử hợp đồng và tải SVG. Giới hạn: chỉ những dạng mà solver/renderer đã hỗ trợ mới có hình tương ứng;
ảnh đề có thể OCR/VLM chép sai, và bước kiểm chứng không bảo đảm đúng mọi đề Toán lớp 1–12. Bài chưa đủ dữ kiện
hoặc ngoài phạm vi trả lỗi/`math_unverified`, không dùng một lời giải LLM nghe hợp lý để chốt đáp số.

## Fine-tuning: đã train gì, dùng ở đâu?

**Có fine-tuning thật**, nhưng cần tách rõ ba loại trọng số và trạng thái phát hành:

| Thành phần | Dữ liệu và file huấn luyện | Kỹ thuật | Trạng thái/ý nghĩa |
|---|---|---|---|
| Chatbot Qwen3-4B | `training/datasets/edu_ent_sft_v1.yaml` → `training/configs/{lora,vera}-edu-ent-v1.yaml` → `training/scripts/train_sft.py` | SFT bằng PEFT: LoRA r=16 hoặc VeRA r=256, bf16 và gradient checkpointing; loss chỉ trên token assistant | Báo cáo lịch sử: LoRA và VeRA cùng 46/50 trên 50 ca tổng hợp; chọn VeRA v1 sau khi xem ca mâu thuẫn nguồn của LoRA. Registry ở **máy này** ghi VeRA v1 là active; clone GitHub không chứa adapter/registry. |
| Ứng viên Qwen Toán 1–12 | `training/scripts/build_math_sft.py` → `data/processed/math_1_12_sft_v1.yaml` → `training/configs/vera-math-1-12-v1.yaml` → `training/scripts/train_sft.py` | VeRA r=256; 1.296 train/144 validation tổng hợp từ bộ giải đã kiểm chứng; 324 bước; lưu adapter và kiểm tra nạp lại | Log `runs/training/math-1-12-v1.log` trên máy này ghi validation loss 3,543 → 0,0854 và reload finite. Registry ghi `candidate`, chưa có eval report/promote; runtime Toán vẫn chốt đáp án bằng solver, không nhờ adapter này. |
| YOLO học tập/giải trí | `training/vision/prepare_yolo_v2.py`, `oversample.py`, `train_yolo.py` | Fine-tune YOLO26n trên tập gộp có nhãn hộp bao | File `.pt` custom ở máy train, không nằm trong Git; chỉ được nạp nếu đường dẫn cấu hình tồn tại. |
| Embedding và VLM | Model tải từ bên ngoài | Suy luận | Dự án không fine-tune `AITeamVN/Vietnamese_Embedding` hay Qwen3-VL. |

Trong [train_sft.py](training/scripts/train_sft.py), dữ liệu YAML được dựng cùng system prompt và khối nguồn như
lúc chạy thật; nhãn của user/system bị mask bằng `-100`, optimizer chỉ cập nhật adapter. Manifest lưu checksum,
split train/validation và cấu hình; script lưu checkpoint, nạp lại để kiểm tra. Các file trọng số cần cho suy luận
là `adapter_model.safetensors` kèm `adapter_config.json`, tokenizer/metadata; file `training_meta.json` và log
giúp kiểm tra nguồn gốc, nhưng **log hoặc config một mình không phải trọng số**. Repo public loại `artifacts/`,
`runs/`, `data/processed/` và `evaluation/results/`; clone mới chỉ có config/script/dataset YAML nhỏ đã commit,
không tự có adapter VeRA, YOLO riêng hay dữ liệu Toán đã sinh.

Fine-tuning ở đây dạy **cách trình bày, bám nguồn, phản hồi theo vai trò và định dạng**, không phải cách cập nhật
tin tức hoặc bảo đảm phép tính. Kết quả 46/50 và validation loss là bằng chứng trong phạm vi tập kiểm tra tương ứng,
không phải độ chính xác trên mọi hội thoại. Các adapter Văn/Anh/THPT khác có trong báo cáo
[progress.md](docs/progress.md); nhiều ứng viên không vượt gate và không được promote.

**LoRA khác VeRA ở đâu?** Với LoRA, một lớp tuyến tính giữ trọng số gốc `W` và học hai ma trận hạng thấp
`A`, `B` để tạo phần bù `ΔW = B × A`. Với VeRA trong PEFT, các ma trận chiếu hạng thấp được cố định theo seed;
optimizer học những vector tỉ lệ nhỏ hơn. Ở phép thử v1 trong [progress.md](docs/progress.md), LoRA học khoảng
33,0 triệu tham số, VeRA khoảng 1,17 triệu. Cả hai dùng cùng dữ liệu SFT và so với Qwen base trên 50 ca riêng:
base 43/50, LoRA 46/50, VeRA 46/50. VeRA được chọn vì ít tham số và sau khi xem ca LoRA trả lời trái nguồn;
chênh lệch trên bộ nhỏ này chưa đủ chứng minh VeRA tốt hơn trên mọi câu hỏi. Adapter Toán cũng dùng VeRA để thử dạy
cách diễn đạt, nhưng loss thấp trên dữ liệu tổng hợp gần mẫu train **không thay thế** đánh giá độc lập với đề mới.

## Lý do chọn các kỹ thuật này

| Quyết định | Vì sao chọn | Vì sao không dùng cách kia cho bài toán hiện tại |
|---|---|---|
| RAG cho kiến thức thay đổi | Sửa tài liệu/URL rồi truy xuất ở lượt hỏi, có thể hiển thị nguồn và quyền `public`/`internal` | Nhồi sự kiện mới vào fine-tuning làm checkpoint nhanh cũ, khó biết nguồn của từng câu |
| YAML keyword + BM25, PDF/DOCX embedding + pgvector | Kho biên tập nhỏ cần khớp chủ đề chính xác; tài liệu dài cần bắt câu diễn đạt khác; PostgreSQL đã có cho hàng đợi | Chỉ dùng vector cho YAML có thể lấy mục gần nghĩa nhưng sai chủ đề; chỉ dùng keyword cho văn bản dài bỏ lỡ paraphrase |
| LoRA/VeRA thay vì full fine-tuning Qwen | Cập nhật ít tham số, phù hợp GPU 16 GB, lưu và rollback adapter riêng; VeRA v1 được chọn sau đánh giá ca lỗi | Full fine-tuning tốn bộ nhớ/chi phí hơn cho tập SFT nhỏ và không giải quyết việc thiếu nguồn; VeRA không mặc nhiên tốt hơn LoRA ở mọi dữ liệu |
| SymPy/luật + SVG cho Toán | Có thể thế ngược đáp án, dùng số chính xác, truyền tham số hình có kiểm tra | LLM hoặc image generator có thể tạo hình đẹp nhưng sai số lượng/tỉ lệ; chúng không cung cấp bảo đảm toán học cho miền đã hỗ trợ |
| OCR + YOLO, VLM tùy chọn | OCR đọc đề/chữ, YOLO cho lớp và độ tin cậy, VLM thêm ngữ cảnh cảnh khi cần | Chỉ YOLO không đọc văn bản/quan hệ; chỉ VLM khó đối chiếu phát hiện và tốn tài nguyên hơn trên GPU nhỏ |

Đây là lựa chọn theo phạm vi repo và kết quả thử hiện có, không phải tuyên bố rằng kỹ thuật khác luôn kém hơn.

## Cài đặt từ máy mới

### 1. Yêu cầu

Luồng triển khai đã chạy trên Ubuntu 24.04, Python 3.12, GPU NVIDIA RTX 5060 Ti 16 GB và RAM 32 GB.
Nên có GPU 16 GB để chạy đồng thời LLM bf16, embedding và xử lý ảnh; huấn luyện cần dừng model server để giải phóng VRAM.
Dung lượng tải riêng Qwen khoảng 8 GB; cần thêm chỗ cho môi trường Python/CUDA, embedding, OCR, YOLO và dataset.
Chuẩn bị ít nhất 40 GB trống cho chạy thử, nhiều hơn khi huấn luyện. Windows nên dùng WSL2 có GPU passthrough;
chưa kiểm thử Windows/macOS. `run_local.sh` và registry adapter sử dụng tiện ích Linux.

| Thành phần | Vai trò |
|---|---|
| Git, curl, Python 3.12 và uv | lấy mã nguồn, cài thư viện theo `uv.lock` |
| Docker Engine + Compose | PostgreSQL 17 có pgvector |
| NVIDIA driver tương thích PyTorch trong lockfile | suy luận/huấn luyện GPU trên host |
| Node.js 24 + npm | build và test widget TypeScript; không cần nếu dùng bundle đã commit |
| cloudflared | tunnel HTTPS để Meta gọi webhook; không bắt buộc khi chỉ thử localhost |
| edge-tts | giọng neural Việt, Mỹ và Anh cho phòng đọc Văn/Tiếng Anh; cần Internet, có Web Speech fallback |
| ddgs | metasearch web không cần API key; kết quả vẫn qua lọc URL, grounding và kiểm định nguồn |
| Tài khoản Meta Developer và quyền quản trị Page | kết nối Messenger |
| Ollama, Kaggle, Langfuse | tùy chọn, không bắt buộc để chạy luồng chính |

Cài Docker theo [hướng dẫn Ubuntu chính thức](https://docs.docker.com/engine/install/ubuntu/).
Cài cloudflared theo [trang tải chính thức](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/downloads/).
Cài uv bằng [installer chính thức](https://docs.astral.sh/uv/getting-started/installation/):

```bash
sudo apt-get update
sudo apt-get install -y git curl ca-certificates libgl1 libglib2.0-0
curl -LsSf https://astral.sh/uv/install.sh | sh
# Mở terminal mới nếu lệnh uv chưa có trong PATH
uv --version
docker compose version
docker info
nvidia-smi
```

`docker info` phải chạy được bằng tài khoản hiện tại vì script không gọi sudo.
Không cần NVIDIA Container Toolkit cho cách chạy mặc định: model chạy trên host, chỉ PostgreSQL chạy trong Docker.

### 2. Lấy mã nguồn và cài thư viện

```bash
git clone https://github.com/minhnhatdepzai/fanpage-chatbot.git
cd fanpage-chatbot
uv python install 3.12
uv sync --frozen --extra ml --extra data
uv run --no-sync python -c 'import torch; print(torch.__version__, torch.version.cuda, torch.cuda.is_available())'
```

Repo public có thể clone không cần đăng nhập; quyền push chỉ dành cho tài khoản được cấp quyền.
`ml` cài torch/transformers/PEFT/OCR/YOLO; `data` chỉ cần cho Kaggle. API/worker dùng model ở máy khác chỉ cần
`uv sync --frozen`. Sau khi đã cài GPU extras, các lệnh kiểm tra dưới đây dùng `--no-sync` để giữ môi trường đã cài.
Không chạy lại `uv sync` thiếu extras nếu vẫn cần thư viện GPU.

### 3. Cấu hình .env

```bash
cp .env.example .env       # chỉ làm lần đầu, không ghi đè .env đang dùng
chmod 600 .env
python3 -c 'import secrets; print(secrets.token_urlsafe(32))'
```

Chạy lệnh sinh khóa riêng cho từng biến cần bí mật; mở `.env` bằng trình soạn thảo và điền:

| Biến | Cách điền |
|---|---|
| `POSTGRES_PASSWORD` | mật khẩu mới cho PostgreSQL; chuỗi URL-safe giúp tránh lỗi URL |
| `DATABASE_URL` | `postgresql+psycopg://chatbot:MẬT_KHẨU@127.0.0.1:55432/chatbot`, mật khẩu khớp dòng trên |
| `META_APP_ID`, `META_PAGE_ID` | ID app và Page thực tế |
| `META_APP_SECRET`, `META_PAGE_ACCESS_TOKEN` | lấy trong cấu hình app Meta |
| `META_VERIFY_TOKEN` | khóa tự sinh, nhập cùng giá trị khi xác minh webhook |
| `MODEL_SERVER_API_KEY` | khóa tự sinh dùng giữa ứng dụng và model server |
| `ADMIN_API_KEY` | khóa tự sinh tối thiểu 24 ký tự cho `/admin`; để trống sẽ khóa admin API |
| `PSEUDONYM_SECRET` | khóa tự sinh để ký phiên web và giả danh người dùng; giữ ổn định khi chuyển máy |
| `MESSENGER_SEND_MODE` | bắt đầu bằng `allowlist`; `disabled` không gửi; `all` cho phép mọi người dùng đủ điều kiện |
| `MESSENGER_ALLOWED_PSIDS` | PSID tài khoản thử, phân tách dấu phẩy |
| `LLM_FALLBACK_BASE_URL`, `LLM_FALLBACK_MODEL` | để trống cả hai nếu chưa cài Ollama |
| `WEB_ALLOWED_ORIGINS` | origin website nhúng widget, gồm scheme và port nếu có, không kèm đường dẫn |

Sửa `config/fanpage_profile.yaml` thành thông tin Page của bạn. Kho YAML ở `config/knowledge/` là nội dung mẫu;
kiểm tra nguồn và thời điểm trước khi dùng. `.env.example` liệt kê các tùy chọn còn lại, giá trị mặc định đầy đủ ở
`app/config/settings.py`. Không cần key OpenAI khi chạy Qwen local.

Chỉ thử web thì có thể để trống các trường Meta thực tế, nhưng `/ready` vẫn báo thiếu cấu hình Messenger;
kiểm tra `/health`, model và luồng demo riêng. Không đặt thông tin giả rồi coi `/ready` là bằng chứng Messenger hoạt động.

### 4. Chuẩn bị model và widget

```bash
uv run --no-sync python scripts/download_model.py --dry-run
uv run --no-sync python scripts/download_model.py
npm --prefix web/widget ci
npm --prefix web/widget run build
```

Lệnh tải khóa revision Qwen theo `.env`, giới hạn mặc định 20 GB. Embedding tiếng Việt và OCR/YOLO tải khi model server
khởi động lần đầu, cần mạng và có thể mất vài phút. Nếu script start hết thời gian chờ, xem log model rồi gọi start lại.
Bundle `app/web/static/widget.js` đã có trong repo nên bước npm chỉ bắt buộc khi sửa widget.

**Repo không chứa model đã train, registry đang active, dữ liệu hội thoại, tài liệu PDF/Word hay .env.**
Clone mới chạy base Qwen (không có adapter VeRA) và YOLO COCO, do đó chất lượng có thể khác máy gốc.
Để dùng lại adapter/YOLO riêng, sao chép artifact từ bản sao lưu tin cậy hoặc tự train theo các mục bên dưới.
Đừng đặt `VISION_CUSTOM_WEIGHTS` tới file không tồn tại.

### 5. Khởi động và kiểm tra

```bash
./scripts/run_local.sh start
./scripts/run_local.sh status
curl -fsS http://127.0.0.1:8000/health
curl -sS http://127.0.0.1:8000/ready
curl -fsS http://127.0.0.1:8100/health
```

Mở **http://127.0.0.1:8000/web/demo**, gửi câu hỏi rồi chờ worker trả lời.
`/health` chỉ chứng minh tiến trình sống; `/ready` kiểm tra DB/migration/cấu hình Meta, **không kiểm tra suy luận model**
và heartbeat worker không chặn readiness. Vì vậy cần xem `worker_heartbeat` và thử hội thoại để xác nhận luồng đầy đủ.

Nếu muốn chạy từng thành phần hoặc không dùng tunnel, mở ba terminal ở thư mục repo sau khi chạy migrate:

```bash
docker compose up -d --wait postgres
uv run --no-sync botctl db migrate
# Terminal 1:
uv run --no-sync python -m serving.server
# Terminal 2:
uv run --no-sync botctl api
# Terminal 3:
uv run --no-sync botctl worker
```

Các tiến trình tự chạy bằng tay phải dừng bằng Ctrl+C; script chỉ quản lý PID do chính script tạo.
Script dùng cổng mặc định 8000/8100 cho health và tunnel; nếu đổi cổng hãy chạy từng thành phần và tunnel tương ứng.

## Chạy bot

Yêu cầu: Docker, `uv`, GPU NVIDIA ≥ 10 GB VRAM (model ~8 GB), `cloudflared` (tunnel HTTPS miễn phí), `.env` đã điền
(xem `.env.example`).

```bash
./scripts/run_local.sh start      # postgres + migrate + model server + API + worker + tunnel, in URL webhook
uv run botctl meta set-webhook https://<xxx>.trycloudflare.com/webhook   # URL tunnel đổi mỗi lần start
./scripts/run_local.sh status
./scripts/run_local.sh stop
```

Sau đó nhắn tin vào Fanpage bằng tài khoản có PSID trong `MESSENGER_ALLOWED_PSIDS`
(`MESSENGER_SEND_MODE=allowlist` chỉ trả lời các tài khoản này; `all` = trả lời mọi người).

Log: `runs/logs/{model,api,worker,tunnel}.log`. Kiểm tra cấu hình Meta (không in bí mật): `uv run botctl meta check`.

### Meta Dashboard (một lần)

| Giá trị | Lấy ở đâu | Dùng để |
|---|---|---|
| `META_APP_SECRET` | App settings → Basic → App secret | xác minh chữ ký webhook `X-Hub-Signature-256` |
| `META_PAGE_ACCESS_TOKEN` | Messenger → Messenger API Settings → Generate token | **gửi** tin nhắn (không gọi được model AI) |
| `META_VERIFY_TOKEN` | tự đặt chuỗi ngẫu nhiên | chỉ dùng lúc Meta xác minh URL webhook (GET) |

`botctl meta set-webhook` đặt callback URL + các field `messages, messaging_postbacks, message_echoes,
message_reactions` cho app, rồi thử đăng ký Page với app. Bước đăng ký Page cần quyền `pages_manage_metadata`; nếu token
không có quyền này và lệnh báo lỗi ở `page_subscription` và bot không nhận được tin, vào
Messenger → Messenger API Settings → Webhooks → chọn Page → **Add subscriptions** và tích 4 field trên.

App ở chế độ Development chỉ nhận tin từ tài khoản có vai trò trong app (admin/developer/tester).

## Độ chính xác và nguồn

- **Kho kiến thức** `config/knowledge/*.yaml`: mỗi mục có `id`, `title`, `source` (bắt buộc), `keywords`, `content`.
  Mục thiếu nguồn bị bỏ qua. 28 mục (kiến thức AI + tin giáo dục, học tập, phim Việt, model AI tháng 9/2026, GPT-5,
  RTX 50 Series, lỗi CUDA OOM) do Claude soạn từ trang nguồn — **quản trị viên nên rà soát**.
- **Truy xuất**: một mục chỉ được đưa vào prompt khi câu hỏi chứa nguyên vẹn một cụm `keywords` của mục (không dấu
  cũng được), xếp hạng BM25. Thử: `uv run botctl knowledge search "vera khác gì lora"`.
- **Kiểm tra đầu ra** (`app/conversation/output_check.py`), không phụ thuộc model:
  - số nguồn `[n]` hợp lệ → hệ thống tự gắn danh sách `Nguồn:` với link thật; `[n]` không tồn tại bị xóa;
  - link model tự viết mà không có trong kho → xóa; dòng "Nguồn: ..." model tự bịa → xóa;
  - câu tự nhận "đã được kiểm chứng", "theo nguồn chính thức/Wikipedia/thống kê…" khi không trích nguồn thật → xóa;
  - câu hỏi kiến thức (hoặc câu trả lời có số liệu) không trích nguồn → gắn ghi chú "chưa có nguồn đã kiểm chứng"
    (câu trả lời về ảnh: ghi chú "dựa trên nhận diện tự động"); ghi chú model tự viết bị bỏ để không lặp;
  - câu "chưa ra mắt / dự kiến / không có thông tin chính thức…" khi nguồn không nói vậy → xóa (kiến thức cũ của
    model); câu tự tính khoảng thời gian ("cách đây 1 năm 8 tháng") không có nguồn → xóa.
- **Tính bằng code, không gọi model**: ngày/thứ (`datecalc.py`, giờ Việt Nam) và phép tính số học đơn giản
  (`mathcalc.py`, vd. "50 nhân 50 bằng mấy").
- `GROUNDING_MODE=strict`: câu hỏi kiến thức không có nguồn → không gọi model, trả lời rằng chưa có nguồn.
- `LLM_TEMPERATURE=0.3` để giảm bịa.

**Giới hạn thật**: model 4B vẫn có thể diễn đạt sai *trong* câu trả lời có nguồn, hoặc nêu kiến thức cũ (ví dụ số
tỉnh thành đã thay đổi) — khi đó ghi chú cảnh báo được gắn nhưng câu sai vẫn hiện. Dùng `strict` và bổ sung kho kiến thức để giảm trả lời thiếu nguồn; chế độ này cũng không bảo đảm mọi diễn giải đều đúng. Nhận diện "câu hỏi kiến thức" dựa trên luật, có thể sót.

## Fine-tune và đánh giá

```bash
./scripts/run_local.sh stop                        # giải phóng GPU (model server)
PYTORCH_CUDA_ALLOC_CONF=expandable_segments:True uv run python -m training.scripts.train_sft --config training/configs/vera-edu-ent-v2-rich.yaml
uv run python -m evaluation.scripts.compare --adapter artifacts/adapters/<id> --scenarios evaluation/datasets/edu_ent_eval_v2_rich.yaml
uv run botctl model register artifacts/adapters/<id>
uv run botctl model attach-eval <id> evaluation/results/<run>/report-<id>.json
uv run botctl model promote <id> --reason "..."    # chỉ đạt khi gate PASS
uv run botctl model rollback --reason "..."
```

Fine-tune dạy phong cách và hành vi có căn cứ; **tin tức mới phải lấy từ web/RAG hoặc thêm vào
`config/knowledge/`** (có nguồn), không nhồi vào trọng số. Dataset v2 gộp v1 với tập bổ sung trả lời sâu; manifest lưu
checksum của từng tệp. Kết quả lần chạy gần nhất, gồm cả adapter thử nghiệm không qua gate:
[docs/progress.md](docs/progress.md).

## Tài liệu PDF/Word (RAG, pgvector) và trợ lý nội bộ

```bash
uv run botctl docs ingest tai-lieu.pdf --visibility public --source "https://link-goc"   # bot công khai được dùng
uv run botctl docs ingest quy-trinh.docx --visibility internal                         # chỉ trợ lý nội bộ
uv run botctl docs search "câu hỏi" --visibility all      # xem đoạn nào được tìm thấy + điểm tương đồng
uv run botctl ask "thí sinh được phúc khảo trong bao lâu"  # trợ lý nội bộ (hoặc POST /admin/ask có ADMIN_API_KEY)
```

Đọc PDF (pypdfium2, trang scan được OCR), Word (python-docx) → làm sạch → chia đoạn có số trang → embedding tiếng Việt
(`AITeamVN/Vietnamese_Embedding`, 1024 chiều) → pgvector (HNSW) + tìm từ khóa, gộp RRF. Chỉ nhận đoạn có độ tương
đồng ≥ `DOC_MIN_SIMILARITY` (0,40, đã hiệu chỉnh). Tài liệu `internal` bị lọc ngay trong SQL với kênh công khai.
Tài liệu public có dấu hiệu dữ liệu cá nhân bị từ chối nạp.

## StudyScope: Toán, Ngữ văn và Tiếng Anh

Sau khi chạy API, giao diện được tách thành bốn URL độc lập:

- `/web/chat`: chatbot tổng quát, vẫn tự nhận diện đề Toán/Văn/Anh.
- `/web/math`: phòng thi Toán lớp 1–12, ngân hàng đề và SVG lời giải chuyển động.
- `/web/literature`: phòng thi Ngữ văn, đọc hiểu, nghị luận dài, sáng tác và audio lesson.
- `/web/english`: khung StudyScope chứa nguyên bản build `task1-coach-pages` do người dùng cung cấp.

Router phía sau vẫn tự nhận biết câu hỏi thường, đề Toán, yêu cầu Ngữ văn và bài Tiếng Anh; URL chỉ tổ chức trải
nghiệm học tập, không ép sai môn. Trang Toán giải biểu thức, phân số, phương trình đa thức một ẩn
đến bậc 4 và hệ tuyến tính 2-3 phương trình; mỗi nghiệm được thế ngược trước khi trả về. Hình SVG (trục số, phân số,
nhóm đồ vật, cân bằng và đồ thị) được dựng trực tiếp từ dữ liệu nghiệm và có thể tải xuống.

Đây là chatbot thống nhất, không phải ô chỉ nhận toán: `/web/math/route` tự phân luồng từng lượt. Đề toán đã hỗ trợ
đi vào bộ giải/SVG; câu hỏi bình thường đi qua cùng hàng đợi chatbot, lịch sử, RAG và web search như widget. Ví dụ
“Transformer là gì?” trả lời đa lĩnh vực có nguồn, còn “3x + 5 = 20” trả nghiệm đã thế ngược.

Yêu cầu như “lập dàn ý”, “viết đoạn/bài văn”, “nghị luận xã hội”, “phân tích thơ/truyện”, “đọc hiểu” và “chấm sửa
bài” được chuyển sang gia sư Ngữ văn (`app/writing_tutor/`). Luật nhận diện hỗ trợ tiếng Việt có/không dấu và cấp
lớp 1–12, nhưng không bắt nhầm các câu như “phân tích dữ liệu bán hàng”. Gia sư điều chỉnh mức diễn đạt theo lớp,
đưa bài mẫu kèm gợi ý cá nhân hóa, giữ giọng học sinh khi sửa bài và không tự bịa câu thơ/chi tiết tác phẩm.

Nhánh **sáng tác mới** được phân biệt với phân tích tác phẩm: bot được phép tự tạo câu thơ, tiêu đề, nhân vật, lời
thoại và chi tiết hư cấu. Bộ nhận diện giữ các lựa chọn người dùng về ngôn ngữ, sắc thái và hình thức; có hướng dẫn
riêng cho các dạng phổ biến như tuyệt cú/luật thi, haiku/tanka/senryu/haibun, sijo, sonnet, villanelle, pantoum,
ballad, ode, elegy, spoken word, thơ tự do và lục bát. “Phong cách Trung/Nhật/Hàn/Âu/Mỹ” không được biến thành
khuôn mẫu dân tộc; với thể thơ phụ thuộc âm vị nguyên ngữ, bản tiếng Việt phải được hiểu là phỏng theo/chuyển thể.

Kho `config/knowledge/ngu-van.yaml` chỉ lưu khung chương trình có nguồn chính thức. Repo không sao chép toàn văn sách
giáo khoa hay tác phẩm còn bản quyền: khi phân tích sát văn bản, học sinh cần gửi đoạn trích; nếu không có ngữ liệu hoặc
nguồn truy xuất, bot phải hỏi lại hay diễn giải thay vì giả trích dẫn. `training/datasets/writing_sft_v1.yaml` là 12
mẫu tổng hợp dạy hành vi, không phải “toàn bộ văn học lớp 1–12” và không được coi là ground truth giáo viên.

Gia sư Tiếng Anh (`app/english_tutor/`) nhận diện ngữ pháp, từ vựng, đọc hiểu, nghe dựa trên transcript, nói, phát âm,
dịch, viết và IELTS. Trắc nghiệm phải có đáp án kèm quy tắc/căn cứ; Reading chỉ dùng passage được gửi; Writing Task 1
không được tự đặt số; chấm band chỉ là ước lượng theo rubric. `task1-coach-pages` do người dùng cung cấp được dùng để
phục vụ nguyên bản tại `/task1-coach-pages/` và được nhúng trong `/web/english`. Bundle, font, mascot, audio synthetic,
`practice-sources.md` và `THIRD_PARTY_NOTICES.txt` được giữ cùng nhau để không làm mất provenance. Ứng dụng không nhận
bài tự soạn là đề Cambridge/IELTS chính thức. Nguồn kiến thức runtime nằm trong `config/knowledge/tieng-anh.yaml`.

Đã train thật ứng viên `vera-edu-ent-v4-english-20261005-060531` trên bộ gộp 99 train / 30 validation: 32 bước,
validation loss 3,2258 → 2,2915, lưu/nạp lại thành công. Tuy nhiên eval Tiếng Anh tách biệt chỉ tăng 3/10 → 4/10,
không đạt gate yêu cầu +2 kịch bản; adapter được đăng ký ở trạng thái `candidate` và **không promote**. Production
vẫn dùng VeRA v1 cùng router/prompt v12 mới; chi tiết xem `docs/progress.md`.

Mở rộng THPT thêm bộ giải ký hiệu cho đạo hàm, giới hạn, tích phân xác định, bất phương trình, phương trình mũ và
tổ hợp/chỉnh hợp, cùng dữ liệu Toán–Văn–Anh lớp 10–12. Ứng viên
`vera-edu-ent-v5-high-school-20261005-073853` được train thật 40 bước trên 115 train / 36 validation; validation loss
giảm 3,3050 → 2,3427 và checkpoint nạp lại thành công. Tuy nhiên eval tách biệt chỉ đạt 8/13 so với base 9/13,
nên v5 chỉ ở trạng thái `candidate`, không promote. Production tiếp tục dùng VeRA v1; các bộ giải xác định và router
v13 vẫn hoạt động độc lập vì được kiểm thử bằng mã và thế ngược kết quả.

Người dùng có thể tải ảnh đề PNG/JPEG/WEBP. OCR/VLM chỉ chép lại đề; `POST /web/math/read-image` vẫn bắt buộc bộ giải
xác định tính và kiểm chứng đáp án. Nếu không tách/kiểm chứng được, hệ thống trả lỗi an toàn và hiện phần chữ đã nhận
dạng thay vì đoán. Xem phạm vi, chính sách checkpoint và lệnh nhập 396 MB tài sản Math Lab tại
[docs/math-tutor.md](docs/math-tutor.md).

Không có hệ thống nào bảo đảm đúng mọi bài lớp 1-12. Nhãn cấp lớp và liên kết chương trình là metadata sư phạm;
phạm vi đúng đã xác minh được công bố rõ. Câu ngoài phạm vi hiện tại phải đi qua bộ đánh giá mới trước khi quảng bá.

## Khung chat website (TypeScript)

Mã nguồn `web/widget/` (TypeScript + esbuild, không thư viện runtime). Build: `cd web/widget && npm ci && npm run build`
(ra `app/web/static/widget.js`), test: `npm test`. Nhúng:

```html
<script src="https://<địa-chỉ-api>/web/widget.js" data-title="AI Test" data-color="#0866ff" defer></script>
```

Thêm tên miền vào `WEB_ALLOWED_ORIGINS`. Demo: `/web/demo`. Tin nhắn web đi chung hàng đợi/worker/kiểm tra đầu ra với
Messenger; phiên ký HMAC; giới hạn tần suất; hiển thị bằng `textContent` (chống XSS). Gửi ảnh được (nút 🖼).

Hàng đợi dùng trực tiếp PostgreSQL hiện có, không giữ tác vụ trong RAM: mỗi cuộc hội thoại được xử lý tuần tự,
nhiều người dùng chạy song song theo `WORKER_CONCURRENCY` (mặc định 4), và `FOR UPDATE SKIP LOCKED` tránh hai worker
nhận cùng một lượt. `POST /web/messages` cùng `GET /web/messages` trả thêm `queue` gồm `phase`, `position`, `total`,
`active_jobs`, `worker_slots`; giao diện trang học và widget hiển thị vị trí chờ rồi tự chuyển sang “đang xử lý”.
API tuyệt đối không trả định danh hay nội dung của những người khác trong hàng đợi. Khi tăng concurrency, phải đo
VRAM/độ trễ model trước vì nhiều worker không đồng nghĩa GPU có thể sinh nhiều đáp án đồng thời nhanh hơn.

Trang công khai khi chạy Quick Tunnel là `https://<quick-tunnel>/web/math`. Đây là URL tạm và sẽ đổi khi tunnel
khởi động lại. Muốn URL cố định cho khách, cấu hình named Cloudflare Tunnel cùng tên miền do bạn sở hữu; backend,
model và PostgreSQL vẫn chạy trên máy này. Trước khi gửi link, kiểm tra cả `/ready`, worker heartbeat và một lượt
chat thật — HTTP 200 của trang không chứng minh model đã phản hồi.

## Ảnh: OCR + YOLO + VLM

Người dùng gửi ảnh (Messenger hoặc widget) → OCR đọc chữ + YOLO nhận diện vật thể + VLM tùy chọn mô tả cảnh, màu sắc,
vị trí, quan hệ và số lượng → kết quả cùng câu hỏi và ngữ cảnh hội thoại đưa cho LLM → trả lời trên đúng kênh. Kết quả
phân tích (đã che dữ liệu cá nhân, không có ảnh/toạ độ) được lưu vào tin nhắn nên **hỏi tiếp về ảnh vừa gửi** vẫn có
ngữ cảnh. OCR/YOLO vẫn là fallback và là tín hiệu đối chiếu khi VLM sai.

Repo không hứa “nhìn được mọi thứ”: VLM vẫn có thể nhầm vật nhỏ, màu trong ánh sáng xấu và số lượng khi vật bị che.
Không dùng VLM để nhận diện danh tính hoặc suy đoán thuộc tính nhạy cảm. `VISION_VLM_ENABLED=false` mặc định vì bật nó
sẽ gửi ảnh tới `VISION_VLM_BASE_URL`; nên trỏ vào Ollama/vLLM local nếu ảnh người dùng không được phép ra ngoài máy.

Ví dụ chạy Qwen3-VL đã có trong Ollama:

```bash
ollama pull qwen3-vl:8b
# .env
VISION_VLM_ENABLED=true
VISION_VLM_BASE_URL=http://127.0.0.1:11434/v1
VISION_VLM_MODEL=qwen3-vl:8b
VISION_VLM_OLLAMA_UNLOAD_AFTER_REQUEST=true  # nên bật trên GPU 16 GB khi text LLM cũng nằm trên GPU
```

**Model trên máy phát triển khi đánh giá** (clone mới chưa có trọng số custom):
- YOLO26s COCO (80 lớp đồ vật thông dụng, tên dịch tiếng Việt), ngưỡng 0,4.
- YOLO26n tự train **v3** `artifacts/vision/edu-ent-v3-yolo26n-20260924-003644.pt`, 91 lớp, ngưỡng 0,6:
  đồ dùng học tập & lớp học (20: bút, tẩy, gọt bút chì, thước kẻ, sách, bàn, ghế, bảng trắng, kệ sách, cặp...),
  mặt xúc xắc 1-6, 12 quân cờ vua, 52 lá bài tây, đàn guitar (còn yếu).
- Tập test (1.149 ảnh, không dùng khi train): mAP50 0,930 / mAP50-95 0,803. Ở ngưỡng 0,6, precision theo nhóm:
  lớp học 0,92 · bài tây 0,97 · đồ dùng học tập 0,88 · cờ vua 0,83 · xúc xắc 0,81 · guitar 1,00 nhưng recall 0,14.

Khi VLM tắt, giới hạn cũ vẫn áp dụng: OCR chỉ đọc chữ; YOLO chỉ biết các lớp trên, không mô tả bối cảnh/màu sắc.
Ảnh không có chữ, vật thể hoặc mô tả VLM đủ dùng → trả lời mẫu, không gọi model để tránh đoán.
Ảnh Messenger chỉ tải từ `*.fbcdn.net`, `*.fbsbx.com`; ảnh > 8 MB hoặc không phải JPEG/PNG/WEBP bị từ chối.

```bash
uv run botctl vision analyze anh.jpg            # xem chữ + vật thể
uv run botctl vision ask anh.jpg "câu hỏi"       # hỏi thử trên máy
# train lại
uv run python -m training.vision.prepare_yolo_v2
uv run python -m training.vision.oversample --data data/processed/yolo-edu-ent-v2
uv run python -m training.vision.train_yolo --data data/processed/yolo-edu-ent-v2 --yaml data_oversampled.yaml --name edu-ent-v3 --epochs 100
uv run python -m evaluation.scripts.compare_yolo --data data/processed/yolo-edu-ent-v2 --model <cũ>.pt --model <mới>.pt --conf 0.6
```

**Rollback YOLO**: đặt `VISION_CUSTOM_WEIGHTS` tới bản trọng số cũ đã lưu, rồi chạy `./scripts/run_local.sh stop` và `./scripts/run_local.sh start`. Bỏ biến này để chỉ dùng COCO; `VISION_ENABLED=false` để tắt ảnh. Restart ngắt tạm thời dịch vụ.

Phụ thuộc Ultralytics có điều khoản giấy phép riêng; xem LICENSE đi kèm phiên bản đã cài trước khi phân phối/triển khai.

## Tra cứu web có nguồn

Bot có thể tự tra web cho câu hỏi cần thông tin mới hoặc khi kho YAML/pgvector không đủ. Khi có key, tích hợp dùng
Brave LLM Context: chỉ gửi query đã che PII, nhận đoạn nội dung + URL, đưa vào cùng khối `Nguồn tham khảo`, rồi lớp
kiểm tra đầu ra xóa mọi link model tự viết ngoài danh sách kết quả. Nội dung web là dữ liệu không tin cậy và không
được phép điều khiển prompt/công cụ.

```bash
# Tạo key tại Brave Search API, không dán key vào chat/log
WEB_SEARCH_ENABLED=true
WEB_SEARCH_MODE=auto       # auto | always
BRAVE_SEARCH_API_KEY=<secret>
```

`auto` tra khi câu hỏi có tính cập nhật hoặc kho nội bộ không có kết quả; nghị luận văn học và nghị luận xã hội luôn
tra web. Câu phân tích tác phẩm có tên cụ thể tạo truy vấn tập trung theo tên tác phẩm để tránh từ chối chỉ vì kho
nội bộ chưa có bài đó. Mặc định mỗi lượt lấy tối đa 8 kết quả web, tổng hợp cả nguồn chính thống lẫn các góc nhìn từ
báo, blog/bài mẫu nếu công cụ tìm thấy, và công khai toàn bộ URL đã đưa vào lượt trả lời. Nguồn yếu không bị giấu,
nhưng chỉ được dùng như góc nhìn để so sánh/phản biện; không được nâng thành dữ kiện chắc chắn. `always`
tra mọi câu hỏi kiến thức. Nếu API
lỗi, bot vẫn dùng kho nội bộ và gắn cờ `web_search_failed`; không giả vờ đã tra cứu. Tra web không làm model tự học
trọng số. Câu trả lời tốt/xấu vẫn phải được quản trị viên review trước khi đưa vào dataset huấn luyện.
Không có `BRAVE_SEARCH_API_KEY`, `WEB_SEARCH_DDGS_FALLBACK=true` dùng DDGS metasearch và kết hợp
`WEB_SEARCH_WIKIPEDIA_FALLBACK=true` để lấy thêm trang bách khoa sát tiêu đề; mọi kết quả vẫn giữ URL. Wikipedia
không thay thế nguồn chính thức cho tin mới, luật, giá, lịch hoặc số liệu đang thay đổi;
các câu đó cần Brave và nên đối chiếu nguồn gốc. Đây là truy xuất tại lúc hỏi nên nội dung mới không phải đợi một đợt
train theo giờ/ngày.

## Ollama (model 4-bit, dự phòng)

`serving/ollama/Modelfile` (Qwen3-4B-Instruct-2507 Q4_K_M, `num_ctx 8192`). `run_local.sh` tự chạy Ollama nếu có
`~/.local/ollama/bin/ollama`. Khi model server lỗi, bot tự chuyển sang Ollama (`LLM_FALLBACK_*`). Ollama không chạy
được adapter VeRA nên chỉ dùng dự phòng (so sánh chất lượng/độ trễ/VRAM: docs/progress.md).

Để thiết lập fallback sau khi cài Ollama, chạy Ollama server trước rồi tạo model:

```bash
ollama create fanpage-qwen3-4b-q4 -f serving/ollama/Modelfile
ollama list
```

Đặt `LLM_FALLBACK_BASE_URL=http://127.0.0.1:11434/v1` và `LLM_FALLBACK_MODEL=fanpage-qwen3-4b-q4`.
Nếu Ollama đã chạy bằng systemd thì để dịch vụ đó quản lý. Nếu dùng bản cài riêng ở đường dẫn khác,
đặt `OLLAMA_BIN=/duong/dan/ollama` trước khi gọi script start. Fallback này chỉ thay LLM, không thay embedding/OCR/YOLO.

## Docker cho API/worker

Dockerfile có target `runtime` cho API/worker/migration và target `test` cho kiểm thử.
Image chạy bằng user không phải root, có healthcheck và không chứa `.env`, model weights, Torch/CUDA hay dữ liệu riêng.
Luồng mặc định giữ model GPU trên host; profile `app` chạy PostgreSQL, migration, API và worker trong container.

Dừng API/worker đang chiếm cổng trước khi chuyển. Model server cần nghe ở địa chỉ container truy cập được:

```bash
uv run --no-sync python -m serving.server --host 0.0.0.0
```

Giữ `MODEL_SERVER_API_KEY` mạnh và chỉ cho mạng Docker tin cậy truy cập cổng 8100. Trong `.env` dành cho profile này đặt:

```dotenv
LLM_BASE_URL_FOR_DOCKER=http://host.docker.internal:8100/v1
EMBEDDING_BASE_URL=http://host.docker.internal:8100/v1
# Chỉ đặt khi dùng fallback; Ollama cũng phải cho phép kết nối từ container:
# LLM_FALLBACK_BASE_URL=http://host.docker.internal:11434/v1
```

```bash
docker compose --profile app up -d --build
docker compose --profile app ps
docker compose --profile app logs --tail=100 api worker migrate
```

Kiểm tra image độc lập bằng health endpoint, trang StudyScope và một phép toán đã kiểm chứng:

```bash
make container-smoke
```

Workflow `Publish container` phát hành image Linux/amd64 lên GHCR. Chạy thủ công tạo tag `main` và `sha-*`;
đẩy Git tag dạng `v1.2.3` tạo thêm tag semver và `latest`. Có thể dùng image public mà không build lại:

```bash
export FANPAGE_CHATBOT_IMAGE=ghcr.io/minhnhatdepzai/fanpage-chatbot:main
docker compose --profile app pull
docker compose --profile app up -d --no-build --wait
```

Compose thay `DATABASE_URL` bằng hostname `postgres`; localhost trong container không phải host.
Endpoint ảnh dùng `LLM_BASE_URL` trong cấu hình hiện tại. Nếu model ở máy khác, đặt cả URL LLM và embedding tới máy đó.
Dockerfile không cài extra `ml`/`data`; train và lệnh phân tích ảnh trực tiếp cần chạy trên host có extra `ml`.

## Dataset Kaggle

Không cần Kaggle để chạy bot hoặc train SFT từ YAML có sẵn. Cần Kaggle khi muốn tải lại dataset ảnh hoặc OASST1.
Đặt credential riêng ở `~/.kaggle/kaggle.json`, `chmod 600` hoặc khai báo `KAGGLE_JSON_PATH` trong `.env`.
Không chép credential vào repo. Cài extra `data` như bước setup.

Ví dụ tải dữ liệu văn bản:

```bash
uv run --no-sync python -m training.data.kaggle_download \
  mkaur1141/openassistant-conversations-dataset-oasst1 --expect-license apache-2.0 --max-mb 400
uv run --no-sync python -m training.data.normalize_oasst --help
```

Để dựng lại dataset YOLO v2/v3, tải đủ sáu nguồn dưới đây trước khi chạy `prepare_yolo_v2`.
Mỗi lệnh kiểm tra giấy phép metadata; nếu không khớp, dừng để kiểm tra thay vì bỏ qua.
Giới hạn dung lượng là ngân sách tải, không phải dung lượng chính xác của dataset.

```bash
uv run --no-sync python -m training.data.kaggle_download abdullahsami10/stationary-dataset --expect-license cc-by-4.0 --kind vision --max-mb 100
uv run --no-sync python -m training.data.kaggle_download aryakrisnaputra/objects-in-the-classroom --expect-license mit --kind vision --max-mb 500
uv run --no-sync python -m training.data.kaggle_download josephnelson/six-sided-dice-images-and-bounding-boxes --expect-license cc0-1.0 --kind vision --max-mb 700
uv run --no-sync python -m training.data.kaggle_download sagarnildass/guitar-detection-dataset --expect-license cc0-1.0 --kind vision --max-mb 300
uv run --no-sync python -m training.data.kaggle_download cookiemonsteryum/chess-piece-object-detection --expect-license cc0-1.0 --kind vision --max-mb 200
uv run --no-sync python -m training.data.kaggle_download andy8744/playing-cards-object-detection-dataset --expect-license cc0-1.0 --kind vision --max-mb 1500
```

Manifest tải nằm trong `data/raw/kaggle/`; pipeline xử lý đặt dữ liệu trong `data/processed/`, không commit.
Script chuẩn bị ảnh có đường dẫn tới layout/version dataset cụ thể; phiên bản upstream khác có thể cần cập nhật đường dẫn.
Nguồn guitar có khác biệt metadata Kaggle/Roboflow được ghi trong manifest của script; giữ thông tin nguồn khi sử dụng.

### Khôi phục adapter đã train

Huấn luyện SFT bằng YAML trong repo không cần dataset tải riêng. Các báo cáo trong `docs/progress.md` là kết quả
lịch sử, không bảo đảm model mới train có cùng điểm số. Sau train, dùng ID và đường dẫn được lệnh in ra để register,
attach-eval và promote như phần fine-tune. Sau promote phải khởi động lại model server để nạp adapter mới.

Nếu chuyển máy, sao chép thư mục adapter đầy đủ (trọng số, config, tokenizer nếu có, `training_meta.json`) và báo cáo
đánh giá tương ứng qua kênh riêng. Chạy register/attach-eval/promote lại trên máy đích để tránh đường dẫn registry cũ.
Custom YOLO cần file `.pt` và metadata `.json` cùng tên nếu có; giữ cả thư mục run làm bản sao lưu.

## Vận hành, sao lưu và xử lý lỗi

### Kiểm thử

```bash
docker compose up -d --wait postgres
uv run --no-sync pytest -q
uv run --no-sync ruff check .
npm --prefix web/widget ci
npm --prefix web/widget test
npm --prefix web/widget run build
```

Kết quả kiểm tra ngày 22/10/2026: **490 test Python passed** với PostgreSQL/pgvector, lint sạch,
**3 test widget passed**, typecheck/build và full Compose smoke test thành công.
Test DB dùng `chatbot_test` riêng và làm sạch dữ liệu trong DB đó; không trỏ `TEST_DATABASE_URL` tới DB thật.
Nếu PostgreSQL không truy cập được, test DB có thể skip; số test passed khi đó không chứng minh luồng DB đã chạy.
Các HTTP request bên ngoài trong test được mock; kết quả này không thay thế test Messenger với tài khoản thật.

### Lệnh quản trị

```bash
uv run --no-sync botctl --help
uv run --no-sync botctl meta check
uv run --no-sync botctl conversations list
uv run --no-sync botctl conversations show <conversation-id>
uv run --no-sync botctl conversations handoff <conversation-id> on
uv run --no-sync botctl conversations handoff <conversation-id> off
uv run --no-sync botctl review list
uv run --no-sync botctl review rate <turn-id> good
uv run --no-sync botctl review correct <turn-id> --text "Câu trả lời đã sửa"
uv run --no-sync botctl candidates list
uv run --no-sync botctl candidates approve <candidate-id> --confirm-usage-rights
uv run --no-sync botctl candidates reject <candidate-id>
uv run --no-sync botctl data export --kind sft
uv run --no-sync botctl knowledge search "vera khác gì lora"
uv run --no-sync botctl model status
```

`--confirm-usage-rights` chỉ dùng khi đã kiểm tra quyền sử dụng mẫu. Export không tự train hay tự promote model.
`conversations delete <id> --yes` xóa dữ liệu hội thoại; `docs delete --help` hướng dẫn xóa tài liệu đã ingest.
`AUTO_HANDOFF_ON_HUMAN_REPLY=true` dừng bot khi quản trị viên trả lời; bật lại bằng handoff off.

### API và quan sát

| Endpoint | Mục đích |
|---|---|
| `GET /health`, `GET /ready` | sức khỏe tiến trình và các điều kiện nhận webhook |
| `GET /webhook`, `POST /webhook` | xác minh Meta và nhận event có chữ ký |
| `GET /web/demo`, `GET /web/widget.js` | demo và bundle nhúng |
| `POST /web/session` | tạo session ID và token cho web |
| `POST /web/messages`, `GET /web/messages`, `POST /web/images` | chat/poll/ảnh với session token |
| `/admin/*` | quản trị; dùng `Authorization: Bearer <ADMIN_API_KEY>` |
| Model `:8100/v1/chat/completions`, `/v1/embeddings`, `/v1/vision/analyze` | endpoint nội bộ có model API key |

Schema request cụ thể nằm ở `app/api/` và `serving/server.py`.
Log local ở `runs/logs/`; `.env` mặc định tắt nội dung log. Langfuse là tùy chọn: đặt `LANGFUSE_ENABLED=true`,
`LANGFUSE_BASE_URL`, `LANGFUSE_PUBLIC_KEY`, `LANGFUSE_SECRET_KEY` của project muốn dùng.
`LANGFUSE_CAPTURE_CONTENT=false` giữ chế độ metadata; xem phần triển khai hiện có trong `app/observability/`.

### Sao lưu và chuyển máy

```bash
mkdir -p runs/backup
chmod 700 runs/backup
# Dump bao gồm hội thoại, feedback, tài liệu/embedding và checkpoint; giữ riêng tư.
(umask 077; docker compose exec -T postgres pg_dump -U chatbot -d chatbot -Fc > runs/backup/chatbot.dump)
```

Lưu thêm `.env`, artifact model, registry và báo cáo đánh giá ở nơi riêng có kiểm soát truy cập.
Kiểm thử restore trên môi trường riêng trước khi thay DB đang dùng. Ví dụ restore vào DB mới, trống:

```bash
docker compose exec -T postgres createdb -U chatbot chatbot_restore
docker compose exec -T postgres pg_restore -U chatbot -d chatbot_restore --no-owner < runs/backup/chatbot.dump
```

Đổi `DATABASE_URL` sang DB đã khôi phục trên môi trường đích rồi chạy migrate. Với profile Docker cần chỉnh cả
`DATABASE_URL` override trong Compose. Đừng chạy `docker compose down -v` nếu cần giữ dữ liệu: `-v` xóa volume.
`run_local.sh stop` giữ PostgreSQL và dữ liệu; sau khởi động lại máy cần chạy start và cập nhật tunnel webhook.

### Lỗi thường gặp

| Triệu chứng | Kiểm tra/cách xử lý |
|---|---|
| `ModuleNotFoundError: torch`/`easyocr` | `uv sync --frozen --extra ml --extra data`, chạy lại |
| CUDA không có hoặc OOM | kiểm tra `nvidia-smi`, torch CUDA; dừng tiến trình GPU khác hoặc dừng model trước khi train |
| Model khởi động lâu | tải lần đầu cần mạng; xem `runs/logs/model.log`; thử chạy server trực tiếp |
| Không cần ảnh/embedding | `VISION_ENABLED=false`, `RAG_DOCS_ENABLED=false`; chạy server tay với `--no-vision --no-embeddings` để bỏ nạp |
| DB authentication failed | mật khẩu URL phải khớp mật khẩu đã khởi tạo volume; đổi `.env` không tự đổi mật khẩu trong DB cũ |
| `/ready` báo pending/missing checkpoint | chạy `uv run --no-sync botctl db migrate` |
| API lên nhưng không trả lời | kiểm tra heartbeat, `runs/logs/worker.log`, model health, handoff và send mode |
| Meta verify thất bại | URL HTTPS phải truy cập được; verify token phải khớp; kiểm tra `/health` qua tunnel |
| Webhook có tin nhưng bot không gửi | kiểm tra Page token, quyền app/tài khoản, PSID allowlist, handoff và thời hạn trả lời |
| `page_subscription` lỗi | token thiếu quyền đăng ký Page: cấu hình subscriptions trong Meta Dashboard |
| Widget không kết nối từ website khác | kiểm tra `WEB_ALLOWED_ORIGINS`, HTTPS, script URL và API/worker |
| Model/embedding không tới được từ Docker | localhost trong container là container; dùng host gateway và bind model phù hợp |
| Tìm tài liệu không có kết quả | kiểm tra đã ingest, visibility, embedding model và `DOC_MIN_SIMILARITY` qua lệnh docs search |
| Repo clone không có VeRA/YOLO custom | artifact bị loại khỏi Git; train lại hoặc khôi phục từ bản sao lưu riêng |

### Giới hạn và dữ liệu không đưa lên GitHub

`.gitignore` loại `.env`, credential, log, DB dump trong `runs/`, model weights, dữ liệu thô/xử lý/tài liệu và kết quả
đánh giá chứa hội thoại. Repo chứa mã nguồn, mẫu cấu hình, widget bundle, dữ liệu tổng hợp và metadata nguồn dataset.
Mã nguồn dùng giấy phép [MIT](LICENSE); model, dataset, tài liệu và artifact bên ngoài vẫn có giấy phép/quyền sử dụng
riêng cần kiểm tra trước khi phân phối. Báo cáo môi trường là ghi nhận lịch sử, không phải trạng thái hiện tại của
token hay dịch vụ.

## Đóng góp và CI/CD

Đọc [CONTRIBUTING.md](CONTRIBUTING.md) để thiết lập môi trường, chạy test và gửi pull request;
[SECURITY.md](SECURITY.md) hướng dẫn báo cáo lỗ hổng riêng tư. Các lệnh kiểm tra chung:

```bash
make check
make container-smoke
```

GitHub Actions chạy toàn bộ test Python với PostgreSQL/pgvector, Ruff, test/build widget,
kiểm tra Compose, build image và smoke test container. Dependabot mở pull request cập nhật dependency Python,
widget và Actions hằng tuần. CD tạo tag semver, SHA và provenance attestation cho image GHCR; repository không cần
secret registry riêng vì workflow dùng `GITHUB_TOKEN` với quyền `packages: write`.

## Cấu trúc mã nguồn

```text
app/
  api/             Webhook, web chat, admin, health
  conversation/    LangGraph, memory, truy xuất YAML, kiểm tra đầu ra
  messenger/       Xác minh, gọi Graph API, chính sách gửi
  rag/             Đọc/chia tài liệu, embedding, tìm kiếm pgvector
  storage/         SQLAlchemy, repository, schema
  workers/         Hàng đợi bền vững, xử lý lượt, housekeeping
  observability/   Log, che dữ liệu nhạy cảm, Langfuse
  web/             Phiên web và bundle widget
serving/           Qwen, embedding, OCR/YOLO, registry adapter, Ollama
training/          SFT LoRA/VeRA, pipeline Kaggle, train YOLO
evaluation/        Dataset tổng hợp và script so sánh
tests/             Unit/DB/flow tests với HTTP mock
web/widget/        Nguồn TypeScript, test, lockfile npm
config/            Thông tin Page và kho kiến thức YAML
migrations/        Alembic, pgvector
scripts/           Start/stop, tải model, benchmark/replay
docs/              Tiến độ, môi trường, hiệu năng, riêng tư
```

## Kiến trúc full-stack chuyên sâu

Phần này giải thích hệ thống từ mô hình tư duy dành cho người mới đến các quyết định kỹ thuật chuyên sâu. Mọi mô tả bên dưới bám theo mã nguồn hiện tại. Các mục ghi
<strong>đã triển khai</strong> có đường dẫn hoặc bài test trong repository; mục <strong>đề xuất</strong> là hướng mở rộng;
chỉ số ghi <strong>chưa đo</strong> không được dùng như kết quả production.

### 1. Bài toán và bản tóm tắt kiến trúc

<blockquote>
Fanpage Chatbot là hệ thống hội thoại đa kênh cho Messenger và website, đồng thời có phòng học Toán, Văn và
Tiếng Anh. FastAPI nhận request nhưng không giữ kết nối chờ model. Tin nhắn được ghi cùng lịch xử lý vào
PostgreSQL trong một transaction, worker lấy việc bằng lease và <code>FOR UPDATE SKIP LOCKED</code>, sau đó chạy
LangGraph. Graph chọn template, bộ giải xác định hoặc LLM; có thể bổ sung RAG từ YAML, PDF/DOCX, web và phân tích
ảnh. Kết quả qua guardrail, được ghi vào outbox có idempotency key rồi mới gửi cho Meta hoặc để widget lấy về.
PostgreSQL cũng lưu lịch sử, feedback, vector 1024 chiều và checkpoint. Ứng dụng được đóng gói bằng Docker
multi-stage, kiểm thử trên GitHub Actions và phát hành image có provenance lên GHCR.
</blockquote>

#### Yêu cầu chức năng

- Nhận và trả lời tin nhắn Messenger, web, chữ và ảnh; cho phép chuyển sang người thật.
- Giữ lịch sử, tóm tắt hội thoại dài và tiếp tục được sau khi worker khởi động lại.
- Trả lời dựa trên nguồn; phân biệt dữ liệu <code>public</code> và <code>internal</code>.
- Giải các dạng Toán đã hỗ trợ bằng code, kiểm chứng nghiệm và dựng SVG từ cùng payload.
- Thu feedback, duyệt mẫu, xuất dataset có checksum để phục vụ vòng lặp huấn luyện.

#### Yêu cầu phi chức năng và cách đáp ứng

| Yêu cầu | Cách triển khai hiện tại | Bằng chứng có thể kiểm tra |
|---|---|---|
| Bền vững | PostgreSQL queue, transaction, lease, LangGraph checkpoint | API chết sau ACK không làm mất tin đã commit |
| Không gửi trùng | unique <code>mid</code>, idempotency key từng chunk, trạng thái outbox | retry không tạo thêm outbound cùng turn/chunk |
| Mở rộng ngang | nhiều worker claim hội thoại bằng <code>SKIP LOCKED</code> | một hội thoại xử lý tuần tự, hội thoại khác chạy song song |
| Bảo mật | HMAC webhook, session ký HMAC, admin key, SecretStr, PII redaction | secret không bake vào image hoặc log |
| Quan sát được | structured log, turn metadata, latency/token, heartbeat, Langfuse tùy chọn | truy từ turn tới model, adapter, flags và outcome |
| Triển khai lặp lại | <code>uv.lock</code>, npm lockfile, migration, Docker image | CI dựng lại môi trường từ lockfile |

### 2. Bản đồ chức năng và luồng từng tính năng

| Chức năng | Đầu vào | Luồng xử lý | Dữ liệu được lưu | Đầu ra |
|---|---|---|---|---|
| Messenger | text, postback, ảnh, echo | Meta → webhook → queue → worker → graph | conversation, message, turn, trạng thái gửi | Meta Send API |
| Widget web | text hoặc ảnh base64 | signed session → API → cùng queue/graph | cùng schema với Messenger, page là <code>web</code> | browser polling lấy message |
| Handoff người thật | yêu cầu người dùng hoặc admin | graph bật cờ handoff → sender kiểm lại trước gửi | lý do, người bật, thời điểm, audit | bot dừng hoặc resume có kiểm soát |
| RAG tài liệu | PDF/DOCX và câu hỏi | parse/OCR → chunk → embedding → hybrid search | document, chunk, vector, source, visibility | context đánh số và citation |
| Tra cứu web | câu hỏi cần dữ liệu mới | policy → Brave/DDGS/MediaWiki → lọc nguồn | metadata trong turn/trace, không thành knowledge cố định | context có URL |
| Hiểu ảnh | URL Messenger hoặc ảnh web | validate/fetch → OCR + YOLO + VLM tùy chọn | kết quả phân tích đã che PII; không giữ ảnh gốc | image context cho graph |
| Toán | đề chữ hoặc đề từ ảnh | route → parser/solver/SymPy → verification | kết quả turn khi đi qua chat; direct solve trả ngay | answer, steps, visual payload, SVG |
| Ngữ văn/Tiếng Anh | đề bài, bài làm, yêu cầu sửa | intent chuyên môn → prompt/rubric → LLM → output checks | history, turn và feedback | bài giải thích/chấm sửa; audio tùy chọn |
| TTS | text, voice, rate | session check → edge-tts; browser có fallback | không phải pipeline voice training | audio trả về browser |
| Feedback và training | rating, correction đã duyệt | candidate → xác nhận quyền → export → train/eval | feedback, candidate, export manifest, adapter registry | adapter candidate hoặc active |

#### 2.1 Router chức năng nhìn từ một request

Sơ đồ sau là bản rút gọn để hiểu quyết định. Một request có thể dùng nhiều nhánh, ví dụ ảnh chứa đề Toán cần
vision để chép đề rồi mới đi vào solver.

```mermaid
flowchart TD
    IN["Tin nhắn đã xác thực và lưu DB"] --> HAND{"Handoff đang bật hoặc được yêu cầu?"}
    HAND -->|Có| HUMAN["Dừng bot hoặc gửi acknowledgement"]
    HAND -->|Không| TYPE{"Loại nội dung / ý định"}

    TYPE -->|Sticker / quá cũ| NONE["Không trả lời"]
    TYPE -->|Template / phép tính / ngày| CODE["Trả lời bằng code"]
    TYPE -->|Ảnh| VISION["OCR + YOLO + VLM tùy chọn"]
    TYPE -->|Toán đã hỗ trợ| MATH["Solver + verification"]
    TYPE -->|Văn / Anh| TUTOR["Prompt và rubric chuyên môn"]
    TYPE -->|Kiến thức| RAG["YAML + tài liệu + web theo policy"]
    TYPE -->|Hội thoại chung| LLM["Qwen qua provider"]

    VISION --> DECIDE["Bổ sung context rồi route tiếp"]
    RAG --> LLM
    TUTOR --> LLM
    LLM --> CHECK["Output checks + citation"]
    MATH --> RESULT["Chuẩn hóa kết quả"]
    CODE --> RESULT
    CHECK --> RESULT
    HUMAN --> RESULT
    NONE --> RESULT
    RESULT --> OUTBOX["Persist decision / outbox"]
    OUTBOX --> DELIVER["Widget hoặc Meta"]
```

> **Chú thích:** router là bộ phận chọn đường xử lý. Intent là ý định của người dùng. Guardrail là lớp quy tắc
> kiểm tra đầu vào/đầu ra. Không phải mọi nhánh trong sơ đồ đều là một model AI.

#### 2.2 Messenger và webhook

1. Meta gọi <code>GET /webhook</code> một lần để xác minh callback bằng verify token.
2. Với event thật, Meta gọi <code>POST /webhook</code>; API giới hạn kích thước body và xác minh chữ ký HMAC.
3. Parser loại event không cần xử lý, nhận user message/postback, và nhận echo để đối soát outbound.
4. Repository ghi message cùng <code>next_run_at</code> trong một transaction rồi mới trả HTTP 200.
5. Worker xử lý bất đồng bộ. Ngay trước khi gửi, sender đọc lại handoff, cửa sổ nhắn tin, tuổi message và rate limit.
6. Send API nhận metadata idempotency; message echo quay lại giúp xác nhận trường hợp delivery chưa chắc chắn.

**Vì sao phức tạp như vậy?** Webhook và Send API là hai hệ thống độc lập. Network timeout không cho biết request
đã tới Meta hay chưa, nên retry mù có thể gửi hai lần.

#### 2.3 Widget website

1. Browser xin <code>session_id</code> ngẫu nhiên và token HMAC từ <code>POST /web/session</code>.
2. Widget lưu session, cursor và tối đa 50 message hiển thị trong <code>localStorage</code>.
3. Khi gửi, server xác minh token, origin, rate limit và độ dài; ảnh còn được kiểm MIME/kích thước.
4. API trả <code>202 Accepted</code> cùng vị trí queue; widget poll bằng cursor <code>after</code>.
5. Worker đánh outbound web là <code>sent</code> trong DB mà không gọi một API giao tin bên ngoài.
6. Reload trang vẫn đọc tiếp được message mới vì cursor và session còn ở browser.

#### 2.4 RAG tài liệu và web search

- Ingest PDF/DOCX là luồng quản trị, không xảy ra ở mỗi câu hỏi. File được parse, OCR trang scan nếu cần, chia chunk,
  tạo embedding và lưu cùng source/page/visibility.
- Khi hỏi, vector search tìm đoạn gần nghĩa; keyword rank bổ sung tín hiệu cho tên và thuật ngữ chính xác.
- Kênh công khai chỉ truy vấn document <code>public</code>. Trợ lý admin có thể yêu cầu cả <code>internal</code>.
- Web search chỉ bật theo policy khi cần dữ liệu mới hoặc nguồn local chưa đủ.
- Context được đánh số. Model chỉ sinh draft; code sau model kiểm citation và loại link không thuộc tập nguồn.

> **Chú thích:** embedding là dãy số biểu diễn ý nghĩa gần đúng của văn bản. Chunk là một đoạn tài liệu nhỏ.
> Citation là chỉ dẫn tới nguồn. RAG là lấy dữ liệu lúc trả lời, không phải huấn luyện lại model.

#### 2.5 Ảnh và computer vision

- Ảnh Messenger đi qua lớp fetch có giới hạn; ảnh widget được browser resize trước và server kiểm lại.
- EasyOCR đọc chữ; YOLO tìm vật thể/hộp bao; Qwen3-VL tùy chọn mô tả quan hệ, màu sắc và số lượng.
- Kết quả được chuyển thành text context có giới hạn. URL CDN tạm thời được thay bằng phân tích đã che PII trong
  lịch sử; ứng dụng không cố lưu ảnh gốc làm bộ dữ liệu.
- Nếu không nhận diện đủ, graph hỏi người dùng gửi ảnh rõ hơn thay vì buộc LLM đoán.

#### 2.6 Toán và SVG

- <code>/web/math/solve</code> dành cho bài thuộc miền solver và trả kết quả đồng bộ.
- <code>/web/math/route</code> phân biệt đề Toán với câu hỏi chat; câu chat đi qua queue.
- Parser chỉ cho phép toán tử, tên và hàm đã định nghĩa. Solver dùng số chính xác/SymPy và thế ngược nghiệm.
- Validator kiểm schema và số hữu hạn trước khi đặt <code>verified</code>.
- Browser dựng SVG bằng DOM API từ <code>visual.type</code> và tham số số học; model không gửi raw SVG để render.

#### 2.7 Ngữ văn, Tiếng Anh và TTS

Các gia sư Văn/Anh là intent, prompt, validation và dataset chuyên môn chạy trên model nền dùng chung; chúng không
phải hai model server riêng. Router chỉ bật mode chuyên môn khi câu hỏi có dấu hiệu đủ rõ để tránh biến mọi câu
“phân tích” thành bài Văn. TTS là text-to-speech, tức chuyển chữ thành tiếng nói; nó đọc nội dung đã tạo và không
chứng minh nội dung đúng. Repo hiện dùng edge-tts/Web Speech, không train giọng riêng.

#### 2.8 Handoff, admin và vòng phản hồi

- Người dùng có thể yêu cầu người thật; admin có thể bật/tắt handoff qua API/CLI.
- Rating tốt/xấu và correction tạo feedback. Mẫu training là đối tượng riêng, luôn qua trạng thái review.
- PII được che trước; quyền sử dụng phải được xác nhận khi export.
- Export ghi danh sách candidate, version và SHA-256. Export không tự train, không tự promote.
- Audit log ghi hành động quản trị quan trọng để có thể truy lại ai làm gì.

### 3. Kiến trúc tổng thể từ người dùng đến model

```mermaid
flowchart LR
    subgraph Clients["Kênh người dùng"]
        META["Facebook Messenger"]
        WEB["Widget TypeScript"]
        STUDY["Trang Toán, Văn, Anh"]
        ADMIN["CLI / Admin API"]
    end

    subgraph API["FastAPI"]
        WH["Webhook + HMAC"]
        WA["Web session + rate limit"]
        MA["Math / TTS / static UI"]
        AA["Admin auth"]
    end

    subgraph DATA["PostgreSQL 17 + pgvector"]
        MSG["Conversation / message / turn"]
        QUEUE["Schedule + lease + outbox"]
        CP["LangGraph checkpoints"]
        KB["Documents + chunks + HNSW"]
    end

    subgraph WORK["Worker"]
        CLAIM["Claim conversation"]
        GRAPH["LangGraph"]
        GUARD["Output checks"]
        SEND["Delivery gate + sender"]
    end

    subgraph AI["Dịch vụ AI"]
        LLM["Qwen3-4B + VeRA tùy artifact"]
        FALLBACK["Ollama Q4 dự phòng"]
        EMB["Vietnamese embedding 1024d"]
        VISION["EasyOCR + YOLO + Qwen3-VL tùy chọn"]
        SEARCH["YAML / web search"]
    end

    META --> WH
    WEB --> WA
    STUDY --> MA
    ADMIN --> AA
    WH --> MSG
    WA --> MSG
    AA --> KB
    MSG --> QUEUE
    QUEUE --> CLAIM
    CLAIM --> GRAPH
    GRAPH <--> CP
    GRAPH --> KB
    GRAPH --> SEARCH
    GRAPH --> VISION
    GRAPH --> LLM
    LLM -. timeout hoặc unavailable .-> FALLBACK
    KB <--> EMB
    GRAPH --> GUARD --> SEND
    SEND --> META
    SEND --> WEB
```

Các ranh giới quan trọng:

- Trạng thái nghiệp vụ cần bền vững của API/worker nằm trong PostgreSQL; bộ đếm rate limit cục bộ chỉ là trạng thái tạm của process.
- Model server/GPU tách khỏi image API/worker. Nhờ đó deploy web không cần đóng gói Torch, CUDA và hàng GB weights.
- LangChain cung cấp message/provider abstraction; LangGraph điều phối state machine và checkpoint. Chúng không
  phải model và không phải hai lựa chọn thay thế nhau.
- SymPy, parser, validator và SVG renderer là pipeline xác định; chúng không gọi image generator.

### 4. Luồng request đầy đủ

#### 4.1 Messenger: nhận, xếp hàng, suy luận và gửi

```mermaid
sequenceDiagram
    autonumber
    actor U as Người dùng
    participant M as Meta
    participant A as FastAPI webhook
    participant D as PostgreSQL
    participant W as Worker
    participant G as LangGraph
    participant L as LLM/RAG/Vision

    U->>M: Gửi chữ hoặc ảnh
    M->>A: POST /webhook + X-Hub-Signature-256
    A->>A: Giới hạn body, kiểm chữ ký, parse event
    A->>D: BEGIN
    A->>D: UPSERT conversation
    A->>D: INSERT message, bỏ qua mid trùng
    A->>D: UPDATE next_run_at theo debounce
    A->>D: COMMIT
    A-->>M: 200 nhanh

    loop Poll queue
        W->>D: Claim bằng SKIP LOCKED + lease
    end
    W->>D: Tạo/resume turn, consume message pending
    W->>G: ainvoke với thread_id của turn
    G->>D: Đọc lịch sử, summary, handoff, checkpoint
    G->>L: Truy xuất nguồn / phân tích ảnh / gọi model khi cần
    L-->>G: Draft + metadata
    G->>G: Kiểm nguồn, link, claim, style, chia chunk
    G->>D: Ghi decision + outbox, key turn_id:chunk_index
    W->>D: Kiểm lại handoff, thời hạn, rate limit và lease
    W->>M: Send API kèm idempotency metadata
    M-->>W: message_id hoặc lỗi phân loại
    W->>D: sent / uncertain / failed, hoàn tất turn
    M-->>U: Hiển thị câu trả lời
```

Điểm thiết kế cần giải thích:

1. Webhook chỉ ACK sau khi transaction chứa cả tin nhắn và lịch chạy đã commit.
2. Meta có thể giao lại event; unique index trên <code>mid</code> biến lần giao sau thành no-op.
3. Debounce gom nhiều tin người dùng gửi liên tiếp thành một turn nhưng có <code>max_wait</code> để không chờ vô hạn.
4. Lease được gia hạn trong lúc graph chạy. Worker mất lease không được tiếp tục gửi.
5. Outbox được persist trước side effect. Trạng thái <code>sending</code>/<code>uncertain</code> ngăn retry mù khi
   không biết Meta đã nhận hay chưa; echo webhook có thể xác nhận lại.

#### 4.2 Widget website

```mermaid
sequenceDiagram
    autonumber
    participant B as Browser
    participant A as FastAPI
    participant D as PostgreSQL
    participant W as Worker

    B->>A: POST /web/session
    A-->>B: session_id + HMAC token
    B->>B: Lưu session và tối đa 50 tin trong localStorage
    B->>A: POST /web/messages hoặc /web/images
    A->>A: Verify token, origin/rate limit, validate kích thước
    A->>D: Ingest vào cùng queue
    A-->>B: 202 + trạng thái hàng đợi
    W->>D: Xử lý bằng cùng graph với Messenger
    loop tối đa 90 giây, mỗi 1.5 giây
        B->>A: GET /web/messages?after=last_id
        A->>D: Đọc outbound mới và queue position
        A-->>B: messages + pending + queue
    end
```

Widget dùng Shadow DOM để CSS của trang chủ không làm hỏng UI. Polling được chọn vì đơn giản, phục hồi dễ qua
<code>after=last_id</code> và không cần hạ tầng giữ kết nối. Nếu lượng client lớn, đề xuất đổi sang SSE cho luồng
một chiều server → browser; WebSocket chỉ cần khi có tương tác hai chiều thời gian thực thực sự.

#### 4.3 State machine của LangGraph

```mermaid
flowchart TD
    START --> LOAD["load_state"]
    LOAD --> HAND["check_handoff"]
    HAND -->|handoff hoặc template| RESULT["prepare_result"]
    HAND -->|tiếp tục| HISTORY["prepare_history"]
    HISTORY --> CHOOSE["choose_response"]
    CHOOSE -->|template / code / stop| RESULT
    CHOOSE -->|cần LLM| MODEL["call_model"]
    MODEL --> CHECK["check_output"]
    CHECK --> RESULT
    RESULT --> END
```

- <code>load_state</code>: lấy inbound, history, summary, trạng thái handoff.
- <code>check_handoff</code>: dừng bot hoặc trả acknowledgement khi người dùng muốn gặp người thật.
- <code>prepare_history</code>: giới hạn token; tóm tắt phần cũ và che PII nếu vượt ngưỡng.
- <code>choose_response</code>: chọn template, calculator, Toán/Văn/Anh, ảnh, RAG hoặc LLM.
- <code>call_model</code>: gọi provider với timeout/retry có deadline; fallback chỉ cho timeout/unavailable.
- <code>check_output</code>: kiểm citation/link, claim không có bằng chứng, định dạng và chế độ grounding.
- <code>prepare_result</code>: disclosure, chia tin, trả action/outcome thuần dữ liệu.

Graph tránh gọi Send API trong node. Side effect được thực hiện sau khi graph hoàn tất và decision đã lưu, nhờ đó
resume checkpoint không tự gửi lại tin.

### 5. Thiết kế frontend

| Phần | Công nghệ và trách nhiệm | Quyết định đáng nói |
|---|---|---|
| Widget | TypeScript → bundle JavaScript, Shadow DOM, Fetch API | nhúng được vào website bất kỳ, không cần framework runtime |
| Math UI | HTML/CSS/JS, SVG DOM API | renderer nhận payload số đã kiểm tra, không chèn SVG/HTML tùy ý từ model |
| Study pages | route tĩnh từ FastAPI | cùng origin với API nên cấu hình triển khai đơn giản |
| State client | <code>localStorage</code> cho session, 50 tin gần nhất, <code>lastId</code> | reload vẫn tiếp tục poll; server mới là nguồn dữ liệu bền vững |
| Accessibility | dialog label, live log, keyboard Enter/Shift+Enter | widget dùng được với bàn phím và screen reader cơ bản |

Ảnh web được decode bằng browser, resize cạnh dài tối đa 1600 px, chuyển JPEG rồi mới gửi base64. Server vẫn kiểm
MIME, kích thước và giới hạn request vì kiểm tra client không phải ranh giới bảo mật.

Luồng Toán:

```mermaid
flowchart LR
    INPUT["Nhập chữ / chọn đề / gửi ảnh"] --> ROUTE["POST /web/math/route"]
    ROUTE -->|dạng đã hỗ trợ| SOLVER["Parser an toàn + solver/SymPy"]
    ROUTE -->|câu hỏi thường| CHAT["Queue chatbot"]
    SOLVER --> VERIFY["Thế ngược / validation"]
    VERIFY --> JSON["answer + steps + visual payload"]
    JSON --> SVG["math.js + math-scenes.js dựng SVG"]
    SVG --> UI["Phát từng bước / tải SVG"]
```

### 6. API backend và nguyên tắc HTTP

| Nhóm endpoint | Mục đích | Kiểm soát |
|---|---|---|
| <code>GET/POST /webhook</code> | Meta verify và nhận event | verify token, HMAC SHA-256, body limit, dedupe |
| <code>/web/session</code>, <code>/web/messages</code>, <code>/web/images</code> | phiên và chat web | HMAC token, rate limit IP, validation |
| <code>/web/math/*</code> | route, solve, đọc ảnh đề | parser an toàn, giới hạn input, verification |
| <code>/web/tts/*</code> | danh sách voice và tổng hợp speech | session ký, giới hạn text |
| <code>/admin/*</code> | feedback, handoff, tài liệu, internal ask | <code>X-Admin-Key</code>; tắt nếu key rỗng |
| <code>/health</code> | liveness của process | không phụ thuộc DB/model |
| <code>/ready</code> | DB, migration và cấu hình bắt buộc | không được coi là test inference |

POST chat trả <code>202 Accepted</code> vì công việc đã nhận nhưng xử lý bất đồng bộ. <code>GET /web/messages</code>
dùng cursor <code>after</code> để client không tải lại toàn bộ lịch sử.

### 7. Database: lưu gì và vì sao

```mermaid
erDiagram
    CONVERSATIONS ||--o{ MESSAGES : contains
    CONVERSATIONS ||--o{ TURNS : processes
    TURNS ||--o{ MESSAGES : groups
    TURNS ||--o{ FEEDBACK : receives
    TURNS o|--o{ TRAINING_CANDIDATES : produces
    DATASET_EXPORTS }o--o{ TRAINING_CANDIDATES : stores_candidate_ids
    KB_DOCUMENTS ||--o{ KB_CHUNKS : splits

    CONVERSATIONS {
        uuid id PK
        string page_id
        string psid
        string user_ref
        bool handoff_active
        text summary
        bigint summary_upto_seq
        timestamptz next_run_at
        string lease_owner
        timestamptz lease_expires_at
    }
    MESSAGES {
        bigint id PK
        uuid conversation_id FK
        uuid turn_id FK
        string role
        string status
        string mid UK
        string idempotency_key UK
        jsonb payload
        text text
    }
    TURNS {
        uuid id PK
        uuid conversation_id FK
        string status
        string model_name
        string adapter_version
        int model_latency_ms
        int total_latency_ms
        jsonb check_flags
        string trace_id
    }
    FEEDBACK {
        bigint id PK
        uuid turn_id FK
        string rating
        text corrected_reply
    }
    TRAINING_CANDIDATES {
        bigint id PK
        uuid turn_id FK
        string status
        jsonb sample
        bool pii_redacted
        bool usage_rights_confirmed
    }
    DATASET_EXPORTS {
        bigint id PK
        string version UK
        string sha256
        jsonb candidate_ids
    }
    KB_DOCUMENTS {
        uuid id PK
        string visibility
        string sha256
        string embedding_model
    }
    KB_CHUNKS {
        bigint id PK
        uuid document_id FK
        vector embedding
        text content
        int page_from
        int page_to
    }
```

Các bảng phụ:

- <code>worker_heartbeats</code>: thời điểm sống và thông tin từng worker, dùng cho vận hành/healthcheck.
- <code>audit_log</code>: hành động quản trị, handoff notification và xóa dữ liệu.
- Các bảng checkpoint do LangGraph Postgres saver quản lý: lưu state/step để resume turn.
- Quan hệ dataset/candidate trong hình là quan hệ logic qua mảng <code>candidate_ids</code>; schema hiện không có join table hay foreign key cho mảng này.

#### Transaction và consistency

- Ingest: upsert conversation, insert message và schedule nằm trong cùng transaction.
- Claim: update lease dựa trên một subquery <code>FOR UPDATE SKIP LOCKED</code>.
- Persist decision: outbox, summary, handoff và metadata turn được ghi trước khi delivery.
- Delivery: <code>pending → sending</code> là update nguyên tử và yêu cầu lease còn hiệu lực.
- Mục tiêu là xử lý công việc ít nhất một lần, còn side effect gửi tin tiến gần exactly-once bằng dedupe,
  idempotency và trạng thái <code>uncertain</code>. Không nên tuyên bố exactly-once tuyệt đối qua API bên ngoài.

#### Index và truy vấn

- Unique <code>(page_id, psid)</code> cho một hội thoại theo Page/người dùng.
- Partial unique index cho <code>messages.mid</code> và <code>idempotency_key</code> khi khác null.
- Index <code>conversations.next_run_at</code> chỉ trên hàng khác null để quét queue nhỏ hơn.
- Index lịch sử theo <code>(conversation_id, id)</code> và trạng thái theo conversation/role/status.
- HNSW với cosine cho vector; GIN full-text cho nội dung chuẩn hóa; index document FK để xóa/đọc chunk.

PostgreSQL được chọn vì dự án cần transaction giữa message và queue, dữ liệu quan hệ, JSONB, full-text, vector và
checkpoint. Redis/Kafka có thể tăng throughput ở quy mô lớn nhưng làm tăng số hệ thống cần vận hành và bài toán
đồng bộ với nguồn dữ liệu chính.

### 8. RAG: ingest và query

```mermaid
flowchart TD
    FILE["PDF / DOCX"] --> PARSE["Parse text; OCR trang scan khi cần"]
    PARSE --> CLEAN["Chuẩn hóa + kiểm PII cho public"]
    CLEAN --> CHUNK["Chia đoạn, giữ page/source"]
    CHUNK --> EMBED["Vietnamese embedding 1024d"]
    EMBED --> STORE["kb_documents + kb_chunks"]
    STORE --> HNSW["HNSW cosine"]
    STORE --> FTS["Full-text keyword"]

    Q["Câu hỏi"] --> QE["Embedding query"]
    Q --> QK["Keyword query"]
    QE --> HNSW
    QK --> FTS
    HNSW --> FILTER["Vector candidates qua similarity + visibility"]
    FTS --> KWRANK["Keyword rank"]
    FILTER --> RRF["RRF: cộng keyword rank nếu cùng candidate"]
    KWRANK --> RRF
    RRF --> PROMPT["Context có title/source/page"]
    PROMPT --> ANSWER["LLM"]
    ANSWER --> CHECK["Citation/output check"]
```

Kho YAML nhỏ dùng keyword và BM25; tài liệu dài lấy ứng viên bằng embedding rồi dùng keyword rank để cộng điểm
RRF cho những ứng viên trùng khớp. Đây chưa phải phép hợp đầy đủ hai tập ứng viên. <code>public</code>/
<code>internal</code> được lọc ở truy vấn, không đợi đến prompt. Hệ thống lưu nguồn và trang cùng chunk để câu trả
lời có thể dẫn lại. RAG cập nhật sự kiện bằng dữ liệu, còn fine-tuning điều chỉnh hành vi/định dạng; hai kỹ thuật
giải quyết hai vấn đề.

### 9. Model và thành phần AI

| Thành phần | Vai trò | Chạy ở đâu | Train bởi dự án? |
|---|---|---|---|
| Qwen3-4B-Instruct-2507 | sinh câu trả lời chính | model server GPU, OpenAI-compatible API | có pipeline SFT LoRA/VeRA; weight private không nằm trong Git |
| VeRA/LoRA adapter | điều chỉnh phong cách, grounding và format | gắn vào Qwen local | có script/config; chỉ adapter đã qua gate mới nên promote |
| Ollama Q4 | fallback khi model chính timeout/unavailable | host hoặc endpoint riêng | không |
| AITeamVN/Vietnamese_Embedding | vector 1024 chiều cho tài liệu | embedding endpoint/model server | không |
| EasyOCR | đọc chữ Việt/Anh từ ảnh | vision service | không |
| YOLO COCO/custom | phát hiện vật thể và bounding box | vision service | có pipeline train custom; weight không nằm trong Git |
| Qwen3-VL | mô tả cảnh tùy chọn | endpoint OpenAI-compatible | không |
| SymPy + solver | tính/kiểm chứng Toán | trong API | không phải ML model |
| edge-tts/Web Speech | audio bài học | dịch vụ web/browser | không phải voice model được train trong repo |

LoRA học hai ma trận hạng thấp tạo phần bù cho trọng số gốc. VeRA cố định các projection ngẫu nhiên và học vector
scale, nên số tham số train có thể nhỏ hơn. Fine-tuning không cập nhật kiến thức mới đáng tin cậy và không thay RAG.

### 10. Training chuyên sâu: dữ liệu → adapter → đánh giá → triển khai

> **Ghi chú quan trọng:** train chạy hết step hoặc loss giảm chỉ chứng minh optimizer đã cập nhật trọng số.
> Nó chưa chứng minh model tốt hơn, không chứng minh an toàn, và không tự đưa adapter vào runtime. Một adapter chỉ
> nên chạy khi có artifact đầy đủ, nạp lại thành công, vượt baseline trên tập tách biệt, được đăng ký, promote có
> lý do và reload model server thành công.

#### 10.1 Toàn bộ vòng đời model

```mermaid
flowchart LR
    RAW["Nguồn mẫu / feedback"] --> REVIEW["Che PII + review + quyền sử dụng"]
    REVIEW --> DATA["Dataset có train/val và ID duy nhất"]
    DATA --> HASH["Manifest + SHA-256 + seed"]
    HASH --> CONFIG["Config khóa base revision và hyperparameters"]
    CONFIG --> SMOKE["Smoke train 2 bước + reload"]
    SMOKE --> TRAIN["Train LoRA/VeRA"]
    TRAIN --> ART["Adapter + tokenizer + training_meta"]
    ART --> RELOAD["Nạp lại trên base sạch"]
    RELOAD --> EVAL["Eval holdout: base vs candidate"]
    EVAL --> GATE{"Gate đạt?"}
    GATE -->|Không| REJECT["Giữ candidate / sửa dữ liệu"]
    GATE -->|Có| REG["Register + attach report"]
    REG --> PROMOTE["Promote có actor + reason"]
    PROMOTE --> SERVE["Reload model server"]
    SERVE --> MONITOR["Theo dõi lỗi, latency, feedback"]
    MONITOR -->|Regression| ROLLBACK["Rollback adapter trước"]
```

Các trạng thái phải phân biệt:

| Trạng thái | Có ý nghĩa gì | Chưa được phép kết luận |
|---|---|---|
| Config tồn tại | có kế hoạch train và hyperparameter | đã chạy train |
| Log có step/loss | optimizer đã chạy ở lần đó | artifact hiện còn và nạp được |
| Adapter directory tồn tại | có file output | chất lượng tốt hơn base |
| Reload finite | PEFT adapter nạp lại và tính loss hữu hạn | câu trả lời đúng hơn |
| Eval report | đã chạy trên một suite cụ thể | tốt ở mọi miền |
| <code>gate.passed=true</code> | đạt quy tắc so với baseline của suite | production không có regression khác |
| Registry <code>active</code> | runtime sẽ chọn adapter sau reload | model server đã reload thành công |
| Runtime smoke đạt | endpoint sinh được output | chất lượng dài hạn đạt SLO |

#### 10.2 Thuật ngữ training dành cho người mới

| Thuật ngữ | Giải thích dễ hiểu | Liên hệ trong repo |
|---|---|---|
| Base model | model nền trước khi tùy biến | Qwen3-4B-Instruct-2507 khóa theo revision |
| Adapter | phần trọng số nhỏ gắn lên base | thư mục trong <code>artifacts/adapters/</code> |
| PEFT | chỉ train ít tham số để giảm VRAM/chi phí | LoRA hoặc VeRA |
| Epoch | một lượt đi qua toàn bộ train set | config đặt số epoch tối đa |
| Step | một lần optimizer cập nhật trọng số | log và <code>training_meta.json</code> ghi số step |
| Micro-batch | số mẫu thật sự đưa qua GPU một lượt | có thể giảm khi OOM |
| Gradient accumulation | cộng gradient nhiều micro-batch rồi mới update | batch hiệu dụng = micro-batch × grad_accum |
| Learning rate | độ lớn mỗi bước cập nhật | LoRA và VeRA dùng mức khác nhau |
| Loss | sai số tối ưu hóa trên token mục tiêu | chỉ token assistant được tính |
| Validation | đo trong quá trình train trên dữ liệu không update gradient | dùng early stopping/chọn checkpoint |
| Holdout eval | bộ đánh giá tách khỏi train/validation | dùng so candidate với base |
| Overfitting | học thuộc train nhưng kém trên dữ liệu mới | val/eval xấu dù train loss giảm |
| Checkpoint | trạng thái có thể tiếp tục hoặc khôi phục | adapter + optimizer/scheduler/RNG trong <code>last_checkpoint</code> |
| Seed | số khởi tạo để tăng khả năng tái lập | lưu trong config và manifest |
| Baseline | mốc so sánh trước thay đổi | base model hoặc adapter active hiện tại |
| Gate | luật tự động quyết định candidate có đủ điều kiện | report yêu cầu tốt hơn và không giảm chỉ số an toàn |

#### 10.3 Dữ liệu: phần quyết định chất lượng nhiều hơn số epoch

Mỗi mẫu SFT cần ID duy nhất, split rõ ràng và message đúng vai trò. Pipeline render mẫu bằng system prompt/profile/
khối nguồn gần runtime thật. <code>build_splits</code> từ chối ID trùng giữa các file và lưu SHA-256 của từng
dataset, checksum kết hợp, checksum sau render, số mẫu và category vào manifest.

Checklist trước khi train:

- [ ] Có quyền dùng và tạo bản phái sinh từ dữ liệu; ghi rõ license/provenance.
- [ ] Đã loại secret, access token, password, số thẻ và PII không cần thiết.
- [ ] Không để cùng một câu hoặc paraphrase quá gần xuất hiện ở train và holdout eval.
- [ ] Split được gán trước; không chọn lại validation sau khi nhìn kết quả.
- [ ] Câu trả lời mục tiêu đúng nguồn, đúng vai trò và không chứa citation giả.
- [ ] Các category đủ cân bằng; dữ liệu mới không làm mất hành vi cũ.
- [ ] Có mẫu negative/edge case: thiếu nguồn, ảnh không rõ, yêu cầu ngoài phạm vi, prompt injection.
- [ ] Dataset và config được review trong Git; dữ liệu private được lưu ngoài repository public.
- [ ] Base model ID và revision được khóa; seed và library version được lưu.

> **Không train dữ kiện thay đổi theo ngày** như giá, lịch, người giữ chức vụ hoặc tin mới vào adapter. Dữ kiện đó
> thuộc RAG/web search. Adapter phù hợp hơn cho giọng điệu, cấu trúc trả lời, quy tắc từ chối và cách dùng nguồn.

#### 10.4 Script SFT thực sự làm gì?

1. Đọc một hoặc nhiều YAML dataset, render bằng profile và knowledge hiện tại.
2. Tải tokenizer/base model đúng revision, đặt random seed và chạy ở <code>bfloat16</code> trên CUDA.
3. Token hóa toàn hội thoại nhưng đặt label <code>-100</code> cho system/user; loss chỉ tính token assistant.
4. Bỏ toàn bộ mẫu dài hơn <code>max_seq_len</code> thay vì cắt mất câu trả lời mục tiêu; danh sách bị bỏ được ghi meta.
5. Gắn LoRA hoặc VeRA vào các projection đã cấu hình; base weights không bị update.
6. Bật gradient checkpointing, gradient clipping, scheduler, accumulation và early stopping theo validation loss.
7. Lưu best adapter và <code>last_checkpoint</code>; resume chỉ chấp nhận config giống checkpoint và khôi phục cả
   optimizer, scheduler, vị trí, history và RNG state.
8. Lưu tokenizer, adapter và <code>training_meta.json</code>: dataset manifest, tham số train, loss, số tham số học,
   peak VRAM, thời gian và phiên bản thư viện.
9. Giải phóng model, tải lại base sạch, gắn adapter đã lưu và kiểm loss hữu hạn trên validation sample.

Smoke test pipeline trước lần train dài:

```bash
./scripts/run_local.sh stop
PYTORCH_CUDA_ALLOC_CONF=expandable_segments:True \
  uv run --no-sync python -m training.scripts.train_sft \
  --config training/configs/vera-edu-ent-v2-rich.yaml \
  --smoke
```

Train đầy đủ:

```bash
PYTORCH_CUDA_ALLOC_CONF=expandable_segments:True \
  uv run --no-sync python -m training.scripts.train_sft \
  --config training/configs/vera-edu-ent-v2-rich.yaml
```

Tiếp tục đúng checkpoint sau khi gián đoạn:

```bash
uv run --no-sync python -m training.scripts.train_sft \
  --config training/configs/vera-edu-ent-v2-rich.yaml \
  --resume-from artifacts/adapters/<adapter-id>/last_checkpoint
```

Runtime Docker không cài extra <code>ml</code>/<code>data</code>. Training phải chạy trên host/GPU đã cài
<code>uv sync --frozen --extra ml --extra data</code>, hoặc cần một training image riêng nếu tự động hóa về sau.

#### 10.5 Đọc đường cong loss đúng cách

- Train loss giảm, validation loss cùng giảm: tín hiệu học có ích, vẫn cần holdout eval.
- Train loss giảm, validation loss tăng: dấu hiệu overfitting; dừng sớm, giảm step/LR hoặc sửa dữ liệu.
- Loss không giảm: kiểm masking, learning rate, dữ liệu mục tiêu, target modules và gradient.
- Loss thành NaN/Inf: dừng ngay; kiểm precision, LR, sample bất thường và gradient norm.
- Validation quá nhỏ hoặc quá giống train: con số đẹp nhưng độ tin cậy thấp.
- Loss giữa hai model/tokenizer/dataset khác nhau không nên so trực tiếp như cùng một thước đo chất lượng sản phẩm.

#### 10.6 Evaluation gate và promote

Suite hiện chấm từng scenario qua graph thật với seed ổn định. Report theo category, tín hiệu bịa, citation rate,
pass rate, độ dài và latency. Gate mặc định chỉ PASS khi candidate đạt nhiều hơn baseline ít nhất 2 scenario,
không tăng hallucination signal và không giảm sourced citation rate.

```bash
uv run --no-sync python -m evaluation.scripts.compare \
  --adapter artifacts/adapters/<adapter-id> \
  --scenarios evaluation/datasets/edu_ent_eval_v2_rich.yaml

uv run --no-sync botctl model register artifacts/adapters/<adapter-id>
uv run --no-sync botctl model attach-eval <adapter-id> evaluation/results/<run>/report-<adapter-id>.json
uv run --no-sync botctl model promote <adapter-id> --reason "vượt gate và đã review mẫu lỗi"
```

Sau promote phải reload model server, gọi health, sinh thử nhiều prompt đại diện và xác nhận fingerprint/adapter
trong metadata. Nếu regression, dùng <code>botctl model rollback --reason "..."</code>, reload lại rồi kiểm chứng.
Tùy chọn <code>--force</code> bỏ qua gate chỉ dành cho tình huống có lý do và người chịu trách nhiệm rõ ràng.

#### 10.7 Artifact tối thiểu phải sao lưu

| File/thư mục | Tác dụng |
|---|---|
| <code>adapter_model.safetensors</code> | trọng số PEFT thực tế |
| <code>adapter_config.json</code> | cách gắn adapter vào base |
| tokenizer files | tái lập tokenize nếu output có lưu |
| <code>training_meta.json</code> | lineage, dataset checksum, config, loss, VRAM, version |
| eval report + outputs | bằng chứng gate và ca lỗi |
| registry history | active/previous, actor, reason, rollback |
| dataset/config đúng checksum | tái lập lần train; giữ private nếu chứa dữ liệu hạn chế |

Log hoặc ảnh chụp loss một mình không đủ để khôi phục model. Adapter không có đúng base revision cũng không phải
artifact triển khai hoàn chỉnh.

#### 10.8 GPU/OOM và tối ưu training

Xử lý theo thứ tự:

1. Dừng model server và tiến trình GPU khác; kiểm tra <code>nvidia-smi</code>.
2. Chạy smoke trước; theo dõi peak VRAM được ghi trong metadata.
3. Giảm <code>micro_batch_size</code>, tăng <code>grad_accum</code> để giữ batch hiệu dụng.
4. Giảm <code>max_seq_len</code> sau khi xem phân bố độ dài; không cắt mù câu trả lời.
5. Dùng gradient checkpointing/chunked loss đã có cho sequence dài.
6. Chỉ cân nhắc quantization/QLoRA sau khi thêm code và eval riêng; config hiện tại là bf16 LoRA/VeRA, không nên
   gọi nhầm là QLoRA.
7. Không tăng epoch chỉ vì còn thời gian GPU; quyết định bằng validation/holdout và category regression.

#### 10.9 Training vision khác training LLM

YOLO học bounding box/class từ ảnh có nhãn; Qwen SFT học token trả lời. Metric YOLO là precision/recall/mAP trên
test split, không phải language loss. Pipeline vision chuẩn bị/oversample dữ liệu, train từ COCO weights, chọn
<code>best.pt</code>, chạy test và lưu <code>meta.json</code>. Cần kiểm license của dataset và Ultralytics; code
ghi chú AGPL-3.0 và yêu cầu xem xét Enterprise license cho dịch vụ thương mại. Không dùng ảnh người dùng làm
training data nếu chưa có consent, retention policy và quyền sử dụng rõ ràng.

### 11. Docker: từ source thành container

```mermaid
flowchart TD
    SRC["Source + pyproject + uv.lock"] --> B["builder: python:3.12-slim"]
    UV["uv 0.12.18 image"] --> B
    B --> CACHE["Cài dependency trước để tận dụng layer cache"]
    CACHE --> APP["Copy source và migration/config"]
    APP --> SYNC["uv sync --frozen --no-dev"]
    SYNC --> TEST["test target: thêm dev deps + tests"]
    SYNC --> RUN["runtime: chỉ .venv + source cần chạy"]
    RUN --> USER["USER 10001, healthcheck, OCI labels"]
    USER --> IMAGE["GHCR linux/amd64 image"]
```

Multi-stage build giữ <code>uv</code> và build tools ở builder. Runtime chạy user không phải root, nhận secret bằng
environment lúc chạy, có liveness healthcheck và không chứa <code>.env</code>, model weights hoặc CUDA. Việc copy
lockfile trước source giúp thay code ứng dụng không bắt buộc cài lại toàn bộ dependency.

#### Compose runtime

```mermaid
flowchart LR
    PG["postgres + pgvector volume"] -->|healthy| MIG["migrate one-shot"]
    MIG -->|completed successfully| API["api :8000"]
    MIG -->|completed successfully| WORKER["worker"]
    API --> MODEL["host.docker.internal:8100"]
    WORKER --> MODEL
    API --> PG
    WORKER --> PG
```

- PostgreSQL bind vào loopback host; API cũng bind loopback mặc định.
- Named volume giữ dữ liệu khi recreate container. <code>down -v</code> sẽ xóa volume.
- Migration là job một lần; API/worker chỉ bắt đầu khi migration thành công.
- Log driver có rotation; <code>init: true</code> xử lý signal/zombie; grace period cho shutdown.
- Worker healthcheck đọc heartbeat mới của đúng hostname container.

### 12. CI/CD và cách một thay đổi đi tới bản phát hành

```mermaid
flowchart LR
    DEV["Branch + commit"] --> PR["Pull request"]
    PR --> PY["Python 3.12: lock, Ruff, compile, 490 tests + pgvector"]
    PR --> JS["Node 24: npm ci, 3 tests, build bundle"]
    PY --> CT["Compose config + build runtime image"]
    JS --> CT
    CT --> SMOKE["Standalone + full-stack smoke"]
    SMOKE --> REVIEW["Review và merge main"]
    REVIEW --> TAG["Tag vX.Y.Z hoặc manual publish"]
    TAG --> GHCR["Build linux/amd64 + semver/SHA tags"]
    GHCR --> ATT["GitHub provenance attestation"]
    ATT -. thao tác deploy riêng .-> DEPLOY["Compose pull + migrate + up --wait"]
```

CI chạy khi push <code>main</code>, pull request hoặc manual. CD chỉ chạy với tag semver hoặc manual để tránh mỗi
commit tự phát hành production. Workflow dùng quyền tối thiểu: CI chỉ đọc source; publish được
<code>packages: write</code>, <code>attestations: write</code> và OIDC. GHCR dùng <code>GITHUB_TOKEN</code>, không
cần lưu registry password riêng. Workflow hiện dừng ở bước publish image; lệnh deploy Compose là thao tác riêng,
chưa có workflow tự SSH hoặc tự thay production.

Quy trình rollback:

1. Không deploy chỉ bằng tag thay đổi liên tục nếu cần rollback chắc chắn; ghi lại tag SHA hoặc digest.
2. Đặt <code>FANPAGE_CHATBOT_IMAGE</code> về tag/digest cũ rồi chạy <code>docker compose pull</code> và
   <code>up -d --no-build --wait</code>.
3. Migration phải backward compatible trong giai đoạn rolling; thay đổi phá vỡ schema cần kế hoạch expand/migrate/
   contract và backup đã kiểm thử restore.

### 13. Reliability, security và observability

| Rủi ro | Phòng vệ hiện tại | Còn cần làm khi lên production lớn |
|---|---|---|
| Webhook giả | HMAC app secret, verify token | WAF/rate limit dùng shared store |
| Event trùng | unique <code>mid</code> | theo dõi duplicate rate |
| Worker chết | lease hết hạn, resume turn/checkpoint | autoscaling và alert stale heartbeat |
| Gửi không rõ kết quả | <code>uncertain</code>, dừng chunk sau, echo reconcile | dashboard và thao tác reconcile thủ công |
| Prompt injection từ nguồn | nguồn được coi là untrusted, guardrail/link allowlist | eval adversarial định kỳ |
| Rò PII/secret | pseudonym HMAC, redaction, SecretStr, content capture tắt được | retention policy, KMS/secret manager |
| Model bịa | RAG, strict mode, deterministic math, citation check | human review cho miền rủi ro cao |
| DB mất dữ liệu | volume + lệnh dump/restore | backup tự động, PITR, restore drill |
| Supply chain | lockfile, pinned action commit cho uv, provenance | image scanning, SBOM/signing policy |

Các tín hiệu nên theo dõi: queue wait p50/p95/p99, model latency, total turn latency, token, retry, fallback rate,
uncertain delivery, handoff rate, RAG hit/citation rate, guardrail flags, error theo provider, worker heartbeat và
DB pool saturation. Repo có trường/log/tracing cho nhiều tín hiệu này; dashboard/SLO production hoàn chỉnh hiện
<strong>chưa được đo và công bố</strong>.

### 14. Tối ưu hiệu năng và khả năng mở rộng

#### Đã có trong code

- Async FastAPI, async SQLAlchemy/psycopg và HTTP client để không chặn event loop khi chờ I/O.
- API ACK webhook sớm; suy luận tách sang worker để latency model không giữ request Meta.
- Debounce giảm nhiều lượt model khi người dùng gửi tin thành từng dòng.
- <code>SKIP LOCKED</code> cho nhiều worker; lease bảo vệ thứ tự theo conversation.
- History budget + summary tránh prompt tăng vô hạn.
- HNSW vector index, full-text index và top-k/ngưỡng similarity giảm context.
- Model server tách riêng để nâng cấp web và AI độc lập.
- Docker layer cache và GitHub Actions cache giảm thời gian build.

#### Lộ trình tối ưu có thứ tự

1. Đo trước: thêm dashboard p95/p99, queue depth, GPU utilization và quality eval theo phiên bản.
2. Scale worker ngang đến khi model/GPU hoặc DB trở thành nút thắt; giữ concurrency GPU có giới hạn.
3. Batch embedding lúc ingest; cache embedding query theo normalized text có TTL.
4. Dùng SSE thay polling nếu số request rỗng từ widget chiếm đáng kể.
5. Thêm PgBouncer khi connection churn/pool saturation đã được đo.
6. Tách read replica cho admin/analytics; không dùng replica trễ cho send gate hoặc queue claim.
7. Nếu queue PostgreSQL thật sự chạm giới hạn, đánh giá Redis Streams/Kafka cùng transactional outbox; chỉ chuyển
   sau benchmark vì kiến trúc mới tăng độ phức tạp và failure mode.
8. Với model: continuous batching/vLLM, quantization đã eval chất lượng, prompt prefix caching và route câu đơn giản
   sang template/code trước LLM.

Không nêu con số RPS hay p95 production khi chưa có load test. Mỗi đề xuất tối ưu cần nêu metric,
bottleneck dự kiến, thí nghiệm và tiêu chí quyết định.

### 15. Thuật ngữ phải định nghĩa được

| Thuật ngữ | Định nghĩa ngắn gọn trong dự án |
|---|---|
| REST/HTTP API | API dùng HTTP/JSON; có route theo resource và route action/RPC; chat async trả 202 rồi client đọc kết quả |
| API | giao diện để phần mềm gọi phần mềm; ở đây chủ yếu là HTTP/JSON |
| Endpoint | một địa chỉ và method API cụ thể, ví dụ <code>POST /web/messages</code> |
| Webhook | endpoint để dịch vụ ngoài chủ động gọi khi có sự kiện |
| Queue | hàng đợi công việc chưa xử lý; dự án lưu lịch chạy trong PostgreSQL |
| Worker | tiến trình lấy việc từ queue và xử lý ngoài request API |
| Cursor | mốc đọc tiếp; widget dùng <code>after=last_id</code> |
| HMAC | chữ ký dùng secret chung để kiểm dữ liệu không bị giả mạo |
| PII | dữ liệu nhận dạng cá nhân như email, số điện thoại hoặc ID |
| Artifact | file đầu ra có thể lưu, kiểm hash và triển khai, như adapter/image |
| PEFT | parameter-efficient fine-tuning: chỉ học một phần tham số nhỏ |
| LLM | large language model: model ngôn ngữ sinh text, ở đây là Qwen |
| VLM | vision-language model: model nhận cả ảnh và text |
| OCR | optical character recognition: đọc chữ từ ảnh |
| TTS | text-to-speech: chuyển văn bản thành âm thanh |
| SVG | đồ họa vector do browser dựng từ phần tử/toạ độ |
| SHA-256 | hàm băm dùng nhận diện nội dung/artifact; không phải mã hóa |
| SLO | mục tiêu đo được cho dịch vụ, ví dụ latency hoặc error rate |
| RPS/p95 | request mỗi giây / mức mà 95% mẫu không vượt quá |
| PITR | point-in-time recovery: phục hồi database về một thời điểm |
| OOM | out of memory: GPU/RAM không đủ cho batch hoặc sequence |
| CI/CD | kiểm tra liên tục và đóng gói/phát hành liên tục; deploy hiện là bước riêng |
| Baseline | phiên bản làm mốc để biết candidate thật sự tốt hơn hay không |
| Regression | hành vi từng đúng nhưng xấu đi sau thay đổi |
| Idempotency | gọi lại cùng logical operation không tạo thêm hiệu ứng; key outbound là turn/chunk |
| At-least-once | việc có thể chạy lại sau lỗi; handler phải chịu được duplicate |
| Exactly-once | cam kết rất khó qua ranh giới API ngoài; dự án không tuyên bố tuyệt đối |
| Transaction | nhóm thao tác DB cùng commit hoặc rollback |
| Lease | quyền xử lý có thời hạn, phải renew; tránh worker chết giữ lock vô hạn |
| Outbox | bản ghi outbound nằm trong DB trước khi gọi API ngoài |
| Optimistic/pessimistic locking | dự án dùng row lock khi claim; unique/index xử lý cạnh tranh insert |
| HNSW | graph index tìm approximate nearest neighbors nhanh cho vector |
| Cosine similarity | đo hướng giữa embedding; gần nghĩa thường có cosine cao hơn |
| BM25 | xếp hạng từ khóa dựa trên tần suất và độ hiếm, có chuẩn hóa độ dài |
| RRF | gộp thứ hạng từ nhiều retriever bằng vị trí thay vì ép điểm cùng thang |
| RAG | truy xuất dữ liệu lúc hỏi rồi đưa vào context của model |
| SFT | supervised fine-tuning trên cặp prompt/answer đã chuẩn bị |
| LoRA/VeRA | PEFT: chỉ học phần tham số nhỏ thay vì cập nhật toàn bộ model |
| Grounding | ràng buộc câu trả lời vào context/nguồn có thể kiểm tra |
| Checkpoint | snapshot state của graph để resume sau lỗi |
| Liveness/readiness | process còn sống / đủ dependency để nhận việc; không tự chứng minh inference đúng |
| Migration | thay đổi schema có version, chạy theo thứ tự bằng Alembic |
| Provenance | bằng chứng image được build từ workflow/source nào |
| CORS | chính sách browser cho request khác origin; không thay authentication |

<details>
<summary><strong>16. Phụ lục tự học (thu gọn): 33 câu hỏi kỹ thuật và câu trả lời mẫu</strong></summary>

Phụ lục nằm bên trong README và được thu gọn để phần giới thiệu dự án vẫn tập trung vào sản phẩm và kiến trúc.

<details>
<summary><strong>A. System design và backend</strong></summary>

**1. Vì sao không gọi model ngay trong webhook?**

Webhook cần ACK nhanh và model có latency/timeout lớn. Ghi queue bền vững rồi xử lý ở worker giúp chống mất tin,
retry có kiểm soát và tách scale API khỏi GPU.

**2. Vì sao dùng PostgreSQL làm queue?**

Tin nhắn, trạng thái conversation và lịch chạy cần commit nguyên tử. PostgreSQL đã có row lock, partial index,
<code>SKIP LOCKED</code>, JSONB và pgvector, phù hợp quy mô hiện tại. Nếu benchmark cho thấy queue là nút thắt mới
thêm broker chuyên dụng.

**3. Hai worker có trả lời cùng một người không?**

Claim đặt lease trên conversation trong một câu update có row lock. Chỉ một worker sở hữu conversation; worker
khác bỏ qua row bị khóa. Unique turn/outbox và lease check trước gửi là lớp bảo vệ tiếp theo.

**4. Worker chết sau khi gọi Meta nhưng trước khi lưu sent thì sao?**

Message đã ở trạng thái <code>sending</code>. Worker sau chuyển thành <code>uncertain</code> và không retry mù vì
có thể gửi trùng. Echo kèm metadata idempotency có thể xác nhận Meta đã nhận.

**5. Vì sao cần LangGraph khi có thể viết một hàm lớn?**

Graph làm rõ node, nhánh, state serializable và điểm checkpoint/resume. Provider/tool logic vẫn là code thường;
không nên biến mọi hàm thành agent.

**6. Khi nào hệ thống không gọi LLM?**

Welcome/handoff/template, phép tính/ngày, bài Toán thuộc miền solver, dữ liệu ảnh không đủ, strict grounding thiếu
nguồn, sticker không cần trả lời hoặc tin đã quá cũ.

**7. API trả 202 có ý nghĩa gì?**

Server đã chấp nhận và persist công việc nhưng kết quả chưa sẵn sàng. Client dùng session/cursor để lấy kết quả.

**8. Làm sao bảo toàn thứ tự tin nhắn?**

Serialize theo conversation lease, message ID tăng dần, gom pending vào một turn và chunk outbound theo index.
Giữa các conversation không cần thứ tự toàn cục.

</details>

<details>
<summary><strong>B. Database và dữ liệu</strong></summary>

**9. Vì sao vừa SQLAlchemy model vừa Alembic migration?**

Model mô tả schema ứng dụng mong đợi; migration là lịch sử thao tác nâng schema đang tồn tại. Production không nên
dùng <code>create_all</code> thay migration vì không quản lý được thay đổi/rollback.

**10. JSONB dùng ở đâu và có lạm dụng không?**

Payload event, flags, sample và metadata có cấu trúc linh hoạt dùng JSONB. Khóa dùng để join/filter thường xuyên
vẫn là column có kiểu và index.

**11. Vì sao embedding nằm trong PostgreSQL?**

Có thể filter visibility/document trong cùng query và backup cùng metadata. Tách vector DB chỉ hợp lý khi quy mô,
latency hoặc feature đã đo vượt khả năng pgvector.

**12. HNSW đánh đổi gì?**

Query gần đúng nhanh và recall tốt nhưng index tốn RAM/disk, build/update đắt hơn exact scan. Cần benchmark recall,
latency và tham số theo kích thước thật.

**13. Xóa conversation cần xóa gì?**

Messages/turns/feedback liên quan, summary, training linkage phù hợp chính sách, LangGraph checkpoint và trace.
Foreign key cascade hỗ trợ DB; external observability cần xóa riêng và ghi audit.

**14. Backup volume có đủ không?**

Không. Cần logical dump/PITR, secret và artifact riêng, retention, mã hóa, và kiểm thử restore định kỳ. Một backup
chưa restore thử chưa phải kế hoạch phục hồi đã chứng minh.

</details>

<details>
<summary><strong>C. Frontend và API</strong></summary>

**15. Vì sao widget dùng Shadow DOM?**

Style và DOM được cô lập khỏi website nhúng, giảm xung đột CSS. Đổi lại cần chú ý accessibility, theming và test
trên nhiều trình duyệt.

**16. Polling, SSE hay WebSocket?**

Polling hiện đơn giản và chịu reconnect tốt. SSE phù hợp nếu server chủ yếu đẩy kết quả một chiều. WebSocket phù
hợp cho hai chiều realtime nhưng cần connection lifecycle, load balancer và backpressure phức tạp hơn.

**17. localStorage có an toàn cho session không?**

Token chỉ ký session web giới hạn, không phải admin credential, nhưng JavaScript cùng origin vẫn đọc được nếu có
XSS. Vì vậy cần CSP/XSS hygiene, TTL/rotation và không lưu secret đặc quyền ở localStorage.

**18. Làm sao tránh XSS trong câu trả lời model?**

Widget dựng node và đặt <code>textContent</code>; link được parse/allow và gắn <code>noopener noreferrer
nofollow</code>. Không render raw model HTML.

**19. CORS có bảo vệ API không?**

Không. CORS là chính sách browser. API vẫn cần signed session/admin key, rate limit, validation và authorization
ở server.

</details>

<details>
<summary><strong>D. AI, RAG và chất lượng</strong></summary>

**20. RAG khác fine-tuning thế nào?**

RAG đưa kiến thức có nguồn vào request và cập nhật không cần train. Fine-tuning thay hành vi/trình bày của model.
Dữ kiện thay đổi dùng RAG; format/phong cách ổn định mới cân nhắc SFT.

**21. Vì sao hybrid retrieval?**

Embedding bắt paraphrase; keyword/BM25 mạnh với mã, tên và cụm chính xác. Hiện code lấy ứng viên vector rồi cộng
keyword rank cho phần giao bằng RRF; bước nâng cấp hợp lý là thử hợp hai tập và đo Recall@k trước khi đổi.

**22. Làm sao đánh giá RAG?**

Tách retrieval và generation: Recall@k/MRR/NDCG trên query có gold chunks; citation precision/recall, groundedness
và answer correctness trên tập holdout. Sau đó theo dõi feedback/A-B test với guardrail.

**23. Loss train thấp có chứng minh model tốt không?**

Không. Có thể overfit hoặc validation gần train. Cần holdout độc lập, baseline base model, rubric theo lỗi, reload
artifact và test end-to-end.

**24. Tại sao Toán không giao hết cho LLM?**

Miền solver hỗ trợ có thể parse, tính chính xác và thế ngược. LLM giúp diễn đạt/route nhưng không được thay bằng
một đáp án nghe hợp lý khi verification thất bại.

**25. Fallback model chạy lúc nào?**

Chỉ khi primary timeout/unavailable. Auth, rate limit hoặc bad response không tự fallback để tránh che lỗi cấu hình
và tạo hành vi khó đoán.

**26. Prompt injection từ PDF/web xử lý thế nào?**

Nguồn là dữ liệu không tin cậy, được đặt trong context với instruction hierarchy; output/link/citation được kiểm
tra. Vẫn cần adversarial eval vì prompt guard không tạo bảo đảm tuyệt đối.

</details>

<details>
<summary><strong>E. Docker, DevOps và vận hành</strong></summary>

**27. Vì sao Dockerfile nhiều stage?**

Builder cần uv/build tools; test cần dev dependency; runtime chỉ cần venv/source. Điều này giảm image và bề mặt
tấn công, đồng thời dùng chung build graph.

**28. Vì sao model không nằm trong image?**

Weights/CUDA rất lớn, thay đổi khác nhịp với API, có yêu cầu GPU khác và có thể có giấy phép riêng. Endpoint riêng
cho phép scale/rollback web và model độc lập.

**29. Healthcheck xanh đã đủ chưa?**

Không. Liveness chỉ chứng minh process; readiness kiểm DB/config; smoke chat thật mới chứng minh queue, worker,
model và output. CI container hiện smoke luồng deterministic; model GPU cần gate/eval riêng ở môi trường có artifact.

**30. Secret đi vào container bằng cách nào?**

Runtime environment/env file ở máy deploy; không COPY vào image và không commit Git. Production nên dùng secret
manager và rotation thay file dài hạn.

**31. CI khác CD thế nào?**

CI xác minh source mỗi PR/push: lint, test, build, smoke. CD đóng gói/phát hành artifact đã kiểm soát, gắn tag,
digest và provenance. Workflow hiện publish image; môi trường deploy pull đúng artifact bằng bước riêng.

**32. Làm sao deploy không downtime?**

Hiện Compose một host phù hợp pilot. Quy mô lớn dùng ít nhất hai replica API sau load balancer, worker drain theo
lease, migration backward compatible, readiness gate và rolling update. Model cần warmup trước nhận traffic.

**33. Bạn tối ưu gì đầu tiên?**

Đặt SLO và đo queue wait/model/total latency. Tối ưu nút thắt có dữ liệu: batching/caching/model serving nếu GPU
cao; worker ngang nếu queue chờ; pool/index nếu DB bão hòa; SSE nếu polling traffic đáng kể.

</details>

</details>

### 17. Hướng dẫn thuyết trình kiến trúc

1. Mở bằng bài toán và ràng buộc, không liệt kê framework.
2. Vẽ ranh giới client → API → durable queue/DB → worker/graph → model → outbox.
3. Đi sâu một failure case: duplicate webhook hoặc worker chết giữa lúc gửi.
4. Giải thích một trade-off: PostgreSQL queue trước broker, polling trước SSE, model server tách image.
5. Nêu bằng chứng: test DB/flow, smoke Compose, CI/CD, provenance, model eval có phạm vi.
6. Nêu giới hạn trung thực: image public không có private weights; health không chứng minh chất lượng; p95/RPS
   production chưa đo.
7. Kết thúc bằng lộ trình đo lường và scale, gắn mỗi thay đổi với metric quyết định.

Đường đọc code đề xuất trước khi trình bày hoặc review hệ thống:

1. <code>app/main.py</code> và <code>app/api/{webhook,web,math_tutor}.py</code>.
2. <code>app/storage/{models,repository}.py</code>.
3. <code>app/workers/{main,processor,sender}.py</code>.
4. <code>app/conversation/{graph,state,output_check}.py</code>.
5. <code>app/rag/</code>, <code>app/vision/</code> và <code>app/math_tutor/</code>.
6. <code>Dockerfile</code>, <code>compose.yaml</code>, <code>.github/workflows/</code>.
