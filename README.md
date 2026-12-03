# Peekaboo

Công cụ soạn bài giảng trực quan có minh hoạ 3D cho học sinh tiểu học học tiếng Anh.

Giáo viên chỉ cần mô tả nội dung bài học bằng lời; hệ thống tự sinh dàn ý, chọn mô hình 3D phù hợp từ thư viện và sắp xếp thành cảnh 3D đúng ý nghĩa (ví dụ *"The cat is under the table"*). Bài giảng được trình chiếu trên trình duyệt, người xem có thể xoay cảnh, bấm vào vật để nghe từ và chơi đố vui vị trí.

## Thông tin đề tài

- **Học phần:** Nghiên cứu tốt nghiệp – Kỳ 2026.1
- **Sinh viên:** Đinh Đức Mạnh – MSSV 20235774
- **Giảng viên hướng dẫn:** Nguyễn Duy Hiệp

## Tài liệu

| Tài liệu | Nội dung |
| --- | --- |
| [Quy ước dự án](docs/00-quy-uoc-du-an.md) | Cấu trúc thư mục, quy ước đặt tên, quy ước commit |
| [Mô tả dự án](docs/01-mo-ta-du-an.md) | Bối cảnh, mục tiêu, phạm vi, chức năng, câu hỏi nghiên cứu, kế hoạch |
| [Thiết kế CSDL](docs/02-thiet-ke-csdl.md) | Sơ đồ ERD, các bảng, ràng buộc |
| [Thiết kế API](docs/03-thiet-ke-api.md) | Danh sách API, quy ước, ví dụ |
| [Thiết kế JSON](docs/04-thiet-ke-json.md) | Cấu trúc dàn ý và cảnh 3D |
| [Khảo sát nguồn mô hình 3D](docs/05-khao-sat-nguon-mo-hinh-3d.md) | So sánh các kho mô hình miễn phí |
| [Khảo sát nghiên cứu liên quan](docs/06-khao-sat-nghien-cuu-lien-quan.md) | Các công trình liên quan, vị trí của đề tài |
| [Danh sách vật](docs/07-danh-sach-vat.md) | 91 vật trong thư viện, theo 5 chủ đề |
| [Thiết kế kiến trúc](docs/08-thiet-ke-kien-truc.md) | Sơ đồ thành phần, luồng xử lý |
| [Phác thảo giao diện](docs/09-phac-thao-giao-dien.md) | Phác thảo các màn hình, sơ đồ chuyển màn hình |
| [Thiết kế sắp xếp cảnh](docs/10-thiet-ke-sap-xep-canh.md) | Hệ toạ độ, hướng nhìn, luật đặt vật cho 7 giới từ |

## Bản thử nghiệm

[`prototype/slide-3d-demo.html`](prototype/slide-3d-demo.html) – một slide 3D dựng bằng Three.js với hình khối đơn giản. Mở trực tiếp bằng Chrome hoặc Edge (cần kết nối mạng để tải thư viện Three.js).

## Công nghệ dự kiến

| Thành phần | Công nghệ |
| --- | --- |
| Frontend | ReactJS, Three.js (React Three Fiber) |
| Backend | Node.js, Express |
| Cơ sở dữ liệu | PostgreSQL |
| Mô hình ngôn ngữ | Mô hình mã nguồn mở chạy cục bộ bằng Ollama |
| Mô hình 3D | Tệp `.glb` từ các kho có giấy phép CC0 |

## Cài đặt và chạy

**Cần có:** Node.js 20.19 trở lên, PostgreSQL, Ollama (đã tải `qwen2.5:7b` và `bge-m3`).

1. Tạo CSDL (nhập mật khẩu tài khoản `postgres` khi được hỏi):

   ```bash
   createdb -U postgres peekaboo
   ```

2. Chép `server/.env.example` thành `server/.env`, thay `MAT_KHAU` bằng mật khẩu PostgreSQL của máy.

3. Cài thư viện cho server và client:

   ```bash
   npm --prefix server install
   npm --prefix client install
   ```

   Nạp thư viện mô hình từ `catalog.json` vào bảng `models` (chạy lại mỗi khi `catalog.json` thay đổi):

   ```bash
   npm --prefix server run import-models
   ```

   Tạo vector ngữ nghĩa cho thư viện (cần Ollama có mô hình `bge-m3`; chạy lại sau mỗi lần `import-models`):

   ```bash
   npm --prefix server run embed-models
   ```

4. Chạy server (cổng 3001) và client (cổng 5173), mỗi lệnh ở một cửa sổ terminal:

   ```bash
   npm --prefix server run dev
   npm --prefix client run dev
   ```

5. Mở <http://localhost:5173>. Trang **Thử sinh bài**: nhập mô tả (ví dụ *Bài học về in, on, under cho lớp 3*), chọn khối lớp, số slide, bấm *Sinh bài giảng* rồi xem từng slide có cảnh 3D (cần Ollama đang chạy). Trang **Thư viện mô hình**: trạng thái Server, PostgreSQL, Ollama và danh sách mô hình, bấm vào để xem mô hình 3D.

Sinh thử dàn ý bài giảng từ dòng lệnh (cần Ollama đang chạy; đổi mô hình bằng `--model llama3.1:8b`, đổi nhà cung cấp LLM bằng `--provider`; thêm `--save` để ghi nhật ký vào bảng `generations`):

```bash
npm --prefix server run outline -- "Bài học về in, on, under cho lớp 3" --grade 3 --slides 3
```

Tìm mô hình trong thư viện từ dòng lệnh (mặc định tìm kết hợp, cần Ollama và đã chạy `embed-models`; thêm `--mode keyword` hoặc `--mode semantic` để chỉ dùng một cách):

```bash
npm --prefix server run search -- "con meo"
```

Chọn lại trọng số và ngưỡng tìm kết hợp trên phần chỉnh tham số của bộ RQ1 (khi đổi thư viện hoặc mô hình embedding; thêm `-- --kind name` để dò cho vector tên đơn lẻ):

```bash
npm --prefix server run rq1-tune
```

Đánh giá RQ1 (so sánh từ khoá, ngữ nghĩa, kết hợp; mặc định trên phần chỉnh tham số, phần đánh giá chỉ chạy ở CV8.1 bằng `--split test --final`):

```bash
npm --prefix server run rq1-eval
```

Chạy kiểm thử tự động (thêm `run test:layout` thay cho `test` để chỉ chạy kiểm thử của bộ sắp xếp cảnh):

```bash
npm --prefix server test
```

Các script xử lý thư viện mô hình (chuẩn hoá, đo, tạo ảnh xem trước) nằm trong `scripts/`, xem chú thích đầu mỗi tệp.

## Trạng thái

Đã xong **giai đoạn 5 – Bộ sắp xếp cảnh 3D** (mốc M4: mô tả → bài giảng nhiều slide có cảnh 3D trên trình duyệt); tiếp theo là **giai đoạn 6 – Ứng dụng web** (xem mục 12 trong [tài liệu mô tả](docs/01-mo-ta-du-an.md)).
