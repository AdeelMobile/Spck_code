if(!me) window.location.href='../index.html';
if(me.role!=='admin') window.location.href = '../dashboard.html';

let allBrands = [];
let allModels = [];
let allPurchases = [];
let allSuppliers = [];
let allReturns = [];

let selectedBrandId = '';
let selectedBrandName = '';
let selectedModelId = '';
let selectedModelName = '';
let selectedPaymentAccount = '';
let currentImeis = []; 

let editPurchaseId = null; 
let currentTab = 'new'; 

let tempFormData = { date: '', cost: '', salePrice: '', qty: '1' };
let returnItemData = null;

let selectedRowId = null;
let selectedReturnId = null;

async function fetchData() {
  try {
    const { data: suppliers } = await supabaseClient.from('suppliers').select('*').order('name');
    allSuppliers = suppliers || [];
    
    const { data: purchases } = await supabaseClient.from('purchases').select('*').order('purchase_date', { ascending: false });
    allPurchases = purchases || [];

    const { data: returns } = await supabaseClient.from('purchase_returns').select('*').order('return_date', { ascending: false });
    allReturns = returns || [];

    const localBrands = localStorage.getItem('adeel_purchase_brands');
    allBrands = localBrands ? JSON.parse(localBrands) : [];

    const localModels = localStorage.getItem('adeel_purchase_models');
    allModels = localModels ? JSON.parse(localModels) : [];

  } catch (err) {
    console.error(err);
  }
}

async function loadPurchasePage(){
  await fetchData();
  
  const returnedImeis = allReturns.map(r => r.imei_number);

  let historyHtml = allPurchases.map(p => {
    const pName = (p.brand_name || '') + ' ' + (p.model_name || '');
    
    let imeiHtml = '-';
    if (p.imei_numbers) {
      const imeis = p.imei_numbers.split(',');
      imeiHtml = imeis.map(i => {
        if (returnedImeis.includes(i.trim())) {
          return `<span style="color:var(--bad); font-weight:bold;">${esc(i)} (Returned)</span>`;
        } else {
          return esc(i);
        }
      }).join('<br>');
    }

    return `<tr ondblclick="openActionMenu('${p.id}', 'purchase')" oncontextmenu="event.preventDefault(); openActionMenu('${p.id}', 'purchase')">
      <td>${new Date(p.purchase_date).toLocaleDateString('en-GB')}</td>
      <td>${esc(pName)}</td>
      <td>${p.quantity}</td>
      <td>${rs(p.cost_price)}</td>
      <td>${esc(p.supplier_name || '-')}</td>
      <td><small>${imeiHtml}</small></td>
    </tr>`;
  }).join('') || '<tr><td colspan="6" style="text-align:center; color:var(--mute);">No purchases yet.</td></tr>';

  let returnHistoryHtml = allReturns.map(r => {
    return `<tr ondblclick="openActionMenu('${r.id}', 'return')" oncontextmenu="event.preventDefault(); openActionMenu('${r.id}', 'return')">
      <td>${new Date(r.return_date).toLocaleDateString('en-GB')}</td>
      <td>${esc(r.brand_name)}</td>
      <td>${esc(r.model_name)}</td>
      <td>${esc(r.imei_number)}</td>
      <td>${esc(r.supplier_name || '-')}</td>
      <td>${rs(r.return_amount)}</td>
      <td>${esc(r.reason)}</td>
    </tr>`;
  }).join('') || '<tr><td colspan="7" style="text-align:center; color:var(--mute);">No returns yet.</td></tr>';

  const dateVal = editPurchaseId ? tempFormData.date : (tempFormData.date || getCurrentDateTime());
  const costVal = editPurchaseId ? tempFormData.cost : (tempFormData.cost || '');
  const saleVal = editPurchaseId ? tempFormData.salePrice : (tempFormData.salePrice || '');
  const qtyVal = editPurchaseId ? tempFormData.qty : (tempFormData.qty || '1');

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
      <div class="top"><h2>Purchase Management</h2></div>
      
      <div class="p-tabs">
        <button class="p-tab-btn ${currentTab==='new'?'active':''}" onclick="switchTab('new')">Purchase</button>
        <button class="p-tab-btn ${currentTab==='return'?'active':''}" onclick="switchTab('return')">Purchase Return</button>
      </div>

      <!-- NEW PURCHASE PANEL -->
      <div class="p-panel" style="display: ${currentTab==='new' ? 'block' : 'none'};">
        <h3 class="section-title">New Purchase</h3>
        
        <label>Purchase Date</label>
        <input id="p_date" type="datetime-local" value="${dateVal}" onchange="saveTempData()" style="margin-bottom:10px;">

        <label>Brand</label>
        <button class="btn-input-like" onclick="openBrandSelector()">
          <span>${selectedBrandName ? esc(selectedBrandName) : '-- Select Brand --'}</span>
          <span>▼</span>
        </button>

        <label>Model</label>
        <button class="btn-input-like" onclick="openModelSelector()" ${!selectedBrandId ? 'disabled style="opacity:0.5;"' : ''}>
          <span>${selectedModelName ? esc(selectedModelName) : '-- Select Model --'}</span>
          <span>▼</span>
        </button>
        
        <div style="display:flex; gap:10px; margin-bottom:10px;">
          <div style="flex:1;">
            <label>Purchase Price *</label>
            <input id="p_cost" type="number" placeholder="0" value="${costVal}" oninput="saveTempData()">
          </div>
          <div style="flex:1;">
            <label>Sale Price *</label>
            <input id="p_sale_price" type="number" placeholder="0" value="${saleVal}" oninput="saveTempData()">
          </div>
        </div>

        <label>IMEI Numbers</label>
        <div class="scan-row" style="margin-bottom:10px;">
          <input id="imei_input" placeholder="Enter or scan IMEI" onkeydown="if(event.key === 'Enter') addImei()">
          <button class="btn" onclick="addImei()">➕ Add</button>
          <button class="btn sec" onclick="scanImei()">📷 Scan</button>
        </div>
        
        <div id="imeiListContainer" class="imei-list"></div>

        <label>Payment To (Supplier / Cash)</label>
        <button class="btn-input-like" onclick="openAccountSelector()">
          <span>${selectedPaymentAccount ? esc(selectedPaymentAccount) : '-- Select Account --'}</span>
          <span>▼</span>
        </button>

        <label>Quantity *</label>
        <input id="p_qty" type="number" value="${qtyVal}" min="1" oninput="saveTempData()">

        <button class="btn" style="margin-top:15px; width:100%;" onclick="savePurchase()">
          ${editPurchaseId ? 'Update Purchase' : 'Save Purchase'}
        </button>
        ${editPurchaseId ? `<button class="btn sec" style="margin-top:10px; width:100%;" onclick="cancelEdit()">Cancel Edit</button>` : ''}
      </div>

      <!-- PURCHASE RETURN PANEL -->
      <div class="p-panel" style="display: ${currentTab==='return' ? 'block' : 'none'};">
        <h3 class="section-title">Purchase Return</h3>
        
        <label>Scan / Enter IMEI</label>
        <div class="scan-row" style="margin-bottom:15px;">
          <input id="ret_imei_input" placeholder="Enter IMEI to search" onkeydown="if(event.key === 'Enter') searchReturnItem()">
          <button class="btn" onclick="searchReturnItem()">🔍 Search</button>
        </div>

        <div id="returnItemDetails" style="display:none; background:#f8fafc; padding:15px; border-radius:10px; border:1px solid var(--line); margin-bottom:15px;"></div>

        <div id="returnActionContainer" style="display:none;">
          <label>Reason for Return</label>
          <input id="r_reason" placeholder="e.g. Faulty Display" style="margin-bottom:15px;">
          <button class="btn" id="btnSubmitReturn" style="width:100%;" onclick="submitReturn()">Return Item</button>
        </div>
      </div>

      <!-- PURCHASE HISTORY -->
      <div style="display: ${currentTab==='new' ? 'block' : 'none'};">
        <h3 class="section-title" style="margin-top:40px;">Purchase History</h3>
        <input type="text" id="historySearch" placeholder="Search history..." oninput="filterHistory()" style="margin-bottom:15px; width:100%; padding:12px; border-radius:10px; border:1px solid var(--line);">
        
        <div class="table-container">
          <table class="data-table" id="historyTable">
            <thead>
              <tr><th>Date</th><th>Product</th><th>Qty</th><th>Cost</th><th>Supplier</th><th>IMEIs</th></tr>
            </thead>
            <tbody>${historyHtml}</tbody>
          </table>
        </div>
      </div>

      <!-- RETURN HISTORY -->
      <div style="display: ${currentTab==='return' ? 'block' : 'none'};">
        <h3 class="section-title" style="margin-top:40px;">Return History</h3>
        <input type="text" id="returnHistorySearch" placeholder="Search returns..." oninput="filterReturnHistory()" style="margin-bottom:15px; width:100%; padding:12px; border-radius:10px; border:1px solid var(--line);">
        
        <div class="table-container">
          <table class="data-table" id="returnHistoryTable">
            <thead>
              <tr><th>Date</th><th>Brand</th><th>Model</th><th>IMEI</th><th>Supplier</th><th>Amount</th><th>Reason</th></tr>
            </thead>
            <tbody>${returnHistoryHtml}</tbody>
          </table>
        </div>
      </div>
    </main>
  </div>
  `;

  document.getElementById('root').innerHTML = html;
  renderImeiList();
}

function switchTab(tab) { currentTab = tab; loadPurchasePage(); }
function saveTempData() { tempFormData.date = document.getElementById('p_date').value; tempFormData.cost = document.getElementById('p_cost').value; tempFormData.salePrice = document.getElementById('p_sale_price').value; tempFormData.qty = document.getElementById('p_qty').value; }
function getCurrentDateTime() { const now = new Date(); now.setMinutes(now.getMinutes() - now.getTimezoneOffset()); return now.toISOString().slice(0, 16); }

function renderImeiList() {
  const container = document.getElementById('imeiListContainer');
  if (!container) return;
  if (currentImeis.length === 0) { container.innerHTML = ''; return; }
  container.innerHTML = currentImeis.map((imei, index) => `<div class="imei-item"><span>IMEI ${index + 1}: ${esc(imei)}</span><button onclick="removeImei(${index})">Remove</button></div>`).join('');
}

function addImei() {
  const imeiInput = document.getElementById('imei_input');
  const imei = imeiInput.value.trim();
  if (!imei) return;
  if (imei.length < 14) return alert('IMEI number is too short.');
  if (currentImeis.includes(imei)) { alert('This IMEI is already added.'); imeiInput.value = ''; return; }
  currentImeis.unshift(imei); imeiInput.value = ''; renderImeiList();
  const qtyEl = document.getElementById('p_qty'); if (qtyEl) { qtyEl.value = currentImeis.length; saveTempData(); }
  imeiInput.focus();
}

function removeImei(index) {
  currentImeis.splice(index, 1); renderImeiList();
  const qtyEl = document.getElementById('p_qty'); if (qtyEl) { qtyEl.value = currentImeis.length > 0 ? currentImeis.length : '1'; saveTempData(); }
}

async function scanImei() {
  if (!('BarcodeDetector' in window)) return alert('Scanner support nahi hai. Manually enter karein.');
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    const video = document.createElement('video'); video.srcObject = stream; video.setAttribute('playsinline', true); video.play();
    const videoContainer = document.createElement('div');
    videoContainer.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:#000;z-index:99999;display:flex;flex-direction:column;align-items:center;justify-content:center;';
    const closeBtn = document.createElement('button'); closeBtn.innerText = 'Close Scanner';
    closeBtn.style.cssText = 'margin-top:20px; padding:10px 20px; font-size:16px; background:red; color:#fff; border:none; border-radius:8px;';
    videoContainer.appendChild(video); videoContainer.appendChild(closeBtn); document.body.appendChild(videoContainer);
    const barcodeDetector = new BarcodeDetector({ formats: ['code_128', 'ean_13'] });
    const scanInterval = setInterval(async () => {
      try {
        const barcodes = await barcodeDetector.detect(video);
        if (barcodes.length > 0) {
          const rawValue = barcodes[0].rawValue;
          clearInterval(scanInterval); stream.getTracks().forEach(track => track.stop()); videoContainer.remove();
          document.getElementById('imei_input').value = rawValue; addImei();
        }
      } catch (err) { console.error(err); }
    }, 500);
    closeBtn.onclick = () => { clearInterval(scanInterval); stream.getTracks().forEach(track => track.stop()); videoContainer.remove(); };
  } catch (err) { alert('Camera access denied.'); }
}

// Modal Logic
function openBrandSelector() { saveTempData(); document.getElementById('customModalTitle').innerText = 'Select Brand'; document.getElementById('customModal').classList.add('open'); showBrandList(); }
function showBrandList() { document.getElementById('customModalBody').innerHTML = `<button class="btn" style="width:100%; margin-bottom:15px;" onclick="showAddBrandForm()">➕ Add New Brand</button><div>${allBrands.map(b => `<div class="search-result-item" onclick="selectBrand('${b.id}', '${esc(b.brand)}')"><b>${esc(b.brand)}</b></div>`).join('')}</div>`; }
function showAddBrandForm() { document.getElementById('customModalTitle').innerText = 'Add New Brand'; document.getElementById('customModalBody').innerHTML = `<label>Brand Name *</label><input id="addBrandInput" placeholder="Enter brand" style="margin-bottom:15px;"><button class="btn" style="width:100%;" onclick="saveNewBrand()">Save</button><button class="btn sec" style="width:100%; margin-top:10px;" onclick="showBrandList()">Back</button>`; }
function saveNewBrand() { const name = document.getElementById('addBrandInput').value.trim(); if(!name) return; allBrands.push({ id: Date.now().toString(), brand: name }); localStorage.setItem('adeel_purchase_brands', JSON.stringify(allBrands)); showBrandList(); }
function selectBrand(id, name) { selectedBrandId = id; selectedBrandName = name; selectedModelId = ''; selectedModelName = ''; closeCustomModal(); loadPurchasePage(); }

function openModelSelector() { saveTempData(); document.getElementById('customModalTitle').innerText = 'Select Model'; document.getElementById('customModal').classList.add('open'); showModelList(); }
function showModelList() { document.getElementById('customModalBody').innerHTML = `<button class="btn" style="width:100%; margin-bottom:15px;" onclick="showAddModelForm()">➕ Add New Model</button><input type="text" id="modalSearch" placeholder="Search..." oninput="filterModelList()" style="margin-bottom:10px;"><div id="modalListContainer"></div>`; renderModelList(''); }
function filterModelList() { renderModelList(document.getElementById('modalSearch').value); }
function renderModelList(q) { let filtered = allModels.filter(m => m.brand_id === selectedBrandId); if(q) filtered = filtered.filter(m => m.model.toLowerCase().includes(q.toLowerCase())); document.getElementById('modalListContainer').innerHTML = filtered.map(m => `<div class="search-result-item" onclick="selectModel('${m.id}', '${esc(m.model)}', '${esc(m.variant || '')}')"><b>${esc(m.model)}</b></div>`).join(''); }
function showAddModelForm() { document.getElementById('customModalTitle').innerText = 'Add New Model'; document.getElementById('customModalBody').innerHTML = `<label>Model Name *</label><input id="addModelInput" placeholder="e.g. iPhone 13" style="margin-bottom:10px;"><label>Variant (Optional)</label><input id="addModelVariant" placeholder="8/128" style="margin-bottom:10px;"><label>Price (Optional)</label><input id="addModelPrice" type="number" style="margin-bottom:15px;"><button class="btn" style="width:100%;" onclick="saveNewModel()">Save</button><button class="btn sec" style="width:100%; margin-top:10px;" onclick="showModelList()">Back</button>`; }
function saveNewModel() { const name = document.getElementById('addModelInput').value.trim(); const variant = document.getElementById('addModelVariant').value.trim(); const price = document.getElementById('addModelPrice').value; if(!name) return; allModels.push({ id: Date.now().toString(), brand_id: selectedBrandId, model: name, variant, price }); localStorage.setItem('adeel_purchase_models', JSON.stringify(allModels)); showModelList(); }
function selectModel(id, name, variant) { selectedModelId = id; selectedModelName = name + (variant ? ' (' + variant + ')' : ''); closeCustomModal(); loadPurchasePage(); }
function closeCustomModal() { document.getElementById('customModal').classList.remove('open'); }

function openAccountSelector() { saveTempData(); document.getElementById('accountModal').classList.add('open'); document.getElementById('accountModalBody').innerHTML = `<div class="search-result-item" onclick="selectPaymentAccount('Cash in Hand')"><b>💵 Cash in Hand</b></div>${allSuppliers.map(s => `<div class="search-result-item" onclick="selectPaymentAccount('${esc(s.name)}')"><b>${esc(s.name)}</b></div>`).join('')}`; }
function closeAccountModal() { document.getElementById('accountModal').classList.remove('open'); }
function selectPaymentAccount(name) { selectedPaymentAccount = name; closeAccountModal(); loadPurchasePage(); }

async function savePurchase() {
  const qty = +v('p_qty'); const cost = +v('p_cost'); const salePrice = +v('p_sale_price'); const date = v('p_date'); const imeisString = currentImeis.join(',');
  if(!selectedBrandId || !selectedModelId || qty <= 0 || cost <= 0 || salePrice <= 0) return alert('Fill all required fields');
  const data = { variant_id: selectedModelId, brand_name: selectedBrandName, model_name: selectedModelName, supplier_name: selectedPaymentAccount || 'Cash', quantity: qty, cost_price: cost, sale_price: salePrice, purchase_date: new Date(date).toISOString(), imei_numbers: imeisString };
  try {
    if(editPurchaseId) await supabaseClient.from('purchases').update(data).eq('id', editPurchaseId);
    else await supabaseClient.from('purchases').insert([data]);
    alert('Saved successfully!'); cancelEdit();
  } catch (e) { alert(e.message); }
}

function cancelEdit() { editPurchaseId = null; selectedBrandId = ''; selectedBrandName = ''; selectedModelId = ''; selectedModelName = ''; selectedPaymentAccount = ''; currentImeis = []; tempFormData = { date: getCurrentDateTime(), cost: '', salePrice: '', qty: '1' }; loadPurchasePage(); }
function filterHistory() { const q = document.getElementById('historySearch').value.toLowerCase(); document.querySelectorAll('#historyTable tbody tr').forEach(r => r.style.display = r.innerText.toLowerCase().includes(q) ? '' : 'none'); }
function filterReturnHistory() { const q = document.getElementById('returnHistorySearch').value.toLowerCase(); document.querySelectorAll('#returnHistoryTable tbody tr').forEach(r => r.style.display = r.innerText.toLowerCase().includes(q) ? '' : 'none'); }

// --- ACTION MENU ---
function openActionMenu(id, type) { 
  selectedRowId = id; 
  if (type === 'return') {
    selectedReturnId = id;
    document.querySelector('.action-menu-btn[onclick="editPurchase()"]').style.display = 'none';
  } else {
    selectedReturnId = null;
    document.querySelector('.action-menu-btn[onclick="editPurchase()"]').style.display = 'block';
  }
  document.getElementById('actionMenu').classList.add('open'); 
}

function closeActionMenu() { 
  document.getElementById('actionMenu').classList.remove('open'); 
  selectedRowId = null; 
  selectedReturnId = null;
}

function editPurchase() { 
  if (!selectedRowId || selectedReturnId) return; 
  const p = allPurchases.find(x => x.id == selectedRowId); if(!p) return; 
  editPurchaseId = p.id; selectedBrandName = p.brand_name; selectedBrandId = 'temp'; selectedModelName = p.model_name; selectedModelId = p.variant_id; selectedPaymentAccount = p.supplier_name; currentImeis = p.imei_numbers ? p.imei_numbers.split(',') : []; tempFormData = { date: p.purchase_date.slice(0,16), cost: p.cost_price, salePrice: p.sale_price, qty: p.quantity }; 
  closeActionMenu(); loadPurchasePage(); 
}

async function deletePurchase() { 
  if (!selectedRowId) return;
  
  if (selectedReturnId) {
    if(!confirm('Delete this return record?')) return; 
    await supabaseClient.from('purchase_returns').delete().eq('id', selectedReturnId); 
  } else {
    if(!confirm('Delete this purchase?')) return; 
    await supabaseClient.from('purchases').delete().eq('id', selectedRowId);
  }
  
  closeActionMenu(); 
  loadPurchasePage(); 
}

// Return Logic
async function searchReturnItem() {
  const imei = document.getElementById('ret_imei_input').value.trim(); if(!imei) return;
  let found = null; for(let p of allPurchases) { if(p.imei_numbers && p.imei_numbers.split(',').includes(imei)) { found = p; break; } }
  const det = document.getElementById('returnItemDetails'); const act = document.getElementById('returnActionContainer');
  if(!found) { det.style.display = 'block'; det.innerHTML = `<p style="color:red; text-align:center;">IMEI not found.</p>`; act.style.display = 'none'; return; }
  if(found.is_sold) { det.style.display = 'block'; det.innerHTML = `<p style="color:red; text-align:center; font-weight:bold;">Item is SOLD. Return Sale first.</p>`; act.style.display = 'none'; return; }
  returnItemData = found; det.style.display = 'block'; det.innerHTML = `<div style="margin-bottom:5px;"><b>Brand:</b> ${esc(found.brand_name)}</div><div style="margin-bottom:5px;"><b>Model:</b> ${esc(found.model_name)}</div><div style="margin-bottom:5px;"><b>Purchase Price:</b> ${rs(found.cost_price)}</div><div><b>Supplier:</b> ${esc(found.supplier_name)}</div>`; act.style.display = 'block';
}

async function submitReturn() {
  if(!returnItemData) return; const reason = document.getElementById('r_reason').value.trim(); if(!reason) return alert('Enter reason');
  const imei = document.getElementById('ret_imei_input').value.trim();
  try { 
    await supabaseClient.from('purchase_returns').insert([{ 
      purchase_id: returnItemData.id, 
      imei_number: imei, 
      brand_name: returnItemData.brand_name, 
      model_name: returnItemData.model_name, 
      supplier_name: returnItemData.supplier_name,
      return_amount: returnItemData.cost_price, 
      reason: reason 
    }]); 
    alert('Returned!'); 
    document.getElementById('ret_imei_input').value = ''; document.getElementById('r_reason').value = ''; document.getElementById('returnItemDetails').style.display = 'none'; document.getElementById('returnActionContainer').style.display = 'none'; loadPurchasePage(); 
  } catch(e) { alert(e.message); }
}

tempFormData.date = getCurrentDateTime();
loadPurchasePage();