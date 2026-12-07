// POS Global Logic (Theme, Settings, Supabase Init)

// --- 1. SUPABASE INITIALIZATION ---
const SUPABASE_URL = 'https://nqihowxdrvpyalctwbc.supabase.co'; 
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5xaWhvd2RydnB5YWxjdHdiYyIsInJvbGUiOiJhbm9uIiwiaWF0IjoxNzkxMzY3NTUyLCJleHAiOjIxMDY5NDM1NTJ9.2PQ_F3jjjHo0iylNpvOb7RnDQNwNl-gT7IvIJDsTUwQ';

const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// Global Data Object
const D = {
  settings: {},
  cashbook: []
};

// --- 2. LOAD SETTINGS & APP DATA ---
document.addEventListener('DOMContentLoaded', async () => {
  applyGlobalSettings();
  await loadGlobalData();
});

function applyGlobalSettings() {
  let settings = {};
  try {
    settings = JSON.parse(localStorage.getItem('adeel_settings')) || {};
    D.settings = settings;
  } catch (e) {}

  // CSS variables set karo
  document.documentElement.style.setProperty('--head-case', settings.headCase || 'none');
  document.documentElement.style.setProperty('--head-color', settings.headColor || '#000000');
  document.documentElement.style.setProperty('--th-color', settings.thColor || '#334155');
  document.documentElement.style.setProperty('--hfs', (settings.hfs || 22) + 'px');
  document.documentElement.style.setProperty('--sfs', (settings.sfs || 18) + 'px');
  document.documentElement.style.setProperty('--lfs', (settings.lfs || 13) + 'px');
  document.documentElement.style.setProperty('--fs', (settings.fs || 15) + 'px');
  document.documentElement.style.setProperty('--nfs', (settings.nfs || 15) + 'px');
  
  if (settings.themeColor) {
    document.documentElement.style.setProperty('--pri', settings.themeColor);
  }
}

async function loadGlobalData() {
  try {
    const { data: cash } = await supabaseClient.from('cashbook').select('*');
    D.cashbook = cash || [];
  } catch (err) {
    console.log("Cashbook fetch error:", err);
  }
}

// --- 3. HELPERS ---
function esc(str) {
  if (!str) return '';
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function v(id) {
  const el = document.getElementById(id);
  return el ? el.value : '';
}

function rs(amount) {
  if (!amount) return '0';
  return Number(amount).toLocaleString('en-US');
}