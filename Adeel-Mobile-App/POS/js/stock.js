if(!me) window.location.href='../index.html';
if(me.role!=='admin') window.location.href = '../dashboard.html';

let allPurchases = [];
let allReturns = [];
let stockItems = [];
let allBrands = [];

let currentFilter = 'all'; // 'all', 'brand', 'aging'
let selectedBrand = 'All Brands';
let selectedAging = 'All Aging';

async function fetchData() {
  try {
    const { data: purchases } = await supabaseClient.from('purchases').select('*');
    allPurchases = purchases || [];

    const { data: returns } = await supabaseClient.from('purchase_returns').select('*');
    allReturns = returns || [];
    
    const localBrands = localStorage.getItem('adeel_purchase_brands');
    allBrands = localBrands ? JSON.parse(localBrands) : [];

  } catch (err) {
    console.error(err);
  }
}

function generateStockItems() {
  stockItems = [];
  const returnedImeis = allReturns.map(r => String(r.imei_number).trim());

  allPurchases.forEach(p => {
    if (!p.imei_numbers) return;

    const imeis = p.imei_numbers.split(',');
    imeis.forEach(imei => {
      let cleanImei = imei.trim();
      if (!cleanImei) return;
      
      if (returnedImeis.includes(cleanImei)) return; 
      if (p.is_sold) return; 

      const purchaseDate = new Date(p.purchase_date);
      const today = new Date();
      const diffTime = Math.abs(today - purchaseDate);
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

      stockItems.push({
        imei: cleanImei,
        brand: p.brand_name,
        model: p.model_name,
        supplier: p.supplier_name,
        purchaseDate: p.purchase_date,
        aging: diffDays
      });
    });
  });

  stockItems.sort((a, b) => new Date(b.purchaseDate) - new Date(a.purchaseDate));
}

async function loadStockPage() {
  await fetchData();
  generateStockItems();

  let html = `
  <div class="app">
    <div class="mbar">
      <button class="burger" onclick="toggleMenu()">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="3" y1="12" x2="21" y2="12"></line><line x1="3" y1="6" x2="21" y2="6"></line><line x1="3" y1="18" x2="21" y2="18"></line></svg>
      </button>
      <b>Admin Panel</b>
    </div>
    <div class="scrim" id="scr" onclick="toggleMenu(0)"></div>
    <aside class="side" id="sd" style="padding-bottom: 90px !important;"></aside>
    
    <main class="main">
      <div class="top"><h2>Stock Management</h2></div>
      
      <input type="text" id="stockSearch" placeholder="Search by IMEI, Brand, Model..." oninput="renderStockTable()" style="margin-bottom:15px; padding:12px; border-radius:10px; border:1px solid var(--line); width:100%;">

      <div class="filter-row">
        <button class="p-tab-btn ${currentFilter==='all'?'active':''}" onclick="setFilter('all')">All Stock</button>
        <button class="p-tab-btn ${currentFilter==='brand'?'active':''}" onclick="openBrandFilter()">Brands</button>
        <button class="p-tab-btn ${currentFilter==='aging'?'active':''}" onclick="openAgingFilter()">Aging</button>
      </div>

      <div id="stockTableContainer"></div>
    </main>
  </div>
  `;

  document.getElementById('root').innerHTML = html;
  renderStockTable();
}

function setFilter(type) {
  currentFilter = type;
  if (type === 'all') {
    selectedBrand = 'All Brands';
    selectedAging = 'All Aging';
  }
  loadStockPage(); 
}

function openBrandFilter() {
  document.getElementById('brandModal').classList.add('open');
  
  let html = `
    <div class="search-result-item" onclick="selectBrandFilter('All Brands')">
      <span style="font-weight: 500; font-size: 15px;">All Brands</span>
    </div>
    ${allBrands.map(b => `
      <div class="search-result-item" onclick="selectBrandFilter('${esc(b.brand)}')">
        <span style="font-weight: 500; font-size: 15px;">${esc(b.brand)}</span>
      </div>
    `).join('')}
  `;
  document.getElementById('brandModalBody').innerHTML = html;
}

function closeBrandModal() { document.getElementById('brandModal').classList.remove('open'); }

function selectBrandFilter(brand) {
  selectedBrand = brand;
  currentFilter = 'brand';
  closeBrandModal();
  loadStockPage();
}

function openAgingFilter() {
  document.getElementById('agingModal').classList.add('open');
  
  let html = `
    <div class="search-result-item" onclick="selectAgingFilter('All Aging')"><span style="font-weight: 500; font-size: 15px;">All Aging</span></div>
    <div class="search-result-item" onclick="selectAgingFilter('0-30 Days')"><span style="font-weight: 500; font-size: 15px;">0 - 30 Days (New)</span></div>
    <div class="search-result-item" onclick="selectAgingFilter('30-60 Days')"><span style="font-weight: 500; font-size: 15px;">30 - 60 Days</span></div>
    <div class="search-result-item" onclick="selectAgingFilter('60+ Days')"><span style="font-weight: 500; font-size: 15px;">60+ Days (Old)</span></div>
  `;
  document.getElementById('agingModalBody').innerHTML = html;
}

function closeAgingModal() { document.getElementById('agingModal').classList.remove('open'); }

function selectAgingFilter(aging) {
  selectedAging = aging;
  currentFilter = 'aging';
  closeAgingModal();
  loadStockPage();
}

function renderStockTable() {
  const container = document.getElementById('stockTableContainer');
  if (!container) return;

  const searchQuery = document.getElementById('stockSearch').value.toLowerCase();
  
  let filtered = stockItems.filter(item => {
    if (searchQuery && !item.imei.toLowerCase().includes(searchQuery) && !item.brand.toLowerCase().includes(searchQuery) && !item.model.toLowerCase().includes(searchQuery)) return false;
    
    // Brand filter logic
    if (currentFilter === 'brand' && selectedBrand !== 'All Brands' && item.brand !== selectedBrand) return false;
    
    // Aging filter logic
    if (currentFilter === 'aging') {
      if (selectedAging === '0-30 Days' && item.aging > 30) return false;
      if (selectedAging === '30-60 Days' && (item.aging <= 30 || item.aging > 60)) return false;
      if (selectedAging === '60+ Days' && item.aging <= 60) return false;
    }
    
    return true;
  });

  let tableHtml = `
    <div class="table-container">
      <table class="data-table">
        <thead>
          <tr>
            <th>Date</th>
            <th>Brand</th>
            <th>Model</th>
            <th>IMEI</th>
            <th>Supplier</th>
            <th>Aging</th>
          </tr>
        </thead>
        <tbody>
          ${filtered.map(item => `
            <tr>
              <td>${new Date(item.purchaseDate).toLocaleDateString('en-GB')}</td>
              <td>${esc(item.brand)}</td>
              <td>${esc(item.model)}</td>
              <td><small>${esc(item.imei)}</small></td>
              <td>${esc(item.supplier || '-')}</td>
              <td>${item.aging} Days</td>
            </tr>
          `).join('') || '<tr><td colspan="6" style="text-align:center; color:var(--mute);">No available stock found.</td></tr>'}
        </tbody>
      </table>
    </div>
  `;

  container.innerHTML = tableHtml;
}

loadStockPage();