if(!me) window.location.href='../index.html';
if(me.role!=='admin') window.location.href = '../dashboard.html';

let allPurchases = [];
let allReturns = [];
let availableStock = [];
let verifiedCustomers = [];
let udhaarCustomers = [];
let salesHistory = [];

let currentTab = 'invoice';
let customerType = 'walking';
let selectedCustomer = null;
let cart = []; 
let addedImeis = []; 

async function fetchData() {
  try {
    const { data: purchases } = await supabaseClient.from('purchases').select('*');
    allPurchases = purchases || [];

    const { data: returns } = await supabaseClient.from('purchase_returns').select('*');
    allReturns = returns || [];

    const { data: customers } = await supabaseClient.from('verifications').select('*');
    verifiedCustomers = customers || [];

    const { data: sales } = await supabaseClient.from('sales_records').select('*').order('created_at', { ascending: false });
    salesHistory = sales || [];

    const returnedImeis = allReturns.map(r => String(r.imei_number).trim());
    availableStock = [];

    allPurchases.forEach(p => {
      if (!p.imei_numbers) return;
      const imeis = p.imei_numbers.split(',');
      imeis.forEach(imei => {
        let cleanImei = imei.trim();
        if (!cleanImei) return;
        if (returnedImeis.includes(cleanImei)) return; 
        if (p.is_sold) return; 

        availableStock.push({
          imei: cleanImei,
          brand: p.brand_name,
          model: p.model_name,
          sale_price: p.sale_price,
          purchase_id: p.id
        });
      });
    });

  } catch (err) {
    console.error(err);
  }
}

async function loadInvoicePage() {
  await fetchData();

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
      <div class="top"><h2>Invoices</h2></div>
      
      <div class="p-tabs">
        <button class="p-tab-btn ${currentTab==='invoice'?'active':''}" onclick="switchTab('invoice')">Create Invoice</button>
        <button class="p-tab-btn ${currentTab==='sale_return'?'active':''}" onclick="switchTab('sale_return')">Sale Return</button>
      </div>

      <!-- MAIN INVOICE TAB -->
      <div style="display: ${currentTab==='invoice' ? 'block' : 'none'};">
        
        <!-- SECTION 1: Invoice Details -->
        <div class="invoice-card">
          <h3 class="section-title">Invoice Details</h3>
          
          <label>Date</label>
          <input type="date" id="inv_date" value="${new Date().toISOString().split('T')[0]}" style="margin-bottom:10px;">

          <div style="display:flex; gap:10px; align-items:flex-end;">
            <div style="flex:1;">
              <label>Customer Type</label>
              <select id="customerTypeSelect" onchange="switchCustomerType(this.value)" style="margin-bottom:10px;">
                <option value="walking" ${customerType === 'walking' ? 'selected' : ''}>Walking Customer</option>
                <option value="verification" ${customerType === 'verification' ? 'selected' : ''}>Verifications Approved</option>
                <option value="udhaar" ${customerType === 'udhaar' ? 'selected' : ''}>Udhaar Shop</option>
              </select>
            </div>
            
            <div style="flex:1;">
              ${customerType === 'walking' ? `
                <label>Contact Number</label>
                <input type="text" id="inv_contact" placeholder="03xx-xxxxxxx" style="margin-bottom:10px;">
              ` : customerType === 'verification' ? `
                <label>Verification</label>
                <button class="btn-input-like" onclick="openCustomerSelector('verification')" style="margin-bottom:10px;">
                  <span>${selectedCustomer ? esc(selectedCustomer.name) : 'Select Customer'}</span>
                  <span>▼</span>
                </button>
              ` : `
                <label>Udhaar Shop</label>
                <button class="btn-input-like" onclick="openCustomerSelector('udhaar')" style="margin-bottom:10px;">
                  <span>${selectedCustomer ? esc(selectedCustomer.name) : 'Select Shop'}</span>
                  <span>▼</span>
                </button>
              `}
            </div>
          </div>
        </div>

        <!-- SECTION 2: Add Products -->
        <div class="invoice-card">
          <h3 class="section-title">Add Products</h3>
          
          <label>Scan or Enter IMEI</label>
          <div style="display:flex; gap:10px; margin-bottom:10px;">
            <input id="inv_imei" placeholder="Enter IMEI manually" onkeydown="if(event.key === 'Enter') addImeiManually()" style="flex:1;">
            <button class="btn" onclick="addImeiManually()">➕ Add</button>
            <button class="btn sec" onclick="scanImeiInvoice()">📷 Scan</button>
          </div>

          <div id="imeiBoxContainer" style="display:flex; flex-direction:column; gap:8px; margin-bottom:15px;"></div>

          <hr style="border:0; border-top:1px dashed var(--line); margin: 15px 0;">

          <label>Select Product from Stock</label>
          <button class="btn-input-like" onclick="openProductSelector()">
            <span>-- Select Product --</span>
            <span>▼</span>
          </button>
        </div>

        <!-- SECTION 3: Billing & Payment -->
        <div class="invoice-card">
          <h3 class="section-title">Billing & Payment</h3>
          
          <div style="display:flex; justify-content:space-between; margin-bottom:10px; font-size:16px;">
            <span>Sub Total:</span>
            <b style="color:var(--pri);">Rs <span id="totalAmount">0</span></b>
          </div>

          <div style="display:flex; justify-content:space-between; margin-bottom:10px; font-size:16px; align-items:center;">
            <span>Discount:</span>
            <input type="number" id="inv_discount" value="0" oninput="calculateTotal()" style="width:100px; text-align:right; padding:8px;">
          </div>

          <div style="display:flex; justify-content:space-between; margin-bottom:15px; font-size:16px; border-bottom:1px dashed var(--line); padding-bottom:10px;">
            <span>Net Payable:</span>
            <b style="color:var(--ok); font-size:20px;">Rs <span id="netAmount">0</span></b>
          </div>

          <label>Payment Received In</label>
          <select id="inv_payment_method" style="margin-bottom:10px;">
            <option value="Cash in Hand">Cash in Hand</option>
            <option value="Bank">Bank</option>
            <option value="Jazz Cash">Jazz Cash</option>
            <option value="Easy Paisa">Easy Paisa</option>
          </select>

          <div id="cashReceivedDiv" style="display: ${customerType === 'udhaar' ? 'none' : 'block'};">
            <div style="display:flex; justify-content:space-between; margin-bottom:10px; font-size:16px; align-items:center;">
              <span>Cash Received:</span>
              <input type="number" id="cash_received" placeholder="0" oninput="calculateChange()" style="width:120px; text-align:right; padding:8px;">
            </div>
            <div style="display:flex; justify-content:space-between; margin-bottom:15px; font-size:16px;">
              <span>Change Return:</span>
              <b style="color:var(--mute);">Rs <span id="changeReturn">0</span></b>
            </div>
          </div>

          <button class="btn" style="width:100%; margin-top:15px;" onclick="saveInvoice()">Save Invoice</button>
        </div>

      </div>

      <!-- SALE RETURN TAB -->
      <div style="display: ${currentTab==='sale_return' ? 'block' : 'none'};">
        <div class="invoice-card">
          <h3 class="section-title">Sale Return</h3>
          <p style="text-align:center; color:var(--mute); padding:20px;">Sale Return ka form yahan aayega.</p>
        </div>
      </div>

      <!-- SECTION 4: Invoice History -->
      <div class="invoice-card" style="margin-top:30px;">
        <h3 class="section-title">Invoice History</h3>
        <input type="text" id="invSearch" placeholder="Search by Customer or IMEI..." oninput="renderSalesHistory()" style="margin-bottom:10px; width:100%;">
        <div class="table-container">
          <table class="data-table" id="salesTable">
            <thead>
              <tr><th>Date</th><th>Customer</th><th>Items</th><th>Amount</th><th>Method</th></tr>
            </thead>
            <tbody></tbody>
          </table>
        </div>
      </div>
    </main>
  </div>
  `;

  document.getElementById('root').innerHTML = html;
  renderImeiBoxes();
  renderSalesHistory();
}

// --- Product Selector Modal ---
function openProductSelector() {
  let modalHtml = `
    <div id="productSelectModal" class="custom-modal open" style="z-index: 10000;">
      <div class="custom-modal-content">
        <div class="custom-modal-header">
          <h2 style="margin:0; font-size:18px;">Select Product</h2>
          <button class="custom-modal-close" onclick="closeProductSelector()">×</button>
        </div>
        <div class="custom-modal-body">
          <input type="text" id="productSearch" placeholder="Search product..." oninput="renderProductList()" style="margin-bottom:15px;">
          <div id="productListContainer" style="max-height: 400px; overflow-y: auto;"></div>
        </div>
      </div>
    </div>
  `;
  document.body.insertAdjacentHTML('beforeend', modalHtml);
  renderProductList();
}

function closeProductSelector() {
  const modal = document.getElementById('productSelectModal');
  if (modal) modal.remove();
}

function renderProductList() {
  const container = document.getElementById('productListContainer');
  if (!container) return;

  const searchVal = document.getElementById('productSearch').value.toLowerCase();
  
  let grouped = {};
  availableStock.forEach(item => {
    const key = item.brand + ' ' + item.model;
    if (!grouped[key]) {
      grouped[key] = { brand: item.brand, model: item.model, imeis: [], sale_price: item.sale_price };
    }
    grouped[key].imeis.push(item.imei);
  });

  let filtered = Object.values(grouped);
  if (searchVal) {
    filtered = filtered.filter(p => p.brand.toLowerCase().includes(searchVal) || p.model.toLowerCase().includes(searchVal));
  }

  if (filtered.length === 0) {
    container.innerHTML = '<p style="text-align:center; color:var(--mute);">No products in stock.</p>';
    return;
  }

  container.innerHTML = filtered.map(p => `
    <div class="search-result-item" onclick="selectProductFromModal('${esc(p.brand)}', '${esc(p.model)}', ${p.sale_price})">
      <div>
        <b>${esc(p.brand)} ${esc(p.model)}</b><br>
        <small style="color:var(--mute);">Stock: ${p.imeis.length} units available</small>
      </div>
      <b style="color:var(--pri);">Rs ${p.sale_price}</b>
    </div>
  `).join('');
}

function selectProductFromModal(brand, model, price) {
  const availableImei = availableStock.find(item => 
    item.brand === brand && item.model === model && !addedImeis.includes(item.imei)
  );

  if (!availableImei) {
    alert('No more stock available for this product (all added).');
    return;
  }

  addImeiToCart(availableImei);
  closeProductSelector();
}

// --- IMEI Logic ---
function addImeiManually() {
  const imeiInput = document.getElementById('inv_imei');
  const imei = imeiInput.value.trim();
  if (!imei) return;

  const stockItem = availableStock.find(s => s.imei === imei);
  if (!stockItem) {
    alert('IMEI not found in available stock!');
    imeiInput.value = '';
    return;
  }

  addImeiToCart(stockItem);
  imeiInput.value = '';
  imeiInput.focus();
}

function addImeiToCart(item) {
  if (addedImeis.includes(item.imei)) {
    alert('This IMEI is already added.');
    return;
  }

  cart.push({ ...item, custom_price: item.sale_price }); 
  addedImeis.push(item.imei);
  renderImeiBoxes();
}

function renderImeiBoxes() {
  const container = document.getElementById('imeiBoxContainer');
  if (!container) return;

  if (cart.length === 0) {
    container.innerHTML = '<p style="color:var(--mute); text-align:center; padding:10px;">No items added yet.</p>';
    calculateTotal();
    return;
  }

  container.innerHTML = cart.map((item, index) => `
    <div style="display:flex; justify-content:space-between; align-items:center; background:#fff; border:1px solid var(--line); padding:10px; border-radius:8px;">
      <div style="flex:1;">
        <b style="font-size:14px;">${esc(item.brand)} ${esc(item.model)}</b><br>
        <small style="color:var(--mute); font-family:monospace;">IMEI: ${esc(item.imei)}</small>
      </div>
      <div style="display:flex; align-items:center; gap:10px;">
        <div style="display:flex; flex-direction:column;">
          <small style="color:var(--mute); font-size:10px; text-align:right;">Price</small>
          <input type="number" value="${item.custom_price}" oninput="updatePrice(${index}, this.value)" style="width:80px; text-align:right; padding:5px; font-weight:bold; color:var(--pri);">
        </div>
        <button onclick="removeImeiFromCart(${index})" style="background:#fee2e2; color:#ef4444; border:none; width:28px; height:28px; border-radius:50%; cursor:pointer; font-weight:bold; display:flex; align-items:center; justify-content:center;">×</button>
      </div>
    </div>
  `).join('');
  calculateTotal();
}

function updatePrice(index, newPrice) {
  cart[index].custom_price = Number(newPrice) || 0;
  calculateTotal();
}

function removeImeiFromCart(index) {
  const removedItem = cart[index];
  cart.splice(index, 1);
  addedImeis = addedImeis.filter(i => i !== removedItem.imei);
  renderImeiBoxes();
}

function scanImeiInvoice() {
  alert('Scanner function will be added soon. (For now, type IMEI manually)');
}

// --- Calculations & Save ---
function calculateTotal() {
  const total = cart.reduce((sum, item) => sum + Number(item.custom_price), 0);
  const discount = Number(document.getElementById('inv_discount').value) || 0;
  const net = total - discount;
  
  document.getElementById('totalAmount').innerText = total.toLocaleString('en-US');
  document.getElementById('netAmount').innerText = net.toLocaleString('en-US');
  
  calculateChange(); 
}

function calculateChange() {
  const net = Number(document.getElementById('netAmount').innerText.replace(/,/g, '')) || 0;
  const cashReceived = Number(document.getElementById('cash_received').value) || 0;
  const change = cashReceived - net;
  
  const changeEl = document.getElementById('changeReturn');
  if (changeEl) {
    changeEl.innerText = change > 0 ? change.toLocaleString('en-US') : '0';
  }
}

function switchTab(tab) { currentTab = tab; loadInvoicePage(); }
function switchCustomerType(type) { customerType = type; selectedCustomer = null; loadInvoicePage(); }

function openCustomerSelector(type) {
  document.getElementById('customerModal').classList.add('open');
  let html = '';
  if (type === 'verification') {
    html = verifiedCustomers.map(c => `
      <div class="search-result-item" onclick="selectCustomer('${c.id}', '${esc(c.name)}', '${esc(c.phone || c.contact || '')}')">
        <b>${esc(c.name)}</b>
        <small>${esc(c.phone || c.contact || 'No contact')}</small>
      </div>
    `).join('') || '<p style="text-align:center; color:var(--mute);">No approved customers found.</p>';
  } else {
    html = udhaarCustomers.map(c => `
      <div class="search-result-item" onclick="selectCustomer('${c.id}', '${esc(c.name)}', '')">
        <b>${esc(c.name)}</b>
      </div>
    `).join('') || '<p style="text-align:center; color:var(--mute);">No Udhaar shops found.</p>';
  }
  document.getElementById('customerModalBody').innerHTML = html;
}
function closeCustomerModal() { document.getElementById('customerModal').classList.remove('open'); }
function selectCustomer(id, name, phone) {
  selectedCustomer = { id: id, name: name, phone: phone };
  closeCustomerModal();
  loadInvoicePage();
}

function renderSalesHistory() {
  const tbody = document.querySelector('#salesTable tbody');
  if (!tbody) return;
  const q = document.getElementById('invSearch') ? document.getElementById('invSearch').value.toLowerCase() : '';
  const filtered = salesHistory.filter(s => {
    if(!q) return true;
    return (s.customer_name + ' ' + (s.imei_numbers || '')).toLowerCase().includes(q);
  });

  tbody.innerHTML = filtered.map(s => `
    <tr>
      <td>${new Date(s.created_at).toLocaleDateString('en-GB')}</td>
      <td>${esc(s.customer_name)}</td>
      <td><small>${esc(s.items_description || '')}</small></td>
      <td><b>Rs ${s.net_amount}</b></td>
      <td>${esc(s.payment_method || 'Cash')}</td>
    </tr>
  `).join('') || '<tr><td colspan="5" style="text-align:center; color:var(--mute);">No sales found.</td></tr>';
}

async function saveInvoice() {
  if (cart.length === 0) return alert('Please add at least one item.');

  let customerName = '', customerContact = '';
  if (customerType === 'walking') {
    customerContact = document.getElementById('inv_contact').value.trim();
    if (!customerContact) return alert('Customer contact number is required.');
    customerName = 'Walk-in Customer';
  } else if (customerType === 'verification') {
    if (!selectedCustomer) return alert('Please select a Verified Customer.');
    customerName = selectedCustomer.name; customerContact = selectedCustomer.phone;
  } else if (customerType === 'udhaar') {
    if (!selectedCustomer) return alert('Please select an Udhaar Shop.');
    customerName = selectedCustomer.name; customerContact = '';
  }

  const discount = Number(document.getElementById('inv_discount').value) || 0;
  const total = cart.reduce((sum, item) => sum + Number(item.custom_price), 0);
  const net = total - discount;
  const paymentMethod = document.getElementById('inv_payment_method').value;
  const itemsDesc = cart.map(i => `${i.brand} ${i.model} (${i.imei})`).join(', ');
  const imeiString = cart.map(i => i.imei).join(',');

  const invoiceData = {
    user_id: me.id, // Yahan admin ki ID save ho rahi hai
    customer_name: customerName, 
    customer_contact: customerContact,
    customer_id: (customerType !== 'walking') ? selectedCustomer.id : null,
    items_description: itemsDesc, 
    imei_numbers: imeiString,
    total_amount: total, 
    discount: discount, 
    net_amount: net,
    payment_type: (customerType === 'udhaar') ? 'Udhaar' : 'Cash',
    payment_method: paymentMethod,
    status: (customerType === 'udhaar') ? 'Unpaid' : 'Paid',
    created_at: new Date().toISOString()
  };

  try {
    const { error: invError } = await supabaseClient.from('sales_records').insert([invoiceData]);
    if (invError) throw invError;
    
    for (let item of cart) {
       await supabaseClient.from('purchases').update({ is_sold: true }).eq('id', item.purchase_id);
    }
    
    if (customerType === 'walking' || customerType === 'verification') {
       await supabaseClient.from('cashbook').insert([{
         type: 'In', 
         amount: net, 
         description: `Sale Invoice - ${itemsDesc}`,
         date: new Date().toISOString(), 
         account_type: paymentMethod
       }]);
    } else if (customerType === 'udhaar') {
       console.log("Udhaar Ledger Entry: " + net);
    }
    
    alert('Invoice saved successfully!');
    cart = []; 
    addedImeis = []; 
    selectedCustomer = null;
    loadInvoicePage();
    
  } catch (err) {
    alert('Error saving invoice: ' + err.message);
  }
}

loadInvoicePage();