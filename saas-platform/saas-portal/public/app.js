'use strict';

// ── State ─────────────────────────────────────────────────────────────────────
const S = {
  token:        localStorage.getItem('saas_token') || null,
  refreshToken: localStorage.getItem('saas_refresh_token') || null,
  user:         null,
  view:         'instances',
  filter:       'ALL',
  instances:    [],
  plans:        [],
  users:        [],
  modal:        null,      // 'request' | 'reject' | 'create-plan'
  modalData:    {},
  loginError:   null,
  loading:      false,
};

let refreshTimer = null;

// ── Utilities ─────────────────────────────────────────────────────────────────
const $  = s => document.querySelector(s);
const $$ = s => document.querySelectorAll(s);

function toast(msg, type = 'ok') {
  const c = $('#toast-container');
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.textContent = msg;
  c.appendChild(el);
  setTimeout(() => el.remove(), 3500);
}

function badge(status, cls) {
  return `<span class="badge badge-${(cls || status).toLowerCase()}">${status}</span>`;
}

function fmt(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function fmtPrice(p) {
  return Number(p) === 0 ? '<sup>$</sup>0' : `<sup>$</sup>${Number(p).toFixed(0)}`;
}

function isAdmin() { return S.user?.role === 'ADMIN'; }

// ── API ───────────────────────────────────────────────────────────────────────
async function req(method, path, body) {
  const opts = { method, headers: { 'Content-Type': 'application/json' } };
  if (S.token) opts.headers['Authorization'] = `Bearer ${S.token}`;
  if (body !== undefined) opts.body = JSON.stringify(body);
  const res = await fetch(path, opts);
  const json = await res.json().catch(() => ({}));
  if (!json.success) throw new Error(json.message || `HTTP ${res.status}`);
  return json.data;
}

const api = {
  login:    (e, p)  => req('POST', '/api/auth/login',   { email: e, password: p }),
  logout:   ()      => req('POST', '/api/auth/logout',  { refreshToken: S.refreshToken }).catch(() => {}),
  me:       ()      => req('GET',  '/api/users/me'),

  plans:    ()      => req('GET',  '/api/plans'),
  allPlans: ()      => req('GET',  '/api/plans/all'),
  createPlan: d     => req('POST', '/api/plans', d),
  deactivatePlan: id => req('DELETE', `/api/plans/${id}`),

  instances:      ()       => req('GET',  '/api/instances'),
  requestInst:    d        => req('POST', '/api/instances', d),
  approveInst:    (id, d)  => req('POST', `/api/instances/${id}/approve`, d || {}),
  rejectInst:     (id, d)  => req('POST', `/api/instances/${id}/reject`,  d),
  suspendInst:    id       => req('POST', `/api/instances/${id}/suspend`),
  terminateInst:  id       => req('POST', `/api/instances/${id}/terminate`),

  users: () => req('GET', '/api/users'),
};

// ── Data loading ──────────────────────────────────────────────────────────────
async function loadData() {
  S.loading = true;
  try {
    if (S.view === 'instances' || S.view === 'my-instances') {
      S.instances = await api.instances();
      if (S.plans.length === 0) {
        S.plans = isAdmin() ? await api.allPlans() : await api.plans();
      }
    } else if (S.view === 'plans') {
      S.plans = isAdmin() ? await api.allPlans() : await api.plans();
    } else if (S.view === 'users') {
      S.users = await api.users();
    }
  } catch (e) {
    toast(e.message, 'err');
  } finally {
    S.loading = false;
  }
}

// ── Navigation ────────────────────────────────────────────────────────────────
async function go(view) {
  clearTimeout(refreshTimer);
  S.view   = view;
  S.modal  = null;
  S.filter = 'ALL';
  await loadData();
  render();
}

// ── Auto-refresh while deployment is in-flight ────────────────────────────────
function scheduleRefresh() {
  clearTimeout(refreshTimer);
  const deploying = S.instances.some(i => i.status === 'ACTIVE' && !i.deployment_url);
  if (!deploying) return;
  refreshTimer = setTimeout(async () => {
    S.instances = await api.instances().catch(() => S.instances);
    render();
  }, 6000);
}

// ── Render ────────────────────────────────────────────────────────────────────
function render() {
  const app = $('#app');

  if (!S.token || !S.user) {
    app.innerHTML = renderLogin();
    bindLogin();
    return;
  }

  const initials = ((S.user.first_name?.[0] || '') + (S.user.last_name?.[0] || '')).toUpperCase() || 'U';
  const fullName  = `${S.user.first_name || ''} ${S.user.last_name || ''}`.trim() || S.user.email;

  const navAdmin = [
    { view: 'instances', icon: icoList(),  label: 'Instances'  },
    { view: 'plans',     icon: icoPlans(), label: 'Plans'       },
    { view: 'users',     icon: icoUsers(), label: 'Users'       },
  ];
  const navTenant = [
    { view: 'my-instances', icon: icoList(),  label: 'My Instances'  },
    { view: 'plans',        icon: icoPlans(), label: 'Browse Plans'  },
  ];
  const navItems = isAdmin() ? navAdmin : navTenant;

  app.innerHTML = `
    <aside class="sidebar">
      <div class="sidebar-brand">
        <h2>⚡ SaaS Platform</h2>
        <small>Control Plane</small>
      </div>
      <nav class="sidebar-nav">
        ${navItems.map(n => `
          <button class="nav-item ${S.view === n.view ? 'active' : ''}" data-go="${n.view}">
            ${n.icon} ${n.label}
          </button>`).join('')}
      </nav>
      <div class="sidebar-footer">
        <div class="user-row">
          <div class="avatar">${initials}</div>
          <div>
            <div class="user-name">${fullName}</div>
            <div class="user-role">${S.user.role}</div>
          </div>
        </div>
        <button class="btn btn-ghost btn-sm btn-full" id="btn-logout">Sign out</button>
      </div>
    </aside>
    <main class="main">
      ${S.loading
        ? `<div class="spin-wrap"><div class="spin"></div> Loading…</div>`
        : renderView()}
    </main>
    ${S.modal ? renderModal() : ''}
  `;

  bindMain();
  scheduleRefresh();
}

// ── Views ─────────────────────────────────────────────────────────────────────
function renderView() {
  switch (S.view) {
    case 'instances':    return renderAdminInstances();
    case 'my-instances': return renderMyInstances();
    case 'plans':        return isAdmin() ? renderAdminPlans() : renderBrowsePlans();
    case 'users':        return renderUsers();
    default:             return '<p>Not found</p>';
  }
}

// Admin — All Instances
function renderAdminInstances() {
  const all     = S.instances;
  const pending = all.filter(i => i.status === 'PENDING').length;
  const active  = all.filter(i => i.status === 'ACTIVE').length;
  const deployed = all.filter(i => i.deployment_url).length;

  const statuses = ['ALL', 'PENDING', 'ACTIVE', 'REJECTED', 'SUSPENDED', 'TERMINATED'];
  const rows = S.filter === 'ALL' ? all : all.filter(i => i.status === S.filter);

  return `
    <div class="page-head">
      <div><div class="page-title">Instances</div><div class="page-sub">${all.length} total</div></div>
    </div>
    <div class="stats-row">
      <div class="stat"><div class="stat-icon">📥</div><div class="stat-num">${pending}</div><div class="stat-lbl">Pending Approval</div></div>
      <div class="stat"><div class="stat-icon">🟢</div><div class="stat-num">${active}</div><div class="stat-lbl">Active</div></div>
      <div class="stat"><div class="stat-icon">🚀</div><div class="stat-num">${deployed}</div><div class="stat-lbl">Deployed</div></div>
      <div class="stat"><div class="stat-icon">📊</div><div class="stat-num">${all.length}</div><div class="stat-lbl">Total</div></div>
    </div>
    <div class="card">
      <div class="card-head">
        <span class="card-title">All Instances</span>
        <div class="tabs">
          ${statuses.map(s => `<button class="tab ${S.filter === s ? 'active' : ''}" data-filter="${s}">${s}</button>`).join('')}
        </div>
      </div>
      <div class="tbl-wrap">
        ${rows.length === 0
          ? `<div class="empty"><div class="empty-icon">📭</div><h3>No instances</h3></div>`
          : `<table>
              <thead><tr>
                <th>#</th><th>Tenant</th><th>Plan</th><th>Subdomain</th>
                <th>Status</th><th>Requested</th><th>Deployment</th><th>Actions</th>
              </tr></thead>
              <tbody>${rows.map(i => `
                <tr>
                  <td>${i.id}</td>
                  <td>
                    <div style="font-weight:500">${i.tenant_first_name} ${i.tenant_last_name}</div>
                    <div class="td-sub">${i.tenant_email}</div>
                  </td>
                  <td>
                    <div>${i.plan_name}</div>
                    <div class="td-sub">$${Number(i.plan_price).toFixed(0)}/mo</div>
                  </td>
                  <td><span class="mono">${i.subdomain}</span></td>
                  <td>${badge(i.status)}</td>
                  <td style="font-size:12px;white-space:nowrap">${fmt(i.requested_at)}</td>
                  <td>
                    ${i.deployment_url
                      ? `<span class="chip-url">🌐 ${i.subdomain}.saas.internal</span>`
                      : i.status === 'ACTIVE'
                        ? `<span style="font-size:11px;color:#f59e0b">⏳ Deploying…</span>`
                        : '—'}
                  </td>
                  <td class="actions">
                    ${i.status === 'PENDING' ? `
                      <button class="btn btn-success btn-sm" data-act="approve" data-id="${i.id}">Approve</button>
                      <button class="btn btn-danger  btn-sm" data-act="reject"  data-id="${i.id}">Reject</button>
                    ` : ''}
                    ${i.status === 'ACTIVE' ? `
                      <button class="btn btn-warning btn-sm" data-act="suspend"   data-id="${i.id}">Suspend</button>
                      <button class="btn btn-danger  btn-sm" data-act="terminate" data-id="${i.id}">Terminate</button>
                    ` : ''}
                    ${i.status === 'SUSPENDED' ? `
                      <button class="btn btn-danger btn-sm" data-act="terminate" data-id="${i.id}">Terminate</button>
                    ` : ''}
                  </td>
                </tr>`).join('')}
              </tbody>
            </table>`}
      </div>
    </div>`;
}

// Tenant — My Instances
function renderMyInstances() {
  const inst = S.instances;
  return `
    <div class="page-head">
      <div><div class="page-title">My Instances</div><div class="page-sub">Your provisioned environments</div></div>
      <button class="btn btn-primary" data-act="open-request">+ Request Instance</button>
    </div>
    <div class="stats-row">
      <div class="stat"><div class="stat-icon">📊</div><div class="stat-num">${inst.length}</div><div class="stat-lbl">Total</div></div>
      <div class="stat"><div class="stat-icon">🟡</div><div class="stat-num">${inst.filter(i=>i.status==='PENDING').length}</div><div class="stat-lbl">Pending</div></div>
      <div class="stat"><div class="stat-icon">🟢</div><div class="stat-num">${inst.filter(i=>i.status==='ACTIVE').length}</div><div class="stat-lbl">Active</div></div>
      <div class="stat"><div class="stat-icon">🚀</div><div class="stat-num">${inst.filter(i=>i.deployment_url).length}</div><div class="stat-lbl">Deployed</div></div>
    </div>
    ${inst.length === 0
      ? `<div class="empty">
           <div class="empty-icon">☁️</div>
           <h3>No instances yet</h3>
           <p>Request your first instance to get started</p>
           <br/>
           <button class="btn btn-primary" data-act="open-request">+ Request Instance</button>
         </div>`
      : `<div class="instances-grid">
           ${inst.map(i => `
             <div class="inst-card">
               <div class="inst-card-top">
                 <div>
                   <div class="inst-subdomain">${i.subdomain}</div>
                   <div class="inst-plan">${i.plan_name} · ${i.region || 'us-east-1'}</div>
                 </div>
                 ${badge(i.status)}
               </div>
               <div class="inst-body">
                 <div class="inst-meta">Plan: <b>${i.plan_name}</b> ($${Number(i.plan_price).toFixed(0)}/mo)</div>
                 <div class="inst-meta">Requested: <b>${fmt(i.requested_at)}</b></div>
                 ${i.approved_at  ? `<div class="inst-meta">Approved: <b>${fmt(i.approved_at)}</b></div>` : ''}
                 ${i.rejection_reason ? `<div class="inst-meta reason-text">✗ ${i.rejection_reason}</div>` : ''}
                 ${i.deployment_url
                   ? `<div class="inst-url">🌐 ${i.deployment_url}</div>`
                   : i.status === 'ACTIVE'
                     ? `<div class="deploying-tag"><div class="spin"></div> Deploying…</div>`
                     : ''}
               </div>
             </div>`).join('')}
         </div>`}`;
}

// Tenant — Browse Plans
function renderBrowsePlans() {
  return `
    <div class="page-head">
      <div><div class="page-title">Plans</div><div class="page-sub">Choose the right plan for your team</div></div>
    </div>
    <div class="plans-grid">
      ${S.plans.map(p => planCard(p, false)).join('')}
    </div>`;
}

// Admin — Plans
function renderAdminPlans() {
  return `
    <div class="page-head">
      <div><div class="page-title">Plans</div><div class="page-sub">${S.plans.length} plans</div></div>
      <button class="btn btn-primary" data-act="open-create-plan">+ Create Plan</button>
    </div>
    <div class="plans-grid">
      ${S.plans.map(p => planCard(p, true)).join('')}
    </div>`;
}

function planCard(p, adminMode) {
  const cls = p.name === 'Free' ? 'free' : p.name === 'Enterprise' ? 'enterprise' : '';
  const inactive = !p.is_active;
  return `
    <div class="plan-card ${cls} ${inactive ? 'inactive' : ''}">
      <div class="plan-head">
        <div class="plan-name">${p.name}${inactive ? ' <small style="opacity:.6;font-size:11px">(inactive)</small>' : ''}</div>
        <div class="plan-price">${fmtPrice(p.price)}</div>
        <div class="plan-cycle">${Number(p.price) === 0 ? 'free forever' : 'per month'}</div>
      </div>
      <div class="plan-features">
        ${(p.features || []).map(f => `<div class="plan-feat">${fmtFeat(f.feature_name, f.feature_value)}</div>`).join('')}
      </div>
      <div class="plan-foot">
        ${adminMode
          ? (p.is_active
              ? `<button class="btn btn-ghost btn-sm btn-full" data-act="deactivate-plan" data-id="${p.id}">Deactivate</button>`
              : `<span style="font-size:12px;color:#94a3b8">Inactive — not visible to tenants</span>`)
          : `<button class="btn btn-primary btn-sm btn-full" data-act="get-plan" data-plan-id="${p.id}">Get ${p.name}</button>`}
      </div>
    </div>`;
}

function fmtFeat(name, value) {
  const map = {
    services: `${value} service${value === '1' ? '' : 's'}`,
    storage:  `${value} storage`,
    support:  `${value} support`,
    deployments_per_month: value === 'unlimited' ? 'Unlimited deployments/mo' : `${value} deployments/mo`,
    custom_domain: 'Custom domain',
    sla:       `${value} uptime SLA`,
    sso:       'SSO / SAML',
    audit_logs:'Audit logs',
  };
  return map[name] || `${name}: ${value}`;
}

// Admin — Users
function renderUsers() {
  return `
    <div class="page-head">
      <div><div class="page-title">Users</div><div class="page-sub">${S.users.length} registered</div></div>
    </div>
    <div class="card">
      <div class="tbl-wrap">
        <table>
          <thead><tr><th>#</th><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Joined</th></tr></thead>
          <tbody>
            ${S.users.map(u => `
              <tr>
                <td>${u.id}</td>
                <td style="font-weight:500">${u.first_name} ${u.last_name}</td>
                <td>${u.email}</td>
                <td>${badge(u.role)}</td>
                <td>${badge(u.is_active ? 'Active' : 'Inactive', u.is_active ? 'on' : 'off')}</td>
                <td style="font-size:12px">${fmt(u.created_at)}</td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>
    </div>`;
}

// ── Login view ────────────────────────────────────────────────────────────────
function renderLogin() {
  return `
    <div class="login-wrap">
      <div class="login-box">
        <div class="login-logo">
          <h1>⚡ SaaS Platform</h1>
          <p>Control Plane Portal</p>
        </div>
        ${S.loginError ? `<div class="alert alert-error">${S.loginError}</div>` : ''}
        <form id="frm-login">
          <div class="form-group">
            <label>Email</label>
            <input id="l-email" type="email" placeholder="you@example.com" autocomplete="email" required />
          </div>
          <div class="form-group">
            <label>Password</label>
            <input id="l-pass" type="password" placeholder="••••••••" autocomplete="current-password" required />
          </div>
          <button type="submit" class="btn btn-primary btn-full">Sign In</button>
        </form>
        <div class="demo-strip">
          <p>Quick sign-in with demo accounts:</p>
          <span class="demo-chip" data-email="admin@saas.local"    data-pw="Admin@1234">👑 Admin</span>
          <span class="demo-chip" data-email="alice@acme.com"       data-pw="Acme@1234">👤 Tenant (Alice)</span>
        </div>
      </div>
    </div>`;
}

function bindLogin() {
  $('#frm-login')?.addEventListener('submit', async e => {
    e.preventDefault();
    try {
      const data = await api.login($('#l-email').value, $('#l-pass').value);
      S.token        = data.accessToken;
      S.refreshToken = data.refreshToken;
      S.user         = data.user;
      localStorage.setItem('saas_token', S.token);
      localStorage.setItem('saas_refresh_token', S.refreshToken);
      S.loginError   = null;
      S.view         = isAdmin() ? 'instances' : 'my-instances';
      await loadData();
      render();
    } catch (err) {
      S.loginError = err.message;
      render();
    }
  });

  $$('.demo-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      $('#l-email').value = chip.dataset.email;
      $('#l-pass').value  = chip.dataset.pw;
    });
  });
}

// ── Modals ────────────────────────────────────────────────────────────────────
function renderModal() {
  let body = '';

  if (S.modal === 'request') {
    body = `
      <div class="modal-head">
        <span class="modal-title">Request New Instance</span>
        <button class="modal-x" data-act="close-modal">&times;</button>
      </div>
      <div class="modal-body">
        <div class="form-group">
          <label>Plan</label>
          <select id="m-plan">
            ${S.plans.filter(p => p.is_active !== false || p.is_active === undefined).map(p =>
              `<option value="${p.id}">${p.name} — $${Number(p.price).toFixed(0)}/mo</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label>Subdomain</label>
          <input id="m-subdomain" type="text" placeholder="my-company" />
          <div class="form-hint">Lowercase letters, numbers, and hyphens only</div>
        </div>
        <div class="form-group">
          <label>Region</label>
          <select id="m-region">
            <option value="us-east-1">US East (N. Virginia)</option>
            <option value="us-west-2">US West (Oregon)</option>
            <option value="eu-west-1">EU West (Ireland)</option>
            <option value="ap-southeast-1">Asia Pacific (Singapore)</option>
          </select>
        </div>
      </div>
      <div class="modal-foot">
        <button class="btn btn-ghost" data-act="close-modal">Cancel</button>
        <button class="btn btn-primary" data-act="submit-modal">Request</button>
      </div>`;

  } else if (S.modal === 'reject') {
    body = `
      <div class="modal-head">
        <span class="modal-title">Reject Instance #${S.modalData.id}</span>
        <button class="modal-x" data-act="close-modal">&times;</button>
      </div>
      <div class="modal-body">
        <div class="form-group">
          <label>Reason</label>
          <textarea id="m-reason" rows="3" placeholder="Explain why this request is being rejected…"></textarea>
        </div>
      </div>
      <div class="modal-foot">
        <button class="btn btn-ghost" data-act="close-modal">Cancel</button>
        <button class="btn btn-danger" data-act="submit-modal">Reject</button>
      </div>`;

  } else if (S.modal === 'create-plan') {
    body = `
      <div class="modal-head">
        <span class="modal-title">Create Plan</span>
        <button class="modal-x" data-act="close-modal">&times;</button>
      </div>
      <div class="modal-body">
        <div class="form-group"><label>Name</label><input id="m-name" type="text" placeholder="Enterprise Plus" /></div>
        <div class="form-group"><label>Description</label><input id="m-desc" type="text" placeholder="For large organizations" /></div>
        <div class="form-group"><label>Price ($/month)</label><input id="m-price" type="number" min="0" placeholder="99" /></div>
        <div class="form-group">
          <label>Billing Cycle</label>
          <select id="m-billing">
            <option value="MONTHLY">Monthly</option>
            <option value="YEARLY">Yearly</option>
            <option value="ONE_TIME">One Time</option>
          </select>
        </div>
      </div>
      <div class="modal-foot">
        <button class="btn btn-ghost" data-act="close-modal">Cancel</button>
        <button class="btn btn-primary" data-act="submit-modal">Create</button>
      </div>`;
  }

  return `<div class="overlay" data-act="close-modal"><div class="modal" onclick="event.stopPropagation()">${body}</div></div>`;
}

// ── Event binding ─────────────────────────────────────────────────────────────
function bindMain() {
  // Sidebar navigation
  $$('[data-go]').forEach(btn => btn.addEventListener('click', () => go(btn.dataset.go)));

  // Logout
  $('#btn-logout')?.addEventListener('click', async () => {
    await api.logout();
    S.token = S.refreshToken = S.user = null;
    S.instances = S.plans = S.users = [];
    localStorage.removeItem('saas_token');
    localStorage.removeItem('saas_refresh_token');
    clearTimeout(refreshTimer);
    render();
  });

  // Tab filters
  $$('[data-filter]').forEach(t => t.addEventListener('click', () => { S.filter = t.dataset.filter; render(); }));

  // All data-act buttons
  $$('[data-act]').forEach(el => el.addEventListener('click', e => handleAct(el.dataset.act, el.dataset, e)));
}

async function handleAct(act, data, e) {
  try {
    if (act === 'open-request') {
      if (S.plans.length === 0) S.plans = await api.plans();
      S.modal = 'request';
      render();

    } else if (act === 'get-plan') {
      if (S.plans.length === 0) S.plans = await api.plans();
      S.modal = 'request';
      render();
      setTimeout(() => { const sel = $('#m-plan'); if (sel) sel.value = data.planId; }, 30);

    } else if (act === 'open-create-plan') {
      S.modal = 'create-plan';
      render();

    } else if (act === 'close-modal') {
      S.modal = null; render();

    } else if (act === 'submit-modal') {
      await submitModal();

    } else if (act === 'approve') {
      await api.approveInst(data.id);
      toast('Instance approved — agent will deploy shortly');
      await loadData(); render();

    } else if (act === 'reject') {
      S.modal = 'reject'; S.modalData = { id: data.id }; render();

    } else if (act === 'suspend') {
      if (!confirm('Suspend this instance?')) return;
      await api.suspendInst(data.id);
      toast('Instance suspended');
      await loadData(); render();

    } else if (act === 'terminate') {
      if (!confirm('Terminate this instance? This cannot be undone.')) return;
      await api.terminateInst(data.id);
      toast('Instance terminated');
      await loadData(); render();

    } else if (act === 'deactivate-plan') {
      if (!confirm('Deactivate this plan? Tenants will no longer see it.')) return;
      await api.deactivatePlan(data.id);
      toast('Plan deactivated');
      await loadData(); render();
    }
  } catch (err) {
    toast(err.message, 'err');
  }
}

async function submitModal() {
  try {
    if (S.modal === 'request') {
      const plan_id   = parseInt($('#m-plan').value);
      const subdomain = $('#m-subdomain').value.trim().toLowerCase();
      const region    = $('#m-region').value;
      if (!subdomain) return toast('Subdomain is required', 'err');
      await api.requestInst({ plan_id, subdomain, region });
      toast('Instance requested! Awaiting admin approval.');
      S.modal = null;
      await loadData(); render();

    } else if (S.modal === 'reject') {
      const reason = $('#m-reason').value.trim();
      if (!reason) return toast('Please provide a rejection reason', 'err');
      await api.rejectInst(S.modalData.id, { reason });
      toast('Instance rejected');
      S.modal = null;
      await loadData(); render();

    } else if (S.modal === 'create-plan') {
      const name         = $('#m-name').value.trim();
      const description  = $('#m-desc').value.trim();
      const price        = parseFloat($('#m-price').value);
      const billing_cycle = $('#m-billing').value;
      if (!name || isNaN(price)) return toast('Name and price are required', 'err');
      await api.createPlan({ name, description, price, billing_cycle });
      toast('Plan created');
      S.modal = null;
      S.plans = [];          // force reload
      await loadData(); render();
    }
  } catch (err) {
    toast(err.message, 'err');
  }
}

// ── SVG icons ──────────────────────────────────────────────────────────────────
function icoList()  { return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"/></svg>`; }
function icoPlans() { return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/></svg>`; }
function icoUsers() { return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75"/></svg>`; }

// ── Bootstrap ─────────────────────────────────────────────────────────────────
async function init() {
  if (S.token) {
    try {
      S.user = await api.me();
      S.view = isAdmin() ? 'instances' : 'my-instances';
      await loadData();
    } catch {
      S.token = S.refreshToken = null;
      localStorage.removeItem('saas_token');
      localStorage.removeItem('saas_refresh_token');
    }
  }
  render();
}

init();
