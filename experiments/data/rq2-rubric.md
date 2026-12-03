# Thang chấm RQ2

Liên quan: CV5.8 (soạn), CV8.2 (chạy). Bộ cảnh: [`rq2-scenes.json`](rq2-scenes.json). Bộ sắp xếp cảnh: [docs/10](../../docs/10-thiet-ke-sap-xep-canh.md).

**Câu hỏi RQ2:** Bộ sắp xếp cảnh dựa trên quy tắc có đặt các vật thể **đúng quan hệ không gian** của giới từ không?

**Bộ cảnh:** 70 cảnh = 7 giới từ × 10 cặp vật. Mỗi giới từ có 7 cảnh `common` (cặp vật quen thuộc, cỡ hợp lý) và 3 cảnh `size` (chênh lệch kích thước lớn: bộ sắp xếp phải phóng to hoặc thu nhỏ vật). Mọi vật mốc của *in, on, under* đều có vùng đặt vật cần thiết, nên không có cảnh tạm đặt bên cạnh.

Mỗi cảnh được dựng bằng `placeRelation` (luật đặt vật) và `chooseCamera` (góc camera), không chỉnh tay.

## 1. Chỉ số tự động

| Mã | Chỉ số | Cách tính |
| --- | --- | --- |
| B1 | Đúng quan hệ | `checkRelation(...).ok` ([docs/10](../../docs/10-thiet-ke-sap-xep-canh.md), mục 8): mọi điều kiện hộp bao đúng và không chồng lấn. Chỉ số chính |
| B2 | Có chồng lấn | `findOverlaps` (mục 7) trả về ít nhất một cặp (BR10) |
| B3 | Trạng thái | Tỉ lệ `ok` / `shrunk` / `unreasonable` (mục 6) |
| B4 | Vật được đặt lộ rõ | Độ lộ của vật được đặt từ camera mặc định ≥ 0,5 (mục 9) |
| B5 | Thấy đủ mọi vật | Mọi góc hộp bao nằm trong khung hình (BR11) |

Chia theo giới từ và theo nhóm `common` / `size`.

**Giới hạn:** B1 dùng định nghĩa bằng hộp bao, cùng người viết với luật đặt vật (dù viết độc lập), nên B1 cao chưa đủ chứng minh cảnh **trông** đúng. Vì vậy cần chấm tay (mục 2).

## 2. Chấm tay

**Ảnh chấm:** chụp mỗi cảnh từ camera mặc định (khung 16:9), không có chữ câu mẫu trên ảnh. Trộn thứ tự 70 ảnh.

**Người chấm:** sinh viên và ít nhất một người khác (thầy hướng dẫn, bạn cùng lớp hoặc giáo viên tiếng Anh). Người chấm được cho xem câu mẫu tiếng Anh và ảnh, trả lời câu hỏi:

> Ảnh có thể hiện đúng câu này không?

| Điểm | Mô tả | Ví dụ |
| --- | --- | --- |
| 2 | Đúng, nhìn là thấy ngay | Con mèo nằm rõ dưới gầm bàn |
| 1 | Đúng nhưng phải nhìn kỹ: vật bị che một phần, vật quá nhỏ hoặc to bất thường, góc nhìn khó | Con gà con sau hươu cao cổ chỉ ló ra một chút |
| 0 | Sai, hoặc không nhận ra quan hệ | Quả táo trông như lơ lửng cạnh bàn chứ không ở trên |

Người chấm ghi thêm (không bắt buộc) lý do khi cho điểm 0 hoặc 1.

## 3. Báo cáo

| Chỉ số | Cách báo cáo |
| --- | --- |
| Tỉ lệ đúng (tự động) | B1 theo giới từ, theo nhóm |
| Tỉ lệ đúng (người chấm) | Tỉ lệ cảnh điểm 2; tỉ lệ cảnh điểm ≥ 1; điểm trung bình theo giới từ |
| Mức thống nhất giữa người chấm | Tỉ lệ cảnh hai người cho cùng điểm (và hệ số Cohen's kappa nếu đủ người) |
| So tự động với người | Bảng 2 × 2: B1 đúng/sai × người chấm ≥ 1 / 0; xem các cảnh hai bên không khớp |
| Mốc M4 | Đúng ≥ 6/7 giới từ: giới từ được coi là đạt khi ít nhất 8/10 cảnh có điểm người chấm trung bình ≥ 1,5 |

Bảng kết quả dự kiến (CV8.2):

| Giới từ | B1 tự động | Người chấm: điểm 2 | Điểm trung bình | Chồng lấn | Lộ rõ |
| --- | --- | --- | --- | --- | --- |
| *in* | | | | | |
| *on* | | | | | |
| *under* | | | | | |
| *in front of* | | | | | |
| *behind* | | | | | |
| *next to* | | | | | |
| *between* | | | | | |
