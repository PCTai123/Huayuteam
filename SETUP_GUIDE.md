# HUAYU HUB - Huong Dan Cai Dat

## Tong quan

HUAYU HUB la he thong quan ly team voi cac tinh nang:
- **Dang nhap bang Ho ten + Ma thanh vien** (chi Admin moi cap tai khoan)
- **He thong to chuc**: Founder, Co-Founder, 5 team (Design, Content, Tro giang, Hau can, Truyen thong)
- **Bang tin & Task**: Dang bai giong Facebook, binh luan, Kanban board
- **Lich lam viec**: Them su kien, nhac nho email
- **Hoat dong ngoai khoa**: Note, phe duyet/tu choi, danh dau nguoi duyet
- **Thong tin ca nhan**: The profile o goc duoi ben trai, click vao avatar bat ky de xem chi tiet

## Cac buoc cai dat

### Buoc 1: Tao Project Supabase

1. Vao [supabase.com](https://supabase.com), dang nhap hoac dang ky
2. Click **New Project**, dat ten la `huayu-hub`
3. Chon region gan nhat (Singapore hoac Tokyo)
4. Dat database password va ghi nho lai
5. Doi project khoi tao xong (khoang 2 phut)

### Buoc 2: Chay Schema SQL

1. Vao **SQL Editor** trong Supabase Dashboard
2. Mo file `schema.sql` trong thu muc du an
3. Copy toan bo noi dung, dan vao SQL Editor
4. Click **Run** de thuc thi
5. Kiem tra khong co loi - se tao ra 7 bang + trigger + RLS + RPC function

### Buoc 3: Tao tai khoan Admin dau tien

Vi chua co Admin nao trong he thong, ban can tu tao tai khoan dau tien:

1. Vao **Authentication** > **Users** trong Supabase Dashboard
2. Click **Add user** > **Create new user**
3. Nhap:
   - **Email**: `admin@huayuhub.com`
   - **Password**: `Huayuteam123`
   - **Auto Confirm User**: **BAT** (rat quan trong)
4. Click **Create user**

5. Vao **Table Editor** > `profiles`, tim dong co email `admin@huayuhub.com`
6. Cap nhat cac cot:
   - `full_name`: `Admin`
   - `member_code`: `ADMIN001`
   - `role`: `founder`
7. Luu lai

Hoac chay SQL trong SQL Editor:
```sql
UPDATE public.profiles
SET role = 'founder',
    member_code = 'ADMIN001',
    full_name = 'Admin'
WHERE email = 'admin@huayuhub.com';
```

### Buoc 4: Lay Supabase URL va Anon Key

1. Vao **Project Settings** > **API**
2. Copy 2 gia tri:
   - **Project URL** (VD: `https://abcdefgh.supabase.co`)
   - **anon public key** (chuoi dai bat dau bang `eyJ...`)

### Buoc 5: Cap nhat config.js

Mo file `config.js`, tim 2 dong dau tien va thay bang thong tin cua ban:

```javascript
const SUPABASE_URL = 'https://abcdefgh.supabase.co';        // <-- Thay bang URL cua ban
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6...'; // <-- Thay bang key cua ban
```

### Buoc 6: Chay local

Cach 1 - Dung Python:
```bash
cd /c/Users/IDEAPAD/.qianfan/workspace/2cfc7452c3714ca9a25e98b5c7b06cac
python -m http.server 8080
```

Cach 2 - Dung Node.js:
```bash
npx serve .
```

Mo trinh duyet tai: `http://localhost:8080`

**Dang nhap voi Admin:**
- Ho ten: `Admin`
- Ma thanh vien: `ADMIN001`
- (Mat khau `Huayuteam123` da duoc set trong Auth, app tu dong xu ly)

### Buoc 7: Admin tao tai khoan cho thanh vien

1. Dang nhap bang tai khoan Admin
2. Click **"Cap tai khoan moi"** o thanh ben
3. Nhap:
   - Ho va ten thanh vien
   - Ma thanh vien (VD: `MEM001`, `DESIGN01`...)
   - Chuc vu (Founder / Co-Founder / Thanh vien)
   - Team (Design / Content / Tro giang / Hau can / Truyen thong)
   - Mat khau mac dinh (hoac giu `HuayuHub123`)
4. Click **Tao tai khoan**
5. Thanh vien dang nhap bang:
   - Ho ten cua ho
   - Ma thanh vien da cap

> **Luu y**: Email cua thanh vien se tu dong tao theo dinh dang `<member_code>@huayuhub.com` (VD: `mem001@huayuhub.com`). He thong Supabase Auth su dung email nay ben duoi.

### Buoc 8: Deploy len Cloudflare Pages

1. Vao [Cloudflare Dashboard](https://dash.cloudflare.com) > **Workers & Pages**
2. Click **Create application** > **Pages** > **Upload assets**
3. Dat ten project: `huayu-hub`
4. Upload 4 file: `index.html`, `styles.css`, `config.js`, `app.js`
5. Click **Deploy**
6. Truy cap tai domain `https://huayu-hub.pages.dev`

## Cau truc file

```
.
├── index.html      # HTML chinh (auth + app + modals)
├── styles.css      # Styles (theme be/do/vang/xanh la)
├── config.js       # Supabase config + constants + helpers
├── app.js          # Logic ung dung (auth, CRUD, realtime)
├── schema.sql      # Database schema (7 bang + RLS + trigger)
└── SETUP_GUIDE.md  # File nay
```

## He thong phan quyen

| Role | Quyen |
|------|-------|
| **Founder** | Tat ca quyen: tao tai khoan, phe duyet hoat dong, quan ly task, dang bai |
| **Co-Founder** | Phe duyet hoat dong, quan ly task, dang bai (khong tao tai khoan) |
| **Member** | Dang bai, tao task, them hoat dong, xem thong tin |

## Phan mem ky thuat

- **Frontend**: HTML/CSS/JS vanilla (khong framework)
- **Database**: Supabase (PostgreSQL)
- **Auth**: Supabase Auth (email + password, login bang member_code)
- **Realtime**: Supabase Realtime (posts, tasks, events, activities, profiles)
- **Deploy**: Cloudflare Pages

## Xu ly su co

### Loi "Invalid API key"
- Kiem tra `SUPABASE_URL` va `SUPABASE_ANON_KEY` trong `config.js`

### Loi "Ma thanh vien khong dung"
- Kiem tra `member_code` trong bang `profiles` cua Supabase

### Loi "Dang nhap that bai" (sau khi nhap dung member_code)
- Vao Supabase Dashboard > Authentication > Users
- Dam bao user da duoc **Confirm** (khong bi "Pending")
- Kiem tra password cua user khop voi password da set

### Khong the tao tai khoan moi (Admin)
- Vao Authentication > Settings
- Tat **"Confirm email"** de khong can xac nhan email khi tao user
- Hoac bat **"Allow new users to signup"**

### Realtime khong cap nhat
- Vao Database > Replication > `supabase_realtime` publication
- Dam bao 7 bang deu duoc them vao publication

### Loi RLS (Row Level Security)
- Kiem tra da chay day du `schema.sql`
- Vao Table Editor, kiem tra cac bang co hieu `RLS Enabled`
