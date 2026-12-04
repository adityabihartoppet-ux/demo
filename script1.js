// =========================================================================
// SCRIPT 1: CORE UI, NAVIGATION, THEME, SEARCH, PASTE & SHARED HELPERS
// =========================================================================

// ================= 1. TOAST NOTIFICATION =================
let toastTimer = null;

/**
 * Displays a temporary toast message at the bottom-right of the screen.
 * @param {string} msg - Message to display.
 */
function showToast(msg) {
    const toast = document.getElementById('toast');
    const toastMsg = document.getElementById('toast-msg');
    if (!toast || !toastMsg) return;
    toastMsg.textContent = msg;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 3200);
}

// ================= 2. DARK / LIGHT THEME TOGGLE =================
const themeToggleBtn = document.getElementById('theme-toggle-btn');
if (localStorage.getItem('multiToolTheme') === 'dark') {
    document.body.classList.add('dark-mode');
    if (themeToggleBtn) themeToggleBtn.innerHTML = '<i class="fa-solid fa-sun"></i>';
}

if (themeToggleBtn) {
    themeToggleBtn.addEventListener('click', () => {
        const isDark = document.body.classList.toggle('dark-mode');
        themeToggleBtn.innerHTML = isDark
            ? '<i class="fa-solid fa-sun"></i>'
            : '<i class="fa-solid fa-moon"></i>';
        localStorage.setItem('multiToolTheme', isDark ? 'dark' : 'light');
    });
}

// ================= 3. NAVIGATION DRAWER CONTROLS =================
const navDrawer = document.getElementById('nav-drawer');
const drawerOverlay = document.getElementById('drawer-overlay');

function toggleDrawer(open) {
    if (navDrawer) navDrawer.classList.toggle('active', open);
    if (drawerOverlay) drawerOverlay.classList.toggle('active', open);
}

const openDrawerBtn = document.getElementById('open-drawer-btn');
const closeDrawerBtn = document.getElementById('close-drawer-btn');
if (openDrawerBtn) openDrawerBtn.addEventListener('click', () => toggleDrawer(true));
if (closeDrawerBtn) closeDrawerBtn.addEventListener('click', () => toggleDrawer(false));
if (drawerOverlay) drawerOverlay.addEventListener('click', () => toggleDrawer(false));

// ================= 4. FOCUS MODE & URL HASH ROUTING =================
const dashboardView = document.getElementById('dashboard-view');
const focusTopbar = document.getElementById('focus-topbar');
const focusCategoryLabel = document.getElementById('focus-category-label');
const allToolPanels = document.querySelectorAll('.tool-panel');
let currentToolId = 'dashboard';

/**
 * Opens a specific tool panel in Focus Mode, or returns to the Dashboard.
 * @param {string} toolId - DOM id of the tool section or 'dashboard'.
 * @param {boolean} updateHash - Whether to update the browser URL hash.
 */
function openTool(toolId, updateHash = true) {
    toggleDrawer(false);
    currentToolId = toolId;

    if (toolId === 'dashboard' || !document.getElementById(toolId)) {
        currentToolId = 'dashboard';
        if (dashboardView) dashboardView.classList.remove('hidden');
        if (focusTopbar) focusTopbar.classList.add('hidden');
        allToolPanels.forEach(p => p.classList.add('hidden'));
        if (updateHash && window.location.hash) {
            history.pushState(null, '', window.location.pathname + window.location.search);
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
    }

    if (dashboardView) dashboardView.classList.add('hidden');
    if (focusTopbar) focusTopbar.classList.remove('hidden');
    allToolPanels.forEach(p => p.classList.toggle('hidden', p.id !== toolId));

    const activePanel = document.getElementById(toolId);
    if (activePanel && focusCategoryLabel) {
        focusCategoryLabel.textContent = activePanel.dataset.catLabel || 'Tool';
    }

    if (updateHash && window.location.hash !== '#' + toolId) {
        history.pushState(null, '', '#' + toolId);
    }

    // Safely trigger canvas resizers defined in script2.js / script3.js
    if (toolId === 'tool-signature-pad') {
        setTimeout(() => {
            if (typeof window.resizeSigCanvas === 'function') window.resizeSigCanvas();
        }, 60);
    }
    if (toolId === 'tool-sign-pdf') {
        setTimeout(() => {
            if (typeof window.initMiniSigCanvas === 'function') window.initMiniSigCanvas();
        }, 60);
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Handle browser Back / Forward buttons
window.addEventListener('hashchange', () => {
    const h = window.location.hash.replace('#', '');
    openTool(h || 'dashboard', false);
});

// Load tool directly if opened via a shared hash link
window.addEventListener('DOMContentLoaded', () => {
    if (window.location.hash) {
        const initHash = window.location.hash.replace('#', '');
        if (document.getElementById(initHash)) openTool(initHash, false);
    }
});

// Attach click listeners to dashboard cards and drawer items
document.querySelectorAll('[data-open-tool]').forEach(el => {
    el.addEventListener('click', (e) => {
        if (e.target.closest('.fav-btn')) return;
        openTool(el.dataset.openTool);
    });
});

const brandHomeBtn = document.getElementById('brand-home-btn');
const backToDashBtn = document.getElementById('back-to-dashboard-btn');
if (brandHomeBtn) brandHomeBtn.addEventListener('click', () => openTool('dashboard'));
if (backToDashBtn) backToDashBtn.addEventListener('click', () => openTool('dashboard'));

// ================= 5. PINNED / FAVORITE TOOLS (QUICK ACCESS) =================
let pinnedTools = [];
try {
    pinnedTools = JSON.parse(localStorage.getItem('multiToolPinned') || '[]');
} catch (e) {
    pinnedTools = [];
}

function syncPinnedUI() {
    const pinnedSec = document.getElementById('pinned-section');
    const pinnedGrid = document.getElementById('pinned-cards-grid');
    if (!pinnedSec || !pinnedGrid) return;
    pinnedGrid.innerHTML = '';

    // Add or update star buttons on all main dashboard cards
    document.querySelectorAll('#dashboard-view .dashboard-section:not(#pinned-section) .tool-card').forEach(card => {
        const id = card.dataset.openTool;
        let btn = card.querySelector('.fav-btn');
        if (!btn) {
            btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'fav-btn';
            btn.title = 'Pin to Quick Access';
            btn.onclick = (e) => {
                e.stopPropagation();
                if (pinnedTools.includes(id)) {
                    pinnedTools = pinnedTools.filter(x => x !== id);
                } else {
                    pinnedTools.unshift(id);
                }
                localStorage.setItem('multiToolPinned', JSON.stringify(pinnedTools));
                syncPinnedUI();
                showToast(pinnedTools.includes(id) ? 'Pinned to Quick Access!' : 'Removed from Quick Access');
            };
            card.appendChild(btn);
        }
        const isPinned = pinnedTools.includes(id);
        btn.classList.toggle('pinned', isPinned);
        btn.innerHTML = isPinned
            ? '<i class="fa-solid fa-star"></i>'
            : '<i class="fa-regular fa-star"></i>';
    });

    // Render pinned cards in Quick Access section
    let count = 0;
    pinnedTools.forEach(id => {
        const orig = document.querySelector(`#dashboard-view .dashboard-section:not(#pinned-section) .tool-card[data-open-tool="${id}"]`);
        if (orig) {
            const clone = orig.cloneNode(true);
            clone.addEventListener('click', (e) => {
                if (e.target.closest('.fav-btn')) return;
                openTool(id);
            });
            const cBtn = clone.querySelector('.fav-btn');
            if (cBtn) {
                cBtn.onclick = (e) => {
                    e.stopPropagation();
                    pinnedTools = pinnedTools.filter(x => x !== id);
                    localStorage.setItem('multiToolPinned', JSON.stringify(pinnedTools));
                    syncPinnedUI();
                };
            }
            pinnedGrid.appendChild(clone);
            count++;
        }
    });

    const countPill = document.getElementById('pinned-count-pill');
    if (countPill) countPill.textContent = `${count} Pinned`;
    pinnedSec.classList.toggle('hidden', count === 0);
}
syncPinnedUI();

// ================= 6. EN / HI LANGUAGE TOGGLE =================
let currentLang = localStorage.getItem('multiToolLang') || 'en';

function applyLang(lang) {
    currentLang = lang;
    localStorage.setItem('multiToolLang', lang);
    const langLabel = document.getElementById('lang-label');
    if (langLabel) langLabel.textContent = lang.toUpperCase();

    const isHi = lang === 'hi';
    const setTxt = (id, text) => {
        const el = document.getElementById(id);
        if (el) el.textContent = text;
    };

    setTxt('hero-title', isHi
        ? 'ऑल-इन-वन PDF, इमेज, एग्जाम और ऑफिस स्टूडियो'
        : 'All-in-One PDF, Image, Exam & Office Studio');
    setTxt('hero-sub', isHi
        ? '100% फ्री और प्राइवेट — आपकी सभी फाइलें सीधे आपके ब्राउज़र में प्रोसेस होती हैं।'
        : '100% Free & Private — All your files are processed locally inside your browser.');
    setTxt('sec-pinned-title', isHi ? 'क्विक एक्सेस (पिन किए गए टूल्स)' : 'Quick Access (Pinned Tools)');
    setTxt('sec-pdf-title', isHi ? 'PDF टूल्स' : 'PDF Tools');
    setTxt('sec-img-title', isHi ? 'इमेज और एग्जाम फॉर्म टूल्स' : 'Image & Exam Form Tools');
    setTxt('sec-docs-title', isHi ? 'डॉक्स, स्लाइड्स और डेली यूटिलिटीज' : 'Docs, Slides & Daily Utilities');
}
applyLang(currentLang);

const langToggleBtn = document.getElementById('lang-toggle-btn');
if (langToggleBtn) {
    langToggleBtn.addEventListener('click', () => {
        applyLang(currentLang === 'en' ? 'hi' : 'en');
        showToast(currentLang === 'hi' ? 'भाषा हिंदी में बदल गई' : 'Language switched to English');
    });
}

// ================= 7. KEYBOARD SHORTCUTS & CLIPBOARD PASTE =================
document.addEventListener('keydown', (e) => {
    const tag = (e.target.tagName || '').toLowerCase();
    const typing = tag === 'input' || tag === 'textarea' || tag === 'select';
    if (e.key === '/' && !typing && currentToolId === 'dashboard') {
        e.preventDefault();
        const searchEl = document.getElementById('tool-search');
        if (searchEl) searchEl.focus();
    } else if (e.key === 'Escape') {
        if (navDrawer && navDrawer.classList.contains('active')) {
            toggleDrawer(false);
        } else if (currentToolId !== 'dashboard' && !typing) {
            openTool('dashboard');
        }
    }
});

// Global Ctrl+V Image Paste for supported image tools
window.addEventListener('paste', (e) => {
    const items = e.clipboardData && e.clipboardData.items;
    if (!items) return;
    for (const item of items) {
        if (item.type.startsWith('image/')) {
            const file = item.getAsFile();
            if (!file) continue;
            const map = {
                'tool-photo-editor': 'image-upload',
                'tool-ocr': 'ocr-upload',
                'tool-img-to-pdf': 'pdf-upload',
                'tool-passport-sheet': 'sheet-upload'
            };
            const targetInputId = map[currentToolId];
            if (targetInputId) {
                const dt = new DataTransfer();
                dt.items.add(file);
                const inp = document.getElementById(targetInputId);
                if (inp) {
                    inp.files = dt.files;
                    inp.dispatchEvent(new Event('change'));
                    showToast('Image pasted from clipboard!');
                }
            }
            break;
        }
    }
});

// ================= 8. INLINE PWA MANIFEST =================
(() => {
    try {
        const manifest = {
            name: 'Ultimate Multi-Tool Pro',
            short_name: 'MultiTool Pro',
            start_url: '.',
            display: 'standalone',
            background_color: '#f1f5f9',
            theme_color: '#3b82f6',
            icons: [{
                src: 'data:image/svg+xml;base64,' + btoa('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><rect width="128" height="128" rx="28" fill="#3b82f6"/><text x="50%" y="56%" font-size="64" text-anchor="middle" dominant-baseline="middle" fill="#fff">🛠️</text></svg>'),
                sizes: '192x192',
                type: 'image/svg+xml'
            }]
        };
        const link = document.createElement('link');
        link.rel = 'manifest';
        link.href = URL.createObjectURL(new Blob([JSON.stringify(manifest)], { type: 'application/json' }));
        document.head.appendChild(link);
    } catch (e) {
        // Ignore if environment restricts blob manifests
    }
})();

// ================= 9. CATEGORY FILTER & LIVE SEARCH =================
function filterCategory(cat) {
    openTool('dashboard');
    document.querySelectorAll('.cat-pill').forEach(p => p.classList.toggle('active', p.dataset.cat === cat));
    document.querySelectorAll('.nav-tab').forEach(t => t.classList.toggle('active', t.dataset.navCat === cat));
    document.querySelectorAll('.dashboard-section').forEach(sec => {
        if (sec.id === 'pinned-section') {
            sec.classList.toggle('hidden', cat !== 'all' || pinnedTools.length === 0);
        } else {
            sec.classList.toggle('hidden', cat !== 'all' && sec.dataset.sectionCat !== cat);
        }
    });
}

document.querySelectorAll('.cat-pill').forEach(p => p.addEventListener('click', () => filterCategory(p.dataset.cat)));
document.querySelectorAll('.nav-tab').forEach(t => t.addEventListener('click', () => filterCategory(t.dataset.navCat)));

const toolSearchInput = document.getElementById('tool-search');
if (toolSearchInput) {
    toolSearchInput.addEventListener('input', (e) => {
        const q = e.target.value.trim().toLowerCase();
        document.querySelectorAll('.dashboard-section').forEach(sec => {
            if (sec.id === 'pinned-section' && q) {
                sec.classList.add('hidden');
                return;
            }
            let anyVisible = false;
            sec.querySelectorAll('.tool-card').forEach(card => {
                const hay = (card.innerText + ' ' + (card.dataset.keywords || '')).toLowerCase();
                const match = !q || hay.includes(q);
                card.classList.toggle('hidden', !match);
                if (match) anyVisible = true;
            });
            sec.classList.toggle('hidden', !anyVisible);
        });
    });
}

// ================= 10. GLOBAL DRAG & DROP SETUP =================
function setupDragDrop(dropId, inputId) {
    const dz = document.getElementById(dropId);
    const inp = document.getElementById(inputId);
    if (!dz || !inp) return;
    dz.addEventListener('click', () => inp.click());
    dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('dragover'); });
    dz.addEventListener('dragleave', () => dz.classList.remove('dragover'));
    dz.addEventListener('drop', (e) => {
        e.preventDefault();
        dz.classList.remove('dragover');
        if (e.dataTransfer.files.length) {
            inp.files = e.dataTransfer.files;
            inp.dispatchEvent(new Event('change'));
        }
    });
}

[
    ['pdf-dropzone', 'pdf-upload'],
    ['merger-dropzone', 'merger-upload'],
    ['splitter-dropzone', 'splitter-upload'],
    ['wm-dropzone', 'wm-upload'],
    ['sign-pdf-dropzone', 'sign-pdf-upload'],
    ['pdf2txt-dropzone', 'pdf2txt-upload'],
    ['pdf2img-dropzone', 'pdf2img-upload'],
    ['compress-dropzone', 'pdf-compress-upload'],
    ['img-dropzone', 'image-upload'],
    ['sheet-dropzone', 'sheet-upload'],
    ['bulk-img-dropzone', 'bulk-img-upload'],
    ['ocr-dropzone', 'ocr-upload'],
    ['office-dropzone', 'office-upload'],
    ['renamer-dropzone', 'renamer-upload']
].forEach(([d, i]) => setupDragDrop(d, i));

// ================= 11. SHARED FILE & IMAGE HELPERS =================
function readFileAsDataURL(file) {
    return new Promise((res, rej) => {
        const r = new FileReader();
        r.onload = e => res(e.target.result);
        r.onerror = rej;
        r.readAsDataURL(file);
    });
}

function getImageDimensions(url) {
    return new Promise((res, rej) => {
        const img = new Image();
        img.onload = () => res({ width: img.width, height: img.height });
        img.onerror = rej;
        img.src = url;
    });
}

function triggerBlobDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/**
 * Injects real physical DPI metadata into a JPEG Data URL (JFIF APP0 header).
 * Used by Photo Editor, Signature Pad, and Passport Print Sheet Maker.
 */
function injectJpegDpi(dataUrl, dpi) {
    if (!dpi || dpi < 72 || !dataUrl.startsWith('data:image/jpeg;base64,')) return dataUrl;
    const binStr = atob(dataUrl.split(',')[1]);
    let bytes = new Uint8Array(binStr.length);
    for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);

    if (bytes[0] !== 0xFF || bytes[1] !== 0xD8) return dataUrl;
    const dpiH = (dpi >> 8) & 0xFF;
    const dpiL = dpi & 0xFF;

    // Update existing JFIF APP0 header or insert a new 18-byte JFIF APP0 header
    if (
        bytes[2] === 0xFF && bytes[3] === 0xE0 &&
        bytes[6] === 0x4A && bytes[7] === 0x46 && bytes[8] === 0x49 && bytes[9] === 0x46
    ) {
        bytes[13] = 1; // units: dots per inch
        bytes[14] = dpiH; bytes[15] = dpiL;
        bytes[16] = dpiH; bytes[17] = dpiL;
    } else {
        const app0 = new Uint8Array([
            0xFF, 0xE0, 0x00, 0x10, 0x4A, 0x46, 0x49, 0x46, 0x00,
            0x01, 0x01, 0x01, dpiH, dpiL, dpiH, dpiL, 0x00, 0x00
        ]);
        const merged = new Uint8Array(bytes.length + app0.length);
        merged.set(bytes.subarray(0, 2), 0);
        merged.set(app0, 2);
        merged.set(bytes.subarray(2), 2 + app0.length);
        bytes = merged;
    }

    let outStr = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
        outStr += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return 'data:image/jpeg;base64,' + btoa(outStr);
}