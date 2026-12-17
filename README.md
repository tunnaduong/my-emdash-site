# Tùng. · 9h30-zzz.blog

Bản chuyển từ AstroPaper gồm 13 bài đã đăng, 7 thẻ và trang Giới thiệu. Nội dung nằm trong `seed/seed.json` ở định dạng Portable Text. Ba ảnh gốc được phục vụ từ `public/images`. Bản nháp mẫu của AstroPaper được bỏ qua.

## Ảnh Facebook

Mở [Ảnh Facebook trong EmDash](https://9h30-zzz.blog/_emdash/admin/plugins/facebook-cards/create) và chọn một bài đã đăng. Plugin vẽ ảnh PNG 2048 × 2048 trong trình duyệt, dùng logo từ cài đặt blog và chọn tranh nét theo từ khóa. Bạn có thể đổi tranh, dùng ảnh bìa hoặc sửa chữ trên ảnh. Các thay đổi chỉ tồn tại trong lần xem này.

Nhấn **Sao chép ảnh** rồi dán vào Facebook. Sau khi dán ảnh, nhấn **Sao chép lời đăng kèm link** để lấy phần chữ. Dùng **Tải PNG** nếu trình duyệt chặn sao chép ảnh.

Mã plugin nằm trong `src/plugins/facebook-cards/`. Logo dự phòng là `public/images/logo-blog.png`. Chạy `node --test tests/facebook-cards.test.mjs` trên Node 24 để kiểm tra dữ liệu ảnh và lời đăng.

## Cảm xúc bài viết

Trước khi chạy trên D1 mới, áp dụng `migrations/0001_post_reactions.sql` để tạo bảng `blog_reactions`. Mỗi bài nhận một cảm xúc cho mỗi mã trình duyệt. Cookie `blog-visitor` được tạo sau khi chọn cảm xúc và có thời hạn một năm. Người đọc có thể chọn lại biểu tượng hiện tại để gỡ lượt của mình.

## Nhập vào D1 mới trên máy

Chạy `pnpm dev`, mở trang chủ một lần để EmDash khởi tạo D1 rồi dừng máy chủ. Nếu chưa nhập nội dung, dùng lệnh sau trên cơ sở dữ liệu trống của dự án. Thay đường dẫn trong biến `DB` bằng tệp SQLite của D1 cục bộ, bỏ qua `metadata.sqlite`.

```sh
DB=".wrangler/state/v3/d1/miniflare-D1DatabaseObject/<id>.sqlite"
pnpm exec emdash seed seed/seed.json --database "$DB" --on-conflict update
pnpm exec wrangler d1 execute DB --local --file=seed/restore-dates.sql
pnpm exec wrangler d1 execute DB --local --file=migrations/0001_post_reactions.sql
pnpm dev
```

EmDash dùng thời điểm nhập làm ngày đăng. Sau khi nhập lần đầu, chạy `seed/restore-dates.sql` một lần trên đúng cơ sở dữ liệu để khôi phục ngày từ `original_date`. Nếu đã nhập nội dung qua trình thiết lập, bỏ qua lệnh seed. Chạy lại với `--on-conflict update` có thể ghi đè nội dung đã chỉnh sửa trong CMS.

Kiểm tra `/rss.xml` có 13 bài, mới nhất là “Cuối năm và những dự định...” ngày 15/12/2026. Khi triển khai lên Cloudflare, D1 trên máy và D1 từ xa là hai cơ sở dữ liệu riêng. Triển khai Worker không sao chép dữ liệu từ máy lên D1 từ xa.

---

# EmDash Blog Template (Cloudflare)

A clean, minimal blog built with [EmDash](https://github.com/emdash-cms/emdash) and deployed on Cloudflare Workers with D1 and R2.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/emdash-cms/templates/tree/main/blog-cloudflare)

![Blog template homepage](https://raw.githubusercontent.com/emdash-cms/emdash/main/assets/templates/blog/latest/homepage-light-desktop.jpg)

## What's Included

- Featured post hero on the homepage
- Post archive with reading time estimates
- Category and tag archives
- Full-text search
- RSS feed
- SEO metadata and JSON-LD
- Dark/light mode

## Pages

| Page | Route |
|---|---|
| Homepage | `/` |
| All posts | `/posts` |
| Single post | `/posts/:slug` |
| Category archive | `/category/:slug` |
| Tag archive | `/tag/:slug` |
| Search | `/search` |
| Static pages | `/pages/:slug` |
| 404 | fallback |

## Screenshots

| | Desktop | Mobile |
|---|---|---|
| Light | ![homepage light desktop](https://raw.githubusercontent.com/emdash-cms/emdash/main/assets/templates/blog/latest/homepage-light-desktop.jpg) | ![homepage light mobile](https://raw.githubusercontent.com/emdash-cms/emdash/main/assets/templates/blog/latest/homepage-light-mobile.jpg) |
| Dark | ![homepage dark desktop](https://raw.githubusercontent.com/emdash-cms/emdash/main/assets/templates/blog/latest/homepage-dark-desktop.jpg) | ![homepage dark mobile](https://raw.githubusercontent.com/emdash-cms/emdash/main/assets/templates/blog/latest/homepage-dark-mobile.jpg) |

## Infrastructure

- **Runtime:** Cloudflare Workers
- **Database:** D1
- **Storage:** R2
- **Framework:** Astro with `@astrojs/cloudflare`

## Local Development

```bash
pnpm install
pnpm dev
```

Open http://localhost:4321/_emdash/admin and complete the setup wizard. EmDash runs database migrations and applies the blog seed during setup. The site is available at http://localhost:4321.

## Deploying

```bash
pnpm wrangler login
pnpm deploy
```

The first deployment provisions the named D1 database and R2 bucket from `wrangler.jsonc`. See [Deploy to Cloudflare](https://docs.emdashcms.com/deployment/cloudflare/) for production setup, or use the deploy button above.

## See Also

- [Node.js variant](../blog) -- same template using SQLite and local file storage
- [All templates](../)
- [EmDash documentation](https://docs.emdashcms.com/)
