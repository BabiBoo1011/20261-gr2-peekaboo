# Nhật ký tuần 6

Ngày: 28/12/2026 · Liên quan: thêm chức năng sau khi người dùng thấy ứng dụng "đơn giản quá, chưa có không gian thật mà chỉ là các lát cắt"

## 1. Hướng làm (28/12)

- **Góp ý của người dùng:** mỗi slide chỉ là một cảnh 2–3 vật trên sàn trống, chưa thấy ứng dụng được gì.
- **Đã đề xuất 3 hướng:** phông phòng theo chủ đề; bài tập kéo thả có tự chấm; cả bài trong một căn phòng.
- **Quyết định:** người dùng chọn không cần quan tâm hạn, cũng không cần chia tiến độ, làm được chức năng nào thì làm luôn. Đã làm cả 3.

## 2. Bài tập "đặt vật đúng chỗ" (F37)

- Khi trình chiếu, nút **✋ Tự đặt vật** dời vật được đặt ra xa và hiện câu yêu cầu. Học sinh bấm giữ vật rồi kéo: vật đi trên sàn, gặp mặt bàn, lòng hộp thì đứng lên đó. Thả tay là hệ thống tự chấm.
- **Cách chấm:** chạy hàm kiểm tra quan hệ với cả 7 giới từ để biết vật **đang** ở quan hệ nào. Sai thì nói lại bằng chính câu đó (*Bây giờ: The cat is next to the chair*), để trẻ so với câu yêu cầu.
- **Thêm sau khi thử:**
  - vòng tròn dưới chân vật khi kéo, vì nhìn từ trên xuống, vật ở xa phía sau trông giống như đang đứng trên nóc;
  - "nam châm" kéo vật vào giữa gầm, lòng hộp, mặt bàn, vì mèo thả hơi lệch dưới gầm ghế bị chấm là chạm chân ghế.
- Chi tiết: docs/10 mục 11. Kiểm thử: [`layoutSpatial.test.js`](../../server/tests/layoutSpatial.test.js), 6 kiểm thử. Trong đó có kiểm thử mọi cảnh do bộ sắp xếp tạo ra phải được nhận ra đúng một giới từ.
- **Ý nghĩa nghiên cứu:** có thể thêm câu hỏi thực nghiệm về độ khớp giữa chấm tự động và chấm của người (học sinh kéo, giáo viên chấm), nếu làm thử nghiệm người dùng.

## 3. Phông phòng theo chủ đề và cả bài trong một phòng

- **Phông phòng:** mỗi slide là một góc phòng có tường, sàn, cửa sổ, đồ trang trí theo chủ đề. Lớp học có bảng đen viết giới từ của slide. Áp dụng cho cả màn hình trình chiếu và màn hình soạn.
- **Một phòng cho cả bài** (nút 🏠, mặc định bật, nhớ lựa chọn trên máy): các slide là các góc của cùng một phòng; chuyển slide thì camera bay sang góc bên cạnh. Đứng ở một góc vẫn thấy đồ của các slide khác, ví dụ góc "con mèo dưới ghế" thấy cái bàn có quyển sách của slide trước. Bấm vào vật của góc khác thì chuyển sang slide đó.
- Chi tiết: docs/10 mục 12.

## 4. Thử

- Thử trên CSDL tạm `peekaboo_scratch` (đã xoá sau khi thử), dùng 4 bài mẫu.
- **Kéo thả bằng chuột** (công cụ kéo của trình duyệt):
  - *on the bookcase*: thả lên nóc giá sách → khen;
  - *next to*: thả xa → nhắc kéo lại gần;
  - *under the chair*: thả lên mặt ghế → nhắc vì mèo chạm vật khác;
  - *in front of the chair*: thả ra phía trước ghế → khen.
- **Phông phòng:** đã xem lớp học, slide nhỏ (quả bóng trong hộp) và slide đồ đạc, ở cả màn hình trình chiếu và màn hình soạn. Đã xem chuyển slide trong một phòng.
- **Kiểm thử server:** 201 kiểm thử, 185 đạt, 16 bỏ qua (cần CSDL tạm), 0 lỗi.
- **Chưa thử:** kéo bằng ngón tay trên điện thoại, máy tính bảng; chủ đề đồ ăn, con vật chưa xem bằng hình (4 bài mẫu không có bài nào thuộc 2 chủ đề này).

## 5. Làm mềm giao diện theo kiểu Canva (28/12)

- **Lý do:** người dùng thấy giao diện vẫn thô cứng, muốn mềm mại như Canva.
- **Hệ màu, hình khối** ([`index.css`](../../client/src/index.css)):
  - màu chính tím Peekaboo `#7b5cff`, đi kèm xanh ngọc `#1fc2b8` trong dải màu chuyển;
  - nền tím rất nhạt thay cho màu kem;
  - nút và thẻ chọn bo tròn hẳn, ô nhập bo 12px, thẻ và khung bo 18–22px;
  - bóng đổ mềm ngả tím, thanh cuộn mảnh.
- **Biểu tượng mới** ([`Logo.jsx`](../../client/src/components/Logo.jsx)): ô màu chuyển có đôi mắt ló lên như chơi ú òa. Thanh trên cùng có ảnh đại diện chữ cái đầu tên.
- **Trang chủ:** dải màu chuyển "Hôm nay cô dạy gì?" có ô gõ mô tả bài học (như ô "Bạn muốn thiết kế gì?" của Canva), gợi ý nhanh, con mèo và gấu bông ló ra hai góc. Gõ xong là sang trang tạo bài với mô tả điền sẵn. Ảnh bìa thẻ bài là một sân khấu nhỏ có sàn màu.
- **Màn hình soạn** ([`EditorPage.jsx`](../../client/src/pages/EditorPage.jsx)), bố cục Canva:
  - thanh màu chuyển trên cùng;
  - cột công cụ (Thư viện, Vật, Chữ) và khung công cụ bên trái, bấm lại mục đang mở thì thu khung;
  - slide nổi trên nền xám, gồm cảnh 3D và câu mẫu trong cùng một tấm;
  - dải slide thu nhỏ nằm ngang ở dưới cùng.
- **Thử:** CSDL tạm (đã xoá). Đã xem đăng nhập, trang chủ, màn hình soạn (cả 3 khung, chọn vật hiện thanh công cụ), bấm gợi ý sang trang tạo bài có điền sẵn mô tả. Thanh trên cùng giữ một hàng ở màn hình rộng 1024px.
- **Chưa xem kỹ bằng hình:** trang tạo bài, trang thư viện, màn hình hẹp. Màn hình trình chiếu giữ giao diện trẻ em riêng.
