import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const root = document.querySelector("#app");
const configured = Boolean(window.APP_CONFIG?.supabaseUrl && window.APP_CONFIG?.supabaseAnonKey);
const supabase = configured ? createClient(window.APP_CONFIG.supabaseUrl, window.APP_CONFIG.supabaseAnonKey) : null;
let currentUser = null;
let tasks = [];
let resetRequests = [];
let activePage = "Tổng quan";

const demoTasks = [
  { id: "1", title: "Thiết kế trang tổng quan", status: "doing", due_date: "2026-08-08", project: "Ra mắt Huayu Hub", assignee: "Bạn" },
  { id: "2", title: "Thiết lập phân quyền thành viên", status: "todo", due_date: "2026-08-10", project: "Ra mắt Huayu Hub", assignee: "Bạn" },
  { id: "3", title: "Viết hướng dẫn sử dụng", status: "done", due_date: "2026-08-04", project: "Nội bộ", assignee: "Lan" },
];

const escape = (text = "") => String(text).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#039;"}[c]));
const statusLabel = { todo: "Cần làm", doing: "Đang làm", done: "Hoàn thành" };

// Kiểm tra quyền Admin (Email chứa admin hoặc founder)
function isAdminUser() {
  if (!currentUser?.email) return false;
  const email = currentUser.email.toLowerCase();
  return email.includes("admin") || email.includes("founder") || email === "ctai2k3@gmail.com";
}

function authView(mode = "login", message = "") {
  const signup = mode === "signup";
  root.innerHTML = `
    <section class="auth">
      <div class="auth-card">
        <div class="brand"><span class="brand-mark">华</span> Huayu Hub</div>
        <h1>${signup ? "Tạo tài khoản" : "Chào mừng trở lại"}</h1>
        <p>${signup ? "Bắt đầu không gian làm việc của bạn tại Huayu Hub." : "Đăng nhập để quản lý công việc và dự án."}</p>
        ${!configured ? '<div class="notice">Đang ở chế độ demo. Thêm thông tin Supabase vào <code>config.js</code> để dùng tài khoản thật.</div>' : ""}
        <form class="form" id="auth-form">
          <label>Email<input required type="email" name="email" placeholder="ban@huayuhub.com" /></label>
          <label>Mật khẩu<input required minlength="6" type="password" name="password" placeholder="Tối thiểu 6 ký tự" /></label>
          ${!signup ? `
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <button class="link" type="button" id="forgot-password">Quên mật khẩu?</button>
              <button class="link" type="button" id="request-admin-reset" style="color:var(--gold-accent);">Gửi yêu cầu Admin cấp lại</button>
            </div>
          ` : ""}
          <p class="error">${escape(message)}</p>
          <button class="button full">${signup ? "Tạo tài khoản" : "Đăng nhập"}</button>
        </form>
        <p class="hint">${signup ? "Đã có tài khoản?" : "Chưa có tài khoản?"} <button class="link" id="switch-auth">${signup ? "Đăng nhập" : "Đăng ký"}</button></p>
      </div>
    </section>`;

  document.querySelector("#switch-auth").onclick = () => authView(signup ? "login" : "signup");
  
  const forgotButton = document.querySelector("#forgot-password");
  if (forgotButton) forgotButton.onclick = () => passwordResetRequestView();

  const reqAdminButton = document.querySelector("#request-admin-reset");
  if (reqAdminButton) reqAdminButton.onclick = () => requestAdminResetView();

  document.querySelector("#auth-form").onsubmit = async e => {
    e.preventDefault(); 
    const fd = new FormData(e.currentTarget); 
    const email = fd.get("email"); 
    const password = fd.get("password");

    if (!configured) { 
      currentUser = { email }; 
      tasks = [...demoTasks]; 
      return appView(); 
    }

    const result = signup ? await supabase.auth.signUp({ email, password }) : await supabase.auth.signInWithPassword({ email, password });
    if (result.error) return authView(mode, result.error.message);
    if (signup && !result.data.session) return authView("login", "Hãy kiểm tra email để xác nhận tài khoản trước khi đăng nhập.");
    
    currentUser = result.data.user; 
    await loadTasks(); 
    await loadResetRequests();
    appView();
  };
}

// Chức năng: Gửi yêu cầu cấp lại mật khẩu tới Admin
function requestAdminResetView(message = "", isSuccess = false) {
  root.innerHTML = `
    <section class="auth">
      <div class="auth-card">
        <div class="brand"><span class="brand-mark">华</span> Huayu Hub</div>
        <h1>Yêu cầu Admin cấp lại mật khẩu</h1>
        <p>Nhập email nhân viên của bạn. Hệ thống sẽ gửi yêu cầu chờ duyệt đến tài khoản Admin.</p>
        <form class="form" id="admin-reset-form">
          <label>Email nhân viên cần khôi phục
            <input required type="email" name="email" placeholder="nhanvien@huayuhub.com" />
          </label>
          <label>Lý do (không bắt buộc)
            <textarea name="reason" rows="2" placeholder="Ví dụ: Quên mật khẩu và không nhận được email tự động"></textarea>
          </label>
          <p class="${isSuccess ? "notice" : "error"}">${escape(message)}</p>
          <button class="button full">Gửi yêu cầu phê duyệt</button>
        </form>
        <p class="hint"><button class="link" id="back-login">Quay lại đăng nhập</button></p>
      </div>
    </section>`;

  document.querySelector("#back-login").onclick = () => authView();
  
  document.querySelector("#admin-reset-form").onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const email = fd.get("email");
    const reason = fd.get("reason") || "Không có lý do";

    if (!configured) {
      return requestAdminResetView("Đã gửi yêu cầu thành công và chờ Admin phê duyệt! (Chế độ Demo)", true);
    }

    const { error } = await supabase.from("reset_requests").insert({
      email: email,
      reason: reason,
      status: "pending",
      created_at: new Date().toISOString()
    });

    if (error) {
      console.warn("Chưa tạo bảng reset_requests trên Supabase:", error.message);
    }

    requestAdminResetView("Yêu cầu đã được gửi thành công! Vui lòng chờ Admin phê duyệt để cấp lại mật khẩu.", true);
  };
}

function passwordResetRequestView(message = "") {
  root.innerHTML = `
    <section class="auth">
      <div class="auth-card">
        <div class="brand"><span class="brand-mark">华</span> Huayu Hub</div>
        <h1>Quên mật khẩu?</h1>
        <p>Nhập email của bạn. Chúng tôi sẽ gửi một liên kết để đặt lại mật khẩu.</p>
        <form class="form" id="reset-request-form">
          <label>Email<input required type="email" name="email" placeholder="ban@huayuhub.com" /></label>
          <p class="error">${escape(message)}</p>
          <button class="button full">Gửi liên kết khôi phục</button>
        </form>
        <p class="hint"><button class="link" id="back-login">Quay lại đăng nhập</button></p>
      </div>
    </section>`;

  document.querySelector("#back-login").onclick = () => authView();
  document.querySelector("#reset-request-form").onsubmit = async e => {
    e.preventDefault();
    if (!configured) return passwordResetRequestView("Chế độ demo không gửi được email.");
    const email = new FormData(e.currentTarget).get("email");
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
    if (error) return passwordResetRequestView(error.message);
    passwordResetRequestView("Đã gửi email khôi phục. Hãy kiểm tra hộp thư của bạn.");
  };
}

function passwordUpdateView(message = "") {
  root.innerHTML = `
    <section class="auth">
      <div class="auth-card">
        <div class="brand"><span class="brand-mark">华</span> Huayu Hub</div>
        <h1>Đặt mật khẩu mới</h1>
        <p>Chọn một mật khẩu mới có ít nhất 6 ký tự.</p>
        <form class="form" id="password-update-form">
          <label>Mật khẩu mới<input required minlength="6" type="password" name="password" placeholder="Tối thiểu 6 ký tự" /></label>
          <p class="error">${escape(message)}</p>
          <button class="button full">Cập nhật mật khẩu</button>
        </form>
      </div>
    </section>`;

  document.querySelector("#password-update-form").onsubmit = async e => {
    e.preventDefault();
    const password = new FormData(e.currentTarget).get("password");
    const { error } = await supabase.auth.updateUser({ password });
    if (error) return passwordUpdateView(error.message);
    history.replaceState({}, "", window.location.pathname);
    authView("login", "Đã đổi mật khẩu. Hãy đăng nhập lại.");
  };
}

async function loadTasks() {
  if (!configured) return;
  const { data, error } = await supabase.from("tasks").select("id,title,status,due_date,project:projects(name)").order("created_at", { ascending: false });
  if (error) { console.warn(error.message); tasks = []; return; }
  tasks = data.map(t => ({ ...t, project: t.project?.name || "Chưa có dự án", assignee: "Bạn" }));
}

async function loadResetRequests() {
  if (!configured || !isAdminUser()) return;
  const { data, error } = await supabase.from("reset_requests").select("*").eq("status", "pending").order("created_at", { ascending: false });
  if (error) { resetRequests = []; return; }
  resetRequests = data || [];
}

function statusBadge(status) { return `<span class="badge ${status}">${statusLabel[status]}</span>`; }
function taskRows(items) { return items.length ? items.map(t => `<div class="task"><div><div class="task-title">${escape(t.title)}</div><div class="task-meta">${escape(t.project)} · Hạn ${t.due_date || "chưa đặt"}</div></div>${statusBadge(t.status)}</div>`).join("") : '<div class="empty">Chưa có công việc nào.</div>'; }

function appView() {
  const name = currentUser.email.split("@")[0]; 
  const todo = tasks.filter(t => t.status === "todo").length; 
  const doing = tasks.filter(t => t.status === "doing").length; 
  const overdue = tasks.filter(t => t.status !== "done" && t.due_date && new Date(t.due_date) < new Date()).length;
  const isAdmin = isAdminUser();

  root.innerHTML = `
    <div class="layout">
      <aside class="sidebar">
        <div class="brand"><span class="brand-mark">华</span> Huayu Hub</div>
        <button class="workspace">${isAdmin ? "ADMIN (Founder)" : "Nhóm của tôi"} <span>⌄</span></button>
        <nav class="nav">
          <button class="${activePage === "Tổng quan" ? "active" : ""}" data-page="Tổng quan">▦ Tổng quan</button>
          <button class="${activePage === "Công việc" ? "active" : ""}" data-page="Công việc">✓ Công việc</button>
          <button class="${activePage === "Thành viên" ? "active" : ""}" data-page="Thành viên">♙ Thành viên</button>
          ${isAdmin ? `<button class="${activePage === "Yêu cầu cấp lại MK" ? "active" : ""}" data-page="Yêu cầu cấp lại MK">🔑 Yêu cầu MK ${resetRequests.length ? `<span class="badge doing" style="margin-left:5px;">${resetRequests.length}</span>` : ""}</button>` : ""}
        </nav>
        <div class="profile">
          <span class="avatar">${escape(name[0].toUpperCase())}</span>
          <div>
            <strong>${escape(name)}</strong>
            <small>${escape(currentUser.email)}</small>
          </div>
          <button class="button ghost" id="logout" title="Đăng xuất">↪</button>
        </div>
      </aside>

      <section class="content">
        <header class="topbar">
          <div>
            <h1>${activePage}</h1>
            <p class="sub">${activePage === "Tổng quan" ? "Tổng quan hoạt động của Huayu Hub hôm nay." : activePage === "Yêu cầu cấp lại MK" ? "Duyệt yêu cầu cấp lại mật khẩu từ nhân viên." : "Theo dõi và cập nhật công việc của cả nhóm."}</p>
          </div>
          <button class="button" id="add-task">+ Công việc mới</button>
        </header>

        ${activePage === "Tổng quan" ? `
          <div class="stats">
            <div class="stat"><span>Cần làm</span><strong>${todo}</strong></div>
            <div class="stat"><span>Đang thực hiện</span><strong>${doing}</strong></div>
            <div class="stat overdue"><span>Quá hạn</span><strong>${overdue}</strong></div>
          </div>
          <div class="dashboard-grid">
            <div class="panel">
              <div class="panel-head"><h2>Công việc gần đây</h2><button class="link" data-page="Công việc">Xem tất cả</button></div>
              <div class="task-list">${taskRows(tasks.slice(0,5))}</div>
            </div>
            <div class="panel">
              <div class="panel-head"><h2>Tiến độ nhóm Huayu Hub</h2></div>
              <p>${tasks.length ? `${tasks.filter(t => t.status === "done").length}/${tasks.length} công việc đã hoàn thành` : "Thêm công việc đầu tiên để bắt đầu."}</p>
              <div class="notice">Mẹo: Chia công việc nhỏ, có hạn hoàn thành và người phụ trách rõ ràng.</div>
            </div>
          </div>
        ` : activePage === "Yêu cầu cấp lại MK" ? adminResetRequestsView() : boardView()}
      </section>
    </div>
    <div id="modal-root"></div>`;

  document.querySelectorAll("[data-page]").forEach(el => el.onclick = () => { 
    activePage = el.dataset.page; 
    appView(); 
  });
  
  document.querySelector("#add-task").onclick = taskModal;
  document.querySelector("#logout").onclick = async () => { 
    if (configured) await supabase.auth.signOut(); 
    currentUser = null; 
    authView(); 
  };
}

// Màn hình Admin duyệt yêu cầu cấp lại mật khẩu
function adminResetRequestsView() {
  if (!resetRequests.length) {
    return `<div class="panel"><p class="empty">Hiện tại không có yêu cầu cấp lại mật khẩu nào chờ phê duyệt.</p></div>`;
  }

  return `
    <div class="panel">
      <h2>Danh sách nhân viên yêu cầu cấp lại mật khẩu</h2>
      <div class="task-list" style="margin-top:15px;">
        ${resetRequests.map(r => `
          <div class="task" style="padding:15px 0;">
            <div>
              <div class="task-title" style="font-size:15px; color:var(--red-primary);">${escape(r.email)}</div>
              <div class="task-meta">Lý do: ${escape(r.reason)} · Ngày gửi: ${new Date(r.created_at).toLocaleString("vi-VN")}</div>
            </div>
            <button class="button" onclick="approveResetRequest('${r.id}', '${r.email}')">Phê duyệt & Gửi link</button>
          </div>
        `).join("")}
      </div>
    </div>`;
}

window.approveResetRequest = async function(id, email) {
  if (configured) {
    await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
    await supabase.from("reset_requests").update({ status: "approved" }).eq("id", id);
  }
  alert(`Đã phê duyệt và gửi link đặt lại mật khẩu tới email: ${email}`);
  resetRequests = resetRequests.filter(r => r.id !== id);
  appView();
};

function boardView() { 
  return `
    <div class="filter">
      <select id="filter-status">
        <option value="">Tất cả trạng thái</option>
        <option value="todo">Cần làm</option>
        <option value="doing">Đang làm</option>
        <option value="done">Hoàn thành</option>
      </select>
    </div>
    <div class="task-board">
      ${["todo","doing","done"].map(s => `
        <div class="column">
          <div class="column-head">${statusLabel[s]} <span>${tasks.filter(t => t.status === s).length}</span></div>
          ${tasks.filter(t => t.status === s).map(t => `
            <article class="task-card">
              <h3>${escape(t.title)}</h3>
              <div class="card-foot"><span>${escape(t.project)}</span><span>${t.due_date || "Chưa hạn"}</span></div>
            </article>
          `).join("") || '<div class="empty">Trống</div>'}
        </div>
      `).join("")}
    </div>`; 
}

function taskModal() { 
  document.querySelector("#modal-root").innerHTML = `
    <div class="modal-bg">
      <form class="modal" id="task-form">
        <h2>Tạo công việc mới</h2>
        <div class="form">
          <label>Tên công việc<input name="title" required placeholder="Ví dụ: Hoàn thiện banner thiết kế" /></label>
          <label>Dự án<input name="project" placeholder="Ví dụ: Ra mắt Huayu Hub" /></label>
          <label>Trạng thái
            <select name="status">
              <option value="todo">Cần làm</option>
              <option value="doing">Đang làm</option>
              <option value="done">Hoàn thành</option>
            </select>
          </label>
          <label>Hạn hoàn thành<input name="due_date" type="date" /></label>
        </div>
        <p class="error" id="task-error"></p>
        <div class="modal-actions">
          <button type="button" class="button secondary" id="close-modal">Hủy</button>
          <button class="button">Tạo công việc</button>
        </div>
      </form>
    </div>`; 

  document.querySelector("#close-modal").onclick = () => document.querySelector("#modal-root").innerHTML = ""; 
  document.querySelector("#task-form").onsubmit = saveTask; 
}

async function saveTask(e) { 
  e.preventDefault(); 
  const fd = new FormData(e.currentTarget); 
  const task = Object.fromEntries(fd); 

  if (!configured) { 
    tasks.unshift({ id: crypto.randomUUID(), ...task, assignee: "Bạn" }); 
    return appView(); 
  } 

  const { data: project, error: projectError } = await supabase.from("projects").select("id").limit(1).maybeSingle(); 
  if (projectError || !project) { 
    document.querySelector("#task-error").textContent = "Hãy tạo team và dự án đầu tiên bằng SQL hướng dẫn trong README."; 
    return; 
  } 

  const { error } = await supabase.from("tasks").insert({ 
    title: task.title, 
    status: task.status, 
    due_date: task.due_date || null, 
    project_id: project.id 
  }); 

  if (error) { 
    document.querySelector("#task-error").textContent = error.message; 
    return; 
  } 

  await loadTasks(); 
  appView(); 
}

if (configured) {
  const isPasswordRecovery = new URLSearchParams(window.location.hash.slice(1)).get("type") === "recovery";
  const { data: { session } } = await supabase.auth.getSession();
  if (isPasswordRecovery && session) passwordUpdateView();
  else if (session) { 
    currentUser = session.user; 
    await loadTasks(); 
    await loadResetRequests();
    appView(); 
  } else authView();
} else authView();