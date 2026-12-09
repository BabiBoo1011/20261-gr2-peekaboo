# Thiết kế kiến trúc

Liên quan: CV2.1 (giai đoạn 2). Tài liệu liên quan: [API](03-thiet-ke-api.md), [CSDL](02-thiet-ke-csdl.md), [cấu trúc JSON](04-thiet-ke-json.md), [quy ước thư mục](00-quy-uoc-du-an.md).

## 1. Sơ đồ thành phần

Toàn bộ hệ thống chạy trên **một máy cá nhân** (GPU 6 GB); cách đưa đường liên kết chia sẻ ra ngoài xem mục 5.

```mermaid
flowchart LR
    subgraph Browser["Trình duyệt"]
        UI["Giao diện React<br/>pages, components"]
        Viewer["Khung 3D<br/>React Three Fiber"]
    end

    subgraph Server["Server Node.js + Express"]
        API["routes, controllers<br/>xác thực JWT, phân quyền"]
        Jobs["Công việc sinh chạy nền"]
        LLM["services/llm<br/>sinh dàn ý"]
        Retrieval["services/retrieval<br/>tìm mô hình"]
        Layout["services/layout<br/>sắp xếp cảnh"]
        Repo["db<br/>truy vấn SQL có tham số"]
    end

    Shared["shared/<br/>schemas, constants"]
    DB[("PostgreSQL<br/>users, lessons, slides,<br/>generations, models,<br/>model_embeddings")]
    Ollama["Ollama<br/>qwen2.5:7b sinh dàn ý<br/>bge-m3 tạo vector"]
    Files[("assets/models<br/>processed/*.glb<br/>previews/*.png")]

    UI -- "REST /api" --> API
    Viewer -- "GET /models, /previews" --> Files
    API --> Jobs
    Jobs --> LLM --> Ollama
    Jobs --> Retrieval --> Ollama
    Jobs --> Layout
    API --> Layout
    Retrieval --> Repo
    API --> Repo --> DB
    Shared -.-> UI
    Shared -.-> API
```

| Thành phần | Vị trí trong mã nguồn | Nhiệm vụ | Giai đoạn |
| --- | --- | --- | --- |
| Giao diện React | `client/src/pages`, `components`, `editor`, `present` | Các màn hình soạn bài, trình chiếu, thư viện; đường dẫn ở [docs/09](09-phac-thao-giao-dien.md), mục 10 | 6 |
| Khung 3D | `client/src/scene` | Hiển thị cảnh theo `scene.schema.json`, xoay, bấm vật, đổi giới từ | 2 (khung), 6 |
| API | `server/src/routes`, `controllers`, `middlewares` | Nhận yêu cầu, kiểm tra dữ liệu và quyền ([docs/03](03-thiet-ke-api.md)) | 6 |
| Công việc sinh chạy nền | `server/src/services` | Điều phối 3 bước sinh, lưu trạng thái để client hỏi (F14) | 6 |
| Sinh dàn ý | `server/src/services/llm` | Gọi LLM qua lớp nhà cung cấp (`provider.js`; hiện có Ollama) kèm `outline.schema.json`, kiểm tra, thử lại tối đa 3 lần | 3 |
| Tìm mô hình | `server/src/services/retrieval` | Kết hợp từ khoá và vector ngữ nghĩa, so với ngưỡng (BR09) | 4 |
| Sắp xếp cảnh | `shared/layout` (lõi, hàm thuần), `shared/slideEdit.js` (đổi giới từ, đổi mô hình, đố vui, slide mới) | Quy tắc cho 7 giới từ, chống chồng lấn, chọn camera; lõi đặt ở `shared/` để client dùng lại khi đổi giới từ, kéo vật ([docs/10](10-thiet-ke-sap-xep-canh.md)) | 5 |
| Truy cập CSDL | `server/src/db` | Mọi câu SQL có tham số (NFR03) | 2 (kết nối), 6 |
| Dùng chung | `shared/` | JSON Schema, danh sách giới từ và chủ đề; nghĩa tiếng Việt; đo mô hình (`modelGeometry.js`, dùng chung với `scripts/`) | 2, 6 |
| Nhập mô hình mới | `server/src/services/modelUpload.js` | Chuẩn hoá, đo tệp `.glb` tải lên, tạo vector; tệp ghi vào `assets/uploads/` (không đưa lên Git); ảnh xem trước do trình duyệt của quản trị viên vẽ | 6 |

## 2. Luồng sinh bài giảng

Sinh một bài giảng mất 20–60 giây, nên chạy nền; client hỏi trạng thái mỗi giây ([docs/03](03-thiet-ke-api.md), mục 2.2).

```mermaid
sequenceDiagram
    autonumber
    actor GV as Giáo viên
    participant C as Client
    participant S as Server
    participant J as Công việc chạy nền
    participant O as Ollama
    participant DB as PostgreSQL

    GV->>C: Nhập mô tả, bấm Tạo bài giảng
    C->>S: POST /api/lessons/generate
    S->>J: Tạo công việc
    S-->>C: 202, jobId

    par Công việc chạy nền
        loop Tối đa 3 lần (BR03)
            J->>O: Sinh dàn ý, kèm outline.schema.json
            O-->>J: Dàn ý JSON
            J->>J: Kiểm tra schema và luật nội dung (CV3.3)
        end
        J->>DB: Ghi nhật ký vào generations
        loop Mỗi vật trong dàn ý
            J->>O: Tạo vector cho tên vật (bge-m3)
            O-->>J: Vector
            J->>DB: Đọc models, model_embeddings
            J->>J: Chấm điểm từ khoá và ngữ nghĩa, chọn mô hình hoặc thẻ chữ (BR09)
        end
        J->>J: Sắp xếp cảnh theo quy tắc giới từ, chọn camera
        J->>DB: Lưu lessons, slides
    and Client hỏi trạng thái mỗi giây
        loop Đến khi done hoặc failed
            C->>S: GET /api/generation-jobs/jobId
            S-->>C: status, step
        end
    end

    C->>S: GET /api/lessons/id
    S-->>C: Bài giảng và các slide
    C->>S: GET /models/modelId.glb
    C-->>GV: Hiển thị cảnh 3D
```

Dữ liệu biến đổi qua từng bước:

| Bước | Đầu vào | Đầu ra | Định dạng |
| --- | --- | --- | --- |
| Sinh dàn ý | Mô tả của giáo viên | Dàn ý: chữ và quan hệ, không có toạ độ | `outline.schema.json` |
| Ghép nghĩa tiếng Việt (CV3.2a) | Dàn ý, `models.name_vi` | Từ vựng kèm nghĩa | `slides.vocabulary` |
| Tìm mô hình | Tên vật trong dàn ý | `modelId` của từng vật, hoặc `null` | |
| Sắp xếp cảnh | Vật, `modelId`, quan hệ, kích thước trong `models` | Cảnh có toạ độ và camera | `scene.schema.json` |

## 3. Luồng xem bài giảng được chia sẻ và đổi giới từ

Khách không cần đăng nhập. Khi đổi giới từ (F35), client gửi lại vật và quan hệ mới; server chỉ tính lại cảnh, **không lưu** vào bài giảng.

```mermaid
sequenceDiagram
    autonumber
    actor K as Khách
    participant C as Client
    participant S as Server
    participant DB as PostgreSQL

    K->>C: Mở đường liên kết chia sẻ
    C->>S: GET /api/shared/shareCode
    S->>DB: Tìm bài giảng có mã này và đang bật chia sẻ
    alt Mã sai hoặc đã tắt chia sẻ (BR05)
        S-->>C: 404
        C-->>K: Báo bài giảng không tồn tại
    else Hợp lệ
        S-->>C: Bài giảng và các slide
        C-->>K: Trình chiếu cảnh 3D
        K->>C: Chọn giới từ khác (F35)
        C->>S: POST /api/layout, vật và quan hệ mới
        S-->>C: Cảnh mới
        C-->>K: Vật di chuyển tới vị trí mới
    end
```

## 4. Nguyên tắc thiết kế

1. **LLM chỉ sinh quan hệ, không sinh toạ độ**; vị trí do bộ sắp xếp cảnh tính ([docs/06](06-khao-sat-nghien-cuu-lien-quan.md), mục 4.3).
2. **Ba bộ phận nghiên cứu tách riêng** (`llm`, `retrieval`, `layout`), mỗi bộ phận chạy được bằng dòng lệnh để làm thực nghiệm RQ1–RQ3 mà không cần giao diện.
3. **Phần gọi LLM tách thành lớp riêng** để đổi mô hình mà không sửa phần khác (NFR06, so sánh mô hình ở RQ3).
4. **Cấu trúc dữ liệu định nghĩa một lần** trong `shared/`; client, server và kiểm thử cùng dùng.
5. **Kiểm tra quyền ở server** cho mọi API (NFR03); client chỉ ẩn nút, không phải lớp bảo vệ.

## 5. Triển khai

**Quyết định (CV2.7, 29/11/2026):** chạy toàn bộ hệ thống trên laptop; dùng **Cloudflare Quick Tunnel** để có địa chỉ công khai khi demo và khi học sinh mở đường liên kết chia sẻ; **mạng nội bộ (cùng Wi-Fi)** làm phương án dự phòng.

```mermaid
flowchart LR
    subgraph Laptop["Laptop (GPU 6 GB)"]
        Server["Server Express, cổng 3001<br/>API + bản build của client<br/>+ tệp mô hình"]
        DB[("PostgreSQL")]
        Ollama["Ollama"]
        Tunnel["cloudflared"]
        Server --> DB
        Server --> Ollama
        Tunnel --> Server
    end

    Edge["Cloudflare<br/>https://(tên ngẫu nhiên).trycloudflare.com"]
    Remote["Điện thoại, máy tính<br/>ở bất kỳ đâu"]
    Local["Thiết bị cùng Wi-Fi<br/>(dự phòng)"]

    Remote -- "HTTPS" --> Edge
    Edge --> Tunnel
    Local -- "http://(IP laptop):3001" --> Server
```

### 5.1 Lý do chọn

| Phương án | Ưu điểm | Nhược điểm | Kết luận |
| --- | --- | --- | --- |
| **Quick Tunnel** | Miễn phí, không cần tài khoản hay tên miền; mở được từ mọi nơi, có HTTPS | Địa chỉ đổi mỗi lần chạy; không cam kết ổn định; tối đa 200 yêu cầu cùng lúc; không hỗ trợ Server-Sent Events | **Chọn** |
| Mạng nội bộ (cùng Wi-Fi) | Đơn giản nhất, không cần Internet, không lộ ra ngoài | Chỉ thiết bị cùng Wi-Fi mở được; Wi-Fi trường có thể chặn các máy kết nối với nhau | **Dự phòng** |
| Tunnel có tên miền riêng | Địa chỉ cố định | Cần tài khoản Cloudflare và mua tên miền, trái với lựa chọn miễn phí | Không chọn |
| Thuê máy chủ đám mây | Chạy liên tục | Cần GPU để chạy LLM, chi phí cao | Không chọn |

Các giới hạn của Quick Tunnel theo [tài liệu Cloudflare](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/).

### 5.2 Hệ quả với thiết kế

| # | Hệ quả | Cách xử lý |
| --- | --- | --- |
| 1 | Đường hầm chỉ trỏ tới **một cổng** | Khi demo, server Express phục vụ luôn bản build của client (`client/dist`), mọi thứ chạy ở cổng 3001. Khi phát triển vẫn tách client 5173 và server 3001 như hiện nay (CV7.1) |
| 2 | **Địa chỉ đổi** mỗi lần chạy đường hầm | CSDL chỉ lưu mã chia sẻ (`share_code`), không lưu tên miền; client ghép đường liên kết từ địa chỉ đang mở (`window.location.origin`). Đổi địa chỉ thì gửi lại đường liên kết mới cho học sinh |
| 3 | Không hỗ trợ **Server-Sent Events** | Thiết kế đã dùng cách client hỏi trạng thái mỗi giây ([docs/03](03-thiet-ke-api.md), mục 2.2), không cần đổi |
| 4 | Tối đa **200 yêu cầu cùng lúc** | Đủ cho một lớp khoảng 40 học sinh; tệp mô hình và ảnh xem trước được trình duyệt lưu đệm (`maxAge`) để giảm số yêu cầu |
| 5 | Ứng dụng **lộ ra Internet** khi đường hầm chạy | Chỉ bật đường hầm trong lúc demo hoặc lúc học; `JWT_SECRET` dài và ngẫu nhiên trong `.env`; mật khẩu tài khoản mẫu không dùng lại ở nơi khác |
| 6 | Laptop là máy chủ duy nhất | Khi học sinh đang xem: laptop cắm sạc, tắt chế độ ngủ, Ollama và PostgreSQL đang chạy |
| 7 | Dự phòng **mạng nội bộ** | Server nghe trên mọi địa chỉ mạng (mặc định của Express); mở cổng 3001 trong tường lửa Windows cho mạng *Private*; học sinh mở `http://(IP laptop):3001` |

### 5.3 Việc làm ở giai đoạn 7

- **CV7.1:** thêm lệnh build client và cho server phục vụ `client/dist`; hướng dẫn chạy bản demo trong README.
- **CV7.2:** cài `cloudflared`, chạy `cloudflared tunnel --url http://localhost:3001`, thử mở đường liên kết chia sẻ từ điện thoại dùng 4G (khác mạng với laptop) và từ máy khác cùng Wi-Fi.
- **CV7.3:** chuẩn bị sẵn 3–5 bài giảng mẫu để demo không phụ thuộc thời gian sinh.

Đã làm (5/12/2026): `npm --prefix server run demo` build client rồi chạy server phục vụ cả giao diện ở cổng 3001 (mọi đường dẫn màn hình trả `index.html`); `npm --prefix server run tunnel` mở Quick Tunnel; server in sẵn địa chỉ mạng nội bộ khi khởi động; 4 bài mẫu ở `database/demo-lessons.json`, chép bằng `seed-demo`. Vì ứng dụng mở ra Internet, thêm: giới hạn đăng nhập sai (5 lần / 15 phút theo email và máy, trả 429) và các header `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`. Hướng dẫn từng bước: [docs/11](11-huong-dan-demo.md).
- Nếu cả đường hầm và mạng nội bộ đều không dùng được khi bảo vệ: demo trực tiếp trên laptop và dùng video demo (mốc M6).
