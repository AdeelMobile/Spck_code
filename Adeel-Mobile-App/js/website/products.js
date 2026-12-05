// ==========================================
// 2. PRODUCTS FETCH & RENDER (2 Columns Mobile)
// ==========================================

async function loadProductsFromSupabase() {
  const grid = document.getElementById('productGrid');
  if (!grid) return;

  // Grid Background
  grid.style.backgroundColor = '#f8fafc'; 
  grid.style.padding = '15px';
  grid.style.borderRadius = '15px';

  if (!supabaseClient) {
    grid.innerHTML = '<p style="text-align:center; color:var(--bad); grid-column: span 2;">Database connection error. Please refresh.</p>';
    return;
  }

  grid.innerHTML = '<p style="text-align:center; color:var(--mute); grid-column: span 2;">Loading products...</p>';

  try {
    // Yahan 'logo_url' fetch kiya ja raha hai
    const { data: brandsData } = await supabaseClient.from('brands').select('id, brand, logo_url').eq('is_active', true);
    const { data: models } = await supabaseClient.from('models').select('id, brand_id, model');
    const { data: variants } = await supabaseClient.from('variants').select('*');

    if (!variants || !models || !brandsData) {
      grid.innerHTML = '<p style="text-align:center; color:var(--mute); grid-column: span 2;">No data found.</p>';
      return;
    }

    allBrands = brandsData;
    renderBrandButtons(); 

    // --- SORTING (Low to High) ---
    variants.sort((a, b) => (a.price || 0) - (b.price || 0));
    // ------------------------------

    let html = '';
    let count = 0;

    const advLow = D.settings.advLow || 20;   
    const advHigh = D.settings.advHigh || 30; 
    const mark3 = D.settings.mark3 || 15;
    const mark6 = D.settings.mark6 || 27;
    const mark9 = D.settings.mark9 || 37;

    variants.forEach(v => {
      const model = models.find(m => m.id === v.model_id);
      if(!model) return; 

      const brand = brandsData.find(b => b.id === model.brand_id);
      if (!brand || v.show_website === false) return; 

      count++;
      const price = v.price || 0;
      
      let advancePct = (price < 60000) ? advLow : advHigh;
      const advance = price * (advancePct / 100);
      
      const total3 = price + (price * mark3 / 100);
      const total6 = price + (price * mark6 / 100);
      const total9 = price + (price * mark9 / 100);

      const m3 = Math.round((total3 - advance) / 3);
      const m6 = Math.round((total6 - advance) / 6);
      const m9 = Math.round((total9 - advance) / 9);
      
      const pName = model.model;
      const pVariant = v.variant;
      const msg = encodeURIComponent('Hello, I want to book ' + brand.brand + ' ' + pName);
      const pData = JSON.stringify(v).replace(/"/g, '&quot;');

      let imageHtml = v.image_link ? `<img src="${v.image_link}" alt="${esc(pName)}" onerror="this.style.display='none'; this.parentElement.innerHTML='<div style=\\'font-size:24px\\'>📱</div>';" />` : `<div style="font-size:24px;">📱</div>`;

      // Logo Image (Agar Supabase mein logo_url mojood hai tabhi show hoga)
      let brandLogoHtml = brand.logo_url ? `<img src="${brand.logo_url}" class="brand-logo-corner" onerror="this.style.display='none';" />` : '';

      // --- UPDATED HTML STRUCTURE WITH CORNER LOGO ---
      html += `<div class="p-card" data-name="${esc(pName)}" data-price="${price}" data-brand="${esc(brand.brand)}" onclick="showSpecs(${pData})" style="cursor:pointer; position: relative;">
        
        <!-- Brand Logo (Top Left Corner) -->
        ${brandLogoHtml}
        
        <!-- Brand Name (Center) -->
        <div class="p-brand" style="text-align: center; margin-top: 2px;">${esc(brand.brand)}</div>
        
        <div class="p-img">${imageHtml}</div>
        
        <div class="p-info" style="flex: 1; display: flex; flex-direction: column;">
          
          <!-- Title Area -->
          <div class="p-title-box">
            <div class="p-title">${esc(pName)}</div>
            <div class="p-variant">${esc(pVariant)}</div>
          </div>
          
          <!-- Price Box -->
          <div class="p-price-box">
            <div class="p-price-row">
              <div><span class="currency">Rs</span> <span class="amount">${rs(price).replace('Rs ', '').replace('Rs', '')}</span></div>
            </div>
            <div class="p-advance-row">
              <div><span class="currency green">Rs</span> <span class="amount green">${rs(advance).replace('Rs ', '').replace('Rs', '')}</span></div>
              <span class="advance-label">Advance<br>(${advancePct}%)</span>
            </div>
          </div>

          <!-- Installments -->
          <div class="p-installments">
            <div class="p-inst-item inst-3m">
              <span>3 Months</span>
              <span class="val">${rs(m3)}</span>
            </div>
            <div class="p-inst-item inst-6m">
              <span>6 Months</span>
              <span class="val">${rs(m6)}</span>
            </div>
            <div class="p-inst-item inst-9m">
              <span>9 Months</span>
              <span class="val">${rs(m9)}</span>
            </div>
          </div>

          <!-- Buttons -->
          <div class="p-actions" onclick="event.stopPropagation()">
            <button class="btn-action" onclick="showVerifyForm(${pData})">Verification</button>
            <a class="btn-wa" href="https://wa.me/?text=${msg}" target="_blank">Order on WhatsApp</a>
          </div>
          
        </div>
      </div>`;
    });

    if(count === 0) {
       grid.innerHTML = '<p style="text-align:center; color:var(--mute); grid-column: span 2;">No products available.</p>';
    } else {
       grid.innerHTML = html;
    }

  } catch (err) {
    console.error(err);
    grid.innerHTML = '<p style="text-align:center; color:var(--bad); grid-column: span 2;">Error loading data.</p>';
  }
}