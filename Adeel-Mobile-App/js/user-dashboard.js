if (!me) window.location.href = 'index.html';

// --- USER KA WHATSAPP NUMBER SET KARNA (HELP KE LIYE) ---
// User create karte waqt 'contact' mein number save hota hai
window.userWhatsappNumber = me.phone || me.contact || '';

// --- SHARE LINK FUNCTION ---
function shareStoreLink() {
  let path = window.location.pathname;
  let directory = path.substring(0, path.lastIndexOf('/') + 1);
  const baseUrl = window.location.origin + directory + 'website.html';
  
  const actualUsername = me.login_username || me.username || 'guest';
  
  const shareLink = baseUrl + '?user=' + encodeURIComponent(actualUsername);
  
  const text = encodeURIComponent(`Assalam o Alaikum! ${me.shop_name || 'Adeel Mobile'} ki latest phones aur installments dekhne ke liye is link par click karein:\n\n${shareLink}`);
  
  window.open(`https://wa.me/?text=${text}`, '_blank');
}

// --- FETCH EXACT VERIFICATIONS ---
async function getVerificationCounts() {
  let counts = { pending: 0, approved: 0, rejected: 0 };
  
  if (typeof supabaseClient === 'undefined' || !supabaseClient) return counts;
  
  const u1 = me.login_username;
  const u2 = me.username;
  
  let query = supabaseClient.from('verifications').select('status');
  
  if (u1 && u2) {
    query = query.or(`added_by.eq.${u1},added_by.eq.${u2}`);
  } else if (u1) {
    query = query.eq('added_by', u1);
  } else if (u2) {
    query = query.eq('added_by', u2);
  } else {
    return counts;
  }
  
  const { data, error } = await query;
  
  if (!error && data) {
    data.forEach(v => {
      if (v.status === 'Approved') counts.approved++;
      else if (v.status === 'Rejected') counts.rejected++;
      else counts.pending++;
    });
  }
  return counts;
}

// --- MAIN DASHBOARD RENDER FUNCTION ---
async function loadDashboard() {
  
  const pInf = me.profit_infinix || 0;
  const pSam = me.profit_samsung || 0;
  const pItl = me.profit_itel || 0;
  const pTec = me.profit_tecno || 0;
  
  const myTarget = me.target || 0;
  const wallet = 0;
  
  const mVer = await getVerificationCounts();
  const pendingCount = mVer.pending;
  
  let todaySale = 0;
  let thisMonthSale = 0;
  let totalSale = 0;
  
  const todayDate = new Date();
  const todayString = todayDate.toDateString();
  const currentMonth = todayDate.getMonth();
  const currentYear = todayDate.getFullYear();
  
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  let last6MonthsData = [];
  let maxSale = 0;
  
  for (let i = 5; i >= 0; i--) {
    const d = new Date(todayDate.getFullYear(), todayDate.getMonth() - i, 1);
    last6MonthsData.push({
      month: monthNames[d.getMonth()],
      year: d.getFullYear(),
      monthIndex: d.getMonth(),
      total: 0
    });
  }
  
  if (typeof D !== 'undefined' && D.sales) {
    const mySalesData = D.sales.filter(s => s.userId === me.id || s.userId === (me.login_username || me.username));
    
    mySalesData.forEach(s => {
      const saleDate = new Date(s.date);
      const sAmount = s.total || 0;
      
      totalSale += sAmount;
      
      if (saleDate.toDateString() === todayString) {
        todaySale += sAmount;
      }
      
      if (saleDate.getMonth() === currentMonth && saleDate.getFullYear() === currentYear) {
        thisMonthSale += sAmount;
      }
      
      const targetMonth = last6MonthsData.find(m => m.monthIndex === saleDate.getMonth() && m.year === saleDate.getFullYear());
      if (targetMonth) {
        targetMonth.total += sAmount;
        if (targetMonth.total > maxSale) maxSale = targetMonth.total;
      }
    });
  }
  
  let chartHtml = '';
  last6MonthsData.forEach(m => {
    let heightPercent = maxSale > 0 ? (m.total / maxSale) * 100 : 0;
    if (heightPercent > 0 && heightPercent < 5) heightPercent = 5;
    
    chartHtml += `
        <div class="chart-bar-wrap">
          <div class="chart-bar" style="height: ${heightPercent}%;"></div>
          <span class="chart-label">${m.month}</span>
        </div>
      `;
  });
  
  let tickerItems = `
    <div class="ticker-item">🎯 Target: <span>${rs(myTarget)}</span> | Achieved: <span>${rs(totalSale)}</span></div>
    <div class="ticker-item">💰 Wallet: <span>${rs(wallet)}</span></div>
    <div class="ticker-item">📱 Infinix Profit: <span>${pInf}%</span> | Samsung: <span>${pSam}%</span></div>
    <div class="ticker-item">📱 Itel Profit: <span>${pItl}%</span> | Tecno: <span>${pTec}%</span></div>
    <div class="ticker-item">⚠️ Pending Verifications: <span>${pendingCount}</span></div>
  `;
  
  if (typeof D !== 'undefined' && D.variants && D.variants.length > 0) {
    D.variants.forEach(v => {
      const model = D.models ? D.models.find(m => m.id === v.model_id) : null;
      const pName = model ? model.model : 'Mobile';
      tickerItems += `<div class="ticker-item">📱 ${esc(pName)}: <span>${rs(v.price)}</span></div>`;
    });
  } else {
    tickerItems += `<div class="ticker-item">⏳ Loading live product rates...</div>`;
  }
  
  // --- SHOP NAME ANIMATION LOGIC ---
  const shopDisplayName = me.shop_name || me.biz || me.name || 'Adeel Mobile';
  
  let html = `
  <div class="main-content">
    <div class="top"><h2>Dashboard</h2></div>
    
    <!-- TICKER START -->
    <div class="ticker-wrap">
      <div class="live-badge"><div class="live-dot"></div> LIVE</div>
      <div class="ticker">
        ${tickerItems}
        ${tickerItems} 
      </div>
    </div>
    <!-- TICKER END -->

    <div class="wallet-tab">
      <div class="wallet-icon">💰</div>
      <div class="wallet-info">
        <small>Wallet Balance</small>
        <b>${rs(wallet)}</b>
      </div>
    </div>

    <a href="my-income.html" class="my-income-btn">
      <svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"></polyline><polyline points="17 6 23 6 23 12"></polyline></svg>
      My Income
    </a>

    <!-- NEW VERIFICATION SECTION START -->
    <div class="section-header">
      <h3>Verifications</h3>
    </div>
    
    <div class="ver-layout">
      <!-- Long Pending Card -->
      <a href="user-verifications.html" class="dash-v-card pending-long">
        <div class="icon">⏳</div>
        <div class="info">
          <small>Pending Verification</small>
          <b>${mVer.pending}</b>
        </div>
      </a>

      <!-- 2 Small Cards -->
      <div class="ver-row-2">
        <a href="user-verifications.html" class="dash-v-card approved">
          <div class="icon">✅</div>
          <small>Approved</small>
          <b>${mVer.approved}</b>
        </a>
        <a href="user-verifications.html" class="dash-v-card rejected">
          <div class="icon">❌</div>
          <small>Rejected</small>
          <b>${mVer.rejected}</b>
        </a>
      </div>
    </div>
    
    <!-- PARTITION LINE -->
    <div class="section-divider"></div>
    <!-- NEW VERIFICATION SECTION END -->


    <!-- SALE PROGRESS CARD -->
    <div class="sale-progress-card">
      <div class="sale-header">
        <div class="sale-icon">
          <svg width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"></polyline><polyline points="17 6 23 6 23 12"></polyline></svg>
        </div>
        <div class="sale-title-info">
          <h3>Sale Progress</h3>
          <small>Track your daily & monthly performance</small>
        </div>
      </div>

      <div class="sale-stats-grid">
        <div class="sale-stat-item">
          <small>Today Sale</small>
          <b>${rs(todaySale)}</b>
        </div>
        <div class="sale-stat-item">
          <small>This Month Sale</small>
          <b>${rs(thisMonthSale)}</b>
        </div>
      </div>

      <h4 style="font-size:13px; color:var(--mute); margin-bottom:15px; font-weight:600;">Last 6 Months Sales</h4>
      <div class="chart-container">
        ${chartHtml}
      </div>
    </div>

  </div>

  <!-- FIXED BOTTOM NAVIGATION -->
  <div class="bottom-nav">
    <a href="ledger.html" class="bottom-nav-item">
      <span class="nav-emoji">🏦</span>
      Accounts
    </a>
    <a href="products.html" class="bottom-nav-item">
      <span class="nav-emoji">🏷️</span>
      Price List
    </a>
    <a href="website.html" target="_blank" class="bottom-nav-item">
      <span class="nav-emoji">🌐</span>
      Website
    </a>
    <button onclick="shareStoreLink()" class="bottom-nav-item">
      <svg viewBox="0 0 24 24"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
      Share Website
    </button>
  </div>

  `;
  
  renderApp('My Dashboard', html);
  
  // Yahan hum top bar (header) ke andar ke "Hamza Rasheed" ko Shop Name se replace karenge
  const topBar = document.querySelector('.mbar b');
  if (topBar) {
    // Yahan hum animation class laga rahe hain jo website ke logo par lagi hai
    topBar.innerHTML = `<span class="shop-logo-animated">${esc(shopDisplayName)}</span>`;
  }
}

// App ko start karein
loadDashboard();