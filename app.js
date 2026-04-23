// === ХРАНИЛИЩЕ ДАННЫХ ===
const STORAGE_KEY = 'treker_pro_data';
const TOTAL_KEY = 'treker_pro_total';

let config = {
    packPrice: 350,
    pucksInPack: 20,
    mgPerPuck: 16,
    weight: 70
};

let today = getToday();
let snusCount = 0;
let cigCount = 0;
let alcoholMl = 0;
let alcoholGrams = 0;
let lastSnusTime = null;
let packHistory = []; // [{ date: '01.01.2024', price: 350, pucks: 20 }]

// === УСТАНОВКА PWA ===
let deferredPrompt;

window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    document.getElementById('install-btn').classList.remove('hidden');
});

window.addEventListener('appinstalled', () => {
    document.getElementById('install-btn').classList.add('hidden');
    deferredPrompt = null;
    showToast('✅ Приложение установлено!');
});

function installApp() {
    if (deferredPrompt) {
        deferredPrompt.prompt();
        deferredPrompt.userChoice.then((result) => {
            deferredPrompt = null;
            document.getElementById('install-btn').classList.add('hidden');
        });
    } else {
        showToast('Используйте меню браузера → "На главный экран"');
    }
}

// === ЗАГРУЗКА И СОХРАНЕНИЕ ===
function loadData() {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    if (saved.config) config = { ...config, ...saved.config };

    today = getToday();
    if (saved.day === today) {
        snusCount = saved.snusCount || 0;
        cigCount = saved.cigCount || 0;
        alcoholMl = saved.alcoholMl || 0;
        alcoholGrams = saved.alcoholGrams || 0;
        lastSnusTime = saved.lastSnusTime || null;
    } else {
        snusCount = 0; cigCount = 0; alcoholMl = 0; alcoholGrams = 0; lastSnusTime = null;
    }
    packHistory = saved.packHistory || [];
    fillSettingsForm();
    updateUI();
    renderPackHistory();
}

function saveData() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
        day: today,
        snusCount, cigCount, alcoholMl, alcoholGrams, lastSnusTime,
        packHistory, config
    }));
    updateTotalStats();
}

function updateTotalStats() {
    let total = JSON.parse(localStorage.getItem(TOTAL_KEY) || '{}');
    total.snus = (total.snus || 0) + snusCount;
    total.cigs = (total.cigs || 0) + cigCount;
    total.alcMl = (total.alcMl || 0) + alcoholMl;
    total.cost = (total.cost || 0) + (config.packPrice / config.pucksInPack) * snusCount + cigCount * 9;
    total.nicotine = (total.nicotine || 0) + snusCount * config.mgPerPuck + cigCount;
    localStorage.setItem(TOTAL_KEY, JSON.stringify(total));
}

// === ДЕЙСТВИЯ ===
function addSnus() {
    snusCount++;
    lastSnusTime = new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
    saveData();
    updateUI();
    showToast(`✅ Закинул в ${lastSnusTime}`);
}

function addCig() {
    cigCount++;
    saveData();
    updateUI();
    showToast('🚬 +1 сигарета');
}

function addAlcohol(ml, percent) {
    alcoholMl += ml;
    alcoholGrams += ml * (percent / 100) * 0.8;
    saveData();
    updateUI();
    showToast(`🍷 +${ml} мл ${percent}%`);
}

function buyPack() {
    const now = new Date();
    const dateStr = now.getDate().toString().padStart(2,'0') + '.' + (now.getMonth()+1).toString().padStart(2,'0') + '.' + now.getFullYear();
    packHistory.push({ date: dateStr, price: config.packPrice, pucks: config.pucksInPack });
    saveData();
    renderPackHistory();
    showToast('🛒 Пачка записана!');
}

function deletePack(index) {
    packHistory.splice(index, 1);
    saveData();
    renderPackHistory();
    showToast('🗑 Запись удалена');
}

function resetDay() {
    if (confirm('Сбросить счётчики сегодняшнего дня?')) {
        snusCount = 0; cigCount = 0; alcoholMl = 0; alcoholGrams = 0; lastSnusTime = null;
        today = getToday();
        saveData();
        updateUI();
        showToast('🔄 Новый день!');
    }
}

function resetAll() {
    if (confirm('Удалить ВСЕ данные безвозвратно?')) {
        localStorage.removeItem(STORAGE_KEY);
        localStorage.removeItem(TOTAL_KEY);
        snusCount = 0; cigCount = 0; alcoholMl = 0; alcoholGrams = 0;
        lastSnusTime = null; packHistory = [];
        updateUI();
        renderPackHistory();
        showToast('🗑 Всё удалено');
    }
}

// === НАСТРОЙКИ ===
function fillSettingsForm() {
    document.getElementById('input-pack-price').value = config.packPrice;
    document.getElementById('input-pack-pucks').value = config.pucksInPack;
    document.getElementById('input-pack-mg').value = config.mgPerPuck;
    document.getElementById('input-weight').value = config.weight;
}

function updateConfig() {
    config.packPrice = parseInt(document.getElementById('input-pack-price').value) || config.packPrice;
    config.pucksInPack = parseInt(document.getElementById('input-pack-pucks').value) || config.pucksInPack;
    config.mgPerPuck = parseInt(document.getElementById('input-pack-mg').value) || config.mgPerPuck;
    config.weight = parseInt(document.getElementById('input-weight').value) || config.weight;
}

function saveSettings() {
    updateConfig();
    saveData();
    updateUI();
    showToast('💾 Настройки сохранены');
}

// === ИНТЕРФЕЙС ===
function updateUI() {
    document.getElementById('snus-count').textContent = snusCount;
    document.getElementById('snus-nicotine').textContent = (snusCount * config.mgPerPuck) + ' мг';
    document.getElementById('snus-cost').textContent = Math.round((config.packPrice / config.pucksInPack) * snusCount) + ' ₽';
    document.getElementById('snus-time').textContent = lastSnusTime ? 'Последний: ' + lastSnusTime : '';

    document.getElementById('cig-count').textContent = cigCount;
    document.getElementById('alc-volume').textContent = alcoholMl + ' мл';
    document.getElementById('alc-desc').textContent = alcoholGrams.toFixed(1) + ' г чистого спирта';

    const totalCost = (config.packPrice / config.pucksInPack) * snusCount + cigCount * 9;
    document.getElementById('stat-total-cost').textContent = Math.round(totalCost) + ' ₽';
    document.getElementById('stat-nicotine-all').textContent = (snusCount * config.mgPerPuck + cigCount) + ' мг';
    const promille = Math.max(0, (alcoholGrams / (config.weight * 0.7)) - 0.15);
    document.getElementById('stat-promille').textContent = promille.toFixed(2) + ' ‰';

    document.getElementById('pack-last-buy').textContent = packHistory.length ? 'Последняя: ' + packHistory[packHistory.length-1].date : '';
}

function renderPackHistory() {
    const container = document.getElementById('pack-history-container');
    if (!packHistory.length) {
        container.innerHTML = '<div class="label">Пока нет записей</div>';
        return;
    }
    container.innerHTML = packHistory.map((p, i) => `
        <div class="history-item">
            <span>📦 ${p.date} — ${p.price}₽ (${(p.price/p.pucks).toFixed(1)}₽/шт)</span>
            <button class="delete-btn" onclick="deletePack(${i})">✕</button>
        </div>
    `).reverse().join('');
}

function showToast(msg) {
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 2000);
}

function switchTab(tabId, btn) {
    document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.tab-btn').forEach(el => el.classList.remove('active'));
    document.getElementById(tabId).classList.add('active');
    btn.classList.add('active');
    if (tabId === 'tab-settings') fillSettingsForm();
}

function getToday() {
    return new Date().toISOString().split('T')[0];
}

// === СТАРТ ===
loadData();