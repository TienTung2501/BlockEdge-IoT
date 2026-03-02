Dựa trên bộ tài liệu bạn cung cấp (BRD, SDD, SRS...), tôi sẽ **mô phỏng lại hoạt động của hệ thống IoT Verify Edge** theo một kịch bản thực tế để bạn dễ hình dung nó làm gì và giải quyết vấn đề gì.

Hãy tưởng tượng chúng ta đang vận hành một **Nhà máy Thông minh (Smart Factory)**.

---

### 1. Mô phỏng hoạt động (Hệ thống làm gì?)

Chúng ta có 3 nhân vật chính trong kịch bản này:

* **Admin:** Quản lý hệ thống.
* **Thiết bị:** Một Camera giám sát (như bạn vừa hỏi) và một Cảm biến nhiệt độ (ESP32).
* **Hacker:** Kẻ muốn giả mạo thiết bị để gửi dữ liệu sai lệch.

#### **Giai đoạn 1: "Khai sinh" danh tính (Đăng ký thiết bị)**

* **Hành động:** Admin mua một Camera mới về. Thay vì chỉ cắm vào chạy ngay, Admin đăng ký Camera này lên hệ thống.
* **Hệ thống làm gì:** Hệ thống tạo một "Căn cước công dân" kỹ thuật số cho Camera này và ghi nó lên **Blockchain Cardano**.
* **Kết quả:** Danh tính của Camera là bất biến, không thể bị xóa sửa âm thầm bởi Hacker.

#### **Giai đoạn 2: "Bắt tay" an toàn (Xác thực - Authentication)**

* **Hành động:** Camera được bật nguồn và kết nối wifi. Nó muốn gửi hình ảnh về trung tâm.
* **Hệ thống làm gì (Edge Server):**
1. Edge Server chặn lại: *"Anh là ai? Chứng minh đi."*
2. Hệ thống gửi một câu đố (Challenge).
3. Camera dùng "chữ ký riêng" (Private Key) để giải câu đố và gửi lại.
4. Edge Server kiểm tra chữ ký này khớp với "Căn cước" trên Blockchain.


* **Kết quả:** Nếu đúng, Camera được cấp một **Session Key** (chìa khóa phiên tạm thời) để giao tiếp. Nếu sai, bị chặn ngay lập tức.

#### **Giai đoạn 3: "Trò chuyện" bí mật (Mã hóa & Truyền dữ liệu)**

* **Hành động:** Camera bắt đầu gửi luồng video về, Cảm biến nhiệt gửi thông số 80°C.
* **Hệ thống làm gì:**
* Dữ liệu được mã hóa bằng thuật toán **ChaCha20-Poly1305**. Đây là thuật toán "nhẹ", giúp thiết bị yếu (như cảm biến) không bị đơ khi mã hóa.
* Edge Server nhận, giải mã và đẩy vào Database để lưu trữ.


* **Kết quả:** Hacker dù có bắt được gói tin wifi cũng chỉ thấy một đống ký tự vô nghĩa, không xem được video.

#### **Giai đoạn 4: "Phân quyền" (Ủy quyền - HoBAC)**

* **Hành động:** Một nhân viên vận hành (Operator) muốn xem Camera khu vực A.
* **Hệ thống làm gì:** Bộ phân quyền (HoBAC) kiểm tra: *"Nhân viên này thuộc tổ chức nào? Có được phép xem 'Camera' tại 'Khu vực A' trong 'Giờ hành chính' không?"*.
* **Kết quả:** Nếu thỏa mãn mọi điều kiện => Cho xem. Nếu không => Từ chối (Access Denied).

#### **Giai đoạn 5: Tự vệ (Xoay vòng khóa)**

* **Hành động:** Giả sử Hacker may mắn trộm được Session Key của Camera lúc 9:00 sáng.
* **Hệ thống làm gì:** Đến 10:00 sáng (sau 1 tiếng), hệ thống tự động **hủy khóa cũ** và cấp khóa mới cho Camera.
* **Kết quả:** Chìa khóa Hacker trộm được trở nên vô dụng. Hacker bị đá văng ra khỏi hệ thống.

---

### 2. Hệ thống giải quyết các vấn đề gì?

Dựa vào kịch bản trên và tài liệu BRD (Mục 6), hệ thống giải quyết 4 vấn đề cốt tử của IoT hiện nay:

| Vấn đề thực tế | IoT Verify Edge giải quyết thế nào? |
| --- | --- |
| **1. Thiết bị giả mạo (Spoofing)**<br>

<br>Hacker mua một thiết bị giống hệt rồi giả làm cảm biến của bạn để gửi dữ liệu sai, gây hỏng dây chuyền sản xuất. | **Danh tính Blockchain:** Thiết bị giả không có Private Key khớp với danh tính đã đăng ký trên Blockchain Cardano, nên không thể vượt qua bước xác thực. |
| **2. Thiết bị "yếu" không thể bảo mật**<br>

<br>Các thiết bị IoT (như cảm biến) có RAM/CPU rất thấp, không chạy nổi các thuật toán mã hóa nặng như AES/RSA. | **Mã hóa "nhẹ" (Lightweight Crypto):** Sử dụng thuật toán **ChaCha20-Poly1305** được thiết kế riêng để chạy cực nhanh và tốn ít tài nguyên, giúp thiết bị yếu vẫn được mã hóa an toàn. |
| **3. Quản lý quyền lộn xộn**<br>

<br>Khi có hàng nghìn thiết bị, việc cài đặt ai được xem cái gì rất phức tạp và dễ sai sót. | **Phân quyền theo cấp bậc (HoBAC):** Quản lý quyền theo cấu trúc cây (Tổ chức -> Phòng ban -> Nhóm thiết bị). Chính sách áp dụng cho cha sẽ tự động áp dụng cho con, giúp quản lý dễ dàng. |
| **4. Lộ chìa khóa bảo mật**<br>

<br>Nhiều hệ thống dùng 1 chìa khóa tĩnh mãi mãi. Nếu lộ là lộ hết. | **Tự động xoay vòng khóa (Session Key Rotation):** Khóa phiên thay đổi liên tục (mặc định mỗi giờ). Rủi ro bị giới hạn trong khoảng thời gian rất ngắn. |

**Tóm lại:** Hệ thống này đóng vai trò là **"Cổng an ninh số"**, đảm bảo chỉ thiết bị thật mới được vào, dữ liệu gửi đi không ai đọc được, và chỉ người có quyền mới được xem dữ liệu đó.

Câu hỏi của bạn rất thực tế. Dựa trên thiết kế trong các tài liệu (đặc biệt là Database Design và BRD), tôi có thể khẳng định:

Đây là một **hệ thống cấp Doanh nghiệp (Enterprise/B2B)** được thiết kế theo mô hình **Multi-tenancy** (Đa thuê bao/Đa tổ chức).

Nghĩa là: Nó không giống như việc bạn mua 1 cái Camera Xiaomi/Imou về dùng cho gia đình (B2C), mà nó giống một nền tảng quản lý hạ tầng IoT cho các công ty, nhà máy, hoặc ban quản lý tòa nhà hơn.

Để bạn dễ hình dung, tôi sẽ so sánh mô hình **"Camera gia đình"** (bạn đang nghĩ) và **"IoT Verify Edge"** (hệ thống này):

### 1. Sự khác biệt về quy trình vận hành

| Đặc điểm | Camera Gia đình (Consumer IoT) | Hệ thống IoT Verify Edge (Enterprise IoT) |
| --- | --- | --- |
| **Người mua & Cài đặt** | **Bạn (Người dùng cuối).** Bạn tự mua, tự quét mã QR cài vào App điện thoại của bạn. | **Admin (Bộ phận IT/Kỹ thuật).** Admin mua thiết bị, đăng ký lên hệ thống (Blockchain), sau đó lắp đặt tại hiện trường. |
| **Quyền sở hữu** | **Cá nhân.** "Tôi sở hữu camera này, tôi xem tất cả." | **Tổ chức.** Công ty sở hữu camera. Bạn (nhân viên) chỉ được xem nếu được cấp quyền. |
| **Cách xem dữ liệu** | Mở App lên là thấy hết các camera trong nhà. | Bạn mở App/Web lên, hệ thống sẽ kiểm tra: *"Anh thuộc phòng ban nào? Chức vụ gì?"* rồi mới hiển thị những camera anh **được phép** xem. |
| **Bảo mật** | Dựa vào Mật khẩu Wifi + Tài khoản Cloud (Dễ bị lộ, bị hack xem trộm). | Dựa vào **Blockchain Identity + Session Key xoay vòng**. Hacker có mật khẩu wifi cũng không xem được vì không có Private Key. |
| **Lưu trữ** | Thẻ nhớ hoặc Cloud của hãng (bị phụ thuộc). | Lưu tại **Edge Server** (máy chủ riêng của công ty) và Database riêng. Dữ liệu không lọt ra ngoài Internet công cộng. |

### 2. Hệ thống này dành cho ai? (Use Cases)

Hệ thống này **quá phức tạp** để dùng cho một hộ gia đình đơn lẻ, nhưng lại cực kỳ phù hợp cho:

* **Nhà máy thông minh (Smart Factory):** Có hàng nghìn cảm biến và camera. Giám đốc được xem hết, nhưng công nhân tổ A chỉ được xem camera dây chuyền A.
* **Chuỗi cửa hàng (Retail):** Quản lý camera của 50 cửa hàng trên toàn quốc. Chủ chuỗi nắm quyền Admin, Cửa hàng trưởng chỉ xem được camera của shop mình.
* **Tòa nhà/Chung cư (Smart Building):** Camera an ninh, cảm biến cháy. Dữ liệu được xử lý tại chỗ (Edge) để báo động ngay lập tức kể cả khi mất Internet quốc tế.

### 3. Cấu trúc "Nhiều người dùng" trong hệ thống

Trong tài liệu **Database Design (Mục 4.2 Table: organizations)**, hệ thống được thiết kế phân tầng rõ ràng:

1. **System Admin:** Người nắm trùm cả hệ thống phần mềm (Ví dụ: Công ty cung cấp giải pháp này).
2. **Organization (Tổ chức/Công ty khách hàng):** Ví dụ: Công ty A mua giải pháp về dùng.
3. **Tenant/Department:** Các phòng ban trong Công ty A.
4. **Users:** Nhân viên trong các phòng ban.

**Tóm lại:**
Hình dung của bạn về việc "cài App và xem data" là **đúng**, nhưng nó là bước cuối cùng của người dùng (End-user).
Còn **IoT Verify Edge** tập trung giải quyết phần chìm của tảng băng: Làm sao để quản lý hàng nghìn thiết bị đó một cách an toàn, không bị hack, và phân chia quyền xem data đó cho hàng trăm nhân viên khác nhau một cách chặt chẽ.


Bạn nói **đúng**, về mặt **trải nghiệm người dùng cuối**, thì nó vẫn hoạt động theo nguyên tắc: **1 Tài khoản User có thể quản lý/xem được nhiều thiết bị.**

Tuy nhiên, **cơ chế bên dưới** (cách Database liên kết) của hệ thống này khác hoàn toàn với mô hình "Gia đình" (Consumer IoT) mà bạn đang nghĩ.

Để tôi chỉ rõ sự khác biệt thú vị này dựa trên file **Database Design** mà bạn gửi nhé:

### 1. Sự khác biệt về "Quyền sở hữu" (Ownership)

* **Mô hình Gia đình (App Camera thông thường):**
* **Cơ chế:** Thiết bị được gắn chết vào tài khoản của bạn.
* **Quan hệ:** `User A` <---> `Camera 1`. (Camera là tài sản riêng của A).
* **Vấn đề:** Nếu bạn bán nhà, bạn phải "hủy kết nối" (unbind) camera khỏi tài khoản thì chủ mới mới dùng được.


* **Mô hình IoT Verify Edge (Hệ thống này):**
* **Cơ chế:** Thiết bị KHÔNG gắn vào User. Thiết bị gắn vào **Tổ chức (Organization)**.
* **Quan hệ:**
1. `Tổ chức A` sở hữu `Camera 1`, `Camera 2`... `Camera 100`. (Xem bảng `devices` cột `organization_id`).
2. `User A` là nhân viên của `Tổ chức A`. (Xem bảng `users` cột `organization_id`).
3. Hệ thống cấp quyền: "Vì ông A là nhân viên, nên ông A thấy được 100 cái camera này".


* **Lợi ích:** Nếu ông A nghỉ việc, Admin chỉ cần xóa ông A khỏi tổ chức. 100 cái Camera vẫn nằm yên đó, không cần reset hay cài đặt lại gì cả. Người mới vào thay thế sẽ tự động thấy được 100 camera đó.



### 2. Vậy hệ thống này có dùng cho "Gia đình" được không?

**Về mặt kỹ thuật: ĐƯỢC.**

Nếu bạn muốn dùng hệ thống này cho gia đình, bạn sẽ cấu hình như sau (dựa trên bảng `organizations`):

* Tạo một Tổ chức tên là **"Gia đình ông B"**.
* **Bố (Bạn):** Đóng vai trò `Organization Admin` (Quản trị viên).
* **Mẹ, Con:** Đóng vai trò `User` (Người dùng thường).
* **Thiết bị:** Đăng ký vào tổ chức "Gia đình ông B".

Lúc này, trên App của bạn (Bố), bạn sẽ thấy và quản lý được toàn bộ Camera, khóa cửa, đèn thông minh... đúng như ý bạn muốn.

### 3. Tại sao người ta ít dùng hệ thống kiểu này cho gia đình?

Mặc dù làm được, nhưng nó giống như **"dùng dao mổ trâu để giết gà"** vì:

1. **Chi phí vận hành:** Hệ thống này chạy Blockchain Cardano (mất phí giao dịch ADA để đăng ký thiết bị), chạy Edge Server riêng, Database riêng. Gia đình bình thường dùng Cloud miễn phí của hãng (Xiaomi, Ezviz) cho tiện và rẻ.
2. **Độ phức tạp:** Để thêm 1 cái camera, bạn phải lấy Public Key, vào trang Admin đăng ký, đợi Blockchain xác nhận... thay vì chỉ quét mã QR cái "tít" là xong.

**Tóm lại:**
Hệ thống này được thiết kế để **giải quyết bài toán quy mô lớn** (hàng nghìn thiết bị, nhân sự thay đổi liên tục). Nhưng logic **"1 người quản lý nhiều thiết bị"** là hoàn toàn đúng và là tính năng cơ bản của nó.

Dựa trên tài liệu **Software Design Document (SDD)** và **Coding Standards**, hệ thống này sử dụng **Cardano Blockchain** không phải để lưu trữ dữ liệu cảm biến (vì chậm và đắt), mà đóng vai trò là **"Cốt lõi của niềm tin" (Root of Trust)**.

Dưới đây là 3 cơ chế Blockchain chính vận hành trong hệ thống:

### 1. Cơ chế "Khai sinh" định danh (Immutable Identity Registry)

Đây là tính năng quan trọng nhất. Thay vì lưu thông tin thiết bị trong Database (dễ bị Admin sửa đổi hoặc Hacker xóa), danh tính thiết bị được lưu trên Blockchain dưới dạng **UTXO (Unspent Transaction Output)**.

* **Smart Contract:** Được viết bằng ngôn ngữ **Aiken** (file `identity_registry.ak` trong thiết kế).
* **Dữ liệu trên Chain (Datum):** Mỗi thiết bị khi đăng ký sẽ tạo ra một UTXO chứa:
* `Device ID` (UUID).
* `Public Key` (Ed25519 Public Key của thiết bị).
* `Organization ID` (Thuộc về ai).
* `Status` (Active/Revoked).


* **Cơ chế hoạt động:**
1. Admin gửi giao dịch lên Cardano để "mint" (đúc) ra danh tính này.
2. Blockchain xác nhận và lưu trữ vĩnh viễn.
3. **Không ai** (kể cả người tạo ra hệ thống) có thể giả mạo danh tính này vì muốn sửa đổi phải có Private Key của ví Admin và tuân thủ logic của Smart Contract.



### 2. Cơ chế Xác thực "Off-chain" (Zero-Latency Authentication)

Bạn có thể thắc mắc: *"Blockchain chậm thế (vài chục giây/block), làm sao xác thực thiết bị trong mili-giây?"*
Hệ thống sử dụng cơ chế **Hybrid (Lai)**:

* **Bước 1 (Đồng bộ):** Edge Server (viết bằng Rust) chạy một tiến trình ngầm, liên tục đồng bộ dữ liệu từ Smart Contract trên Cardano về bộ nhớ đệm cục bộ (Local Cache/Redis). Nó chỉ tải danh sách `Public Key` và trạng thái `Active`.
* **Bước 2 (Xác thực):** Khi thiết bị kết nối:
1. Thiết bị gửi tín hiệu.
2. Edge Server gửi một "Thử thách" (Challenge - một chuỗi ngẫu nhiên).
3. Thiết bị dùng **Private Key** (nằm trong chip) để ký thử thách đó.
4. Edge Server dùng **Public Key** (lấy từ Cache đã đồng bộ từ Blockchain) để kiểm tra chữ ký.


* **Kết quả:** Việc xác thực diễn ra cực nhanh tại biên (Edge) mà không cần chờ đợi giao dịch trên Blockchain, nhưng vẫn đảm bảo độ tin cậy tuyệt đối vì Public Key gốc nằm trên Blockchain.

### 3. Cơ chế Nhật ký Bất biến (Immutable Audit Logs)

Để phục vụ việc thanh tra hoặc giải quyết tranh chấp (ví dụ: Ai đã xóa camera này? Ai đã đổi quyền truy cập?), hệ thống sử dụng Blockchain để lưu "Dấu vết".

* **Vấn đề:** Lưu toàn bộ log lên blockchain thì quá tốn phí.
* **Giải pháp (Merkle Root Anchoring):**
1. Hệ thống gom (batch) hàng nghìn dòng log hành động trong Database truyền thống.
2. Sau mỗi chu kỳ (ví dụ 1 giờ), hệ thống tạo ra một mã băm tổng (Merkle Root Hash) của toàn bộ đống log đó.
3. Chỉ gửi **duy nhất mã băm này** lên Blockchain qua một giao dịch.


* **Tác dụng:** Nếu một Hacker xâm nhập Database và xóa dòng log "Hacker đăng nhập lúc 2h sáng", mã băm của Database sẽ thay đổi và **không khớp** với mã băm đã lưu trên Blockchain. Điều này giúp phát hiện ngay lập tức việc dữ liệu bị giả mạo.

### Tóm tắt luồng kỹ thuật (Technical Stack)

Nếu bạn là lập trình viên, bạn sẽ quan tâm đến stack này trong tài liệu:

| Thành phần | Công nghệ / Thư viện | Vai trò |
| --- | --- | --- |
| **Smart Contract** | **Aiken** | Viết logic kiểm tra tính hợp lệ khi đăng ký/hủy thiết bị. |
| **Giao tiếp Chain** | **Lucid** (JS/TS SDK) hoặc **Cardano-serialization-lib** (Rust) | Backend dùng cái này để gửi transaction lên mạng lưới. |
| **Mô hình dữ liệu** | **eUTXO** | Lưu trạng thái thiết bị dưới dạng Datum gắn vào UTXO. |
| **Mã hóa** | **Ed25519** | Dùng chung thuật toán chữ ký giữa Blockchain và IoT Device để tương thích. |

**Kết luận:** Blockchain ở đây đóng vai trò như một **"Công chứng viên số"**. Nó không giữ video, không giữ nhiệt độ, nó chỉ giữ **"Giấy khai sinh"** và **"Dấu niêm phong"** của dữ liệu.