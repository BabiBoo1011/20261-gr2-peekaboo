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

## 10. Quyết định cho giai đoạn 4 (29/11)

1. **Nạp thư viện vào CSDL:** viết script đọc `catalog.json` rồi ghi vào bảng `models`, chạy lại được nhiều lần; `catalog.json` vẫn là nguồn gốc (thêm việc CV4.0).
2. **Tìm theo vector:** tính độ tương đồng cosin trong Node; vector của 91 mô hình được nạp vào bộ nhớ, không cài pgvector.
3. **Gắn vật với mô hình khi dựng bài:** tên vật trong dàn ý đã là tên trong thư viện (nhờ `enum`), nên tra thẳng; bộ tìm kết hợp dùng cho ô tìm mô hình của giáo viên (F12, F23) và khi tên không khớp. RQ1 đo bộ tìm trên các từ giáo viên có thể gõ.
4. **Chọn trọng số và ngưỡng (CV4.5):** tối đa trung bình của top-1 đúng (khái niệm có trong thư viện) và tỉ lệ nhận ra khái niệm không có.

## 11. Nạp thư viện vào CSDL (CV4.0, 2/12)

Lệnh `npm --prefix server run import-models` ([`modelImport.js`](../../server/src/services/modelImport.js)) ghi 91 mô hình vào bảng `models` trong một giao dịch. Chạy lại thì cập nhật theo `catalog.json`, giữ nguyên `is_hidden` do quản trị viên đặt; mô hình có trong CSDL mà không còn trong catalog chỉ được báo ra, không xoá (BR08). Thử trên CSDL tạm: lần 1 nạp 91 mới, lần 2 cập nhật 91, giữ mô hình bị ẩn. Server vẫn đọc danh sách mô hình từ `catalog.json`; chuyển sang đọc từ CSDL khi làm phần quản trị thư viện.

## 12. Tìm theo từ khoá (CV4.1, 2/12)

[`keywordSearch.js`](../../server/src/services/retrieval/keywordSearch.js), [`text.js`](../../server/src/services/retrieval/text.js); chạy thử: `npm --prefix server run search -- "con meo"`.

- Chuẩn hoá: chữ thường, bỏ dấu câu và gạch nối, đưa về số ít (*-ies, -es, -s* và vài từ bất quy tắc), bỏ loại từ đầu cụm (*cái, con, quả…*), bỏ từ thừa (*a, the, để, của…*).
- Điểm: trùng tên 1; trùng thẻ 0,9; gõ không dấu trùng bản bỏ dấu × 0,9 (chỉ khi câu tìm không có dấu, để *bạn* không khớp *bàn*); trùng một phần 0,6 × tỉ lệ từ chung.
- Thử trên **phần chỉnh tham số** của bộ RQ1 (chưa chạy phần đánh giá):

| Loại | Số khái niệm | Top-1 | Top-3 |
| --- | --- | --- | --- |
| Trùng tên | 6 | 6 | 6 |
| Đồng nghĩa | 9 | 7 | 8 |
| Tiếng Việt | 9 | 8 | 9 |
| Mô tả bằng câu | 5 | 1 | 3 |
| Nhiều nghĩa | 5 | 5 | 5 |
| Không có trong thư viện | 12 | 9/12 không trả về gì | |

- Từ khoá yếu ở câu mô tả (*a big grey animal with a long trunk* → *bee*) và từ không có trong thẻ (*piglet*); đây là phần tìm theo ngữ nghĩa (CV4.3) cần bù. Khái niệm không có nhưng trùng một phần (*xe đạp* → *xe tải*, 0,2 điểm) sẽ bị loại bằng ngưỡng (CV4.5).

## 13. Vector ngữ nghĩa của thư viện (CV4.2, 2/12)

Lệnh `npm --prefix server run embed-models` ([`embeddings.js`](../../server/src/services/retrieval/embeddings.js)) gọi `bge-m3` qua lớp nhà cung cấp (thêm hàm `embed`), tạo 2 loại vector cho mỗi mô hình rồi lưu vào `model_embeddings`:

- `name`: tên tiếng Anh, ví dụ *school bag*;
- `full`: tên tiếng Anh, tên tiếng Việt, thẻ tiếng Anh, thẻ tiếng Việt.

182 vector, 1024 chiều, độ dài 1 (cosin = tích vô hướng), 3,7 giây. Thử nhanh trên CSDL tạm với vài câu tự đặt (không thuộc bộ RQ1):

| Câu tìm | Vector `name` (top-1) | Vector `full` (top-1) |
| --- | --- | --- |
| kitten | cat 0,77 | cat 0,67 |
| con gà | pizza 0,62 | chick 0,57 |
| something to sit on | coffee table 0,68 | chair 0,63 |
| helicopter (không có) | bird 0,73 | bird 0,50 |

Vector `full` hiểu tiếng Việt tốt hơn và cho điểm thấp hơn với khái niệm không có, nên dễ đặt ngưỡng hơn; số liệu chính thức để RQ1.

## 14. Tìm theo ngữ nghĩa (CV4.3, 2/12)

[`semanticSearch.js`](../../server/src/services/retrieval/semanticSearch.js): nạp vector của thư viện từ CSDL vào bộ nhớ một lần, tạo vector cho câu tìm bằng `bge-m3` (nhớ lại câu đã tìm), xếp hạng theo cosin. Chạy thử: `npm --prefix server run search -- "a place to sleep" --mode semantic` → *pillow* 0,61, *bed* 0,59.

Đo trên **phần chỉnh tham số** của bộ RQ1, top-1 (top-3), so với từ khoá (CV4.1):

| Loại | Số khái niệm | Từ khoá | Vector `name` | Vector `full` |
| --- | --- | --- | --- | --- |
| Trùng tên | 6 | 6 (6) | 5 (5) | 5 (6) |
| Đồng nghĩa | 9 | 7 (8) | 7 (9) | 8 (9) |
| Tiếng Việt | 9 | 8 (9) | 2 (3) | 6 (7) |
| Mô tả bằng câu | 5 | 1 (3) | 2 (3) | **4 (5)** |
| Nhiều nghĩa | 5 | 5 (5) | 3 (4) | 4 (5) |
| **Cộng** | 34 | 27 | 19 | 27 |

- Vector `full` tốt hơn hẳn `name`, nhất là tiếng Việt (6 so với 2).
- Từ khoá và ngữ nghĩa mạnh ở chỗ khác nhau: từ khoá thắng ở tiếng Việt và trùng tên, ngữ nghĩa thắng ở câu mô tả. Đây là lý do kết hợp (CV4.4).
- Điểm ngữ nghĩa **chồng lấn**: kết quả đúng có điểm 0,45–0,71, còn điểm cao nhất của khái niệm không có là 0,45–0,55. Chỉ dùng ngữ nghĩa thì không có ngưỡng nào tách được hẳn; cần điểm từ khoá đi kèm.

## 15. Tìm kết hợp (CV4.4, 2/12)

[`hybridSearch.js`](../../server/src/services/retrieval/hybridSearch.js): điểm = w × từ khoá + (1 − w) × ngữ nghĩa (vector `full`); mô hình không khớp từ khoá nào có điểm từ khoá 0. Điểm cao nhất đạt ngưỡng thì chọn mô hình, dưới ngưỡng thì hiện thẻ chữ thay thế (BR09). Tham số **tạm**: w = 0,5, ngưỡng 0,45. Lệnh `npm --prefix server run search` giờ mặc định tìm kết hợp và in điểm từng phần.

Đo trên **phần chỉnh tham số** của bộ RQ1, ngưỡng 0,45:

| | Top-1 (34 khái niệm có) | Chọn đúng khi áp ngưỡng | Nhận ra khái niệm không có (12) |
| --- | --- | --- | --- |
| Chỉ ngữ nghĩa (w = 0) | 27 | 26 | 1 |
| **Kết hợp (w = 0,5)** | **31** | **27** | **12** |
| Chỉ từ khoá (w = 1) | 27 | 25 | 12 |

- Kết hợp đúng top-1 nhiều hơn từng cách riêng (31 so với 27): tiếng Việt 9/9, trùng tên 6/6, nhiều nghĩa 5/5; câu mô tả 3/5.
- Với ngưỡng tạm, 4 khái niệm có trong thư viện bị từ chối dù top-1 đúng (ví dụ câu mô tả chỉ có điểm ngữ nghĩa). Ngưỡng 0,45 không hợp với w = 0, vì điểm thuần ngữ nghĩa của khái niệm không có cũng vượt 0,45. Trọng số và ngưỡng chọn chính thức ở CV4.5.

## 16. Chọn trọng số và ngưỡng (CV4.5, 2/12)

Script [`rq1-tune.js`](../../experiments/run/rq1-tune.js) (`npm --prefix server run rq1-tune`) chỉ dùng **phần chỉnh tham số** (46 khái niệm: 34 có, 12 không có), dò w = 0–1 (bước 0,05) × ngưỡng 0,20–0,90 (bước 0,01), tổng 1491 bộ. Tiêu chí: (tỉ lệ chọn đúng khái niệm có + tỉ lệ từ chối đúng khái niệm không có) / 2. Kết quả: [`rq1-tune.json`](../../experiments/results/rq1-tune.json).

| Cách | w | Ngưỡng | Top-1 | Chọn đúng | Từ chối đúng | Tiêu chí |
| --- | --- | --- | --- | --- | --- | --- |
| Chỉ ngữ nghĩa | 0 | 0,57 | 79,4% | 55,9% | 100% | 77,9% |
| Chỉ từ khoá | 1 | 0,29 | 79,4% | 79,4% | 100% | 89,7% |
| **Kết hợp (chọn)** | **0,3** | **0,47** | **91,2%** | **85,3%** | **100%** | **92,6%** |

- **Độ nhạy:** w = 0,2–0,4 đều đạt 91–93%; với w = 0,3, ngưỡng lệch ±0,04 còn 88–91%. Phần chỉnh tham số nhỏ (46 khái niệm) nên chỉ có một điểm đạt cao nhất; kết quả chính thức xem trên phần đánh giá (CV8.1).
- **5 khái niệm còn sai:** *piglet* (top-1 là *bird*), *tủ chén* (đúng *cupboard* nhưng 0,43 < ngưỡng), 2 câu mô tả dưới ngưỡng (*elephant* 0,445, *mirror*), 1 câu mô tả chọn nhầm *book* thay cho *school bag* (0,526 so với 0,517). Đều là chỗ từ khoá không giúp được và điểm ngữ nghĩa sát nhau.
- Tham số đã đưa vào `DEFAULT_PARAMS` trong [`hybridSearch.js`](../../server/src/services/retrieval/hybridSearch.js).

## 17. Đánh giá RQ1 sơ bộ và mốc M3 (CV4.6, 2/12)

Script [`rq1-eval.js`](../../experiments/run/rq1-eval.js) (`npm --prefix server run rq1-eval`) so sánh 5 cách, mỗi cách dùng ngưỡng chọn trên phần chỉnh tham số. Mặc định chạy trên phần chỉnh tham số; phần đánh giá bị chặn, chỉ chạy ở CV8.1 bằng `--split test --final`. Kết quả sơ bộ: [`rq1-eval-tune.json`](../../experiments/results/rq1-eval-tune.json).

| Cách | Top-1 | Top-3 | Chọn đúng | Nhận ra không có |
| --- | --- | --- | --- | --- |
| Chỉ từ khoá | 79,4% | 91,2% | 79,4% | 100% |
| Chỉ ngữ nghĩa (mô tả đầy đủ) | 79,4% | 94,1% | 55,9% | 100% |
| **Kết hợp (mô tả đầy đủ)** | **91,2%** | **100%** | **85,3%** | **100%** |
| Chỉ ngữ nghĩa (tên đơn lẻ) | 55,9% | 70,6% | 44,1% | 100% |
| Kết hợp (tên đơn lẻ) | 94,1% | 97,1% | 85,3% | 100% |

- **Sơ bộ:** kết hợp tốt hơn từng cách riêng. Đây là số trên chính phần đã dùng để chọn tham số nên còn lạc quan; số chính thức ở CV8.1.
- **Điều bất ngờ:** kết hợp với vector tên đơn lẻ có top-1 cao hơn (94,1% so với 91,2%), dù ngữ nghĩa tên đơn lẻ một mình kém hẳn.
- **Dò thêm tham số cho vector tên đơn lẻ** (`npm --prefix server run rq1-tune -- --kind name`, kết quả [`rq1-tune-name.json`](../../experiments/results/rq1-tune-name.json)): w = 0,3, ngưỡng 0,57, tiêu chí **92,6%, bằng đúng** vector mô tả đầy đủ (cùng chọn đúng 85,3%, cùng từ chối đúng 100%). Nhưng vector tên đơn lẻ nhạy hơn nhiều: ngưỡng lệch ±0,04 còn 81–88% (mô tả đầy đủ: 88–91%); w lệch ±0,1 còn 87–91% (mô tả đầy đủ: 91–93%).
- **Quyết định (2/12):** giữ **vector mô tả đầy đủ** (w = 0,3, ngưỡng 0,47) vì tiêu chí bằng nhau mà ổn định hơn, và tìm theo ngữ nghĩa một mình tốt hơn hẳn (dùng khi giáo viên gõ câu mô tả). Phần đánh giá ở CV8.1 vẫn báo cả hai loại vector.
- Lỗi của mình khi viết script: tệp kết quả ban đầu trùng tên `rq1-tune.json` và ghi đè kết quả CV4.5; đã đổi thành `rq1-eval-<phần>.json` và chạy lại cả hai.

**Mốc M3 đạt (2/12):** `npm --prefix server run outline -- "Bài học về in, on, under cho lớp 3" --grade 3 --slides 3` sinh dàn ý (22 giây, 1 lần thử) rồi gắn mỗi vật với một mô hình ([`objectResolver.js`](../../server/src/services/retrieval/objectResolver.js)): trùng tên thì lấy luôn, không trùng mới dùng tìm kết hợp, dưới ngưỡng thì để thẻ chữ (BR09). **Giai đoạn 4 xong.**

## 18. Quyết định cho giai đoạn 5 (2/12)

Người dùng chốt:

1. **Tỉ lệ vật:** giữ kích thước thật; vật được đặt quá nhỏ so với vật mốc thì phóng to tới mức tối thiểu (khoảng 25% chiều lớn nhất của vật mốc) để học sinh nhìn rõ, miễn vẫn vừa chỗ đặt.
2. **Vật bị che với *behind*:** đặt lệch sang bên để ló ra một phần sau vật mốc, camera nhìn chéo từ trên xuống.
3. **Không vừa chỗ đặt (CV5.4):** thu nhỏ vật được đặt cho vừa và ghi cảnh báo; phải thu nhỏ hơn 4 lần thì vẫn dựng cảnh nhưng báo "cảnh không hợp lý", gợi ý giáo viên đổi vật.

Mặc định Claude đề xuất (chưa hỏi, đổi được):

- **Hệ quy chiếu theo người xem** (docs/06, mục 4.3): camera đặt phía +Z nhìn về −Z; *in front of* = phía +Z của vật mốc, *behind* = phía −Z, *next to* = trái hoặc phải (trục X), *between* = ba vật xếp theo trục X. Quy ước toạ độ đã có ở [docs/04](../04-thiet-ke-json.md), mục 3, nên CV5.1 chỉ cần bổ sung phần này.
- **Mô-đun sắp xếp cảnh đặt ở `shared/`** để server dùng khi sinh bài và chấm RQ2, client dùng lại khi đổi giới từ (F35) hoặc kéo vật (F37) mà không phải gọi server.
- **Hiển thị cho mốc M4:** thêm một trang thử trên client (nhập mô tả → xem các slide 3D), làm trước giao diện đầy đủ của giai đoạn 6.
- **Bộ dữ liệu RQ2:** `experiments/data/rq2-scenes.json`, đặt cùng chỗ với bộ RQ1, RQ3 (đã sửa đường dẫn ở docs/01).

## 19. Quy ước hệ quy chiếu của cảnh (CV5.1, 2/12)

- Tài liệu mới [docs/10](../10-thiet-ke-sap-xep-canh.md): hệ toạ độ, hộp bao trong cảnh, vùng đặt vật, hướng nhìn và vị trí của 7 giới từ, các hằng số khoảng hở, tỉ lệ, camera. Các mục luật đặt vật sẽ bổ sung ở CV5.2–CV5.7.
- Code [`shared/layout/frame.js`](../../shared/layout/frame.js): hướng giới từ, hằng số, hàm hộp bao `worldBox` (có xoay), vùng đặt vật `placementBox`, khoảng hở `gapBetween`.
- Kiểm tra lại thư viện: cả 91 mô hình có gốc đúng ở tâm đáy (lệch 0 mm), và mọi vùng đặt vật nằm trong hộp bao của mô hình.
- Lõi sắp xếp cảnh đặt ở `shared/layout/`; `server/src/services/layout/` (như thiết kế ở docs/08) sẽ chỉ bọc lõi để nạp thư viện và phục vụ `POST /api/layout`.

## 20. Luật đặt vật cho 6 giới từ (CV5.2, 2/12)

[`place.js`](../../shared/layout/place.js), bảng luật ở [docs/10](../10-thiet-ke-sap-xep-canh.md), mục 4. Vật mốc ở gốc toạ độ; vật được đặt được tính tỉ lệ (phóng to vật nhỏ, thu nhỏ khi không vừa, cảnh báo) rồi đặt theo giới từ.

- Thêm hằng số `MAX_GROW = 3` (Claude tự thêm): phóng to vật nhỏ tối đa 3 lần, để bút chì cạnh hươu cao cổ không thành cây bút dài 1 m.
- *in* phân biệt **ngăn có trần** (giá sách: vật phải vừa cả chiều cao) và **lòng hở** (hộp, bát, cặp: ít nhất nửa vật nằm trong lòng).
- Chạy trên mọi cặp vật của thư viện:

| Giới từ | Số cảnh | Phóng to | Thu nhỏ | Báo không hợp lý |
| --- | --- | --- | --- | --- |
| *in* | 630 | 126 | 424 | 178 |
| *on* | 1980 | 672 | 822 | 180 |
| *under* | 900 | 265 | 580 | 224 |
| *in front of*, *behind*, *next to* | 8190 mỗi giới từ | 1511 | 0 | 0 |

  Các cặp không hợp lý phần lớn là cặp vô lý (con voi trong cái cốc); dàn ý thật do LLM sinh ít gặp. Chưa xem cảnh bằng hình: làm ở CV5.10.

## 21. Luật cho *between* (CV5.3, 2/12)

`placeBetween` trong [`place.js`](../../shared/layout/place.js), bảng luật ở [docs/10](../10-thiet-ke-sap-xep-canh.md), mục 5: ba vật một hàng ngang theo trục X, vật được đặt ở giữa (gốc toạ độ), hai vật mốc hai bên, mỗi bên cách một khoảng hở. Vật được đặt chỉ được phóng to theo vật mốc lớn hơn, không bị thu nhỏ. Thêm `placeRelation` gọi đúng luật cho cả 7 giới từ từ một quan hệ trong dàn ý. Kiểm thử trên khoảng 1100 bộ ba vật của thư viện: luôn trái – giữa – phải, không chạm nhau, cùng đứng trên sàn.

## 22. Xử lý khi không đặt được (CV5.4, 2/12)

Bảng ở [docs/10](../10-thiet-ke-sap-xep-canh.md), mục 6. Bộ sắp xếp cảnh không còn báo lỗi: mỗi cảnh có trạng thái `ok` / `shrunk` / `unreasonable` / `fallback` và cảnh báo tiếng Việt cho giáo viên.

- *on* vật chưa đo mặt đỡ (69/91 mô hình): đặt lên nóc hộp bao (*cat on the box*).
- *in*, *under* vật không có lòng chứa, gầm: tạm đặt bên cạnh, khuyên giáo viên đổi vật hoặc giới từ (Claude chọn cách này để slide luôn có hình; trước đây báo lỗi).
- Chạy mọi cặp vật × *in, on, under*: không có lỗi; `fallback` chỉ xảy ra đúng khi vật mốc thiếu vùng đặt vật.

## 23. Kiểm tra chồng lấn (CV5.5, 2/12)

[`overlap.js`](../../shared/layout/overlap.js), mô tả ở [docs/10](../10-thiet-ke-sap-xep-canh.md), mục 7. So hộp bao, nhưng bỏ qua phần giao nằm trong **khoảng trống** của vật (lòng chứa, gầm, phía trên mặt đỡ), vì hộp bao của bàn, hộp bao cả chỗ trống. Hơn 49 nghìn cảnh do bộ sắp xếp tạo ra không có chồng lấn; các cảnh cố ý sai đều bị phát hiện.

## 24. Kiểm tra quan hệ không gian (CV5.6, 2/12)

[`relations.js`](../../shared/layout/relations.js), định nghĩa 7 giới từ bằng hộp bao ở [docs/10](../10-thiet-ke-sap-xep-canh.md), mục 8; viết độc lập với luật đặt vật để chấm RQ2.

- Kiểm tra chéo trên mọi cặp vật × 6 giới từ: mỗi cảnh thoả **đúng** giới từ đã dùng và không thoả giới từ khác; cảnh tạm đặt bên cạnh bị chấm sai với giới từ gốc; 1144 bộ ba *between* đều đúng.
- Kiểm tra chéo tìm ra 2 lỗi, đã sửa: luật đặt vật làm tròn tỉ lệ lên (18 vật vượt lòng chứa một chút); hàm kiểm tra chấm nhầm *under* với vật dẹt trên vật dẹt (51 cảnh).
- Lưu ý cho RQ2: kiểm tra chéo này chỉ chứng minh hai phần **khớp nhau** trên định nghĩa bằng hộp bao; RQ2 vẫn cần người đánh giá xem cảnh có **trông** đúng giới từ không.

## 25. Tự chọn góc camera (CV5.7, 2/12)

[`camera.js`](../../shared/layout/camera.js), mô tả ở [docs/10](../10-thiet-ke-sap-xep-canh.md), mục 9. Camera đủ xa để hình cầu bao cảnh nằm trọn khung (BR11: đạt ở mọi cảnh thử); góc mặc định theo giới từ (*under* thấp 15°, *in* cao 45°, còn lại 30°); nếu vật được đặt bị che thì thử 12 góc khác, lấy góc làm vật lộ nhiều nhất.

- Lần đo đầu: cả 180 cảnh *under* bị tính che hoàn toàn, vì vùng gầm đo ở phần giữa nên phần chân bàn bị coi là đặc. Sửa: khi tính bị che, coi chân bàn, chân ghế là mảnh; phía trước ngăn giá sách và phía trước mặt ghế là mở.
- Kết quả: *on, in front of, next to* lộ hoàn toàn 100%; *in* không có cảnh nào lộ < 50%; *under* chỉ còn vật dưới gầm giường (gầm 9–14 cm, đã bị báo không hợp lý) bị che.

## 26. Bộ dữ liệu RQ2 (CV5.8, 2/12)

- [`rq2-scenes.json`](../../experiments/data/rq2-scenes.json): 70 cảnh = 7 giới từ × (7 cảnh `common` + 3 cảnh `size`). Mọi vật có trong thư viện; vật mốc của *in, on, under* đều có vùng đặt vật, nên không có cảnh tạm đặt bên cạnh.
- [`rq2-rubric.md`](../../experiments/data/rq2-rubric.md): 5 chỉ số tự động (chính: B1 đúng quan hệ theo `checkRelation`) và chấm tay trên ảnh chụp từ camera mặc định (0–2 điểm, ít nhất 2 người chấm); điều kiện mốc M4: giới từ đạt khi ≥ 8/10 cảnh có điểm trung bình ≥ 1,5.
- Kiểm thử bộ dữ liệu bắt được lỗi soạn của Claude: 5 giới từ chỉ có 2 cảnh `size`; đã thay mỗi giới từ một cảnh (ví dụ *The elephant is on the rug.*, *The cookie is next to the fridge.*).
- Chạy thử chỉ số tự động (sơ bộ, chạy chính thức ở CV8.2): B1 đúng 70/70; 7 cảnh phải thu nhỏ vật, 2 cảnh *unreasonable*; vật được đặt lộ ≥ 50% ở 68/70 cảnh (2 cảnh *under* gầm giường). B1 = 100% là điều đã biết từ kiểm tra chéo ở CV5.6, nên RQ2 dựa chủ yếu vào chấm tay.
