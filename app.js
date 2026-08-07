/* ============================================================
   HUAYU HUB - APP.JS  (v3)
   Login: Họ tên + Mật khẩu | Roles: Admin / Member
   ============================================================ */

// ===== GLOBALS =====
let supabase = null;
let currentUser = null;
let currentPageState = {};
let selectedRole = 'member'; // tab dang nhap mac dinh
let calendarCurrentDate = new Date();
let allProfiles = [];
let allTasks = [];
let allPosts = [];
let allEvents = [];
let allActivities = [];
let siteSettings = {};
let editingTaskId = null;
let editingEventId = null;
let currentPostIdForComments = null;
let profileModalUserId = null;

// ===== INIT =====
document.addEventListener('DOMContentLoaded', async () => {
    // Check if Supabase library loaded
    if (!window.supabase) {
        console.warn('Supabase library chua tai xong. Cho 1s roi thu lai...');
        await new Promise(r => setTimeout(r, 1200));
    }
    
    // Check if CONFIG exists
    if (typeof CONFIG === 'undefined') {
        showSupabaseMissingError('File config.js chua duoc tai. Vui long dam bao config.js duoc load truoc app.js trong index.html.');
        return;
    }
    
    // Check if config is still placeholder
    const isPlaceholder = CONFIG.SUPABASE_URL.includes('xxxxxxxx') || CONFIG.SUPABASE_ANON_KEY.includes('...');
    if (isPlaceholder) {
        showSupabaseMissingError(
            'Chua cau hinh Supabase. Vui long mo file config.js va thay SUPABASE_URL va SUPABASE_ANON_KEY bang thong tin that tu Supabase Dashboard.'
        );
        return;
    }
    
    try {
        supabase = window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY);
        await loadSiteSettings();
        applySiteSettings();
    } catch (e) {
        console.error('Supabase init error:', e);
        showSupabaseMissingError('Khong the ket noi Supabase: ' + e.message);
        return;
    }
    
    // Auto-login if session exists
    const savedSession = sessionStorage.getItem('huayu_session');
    if (savedSession) {
        try {
            const session = JSON.parse(savedSession);
            currentUser = session.user;
            await initApp();
        } catch (e) {
            sessionStorage.removeItem('huayu_session');
        }
    }
});

// ===== CONFIG HELPERS =====
function getOrgList() {
    return CONFIG.ORGANIZATIONS || [
        { id: 'ban_hoat_dong', name: 'Ban Hoạt động', color: '#B91C1C' },
        { id: 'ban_truyen_thong', name: 'Ban Truyền thông', color: '#D97706' },
        { id: 'ban_doanh_nghiep', name: 'Ban Doanh nghiệp', color: '#059669' },
        { id: 'ban_ky_thuat', name: 'Ban Kỹ thuật', color: '#7C3AED' }
    ];
}

function getRoleList() {
    return CONFIG.ROLES || [
        { id: 'thanh_vien', name: 'Thành viên' },
        { id: 'truong_ban', name: 'Trưởng ban' },
        { id: 'pho_ban', name: 'Phó ban' },
        { id: 'thanh_vien_ban_dieu_hanh', name: 'Thành viên BĐH' }
    ];
}

function getOrgName(orgId) {
    const org = getOrgList().find(o => o.id === orgId);
    return org ? org.name : orgId;
}

function getOrgColor(orgId) {
    const org = getOrgList().find(o => o.id === orgId);
    return org ? org.color : '#B91C1C';
}

function getRoleName(roleId) {
    const role = getRoleList().find(r => r.id === roleId);
    return role ? role.name : roleId;
}

function getStatusLabel(status) {
    const map = { todo: 'Cần làm', in_progress: 'Đang làm', review: 'Chờ duyệt', done: 'Hoàn thành' };
    return map[status] || status;
}

function getPriorityLabel(priority) {
    const map = { low: 'Thấp', medium: 'Trung bình', high: 'Cao', urgent: 'Khẩn cấp' };
    return map[priority] || priority;
}

function getPriorityColor(priority) {
    const map = { low: '#059669', medium: '#D97706', high: '#DC2626', urgent: '#7F1D1D' };
    return map[priority] || '#D97706';
}

function getActivityStatusLabel(status) {
    const map = { pending: 'Chờ duyệt', approved: 'Đã duyệt', rejected: 'Từ chối' };
    return map[status] || status;
}

function getActivityStatusColor(status) {
    const map = { pending: '#D97706', approved: '#059669', rejected: '#B91C1C' };
    return map[status] || '#D97706';
}

// ===== AUTH =====
function showSupabaseMissingError(msg) {
    const errorDiv = document.getElementById('loginError');
    if (errorDiv) {
        errorDiv.textContent = msg;
        errorDiv.style.display = 'block';
    }
    console.error(msg);
}

// ===== DEMO MODE (chay thu khong can Supabase) =====
async function enterDemoMode() {
    // Mock data
    allProfiles = [
        { id: 'demo-admin', full_name: 'Nguyen Van Admin', employee_id: 'ADMIN001', email: 'admin@huayu.vn', phone: '0901234567', organization: 'ban_hoat_dong', role: 'truong_ban', is_admin: true, bio: 'Quan tri vien he thong HUAYU HUB', avatar_url: '', cover_url: '', birth_date: '1990-01-01', created_at: new Date().toISOString() },
        { id: 'demo-member', full_name: 'Tran Thi Member', employee_id: 'MEM001', email: 'member@huayu.vn', phone: '0912345678', organization: 'ban_truyen_thong', role: 'thanh_vien', is_admin: false, bio: 'Thanh vien moi cua team Truyen thong', avatar_url: '', cover_url: '', birth_date: '1995-05-05', created_at: new Date().toISOString() },
        { id: 'demo-2', full_name: 'Le Van C', employee_id: 'MEM002', email: '', phone: '', organization: 'ban_ky_thuat', role: 'thanh_vien', is_admin: false, bio: '', avatar_url: '', cover_url: '', birth_date: '', created_at: new Date().toISOString() },
        { id: 'demo-3', full_name: 'Pham Thi D', employee_id: 'MEM003', email: '', phone: '', organization: 'ban_doanh_nghiep', role: 'pho_ban', is_admin: false, bio: '', avatar_url: '', cover_url: '', birth_date: '', created_at: new Date().toISOString() },
    ];
    allTasks = [
        { id: 'demo-task-1', title: 'Lap ke hoach tuan', description: 'Lap ke hoach hoat dong cho tuan toi', assignee_id: 'demo-member', priority: 'high', status: 'todo', deadline: '2026-08-15', created_at: new Date().toISOString() },
        { id: 'demo-task-2', title: 'Viet bai PR', description: 'Viet bai pr cho su kien sap toi', assignee_id: 'demo-admin', priority: 'medium', status: 'in_progress', deadline: '2026-08-10', created_at: new Date().toISOString() },
        { id: 'demo-task-3', title: 'Hop BDH', description: 'Hop ban dieu hanh dinh ky', assignee_id: 'demo-admin', priority: 'urgent', status: 'review', deadline: '2026-08-08', created_at: new Date().toISOString() },
    ];
    allPosts = [
        { id: 'demo-post-1', user_id: 'demo-admin', content: 'Chao moi nguoi! HUAYU HUB da chinh thuc khoi dong. Hay cung nhau xay dung cong dong tot dep!', category: 'announcement', created_at: new Date(Date.now() - 86400000).toISOString() },
        { id: 'demo-post-2', user_id: 'demo-member', content: 'Toi rat vui duoc tham gia team. Mong moi nguoi chi bao nhieu!', category: 'general', created_at: new Date(Date.now() - 3600000).toISOString() },
    ];
    allEvents = [
        { id: 'demo-event-1', title: 'Hop tong ket thang 8', description: 'Hop tong ket hoat dong thang 8', start_date: '2026-08-30', end_date: '2026-08-30', location: 'Phong hop chinh', org_id: 'ban_hoat_dong', remind_days: 3, created_by: 'demo-admin', created_at: new Date().toISOString() },
        { id: 'demo-event-2', title: 'Team building', description: 'Hoat dong team building hang nam', start_date: '2026-09-15', end_date: '2026-09-17', location: 'Resort Da Lat', org_id: 'ban_truyen_thong', remind_days: 7, created_by: 'demo-admin', created_at: new Date().toISOString() },
    ];
    allActivities = [
        { id: 'demo-act-1', title: 'Tham gia cuoc thi Hackathon', description: 'Dang ky doi thi cuoc thi Hackathon', organization: 'ban_ky_thuat', activity_date: '2026-08-20', user_id: 'demo-member', status: 'pending', reviewed_by: null, reviewed_at: null, created_at: new Date().toISOString() },
    ];
    siteSettings = { site_name: 'HUAYU HUB (Demo)', slogan: 'He thong quan ly to chuc', logo_url: '', auth_bg_url: '' };
    
    currentUser = allProfiles[0]; // Login as admin
    sessionStorage.setItem('huayu_session', JSON.stringify({ user: currentUser }));
    applySiteSettings();
    document.getElementById('authScreen').style.display = 'none';
    document.getElementById('appScreen').style.display = 'flex';
    document.getElementById('adminNavSection').style.display = 'flex';
    document.getElementById('settingsBtn').style.display = 'flex';
    updateSidebarProfile();
    switchView('dashboard');
    showToast('Chao mung den chế độ Demo! (Khong luu du lieu)', 'success');
}

// ===== AUTH =====
function switchLoginTab(role) {
    selectedRole = role;
    document.querySelectorAll('.login-tab').forEach(tab => {
        tab.classList.toggle('active', tab.dataset.role === role);
    });
    const hint = document.getElementById('loginHint');
    if (role === 'admin') {
        hint.textContent = 'Đăng nhập quản trị viên — có quyền quản lý thành viên và hệ thống';
    } else {
        hint.textContent = 'Đăng nhập bằng tên và mật khẩu do quản trị viên cấp';
    }
}

async function handleLogin(event) {
    event.preventDefault();
    const name = document.getElementById('loginName').value.trim();
    const password = document.getElementById('loginPassword').value;
    const errorEl = document.getElementById('loginError');
    const btn = document.getElementById('loginBtn');

    errorEl.style.display = 'none';
    if (!name || !password) {
        errorEl.textContent = 'Vui lòng nhập đầy đủ họ tên và mật khẩu';
        errorEl.style.display = 'block';
        return false;
    }

    btn.disabled = true;
    btn.innerHTML = '<div class="spinner" style="width:18px;height:18px;border-width:2px;"></div> Đang đăng nhập...';

    try {
        // Step 1: Find profile by full_name
        const { data: profile, error: rpcError } = await supabase
            .rpc('get_profile_by_name', { p_full_name: name });

        if (rpcError) throw rpcError;
        if (!profile || (Array.isArray(profile) && profile.length === 0)) {
            throw new Error('Không tìm thấy tài khoản với tên này');
        }

        const userProfile = Array.isArray(profile) ? profile[0] : profile;

        // Step 2: Check password against employee_id
        if (userProfile.employee_id !== password) {
            throw new Error('Mật khẩu không đúng. Mật khẩu là mã nhân viên của bạn');
        }

        // Step 3: Check role match with selected tab
        if (selectedRole === 'admin' && !userProfile.is_admin) {
            throw new Error('Tài khoản này không có quyền quản trị. Vui lòng đăng nhập bằng tab Thành viên');
        }

        // Step 4: Login success
        currentUser = userProfile;
        sessionStorage.setItem('huayu_session', JSON.stringify({ user: userProfile }));
        await initApp();
        showToast('Đăng nhập thành công!', 'success');

    } catch (err) {
        errorEl.textContent = err.message || 'Đăng nhập thất bại';
        errorEl.style.display = 'block';
    } finally {
        btn.disabled = false;
        btn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><polyline points="10 17 15 12 10 7"/><line x1="15" y1="12" x2="3" y2="12"/></svg> Đăng nhập';
    }
    return false;
}

function handleLogout() {
    sessionStorage.removeItem('huayu_session');
    currentUser = null;
    document.getElementById('appScreen').style.display = 'none';
    document.getElementById('authScreen').style.display = 'flex';
    // Reset form
    document.getElementById('loginName').value = '';
    document.getElementById('loginPassword').value = '';
    switchLoginTab('member');
}

// ===== APP INIT =====
async function initApp() {
    document.getElementById('authScreen').style.display = 'none';
    document.getElementById('appScreen').style.display = 'flex';

    // Show admin features if admin
    const isAdmin = currentUser.is_admin === true || currentUser.is_admin === 't' || currentUser.is_admin === 1 || currentUser.is_admin === 'true';
    currentUser.is_admin = !!isAdmin;

    document.getElementById('adminNavSection').style.display = currentUser.is_admin ? 'flex' : 'none';
    document.getElementById('settingsBtn').style.display = currentUser.is_admin ? 'flex' : 'none';

    // Update sidebar profile
    updateSidebarProfile();

    // Apply site settings to app
    applySiteSettings();

    // Load all data
    await loadAllData();

    // Default view
    switchView('dashboard');

    // Setup real-time subscriptions
    setupRealtimeSubscriptions();
}

function updateSidebarProfile() {
    document.getElementById('navProfileName').textContent = currentUser.full_name || 'Người dùng';
    document.getElementById('navProfileRole').textContent = currentUser.is_admin ? 'Quản trị viên' : getRoleName(currentUser.role);
    const avatar = document.getElementById('navAvatar');
    if (currentUser.avatar_url) {
        avatar.src = currentUser.avatar_url;
    }
}

// ===== SITE SETTINGS =====
async function loadSiteSettings() {
    try {
        const { data, error } = await supabase
            .from('site_settings')
            .select('*')
            .eq('id', 1)
            .single();
        if (error) throw error;
        siteSettings = data || {};
    } catch (e) {
        console.warn('Could not load site settings:', e);
        siteSettings = {};
    }
}

function applySiteSettings() {
    const siteName = siteSettings.site_name || 'HUAYU HUB';
    const slogan = siteSettings.slogan || 'He thong quan ly to chuc';
    const logoUrl = siteSettings.logo_url || '';
    const authBgUrl = siteSettings.auth_bg_url || '';

    // Auth screen
    document.getElementById('authSiteName').textContent = siteName;
    document.getElementById('authSiteSlogan').textContent = slogan;
    document.title = siteName;

    // Sidebar
    document.getElementById('sidebarBrandName').textContent = siteName;
    document.getElementById('sidebarBrandTag').textContent = slogan;

    // Logos
    const authLogo = document.getElementById('authLogoImg');
    const sidebarLogo = document.getElementById('sidebarLogo');
    if (logoUrl) {
        authLogo.src = logoUrl;
        authLogo.style.display = '';
        sidebarLogo.src = logoUrl;
        sidebarLogo.style.display = '';
    } else {
        authLogo.style.display = 'none';
        sidebarLogo.style.display = 'none';
    }

    // Auth background
    const authBg = document.getElementById('authBgImage');
    if (authBgUrl && authBg) {
        authBg.src = authBgUrl;
        authBg.style.display = '';
    } else if (authBg) {
        authBg.style.display = 'none';
    }
}

// ===== DATA LOADING =====
async function loadAllData() {
    showLoading(true);
    try {
        const [profiles, tasks, posts, events, activities] = await Promise.all([
            supabase.from('profiles').select('*').order('full_name'),
            supabase.from('tasks').select('*').order('created_at', { ascending: false }),
            supabase.from('posts').select('*').order('created_at', { ascending: false }),
            supabase.from('calendar_events').select('*').order('start_date'),
            supabase.from('extracurricular_activities').select('*').order('created_at', { ascending: false })
        ]);

        if (profiles.error) throw profiles.error;
        if (tasks.error) throw tasks.error;
        if (posts.error) throw posts.error;
            if (events.error) throw events.error;
        if (activities.error) throw activities.error;

        allProfiles = profiles.data || [];
        allTasks = tasks.data || [];
        allPosts = posts.data || [];
        allEvents = events.data || [];
        allActivities = activities.data || [];

    } catch (e) {
        console.error('Data load error:', e);
        showToast('Lỗi tải dữ liệu: ' + e.message, 'error');
    } finally {
        showLoading(false);
    }
}

// ===== REALTIME =====
function setupRealtimeSubscriptions() {
    // Posts
    supabase.channel('posts-channel')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'posts' }, payload => {
            loadAllData().then(() => renderCurrentView());
        }).subscribe();

    // Tasks
    supabase.channel('tasks-channel')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'tasks' }, payload => {
            loadAllData().then(() => renderCurrentView());
        }).subscribe();

    // Calendar events
    supabase.channel('events-channel')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'calendar_events' }, payload => {
            loadAllData().then(() => renderCurrentView());
        }).subscribe();

    // Activities
    supabase.channel('activities-channel')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'extracurricular_activities' }, payload => {
            loadAllData().then(() => renderCurrentView());
        }).subscribe();

    // Profiles
    supabase.channel('profiles-channel')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, payload => {
            loadAllData().then(() => {
                renderCurrentView();
                updateSidebarProfile();
            });
        }).subscribe();
}

// ===== VIEW SWITCHING =====
function switchView(viewName) {
    document.querySelectorAll('.nav-item').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.view === viewName);
    });
    const titles = {
        dashboard: 'Tổng quan',
        org: 'Sơ đồ tổ chức',
        board: 'Bảng tin & Nhiệm vụ',
        calendar: 'Lịch',
        activities: 'Hoạt động',
        admin: 'Quản lý thành viên'
    };
    document.getElementById('topbarTitle').textContent = titles[viewName] || viewName;
    currentPageState.view = viewName;
    renderView(viewName);
    // Close mobile sidebar
    document.getElementById('sidebar').classList.remove('open');
}

function renderCurrentView() {
    if (currentPageState.view) {
        renderView(currentPageState.view);
    }
}

function renderView(viewName) {
    const container = document.getElementById('viewContainer');
    switch (viewName) {
        case 'dashboard': renderDashboard(container); break;
        case 'org': renderOrgChart(container); break;
        case 'board': renderBoard(container); break;
        case 'calendar': renderCalendar(container); break;
        case 'activities': renderActivities(container); break;
        case 'admin': renderAdminPanel(container); break;
    }
}

// ===== DASHBOARD =====
function renderDashboard(container) {
    const myTasks = allTasks.filter(t => t.assignee_id === currentUser.id);
    const pendingTasks = myTasks.filter(t => t.status !== 'done');
    const upcomingEvents = allEvents.filter(e => new Date(e.start_date) >= new Date());
    const pendingActivities = allActivities.filter(a => a.status === 'pending');

    container.innerHTML = `
        <div class="dashboard-header">
            <h2>Xin chào, ${escapeHtml(currentUser.full_name || '')}! <span class="wave">👋</span></h2>
            <p class="dash-sub">Đây là tổng quan hoạt động của bạn hôm nay</p>
        </div>
        <div class="stats-row">
            <div class="stat-card">
                <div class="stat-icon" style="background:var(--hu-red-bg);color:var(--hu-red);">
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 11H5a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2h-4"/><rect x="9" y="2" width="6" height="7" rx="2"/></svg>
                </div>
                <div class="stat-info">
                    <div class="stat-label">Nhiệm vụ của tôi</div>
                    <div class="stat-value">${myTasks.length}</div>
                </div>
            </div>
            <div class="stat-card">
                <div class="stat-icon" style="background:#FEF3C7;color:#D97706;">
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                </div>
                <div class="stat-info">
                    <div class="stat-label">Chờ xử lý</div>
                    <div class="stat-value">${pendingTasks.length}</div>
                </div>
            </div>
            <div class="stat-card">
                <div class="stat-icon" style="background:#D1FAE5;color:#059669;">
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                </div>
                <div class="stat-info">
                    <div class="stat-label">Sự kiện sắp tới</div>
                    <div class="stat-value">${upcomingEvents.length}</div>
                </div>
            </div>
            <div class="stat-card">
                <div class="stat-icon" style="background:var(--hu-red-bg2);color:var(--hu-red-dark);">
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/></svg>
                </div>
                <div class="stat-info">
                    <div class="stat-label">Thành viên</div>
                    <div class="stat-value">${allProfiles.length}</div>
                </div>
            </div>
        </div>
        <div class="dashboard-grid">
            <div class="dash-section">
                <div class="dash-section-title">
                    Nhiệm vụ của tôi
                    <button class="link-sm" onclick="switchView('board')">Xem tất cả →</button>
                </div>
                <div class="dash-list">
                    ${pendingTasks.length === 0 ? '<p style="color:var(--text-muted);font-size:14px;padding:10px 0;">Không có nhiệm vụ chờ xử lý</p>' :
                    pendingTasks.slice(0, 5).map(t => `
                        <div class="dash-item" onclick="openTaskModal('${t.id}')">
                            <div class="dash-item-info">
                                <div class="dash-item-title">${escapeHtml(t.title)}</div>
                                <div class="dash-item-meta">Hạn: ${t.deadline ? formatDate(t.deadline) : 'Không có'}</div>
                            </div>
                            <span class="dash-item-badge" style="background:${getPriorityColor(t.priority)}20;color:${getPriorityColor(t.priority)};">${getPriorityLabel(t.priority)}</span>
                        </div>
                    `).join('')}
                </div>
            </div>
            <div class="dash-section">
                <div class="dash-section-title">
                    Sự kiện sắp tới
                    <button class="link-sm" onclick="switchView('calendar')">Xem tất cả →</button>
                </div>
                <div class="dash-list">
                    ${upcomingEvents.length === 0 ? '<p style="color:var(--text-muted);font-size:14px;padding:10px 0;">Không có sự kiện sắp tới</p>' :
                    upcomingEvents.slice(0, 5).map(e => `
                        <div class="dash-item" onclick="openEventModal('${e.id}')">
                            <div class="event-date" style="width:36px;height:36px;">
                                <div class="event-date-day" style="font-size:14px;">${new Date(e.start_date).getDate()}</div>
                                <div class="event-date-month" style="font-size:9px;">${getMonthShort(new Date(e.start_date).getMonth())}</div>
                            </div>
                            <div class="dash-item-info">
                                <div class="dash-item-title">${escapeHtml(e.title)}</div>
                                <div class="dash-item-meta">${e.location ? escapeHtml(e.location) + ' • ' : ''}${formatDate(e.start_date)}</div>
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
        </div>
    `;
}

// ===== ORG CHART =====
function renderOrgChart(container) {
    const orgs = getOrgList();
    container.innerHTML = `
        <div class="org-header">
            <h2>Sơ đồ tổ chức</h2>
            <p>Danh sách thành viên theo ban/phòng</p>
        </div>
        <div class="org-tree">
            ${orgs.map(org => {
                const members = allProfiles.filter(p => p.organization === org.id);
                return `
                    <div class="org-section">
                        <div class="org-section-title">
                            <span class="org-section-dot" style="background:${org.color};"></span>
                            ${escapeHtml(org.name)} (${members.length})
                        </div>
                        <div class="org-members">
                            ${members.length === 0 ? '<p style="color:var(--text-muted);font-size:14px;">Chưa có thành viên</p>' :
                            members.map(m => `
                                <div class="org-member-card" onclick="openProfileModal('${m.id}')">
                                    <img class="org-member-avatar" src="${m.avatar_url || getDefaultAvatar(m.full_name)}" alt="" onerror="this.src='${getDefaultAvatar()}'">
                                    <div class="org-member-info">
                                        <div class="org-member-name">${escapeHtml(m.full_name || '')}</div>
                                        <div class="org-member-role">${getRoleName(m.role)}${m.is_admin ? ' • Quản trị viên' : ''}</div>
                                    </div>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                `;
            }).join('')}
        </div>
    `;
}

// ===== BOARD (Posts + Tasks) =====
function renderBoard(container) {
    container.innerHTML = `
        <div class="board-tabs">
            <button class="board-tab active" data-board-tab="feed" onclick="switchBoardTab('feed')">Bảng tin</button>
            <button class="board-tab" data-board-tab="kanban" onclick="switchBoardTab('kanban')">Nhiệm vụ</button>
        </div>
        <div id="boardContent"></div>
    `;
    renderBoardFeed();
}

function switchBoardTab(tab) {
    document.querySelectorAll('.board-tab').forEach(t => {
        t.classList.toggle('active', t.dataset.boardTab === tab);
    });
    if (tab === 'feed') renderBoardFeed();
    else renderKanban();
}

function renderBoardFeed() {
    const container = document.getElementById('boardContent');
    container.innerHTML = `
        <div class="post-composer">
            <div class="post-composer-header">
                <img class="post-composer-avatar" src="${currentUser.avatar_url || getDefaultAvatar(currentUser.full_name)}" alt="">
                <strong style="font-size:14px;">${escapeHtml(currentUser.full_name || '')}</strong>
            </div>
            <textarea id="postContent" placeholder="Chia sẻ điều gì đó với đội nhóm..."></textarea>
            <div class="post-composer-footer">
                <select id="postCategory">
                    <option value="general">Chung</option>
                    <option value="announcement">Thông báo</option>
                    <option value="question">Hỏi đáp</option>
                    <option value="share">Chia sẻ</option>
                </select>
                <button class="btn-primary btn-sm" onclick="createPost()">Đăng bài</button>
            </div>
        </div>
        <div class="posts-feed" id="postsFeed">
            ${renderPostsList()}
        </div>
    `;
}

function renderPostsList() {
    if (allPosts.length === 0) {
        return '<p style="text-align:center;color:var(--text-muted);padding:40px;">Chưa có bài đăng nào. Hãy là người đầu tiên đăng bài!</p>';
    }
    return allPosts.map(post => {
        const author = allProfiles.find(p => p.id === post.user_id);
        const commentCount = 0; // Would need post_comments table query
        return `
            <div class="post-card">
                <div class="post-header">
                    <img class="post-avatar" src="${author?.avatar_url || getDefaultAvatar(author?.full_name)}" alt="" onclick="openProfileModal('${post.user_id}')" onerror="this.src='${getDefaultAvatar()}'">
                    <div style="flex:1;">
                        <div class="post-author" onclick="openProfileModal('${post.user_id}')">${escapeHtml(author?.full_name || 'Không xác định')}</div>
                        <div class="post-time">${formatRelativeTime(post.created_at)}</div>
                    </div>
                    <span class="post-category" style="background:${getPostCategoryColor(post.category)}20;color:${getPostCategoryColor(post.category)};">${getPostCategoryLabel(post.category)}</span>
                </div>
                <div class="post-content">${escapeHtml(post.content)}</div>
                <div class="post-actions">
                    <button class="post-action" onclick="openCommentsModal('${post.id}')">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                        Bình luận
                    </button>
                </div>
            </div>
        `;
    }).join('');
}

function getPostCategoryColor(cat) {
    const map = { general: '#A8A29E', announcement: '#B91C1C', question: '#D97706', share: '#059669' };
    return map[cat] || '#A8A29E';
}

function getPostCategoryLabel(cat) {
    const map = { general: 'Chung', announcement: 'Thông báo', question: 'Hỏi đáp', share: 'Chia sẻ' };
    return map[cat] || 'Chung';
}

async function createPost() {
    const content = document.getElementById('postContent').value.trim();
    const category = document.getElementById('postCategory').value;
    if (!content) { showToast('Vui lòng nhập nội dung', 'error'); return; }

    try {
        showLoading(true);
        const { error } = await supabase.from('posts').insert({
            user_id: currentUser.id,
            content: content,
            category: category
        });
        if (error) throw error;
        document.getElementById('postContent').value = '';
        showToast('Đăng bài thành công!', 'success');
    } catch (e) {
        showToast('Lỗi: ' + e.message, 'error');
    } finally {
        showLoading(false);
    }
}

// ===== KANBAN =====
function renderKanban() {
    const container = document.getElementById('boardContent');
    const statuses = [
        { id: 'todo', name: 'Cần làm', color: '#A8A29E' },
        { id: 'in_progress', name: 'Đang làm', color: '#D97706' },
        { id: 'review', name: 'Chờ duyệt', color: '#7C3AED' },
        { id: 'done', name: 'Hoàn thành', color: '#059669' }
    ];

    container.innerHTML = `
        <div class="kanban-actions">
            <button class="btn-primary btn-sm" onclick="openTaskModal()">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                Tạo nhiệm vụ
            </button>
        </div>
        <div class="kanban-board">
            ${statuses.map(s => {
                const tasks = allTasks.filter(t => t.status === s.id);
                return `
                    <div class="kanban-column">
                        <div class="kanban-column-header">
                            <div class="kanban-column-title">
                                <span class="kanban-column-dot" style="background:${s.color};"></span>
                                ${s.name}
                            </div>
                            <span class="kanban-column-count">${tasks.length}</span>
                        </div>
                        <div class="kanban-column-body" data-status="${s.id}" ondragover="onDragOver(event)" ondrop="onDrop(event, '${s.id}')" ondragleave="onDragLeave(event)">
                            ${tasks.map(t => renderTaskCard(t)).join('')}
                        </div>
                    </div>
                `;
            }).join('')}
        </div>
    `;
}

function renderTaskCard(t) {
    const assignee = allProfiles.find(p => p.id === t.assignee_id);
    const isOverdue = t.deadline && new Date(t.deadline) < new Date() && t.status !== 'done';
    const isSoon = t.deadline && !isOverdue && (new Date(t.deadline) - new Date()) / (1000 * 60 * 60 * 24) <= 3 && t.status !== 'done';
    return `
        <div class="task-card" draggable="true" ondragstart="onDragStart(event, '${t.id}')" ondragend="onDragEnd(event)" onclick="openTaskModal('${t.id}')">
            <span class="task-card-priority" style="background:${getPriorityColor(t.priority)}20;color:${getPriorityColor(t.priority)};">${getPriorityLabel(t.priority)}</span>
            <div class="task-card-title">${escapeHtml(t.title)}</div>
            ${t.description ? `<div class="task-card-desc">${escapeHtml(t.description)}</div>` : ''}
            <div class="task-card-footer">
                <span class="task-card-deadline ${isOverdue ? 'overdue' : ''} ${isSoon ? 'soon' : ''}">
                    ${t.deadline ? formatDate(t.deadline) : ''}
                </span>
                ${assignee ? `<img class="task-card-assignee" src="${assignee.avatar_url || getDefaultAvatar(assignee.full_name)}" alt="" title="${escapeHtml(assignee.full_name)}" onerror="this.src='${getDefaultAvatar()}'">` :
                `<div class="task-card-assignee unassigned">?</div>`}
            </div>
        </div>
    `;
}

function onDragStart(event, taskId) {
    event.dataTransfer.setData('text/plain', taskId);
    event.target.classList.add('dragging');
}

function onDragEnd(event) {
    event.target.classList.remove('dragging');
}

function onDragOver(event) {
    event.preventDefault();
    event.currentTarget.classList.add('drag-over');
}

function onDragLeave(event) {
    event.currentTarget.classList.remove('drag-over');
}

async function onDrop(event, newStatus) {
    event.preventDefault();
    event.currentTarget.classList.remove('drag-over');
    const taskId = event.dataTransfer.getData('text/plain');
    if (!taskId) return;
    try {
        const { error } = await supabase.from('tasks').update({ status: newStatus }).eq('id', taskId);
        if (error) throw error;
        showToast('Đã chuyển trạng thái', 'success');
    } catch (e) {
        showToast('Lỗi: ' + e.message, 'error');
    }
}

// ===== TASK MODAL =====
function openTaskModal(taskId) {
    editingTaskId = taskId || null;
    const modal = document.getElementById('taskModal');
    const titleEl = document.getElementById('taskModalTitle');

    // Populate assignee dropdown
    const assigneeSelect = document.getElementById('taskAssignee');
    assigneeSelect.innerHTML = '<option value="">— Chọn người —</option>' +
        allProfiles.map(p => `<option value="${p.id}">${escapeHtml(p.full_name)}</option>`).join('');

    if (taskId) {
        const task = allTasks.find(t => t.id === taskId);
        if (!task) return;
        titleEl.textContent = 'Sửa nhiệm vụ';
        document.getElementById('taskTitle').value = task.title || '';
        document.getElementById('taskDesc').value = task.description || '';
        document.getElementById('taskAssignee').value = task.assignee_id || '';
        document.getElementById('taskPriority').value = task.priority || 'medium';
        document.getElementById('taskDeadline').value = task.deadline || '';
        document.getElementById('taskStatus').value = task.status || 'todo';
    } else {
        titleEl.textContent = 'Tạo nhiệm vụ';
        document.getElementById('taskTitle').value = '';
        document.getElementById('taskDesc').value = '';
        document.getElementById('taskAssignee').value = currentUser.id;
        document.getElementById('taskPriority').value = 'medium';
        document.getElementById('taskDeadline').value = '';
        document.getElementById('taskStatus').value = 'todo';
    }
    modal.style.display = 'flex';
}

async function saveTask() {
    const title = document.getElementById('taskTitle').value.trim();
    if (!title) { showToast('Vui lòng nhập tiêu đề', 'error'); return; }

    const payload = {
        title,
        description: document.getElementById('taskDesc').value.trim(),
        assignee_id: document.getElementById('taskAssignee').value || null,
        priority: document.getElementById('taskPriority').value,
        deadline: document.getElementById('taskDeadline').value || null,
        status: document.getElementById('taskStatus').value
    };

    try {
        showLoading(true);
        if (editingTaskId) {
            const { error } = await supabase.from('tasks').update(payload).eq('id', editingTaskId);
            if (error) throw error;
            showToast('Đã cập nhật nhiệm vụ', 'success');
        } else {
            const { error } = await supabase.from('tasks').insert(payload);
            if (error) throw error;
            showToast('Đã tạo nhiệm vụ', 'success');
        }
        closeModal('taskModal');
    } catch (e) {
        showToast('Lỗi: ' + e.message, 'error');
    } finally {
        showLoading(false);
    }
}

// ===== CALENDAR =====
function renderCalendar(container) {
    const year = calendarCurrentDate.getFullYear();
    const month = calendarCurrentDate.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const today = new Date();
    const monthNames = ['Tháng 1', 'Tháng 2', 'Tháng 3', 'Tháng 4', 'Tháng 5', 'Tháng 6', 'Tháng 7', 'Tháng 8', 'Tháng 9', 'Tháng 10', 'Tháng 11', 'Tháng 12'];

    let daysHtml = '';
    // Empty cells before first day
    for (let i = 0; i < firstDay; i++) {
        daysHtml += '<div></div>';
    }
    for (let d = 1; d <= daysInMonth; d++) {
        const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        const dayEvents = allEvents.filter(e => {
            const eStart = e.start_date ? e.start_date.substring(0, 10) : '';
            const eEnd = e.end_date ? e.end_date.substring(0, 10) : eStart;
            return dateStr >= eStart && dateStr <= eEnd;
        });
        const isToday = d === today.getDate() && month === today.getMonth() && year === today.getFullYear();
        daysHtml += `
            <div class="calendar-day ${isToday ? 'today' : ''}" onclick="openEventModal(null, '${dateStr}')">
                <div class="calendar-day-number">${d}</div>
                ${dayEvents.slice(0, 2).map(e => `
                    <div class="calendar-event-label" style="background:${getOrgColor(e.org_id || 'general')}20;color:${getOrgColor(e.org_id || 'general')};" onclick="event.stopPropagation();openEventModal('${e.id}')">
                        ${escapeHtml(e.title)}
                    </div>
                `).join('')}
                ${dayEvents.length > 2 ? `<div style="font-size:10px;color:var(--text-muted);">+${dayEvents.length - 2} nữa</div>` : ''}
            </div>
        `;
    }

    container.innerHTML = `
        <div class="calendar-header">
            <h2>Lịch</h2>
            <button class="btn-primary btn-sm" onclick="openEventModal()">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                Tạo sự kiện
            </button>
        </div>
        <div class="calendar-wrapper">
            <div class="calendar-nav">
                <button onclick="changeMonth(-1)">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 18 9 12 15 6"/></svg>
                </button>
                <div class="calendar-month-title">${monthNames[month]} ${year}</div>
                <button onclick="changeMonth(1)">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg>
                </button>
            </div>
            <div class="calendar-grid">
                ${['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'].map(d => `<div class="calendar-day-header">${d}</div>`).join('')}
                ${daysHtml}
            </div>
        </div>
        <div class="events-list">
            <h3 style="font-size:16px;font-weight:700;margin-bottom:12px;">Sự kiện sắp tới</h3>
            ${allEvents.filter(e => new Date(e.start_date) >= new Date()).slice(0, 10).map(e => `
                <div class="event-item" onclick="openEventModal('${e.id}')">
                    <div class="event-date">
                        <div class="event-date-day">${new Date(e.start_date).getDate()}</div>
                        <div class="event-date-month">${getMonthShort(new Date(e.start_date).getMonth())}</div>
                    </div>
                    <div class="event-info">
                        <div class="event-title">${escapeHtml(e.title)}</div>
                        <div class="event-meta">${e.location ? escapeHtml(e.location) + ' • ' : ''}${formatDate(e.start_date)}${e.end_date ? ' → ' + formatDate(e.end_date) : ''}</div>
                        ${e.remind_days && e.remind_days > 0 ? `<div class="event-remind">Nhắc trước ${e.remind_days} ngày</div>` : ''}
                    </div>
                </div>
            `).join('') || '<p style="color:var(--text-muted);">Không có sự kiện sắp tới</p>'}
        </div>
    `;
}

function changeMonth(delta) {
    calendarCurrentDate.setMonth(calendarCurrentDate.getMonth() + delta);
    renderCalendar(document.getElementById('viewContainer'));
}

function openEventModal(eventId, presetDate) {
    editingEventId = eventId || null;
    const modal = document.getElementById('eventModal');
    const titleEl = document.getElementById('eventModalTitle');

    if (eventId) {
        const event = allEvents.find(e => e.id === eventId);
        if (!event) return;
        titleEl.textContent = 'Sửa sự kiện';
        document.getElementById('eventTitle').value = event.title || '';
        document.getElementById('eventStart').value = event.start_date ? event.start_date.substring(0, 10) : '';
        document.getElementById('eventEnd').value = event.end_date ? event.end_date.substring(0, 10) : '';
        document.getElementById('eventLocation').value = event.location || '';
        document.getElementById('eventDesc').value = event.description || '';
        document.getElementById('eventRemindDays').value = event.remind_days || 0;
    } else {
        titleEl.textContent = 'Tạo sự kiện';
        document.getElementById('eventTitle').value = '';
        document.getElementById('eventStart').value = presetDate || '';
        document.getElementById('eventEnd').value = '';
        document.getElementById('eventLocation').value = '';
        document.getElementById('eventDesc').value = '';
        document.getElementById('eventRemindDays').value = 3;
    }
    modal.style.display = 'flex';
}

async function saveEvent() {
    const title = document.getElementById('eventTitle').value.trim();
    const startDate = document.getElementById('eventStart').value;
    if (!title || !startDate) { showToast('Vui lòng nhập tên và ngày bắt đầu', 'error'); return; }

    const payload = {
        title,
        start_date: startDate,
        end_date: document.getElementById('eventEnd').value || null,
        location: document.getElementById('eventLocation').value.trim(),
        description: document.getElementById('eventDesc').value.trim(),
        remind_days: parseInt(document.getElementById('eventRemindDays').value) || 0
    };

    try {
        showLoading(true);
        if (editingEventId) {
            const { error } = await supabase.from('calendar_events').update(payload).eq('id', editingEventId);
            if (error) throw error;
            showToast('Đã cập nhật sự kiện', 'success');
        } else {
            const { error } = await supabase.from('calendar_events').insert(payload);
            if (error) throw error;
            showToast('Đã tạo sự kiện', 'success');
        }
        closeModal('eventModal');
    } catch (e) {
        showToast('Lỗi: ' + e.message, 'error');
    } finally {
        showLoading(false);
    }
}

// ===== ACTIVITIES =====
function renderActivities(container) {
    const filter = currentPageState.activityFilter || 'all';
    let filtered = allActivities;
    if (filter !== 'all') filtered = allActivities.filter(a => a.status === filter);

    const isAdmin = currentUser.is_admin;
    container.innerHTML = `
        <div class="activities-header">
            <h2>Hoạt động</h2>
            <button class="btn-primary btn-sm" onclick="openActivityModal()">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                Gửi hoạt động
            </button>
        </div>
        <div class="activities-filters">
            <button class="filter-btn ${filter === 'all' ? 'active' : ''}" onclick="setActivityFilter('all')">Tất cả</button>
            <button class="filter-btn ${filter === 'pending' ? 'active' : ''}" onclick="setActivityFilter('pending')">Chờ duyệt</button>
            <button class="filter-btn ${filter === 'approved' ? 'active' : ''}" onclick="setActivityFilter('approved')">Đã duyệt</button>
            <button class="filter-btn ${filter === 'rejected' ? 'active' : ''}" onclick="setActivityFilter('rejected')">Từ chối</button>
        </div>
        <div class="activities-list">
            ${filtered.length === 0 ? '<p style="text-align:center;color:var(--text-muted);padding:40px;">Chưa có hoạt động nào</p>' :
            filtered.map(a => {
                const orgName = getOrgName(a.organization || a.org_id);
                const orgColor = getOrgColor(a.organization || a.org_id);
                const submitter = allProfiles.find(p => p.id === a.user_id);
                const reviewer = a.reviewed_by ? allProfiles.find(p => p.id === a.reviewed_by) : null;
                return `
                    <div class="activity-card">
                        <div class="activity-header">
                            <div>
                                <div class="activity-title">${escapeHtml(a.title)}</div>
                                <div class="activity-org">${escapeHtml(orgName)}</div>
                            </div>
                            <span class="activity-status" style="background:${getActivityStatusColor(a.status)}20;color:${getActivityStatusColor(a.status)};">${getActivityStatusLabel(a.status)}</span>
                        </div>
                        ${a.description ? `<div class="activity-body">${escapeHtml(a.description)}</div>` : ''}
                        <div class="activity-meta">
                            <span>📅 ${formatDate(a.activity_date)}</span>
                            ${submitter ? `<span>👤 ${escapeHtml(submitter.full_name)}</span>` : ''}
                        </div>
                        ${reviewer ? `<div class="activity-reviewer">Duyệt bởi: ${escapeHtml(reviewer.full_name)}</div>` : ''}
                        ${isAdmin && a.status === 'pending' ? `
                            <div class="activity-actions">
                                <button class="btn-approve" onclick="reviewActivity('${a.id}', 'approved')">Duyệt</button>
                                <button class="btn-reject" onclick="reviewActivity('${a.id}', 'rejected')">Từ chối</button>
                            </div>
                        ` : ''}
                    </div>
                `;
            }).join('')}
        </div>
    `;
}

function setActivityFilter(filter) {
    currentPageState.activityFilter = filter;
    renderActivities(document.getElementById('viewContainer'));
}

function openActivityModal() {
    const modal = document.getElementById('activityModal');
    // Populate org dropdown
    const orgSelect = document.getElementById('activityOrg');
    orgSelect.innerHTML = getOrgList().map(o => `<option value="${o.id}">${escapeHtml(o.name)}</option>`).join('');
    document.getElementById('activityTitle').value = '';
    document.getElementById('activityDate').value = new Date().toISOString().substring(0, 10);
    document.getElementById('activityDesc').value = '';
    modal.style.display = 'flex';
}

async function saveActivity() {
    const title = document.getElementById('activityTitle').value.trim();
    const org = document.getElementById('activityOrg').value;
    const date = document.getElementById('activityDate').value;
    if (!title || !org || !date) { showToast('Vui lòng nhập đầy đủ thông tin', 'error'); return; }

    try {
        showLoading(true);
        const { error } = await supabase.from('extracurricular_activities').insert({
            title,
            organization: org,
            activity_date: date,
            description: document.getElementById('activityDesc').value.trim(),
            user_id: currentUser.id,
            status: 'pending'
        });
        if (error) throw error;
        showToast('Đã gửi hoạt động chờ duyệt', 'success');
        closeModal('activityModal');
    } catch (e) {
        showToast('Lỗi: ' + e.message, 'error');
    } finally {
        showLoading(false);
    }
}

async function reviewActivity(activityId, status) {
    try {
        showLoading(true);
        const { error } = await supabase.from('extracurricular_activities')
            .update({
                status,
                reviewed_by: currentUser.id,
                reviewed_at: new Date().toISOString()
            })
            .eq('id', activityId);
        if (error) throw error;
        showToast(`Đã ${status === 'approved' ? 'duyệt' : 'từ chối'} hoạt động`, 'success');
    } catch (e) {
        showToast('Lỗi: ' + e.message, 'error');
    } finally {
        showLoading(false);
    }
}

// ===== ADMIN PANEL =====
function renderAdminPanel(container) {
    if (!currentUser.is_admin) {
        container.innerHTML = '<p style="text-align:center;padding:40px;color:var(--text-muted);">Bạn không có quyền truy cập trang này</p>';
        return;
    }

    container.innerHTML = `
        <div class="admin-view-header">
            <h2>Quản lý thành viên</h2>
            <p>Tạo, xóa tài khoản và ủy thác vai trò quản trị</p>
        </div>
        <div class="admin-section">
            <div class="admin-section-title">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/></svg>
                Tất cả thành viên (${allProfiles.length})
            </div>
            <div style="margin-bottom:16px;">
                <button class="btn-primary btn-sm" onclick="openCreateAccountModal()">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="20" y2="12"/></svg>
                    Tạo tài khoản mới
                </button>
            </div>
            <div class="admin-members-list">
                ${allProfiles.map(m => `
                    <div class="admin-member-row">
                        <img class="admin-member-avatar" src="${m.avatar_url || getDefaultAvatar(m.full_name)}" alt="" onerror="this.src='${getDefaultAvatar()}'">
                        <div class="admin-member-info">
                            <div class="admin-member-name">
                                ${escapeHtml(m.full_name || '')}
                                <span class="role-badge ${m.is_admin ? (m.role === 'founder' ? 'founder' : 'co_founder') : 'member'}">${m.is_admin ? 'Admin' : 'Thành viên'}</span>
                            </div>
                            <div class="admin-member-meta">${getRoleName(m.role)} • ${getOrgName(m.organization)} • Mã NV: ${escapeHtml(m.employee_id || '')}</div>
                        </div>
                        <div class="admin-member-actions">
                            ${m.id !== currentUser.id ? `
                                ${!m.is_admin ? `<button class="btn-outline btn-sm" onclick="toggleAdminRole('${m.id}', true)" title="Cấp quyền Admin">Uỷ thác Admin</button>` :
                                `<button class="btn-danger btn-sm" onclick="toggleAdminRole('${m.id}', false)" title="Thu hồi quyền Admin">Thu hồi</button>`}
                                <button class="btn-danger btn-sm" onclick="deleteAccount('${m.id}')" title="Xóa tài khoản">Xóa</button>
                            ` : '<span style="font-size:12px;color:var(--text-muted);">Bạn</span>'}
                        </div>
                    </div>
                `            ).join('')}
            </div>
        </div>
    `;
}

function openCreateAccountModal() {
    const modal = document.getElementById('createAccountModal');
    // Populate dropdowns
    document.getElementById('newAccountOrg').innerHTML = getOrgList().map(o => `<option value="${o.id}">${escapeHtml(o.name)}</option>`).join('');
    document.getElementById('newAccountRole').innerHTML = getRoleList().map(r => `<option value="${r.id}">${escapeHtml(r.name)}</option>`).join('');
    // Clear fields
    document.getElementById('newAccountName').value = '';
    document.getElementById('newAccountEmpId').value = '';
    document.getElementById('newAccountPassword').value = '';
    document.getElementById('newAccountEmail').value = '';
    document.getElementById('newAccountPhone').value = '';
    document.getElementById('newAccountIsAdmin').checked = false;
    modal.style.display = 'flex';
}

async function adminCreateAccount() {
    const name = document.getElementById('newAccountName').value.trim();
    const empId = document.getElementById('newAccountEmpId').value.trim();
    const password = document.getElementById('newAccountPassword').value.trim();
    const org = document.getElementById('newAccountOrg').value;
    const role = document.getElementById('newAccountRole').value;
    const email = document.getElementById('newAccountEmail').value.trim();
    const phone = document.getElementById('newAccountPhone').value.trim();
    const isAdmin = document.getElementById('newAccountIsAdmin').checked;

    if (!name || !empId || !password) {
        showToast('Vui lòng nhập họ tên, mã nhân viên và mật khẩu', 'error');
        return;
    }

    if (password !== empId) {
        // We set password = employee_id by default, but admin can set different
    }

    try {
        showLoading(true);
        const { data, error } = await supabase.from('profiles').insert({
            full_name: name,
            employee_id: empId,
            password_hash: password, // stored as employee_id equivalent for login
            organization: org,
            role: role,
            email: email || null,
            phone: phone || null,
            is_admin: isAdmin
        }).select();

        if (error) throw error;
        showToast(`Đã tạo tài khoản cho ${name}`, 'success');
        closeModal('createAccountModal');
    } catch (e) {
        showToast('Lỗi: ' + e.message, 'error');
    } finally {
        showLoading(false);
    }
}

async function toggleAdminRole(userId, makeAdmin) {
    const user = allProfiles.find(p => p.id === userId);
    if (!user) return;
    const action = makeAdmin ? 'cấp quyền Admin cho' : 'thu hồi quyền Admin của';
    if (!confirm(`Xác nhận ${action} ${user.full_name}?`)) return;

    try {
        showLoading(true);
        const { error } = await supabase.from('profiles')
            .update({ is_admin: makeAdmin })
            .eq('id', userId);
        if (error) throw error;
        showToast(`Đã ${action} ${user.full_name}`, 'success');
    } catch (e) {
        showToast('Lỗi: ' + e.message, 'error');
    } finally {
        showLoading(false);
    }
}

async function deleteAccount(userId) {
    const user = allProfiles.find(p => p.id === userId);
    if (!user) return;
    if (!confirm(`Xác nhận xóa tài khoản của ${user.full_name}? Hành động này không thể hoàn tác.`)) return;

    try {
        showLoading(true);
        const { error } = await supabase.from('profiles').delete().eq('id', userId);
        if (error) throw error;
        showToast(`Đã xóa tài khoản ${user.full_name}`, 'success');
    } catch (e) {
        showToast('Lỗi: ' + e.message, 'error');
    } finally {
        showLoading(false);
    }
}

// ===== PROFILE MODAL =====
function openProfileModal(userId) {
    profileModalUserId = userId;
    const user = allProfiles.find(p => p.id === userId);
    if (!user) return;

    const isOwn = userId === currentUser.id;
    const isAdmin = currentUser.is_admin;

    // Avatar
    const avatarEl = document.getElementById('profileModalAvatar');
    avatarEl.src = user.avatar_url || getDefaultAvatar(user.full_name);
    avatarEl.onerror = () => avatarEl.src = getDefaultAvatar();

    // Cover
    const coverEl = document.getElementById('profileCover');
    if (user.cover_url) {
        coverEl.style.backgroundImage = `url(${user.cover_url})`;
        coverEl.style.backgroundSize = 'cover';
        coverEl.style.backgroundPosition = 'center';
    } else {
        coverEl.style.backgroundImage = '';
        coverEl.style.background = 'linear-gradient(135deg, var(--hu-red) 0%, #D97706 100%)';
    }

    // Name & info
    document.getElementById('profileModalName').textContent = user.full_name || 'Không xác định';
    document.getElementById('profileModalRole').textContent = getRoleName(user.role) + (user.is_admin ? ' • Quản trị viên' : '');
    document.getElementById('profileModalOrg').textContent = getOrgName(user.organization);

    // Info list
    document.getElementById('profileInfoList').innerHTML = `
        <div class="profile-info-item">
            <div class="profile-info-icon">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M22 7l-10 5L2 7"/></svg>
            </div>
            <div class="profile-info-text">
                <span class="profile-info-label">Email</span>
                <span class="profile-info-value">${escapeHtml(user.email || 'Chưa có')}</span>
            </div>
        </div>
        <div class="profile-info-item">
            <div class="profile-info-icon">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84  0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
            </div>
            <div class="profile-info-text">
                <span class="profile-info-label">Số điện thoại</span>
                <span class="profile-info-value">${escapeHtml(user.phone || 'Chưa có')}</span>
            </div>
        </div>
        <div class="profile-info-item">
            <div class="profile-info-icon">
                <svg width="18" height="18" viewBox="0 0  24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
            </div>
            <div class="profile-info-text">
                <span class="profile-info-label">Ngày sinh</span>
                <span class="profile-info-value">${user.birth_date ? formatDate(user.birth_date) : 'Chưa có'}</span>
            </div>
        </div>
        <div class="profile-info-item">
            <div class="profile-info-icon">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6"/><path d="M22 11h-6"/></svg>
            </div>
            <div class="profile-info-text">
                <span class="profile-info-label">Mã nhân viên</span>
                <span class="profile-info-value">${escapeHtml(user.employee_id || 'Chưa có')}</span>
            </div>
        </div>
    `;

    // Bio
    document.getElementById('profileBioText').textContent = user.bio || 'Chưa có lời giới thiệu.';
    document.getElementById('profileBioSection').style.display = user.bio ? 'block' : 'block';

    // Show/hide edit buttons
    document.getElementById('avatarChangeBtn').style.display = isOwn ? 'flex' : 'none';
    document.getElementById('coverChangeBtn').style.display = isOwn ? 'flex' : 'none';
    document.getElementById('editProfileBtn').style.display = isOwn ? 'inline-flex' : 'none';
    document.getElementById('passwordChangeSection').style.display = isOwn ? 'block' : 'none';

    document.getElementById('profileModal').style.display = 'flex';
}

function openEditProfile() {
    const user = allProfiles.find(p => p.id === currentUser.id);
    if (!user) return;
    const newBio = prompt('Nhập lời giới thiệu mới:', user.bio || '');
    if (newBio !== null) {
        updateProfileField('bio', newBio);
    }
}

async function updateProfileField(field, value) {
    try {
        showLoading(true);
        const { error } = await supabase.from('profiles')
            .update({ [field]: value })
            .eq('id', currentUser.id);
        if (error) throw error;
        currentUser[field] = value;
        const idx = allProfiles.findIndex(p => p.id === currentUser.id);
        if (idx >= 0) allProfiles[idx][field] = value;
        updateSidebarProfile();
        openProfileModal(currentUser.id);
        showToast('Đã cập nhật', 'success');
    } catch (e) {
        showToast('Lỗi: ' + e.message, 'error');
    } finally {
        showLoading(false);
    }
}

async function uploadAvatar() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        try {
            showLoading(true);
            const ext = file.name.split('.').pop();
            const path = `avatars/${currentUser.id}.${ext}`;
            const { error: upErr } = await supabase.storage
                .from(CONFIG.STORAGE_BUCKET)
                .upload(path, file, { upsert: true });
            if (upErr) throw upErr;
            const { data: urlData } = supabase.storage
                .from(CONFIG.STORAGE_BUCKET)
                .getPublicUrl(path);
            await updateProfileField('avatar_url', urlData.publicUrl);
            showToast('Đã cập nhật ảnh đại diện', 'success');
        } catch (e) {
            showToast('Lỗi upload: ' + e.message, 'error');
        } finally {
            showLoading(false);
        }
    };
    input.click();
}

async function uploadCover() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        try {
            showLoading(true);
            const ext = file.name.split('.').pop();
            const path = `covers/${currentUser.id}.${ext}`;
            const { error: upErr } = await supabase.storage
                .from(CONFIG.STORAGE_BUCKET)
                .upload(path, file, { upsert: true });
            if (upErr) throw upErr;
            const { data: urlData } = supabase.storage
                .from(CONFIG.STORAGE_BUCKET)
                .getPublicUrl(path);
            await updateProfileField('cover_url', urlData.publicUrl);
            showToast('Đã cập nhật ảnh bìa', 'success');
        } catch (e) {
            showToast('Lỗi upload: ' + e.message, 'error');
        } finally {
            showLoading(false);
        }
    };
    input.click();
}

async function changePassword() {
    const currentPw = document.getElementById('currentPassword').value;
    const newPw = document.getElementById('newPassword').value;
    const confirmPw = document.getElementById('confirmPassword').value;

    if (!currentPw || !newPw || !confirmPw) { showToast('Vui lòng nhập đầy đủ', 'error'); return; }
    if (currentPw !== currentUser.employee_id) { showToast('Mật khẩu hiện tại không đúng', 'error'); return; }
    if (newPw !== confirmPw) { showToast('Xác nhận mật khẩu không khớp', 'error'); return; }
    if (newPw.length < 4) { showToast('Mật khẩu mới quá ngắn', 'error'); return; }

    try {
        showLoading(true);
        const { error } = await supabase.from('profiles')
            .update({ employee_id: newPw })
            .eq('id', currentUser.id);
        if (error) throw error;
        currentUser.employee_id = newPw;
        sessionStorage.setItem('huayu_session', JSON.stringify({ user: currentUser }));
        document.getElementById('currentPassword').value = '';
        document.getElementById('newPassword').value = '';
        document.getElementById('confirmPassword').value = '';
        showToast('Đã đổi mật khẩu thành công', 'success');
    } catch (e) {
        showToast('Lỗi: ' + e.message, 'error');
    } finally {
        showLoading(false);
    }
}

// ===== SETTINGS =====
function openSettingsModal() {
    if (!currentUser.is_admin) return;
    document.getElementById('settingsSiteName').value = siteSettings.site_name || '';
    document.getElementById('settingsSlogan').value = siteSettings.slogan || '';
    const logoPreview = document.getElementById('logoPreview');
    if (siteSettings.logo_url) {
        logoPreview.src = siteSettings.logo_url;
        logoPreview.style.display = '';
    } else {
        logoPreview.style.display = 'none';
    }
    const authBgPreview = document.getElementById('authBgPreview');
    if (siteSettings.auth_bg_url) {
        authBgPreview.src = siteSettings.auth_bg_url;
        authBgPreview.style.display = '';
    } else {
        authBgPreview.style.display = 'none';
    }
    document.getElementById('settingsModal').style.display = 'flex';
}

async function handleLogoUpload(event) {
    const file = event.target.files[0];
    if (!file) return;
    try {
        showLoading(true);
        const ext = file.name.split('.').pop();
        const path = `site/logo.${ext}`;
        const { error } = await supabase.storage.from(CONFIG.STORAGE_BUCKET).upload(path, file, { upsert: true });
        if (error) throw error;
        const { data } = supabase.storage.from(CONFIG.STORAGE_BUCKET).getPublicUrl(path);
        document.getElementById('logoPreview').src = data.publicUrl;
        document.getElementById('logoPreview').style.display = '';
        siteSettings.logo_url = data.publicUrl;
    } catch (e) {
        showToast('Lỗi: ' + e.message, 'error');
    } finally {
        showLoading(false);
    }
}

async function handleAuthBgUpload(event) {
    const file = event.target.files[0];
    if (!file) return;
    try {
        showLoading(true);
        const ext = file.name.split('.').pop();
        const path = `site/auth_bg.${ext}`;
        const { error } = await supabase.storage.from(CONFIG.STORAGE_BUCKET).upload(path, file, { upsert: true });
        if (error) throw error;
        const { data } = supabase.storage.from(CONFIG.STORAGE_BUCKET).getPublicUrl(path);
        document.getElementById('authBgPreview').src = data.publicUrl;
        document.getElementById('authBgPreview').style.display = '';
        siteSettings.auth_bg_url = data.publicUrl;
    } catch (e) {
        showToast('Lỗi: ' + e.message, 'error');
    } finally {
        showLoading(false);
    }
}

async function saveSettings() {
    try {
        showLoading(true);
        const payload = {
            id: 1,
            site_name: document.getElementById('settingsSiteName').value.trim() || 'HUAYU HUB',
            slogan: document.getElementById('settingsSlogan').value.trim(),
            logo_url: siteSettings.logo_url || null,
            auth_bg_url: siteSettings.auth_bg_url || null
        };
        const { error } = await supabase.from('site_settings').upsert(payload);
        if (error) throw error;
        siteSettings = payload;
        applySiteSettings();
        closeModal('settingsModal');
        showToast('Đã lưu cài đặt', 'success');
    } catch (e) {
        showToast('Lỗi: ' + e.message, 'error');
    } finally {
        showLoading(false);
    }
}

// ===== COMMENTS =====
async function openCommentsModal(postId) {
    currentPostIdForComments = postId;
    const modal = document.getElementById('commentsModal');
    await loadComments(postId);
    modal.style.display = 'flex';
}

async function loadComments(postId) {
    try {
        const { data, error } = await supabase.from('post_comments')
            .select('*')
            .eq('post_id', postId)
            .order('created_at', { ascending: true });
        if (error) throw error;
        const list = document.getElementById('commentsList');
        if (!data || data.length === 0) {
            list.innerHTML = '<p style="text-align:center;color:var(--text-muted);padding:20px;">Chưa có bình luận nào</p>';
            return;
        }
        list.innerHTML = data.map(c => {
            const author = allProfiles.find(p => p.id === c.user_id);
            return `
                <div class="comment-item">
                    <img class="comment-avatar" src="${author?.avatar_url || getDefaultAvatar(author?.full_name)}" alt="" onerror="this.src='${getDefaultAvatar()}'">
                    <div class="comment-body">
                        <div class="comment-author">${escapeHtml(author?.full_name || 'Không xác định')}</div>
                        <div class="comment-text">${escapeHtml(c.content)}</div>
                        <div class="comment-time">${formatRelativeTime(c.created_at)}</div>
                    </div>
                </div>
            `;
        }).join('');
    } catch (e) {
        console.error('Load comments error:', e);
    }
}

async function postComment() {
    const input = document.getElementById('commentInput');
    const content = input.value.trim();
    if (!content) return;
    try {
        const { error } = await supabase.from('post_comments').insert({
            post_id: currentPostIdForComments,
            user_id: currentUser.id,
            content
        });
        if (error) throw error;
        input.value = '';
        await loadComments(currentPostIdForComments);
    } catch (e) {
        showToast('Lỗi: ' + e.message, 'error');
    }
}

// ===== UTILITIES =====
function closeModal(modalId) {
    document.getElementById(modalId).style.display = 'none';
}

function showLoading(show) {
    document.getElementById('loadingOverlay').style.display = show ? 'flex' : 'none';
}

function showToast(message, type = 'success') {
    const container = document.getElementById('toastContainer');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(30px)';
        toast.style.transition = 'all 0.3s ease';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

function toggleSidebar() {
    document.getElementById('sidebar').classList.toggle('open');
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function getDefaultAvatar(name) {
    const initial = name ? name.charAt(0).toUpperCase() : 'U';
    return `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" fill="%23F5F0E8"/><text x="20" y="26" text-anchor="middle" font-size="16" fill="%23A8A29E">${initial}</text></svg>`;
}

function formatDate(dateStr) {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
}

function formatRelativeTime(dateStr) {
    if (!dateStr) return '';
    const now = new Date();
    const past = new Date(dateStr);
    const diffMs = now - past;
    const diffMin = Math.floor(diffMs / 60000);
    const diffHr = Math.floor(diffMs / 3600000);
    const diffDay = Math.floor(diffMs / 86400000);
    if (diffMin < 1) return 'Vừa xong';
    if (diffMin < 60) return `${diffMin} phút trước`;
    if (diffHr < 24) return `${diffHr} giờ trước`;
    if (diffDay < 7) return `${diffDay} ngày trước`;
    return formatDate(dateStr);
}

function getMonthShort(monthIdx) {
    const months = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8', 'T9', 'T10', 'T11', 'T12'];
    return months[monthIdx] || '';
}

// Close modal on overlay click
document.addEventListener('click', (e) => {
    if (e.target.classList.contains('modal-overlay')) {
        e.target.style.display = 'none';
    }
});

// Close modal on Escape
document.addEventListener('keydown', (e) =>    {
    if (e.key === 'Escape') {
        document.querySelectorAll('.modal-overlay').forEach(m => {
            if (m.style.display === 'flex') m.style.display = 'none';
        });
    }
});
