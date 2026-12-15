// ==========================================
// 2. PRODUCTS FETCH & RENDER (FINAL FAST VERSION)
// ==========================================

async function loadProductsFromSupabase() {
  const grid = document.getElementById('productGrid');
  if (!grid) return;
  
  // --- WhatsApp Number Setup ---
  let ownerPhone = '';
  const urlParams = new URLSearchParams(window.location.search);
  let agentUsername = urlParams.get('user') || sessionStorage.getItem('agentUsername');
  
  if (agentUsername && typeof supabaseClient !== 'undefined') {
    try {
      const { data, error } = await supabaseClient
        .from('users')
        .select('contact')
        .ilike('login_username', agentUsername.trim())
        .single();
      
      if (!error && data && data.contact) {
        ownerPhone = data.contact.replace(/\D/g, '');
        if (ownerPhone.startsWith('0')) {
          ownerPhone = '92' + ownerPhone.substring(1);
        } else if (ownerPhone.startsWith('3')) {
          ownerPhone = '92' + ownerPhone;
        }
      }
    } catch (err) {
      console.log("Agent phone fetch error:", err);
    }
  }
  
  if (!ownerPhone) {
    ownerPhone = '923214265688';
  }
  
  // Floating WhatsApp Button
  if (!document.getElementById('globalWaBtn')) {
    const waBtn = document.createElement('a');
    waBtn.id = 'globalWaBtn';
    waBtn.href = 'https://wa.me/' + ownerPhone + '?text=' + encodeURIComponent('Assalam o Alaikum, mujhe products ke baare mein information chahiye.');
    waBtn.target = '_blank';
    waBtn.innerHTML = `<svg width="28" height="28" fill="currentColor" viewBox="0 0 24 24"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>`;
    document.body.appendChild(waBtn);
  }
  
  grid.style.backgroundColor = '#f8fafc';
  grid.style.padding = '15px';
  grid.style.borderRadius = '15px';
  
  if (!supabaseClient) {
    grid.innerHTML = '<p style="text-align:center; color:var(--bad); grid-column: span 2;">Database connection error. Please refresh.</p>';
    return;
  }
  
  // --- SKELETON LOADING ---
  grid.innerHTML = Array(4).fill(0).map(() => `
    <div class="p-card" style="animation: pulse 1.5s infinite;">
      <div style="height:120px; background:#e2e8f0; border-radius:8px; margin-bottom:8px;"></div>
      <div style="height:14px; background:#e2e8f0; border-radius:4px; margin-bottom:6px;"></div>
      <div style="height:20px; background:#e2e8f0; border-radius:4px; width:60%;"></div>
    </div>
  `).join('');
  
  // --- 24 HOUR CACHE ---
  const CACHE_KEY = 'am_products_cache';
  const CACHE_TIME = 24 * 60 * 60 * 1000;
  let cachedData = null;
  
  try {
    const cached = JSON.parse(localStorage.getItem(CACHE_KEY));
    if (cached && (Date.now() - cached.timestamp < CACHE_TIME)) {
      cachedData = cached;
    }
  } catch (e) {}
  
  let brandsData, models, variants;
  
  if (cachedData) {
    brandsData = cachedData.brands;
    models = cachedData.models;
    variants = cachedData.variants;
  } else {
    try {
      const [brandsRes, modelsRes, variantsRes] = await Promise.all([
        supabaseClient.from('brands').select('id, brand, logo_url').eq('is_active', true),
        supabaseClient.from('models').select('id, brand_id, model'),
        supabaseClient.from('variants').select('*')
      ]);
      
      brandsData = brandsRes.data;
      models = modelsRes.data;
      variants = variantsRes.data;
      
      if (!variants || !models || !brandsData) {
        grid.innerHTML = '<p style="text-align:center; color:var(--mute); grid-column: span 2;">No data found.</p>';
        return;
      }
      
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify({
          timestamp: Date.now(),
          brands: brandsData,
          models: models,
          variants: variants
        }));
      } catch (e) {}
      
    } catch (err) {
      console.error(err);
      grid.innerHTML = '<p style="text-align:center; color:var(--bad); grid-column: span 2;">Error loading data.</p>';
      return;
    }
  }
  
  // --- RENDER ---
  allBrands = brandsData;
  renderBrandButtons();
  
  variants.sort((a, b) => (a.price || 0) - (b.price || 0));
  
  let html = '';
  let count = 0;
  
  const advLow = D.settings.advLow || 20;
  const advHigh = D.settings.advHigh || 30;
  const mark3 = D.settings.mark3 || 15;
  const mark6 = D.settings.mark6 || 27;
  const mark9 = D.settings.mark9 || 37;
  
  variants.forEach(v => {
    const model = models.find(m => m.id === v.model_id);
    if (!model) return;
    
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
    const pData = JSON.stringify(v).replace(/"/g, '&quot;');
    
    let imageHtml = v.image_link ? `<img src="${v.image_link}" alt="${esc(pName)}" loading="lazy" onerror="this.style.display='none'; this.parentElement.innerHTML='<div style=\\'font-size:24px\\'>📱</div>';" />` : `<div style="font-size:24px;">📱</div>`;
    
    let brandLogoHtml = brand.logo_url ? `<img src="${brand.logo_url}" class="brand-logo-corner" onerror="this.style.display='none';" />` : '';
    
    html += `<div class="p-card" data-name="${esc(pName)}" data-price="${price}" data-brand="${esc(brand.brand)}" onclick="showSpecs(${pData})" style="cursor:pointer; position: relative;">
      
      ${brandLogoHtml}
      <div class="p-brand" style="text-align: center; margin-top: 2px;">${esc(brand.brand)}</div>
      <div class="p-img">${imageHtml}</div>
      
      <div class="p-info" style="flex: 1; display: flex; flex-direction: column;">
        
        <div class="p-title-box">
          <div class="p-title">${esc(pName)}</div>
          <div class="p-variant">${esc(pVariant)}</div>
        </div>
        
        <div class="p-price-box">
          <div class="p-price-row">
            <div><span class="currency">Rs</span> <span class="amount">${rs(price).replace('Rs ', '').replace('Rs', '')}</span></div>
          </div>
          <div class="p-advance-row">
            <div><span class="currency green">Rs</span> <span class="amount green">${rs(advance).replace('Rs ', '').replace('Rs', '')}</span></div>
            <span class="advance-label">Advance<br>(${advancePct}%)</span>
          </div>
        </div>

        <div class="p-installments">
          <div class="p-inst-item inst-3m"><span>3 Months</span><span class="val">${rs(m3)}</span></div>
          <div class="p-inst-item inst-6m"><span>6 Months</span><span class="val">${rs(m6)}</span></div>
          <div class="p-inst-item inst-9m"><span>9 Months</span><span class="val">${rs(m9)}</span></div>
        </div>

        <div class="p-actions" onclick="event.stopPropagation()">
          <button class="btn-action" onclick="showVerifyForm(${pData})">
            <svg viewBox="0 0 24 24"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path><polyline points="9 12 11 14 15 10"></polyline></svg>
            Verification
          </button>
        </div>
        
      </div>
    </div>`;
  });
  
  if (count === 0) {
    grid.innerHTML = '<p style="text-align:center; color:var(--mute); grid-column: span 2;">No products available.</p>';
  } else {
    grid.innerHTML = html;
  }
}