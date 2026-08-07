/**
 * ============================================================
 *  HUAYU HUB - CONFIG.JS  (v4)
 *  Cau hinh Supabase, Theme, Teams, Auth, Constants
 *  Login: Supabase Auth (Email + Password)
 * ============================================================
 */

/* ------------------------------------------------------------------
   1. SUPABASE CONFIG
   Thay 2 dong nay bang thong tin tu Supabase Dashboard:
   Project Settings > API > Project URL & anon key
   ------------------------------------------------------------------ */
const SUPABASE_URL = 'https://fxpgndkzvlowrvwungxw.supabase.co'; // TODO: Thay bang URL that
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZ4cGduZGt6dmxvd3J2d3VuZ3h3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODYxMDU4OTYsImV4cCI6MjEwMTY4MTg5Nn0.zwFl6KaECZxL2WoZyIx-v8f8vj1fD8bGurBhoLs8ozY'; // TODO: Thay bang key that

/* ------------------------------------------------------------------
   2. STORAGE BUCKET NAME
   Bucket da tao trong Supabase Storage
   ------------------------------------------------------------------ */
const STORAGE_BUCKET = 'huayu-hub-assets';

/* ------------------------------------------------------------------
   3. ORGANIZATIONS (Ban/Phong)
   ------------------------------------------------------------------ */
const ORGANIZATIONS = [
    { id: 'ban_hoat_dong',    name: 'Ban Hoat dong',     color: '#B91C1C' },
    { id: 'ban_truyen_thong', name: 'Ban Truyen thong',  color: '#D97706' },
    { id: 'ban_doanh_nghiep', name: 'Ban Doanh nghiep',  color: '#059669' },
    { id: 'ban_ky_thuat',     name: 'Ban Ky thuat',      color: '#7C3AED' },
];

/* ------------------------------------------------------------------
   4. ROLES (Vai tro)
   ------------------------------------------------------------------ */
const ROLES = [
    { id: 'thanh_vien',              name: 'Thanh vien' },
    { id: 'truong_ban',              name: 'Truong ban' },
    { id: 'pho_ban',                 name: 'Pho ban' },
    { id: 'thanh_vien_ban_dieu_hanh', name: 'Thanh vien BDH' },
];

/* ------------------------------------------------------------------
   5. TASK STATUSES
   ------------------------------------------------------------------ */
const TASK_STATUSES = [
    { id: 'todo',        label: 'Can lam',     color: '#A8A29E' },
    { id: 'in_progress', label: 'Dang lam',    color: '#D97706' },
    { id: 'review',      label: 'Cho duyet',   color: '#7C3AED' },
    { id: 'done',        label: 'Hoan thanh',  color: '#059669' },
];

/* ------------------------------------------------------------------
   6. PRIORITIES
   ------------------------------------------------------------------ */
const TASK_PRIORITIES = [
    { id: 'low',    label: 'Thap',       color: '#059669' },
    { id: 'medium', label: 'Trung binh', color: '#D97706' },
    { id: 'high',   label: 'Cao',        color: '#DC2626' },
    { id: 'urgent', label: 'Khan cap',   color: '#7F1D1D' },
];

/* ------------------------------------------------------------------
   7. ACTIVITY STATUSES
   ------------------------------------------------------------------ */
const ACTIVITY_STATUSES = {
    PENDING:   'pending',
    APPROVED:  'approved',
    REJECTED:  'rejected',
};

const ACTIVITY_STATUS_LABELS = {
    pending:  'Cho duyet',
    approved: 'Da duyet',
    rejected: 'Tu choi',
};

/* ------------------------------------------------------------------
   8. CONFIG WRAPPER (used by app.js)
   ------------------------------------------------------------------ */
const CONFIG = {
    SUPABASE_URL,
    SUPABASE_ANON_KEY,
    STORAGE_BUCKET,
    ORGANIZATIONS,
    ROLES,
    TASK_STATUSES,
    TASK_PRIORITIES,
    ACTIVITY_STATUSES,
    ACTIVITY_STATUS_LABELS,
};

// VALIDATION - kiem tra da thay chua
if (SUPABASE_URL.includes('xxxxxxxx') || SUPABASE_ANON_KEY.includes('...')) {
    console.error('LOI: Chua cau hinh SUPABASE_URL hoac SUPABASE_ANON_KEY trong config.js!');
    alert('Vui long mo file config.js va thay SUPABASE_URL + SUPABASE_ANON_KEY bang thong tin that tu Supabase Dashboard (Project Settings > API)');
}

// Export
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { CONFIG };
}
