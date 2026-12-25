# canholumi.com

Web cho thuê căn hộ Lumi Hà Nội. Dữ liệu lấy từ bảng hàng `https://lumihanoi.pages.dev/api/listings`.

- `build.mjs`: dựng toàn bộ trang tĩnh (trang chủ, tòa, loại căn, nội thất, từng căn, sitemap, robots, llms.txt).
- `static/`: CSS, JS, favicon.
- GitHub Actions `build-deploy` chạy mỗi giờ + mỗi lần push, đẩy kết quả lên nhánh `gh-pages` (GitHub Pages, tên miền canholumi.com).
- Chạy thử: `node build.mjs duong-dan/listings.json` rồi mở thư mục `dist/`.

Không đưa ghi chú nội bộ (cột note) của bảng hàng lên web.

## Đồng bộ trực tiếp
- `apps-script/Code.gs`: cổng dữ liệu (Apps Script "canholumi-cong-du-lieu", tài khoản ductrungtran99@gmail.com, triển khai Web app – Bất kỳ ai). Chỉ trả cột an toàn, cache 30 giây.
- `live-endpoint.txt`: URL cổng dữ liệu; `static/assets/site.js` hỏi cổng mỗi 60 giây → ẩn căn đã gỡ, cập nhật giá, thêm căn mới (trang `/can-ho/xem/?id=`).
- Trang tĩnh (SEO) dựng lại mỗi 15 phút, chỉ đẩy lên khi dữ liệu đổi.

## Ngôn ngữ (28/11/2026)
- Tiếng Việt ở gốc `/`; tiếng Anh `/en/`, tiếng Hàn `/ko/`, tiếng Trung `/zh/`, tiếng Nhật `/ja/`.
- Mỗi ngôn ngữ có trang chủ danh sách căn cho thuê và trang riêng từng căn: `/<ngôn ngữ>/apartment/lumi-hanoi-<loại>-<tòa>-<mã>/`.
- Chữ giao diện nằm trong `i18n.mjs`. Các trang nối nhau bằng thẻ `hreflang`; nút đổi ngôn ngữ trên menu mở đúng căn đó ở ngôn ngữ khác.
- Sitemap riêng cho trang ngoại ngữ: `sitemap-ngoai-ngu.xml`.

## Ảnh căn hộ (08/12/2026)
- Ảnh căn không còn gọi thẳng Google Drive từ trình duyệt khách (Drive hay chặn khi tải hàng loạt → hiện dấu "?").
- `images.mjs`: lúc build tải ảnh từ Drive, nén webp 2 cỡ (`/img/can/<id>-w600.webp` cho thẻ căn, `-w1280.webp` cho trang căn) và phục vụ trên canholumi.com.
- Bộ nhớ đệm `.imgcache/` được GitHub Actions giữ giữa các lần build → mỗi ảnh chỉ tải 1 lần; mỗi lần build tải mới tối đa ~4 phút, ảnh chưa kịp tải tạm dùng link Drive và tải tiếp ở lần sau.
- Đồng bộ bảng hàng: thêm/bớt/đổi link ảnh hay đổi thứ tự trên bảng hàng → web cập nhật ở lần build kế tiếp (≤5 phút). Thay nội dung ngay trên cùng file Drive (giữ link) → mỗi ảnh được tải lại so sánh 24 giờ/lần, khác thì thay. Cần lên ngay thì đổi sang link ảnh mới trên bảng hàng.
- Ảnh nào lỗi trên trình duyệt sẽ tự đổi sang link dự phòng (`data-fb`: Drive → lh3), cuối cùng là ảnh tiện ích – không còn dấu "?".

## SEO theo bảng từ khóa (08/12/2026)
Theo file `Tu_khoa_SEO_Thue_Lumi_Ha_Noi.xlsx`:
- Trang phân khu `/cho-thue/lumi-signature/`, `/cho-thue/lumi-elite/`, `/cho-thue/lumi-prestige/` (tự tạo khi có ≥3 căn thuê; tòa S→Signature, P→Prestige, E→Elite).
- Trang theo diện tích `/cho-thue/can-ho-<54>m2/` (nhóm trong `AREA_GROUPS`, ≥3 căn).
- Trang giá `/cho-thue/gia-duoi-10-trieu/`; trang theo khoảng giá bỏ căn "giá liên hệ".
- Tiêu đề trang loại căn, tòa, nội thất, giá viết lại theo cụm "thuê chung cư/căn hộ Lumi …".
- Trang chủ, Xung quanh: thêm CapitaLand/Capital Land, Tây Mỗ, Nam Từ Liêm cũ, Đại lộ Thăng Long. FAQ mới ở trang chủ, Bảng giá, Kinh nghiệm thuê.
- Chưa làm (cần số liệu/xác nhận): 4PN, penthouse; tiểu khu Sole/Luna; phí dịch vụ, phí gửi xe; so sánh với Vinhomes Smart City.

## Người phụ trách nội dung, entity, chống trang mỏng (20/12/2026)
- Trang `/gioi-thieu/`: Trung Đức – cư dân tòa S2 Lumi, phụ trách canholumi.com (SĐT/Zalo 0977 923 284). Schema `Person` + `AboutPage`.
- Tổ chức `RealEstateAgent` có `founder`/`employee` trỏ tới Trung Đức; bài viết (bảng giá, kinh nghiệm, tiện ích, xung quanh, so sánh) đứng tên tác giả Trung Đức.
- Ô "Phụ trách nội dung" ở cuối bài viết và trang từng căn; link Giới thiệu ở chân trang và trang Liên hệ.
- Ngày cập nhật bài viết (`dateModified`, byline, sitemap) chỉ đổi khi nội dung bài đổi thật; lưu ở `/data/modified.json`.
- Trang ghép tòa + loại, loại + nội thất cần ≥5 căn (`MIN_COMBO`); không đủ thì chuyển về trang cha.
- Trang từng căn tiếng Hàn/Trung/Nhật: noindex, bỏ khỏi sitemap và hreflang (vẫn dựng để khách đổi ngôn ngữ). Tiếng Anh giữ nguyên.
- Website duy nhất: canholumi.com.

## Đẩy từ khóa mua bán + giá (25/12/2026)
Theo Search Console: từ khóa bán đang hạng 45–80, từ khóa thuê hạng 8–10.
- `/mua-ban/` nhắm "bán chung cư Lumi Hà Nội", có bảng giá, FAQ, mục cần hỏi trước khi cọc.
- Trang bán theo loại căn, phân khu (≥3 căn) và theo tòa (≥5 căn, `MIN_SALE_TOWER`); không đủ căn thì tự chuyển về `/mua-ban/`.
- `/gia-ban-lumi-ha-noi/` nhắm "giá chung cư Lumi Hà Nội"; số liệu tính từ bảng hàng.
- Trang chủ nhắm "cho thuê chung cư Lumi Hà Nội"; chân trang mọi trang trỏ về trang chủ bằng cụm này. Giữ nguyên tiêu đề `/cac-toa/` vì đang có click.
- Không làm trang mặt bằng ở web này (lumi-hanoi.com đang đứng đầu, không đụng tới).
- Chưa làm (cần anh xác nhận thông tin): bàn giao/tiến độ, duplex.

## Đẩy từ khóa cho thuê (25/12/2026, đợt 2)
- Trang loại căn + tầm giá `/cho-thue/<loại>/<giá>/` (`TB_BANDS`): cần ≥8 căn và ≤80% trang cha, không đủ thì chuyển về trang loại căn.
- Trang loại căn đổi tiêu đề theo cụm "cho thuê chung cư 3 phòng ngủ Lumi Hà Nội".
- Các trang thuê (loại, nội thất, giá, phân khu, diện tích, tòa + loại) có bảng giá theo tòa, nội thất, diện tích (`rentTables`).
- Trang chủ có khối "Giá thuê chung cư Lumi Hà Nội" (`homeRent`).
- `/cho-thue-chung-cu-tay-mo/`: từ khóa khu vực Tây Mỗ, Đại Mỗ, Nam Từ Liêm; chỉ thống kê dự án Lumi.
