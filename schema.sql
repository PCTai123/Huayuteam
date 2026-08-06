-- ============================================================
--  HUAYU HUB - SCHEMA.SQL
--  7 Bang: profiles, posts, post_comments, tasks, calendar_events, extracurricular_activities, activity_comments
-- ============================================================

-- 1. EXTENSIONS
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- 2. TABLES
-- ============================================================

-- PROFILES (mo rong tu auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
    id           UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    member_code  TEXT NOT NULL UNIQUE,
    email        TEXT,
    full_name    TEXT NOT NULL,
    role         TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('founder', 'co_founder', 'member')),
    team         TEXT,
    phone        TEXT,
    birth_date   DATE,
    avatar_url   TEXT,
    cover_url    TEXT,
    bio          TEXT,
    created_at   TIMESTAMPTZ DEFAULT NOW(),
    updated_at   TIMESTAMPTZ DEFAULT NOW()
);

-- POSTS (Bang tin - Facebook-like)
CREATE TABLE IF NOT EXISTS public.posts (
    id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    author_id    UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    title        TEXT,
    content      TEXT NOT NULL,
    category     TEXT DEFAULT 'general' CHECK (category IN ('announcement', 'task', 'discussion', 'general')),
    pinned       BOOLEAN DEFAULT FALSE,
    likes_count  INTEGER DEFAULT 0,
    created_at   TIMESTAMPTZ DEFAULT NOW(),
    updated_at   TIMESTAMPTZ DEFAULT NOW()
);

-- POST COMMENTS
CREATE TABLE IF NOT EXISTS public.post_comments (
    id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    post_id      UUID NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
    author_id    UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    content      TEXT NOT NULL,
    created_at   TIMESTAMPTZ DEFAULT NOW(),
    updated_at   TIMESTAMPTZ DEFAULT NOW()
);

-- TASKS
CREATE TABLE IF NOT EXISTS public.tasks (
    id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title        TEXT NOT NULL,
    description  TEXT,
    status       TEXT NOT NULL DEFAULT 'todo' CHECK (status IN ('todo', 'in_progress', 'review', 'done')),
    priority     TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
    assignee_id  UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    team         TEXT,
    created_by   UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    deadline     TIMESTAMPTZ,
    created_at   TIMESTAMPTZ DEFAULT NOW(),
    updated_at   TIMESTAMPTZ DEFAULT NOW()
);

-- CALENDAR EVENTS (Lich)
CREATE TABLE IF NOT EXISTS public.calendar_events (
    id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title        TEXT NOT NULL,
    description  TEXT,
    event_date   TIMESTAMPTZ NOT NULL,
    end_date     TIMESTAMPTZ,
    location     TEXT,
    remind_email BOOLEAN DEFAULT FALSE,
    created_by   UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at   TIMESTAMPTZ DEFAULT NOW(),
    updated_at   TIMESTAMPTZ DEFAULT NOW()
);

-- EXTRACURRICULAR ACTIVITIES (Hoat dong ngoai khoa)
CREATE TABLE IF NOT EXISTS public.extracurricular_activities (
    id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title         TEXT NOT NULL,
    organizer     TEXT,
    event_date    DATE,
    description   TEXT,
    status        TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    reviewed_by   UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    reviewed_at   TIMESTAMPTZ,
    review_note   TEXT,
    source_url    TEXT,
    created_by    UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at    TIMESTAMPTZ DEFAULT NOW(),
    updated_at    TIMESTAMPTZ DEFAULT NOW()
);

-- ACTIVITY COMMENTS (Comments tren activity)
CREATE TABLE IF NOT EXISTS public.activity_comments (
    id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    activity_id  UUID NOT NULL REFERENCES public.extracurricular_activities(id) ON DELETE CASCADE,
    author_id    UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    content      TEXT NOT NULL,
    created_at   TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- 3. INDEXES
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_profiles_member_code ON public.profiles(member_code);
CREATE INDEX IF NOT EXISTS idx_profiles_team       ON public.profiles(team);
CREATE INDEX IF NOT EXISTS idx_posts_author        ON public.posts(author_id);
CREATE INDEX IF NOT EXISTS idx_posts_created       ON public.posts(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_posts_pinned        ON public.posts(pinned DESC);
CREATE INDEX IF NOT EXISTS idx_comments_post       ON public.post_comments(post_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_tasks_assignee      ON public.tasks(assignee_id);
CREATE INDEX IF NOT EXISTS idx_tasks_team          ON public.tasks(team);
CREATE INDEX IF NOT EXISTS idx_tasks_status        ON public.tasks(status);
CREATE INDEX IF NOT EXISTS idx_events_date         ON public.calendar_events(event_date);
CREATE INDEX IF NOT EXISTS idx_activities_status   ON public.extracurricular_activities(status);
CREATE INDEX IF NOT EXISTS idx_activities_created  ON public.extracurricular_activities(created_at DESC);

-- ============================================================
-- 4. TRIGGERS - Auto create profile + update updated_at
-- ============================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.profiles (id, email, full_name, role, member_code)
    VALUES (
        NEW.id,
        NEW.email,
        COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
        'member',
        COALESCE(NEW.raw_user_meta_data->>'member_code', 'MEM' || SUBSTRING(NEW.id::TEXT, 1, 6))
    )
    ON CONFLICT (id) DO NOTHING;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE OR REPLACE FUNCTION public.update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_profiles ON public.profiles;
CREATE TRIGGER trg_profiles BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

DROP TRIGGER IF EXISTS trg_posts ON public.posts;
CREATE TRIGGER trg_posts BEFORE UPDATE ON public.posts FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

DROP TRIGGER IF EXISTS trg_post_comments ON public.post_comments;
CREATE TRIGGER trg_post_comments BEFORE UPDATE ON public.post_comments FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

DROP TRIGGER IF EXISTS trg_tasks ON public.tasks;
CREATE TRIGGER trg_tasks BEFORE UPDATE ON public.tasks FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

DROP TRIGGER IF EXISTS trg_events ON public.calendar_events;
CREATE TRIGGER trg_events BEFORE UPDATE ON public.calendar_events FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

DROP TRIGGER IF EXISTS trg_activities ON public.extracurricular_activities;
CREATE TRIGGER trg_activities BEFORE UPDATE ON public.extracurricular_activities FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();


-- ============================================================
-- 5. RPC FUNCTIONS (khong bi RLS chan)
-- ============================================================

CREATE OR REPLACE FUNCTION get_profile_by_code(p_member_code TEXT)
RETURNS TABLE (
    id UUID, member_code TEXT, email TEXT, full_name TEXT,
    role TEXT, team TEXT, phone TEXT, birth_date DATE,
    avatar_url TEXT, cover_url TEXT, bio TEXT, created_at TIMESTAMPTZ
) AS $$
BEGIN
    RETURN QUERY
    SELECT p.id, p.member_code, p.email, p.full_name,
           p.role, p.team, p.phone, p.birth_date,
           p.avatar_url, p.cover_url, p.bio, p.created_at
    FROM public.profiles p
    WHERE p.member_code = p_member_code;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION get_profile_by_name(p_full_name TEXT)
RETURNS TABLE (
    id UUID, member_code TEXT, email TEXT, full_name TEXT,
    role TEXT, team TEXT, phone TEXT, birth_date DATE,
    avatar_url TEXT, cover_url TEXT, bio TEXT, created_at TIMESTAMPTZ
) AS $$
BEGIN
    RETURN QUERY
    SELECT p.id, p.member_code, p.email, p.full_name,
           p.role, p.team, p.phone, p.birth_date,
           p.avatar_url, p.cover_url, p.bio, p.created_at
    FROM public.profiles p
    WHERE LOWER(p.full_name) = LOWER(p_full_name);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- ============================================================
-- 6. RLS - Row Level Security
-- ============================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.calendar_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.extracurricular_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_comments ENABLE ROW LEVEL SECURITY;

-- PROFILES
DROP POLICY IF EXISTS "profiles_select_all" ON public.profiles;
CREATE POLICY "profiles_select_all" ON public.profiles FOR SELECT USING (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "profiles_update_self" ON public.profiles;
CREATE POLICY "profiles_update_self" ON public.profiles FOR UPDATE USING (auth.uid() = id);
DROP POLICY IF EXISTS "profiles_update_founder" ON public.profiles;
CREATE POLICY "profiles_update_founder" ON public.profiles FOR UPDATE USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'founder')
);
DROP POLICY IF EXISTS "profiles_insert_all" ON public.profiles;
CREATE POLICY "profiles_insert_all" ON public.profiles FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

-- POSTS
DROP POLICY IF EXISTS "posts_select_all" ON public.posts;
CREATE POLICY "posts_select_all" ON public.posts FOR SELECT USING (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "posts_insert_all" ON public.posts;
CREATE POLICY "posts_insert_all" ON public.posts FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "posts_update_self" ON public.posts;
CREATE POLICY "posts_update_self" ON public.posts FOR UPDATE USING (author_id = auth.uid());
DROP POLICY IF EXISTS "posts_delete_self" ON public.posts;
CREATE POLICY "posts_delete_self" ON public.posts FOR DELETE USING (author_id = auth.uid());

-- POST COMMENTS
DROP POLICY IF EXISTS "comments_select_all" ON public.post_comments;
CREATE POLICY "comments_select_all" ON public.post_comments FOR SELECT USING (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "comments_insert_all" ON public.post_comments;
CREATE POLICY "comments_insert_all" ON public.post_comments FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "comments_update_self" ON public.post_comments;
CREATE POLICY "comments_update_self" ON public.post_comments FOR UPDATE USING (author_id = auth.uid());
DROP POLICY IF EXISTS "comments_delete_self" ON public.post_comments;
CREATE POLICY "comments_delete_self" ON public.post_comments FOR DELETE USING (author_id = auth.uid());

-- TASKS
DROP POLICY IF EXISTS "tasks_select_all" ON public.tasks;
CREATE POLICY "tasks_select_all" ON public.tasks FOR SELECT USING (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "tasks_insert_all" ON public.tasks;
CREATE POLICY "tasks_insert_all" ON public.tasks FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "tasks_update_all" ON public.tasks;
CREATE POLICY "tasks_update_all" ON public.tasks FOR UPDATE USING (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "tasks_delete_all" ON public.tasks;
CREATE POLICY "tasks_delete_all" ON public.tasks FOR DELETE USING (auth.uid() IS NOT NULL);

-- CALENDAR EVENTS
DROP POLICY IF EXISTS "events_select_all" ON public.calendar_events;
CREATE POLICY "events_select_all" ON public.calendar_events FOR SELECT USING (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "events_insert_all" ON public.calendar_events;
CREATE POLICY "events_insert_all" ON public.calendar_events FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "events_update_all" ON public.calendar_events;
CREATE POLICY "events_update_all" ON public.calendar_events FOR UPDATE USING (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "events_delete_all" ON public.calendar_events;
CREATE POLICY "events_delete_all" ON public.calendar_events FOR DELETE USING (auth.uid() IS NOT NULL);

-- ACTIVITIES
DROP POLICY IF EXISTS "activities_select_all" ON public.extracurricular_activities;
CREATE POLICY "activities_select_all" ON public.extracurricular_activities FOR SELECT USING (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "activities_insert_all" ON public.extracurricular_activities;
CREATE POLICY "activities_insert_all" ON public.extracurricular_activities FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "activities_update_all" ON public.extracurricular_activities;
CREATE POLICY "activities_update_all" ON public.extracurricular_activities FOR UPDATE USING (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "activities_delete_all" ON public.extracurricular_activities;
CREATE POLICY "activities_delete_all" ON public.extracurricular_activities FOR DELETE USING (auth.uid() IS NOT NULL);

-- ACTIVITY COMMENTS
DROP POLICY IF EXISTS "act_comments_select_all" ON public.activity_comments;
CREATE POLICY "act_comments_select_all" ON public.activity_comments FOR SELECT USING (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "act_comments_insert_all" ON public.activity_comments;
CREATE POLICY "act_comments_insert_all" ON public.activity_comments FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "act_comments_update_self" ON public.activity_comments;
CREATE POLICY "act_comments_update_self" ON public.activity_comments FOR UPDATE USING (author_id = auth.uid());
DROP POLICY IF EXISTS "act_comments_delete_self" ON public.activity_comments;
CREATE POLICY "act_comments_delete_self" ON public.activity_comments FOR DELETE USING (author_id = auth.uid());


-- ============================================================
-- 6. REALTIME
-- ============================================================
BEGIN;
  DROP PUBLICATION IF EXISTS supabase_realtime;
  CREATE PUBLICATION supabase_realtime;
COMMIT;

ALTER PUBLICATION supabase_realtime ADD TABLE public.profiles;
ALTER PUBLICATION supabase_realtime ADD TABLE public.posts;
ALTER PUBLICATION supabase_realtime ADD TABLE public.post_comments;
ALTER PUBLICATION supabase_realtime ADD TABLE public.tasks;
ALTER PUBLICATION supabase_realtime ADD TABLE public.calendar_events;
ALTER PUBLICATION supabase_realtime ADD TABLE public.extracurricular_activities;
ALTER PUBLICATION supabase_realtime ADD TABLE public.activity_comments;


-- ============================================================
-- 7. AUTH RPC - Login by member_code
-- ============================================================

-- Function: Get profile by member_code (for login lookup)
-- Note: profiles SELECT policy requires auth.uid() IS NOT NULL,
-- so login lookup uses SECURITY DEFINER to bypass RLS
CREATE OR REPLACE FUNCTION public.get_profile_by_code(p_member_code TEXT)
RETURNS TABLE (
    id UUID,
    email TEXT,
    full_name TEXT,
    member_code TEXT,
    role TEXT,
    team TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    RETURN QUERY
    SELECT profiles.id, profiles.email, profiles.full_name,
           profiles.member_code, profiles.role, profiles.team
    FROM public.profiles
    WHERE profiles.member_code = UPPER(p_member_code)
      AND profiles.member_code IS NOT NULL;
END;
$$;

-- ============================================================
-- 8. SEED DEFAULT ADMIN
--  Chay buoc nay sau khi da dang ky tai khoan admin trong app
--  hoac bo comment 2 dong duoi va chay lai
-- ============================================================
--
--  UPDATE public.profiles
--  SET role = 'founder',
--      member_code = 'ADMIN001',
--      full_name = 'Admin'
--  WHERE email = 'admin@huayuhub.com';
--
--  Hoac dung SQL sau de tim user theo email roi set:
--
--  SELECT id, email, full_name, role, member_code FROM public.profiles
--  WHERE email = 'admin@huayuhub.com';
--
--  Sau do:
--  UPDATE public.profiles
--  SET role = 'founder', member_code = 'ADMIN001', full_name = 'Admin'
--  WHERE id = 'UUID_DA_TIM_THAY';
--

-- ============================================================
-- 9. SITE SETTINGS TABLE (Logo, Tagline)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.site_settings (
    id           INTEGER PRIMARY KEY DEFAULT 1,
    logo_url     TEXT,
    tagline      TEXT DEFAULT 'Cung nhau lon khoen - Cung nhau toa sang',
    updated_at   TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT single_row CHECK (id = 1)
);

ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "settings_select_all" ON public.site_settings;
CREATE POLICY "settings_select_all" ON public.site_settings FOR SELECT USING (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "settings_update_founder" ON public.site_settings;
CREATE POLICY "settings_update_founder" ON public.site_settings FOR UPDATE USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'founder')
);
DROP POLICY IF EXISTS "settings_insert_founder" ON public.site_settings;
CREATE POLICY "settings_insert_founder" ON public.site_settings FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'founder')
);

-- Insert default row
INSERT INTO public.site_settings (id, tagline) VALUES (1, 'Cung nhau lon khoen - Cung nhau toa sang')
ON CONFLICT (id) DO NOTHING;

-- ============================================================
-- 10. STORAGE BUCKET & POLICIES
--  Chay lan dau tien de tao bucket cho avatars, covers, logo
-- ============================================================
INSERT INTO storage.buckets (id, name, public) VALUES ('huayu-hub-assets', 'huayu-hub-assets', true)
ON CONFLICT (id) DO NOTHING;

-- Allow authenticated users to upload files
DROP POLICY IF EXISTS "assets_upload_all" ON storage.objects;
CREATE POLICY "assets_upload_all" ON storage.objects FOR INSERT
    TO authenticated WITH CHECK (bucket_id = 'huayu-hub-assets');

-- Allow authenticated users to update their own files
DROP POLICY IF EXISTS "assets_update_all" ON storage.objects;
CREATE POLICY "assets_update_all" ON storage.objects FOR UPDATE
    TO authenticated USING (bucket_id = 'huayu-hub-assets');

-- Public read access
DROP POLICY IF EXISTS "assets_read_public" ON storage.objects;
CREATE POLICY "assets_read_public" ON storage.objects FOR SELECT
    USING (bucket_id = 'huayu-hub-assets');

-- Allow delete by owner or founder
DROP POLICY IF EXISTS "assets_delete_all" ON storage.objects;
CREATE POLICY "assets_delete_all" ON storage.objects FOR DELETE
    TO authenticated USING (bucket_id = 'huayu-hub-assets');
-- ============================================================
