VK.sign AI — HƯỚNG DẪN SỬ DỤNG

1. Giải nén toàn bộ thư mục VK_sign_AI.
2. Nháy đúp vào RUN_VK_SIGN.bat. Trình duyệt sẽ mở ứng dụng tại http://localhost:8765.
3. Nhấn "Bật camera" và cấp quyền camera.
4. Chọn chữ cái/chữ số trong mục "Huấn luyện ký hiệu".
5. Tạo ký hiệu trước camera và nhấn "Ghi mẫu (3 giây)". Lặp lại tối thiểu 10–20 lần cho mỗi ký hiệu, thay đổi nhẹ khoảng cách/góc tay.
6. Khi đã có mẫu, đưa tay ra trước camera. Kết quả xuất hiện ở mục Kết quả AI. Nhấn "Thêm ký tự" để ghép thành chuỗi.
7. Dùng "Xuất dữ liệu huấn luyện" để sao lưu; "Nhập dữ liệu" để nạp lại trên trình duyệt khác.

LƯU Ý KỸ THUẬT
- Ứng dụng sử dụng MediaPipe Hands (tải thư viện từ CDN), cần Internet ở lần chạy.
- Camera hoạt động qua localhost; không nên mở trực tiếp index.html bằng file://.
- Mẫu huấn luyện được lưu trong localStorage của trình duyệt đang dùng. Xuất JSON để sao lưu.
- Mô hình KNN phân loại hình dạng bàn tay tĩnh từ 21 điểm khớp. Chưa có mô hình huấn luyện sẵn cho A–Z/0–9; người dùng cần thu thập mẫu thực tế.
- Các ký hiệu có chuyển động theo quỹ đạo như J và Z cần bổ sung mô hình nhận diện chuỗi chuyển động (temporal model), chưa được hỗ trợ chính xác ở bản này.
- Kết quả là bản thử nghiệm, không thay thế phiên dịch viên ngôn ngữ ký hiệu.


TỰ TẠO NHÃN/CÂU KÝ HIỆU:
- Nhập tên như Xin chào, Cảm ơn, Tôi khỏe rồi nhấn Tạo nhãn.
- Chọn nhãn vừa tạo, bật webcam và nhấn Ghi chuyển động (3 giây).
- Trong 3 giây, thực hiện trọn vẹn câu ký hiệu trước camera. Hệ thống ghi chuỗi các khung hình bàn tay.
- Ghi lại tối thiểu 5–10 lần cho cùng một câu, thay đổi nhẹ tốc độ/góc tay.
- Khi camera chạy, hệ thống so sánh chuyển động vừa thực hiện với các chuỗi mẫu đã học.
- Xuất dữ liệu huấn luyện để sao lưu; nhập JSON để khôi phục.
LƯU Ý: Nhận diện câu là cơ chế so khớp chuỗi landmark thử nghiệm, cần nhiều mẫu thực tế để hoạt động ổn định; không phải mô hình hiểu mọi biến thể ngôn ngữ ký hiệu.


TỐI ƯU HIỆU NĂNG (BẢN FIX GIẬT):
- Camera giới hạn 640x480, tối đa 30 FPS.
- MediaPipe dùng modelComplexity=0 để giảm tải CPU.
- Giảm hiệu ứng vẽ landmark và giới hạn tần suất phân loại.
- AI xử lý tuần tự, nghỉ ngắn giữa các lần gửi frame để giao diện mượt hơn.
Nếu vẫn giật: đóng các tab Chrome không cần thiết, cắm webcam trực tiếp vào máy, kiểm tra CPU, và dùng trình duyệt Chrome/Edge mới.
