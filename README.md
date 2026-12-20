# HomestayX – hệ thống đặt phòng homestay 

Web server-side rendering viết bằng **TypeScript** (Node 22, Express 4, EJS), kiến trúc 3 lớp:
`UI (controllers + views)` → `BLL (services, mỗi use case một service)` → `DAL (repositories, UnitOfWork)` + `domain` (mô hình lớp mức thiết kế).

## Chạy thử
```bash
npm install
npm run dev        # http://localhost:3000 (SQLite ./data/homestayx.sqlite, tự nạp dữ liệu mẫu lần đầu)
npm test           # 36 kiểm thử nghiệp vụ + web (BR1–BR5, NFR2)
```
Tài khoản mẫu: `admin@homestayx.vn / Admin@123`; chủ homestay `chu1@homestayx.vn / Chu@12345` (chu1 … chu20, cùng mật khẩu);
khách `khach1@homestayx.vn … khach12@homestayx.vn / Khach@12345` (khach10, khach11 đang có đơn đối tác chờ duyệt; khach12 có đơn bị từ chối).

## Cấu hình (.env, xem .env.example)
`DB_CLIENT=sqlite|mssql`, `MSSQL_*`, `TY_LE_COC=0.30`, `BASE_URL`, `SESSION_SECRET`.
Thanh toán đặt cọc: khách quét mã **VietQR** (tạo ngay trên máy chủ từ số tài khoản và ngân hàng chủ homestay khai báo, không gọi dịch vụ ngoài) hoặc chuyển khoản thủ công, bấm "Tôi đã chuyển khoản"; chủ đối chiếu sao kê rồi xác nhận. Không cần khóa hay đăng ký cổng thanh toán.

## SQL Server
Chạy lần lượt `db/sqlserver/01_schema.sql`, `02_rang_buoc_nang_cao.sql`, rồi đặt `DB_CLIENT=mssql` và `MSSQL_*`.
Trigger chỉ là chốt chặn; BLL ghi lịch sử trạng thái và đồng bộ LICHPHONG.

## Quy ước nghiệp vụ đã chọn
Cuối tuần = đêm thứ Sáu và thứ Bảy; ngày lễ = dòng BANGGIA loại NgayLe theo khoảng ngày; cọc 30% sau khi chủ xác nhận;
hoàn tiền theo CHINHSACHHUY (≥7 ngày 100%, 3–6 ngày 50%, <3 ngày 0%).

## Giao diện
Thiết kế theo quy trình unslop (Damir Sokolovsky, CC BY 4.0): nền trung tính ấm, một màu nhấn đất nung, Newsreader + Be Vietnam Pro,
trạng thái đơn là chấm màu + chữ, không đổ bóng màu hay hover nhấc thẻ. Ảnh hero là cảnh SVG vẽ bằng mã (`public/img/hero.svg`);
có thể thay bằng ảnh sinh từ công cụ tạo ảnh cùng bố cục.

## Trang bìa và các chức năng bổ sung (ngoài báo cáo)
Trang bìa làm theo bản phác thảo của nhóm: thanh tìm kiếm một hàng, điểm đến nổi bật (chọn điểm đến để đổi danh sách homestay),
homestay nổi bật kèm điểm đánh giá, chân trang 4 cột. Chức năng bổ sung:
- UC13 KhamPhaHomestay: điểm đến/homestay nổi bật, trang homestay (`/homestay/:ma`).
- UC14 DanhGiaHomestay: khách chấm 1–10 và nhận xét sau khi đơn Hoàn tất (bảng DANHGIA); chủ nhận thông báo. Mọi tài khoản đăng nhập có thể phản hồi dưới đánh giá (bảng PHANHOIDANHGIA), tên có thẻ "Tác giả" / "Chủ homestay".
- UC15 DangKyDoiTac: khách gửi đơn xin làm chủ homestay tại `/doi-tac`; quản trị viên duyệt hoặc từ chối ở `/admin/doi-tac` (bảng DONDOITAC). Duyệt xong tài khoản thành chủ homestay. Trang đăng ký chung chỉ tạo tài khoản khách.
- UC16 ThongKeKinhDoanh: chủ xem tổng quan homestay của mình (`/chu`); quản trị viên xem tổng quan nền tảng, danh sách chủ (khóa/mở tài khoản) và kiểm duyệt đánh giá (ẩn/hiện) ở `/admin`.
- Không còn chức năng khiếu nại; thay bằng đánh giá và phản hồi của khách.
- Dữ liệu mẫu: 15 điểm đến × 10 homestay, 20 chủ (mỗi chủ nhiều homestay). Ảnh minh họa sinh bằng `python3 tools/tao-anh-diem-den.py`.
- Chọn tiền tệ VND/USD (chỉ quy đổi để xem giá, `TY_GIA_USD`) và ngôn ngữ vi/en (mới áp dụng cho trang bìa, thanh điều hướng, chân trang, thẻ homestay, trang homestay).
- Các trang thông tin ở chân trang (`/trang/...`).
Đánh giá trong dữ liệu mẫu là dữ liệu minh họa.
- Ảnh/video phòng: chủ tải lên ngay trong form phòng (JPG, PNG, WebP, GIF ≤ 15 MB; MP4, WebM ≤ 40 MB; tối đa 12 mục), kéo thả hoặc dùng mũi tên để sắp xếp, mục đầu tiên là ảnh bìa. Tệp lưu ở thư mục `uploads/` (đổi bằng `UPLOAD_DIR`) và phục vụ tại `/media`. Loại tệp được nhận dạng theo nội dung, không nhận SVG.

## Địa điểm, ảnh nền trang bìa, giao diện sáng/tối (bổ sung)

- **UC17 QuanLyDiemDen** (quản trị, menu "Địa điểm", `/admin/diem-den`): thêm địa điểm du lịch, tải ảnh đại diện (hiện ở mục "Các điểm đến có Homestay nổi bật"), đổi ảnh, xóa (chỉ khi chưa có homestay) và chọn/đặt lại **ảnh nền trang bìa** (ảnh dưới header, cạnh thanh tìm kiếm; hệ thống tự phủ lớp tối nhẹ để chữ luôn đọc được).
- Chủ homestay chọn địa điểm từ danh sách do quản trị quản lý (không gõ tự do). Chỉ địa điểm có ít nhất 1 homestay mới lên trang bìa.
- Ảnh: JPEG/PNG/GIF/WebP, tối đa 15 MB (HEIC chưa hỗ trợ, hãy đổi sang JPEG). Thư mục lưu tệp: biến môi trường `UPLOAD_DIR` (mặc định `uploads/`).
- **Giao diện sáng/tối**: nút mặt trăng/mặt trời trên thanh điều hướng; mặc định theo cài đặt hệ điều hành, lựa chọn lưu ở trình duyệt (`hx-theme`). Cặp màu chữ/nền đã kiểm tra tỷ lệ tương phản ≥ 4.5:1 ở cả hai giao diện.
- CSDL có thêm bảng `DIEMDEN`, `CAUHINH`: xóa `data/homestayx.sqlite` để tạo lại.

## Hỗ trợ khách hàng và nhắn tin (bổ sung)

Hai luồng chat **tách bạch**: chat hỗ trợ (người dùng ↔ trợ lý AI/nhân viên) chỉ nằm trong mục **Hỗ trợ**; chat giữa người dùng (khách ↔ chủ homestay) nằm trong **hộp chat góc phải màn hình** (kiểu Messenger).

- **Trung tâm hỗ trợ** `/ho-tro` (ai cũng xem): tìm câu hỏi thường gặp (không phân biệt dấu), mở trò chuyện, gửi phiếu.
- **Trò chuyện hỗ trợ** `/ho-tro/tro-chuyen`: **trợ lý AI trả lời mọi câu hỏi** (không còn câu trả lời cố định). Tin của AI có nhãn **AI** cạnh tên "Trợ lý HomestayX"; tin tự động của hệ thống (lời chào, báo chuyển nhân viên, báo lỗi) có nhãn **Hệ thống**; tin của nhân viên có nhãn **Nhân viên**. Gõ "gặp nhân viên" (hoặc AI thấy việc cần người quyết định như khiếu nại, lỗi thanh toán) thì chuyển cho quản trị viên; từ lúc đó AI im lặng. Chưa cấu hình AI thì mọi cuộc trò chuyện hỗ trợ chuyển thẳng cho nhân viên.
- **Dữ liệu cấp cho AI** (`src/bll/nguCanhAi.ts`, nguyên tắc quyền tối thiểu): thông tin công khai (quy tắc hệ thống, câu hỏi thường gặp, từng điểm đến với số homestay/phòng/khoảng giá, danh sách phòng phù hợp với điểm đến hoặc số khách được nhắc trong câu hỏi, chính sách hủy) và dữ liệu của **chính người đang hỏi** (khách: đơn của mình; chủ: homestay và đơn nhận, không có tên khách). **Không bao giờ** gửi email, số điện thoại, mật khẩu, họ tên hay đơn của người khác, doanh thu, dữ liệu quản trị, cấu hình hoặc khóa. Ngoài ra: AI không có công cụ để sửa dữ liệu; nội dung người dùng được coi là dữ liệu chứ không phải chỉ thị; mỗi người tối đa 20 lượt gọi AI mỗi 10 phút; AI lỗi thì báo thật thà và gợi ý gặp nhân viên.
- **Phiếu hỗ trợ (ticket)** `/ho-tro/phieu`: khách và chủ homestay gửi phiếu theo chủ đề; quản trị phản hồi trong phiếu, đóng phiếu khi xong; có thông báo hai chiều. Quản trị xử lý ở `/admin/ho-tro` (trò chuyện chờ nhân viên + phiếu), quản lý câu hỏi thường gặp ở `/admin/ho-tro/cau-hoi`.
- **Hộp chat khách ↔ chủ homestay**: bong bóng góc phải dưới (chỉ khách và chủ), có danh sách các cuộc trò chuyện để chuyển qua lại, chấm đỏ chưa đọc; nút "Nhắn tin cho chủ nhà" ở trang homestay mở thẳng cuộc trò chuyện trong hộp. Mỗi cặp khách - chủ có một cuộc trò chuyện; chỉ hai bên đọc/gửi được. Khung chat gửi bằng `fetch` và tự cập nhật (polling 4 giây khi đang xem, 15 giây cho chấm đỏ).
- CSDL thêm `CAUHOI`, `PHIEUHOTRO`, `PHANHOIPHIEU`, `HOITHOAI`, `TINNHAN` (tin nhắn có vai trò `ai`): xóa `data/homestayx.sqlite` để tạo lại.

### Bật trợ lý AI (Google Gemini)

- Điền `GEMINI_API_KEY` trong `.env` (khóa miễn phí tại Google AI Studio, không đưa vào mã nguồn/Git); chọn model bằng `GEMINI_MODEL` (mặc định `gemini-flash-lite-latest`).
- Kiểm tra khóa/model trên máy bạn: `npm run thu-gemini` (hỏi thử) hoặc `npm run thu-gemini -- --models` (liệt kê model).
- Kiểm thử tự động không bao giờ gọi AI thật.

## Ảnh thật và ảnh SVG mặc định (một nơi lưu duy nhất)

- Mọi ảnh/video thật (ảnh địa điểm, ảnh nền trang bìa, ảnh phòng) đều do giao diện tải lên và nằm ở **một nơi duy nhất: thư mục `uploads/`**, được đưa vào Git nên ai clone repo về cũng có ảnh thật (repo sẽ nặng hơn, hãy nén ảnh trước khi tải lên và chỉ dùng ảnh bạn có quyền sử dụng).
- Tệp `uploads/manifest.json` (tự cập nhật mỗi khi quản trị/chủ homestay đổi ảnh) ghi địa điểm, ảnh nền và phòng nào đang dùng tệp nào. Khi CSDL trống được nạp lại (clone mới hoặc xóa `data/homestayx.sqlite`), dữ liệu mẫu đọc sổ này để gắn lại ảnh thật.
- Quy trình: chạy `npm run dev`, đăng nhập quản trị/chủ homestay, tải ảnh lên, rồi commit cả thư mục `uploads/`. Không cần đặt tên tệp hay chép ảnh thủ công.
- Nơi nào chưa có ảnh thật (hoặc tạo mới mà không kèm ảnh) thì dùng ảnh SVG mặc định trong `public/img`.
