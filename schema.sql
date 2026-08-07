-- ============================================================
-- HUAYU HUB - SUPABASE SCHEMA (v3)
-- Chay toan bo noi dung nay trong Supabase SQL Editor
-- ============================================================

-- 1. PROFILES TABLE (Thong tin thanh vien)
CREATE TABLE IF NOT EXISTS profiles (
    id            UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    full_name     TEXT NOT NULL,
    employee_id   TEXT NOT NULL UNIQUE,      -- Dung lam mat khau dang nhap
    password_hash TEXT,                       -- Backup password (co the de NULL)
    email         TEXT,
    phone         TEXT,
    birth_date    DATE,
    organization  TEXT,                       -- FK -> ORGANIZATIONS.id
    role          TEXT DEFAULT 'thanh_vien',
    bio           TEXT,
    avatar_url    TEXT,
    cover_url     TEXT,
    is_admin      BOOLEAN DEFAULT FALSE,
    created_at    TIMESTAMPTZ DEFAULT now(),
    updated_at    TIMESTAMPTZ DEFAULT now()
);

-- 2. POSTS TABLE (Bang tin)
CREATE TABLE IF NOT EXISTS posts (
    id          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id     UUID REFERENCES profiles(id) ON DELETE CASCADE,
    content     TEXT NOT NULL,
    category    TEXT DEFAULT 'general',
    created_at  TIMESTAMPTZ DEFAULT now()
);

-- 3. POST COMMENTS TABLE (Binh luan)
CREATE TABLE IF NOT EXISTS post_comments (
    id          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    post_id     UUID REFERENCES posts(id) ON DELETE CASCADE,
    user_id     UUID REFERENCES profiles(id) ON DELETE CASCADE,
    content     TEXT NOT NULL,
    created_at  TIMESTAMPTZ DEFAULT now()
);

-- 4. TASKS TABLE (Nhiem vu)
CREATE TABLE IF NOT EXISTS tasks (
    id          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    title       TEXT NOT NULL,
    description TEXT,
    assignee_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
    priority    TEXT DEFAULT 'medium',
    status      TEXT DEFAULT 'todo',
    deadline    DATE,
    created_at  TIMESTAMPTZ DEFAULT now(),
    updated_at  TIMESTAMPTZ DEFAULT now()
);

-- 5. CALENDAR EVENTS TABLE (Su kien lich)
CREATE TABLE IF NOT EXISTS calendar_events (
    id          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    title       TEXT NOT NULL,
    description TEXT,
    start_date  DATE NOT NULL,
    end_date    DATE,
    location    TEXT,
    org_id      TEXT,
    remind_days INTEGER DEFAULT 0,
    created_by  UUID REFERENCES profiles(id) ON DELETE SET NULL,
    created_at  TIMESTAMPTZ DEFAULT now()
);

-- 6. EXTRACURRICULAR ACTIVITIES TABLE (Hoat dong ngoai khoa)
CREATE TABLE IF NOT EXISTS extracurricular_activities (
    id             UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    title          TEXT NOT NULL,
    description    TEXT,
    organization   TEXT,
    activity_date  DATE NOT NULL,
    user_id        UUID REFERENCES profiles(id) ON DELETE CASCADE,
    status         TEXT DEFAULT 'pending',
    reviewed_by    UUID REFERENCES profiles(id) ON DELETE SET NULL,
    reviewed_at    TIMESTAMPTZ,
    created_at     TIMESTAMPTZ DEFAULT now()
);

-- 7. SITE SETTINGS TABLE (Cau hinh he thong)
CREATE TABLE IF NOT EXISTS site_settings (
    id          INTEGER PRIMARY KEY DEFAULT 1,
    site_name   TEXT DEFAULT 'HUAYU HUB',
    slogan      TEXT DEFAULT 'He thong quan ly to chuc',
    logo_url    TEXT,
    auth_bg_url TEXT,
    updated_at  TIMESTAMPTZ DEFAULT now(),
    CONSTRAINT single_row CHECK (id = 1)
);

INSERT INTO site_settings (id, site_name, slogan)
VALUES (1, 'HUAYU HUB', 'He thong quan ly to chuc')
ON CONFLICT (id) DO NOTHING;

-- ============================================================
-- 8. RPC FUNCTION: get_profile_by_name
-- Dung de tim profile theo ten (bo qua hoa thuong)
-- ============================================================
CREATE OR REPLACE FUNCTION get_profile_by_name(p_full_name TEXT)
RETURNS profiles
LANGUAGE sql
SECURITY DEFINER
AS $$
    SELECT * FROM profiles
    WHERE LOWER(TRIM(full_name)) = LOWER(TRIM(p_full_name))
    LIMIT 1;
$$;

-- ============================================================
-- 9. ROW LEVEL SECURITY (RLS) POLICIES
-- Cho phep doc/ghi cong khai (vi su dung anon key)
-- ============================================================

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE post_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE calendar_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE extracurricular_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE site_settings ENABLE ROW LEVEL SECURITY;

-- Profiles: cho phep doc tat ca, ghi tat ca (anon)
CREATE POLICY "profiles_select" ON profiles FOR SELECT USING (true);
CREATE POLICY "profiles_insert" ON profiles FOR INSERT WITH CHECK (true);
CREATE POLICY "profiles_update" ON profiles FOR UPDATE USING (true);
CREATE POLICY "profiles_delete" ON profiles FOR DELETE USING (true);

-- Posts
CREATE POLICY "posts_select" ON posts FOR SELECT USING (true);
CREATE POLICY "posts_insert" ON posts FOR INSERT WITH CHECK (true);
CREATE POLICY "posts_update" ON posts FOR UPDATE USING (true);
CREATE POLICY "posts_delete" ON posts FOR DELETE USING (true);

-- Post comments
CREATE POLICY "comments_select" ON post_comments FOR SELECT USING (true);
CREATE POLICY "comments_insert" ON post_comments FOR INSERT WITH CHECK (true);
CREATE POLICY "comments_update" ON post_comments FOR UPDATE USING (true);
CREATE POLICY "comments_delete" ON post_comments FOR DELETE USING (true);

-- Tasks
CREATE POLICY "tasks_select" ON tasks FOR SELECT USING (true);
CREATE POLICY "tasks_insert" ON tasks FOR INSERT WITH CHECK (true);
CREATE POLICY "tasks_update" ON tasks FOR UPDATE USING (true);
CREATE POLICY "tasks_delete" ON tasks FOR DELETE USING (true);

-- Calendar events
CREATE POLICY "events_select" ON calendar_events FOR SELECT USING (true);
CREATE POLICY "events_insert" ON calendar_events FOR INSERT WITH CHECK (true);
CREATE POLICY "events_update" ON calendar_events FOR UPDATE USING (true);
CREATE POLICY "events_delete" ON calendar_events FOR DELETE USING (true);

-- Activities
CREATE POLICY "activities_select" ON extracurricular_activities FOR SELECT USING (true);
CREATE POLICY "activities_insert" ON extracurricular_activities FOR INSERT WITH CHECK (true);
CREATE POLICY "activities_update" ON extracurricular_activities FOR UPDATE USING (true);
CREATE POLICY "activities_delete" ON extracurricular_activities FOR DELETE USING (true);

-- Site settings
CREATE POLICY "settings_select" ON site_settings FOR SELECT USING (true);
CREATE POLICY "settings_update" ON site_settings FOR UPDATE USING (true);

-- ============================================================
-- 10. STORAGE BUCKET
-- Tao bucket 'huayu-hub-assets' trong Supabase Dashboard:
-- Storage > New bucket > Name: huayu-hub-assets > Public: ON
--
-- RLS cho storage:
-- ============================================================
-- Chay trong SQL Editor:
CREATE POLICY "assets_public_read" ON storage.objects
    FOR SELECT
    USING (bucket_id = 'huayu-hub-assets');

CREATE POLICY "assets_public_write" ON storage.objects
    FOR INSERT
    WITH CHECK (bucket_id = 'huayu-hub-assets');

CREATE POLICY "assets_public_update" ON storage.objects
    FOR UPDATE
    USING (bucket_id = 'huayu-hub-assets');

-- ============================================================
-- 11. TAO TAI KHOAN ADMIN MAC DINH
-- Thay full_name va employee_id theo y ban
-- employee_id chinh la mat khau dang nhap
-- ============================================================
INSERT INTO profiles (full_name, employee_id, organization, role, is_admin)
VALUES (
    'Admin',
    'ADMIN001',
    'ban_hoat_dong',
    'thanh_vien_ban_dieu_hanh',
    true
)
ON CONFLICT (employee_id) DO NOTHING;

-- Sau khi chay xong:
-- Dang nhap bang tab Admin voi:
--   Ho ten: Admin
--   Mat khau: ADMIN001
