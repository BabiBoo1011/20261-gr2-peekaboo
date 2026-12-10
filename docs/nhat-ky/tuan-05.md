# Nhật ký tuần 5

Ngày: 10–16/12/2026 · Liên quan: làm đẹp giao diện sau giai đoạn 6–7

## 1. Làm đẹp màn hình trình chiếu (10/12)

- **Lý do:** người dùng chạy thử thấy slide sơ sài ở 4 chỗ: cảnh 3D trống trải, giao diện chưa hợp trẻ em, ít nội dung mỗi slide, màn hình soạn thô. Làm lần lượt: phần 1 là màn hình trình chiếu (cũng là trang khách xem), phần 2 là màn hình soạn.
- **Cảnh 3D** ([`LessonScene.jsx`](../../client/src/scene/LessonScene.jsx), kiểu `stage`): sàn lát ô màu kem, cỡ ô theo độ rộng cảnh, mờ dần ra nền trời; bóng đổ mềm dưới vật; bỏ lưới kỹ thuật (màn hình soạn vẫn giữ lưới).
- **Giao diện:** phông Nunito (gói `@fontsource/nunito`, có dấu tiếng Việt, đóng gói kèm ứng dụng nên không cần mạng), chữ to, màu tươi, nút tròn.
- **Nội dung:** câu mẫu tô màu theo vai trò (vật được đặt xanh dương, giới từ cam, vật làm mốc xanh lá), bấm vào từ thì đọc và chọn vật trong cảnh; hàng từ vựng có hình; thêm slide mở đầu (tên bài, các giới từ kèm nghĩa, từ vựng có hình) và slide tổng kết (ôn lại các câu, *Đố vui cả bài* có đếm điểm). Hai slide này chỉ có khi trình chiếu, không lưu trong CSDL. Mở từ màn hình soạn thì vào thẳng slide đang soạn.
- **Thử** (CSDL tạm, đã xoá; 4 bài mẫu): đủ các slide, đổi giới từ, đố vui một slide và cả bài, bấm từ trong câu, màn hình điện thoại; không có lỗi trong console.
- **Chưa làm:** phần 2 (màn hình soạn), chờ người dùng xem phần 1.

## 2. Giọng đọc (10/12)

- **Lý do:** giọng đọc khô khan. Mã cũ lấy giọng tiếng Anh đầu tiên trình duyệt trả về, trên Windows là *David* (giọng nam máy).
- **Sửa** ([`speech.js`](../../client/src/lib/speech.js), [`VoicePicker.jsx`](../../client/src/present/VoicePicker.jsx)): tự chọn giọng dễ thương nhất có trên máy theo thứ tự Ana (Natural, giọng bé gái của Edge) → giọng nữ "Natural" khác → Google US English (Chrome) → Zira; giọng máy cũ được nâng cao độ cho tươi hơn; nút 🎙 khi trình chiếu để chọn giọng, nghe thử, lựa chọn nhớ trong trình duyệt. Trình duyệt không có giọng tự nhiên thì gợi ý mở bằng Edge.
- **Lưu ý:** giọng "Natural" của Edge cần mạng; không có mạng thì Edge tự dùng giọng Windows. Chưa nghe thử được giọng Ana vì khung trình duyệt của Claude chỉ có David, Mark, Zira.
