# ▲ MERUVA

Website chính thức của **MERUVA**, gồm 4 trang. Site là HTML/CSS/JS tĩnh, deploy trên Netlify tại [meruva.vn](https://meruva.vn).

| Đường dẫn | Trang |
|---|---|
| `/` — `index.html` | **Tư vấn AI & hệ thống** cho doanh nghiệp (trang chính) |
| `/cafe/` | MERUVA Coffee: cà phê đặc sản & bánh, đặt hàng |
| `/nha-o/` | MERUVA Stay: studio cho thuê ở Gò Vấp, phòng trống, tính giá, đặt lịch xem phòng |
| `/tin-tuc/` | Tin tức (VI / EN / JA), sinh tĩnh bằng `tin-tuc/build.js` |

## Cấu trúc

| Thư mục / file | Nội dung |
|---|---|
| `assets/site.css` | Toàn bộ giao diện dùng chung. Đổi màu cả site: sửa khối `:root` |
| `assets/site.js` | Header, menu di động, ngôn ngữ, form → Supabase, tin mới trang chủ |
| `assets/i18n/*.js` | Bản EN / JA từng trang. Tiếng Việt viết thẳng trong HTML |
| `assets/stay.js` | Riêng trang Nhà ở: giá & phòng trống từ bảng `rooms`, tính giá |
| `assets/news.css` | Riêng trang Tin tức |
| `tin-tuc/` | `build.js`, `_template.html`, `news.js`, bài viết trong `content/` |
| `demo/` | Sản phẩm đã dựng, hiển thị ở mục “Sản phẩm đã dựng” trang chủ |
| `admin/` | Trang quản trị nội bộ (chạy cục bộ, Netlify chặn publish) |
| `og/` | Ảnh chia sẻ mạng xã hội |

## Ngôn ngữ

- Gắn `data-i18n="khoa"` vào phần tử, thêm bản dịch vào `assets/i18n/<trang>.js` (khối `en`, `ja`).
- Thuộc tính: `data-i18n-attr="placeholder:khoa"`.
- Chuỗi dùng chung (menu, footer, thông báo form) nằm trong `COMMON` ở `assets/site.js`.

## Form

Mọi form có `data-lead-form` ghi vào bảng `appointments` trên Supabase (trang admin đọc bảng này).
Ô có `data-note="Nhãn"` được gộp vào cột `note` theo dạng `Nhãn: giá trị · …`.

## Chạy cục bộ

```bash
npx http-server . -p 3050
```

## Deploy

Netlify chạy `node tin-tuc/build.js` mỗi lần deploy (`netlify.toml`). Lệnh này kéo bài đã xuất bản từ Supabase, sinh `tin-tuc/index*.html` và chèn 3 tin mới nhất vào trang chủ (giữa hai mốc `NEWS:START` / `NEWS:END`).

## Link cũ

Các nhánh cũ (Kitchen, Stay, News, 3D, Card, B2B/Vemil) đã gộp hoặc gỡ. `_redirects` chuyển 301 mọi link cũ sang trang mới.

## Tài liệu

- [MERUVA_BrandGuide.md](MERUVA_BrandGuide.md): brand book
- [tin-tuc/HƯỚNG-DẪN.md](tin-tuc/HƯỚNG-DẪN.md): viết bài tin tức
