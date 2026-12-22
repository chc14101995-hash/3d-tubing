# Tubing 3D

Máy tính hình học uốn tubing, chạy trực tiếp trên trình duyệt điện thoại. Trang tĩnh dùng JavaScript thuần. Tọa độ xử lý trên thiết bị và không được gửi lên máy chủ.

## Sử dụng

1. Chọn OD và đơn vị. Nhập tâm mặt đầu cắt tại A và B.
2. Chọn hướng tiếp tuyến của cả hai đầu theo chiều A → B. Ví dụ, nếu trục fitting B được đo hướng ra khỏi B về phía A, đảo vector đó khi nhập.
3. Nhập CLR từ khuôn và, nếu biết, độ dài thẳng tối thiểu cần kẹp. Chọn góc offset nếu hai hướng song song.
4. Bấm **Tính đường ống**. Thêm đỉnh góc lý thuyết trong mục **Điểm trung gian** cho tuyến nhiều bend.
5. Xem hình chiếu và in phiếu hoặc tải CSV. **Nạp ví dụ** dùng CLR giả định 25 mm.

## Quy ước

- Slope theo mặt phẳng XY, với +Z là hướng lên.
- Roll dương theo quy tắc bàn tay phải quanh trục ống chiều A → B. Mốc bend đầu là hướng uốn +Z, hoặc +Y nếu trục ống gần thẳng đứng. Các bend sau tham chiếu mặt phẳng bend trước.
- Mốc trên phiếu là khoảng cách triển khai từ A tới tiếp tuyến đầu đoạn. Góc đặt máy, bù springback, chừa cắt và mốc căn khuôn cần dữ liệu thực tế của máy và khuôn.
- Web hỗ trợ tuyến thẳng, một bend giữa hai trục giao nhau, offset hai bend và tuyến theo waypoint. Chưa có kiểm tra vật cản, va chạm khuôn hoặc tự tối ưu tuyến.

## Mã nguồn và triển khai

Mở `index.html` trực tiếp hoặc dùng GitHub Pages với nguồn `main` và thư mục `/ (root)`. Không cần build.

[TubeBendSheet](https://github.com/YeeP79/tube-bend-sheet) tại commit `63e5f10` là tài liệu tham chiếu cho mặt phẳng uốn và cấu trúc phiếu. App web triển khai độc lập thuật toán hình học từ điểm XYZ. Repo tham chiếu ghi MIT trong README, nhưng cây tệp của commit khảo sát thiếu tệp LICENSE.
