<div align="center">

# HomestayX

**Nền tảng đặt phòng homestay trực tuyến cho khách lưu trú, chủ homestay và đội vận hành.**

Tìm phòng trống, đặt cọc bằng mã VietQR, quản lý lịch phòng và doanh thu, hỗ trợ khách hàng với trợ lý AI, tất cả trong một ứng dụng.

![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?logo=typescript&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-22%2B-339933?logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-dev-003B57?logo=sqlite&logoColor=white)
![SQL Server](https://img.shields.io/badge/SQL%20Server-production-CC2927?logo=microsoftsqlserver&logoColor=white)
![Tests](https://img.shields.io/badge/tests-68%20passing-2EA44F)

</div>

---

## Mục lục

- [Tổng quan](#tổng-quan)
- [Tính năng](#tính-năng)
- [Bắt đầu nhanh](#bắt-đầu-nhanh)
- [Cấu hình](#cấu-hình)
- [Thanh toán đặt cọc](#thanh-toán-đặt-cọc)
- [Trợ lý AI và hỗ trợ khách hàng](#trợ-lý-ai-và-hỗ-trợ-khách-hàng)
- [Quản lý ảnh và video](#quản-lý-ảnh-và-video)
- [Quy tắc nghiệp vụ](#quy-tắc-nghiệp-vụ)
- [Kiến trúc](#kiến-trúc)
- [Cơ sở dữ liệu](#cơ-sở-dữ-liệu)
- [Bảo mật](#bảo-mật)
- [Kiểm thử](#kiểm-thử)
- [Triển khai](#triển-khai)
- [Lộ trình](#lộ-trình)
- [Đóng góp](#đóng-góp)
- [Bản quyền](#bản-quyền)

---

## Tổng quan

HomestayX kết nối ba nhóm người dùng trên cùng một hệ thống:

| Vai trò | Giá trị mang lại |
| --- | --- |
| **Khách lưu trú** | Tìm phòng theo địa điểm, ngày và số khách, xem giá chính xác từng đêm, đặt phòng và đặt cọc bằng cách quét mã QR, theo dõi đơn, hủy hoặc đổi lịch, đánh giá sau chuyến đi. |
| **Chủ homestay** | Quản lý homestay, phòng, bảng giá theo loại ngày, lịch phòng, ảnh và video. Xử lý đơn, xác nhận tiền cọc, nhắn tin với khách, xem doanh thu và tỉ lệ lấp đầy. |
| **Quản trị viên** | Xét duyệt đối tác, quản lý điểm đến và ảnh nền trang bìa, kiểm duyệt đánh giá, xử lý yêu cầu hỗ trợ, theo dõi thống kê toàn nền tảng. |

Hệ thống chạy hoàn toàn từ một tiến trình Node.js, dùng SQLite khi phát triển và SQL Server khi triển khai.

## Tính năng

### Dành cho khách

- **Tìm kiếm** không phân biệt dấu theo địa điểm, ngày nhận và trả, số khách, khoảng giá. Chỉ hiển thị phòng còn trống mọi đêm và đủ sức chứa.
- **Báo giá theo từng đêm**: giá ngày thường, cuối tuần và ngày lễ được tính riêng, tổng tiền khớp tuyệt đối giữa báo giá và đơn.
- **Đặt cọc bằng VietQR**: mã QR tạo ngay trên máy chủ, đã điền sẵn số tiền và nội dung chuyển khoản.
- **Theo dõi đơn**: trạng thái, lịch sử thay đổi và thông báo trong ứng dụng.
- **Hủy hoặc đổi đơn**: xem trước số tiền hoàn theo chính sách của từng homestay trước khi xác nhận.
- **Đánh giá và phản hồi**: chấm điểm 1 đến 10 sau khi lưu trú hoàn tất, mọi tài khoản có thể phản hồi dưới đánh giá.
- **Nhắn tin trực tiếp với chủ homestay** qua hộp chat nổi ở góc màn hình.
- **Trung tâm hỗ trợ**: câu hỏi thường gặp, phiếu hỗ trợ và trò chuyện với trợ lý AI hoặc nhân viên.
- **Tùy chỉnh hiển thị**: tiếng Việt hoặc tiếng Anh, VND hoặc USD, giao diện sáng hoặc tối.

### Dành cho chủ homestay

- Quản lý homestay, phòng, bảng giá theo loại ngày và chính sách hủy riêng.
- Tải ảnh và video, kéo thả để sắp xếp, ảnh đầu tiên là ảnh bìa.
- Lịch phòng trực quan, khóa phòng theo ngày khi bảo trì.
- Xử lý đơn: xác nhận hoặc từ chối, đối chiếu chuyển khoản, ghi nhận nhận phòng, hoàn tất, khách không đến.
- Báo cáo theo tháng: doanh thu thực thu, số đêm bán, tỉ lệ lấp đầy từng phòng.

### Dành cho quản trị viên

- Xét duyệt hồ sơ đối tác, khóa hoặc mở tài khoản chủ homestay.
- Quản lý điểm đến, ảnh đại diện điểm đến và ảnh nền trang bìa.
- Kiểm duyệt đánh giá và phản hồi.
- Xử lý phiếu hỗ trợ, tiếp nhận trò chuyện chuyển từ trợ lý AI, quản lý câu hỏi thường gặp.
- Thống kê toàn nền tảng.

## Bắt đầu nhanh

**Yêu cầu:** Node.js 22 trở lên và npm.

```bash
git clone <repository-url> homestayx
cd homestayx

npm install
cp .env.example .env        # Windows PowerShell: Copy-Item .env.example .env
npm run dev
```

Mở <http://localhost:3000>. Lần chạy đầu tiên, hệ thống tự tạo cơ sở dữ liệu SQLite tại `data/homestayx.sqlite` và nạp dữ liệu mẫu.

### Tài khoản dùng thử

| Vai trò | Email | Mật khẩu |
| --- | --- | --- |
| Quản trị viên | `admin@homestayx.vn` | `Admin@123` |
| Chủ homestay | `chu1@homestayx.vn` đến `chu20@homestayx.vn` | `Chu@12345` |
| Khách hàng | `khach1@homestayx.vn` đến `khach10@homestayx.vn` | `Khach@12345` |

> Đây là tài khoản của dữ liệu mẫu, chỉ dùng cho môi trường phát triển. Không đưa dữ liệu mẫu lên môi trường thật.

### Đặt lại dữ liệu

Dừng ứng dụng, xóa các tệp `data/homestayx.sqlite*`, rồi chạy lại `npm run dev`. Dữ liệu mẫu được nạp lại, ảnh đã tải lên được gắn lại từ `uploads/manifest.json`.

## Cấu hình

Cấu hình qua biến môi trường, đọc từ tệp `.env` (mẫu ở `.env.example`). Tệp `.env` đã nằm trong `.gitignore`, **không bao giờ đưa tệp này lên Git**.

| Biến | Mặc định | Ý nghĩa |
| --- | --- | --- |
| `PORT` | `3000` | Cổng lắng nghe. |
| `BASE_URL` | `http://localhost:PORT` | Địa chỉ công khai của ứng dụng. Nếu là `https`, cookie phiên được đặt cờ `secure` ở chế độ production. |
| `SESSION_SECRET` | giá trị phát triển | Chuỗi bí mật ký cookie phiên. **Bắt buộc đổi** khi triển khai. |
| `DB_CLIENT` | `sqlite` | `sqlite` hoặc `mssql`. |
| `SQLITE_FILE` | `./data/homestayx.sqlite` | Đường dẫn tệp SQLite. |
| `MSSQL_HOST`, `MSSQL_PORT`, `MSSQL_USER`, `MSSQL_PASSWORD`, `MSSQL_DATABASE` | xem `.env.example` | Kết nối SQL Server khi `DB_CLIENT=mssql`. |
| `MSSQL_ENCRYPT`, `MSSQL_TRUST_CERT` | `false`, `true` | Tùy chọn mã hóa và chứng chỉ SQL Server. |
| `TY_LE_COC` | `0.30` | Tỉ lệ tiền cọc trên tổng tiền. |
| `TY_GIA_USD` | `25000` | Tỉ giá chỉ dùng để hiển thị giá bằng USD. Thanh toán luôn bằng VND. |
| `UPLOAD_DIR` | `./uploads` | Thư mục lưu ảnh và video. |
| `AUTO_SEED` | `true` | Nạp dữ liệu mẫu khi cơ sở dữ liệu còn trống. Đặt `false` ở môi trường thật. |
| `GEMINI_API_KEY` | trống | Khóa Google Gemini cho trợ lý AI. Để trống thì mọi cuộc trò chuyện hỗ trợ chuyển cho nhân viên. |
| `GEMINI_MODEL` | `gemini-flash-lite-latest` | Mô hình AI sử dụng. |

## Thanh toán đặt cọc

HomestayX không đứng giữa dòng tiền. Tiền cọc chuyển thẳng từ khách vào tài khoản ngân hàng của chủ homestay.

1. Khách đặt phòng, chủ xác nhận đơn.
2. Trang chi tiết đơn hiển thị mã **VietQR** (chuẩn chuyển nhanh NAPAS 247) với số tiền và nội dung chuyển khoản gắn mã đơn, cùng thông tin ngân hàng để chuyển thủ công.
3. Khách chuyển khoản bằng ứng dụng ngân hàng, rồi nhấn **Tôi đã chuyển khoản**.
4. Chủ homestay đối chiếu sao kê và xác nhận. Đơn chuyển sang **Đã cọc** và lịch phòng được giữ chắc chắn.

Mã QR do máy chủ tạo từ số tài khoản và ngân hàng mà chủ khai báo, không gọi dịch vụ bên ngoài, không cần đăng ký cổng thanh toán.

> Dữ liệu mẫu dùng một tài khoản ngân hàng thử nghiệm cho các chủ homestay (`src/dal/seed.ts`). Hãy thay trước khi công khai mã nguồn hoặc triển khai thật.

## Trợ lý AI và hỗ trợ khách hàng

Trung tâm hỗ trợ gồm câu hỏi thường gặp, phiếu hỗ trợ và trò chuyện. Trong trò chuyện, trợ lý AI trả lời trước, mọi tin nhắn của AI đều mang nhãn **AI**. Khi khách yêu cầu gặp người, hoặc AI nhận thấy vấn đề cần người quyết định (khiếu nại, lỗi thanh toán), cuộc trò chuyện được chuyển cho quản trị viên và AI dừng trả lời.

Nguyên tắc cấp dữ liệu tối thiểu cho AI:

- Chỉ gửi thông tin công khai (quy tắc, câu hỏi thường gặp, điểm đến, khoảng giá, chính sách hủy) và dữ liệu của **chính người đang hỏi**.
- Không bao giờ gửi mật khẩu, email, số điện thoại, họ tên hay đơn của người khác, doanh thu, dữ liệu quản trị hoặc cấu hình.
- AI không có công cụ ghi dữ liệu, nội dung người dùng được xem như dữ liệu chứ không phải chỉ thị.
- Giới hạn 20 lượt gọi AI mỗi người trong 10 phút. Khi AI lỗi, hệ thống báo trung thực và gợi ý gặp nhân viên.

Bật AI:

```bash
# .env
GEMINI_API_KEY=<khóa của bạn lấy tại Google AI Studio>

# kiểm tra khóa và mô hình
npm run thu-gemini
npm run thu-gemini -- --models
```

## Quản lý ảnh và video

- Toàn bộ ảnh và video thật nằm ở **một nơi duy nhất là thư mục `uploads/`**, được quản lý cùng mã nguồn trong Git.
- Tệp `uploads/manifest.json` tự cập nhật mỗi khi đổi ảnh, ghi lại điểm đến, ảnh nền và phòng nào dùng tệp nào. Khi cơ sở dữ liệu được nạp lại, ảnh được gắn lại tự động.
- Định dạng được chấp nhận: JPEG, PNG, WebP, GIF (tối đa 15 MB), MP4, WebM (tối đa 40 MB), tối đa 12 mục mỗi phòng. SVG bị từ chối, HEIC chưa hỗ trợ.
- Loại tệp được nhận dạng theo nội dung thật, không dựa vào phần mở rộng hay `Content-Type`.
- Nơi chưa có ảnh thật dùng ảnh SVG mặc định trong `public/img`.

Kích thước khuyến nghị: ảnh nền trang bìa 2400 x 1350, ảnh điểm đến 1200 x 900, ảnh phòng 1600 x 1200. Nên nén ảnh trước khi tải lên để kho mã nguồn gọn nhẹ.

## Quy tắc nghiệp vụ

| Quy tắc | Nội dung |
| --- | --- |
| Chống đặt trùng | Một phòng không thể có hai đơn còn hiệu lực trùng ngày, kể cả khi nhiều người đặt cùng lúc. |
| Giá theo đêm | Ngày lễ ưu tiên cao nhất, sau đó là cuối tuần (đêm thứ Sáu và thứ Bảy), còn lại là ngày thường. Nhận phòng 14:00, trả phòng 12:00. |
| Tiền cọc | 30% tổng tiền, cấu hình bằng `TY_LE_COC`. |
| Hoàn tiền khi hủy | Mặc định hủy từ 7 ngày trước nhận phòng hoàn 100%, từ 3 đến 6 ngày hoàn 50%, dưới 3 ngày không hoàn. Mỗi homestay tự đặt các mốc riêng. |
| Đổi đơn | Đơn đã cọc chỉ đổi được khi tiền cọc yêu cầu mới không vượt số đã thu, và không đổi khi đang chờ đối soát chuyển khoản. |
| Vòng đời đơn | Chờ xác nhận, Đã xác nhận, Đã cọc, Đã nhận phòng, Hoàn tất. Có thể chuyển sang Đã hủy ở các bước trước khi nhận phòng. |
| Đánh giá | Chỉ khách có đơn Hoàn tất của chính mình, mỗi đơn một lần, điểm nguyên từ 1 đến 10. |
| Đối tác | Chỉ tài khoản khách gửi được hồ sơ, mỗi người một hồ sơ chờ duyệt. Từ chối phải nêu lý do. |

## Kiến trúc

Ứng dụng web render phía máy chủ viết bằng TypeScript, tổ chức theo ba lớp, mỗi lớp chỉ phụ thuộc lớp bên dưới:

```
Trình duyệt
    │  HTTP
    ▼
┌──────────────────────────────────────────────┐
│ UI    Controllers (Express) + Views (EJS)    │
├──────────────────────────────────────────────┤
│ BLL   Services: quy tắc nghiệp vụ            │
├──────────────────────────────────────────────┤
│ DAL   Repositories + UnitOfWork (Knex)       │
└──────────────────────────────────────────────┘
    │                              │
    ▼                              ▼
 SQLite / SQL Server        uploads/ (ảnh, video)
```

- Mọi thao tác ghi nhiều bảng chạy trong một giao dịch qua `UnitOfWork`.
- Đối tượng được lắp ráp tại một nơi duy nhất (`src/config/container.ts`) và tiêm phụ thuộc, nên kiểm thử dựng được toàn bộ hệ thống với cơ sở dữ liệu trong bộ nhớ.

```
src/
├── ui/        controllers, routes, middleware, i18n
├── bll/       dịch vụ nghiệp vụ (đặt phòng, thanh toán, hủy đổi, đánh giá, hỗ trợ, AI, báo cáo...)
├── dal/       schema, repositories, UnitOfWork, dữ liệu mẫu
├── domain/    thực thể và quy tắc miền
├── config/    biến môi trường, container
└── util/      ngày, lỗi, nhận dạng tệp, VietQR
views/         giao diện EJS theo vai trò
public/        CSS, JS, phông chữ, ảnh mặc định
db/sqlserver/  script SQL Server
uploads/       ảnh và video tải lên (kèm manifest.json)
test/          kiểm thử tự động
```

Công nghệ chính: TypeScript, Node.js, Express 4, EJS, Knex, better-sqlite3, tedious, bcryptjs, helmet, express-session, Bootstrap 5, qrcode, Vitest.

## Cơ sở dữ liệu

Lược đồ gồm 23 bảng, được định nghĩa một lần bằng Knex và dùng được cho cả SQLite và SQL Server.

Để chạy trên SQL Server:

1. Tạo cơ sở dữ liệu, chạy lần lượt `db/sqlserver/01_schema.sql` và `db/sqlserver/02_rang_buoc_nang_cao.sql`.
2. Đặt `DB_CLIENT=mssql` và các biến `MSSQL_*` trong `.env`.

Tệp thứ hai bổ sung các chốt chặn ở mức cơ sở dữ liệu gồm hàm tính tổng tiền và tiền hoàn, trigger kiểm tra chuyển trạng thái đơn, sức chứa, lịch phòng, đặt cọc, và các thủ tục tạo hoặc hủy đơn. Ứng dụng vẫn kiểm tra các quy tắc này ở lớp nghiệp vụ nên hành vi nhất quán trên cả hai hệ quản trị.

## Bảo mật

- Mật khẩu băm bằng bcrypt, thông báo đăng nhập sai không tiết lộ trường nào sai.
- Chống CSRF cho mọi biểu mẫu thay đổi dữ liệu, cookie phiên `httpOnly`, `sameSite=lax`.
- `helmet` với Content-Security-Policy, EJS tự thoát ký tự đặc biệt.
- Phân quyền theo vai trò, mọi dịch vụ kiểm tra quyền sở hữu dữ liệu (khách chỉ thấy đơn của mình, chủ chỉ thao tác trên homestay của mình).
- Kiểm tra tệp tải lên theo nội dung, giới hạn kích thước, đặt tên ngẫu nhiên.
- Không lưu hay xử lý thông tin thẻ thanh toán.
- Dữ liệu gửi cho dịch vụ AI được giới hạn theo nguyên tắc quyền tối thiểu.

Phát hiện lỗ hổng bảo mật, vui lòng báo riêng cho người bảo trì thay vì mở issue công khai.

## Kiểm thử

```bash
npm test                  # chạy 68 kịch bản (nghiệp vụ và HTTP)
npx tsc --noEmit          # kiểm tra kiểu
```

Bộ kiểm thử chạy trên SQLite trong bộ nhớ, bao phủ tìm kiếm, đặt phòng và chống trùng, vòng đời đơn, thanh toán chuyển khoản, hủy và đổi đơn, đánh giá, đối tác, hỗ trợ và AI, tải tệp, phân quyền và CSRF. Kiểm thử không bao giờ gọi dịch vụ AI thật.

Hiệu năng tham chiếu: tìm kiếm trên 1.000 phòng có thời gian xử lý trung vị khoảng 11 ms (đo ở lớp nghiệp vụ trên SQLite trong bộ nhớ, chưa tính mạng).

## Triển khai

```bash
npm ci
npm run build
NODE_ENV=production npm start
```

Danh sách việc cần làm trước khi chạy thật:

- [ ] Đặt `SESSION_SECRET` là chuỗi ngẫu nhiên dài.
- [ ] Đặt `BASE_URL` là địa chỉ `https` công khai và chạy với `NODE_ENV=production`.
- [ ] Đặt `AUTO_SEED=false` và không dùng tài khoản, dữ liệu mẫu.
- [ ] Chuyển sang SQL Server (`DB_CLIENT=mssql`) hoặc đặt tệp SQLite trên ổ đĩa bền vững có sao lưu.
- [ ] Sao lưu định kỳ cơ sở dữ liệu và thư mục `uploads/`.
- [ ] Khi chạy sau reverse proxy kết thúc HTTPS, bật `trust proxy` của Express để cookie `secure` hoạt động (hiện chưa cấu hình sẵn).
- [ ] Thay thông tin tài khoản ngân hàng mẫu bằng tài khoản thật của từng chủ homestay.

## Lộ trình

- Tự động đối soát chuyển khoản qua dịch vụ báo biến động số dư.
- Email, SMS và thông báo đẩy.
- Đồng bộ lịch phòng với các kênh bán phòng khác qua iCal.
- Mã giảm giá, khuyến mãi, đặt nhiều phòng trong một đơn.
- Tự động nén ảnh tải lên.
- Tìm kiếm theo bản đồ và ứng dụng di động.

## Đóng góp

1. Tạo nhánh từ `main`, đặt tên rõ ràng, ví dụ `feature/ma-giam-gia`.
2. Giữ nguyên kiến trúc ba lớp: quy tắc nghiệp vụ nằm ở `src/bll`, truy cập dữ liệu ở `src/dal`.
3. Bổ sung kiểm thử cho thay đổi nghiệp vụ, đảm bảo `npm test` và `npx tsc --noEmit` đều qua.
4. Không đưa `.env`, khóa API hay dữ liệu cá nhân vào commit.
5. Mở pull request mô tả rõ thay đổi và lý do.

## Bản quyền

© HomestayX. Bảo lưu mọi quyền. Giấy phép sử dụng và phân phối do chủ sở hữu mã nguồn quyết định.