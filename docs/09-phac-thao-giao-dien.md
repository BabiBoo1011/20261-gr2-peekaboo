# Phác thảo giao diện

Liên quan: CV2.5 (giai đoạn 2). Đây là bản phác thảo thô (wireframe): chỉ có bố cục và thành phần, chưa có màu sắc. Chữ đỏ trên hình là ghi chú (mã chức năng ở [docs/01](01-mo-ta-du-an.md), mục 6), không phải giao diện thật.

**Tệp gốc:** `docs/images/drawio/ui-0X-....drawio`, mở bằng extension Draw.io Integration trong VS Code để sửa. Ảnh trong tài liệu này (`docs/images/png/ui-0Xx-....png`) được xuất từ các tệp đó; sửa tệp gốc thì cần xuất lại ảnh.

## 1. Sơ đồ chuyển màn hình

```mermaid
flowchart LR
    Login["0a. Đăng nhập"] <--> Register["0b. Đăng ký"]
    Login --> List["Màn hình 1 – Danh sách bài giảng"]
    Register --> List
    List -- "Tạo bài giảng" --> Create["Màn hình 2 – Tạo bài giảng"]
    Create -- "Sinh xong" --> Edit["Màn hình 3 – Soạn slide"]
    List -- "Mở" --> Edit
    Edit -- "Trình chiếu" --> Present["Màn hình 4 – Trình chiếu"]
    List -- "Trình chiếu" --> Present
    List -- "Menu Thư viện" --> Library["Màn hình 5 – Thư viện mô hình"]
    List -- "Menu Tài khoản (QTV)" --> Users["Màn hình 6 – Quản lý tài khoản"]
    List -- "Menu tên tài khoản" --> Password["0d. Đổi mật khẩu"]
    Share["Đường liên kết chia sẻ"] --> Guest["Trang khách xem<br/>(như 4a, không sửa)"]
    Share -- "Mã sai hoặc đã tắt" --> Invalid["4d. Liên kết hết hiệu lực"]
```

Chưa đăng nhập thì mọi đường dẫn (trừ đường liên kết chia sẻ) đều chuyển về trang đăng nhập.

**Thanh trên cùng** dùng chung cho màn hình 0d, 1, 2, 5, 6: logo, menu *Bài giảng* / *Thư viện*, tên tài khoản kèm menu *Đổi mật khẩu* (F03), *Đăng xuất* (F02). Quản trị viên thấy thêm menu *Tài khoản* (F43). Màn hình 3 có thanh riêng; màn hình 4 không có thanh; trang đăng nhập, đăng ký chỉ có logo.

## 2. Màn hình 0: Tài khoản

**0a. Đăng nhập**

![Đăng nhập](images/png/ui-00a-dang-nhap.png)

| Thành phần | Mô tả | Chức năng |
| --- | --- | --- |
| Email, mật khẩu | Đăng nhập; thành công thì sang màn hình 1 | F02 |
| Liên kết *Đăng ký* | Sang trang 0b | F01 |

**0b. Đăng ký**

![Đăng ký](images/png/ui-00b-dang-ky.png)

| Thành phần | Mô tả | Chức năng |
| --- | --- | --- |
| Tên hiển thị, email, mật khẩu, nhập lại mật khẩu | Chỉ tạo tài khoản giáo viên; quản trị viên được tạo sẵn (CV6.1) | F01 |
| Nút *Đăng ký* | Tạo tài khoản, tự đăng nhập, sang màn hình 1; mật khẩu lưu dạng bcrypt | F01, NFR03 |

**0c. Các thông báo lỗi**

![Thông báo lỗi](images/png/ui-00c-thong-bao-loi.png)

| Trường hợp | Thông báo | Mã lỗi API |
| --- | --- | --- |
| Sai email hoặc mật khẩu | *Email hoặc mật khẩu không đúng.* (không nói rõ sai ô nào, để không dò được email đã đăng ký) | 401 `UNAUTHORIZED` |
| Tài khoản bị khoá | *Tài khoản đã bị khoá. Hãy liên hệ quản trị viên.* | 403 `ACCOUNT_LOCKED` |
| Email đã đăng ký | *Email này đã được đăng ký.* | 409 `CONFLICT` |
| Mật khẩu nhập lại không khớp | Hiện ngay dưới ô, kiểm tra ở client trước khi gửi | 400 `VALIDATION_ERROR` |

Lỗi chung hiện ở khung đỏ đầu biểu mẫu; lỗi của từng ô hiện ngay dưới ô đó.

**0d. Đổi mật khẩu**

![Đổi mật khẩu](images/png/ui-00d-doi-mat-khau.png)

Mở từ menu tên tài khoản; nhập mật khẩu hiện tại, mật khẩu mới và nhập lại (F03, *Could*; `PUT /api/auth/password`).

## 3. Màn hình 1: Danh sách bài giảng

![Danh sách bài giảng](images/png/ui-01a-co-bai-giang.png)

| Thành phần | Mô tả | Chức năng |
| --- | --- | --- |
| Ô tìm | Tìm theo tiêu đề | F20 |
| Nút *Tạo bài giảng* | Sang màn hình 2 | F10 |
| Thẻ bài giảng | Ảnh slide đầu, tiêu đề, khối lớp, số slide, thời gian sửa; bấm vào thẻ để mở màn hình 3 | F20 |
| Nhãn *Đang chia sẻ* | Hiện khi bài giảng đang bật chia sẻ | F31 |
| Menu `⋮` | Mở để soạn, Trình chiếu, Chia sẻ, Xoá | F20, F30, F31 |

Trạng thái rỗng (chưa có bài giảng nào): dòng hướng dẫn và nút *Tạo bài giảng đầu tiên*.

![Trạng thái rỗng](images/png/ui-01b-trang-thai-rong.png)

## 4. Màn hình 2: Tạo bài giảng

**2a. Nhập mô tả**

![Nhập mô tả](images/png/ui-02a-nhap-mo-ta.png)

| Thành phần | Mô tả | Chức năng |
| --- | --- | --- |
| Ô mô tả | Mô tả nội dung bài học bằng lời | F10 |
| Gợi ý | Bấm để điền sẵn câu mẫu | F10 |
| Khối lớp, số slide | Lớp 1–5; 1–10 slide | F10, BR01 |
| Nút *Tạo bài giảng* | Gửi yêu cầu, sang trạng thái 2b | F11–F13 |

**2b. Đang sinh**

![Đang sinh](images/png/ui-02b-dang-sinh.png)

| Thành phần | Mô tả | Chức năng |
| --- | --- | --- |
| 3 bước | *Sinh dàn ý → Tìm mô hình 3D → Dựng cảnh 3D*; ✓ đã xong, ⏳ đang chạy, ○ chưa chạy | F14 |
| Thanh tiến trình | Kèm thời gian ước tính 30–60 giây | F14 |
| Khi xong | Tự chuyển sang màn hình 3 | |

**2c. Lỗi**

![Lỗi](images/png/ui-02c-loi.png)

| Thành phần | Mô tả | Chức năng |
| --- | --- | --- |
| Thông báo lỗi | Không sinh được dàn ý hợp lệ sau 3 lần thử; gợi ý viết rõ hơn, nhắc 7 giới từ hỗ trợ | BR02, BR03 |
| Nút *Sửa mô tả* | Về 2a, giữ nguyên nội dung đã nhập | BR03 |
| Nút *Thử lại* | Gửi lại đúng mô tả cũ | F11 |

## 5. Màn hình 3: Soạn slide

**3a. Soạn slide**

![Soạn slide](images/png/ui-03a-soan-slide.png)

| Vùng | Thành phần | Chức năng |
| --- | --- | --- |
| Thanh trên | Quay lại, tiêu đề bài giảng, trạng thái *Đã lưu*, nút *Chia sẻ*, nút *Trình chiếu* | F30, F31 |
| Cột trái | Danh sách slide thu nhỏ; kéo thả đổi thứ tự; thêm, xoá (tối đa 10) | F25, BR01 |
| Giữa | Khung 3D xoay, phóng to; bấm vào vật để chọn; kéo, xoay vật (nếu kịp); nút về góc mặc định | F22, F24 |
| Cột phải | Tiêu đề, câu mẫu kèm phát âm, từ vựng (nghĩa tiếng Việt lấy từ thư viện) | F21, F27 |
| Cột phải | Danh sách vật kèm nút *Đổi mô hình*; vật chưa có mô hình hiện ⚠ và thẻ chữ thay thế | F23, BR09 |
| Cột phải | Quan hệ: chọn giới từ (chỉ 7 giới từ), cảnh tự sắp xếp lại | BR02 |
| Cột phải | Nút *Sinh lại slide này* | F26 |

**3b. Hộp thoại đổi mô hình**

![Đổi mô hình](images/png/ui-03b-doi-mo-hinh.png)

3 mô hình gợi ý kèm điểm tương đồng (từ tìm kiếm kết hợp), ô tìm trong toàn bộ thư viện, lựa chọn dùng thẻ chữ thay thế (F23, BR09).

**3c. Hộp thoại chia sẻ**

![Chia sẻ](images/png/ui-03c-chia-se.png)

Công tắc bật, tắt chia sẻ; đường liên kết kèm nút *Sao chép*; tắt chia sẻ thì đường liên kết cũ hết hiệu lực (F31, BR05).

## 6. Màn hình 4: Trình chiếu

**4a. Trình chiếu**

![Trình chiếu](images/png/ui-04a-trinh-chieu.png)

| Thành phần | Mô tả | Chức năng |
| --- | --- | --- |
| Cảnh 3D toàn màn hình | Kéo để xoay, cuộn hoặc chụm ngón tay để phóng to | F33 |
| Nút ↺ | Về góc nhìn mặc định | BR11 |
| ‹ › và số trang | Chuyển slide bằng nút hoặc phím mũi tên; ✕ hoặc Esc để thoát | F30 |
| Câu mẫu, nghĩa, nút 🔊 | Đọc câu mẫu | F27 |
| 7 nút giới từ | Bấm giới từ khác: vật di chuyển tới vị trí mới, câu đổi theo | F35 |
| Nút *Đố vui* | Sang trạng thái 4c | F36 |

Trang khách xem qua đường liên kết (F32) dùng chung giao diện này.

**4b. Bấm vào vật**

![Bấm vào vật](images/png/ui-04b-bam-vao-vat.png)

Bấm vào vật: vật được viền đậm, bong bóng hiện từ tiếng Anh, nghĩa tiếng Việt và nút phát âm (F34).

**4c. Đố vui**

![Đố vui](images/png/ui-04c-do-vui.png)

Vật được đặt theo một giới từ ngẫu nhiên; người xem chọn 1 trong 4 câu, hệ thống báo đúng, sai ngay; không lưu kết quả (F36).

**4d. Liên kết chia sẻ hết hiệu lực**

![Liên kết hết hiệu lực](images/png/ui-04d-lien-ket-het-hieu-luc.png)

Khách mở đường liên kết có mã sai hoặc bài giảng đã tắt chia sẻ: `GET /api/shared/:shareCode` trả 404, trang báo không mở được bài giảng (BR05).

## 7. Màn hình 5: Thư viện mô hình

**5a. Thư viện**

![Thư viện](images/png/ui-05a-thu-vien.png)

| Thành phần | Mô tả | Chức năng |
| --- | --- | --- |
| Hàng chủ đề, ô tìm | Lọc theo 5 chủ đề, tìm theo tên tiếng Anh hoặc tiếng Việt | F41 |
| Lưới mô hình | Ảnh xem trước, tên tiếng Anh, tên tiếng Việt | F41 |
| Bảng chi tiết | Khung 3D, chủ đề, kích thước, thẻ, nguồn và giấy phép | F41, NFR04 |
| Phần viền đỏ nét đứt | Chỉ quản trị viên thấy: tải mô hình lên, sửa thông tin, ẩn mô hình, nhãn *Đã ẩn* | F40, F42, BR08 |

**5b. Hộp thoại tải mô hình lên**

![Tải mô hình lên](images/png/ui-05b-tai-mo-hinh.png)

Chọn tệp `.glb` (dưới 2 MB), tên tiếng Anh, tên tiếng Việt, chủ đề, giấy phép, thẻ hai thứ tiếng, nguồn, tác giả; hệ thống tự chuẩn hoá, đo kích thước, tạo ảnh xem trước và vector (F40, BR06).

## 8. Màn hình 6: Quản lý tài khoản

**6a. Danh sách tài khoản**

![Danh sách tài khoản](images/png/ui-06a-danh-sach-tai-khoan.png)

| Thành phần | Mô tả | Chức năng |
| --- | --- | --- |
| Menu *Tài khoản* | Chỉ quản trị viên thấy | F43 |
| Ô tìm, lọc trạng thái | Tìm theo tên hoặc email; lọc *Đang hoạt động* / *Bị khoá* | F43 |
| Bảng tài khoản | Tên hiển thị, email, vai trò, ngày tạo, trạng thái | F43 |
| Nút *Khoá* / *Mở khoá* | Không có cho tài khoản quản trị viên (không tự khoá mình) | F43, F02 |

**6b. Xác nhận khoá**

![Xác nhận khoá](images/png/ui-06b-xac-nhan-khoa.png)

Hộp thoại xác nhận trước khi khoá: giáo viên bị khoá không đăng nhập được, bài giảng vẫn giữ nguyên, mở khoá lại được (`PATCH /api/admin/users/:id`).

## 9. Quyết định giao diện

- Màn hình soạn slide chia 3 cột: danh sách slide, khung 3D, bảng thuộc tính; mọi thay đổi tự lưu.
- Trình chiếu và trang soạn đều có nút về góc nhìn mặc định, vì *behind* và *in front of* tính theo góc nhìn người xem.
- Trang khách xem dùng chung giao diện trình chiếu, ẩn các nút sửa.
- Chức năng chỉ dành cho quản trị viên nằm cùng màn hình thư viện, không tách trang quản trị riêng.
- Thông báo sai đăng nhập không nói rõ sai email hay sai mật khẩu.
- Mật khẩu có ít nhất 8 ký tự (BR12).
- Kích thước khung phác thảo 1366 × 768 (màn hình laptop phổ biến); giao diện bằng tiếng Việt (NFR05).

## 10. Đường dẫn trong ứng dụng (giai đoạn 6)

| Đường dẫn | Màn hình | Ai vào được |
| --- | --- | --- |
| `/login`, `/register` | 0a, 0b | Chưa đăng nhập |
| `/` | 1 – Danh sách bài giảng (quản trị viên chuyển sang `/library`) | Giáo viên |
| `/lessons/new` | 2 – Tạo bài giảng | Giáo viên |
| `/lessons/:id` | 3 – Soạn slide | Giáo viên (chủ bài) |
| `/lessons/:id/present?slide=n` | 4 – Trình chiếu | Giáo viên (chủ bài) |
| `/s/:mã` | Trang khách xem (như 4a, không có nút thoát) hoặc 4d | Mọi người |
| `/library` | 5 – Thư viện; phần quản trị chỉ quản trị viên thấy | Giáo viên, quản trị viên |

Không dùng `/models`, `/previews` cho màn hình vì trùng đường dẫn tệp mô hình và ảnh trên server. Màn hình 0d (đổi mật khẩu) và 6 (quản lý tài khoản) chưa làm (Could).

Khác với phác thảo:

- Khung chữ khi trình chiếu đặt dưới cảnh 3D thay vì đè lên cảnh, để không che vật.
- Soạn slide: thêm chế độ *Di chuyển / Xoay vật / Phóng to* và nút *Sắp xếp lại*; vật bị kéo lệch giới từ thì hiện cảnh báo (dùng hàm kiểm tra quan hệ của CV5.6). Thứ tự slide đổi được bằng kéo thả hoặc nút ↑ ↓.
- Thêm slide: chọn giới từ và các vật trong thư viện; câu mẫu, nghĩa, từ vựng tự ghép.
- Ảnh trên thẻ bài giảng là ảnh xem trước các mô hình ở slide đầu, không phải ảnh chụp cảnh.
