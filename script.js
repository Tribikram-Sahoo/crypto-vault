// API Configuration
const API_BASE = 'https://api.coingecko.com/api/v3';
let cryptoData = [];
let portfolio = JSON.parse(localStorage.getItem('cryptoPortfolio')) || [];
let portfolioChart = null;

// DOM Elements
const cryptoGrid = document.getElementById('cryptoGrid');
const portfolioList = document.getElementById('portfolioList');
const loadingOverlay = document.getElementById('loadingOverlay');
const refreshBtn = document.getElementById('refreshBtn');
const addAssetBtn = document.getElementById('addAssetBtn');
const addAssetModal = document.getElementById('addAssetModal');
const closeAssetModal = document.getElementById('closeAssetModal');
const addAssetForm = document.getElementById('addAssetForm');
const fromAmount = document.getElementById('fromAmount');
const toAmount = document.getElementById('toAmount');
const fromCrypto = document.getElementById('fromCrypto');
const toCrypto = document.getElementById('toCrypto');
const swapBtn = document.getElementById('swapBtn');
const conversionRate = document.getElementById('conversionRate');

// Initialize
document.addEventListener('DOMContentLoaded', async () => {
    await loadMarketData();
    updatePortfolio();
    setupEventListeners();
    setupConverter();
});

// Load Market Data
async function loadMarketData() {
    try {
        showLoading();
        
        const response = await fetch(`${API_BASE}/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=20&page=1&sparkline=false&price_change_percentage=24h`);
        
        if (!response.ok) throw new Error('Failed to fetch data');
        
        cryptoData = await response.json();
        displayCryptoCards(cryptoData.slice(0, 10));
        updateStats();
        populateSelects();
        
        hideLoading();
    } catch (error) {
        console.error('Error loading market data:', error);
        hideLoading();
        cryptoGrid.innerHTML = '<p style="grid-column: 1/-1; text-align: center; color: var(--text-secondary);">Failed to load market data. Please try again.</p>';
    }
}

// Display Crypto Cards
function displayCryptoCards(data) {
    cryptoGrid.innerHTML = '';
    
    data.forEach(crypto => {
        const changeClass = crypto.price_change_percentage_24h >= 0 ? 'positive' : 'negative';
        const changeIcon = crypto.price_change_percentage_24h >= 0 ? '▲' : '▼';
        
        const card = document.createElement('div');
        card.className = 'crypto-card';
        card.innerHTML = `
            <div class="crypto-header">
                <div class="crypto-icon">
                    <img src="${crypto.image}" alt="${crypto.name}" style="width: 100%; height: 100%; border-radius: 50%;">
                </div>
                <div class="crypto-info">
                    <h3>${crypto.name}</h3>
                    <span class="crypto-symbol">${crypto.symbol.toUpperCase()}</span>
                </div>
            </div>
            <div class="crypto-details">
                <div class="crypto-price">$${formatNumber(crypto.current_price)}</div>
                <div class="crypto-stats">
                    <div class="crypto-stat">
                        <div class="crypto-stat-label">24h Change</div>
                        <div class="crypto-change ${changeClass}">
                            ${changeIcon} ${Math.abs(crypto.price_change_percentage_24h).toFixed(2)}%
                        </div>
                    </div>
                    <div class="crypto-stat">
                        <div class="crypto-stat-label">Market Cap</div>
                        <div class="crypto-stat-value">$${formatLargeNumber(crypto.market_cap)}</div>
                    </div>
                </div>
            </div>
        `;
        
        card.addEventListener('click', () => showCryptoDetails(crypto));
        cryptoGrid.appendChild(card);
    });
}

// Show Crypto Details (can be enhanced)
function showCryptoDetails(crypto) {
    console.log('Crypto details:', crypto);
    // Can add a modal with detailed info
}

// Update Stats
function updateStats() {
    // Calculate portfolio value
    let totalValue = 0;
    let totalChange = 0;
    
    portfolio.forEach(item => {
        const crypto = cryptoData.find(c => c.id === item.id);
        if (crypto) {
            const currentValue = crypto.current_price * item.amount;
            const purchaseValue = item.purchasePrice * item.amount;
            totalValue += currentValue;
            totalChange += (currentValue - purchaseValue);
        }
    });
    
    const changePercent = totalValue > 0 ? ((totalChange / (totalValue - totalChange)) * 100) : 0;
    
    document.getElementById('portfolioValue').textContent = `$${formatNumber(totalValue)}`;
    document.getElementById('totalChange').textContent = `$${formatNumber(Math.abs(totalChange))}`;
    
    const portfolioChangeEl = document.getElementById('portfolioChange');
    portfolioChangeEl.textContent = `${changePercent >= 0 ? '+' : ''}${changePercent.toFixed(2)}%`;
    portfolioChangeEl.className = `stat-change ${changePercent >= 0 ? 'positive' : 'negative'}`;
    
    const totalChangePercentEl = document.getElementById('totalChangePercent');
    totalChangePercentEl.textContent = `${changePercent >= 0 ? '+' : ''}${changePercent.toFixed(2)}%`;
    totalChangePercentEl.className = `stat-change ${changePercent >= 0 ? 'positive' : 'negative'}`;
    
    document.getElementById('totalAssets').textContent = portfolio.length;
    
    // Find best performer
    let bestPerformer = null;
    let bestChange = -Infinity;
    
    portfolio.forEach(item => {
        const crypto = cryptoData.find(c => c.id === item.id);
        if (crypto) {
            const currentValue = crypto.current_price * item.amount;
            const purchaseValue = item.purchasePrice * item.amount;
            const change = ((currentValue - purchaseValue) / purchaseValue) * 100;
            if (change > bestChange) {
                bestChange = change;
                bestPerformer = crypto;
            }
        }
    });
    
    if (bestPerformer) {
        document.getElementById('bestPerformer').textContent = bestPerformer.symbol.toUpperCase();
        const bestPerformerChangeEl = document.getElementById('bestPerformerChange');
        bestPerformerChangeEl.textContent = `${bestChange >= 0 ? '+' : ''}${bestChange.toFixed(2)}%`;
        bestPerformerChangeEl.className = `stat-change ${bestChange >= 0 ? 'positive' : 'negative'}`;
    }
}

// Update Portfolio Display
function updatePortfolio() {
    if (portfolio.length === 0) {
        portfolioList.innerHTML = `
            <div class="empty-portfolio">
                <i class="fas fa-wallet"></i>
                <p>Your portfolio is empty. Add some assets to get started!</p>
            </div>
        `;
        updatePortfolioChart([]);
        return;
    }
    
    portfolioList.innerHTML = '';
    const portfolioItems = [];
    
    portfolio.forEach(item => {
        const crypto = cryptoData.find(c => c.id === item.id);
        if (!crypto) return;
        
        const currentValue = crypto.current_price * item.amount;
        const purchaseValue = item.purchasePrice * item.amount;
        const profit = currentValue - purchaseValue;
        const profitPercent = ((profit / purchaseValue) * 100);
        
        portfolioItems.push({
            name: crypto.name,
            value: currentValue
        });
        
        const itemEl = document.createElement('div');
        itemEl.className = 'portfolio-item';
        itemEl.innerHTML = `
            <div class="portfolio-item-info">
                <div class="portfolio-item-icon">
                    <img src="${crypto.image}" alt="${crypto.name}" style="width: 100%; height: 100%; border-radius: 50%;">
                </div>
                <div>
                    <div class="portfolio-item-name">${crypto.name}</div>
                    <div class="portfolio-item-amount">${item.amount} ${crypto.symbol.toUpperCase()}</div>
                </div>
            </div>
            <div class="portfolio-item-values">
                <div class="portfolio-item-value">$${formatNumber(currentValue)}</div>
                <div class="portfolio-item-profit ${profit >= 0 ? 'positive' : 'negative'}">
                    ${profit >= 0 ? '+' : ''}$${formatNumber(Math.abs(profit))} (${profitPercent.toFixed(2)}%)
                </div>
            </div>
        `;
        
        portfolioList.appendChild(itemEl);
    });
    
    updatePortfolioChart(portfolioItems);
    updateStats();
}

// Update Portfolio Chart
function updatePortfolioChart(items) {
    const canvas = document.getElementById('portfolioChart');
    const ctx = canvas.getContext('2d');
    
    if (portfolioChart) {
        portfolioChart.destroy();
    }
    
    if (items.length === 0) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '16px Inter';
        ctx.textAlign = 'center';
        ctx.fillText('No portfolio data', canvas.width / 2, canvas.height / 2);
        return;
    }
    
    const labels = items.map(item => item.name);
    const data = items.map(item => item.value);
    const colors = [
        '#00d4ff', '#7c3aed', '#f59e0b', '#10b981', 
        '#ef4444', '#ec4899', '#06b6d4', '#8b5cf6'
    ];
    
    portfolioChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{
                data: data,
                backgroundColor: colors,
                borderWidth: 3,
                borderColor: '#1a1f3a'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'right',
                    labels: {
                        color: '#ffffff',
                        font: {
                            size: 12,
                            family: 'Inter'
                        },
                        padding: 15
                    }
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            const label = context.label || '';
                            const value = context.parsed || 0;
                            return `${label}: $${formatNumber(value)}`;
                        }
                    }
                }
            }
        }
    });
}

// Setup Converter
function setupConverter() {
    fromAmount.addEventListener('input', convertCurrency);
    fromCrypto.addEventListener('change', convertCurrency);
    toCrypto.addEventListener('change', convertCurrency);
    
    swapBtn.addEventListener('click', () => {
        const temp = fromCrypto.value;
        fromCrypto.value = toCrypto.value;
        toCrypto.value = temp;
        convertCurrency();
    });
}

// Convert Currency
function convertCurrency() {
    const amount = parseFloat(fromAmount.value) || 0;
    const from = cryptoData.find(c => c.id === fromCrypto.value);
    const to = cryptoData.find(c => c.id === toCrypto.value);
    
    if (!from || !to) return;
    
    const result = (amount * from.current_price) / to.current_price;
    toAmount.value = result.toFixed(8);
    
    conversionRate.textContent = `1 ${from.symbol.toUpperCase()} = ${(from.current_price / to.current_price).toFixed(8)} ${to.symbol.toUpperCase()}`;
}

// Populate Select Dropdowns
function populateSelects() {
    const selects = [fromCrypto, toCrypto, document.getElementById('assetSelect')];
    
    selects.forEach(select => {
        select.innerHTML = '';
        cryptoData.forEach(crypto => {
            const option = document.createElement('option');
            option.value = crypto.id;
            option.textContent = `${crypto.name} (${crypto.symbol.toUpperCase()})`;
            select.appendChild(option);
        });
    });
    
    // Set default values
    fromCrypto.value = 'bitcoin';
    toCrypto.value = 'ethereum';
    convertCurrency();
}

// Setup Event Listeners
function setupEventListeners() {
    refreshBtn.addEventListener('click', async () => {
        refreshBtn.classList.add('spinning');
        await loadMarketData();
        updatePortfolio();
        setTimeout(() => refreshBtn.classList.remove('spinning'), 1000);
    });
    
    addAssetBtn.addEventListener('click', () => {
        addAssetModal.classList.add('active');
    });
    
    closeAssetModal.addEventListener('click', () => {
        addAssetModal.classList.remove('active');
    });
    
    window.addEventListener('click', (e) => {
        if (e.target === addAssetModal) {
            addAssetModal.classList.remove('active');
        }
    });
    
    addAssetForm.addEventListener('submit', (e) => {
        e.preventDefault();
        
        const cryptoId = document.getElementById('assetSelect').value;
        const amount = parseFloat(document.getElementById('assetAmount').value);
        const purchasePrice = parseFloat(document.getElementById('purchasePrice').value);
        
        portfolio.push({
            id: cryptoId,
            amount: amount,
            purchasePrice: purchasePrice,
            addedAt: new Date().toISOString()
        });
        
        savePortfolio();
        updatePortfolio();
        addAssetModal.classList.remove('active');
        addAssetForm.reset();
    });
    
    // Market selector
    document.querySelectorAll('.market-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.market-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            
            const market = btn.dataset.market;
            if (market === 'top') {
                displayCryptoCards(cryptoData.slice(0, 10));
            } else if (market === 'trending') {
                const trending = [...cryptoData].sort((a, b) => 
                    Math.abs(b.price_change_percentage_24h) - Math.abs(a.price_change_percentage_24h)
                ).slice(0, 10);
                displayCryptoCards(trending);
            }
        });
    });
    
    // Smooth scroll
    document.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            const targetId = this.getAttribute('href').substring(1);
            const target = document.getElementById(targetId);
            
            if (target) {
                target.scrollIntoView({ behavior: 'smooth' });
            }
            
            document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
            this.classList.add('active');
        });
    });
}

// Save Portfolio
function savePortfolio() {
    localStorage.setItem('cryptoPortfolio', JSON.stringify(portfolio));
}

// Utility Functions
function formatNumber(num) {
    if (num >= 1) {
        return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    return num.toFixed(8).replace(/\.?0+$/, '');
}

function formatLargeNumber(num) {
    if (num >= 1e12) return (num / 1e12).toFixed(2) + 'T';
    if (num >= 1e9) return (num / 1e9).toFixed(2) + 'B';
    if (num >= 1e6) return (num / 1e6).toFixed(2) + 'M';
    if (num >= 1e3) return (num / 1e3).toFixed(2) + 'K';
    return num.toFixed(2);
}

function showLoading() {
    loadingOverlay.classList.remove('hidden');
}

function hideLoading() {
    loadingOverlay.classList.add('hidden');
}

// Auto refresh every 60 seconds
setInterval(async () => {
    await loadMarketData();
    updatePortfolio();
}, 60000);
