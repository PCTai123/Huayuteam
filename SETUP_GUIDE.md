# HUAYU HUB - Huong Dan Cai Dat

## Tong quan

HUAYU HUB la he thong quan ly team voi cac tinh nang:
- **Dang nhap bang Ho ten + Ma thanh vien** (chi Admin moi cap tai khoan)
- **He thong to chuc**: Founder, Co-Founder, 5 team (Design, Content, Tro giang, Hau can, Truyen thong)
- **Bang tin & Task**: Dang bai giong Facebook, binh luan, Kanban board
- **Lich lam viec**: Them su kien, nhac nho email
- **Hoat dong ngoai khoa**: Note, phe duyet/tu choi, danh dau nguoi duyet
- **Thong tin ca nhan**: Profile card co anh dai dien + anh bia, upload anh truc tiep
- **Cai dat website**: Admin doi logo va khau hieu website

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
5. Kiem tra khong co loi - se tao ra 7 bang + `site_settings` + Storage bucket + trigger + RLS + RPC function

### Buoc 3: Tat "Confirm email" (QUAN TRONG)

De Admin co the tao tai khoan cho thanh vien ma KHONG can cho xac nhan email:

**Tren giao dien Supabase MOI (redesign):**

1. Vao **Authentication** > **Emails** (o menu ben trai, muc NOTIFICATIONS > Emails)
2. Tim muc **"Confirm sign up"**
   - Duoi dong chu: "Ask users to confirm their email address after signing up"
3. **Click mui ten `>` ben PHAI** dong "Confirm sign up" de mo rong
4. Trong phan mo rong ra, se thay mot **toggle cong tac** (cai tat)
5. **TAT** (disable / keo sang trai / mau xam) toggle do
6. Keo xuong DUOI CUNG trang, click nut **"Save changes"** mau xanh

> Neu khong tat buoc nay, tai khoan moi tao se nam o trang thai "Waiting for verification" va thanh vien khong dang nhap duoc.

**Tren giao dien Supabase CU:**
- Vao Authentication > Settings (hoac Providers > Email)
- Tim "Confirm email" hoac "Enable email confirmations" va tat di

### Buoc 4: Tao tai khoan Admin dau tien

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

### Buoc 5: Tao Storage Bucket

> Neu da chay `schema.sql` o Buoc 2 (phan 10), bucket da duoc tao tu dong. Bo qua buoc nay.
> Neu gap loi khi upload anh, lam thu cong:

1. Vao **Storage** trong Supabase Dashboard
2. Click **New bucket**
3. Dat ten: `huayu-hub-assets`
4. Bat **Public bucket** (de anh hien thi cong khai)
5. Click **Save**
6. Vao **Policies** cua bucket, them policy:
   - **Read**: `allow all` (cho xem anh)
   - **Write**: `authenticated only` (chi nguoi dang nhap moi upload duoc)

### Buoc 6: Lay Supabase URL va Anon Key

1. Vao **Project Settings** > **API**
2. Copy 2 gia tri:
   - **Project URL** (VD: `https://abcdefgh.supabase.co`)
   - **anon public key** (chuoi dai bat dau bang `eyJ...`)

### Buoc 7: Cap nhat config.js

Mo file `config.js`, tim 2 dong dau tien va thay bang thong tin cua ban:

```javascript
const SUPABASE_URL = 'https://abcdefgh.supabase.co';        // <-- Thay bang URL cua ban
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6...'; // <-- Thay bang key cua ban
```

### Buoc 8: Chay local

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

### Buoc 9: Admin tao tai khoan cho thanh vien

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

> **Luu y**: Neu gap loi "Waiting for verification", quay lai Buoc 3 tat "Confirm email".

### Buoc 10: Deploy len Cloudflare Pages

1. Vao [Cloudflare Dashboard](https://dash.cloudflare.com) > **Workers & Pages**
2. Click **Create application** > **Pages** > **Upload assets**
3. Dat ten project: `huayu-hub`
4. Upload 4 file: `index.html`, `styles.css`, `config.js`, `app.js`
5. Click **Deploy**
6. Truy cap tai domain `https://huayu-hub.pages.dev`

## Tinh nang upload anh

### Upload anh dai dien (Avatar)
- Mo profile modal (click vao profile card o goc duoi ben trai)
- Click nut camera tren anh dai dien
- Chon anh (JPG/PNG/GIF, duoi 5MB)
- Anh tu dong upload len Supabase Storage va cap nhat

### Upload anh bia (Cover)
- Mo profile modal
- Click nut "Doi anh bia" tren cover
- Chon anh (duoi 5MB)

### Upload Logo website (chi Admin)
- Click **"Cai dat website"** o thanh ben (chi hien voi Admin)
- Click "Chon anh logo"
- Logo hien thi o trang dang nhap va thanh ben

### Doi khau hieu website (chi Admin)
- Click **"Cai dat website"**
- Nhap khau hieu moi vao o
- Click "Luu khau hieu"

## Cau truc file

```
.
├── index.html      # HTML chinh (auth + app + modals)
├── styles.css      # Styles (theme be/do/vang/xanh la)
├── config.js       # Supabase config + constants + helpers
├── app.js          # Logic ung dung (auth, CRUD, realtime, upload)
├── schema.sql      # Database schema (7 bang + site_settings + storage + RLS + trigger)
└── SETUP_GUIDE.md  # File nay
```

## He thong phan quyen

| Role | Quyen |
|------|-------|
| **Founder** | Tat ca quyen: tao tai khoan, phe duyet hoat dong, quan ly task, dang bai, cai dat website |
| **Co-Founder** | Phe duyet hoat dong, quan ly task, dang bai (khong tao tai khoan) |
| **Member** | Dang bai, tao task, them hoat dong, xem thong tin, doi avatar/cover cua minh |

## Phan mem ky thuat

- **Frontend**: HTML/CSS/JS vanilla (khong framework)
- **Database**: Supabase (PostgreSQL)
- **Auth**: Supabase Auth (email + password, login bang member_code)
- **Storage**: Supabase Storage (bucket `huayu-hub-assets`)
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

### Tai khoan moi tao bi "Waiting for verification"
- Vao **Authentication** > **Settings**
- Tat **"Confirm email"** (xem Buoc 3)
- Sau do tao lai tai khoan hoac vao Users > click vao user > **Confirm** thu cong

### Loi upload anh "bucket not found"
- Vao **Storage** > tao bucket `huayu-hub-assets` (bat Public)
- Hoac chay lai phan 10 trong `schema.sql`

### Realtime khong cap nhat
- Vao Database > Replication > `supabase_realtime` publication
- Dam bao 7 bang deu duoc them vao publication

### Loi RLS (Row Level Security)
- Kiem tra da chay day du `schema.sql`
- Vao Table Editor, kiem tra cac bang co hieu `RLS Enabled`
