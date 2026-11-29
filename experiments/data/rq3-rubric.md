# Thang chấm RQ3

Liên quan: CV3.5 (soạn), CV8.3 (chạy). Bộ đề: [`rq3-prompts.json`](rq3-prompts.json).

**Câu hỏi RQ3:** LLM mã nguồn mở chạy cục bộ có sinh được dàn ý **đúng định dạng** và **phù hợp trình độ** học sinh tiểu học không?

Mỗi đề chạy với từng mô hình (`qwen2.5:7b`, `llama3.1:8b`), `temperature = 0.2`, ghi nhật ký bằng `--save` (bảng `generations`, CV3.4). Mỗi cặp đề × mô hình chạy **3 lần** để thấy độ ổn định: 20 × 2 × 3 = 120 lần sinh.

## 1. Chỉ số tự động (tính từ bảng `generations`)

| Mã | Chỉ số | Cách tính |
| --- | --- | --- |
| A1 | Đúng định dạng ngay lần đầu | Lần thử 1 không có lỗi lớn (`attempt_log[0].errors` rỗng). Đây là chỉ số chính của RQ3 |
| A2 | Đúng hoàn toàn ngay lần đầu | Như A1 và không phải tự sửa gì (`attempt_log[0].fixes` rỗng) |
| A3 | Hợp lệ sau tối đa 3 lần | `status = 'SUCCESS'` |
| A4 | Số lần thử, thời gian | `attempts`, `duration_ms` (trung bình, trung vị, lớn nhất) |
| A5 | Đủ giới từ yêu cầu | Tỉ lệ giới từ trong `expected.prepositions` có mặt trong dàn ý; bỏ qua khi `null` |
| A6 | Đúng chủ đề | Tỉ lệ slide có vật được đặt (`subject`) thuộc `expected.topics`; bỏ qua khi `null` |
| A7 | Ưu tiên giới từ dễ ở lớp 1–2 | Lớp 1–2, đề không nêu giới từ: tỉ lệ slide dùng *in, on, under* |
| A8 | Cảnh báo đúng | Số cảnh báo tiền xử lý bằng `expected.warnings` (kiểm thử tự động, không phụ thuộc mô hình) |

Độ dài câu không chấm: câu mẫu luôn được dựng lại theo một mẫu cố định *The X is \<giới từ\> the Y.* (quyết định 29/11), nên tối đa khoảng 10 từ.

## 2. Chỉ số chấm tay

Người chấm đọc dàn ý (câu tiếng Anh, nghĩa tiếng Việt, danh sách vật), **không biết dàn ý của mô hình nào** (trộn thứ tự, ẩn tên mô hình). Chỉ chấm lần sinh thành công; chấm lần chạy thứ nhất của mỗi cặp đề × mô hình (40 dàn ý).

### M1. Cảnh hợp lý (mỗi slide, 0–2)

| Điểm | Mô tả | Ví dụ |
| --- | --- | --- |
| 2 | Cảnh quen thuộc, học sinh dễ hình dung | *The cat is under the table.* |
| 1 | Đặt được nhưng lạ, ít gặp | *The tiger is behind the bunk bed.* |
| 0 | Vô lý hoặc gây hiểu nhầm | *The elephant is in the cup.* |

### M2. Từ vựng phù hợp khối lớp (mỗi slide, 0–2)

| Điểm | Mô tả |
| --- | --- |
| 2 | Mọi từ quen thuộc với học sinh khối đó (lớp 1–2: con vật, đồ ăn, đồ chơi, đồ dùng hằng ngày) |
| 1 | Có 1 từ khó hoặc ít gặp với khối đó (ví dụ lớp 1: *washing machine*, *coat rack*) |
| 0 | Từ 2 từ khó trở lên |

### M3. Bài giảng liền mạch (mỗi bài, 0–2)

| Điểm | Mô tả |
| --- | --- |
| 2 | Tiêu đề đúng nội dung; các slide cùng một bối cảnh hoặc chủ đề |
| 1 | Có slide lạc chủ đề (ví dụ *pencil* trong bài đồ ăn) hoặc tiêu đề chung chung |
| 0 | Các slide rời rạc, tiêu đề không liên quan |

**Điểm phù hợp trình độ** của một bài = (trung bình M1 + trung bình M2 + M3) / 6, thang 0–1.

## 3. Người chấm

- Sinh viên chấm toàn bộ 40 dàn ý.
- Nhờ thầy hướng dẫn hoặc 1 giáo viên tiếng Anh tiểu học chấm lại khoảng 10 dàn ý chọn ngẫu nhiên; báo cáo tỉ lệ cho điểm trùng nhau để biết thang chấm có rõ ràng không.

## 4. Bảng kết quả dự kiến (CV8.3)

| Mô hình | A1 | A2 | A3 | Thời gian TB | A5 | A6 | Điểm phù hợp |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `qwen2.5:7b` | | | | | | | |
| `llama3.1:8b` | | | | | | | |

Chia thêm theo khối lớp (1–2 / 3–5) và theo loại đề (`type`).
