# Lên lịch Đà Lạt

Web lên lịch cho chuyến Đà Lạt 12–15/1/2027. Xem lịch từng ngày, sửa giờ, kéo đổi thứ tự điểm, tích những chỗ đã tới, bấm một nút để mở chỉ đường Google Maps. Có thêm chế độ lái xe 3D trong một Đà Lạt tỉ lệ thật.

## Chạy trên máy

Không cần cài gì và không có bước build. Trang dùng ES module nên phải mở qua máy chủ, bấm đúp vào `index.html` sẽ không chạy phần 3D.

```bash
python -m http.server 8000
```

Rồi mở http://localhost:8000. Trong VS Code có thể dùng Live Server.

## Đưa lên GitHub Pages

Vào **Settings → Pages**, chọn **Deploy from a branch**, nhánh `main`, thư mục `/ (root)`. Tài khoản GitHub miễn phí chỉ bật được Pages khi repo để công khai.

## Sửa lịch

- Sửa ngay trên trang. Lịch lưu trong trình duyệt đang dùng, mở ở máy khác sẽ không thấy.
- Muốn đổi lịch gốc hoặc thêm điểm vào kho thì sửa `trip-data.js`. Đầu file có ghi ý nghĩa từng trường.
- Nút **Tự tích theo GPS** cần mở trang bằng `https` hoặc `localhost`, và phải cho phép lấy vị trí.

## Phím lái xe 3D

| Phím | Việc |
|---|---|
| W A S D hoặc phím mũi tên | Ga, phanh, lái |
| Space | Phanh tay |
| C | Đổi góc nhìn (5 góc) |
| B | Ngó ra sau |
| H | Còi |
| Q, E, Shift | Xuống, lên, bay nhanh khi ở flycam |

Trên điện thoại có nút chạm ngay trên màn hình.

## Các file

| File | Nội dung |
|---|---|
| `index.html` | Khung trang, kiểu chữ, màu, biểu tượng |
| `app.js` | Giao diện lịch, bản đồ 2D, tích điểm, lưu lịch |
| `core.js` | Tính đường đi, xếp giờ, cảnh báo, chi phí |
| `trip-data.js` | Danh sách điểm và lịch gốc |
| `map-data.js`, `terrain-data.js`, `ve-tinh.jpg` | Đường, hồ, độ cao, khối nhà, ảnh vệ tinh |
| `vendor/` | three.js, Preact và htm |
| `w/` | Phần lái xe 3D |

Trong `w/`, `choi.js` là file điều khiển chính. `dat.js` lo độ cao và mạng đường, `nen.js` mặt đất và mặt đường, `nha.js` nhà cửa, `rung.js` với `cay.js` cây cối, `troi.js` trời và hồ, `moc.js` các công trình quen và biển tên. `xe.js` là xe của mình, `mau.js` với `pho.js` là xe khác và người đi đường.

## Nguồn và giấy phép

- Đường, hồ, khối nhà: © OpenStreetMap contributors, giấy phép ODbL.
- Độ cao: Terrain Tiles (SRTM). Tuyến xe trên bản đồ 2D tính bằng OSRM.
- Ảnh vệ tinh: [Sentinel-2 cloudless](https://s2maps.eu) by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2024), [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). Không dùng ảnh này vào việc thương mại.
- Dáng xe: rút gọn từ [Car Concept](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept) © 2024 Darmstadt Graphics Group GmbH, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- Ảnh lá cây: [ez-tree](https://github.com/dgreenheck/ez-tree) © 2024 Daniel Greenheck (MIT). Ảnh đất đá: ambientCG (CC0). Biểu tượng: [Lucide](https://github.com/lucide-icons/lucide) (ISC).
- Thư viện: [three.js](https://github.com/mrdoob/three.js) (MIT), [Preact](https://github.com/preactjs/preact) (MIT), [htm](https://github.com/developit/htm) (Apache 2.0).

Đường, hồ, đồi đúng vị trí và kích thước thật. Mặt tiền nhà, một phần nhà trong hẻm, cây, xe cộ và người đi đường là dựng minh hoạ.
