/**
 * ============================================================
 *  HUAYU HUB - CONFIG.JS
 *  Cau hinh Supabase, Theme, Teams, Auth, Constants
 * ============================================================
 */

/* ------------------------------------------------------------------
   1. SUPABASE CONFIG
   Thay 2 dong nay bang thong tin tu Supabase Dashboard
   ------------------------------------------------------------------ */
const SUPABASE_URL = 'https://supabase.com/dashboard/project/rbhydbfiwoqqpadhisce';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJiaHlkYmZpd29xcXBhZGhpc2NlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODYwMTYwNDEsImV4cCI6MjEwMTU5MjA0MX0.ugNRFmdALLiDNntOk7tvEArmESztwMbKv3KtFpveYmU';

/* ------------------------------------------------------------------
   2. HUAYU HUB THEME COLORS
   Be, Do, Vang, Xanh la
   ------------------------------------------------------------------ */
const HUAYU_THEME = {
    // Primary: do đậm HUAYU
    primary:       '#B91C1C',
    primaryLight:  '#DC2626',
    primaryDark:   '#991B1B',
    primaryBg:     '#FEF2F2',

    // Accent: vàng gold
    gold:          '#D97706',
    goldLight:     '#F59E0B',
    goldBg:        '#FFFBEB',

    // Green: xanh lá
    green:         '#059669',
    greenLight:    '#10B981',
    greenBg:       '#ECFDF5',

    // Be / Cream
    cream:         '#FDF6E3',
    creamDark:     '#F5E6C8',
    beige:         '#F5E6D3',
    warmBg:        '#FEFCF8',

    // Neutrals
    white:         '#FFFFFF',
    dark:          '#1C1917',
    text:          '#292524',
    textSecondary: '#78716C',
    textMuted:     '#A8A29E',
    border:        '#E7E5E4',
    borderLight:   '#FAFAF9',

    // Status
    statusTodo:        '#78716C',
    statusInProgress:  '#D97706',
    statusReview:      '#7C3AED',
    statusDone:        '#059669',
};

/* ------------------------------------------------------------------
   3. HUAYU HUB ORG STRUCTURE
   ------------------------------------------------------------------ */
const ORG_ROLES = {
    FOUNDER:      'founder',
    CO_FOUNDER:   'co_founder',
    MEMBER:       'member',
};

const ROLE_LABELS = {
    founder:      'Founder',
    co_founder:   'Co-Founder',
    member:       'Thanh vien',
};

const TEAM_NAMES = {
    DESIGN:       'Design',
    CONTENT:      'Content',
    TRO_GIANG:    'Tro giang',
    HAU_CAN:      'Hau can',
    TRUYEN_THONG: 'Truyen thong',
};

const TEAM_LABELS = {
    design:       'Design',
    content:      'Content',
    tro_giang:    'Tro giang',
    hau_can:      'Hau can',
    truyen_thong: 'Truyen thong',
};

const TEAMS = [
    { id: 'design',       label: 'Design',       color: '#D97706', icon: 'brush' },
    { id: 'content',      label: 'Content',      color: '#DC2626', icon: 'fileText' },
    { id: 'tro_giang',    label: 'Tro giang',    color: '#059669', icon: 'users' },
    { id: 'hau_can',      label: 'Hau can',      color: '#7C3AED', icon: 'box' },
    { id: 'truyen_thong', label: 'Truyen thong', color: '#0891B2', icon: 'radio' },
];

/* ------------------------------------------------------------------
   4. ADMIN DEFAULT ACCOUNT
   ------------------------------------------------------------------ */
const DEFAULT_ADMIN = {
    full_name:  'Admin',
    member_code: 'ADMIN001',
    password:    'Huayuteam123',
    role:        'founder',
    team:        null,
};

/* ------------------------------------------------------------------
   5. TASK STATUSES
   ------------------------------------------------------------------ */
const TASK_STATUSES = [
    { id: 'todo',        label: 'To Do',        color: HUAYU_THEME.statusTodo },
    { id: 'in_progress', label: 'In Progress',  color: HUAYU_THEME.statusInProgress },
    { id: 'review',      label: 'Review',       color: HUAYU_THEME.statusReview },
    { id: 'done',        label: 'Done',         color: HUAYU_THEME.statusDone },
];

/* ------------------------------------------------------------------
   6. PRIORITIES
   ------------------------------------------------------------------ */
const TASK_PRIORITIES = [
    { id: 'low',    label: 'Thap',    color: '#78716C', bg: '#F5F5F4' },
    { id: 'medium', label: 'Trung binh', color: '#D97706', bg: '#FEF3C7' },
    { id: 'high',   label: 'Cao',     color: '#DC2626', bg: '#FEE2E2' },
    { id: 'urgent', label: 'Khan cap',  color: '#991B1B', bg: '#FECACA' },
];

/* ------------------------------------------------------------------
   7. HOAT DONG NGOAI KHOA STATUSES
   ------------------------------------------------------------------ */
const ACTIVITY_STATUSES = {
    PENDING:   'pending',
    APPROVED:  'approved',
    REJECTED:  'rejected',
};

const ACTIVITY_STATUS_LABELS = {
    pending:  'Cho duyet',
    approved: 'Da duyet',
    rejected: 'Da tu choi',
};

/* ------------------------------------------------------------------
   8. HELPER FUNCTIONS
   ------------------------------------------------------------------ */
function getStatusInfo(statusId) {
    return TASK_STATUSES.find(s => s.id === statusId) || TASK_STATUSES[0];
}

function getPriorityInfo(priorityId) {
    return TASK_PRIORITIES.find(p => p.id === priorityId) || TASK_PRIORITIES[0];
}

function getTeamInfo(teamId) {
    return TEAMS.find(t => t.id === teamId) || TEAMS[0];
}

function getRoleLabel(role) {
    return ROLE_LABELS[role] || 'Thanh vien';
}

function getTeamLabel(teamId) {
    return TEAM_LABELS[teamId] || '';
}

function getInitials(name) {
    if (!name) return '?';
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
    return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
}

function getAvatarColor(name) {
    if (!name) return '#78716C';
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
        hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
    const hue = (Math.abs(hash) % 60) + 330; // Red-ish range
    return `hsl(${hue}, 65%, 45%)`;
}

function formatDate(dateStr) {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function formatDateTime(dateStr) {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    return d.toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function timeAgo(dateStr) {
    const d = new Date(dateStr);
    const now = new Date();
    const diff = Math.floor((now - d) / 1000);
    if (diff < 60) return 'Vua xong';
    if (diff < 3600) return Math.floor(diff / 60) + ' phut truoc';
    if (diff < 86400) return Math.floor(diff / 3600) + ' gio truoc';
    if (diff < 604800) return Math.floor(diff / 86400) + ' ngay truoc';
    return formatDate(dateStr);
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Export
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { SUPABASE_URL, SUPABASE_ANON_KEY, HUAYU_THEME, TEAMS, ORG_ROLES, TEAM_NAMES };
}
