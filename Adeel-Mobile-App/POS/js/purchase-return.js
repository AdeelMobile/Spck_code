if(!me) window.location.href='../index.html';
if(me.role!=='admin') window.location.href = '../dashboard.html';

let allPurchases = [];
let allReturns = [];
let returnItemData = null;

async function fetchData() {
  try {
    const { data: purchases } = await supabaseClient.from('purchases').select('*').order('purchase_date', { ascending: false });
    allPurchases = purchases || [];

    const { data: returns } = await supabaseClient.from('purchase_returns').select('*').order('return_date', { ascending: false });
    allReturns = returns || [];
  } catch (err) {
    console.error(err);
  }
}

async function loadReturnPage(){
  await fetchData();
  
  let returnHistoryHtml = allReturns.map(r => {
    return `<tr>
      <td>${new Date(r.return_date).toLocaleDateString('en-GB')}</td>
      <td>${esc(r.brand_name)}</td>
      <td>${esc(r.model_name)}</td>
      <td>${esc(r.imei_number)}</td>
      <td>${rs(r.return_amount)}</td>
      <td>${esc(r.reason)}</td>
    </tr>`;
  }).join('') || '<tr><td colspan="6" style="text-align:center; color:var(--mute);">No returns yet.</td></tr>';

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
      <div class="top"><h2>Purchase Return</h2></div>
      
      <div class="p-panel">
        <h3 class="section-title">Return Item</h3>
        
        <label>Scan / Enter IMEI</label>
        <div style="display:flex; gap:10px; margin-bottom:15px;">
          <input id="ret_imei_input" placeholder="Enter IMEI to search" onkeydown="if(event.key === 'Enter') searchReturnItem()" style="flex:1;">
          <button class="btn" onclick="searchReturnItem()">🔍 Search</button>
        </div>

        <div id="returnItemDetails" style="display:none; background:#f8fafc; padding:15px; border-radius:10px; border:1px solid var(--line); margin-bottom:15px;"></div>

        <div id="returnActionContainer" style="display:none;">
          <label>Reason for Return</label>
          <input id="r_reason" placeholder="e.g. Faulty Display" style="margin-bottom:15px;">
          <button class="btn" id="btnSubmitReturn" style="width:100%;" onclick="submitReturn()">Return Item</button>
        </div>
      </div>

      <div>
        <h3 class="section-title" style="margin-top:40px;">Return History</h3>
        <input type="text" id="returnHistorySearch" placeholder="Search returns..." oninput="filterReturnHistory()" style="margin-bottom:15px; width:100%; padding:12px; border-radius:10px; border:1px solid var(--line);">
        
        <div class="table-container" style="margin-bottom:20px;">
          <table class="data-table" id="returnHistoryTable">
            <thead>
              <tr><th>Date</th><th>Brand</th><th>Model</th><th>IMEI</th><th>Amount</th><th>Reason</th></tr>
            </thead>
            <tbody>${returnHistoryHtml}</tbody>
          </table>
        </div>
      </div>
    </main>
  </div>
  `;

  document.getElementById('root').innerHTML = html;
}

function filterReturnHistory() { 
  const q = document.getElementById('returnHistorySearch').value.toLowerCase(); 
  document.querySelectorAll('#returnHistoryTable tbody tr').forEach(r => r.style.display = r.innerText.toLowerCase().includes(q) ? '' : 'none'); 
}

async function searchReturnItem() {
  const imei = document.getElementById('ret_imei_input').value.trim(); 
  if(!imei) return;
  
  let found = null; 
  for(let p of allPurchases) { 
    if(p.imei_numbers && p.imei_numbers.split(',').includes(imei)) { 
      found = p; 
      break; 
    } 
  }
  
  const det = document.getElementById('returnItemDetails'); 
  const act = document.getElementById('returnActionContainer');
  
  if(!found) { 
    det.style.display = 'block'; 
    det.innerHTML = `<p style="color:var(--bad); text-align:center; margin:0;">IMEI not found in purchase records.</p>`; 
    act.style.display = 'none'; 
    return; 
  }
  
  if(found.is_sold) { 
    det.style.display = 'block'; 
    det.innerHTML = `<p style="color:var(--bad); text-align:center; font-weight:bold; margin:0;">This item is already SOLD.</p><p style="text-align:center; font-size:12px; color:var(--mute); margin-top:5px;">Please process Sale Return first.</p>`; 
    act.style.display = 'none'; 
    return; 
  }
  
  returnItemData = found; 
  det.style.display = 'block'; 
  det.innerHTML = `
    <div style="display:flex; justify-content:space-between; margin-bottom:5px;">
      <span style="font-weight:600; color:var(--mute);">Brand:</span>
      <span style="font-weight:700;">${esc(found.brand_name)}</span>
    </div>
    <div style="display:flex; justify-content:space-between; margin-bottom:5px;">
      <span style="font-weight:600; color:var(--mute);">Model:</span>
      <span style="font-weight:700;">${esc(found.model_name)}</span>
    </div>
    <div style="display:flex; justify-content:space-between; margin-bottom:5px;">
      <span style="font-weight:600; color:var(--mute);">Purchase Price:</span>
      <span style="font-weight:700; color:var(--pri);">${rs(found.cost_price)}</span>
    </div>
    <div style="display:flex; justify-content:space-between;">
      <span style="font-weight:600; color:var(--mute);">Supplier:</span>
      <span style="font-weight:700;">${esc(found.supplier_name)}</span>
    </div>
  `; 
  act.style.display = 'block';
}

async function submitReturn() {
  if(!returnItemData) return; 
  const reason = document.getElementById('r_reason').value.trim(); 
  if(!reason) return alert('Please enter a reason');
  
  const imei = document.getElementById('ret_imei_input').value.trim();
  try { 
    await supabaseClient.from('purchase_returns').insert([{ 
      purchase_id: returnItemData.id, 
      imei_number: imei, 
      brand_name: returnItemData.brand_name, 
      model_name: returnItemData.model_name, 
      return_amount: returnItemData.cost_price, 
      reason: reason 
    }]); 
    
    alert('Item returned successfully!'); 
    
    document.getElementById('ret_imei_input').value = ''; 
    document.getElementById('r_reason').value = ''; 
    document.getElementById('returnItemDetails').style.display = 'none'; 
    document.getElementById('returnActionContainer').style.display = 'none'; 
    
    loadReturnPage(); 
  } catch(e) { 
    alert(e.message); 
  }
}

loadReturnPage();