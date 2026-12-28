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

## 3. Làm lại màn hình soạn (10/12)

- **Tham khảo:** CoSpaces Edu (thư viện mô hình, kéo thả vật vào cảnh, nút Play), Assemblr EDU (soạn kéo thả, chế độ soạn đơn giản), Spline; không công cụ nào tự sinh bài từ mô tả và tự xếp vật theo giới từ như Peekaboo. Phác thảo được người dùng duyệt trước khi làm.
- **Bố cục mới** ([`EditorPage.jsx`](../../client/src/pages/EditorPage.jsx)): slide thu nhỏ có ảnh vật và nhãn giới từ ([`SlideRail.jsx`](../../client/src/editor/SlideRail.jsx)); ở giữa là cảnh kiểu sân khấu giống trình chiếu, câu mẫu tô màu và hàng nút giới từ; bấm vào vật thì hiện thanh công cụ nổi (Đổi, di chuyển, xoay, phóng to), lưới chỉ hiện khi đang chỉnh; khung phải gồm các mục thu gọn được: Nội dung chữ, Vật trong cảnh, Thư viện vật ([`LibraryPanel.jsx`](../../client/src/editor/LibraryPanel.jsx)) — kéo mô hình thả lên vật trong cảnh hoặc chọn vật rồi bấm mô hình để thay; nút *Xem như học sinh* mở trình chiếu ngay tại chỗ.
- **Phông chữ** Nunito dùng chung cho cả ứng dụng.
- **Thử** (CSDL tạm, đã xoá): chọn vật, thay bằng thư viện, thả `cat` lên quả bóng (giả lập kéo thả), chế độ di chuyển có lưới, *Xem như học sinh*, màn hình điện thoại. Chưa thử kéo thả bằng chuột thật.
