# Xác thực biên

Dưới đây là bản dịch chi tiết toàn bộ nội dung tài liệu bạn đã cung cấp, bao gồm đầy đủ các phần từ tiêu đề, tóm tắt, nội dung chính, bảng biểu và tài liệu tham khảo.

---

### **Tiêu đề và Thông tin Tác giả**

**Một Giải pháp Xác thực và Kiểm soát Truy cập Hạng nhẹ Hiệu quả cho các Thiết bị Biên IoT** *Tạp chí Quốc tế về Kỹ thuật An toàn và An ninh (International Journal of Safety and Security Engineering)* Tập 14, Số 3, Tháng 6, 2024, trang 807-813

**Tác giả:** Imane Zerraza, Zianou Ahmed Seghir, Mounir Hemam **Đơn vị công tác:** Phòng thí nghiệm ICOSI, Khoa Khoa học Máy tính, Đại học Abbes Laghrour, Khenchela 4000, Algeria **Email liên hệ:** zerraza.imane@univ-khenchela.dz

---

### **TÓM TẮT (ABSTRACT)**

Sự xuất hiện của công nghệ Internet vạn vật (IoT) mang lại những lợi ích to lớn cho cuộc sống và công việc của con người. Tuy nhiên, việc tích hợp các thiết bị IoT vào các hệ thống đa dạng đã làm nổi bật vấn đề cấp bách về an ninh. Việc bảo vệ tính bảo mật dữ liệu trong các hệ thống IoT đòi hỏi phải thực hiện các biện pháp an ninh mạnh mẽ, bao gồm cơ chế xác thực, mã hóa và kiểm soát truy cập. Khi được sử dụng hiệu quả, các biện pháp này mở đường cho sự phát triển của một hệ thống IoT hiệu quả và an toàn, mang lại lợi ích đáng kể cho người dùng cuối.

Bài báo này giới thiệu một giải pháp xác thực và kiểm soát truy cập mới được thiết kế riêng cho các thiết bị biên IoT. Cách tiếp cận được đề xuất của chúng tôi áp dụng cho mạng biên bao gồm nhiều nút, cho phép truyền dữ liệu lớn trong băng thông hạn chế dựa trên mật mã đối xứng hạng nhẹ vì nó sử dụng thuật toán Chacha20 để thiết lập khóa phiên, và duy trì giao thức quản lý danh tính và kiểm soát truy cập chính xác hơn thông qua HoBAC (Kiểm soát truy cập dựa trên thuộc tính cấp cao) và công nghệ blockchain. Chúng tôi đã phân tích thành công tính đúng đắn của giao thức bằng công cụ Scyther. Các kết quả chứng minh sự vượt trội của giao thức được đề xuất so với các phương pháp thay thế, đặc biệt là về chi phí truyền thông và thời gian.

**Từ khóa:** Internet vạn vật (IoT), giao thức xác thực, kiểm soát truy cập, Chacha20, Kiểm soát truy cập dựa trên thuộc tính cấp cao (HoBAC).

---

### **1. GIỚI THIỆU (INTRODUCTION)**

Số lượng thiết bị Internet vạn vật (IoT) ngày càng tăng có khả năng thu thập và chia sẻ lượng dữ liệu khổng lồ. Để đảm bảo dữ liệu này được thu thập và xử lý an toàn, phi tập trung là một chiến lược quan trọng. Phi tập trung liên quan đến việc sử dụng nhiều thiết bị tính toán cục bộ hoặc các cloudlet đặt gần nguồn dữ liệu, giúp giảm độ trễ và cải thiện bảo mật dữ liệu. Ngoài ra, các giải pháp quản lý danh tính như quản lý danh tính phi tập trung có thể được sử dụng để đảm bảo xác thực và ủy quyền an toàn cho các thiết bị IoT.

Mỗi thiết bị được kết nối cần có một định danh và sơ đồ địa chỉ duy nhất để tham gia an toàn vào IoT. Điều này cho phép nó được xác định và truy cập chính xác, đồng thời giúp đảm bảo an ninh cho dữ liệu được trao đổi giữa các thiết bị trong mạng. Tuy nhiên, do việc sử dụng rộng rãi các mạng cảm biến không dây (WSN), thông tin có giá trị được truyền qua các mạng theo cách không an toàn, do đó làm cho việc có các giao thức truyền dữ liệu an toàn để bảo vệ dữ liệu nhạy cảm trở nên rất quan trọng.

Với khả năng hạn chế về năng lượng, bộ nhớ và xử lý của Mạng cảm biến không dây (WSN), các hệ thống này rất dễ bị tấn công an ninh. Do đó, việc thực hiện các giao thức bảo mật mạnh mẽ để bảo vệ tính toàn vẹn và bảo mật của dữ liệu là rất quan trọng. Việc áp dụng các biện pháp bảo mật truyền thống trên các thiết bị IoT hạn chế tài nguyên có thể gặp khó khăn, vì các cơ chế bảo mật này ban đầu được thiết kế cho máy tính để bàn. Do đó, điều quan trọng là phải khám phá các giao thức bảo mật khác phù hợp cụ thể với môi trường hạn chế tài nguyên của các thiết bị và mạng IoT. Một giao thức như vậy được thiết kế cho IoT là 6LoWPAN, cho phép truyền dữ liệu an toàn các gói IPv6 qua mạng không dây IEEE 802.15.4.

Để bảo mật giao tiếp của các thiết bị IoT chống lại các cuộc tấn công độc hại, việc triển khai các giao thức bảo mật như 6LoWPAN có thể mang lại hiệu quả cao. Một trong những phương pháp hiệu quả nhất để đảm bảo an ninh cho mạng IoT là thông qua mã hóa. Để cung cấp thêm một lớp bảo mật cho mạng IoT, mật mã hạng nhẹ có thể được triển khai do tính chất tinh vi của nó. Ngoài ra, bảo mật phần cứng đóng vai trò quan trọng trong việc bảo vệ cả thiết bị và thuật toán trong mạng IoT. Một số kỹ thuật đã được đề xuất để đảm bảo bảo mật phần cứng, chẳng hạn như ẩn hoặc che giấu (masking). Các phương pháp này giúp bảo vệ dữ liệu và thiết bị khỏi các cuộc tấn công độc hại, đồng thời cho phép dữ liệu mã hóa được chuyển giao hiệu quả giữa các thực thể mạng.

Có nhiều biện pháp bảo mật và quyền riêng tư có thể được thực hiện ở cấp độ vật lý, nhưng các biện pháp này không thể đảm bảo khả năng miễn nhiễm đối với các cuộc tấn công kênh kề (side channel) và phần cứng. Để cung cấp bảo vệ bổ sung, điều quan trọng là kết hợp các biện pháp bảo mật vật lý này với các công nghệ khác như tường lửa, hệ thống phát hiện xâm nhập và các giao thức xác thực để ngăn chặn các tác nhân độc hại truy cập vào hệ thống. Ngoài ra, việc triển khai các thuật toán mã hóa an toàn và hệ thống quản lý khóa có thể giúp bảo vệ dữ liệu khỏi các cuộc tấn công kênh kề và phần cứng.

Danh tính an toàn và đáng tin cậy là điều cần thiết để xác định người dùng một cách chính xác và cung cấp dịch vụ, cũng như cho phép truy cập vào các tài nguyên và tính năng trên một mạng an toàn. Để cung cấp quản lý danh tính an toàn, các tổ chức sử dụng các giao thức xác thực mạnh mẽ như xác thực hai yếu tố hoặc sinh trắc học để xác minh người dùng. Ngoài ra, các thuật toán mã hóa an toàn và hệ thống chữ ký số có thể giúp đảm bảo danh tính được giữ an toàn khỏi các tác nhân độc hại.

Các hệ thống quản lý danh tính phi tập trung đang trở nên phổ biến vì chúng cung cấp tính minh bạch hơn, cải thiện giao tiếp và tiết kiệm chi phí. Cách tiếp cận này loại bỏ sự cần thiết của một cơ quan quản lý trung tâm và cho phép các cá nhân và thiết bị trong IoT quản lý thông tin nhận dạng cá nhân của họ một cách an toàn và đáng tin cậy. Để đảm bảo an ninh dữ liệu, các công nghệ kiểm soát truy cập truyền thống không phù hợp để sử dụng trong các hệ thống IoT do kiểm soát tập trung và quản lý truy cập phức tạp. Do đó, điều quan trọng là sử dụng các công nghệ như blockchain, sổ cái phân tán và mạng lưới tin cậy phi tập trung được thiết kế đặc biệt cho các hệ thống IoT để đảm bảo kiểm soát truy cập an toàn.

**Đóng góp của bài báo này được liệt kê như sau:** 1) Chúng tôi đề xuất một giao thức xác thực hạng nhẹ cho các thiết bị IoT trong môi trường biên. Thiết kế của chúng tôi sử dụng mật mã đối xứng để thiết lập khóa phiên bằng Chacha20.
2) Chúng tôi hạn chế đặc quyền của người dùng bằng cách sử dụng HoBAC và công nghệ blockchain.
3) Chúng tôi tăng cường bảo mật chống lại các loại tấn công khác nhau, chẳng hạn như tấn công kênh kề và tấn công Sybil.
4) Chúng tôi đánh giá hiệu suất của giao thức của mình.

Phần còn lại của bài báo được tổ chức thành nhiều phần. Phần 2 sẽ thảo luận về các biện pháp bảo mật và quyền riêng tư khác nhau cho các giao thức xác thực. Phần 3 sẽ thảo luận về giải pháp xác thực và chính sách Kiểm soát truy cập dựa trên thuộc tính cấp cao (HoBAC) cho Internet vạn vật. Phần 4 sẽ thảo luận về việc thực hiện giải pháp được đề xuất. Cuối cùng, phần 5 sẽ kết luận bài báo.

---

### **2. CÁC CÔNG TRÌNH LIÊN QUAN (RELATED WORK)**

Trong nghiên cứu trước đây [7], các cơ chế xác thực khác nhau đã được xem xét để nâng cao hiểu biết về cơ chế bảo mật này. Ngoài ra, phần này sẽ thảo luận về một số công trình đề xuất nhằm tăng cường bảo mật IoT thông qua việc triển khai các giao thức xác thực được trình bày trong Bảng 1.

Trong nghiên cứu của Salami và cộng sự [8], một sơ đồ mã hóa hạng nhẹ cho nhà thông minh dựa trên Mã hóa dựa trên danh tính có trạng thái (Stateful IBE) được đề xuất, trong đó các khóa công khai chỉ là chuỗi danh tính mà không cần chứng chỉ số. Sơ đồ này sử dụng danh tính của người gửi và người nhận để mã hóa và giải mã dữ liệu nhằm cung cấp giao tiếp an toàn giữa các thiết bị. Ngoài ra, vì không yêu cầu sử dụng chứng chỉ số, nó nhẹ hơn và dễ triển khai hơn các giải pháp khác. Điều này làm cho nó phù hợp để sử dụng trong các mạng nhà thông minh và các thiết bị kết nối khác.

Sơ đồ PMO (Phong, Matsuka, và Ogata) Stateful IBE là sự kết hợp của IBE và sơ đồ mã hóa Diffie-Hellman (DH) có trạng thái. Sơ đồ này chia quy trình mã hóa thành hai thuật toán con: mã hóa khóa và mã hóa dữ liệu, để chỉ các bản mã dữ liệu được truyền nhiều lần mà không đính kèm bản mã khóa. Kết quả đánh giá cho thấy sơ đồ đề xuất an toàn trước các cuộc tấn công văn bản rõ, khiến nó trở thành lựa chọn phù hợp cho giao tiếp an toàn trong mạng IoT.

Santoso và Vun [9] đã trình bày một giao thức xác thực an toàn sử dụng ECC cho nhà thông minh dựa trên IoT. Hệ thống được đề xuất sử dụng khung AllJoyn tập trung vào cổng (gateway), cung cấp giao diện xác thực được cải thiện cho các thiết bị Android. Sơ đồ cung cấp xác thực lẫn nhau an toàn giữa các thực thể với ít chi phí tin nhắn hơn.

Công trình của Ola và cộng sự [10] giới thiệu một sơ đồ xác thực dựa trên danh tính Mạng điều khiển bằng phần mềm (SDN) cho IoT. Sơ đồ này sử dụng danh tính chia sẻ dựa trên IPv6 ảo thông qua bộ điều khiển SDN để dịch các định dạng danh tính khác nhau được sử dụng bởi các giao thức giao tiếp khác nhau. Ngoài ra, các cổng chịu trách nhiệm xác thực thiết bị trong khi bản thân các cổng được xác thực bởi bộ điều khiển trung tâm. Sơ đồ này được thiết kế để chống lại các loại tấn công phổ biến như tấn công phát lại (replay), tấn công trung gian (man-in-the-middle) và tấn công giả mạo (masquerade), làm cho nó trở thành một lựa chọn phù hợp cho giao tiếp an toàn trong các hệ thống IoT.

Trong nghiên cứu của Ye và cộng sự [11], một kỹ thuật xác thực hiệu quả dựa trên Mật mã đường cong Elliptic (ECC) để bảo mật lớp cảm nhận của IoT. Tuy nhiên, nó không giải quyết các chính sách kiểm soát truy cập dựa trên thuộc tính giữa các thiết bị. Đây có thể là một vấn đề thú vị để xem xét thêm, vì việc phát triển một chính sách kiểm soát truy cập an toàn, mạnh mẽ cho các thiết bị IoT là cần thiết cho hoạt động đáng tin cậy.

Witkovski và cộng sự [12] đề xuất một giải pháp xác thực thiết bị IoT dựa trên khóa phiên và mật mã đối xứng. Điều này có thể có lợi trong kịch bản nhà thông minh, nơi cổng có thể tích hợp internet truyền thống và IoT để duy trì các thiết bị điện tử một cách an toàn. Loại sơ đồ xác thực này có thể giúp đảm bảo mức độ bảo mật cao cho các thiết bị trong nhà thông minh.

**Bảng 1. Tóm tắt các giao thức xác thực liên quan**

| **Giao thức** | **Cơ chế xác thực** | **Ưu điểm** | **Hạn chế** |
| --- | --- | --- | --- |
| [8] | Mã hóa dựa trên danh tính | Quy trình mã hóa chứa hai thuật toán con. | Thiếu sự mở rộng. Không thể chống lại tấn công kênh kề. |
| [9] | Xác thực dựa trên nhà thông minh | Cung cấp xác thực lẫn nhau. Các cổng xác thực thiết bị. | Không thể chống lại tấn công Sybil. Thiếu các chính sách kiểm soát truy cập. |
| [10] | Xác thực dựa trên danh tính | Sử dụng danh tính chia sẻ. Cung cấp xác thực lẫn nhau. | Không thể chống lại tấn công Sybil. |
| [11] | Xác thực dựa trên ECC | Quy mô lớn. | Thiếu các chính sách kiểm soát truy cập. |
| [12] | Xác thực dựa trên IdM và khóa | Sử dụng mật mã đối xứng. Công suất thấp. | Không thể chống lại tấn công kênh kề. |
| [13] | Mã hóa xác thực Chacha20 poly 1305 | Sử dụng mật mã đối xứng. Công suất thấp. | Không thể chống lại tấn công kênh kề. |
| [14] | Mã hóa dữ liệu Chacha20 | Sử dụng mật mã đối xứng. Công suất thấp. | Không thể chống lại tấn công kênh kề. |

Trong nghiên cứu của Santis và cộng sự [13], các tác giả đã đánh giá sự phù hợp của sơ đồ mã hóa xác thực Chacha20 - Poly1305 với dữ liệu liên kết (AEAD) cho bộ xử lý ARM Cortex-M4. Nghiên cứu cho thấy nó nhanh hơn so với AES-128 tăng tốc phần cứng ở các chế độ GCM, EAX và CCM. Điều này có thể có lợi cho các ứng dụng yêu cầu mã hóa tốc độ cao và nhẹ, chẳng hạn như các ứng dụng IoT.

Reza và cộng sự [14] đã đề xuất một cách tiếp cận kết hợp phương pháp mã hóa dữ liệu Chacha20, tạo khóa dựa trên sự hỗn loạn (chaos-based) và xác thực dựa trên khóa công khai. Dựa trên phân tích toán học, sơ đồ được đề xuất thể hiện khả năng tương thích với Lưới điện thông minh (Smart Grids - SGs), mang lại các lợi thế như giảm tiêu thụ điện năng, thời gian xử lý nhanh hơn và tăng thông lượng. Những thuộc tính này làm cho nó vừa nhanh hơn vừa tiết kiệm tài nguyên hơn. Sơ đồ bảo mật hạng nhẹ này ngăn chặn các cuộc tấn công phát lại hoặc bất kỳ cuộc tấn công thời gian nào khác, làm cho nó trở thành một giải pháp an toàn cho mạng IoT.

---

### **3. CHÍNH SÁCH XÁC THỰC VÀ HOBAC**

Một kiến trúc và giao thức bao gồm ba giai đoạn để bảo mật mạng IoT được đề xuất. Giai đoạn đăng ký được sử dụng để đăng ký các nút biên với một máy chủ tin cậy, giai đoạn xác thực được sử dụng để xác minh danh tính của các nút, và giai đoạn thiết lập khóa phiên được sử dụng để trao đổi khóa an toàn giữa các nút. Giao thức được đề xuất này có thể có lợi cho việc đảm bảo kết nối an toàn, đáng tin cậy giữa các thiết bị IoT.

### **3.1 Kiến trúc**

Trong công việc này, một cơ sở hạ tầng dựa trên điện toán biên (xem Hình 1) [15] và công nghệ blockchain để bảo mật mạng IoT được đề xuất. Thiết bị biên (hoạt động như một WSN [11]) được sử dụng để thu thập dữ liệu và một máy chủ biên được sử dụng để tham gia cơ sở hạ tầng, với một tập hợp các trạm gốc được gán cho nó. Giao thức được đề xuất sử dụng blockchain để tạo danh tính và các chính sách kiểm soát truy cập dựa trên thuộc tính cấp cao để hạn chế đặc quyền của người dùng. Ngoài ra, nó sử dụng thuật toán đối xứng Chacha20 để mã hóa. Đây có thể là một giải pháp hiệu quả, an toàn để bảo vệ dữ liệu trong mạng IoT.

**Hình 1. Kiến trúc điện toán biên** *(Mô tả hình: Hình ảnh hiển thị các lớp gồm Thiết bị biên -> Các nút sương mù (Fog Nodes) -> Trung tâm dữ liệu đám mây)*.

Trước khi tiết lộ giao thức được đề xuất, điều cần thiết là chỉ định mô hình kẻ thù được sử dụng. Một kẻ thù **Adv** với khả năng thời gian đa thức thực hiện quyền kiểm soát hoàn toàn đối với lưu lượng mạng không an toàn với ý định phá hoại an ninh của sơ đồ được đề xuất. **Adv** có khả năng giám sát một phần/toàn bộ tin nhắn được truyền qua kênh không an toàn, chẳng hạn như chặn, thay đổi và xóa tin nhắn đã truyền. **Adv** có khả năng lấy thông tin bảo mật được nhúng trên thẻ thông minh bằng cách sử dụng phương pháp phân tích năng lượng. **Adv** có thể cố gắng thu thập dữ liệu bí mật, chẳng hạn như mật khẩu bằng cách sử dụng các cuộc tấn công kênh kề. Mục tiêu của **Adv** là hoàn thành một trong những điều sau: Tính toán khóa phiên sau khi thực hiện thành công sơ đồ xác thực. Suy ra khóa bí mật dài hạn của máy chủ. Làm cho máy chủ chấp nhận sai một sơ đồ xác thực khi không tham gia với một thực thể chính hãng.

### **3.2 Giao thức xác thực**

Dưới cùng một cường độ bảo mật so với các loại mật mã khác, Chacha20 có nhiều ưu điểm như khả năng thích ứng với các thiết bị hạn chế tài nguyên. Do đó, một phương pháp xác thực lẫn nhau sử dụng Chacha20 có thể được sử dụng để thiết lập một khóa bí mật an toàn trong mạng IoT. Phương pháp này giúp đảm bảo kết nối an toàn giữa một nhóm thiết bị và cho phép dữ liệu được chia sẻ một cách an toàn và bảo mật. Các ký hiệu được sử dụng trong phần còn lại của bài báo được hiển thị trong Bảng 2.

**Bảng 2. Ký hiệu và từ viết tắt**

| **Ký hiệu** | **Mô tả** |
| --- | --- |
| $ID_{user}, ID_{Node}$ | Danh tính của người dùng/nút |
| $PK_{user}, PK_{Node}$ | Khóa công khai của người dùng/nút |
| $H, H_2$ | Hàm băm |
| $Com$ | Sơ đồ cam kết (commitment scheme) |
| $Y$ | Cam kết nhóm |
| $q$ | Phần tử của vector cam kết duy nhất |
| $V_i$ | Sự mở (The opening) |
| $n$ | Số lượng k $c(n=\|k\$ |
| $k$ | Khóa bí mật chia sẻ trước (Preshared secret key) |
| $IDK$ | Khóa một phần của nút |
| $+$ | Phép toán XOR |
| $\$ | Phép toán nối |
| $(E, D)$ | Sơ đồ mã hóa Chacha20 |
| $mk$ | Khóa bí mật của trạm gốc |
| $Params$ | Một tập hợp các tham số công khai được tạo bởi BS |

**3.2.1 Giai đoạn đăng ký nút biên**Mỗi thiết bị (nút hoặc người dùng) có thể lấy ID của mình bằng công nghệ blockchain kết hợp với chữ ký khóa công khai ngưỡng (threshold public key signatures) [17]. Điều này cho phép các thiết bị trao đổi dữ liệu an toàn và cũng tạo ra một môi trường an toàn để thực thi các hợp đồng thông minh. Ngoài ra, công nghệ blockchain giúp đảm bảo rằng các thiết bị vẫn ẩn danh trong khi vẫn tận dụng đầy đủ lợi ích của công nghệ sổ cái phân tán. Sau khi nhận được hợp đồng thông minh, máy chủ biên có thể lưu trữ nó trong cơ sở dữ liệu an toàn. Điều này đảm bảo rằng dữ liệu được lưu trữ an toàn khỏi mọi hoạt động độc hại hoặc truy cập trái phép. Ngoài ra, máy chủ biên có thể sử dụng các biện pháp bảo mật khác nhau như mã hóa, xác thực và ủy quyền để bảo vệ dữ liệu được lưu trữ trong cơ sở dữ liệu.

**3.2.2 Giai đoạn xác thực**
Người dùng gửi đến nút $(N_{1}, H(K, N_{1}))$. Nút nhận tin nhắn và gửi $(N_{2}, sigpKuser (N_{2}, N_{1}, ID_{Node}), H (K, N_{2}))$. Sau khi người dùng nhận được tin nhắn, nó gửi $(sigPKNode (N_{1}, N_{2}, ID_{user}))$. Hình 2 trình bày quá trình này.

**Hình 2. Giai đoạn xác thực** *(Mô tả sơ đồ trao đổi tin nhắn giữa User, Gateway và Sensor Node)*.

- User gửi Gateway: $N_1, H(K, N_1)$.
- Gateway chuyển tiếp cho Sensor Node: $N_1, H(K, N_1)$.
- Sensor Node trả lời Gateway: $N_2, sig_{pK}(N_2, N_1, ID_{node}), H(K, N_2)$.
- Gateway trả lời User: $N_2, sig_{pK}(N_2, N_1, ID_{node}), H(K, N_2)$.
- User gửi Gateway: $sig_{pK}(N_1, N_2, ID_{user})$.
- Gateway chuyển tiếp cho Sensor Node: $sig_{pK}(N_1, N_2, ID_{user})$.

**K:** bí mật được chia sẻ trước giữa hai thực thể. Bí mật chia sẻ trước này (K) là một công cụ bảo mật quan trọng khi nói đến giao tiếp an toàn giữa hai thực thể. Bí mật này có thể được sử dụng làm mật khẩu hoặc khóa cho mục đích xác thực và mã hóa, đảm bảo rằng dữ liệu được truyền đi được giữ an toàn khỏi bất kỳ bên thứ ba độc hại nào. Ngoài ra, bí mật chia sẻ trước có thể được sử dụng kết hợp với các biện pháp bảo mật khác như chứng chỉ số và cơ chế kiểm soát truy cập để tăng cường bảo mật hơn nữa.

**N1, N2:** số ngẫu nhiên. N1 và N2 giả ngẫu nhiên là các số được tạo bởi hai thực thể trong giao tiếp an toàn. Các số này được sử dụng như các biện pháp bảo mật bổ sung để đảm bảo giao tiếp an toàn giữa hai thực thể. Chúng thường được tạo ra khi bắt đầu quá trình giao tiếp và được sử dụng như một phần của quá trình xác thực và/hoặc mã hóa.

**H:** hàm băm. Một hàm băm, hoặc H, là một công cụ mật mã được sử dụng để tạo ra một đại diện kỹ thuật số duy nhất của dữ liệu. Một hàm băm nhận dữ liệu đầu vào và trả về một đầu ra có độ dài cố định và không thể đảo ngược. Đầu ra này sau đó có thể được sử dụng cho các mục đích khác nhau, chẳng hạn như xác minh tính toàn vẹn dữ liệu và giao tiếp an toàn. Các hàm băm thường được sử dụng kết hợp với các biện pháp bảo mật khác, chẳng hạn như cơ chế mã hóa và kiểm soát truy cập.

**3.2.3 Giai đoạn thiết lập khóa phiên**

**Thiết lập (Setup):** Trạm gốc (BS), hoạt động như các máy chủ quản lý khóa trong ATSE [17], tạo ra $G_1$ và $G_2$, cả hai đều có cùng bậc nguyên tố $q$, và chọn một ghép cặp (pairing) chấp nhận được $e: G_1 * G_1 \rightarrow G_2$, trong đó $g$ là một phần tử sinh của $G_1$. Sau đó, nó chọn $s \in Z_q$ ngẫu nhiên và tính $y = g^s$. BS cũng chọn một sơ đồ mã hóa đối xứng $(E, D)$, với $E$ đại diện cho mã hóa và $D$ đại diện cho các hoạt động giải mã. BS cũng chọn một cặp hàm băm. $H_1: \{0,1\}^* \rightarrow G_1$ và $H_2: G_2 \rightarrow \{0,1\}^n$ cho một số nguyên dương $n$, là kích thước của khóa. BS đặt khóa chủ bí mật $mk = s$ và một tập hợp các tham số công khai $params = (G_1, G_2, e, g, y, (E, D), H_1, H_2)$. BS chia sẻ $params$ với tất cả các thực thể được kết nối.

**Thiết lập (Setup - tiếp):** Khi nhận được danh tính $ID_{Node}$, BS kiểm tra xem danh tính của người yêu cầu có thực sự là $ID_{Node}$ hay không và trả về $IDK = e(H_1(ID_{Node}))^s$ như là khóa một phần.

**Mã hóa Khóa (Key Encrypt):** Người gửi thực hiện các việc sau:

- Chọn một khóa đối xứng $K$.
- Nếu $st$ rỗng, thực hiện các nhiệm vụ sau:
    - Chọn $r \in Z_q$ một cách ngẫu nhiên.
    - Đặt $st = (r, g^r, e(H_1(ID_{Node}), y))$.
- Ngược lại, thực hiện như sau:
    - Phân tích $st$ thành $(r, g^r, e(H_1(ID_{Node}), y))$.
    - Chọn một giá trị ngẫu nhiên mẫu $v_i$.
    - Tính cam kết $y$ và $q_i$.
- Với mỗi $i \in [n]$, người gửi thực hiện:
    - Tính khóa toàn bộ cụ thể cho tin nhắn $wk_i = e(H_1(ID_{Node}), H_2(com(k_i, v_i)))^s$.
    - Tạo $ck_i (ID_{Node}, H_2(com(k_i, v_i)), y, q_i, e_i)$ trong đó $e_i = PRG(wk_i) \oplus (k_i || v_i)$.
- Đầu ra $tck = (ck_1, ck_2, ck_N)$ là "bản mã khóa".

**Mã hóa Dữ liệu (DataEncrypt):** Tìm khóa đối xứng $K$, sau đó thực hiện các tác vụ sau:

- Tính $c_m = E_K(m)$.
- Trả về $c_m$ là "bản mã dữ liệu".

**Giải mã Khóa (DKeyDecrypt):** Sau khi nhận được bản mã khóa $ck$, người nhận tiến hành thực hiện các hành động sau với $ID_{Node}$:

- Tính $wk = (H_1(IDK), H_2(com(k_i, v_i)))$.
- Giải mã $e$ thành $(k || v) = prg(wk) \oplus e$.
- Xác minh cam kết $y$ với sự mở $v_1$; nếu nó trả về 0 thì đầu ra là 1, ngược lại đầu ra là $k$.

**Giải mã Dữ liệu (DataDecrypt):** Sau khi nhận được bản mã dữ liệu $c_{m_i}$, người nhận xác định $k$ và sau đó sử dụng $k$ để giải mã khóa đối xứng, tiến hành các hành động sau:

- Tính $m = D_k(c_m)$.
- Trả về $m$.

### **3.3 Mô hình kiểm soát truy cập dựa trên thuộc tính cấp cao (HoBAC)**

Đảm bảo an ninh trong môi trường IoT động là một nhiệm vụ nổi bật và đầy thách thức. Kiểm soát truy cập là một trong những khía cạnh thiết yếu của bảo mật dữ liệu, vì nó giúp kiểm soát quyền truy cập thông tin dựa trên các chính sách truy cập được xác định trước. HoBAC [18] là một mô hình kiểm soát truy cập mới, là sự tổng quát hóa của ABAC, và giúp tạo ra các chính sách kiểm soát truy cập linh hoạt cho cả hệ thống IoT và phi IoT, bằng cách xây dựng phân cấp các thực thể dựa trên các thuộc tính. Mô hình HoBAC cũng hỗ trợ các hoạt động thành phần và tổng hợp tinh vi, cho phép các chính sách truy cập có khả năng thích ứng cao trong nhiều tình huống thực tế.

Mô hình HoBAC bao gồm ba thành phần chính: thực thể, chủ thể, đối tượng và ngữ cảnh. Các thực thể là sự kết hợp của ba khái niệm cơ bản của ABAC (chủ thể, đối tượng và ngữ cảnh), và đại diện cho các thực thể yêu cầu quyền truy cập vào một đối tượng để thực hiện một thao tác. Chủ thể là các thực thể yêu cầu quyền truy cập vào một đối tượng, trong khi đối tượng là các tài nguyên được yêu cầu bởi chủ thể. Ngữ cảnh là các bối cảnh hoạt động mà trong đó các yêu cầu truy cập xảy ra. Cùng nhau, các thành phần này tạo thành nền tảng của chính sách HoBAC.

Các thuộc tính trong mô hình HoBAC được xác định bởi một ID và một giá trị, trong đó ID là một định danh duy nhất có thể được sử dụng để xác định chính thuộc tính đó và giá trị là một giá trị của một loại nào đó. ID thuộc tính được gán cho mỗi thực thể trong hệ thống và sau đó có thể được sử dụng để thiết lập các chính sách kiểm soát truy cập dựa trên các giá trị liên quan đến các thuộc tính. Quy tắc kiểm soát truy cập hoặc chính sách truy cập trong HoBAC được thể hiện bằng các quy tắc xác định xem yêu cầu truy cập nên được cho phép hay từ chối. Các quyết định truy cập dựa trên chiến lược dựa trên thuộc tính đánh giá giá trị của các thuộc tính từ chủ thể, đối tượng và ngữ cảnh, và kiểm tra một tập hợp các quy tắc được chỉ định theo các thuộc tính này. Chính sách truy cập có thể được tùy chỉnh bằng cách sử dụng hệ thống dựa trên thuộc tính để tạo ra một hệ thống kiểm soát truy cập mạnh mẽ nhưng linh hoạt cho các hệ thống IoT và phi IoT.

Các hoạt động tổng hợp cho phép liên kết các thuộc tính từ các thực thể, cho phép một đối tượng duy nhất (chủ thể hoặc ngữ cảnh) được tạo ra với mức độ trừu tượng cao bằng cách sử dụng một hoặc nhiều thuộc tính. Điều này làm cho nó có thể tạo ra các chính sách kiểm soát truy cập được điều chỉnh theo các yêu cầu cụ thể và giúp đảm bảo rằng chỉ những người dùng được ủy quyền mới có quyền truy cập vào các tài nguyên cần thiết. Quy trình chính sách kiểm soát truy cập trong HoBAC cho phép nhiều chủ thể hoặc đối tượng được kết hợp bằng cách sử dụng các hoạt động tổng hợp, tạo ra một yêu cầu duy nhất cho quyền truy cập hoặc đặc quyền tài nguyên thay vì gửi nhiều yêu cầu. Quá trình trừu tượng hóa này giúp cung cấp một lớp bảo mật bổ sung, vì nó ngăn chặn sự thao túng trực tiếp các chủ thể và đối tượng cấp thấp. Ngoài ra, quá trình này giúp quản lý và thực thi các chính sách kiểm soát truy cập trong hệ thống dễ dàng hơn, vì cần xử lý ít yêu cầu và truy vấn hơn, cho phép hệ thống quản lý danh tính an toàn và đáng tin cậy hơn.

---

### **4. THỰC HIỆN (IMPLEMENTATION)**

Thiết bị biên được triển khai bằng cách sử dụng framework Python PyFUNS (framework python cho các cảm biến mạng phổ biến (PyFUNS được thiết kế cho các thiết bị hạn chế tài nguyên, cung cấp API trực quan và thân thiện với người dùng để xây dựng các ứng dụng IoT. Nó cũng hỗ trợ ContikiOS, giúp dễ dàng triển khai các ứng dụng trong môi trường phân tán và trên nhiều nền tảng.)) [19], trong khi thuật toán Chacha20 được sử dụng để mã hóa tin nhắn. Sơ đồ giao thức được triển khai bằng Python và thực thi trên ContikiOS, một hệ điều hành mã nguồn mở được thiết kế dành riêng cho IoT. Nền tảng này được chọn do khả năng hỗ trợ các thiết bị hạn chế tài nguyên, cũng như chi phí bộ nhớ và xử lý thấp. Điều này làm cho nó trở thành một nền tảng lý tưởng cho các giao thức truyền dữ liệu và xác thực an toàn trong mạng IoT. Ngoài ra, ROSITA++ [20] được sử dụng để phát hiện và loại bỏ rò rỉ bậc cao, và tự động bảo vệ việc triển khai được che giấu (masked implementation) của Chacha [21]. Các biện pháp này giúp đảm bảo truyền dữ liệu an toàn và bảo vệ khỏi các tác nhân độc hại, do đó làm cho việc trao đổi thông tin nhạy cảm giữa các thực thể mạng trở nên an toàn hơn.

### **4.1 Chứng minh bảo mật với Scyther**

Scyther [22] nổi lên như một công cụ mạnh mẽ và hiệu quả để kiểm tra kỹ lưỡng và xác định các vi phạm bảo mật tiềm ẩn và lỗ hổng trong các giao thức bảo mật. Khả năng phân tích tự động của nó cho phép xem xét toàn diện hành vi của giao thức, đánh giá hiệu quả khả năng phục hồi của nó trước một loạt các cuộc tấn công tiềm năng. Một trong những tính năng nổi bật của Scyther, Niagree, cung cấp sự đảm bảo cho các bên giao tiếp về việc truyền an toàn và trình tự chính xác của các tin nhắn, củng cố niềm tin vào tính toàn vẹn của trao đổi dữ liệu. Hơn nữa, việc bao gồm tính năng Alive phục vụ để xác thực các bước giao thức, đảm bảo ủy quyền thích hợp bởi các bên liên quan và giảm thiểu rủi ro truy cập trái phép. Ngoài ra, tính năng Weakagree của Scyther hoạt động như một cơ chế phòng thủ quan trọng chống lại các cuộc tấn công mạo danh, củng cố thêm tư thế an ninh của mạng IoT. Thông qua việc tích hợp các tính năng tiên tiến này, Scyther tạo điều kiện thiết lập một môi trường an toàn và đáng tin cậy cho việc truyền dữ liệu trong mạng IoT, tạo niềm tin vào tính toàn vẹn của các kênh giao tiếp.

### **4.2 Phân tích bảo mật của giao thức được đề xuất**

**Xác thực lẫn nhau:** Đóng vai trò như một cơ chế để xác minh rằng giao tiếp xảy ra giữa các bên dự định. Vì 'K' đại diện cho một giá trị chia sẻ dài hạn được sử dụng cho xác thực lẫn nhau, điều đó ngụ ý rằng hai thực thể đã trao đổi khóa này trước đó. Để đảm bảo xác thực an toàn, khóa chia sẻ phải được bảo vệ an toàn khỏi các tác nhân độc hại và được bảo vệ khỏi truy cập trái phép.

**Tấn công kênh kề (Side channel attacks):** Là một loại tấn công có thể được sử dụng để kiểm tra các thuật toán mật mã và khai thác thông tin liên quan đến tiêu thụ năng lượng, thời gian thực thi và trường điện từ. Để bảo vệ chống lại các loại tấn công này, giao thức đề xuất của chúng tôi sử dụng công cụ ROSITA để bảo vệ việc triển khai được che giấu của Chacha, giúp loại bỏ hơn 99% rò rỉ từ việc triển khai mật mã. Điều này gây khó khăn cho kẻ tấn công trong việc lấy bất kỳ thông tin hữu ích nào từ các thiết bị mã hóa, do đó giúp đảm bảo truyền dữ liệu an toàn trong mạng IoT.

**Tấn công Sybil:** Để bảo vệ chống lại cuộc tấn công Sybil, giao thức của chúng tôi sử dụng các giao thức xác thực an toàn như xác thực hai yếu tố hoặc sinh trắc học để xác minh rằng người dùng là hợp pháp. Ngoài ra, việc thực hiện các kỹ thuật kiểm soát truy cập như Kiểm soát truy cập dựa trên thuộc tính cấp cao (HoBAC) và các thuật toán mã hóa an toàn cũng có thể giúp giảm thiểu rủi ro của một cuộc tấn công Sybil. Cuối cùng, việc sử dụng mạng lưới tin cậy phân tán và công nghệ blockchain có thể giúp đảm bảo rằng chỉ những người dùng được xác thực mới có thể truy cập mạng.

**An toàn chống lại tấn công phát lại (Reply attack):** Việc sử dụng cam kết và số ngẫu nhiên trong giao thức được đề xuất giúp bảo vệ chống lại các cuộc tấn công phát lại, vì kẻ tấn công sẽ không thể gửi các tin nhắn trùng lặp. Cam kết đảm bảo rằng mọi bước đều được xác minh, trong khi các số ngẫu nhiên tạo ra các giá trị duy nhất cho mỗi phiên, gây khó khăn cho kẻ tấn công gửi lại cùng một tin nhắn. Bằng cách thực hiện các biện pháp này, hệ thống có thể giúp đảm bảo truyền dữ liệu an toàn và bảo vệ chống lại các tác nhân độc hại.

**Tấn công trung gian (Man-in-the-middle attack):** Điều này đề cập đến một hình thức tấn công mạng trong đó kẻ tấn công bí mật chặn và chuyển tiếp tin nhắn giữa hai thực thể đang có ấn tượng rằng họ đang giao tiếp trực tiếp. Vì không thể biết khóa chia sẻ trước giữa các thực thể. Ngoài ra, rất khó để kẻ tấn công lấy được thông tin hữu ích $(N_1, N_2, ID_{Node})$ từ các tin nhắn được gửi đến người dùng.

**An toàn chống lại các cuộc tấn công thám mã (Cryptanalysis attacks):** Các cuộc tấn công này tập trung vào bản mã và cố gắng phá vỡ mã hóa bằng cách tìm khóa mã hóa để lấy văn bản rõ. Để bảo vệ chống lại loại tấn công này, bạn có thể sử dụng khóa phiên được truyền riêng biệt trong một thuật toán con an toàn mà không đính kèm bản mã dữ liệu.

**Ẩn danh người dùng (User anonymity):** Giả sử một kẻ tấn công sở hữu một tin nhắn được ký hiệu là $A_{IDnode} (N_2, SigpKuser (N_2, N_1, ID_{Node}), H(K, N_2))$. Tuy nhiên, việc trích xuất $ID_{Node}$ là đặc biệt khó khăn do sự cần thiết phải xác minh chữ ký bằng khóa riêng của người dùng, một mẩu thông tin thuộc về người dùng. Ngoài ra, rất khó để lấy số ngẫu nhiên $N_1$, $N_2$ và $K$ khóa chia sẻ trước. Do đó, sơ đồ của chúng tôi thiết lập chắc chắn sự ẩn danh mạnh mẽ của người dùng.

**Không thể truy vết người dùng (User un-traceability):** Hãy xem xét một kẻ tấn công A, kẻ chặn hai tin nhắn, $A_{IDnode}$ và $A'_{IDnode}$, bắt nguồn từ một kênh có thể truy cập công khai với mục đích truy vết người dùng. Trong trường hợp bất kỳ yếu tố nào trong cả hai tin nhắn khớp nhau, A có thể suy luận rằng các tin nhắn được gửi bởi cùng một người dùng. Tuy nhiên, sơ đồ của chúng tôi ngăn chặn một cách khéo léo khả năng truy vết người dùng tấn công vì các giá trị trong $A_{IDnode}$ và $A'_{IDnode}$ được hình thành bằng cách sử dụng nonce ngẫu nhiên, $N_1$ và $N_2$. Do đó, các giá trị này là riêng biệt cho mỗi phiên và chỉ tồn tại hợp lệ trong phiên cụ thể đó.

---

### **5. ĐÁNH GIÁ HIỆU SUẤT (PERFORMANCE EVALUATION)**

Trong phần này, chúng tôi đánh giá hiệu suất của giao thức được đề xuất bằng cách thực hiện so sánh với các giao thức khác, chẳng hạn như các giao thức do Shahidinejad và cộng sự [23], Chen và cộng sự [24], Chen và cộng sự [25] và Kumer và Om [26] đề xuất, về thời gian tính toán và chi phí truyền thông.

Thời gian tính toán của các giao thức này, bao gồm cả giao thức được đề xuất của chúng tôi, được minh họa trong Hình 3. Từ phân tích biểu đồ thanh, rõ ràng là giao thức của chúng tôi thể hiện thời gian tính toán ngắn nhất so với các nghiên cứu của Shahidinejad và cộng sự [23], Chen và cộng sự [24], Chen và cộng sự [25] và Kumer và Om [26], với khoảng 13ms, 41ms, 24.77ms và 30.9166ms.

**Hình 3. So sánh chi phí thời gian** *(Mô tả biểu đồ: Trục tung là Chi phí thời gian (mili giây), trục hoành là các nghiên cứu. Cột của "ours" (chúng tôi) thấp nhất, dưới 10ms, trong khi [24] cao nhất trên 40ms)* .

Trong so sánh chi phí truyền thông, như được minh họa trong Hình 4, giao thức được đề xuất của chúng tôi vượt trội so với các giao thức liên quan khác. Chi phí truyền thông cho sơ đồ của chúng tôi là 1552 bit, trong khi giao thức đối tác của Shahidinejad và cộng sự [23], Chen và cộng sự [24], Chen và cộng sự [25], Kumer và Om [26], chịu chi phí cao hơn lần lượt là 1954 bit, 3904 bit, 2496 bit và 4800 bit. Sự chênh lệch này làm nổi bật hiệu quả chi phí của sơ đồ được đề xuất của chúng tôi trong chi phí truyền thông, và nó nhấn mạnh thêm các tính năng bảo mật toàn diện được nhúng trong giải pháp của chúng tôi, bảo vệ chống lại một loạt các thuộc tính bảo mật và các mối đe dọa tiềm ẩn.

**Hình 4. So sánh chi phí truyền thông** *(Mô tả biểu đồ: Trục tung là Chi phí truyền thông (bit). Cột của "ours" thấp nhất, trong khi [26] cao nhất gần 5000 bit)* .

---

### **6. KẾT LUẬN VÀ CÁC CÔNG VIỆC TƯƠNG LAI**

Sự gia tăng số lượng thiết bị được kết nối đã làm phát sinh vô số rủi ro và thách thức bảo mật cho các hệ thống IoT. Sự phân bố rộng rãi của các thiết bị IoT tạo ra những khó khăn đáng kể trong việc thực thi xác thực bảo mật và kiểm soát truy cập, khiến chúng dễ bị tấn công bởi các loại tấn công khác nhau của các đối thủ độc hại. Do đó, bắt buộc phải phát triển các biện pháp bảo mật mạnh mẽ có thể giải quyết các thách thức độc đáo do mạng IoT đặt ra. Bằng cách liên tục nâng cao và cập nhật các biện pháp này, chúng ta có thể giúp đảm bảo rằng các hệ thống IoT vẫn an toàn và bảo vệ quyền riêng tư của người dùng.

Sơ đồ xác thực và kiểm soát truy cập được đề xuất của chúng tôi đã được chứng minh là có hiệu quả cao trong việc bảo mật Mạng cảm biến không dây (WSN) trong các hệ thống IoT. Việc sử dụng kiến trúc biên đã đóng vai trò quan trọng trong việc giảm độ trễ mạng và cải thiện thời gian phản hồi, từ đó nâng cao hiệu suất tổng thể của hệ thống. Bằng cách sử dụng thuật toán đối xứng để tạo khóa phiên, chúng tôi đã đảm bảo rằng hệ thống được trang bị các cơ chế bảo mật mạnh mẽ. Nhìn chung, việc thực hiện thành công sơ đồ được đề xuất trong một hệ thống IoT dựa trên WSN nhấn mạnh tầm quan trọng của việc phát triển các giao thức xác thực và kiểm soát truy cập hiệu quả và an toàn để giải quyết các thách thức bảo mật độc đáo do mạng IoT đặt ra.

Để xác nhận tính bảo mật của giao thức được đề xuất của chúng tôi, chúng tôi đã kiểm tra giao thức bằng công cụ Scyther để đảm bảo sự vững chắc của nó chống lại các phương thức tấn công đa dạng. Chúng tôi đã so sánh rộng rãi giao thức được đề xuất của mình với các giao thức thay thế được sử dụng trong cơ sở hạ tầng điện toán biên. Những phát hiện của chúng tôi chỉ ra rằng cả thời gian tính toán và chi phí truyền thông của giao thức được đề xuất của chúng tôi đều thấp hơn đáng kể so với các giao thức thay thế. Ngoài ra, giao thức được đề xuất của chúng tôi vượt trội về mặt bảo mật và duy trì thiết kế nhẹ, định vị nó là một lựa chọn thuận lợi trong miền điện toán biên.

Trong tương lai, nghiên cứu sẽ bao gồm thử nghiệm bổ sung, kết hợp các kiến trúc thay thế như điện toán sương mù (fog computing). Cuộc điều tra cũng sẽ đi sâu vào các thuật toán mã hóa, bao gồm AES, và khám phá các thuật toán đối xứng và bất đối xứng khác nhau.

---

### **TÀI LIỆU THAM KHẢO (REFERENCES)**

[1] Zadeh, H.H., Soyata, T., Kantarci, B., Boukerche, A., Kaptan, C. (2018). Sensing, communication and security planes: A new challenge for a smart city system design, Computer Networks, 144: 163-200. [https://doi.org/10.1016/j.comnet.2018.08.001](https://doi.org/10.1016/j.comnet.2018.08.001) 
[2] Khattak, H.A., Shah, M.A., Khan, S., Ali, I., Imran. M. (2019). Perception layer security in Internet of Things. Future Generation Computer Systems, 100: 144-164. [https://doi.org/10.1016/j.future.2019.04.038](https://doi.org/10.1016/j.future.2019.04.038) 
[3] Hameed, A., Alomary, A. (2019). Security issues in IoT: A survey. In 2019 International Conference on Innovation and Intelligence for Informatics, Computing, and Technologies (3ICT), Sakhier, Bahrain, pp. 1-5. [https://doi.org/10.1109/3ICT.2019.8910320](https://doi.org/10.1109/3ICT.2019.8910320) 
[4] Jungk, B., Petri, R., Stottinger, M. (2018). Efficient side-channel protections of ARX ciphers. IACR Transactions on Cryptographic Hardware and Embedded Systems, 2018(3): 627-653. [https://doi.org/10.13154/tches.v2018.13.627-653](https://doi.org/10.13154/tches.v2018.13.627-653) 
[5] Habibzadeh, H., Nussbaum, B.H., Anjomshoa, F., Kantarci, B., Soyata, T. (2019). A survey on cybersecurity, data privacy, and policy issues in cyber-physical system deployments in smart cities. Sustainable Cities and Society, 50: 101660. [https://doi.org/10.1016/j.scs.2019.10166](https://doi.org/10.1016/j.scs.2019.10166) 
[6] Zhu, X.Y., Badr, Y. (2018). A Survey on blockchain-based identity management systems for the Internet of Things. In 2018 IEEE International Conference on Internet of Things (iThings) and IEEE Green Computing and Communications (GreenCom) and IEEE Cyber, Physical and Social Computing (CPSCom) and IEEE Smart Data (SmartData), Halifax, NS, Canada, pp. 1568-1573. [https://doi.org/0.1109/Cybermatics_2018.2018.00263](https://doi.org/0.1109/Cybermatics_2018.2018.00263) 
[7] Bangare, P.S., Patil, K.P. (2022). Study and analysis of various authentication and authorization for IoT devices: A challenging overview. International Journal of Safety and Security Engineering, 12(2): 209-216. [https://doi.org/10.18280/ijsse.120209](https://doi.org/10.18280/ijsse.120209) 
[8] Salami, S.A., Baek, J., Salah, K., Damiani, E. (2016). Lightweight encryption for smart home. In 2016 11th International Conference on Availability, Reliability and Security (ARES), Salzburg, Austria, pp. 382-388. [https://doi.org/10.1109/ARES.2016.40](https://doi.org/10.1109/ARES.2016.40) 
[9] Santoso, F.K., Vun, N.C.H. (2015). Securing IoT for smart home system. In 2015 International Symposium on Consumer Electronics (ISCE), Madrid, Spain, pp. 1-2. [http://doi.org/10.1109/ISCE.2015.7177843](http://doi.org/10.1109/ISCE.2015.7177843) 
[10] Ola, S., Abdallah, S., Elhajj, I.H., Chehab, A., Kayssi, A. (2016). Identity-based authentication scheme for the Internet of Things. In 2016 IEEE Symposium on Computers and Communication (ISCC), Messina, Italy, pp. 1109-1111. [http://doi.org/10.1109/ISCC.2016.7543884](http://doi.org/10.1109/ISCC.2016.7543884) 
[11] Ye, N., Zhu, Y., Wang, R.C., Malekian, R., Lin, Q.M. (2014). An efficient authentication and access control scheme for perception layer of Internet of Things. Applied Mathematics and Information Sciences, 8(4): 1617-1624. [http://doi.org/10.12785/amis/080416](http://doi.org/10.12785/amis/080416) 
[12] Witkovski, A., Santin, A., Abreu, V., Marynowski, J. (2015). An IdM and key-based authentication method for providing single sign-on in IoT. In 2015 IEEE Global Communications Conference (GLOBECOM), San Diego, CA, pp. 1-6. [https://doi.org/10.1109/GLOCOM.2015.7417597](https://doi.org/10.1109/GLOCOM.2015.7417597) 
[13] Santis, F.D., Schauer, A., Sigl, G. (2017). Chacha20-Poly1305 authenticated encryption for high-speed embedded IoT applications. In Design, Automation and Test in Europe Conference and Exhibition (DATE), 2017, Lausanne, Switzerland, pp. 692-697. [https://doi.org/10.23919/DATE.2017.7927078](https://doi.org/10.23919/DATE.2017.7927078) 
[14] Reza, S.M.S., Ayob, A., Arifeen, M., Amin, N., Saad, M.H.M., Hussain, A. (2020). A lightweight security scheme for advanced metering infrastructures in smart grid. Bulletin of Electrical Engineering and Informatics, 9(2): 777-784. [http://doi.org/10.11591/eei.v9i2.2086](http://doi.org/10.11591/eei.v9i2.2086) 
[15] Hassija, V., Chamola, V., Saxena, V., Jain, D., Goyal, P., Sikdar, B. (2019). A survey on IoT security: Application areas, security threats, and solution architectures. IEEE Access, 7: 82721-82743. [https://doi.org/10.1109/ACCESS.2019.2924045](https://doi.org/10.1109/ACCESS.2019.2924045) 
[16] Bernstein, D. (2008). Chacha, a variant of Salsa20. SASC 2008 the State of the Art in Stream Ciphers. [https://cr.yp.to/chacha.html,2008](https://cr.yp.to/chacha.html,2008). 
[17] Christodorescu, M., Gaddam, S., Mukherjee, P., Sinha, R. (2021). Amortized threshold symmetric-key encryption. In Proceedings of the 2021 ACM SIGSAC Conference on Computer and Communications Security, pp. 2758-2779. [https://doi.org/10.1145/3460120.3485256](https://doi.org/10.1145/3460120.3485256) 
[18] Aliane, L., Adda, M. (2019). HoBAC: Toward a higherorder attribute-based access control model. Procedia Computer Science, 155: 303-310. [https://doi.org/10.1016/j.procs.2019.08.044](https://doi.org/10.1016/j.procs.2019.08.044) 
[19] Bocchino, S., Fedor, S., Petracca, M. (2015). PyFUNS: A python framework for ubiquitous networked sensors. Wireless Sensor Networks, Springer, Cham, pp. 1-18. [https://doi.org/10.1007/978-3-319-15582-1_1](https://doi.org/10.1007/978-3-319-15582-1_1) 
[20] Shelton, M.A., Chmielewski, L., Samwel, N., Wagner, M., Batina, L., Yarom, Y. (2021). Rosita++: Automatic higher-order leakage elimination from cryptographic code. In CCS. Special Interest Group on Security, Audit and Control (SIGSAC) of the Association for Computing Machinery (ACM), pp. 685-699. [http://doi.org/10.1145/3460120.3485380](http://doi.org/10.1145/3460120.3485380) 
[21] Shelton, M.A., Samwel, N., Batina, L., Regazzoni, F., Wagner, M., Yarom, Y. (2021). Rosita: Towards automatic elimination of power-analysis leakage in ciphers. In 28th Annual Network and Distributed System Symposium, pp. 21-25. [http://doi.org/10.14722/ndss.2021.23137](http://doi.org/10.14722/ndss.2021.23137) [22] [https://people.cispa.io/cas.cremers/scyther/](https://people.cispa.io/cas.cremers/scyther/), truy cập ngày 16 tháng 3 năm 2024. 
[23] Shahidinejad, A., Ghobaei-Arani, M., Souri, A., Shojafar, M., Kumari, S. (2021). Light-edge: A lightweight authentication protocol for IoT devices in an edge-cloud environment. IEEE Consumer Electronics Magazine, 11(2): 57-63. [http://doi.org/10.1109/MCE.2021.3053543](http://doi.org/10.1109/MCE.2021.3053543) 
[24] Chen, C.M., Chen, L.L., Huang, Y.Y., Kumar, S., Wu, J.M.T. (2021). Lightweight authentication protocol in edge-based smart grid environment. EURASIP Journal on Wireless Communications and Networking, 2021: 68. [https://doi.org/10.1186/s13638-021-01930-6](https://doi.org/10.1186/s13638-021-01930-6) 
[25] Chen, C.M., Chen, Z.T., Kumari, S., Lin, M.C. (2022). LAP-IoHT: A lightweight authentication protocol for the internet of health things. Sensors, 22(14): 5401. [https://doi.org/10.3390/s22145401](https://doi.org/10.3390/s22145401) 
[26] Kumar, P., Om, H. (2024). Multi-TA model-based conditional privacy-preserving authentication protocol for fog-enabled VANET. Vehicular Communications, 47: 100785. [https://doi.org/10.1016/j.vehcom.2024.10078](https://doi.org/10.1016/j.vehcom.2024.10078)