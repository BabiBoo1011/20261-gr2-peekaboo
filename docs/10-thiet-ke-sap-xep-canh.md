# Thiết kế bộ sắp xếp cảnh 3D

Liên quan: giai đoạn 5 (CV5.1–CV5.7). Tài liệu này ghi các quy ước chung của bộ sắp xếp cảnh; luật đặt vật cho từng giới từ được bổ sung ở các mục sau khi làm CV5.2–CV5.7. Hằng số trong tài liệu có trong code ở [`shared/layout/frame.js`](../shared/layout/frame.js).

## 1. Hệ toạ độ (CV5.1)

Khớp với bước chuẩn hoá mô hình (CV1.3) và cấu trúc cảnh ở [docs/04](04-thiet-ke-json.md), mục 3:

| Quy ước | Giá trị |
| --- | --- |
| Đơn vị | mét |
| Trục đứng | +Y hướng lên, sàn ở y = 0 |
| Mặt trước của mô hình | nhìn về +Z |
| Gốc toạ độ của mô hình | tâm đáy (đã kiểm tra 91/91 mô hình, lệch 0 mm) |
| `position` của vật trong cảnh | vị trí tâm đáy |
| `rotationY` | góc xoay quanh trục đứng, đơn vị **độ**; mặc định 0 (mặt trước nhìn về camera) |
| `scale` | tỉ lệ so với kích thước thật trong `catalog.json` (1 = giữ nguyên) |

**Hộp bao trong cảnh** của một vật có `bbox = [rộng, cao, sâu]`, đặt ở `position = [x, y, z]`, tỉ lệ `s`, `rotationY = 0`:

- x từ x − rộng·s/2 đến x + rộng·s/2
- y từ y đến y + cao·s
- z từ z − sâu·s/2 đến z + sâu·s/2

Xoay khác 0 thì lấy hộp bao (thẳng trục) bao quanh hộp đã xoay.

**Vùng đặt vật** (đo ở CV1.4, lưu ở `placement` của mô hình) đều nằm **giữa** mô hình theo x và z:

| Vùng | Dữ liệu | Ý nghĩa | Dùng cho |
| --- | --- | --- | --- |
| Mặt đỡ | `surface: { y, size: [rộng, sâu] }` | Mặt trên đặt đồ được ở độ cao y | *on* |
| Gầm | `under: { height, size: [rộng, sâu] }` | Khoảng trống từ sàn tới mặt dưới, cao `height` | *under* |
| Lòng chứa | `container: { floorY, rimY, size: [rộng, sâu] }` | Đáy lòng ở `floorY`, miệng (hoặc trần ngăn) ở `rimY` | *in* |

## 2. Hướng nhìn và giới từ (CV5.1)

Giới từ chỉ hướng (*in front of, behind, next to, between*) tính **theo góc nhìn người xem** ([docs/06](06-khao-sat-nghien-cuu-lien-quan.md), mục 4.3), không theo mặt trước riêng của từng vật. Vật mốc luôn có `rotationY = 0`, nên mặt trước của vật mốc cũng là phía người xem.

Camera đặt phía +Z, cao hơn mặt sàn, nhìn chéo từ bên phải (+X) về phía cảnh:

```text
        −Z  (xa người xem)
              [behind]
   [next to] [vật mốc] [next to]     ← trục X: trái (−X) / phải (+X)
            [in front of]
        +Z  (gần người xem)
                         📷 camera: phía +Z, lệch sang +X, nhìn chéo từ trên xuống
```

| Giới từ | Vị trí vật được đặt so với vật mốc | Hướng |
| --- | --- | --- |
| *in* | Trong lòng chứa: đáy vật ở `floorY` | — |
| *on* | Trên mặt đỡ: đáy vật ở `surface.y` | +Y |
| *under* | Trong gầm: đáy vật trên sàn, đỉnh vật thấp hơn `under.height` | −Y |
| *in front of* | Phía trước, cách mặt trước một khoảng hở | +Z |
| *behind* | Phía sau, cách mặt sau một khoảng hở; **lệch sang +X** để ló ra một phần (quyết định 2) | −Z |
| *next to* | Bên phải, cách cạnh phải một khoảng hở (bên trái nếu bên phải bị vướng) | +X |
| *between* | Hai vật mốc ở hai bên (−X và +X), vật được đặt ở giữa | X |

## 3. Kích thước và khoảng hở (CV5.1, quyết định 1 và 3)

| Hằng số | Giá trị | Ý nghĩa |
| --- | --- | --- |
| `GAP_MIN` | 0,05 m | Khoảng hở nhỏ nhất giữa hai vật đặt cạnh nhau |
| `GAP_RATIO` | 0,1 | Khoảng hở = max(`GAP_MIN`, 0,1 × chiều lớn nhất của vật nhỏ hơn) |
| `MIN_VISIBLE_RATIO` | 0,25 | Vật được đặt nhỏ hơn 25% chiều lớn nhất của vật mốc thì phóng to tới mức này (nếu vẫn vừa chỗ đặt) |
| `MAX_GROW` | 3 | Phóng to tối đa 3 lần, để vật nhỏ cạnh vật rất to (bút chì cạnh hươu cao cổ) không thành vật khổng lồ |
| `MAX_SHRINK` | 4 | Phải thu nhỏ quá 4 lần (tỉ lệ < 0,25) mới vừa thì vẫn dựng cảnh nhưng báo "cảnh không hợp lý" |
| `BEHIND_PEEK` | 0,4 | Với *behind*, vật thấp hơn vật mốc được dời sang +X để 40% chiều rộng của vật ló ra khỏi cạnh phải vật mốc |
| `FIT_MARGIN` | 0,9 | Vật phải vừa trong 90% vùng đặt (chừa mép) |
| `CAMERA_ELEVATION_DEG` | 30 | Góc nhìn từ trên xuống của camera |
| `CAMERA_AZIMUTH_DEG` | 25 | Góc lệch của camera sang phía +X |

Thứ tự xử lý tỉ lệ của vật được đặt:

1. Bắt đầu với kích thước thật (`scale = 1`).
2. Quá nhỏ so với vật mốc thì phóng to tới `MIN_VISIBLE_RATIO` (không quá `MAX_GROW` lần).
3. Không vừa vùng đặt (gầm, lòng chứa, mặt đỡ) thì thu nhỏ cho vừa và ghi cảnh báo vào `scene.warnings`.
4. Tỉ lệ cuối < 1 / `MAX_SHRINK` thì ghi thêm cảnh báo "cảnh không hợp lý", gợi ý giáo viên đổi vật.

Chỉ vật được đặt (`subject`) bị đổi tỉ lệ; vật mốc luôn giữ kích thước thật.

## 4. Luật đặt vật cho 6 giới từ hai vật (CV5.2)

Code: [`shared/layout/place.js`](../shared/layout/place.js), hàm `placeTwo`. Vật mốc đứng ở gốc toạ độ, tỉ lệ 1; vật được đặt có tỉ lệ `s` theo mục 3 và kích thước `[w, h, d]` (đã nhân `s`). Vật mốc có kích thước `[W, H, D]`; `g` là khoảng hở (mục 3).

| Giới từ | Cần vùng đặt vật | Vừa chỗ đặt khi (×`FIT_MARGIN` = 0,9) | Vị trí tâm đáy của vật được đặt |
| --- | --- | --- | --- |
| *in* | lòng chứa | w, d vừa đáy lòng; ngăn có trần (miệng thấp hơn đỉnh vật mốc, như giá sách): h vừa chiều sâu lòng; lòng hở phía trên (hộp, bát, cặp): h ≤ 2 × chiều sâu (ít nhất nửa vật nằm trong) | `[0, floorY, 0]` |
| *on* | mặt đỡ | w, d vừa mặt đỡ | `[0, surface.y, 0]` |
| *under* | gầm | w, d vừa gầm; h vừa chiều cao gầm | `[0, 0, 0]` |
| *in front of* | — | — | `[0, 0, D/2 + g + d/2]` |
| *behind* | — | — | `[x, 0, −(D/2 + g + d/2)]`, với x = W/2 + w × (0,4 − 0,5) nếu h ≤ H (ló ra 40% bề rộng), ngược lại x = 0 |
| *next to* | — | — | `[W/2 + g + w/2, 0, 0]` (bên phải người xem) |

- Vật không có mô hình (thẻ chữ thay thế, BR09) dùng kích thước thẻ `[0,4; 0,3; 0,05]` m.
- Vật mốc không có vùng đặt vật cần thiết: xem mục 6.
- Kiểm thử trên **mọi cặp vật** của thư viện (khoảng 28 nghìn cảnh): vật luôn nằm trong vùng đặt vật (*in, on, under*), luôn đúng phía và cách vật mốc ít nhất 5 cm (*in front of, behind, next to*), vật sau luôn ló ra khi thấp hơn vật mốc.

## 5. Luật cho *between* (CV5.3)

Code: hàm `placeBetween` trong [`shared/layout/place.js`](../shared/layout/place.js). Ba vật xếp thành **một hàng ngang theo trục X**, nhìn từ phía người xem:

```text
   [object]  g  [subject]  g  [object2]        (−X  ←  gốc toạ độ  →  +X)
```

| Vật | Vị trí tâm đáy | Tỉ lệ |
| --- | --- | --- |
| Vật được đặt (`subject`) | `[0, 0, 0]` (giữa cảnh) | Phóng to nếu nhỏ hơn 25% chiều lớn nhất của **vật mốc lớn hơn** (tối đa 3 lần); không bị thu nhỏ vì không có vùng đặt vật |
| Vật mốc thứ nhất (`object`) | `[−(w/2 + g₁ + W₁/2), 0, 0]` (bên trái) | 1 |
| Vật mốc thứ hai (`object2`) | `[w/2 + g₂ + W₂/2, 0, 0]` (bên phải) | 1 |

`w` là chiều rộng vật được đặt (đã nhân tỉ lệ), `W₁`, `W₂` là chiều rộng hai vật mốc, `g₁`, `g₂` là khoảng hở mỗi bên (mục 3). Khác với 6 giới từ hai vật, ở đây **vật được đặt** đứng ở gốc toạ độ để cảnh cân đối hai bên.

Hàm `placeRelation(quan hệ, tên vật → mô hình)` gọi đúng luật cho cả 7 giới từ từ một quan hệ trong dàn ý.

## 6. Khi không đặt được (CV5.4)

Bộ sắp xếp cảnh **không bao giờ báo lỗi** với một quan hệ hợp lệ: cảnh luôn được dựng để slide có hình, kèm trạng thái và cảnh báo cho giáo viên (`scene.warnings`).

| Trạng thái (`status`) | Khi nào | Cách xử lý |
| --- | --- | --- |
| `ok` | Vừa chỗ đặt ở kích thước thật hoặc sau khi phóng to | Đặt theo luật mục 4, 5 |
| `shrunk` | Phải thu nhỏ vật được đặt (tỉ lệ 0,25–1) | Thu nhỏ cho vừa, cảnh báo "Đã thu nhỏ …" |
| `unreasonable` | Phải thu nhỏ quá 4 lần (tỉ lệ < 0,25), ví dụ *dog under bed* (gầm cao 9 cm) | Vẫn dựng, cảnh báo thêm "Cảnh không hợp lý … nên đổi vật khác" (quyết định 3) |
| `fallback` | Vật mốc không có **lòng chứa** (*in*) hoặc **gầm** (*under*), ví dụ *in the table*, *under the sofa* | Tạm đặt bên cạnh (*next to*), cảnh báo "Không đặt được … Nên đổi vật hoặc giới từ" |

- *on* vật không có mặt đỡ đã đo (69/91 mô hình, như hộp, sách, con vật): dùng **nóc hộp bao** làm mặt đỡ, rộng bằng hộp bao. Vẫn đúng quan hệ, chỉ ghi chú cho giáo viên.
- Vật mốc là thẻ chữ thay thế được coi như một vật có hộp bao `[0,4; 0,3; 0,05]` m, không có lòng chứa hay gầm.
- Trường hợp cần xử lý xảy ra chủ yếu khi giáo viên **đổi giới từ** trên slide (F35) hoặc **đổi mô hình** (F23); dàn ý do LLM sinh đã được kiểm tra vai trò đặt vật ở CV3.3.
- Hàm trả thêm `placedAs`: giới từ thực sự dùng để đặt (khác giới từ gốc khi `fallback`), để hàm kiểm tra quan hệ (CV5.6) và RQ2 không chấm nhầm.

Thống kê trên mọi cặp vật của thư viện (91 × 90 = 8190 cặp mỗi giới từ):

| Giới từ | `ok` | `shrunk` | `unreasonable` | `fallback` |
| --- | --- | --- | --- | --- |
| *in* | 206 | 246 | 178 | 7560 |
| *on* | 3213 | 2760 | 2217 | 0 |
| *under* | 320 | 356 | 224 | 7290 |

## 7. Kiểm tra chồng lấn (CV5.5, BR10)

Code: [`shared/layout/overlap.js`](../shared/layout/overlap.js), hàm `findOverlaps(scene.objects, mô hình)`.

Hai vật **chồng lấn** khi hộp bao của chúng giao nhau dày hơn 2 mm theo cả ba trục, **trừ khi** phần giao nằm gọn trong một **khoảng trống** của một trong hai vật. Lý do: hộp bao của cái bàn bao cả khoảng trống dưới gầm, của cái hộp bao cả lòng hộp, nên con mèo dưới gầm bàn hay quả bóng trong hộp vẫn "chạm" hộp bao mà không hề xuyên qua vật.

| Khoảng trống | Lấy từ | Ví dụ không tính là chồng lấn |
| --- | --- | --- |
| Lòng chứa | `container` (từ `floorY` tới `rimY`) | Quả bóng trong cái hộp, sách trong ngăn giá sách |
| Gầm | `under` (từ sàn tới `height`) | Con mèo dưới gầm bàn |
| Phía trên mặt đỡ | `surface` (từ `surface.y` lên cao mãi) | Quả táo trên bàn; vật trên nóc giá sách (mặt đỡ thấp hơn gờ nóc) |

- Hai vật chỉ chạm mặt nhau (vật đặt lên nóc, phần giao mỏng hơn 2 mm) không tính là chồng lấn.
- Thẻ chữ thay thế không có khoảng trống. Vật bị xoay thì tạm bỏ qua khoảng trống (kiểm tra chặt hơn).
- Hàm dùng cho: kiểm tra cảnh do bộ sắp xếp tạo ra, chỉ số "tỉ lệ cảnh có vật chồng lấn" của RQ2, và kiểm tra khi giáo viên kéo vật (F37).
- Kiểm thử: hơn 49 nghìn cảnh do bộ sắp xếp tạo ra (mọi cặp vật × 6 giới từ, khoảng 1100 bộ ba *between*) **không có chồng lấn nào**; các cảnh cố ý sai (con mèo xuyên mặt bàn, hai con vật trùng chỗ, quả bóng thò ra ngoài thành hộp) đều bị phát hiện.

## 8. Kiểm tra quan hệ không gian (CV5.6)

Code: [`shared/layout/relations.js`](../shared/layout/relations.js), hàm `checkRelation(quan hệ, scene.objects, mô hình)`. Dùng để **chấm tự động RQ2** và để kiểm tra khi giáo viên **kéo vật** (F37). Định nghĩa chỉ dựa vào hộp bao và vùng đặt vật, **viết độc lập** với luật đặt vật ở mục 4–5, để RQ2 không chấm bài theo đúng công thức đã dùng để đặt.

Ký hiệu: S là hộp bao vật được đặt, A là hộp bao vật mốc; sai số `TOL` = 2 cm; "gần" nghĩa là khoảng hở ≤ max(0,3 m; 0,5 × chiều lớn nhất của vật lớn hơn).

| Giới từ | Các điều kiện (đều phải đúng) |
| --- | --- |
| *in* | Vật mốc có lòng chứa; tâm S (theo x, z) nằm trong đáy lòng; đáy S ở đáy lòng (± TOL); ít nhất nửa chiều cao S thấp hơn miệng |
| *on* | Đáy S ở mặt đỡ (± TOL; chưa đo mặt đỡ thì là nóc A); tâm S nằm trong mặt đỡ |
| *under* | Đỉnh S thấp hơn mặt dưới của A (đỉnh gầm; A không có gầm thì phải được nâng khỏi sàn); tâm S nằm trong mặt bằng của A |
| *in front of* | Cả S ở phía trước mặt trước A (+Z); S và A giao nhau theo X (cùng dải); gần; S không lơ lửng trên A |
| *behind* | Như *in front of*, nhưng ở phía sau (−Z) |
| *next to* | S và A tách nhau theo X (bên trái hoặc bên phải); giao nhau theo Z (cùng hàng); gần; S không lơ lửng trên A |
| *between* | Một vật mốc bên trái, một bên phải của S theo X; cả ba cùng hàng (giao theo Z); S gần cả hai |

Ngoài các điều kiện trên, ba vật **không được chồng lấn** (mục 7). Hàm trả về `{ ok, checks, overlaps }`; `checks` cho biết từng điều kiện đúng hay sai để giải thích lỗi.

**Kiểm tra chéo** trên mọi cặp vật × 6 giới từ (8190 cảnh mỗi giới từ): mỗi cảnh do bộ sắp xếp tạo ra thoả **đúng** giới từ đã dùng để đặt và **không** thoả 5 giới từ còn lại. Cảnh `fallback` (tạm đặt bên cạnh) bị chấm sai với giới từ gốc. Lần kiểm tra chéo đầu tiên tìm ra 2 lỗi, đã sửa:

1. Luật đặt vật làm tròn tỉ lệ lên, làm 18 vật vượt giới hạn lòng chứa một chút → làm tròn xuống.
2. Hàm kiểm tra coi *under* có thể đúng với vật mốc không có gầm đặt trên sàn (51 cảnh vật dẹt trên vật dẹt bị chấm nhầm) → vật mốc không có gầm phải được nâng khỏi sàn.

## 9. Tự chọn góc camera (CV5.7, BR11)

Code: [`shared/layout/camera.js`](../shared/layout/camera.js), hàm `chooseCamera(scene.objects, mô hình, { relation, subject })`, trả về `{ position, target }` cho `scene.camera`.

**Khung hình:** góc nhìn dọc 45°, tỉ lệ khung 16:9 (client phải dùng cùng giá trị). Camera nhìn vào tâm hộp bao của cả cảnh, đặt đủ xa để **hình cầu bao cả cảnh** nằm trọn trong khung, chừa thêm 15%. Vì vậy mọi vật luôn nằm trong khung hình (BR11).

**Góc nhìn** (độ cao so với mặt sàn, góc lệch sang phải +X):

| Giới từ | Góc mặc định | Lý do |
| --- | --- | --- |
| *under* | 15°, lệch 25° | Nhìn thấp để thấy dưới gầm |
| *in* | 45°, lệch 25° | Nhìn cao để thấy vào trong lòng chứa |
| Các giới từ khác | 30°, lệch 25° | Nhìn chéo từ trên xuống (quyết định 2) |

**Thấy rõ quan hệ:** độ lộ của vật được đặt = tỉ lệ trong 9 điểm mẫu của vật (tâm và 8 góc thu vào 80%) không bị vật khác che, xét đường thẳng từ camera tới điểm. Đường thẳng đi qua khoảng trống của vật khác (dưới mặt bàn, trong lòng, phía trên mặt đỡ, phía trước ngăn giá sách) thì không tính là bị che; chân bàn, chân ghế coi là mảnh, không che. Nếu góc mặc định làm vật bị che, thử lần lượt 12 góc khác (đổi góc lệch −45° đến 45°, độ cao 5° đến 60°) và lấy góc làm vật lộ nhiều nhất.

Độ lộ của vật được đặt trên mọi cặp vật (bỏ cảnh `fallback`):

| Giới từ | Số cảnh | Lộ hoàn toàn | Lộ ≥ 50% | Lộ < 50% |
| --- | --- | --- | --- | --- |
| *in* | 630 | 321 | 309 | 0 |
| *on* | 8190 | 8190 | 0 | 0 |
| *under* | 900 | 630 | 0 | 270 |
| *in front of*, *next to* | 8190 mỗi giới từ | 8190 | 0 | 0 |
| *behind* | 8190 | 4994 | 3192 | 4 |

- *in*: vật nằm sâu trong lòng hở (quả bóng trong hộp) chỉ thấy được khoảng nửa từ mọi góc, đúng như thực tế.
- *under*: 270 cảnh lộ < 50% đều là vật dưới gầm giường (giường đơn, giường đôi, giường tầng; gầm cao 9–14 cm); các cảnh này đã bị báo "không hợp lý" ở mục 6.
- *behind*: phần lớn chỉ lộ một phần, đúng theo cách đặt ló ra (quyết định 2).
- Chưa xem bằng hình: kiểm tra trên trình duyệt ở CV5.10.

## 10. Dựng trọn một cảnh và kiểm thử theo giới từ (CV5.9)

Hàm `layoutScene(quan hệ, tên vật → mô hình)` trong [`shared/layout/index.js`](../shared/layout/index.js) ghép các bước: đặt vật (mục 4–6) → chọn camera (mục 9) → tự kiểm tra bằng `checkRelation` (mục 7–8). Trả về `scene` đúng cấu trúc [`scene.schema.json`](../shared/schemas/scene.schema.json), kèm `status`, `placedAs`, `visibility`, `check`. Đây là hàm bước dựng cảnh (CV5.10) và RQ2 sẽ gọi.

**Kiểm thử theo giới từ** ([`layoutPrepositions.test.js`](../server/tests/layoutPrepositions.test.js)); mỗi giới từ có 3 kiểm thử:

| Kiểm thử | Nội dung |
| --- | --- |
| Ví dụ chuẩn | Một cảnh quen thuộc, điều kiện hình học **viết tay** từ số đo trong `catalog.json` (không dùng lại hàm kiểm tra): *book in bookcase*, *apple on table*, *cat under table*, *dog in front of sofa*, *cat behind fridge*, *ball next to chair*, *ball between chair and box* |
| 10 cảnh RQ2 | Đúng cấu trúc JSON, đúng quan hệ, không chồng lấn, không phải tạm đặt bên cạnh, camera thấy đủ mọi vật (BR11), vật được đặt lộ ≥ 50% (trừ ngoại lệ đã biết: vật dưới gầm giường) |
| Dời vật | Dời vật được đặt ra chỗ sai thì hàm kiểm tra phải chấm sai |

Cùng các kiểm thử của từng bước (mục 1–9), toàn bộ kiểm thử của bộ sắp xếp cảnh chạy bằng `cd server; npm run test:layout` (gồm cả kiểm thử bài tập kéo thả ở mục 11).

## 11. Bài tập "đặt vật đúng chỗ" khi trình chiếu (F37)

Học sinh tự kéo vật theo câu (ví dụ *The cat is under the chair.*), hệ thống tự chấm. Mã ở [`shared/layout/spatial.js`](../shared/layout/spatial.js), giao diện ở [`Presenter.jsx`](../client/src/present/Presenter.jsx) (nút *✋ Tự đặt vật*) và [`LessonScene.jsx`](../client/src/scene/LessonScene.jsx) (`DragController`).

| Bước | Cách làm |
| --- | --- |
| Ra đề | `challengeRound` (trong `slideEdit.js`) chọn giới từ đặt được thật (như đố vui), dựng cảnh đúng rồi `challengeStart` dời vật được đặt ra phía trước bên trái, xa đến mức **không thoả giới từ nào**; camera lùi ra để thấy cả chỗ xuất phát |
| Kéo | Tia chiếu từ camera qua con trỏ; `landingPoint` dò các mặt có thể đứng, **từ cao xuống thấp**: mặt đỡ, lòng chứa (dò ở miệng nếu lòng hở, ở đáy nếu ngăn có trần như giá sách); tia cắt mặt phẳng ngang của mặt nào tại điểm nằm trong mặt đó thì vật đứng ở mặt đó, không thì đứng trên sàn. Nhìn chéo từ trên xuống nên tia tới sàn dưới gầm bàn cắt mặt phẳng mặt bàn ở **ngoài** mặt bàn — đi được xuống gầm. Vòng tròn xanh dưới chân vật cho biết vật đang đứng ở đâu |
| Nam châm | Thả mà vật chạm vật khác (trẻ khó thả chính xác) thì `settle` cho vật trượt dần về tâm vùng gần nhất cùng độ cao (gầm, lòng chứa, mặt đỡ), tối đa bằng chiều rộng vật; vẫn chạm thì giữ nguyên để học sinh thấy |
| Chấm | `describeRelations` chạy hàm kiểm tra quan hệ (mục 8) với **cả 7 giới từ** → danh sách giới từ đang đúng. Đúng giới từ của đề thì khen và đọc câu; sai thì nói vật **đang** ở đâu (*Bây giờ: The cat is next to the chair.*), chạm vật khác thì nhắc kéo ra, ở xa thì nhắc kéo lại gần |

Vì chấm bằng hàm kiểm tra (độc lập với luật đặt vật), bài tập cũng là một cách kiểm tra hàm kiểm tra: mọi cảnh bộ sắp xếp tạo ra phải được nhận ra **đúng một** giới từ — đúng giới từ đã dùng ([`layoutSpatial.test.js`](../server/tests/layoutSpatial.test.js)).

## 12. Phông phòng và "cả bài trong một phòng"

- **Phông theo chủ đề** ([`Room.jsx`](../client/src/scene/Room.jsx)): góc phòng kiểu nhà búp bê — sàn, tường sau (−Z), tường trái (−X), đúng hai bức tường camera mặc định nhìn thấy. Lớp học có bảng đen viết giới từ của slide (xoá khi đố vui, làm bài tập để không lộ đáp án), nhà và đồ chơi có tranh treo, đồ ăn lát gạch, con vật là bãi cỏ có hàng rào và cây. Chủ đề của bài là chủ đề gặp nhiều nhất trong các vật. Tường chỉ vẽ mặt quay vào phòng nên xoay ra sau thì tường tự ẩn. Phông chỉ để trang trí, không tham gia bố cục hay chấm quan hệ.
- **Cả bài trong một phòng** ([`shared/layout/world.js`](../shared/layout/world.js), nút 🏠 khi trình chiếu, mặc định bật): các slide đứng cạnh nhau dọc tường sau, mỗi slide một góc, cách nhau theo độ rộng cảnh (bên trái chừa rộng hơn cho chỗ xuất phát của bài tập kéo thả). Chỉ **dời cả cụm** theo trục X nên bố cục bên trong mỗi slide và mọi kiểm tra quan hệ giữ nguyên. Chuyển slide thì camera bay sang góc kế bên; slide mở đầu, tổng kết dùng camera nhìn bao quát cả phòng. Camera mỗi góc giữ góc lệch do bộ sắp xếp chọn nhưng đứng xa ít nhất 2,4 m và không dốc quá 36° (riêng *in* 50° để nhìn vào lòng hộp), để cảnh nhỏ vẫn thấy tường và đồ của các slide bên cạnh. Bấm vào vật của slide khác thì chuyển sang slide đó.
