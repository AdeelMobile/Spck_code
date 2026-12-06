if(!me) window.location.href='index.html';
if(me.role !== 'admin') window.location.href = 'my-dashboard.html';

let globalVerifications = [];
let currentTab = 'overview'; // Default Tab

// --- MODAL FUNCTIONS ---
function openPendingModal() { document.getElementById('pendingModal').classList.add('open'); }
function closePendingModal() { document.getElementById('pendingModal').classList.remove('open'); }

function openVerificationListModal(status) {
  const filtered = globalVerifications.filter(v => {
      if (status === 'Pending') return v.status === 'Pending';
      return v.status === status;
  });

  let html = '';
  if (filtered.length === 0) {
      html = '<p style="text-align:center; color:var(--mute); padding:20px;">Is status mein koi record nahi hai.</p>';
  } else {
      html = filtered.map(v => `
          <div style="padding:10px 0; border-bottom:1px dashed var(--line); cursor:pointer;" onclick="window.location.href='admin-verifications.html'">
              <div style="display:flex; justify-content:space-between; align-items:flex-start;">
                  <div>
                      <b style="color:var(--ink); font-size:14px;">${esc(v.name)}</b><br>
                      <small style="color:var(--mute);">${esc(v.phone)}</small>
                  </div>
                  <span style="font-size:10px; background:#f1f5f9; padding:2px 6px; border-radius:4px; color:#475569; font-weight:700;">${esc(v.added_by)}</span>
              </div>
              <div style="font-size:11px; color:var(--pri); margin-top:4px;">Product: ${esc(v.product || 'Unknown')}</div>
          </div>
      `).join('');
  }

  document.getElementById('verListTitle').innerText = status + ' Verifications';
  document.getElementById('verListBody').innerHTML = html;
  document.getElementById('verListModal').classList.add('open');
}
function closeVerificationListModal() { document.getElementById('verListModal').classList.remove('open'); }

// --- TAB SWITCHING LOGIC ---
function switchDashTab(tabName) {
  currentTab = tabName;
  
  // Update Tab Buttons
  document.querySelectorAll('.top-tab').forEach(btn => {
      btn.classList.remove('active');
      if(btn.innerText.toLowerCase().includes(tabName.toLowerCase())) {
          btn.classList.add('active');
      }
      // Fix for "AI Agents" (plural)
      if(tabName === 'ai' && btn.innerText.includes('AI Agents')) {
          btn.classList.add('active');
      }
  });

  // Update Sections
  document.querySelectorAll('.dash-section').forEach(sec => {
      sec.classList.remove('active');
  });
  const activeSec = document.getElementById('sec-' + tabName);
  if(activeSec) activeSec.classList.add('active');
}

// --- MAIN DASHBOARD LOGIC ---
async function loadDashboard(){
  // 1. Fetch Verifications
  let vPending = 0, vApproved = 0, vRejected = 0;
  try {
      if (typeof supabaseClient !== 'undefined' && supabaseClient) {
          const { data, error } = await supabaseClient.from('verifications').select('*').order('created_at', { ascending: false });
          if (!error && data) {
              globalVerifications = data;
              vPending = data.filter(x => x.status === 'Pending').length;
              vApproved = data.filter(x => x.status === 'Approved').length;
              vRejected = data.filter(x => x.status === 'Rejected').length;
          }
      }
  } catch (err) { console.error("Verification fetch error:", err); }

  // 2. Sales Data & User Counts
  const A = me.role==='admin';
  const S = A ? D.sales : D.sales.filter(s=>s.userId===me.id);
  const tot = S.reduce((a,s)=>a+s.total,0);
  const got = S.reduce((a,s)=>a+paid(s),0);
  
  const nonAdminUsers = (D.users || []).filter(u => 
      u.role !== 'admin' && u.role !== 'Admin' && u.login_username !== 'admin' && u.name !== 'Administrator'
  );
  const totalUserCount = nonAdminUsers.length;
  const activeUserCount = nonAdminUsers.filter(u => u.status === 'active' || u.status === 'Active').length;

  // 3. User Wise Pending Balance
  let userPendingData = [];
  let grandTotalPending = 0;
  if (A) {
    nonAdminUsers.forEach(u => {
      const userSales = S.filter(s => s.userId === u.id);
      const userTotal = userSales.reduce((a, s) => a + s.total, 0);
      const userPaid = userSales.reduce((a, s) => a + paid(s), 0);
      const userPending = userTotal - userPaid;
      
      if (userPending > 0) {
        userPendingData.push({ name: u.name, pending: userPending });
        grandTotalPending += userPending;
      }
    });
    userPendingData.sort((a, b) => b.pending - a.pending);
  }

  // 4. Line Graph Data
  const now = new Date(), ms=[];
  for(let i=5;i>=0;i--){
    const d=new Date(now.getFullYear(), now.getMonth()-i, 1);
    ms.push({l:d.toLocaleString('en',{month:'short'}), k:d.getFullYear()+'-'+d.getMonth(), v:0});
  }
  S.forEach(s=>{
    const d=new Date(s.date), m=ms.find(x=>x.k==d.getFullYear()+'-'+d.getMonth());
    if(m) m.v+=s.total;
  });
  const mx = Math.max(...ms.map(m=>m.v), 1);

  const width = 300, height = 100, padding = 10;
  let points = ms.map((m, i) => {
      let x = (i / (ms.length - 1)) * width;
      let y = height - ((m.v / mx) * (height - padding * 2)) - padding;
      return `${x},${y}`;
  }).join(' L ');

  let svgPath = `<svg viewBox="0 0 ${width} ${height}" style="width:100%; height:100%; overflow:visible;">
      <path d="M ${points}" fill="none" stroke="var(--pri)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
      ${ms.map((m, i) => {
          let x = (i / (ms.length - 1)) * width;
          let y = height - ((m.v / mx) * (height - padding * 2)) - padding;
          return `<circle cx="${x}" cy="${y}" r="4" fill="#fff" stroke="var(--pri)" stroke-width="2" />`;
      }).join('')}
  </svg>`;

  // 5. Render HTML
  let html = `
  
  <!-- NAYA: TOP SCROLLABLE TABS -->
  <div class="top-tabs-wrap">
    <button class="top-tab active" onclick="switchDashTab('overview')">Overview</button>
    <button class="top-tab" onclick="switchDashTab('sale')">Sale</button>
    <button class="top-tab" onclick="switchDashTab('users')">Users</button>
    <button class="top-tab" onclick="switchDashTab('verification')">Verification</button>
    <button class="top-tab" onclick="switchDashTab('ai')">AI Agents</button>
  </div>

  <!-- ========================================== -->
  <!-- TAB 1: OVERVIEW -->
  <!-- ========================================== -->
  <div id="sec-overview" class="dash-section active">
    <div class="shortcut-grid">
      <a href="purchase.html" class="shortcut-btn">
        <svg viewBox="0 0 24 24"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"></path><line x1="3" y1="6" x2="21" y2="6"></line><path d="M16 10a4 4 0 0 1-8 0"></path></svg>
        Purchase
      </a>
      <a href="sales.html" class="shortcut-btn">
        <svg viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
        Invoice
      </a>
      <a href="in-stock.html" class="shortcut-btn">
        <svg viewBox="0 0 24 24"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg>
        Stock
      </a>
      <a href="database.html" class="shortcut-btn">
        <svg viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="17 8 12 3 7 8"></polyline><line x1="12" y1="3" x2="12" y2="15"></line></svg>
        Upload<br>Product
      </a>
      <a href="database.html" class="shortcut-btn">
        <svg viewBox="0 0 24 24"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"></path><line x1="7" y1="7" x2="7.01" y2="7"></line></svg>
        Update<br>Price List
      </a>
      <a href="ai-agents.html" class="shortcut-btn">
        <svg viewBox="0 0 24 24"><path d="M12 2a2 2 0 0 1 2 2c0 .74-.4 1.39-1 1.73V7h1a7 7 0 0 1 7 7h1a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1h-1v1a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-1H2a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1h1a7 7 0 0 1 7-7h1V5.73c-.6-.34-1-.99-1-1.73a2 2 0 0 1 2-2z"></path><circle cx="7.5" cy="14.5" r="1.5"></circle><circle cx="16.5" cy="14.5" r="1.5"></circle></svg>
        AI Agent
      </a>
    </div>

    <div class="section-divider"></div>
    
    <!-- WEBSITE ANALYTICS -->
    <div class="section-header">
      <h3>Website Analytics</h3>
    </div>
    <div class="analytics-card">
      <h4>Sales Trend (Last 6 Months)</h4>
      <div class="line-graph-container">
        ${svgPath}
      </div>
      <div style="display:flex; justify-content:space-between; margin-top:10px; font-size:10px; color:var(--mute); font-weight:700;">
         ${ms.map(m => `<span>${m.l}</span>`).join('')}
      </div>
    </div>
  </div>

  <!-- ========================================== -->
  <!-- TAB 2: SALE -->
  <!-- ========================================== -->
  <div id="sec-sale" class="dash-section">
    <div class="grid">
      <div class="stat"><small>Phones in stock</small><b>${D.products.reduce((a,p)=>a+p.stock,0)}</b></div>
      <div class="stat"><small>Total sales</small><b>${S.length}</b></div>
      <div class="stat"><small>Sale value</small><b>${rs(tot)}</b></div>
      <div class="stat"><small>Received</small><b style="color:var(--ok)">${rs(got)}</b></div>
      <div class="stat"><small>Remaining</small><b style="color:var(--bad)">${rs(tot-got)}</b></div>
    </div>
    
    <h3 style="margin-bottom:8px;font-size:15px; margin-top:20px;">Recent sales</h3>
    <div class="tw"><table><tr><th>Date</th><th>User</th><th>Customer</th><th>Phone</th><th>Total</th><th>Paid</th><th>Remaining</th><th>Monthly</th></tr>
    ${S.slice(-5).reverse().map(s=>{
      const u = D.users.find(x=>x.id==s.userId);
      return `<tr>
        <td>${new Date(s.date).toLocaleDateString('en-GB')}</td>
        <td>${esc(u?u.name:'-')}</td>
        <td>${esc(s.cname)}<br><small style="color:var(--mute)">${esc(s.pname)}</small></td>
        <td>${esc(s.cphone)}</td>
        <td>${rs(s.total)}</td>
        <td>${rs(paid(s))}</td>
        <td>${rs(s.total-paid(s))}</td>
        <td>${rs(s.monthly)} x ${s.months}</td>
      </tr>`;
    }).join('') || '<tr><td colspan="8" style="color:var(--mute)">No sales yet.</td></tr>'}
    </table></div>
  </div>

  <!-- ========================================== -->
  <!-- TAB 3: USERS -->
  <!-- ========================================== -->
  <div id="sec-users" class="dash-section">
    <div class="u-dash-tabs">
      <a href="users.html" class="u-dash-tab active">
        <span>👥</span> All Users (${totalUserCount})
      </a>
      <a href="#" onclick="event.preventDefault(); alert('Live active users tracking requires backend integration.');" class="u-dash-tab">
        <span>🟢</span> Active Users (${activeUserCount})
      </a>
    </div>

    <div class="pending-bal-card" onclick="openPendingModal()">
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <div>
          <h3 style="font-size:13px; color:var(--mute); margin-bottom:4px;">Total Users Pending Balance</h3>
          <b style="font-size:20px; color:var(--bad);">${rs(grandTotalPending)}</b>
        </div>
        <div style="background:var(--bad); color:#fff; padding:8px 12px; border-radius:8px; font-size:12px; font-weight:700;">
          View List ➔
        </div>
      </div>
    </div>

    <a href="ledger.html" class="user-accounts-long-btn">
      <span>💳</span> User Accounts (Ledger)
    </a>
  </div>

  <!-- ========================================== -->
  <!-- TAB 4: VERIFICATION -->
  <!-- ========================================== -->
  <div id="sec-verification" class="dash-section">
    <div class="ver-layout">
      <div class="dash-v-card pending-long" onclick="openVerificationListModal('Pending')">
        <div class="icon">⏳</div>
        <div class="info">
          <small>Pending Verification</small>
          <b>${vPending}</b>
        </div>
        <div style="color:var(--mute); font-size:20px;">➔</div>
      </div>
      <div class="ver-row-2">
        <div class="dash-v-card approved" onclick="openVerificationListModal('Approved')">
          <div class="icon">✅</div>
          <small>Approved</small>
          <b>${vApproved}</b>
        </div>
        <div class="dash-v-card rejected" onclick="openVerificationListModal('Rejected')">
          <div class="icon">❌</div>
          <small>Rejected</small>
          <b>${vRejected}</b>
        </div>
      </div>
    </div>
  </div>

  <!-- ========================================== -->
  <!-- TAB 5: AI AGENTS -->
  <!-- ========================================== -->
  <div id="sec-ai" class="dash-section">
    <div class="card" style="text-align:center; padding:40px;">
      <div style="font-size:40px; margin-bottom:10px;">🤖</div>
      <h3 style="margin-bottom:10px;">AI Agents</h3>
      <p style="color:var(--mute); font-size:14px; margin-bottom:20px;">Manage your AI agents and automation here.</p>
      <a href="ai-agents.html" class="btn">Open AI Agents</a>
    </div>
  </div>

  `;

  // Modals
  html += `
  <div class="modal-overlay" id="pendingModal">
    <div class="modal-content">
      <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid var(--line); padding-bottom:10px; margin-bottom:15px;">
        <h3 style="margin:0; color:var(--bad);">User Pending Balances</h3>
        <button onclick="closePendingModal()" style="background:none; border:none; font-size:20px; cursor:pointer; color:var(--mute);">✕</button>
      </div>
      <div style="max-height: 50vh; overflow-y: auto;">
        ${userPendingData.length > 0 ? userPendingData.map(u => `
          <div style="display:flex; justify-content:space-between; padding:10px 0; border-bottom:1px dashed var(--line);">
            <b style="color:var(--ink);">${esc(u.name)}</b>
            <span style="color:var(--bad); font-weight:700;">${rs(u.pending)}</span>
          </div>
        `).join('') : '<p style="text-align:center; color:var(--mute); padding:20px;">Koi pending balance nahi hai.</p>'}
      </div>
      <button class="btn" style="width:100%; margin-top:20px;" onclick="closePendingModal()">Close</button>
    </div>
  </div>

  <div class="modal-overlay" id="verListModal">
    <div class="modal-content">
      <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid var(--line); padding-bottom:10px; margin-bottom:15px;">
        <h3 id="verListTitle" style="margin:0; color:var(--pri);">Verifications</h3>
        <button onclick="closeVerificationListModal()" style="background:none; border:none; font-size:20px; cursor:pointer; color:var(--mute);">✕</button>
      </div>
      <div style="max-height: 60vh; overflow-y: auto;" id="verListBody"></div>
      <button class="btn sec" style="width:100%; margin-top:15px;" onclick="closeVerificationListModal()">Close</button>
    </div>
  </div>
  `;

  // Footer Nav
  html += `
  <div class="bottom-nav">
    <a href="new-sale.html" class="nav-item">
      <svg viewBox="0 0 24 24"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"></path><line x1="3" y1="6" x2="21" y2="6"></line><path d="M16 10a4 4 0 0 1-8 0"></path></svg>
      Create Sale
    </a>
    <a href="verifications.html?tab=Submit" class="nav-item">
      <svg viewBox="0 0 24 24"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>
      Verification
    </a>
    <a href="users.html" class="nav-item">
      <svg viewBox="0 0 24 24"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
      All Users
    </a>
    <a href="store.html" target="_blank" class="nav-item">
      <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"></circle><line x1="2" y1="12" x2="22" y2="12"></line><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path></svg>
      Website
    </a>
  </div>
  `;

  renderApp('Dashboard', html);
}

loadDashboard();