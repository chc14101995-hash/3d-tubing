# Tubing 3D

Máy tính hình học uốn tubing, chạy trực tiếp trên trình duyệt điện thoại. Trang tĩnh dùng JavaScript thuần. Tọa độ xử lý trên thiết bị và không được gửi lên máy chủ.

## Sử dụng

1. Với hai đầu song song, nhập ΔX dọc ống, ΔY lệch ngang và ΔZ chênh cao. Ô Y hoặc Z để trống được tính bằng 0. Dùng giá trị có dấu cho Y và Z.
2. Chọn góc mỗi bend, mặc định 45°. Chọn **Tính từ ΔX, ΔY, ΔZ (đỉnh–đỉnh)** khi ΔX đo giữa hai đỉnh góc lý thuyết.
3. Bấm **Tính đường ống** để xem góc bend, slope, offset thực, run, travel và góc mặt phẳng uốn. Travel đo giữa hai đỉnh góc lý thuyết.
4. Nhập CLR và, nếu biết, đoạn thẳng kẹp tối thiểu để tính cung uốn, chiều dài đường tâm và mốc tiếp tuyến. Bản tính nhanh chia đều phần chiều dài X dư ở hai đầu khi dựng ống có CLR.
5. Dùng **Định tuyến nâng cao theo tọa độ** cho các hướng đầu ống bất kỳ. Nhập cả hai tọa độ, hướng theo chiều A → B và các đỉnh góc nếu cần.

**Nạp ví dụ** dùng số đo lệch ngang 800 mm và chênh cao 500 mm từ [video rolling offset 45°](https://www.youtube.com/watch?v=wvL_d9Ti4yE). Offset thực bằng căn tổng bình phương hai độ lệch. Travel tại 45° bằng offset thực nhân căn hai. App giữ nguyên độ chính xác trong các bước tính.

## Quy ước

- Slope theo mặt phẳng XY, với +Z là hướng lên.
- Roll dương theo quy tắc bàn tay phải quanh trục ống chiều A → B. Mốc bend đầu là hướng uốn +Z, hoặc +Y nếu trục ống gần thẳng đứng. Các bend sau tham chiếu mặt phẳng bend trước.
- Mốc trên phiếu là khoảng cách triển khai từ A tới tiếp tuyến đầu đoạn. Góc đặt máy, bù springback, chừa cắt và mốc căn khuôn cần dữ liệu thực tế của máy và khuôn.
- Web hỗ trợ tuyến thẳng, một bend giữa hai trục giao nhau, offset hai bend và tuyến theo waypoint. Chưa có kiểm tra vật cản, va chạm khuôn hoặc tự tối ưu tuyến.

## Mã nguồn và triển khai

Mở `index.html` trực tiếp hoặc dùng GitHub Pages với nguồn `main` và thư mục `/ (root)`. Không cần build.

[TubeBendSheet](https://github.com/YeeP79/tube-bend-sheet) tại commit `63e5f10` là tài liệu tham chiếu cho mặt phẳng uốn và cấu trúc phiếu. App web triển khai độc lập thuật toán hình học từ điểm XYZ. Repo tham chiếu ghi MIT trong README, nhưng cây tệp của commit khảo sát thiếu tệp LICENSE.

## Tính tuyến từng đoạn

**Tính nhanh · 2 góc** tự tìm hướng đoạn giữa từ hướng hai đầu, độ lệch và góc uốn. Chỉ nhập chiều dài những đầu cần giữ. Chọn góc cố định hoặc để app chọn góc phù hợp. Khi các số đo không khớp, app kiểm tra và hiện những phương án có thể áp dụng bằng một chạm.

**Nhập từng đoạn** dùng cho các tuyến khác và để khóa hướng hoặc chiều dài từng đoạn.

Mở [Tính và mô phỏng uốn ống](./tuyen-3d.html) từ trang chính. Nhập độ dày, OD, CLR, ΔX/Y/Z, số góc và hướng từng đoạn theo A → B. Dùng dấu âm khi đi ngược trục. Hướng chéo có sẵn hoặc nhập vector XYZ. Nếu để trống chiều dài đoạn, chương trình tìm tuyến tới B theo các hướng đã chọn và ưu tiên tổng chiều dài ngắn hơn ở các đoạn tự tính. Nhập chiều dài đỉnh–đỉnh để khóa kích thước tại một đoạn.

Kéo hoặc dùng phím mũi tên để xoay mô hình. Nút XY/XZ/YZ chuyển sang hình chiếu. Mô hình có nhãn chiều dài đoạn thẳng sau uốn và chế độ hiển thị kích thước đến giao điểm tim. Bảng phiếu phân biệt vị trí vạch theo đỉnh góc và mốc tiếp tuyến vào, đều đo từ A trên phôi. Kết quả là hình học theo CLR. Khi chế tạo cần kiểm tra dấu căn khuôn, độ hồi, đoạn kẹp và khoảng hở vật cản thực tế.
