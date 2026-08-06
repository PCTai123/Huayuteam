/**
 * ============================================================
 *  HUAYU HUB - APP.JS
 *  Main Application Logic
 * ============================================================
 */

// ============================================================
// GLOBAL STATE
// ============================================================
let supabaseClient = null;
let currentUser = null;
let allMembers = [];
let allTasks = [];
let allPosts = [];
let allEvents = [];
let allActivities = [];
let currentBoardTab = 'posts';
let currentActivityFilter = 'all';
let calendarCurrentDate = new Date();
let editingTaskId = null;
let editingEventId = null;
let currentCommentPostId = null;
let currentMemberProfileId = null;
let realtimeChannels = [];

// ============================================================
// INIT
// ============================================================
window.addEventListener('DOMContentLoaded', async () => {
    try {
        if (typeof window.supabase === 'undefined') {
            showToast('Loi: Thu vien Supabase chua tai. Kiem tra ket noi mang.', 'error');
            return;
        }

        supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

        // Load site settings (logo, tagline)
        loadSiteSettings();

        // Check for existing session
        const { data: { session } } = await supabaseClient.auth.getSession();
        if (session) {
            await loadCurrentUser(session.user.id);
            if (currentUser) {
                showApp();
            } else {
                showAuth();
            }
        } else {
            showAuth();
        }

        // Listen for auth state changes
        supabaseClient.auth.onAuthStateChange(async (event, session) => {
            if (event === 'SIGNED_OUT') {
                handleLogoutCleanup();
            }
        });

        // Enter key on login inputs
        const loginInputs = ['loginName', 'loginCode', 'loginPassword'];
        loginInputs.forEach(id => {
            const el = document.getElementById(id);
            if (el) {
                el.addEventListener('keypress', (e) => {
                    if (e.key === 'Enter') document.getElementById('loginForm').requestSubmit();
                });
            }
        });

    } catch (err) {
        console.error('Init error:', err);
        showToast('Khoi tao ung dung that bai: ' + err.message, 'error');
    }
});

// ============================================================
// AUTH - LOGIN BY NAME + PASSWORD
// ============================================================
async function handleLogin(event) {
    event.preventDefault();
    const nameInput = document.getElementById('loginName').value.trim();
    const passwordInput = document.getElementById('loginPassword').value;
    const errorEl = document.getElementById('loginError');
    const btn = document.getElementById('loginBtn');

    errorEl.textContent = '';
    btn.disabled = true;
    btn.textContent = 'Dang xu ly...';
    showLoading(true);

    try {
        // Step 1: Look up profile by full_name using RPC (bypasses RLS)
        const { data: profileData, error: rpcError } = await supabaseClient
            .rpc('get_profile_by_name', { p_full_name: nameInput });

        if (rpcError) throw rpcError;

        if (!profileData || profileData.length === 0) {
            throw new Error('Ten khong ton tai. Vui long kiem tra lai.');
        }

        const profile = profileData[0];

        // Step 1.5: Verify member_code
        const codeInput = document.getElementById('loginCode').value.trim().toUpperCase();
        if ((profile.member_code || '').toUpperCase() !== codeInput) {
            throw new Error('Ma thanh vien khong dung. Vui long kiem tra lai.');
        }

        // Step 2: Sign in with Supabase Auth using email + user password
        const { data: authData, error: authError } = await supabaseClient.auth.signInWithPassword({
            email: profile.email,
            password: passwordInput
        });

        if (authError) {
            throw new Error('Mat khau khong dung. Vui long kiem tra lai.');
        }

        // Step 3: Load full user data
        await loadCurrentUser(profile.id);

        if (currentUser) {
            showToast('Dang nhap thanh cong! Chao mung ' + currentUser.full_name, 'success');
            showApp();
        } else {
            throw new Error('Khong the tai thong tin nguoi dung.');
        }
    } catch (err) {
        console.error('Login error:', err);
        errorEl.textContent = err.message;
    } finally {
        btn.disabled = false;
        btn.textContent = 'Dang Nhap';
        showLoading(false);
    }
}

// ============================================================
// LOAD CURRENT USER
// ============================================================
async function loadCurrentUser(userId) {
    try {
        const { data, error } = await supabaseClient
            .from('profiles')
            .select('*')
            .eq('id', userId)
            .single();

        if (error) throw error;

        currentUser = data;

        // Check if user is admin (founder role)
        const isAdmin = currentUser.role === 'founder';

        // Show/hide admin button
        const adminBtn = document.getElementById('adminCreateBtn');
        if (adminBtn) {
            adminBtn.style.display = isAdmin ? 'block' : 'none';
        }

        return currentUser;
    } catch (err) {
        console.error('Load user error:', err);
        return null;
    }
}

// ============================================================
// LOGOUT
// ============================================================
async function handleLogout() {
    try {
        showLoading(true);
        // Unsubscribe realtime channels
        realtimeChannels.forEach(ch => {
            try { supabaseClient.removeChannel(ch); } catch(e) {}
        });
        realtimeChannels = [];

        await supabaseClient.auth.signOut();
        handleLogoutCleanup();
    } catch (err) {
        console.error('Logout error:', err);
        handleLogoutCleanup();
    } finally {
        showLoading(false);
    }
}

function handleLogoutCleanup() {
    currentUser = null;
    allMembers = [];
    allTasks = [];
    allPosts = [];
    allEvents = [];
    allActivities = [];
    document.getElementById('appScreen').style.display = 'none';
    document.getElementById('authScreen').style.display = 'flex';
    document.getElementById('loginForm').reset();
}

// ============================================================
// SHOW APP / AUTH
// ============================================================
function showApp() {
    document.getElementById('authScreen').style.display = 'none';
    document.getElementById('appScreen').style.display = 'flex';
    initApp();
}

function showAuth() {
    document.getElementById('authScreen').style.display = 'flex';
    document.getElementById('appScreen').style.display = 'none';
}

// ============================================================
// INIT APP - Load all data and setup UI
// ============================================================
async function initApp() {
    updateSidebarProfile();
    await Promise.all([
        loadMembers(),
        loadTasks(),
        loadPosts(),
        loadEvents(),
        loadActivities()
    ]);
    renderDashboard();
    setupRealtime();
}

// ============================================================
// UPDATE SIDEBAR PROFILE
// ============================================================
function updateSidebarProfile() {
    if (!currentUser) return;

    const nameEl = document.getElementById('sidebarName');
    const roleEl = document.getElementById('sidebarRole');
    const avatarEl = document.getElementById('sidebarAvatar');

    nameEl.textContent = currentUser.full_name || 'User';
    roleEl.textContent = getRoleLabel(currentUser.role) + (currentUser.team ? ' - ' + getTeamLabel(currentUser.team) : '');

    if (currentUser.avatar_url) {
        avatarEl.src = currentUser.avatar_url;
        avatarEl.onerror = () => { avatarEl.src = generateAvatarDataURL(currentUser.full_name); };
    } else {
        avatarEl.src = generateAvatarDataURL(currentUser.full_name);
    }

    // Also update composer avatar
    const composerAvatar = document.getElementById('composerAvatar');
    const composerName = document.getElementById('composerName');
    if (composerAvatar) {
        composerAvatar.src = currentUser.avatar_url || generateAvatarDataURL(currentUser.full_name);
        composerAvatar.onerror = () => { composerAvatar.src = generateAvatarDataURL(currentUser.full_name); };
    }
    if (composerName) composerName.textContent = currentUser.full_name;
}

// ============================================================
// AVATAR GENERATION (Data URL fallback)
// ============================================================
function generateAvatarDataURL(name) {
    const initials = getInitials(name);
    const color = getAvatarColor(name);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 80 80">
        <rect width="80" height="80" rx="40" fill="${color}"/>
        <text x="40" y="48" text-anchor="middle" font-size="28" font-weight="700" fill="#fff" font-family="Inter, sans-serif">${escapeHtml(initials)}</text>
    </svg>`;
    return 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svg)));
}

// ============================================================
// LOAD MEMBERS
// ============================================================
async function loadMembers() {
    try {
        const { data, error } = await supabaseClient
            .from('profiles')
            .select('*')
            .order('role', { ascending: true })
            .order('full_name', { ascending: true });

        if (error) throw error;
        allMembers = data || [];

        // Populate task assignee dropdown
        const assigneeSelect = document.getElementById('taskAssignee');
        if (assigneeSelect) {
            assigneeSelect.innerHTML = '<option value="">-- Chon thanh vien --</option>';
            allMembers.forEach(m => {
                const opt = document.createElement('option');
                opt.value = m.id;
                opt.textContent = m.full_name + ' (' + getRoleLabel(m.role) + ')';
                assigneeSelect.appendChild(opt);
            });
        }
    } catch (err) {
        console.error('Load members error:', err);
        showToast('Loi tai danh sach thanh vien', 'error');
    }
}

// ============================================================
// LOAD TASKS
// ============================================================
async function loadTasks() {
    try {
        const { data, error } = await supabaseClient
            .from('tasks')
            .select('*, assignee:profiles!tasks_assignee_id_fkey(id, full_name, avatar_url, role, team), creator:profiles!tasks_created_by_fkey(full_name)')
            .order('created_at', { ascending: false });

        if (error) throw error;
        allTasks = data || [];
    } catch (err) {
        console.error('Load tasks error:', err);
        allTasks = [];
    }
}

// ============================================================
// LOAD POSTS
// ============================================================
async function loadPosts() {
    try {
        const { data, error } = await supabaseClient
            .from('posts')
            .select('*, author:profiles!posts_author_id_fkey(id, full_name, avatar_url, role, team)')
            .order('pinned', { ascending: false })
            .order('created_at', { ascending: false })
            .limit(50);

        if (error) throw error;
        allPosts = data || [];
    } catch (err) {
        console.error('Load posts error:', err);
        allPosts = [];
    }
}

// ============================================================
// LOAD EVENTS
// ============================================================
async function loadEvents() {
    try {
        const { data, error } = await supabaseClient
            .from('calendar_events')
            .select('*')
            .order('event_date', { ascending: true });

        if (error) throw error;
        allEvents = data || [];
    } catch (err) {
        console.error('Load events error:', err);
        allEvents = [];
    }
}

// ============================================================
// LOAD ACTIVITIES
// ============================================================
async function loadActivities() {
    try {
        const { data, error } = await supabaseClient
            .from('extracurricular_activities')
            .select('*, reviewer:profiles!extracurricular_activities_reviewed_by_fkey(full_name), creator:profiles!extracurricular_activities_created_by_fkey(full_name)')
            .order('created_at', { ascending: false });

        if (error) throw error;
        allActivities = data || [];
    } catch (err) {
        console.error('Load activities error:', err);
        allActivities = [];
    }
}

// ============================================================
// REALTIME
// ============================================================
function setupRealtime() {
    // Clean up existing channels
    realtimeChannels.forEach(ch => {
        try { supabaseClient.removeChannel(ch); } catch(e) {}
    });
    realtimeChannels = [];

    // Posts
    const postsChannel = supabaseClient.channel('posts-changes')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'posts' }, () => {
            loadPosts().then(() => {
                if (currentBoardTab === 'posts') renderPosts();
                renderDashboard();
            });
        })
        .subscribe();
    realtimeChannels.push(postsChannel);

    // Tasks
    const tasksChannel = supabaseClient.channel('tasks-changes')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'tasks' }, () => {
            loadTasks().then(() => {
                if (currentBoardTab === 'tasks') renderKanban();
                renderDashboard();
            });
        })
        .subscribe();
    realtimeChannels.push(tasksChannel);

    // Events
    const eventsChannel = supabaseClient.channel('events-changes')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'calendar_events' }, () => {
            loadEvents().then(() => {
                if (document.getElementById('calendarView').style.display !== 'none') renderCalendar();
                renderDashboard();
            });
        })
        .subscribe();
    realtimeChannels.push(eventsChannel);

    // Activities
    const activitiesChannel = supabaseClient.channel('activities-changes')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'extracurricular_activities' }, () => {
            loadActivities().then(() => {
                if (document.getElementById('activitiesView').style.display !== 'none') renderActivities();
                renderDashboard();
            });
        })
        .subscribe();
    realtimeChannels.push(activitiesChannel);

    // Profiles
    const profilesChannel = supabaseClient.channel('profiles-changes')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, () => {
            loadMembers().then(() => {
                if (document.getElementById('orgView').style.display !== 'none') renderOrgTree();
            });
        })
        .subscribe();
    realtimeChannels.push(profilesChannel);
}

// ============================================================
// VIEW SWITCHING
// ============================================================
function switchView(viewName) {
    document.querySelectorAll('.view-container').forEach(v => v.style.display = 'none');
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

    const viewMap = {
        dashboard: { el: 'dashboardView', title: 'Dashboard' },
        org: { el: 'orgView', title: 'He thong to chuc' },
        board: { el: 'boardView', title: 'Bang tin & Task' },
        calendar: { el: 'calendarView', title: 'Lich lam viec' },
        activities: { el: 'activitiesView', title: 'Hoat dong ngoai khoa' },
    };

    const config = viewMap[viewName];
    if (!config) return;

    document.getElementById(config.el).style.display = 'block';
    document.getElementById('topbarTitle').textContent = config.title;

    document.querySelector(`.nav-item[data-view="${viewName}"]`)?.classList.add('active');

    // Render content
    switch (viewName) {
        case 'dashboard': renderDashboard(); break;
        case 'org': renderOrgTree(); break;
        case 'board':
            if (currentBoardTab === 'posts') renderPosts();
            else renderKanban();
            break;
        case 'calendar': renderCalendar(); break;
        case 'activities': renderActivities(); break;
    }

    // Close sidebar on mobile
    document.getElementById('sidebar').classList.remove('open');
}

function toggleSidebar() {
    document.getElementById('sidebar').classList.toggle('open');
}

// ============================================================
// DASHBOARD RENDER
// ============================================================
function renderDashboard() {
    if (!currentUser) return;

    document.getElementById('dashGreetingName').textContent = currentUser.full_name.split(' ').pop();

    // Stats
    const pendingTasks = allTasks.filter(t => t.status !== 'done');
    const doneTasks = allTasks.filter(t => t.status === 'done');
    const pendingActivities = allActivities.filter(a => a.status === 'pending');
    const upcomingEvents = allEvents.filter(e => new Date(e.event_date) >= new Date());

    const stats = [
        { label: 'Task dang lam', value: pendingTasks.length, icon: 'task', color: HUAYU_THEME.gold, bg: HUAYU_THEME.goldBg },
        { label: 'Task hoan thanh', value: doneTasks.length, icon: 'check', color: HUAYU_THEME.green, bg: HUAYU_THEME.greenBg },
        { label: 'Hoat dong cho duyet', value: pendingActivities.length, icon: 'activity', color: HUAYU_THEME.primary, bg: HUAYU_THEME.primaryBg },
        { label: 'Su kien sap toi', value: upcomingEvents.length, icon: 'calendar', color: HUAYU_THEME.greenLight, bg: HUAYU_THEME.greenBg },
    ];

    const statIcons = {
        task: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>',
        check: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>',
        activity: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>',
        calendar: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>',
    };

    const statsHtml = stats.map(s => `
        <div class="stat-card">
            <div class="stat-icon" style="background:${s.bg}; color:${s.color};">${statIcons[s.icon]}</div>
            <div class="stat-label">${s.label}</div>
            <div class="stat-value">${s.value}</div>
        </div>
    `).join('');

    document.getElementById('dashStats').innerHTML = statsHtml;

    // Recent tasks
    const recentTasks = allTasks.slice(0, 5);
    document.getElementById('dashTasks').innerHTML = recentTasks.length > 0
        ? recentTasks.map(t => {
            const priority = getPriorityInfo(t.priority);
            const status = getStatusInfo(t.status);
            return `
                <div class="dash-item" onclick="switchView('board')">
                    <div class="dash-item-info">
                        <div class="dash-item-title">${escapeHtml(t.title)}</div>
                        <div class="dash-item-meta">${status.label} - ${t.deadline ? formatDate(t.deadline) : 'Khong deadline'}</div>
                    </div>
                    <span class="dash-item-badge" style="background:${priority.bg}; color:${priority.color};">${priority.label}</span>
                </div>
            `;
        }).join('')
        : '<p style="color:var(--text-muted); font-size:13px; padding:8px;">Chua co task nao.</p>';

    // Recent posts
    const recentPosts = allPosts.slice(0, 3);
    document.getElementById('dashPosts').innerHTML = recentPosts.length > 0
        ? recentPosts.map(p => `
            <div class="dash-item" onclick="switchView('board')">
                <img class="dash-item-avatar" src="${p.author?.avatar_url || generateAvatarDataURL(p.author?.full_name)}" onerror="this.src='${generateAvatarDataURL(p.author?.full_name)}'" alt="">
                <div class="dash-item-info">
                    <div class="dash-item-title">${escapeHtml(p.content.substring(0, 60))}${p.content.length > 60 ? '...' : ''}</div>
                    <div class="dash-item-meta">${escapeHtml(p.author?.full_name || '')} - ${timeAgo(p.created_at)}</div>
                </div>
            </div>
        `).join('')
        : '<p style="color:var(--text-muted); font-size:13px; padding:8px;">Chua co bai viet nao.</p>';

    // Recent activities
    const recentActivities = allActivities.slice(0, 3);
    document.getElementById('dashActivities').innerHTML = recentActivities.length > 0
        ? recentActivities.map(a => `
            <div class="dash-item" onclick="switchView('activities')">
                <div class="dash-item-info">
                    <div class="dash-item-title">${escapeHtml(a.title)}</div>
                    <div class="dash-item-meta">${ACTIVITY_STATUS_LABELS[a.status] || ''} - ${timeAgo(a.created_at)}</div>
                </div>
                <span class="dash-item-badge" style="background:${a.status === 'approved' ? HUAYU_THEME.greenBg : a.status === 'rejected' ? HUAYU_THEME.primaryBg : HUAYU_THEME.goldBg}; color:${a.status === 'approved' ? HUAYU_THEME.green : a.status === 'rejected' ? HUAYU_THEME.primary : HUAYU_THEME.gold};">${ACTIVITY_STATUS_LABELS[a.status]}</span>
            </div>
        `).join('')
        : '<p style="color:var(--text-muted); font-size:13px; padding:8px;">Chua co hoat dong nao.</p>';

    // Upcoming events
    const upcoming = allEvents.filter(e => new Date(e.event_date) >= new Date()).slice(0, 5);
    document.getElementById('dashEvents').innerHTML = upcoming.length > 0
        ? upcoming.map(e => {
            const d = new Date(e.event_date);
            return `
                <div class="dash-item" onclick="switchView('calendar')">
                    <div class="event-date" style="width:36px; height:36px;">
                        <div class="event-date-day" style="font-size:14px;">${d.getDate()}</div>
                        <div class="event-date-month" style="font-size:9px;">${d.toLocaleDateString('vi-VN', { month: 'short' })}</div>
                    </div>
                    <div class="dash-item-info">
                        <div class="dash-item-title">${escapeHtml(e.title)}</div>
                        <div class="dash-item-meta">${e.location ? escapeHtml(e.location) : ''} - ${formatDateTime(e.event_date)}</div>
                    </div>
                </div>
            `;
        }).join('')
        : '<p style="color:var(--text-muted); font-size:13px; padding:8px;">Chua co su kien sap toi.</p>';
}

// ============================================================
// ORG TREE RENDER
// ============================================================
function renderOrgTree() {
    const container = document.getElementById('orgTree');
    if (!container) return;

    const founders = allMembers.filter(m => m.role === 'founder');
    const coFounders = allMembers.filter(m => m.role === 'co_founder');

    let html = '';

    // Founders section
    if (founders.length > 0 || coFounders.length > 0) {
        html += `
            <div class="org-section">
                <div class="org-section-title">
                    <div class="org-section-dot" style="background:${HUAYU_THEME.primary};"></div>
                    Ban Lanh Dao
                </div>
                <div class="org-members">
                    ${founders.map(m => renderOrgMemberCard(m)).join('')}
                    ${coFounders.map(m => renderOrgMemberCard(m)).join('')}
                </div>
            </div>
        `;
    }

    // Teams
    TEAMS.forEach(team => {
        const teamMembers = allMembers.filter(m => m.team === team.id && m.role !== 'founder' && m.role !== 'co_founder');
        if (teamMembers.length > 0) {
            html += `
                <div class="org-section">
                    <div class="org-section-title">
                        <div class="org-section-dot" style="background:${team.color};"></div>
                        ${team.label}
                    </div>
                    <div class="org-members">
                        ${teamMembers.map(m => renderOrgMemberCard(m)).join('')}
                    </div>
                </div>
            `;
        }
    });

    // No team members
    const noTeamMembers = allMembers.filter(m => !m.team && m.role === 'member');
    if (noTeamMembers.length > 0) {
        html += `
            <div class="org-section">
                <div class="org-section-title">
                    <div class="org-section-dot" style="background:var(--text-muted);"></div>
                    Thanh vien chua phan team
                </div>
                <div class="org-members">
                    ${noTeamMembers.map(m => renderOrgMemberCard(m)).join('')}
                </div>
            </div>
        `;
    }

    if (!html) {
        html = '<p style="color:var(--text-muted); text-align:center; padding:40px;">Chua co thanh vien nao trong he thong.</p>';
    }

    container.innerHTML = html;
}

function renderOrgMemberCard(m) {
    const avatar = m.avatar_url
        ? `<img class="org-member-avatar" src="${escapeHtml(m.avatar_url)}" onerror="this.src='${generateAvatarDataURL(m.full_name)}'" alt="">`
        : `<img class="org-member-avatar" src="${generateAvatarDataURL(m.full_name)}" alt="">`;

    return `
        <div class="org-member-card" onclick="openMemberModal('${m.id}')">
            ${avatar}
            <div class="org-member-info">
                <div class="org-member-name">${escapeHtml(m.full_name)}</div>
                <div class="org-member-role">${getRoleLabel(m.role)}${m.team ? ' - ' + getTeamLabel(m.team) : ''}</div>
            </div>
     </div>
    `;
}

// ============================================================
// BOARD - POSTS
// ============================================================
function switchBoardTab(tab) {
    currentBoardTab = tab;
    document.querySelectorAll('.board-tab').forEach(t => t.classList.remove('active'));
    document.querySelector(`.board-tab[data-tab="${tab}"]`)?.classList.add('active');

    if (tab === 'posts') {
        document.getElementById('postsTab').style.display = 'block';
        document.getElementById('tasksTab').style.display = 'none';
        renderPosts();
    } else {
        document.getElementById('postsTab').style.display = 'none';
        document.getElementById('tasksTab').style.display = 'block';
        renderKanban();
    }
}

function renderPosts() {
    const container = document.getElementById('postsFeed');
    if (!container) return;

    if (allPosts.length === 0) {
        container.innerHTML = '<p style="text-align:center; color:var(--text-muted); padding:40px;">Chua co bai viet nao. Hay dang bai dau tien!</p>';
        return;
    }

    const categoryColors = {
        announcement: { bg: HUAYU_THEME.primaryBg, color: HUAYU_THEME.primary },
        task: { bg: HUAYU_THEME.goldBg, color: HUAYU_THEME.gold },
        discussion: { bg: HUAYU_THEME.greenBg, color: HUAYU_THEME.green },
        general: { bg: '#F5F5F4', color: HUAYU_THEME.textSecondary },
    };

    const categoryLabels = {
        announcement: 'Thong bao',
        task: 'Task',
        discussion: 'Thao luan',
        general: 'Chung',
    };

    container.innerHTML = allPosts.map(p => {
        const cat = categoryColors[p.category] || categoryColors.general;
        const avatar = p.author?.avatar_url
            ? `<img class="post-avatar" src="${escapeHtml(p.author.avatar_url)}" onerror="this.src='${generateAvatarDataURL(p.author?.full_name)}'" alt="" onclick="openMemberModal('${p.author?.id}')">`
            : `<img class="post-avatar" src="${generateAvatarDataURL(p.author?.full_name)}" alt="" onclick="openMemberModal('${p.author?.id}')">`;

        return `
            <div class="post-card">
                <div class="post-header">
                    ${avatar}
                    <div>
                        <div class="post-author" onclick="openMemberModal('${p.author?.id}')" style="cursor:pointer;">${escapeHtml(p.author?.full_name || 'Unknown')}</div>
                        <div class="post-time">${timeAgo(p.created_at)}</div>
                    </div>
                    <span class="post-category" style="background:${cat.bg}; color:${cat.color};">${categoryLabels[p.category] || 'Chung'}</span>
                </div>
                ${p.title ? `<div class="post-title">${escapeHtml(p.title)}</div>` : ''}
                <div class="post-content">${escapeHtml(p.content)}</div>
                <div class="post-actions">
                    <button class="post-action" onclick="openCommentModal('${p.id}')">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                        Binh luan
                    </button>
                </div>
            </div>
        `;
    }).join('');
}

// ============================================================
// CREATE POST
// ============================================================
async function createPost() {
    const content = document.getElementById('postContent').value.trim();
    const category = document.getElementById('postCategory').value;

    if (!content) {
        showToast('Vui long nhap noi dung bai viet.', 'error');
        return;
    }

    showLoading(true);
    try {
        const { error } = await supabaseClient
            .from('posts')
            .insert({
                author_id: currentUser.id,
                content: content,
                category: category,
            });

        if (error) throw error;

        document.getElementById('postContent').value = '';
        showToast('Dang bai thanh cong!', 'success');
        await loadPosts();
        renderPosts();
    } catch (err) {
        console.error('Create post error:', err);
        showToast('Loi dang bai: ' + err.message, 'error');
    } finally {
        showLoading(false);
    }
}

// ============================================================
// COMMENTS
// ============================================================
let currentComments = [];

async function openCommentModal(postId) {
    currentCommentPostId = postId;
    document.getElementById('commentModal').style.display = 'flex';
    document.getElementById('commentInput').value = '';
    await loadComments(postId);
}

function closeCommentModal() {
    document.getElementById('commentModal').style.display = 'none';
    currentCommentPostId = null;
    currentComments = [];
}

async function loadComments(postId) {
    const listEl = document.getElementById('commentsList');
    listEl.innerHTML = '<p style="text-align:center; color:var(--text-muted);">Dang tai...</p>';

    try {
        const { data, error } = await supabaseClient
            .from('post_comments')
            .select('*, author:profiles!post_comments_author_id_fkey(id, full_name, avatar_url)')
            .eq('post_id', postId)
            .order('created_at', { ascending: true });

        if (error) throw error;
        currentComments = data || [];

        if (currentComments.length === 0) {
            listEl.innerHTML = '<p style="text-align:center; color:var(--text-muted);">Chua co binh luan.</p>';
            return;
        }

        listEl.innerHTML = currentComments.map(c => {
            const avatar = c.author?.avatar_url
                ? `<img class="comment-avatar" src="${escapeHtml(c.author.avatar_url)}" onerror="this.src='${generateAvatarDataURL(c.author?.full_name)}'" alt="">`
                : `<img class="comment-avatar" src="${generateAvatarDataURL(c.author?.full_name)}" alt="">`;
            return `
                <div class="comment-item">
                    ${avatar}
                    <div class="comment-body">
                        <div class="comment-author">${escapeHtml(c.author?.full_name || 'Unknown')}</div>
                        <div class="comment-text">${escapeHtml(c.content)}</div>
                        <div class="comment-time">${timeAgo(c.created_at)}</div>
                    </div>
                </div>
            `;
        }).join('');
    } catch (err) {
        console.error('Load comments error:', err);
        listEl.innerHTML = '<p style="color:var(--hu-red);">Loi tai binh luan.</p>';
    }
}

async function addComment() {
    const input = document.getElementById('commentInput');
    const content = input.value.trim();

    if (!content || !currentCommentPostId) return;

    showLoading(true);
    try {
        const { error } = await supabaseClient
            .from('post_comments')
            .insert({
                post_id: currentCommentPostId,
                author_id: currentUser.id,
                content: content,
            });

        if (error) throw error;

        input.value = '';
        await loadComments(currentCommentPostId);
    } catch (err) {
        console.error('Add comment error:', err);
        showToast('Loi them binh luan: ' + err.message, 'error');
    } finally {
        showLoading(false);
    }
}

// ============================================================
// KANBAN BOARD
// ============================================================
function renderKanban() {
    const container = document.getElementById('kanbanBoard');
    if (!container) return;

    container.innerHTML = TASK_STATUSES.map(status => {
        const tasks = allTasks.filter(t => t.status === status.id);
        return `
            <div class="kanban-column" data-status="${status.id}">
                <div class="kanban-column-header">
                    <div class="kanban-column-title">
                        <div class="kanban-column-dot" style="background:${status.color};"></div>
                        ${status.label}
                    </div>
                    <span class="kanban-column-count">${tasks.length}</span>
                </div>
                <div class="kanban-column-body" data-status="${status.id}"
                     ondragover="handleDragOver(event)" ondragleave="handleDragLeave(event)" ondrop="handleDrop(event, '${status.id}')">
                    ${tasks.map(t => renderTaskCard(t)).join('')}
                    <button class="add-task-btn" onclick="openTaskModal(null, '${status.id}')">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>
                        Them task
                    </button>
                </div>
            </div>
        `;
    }).join('');
}

function renderTaskCard(t) {
    const priority = getPriorityInfo(t.priority);
    const assigneeAvatar = t.assignee?.avatar_url
        ? `<img class="task-card-assignee" src="${escapeHtml(t.assignee.avatar_url)}" onerror="this.src='${generateAvatarDataURL(t.assignee?.full_name)}'" alt="">`
        : t.assignee
            ? `<img class="task-card-assignee" src="${generateAvatarDataURL(t.assignee.full_name)}" alt="">`
            : `<div class="task-card-assignee unassigned">?</div>`;

    let deadlineClass = '';
    let deadlineText = '';
    if (t.deadline) {
        const diff = Math.ceil((new Date(t.deadline) - new Date()) / (1000 * 60 * 60 * 24));
        deadlineText = formatDate(t.deadline);
        if (diff < 0) deadlineClass = 'overdue';
        else if (diff <= 3) deadlineClass = 'soon';
    }

    return `
        <div class="task-card" draggable="true" onclick="openTaskModal('${t.id}')"
             ondragstart="handleDragStart(event, '${t.id}')">
            <span class="task-card-priority" style="background:${priority.bg}; color:${priority.color};">${priority.label}</span>
            <div class="task-card-title">${escapeHtml(t.title)}</div>
            ${t.description ? `<div class="task-card-desc">${escapeHtml(t.description)}</div>` : ''}
            <div class="task-card-footer">
                <span class="task-card-deadline ${deadlineClass}">${deadlineText || 'Khong deadline'}</span>
                ${assigneeAvatar}
            </div>
        </div>
    `;
}

// ============================================================
// TASK DRAG & DROP
// ============================================================
function handleDragStart(event, taskId) {
    event.dataTransfer.setData('text/plain', taskId);
    event.target.classList.add('dragging');
}

function handleDragOver(event) {
    event.preventDefault();
    event.currentTarget.classList.add('drag-over');
}

function handleDragLeave(event) {
    event.currentTarget.classList.remove('drag-over');
}

async function handleDrop(event, newStatus) {
    event.preventDefault();
    event.currentTarget.classList.remove('drag-over');

    const taskId = event.dataTransfer.getData('text/plain');
    const task = allTasks.find(t => t.id === taskId);
    if (!task || task.status === newStatus) return;

    try {
        const { error } = await supabaseClient
            .from('tasks')
            .update({ status: newStatus })
            .eq('id', taskId);

        if (error) throw error;

        task.status = newStatus;
        renderKanban();
        showToast('Da chuyen task sang "' + getStatusInfo(newStatus).label + '"', 'success');
    } catch (err) {
        console.error('Drag drop error:', err);
        showToast('Loi cap nhat task: ' + err.message, 'error');
    }
}

// ============================================================
// TASK MODAL
// ============================================================
function openTaskModal(taskId = null, defaultStatus = null) {
    const modal = document.getElementById('taskModal');
    const title = document.getElementById('taskModalTitle');
    const deleteBtn = document.getElementById('deleteTaskBtn');

    document.getElementById('taskForm').reset();
    document.getElementById('taskId').value = '';

    if (taskId) {
        const task = allTasks.find(t => t.id === taskId);
        if (!task) return;

        editingTaskId = taskId;
        title.textContent = 'Chinh Sua Task';
        deleteBtn.style.display = 'block';

        document.getElementById('taskId').value = task.id;
        document.getElementById('taskTitle').value = task.title || '';
        document.getElementById('taskStatus').value = task.status || 'todo';
        document.getElementById('taskPriority').value = task.priority || 'medium';
        document.getElementById('taskAssignee').value = task.assignee_id || '';
        document.getElementById('taskTeam').value = task.team || '';
        if (task.deadline) {
            const d = new Date(task.deadline);
            document.getElementById('taskDeadline').value = d.toISOString().split('T')[0];
        }
        document.getElementById('taskDescription').value = task.description || '';
    } else {
        editingTaskId = null;
        title.textContent = 'Tao Task Moi';
        deleteBtn.style.display = 'none';
        if (defaultStatus) {
            document.getElementById('taskStatus').value = defaultStatus;
        }
    }

    modal.style.display = 'flex';
}

function closeTaskModal() {
    document.getElementById('taskModal').style.display = 'none';
    editingTaskId = null;
}

async function handleTaskSubmit(event) {
    event.preventDefault();

    const title = document.getElementById('taskTitle').value.trim();
    if (!title) {
        showToast('Vui long nhap tieu de task.', 'error');
        return;
    }

    const taskData = {
        title: title,
        status: document.getElementById('taskStatus').value,
        priority: document.getElementById('taskPriority').value,
        assignee_id: document.getElementById('taskAssignee').value || null,
        team: document.getElementById('taskTeam').value || null,
        deadline: document.getElementById('taskDeadline').value || null,
        description: document.getElementById('taskDescription').value.trim() || null,
    };

    showLoading(true);
    try {
        if (editingTaskId) {
            const { error } = await supabaseClient.from('tasks').update(taskData).eq('id', editingTaskId);
            if (error) throw error;
            showToast('Da cap nhat task!', 'success');
        } else {
            taskData.created_by = currentUser.id;
            const { error } = await supabaseClient.from('tasks').insert(taskData);
            if (error) throw error;
            showToast('Da tao task moi!', 'success');
        }

        closeTaskModal();
        await loadTasks();
        renderKanban();
    } catch (err) {
        console.error('Task submit error:', err);
        showToast('Loi luu task: ' + err.message, 'error');
    } finally {
        showLoading(false);
    }
}

async function handleDeleteTask() {
    if (!editingTaskId) return;
    if (!confirm('Ban co chac chan muon xoa task nay?')) return;

    showLoading(true);
    try {
        const { error } = await supabaseClient.from('tasks').delete().eq('id', editingTaskId);
        if (error) throw error;

        showToast('Da xoa task!', 'success');
        closeTaskModal();
        await loadTasks();
        renderKanban();
    } catch (err) {
        console.error('Delete task error:', err);
        showToast('Loi xoa task: ' + err.message, 'error');
    } finally {
        showLoading(false);
    }
}

// ============================================================
// CALENDAR
// ============================================================
function renderCalendar() {
    const wrapper = document.getElementById('calendarWrapper');
    if (!wrapper) return;

    const year = calendarCurrentDate.getFullYear();
    const month = calendarCurrentDate.getMonth();
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const startWeekday = (firstDay.getDay() + 6) % 7; // Monday = 0
    const daysInMonth = lastDay.getDate();

    const monthNames = ['Thang 1', 'Thang 2', 'Thang 3', 'Thang 4', 'Thang 5', 'Thang 6', 'Thang 7', 'Thang 8', 'Thang 9', 'Thang 10', 'Thang 11', 'Thang 12'];
    const dayNames = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

    let html = `
        <div class="calendar-nav">
            <button onclick="changeMonth(-1)">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 18 9 12 15 6"/></svg>
            </button>
            <div class="calendar-month-title">${monthNames[month]} ${year}</div>
            <button onclick="changeMonth(1)">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg>
            </button>
            <button class="btn-secondary" style="margin-left:auto; font-size:12px; padding:4px 12px;" onclick="goToToday()">Hom nay</button>
        </div>
        <div class="calendar-grid">
    `;

    dayNames.forEach(d => {
        html += `<div class="calendar-day-header">${d}</div>`;
    });

    // Empty cells before first day
    for (let i = 0; i < startWeekday; i++) {
        html += '<div class="calendar-day" style="background:var(--bg);"></div>';
    }

    // Days
    for (let d = 1; d <= daysInMonth; d++) {
        const date = new Date(year, month, d);
        date.setHours(0, 0, 0, 0);
        const isToday = date.getTime() === today.getTime();
        const dayEvents = allEvents.filter(e => {
            const eDate = new Date(e.event_date);
            return eDate.getDate() === d && eDate.getMonth() === month && eDate.getFullYear() === year;
        });

        let eventsHtml = dayEvents.slice(0, 2).map(e => {
            const color = e.remind_email ? HUAYU_THEME.gold : HUAYU_THEME.primary;
            return `<div class="calendar-event-label" style="background:${color}1A; color:${color}; border-left:2px solid ${color};" onclick="openEventModal('${e.id}')">${escapeHtml(e.title)}</div>`;
        }).join('');

        if (dayEvents.length > 2) {
            eventsHtml += `<div class="calendar-event-label" style="color:var(--text-muted);">+${dayEvents.length - 2} su kien</div>`;
        }

        html += `
            <div class="calendar-day ${isToday ? 'today' : ''}" onclick="openEventModal(null, '${year}-${String(month+1).padStart(2,'0')}-${String(d).padStart(2,'0')}')">
                <div class="calendar-day-number">${d}</div>
                ${eventsHtml}
            </div>
        `;
    }

    html += '</div>';

    // Events list below
    const upcomingEvents = allEvents.filter(e => new Date(e.event_date) >= new Date()).slice(0, 10);
    if (upcomingEvents.length > 0) {
        html += '<div class="events-list"><h3 class="dash-section-title" style="margin-top:20px;">Su kien sap toi</h3>';
        upcomingEvents.forEach(e => {
            const d = new Date(e.event_date);
            const monthAbbr = d.toLocaleDateString('vi-VN', { month: 'short' });
            html += `
                <div class="event-item" onclick="openEventModal('${e.id}')">
                    <div class="event-date">
                        <div class="event-date-day">${d.getDate()}</div>
                        <div class="event-date-month">${monthAbbr}</div>
                    </div>
                    <div class="event-info">
                        <div class="event-title">${escapeHtml(e.title)}</div>
                        <div class="event-meta">${formatDateTime(e.event_date)}${e.location ? ' - ' + escapeHtml(e.location) : ''}</div>
                        ${e.remind_email ? '<div class="event-remind">Co nhac nho email</div>' : ''}
                    </div>
                </div>
            `;
        });
        html += '</div>';
    }

    wrapper.innerHTML = html;
}

function changeMonth(delta) {
    calendarCurrentDate.setMonth(calendarCurrentDate.getMonth() + delta);
    renderCalendar();
}

function goToToday() {
    calendarCurrentDate = new Date();
    renderCalendar();
}

// ============================================================
// EVENT MODAL
// ============================================================
function openEventModal(eventId = null, defaultDate = null) {
    const modal = document.getElementById('eventModal');
    const title = document.getElementById('eventModalTitle');
    const deleteBtn = document.getElementById('deleteEventBtn');

    document.getElementById('eventForm').reset();
    document.getElementById('eventId').value = '';

    if (eventId) {
        const event = allEvents.find(e => e.id === eventId);
        if (!event) return;

        editingEventId = eventId;
        title.textContent = 'Chinh Sua Su Kien';
        deleteBtn.style.display = 'block';

        document.getElementById('eventId').value = event.id;
        document.getElementById('eventTitle').value = event.title || '';
        if (event.event_date) {
            const d = new Date(event.event_date);
            const localDT = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
            document.getElementById('eventDate').value = localDT;
        }
        if (event.end_date) {
            const d = new Date(event.end_date);
            const localDT = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
            document.getElementById('eventEndDate').value = localDT;
        }
        document.getElementById('eventLocation').value = event.location || '';
        document.getElementById('eventDescription').value = event.description || '';
        document.getElementById('eventRemind').checked = event.remind_email || false;
    } else {
        editingEventId = null;
        title.textContent = 'Them Su Kien';
        deleteBtn.style.display = 'none';
        if (defaultDate) {
            document.getElementById('eventDate').value = defaultDate + 'T09:00';
        }
    }

    modal.style.display = 'flex';
}

function closeEventModal() {
    document.getElementById('eventModal').style.display = 'none';
    editingEventId = null;
}

async function handleEventSubmit(event) {
    event.preventDefault();

    const title = document.getElementById('eventTitle').value.trim();
    if (!title) {
        showToast('Vui long nhap ten su kien.', 'error');
        return;
    }

    const eventData = {
        title: title,
        event_date: document.getElementById('eventDate').value || null,
        end_date: document.getElementById('eventEndDate').value || null,
        location: document.getElementById('eventLocation').value.trim() || null,
        description: document.getElementById('eventDescription').value.trim() || null,
        remind_email: document.getElementById('eventRemind').checked,
    };

    showLoading(true);
    try {
        if (editingEventId) {
            const { error } = await supabaseClient.from('calendar_events').update(eventData).eq('id', editingEventId);
            if (error) throw error;
            showToast('Da cap nhat su kien!', 'success');
        } else {
            eventData.created_by = currentUser.id;
            const { error } = await supabaseClient.from('calendar_events').insert(eventData);
            if (error) throw error;
            showToast('Da them su kien moi!', 'success');
        }

        closeEventModal();
        await loadEvents();
        renderCalendar();
    } catch (err) {
        console.error('Event submit error:', err);
        showToast('Loi luu su kien: ' + err.message, 'error');
    } finally {
        showLoading(false);
    }
}

async function handleDeleteEvent() {
    if (!editingEventId) return;
    if (!confirm('Ban co chac chan muon xoa su kien nay?')) return;

    showLoading(true);
    try {
        const { error } = await supabaseClient.from('calendar_events').delete().eq('id', editingEventId);
        if (error) throw error;

        showToast('Da xoa su kien!', 'success');
        closeEventModal();
        await loadEvents();
        renderCalendar();
    } catch (err) {
        console.error('Delete event error:', err);
        showToast('Loi xoa su kien: ' + err.message, 'error');
    } finally {
        showLoading(false);
    }
}

// ============================================================
// ACTIVITIES
// ============================================================
function filterActivities(filter) {
    currentActivityFilter = filter;
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    document.querySelector(`.filter-btn[data-filter="${filter}"]`)?.classList.add('active');
    renderActivities();
}

function renderActivities() {
    const container = document.getElementById('activitiesList');
    if (!container) return;

    let filtered = allActivities;
    if (currentActivityFilter !== 'all') {
        filtered = allActivities.filter(a => a.status === currentActivityFilter);
    }

    if (filtered.length === 0) {
        container.innerHTML = '<p style="text-align:center; color:var(--text-muted); padding:40px;">Chua co hoat dong nao.</p>';
        return;
    }

    const statusColors = {
        pending: { bg: HUAYU_THEME.goldBg, color: HUAYU_THEME.gold },
        approved: { bg: HUAYU_THEME.greenBg, color: HUAYU_THEME.green },
        rejected: { bg: HUAYU_THEME.primaryBg, color: HUAYU_THEME.primary },
    };

    const isAdmin = currentUser?.role === 'founder' || currentUser?.role === 'co_founder';

    container.innerHTML = filtered.map(a => {
        const sc = statusColors[a.status] || statusColors.pending;

        let actionsHtml = '';
        if (a.status === 'pending' && isAdmin) {
            actionsHtml = `
                <div class="activity-actions">
                    <button class="btn-approve" onclick="reviewActivity('${a.id}', 'approved')">Phe duyet</button>
                    <button class="btn-reject" onclick="reviewActivity('${a.id}', 'rejected')">Tu choi</button>
                </div>
            `;
        }

        let reviewerHtml = '';
        if (a.reviewed_by && a.reviewer) {
            reviewerHtml = `<div class="activity-reviewer">Phe duyet boi: ${escapeHtml(a.reviewer.full_name)}${a.reviewed_at ? ' - ' + formatDate(a.reviewed_at) : ''}</div>`;
        }

        let sourceLink = '';
        if (a.source_url) {
            sourceLink = `<a href="${escapeHtml(a.source_url)}" target="_blank" rel="noopener" style="color:var(--hu-gold); font-size:12px; display:inline-block; margin-top:4px;">Xem nguon →</a>`;
        }

        return `
            <div class="activity-card">
                <div class="activity-header">
                    <div>
                        <div class="activity-title">${escapeHtml(a.title)}</div>
                        ${a.organizer ? `<div class="activity-org">To chuc: ${escapeHtml(a.organizer)}</div>` : ''}
                    </div>
                    <span class="activity-status" style="background:${sc.bg}; color:${sc.color};">${ACTIVITY_STATUS_LABELS[a.status]}</span>
                </div>
                <div class="activity-body">${escapeHtml(a.description || 'Khong co mo ta.')}</div>
                <div class="activity-meta">
                    ${a.event_date ? `<span>Ngay: ${formatDate(a.event_date)}</span>` : ''}
                    <span>Dang boi: ${escapeHtml(a.creator?.full_name || 'Unknown')}</span>
                </div>
                ${sourceLink}
                ${reviewerHtml}
                ${actionsHtml}
            </div>
        `;
    }).join('');
}

async function reviewActivity(activityId, newStatus) {
    showLoading(true);
    try {
        const { error } = await supabaseClient
            .from('extracurricular_activities')
            .update({
                status: newStatus,
                reviewed_by: currentUser.id,
                reviewed_at: new Date().toISOString(),
            })
            .eq('id', activityId);

        if (error) throw error;

        showToast(newStatus === 'approved' ? 'Da phe duyet hoat dong!' : 'Da tu choi hoat dong!', 'success');
        await loadActivities();
        renderActivities();
    } catch (err) {
        console.error('Review activity error:', err);
        showToast('Loi: ' + err.message, 'error');
    } finally {
        showLoading(false);
    }
}

// ============================================================
// ACTIVITY MODAL
// ============================================================
function openActivityModal() {
    const modal = document.getElementById('activityModal');
    document.getElementById('activityForm').reset();
    document.getElementById('activityId').value = '';
    modal.style.display = 'flex';
}

function closeActivityModal() {
    document.getElementById('activityModal').style.display = 'none';
}

async function handleActivitySubmit(event) {
    event.preventDefault();

    const title = document.getElementById('activityTitle').value.trim();
    if (!title) {
        showToast('Vui long nhap ten hoat dong.', 'error');
        return;
    }

    const activityData = {
        title: title,
        organizer: document.getElementById('activityOrganizer').value.trim() || null,
        event_date: document.getElementById('activityDate').value || null,
        source_url: document.getElementById('activitySource').value.trim() || null,
        description: document.getElementById('activityDescription').value.trim() || null,
        created_by: currentUser.id,
    };

    showLoading(true);
    try {
        const { error } = await supabaseClient.from('extracurricular_activities').insert(activityData);
        if (error) throw error;

        showToast('Da them hoat dong ngoai khoa!', 'success');
        closeActivityModal();
        await loadActivities();
        renderActivities();
    } catch (err) {
        console.error('Activity submit error:', err);
        showToast('Loi them hoat dong: ' + err.message, 'error');
    } finally {
        showLoading(false);
    }
}

// ============================================================
// CREATE ACCOUNT (ADMIN ONLY)
// ============================================================
function openCreateAccountModal() {
    const modal = document.getElementById('createAccountModal');
    document.getElementById('newFullName').value = '';
    document.getElementById('newMemberCode').value = '';
    document.getElementById('newRole').value = '';
    document.getElementById('newTeam').value = '';
    document.getElementById('newPassword').value = 'HuayuHub123';
    modal.style.display = 'flex';
}

function closeCreateAccountModal() {
    document.getElementById('createAccountModal').style.display = 'none';
}

// ============================================================
// PROFILE MODAL
// ============================================================
function openProfileModal() {
    if (!currentUser) return;

    currentMemberProfileId = currentUser.id;
    renderProfileModal(currentUser, true);
    document.getElementById('profileModal').style.display = 'flex';
}

function closeProfileModal() {
    document.getElementById('profileModal').style.display = 'none';
    document.getElementById('profileEditSection').style.display = 'none';
}

function toggleProfileEdit() {
    const editSection = document.getElementById('profileEditSection');
    const pwdSection = document.getElementById('passwordChangeSection');
    const isVisible = editSection.style.display !== 'none';

    if (!isVisible) {
        document.getElementById('editPhone').value = currentUser.phone || '';
        document.getElementById('editBirth').value = currentUser.birth_date || '';
        document.getElementById('editBio').value = currentUser.bio || '';
    }

    editSection.style.display = isVisible ? 'none' : 'block';
    if (pwdSection) pwdSection.style.display = isVisible ? 'none' : 'block';
}

async function saveProfile() {
    const phone = document.getElementById('editPhone').value.trim();
    const birthDate = document.getElementById('editBirth').value || null;
    const bio = document.getElementById('editBio').value.trim();

    showLoading(true);
    try {
        const { error } = await supabaseClient
            .from('profiles')
            .update({
                phone: phone || null,
                birth_date: birthDate,
                bio: bio || null,
            })
            .eq('id', currentUser.id);

        if (error) throw error;

        // Update local state
        currentUser.phone = phone || null;
        currentUser.birth_date = birthDate;
        currentUser.bio = bio || null;

        renderProfileModal(currentUser, true);
        updateSidebarProfile();
        showToast('Da luu thong tin ca nhan!', 'success');
    } catch (err) {
        console.error('Save profile error:', err);
        showToast('Loi luu thong tin: ' + err.message, 'error');
    } finally {
        showLoading(false);
    }
}

// ============================================================
// MEMBER DETAIL MODAL
// ============================================================
function openMemberModal(memberId) {
    const member = allMembers.find(m => m.id === memberId);
    if (!member) return;

    currentMemberProfileId = memberId;
    renderProfileModal(member, false);
    document.getElementById('memberModal').style.display = 'flex';
}

function closeMemberModal() {
    document.getElementById('memberModal').style.display = 'none';
}

// ============================================================
// AVATAR & COVER UPLOAD
// ============================================================
async function handleAvatarUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
        showToast('Vui long chon file anh (JPG, PNG, GIF).', 'error');
        return;
    }

    if (file.size > 5 * 1024 * 1024) {
        showToast('Anh qua lon. Vui long chon anh duoi 5MB.', 'error');
        return;
    }

    showLoading(true);
    try {
        const fileExt = file.name.split('.').pop();
        const fileName = `avatars/${currentUser.id}_${Date.now()}.${fileExt}`;

        const { error: uploadError } = await supabaseClient.storage
            .from('huayu-hub-assets')
            .upload(fileName, file, { upsert: true });

        if (uploadError) {
            // Try to create bucket if not exists
            if (uploadError.message?.includes('bucket') || uploadError.message?.includes('not found')) {
                showToast('Vui long tao bucket "huayu-hub-assets" trong Supabase Storage truoc.', 'error');
                return;
            }
            throw uploadError;
        }

        const { data: urlData } = supabaseClient.storage
            .from('huayu-hub-assets')
            .getPublicUrl(fileName);

        const publicUrl = urlData?.publicUrl;
        if (!publicUrl) throw new Error('Khong the lay URL anh.');

        // Update profile
        const { error: updateError } = await supabaseClient
            .from('profiles')
            .update({ avatar_url: publicUrl })
            .eq('id', currentUser.id);

        if (updateError) throw updateError;

        // Update local
        currentUser.avatar_url = publicUrl;
        renderProfileModal(currentUser, true);
        updateSidebarProfile();
        showToast('Da cap nhat anh dai dien!', 'success');
    } catch (err) {
        console.error('Avatar upload error:', err);
        showToast('Loi tai anh: ' + err.message, 'error');
    } finally {
        showLoading(false);
        event.target.value = '';
    }
}

async function handleCoverUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
        showToast('Vui long chon file anh.', 'error');
        return;
    }

    if (file.size > 5 * 1024 * 1024) {
        showToast('Anh qua lon. Vui long chon anh duoi 5MB.', 'error');
        return;
    }

    showLoading(true);
    try {
        const fileExt = file.name.split('.').pop();
        const fileName = `covers/${currentUser.id}_${Date.now()}.${fileExt}`;

        const { error: uploadError } = await supabaseClient.storage
            .from('huayu-hub-assets')
            .upload(fileName, file, { upsert: true });

        if (uploadError) {
            if (uploadError.message?.includes('bucket') || uploadError.message?.includes('not found')) {
                showToast('Vui long tao bucket "huayu-hub-assets" trong Supabase Storage truoc.', 'error');
                return;
            }
            throw uploadError;
        }

        const { data: urlData } = supabaseClient.storage
            .from('huayu-hub-assets')
            .getPublicUrl(fileName);

        const publicUrl = urlData?.publicUrl;
        if (!publicUrl) throw new Error('Khong the lay URL anh.');

        const { error: updateError } = await supabaseClient
            .from('profiles')
            .update({ cover_url: publicUrl })
            .eq('id', currentUser.id);

        if (updateError) throw updateError;

        currentUser.cover_url = publicUrl;
        renderProfileModal(currentUser, true);
        showToast('Da cap nhat anh bia!', 'success');
    } catch (err) {
        console.error('Cover upload error:', err);
        showToast('Loi tai anh bia: ' + err.message, 'error');
    } finally {
        showLoading(false);
        event.target.value = '';
    }
}

// ============================================================
// MEMBER DETAIL MODAL
// ============================================================
function renderProfileModal(profile, isSelf) {
    const avatarUrl = profile.avatar_url || generateAvatarDataURL(profile.full_name);
    const coverUrl = profile.cover_url || '';
    const roleText = getRoleLabel(profile.role) + (profile.team ? ' - ' + getTeamLabel(profile.team) : '');

    // Prefix: "profile" for self modal, "member" for member modal
    const prefix = isSelf ? 'profile' : 'member';
    const modalPrefix = isSelf ? 'profileModal' : 'memberModal';

    // Set cover
    const coverEl = document.getElementById(isSelf ? 'profileCover' : 'memberCover');
    if (coverEl) {
        if (coverUrl) {
            coverEl.style.background = `linear-gradient(135deg, var(--hu-red) 0%, var(--hu-gold) 100%), url('${escapeHtml(coverUrl)}')`;
            coverEl.style.backgroundSize = 'cover';
            coverEl.style.backgroundPosition = 'center';
            coverEl.style.backgroundBlendMode = 'multiply';
        } else {
            coverEl.style.background = 'linear-gradient(135deg, var(--hu-red) 0%, var(--hu-gold) 100%)';
        }
    }

    // Set avatar
    const avatarEl = document.getElementById(modalPrefix + 'Avatar');
    if (avatarEl) {
        avatarEl.src = avatarUrl;
        avatarEl.onerror = () => { avatarEl.src = generateAvatarDataURL(profile.full_name); };
    }

    // Show/hide upload buttons (only for self)
    const avatarBtn = document.getElementById('avatarChangeBtn');
    const coverBtn = document.getElementById('coverChangeBtn');
    if (avatarBtn) avatarBtn.style.display = isSelf ? 'flex' : 'none';
    if (coverBtn) coverBtn.style.display = isSelf ? 'flex' : 'none';

    // Set text info
    const nameEl = document.getElementById(modalPrefix + 'Name');
    const roleEl = document.getElementById(modalPrefix + 'Role');
    const teamEl = document.getElementById(modalPrefix + 'Team');
    if (nameEl) nameEl.textContent = profile.full_name || 'Unknown';
    if (roleEl) roleEl.textContent = roleText;
    if (teamEl) teamEl.textContent = profile.email || '';

    // Set info fields - using prefix for both modals
    const codeEl = document.getElementById(prefix + 'Code');
    const birthEl = document.getElementById(prefix + 'Birth');
    const phoneEl = document.getElementById(prefix + 'Phone');
    const emailEl = document.getElementById(prefix + 'Email');
    const bioEl = document.getElementById(prefix + 'Bio');

    if (codeEl) codeEl.textContent = profile.member_code || '-';
    if (birthEl) birthEl.textContent = profile.birth_date ? formatDate(profile.birth_date) : 'Chua cap nhat';
    if (phoneEl) phoneEl.textContent = profile.phone || 'Chua cap nhat';
    if (emailEl) emailEl.textContent = profile.email || '-';
    if (bioEl) bioEl.textContent = profile.bio || 'Chua co gioi thieu.';

    // Set edit button visibility
    const editBtn = document.getElementById('editProfileBtn');
    if (editBtn) editBtn.style.display = isSelf ? 'inline-block' : 'none';
}

// ============================================================
// SEARCH
// ============================================================
function handleSearch(query) {
    query = query.toLowerCase().trim();
    if (!query) {
        // Re-render current view
        const activeView = document.querySelector('.nav-item.active')?.dataset.view;
        if (activeView) switchView(activeView);
        return;
    }

    // Search across all data types
    const matchedMembers = allMembers.filter(m =>
        m.full_name?.toLowerCase().includes(query) ||
        m.member_code?.toLowerCase().includes(query) ||
        getRoleLabel(m.role).toLowerCase().includes(query)
    );

    const matchedTasks = allTasks.filter(t =>
        t.title?.toLowerCase().includes(query) ||
        t.description?.toLowerCase().includes(query)
    );

    const matchedPosts = allPosts.filter(p =>
        p.content?.toLowerCase().includes(query) ||
        p.title?.toLowerCase().includes(query)
    );

    const matchedActivities = allActivities.filter(a =>
        a.title?.toLowerCase().includes(query) ||
        a.description?.toLowerCase().includes(query)
    );

    // For now, just switch to the most relevant view
    if (matchedTasks.length > 0 && currentBoardTab !== 'tasks') {
        switchBoardTab('tasks');
    } else if (matchedPosts.length > 0 && currentBoardTab !== 'posts') {
        switchBoardTab('posts');
    }
}

// ============================================================
// TOAST & LOADING
// ============================================================
function showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(120%)';
        setTimeout(() => toast.remove(), 300);
    }, 4000);
}

function showLoading(show) {
    document.getElementById('loadingOverlay').style.display = show ? 'flex' : 'none';
}

// ============================================================
// CLOSE MODALS ON OVERLAY CLICK
// ============================================================
document.addEventListener('click', (e) => {
    if (e.target.classList.contains('modal-overlay')) {
        e.target.style.display = 'none';
    }
});

// Escape key to close modals
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        document.querySelectorAll('.modal-overlay').forEach(m => {
            if (m.style.display !== 'none') {
                m.style.display = 'none';
            }
        });
    }
});

// ============================================================
// SITE SETTINGS (Logo, Tagline) - Stored in localStorage + Supabase
// ============================================================
function loadSiteSettings() {
    // Load from localStorage for instant display
    const savedLogo = localStorage.getItem('huayu_site_logo');
    const savedTagline = localStorage.getItem('huayu_site_tagline') || 'Cung nhau lon khoen - Cung nhau toa sang';
    const savedBg = localStorage.getItem('huayu_site_bg');

    applySiteLogo(savedLogo || '');
    applySiteTagline(savedTagline);
    applySiteBackground(savedBg || '');

    // Also try to load from Supabase (if site_settings table exists)
    if (supabaseClient) {
        supabaseClient.from('site_settings').select('*').limit(1).then(({ data }) => {
            if (data && data.length > 0) {
                const settings = data[0];
                if (settings.logo_url) {
                    applySiteLogo(settings.logo_url);
                    localStorage.setItem('huayu_site_logo', settings.logo_url);
                }
                if (settings.tagline) {
                    applySiteTagline(settings.tagline);
                    localStorage.setItem('huayu_site_tagline', settings.tagline);
                }
                if (settings.background_url) {
                    applySiteBackground(settings.background_url);
                    localStorage.setItem('huayu_site_bg', settings.background_url);
                }
            }
        }).catch(() => {
            // Table might not exist yet - that's OK, use localStorage
        });
    }
}

function applySiteLogo(logoUrl) {
    const siteLogo = document.getElementById('siteLogo');
    const appLogo = document.getElementById('appLogo');
    const fallbackLogo = document.getElementById('fallbackLogo');

    if (logoUrl) {
        if (siteLogo) { siteLogo.src = logoUrl; siteLogo.style.display = 'block'; }
        if (appLogo) { appLogo.src = logoUrl; appLogo.style.display = 'block'; }
        if (fallbackLogo) fallbackLogo.style.display = 'none';
    } else {
        if (siteLogo) siteLogo.style.display = 'none';
        if (appLogo) appLogo.style.display = 'none';
        if (fallbackLogo) fallbackLogo.style.display = 'flex';
    }
}

function applySiteTagline(tagline) {
    const siteTagline = document.getElementById('siteTagline');
    const appTagline = document.getElementById('appTagline');
    if (siteTagline) siteTagline.textContent = tagline;
    if (appTagline) appTagline.textContent = tagline;
}

function openSettingsModal() {
    if (!currentUser || currentUser.role !== 'founder') {
        showToast('Chi Admin moi co the thay doi cai dat website.', 'error');
        return;
    }

    const modal = document.getElementById('settingsModal');
    const savedLogo = localStorage.getItem('huayu_site_logo') || '';
    const savedTagline = localStorage.getItem('huayu_site_tagline') || 'Cung nhau lon khoen - Cung nhau toa sang';
    const savedBg = localStorage.getItem('huayu_site_bg') || '';

    const preview = document.getElementById('settingsLogoPreview');
    if (preview) preview.src = savedLogo || '';

    const bgPreview = document.getElementById('settingsBgPreview');
    if (bgPreview) bgPreview.src = savedBg || '';

    const taglineInput = document.getElementById('settingsTaglineInput');
    if (taglineInput) taglineInput.value = savedTagline;

    modal.style.display = 'flex';
}

function closeSettingsModal() {
    document.getElementById('settingsModal').style.display = 'none';
}

async function handleLogoUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
        showToast('Vui long chon file anh (JPG, PNG, GIF, SVG).', 'error');
        return;
    }

    if (file.size > 3 * 1024 * 1024) {
        showToast('Logo qua lon. Vui long chon anh duoi 3MB.', 'error');
        return;
    }

    showLoading(true);
    try {
        const fileExt = file.name.split('.').pop();
        const fileName = `logo/site_logo_${Date.now()}.${fileExt}`;

        const { error: uploadError } = await supabaseClient.storage
            .from('huayu-hub-assets')
            .upload(fileName, file, { upsert: true });

        if (uploadError) {
            if (uploadError.message?.includes('bucket') || uploadError.message?.includes('not found')) {
                showToast('Vui long tao bucket "huayu-hub-assets" trong Supabase Storage truoc.', 'error');
                return;
            }
            throw uploadError;
        }

        const { data: urlData } = supabaseClient.storage
            .from('huayu-hub-assets')
            .getPublicUrl(fileName);

        const publicUrl = urlData?.publicUrl;
        if (!publicUrl) throw new Error('Khong the lay URL logo.');

        // Save to localStorage
        localStorage.setItem('huayu_site_logo', publicUrl);

        // Try to save to Supabase
        try {
            await supabaseClient.from('site_settings').upsert({
                id: 1,
                logo_url: publicUrl,
                updated_at: new Date().toISOString()
            }, { onConflict: 'id' });
        } catch (e) {
            // Table might not exist - localStorage is the fallback
            console.warn('site_settings table not available, using localStorage only.');
        }

        applySiteLogo(publicUrl);

        // Update preview
        const preview = document.getElementById('settingsLogoPreview');
        if (preview) preview.src = publicUrl;

        showToast('Da cap nhat logo website!', 'success');
    } catch (err) {
        console.error('Logo upload error:', err);
        showToast('Loi tai logo: ' + err.message, 'error');
    } finally {
        showLoading(false);
        event.target.value = '';
    }
}

async function saveTagline() {
    const newTagline = document.getElementById('settingsTaglineInput').value.trim();
    if (!newTagline) {
        showToast('Vui long nhap khau hieu.', 'error');
        return;
    }

    // Save to localStorage
    localStorage.setItem('huayu_site_tagline', newTagline);

    // Try to save to Supabase
    try {
        await supabaseClient.from('site_settings').upsert({
            id: 1,
            tagline: newTagline,
            updated_at: new Date().toISOString()
        }, { onConflict: 'id' });
    } catch (e) {
        console.warn('site_settings table not available, using localStorage only.');
    }

    applySiteTagline(newTagline);
    showToast('Da luu khau hieu website!', 'success');
}

async function handleBgUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
        showToast('Vui long chon file anh (JPG, PNG, GIF).', 'error');
        return;
    }

    if (file.size > 5 * 1024 * 1024) {
        showToast('Anh nen qua lon. Vui long chon anh duoi 5MB.', 'error');
        return;
    }

    showLoading(true);
    try {
        const fileExt = file.name.split('.').pop();
        const fileName = `background/login_bg_${Date.now()}.${fileExt}`;

        const { error: uploadError } = await supabaseClient.storage
            .from('huayu-hub-assets')
            .upload(fileName, file, { upsert: true });

        if (uploadError) {
            if (uploadError.message?.includes('bucket') || uploadError.message?.includes('not found')) {
                showToast('Vui long tao bucket "huayu-hub-assets" trong Supabase Storage truoc.', 'error');
                return;
            }
            throw uploadError;
        }

        const { data: urlData } = supabaseClient.storage
            .from('huayu-hub-assets')
            .getPublicUrl(fileName);

        const publicUrl = urlData?.publicUrl;
        if (!publicUrl) throw new Error('Khong the lay URL anh nen.');

        // Save to localStorage
        localStorage.setItem('huayu_site_bg', publicUrl);

        // Try to save to Supabase
        try {
            await supabaseClient.from('site_settings').upsert({
                id: 1,
                background_url: publicUrl,
                updated_at: new Date().toISOString()
            }, { onConflict: 'id' });
        } catch (e) {
            console.warn('site_settings table not available, using localStorage only.');
        }

        applySiteBackground(publicUrl);

        // Update preview
        const preview = document.getElementById('settingsBgPreview');
        if (preview) preview.src = publicUrl;

        showToast('Da cap nhat anh nen trang dang nhap!', 'success');
    } catch (err) {
        console.error('Background upload error:', err);
        showToast('Loi tai anh nen: ' + err.message, 'error');
    } finally {
        showLoading(false);
        event.target.value = '';
    }
}

function applySiteBackground(bgUrl) {
    let bgImg = document.getElementById('authBgImage');
    if (!bgImg) {
        bgImg = document.createElement('img');
        bgImg.id = 'authBgImage';
        bgImg.alt = '';
        bgImg.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:-1;';
        document.getElementById('authScreen')?.prepend(bgImg);
    }
    if (bgImg) {
        if (bgUrl) {
            bgImg.src = bgUrl;
            bgImg.style.display = 'block';
        } else {
            bgImg.style.display = 'none';
        }
    }
}

// ============================================================
// ADMIN CREATE ACCOUNT - Auto-confirm via signUp
// ============================================================
async function handleCreateAccount(event) {
    event.preventDefault();

    const fullName = document.getElementById('newFullName').value.trim();
    const memberCode = document.getElementById('newMemberCode').value.trim().toUpperCase();
    const role = document.getElementById('newRole').value;
    const team = document.getElementById('newTeam').value || null;
    const password = document.getElementById('newPassword').value || 'HuayuHub123';

    if (!fullName || !memberCode || !role) {
        showToast('Vui long dien day du thong tin.', 'error');
        return;
    }

    // Generate email from member_code
    const email = memberCode.toLowerCase() + '@huayuhub.com';

    showLoading(true);
    try {
        // Create auth user via signUp
        const { data: signUpData, error: signUpError } = await supabaseClient.auth.signUp({
            email: email,
            password: password,
            options: {
                data: {
                    full_name: fullName,
                    member_code: memberCode,
                }
            }
        });

        if (signUpError) throw signUpError;

        const newUserId = signUpData.user?.id;
        if (!newUserId) throw new Error('Khong the tao tai khoan. Vui long thu lai.');

        // Wait for trigger to create profile
        await new Promise(resolve => setTimeout(resolve, 1500));

        // Update profile with role and team
        const { error: updateError } = await supabaseClient
            .from('profiles')
            .update({
                full_name: fullName,
                member_code: memberCode,
                role: role,
                team: team,
            })
            .eq('id', newUserId);

        if (updateError) {
            // Try insert if update fails
            const { error: insertError } = await supabaseClient
                .from('profiles')
                .insert({
                    id: newUserId,
                    email: email,
                    full_name: fullName,
                    member_code: memberCode,
                    role: role,
                    team: team,
                });
            if (insertError) {
                console.error('Profile insert error:', insertError);
                showToast('Tai khoan da tao nhung loi cap nhat profile.', 'error');
            }
        }

        showToast(`Da tao tai khoan cho ${fullName}! Mat khau: ${password}`, 'success');
        closeCreateAccountModal();
        await loadMembers();
        renderOrgTree();
    } catch (err) {
        console.error('Create account error:', err);
        showToast('Loi tao tai khoan: ' + err.message, 'error');
    } finally {
        showLoading(false);
    }
}

// Load site settings on page load
window.addEventListener('load', loadSiteSettings);
