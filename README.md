# limdim.softie – website + trang quản trị

Sau khi cài đặt MỘT LẦN theo 3 bước dưới đây, bạn sửa mọi thứ ở trang quản trị, không cần GitHub hay deploy lại nữa.

## Cài đặt một lần
1. Giải nén zip, đưa TOÀN BỘ file/thư mục lên GitHub (repo đang nối với Netlify). Netlify tự build.
2. Vào Netlify → Site configuration → Environment variables → Add variable:
   - Key: `ADMIN_PASSWORD`
   - Value: mật khẩu bạn tự chọn (dài, khó đoán)
   Sau đó vào Deploys → Trigger deploy → Deploy site (1 lần).
3. Mở `https://limdimsoftie-catalog.netlify.app/admin`, đăng nhập, bấm **Lưu thay đổi** một lần để chuyển dữ liệu lên Netlify.

## Dùng hằng ngày (tại /admin)
- Đổi giá, đặt Hết hàng / Best seller ngay trên thẻ sản phẩm, rồi bấm Lưu (Ctrl+S).
- Bấm ✎ để sửa tên, mô tả, ảnh, màu; hoặc xoá sản phẩm.
- "+ Thêm sản phẩm", tải ảnh trực tiếp từ điện thoại/máy tính.
- Tab Danh mục: thêm, sửa, sắp xếp danh mục.
- Menu Khác: Hoàn tác lần lưu trước, Khôi phục dữ liệu gốc.

## Lưu ý
- Google Sheet cũ chỉ là dự phòng, bị bỏ qua sau lần lưu đầu tiên.
- Nút "Chỉnh sửa shop" kiểu cũ không dùng trên Netlify; dùng /admin.
- Chỉ nên đặt ảnh ≤ vài MB; trang tự thu nhỏ ảnh khi tải lên.
