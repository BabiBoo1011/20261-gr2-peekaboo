# Nhật ký tuần 3

Ngày: 26/11–2/12/2026 · Liên quan: CV2.1–CV2.7, CV3.1

## 1. Giai đoạn 2 xong (26–29/11)

Mốc M2 đạt ngày 26/11. Thiết kế: JSON Schema ([docs/04](../04-thiet-ke-json.md)), CSDL ([docs/02](../02-thiet-ke-csdl.md)), API ([docs/03](../03-thiet-ke-api.md)), kiến trúc và triển khai ([docs/08](../08-thiet-ke-kien-truc.md)), phác thảo giao diện ([docs/09](../09-phac-thao-giao-dien.md)).

## 2. Thử prompt sinh dàn ý (CV3.1, 29/11)

Prompt: [`outlinePrompt.js`](../../server/src/services/llm/outlinePrompt.js). 4 đề bài (3 tiếng Việt, 1 tiếng Anh) × 2 mô hình, `temperature = 0.2`, chạy bằng `server/tests/try-outline-prompt.js`.

| Lần | Thay đổi | Không lỗi | Lỗi chính |
| --- | --- | --- | --- |
| 1 | Prompt có danh sách vật | 6/8 | Bịa vật ngoài thư viện (*tree*, *curtain*, *pillowcase*) |
| 2 | Giới hạn tên vật bằng `enum` trong schema | 6/8 | Câu nói *tree* nhưng danh sách vật là *table*; vật trùng |
| 3 | Đặt `scene` trước `sentence` | 5/8 | Thêm vật thừa không có trong câu; *between* thiếu vật thứ hai |
| 4 | Luật "objects = đúng các vật trong câu"; thêm kiểm tra vai trò đặt vật | 5/8 | *in the bed*, *in the coffee table* (3 lần); 1 vật thừa |

Từ lần 2, kiểm tra chặt hơn (câu phải nhắc đủ vật, vật làm mốc đúng vai trò), nên số liệu các lần không so trực tiếp được.

- Thời gian: `qwen2.5:7b` 5–20 giây, `llama3.1:8b` 10–33 giây mỗi bài.
- Khi đề không nêu số slide, `llama3.1:8b` sinh 10 slide (luật trong prompt là 5). Ứng dụng luôn gửi số slide nên không ảnh hưởng.

## 3. Quyết định

- Giữ `enum` và thứ tự `scene` trước `sentence`: không còn vật ngoài thư viện, không còn câu lệch vật.
- Các lỗi còn lại (vật thừa, sai vai trò *in/on/under*) để bộ kiểm tra nội dung (CV3.3) phát hiện và sinh lại (CV3.2, BR03).

## 4. Quyết định cho giai đoạn 3 (29/11)

1. **Câu mẫu một dạng cố định:** *The X is \<giới từ\> the Y.* (*between*: *… between the Y and the Z.*).
2. **Có luật theo khối lớp:** lớp 1–2 dùng vật quen thuộc, mỗi slide 2 vật, ưu tiên *in, on, under*; lớp 3–5 dùng đủ 7 giới từ, tối đa 3–4 vật.
3. **Xử lý dàn ý lỗi:** tự sửa lỗi nhỏ (bỏ vật thừa, vật trùng) không cần gọi lại; lỗi lớn thì gọi lại LLM kèm danh sách lỗi; tối đa 3 lần (BR03).
4. **Mô hình mặc định:** tạm dùng `qwen2.5:7b`; chọn chính thức sau khi có số liệu RQ3; đổi bằng biến môi trường.
5. **Nghĩa tiếng Việt có "ở":** in = ở trong, on = ở trên, under = ở dưới, behind = ở phía sau, in front of = ở phía trước, next to = ở bên cạnh, between = ở giữa … và … (ví dụ *Con mèo ở dưới cái bàn.*).
6. **Giới từ không hỗ trợ:** tự đổi từ đồng nghĩa (*beside* → *next to*, *inside* → *in*, *below* → *under*); từ không có tương đương (*at, above, near*) thì vẫn sinh bài bằng giới từ hỗ trợ và hiện cảnh báo cho giáo viên.

## 5. Sinh dàn ý có kiểm tra và sinh lại (CV3.2, CV3.3, 29/11)

Mô-đun: [`outlineGenerator.js`](../../server/src/services/llm/outlineGenerator.js), [`outlineCheck.js`](../../server/src/services/llm/outlineCheck.js); chạy bằng `npm --prefix server run outline`. Prompt thêm luật theo khối lớp (lớp 1–2).

Cùng 4 đề bài như mục 2 (đề 4 thêm số slide = 5, giống ứng dụng), 2 mô hình:

| | `qwen2.5:7b` | `llama3.1:8b` |
| --- | --- | --- |
| Ra dàn ý hợp lệ | 4/4 | 4/4 |
| Đúng ngay lần đầu | 3/4 | 3/4 |
| Thời gian | 5,7–37,8 giây | 9,3–48,3 giây |

- Đề "bedroom" ở cả 2 mô hình cần sinh lại 1 lần; lần 2 đã sửa xong lỗi.
- Tự sửa: bỏ 1 vật thừa. Đổi *beside* → *next to* kèm cảnh báo.
- Chưa phải lỗi nhưng cần chấm ở RQ3: lệch chủ đề (*pencil, book* trong bài đồ ăn), cảnh lạ (*tiger behind the bunk bed*).

## 6. Ghép nghĩa tiếng Việt (CV3.2a, 29/11)

Hàm [`shared/vietnamese.js`](../../shared/vietnamese.js) ghép nghĩa từ tên tiếng Việt trong thư viện theo mẫu "ở …". Đặt ở `shared/` để client dùng lại khi đổi giới từ (F35). Cả 91 mô hình đều có tên tiếng Việt. Thử với Ollama: *The book is between the chair and the table.* → *Quyển sách ở giữa cái ghế và cái bàn.* Thêm cột `slides.sentence_vi` để lưu nghĩa câu mẫu.

## 7. Nhật ký lần sinh (CV3.4, 29/11)

Hàm [`generationLog.js`](../../server/src/services/generationLog.js) ghi mỗi lần sinh vào bảng `generations`, cả khi thất bại (sau 3 lần, hoặc Ollama tắt). Bảng thêm 3 cột: `grade`, `slide_count`, `attempt_log` (câu trả lời thô và lỗi từng lần thử, để RQ3 tính tỉ lệ đúng ngay lần đầu). Dòng lệnh: thêm `--save`. Thử trên CSDL tạm: ghi đúng 1 lần thành công (15,2 giây) và 1 lần Ollama tắt.

## 8. Bộ dữ liệu RQ3 (CV3.5, 29/11)

- [`rq3-prompts.json`](../../experiments/data/rq3-prompts.json): 20 đề, mỗi khối lớp 4 đề; 12 tiếng Việt, 6 tiếng Anh, 2 trộn; 7 loại đề (nêu rõ, thiếu chủ đề, thiếu giới từ, từ đồng nghĩa, giới từ chưa hỗ trợ, đủ 7 giới từ, dạng câu chuyện). Không dùng lại 4 đề đã chỉnh prompt.
- [`rq3-rubric.md`](../../experiments/data/rq3-rubric.md): 8 chỉ số tự động (chính: A1 đúng định dạng ngay lần đầu) và 3 chỉ số chấm tay (cảnh hợp lý, từ vựng hợp khối lớp, bài liền mạch); chấm ẩn tên mô hình.
- Chạy thử 3 đề với `qwen2.5:7b`:
  - r06 (câu chuyện con mèo): hợp lệ, nhưng slide 2 bỏ con mèo (*book on the chair*), sẽ bị trừ điểm M3.
  - r13 (đủ 7 giới từ): **thất bại sau 3 lần**, cả 3 lần đều *in the bookcase*. Giá sách trong thư viện chỉ có mặt đỡ, chưa có lòng chứa. **Đã sửa:** thêm vai trò chứa cho giá sách, nhập tay ngăn giữa (đáy 0,757 m, trần 1,186 m, rộng 0,7 × sâu 0,4 m) vì đo tự động từ trên xuống bị mặt nóc che. Chạy lại: cả `qwen2.5:7b` (38,9 giây) và `llama3.1:8b` (58,1 giây) đều hợp lệ ngay lần đầu.
  - r14 (*at, above, near*): hợp lệ sau 3 lần, có cảnh báo.

## 9. Tách lớp nhà cung cấp LLM (CV3.6, 29/11)

[`provider.js`](../../server/src/services/llm/provider.js) định nghĩa giao diện chung (`name`, `defaultModel`, `chat`, `check`); Ollama là nhà cung cấp duy nhất hiện có. Bộ sinh dàn ý, trang trạng thái và dòng lệnh chỉ gọi qua lớp này. Đổi mô hình: `OLLAMA_MODEL` hoặc `--model`; đổi nhà cung cấp: `LLM_PROVIDER` hoặc `--provider`. Mô hình trên mạng (để so sánh ở RQ3, nếu kịp) chỉ cần thêm một nhà cung cấp mới.

**Giai đoạn 3 xong** (CV3.1–CV3.6). Mốc M3 còn chờ giai đoạn 4 (gắn vật với mô hình, RQ1 sơ bộ).
