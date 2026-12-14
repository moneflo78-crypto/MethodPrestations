// =================================================================================
// JULES'S REFACTORED SCRIPT - STATE-DRIVEN ARCHITECTURE (v3.0 - FINAL & COMPLETE)
// =================================================================================

// --- UTILITY & CONSTANTS ---

// Nota: VALIDATION_TEST_CASES è in js/validation-cases.js; il motore statistico è in js/statistics.js.

const DEFAULT_GLASSWARE_LIBRARY = {
    "Matraccio 5 mL": { "volume": 5, "uncertainty": 0.04 },
    "Matraccio 10 mL": { "volume": 10, "uncertainty": 0.04 },
    "Matraccio 20 mL": { "volume": 20, "uncertainty": 0.04 },
    "Matraccio 25 mL": { "volume": 25, "uncertainty": 0.04 },
    "Matraccio 50 mL": { "volume": 50, "uncertainty": 0.08 },
    "Matraccio 100 mL": { "volume": 100, "uncertainty": 0.1 },
    "Matraccio 200 mL": { "volume": 200, "uncertainty": 0.15 },
    "Matraccio 250 mL": { "volume": 250, "uncertainty": 0.15 },
    "Matraccio 500 mL": { "volume": 500, "uncertainty": 0.25 },
    "Matraccio 1000 mL": { "volume": 1000, "uncertainty": 0.6 },
    "Matraccio 2000 mL": { "volume": 2000, "uncertainty": 0.6 },
    "Matraccio 5000 mL": { "volume": 5000, "uncertainty": 1.2 },
    "Cilindro 10 mL (ISO 4788 A)": { "volume": 10, "uncertainty": 0.10 },
    "Cilindro 25 mL (ISO 4788 A)": { "volume": 25, "uncertainty": 0.25 },
    "Cilindro 50 mL (ISO 4788 A)": { "volume": 50, "uncertainty": 0.50 },
    "Cilindro 100 mL (ISO 4788 A)": { "volume": 100, "uncertainty": 0.50 },
    "Cilindro 250 mL (ISO 4788 A)": { "volume": 250, "uncertainty": 1.00 },
    "Cilindro 500 mL (ISO 4788 A)": { "volume": 500, "uncertainty": 2.50 },
    "Cilindro 1000 mL (ISO 4788 A)": { "volume": 1000, "uncertainty": 5.00 },
    "Cilindro 2000 mL (ISO 4788 A)": { "volume": 2000, "uncertainty": 10.00 }
};
const DEFAULT_METHODS_LIBRARY = {
    "metodo_pH": { "name": "pH", "u_rif_perc": 0.5, "u_icv_perc": 2.0, "cv_perc": 1.0 },
    "metodo_anioni": { "name": "Anioni (Cromatografia Ionica)", "u_rif_perc": 0.5, "u_icv_perc": 5.0, "cv_perc": 5.0 },
    "metodo_CrVI": { "name": "Cromo VI (Sonda Spettrofotometrica)", "u_rif_perc": 0.5, "u_icv_perc": 5.0, "cv_perc": 5.0 },
    "metodo_metalli": { "name": "Metalli (ICP-MS)", "u_rif_perc": 1.5, "u_icv_perc": 10.0, "cv_perc": 10.0 },
    "metodo_IPA": { "name": "Idrocarburi Policiclici Aromatici (GC-MS)", "u_rif_perc": 15.0, "u_icv_perc": 20.0, "cv_perc": 15.0 },
    "metodo_VPH": { "name": "Idrocarburi Volatili del Petrolio (GC-FID)", "u_rif_perc": 10.0, "u_icv_perc": 20.0, "cv_perc": 15.0 },
    "metodo_HOI": { "name": "Indice di Idrocarburi (GC-FID)", "u_rif_perc": 3.0, "u_icv_perc": 15.0, "cv_perc": 10.0 },
    "metodo_NH4": { "name": "Ammonio (Sonda Spettrofotometrica)", "u_rif_perc": 0.5, "u_icv_perc": 5.0, "cv_perc": 5.0 },
    "metodo_VOC": { "name": "Composti Organici Volatili (GC-MS)", "u_rif_perc": 6.0, "u_icv_perc": 20.0, "cv_perc": 15.0 },
    "metodo_COD": { "name": "Richiesta Chimica di Ossigeno (COD)", "u_rif_perc": 0.1, "u_icv_perc": 5.0, "cv_perc": 5.0 },
    "metodo_PO4": { "name": "Fosfati (Sonda Spettrofotometrica)", "u_rif_perc": 0.5, "u_icv_perc": 5.0, "cv_perc": 5.0 },
    "metodo_NO3": { "name": "Nitrati (Sonda Spettrofotometrica)", "u_rif_perc": 0.5, "u_icv_perc": 5.0, "cv_perc": 5.0 }
};

const DEFAULT_BALANCES_LIBRARY = {
    "Bilancia_Analitica": { "minWeight": 0.01, "capacity": 220, "alpha": 0.000082, "beta": 4.3e-6 },
    "Bilancia_Tecnica": { "minWeight": 0.5, "capacity": 2000, "alpha": 0.0082, "beta": 8.2e-6 }
};

const DEFAULT_PIPETTE_LIBRARY = {
    "041CHR": { "calibrationPoints": [ { "volume": 0.002, "U_rel_percent": 3.9 }, { "volume": 0.01, "U_rel_percent": 0.95 }, { "volume": 0.02, "U_rel_percent": 0.49 } ] },
    "042CHR": { "calibrationPoints": [ { "volume": 0.05, "U_rel_percent": 0.74 }, { "volume": 0.1, "U_rel_percent": 0.52 }, { "volume": 0.2, "U_rel_percent": 0.32 } ] },
    "043CHR": { "calibrationPoints": [ { "volume": 0.1, "U_rel_percent": 2.1 }, { "volume": 0.5, "U_rel_percent": 0.57 }, { "volume": 1, "U_rel_percent": 0.4 } ] },
    "045CHR": { "calibrationPoints": [ { "volume": 0.01, "U_rel_percent": 4.6 }, { "volume": 0.05, "U_rel_percent": 0.85 }, { "volume": 0.1, "U_rel_percent": 0.52 } ] },
    "046CHR": { "calibrationPoints": [ { "volume": 0.1, "U_rel_percent": 2.6 }, { "volume": 0.5, "U_rel_percent": 0.36 }, { "volume": 1, "U_rel_percent": 0.34 } ] },
    "048CHR": { "calibrationPoints": [ { "volume": 0.1, "U_rel_percent": 2 }, { "volume": 0.5, "U_rel_percent": 0.36 }, { "volume": 1, "U_rel_percent": 0.37 } ] },
    "051CHR": { "calibrationPoints": [ { "volume": 0.5, "U_rel_percent": 1.8 }, { "volume": 2.5, "U_rel_percent": 0.52 }, { "volume": 5, "U_rel_percent": 0.35 } ] },
    "052CHR": { "calibrationPoints": [ { "volume": 0.2, "U_rel_percent": 1.3 }, { "volume": 0.5, "U_rel_percent": 0.31 }, { "volume": 1, "U_rel_percent": 0.26 } ] },
    "054CHR": { "calibrationPoints": [ { "volume": 0.01, "U_rel_percent": 4.1 }, { "volume": 0.05, "U_rel_percent": 0.95 }, { "volume": 0.1, "U_rel_percent": 0.52 } ] },
    "055CHR": { "calibrationPoints": [ { "volume": 0.02, "U_rel_percent": 2.3 }, { "volume": 0.1, "U_rel_percent": 0.54 }, { "volume": 0.2, "U_rel_percent": 0.34 } ] },
    "061CHR": { "calibrationPoints": [ { "volume": 0.5, "U_rel_percent": 1.2 }, { "volume": 2.5, "U_rel_percent": 1.1 }, { "volume": 5, "U_rel_percent": 0.46 } ] },
    "051PRE": { "calibrationPoints": [ { "volume": 0.1, "U_rel_percent": 5.1 }, { "volume": 0.5, "U_rel_percent": 0.53 }, { "volume": 1, "U_rel_percent": 0.21 } ] },
    "052PRE": { "calibrationPoints": [ { "volume": 0.03, "U_rel_percent": 3 }, { "volume": 0.13, "U_rel_percent": 0.63 }, { "volume": 0.25, "U_rel_percent": 0.32 } ] },
    "053PRE": { "calibrationPoints": [ { "volume": 0.5, "U_rel_percent": 1.6 }, { "volume": 2.5, "U_rel_percent": 0.39 }, { "volume": 5, "U_rel_percent": 0.28 } ] },
    "025SPE": { "calibrationPoints": [ { "volume": 0.02, "U_rel_percent": 1.7 }, { "volume": 0.1, "U_rel_percent": 0.52 }, { "volume": 0.2, "U_rel_percent": 0.32 } ] },
    "063CHR_basso range": { "calibrationPoints": [ { "volume": 0.1, "U_rel_percent": 1.7 }, { "volume": 0.5, "U_rel_percent": 0.31 }, { "volume": 0.1, "U_rel_percent": 0.21 } ] },
    "063CHR_alto range": { "calibrationPoints": [ { "volume": 0.5, "U_rel_percent": 0.46 }, { "volume": 2.5, "U_rel_percent": 0.21 }, { "volume": 5, "U_rel_percent": 0.21 } ] },
    "064CHR": { "calibrationPoints": [ { "volume": 0.1, "U_rel_percent": 1.3 }, { "volume": 0.5, "U_rel_percent": 0.38 }, { "volume": 1, "U_rel_percent": 0.38 } ] },
    "065CHR": { "calibrationPoints": [ { "volume": 0.02, "U_rel_percent": 2.1 }, { "volume": 0.1, "U_rel_percent": 0.65 }, { "volume": 0.2, "U_rel_percent": 0.32 } ] },
    "066CHR": { "calibrationPoints": [ { "volume": 0.02, "U_rel_percent": 1.7 }, { "volume": 0.1, "U_rel_percent": 0.52 }, { "volume": 0.2, "U_rel_percent": 0.32 } ] },
    "067CHR": { "calibrationPoints": [ { "volume": 1, "U_rel_percent": 0.3 }, { "volume": 5, "U_rel_percent": 0.21 }, { "volume": 10, "U_rel_percent": 0.25 } ] },
    "040SPE_basso range": { "calibrationPoints": [ { "volume": 0.1, "U_rel_percent": 1.4 }, { "volume": 0.5, "U_rel_percent": 0.55 }, { "volume": 1, "U_rel_percent": 0.21 } ] },
    "040SPE_alto range": { "calibrationPoints": [ { "volume": 0.5, "U_rel_percent": 0.9 }, { "volume": 2.5, "U_rel_percent": 0.21 }, { "volume": 5, "U_rel_percent": 0.21 } ] },
    "084PRE": { "calibrationPoints": [ { "volume": 0.1, "U_rel_percent": 1.5 }, { "volume": 0.5, "U_rel_percent": 0.32 }, { "volume": 1, "U_rel_percent": 0.31 } ] },
    "085PRE": { "calibrationPoints": [ { "volume": 1, "U_rel_percent": 1.4 }, { "volume": 5, "U_rel_percent": 0.65 }, { "volume": 10, "U_rel_percent": 0.4 } ] }
};
const primaryBtnClass = "bg-blue-600 text-white font-semibold py-2 px-4 rounded-lg shadow-md hover:bg-blue-700";
const secondaryBtnClass = "bg-gray-200 text-gray-800 font-semibold py-2 px-4 rounded-lg hover:bg-gray-300";

// --- UTILITY & CONSTANTS ---
function deepCopy(obj) {
    if (typeof structuredClone === 'function') {
        return structuredClone(obj);
    }
    return JSON.parse(JSON.stringify(obj));
}

/**
 * Formats a number for display, safely handling null or undefined values.
 * @param {number|null|undefined} value - The number to format.
 * @param {number} [precision=6] - The number of significant digits or decimal places.
 * @param {boolean} [isFixed=false] - If true, use toFixed(); otherwise, use toPrecision().
 * @returns {string} The formatted number or 'N/A'.
 */
function formatNumber(value, precision = 6, isFixed = false) {
    if (value === null || typeof value === 'undefined' || isNaN(value)) {
        return 'N/A';
    }
    const num = Number(value);
    return isFixed ? num.toFixed(precision) : num.toPrecision(precision);
}

/**
 * Formats a number according to the specified business rules for decimal places, rounding, and scientific notation.
 * @param {number|null|undefined} value - The number to format.
 * @returns {string} The formatted number as a string, or 'N/A'.
 */
function formatNumberWithRules(value) {
    if (value === null || typeof value === 'undefined' || isNaN(value)) {
        return 'N/A';
    }

    const n = Number(value);
    if (n === 0) {
        return "0";
    }

    const absN = Math.abs(n);

    // Rule 2.c: Use scientific notation for numbers > 10000 or < 0.00001
    if (absN >= 10000 || (absN > 0 && absN < 0.00001)) {
        // Find exponent for d=4-e rule to determine precision
        const e = Math.floor(Math.log10(absN));
        const d = 4 - e;
        // For scientific notation, d becomes the number of decimal places.
        // We ensure it's at least 0.
        const precision = Math.max(0, d);
        return n.toExponential(precision);
    }

    // Rule 2.a & 2.b: General rule for decimals and rounding
    const e = Math.floor(Math.log10(absN));
    const d = 4 - e;

    if (d >= 0) {
        // Standard decimal places. toFixed() handles the "rule of five" rounding correctly.
        return n.toFixed(d);
    } else {
        // d < 0, requires terminal zeros.
        const factor = 10 ** -d; // e.g., d=-1 -> factor=10; d=-2 -> factor=100
        const rounded = Math.round(n / factor) * factor;
        return String(rounded);
    }
}

/**
 * Converte un valore di concentrazione da un'unità di misura a un'altra.
 * @param {number|null} value - Il valore numerico da convertire.
 * @param {string} fromUnit - L'unità di misura di partenza ('mg/L' o 'µg/L').
 * @param {string} toUnit - L'unità di misura di destinazione ('mg/L' o 'µg/L').
 * @returns {number|null} Il valore convertito.
 */
function convertConcentration(value, fromUnit, toUnit) {
    if (value === null || fromUnit === toUnit) {
        return value;
    }
    if (fromUnit === 'mg/L' && toUnit === 'µg/L') {
        return value * 1000;
    }
    if (fromUnit === 'µg/L' && toUnit === 'mg/L') {
        return value / 1000;
    }
    // Se la combinazione di unità non è supportata, restituisce il valore originale.
    return value;
}


// --- MODAL MANAGERS ---
const choiceModal = {
    backdrop: document.getElementById('choice-modal-backdrop'),
    content: document.getElementById('choice-modal-content'),
    title: document.getElementById('choice-modal-title'),
    body: document.getElementById('choice-modal-body'),
    footer: document.getElementById('choice-modal-footer'),
    show({ title, bodyContent, buttons }) {
        return new Promise(resolve => {
            this.title.textContent = title; this.body.innerHTML = bodyContent; this.footer.innerHTML = '';
            const clickHandler = async (value) => {
                await this.hide();
                resolve(value);
            };
            buttons.forEach(btn => {
                const buttonEl = document.createElement('button');
                buttonEl.textContent = btn.text; buttonEl.className = btn.class;
                buttonEl.onclick = () => clickHandler(btn.value);
                this.footer.appendChild(buttonEl);
            });
            this.backdrop.classList.remove('hidden');
            setTimeout(() => this.backdrop.classList.remove('opacity-0'), 10);
        });
    },
    hide() {
        return new Promise(resolve => {
            this.backdrop.classList.add('opacity-0');
            setTimeout(() => {
                this.backdrop.classList.add('hidden');
                resolve();
            }, 300);
        });
    }
};

const formModal = {
    backdrop: document.getElementById('form-modal-backdrop'),
    content: document.getElementById('form-modal-content'),
    title: document.getElementById('form-modal-title'),
    body: document.getElementById('form-modal-body'),
    footer: document.getElementById('form-modal-footer'),
    show({ title, bodyHTML, buttons }) {
        return new Promise(resolve => {
            this.title.textContent = title;
            this.body.innerHTML = bodyHTML;
            this.footer.innerHTML = '';

            const clickHandler = async (isConfirm) => {
                await this.hide();
                resolve(isConfirm); // Only resolve with a boolean
            };

            buttons.forEach(btn => {
                const buttonEl = document.createElement('button');
                buttonEl.textContent = btn.text;
                buttonEl.className = btn.class;
                buttonEl.onclick = () => clickHandler(btn.isConfirm);
                this.footer.appendChild(buttonEl);
            });

            this.backdrop.classList.remove('hidden');
            setTimeout(() => this.backdrop.classList.remove('opacity-0'), 10);
        });
    },
    hide() {
        return new Promise(resolve => {
            this.backdrop.classList.add('opacity-0');
            setTimeout(() => {
                this.backdrop.classList.add('hidden');
                resolve();
            }, 300);
        });
    }
};

const multiChoiceModal = {
    backdrop: document.getElementById('multi-choice-modal-backdrop'),
    content: document.getElementById('multi-choice-modal-content'),
    title: document.getElementById('multi-choice-modal-title'),
    body: document.getElementById('multi-choice-modal-body'),
    footer: document.getElementById('multi-choice-modal-footer'),
    show({ title, bodyContent, choices, buttons }) {
        return new Promise(resolve => {
            this.title.textContent = title;
            let choicesHTML = `<p>${bodyContent}</p><div class="mt-4 space-y-2">`;
            choices.forEach(choice => {
                choicesHTML += `
                    <div class="flex items-center">
                        <input id="modal-choice-${choice.id}" name="modal-choice" type="checkbox" value="${choice.id}" class="h-4 w-4 text-indigo-600 border-gray-300 rounded">
                        <label for="modal-choice-${choice.id}" class="ml-3 block text-sm font-medium text-gray-700">${choice.label}</label>
                    </div>`;
            });
            choicesHTML += `</div>`;
            this.body.innerHTML = choicesHTML;
            this.footer.innerHTML = '';
            const clickHandler = async (isConfirm) => {
                let selectedChoices = [];
                if (isConfirm) {
                    this.body.querySelectorAll('input[name="modal-choice"]:checked').forEach(checkbox => {
                        selectedChoices.push(checkbox.value);
                    });
                }
                await this.hide();
                resolve(selectedChoices);
            };
            buttons.forEach(btn => {
                const buttonEl = document.createElement('button');
                buttonEl.textContent = btn.text;
                buttonEl.className = btn.class;
                buttonEl.onclick = () => clickHandler(btn.isConfirm);
                this.footer.appendChild(buttonEl);
            });
            this.backdrop.classList.remove('hidden');
            setTimeout(() => this.backdrop.classList.remove('opacity-0'), 10);
        });
    },
    hide() {
        return new Promise(resolve => {
            this.backdrop.classList.add('opacity-0');
            setTimeout(() => {
                this.backdrop.classList.add('hidden');
                resolve();
            }, 300);
        });
    }
};

// --- INITIAL STATE ---
function getInitialAppState() {
    return {
        version: '1.3.0',
        ui: {
            activeTab: 'frontespizio',
            activeLibrarySubTab: 'vetreria', // 'vetreria', 'pipette', 'bilance', 'metodi', 'criteri'
            activeReportSubTab: 'report-progetto',
            currentFileName: null,
            showGuaranteedUncertainty: false
        },
        project: {
            projectName: 'Nuovo Progetto',
            objective: '',
            method: null,
            component: ''
        },
        samples: [],
        results: {}, // keyed by sample.id
        spikeUncertainty: {
            useCommonReferenceMaterial: false,
            commonReferenceMaterial: {
                initialConcentration: null,
                initialUncertainty: null,
                unit: 'µg/L',
                productCode: '',
                lot: ''
            }
        },
        calibrationSolutionUncertainty: {
            // Data for calibration solution uncertainty calculations, keyed by a unique ID for each calibration point.
        },
        libraries: {
            revision: null, // NUOVO: Timestamp dell'ultima modifica
            glassware: deepCopy(DEFAULT_GLASSWARE_LIBRARY),
            pipettes: deepCopy(DEFAULT_PIPETTE_LIBRARY),
            balances: deepCopy(DEFAULT_BALANCES_LIBRARY),
            methods: deepCopy(DEFAULT_METHODS_LIBRARY)
        },
        calibration: {
            max_rsd_icv: null, // NUOVO CAMPO OPZIONALE
            points: [
                { id: 'cal-point-1', x: 0.0, y: 0.05, unit: 'µg/L' },
                { id: 'cal-point-2', x: 0.1, y: 0.18, unit: 'µg/L' },
                { id: 'cal-point-3', x: 0.5, y: 0.80, unit: 'µg/L' },
                { id: 'cal-point-4', x: 1.0, y: 1.55, unit: 'µg/L' },
                { id: 'cal-point-5', x: 1.5, y: 2.28, unit: 'µg/L' },
                { id: 'cal-point-6', x: 2.0, y: 3.01, unit: 'µg/L' },
            ],
            manualSample: { xk: null, p: 1 },
            results: null
        },
        rfCalibration: {
            acceptabilityCriterion: null,
            manualSample: { xk: null },
            results: null
        },
        treatments: [],
        reportSettings: {
            grouping: 'sample', // 'sample' or 'feature'
            representation: 'extended', // 'extended' or 'compact'
            selections: {
                statistica: {
                    dati_grezzi: false,
                    log_analisi: false,
                    statistiche_descrittive: false,
                },
                preparazione: {
                    matrix_spike: false,
                    trattamenti: false,
                },
                'taratura-retta': {
                    dati: false,
                    risultati: false,
                    incertezza_livello: false,
                },
                'taratura-fr': {
                    criterio: false,
                    risultati: false,
                    incertezza_livello: false,
                },
                estesa: {
                    riepilogo: false,
                    risultati: false,
                }
            }
        },
        validation: {
            selectedTestId: null,
            results: null,
            suiteResults: null
        }
    };
}
let appState = getInitialAppState();
window.appState = appState; // Esponi lo stato a livello globale per il debug
let loadedProjectsData = []; // Dati per il report multiprogetto
let isDirty = false;
const AUTOSAVE_DRAFT_KEY = 'unccalib_autosave_draft';
const AUTOSAVE_DEBOUNCE_MS = 800;
let autosaveTimer = null;
let lastAutosaveTimestamp = null;
let isAppInitializing = true;

function escapeHtml(text) {
    return String(text ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function showToast(message, type = 'info', durationMs = null) {
    const container = document.getElementById('toast-container');
    if (!container) {
        console.warn(`[${type.toUpperCase()}] ${message}`);
        return;
    }

    const validTypes = {
        success: { icon: '✓', defaultMs: 4000, role: 'status' },
        warning: { icon: '!', defaultMs: 5000, role: 'alert' },
        error:   { icon: '✕', defaultMs: 6500, role: 'alert' },
        info:    { icon: 'i', defaultMs: 4000, role: 'status' }
    };
    const cfg = validTypes[type] || validTypes.info;
    const timeoutDuration = typeof durationMs === 'number' ? durationMs : cfg.defaultMs;

    // Mantieni al massimo 4 notifiche visibili contemporaneamente
    while (container.children.length >= 4) {
        container.removeChild(container.firstElementChild);
    }

    const toast = document.createElement('div');
    toast.className = `toast-item toast-${validTypes[type] ? type : 'info'}`;
    toast.setAttribute('role', cfg.role);

    const iconEl = document.createElement('span');
    iconEl.className = 'toast-icon';
    iconEl.setAttribute('aria-hidden', 'true');
    iconEl.textContent = cfg.icon;

    const msgEl = document.createElement('div');
    msgEl.className = 'toast-message';
    msgEl.textContent = String(message ?? '');

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'toast-close';
    closeBtn.setAttribute('aria-label', 'Chiudi notifica');
    closeBtn.textContent = '×';

    toast.appendChild(iconEl);
    toast.appendChild(msgEl);
    toast.appendChild(closeBtn);
    container.appendChild(toast);

    requestAnimationFrame(() => {
        toast.classList.add('toast-visible');
    });

    let hideTimer = null;
    const dismiss = () => {
        if (hideTimer) {
            clearTimeout(hideTimer);
            hideTimer = null;
        }
        toast.classList.remove('toast-visible');
        toast.classList.add('toast-hiding');
        setTimeout(() => {
            if (toast.parentNode) toast.parentNode.removeChild(toast);
        }, 240);
    };

    const startTimer = () => {
        if (timeoutDuration > 0) {
            hideTimer = setTimeout(dismiss, timeoutDuration);
        }
    };

    closeBtn.addEventListener('click', dismiss);
    toast.addEventListener('mouseenter', () => {
        if (hideTimer) {
            clearTimeout(hideTimer);
            hideTimer = null;
        }
    });
    toast.addEventListener('mouseleave', startTimer);

    startTimer();
}

function renderAutosaveStatus() {
    const autosaveEl = document.getElementById('autosave-status-text');
    if (!autosaveEl) return;

    if (isDirty && lastAutosaveTimestamp) {
        const timeStr = new Date(lastAutosaveTimestamp).toLocaleTimeString('it-IT', {
            hour: '2-digit',
            minute: '2-digit'
        });
        autosaveEl.textContent = `• Bozza salvata automaticamente alle ${timeStr}`;
        autosaveEl.classList.remove('hidden');
    } else {
        autosaveEl.textContent = '';
        autosaveEl.classList.add('hidden');
    }
}

function saveAutosaveDraftNow() {
    if (isAppInitializing || !isDirty) return;
    if (autosaveTimer) {
        clearTimeout(autosaveTimer);
        autosaveTimer = null;
    }
    try {
        const { libraries, ...projectStateWithoutLibraries } = appState;
        const timestamp = Date.now();
        const draftPayload = {
            timestamp,
            projectName: appState.project?.projectName || 'Progetto senza nome',
            fileName: appState.ui?.currentFileName || null,
            state: projectStateWithoutLibraries
        };
        localStorage.setItem(AUTOSAVE_DRAFT_KEY, JSON.stringify(draftPayload));
        lastAutosaveTimestamp = timestamp;
        renderAutosaveStatus();
    } catch (e) {
        console.error('Impossibile salvare la bozza automatica in localStorage:', e);
    }
}

function scheduleAutosaveDraft() {
    if (isAppInitializing || !isDirty) return;
    if (autosaveTimer) {
        clearTimeout(autosaveTimer);
    }
    autosaveTimer = setTimeout(() => {
        autosaveTimer = null;
        saveAutosaveDraftNow();
    }, AUTOSAVE_DEBOUNCE_MS);
}

function clearAutosaveDraft() {
    if (autosaveTimer) {
        clearTimeout(autosaveTimer);
        autosaveTimer = null;
    }
    lastAutosaveTimestamp = null;
    try {
        localStorage.removeItem(AUTOSAVE_DRAFT_KEY);
    } catch (e) {
        console.error('Impossibile rimuovere la bozza automatica da localStorage:', e);
    }
    renderAutosaveStatus();
}

function getAutosaveDraft() {
    try {
        const raw = localStorage.getItem(AUTOSAVE_DRAFT_KEY);
        if (!raw) return null;
        const draft = JSON.parse(raw);
        if (!draft || !draft.state || !draft.state.project) {
            localStorage.removeItem(AUTOSAVE_DRAFT_KEY);
            return null;
        }
        return draft;
    } catch (e) {
        console.error('Impossibile leggere la bozza automatica da localStorage:', e);
        try {
            localStorage.removeItem(AUTOSAVE_DRAFT_KEY);
        } catch (_) {
            // Ignora errori secondari di storage
        }
        return null;
    }
}

async function promptRestoreAutosaveDraft(draft) {
    const projectLabel = escapeHtml(draft.projectName || 'Progetto senza nome');
    const fileNote = draft.fileName ? ` (file: <code>${escapeHtml(draft.fileName)}</code>)` : '';
    const savedAt = draft.timestamp
        ? new Date(draft.timestamp).toLocaleString('it-IT', { dateStyle: 'short', timeStyle: 'short' })
        : 'di recente';

    const shouldRestore = await choiceModal.show({
        title: 'Bozza non salvata trovata',
        bodyContent: `È stata trovata una bozza salvata automaticamente del progetto "<strong>${projectLabel}</strong>"${fileNote}, aggiornata il <strong>${escapeHtml(savedAt)}</strong>.<br><br>Vuoi riprendere il lavoro da dove eri rimasto?`,
        buttons: [
            { text: 'Scarta bozza', value: false, class: secondaryBtnClass },
            { text: 'Ripristina bozza', value: true, class: primaryBtnClass }
        ]
    });

    if (shouldRestore) {
        const currentUserLibraries = deepCopy(appState.libraries);
        const currentVersion = appState.version;
        const baseState = getInitialAppState();
        appState = {
            ...baseState,
            ...draft.state,
            ui: { ...baseState.ui, ...(draft.state.ui || {}) },
            project: { ...baseState.project, ...(draft.state.project || {}) }
        };
        appState.libraries = currentUserLibraries;
        appState.version = currentVersion;
        window.appState = appState;
        isDirty = true;
        lastAutosaveTimestamp = draft.timestamp || Date.now();
        render();
    } else {
        clearAutosaveDraft();
    }
}

/**
 * Sets the "dirty" flag for the application state.
 * Schedules an automatic local draft save when dirty, or clears the draft when clean.
 * @param {boolean} dirty - The new state for the dirty flag.
 */
function setDirty(dirty = true) {
    if (dirty) {
        isDirty = true;
        scheduleAutosaveDraft();
        return;
    }
    isDirty = false;
    clearAutosaveDraft();
}


// --- RENDER FUNCTIONS ---
function renderFileStatus() {
    const statusTextEl = document.getElementById('file-status-text');
    if (!statusTextEl) return;

    const fileName = appState.ui.currentFileName;
    const dirty = isDirty;

    let text = '';
    let bgColor = 'bg-gray-100';
    let textColor = 'text-gray-500';

    if (!fileName) {
        text = 'Nuovo Progetto (non salvato)';
        bgColor = 'bg-yellow-100';
        textColor = 'text-yellow-800';
    } else {
        if (dirty) {
            text = `${fileName} (modificato)`;
            bgColor = 'bg-yellow-100';
            textColor = 'text-yellow-800';
        } else {
            text = `${fileName} (salvato)`;
            bgColor = 'bg-green-100';
            textColor = 'text-green-800';
        }
    }

    statusTextEl.textContent = text;
    // Reset classes and add new ones
    statusTextEl.className = 'text-sm font-medium py-1 px-3 rounded-full transition-colors duration-300';
    statusTextEl.classList.add(bgColor, textColor);
    renderAutosaveStatus();
}

function renderVersionInfo() {
    const appVersionEl = document.getElementById('app-version');
    if (appVersionEl) {
        appVersionEl.textContent = `v${appState.version}`;
    }

    const libraryRevisionContainer = document.getElementById('library-revision-container');
    if (libraryRevisionContainer) {
        if (appState.libraries.revision) {
            const revisionDate = new Date(appState.libraries.revision);
            const formattedDate = revisionDate.toLocaleString('it-IT', {
                dateStyle: 'medium',
                timeStyle: 'short'
            });
            libraryRevisionContainer.innerHTML = `
                <span class="text-xs text-gray-500">Ultima Modifica Librerie:</span>
                <span class="block text-sm font-semibold text-gray-700">${formattedDate}</span>
            `;
        } else {
            libraryRevisionContainer.innerHTML = `
                 <span class="text-xs text-gray-500">Nessuna revisione registrata.</span>
            `;
        }
    }
}

function render() {
    renderFileStatus();
    renderTabs();
    renderProjectInfo();
    renderSamplesAndResults();
    renderCalibrationTab();
    renderRfResults();
    renderSpikeUncertainty();
    renderCalibrationSolutionUncertainty();
    renderTreatments();
    renderExpandedUncertainty();
    renderLibraryTabs();
    renderReportSubTabs();
    renderLibraries();
    renderMethods();
    renderValidationUI();
    renderVersionInfo();
    if (!isAppInitializing && isDirty) {
        scheduleAutosaveDraft();
    }
}

function renderMethods() {
    const tableBody = document.getElementById('methods-library-table');
    if (!tableBody) return;

    tableBody.innerHTML = Object.entries(appState.libraries.methods)
        .map(([id, item]) => `
        <tr class="border-b hover:bg-gray-50">
            <td class="p-3 font-mono">${id}</td>
            <td class="p-3">${item.name}</td>
            <td class="p-3 font-mono text-center">${item.u_rif_perc}</td>
            <td class="p-3 font-mono text-center">${item.u_icv_perc}</td>
            <td class="p-3 font-mono text-center">${item.cv_perc}</td>
            <td class="p-3 space-x-2 whitespace-nowrap">
                <button data-library="methods" data-name="${id}" class="btn-edit-library-item text-xs bg-yellow-100 text-yellow-800 font-semibold py-1 px-2 rounded-md hover:bg-yellow-200">Modifica</button>
                <button data-library="methods" data-name="${id}" class="btn-remove-library-item text-xs bg-red-100 text-red-800 font-semibold py-1 px-2 rounded-md hover:bg-red-200">Rimuovi</button>
            </td>
        </tr>`)
        .join('');
}


function getValidationSourceBadgeHTML(sourceType) {
    if (sourceType === 'normative') {
        return `<span class="inline-block text-xs font-semibold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800">Norma / Guida</span>`;
    }
    return `<span class="inline-block text-xs font-semibold px-2 py-0.5 rounded-full bg-gray-200 text-gray-700">Sintetico interno</span>`;
}

function renderValidationUI() {
    const selectEl = document.getElementById('validation-test-select');
    const detailsContainer = document.getElementById('test-details-container');
    const runBtn = document.getElementById('run-validation-btn');
    const resultsContainer = document.getElementById('validation-results-container');
    const suiteContainer = document.getElementById('validation-suite-results-container');

    if (!selectEl || !detailsContainer || !runBtn || !resultsContainer) return;

    // --- Popola il dropdown ---
    selectEl.innerHTML = '<option value="">-- Seleziona un test --</option>';
    VALIDATION_TEST_CASES.forEach(test => {
        const isSelected = test.id === appState.validation.selectedTestId ? 'selected' : '';
        selectEl.innerHTML += `<option value="${test.id}" ${isSelected}>${escapeHtml(test.name)}</option>`;
    });
    if (appState.validation.selectedTestId) {
        selectEl.value = appState.validation.selectedTestId;
    }

    // --- Mostra il riepilogo della batteria completa se eseguita ---
    if (suiteContainer) {
        const suite = appState.validation.suiteResults;
        if (suite && Array.isArray(suite.results)) {
            const executedAt = new Date(suite.timestamp).toLocaleString('it-IT', {
                dateStyle: 'short',
                timeStyle: 'medium'
            });
            const normativeCount = suite.results.filter(r => r.sourceType === 'normative').length;
            const syntheticCount = suite.results.length - normativeCount;
            const bannerClass = suite.allPassed
                ? 'border-green-300 bg-green-50 text-green-900'
                : 'border-red-300 bg-red-50 text-red-900';
            const badgeClass = suite.allPassed
                ? 'bg-green-200 text-green-900'
                : 'bg-red-200 text-red-900';
            const statusLabel = suite.allPassed ? 'CONFORME' : 'NON CONFORME';

            const suiteRowsHTML = suite.results.map((res, idx) => {
                const isOk = Boolean(res.allPassed && !res.error);
                const rowBadgeClass = isOk ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800';
                const rowStatusText = isOk ? 'SUPERATO' : (res.error ? 'ERRORE' : 'FALLITO');
                const paramCount = res.comparison ? Object.keys(res.comparison).length : 0;
                const passedParams = res.comparison
                    ? Object.values(res.comparison).filter(c => c.pass).length
                    : 0;
                const paramsSummary = res.error ? 'Errore' : `${passedParams}/${paramCount} OK`;

                return `
                    <tr class="border-b hover:bg-gray-50">
                        <td class="p-3 text-center font-mono text-xs text-gray-500">${idx + 1}</td>
                        <td class="p-3 font-medium text-gray-800">${escapeHtml(res.testName)}</td>
                        <td class="p-3 text-xs text-gray-600">${escapeHtml(res.category || '-')}</td>
                        <td class="p-3 text-center">${getValidationSourceBadgeHTML(res.sourceType)}</td>
                        <td class="p-3 text-xs font-mono text-center text-gray-700">${paramsSummary}</td>
                        <td class="p-3 text-center">
                            <span class="px-2 py-1 text-xs font-semibold rounded-full ${rowBadgeClass}">${rowStatusText}</span>
                        </td>
                        <td class="p-3 text-center">
                            <button type="button" data-validation-detail-id="${escapeHtml(res.testId)}" class="btn-view-validation-detail text-xs bg-indigo-100 text-indigo-800 font-semibold py-1 px-2.5 rounded hover:bg-indigo-200 transition">
                                Dettagli
                            </button>
                        </td>
                    </tr>
                `;
            }).join('');

            suiteContainer.innerHTML = `
                <div class="p-4 rounded-lg border ${bannerClass}">
                    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-3">
                        <h3 class="text-lg font-bold">
                            Esito Batteria Completa:
                            <span class="ml-2 px-3 py-0.5 text-sm rounded-full ${badgeClass}">${statusLabel} (${suite.passed}/${suite.total} superati)</span>
                        </h3>
                        <span class="text-xs opacity-80">Versione v${escapeHtml(suite.appVersion)} • Eseguito il ${escapeHtml(executedAt)}</span>
                    </div>
                    <p class="text-xs opacity-90 mb-4">
                        Composizione batteria: <strong>${normativeCount}</strong> test da norme/guide pubblicate e <strong>${syntheticCount}</strong> test sintetici interni. Clicca su <em>Dettagli</em> in qualsiasi riga per ispezionare input, confronto e passaggi di calcolo.
                    </p>
                    <div class="overflow-x-auto border rounded-lg bg-white">
                        <table class="w-full text-sm text-left">
                            <thead class="bg-gray-100 text-gray-700">
                                <tr>
                                    <th class="p-3 text-center w-10">#</th>
                                    <th class="p-3">Test di Validazione</th>
                                    <th class="p-3">Categoria</th>
                                    <th class="p-3 text-center">Origine</th>
                                    <th class="p-3 text-center">Controlli</th>
                                    <th class="p-3 text-center">Esito</th>
                                    <th class="p-3 text-center">Azione</th>
                                </tr>
                            </thead>
                            <tbody class="divide-y divide-gray-200">
                                ${suiteRowsHTML}
                            </tbody>
                        </table>
                    </div>
                </div>
            `;
            suiteContainer.classList.remove('hidden');
        } else {
            suiteContainer.innerHTML = '';
            suiteContainer.classList.add('hidden');
        }
    }

    // --- Mostra/Nascondi dettagli e gestisci bottone ---
    const selectedTest = VALIDATION_TEST_CASES.find(t => t.id === appState.validation.selectedTestId);

    if (selectedTest) {
        const categoryBadge = selectedTest.category
            ? `<span class="inline-block text-xs font-semibold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 mr-2">${escapeHtml(selectedTest.category)}</span>`
            : '';
        const sourceBadge = `<span class="mr-2">${getValidationSourceBadgeHTML(selectedTest.sourceType)}</span>`;
        const referenceHTML = selectedTest.reference
            ? `<p class="text-xs text-gray-500 mt-1"><strong>Riferimento:</strong> ${escapeHtml(selectedTest.reference)}</p>`
            : '';
        detailsContainer.innerHTML = `
            <div class="flex flex-wrap items-center gap-1 mb-1">
                ${categoryBadge}
                ${sourceBadge}
                <h4 class="font-semibold text-gray-800">Descrizione del Test</h4>
            </div>
            <p class="text-sm text-gray-600">${escapeHtml(selectedTest.description)}</p>
            ${referenceHTML}
        `;
        detailsContainer.classList.remove('hidden');
        runBtn.disabled = false;
    } else {
        detailsContainer.innerHTML = '';
        detailsContainer.classList.add('hidden');
        runBtn.disabled = true;
    }

    // --- Mostra i risultati ---
    const results = appState.validation.results;
    if (results) {
        let content = '';
        if (results.error) {
            content = `<div class="p-4 bg-red-100 border-l-4 border-red-500 text-red-700">
                           <p class="font-bold">Errore nel Test</p>
                           <p>${results.error}</p>
                       </div>`;
        } else {
            let inputDataHTML = '';
            // Mostra i dati di input per i test che li forniscono in modo specifico
            if (results.inputs?.data) {
                 inputDataHTML = `
                    <div class="mb-4 p-4 border rounded-lg bg-gray-50">
                        <h4 class="font-semibold text-gray-700 mb-2">Dati di Input (x_i)</h4>
                        <p class="font-mono text-sm text-gray-800 break-all">${results.inputs.data.join('; ')}</p>
                    </div>
                `;
            }

            const overallStatusClass = results.allPassed ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800";
            const overallStatusText = results.allPassed ? "SUPERATO" : "FALLITO";

            const rowsHTML = Object.keys(results.comparison).map(key => {
                const item = results.comparison[key];
                const statusClass = item.pass ? "bg-green-100 text-green-900" : "bg-red-100 text-red-900";
                const statusText = item.pass ? "Pass" : "Fail";
                const difference = (typeof item.difference === 'number') ? item.difference.toExponential(2) : 'N/A';

                return `
                    <tr class="border-b">
                        <td class="p-3 font-medium text-gray-700">${key.replace(/_/g, ' ')}</td>
                        <td class="p-3 font-mono text-right">${item.calculated}</td>
                        <td class="p-3 font-mono text-right">${item.expected}</td>
                        <td class="p-3 font-mono text-right">${difference}</td>
                        <td class="p-3 text-center">
                            <span class="px-2 py-1 text-xs font-semibold rounded-full ${statusClass}">
                                ${statusText}
                            </span>
                        </td>
                    </tr>
                `;
            }).join('');

            // Messaggio di condizione di superamento dinamico
            const passConditionMessage = results.passCondition ||
                "Il test è considerato superato se la differenza relativa tra il valore calcolato e quello atteso è inferiore o uguale a 1%.";

            let stepsHTML = '';
            if (results.calculationSteps && results.calculationSteps.length > 0) {
                const stepsRows = results.calculationSteps.map((step, index) => {
                    return `
                        <tr class="border-b hover:bg-gray-50">
                            <td class="p-3 text-sm font-medium text-gray-700">${step.step}</td>
                            <td class="p-3 text-sm text-gray-600 font-mono">${step.formula || '-'}</td>
                            <td class="p-3 text-sm text-right font-mono">${step.value}</td>
                            <td class="p-3 text-xs text-gray-500 italic">${step.notes || ''}</td>
                        </tr>
                    `;
                }).join('');

                stepsHTML = `
                    <div class="mt-6">
                        <details class="bg-white border rounded-lg shadow-sm group">
                            <summary class="list-none flex flex-wrap items-center cursor-pointer focus-visible:outline-none focus-visible:ring focus-visible:ring-indigo-500 rounded group-open:rounded-b-none group-open:z-[1] relative">
                                <h3 class="flex flex-1 p-4 font-semibold text-gray-700">Dettagli dei Calcoli</h3>
                                <div class="flex w-10 items-center justify-center">
                                    <div class="border-8 border-transparent border-l-gray-600 ml-2 group-open:rotate-90 transition-transform origin-left"></div>
                                </div>
                            </summary>
                            <div class="p-4 border-t overflow-x-auto">
                                <table class="w-full text-sm text-left">
                                    <thead class="bg-gray-100 text-gray-600 font-medium border-b">
                                        <tr>
                                            <th class="p-3">Passaggio</th>
                                            <th class="p-3">Formula</th>
                                            <th class="p-3 text-right">Valore Calcolato</th>
                                            <th class="p-3">Note</th>
                                        </tr>
                                    </thead>
                                    <tbody class="divide-y divide-gray-100">
                                        ${stepsRows}
                                    </tbody>
                                </table>
                            </div>
                        </details>
                    </div>
                `;
            }

            // Enhanced Input Display
            if (results.inputs) {
                let formattedInputs = '';
                for (const [key, value] of Object.entries(results.inputs)) {
                    let displayValue = value;
                    if (Array.isArray(value)) {
                        displayValue = `[${value.join(', ')}]`;
                    } else if (typeof value === 'object' && value !== null) {
                        displayValue = JSON.stringify(value);
                    }
                    formattedInputs += `<div class="flex justify-between py-1 border-b border-gray-100 last:border-0"><span class="font-medium text-gray-600">${key}:</span> <span class="font-mono text-gray-800 break-all ml-4 text-right">${displayValue}</span></div>`;
                }

                inputDataHTML = `
                    <div class="mb-6 p-4 border rounded-lg bg-blue-50 border-blue-200">
                        <h4 class="font-bold text-blue-800 mb-3 flex items-center">
                            <svg class="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                            Dati di Input
                        </h4>
                        <div class="text-sm">
                            ${formattedInputs}
                        </div>
                    </div>
                `;
            }


            content = `
                ${inputDataHTML}
                <div class="p-4 rounded-lg border ${results.allPassed ? 'border-green-300 bg-green-50' : 'border-red-300 bg-red-50'}">
                     <h3 class="text-xl font-bold mb-4 text-gray-800">Risultati del Test: <span class="px-3 py-1 text-lg rounded-full ${overallStatusClass}">${overallStatusText}</span></h3>
                      <p class="text-sm text-gray-600 mb-4">${passConditionMessage}</p>
                     <div class="overflow-x-auto border rounded-lg bg-white">
                        <table class="w-full text-sm">
                            <thead class="bg-gray-200">
                                <tr>
                                    <th class="p-3 text-left">Parametro</th>
                                    <th class="p-3 text-right">Valore Calcolato</th>
                                    <th class="p-3 text-right">Condizione Attesa</th>
                                    <th class="p-3 text-right">Differenza Assoluta</th>
                                    <th class="p-3 text-center">Stato</th>
                                </tr>
                            </thead>
                            <tbody class="divide-y divide-gray-200">
                                ${rowsHTML}
                            </tbody>
                        </table>
                     </div>
                </div>
                ${stepsHTML}
            `;
        }
        resultsContainer.innerHTML = content;
        resultsContainer.classList.remove('hidden');

        // Trigger MathJax rendering
        if (window.MathJax && window.MathJax.typesetPromise) {
            window.MathJax.typesetPromise([resultsContainer]).catch((err) => console.log('MathJax error:', err));
        }
    } else {
        resultsContainer.innerHTML = '';
        resultsContainer.classList.add('hidden');
    }
}

function renderCalibrationSolutionUncertainty() {
    const container = document.getElementById('calibration-solution-calculators-container');
    if (!container) return;

    const calibrationPoints = appState.calibration.points;

    if (calibrationPoints.length === 0) {
        container.innerHTML = `<div class="p-4 bg-gray-50 rounded-lg border text-center text-gray-600">
            <p>Questa sezione si attiva quando sono presenti punti di taratura nella scheda "Incertezza di Taratura".</p>
            <p class="mt-2 text-sm">Assicurati di aver inserito almeno un punto di taratura.</p>
        </div>`;
        return;
    }

    let content = '';
    calibrationPoints.forEach(point => {
        if (!appState.calibrationSolutionUncertainty[point.id]) {
            appState.calibrationSolutionUncertainty[point.id] = {
                initialConcentration: null,
                initialUncertainty: null,
                unit: 'mg/L',
                steps: []
            };
        }
        const pointState = appState.calibrationSolutionUncertainty[point.id];

        let stepsHTML = '';
        if (pointState.steps.length > 0) {
            pointState.steps.forEach((step, stepIndex) => {
                const flaskOptions = Object.keys(appState.libraries.glassware).map(key => {
                    const flask = appState.libraries.glassware[key];
                    const isSelected = key === step.dilutionFlask ? 'selected' : '';
                    return `<option value="${key}" ${isSelected}>${key} (Vol: ${flask.volume} mL, Tol: ±${flask.uncertainty} mL)</option>`;
                }).join('');

                let withdrawalsHTML = '';
                 if (step.withdrawals.length > 0) {
                    step.withdrawals.forEach((withdrawal) => {
                        const pipetteOptions = Object.keys(appState.libraries.pipettes).map(key => {
                            const isSelected = key === withdrawal.pipette ? 'selected' : '';
                            return `<option value="${key}" ${isSelected}>${key}</option>`;
                        }).join('');

                        let volHint = '';
                        if (withdrawal.pipette && appState.libraries.pipettes[withdrawal.pipette]) {
                            const points = appState.libraries.pipettes[withdrawal.pipette].calibrationPoints.map(p => p.volume);
                            if (points.length > 0) volHint = `(min: ${Math.min(...points)}, max: ${Math.max(...points)})`;
                        }

                        const uncertaintyValue = withdrawal.pipetteUncertainty_U_perc !== undefined && withdrawal.pipetteUncertainty_U_perc !== null ? withdrawal.pipetteUncertainty_U_perc.toFixed(2) : '';
                        const uncertaintyDisplayHTML = `
                            <div class="w-1/3">
                                <label class="block text-xs font-medium text-gray-600">U (%)</label>
                                <input type="text" class="w-full p-1 border-gray-200 bg-gray-100 rounded-md text-sm text-center" value="${uncertaintyValue}" readonly title="Incertezza estesa (U%) calcolata per la pipetta e il volume selezionati.">
                            </div>
                        `;

                        const pipetteUncertaintyNote = withdrawal.pipetteUncertaintyRelPerc ?
                            `<div class="text-xs text-gray-500 mt-1" title="Incertezza tipo relativa del prelievo con la pipetta (u_rel)">u_rel(pipetta): <strong>${withdrawal.pipetteUncertaintyRelPerc.toFixed(3)} %</strong></div>` : '';

                        withdrawalsHTML += `
                            <div class="bg-gray-100 p-3 rounded-md">
                                <div class="flex justify-between items-start mb-2">
                                    <div class="flex-grow pr-4">
                                        <label class="block text-xs font-medium text-gray-600">Pipetta</label>
                                        <select data-point-id="${point.id}" data-step-id="${step.id}" data-withdrawal-id="${withdrawal.id}" data-field="pipette" class="calsol-input-withdrawal-pipette w-full p-1 border border-gray-300 rounded-md text-sm">
                                             <option value="">-- Seleziona --</option>
                                             ${pipetteOptions}
                                        </select>
                                    </div>
                                    <button data-point-id="${point.id}" data-step-id="${step.id}" data-withdrawal-id="${withdrawal.id}" class="btn-remove-calsol-withdrawal text-red-500 hover:text-red-700 font-bold text-xl leading-none mt-1" title="Rimuovi Prelievo">&times;</button>
                                </div>
                                <div class="flex items-end space-x-2">
                                    <div class="flex-grow">
                                        <label class="block text-xs font-medium text-gray-600">Volume (mL) <span class="text-gray-400 font-mono">${volHint}</span></label>
                                        <input type="number" data-point-id="${point.id}" data-step-id="${step.id}" data-withdrawal-id="${withdrawal.id}" data-field="volume" class="calsol-input w-full p-1 border border-gray-300 rounded-md text-sm" value="${withdrawal.volume !== null ? withdrawal.volume : ''}" placeholder="Volume">
                                    </div>
                                    ${uncertaintyDisplayHTML}
                                </div>
                                ${pipetteUncertaintyNote}
                            </div>
                        `;
                    });
                } else {
                    withdrawalsHTML = `<p class="text-sm text-gray-500 bg-gray-100 p-2 rounded-md">Nessun prelievo aggiunto.</p>`;
                }

                const flaskUncertaintyNote = step.flaskUncertaintyRelPerc ?
                    `<div class="text-xs text-gray-500 mt-1" title="Incertezza tipo relativa del volume del matraccio (u_rel)">u_rel(matraccio): <strong>${step.flaskUncertaintyRelPerc.toFixed(3)} %</strong></div>` : '';

                const intermediateResultNote = step.intermediateConcentration ?
                    `<div class="mt-4 pt-3 border-t border-gray-300 text-sm font-medium text-gray-700">
                        <p>Risultato intermedio:
                           <span class="font-bold text-blue-600">${step.intermediateConcentration.toPrecision(4)}</span> ${point.unit}
                           (u_rel: <span class="font-bold text-blue-600">${step.intermediateUncertaintyRelPerc.toFixed(2)} %</span>)
                        </p>
                    </div>` : '';

                stepsHTML += `
                    <div class="p-4 border-2 rounded-lg relative bg-gray-50 border-gray-200">
                        <button data-point-id="${point.id}" data-step-id="${step.id}" class="btn-remove-calsol-step absolute top-2 right-2 text-red-500 hover:text-red-700 font-bold text-xl leading-none" title="Rimuovi Passaggio">&times;</button>
                        <h4 class="text-lg font-semibold text-gray-700 mb-4">Passaggio di Preparazione ${stepIndex + 1}</h4>

                        <div class="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
                            <div class="space-y-2">
                                 <h5 class="font-semibold text-gray-600">Prelievi</h5>
                                <div id="calsol-withdrawals-container-${step.id}" class="mt-1 space-y-3">
                                    ${withdrawalsHTML}
                                </div>
                                <button data-point-id="${point.id}" data-step-id="${step.id}" class="btn-add-calsol-withdrawal mt-2 text-xs bg-blue-100 text-blue-800 font-semibold py-1 px-2 rounded-md hover:bg-blue-200">+ Aggiungi Prelievo</button>
                            </div>
                            <div class="space-y-4">
                                <h5 class="font-semibold text-gray-600">Preparazione</h5>
                                <div>
                                    <label for="calsol-flask-select-${step.id}" class="block text-sm font-medium text-gray-700">Matraccio di diluizione finale</label>
                                    <select id="calsol-flask-select-${step.id}" data-point-id="${point.id}" data-step-id="${step.id}" data-field="dilutionFlask" class="calsol-input mt-1 w-full p-2 border border-gray-300 rounded-md">
                                        <option value="">-- Seleziona un matraccio --</option>
                                        ${flaskOptions}
                                    </select>
                                    ${flaskUncertaintyNote}
                                </div>
                            </div>
                        </div>
                        ${intermediateResultNote}
                    </div>
                `;
            });
        } else {
            stepsHTML = `<p class="text-gray-500 italic p-4 text-center">Nessun passaggio di preparazione definito. Aggiungine uno per iniziare.</p>`;
        }

        let resultsHTML = '';
        const results = pointState.results;
        if (results) {
            resultsHTML = `
                <div class="mt-4 pt-4 border-t">
                    <h4 class="text-md font-semibold text-gray-700 mb-2">Riepilogo Finale</h4>
                    <div class="mt-3 text-right">
                        <p class="text-sm text-gray-600">Concentrazione Finale Calcolata: <span class="font-bold text-lg text-black">${results.finalConcentration.toPrecision(4)} ${point.unit}</span></p>
                        <p class="text-sm text-gray-600">Valore Nominale Punto di Taratura: <span class="font-bold text-lg text-black">${parseFloat(point.x).toPrecision(4)} ${point.unit}</span></p>
                        <p class="text-sm text-gray-600">Incertezza tipo composta (u_c): <span class="font-bold text-black">${results.u_comp.toPrecision(3)}</span></p>
                        <p class="text-sm text-gray-600">Incertezza tipo composta relativa (u_c %): <span class="font-bold text-black">${results.u_comp_rel_perc.toFixed(2)} %</span></p>
                    </div>
                </div>
            `;
        }

        const initialUncertaintyNote = pointState.initialUncertaintyRelPerc ?
            `<div class="text-xs text-gray-500 mt-1" title="Incertezza tipo relativa del materiale di riferimento (u_rel)">u_rel(certificato): <strong>${pointState.initialUncertaintyRelPerc.toFixed(3)} %</strong></div>` : '';

        content += `
            <div class="bg-white p-6 rounded-lg shadow-md border border-gray-200 mb-6">
                <h3 class="text-xl font-semibold text-gray-800 mb-4">Preparazione per Punto di Taratura: <span class="font-bold">${point.x} ${point.unit}</span></h3>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 border rounded-md bg-gray-50 mb-4">
                    <div>
                        <label for="calsol-initial-conc-${point.id}" class="block text-sm font-medium text-gray-700">Concentrazione Materiale di Riferimento</label>
                        <div class="flex items-center space-x-2 mt-1">
                            <input type="number" id="calsol-initial-conc-${point.id}" data-point-id="${point.id}" data-field="initialConcentration" class="calsol-input w-full p-2 border border-gray-300 rounded-md" value="${pointState.initialConcentration !== null ? pointState.initialConcentration : ''}" placeholder="Es: 1000">
                            <select data-point-id="${point.id}" data-field="unit" class="calsol-input w-auto p-2 border border-gray-300 rounded-md bg-gray-50 text-sm">
                                <option value="mg/L" ${pointState.unit === 'mg/L' ? 'selected' : ''}>mg/L</option>
                                <option value="µg/L" ${pointState.unit === 'µg/L' ? 'selected' : ''}>µg/L</option>
                            </select>
                        </div>
                    </div>
                    <div>
                        <label for="calsol-initial-unc-${point.id}" class="block text-sm font-medium text-gray-700">Incertezza del certificato (U %)</label>
                        <input type="number" id="calsol-initial-unc-${point.id}" data-point-id="${point.id}" data-field="initialUncertainty" class="calsol-input mt-1 w-full p-2 border border-gray-300 rounded-md" value="${pointState.initialUncertainty !== null ? pointState.initialUncertainty : ''}" placeholder="Es: 0.5">
                        ${initialUncertaintyNote}
                    </div>
                </div>

                <div id="calsol-steps-container-${point.id}" class="space-y-6">
                    ${stepsHTML}
                </div>

                <div class="mt-4 pt-4 border-t flex justify-between items-center">
                    <button data-point-id="${point.id}" class="btn-add-calsol-step text-sm bg-blue-100 text-blue-800 font-semibold py-2 px-4 rounded-md hover:bg-blue-200 transition">+ Aggiungi Passaggio</button>
                    <div id="calsol-results-container-${point.id}" class="flex-grow ml-4">
                         ${resultsHTML}
                    </div>
                </div>
            </div>
        `;
    });
    container.innerHTML = content;
}

function renderLibraries() {
    // Render Glassware Table
    const glasswareTableBody = document.getElementById('glassware-library-table');
    if (glasswareTableBody) {
        glasswareTableBody.innerHTML = Object.entries(appState.libraries.glassware)
            .map(([name, item]) => `
            <tr class="border-b hover:bg-gray-50">
                <td class="p-3">${name}</td>
                <td class="p-3 font-mono">${item.volume}</td>
                <td class="p-3 font-mono">${item.uncertainty}</td>
                <td class="p-3 space-x-2 whitespace-nowrap">
                    <button data-library="glassware" data-name="${name}" class="btn-edit-library-item text-xs bg-yellow-100 text-yellow-800 font-semibold py-1 px-2 rounded-md hover:bg-yellow-200">Modifica</button>
                    <button data-library="glassware" data-name="${name}" class="btn-duplicate-library-item text-xs bg-blue-100 text-blue-800 font-semibold py-1 px-2 rounded-md hover:bg-blue-200">Duplica</button>
                    <button data-library="glassware" data-name="${name}" class="btn-remove-library-item text-xs bg-red-100 text-red-800 font-semibold py-1 px-2 rounded-md hover:bg-red-200">Rimuovi</button>
                </td>
            </tr>`)
            .join('');
    }

    // Render Pipette Table
    const pipetteTableBody = document.getElementById('pipette-library-table');
    if (pipetteTableBody) {
        pipetteTableBody.innerHTML = Object.entries(appState.libraries.pipettes)
            .map(([id, item]) => {
                const pointsSummary = item.calibrationPoints.map(p => `${p.volume}mL (${p.U_rel_percent}%)`).join(', ');
                return `
            <tr class="border-b hover:bg-gray-50">
                <td class="p-3">${id}</td>
                <td class="p-3 text-xs font-mono">${pointsSummary}</td>
                <td class="p-3 space-x-2 whitespace-nowrap">
                    <button data-library="pipettes" data-name="${id}" class="btn-edit-library-item text-xs bg-yellow-100 text-yellow-800 font-semibold py-1 px-2 rounded-md hover:bg-yellow-200">Modifica</button>
                    <button data-library="pipettes" data-name="${id}" class="btn-duplicate-library-item text-xs bg-blue-100 text-blue-800 font-semibold py-1 px-2 rounded-md hover:bg-blue-200">Duplica</button>
                    <button data-library="pipettes" data-name="${id}" class="btn-remove-library-item text-xs bg-red-100 text-red-800 font-semibold py-1 px-2 rounded-md hover:bg-red-200">Rimuovi</button>
                </td>
            </tr>`;
            })
            .join('');
    }

    // Render Balances Table
    const balancesTableBody = document.getElementById('balances-library-table');
    if (balancesTableBody) {
        balancesTableBody.innerHTML = Object.entries(appState.libraries.balances)
            .map(([id, item]) => {
                const minWeightDisplay = item.minWeight !== null && item.minWeight !== undefined ? item.minWeight : '-';
                const capacityDisplay = item.capacity !== null && item.capacity !== undefined ? item.capacity : '-';
                const alphaDisplay = item.alpha !== null && item.alpha !== undefined ? item.alpha : '-';
                const betaDisplay = item.beta !== null && item.beta !== undefined ? Number(item.beta).toExponential(2) : '-';

                return `
            <tr class="border-b hover:bg-gray-50">
                <td class="p-3 font-medium">${id}</td>
                <td class="p-3 font-mono">${minWeightDisplay}</td>
                <td class="p-3 font-mono">${capacityDisplay}</td>
                <td class="p-3 font-mono">${alphaDisplay}</td>
                <td class="p-3 font-mono">${betaDisplay}</td>
                <td class="p-3 space-x-2 whitespace-nowrap">
                    <button data-library="balances" data-name="${id}" class="btn-edit-library-item text-xs bg-yellow-100 text-yellow-800 font-semibold py-1 px-2 rounded-md hover:bg-yellow-200">Modifica</button>
                    <button data-library="balances" data-name="${id}" class="btn-duplicate-library-item text-xs bg-blue-100 text-blue-800 font-semibold py-1 px-2 rounded-md hover:bg-blue-200">Duplica</button>
                    <button data-library="balances" data-name="${id}" class="btn-remove-library-item text-xs bg-red-100 text-red-800 font-semibold py-1 px-2 rounded-md hover:bg-red-200">Rimuovi</button>
                </td>
            </tr>`;
            })
            .join('');
    }
}

function renderLibraryTabs() {
    const activeSubTab = appState.ui.activeLibrarySubTab;
    document.querySelectorAll('.subtab-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.subtabName === activeSubTab);
    });
    document.getElementById('subcontent-vetreria').classList.toggle('hidden', activeSubTab !== 'vetreria');
    document.getElementById('subcontent-pipette').classList.toggle('hidden', activeSubTab !== 'pipette');
    document.getElementById('subcontent-bilance').classList.toggle('hidden', activeSubTab !== 'bilance');
    document.getElementById('subcontent-metodi').classList.toggle('hidden', activeSubTab !== 'metodi');
    document.getElementById('subcontent-criteri').classList.toggle('hidden', activeSubTab !== 'criteri');
}

function renderReportSubTabs() {
    const activeSubTab = appState.ui.activeReportSubTab;
    if (!activeSubTab) return; // Guard clause

    // Gestisce i pulsanti delle sotto-schede del report
    document.querySelectorAll('.report-subtab-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.subtabName === activeSubTab);
    });

    // Gestisce la visibilità dei contenuti del report
    const reportProgettoContent = document.getElementById('subcontent-report-progetto');
    const reportMultiProgettoContent = document.getElementById('subcontent-report-multiprogetto');

    if (reportProgettoContent) {
        reportProgettoContent.classList.toggle('hidden', activeSubTab !== 'report-progetto');
    }
    if (reportMultiProgettoContent) {
        reportMultiProgettoContent.classList.toggle('hidden', activeSubTab !== 'report-multiprogetto');
    }
}

function renderTreatments() {
    const container = document.getElementById('treatments-container');
    if (!container) return;

    // Se non ci sono campioni da trattare, mostra un messaggio e esci.
    if (appState.treatments.length === 0) {
        container.innerHTML = `<div class="p-4 bg-gray-50 rounded-lg border text-center text-gray-600">
            <p>Nessun campione in trattamento. Fai clic su "Aggiungi Campione da Trattare" per iniziare.</p>
        </div>`;
        return;
    }

    const usedSampleIds = new Set(appState.treatments.map(ts => ts.sampleId).filter(id => id !== null));
    const availableSamples = appState.samples.filter(s => !usedSampleIds.has(s.id));

    const sampleMap = new Map();
    for (let i = 0; i < appState.samples.length; i++) {
        sampleMap.set(appState.samples[i].id, appState.samples[i]);
    }

    const matrixSpikes = Object.keys(appState.spikeUncertainty)
        .filter(sampleId => appState.spikeUncertainty[sampleId].results)
        .map(sampleId => {
            const sample = sampleMap.get(parseInt(sampleId)) || sampleMap.get(sampleId);
            return {
                id: sampleId,
                name: sample ? sample.name : `Campione ${sampleId}`,
                concentration: appState.spikeUncertainty[sampleId].results.finalConcentration,
                uncertainty: appState.spikeUncertainty[sampleId].results.u_comp_rel_perc
            };
        });

    let content = '';
    const baseSampleOptionsHTML = availableSamples.map(s => `<option value="${s.id}">${s.name}</option>`).join('');

    appState.treatments.forEach(treatmentSample => {
        let sampleOptionsHTML = baseSampleOptionsHTML;
        if (treatmentSample.sampleId) {
            const currentSample = sampleMap.get(treatmentSample.sampleId);
            if (currentSample) {
                sampleOptionsHTML += `<option value="${currentSample.id}" selected>${currentSample.name}</option>`;
            }
        }

        let treatmentsHTML = '';
        treatmentSample.treatments.forEach((treatment, index) => {
            const isFirst = index === 0;
            let sourceSelectionHTML = '';

            // --- HTML per la selezione della sorgente (solo per il primo trattamento) ---
            if (isFirst) {
                const matrixSpikeOptions = matrixSpikes.map(ms => `<option value="${ms.id}" ${treatment.source.spikeSampleId == ms.id ? 'selected' : ''}>Spike: ${ms.name}</option>`).join('');
                sourceSelectionHTML = `
                    <div class="p-3 bg-gray-100 rounded-md border">
                        <label class="block text-sm font-medium text-gray-700 mb-1">Sorgente Dati Iniziali</label>
                        <select data-treatment-sample-id="${treatmentSample.id}" data-treatment-id="${treatment.id}" data-field="sourceType" class="treatment-input w-full p-1 border-gray-300 rounded-md text-sm">
                            <option value="manual" ${treatment.source.type === 'manual' ? 'selected' : ''}>Inserimento Manuale</option>
                            <option value="spike" ${treatment.source.type === 'spike' ? 'selected' : ''}>Da Matrix Spike</option>
                        </select>
                        ${treatment.source.type === 'manual' ? `
                            <div class="grid grid-cols-2 gap-2 mt-2">
                                <div>
                                    <label class="block text-xs font-medium text-gray-600">Concentrazione</label>
                                    <input type="text" inputmode="decimal" data-treatment-sample-id="${treatmentSample.id}" data-treatment-id="${treatment.id}" data-field="sourceManualConcentration" class="treatment-input w-full p-1 border-gray-300 rounded-md text-sm" value="${treatment.source.manualConcentration !== null ? String(treatment.source.manualConcentration).replace('.', ',') : ''}" placeholder="Conc. iniziale">
                                </div>
                                <div>
                                    <label class="block text-xs font-medium text-gray-600">U% (k=2)</label>
                                    <input type="text" inputmode="decimal" data-treatment-sample-id="${treatmentSample.id}" data-treatment-id="${treatment.id}" data-field="sourceManualUncertainty" class="treatment-input w-full p-1 border-gray-300 rounded-md text-sm" value="${treatment.source.manualUncertainty !== null ? String(treatment.source.manualUncertainty).replace('.', ',') : ''}" placeholder="Incertezza %">
                                </div>
                            </div>
                        ` : ''}
                        ${treatment.source.type === 'spike' ? `
                            <div class="mt-2">
                                <label class="block text-xs font-medium text-gray-600">Seleziona Matrix Spike</label>
                                <select data-treatment-sample-id="${treatmentSample.id}" data-treatment-id="${treatment.id}" data-field="sourceSpikeSampleId" class="treatment-input w-full p-1 border-gray-300 rounded-md text-sm">
                                    <option value="">-- Seleziona Spike --</option>
                                    ${matrixSpikeOptions}
                                </select>
                            </div>
                        ` : ''}
                    </div>`;
            }

            // --- HTML per i diversi tipi di trattamento ---
            let treatmentFieldsHTML = '';
            const flaskOptions = Object.keys(appState.libraries.glassware).map(key => `<option value="${key}">${key}</option>`).join('');

            switch (treatment.type) {
                case 'diluizione':
                    let withdrawalsHTML = '';
                    if (treatment.withdrawals && treatment.withdrawals.length > 0) {
                        treatment.withdrawals.forEach(w => {
                            const pipetteOptions = Object.keys(appState.libraries.pipettes).map(key => `<option value="${key}" ${w.pipette === key ? 'selected' : ''}>${key}</option>`).join('');

                            let volHint = '';
                            if (w.pipette && appState.libraries.pipettes[w.pipette]) {
                                const points = appState.libraries.pipettes[w.pipette].calibrationPoints.map(p => p.volume);
                                if (points.length > 0) volHint = `(min: ${Math.min(...points)}, max: ${Math.max(...points)})`;
                            }

                            const uncertaintyValue = w.pipetteUncertainty_U_perc !== undefined && w.pipetteUncertainty_U_perc !== null ? w.pipetteUncertainty_U_perc.toFixed(2) : '';
                            const uncertaintyDisplayHTML = `
                                <div class="w-1/3">
                                    <label class="block text-xs font-medium text-gray-600">U (%)</label>
                                    <input type="text" class="w-full p-1 border-gray-200 bg-gray-100 rounded-md text-sm text-center" value="${uncertaintyValue}" readonly title="Incertezza estesa (U%) calcolata per la pipetta e il volume selezionati.">
                                </div>
                            `;

                            withdrawalsHTML += `
                                <div class="bg-gray-100 p-3 rounded-md border border-gray-200">
                                    <div class="flex justify-between items-start mb-2">
                                        <div class="flex-grow pr-4">
                                            <label class="block text-xs font-medium text-gray-600">Pipetta</label>
                                            <select data-treatment-sample-id="${treatmentSample.id}" data-treatment-id="${treatment.id}" data-withdrawal-id="${w.id}" data-field="pipette" class="treatment-input w-full p-1 border border-gray-300 rounded-md text-sm">
                                                <option value="">-- Seleziona --</option>
                                                ${pipetteOptions}
                                            </select>
                                        </div>
                                        <button data-treatment-sample-id="${treatmentSample.id}" data-treatment-id="${treatment.id}" data-withdrawal-id="${w.id}" class="btn-remove-treatment-withdrawal text-red-500 hover:text-red-700 font-bold text-xl leading-none mt-1" title="Rimuovi Prelievo">&times;</button>
                                    </div>
                                    <div class="flex items-end space-x-2">
                                        <div class="flex-grow">
                                            <label class="block text-xs font-medium text-gray-600">Volume (mL) <span class="text-gray-400 font-mono">${volHint}</span></label>
                                            <input type="text" inputmode="decimal" data-treatment-sample-id="${treatmentSample.id}" data-treatment-id="${treatment.id}" data-withdrawal-id="${w.id}" data-field="volume" class="treatment-input w-full p-1 border border-gray-300 rounded-md text-sm" value="${w.volume !== null ? String(w.volume).replace('.',',') : ''}" placeholder="Volume">
                                        </div>
                                        ${uncertaintyDisplayHTML}
                                    </div>
                                    ${w.pipetteUncertaintyRelPerc ? `<div class="text-xs text-gray-500 mt-1" title="Incertezza tipo relativa del prelievo (u_rel)">u_rel(pipetta): <strong>${w.pipetteUncertaintyRelPerc.toFixed(3)} %</strong></div>` : ''}
                                </div>
                            `;
                        });
                    }

                    let dilutionMethodHTML = `
                        <div>
                            <label class="block text-sm font-medium text-gray-700">Tipo di diluizione</label>
                            <div class="mt-1 flex rounded-md shadow-sm">
                                <button data-treatment-sample-id="${treatmentSample.id}" data-treatment-id="${treatment.id}" data-field="dilutionType" data-value="bringToVolume" class="dilution-type-btn ${treatment.dilutionType === 'bringToVolume' ? 'active' : ''} relative inline-flex items-center px-4 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-700 hover:bg-gray-50 focus:z-10 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500">
                                    Porta a Volume
                                </button>
                                <button data-treatment-sample-id="${treatmentSample.id}" data-treatment-id="${treatment.id}" data-field="dilutionType" data-value="addSolvent" class="dilution-type-btn ${treatment.dilutionType === 'addSolvent' ? 'active' : ''} -ml-px relative inline-flex items-center px-4 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-700 hover:bg-gray-50 focus:z-10 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500">
                                    Aggiungi Solvente
                                </button>
                            </div>
                        </div>
                    `;

                    let dilutionInputsHTML = '';
                    if (treatment.dilutionType === 'bringToVolume') {
                        const flaskUncertaintyNote = treatment.flaskUncertaintyRelPerc ?
                            `<div class="text-xs text-gray-500 mt-1" title="Incertezza tipo relativa del matraccio (u_rel)">u_rel(matraccio): <strong>${treatment.flaskUncertaintyRelPerc.toFixed(3)} %</strong></div>` : '';
                        dilutionInputsHTML = `
                            <div>
                                <label class="block text-sm font-medium text-gray-700">Matraccio di diluizione finale</label>
                                <select data-treatment-sample-id="${treatmentSample.id}" data-treatment-id="${treatment.id}" data-field="dilutionFlask" class="treatment-input mt-1 w-full p-2 border border-gray-300 rounded-md">
                                    <option value="">-- Seleziona un matraccio --</option>
                                    ${Object.keys(appState.libraries.glassware).map(key => {
                                        const flask = appState.libraries.glassware[key];
                                        const isSelected = key === treatment.dilutionFlask ? 'selected' : '';
                                        return `<option value="${key}" ${isSelected}>${key} (Vol: ${flask.volume} mL, Tol: ±${flask.uncertainty} mL)</option>`;
                                    }).join('')}
                                </select>
                                ${flaskUncertaintyNote}
                            </div>
                        `;
                    } else { // addSolvent
                        const solventPipetteOptions = Object.keys(appState.libraries.pipettes).map(key => `<option value="${key}" ${treatment.addedSolventPipette === key ? 'selected' : ''}>${key}</option>`).join('');
                        const solventPipetteUncertaintyNote = treatment.addedSolventPipetteUncertaintyRelPerc ?
                            `<div class="text-xs text-gray-500 mt-1" title="Incertezza tipo relativa della pipetta per l'aggiunta di solvente (u_rel)">u_rel(pipetta solv.): <strong>${treatment.addedSolventPipetteUncertaintyRelPerc.toFixed(3)} %</strong></div>` : '';

                        let volHint = '';
                        if (treatment.addedSolventPipette && appState.libraries.pipettes[treatment.addedSolventPipette]) {
                            const points = appState.libraries.pipettes[treatment.addedSolventPipette].calibrationPoints.map(p => p.volume);
                            if (points.length > 0) volHint = `(min: ${Math.min(...points)}, max: ${Math.max(...points)})`;
                        }

                        const uncertaintyValue = treatment.addedSolventPipette_U_perc !== undefined && treatment.addedSolventPipette_U_perc !== null ? treatment.addedSolventPipette_U_perc.toFixed(2) : '';
                        const uncertaintyDisplayHTML = `
                            <div class="w-1/3">
                                <label class="block text-xs font-medium text-gray-600">U (%)</label>
                                <input type="text" class="w-full p-1 border-gray-200 bg-gray-100 rounded-md text-sm text-center" value="${uncertaintyValue}" readonly title="Incertezza estesa (U%) calcolata per la pipetta e il volume selezionati.">
                            </div>
                        `;

                        dilutionInputsHTML = `
                            <div class="space-y-3 p-3 bg-gray-100 rounded-md border">
                                <div>
                                    <label class="block text-sm font-medium text-gray-700">Pipetta per Solvente</label>
                                    <select data-treatment-sample-id="${treatmentSample.id}" data-treatment-id="${treatment.id}" data-field="addedSolventPipette" class="treatment-input mt-1 w-full p-2 border border-gray-300 rounded-md">
                                        <option value="">-- Seleziona pipetta --</option>
                                        ${solventPipetteOptions}
                                    </select>
                                </div>
                                <div class="flex items-end space-x-2">
                                    <div class="flex-grow">
                                        <label class="block text-sm font-medium text-gray-700">Volume Solvente (mL) <span class="text-gray-400 font-mono">${volHint}</span></label>
                                        <input type="text" inputmode="decimal" data-treatment-sample-id="${treatmentSample.id}" data-treatment-id="${treatment.id}" data-field="addedSolventVolume" class="treatment-input mt-1 w-full p-1 border border-gray-300 rounded-md text-sm" value="${treatment.addedSolventVolume !== null ? String(treatment.addedSolventVolume).replace('.',',') : ''}" placeholder="Volume">
                                    </div>
                                    ${uncertaintyDisplayHTML}
                                </div>
                                ${solventPipetteUncertaintyNote}
                            </div>
                        `;
                    }

                    treatmentFieldsHTML = `
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
                            <!-- Colonna Sinistra: Prelievi -->
                            <div class="space-y-2">
                                 <h5 class="font-semibold text-gray-600">Prelievi</h5>
                                <div class="mt-1 space-y-3">
                                    ${withdrawalsHTML}
                                </div>
                                <button data-treatment-sample-id="${treatmentSample.id}" data-treatment-id="${treatment.id}" class="btn-add-treatment-withdrawal mt-2 text-xs bg-blue-100 text-blue-800 font-semibold py-1 px-2 rounded-md hover:bg-blue-200">+ Aggiungi Prelievo</button>
                            </div>

                            <!-- Colonna Destra: Preparazione (Diluizione) -->
                            <div class="space-y-4">
                                <h5 class="font-semibold text-gray-600">Preparazione</h5>
                                ${dilutionMethodHTML}
                                ${dilutionInputsHTML}
                            </div>
                        </div>`;
                    break;
                case 'estrazione':
                    const initialFlaskUncertaintyNote_est = treatment.initialFlaskUncertaintyRelPerc ? `<div class="text-xs text-gray-500 mt-1" title="Incertezza tipo relativa del matraccio (u_rel)">u_rel: <strong>${treatment.initialFlaskUncertaintyRelPerc.toFixed(3)} %</strong></div>` : '';
                    const initialVolumeHTML = `
                        <div>
                            <label class="block text-sm font-medium text-gray-700">Volume Iniziale (Matraccio)</label>
                            <select data-treatment-sample-id="${treatmentSample.id}" data-treatment-id="${treatment.id}" data-field="initialVolumeFlask" class="treatment-input w-full p-1 border-gray-300 rounded-md text-sm">
                                <option value="">-- Seleziona --</option>
                                ${Object.keys(appState.libraries.glassware).map(key => {
                                    const flask = appState.libraries.glassware[key];
                                    const isSelected = key === treatment.initialVolumeFlask ? 'selected' : '';
                                    return `<option value="${key}" ${isSelected}>${key} (Vol: ${flask.volume} mL, Tol: ±${flask.uncertainty} mL)</option>`;
                                }).join('')}
                            </select>
                            ${initialFlaskUncertaintyNote_est}
                        </div>`;

                    let finalVolumeHTML = '';
                    const isMatraccio = treatment.extractionMethod === 'matraccio';

                    const radioButtonsHTML = `
                        <div class="flex items-center space-x-4">
                            <div class="flex items-center">
                                <input type="radio" id="method-matraccio-${treatment.id}" name="extraction-method-${treatment.id}" value="matraccio" class="extraction-method-radio h-4 w-4 text-indigo-600 border-gray-300 focus:ring-indigo-500" ${isMatraccio ? 'checked' : ''}
                                       data-treatment-sample-id="${treatmentSample.id}" data-treatment-id="${treatment.id}">
                                <label for="method-matraccio-${treatment.id}" class="ml-2 block text-sm font-medium text-gray-700">Matraccio</label>
                            </div>
                            <div class="flex items-center">
                                <input type="radio" id="method-pipetta-${treatment.id}" name="extraction-method-${treatment.id}" value="pipetta" class="extraction-method-radio h-4 w-4 text-indigo-600 border-gray-300 focus:ring-indigo-500" ${!isMatraccio ? 'checked' : ''}
                                       data-treatment-sample-id="${treatmentSample.id}" data-treatment-id="${treatment.id}">
                                <label for="method-pipetta-${treatment.id}" class="ml-2 block text-sm font-medium text-gray-700">Pipetta</label>
                            </div>
                        </div>`;

                    let matraccioInputsHTML = '';
                    if (isMatraccio) {
                        const finalFlaskUncertaintyNote_est = treatment.finalFlaskUncertaintyRelPerc ? `<div class="text-xs text-gray-500 mt-1" title="Incertezza tipo relativa del matraccio (u_rel)">u_rel: <strong>${treatment.finalFlaskUncertaintyRelPerc.toFixed(3)} %</strong></div>` : '';
                        matraccioInputsHTML = `
                            <div>
                                <label class="block text-sm font-medium text-gray-700">Volume Finale (Matraccio)</label>
                                <select data-treatment-sample-id="${treatmentSample.id}" data-treatment-id="${treatment.id}" data-field="finalVolumeFlask" class="treatment-input w-full p-1 border-gray-300 rounded-md text-sm">
                                    <option value="">-- Seleziona --</option>
                                    ${Object.keys(appState.libraries.glassware).map(key => {
                                        const flask = appState.libraries.glassware[key];
                                        const isSelected = key === treatment.finalVolumeFlask ? 'selected' : '';
                                        return `<option value="${key}" ${isSelected}>${key} (Vol: ${flask.volume} mL, Tol: ±${flask.uncertainty} mL)</option>`;
                                    }).join('')}
                                </select>
                                ${finalFlaskUncertaintyNote_est}
                            </div>`;
                    }

                    let pipettaInputsHTML = '';
                    if (!isMatraccio) {
                        const pipetteUncertaintyNote = treatment.pipetteUncertaintyRelPerc ? `<div class="text-xs text-gray-500 mt-1" title="Incertezza relativa composta delle aliquote (u_rel)">u_rel(pipette): <strong>${treatment.pipetteUncertaintyRelPerc.toFixed(3)} %</strong></div>` : '';

                        let aliquotsHTML = (treatment.finalVolumeAliquots || []).map(aliquot => {
                            const pipetteOptions = Object.keys(appState.libraries.pipettes).map(key => `<option value="${key}" ${aliquot.pipette === key ? 'selected' : ''}>${key}</option>`).join('');
                            const uncertaintyNote = aliquot.pipetteUncertaintyRelPerc ? `<div class="text-xs text-gray-500 mt-1" title="Incertezza tipo relativa del prelievo (u_rel)">u_rel(pipetta): <strong>${aliquot.pipetteUncertaintyRelPerc.toFixed(3)} %</strong></div>` : '';

                            return `
                            <div class="p-3 bg-gray-100 rounded-md border border-gray-200 space-y-2">
                                <div class="flex items-center space-x-2">
                                     <div class="flex-grow">
                                        <label class="block text-xs font-medium text-gray-600">Pipetta</label>
                                        <select class="treatment-input w-full p-1 border border-gray-300 rounded-md text-sm"
                                                data-treatment-sample-id="${treatmentSample.id}" data-treatment-id="${treatment.id}" data-aliquot-id="${aliquot.id}" data-field="aliquotPipette">
                                            <option value="">-- Seleziona --</option>
                                            ${pipetteOptions}
                                        </select>
                                    </div>
                                    <button class="btn-remove-aliquot text-red-500 hover:text-red-700 font-bold px-2 self-end pb-1" title="Rimuovi aliquota"
                                            data-treatment-sample-id="${treatmentSample.id}" data-treatment-id="${treatment.id}" data-aliquot-id="${aliquot.id}">&times;</button>
                                </div>
                                <div>
                                    <label class="block text-xs font-medium text-gray-600">Volume Aliquota (mL)</label>
                                    <input type="text" inputmode="decimal" value="${aliquot.volume !== null ? String(aliquot.volume).replace('.', ',') : ''}" class="treatment-input w-full p-1 border border-gray-300 rounded-md text-sm" placeholder="Volume (mL)"
                                           data-treatment-sample-id="${treatmentSample.id}" data-treatment-id="${treatment.id}" data-aliquot-id="${aliquot.id}" data-field="aliquotVolume">
                                </div>
                                ${uncertaintyNote}
                            </div>
                            `;
                        }).join('');

                        if ((treatment.finalVolumeAliquots || []).length === 0) {
                            aliquotsHTML = `<p class="text-xs text-gray-500 italic">Nessuna aliquota aggiunta.</p>`;
                        }

                        pipettaInputsHTML = `
                            <div class="space-y-3">
                                <div>
                                    <label class="block text-sm font-medium text-gray-700">Aliquote di Volume Finale (mL)</label>
                                    <div class="space-y-2 mt-1" id="aliquots-container-${treatment.id}">
                                        ${aliquotsHTML}
                                    </div>
                                     <button class="btn-add-aliquot mt-2 text-xs bg-blue-100 text-blue-800 font-semibold py-1 px-2 rounded-md hover:bg-blue-200"
                                            data-treatment-sample-id="${treatmentSample.id}" data-treatment-id="${treatment.id}">+ Aggiungi Aliquota</button>
                                    ${pipetteUncertaintyNote}
                                </div>
                            </div>`;
                    }

                    finalVolumeHTML = `
                        <div>
                            <label class="block text-sm font-medium text-gray-700 mb-2">Metodo Volume Finale</label>
                            ${radioButtonsHTML}
                            <div class="mt-3">
                                ${isMatraccio ? matraccioInputsHTML : pipettaInputsHTML}
                            </div>
                        </div>
                    `;

                    treatmentFieldsHTML = `
                        <div class="grid grid-cols-2 gap-4">
                            ${initialVolumeHTML}
                            ${finalVolumeHTML}
                        </div>`;
                    break;
                case 'concentrazione':
                     const initialFlaskUncertaintyNote_conc = treatment.initialFlaskUncertaintyRelPerc ?
                        `<div class="text-xs text-gray-500 mt-1" title="Incertezza tipo relativa del matraccio (u_rel)">u_rel: <strong>${treatment.initialFlaskUncertaintyRelPerc.toFixed(3)} %</strong></div>` : '';
                    const finalFlaskUncertaintyNote_conc = treatment.finalFlaskUncertaintyRelPerc ?
                        `<div class="text-xs text-gray-500 mt-1" title="Incertezza tipo relativa del matraccio (u_rel)">u_rel: <strong>${treatment.finalFlaskUncertaintyRelPerc.toFixed(3)} %</strong></div>` : '';
                    treatmentFieldsHTML = `
                         <div class="grid grid-cols-2 gap-4">
                            <div>
                                <label class="block text-sm font-medium text-gray-700">Volume Iniziale (Matraccio)</label>
                                <select data-treatment-sample-id="${treatmentSample.id}" data-treatment-id="${treatment.id}" data-field="initialVolumeFlask" class="treatment-input w-full p-1 border-gray-300 rounded-md text-sm">
                                    <option value="">-- Seleziona --</option>
                                    ${Object.keys(appState.libraries.glassware).map(key => {
                                        const flask = appState.libraries.glassware[key];
                                        const isSelected = key === treatment.initialVolumeFlask ? 'selected' : '';
                                        return `<option value="${key}" ${isSelected}>${key} (Vol: ${flask.volume} mL, Tol: ±${flask.uncertainty} mL)</option>`;
                                    }).join('')}
                                </select>
                                ${initialFlaskUncertaintyNote_conc}
                            </div>
                            <div>
                                <label class="block text-sm font-medium text-gray-700">Volume Finale (Matraccio)</label>
                                <select data-treatment-sample-id="${treatmentSample.id}" data-treatment-id="${treatment.id}" data-field="finalVolumeFlask" class="treatment-input w-full p-1 border-gray-300 rounded-md text-sm">
                                    <option value="">-- Seleziona --</option>
                                    ${Object.keys(appState.libraries.glassware).map(key => {
                                        const flask = appState.libraries.glassware[key];
                                        const isSelected = key === treatment.finalVolumeFlask ? 'selected' : '';
                                        return `<option value="${key}" ${isSelected}>${key} (Vol: ${flask.volume} mL, Tol: ±${flask.uncertainty} mL)</option>`;
                                    }).join('')}
                                </select>
                                ${finalFlaskUncertaintyNote_conc}
                            </div>
                        </div>`;
                    break;
            }

            // --- Risultati del trattamento ---
            const resultHTML = treatment.results ? `
                <div class="mt-3 pt-3 border-t text-sm text-right">
                    <p>Conc. Uscita: <span class="font-bold">${treatment.results.finalConcentration.toPrecision(4)}</span></p>
                    <p>Uscita u_rel %: <span class="font-bold">${treatment.results.finalUncertaintyRelPerc.toFixed(3)} %</span></p>
                </div>
            ` : '';


            treatmentsHTML += `
                <div class="p-4 border-2 rounded-lg relative bg-gray-50 border-gray-300" data-treatment-id="${treatment.id}">
                    <!-- Controlli del trattamento (sposta/rimuovi) -->
                    <div class="absolute top-2 right-2 flex items-center space-x-1">
                        <button data-treatment-sample-id="${treatmentSample.id}" data-treatment-id="${treatment.id}" data-direction="up" class="btn-move-treatment p-1 text-gray-500 hover:text-blue-600" title="Sposta su">▲</button>
                        <button data-treatment-sample-id="${treatmentSample.id}" data-treatment-id="${treatment.id}" data-direction="down" class="btn-move-treatment p-1 text-gray-500 hover:text-blue-600" title="Sposta giù">▼</button>
                        <button data-treatment-sample-id="${treatmentSample.id}" data-treatment-id="${treatment.id}" class="btn-remove-treatment text-red-500 hover:text-red-700 font-bold text-xl leading-none px-2" title="Rimuovi Trattamento">&times;</button>
                    </div>

                    <h4 class="text-lg font-semibold text-gray-700 mb-3">Passaggio ${index + 1}: <span class="font-bold capitalize">${treatment.type}</span></h4>

                    <div class="space-y-3">
                        ${isFirst ? sourceSelectionHTML : `<div class="p-2 bg-blue-100 text-blue-800 text-sm rounded-md">I dati di input sono presi dal passaggio precedente.</div>`}
                        ${treatmentFieldsHTML}
                    </div>
                    ${resultHTML}
                </div>
            `;
        });

        // --- Scheda Campione Completa ---
        content += `
            <div class="bg-white p-6 rounded-lg shadow-lg border border-gray-200 mb-8" id="${treatmentSample.id}">
                <div class="flex justify-between items-center mb-4">
                     <div>
                        <label for="sample-select-${treatmentSample.id}" class="block text-sm font-medium text-gray-700">Campione da trattare</label>
                        <select id="sample-select-${treatmentSample.id}" data-treatment-sample-id="${treatmentSample.id}" class="select-treatment-sample mt-1 p-2 border border-gray-300 rounded-md">
                            <option value="">-- Seleziona un campione --</option>
                            ${sampleOptionsHTML}
                        </select>
                    </div>
                    <button data-treatment-sample-id="${treatmentSample.id}" class="btn-remove-treatment-sample bg-red-100 text-red-800 font-semibold py-1 px-3 rounded-md hover:bg-red-200 transition">- Rimuovi Campione</button>
                </div>

                <div class="mt-4 space-y-4">
                    ${treatmentsHTML}
                </div>

                <!-- Riepilogo Finale Trattamento -->
                ${(() => {
                    if (!treatmentSample.results) return '';
                    const results = treatmentSample.results;
                    const sample = appState.samples.find(s => s.id === treatmentSample.sampleId);
                    const unit = sample ? (sample.unit || 'µg/L') : 'µg/L';
                    return `
                        <div class="mt-6 pt-4 border-t-2 border-gray-300">
                            <h4 class="text-lg font-semibold text-gray-800 mb-3">Riepilogo Finale Trattamento</h4>
                            ${results.summary ? `<div class="text-sm p-3 mb-4 bg-gray-100 rounded-md border text-gray-600">${results.summary}</div>` : ''}
                            <div class="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                                <div class="text-gray-600">Concentrazione Iniziale:</div>
                                <div class="font-bold text-right">${results.initialConcentration.toPrecision(4)} ${unit}</div>

                                <div class="text-gray-600">Concentrazione Finale:</div>
                                <div class="font-bold text-right text-lg text-blue-700">${results.finalConcentration.toPrecision(4)} ${unit}</div>

                                <div class="text-gray-600">Incertezza tipo composta (u_c):</div>
                                <div class="font-bold text-right">${results.u_comp.toPrecision(3)}</div>

                                <div class="text-gray-600">Incertezza tipo composta relativa (u_c %):</div>
                                <div class="font-bold text-right">${results.u_comp_rel_perc.toFixed(2)} %</div>
                            </div>
                        </div>
                    `;
                })()}

                <div class="mt-6 pt-4 border-t flex items-center space-x-3">
                    <span class="text-sm font-medium">Aggiungi Trattamento:</span>
                    <button data-treatment-sample-id="${treatmentSample.id}" data-treatment-type="diluizione" class="btn-add-treatment text-xs bg-blue-100 text-blue-800 font-semibold py-1 px-3 rounded-md hover:bg-blue-200">Diluizione</button>
                    <button data-treatment-sample-id="${treatmentSample.id}" data-treatment-type="estrazione" class="btn-add-treatment text-xs bg-green-100 text-green-800 font-semibold py-1 px-3 rounded-md hover:bg-green-200">Estrazione</button>
                    <button data-treatment-sample-id="${treatmentSample.id}" data-treatment-type="concentrazione" class="btn-add-treatment text-xs bg-yellow-100 text-yellow-800 font-semibold py-1 px-3 rounded-md hover:bg-yellow-200">Concentrazione</button>
                </div>
            </div>
        `;
    });

    container.innerHTML = content;
}

function renderAnalysisChecklists() {
    const regressionChecklist = document.getElementById('analysis-sample-checklist');
    const rfChecklist = document.getElementById('rf-sample-checklist');
    if (!regressionChecklist || !rfChecklist) return;

    // Preserve checked state
    const currentlyCheckedReg = new Set();
    regressionChecklist.querySelectorAll('input:checked').forEach(input => currentlyCheckedReg.add(input.value));
    const currentlyCheckedRf = new Set();
    rfChecklist.querySelectorAll('input:checked').forEach(input => currentlyCheckedRf.add(input.value));

    regressionChecklist.innerHTML = '';
    rfChecklist.innerHTML = '';

    // Step 1: Get treated samples
    const treatedSamples = appState.treatments
        .filter(ts => ts.results && ts.sampleId !== null)
        .map(ts => {
            const originalSample = appState.samples.find(s => s.id === ts.sampleId);
            return {
                id: ts.id, // Use the treatment sample ID as the unique key
                name: originalSample ? originalSample.name : `Campione trattato ${ts.id}`,
                concentration: ts.results.finalConcentration,
                source: 'Trattato',
                originalSampleId: ts.sampleId
            };
        });

    const treatedSampleIds = new Set(treatedSamples.map(ts => ts.originalSampleId));

    // Step 2 & 3: Get UNTREATED matrix spike samples
    const matrixSpikeSamples = appState.samples
        .filter(s =>
            appState.spikeUncertainty[s.id]?.results && // Must have spike results
            !treatedSampleIds.has(s.id) // Must NOT be in the treated list
        )
        .map(s => {
            const spikeResults = appState.spikeUncertainty[s.id].results;
            return {
                id: `spike-${s.id}`, // Create a unique ID for the spike source
                name: s.name,
                concentration: spikeResults.finalConcentration,
                source: 'Matrix Spike',
                originalSampleId: s.id
            };
        });

    // Step 4: Combine the lists
    const allEligibleSamples = [...treatedSamples, ...matrixSpikeSamples];

    if (allEligibleSamples.length === 0) {
        const placeholder = `<p class="text-sm text-gray-500 italic px-2">Nessun campione valido trovato. Per procedere, definire e calcolare un trattamento ('Incertezza di Preparazione') oppure una preparazione di matrix spike per un campione non trattato.</p>`;
        regressionChecklist.innerHTML = placeholder;
        rfChecklist.innerHTML = placeholder;
        return;
    }

    let regChecklistHTML = '';
    let rfChecklistHTML = '';

    allEligibleSamples.forEach(sample => {
        const regIsChecked = currentlyCheckedReg.has(sample.id);
        regChecklistHTML += `
            <div class="flex items-center p-1 rounded-md hover:bg-gray-100">
                <input id="cal-sample-reg-${sample.id}" name="calibration_sample_reg" type="checkbox" value="${sample.id}" ${regIsChecked ? 'checked' : ''} class="h-4 w-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500">
                <label for="cal-sample-reg-${sample.id}" class="ml-3 block text-sm font-medium text-gray-700 cursor-pointer">
                    ${sample.name} <span class="text-xs text-gray-500 font-mono">(x=${sample.concentration.toPrecision(4)})</span> <span class="text-xs font-semibold ${sample.source === 'Trattato' ? 'text-blue-600' : 'text-green-600'}">[${sample.source}]</span>
                </label>
            </div>
        `;

        const rfIsChecked = currentlyCheckedRf.has(sample.id);
        rfChecklistHTML += `
            <div class="flex items-center p-1 rounded-md hover:bg-gray-100">
                <input id="cal-sample-rf-${sample.id}" name="calibration_sample_rf" type="checkbox" value="${sample.id}" ${rfIsChecked ? 'checked' : ''} class="h-4 w-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500">
                <label for="cal-sample-rf-${sample.id}" class="ml-3 block text-sm font-medium text-gray-700 cursor-pointer">
                    ${sample.name} <span class="text-xs text-gray-500 font-mono">(x=${sample.concentration.toPrecision(4)})</span> <span class="text-xs font-semibold ${sample.source === 'Trattato' ? 'text-blue-600' : 'text-green-600'}">[${sample.source}]</span>
                </label>
            </div>
        `;
    });

    regressionChecklist.innerHTML = regChecklistHTML;
    rfChecklist.innerHTML = rfChecklistHTML;
}

function renderCalibrationTab() {
    renderAnalysisChecklists(); // Chiamata la funzione qui
    const container = document.getElementById('regression-table-container');
    if (!container) return;
    container.innerHTML = '';

    (appState.calibration.points || []).forEach((point) => {
        const row = document.createElement('div');
        row.className = 'flex items-center space-x-2 mb-2';
        row.innerHTML = `
            <div class="w-2/5">
                <label class="block text-xs font-medium text-gray-500">Conc. (X)</label>
                <input type="number" data-id="${point.id}" data-field="x" class="w-full p-2 border border-gray-300 rounded-md regression-input" value="${point.x ?? ''}">
            </div>
            <div class="w-1/5">
                <label class="block text-xs font-medium text-gray-500">Unità</label>
                <select data-id="${point.id}" data-field="unit" class="w-full p-2 border border-gray-300 rounded-md regression-input bg-gray-50 text-sm h-[42px]">
                    <option value="µg/L" ${point.unit === 'µg/L' ? 'selected' : ''}>µg/L</option>
                    <option value="mg/L" ${point.unit === 'mg/L' ? 'selected' : ''}>mg/L</option>
                </select>
            </div>
            <div class="w-2/5">
                <label class="block text-xs font-medium text-gray-500">Segnale (Y)</label>
                <input type="number" data-id="${point.id}" data-field="y" class="w-full p-2 border border-gray-300 rounded-md regression-input" value="${point.y ?? ''}">
            </div>
            <button data-id="${point.id}" class="btn-remove-regression-row self-end text-red-500 hover:text-red-700 font-bold px-2 pb-2" title="Rimuovi riga">&times;</button>
        `;
        container.appendChild(row);
    });

    const xkInput = document.getElementById('regression-x-manual');
    if (xkInput && document.activeElement !== xkInput) {
        xkInput.value = appState.calibration.manualSample.xk ?? '';
    }

    const pInput = document.getElementById('regression-p');
    if (pInput && document.activeElement !== pInput) {
        pInput.value = appState.calibration.manualSample.p ?? 1;
    }

    const maxRsdIcvInput = document.getElementById('max-rsd-icv');
    if (maxRsdIcvInput && document.activeElement !== maxRsdIcvInput) {
        maxRsdIcvInput.value = appState.calibration.max_rsd_icv ?? '';
    }

    // Render dei risultati
    const resultsContainer = document.getElementById('regression-results');
    const results = appState.calibration.results;
    if (results) {
        if (results.error) {
            resultsContainer.innerHTML = `<div class="bg-red-100 border-l-4 border-red-500 text-red-700 p-4 mt-4" role="alert"><p class="font-bold">Errore di Calcolo</p><p>${results.error}</p></div>`;
        } else if (results.line && results.samples) {
            const line = results.line;
            const samples = results.samples;

            const samplesHTML = samples.map(s => {
                const u_icv_display = formatNumber(s.ux_icv, 6);
                const highlightClass = s.source === 'Controllo Taratura' ? 'bg-blue-50' : '';

                return `
                <tr class="border-b hover:bg-gray-50 ${highlightClass}">
                    <td class="p-2 font-medium">${s.sampleName || 'N/D'}</td>
                    <td class="p-2 font-mono">${formatNumber(s.nominalConc, 6)}</td>
                    <td class="p-2 font-mono">${formatNumber(s.ux_calib_orig, 6)}</td>
                    <td class="p-2 font-mono">${u_icv_display}</td>
                    <td class="p-2 font-mono font-bold">${formatNumber(s.ux, 6)}</td>
                    <td class="p-2 font-mono font-bold">${s.ux_rel_perc !== null ? `${formatNumber(s.ux_rel_perc, 2, true)} %` : 'N/A'}</td>
                    <td class="p-2">${s.source || 'N/D'}</td>
                </tr>
                `;
            }).join('');

            const resultsHTML = `
                <h3 class="text-lg font-semibold text-gray-800 my-4 pt-4 border-t">Risultati del Calcolo</h3>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                    <div class="bg-gray-50 p-3 rounded-md border">
                        <p class="font-semibold">Equazione della retta:</p>
                        <p class="font-mono text-center my-1">y = ${line.b.toPrecision(6)}x + ${line.a.toPrecision(6)}</p>
                    </div>
                    <div class="bg-gray-50 p-3 rounded-md border">
                        <p><span class="font-semibold">Coefficiente di determinazione (R²):</span> ${line.r2.toPrecision(7)}</p>
                        <p><span class="font-semibold">Dev. Std. Residua (s_yx):</span> ${line.s_yx.toPrecision(6)}</p>
                    </div>
                </div>

                <h4 class="font-semibold text-gray-700 mt-6 mb-2">Incertezza per Livello di Concentrazione</h4>
                <div class="mt-2 overflow-x-auto border rounded-lg">
                    <table class="w-full text-sm text-left">
                        <thead class="bg-gray-100">
                            <tr>
                                <th class="p-2 font-medium text-gray-600">Campione</th>
                                <th class="p-2 font-medium text-gray-600">Conc. (x)</th>
                                <th class="p-2 font-medium text-gray-600">u_taratura</th>
                                <th class="p-2 font-medium text-gray-600">u_ICV</th>
                                <th class="p-2 font-medium text-gray-600">u_finale</th>
                                <th class="p-2 font-medium text-gray-600">u_finale (%)</th>
                                <th class="p-2 font-medium text-gray-600">Fonte</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${samplesHTML}
                        </tbody>
                    </table>
                </div>
            `;
            resultsContainer.innerHTML = resultsHTML;
        }
        resultsContainer.classList.remove('hidden');
    } else {
        resultsContainer.innerHTML = '';
        resultsContainer.classList.add('hidden');
    }
}

function renderRfResults() {
    const resultsContainer = document.getElementById('rf-results');
    const results = appState.rfCalibration.results;

    if (results) {
        if (results.error) {
            resultsContainer.innerHTML = `<div class="bg-red-100 border-l-4 border-red-500 text-red-700 p-4 mt-4" role="alert"><p class="font-bold">Errore di Calcolo</p><p>${results.error}</p></div>`;
        } else if (results.samples) {
            const samplesHTML = results.samples.map(s => {
                const u_icv_display = formatNumber(s.ux_icv, 6);
                const highlightClass = s.source === 'Controllo Taratura' ? 'bg-blue-50' : '';

                return `
                <tr class="border-b hover:bg-gray-50 ${highlightClass}">
                    <td class="p-2 font-medium">${s.sampleName || 'N/D'}</td>
                    <td class="p-2 font-mono">${formatNumber(s.nominalConc, 6)}</td>
                    <td class="p-2 font-mono">${formatNumber(s.ux_calib_orig, 6)}</td>
                    <td class="p-2 font-mono">${u_icv_display}</td>
                    <td class="p-2 font-mono font-bold">${formatNumber(s.ux, 6)}</td>
                    <td class="p-2 font-mono font-bold">${s.ux_rel_perc !== null ? `${formatNumber(s.ux_rel_perc, 2, true)} %` : 'N/A'}</td>
                    <td class="p-2">${s.source || 'N/D'}</td>
                </tr>
                `;
            }).join('');

            const resultsHTML = `
                <h3 class="text-lg font-semibold text-gray-800 my-4 pt-4 border-t">Risultati del Calcolo</h3>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                    <div class="bg-gray-50 p-3 rounded-md border">
                        <p><span class="font-semibold">Incertezza tipo relativa di taratura (u_taratura%):</span></p>
                        <p class="font-mono text-center my-1 text-lg">${results.utaratura_perc.toFixed(3)} %</p>
                    </div>
                </div>

                <h4 class="font-semibold text-gray-700 mt-6 mb-2">Incertezza per Livello di Concentrazione</h4>
                <div class="mt-2 overflow-x-auto border rounded-lg">
                    <table class="w-full text-sm text-left">
                        <thead class="bg-gray-100">
                            <tr>
                                <th class="p-2 font-medium text-gray-600">Campione</th>
                                <th class="p-2 font-medium text-gray-600">Conc. (x)</th>
                                <th class="p-2 font-medium text-gray-600">u_taratura</th>
                                <th class="p-2 font-medium text-gray-600">u_ICV</th>
                                <th class="p-2 font-medium text-gray-600">u_finale</th>
                                <th class="p-2 font-medium text-gray-600">u_finale (%)</th>
                                <th class="p-2 font-medium text-gray-600">Fonte</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${samplesHTML}
                        </tbody>
                    </table>
                </div>
            `;
            resultsContainer.innerHTML = resultsHTML;
        }
        resultsContainer.classList.remove('hidden');
    } else {
        resultsContainer.innerHTML = '';
        resultsContainer.classList.add('hidden');
    }
}

function renderSpikeUncertainty() {
    const container = document.getElementById('spike-calculators-container');
    if (!container) return;

    const eligibleSamples = appState.samples.filter(sample => {
        const result = appState.results[sample.id];
        return result && result.statistics && !result.error && (sample.expectedValue !== null && sample.expectedValue !== '');
    });

    if (eligibleSamples.length === 0) {
        container.innerHTML = `<div class="p-4 bg-gray-50 rounded-lg border text-center text-gray-600">
            <p>Questa sezione si attiva quando sono presenti campioni con "Valore Atteso" calcolati con successo nella scheda "Analisi Statistica".</p>
            <p class="mt-2 text-sm">Assicurati di aver inserito un valore atteso per almeno un campione e di aver eseguito il calcolo.</p>
        </div>`;
        return;
    }

    const useCommon = appState.spikeUncertainty.useCommonReferenceMaterial;
    const commonRef = appState.spikeUncertainty.commonReferenceMaterial;

    let content = `
        <div class="flex items-center p-4 mb-4 bg-blue-50 border-l-4 border-blue-500 rounded-r-lg">
            <input id="use-common-ref-material-checkbox" type="checkbox" ${useCommon ? 'checked' : ''} class="h-5 w-5 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500">
            <label for="use-common-ref-material-checkbox" class="ml-3 block text-md font-medium text-gray-800">Usa un materiale di riferimento di partenza unico per tutti i campioni</label>
        </div>
    `;

    if (useCommon) {
        const commonInitialUncertaintyNote = commonRef.initialUncertaintyRelPerc ?
            `<div class="text-xs text-gray-500 mt-1" title="Incertezza tipo relativa del materiale di riferimento (u_rel)">u_rel(certificato): <strong>${commonRef.initialUncertaintyRelPerc.toFixed(3)} %</strong></div>` : '';

        content += `
            <div class="bg-white p-6 rounded-lg shadow-md border border-gray-200 mb-6">
                <h3 class="text-xl font-semibold text-gray-800 mb-4">Materiale di Riferimento Comune</h3>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 border rounded-md bg-gray-50 mb-4">
                    <div>
                        <label for="common-initial-conc" class="block text-sm font-medium text-gray-700">Concentrazione</label>
                        <div class="flex items-center space-x-2 mt-1">
                            <input type="number" id="common-initial-conc" data-field="initialConcentration" class="common-spike-input w-full p-2 border border-gray-300 rounded-md" value="${commonRef.initialConcentration !== null ? commonRef.initialConcentration : ''}" placeholder="Es: 1000">
                            <select data-field="unit" class="common-spike-input w-auto p-2 border border-gray-300 rounded-md bg-gray-50 text-sm">
                                <option value="mg/L" ${commonRef.unit === 'mg/L' ? 'selected' : ''}>mg/L</option>
                                <option value="µg/L" ${commonRef.unit === 'µg/L' ? 'selected' : ''}>µg/L</option>
                            </select>
                        </div>
                    </div>
                    <div>
                        <label for="common-initial-unc" class="block text-sm font-medium text-gray-700">Incertezza certificato (U %)</label>
                        <input type="number" id="common-initial-unc" data-field="initialUncertainty" class="common-spike-input mt-1 w-full p-2 border border-gray-300 rounded-md" value="${commonRef.initialUncertainty !== null ? commonRef.initialUncertainty : ''}" placeholder="Es: 0.5">
                        ${commonInitialUncertaintyNote}
                    </div>
                    <div>
                        <label for="common-product-code" class="block text-sm font-medium text-gray-700">Codice Prodotto</label>
                        <input type="text" id="common-product-code" data-field="productCode" class="common-spike-input mt-1 w-full p-2 border border-gray-300 rounded-md" value="${commonRef.productCode || ''}" placeholder="Es: ERM-0123">
                    </div>
                    <div>
                        <label for="common-lot" class="block text-sm font-medium text-gray-700">Lotto</label>
                        <input type="text" id="common-lot" data-field="lot" class="common-spike-input mt-1 w-full p-2 border border-gray-300 rounded-md" value="${commonRef.lot || ''}" placeholder="Es: 12345-A">
                    </div>
                </div>
            </div>
        `;
    }

    let sampleCardsHTML = '';
    eligibleSamples.forEach(sample => {
        if (!appState.spikeUncertainty[sample.id]) {
            appState.spikeUncertainty[sample.id] = {
                initialConcentration: null,
                initialUncertainty: null,
                unit: 'µg/L',
                productCode: '',
                lot: '',
                steps: []
            };
        }
        const sampleSpikeState = appState.spikeUncertainty[sample.id];

        let individualRefMaterialHTML = '';
        if (!useCommon) {
            const initialUncertaintyNote = sampleSpikeState.initialUncertaintyRelPerc ?
                `<div class="text-xs text-gray-500 mt-1" title="Incertezza tipo relativa del materiale di riferimento (u_rel)">u_rel(certificato): <strong>${sampleSpikeState.initialUncertaintyRelPerc.toFixed(3)} %</strong></div>` : '';

            individualRefMaterialHTML = `
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 border rounded-md bg-gray-50 mb-4">
                    <div>
                        <label for="initial-conc-${sample.id}" class="block text-sm font-medium text-gray-700">Concentrazione Materiale di Riferimento</label>
                        <div class="flex items-center space-x-2 mt-1">
                            <input type="number" id="initial-conc-${sample.id}" data-sample-id="${sample.id}" data-field="initialConcentration" class="spike-input w-full p-2 border border-gray-300 rounded-md" value="${sampleSpikeState.initialConcentration !== null ? sampleSpikeState.initialConcentration : ''}" placeholder="Es: 1000">
                            <select data-sample-id="${sample.id}" data-field="unit" class="spike-input w-auto p-2 border border-gray-300 rounded-md bg-gray-50 text-sm">
                                <option value="mg/L" ${sampleSpikeState.unit === 'mg/L' ? 'selected' : ''}>mg/L</option>
                                <option value="µg/L" ${sampleSpikeState.unit === 'µg/L' ? 'selected' : ''}>µg/L</option>
                            </select>
                        </div>
                    </div>
                    <div>
                        <label for="initial-unc-${sample.id}" class="block text-sm font-medium text-gray-700">Incertezza del certificato (U %)</label>
                        <input type="number" id="initial-unc-${sample.id}" data-sample-id="${sample.id}" data-field="initialUncertainty" class="spike-input mt-1 w-full p-2 border border-gray-300 rounded-md" value="${sampleSpikeState.initialUncertainty !== null ? sampleSpikeState.initialUncertainty : ''}" placeholder="Es: 0.5">
                        ${initialUncertaintyNote}
                    </div>
                    <div>
                        <label for="product-code-${sample.id}" class="block text-sm font-medium text-gray-700">Codice Prodotto</label>
                        <input type="text" id="product-code-${sample.id}" data-sample-id="${sample.id}" data-field="productCode" class="spike-input mt-1 w-full p-2 border border-gray-300 rounded-md" value="${sampleSpikeState.productCode || ''}" placeholder="Es: ERM-0123">
                    </div>
                    <div>
                        <label for="lot-${sample.id}" class="block text-sm font-medium text-gray-700">Lotto</label>
                        <input type="text" id="lot-${sample.id}" data-sample-id="${sample.id}" data-field="lot" class="spike-input mt-1 w-full p-2 border border-gray-300 rounded-md" value="${sampleSpikeState.lot || ''}" placeholder="Es: 12345-A">
                    </div>
                </div>`;
        }

        let stepsHTML = '';
        if (sampleSpikeState.steps.length > 0) {
             sampleSpikeState.steps.forEach((step, stepIndex) => {
                const flaskOptions = Object.keys(appState.libraries.glassware).map(key => {
                    const flask = appState.libraries.glassware[key];
                    const isSelected = key === step.dilutionFlask ? 'selected' : '';
                    return `<option value="${key}" ${isSelected}>${key} (Vol: ${flask.volume} mL, Tol: ±${flask.uncertainty} mL)</option>`;
                }).join('');

                let withdrawalsHTML = '';
                if (step.withdrawals.length > 0) {
                    step.withdrawals.forEach((withdrawal) => {
                        const pipetteOptions = Object.keys(appState.libraries.pipettes).map(key => {
                            const isSelected = key === withdrawal.pipette ? 'selected' : '';
                            return `<option value="${key}" ${isSelected}>${key}</option>`;
                        }).join('');

                        let volHint = '';
                        if (withdrawal.pipette && appState.libraries.pipettes[withdrawal.pipette]) {
                            const points = appState.libraries.pipettes[withdrawal.pipette].calibrationPoints.map(p => p.volume);
                            if (points.length > 0) volHint = `(min: ${Math.min(...points)}, max: ${Math.max(...points)})`;
                        }

                        const uncertaintyValue = withdrawal.pipetteUncertainty_U_perc !== undefined && withdrawal.pipetteUncertainty_U_perc !== null ? withdrawal.pipetteUncertainty_U_perc.toFixed(2) : '';
                        const uncertaintyDisplayHTML = `
                            <div class="w-1/3">
                                <label class="block text-xs font-medium text-gray-600">U (%)</label>
                                <input type="text" class="w-full p-1 border-gray-200 bg-gray-100 rounded-md text-sm text-center" value="${uncertaintyValue}" readonly title="Incertezza estesa (U%) calcolata per la pipetta e il volume selezionati.">
                            </div>
                        `;

                        const pipetteUncertaintyNote = withdrawal.pipetteUncertaintyRelPerc ?
                            `<div class="text-xs text-gray-500 mt-1" title="Incertezza tipo relativa del prelievo con la pipetta (u_rel)">u_rel(pipetta): <strong>${withdrawal.pipetteUncertaintyRelPerc.toFixed(3)} %</strong></div>` : '';

                        withdrawalsHTML += `
                            <div class="bg-gray-100 p-3 rounded-md">
                                <div class="flex justify-between items-start mb-2">
                                    <div class="flex-grow pr-4">
                                        <label class="block text-xs font-medium text-gray-600">Pipetta</label>
                                        <select data-sample-id="${sample.id}" data-step-id="${step.id}" data-withdrawal-id="${withdrawal.id}" data-field="pipette" class="spike-input-withdrawal-pipette w-full p-1 border border-gray-300 rounded-md text-sm">
                                             <option value="">-- Seleziona --</option>
                                             ${pipetteOptions}
                                        </select>
                                    </div>
                                    <button data-sample-id="${sample.id}" data-step-id="${step.id}" data-withdrawal-id="${withdrawal.id}" class="btn-remove-withdrawal text-red-500 hover:text-red-700 font-bold text-xl leading-none mt-1" title="Rimuovi Prelievo">&times;</button>
                                </div>
                                <div class="flex items-end space-x-2">
                                    <div class="flex-grow">
                                        <label class="block text-xs font-medium text-gray-600">Volume (mL) <span class="text-gray-400 font-mono">${volHint}</span></label>
                                        <input type="number" data-sample-id="${sample.id}" data-step-id="${step.id}" data-withdrawal-id="${withdrawal.id}" data-field="volume" class="spike-input w-full p-1 border border-gray-300 rounded-md text-sm" value="${withdrawal.volume !== null ? withdrawal.volume : ''}" placeholder="Volume">
                                    </div>
                                    ${uncertaintyDisplayHTML}
                                </div>
                                ${pipetteUncertaintyNote}
                            </div>
                        `;
                    });
                } else {
                    withdrawalsHTML = `<p class="text-sm text-gray-500 bg-gray-100 p-2 rounded-md">Nessun prelievo aggiunto.</p>`;
                }

                const flaskUncertaintyNote = step.flaskUncertaintyRelPerc ?
                    `<div class="text-xs text-gray-500 mt-1" title="Incertezza tipo relativa del volume del matraccio (u_rel)">u_rel(matraccio): <strong>${step.flaskUncertaintyRelPerc.toFixed(3)} %</strong></div>` : '';

                let dilutionMethodHTML = `
                    <div>
                        <label class="block text-sm font-medium text-gray-700">Tipo di diluizione</label>
                        <div class="mt-1 flex rounded-md shadow-sm">
                            <button data-sample-id="${sample.id}" data-step-id="${step.id}" data-field="dilutionType" data-value="bringToVolume" class="dilution-type-btn ${step.dilutionType === 'bringToVolume' ? 'active' : ''} relative inline-flex items-center px-4 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-700 hover:bg-gray-50 focus:z-10 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500">
                                Porta a Volume
                            </button>
                            <button data-sample-id="${sample.id}" data-step-id="${step.id}" data-field="dilutionType" data-value="addSolvent" class="dilution-type-btn ${step.dilutionType === 'addSolvent' ? 'active' : ''} -ml-px relative inline-flex items-center px-4 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-700 hover:bg-gray-50 focus:z-10 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500">
                                Aggiungi Solvente
                            </button>
                        </div>
                    </div>
                `;

                let dilutionInputsHTML = '';
                if (step.dilutionType === 'bringToVolume') {
                    dilutionInputsHTML = `
                        <div>
                            <label for="flask-select-${step.id}" class="block text-sm font-medium text-gray-700">Matraccio di diluizione finale</label>
                            <select id="flask-select-${step.id}" data-sample-id="${sample.id}" data-step-id="${step.id}" data-field="dilutionFlask" class="spike-input mt-1 w-full p-2 border border-gray-300 rounded-md">
                                <option value="">-- Seleziona un matraccio --</option>
                                ${flaskOptions}
                            </select>
                            ${flaskUncertaintyNote}
                        </div>
                    `;
                } else { // addSolvent
                     const solventPipetteOptions = Object.keys(appState.libraries.pipettes).map(key => {
                        const isSelected = key === step.addedSolventPipette ? 'selected' : '';
                        return `<option value="${key}" ${isSelected}>${key}</option>`;
                    }).join('');

                    const solventPipetteUncertaintyNote = step.addedSolventPipetteUncertaintyRelPerc ?
                        `<div class="text-xs text-gray-500 mt-1" title="Incertezza tipo relativa della pipetta per l'aggiunta di solvente (u_rel)">u_rel(pipetta solv.): <strong>${step.addedSolventPipetteUncertaintyRelPerc.toFixed(3)} %</strong></div>` : '';

                    let volHint = '';
                    if (step.addedSolventPipette && appState.libraries.pipettes[step.addedSolventPipette]) {
                        const points = appState.libraries.pipettes[step.addedSolventPipette].calibrationPoints.map(p => p.volume);
                        if (points.length > 0) volHint = `(min: ${Math.min(...points)}, max: ${Math.max(...points)})`;
                    }

                     const uncertaintyValue = step.addedSolventPipette_U_perc !== undefined && step.addedSolventPipette_U_perc !== null ? step.addedSolventPipette_U_perc.toFixed(2) : '';
                    const uncertaintyDisplayHTML = `
                        <div class="w-1/3">
                            <label class="block text-xs font-medium text-gray-600">U (%)</label>
                            <input type="text" class="w-full p-1 border-gray-200 bg-gray-100 rounded-md text-sm text-center" value="${uncertaintyValue}" readonly title="Incertezza estesa (U%) calcolata per la pipetta e il volume selezionati.">
                        </div>
                    `;

                    dilutionInputsHTML = `
                        <div class="space-y-3 p-3 bg-gray-100 rounded-md border">
                            <div>
                                <label for="solvent-pipette-${step.id}" class="block text-sm font-medium text-gray-700">Pipetta per Solvente</label>
                                <select id="solvent-pipette-${step.id}" data-sample-id="${sample.id}" data-step-id="${step.id}" data-field="addedSolventPipette" class="spike-input mt-1 w-full p-2 border border-gray-300 rounded-md">
                                    <option value="">-- Seleziona pipetta --</option>
                                    ${solventPipetteOptions}
                                </select>
                            </div>
                            <div class="flex items-end space-x-2">
                                <div class="flex-grow">
                                    <label for="solvent-volume-${step.id}" class="block text-xs font-medium text-gray-700">Volume Solvente (mL) <span class="text-gray-400 font-mono">${volHint}</span></label>
                                    <input type="number" id="solvent-volume-${step.id}" data-sample-id="${sample.id}" data-step-id="${step.id}" data-field="addedSolventVolume" class="spike-input mt-1 w-full p-1 border border-gray-300 rounded-md text-sm" value="${step.addedSolventVolume !== null ? step.addedSolventVolume : ''}" placeholder="Volume">
                                </div>
                                ${uncertaintyDisplayHTML}
                            </div>
                            ${solventPipetteUncertaintyNote}
                        </div>
                    `;
                }


                const sampleUnit = sample.unit || 'µg/L';
                const intermediateResultNote = step.intermediateConcentration ?
                    `<div class="mt-4 pt-3 border-t border-gray-300 text-sm font-medium text-gray-700">
                        <p>Risultato intermedio:
                           <span class="font-bold text-blue-600">${step.intermediateConcentration.toPrecision(4)}</span> ${sampleUnit}
                           (u_rel: <span class="font-bold text-blue-600">${step.intermediateUncertaintyRelPerc.toFixed(2)} %</span>)
                        </p>
                    </div>` : '';

                stepsHTML += `
                    <div class="p-4 border-2 rounded-lg relative bg-gray-50 border-gray-200">
                        <button data-sample-id="${sample.id}" data-step-id="${step.id}" class="btn-remove-step absolute top-2 right-2 text-red-500 hover:text-red-700 font-bold text-xl leading-none" title="Rimuovi Passaggio">&times;</button>
                        <h4 class="text-lg font-semibold text-gray-700 mb-4">Passaggio di Preparazione ${stepIndex + 1}</h4>

                        <div class="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
                            <div class="space-y-2">
                                 <h5 class="font-semibold text-gray-600">Prelievi</h5>
                                <div id="withdrawals-container-${step.id}" class="mt-1 space-y-3">
                                    ${withdrawalsHTML}
                                </div>
                                <button data-sample-id="${sample.id}" data-step-id="${step.id}" class="btn-add-withdrawal mt-2 text-xs bg-blue-100 text-blue-800 font-semibold py-1 px-2 rounded-md hover:bg-blue-200">+ Aggiungi Prelievo</button>
                            </div>
                            <div class="space-y-4">
                                <h5 class="font-semibold text-gray-600">Preparazione</h5>
                                ${dilutionMethodHTML}
                                ${dilutionInputsHTML}
                            </div>
                        </div>
                        ${intermediateResultNote}
                    </div>
                `;
            });
        } else {
            stepsHTML = `<p class="text-gray-500 italic p-4 text-center">Nessun passaggio di preparazione definito. Aggiungine uno per iniziare.</p>`;
        }

        let resultsHTML = '';
        const results = sampleSpikeState.results;
        if (results) {
            const sampleUnit = sample.unit || 'µg/L';

            let contributionsHTML = '';
            if (results.contributions && results.contributions.length > 0) {
                const contributionsRows = results.contributions
                    .map(c => `
                        <tr class="border-b">
                            <td class="p-2 text-sm text-gray-700">${c.name}</td>
                            <td class="p-2 text-sm font-mono text-right">${(c.u_rel * 100).toFixed(4)} %</td>
                        </tr>
                    `).join('');

                contributionsHTML = `
                    <div class="mt-4">
                        <h5 class="text-md font-semibold text-gray-700 mb-2 text-left">Dettaglio Contributi Incertezza</h5>
                        <div class="overflow-x-auto border rounded-lg">
                            <table class="w-full text-sm">
                                <thead class="bg-gray-100">
                                    <tr>
                                        <th class="p-2 text-left font-medium text-gray-600">Fonte</th>
                                        <th class="p-2 text-right font-medium text-gray-600">u_rel (%)</th>
                                    </tr>
                                </thead>
                                <tbody class="bg-white">
                                    ${contributionsRows}
                                </tbody>
                            </table>
                        </div>
                    </div>
                `;
            }

            resultsHTML = `
                <div class="mt-4 pt-4 border-t">
                    <h4 class="text-md font-semibold text-gray-700 mb-2">Riepilogo Finale</h4>
                     ${results.summary ? `<div class="text-sm p-3 bg-gray-100 rounded-md border text-gray-600">${results.summary}</div>` : ''}
                    <div class="mt-3 text-right">
                        <p class="text-sm text-gray-600">Concentrazione Finale Calcolata: <span class="font-bold text-lg text-black">${results.finalConcentration.toPrecision(4)} ${sampleUnit}</span></p>
                        <p class="text-sm text-gray-600">Valore Nominale Campione Preparato: <span class="font-bold text-lg text-black">${parseFloat(sample.expectedValue).toPrecision(4)} ${sampleUnit}</span></p>
                        <p class="text-sm text-gray-600">Valore Medio Campione (da Statistica): <span class="font-bold text-lg text-black">${appState.results[sample.id].statistics.mean.toPrecision(4)} ${sampleUnit}</span></p>
                        <p class="text-sm text-gray-600">Incertezza tipo composta (u_c): <span class="font-bold text-black">${results.u_comp.toPrecision(3)}</span></p>
                        <p class="text-sm text-gray-600">Incertezza tipo composta relativa (u_c %): <span class="font-bold text-black">${results.u_comp_rel_perc.toFixed(2)} %</span></p>
                    </div>
                    ${contributionsHTML}
                    <div class="mt-4 pt-4 border-t border-gray-300">
                        <h5 class="text-md font-semibold text-gray-700 mb-2 text-right">Verifiche Aggiuntive</h5>
                        ${results.preparationCheck ? `
                            <div class="mt-2 p-2 rounded-md text-sm ${results.preparationCheck.isCorrect ? 'bg-green-100 text-green-900' : 'bg-red-100 text-red-900'}">
                                <p class="font-semibold">1. Verifica Preparazione: <span class="font-normal">${results.preparationCheck.message}</span></p>
                                <p class="text-xs font-mono">${results.preparationCheck.details}</p>
                            </div>
                        ` : ''}
                        ${results.accuracyCheck ? `
                            <div class="mt-2 p-2 rounded-md text-sm ${results.accuracyCheck.isAccurate ? 'bg-green-100 text-green-900' : 'bg-red-100 text-red-900'}">
                                <p class="font-semibold">2. Verifica Esattezza Metodo: <span class="font-normal">${results.accuracyCheck.message}</span></p>
                                 <p class="text-xs font-mono">${results.accuracyCheck.details}</p>
                            </div>
                        ` : (results.preparationCheck && results.preparationCheck.isCorrect ? '<div class="mt-2 p-2 rounded-md bg-yellow-100 text-yellow-900 text-sm"><p class="font-semibold">2. Verifica Esattezza Metodo: Non eseguita (dati di statistica mancanti).</p></div>' : '')}
                    </div>
                </div>
            `;
        }

        sampleCardsHTML += `
            <div class="bg-white p-6 rounded-lg shadow-md border border-gray-200 mb-6">
                <h3 class="text-xl font-semibold text-gray-800 mb-4">Preparazione Spike per Campione: <span class="font-bold">${sample.name}</span></h3>
                ${individualRefMaterialHTML}
                <div id="steps-container-${sample.id}" class="space-y-6">
                    ${stepsHTML}
                </div>
                <div class="mt-4 pt-4 border-t flex justify-between items-center">
                    <button data-sample-id="${sample.id}" class="btn-add-step text-sm bg-blue-100 text-blue-800 font-semibold py-2 px-4 rounded-md hover:bg-blue-200 transition">+ Aggiungi Passaggio</button>
                    <div id="spike-results-container-${sample.id}" class="flex-grow ml-4">
                         ${resultsHTML}
                    </div>
                </div>
            </div>
        `;
    });

    container.innerHTML = content + sampleCardsHTML;
}

function renderTabs() {
    document.querySelectorAll('[data-tab-name]').forEach(tab => tab.classList.toggle('active', tab.dataset.tabName === appState.ui.activeTab));
    document.querySelectorAll('[id^="content-"]').forEach(content => content.classList.toggle('hidden', content.id !== `content-${appState.ui.activeTab}`));
}
function renderProjectInfo() {
    document.getElementById('project-name').value = appState.project.projectName;
    document.getElementById('project-objective').value = appState.project.objective;
    document.getElementById('project-component').value = appState.project.component;

    const methodSelect = document.getElementById('project-method-select');
    methodSelect.innerHTML = '<option value="">-- Seleziona un metodo --</option>'; // Pulisce e aggiunge opzione di default
    for (const id in appState.libraries.methods) {
        const method = appState.libraries.methods[id];
        const option = document.createElement('option');
        option.value = id;
        option.textContent = method.name;
        if (appState.project.method === id) {
            option.selected = true;
        }
        methodSelect.appendChild(option);
    }
}

function renderExpandedUncertainty() {
    const container = document.getElementById('extended-uncertainty-container');
    if (!container) return;

    // Aggiorna lo stato del checkbox
    const toggle = document.getElementById('toggle-guaranteed-uncertainty');
    if (toggle) {
        toggle.checked = appState.ui.showGuaranteedUncertainty;
    }

    const processedSamples = appState.samples.filter(s => appState.results[s.id]?.statistics);

    if (processedSamples.length === 0) {
        container.innerHTML = `<p class="text-center text-gray-500 italic p-8">Nessun campione con analisi statistiche valide trovato. Esegui prima i calcoli nella scheda "Analisi Statistica".</p>`;
        return;
    }

    let content = '';
    processedSamples.forEach(sample => {
        // --- 1. Calcolo e rendering Incertezza Standard ---
        const standardResult = calculateExpandedUncertainty(sample.id, appState);
        const sampleUnit = sample.unit || 'µg/L';

        content += `<div class="bg-white p-5 rounded-lg shadow-md border-l-4 ${standardResult.error ? 'border-red-500' : 'border-green-500'} mb-6">`;
        content += `<h4 class="text-lg font-bold ${standardResult.error ? 'text-red-700' : 'text-gray-900'} mb-4">${sample.name} - Incertezza Estesa (da dati sperimentali)</h4>`;

        if (standardResult.error) {
            content += `<p class="text-red-600 font-semibold">${standardResult.error}</p>`;
        } else {
            const contributionsHTML = standardResult.contributions.map(c => `
                <tr class="border-b"><td class="p-2">${c.name}</td><td class="p-2 font-mono text-right">${formatNumberWithRules(c.value * 100)} %</td><td class="p-2 font-mono text-right">${c.dof === Infinity ? '∞' : formatNumberWithRules(c.dof)}</td></tr>`
            ).join('');
            content += `
                <div class="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
                    <div><h5 class="font-semibold text-gray-700 text-md mb-2">Riepilogo Contributi</h5><div class="overflow-x-auto rounded-md border"><table class="w-full text-sm data-table"><thead class="bg-gray-100"><tr><th class="p-2 text-left">Fonte</th><th class="p-2 text-right">u_rel (%)</th><th class="p-2 text-right">v</th></tr></thead><tbody>${contributionsHTML}</tbody></table></div></div>
                    <div><h5 class="font-semibold text-gray-700 text-md mb-2">Risultati Finali</h5><div class="overflow-x-auto rounded-md border bg-gray-50"><table class="w-full text-sm data-table"><tbody>
                        <tr><td class="p-2 font-medium">ν_eff</td><td class="p-2 font-mono text-right">${standardResult.v_eff === Infinity ? '∞' : formatNumberWithRules(standardResult.v_eff)}</td></tr>
                        <tr><td class="p-2 font-medium">k</td><td class="p-2 font-mono text-right">${formatNumberWithRules(standardResult.k)}</td></tr>
                        <tr class="border-t-2 border-gray-300"><td class="p-2 font-bold text-lg">U</td><td class="p-2 font-mono text-right text-lg font-bold">${formatNumberWithRules(standardResult.U_abs)} ${sampleUnit}</td></tr>
                        <tr><td class="p-2 font-bold text-lg">U%</td><td class="p-2 font-mono text-right text-lg font-bold">${formatNumberWithRules(standardResult.U_rel_perc)} %</td></tr>
                    </tbody></table></div></div>
                </div>`;
        }
        content += `</div>`;

        // --- 2. Calcolo e rendering Incertezza Massima Garantita (se attiva) ---
        if (appState.ui.showGuaranteedUncertainty) {
            const guaranteedResult = calculateGuaranteedExpandedUncertainty(sample.id, appState);
            content += `<div class="bg-white p-5 rounded-lg shadow-md border-l-4 ${guaranteedResult.error ? 'border-red-500' : 'border-blue-500'} mb-6">`;
            content += `<h4 class="text-lg font-bold ${guaranteedResult.error ? 'text-red-700' : 'text-blue-900'} mb-4">${sample.name} - Incertezza Massima Garantita (da criteri)</h4>`;

            if (guaranteedResult.error) {
                content += `<p class="text-red-600 font-semibold">${guaranteedResult.error}</p>`;
            } else {
                 const contributionsHTML = guaranteedResult.contributions.map(c => `
                    <tr class="border-b"><td class="p-2">${c.name}</td><td class="p-2 font-mono text-right">${formatNumberWithRules(c.value * 100)} %</td><td class="p-2 font-mono text-right">∞</td></tr>`
                 ).join('');
                 content += `
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
                        <div><h5 class="font-semibold text-gray-700 text-md mb-2">Riepilogo Contributi Massimi</h5><div class="overflow-x-auto rounded-md border"><table class="w-full text-sm data-table"><thead class="bg-gray-100"><tr><th class="p-2 text-left">Fonte</th><th class="p-2 text-right">u_rel (%)</th><th class="p-2 text-right">v</th></tr></thead><tbody>${contributionsHTML}</tbody></table></div></div>
                        <div><h5 class="font-semibold text-gray-700 text-md mb-2">Risultati Finali</h5><div class="overflow-x-auto rounded-md border bg-gray-50"><table class="w-full text-sm data-table"><tbody>
                            <tr><td class="p-2 font-medium">ν_eff</td><td class="p-2 font-mono text-right">∞</td></tr>
                            <tr><td class="p-2 font-medium">k</td><td class="p-2 font-mono text-right">${guaranteedResult.k}</td></tr>
                            <tr class="border-t-2 border-gray-300"><td class="p-2 font-bold text-lg">U (Garantita)</td><td class="p-2 font-mono text-right text-lg font-bold">${formatNumberWithRules(guaranteedResult.U_abs)} ${sampleUnit}</td></tr>
                            <tr><td class="p-2 font-bold text-lg">U% (Garantita)</td><td class="p-2 font-mono text-right text-lg font-bold">${formatNumberWithRules(guaranteedResult.U_rel_perc)} %</td></tr>
                        </tbody></table></div></div>
                    </div>`;
            }
            content += `</div>`;
        }
    });

    container.innerHTML = content;
}

function renderResultsOnly() {
    const resultsContainer = document.getElementById('results-container');
    if (!resultsContainer) return;
    resultsContainer.innerHTML = '';

    const hasResults = appState.samples.some(s => appState.results[s.id] && (appState.results[s.id].statistics || appState.results[s.id].error));

    appState.samples.forEach(sample => {
        const result = appState.results[sample.id];
        if (!result || (!result.statistics && !result.error)) {
            return;
        }

        const resultCard = document.createElement('div');
        const borderColor = result.error ? 'border-red-500' : 'border-blue-500';
        resultCard.className = `bg-white p-5 rounded-lg shadow-md border-l-4 ${borderColor} mb-6`;

        let statsHTML = '';
        if (result.statistics) {
            const stats = result.statistics;
            const format = (value, precision = 6) => (value !== null && !isNaN(value)) ? value.toPrecision(precision) : 'N/A';
            const formatPercent = (value) => (value !== null && !isNaN(value)) ? `${value.toFixed(2)} %` : 'N/A';

            let statRows = [];
            if (stats.nominalValue !== null) {
                statRows.push(`<tr><td class="p-2 font-medium">Valore Nominale</td><td class="p-2 font-mono">${format(stats.nominalValue)}</td></tr>`);
            }
            statRows.push(`<tr><td class="p-2 font-medium">N. Punti</td><td class="p-2 font-mono">${stats.n}</td></tr>`);
            statRows.push(`<tr><td class="p-2 font-medium">Media</td><td class="p-2 font-mono">${format(stats.mean)}</td></tr>`);
            statRows.push(`<tr><td class="p-2 font-medium">Minimo</td><td class="p-2 font-mono">${format(stats.min)}</td></tr>`);
            statRows.push(`<tr><td class="p-2 font-medium">Massimo</td><td class="p-2 font-mono">${format(stats.max)}</td></tr>`);
            statRows.push(`<tr><td class="p-2 font-medium">Deviazione Standard</td><td class="p-2 font-mono">${format(stats.stdDev)}</td></tr>`);
            statRows.push(`<tr><td class="p-2 font-medium">CV %</td><td class="p-2 font-mono">${formatPercent(stats.cv_percent)}</td></tr>`);
            statRows.push(`<tr><td class="p-2 font-medium">Limite Ripetibilità (r)</td><td class="p-2 font-mono">${format(stats.repeatability_limit_r)}</td></tr>`);
            statRows.push(`<tr><td class="p-2 font-medium">r %</td><td class="p-2 font-mono">${formatPercent(stats.repeatability_limit_r_percent)}</td></tr>`);
            if (stats.recovery !== null) {
                statRows.push(`<tr><td class="p-2 font-medium">Recupero %</td><td class="p-2 font-mono">${formatPercent(stats.recovery)}</td></tr>`);
            }

            if (sample.mode === 'sst') {
                const expandedResult = calculateExpandedUncertainty(sample.id, appState);
                if (expandedResult && expandedResult.finalConcentration !== undefined && expandedResult.finalConcentration !== null) {
                    statRows.push(`<tr class="bg-blue-50"><td class="p-2 font-bold text-blue-800">Concentrazione SST Calcolata</td><td class="p-2 font-mono font-bold text-blue-800">${format(expandedResult.finalConcentration)} mg/L</td></tr>`);
                }
            }

            statsHTML = `
                <div>
                    <h5 class="font-semibold text-gray-700 text-md mb-2">Statistiche Descrittive</h5>
                    <div class="overflow-x-auto rounded-md border">
                        <table class="w-full text-sm data-table">
                           <tbody>${statRows.join('')}</tbody>
                        </table>
                    </div>
                </div>
            `;
        }

        const logHTML = result.log && result.log.length > 0
            ? `<div>
                 <h5 class="font-semibold text-gray-700 text-md mb-2">Log di Analisi</h5>
                 <ul class="space-y-1 text-sm text-gray-600 pl-4 max-h-60 overflow-y-auto border rounded-md p-2 bg-gray-50">
                   ${result.log.map(item => `<li class="analysis-log ${item.type}">${item.message}</li>`).join('')}
                 </ul>
               </div>`
            : '<div></div>';

        const titleColor = result.error ? 'text-red-700' : 'text-gray-900';
        resultCard.innerHTML = `
            <h4 class="text-lg font-bold ${titleColor} mb-4">${sample.name} - Report di Analisi</h4>
            ${result.error ? `<p class="text-red-600 font-semibold mb-4">Analisi terminata con errore: ${result.error}</p>` : ''}
            <div class="grid grid-cols-1 md:grid-cols-2 gap-x-8">
                ${logHTML}
                ${statsHTML || '<div></div>'}
            </div>
        `;
        resultsContainer.appendChild(resultCard);
    });
}
function renderSamplesAndResults() {
    const container = document.getElementById('samples-container');
    container.innerHTML = '';

    appState.samples.forEach(sample => {
        const card = document.createElement('div');
        card.className = 'sample-card bg-white p-6 rounded-lg shadow-md border border-gray-200 mb-4';

        // --- Logic for SST Data Table ---
        let dataInputSection = '';
        if (sample.mode === 'sst') {
            const sstRows = (sample.sstData || []).map((row, index) => {
                const netWeight = (row.m1 !== null && row.m0 !== null && row.m1 !== '' && row.m0 !== '')
                    ? (parseFloat(row.m1) - parseFloat(row.m0)).toFixed(4)
                    : '-';

                return `
                <tr class="border-b">
                    <td class="p-2 text-center text-sm font-mono text-gray-600">${index + 1}</td>
                    <td class="p-2"><input type="number" data-sample-id="${sample.id}" data-row-id="${row.id}" data-field="m1" class="sst-input w-full p-1 border border-gray-300 rounded text-sm text-right" value="${row.m1 !== null ? row.m1 : ''}" placeholder="M1 (g)"></td>
                    <td class="p-2"><input type="number" data-sample-id="${sample.id}" data-row-id="${row.id}" data-field="m0" class="sst-input w-full p-1 border border-gray-300 rounded text-sm text-right" value="${row.m0 !== null ? row.m0 : ''}" placeholder="M0 (g)"></td>
                    <td class="p-2 text-right font-mono text-sm">${netWeight}</td>
                    <td class="p-2 text-center"><button data-sample-id="${sample.id}" data-row-id="${row.id}" class="btn-remove-sst-row text-red-500 hover:text-red-700 font-bold">&times;</button></td>
                </tr>
            `}).join('');

            dataInputSection = `
                <div class="mb-2">
                    <table class="w-full text-sm border-collapse">
                        <thead>
                            <tr class="bg-gray-100 text-gray-600">
                                <th class="p-2 border-b">#</th>
                                <th class="p-2 border-b text-right">Peso Lordo (M<sub>1</sub>) [g]</th>
                                <th class="p-2 border-b text-right">Tara (M<sub>0</sub>) [g]</th>
                                <th class="p-2 border-b text-right">Peso Netto [g]</th>
                                <th class="p-2 border-b"></th>
                            </tr>
                        </thead>
                        <tbody>
                            ${sstRows}
                        </tbody>
                    </table>
                    <button data-sample-id="${sample.id}" class="btn-add-sst-row mt-2 text-xs bg-blue-50 text-blue-700 font-semibold py-1 px-3 rounded border border-blue-200 hover:bg-blue-100">+ Aggiungi Riga</button>
                    <p class="text-xs text-gray-500 mt-2 italic">Inserisci i pesi lordo e tara per ogni replica.</p>
                </div>
            `;
        } else {
            // Standard text area
            dataInputSection = `<textarea data-sample-id="${sample.id}" data-field="rawData" rows="4" class="data-input w-full p-2 border border-gray-300 rounded-md font-mono text-sm" placeholder="Inserisci un dato per riga...">${sample.rawData || ''}</textarea>`;
        }

        const balanceOptions = Object.keys(appState.libraries.balances).map(key => `<option value="${key}" ${sample.balanceId === key ? 'selected' : ''}>${key}</option>`).join('');
        const glasswareOptions = Object.keys(appState.libraries.glassware).map(key => `<option value="${key}" ${sample.glasswareId === key ? 'selected' : ''}>${key}</option>`).join('');

        card.innerHTML = `
            <div class="flex justify-between items-start border-b pb-4 mb-4">
                <div>
                     <h3 class="text-xl font-semibold text-gray-800">Campione ${sample.id}</h3>
                     <div class="mt-2">
                        <label class="text-xs font-medium text-gray-500 uppercase tracking-wide">Modalità Analisi</label>
                        <select data-sample-id="${sample.id}" data-field="mode" class="mode-select mt-1 block w-48 p-1 border border-gray-300 rounded text-sm font-semibold text-gray-700 bg-gray-50">
                            <option value="standard" ${sample.mode !== 'sst' ? 'selected' : ''}>Standard</option>
                            <option value="sst" ${sample.mode === 'sst' ? 'selected' : ''}>Solidi Sospesi (SST)</option>
                        </select>
                     </div>
                </div>
                <button data-sample-id="${sample.id}" class="btn-remove-sample text-red-500 hover:text-red-700 font-bold text-xl px-2" title="Rimuovi campione">&times;</button>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div class="md:col-span-2">
                    <label class="block text-sm font-medium text-gray-700 mb-2">Dati Grezzi</label>
                    ${dataInputSection}
                </div>

                <div class="space-y-4">
                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-1">Nome Campione</label>
                        <input data-sample-id="${sample.id}" data-field="name" type="text" class="w-full p-2 border border-gray-300 rounded-md" value="${sample.name || ''}">
                    </div>

                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-1">Valore Atteso ${sample.mode === 'sst' ? '(mg/L)' : ''}</label>
                        <div class="flex items-center space-x-2">
                            <input data-sample-id="${sample.id}" data-field="expectedValue" type="number" class="w-full p-2 border border-gray-300 rounded-md" value="${sample.expectedValue !== null ? sample.expectedValue : ''}">
                            <select data-sample-id="${sample.id}" data-field="unit" class="unit-select w-24 p-2 border border-gray-300 rounded-md bg-gray-50 text-sm" ${sample.mode === 'sst' ? 'disabled' : ''}>
                                <option value="mg/L" ${sample.unit === 'mg/L' ? 'selected' : ''}>mg/L</option>
                                <option value="µg/L" ${sample.unit === 'µg/L' ? 'selected' : ''}>µg/L</option>
                            </select>
                        </div>
                         ${sample.mode === 'sst' ? '<p class="text-xs text-gray-500 mt-1">Per SST, l\'unità è fissa a mg/L.</p>' : ''}
                    </div>

                    ${sample.mode === 'sst' ? `
                    <div class="pt-4 border-t border-gray-200">
                        <label class="block text-sm font-medium text-gray-700 mb-1">Parametri SST</label>
                        <div class="space-y-2">
                            <div>
                                <label class="block text-xs text-gray-500">Bilancia</label>
                                <select data-sample-id="${sample.id}" data-field="balanceId" class="w-full p-2 border border-gray-300 rounded-md text-sm">
                                    ${balanceOptions}
                                </select>
                            </div>
                            <div>
                                <label class="block text-xs text-gray-500">Vetreria (Cilindro/Matraccio)</label>
                                <select data-sample-id="${sample.id}" data-field="glasswareId" class="w-full p-2 border border-gray-300 rounded-md text-sm">
                                    ${glasswareOptions}
                                </select>
                            </div>
                        </div>
                    </div>` : ''}
                </div>
            </div>`;
        container.appendChild(card);
    });

    renderResultsOnly();
}

// --- ACTIONS ---
function actionSwitchTab(tabName) { appState.ui.activeTab = tabName; render(); }
function actionSwitchLibrarySubTab(subTabName) { appState.ui.activeLibrarySubTab = subTabName; render(); }
function actionSwitchReportSubTab(subTabName) { appState.ui.activeReportSubTab = subTabName; render(); }

// Nota: calcoli di laboratorio in js/calculations.js;
//       gestione archivi e progetti in js/libraries-and-projects.js;
//       report PDF/Excel/Word in js/reports.js.

// --- MAIN APP SETUP ---
function main() {
    actionLoadLibraries();
    renderRecentFiles();
    setupReportEventListeners();

    // --- Event Listeners Scheda Report Progetto ---
    document.getElementById('btn-export-pdf').addEventListener('click', () => actionGenerateReport('pdf'));
    document.getElementById('btn-export-excel').addEventListener('click', () => actionGenerateReport('excel'));
    document.getElementById('btn-export-word').addEventListener('click', () => actionGenerateReport('word'));

    // --- Event Listeners per Report Multi-Progetto ---
    const btnLoadMulti = document.getElementById('btn-load-multi-project');
    if (btnLoadMulti) {
        btnLoadMulti.addEventListener('click', () => {
            document.getElementById('load-multi-data-input').click();
        });
    }
    const multiDataInput = document.getElementById('load-multi-data-input');
    if (multiDataInput) {
        multiDataInput.addEventListener('change', actionLoadMultipleProjects);
    }
    document.getElementById('btn-export-multiproject-pdf')?.addEventListener('click', () => actionGenerateMultiProjectReport('pdf'));
    document.getElementById('btn-export-multiproject-excel')?.addEventListener('click', () => actionGenerateMultiProjectReport('excel'));
    document.getElementById('btn-export-multiproject-word')?.addEventListener('click', () => actionGenerateMultiProjectReport('word'));

    // --- Event Listeners Scheda Analisi Statistica ---
    document.getElementById('btn-add-sample').addEventListener('click', actionAddSample);

    // --- NEW Project Lifecycle Event Listeners ---
    document.getElementById('load-data-input').addEventListener('change', handleFileLoad);
    document.getElementById('btn-new-project').addEventListener('click', (e) => { e.preventDefault(); actionNewProject(); });
    document.getElementById('btn-open-project').addEventListener('click', (e) => { e.preventDefault(); actionOpenProject(); });
    document.getElementById('btn-save-project').addEventListener('click', (e) => { e.preventDefault(); actionSaveProject(); });
    document.getElementById('btn-save-project-as').addEventListener('click', (e) => { e.preventDefault(); actionSaveProjectAs(); });
    document.getElementById('btn-duplicate-project').addEventListener('click', (e) => { e.preventDefault(); actionDuplicateProject(); });

    // Dropdown Menu Logic
    const menuButton = document.getElementById('file-menu-button');
    const dropdown = document.getElementById('file-menu-dropdown');
    const recentFilesButton = document.getElementById('recent-files-button');
    const recentFilesDropdown = document.getElementById('recent-files-dropdown');
    const recentFilesContainer = document.getElementById('recent-files-container');

    menuButton.addEventListener('click', (e) => {
        e.stopPropagation(); // prevent window listener from closing it immediately
        dropdown.classList.toggle('hidden');
    });

    recentFilesButton.addEventListener('mouseenter', () => {
        if (!recentFilesDropdown.classList.contains('hidden')) return;
        recentFilesDropdown.classList.remove('hidden');
    });

    recentFilesContainer.addEventListener('mouseleave', () => {
        recentFilesDropdown.classList.add('hidden');
    });

    // Close dropdown when clicking outside
    window.addEventListener('click', (e) => {
        if (!dropdown.classList.contains('hidden') && !menuButton.contains(e.target)) {
            dropdown.classList.add('hidden');
        }
    });

    // Warn user before leaving page if there are unsaved changes and flush autosave draft
    window.addEventListener('beforeunload', (e) => {
        if (isDirty) {
            saveAutosaveDraftNow();
            e.preventDefault(); // Required for some browsers
            e.returnValue = ''; // Required for Chrome/Firefox
            return '';          // For older browsers
        }
    });

    window.addEventListener('pagehide', () => {
        if (isDirty) {
            saveAutosaveDraftNow();
        }
    });


    // Attach the robust error-handling event listener for the calculate button
    document.getElementById('calculate-btn').addEventListener('click', () => {
        actionCalculateAll().catch(err => {
            console.error("Caught error from actionCalculateAll promise:", err);
            const resultsContainer = document.getElementById('results-container');
            if (resultsContainer) {
                resultsContainer.innerHTML = `<div class="bg-red-100 border-l-4 border-red-500 text-red-700 p-4" role="alert"><p class="font-bold">Errore Critico Inatteso</p><p>${err.message}</p></div>`;
            }
            document.getElementById('calculate-btn').disabled = false;
        });
    });

    const samplesContainer = document.getElementById('samples-container');
    samplesContainer.addEventListener('click', async (e) => {
        const removeButton = e.target.closest('.btn-remove-sample');
        const addSSTRowBtn = e.target.closest('.btn-add-sst-row');
        const removeSSTRowBtn = e.target.closest('.btn-remove-sst-row');

        if (removeButton) {
            const sampleId = parseInt(removeButton.dataset.sampleId, 10);
            const sample = appState.samples.find(s => s.id === sampleId);
            const sampleName = sample ? sample.name : `Campione ${sampleId}`;

            const confirmDelete = await choiceModal.show({
                title: 'Conferma Eliminazione',
                bodyContent: `Sei sicuro di voler eliminare il campione "<strong>${sampleName}</strong>"? L'azione non è reversibile.`,
                buttons: [
                    { text: "Annulla", value: false, class: secondaryBtnClass },
                    { text: "Elimina", value: true, class: primaryBtnClass.replace('bg-blue-600', 'bg-red-600').replace('hover:bg-blue-700', 'hover:bg-red-700') }
                ]
            });

            if (confirmDelete) {
                actionRemoveSample(sampleId);
            }
        } else if (addSSTRowBtn) {
            actionAddSSTRow(parseInt(addSSTRowBtn.dataset.sampleId, 10));
        } else if (removeSSTRowBtn) {
            actionRemoveSSTRow(parseInt(removeSSTRowBtn.dataset.sampleId, 10), parseInt(removeSSTRowBtn.dataset.rowId, 10));
        }
    });

    samplesContainer.addEventListener('input', e => {
        if (!e.target.dataset.sampleId) return;
        const sampleId = parseInt(e.target.dataset.sampleId, 10);

        if (e.target.classList.contains('sst-input')) {
            // Do not update state on every input for SST rows to prevent focus loss due to re-rendering.
            // State update is handled in 'change' listener.
        } else if (!e.target.matches('.unit-select')) {
            actionUpdateSample(sampleId, e.target.dataset.field, e.target.value);
        }
    });

    samplesContainer.addEventListener('change', e => {
        if (!e.target.dataset.sampleId) return;
        const sampleId = parseInt(e.target.dataset.sampleId, 10);

        if (e.target.classList.contains('sst-input')) {
            const rowId = parseInt(e.target.dataset.rowId, 10);
            actionUpdateSSTRow(sampleId, rowId, e.target.dataset.field, e.target.value);
        } else if (e.target.matches('.unit-select') || e.target.matches('.mode-select') || e.target.tagName === 'SELECT') {
            actionUpdateSample(sampleId, e.target.dataset.field, e.target.value);
        }
    });

    document.querySelector('nav[aria-label="Tabs"]').addEventListener('click', e => { if (e.target.closest('button.tab-btn')) actionSwitchTab(e.target.closest('button.tab-btn').dataset.tabName); });

    // Listener per le sotto-schede della libreria (più specifico)
    const libraryContainer = document.getElementById('content-librerie');
    if(libraryContainer) {
        const subtabNav = libraryContainer.querySelector('nav[aria-label="Sub-tabs"]');
        if (subtabNav) {
            subtabNav.addEventListener('click', e => {
                const subtabButton = e.target.closest('button.subtab-btn');
                if (subtabButton) {
                    actionSwitchLibrarySubTab(subtabButton.dataset.subtabName);
                }
            });
        }
    }

    // Listener per le sotto-schede del Report
    const reportContainer = document.getElementById('content-report-progetto');
    if (reportContainer) {
        const subtabNav = reportContainer.querySelector('nav[aria-label="Sub-tabs"]');
        if (subtabNav) {
            subtabNav.addEventListener('click', e => {
                const subtabButton = e.target.closest('button.report-subtab-btn');
                if (subtabButton) {
                    actionSwitchReportSubTab(subtabButton.dataset.subtabName);
                }
            });
        }
    }

    // --- Event Listeners Scheda Gestione Librerie ---
    document.getElementById('btn-export-libraries').addEventListener('click', actionExportLibraries);
    document.getElementById('btn-import-libraries').addEventListener('click', () => document.getElementById('import-libraries-input').click());
    document.getElementById('import-libraries-input').addEventListener('change', actionImportLibraries);

    document.getElementById('btn-add-glassware').addEventListener('click', actionAddGlassware);
    document.getElementById('btn-add-pipette').addEventListener('click', actionAddPipette);
    document.getElementById('btn-add-balance').addEventListener('click', actionAddBalance);

    const libraryContentContainer = document.getElementById('content-librerie');
    libraryContentContainer.addEventListener('click', e => {
        const button = e.target.closest('button');
        if (!button) return;

        const library = button.dataset.library;
        const name = button.dataset.name;

        if (button.classList.contains('btn-edit-library-item')) {
            if (library === 'glassware') actionEditGlassware(name);
            else if (library === 'pipettes') actionEditPipette(name);
            else if (library === 'balances') actionEditBalance(name);
            else if (library === 'methods') actionEditMethod(name); // 'name' qui è l'ID
        } else if (button.classList.contains('btn-remove-library-item')) {
            if (library === 'glassware') actionRemoveGlassware(name);
            else if (library === 'pipettes') actionRemovePipette(name);
            else if (library === 'balances') actionRemoveBalance(name);
            else if (library === 'methods') actionRemoveMethod(name); // 'name' qui è l'ID
        } else if (button.classList.contains('btn-duplicate-library-item')) {
            if (library === 'glassware') actionDuplicateGlassware(name);
            else if (library === 'pipettes') actionDuplicatePipette(name);
            else if (library === 'balances') actionDuplicateBalance(name);
            // La duplicazione per i metodi non è implementata in quanto meno critica, si può aggiungere in futuro se necessario.
        }
    });

    document.getElementById('btn-add-method').addEventListener('click', actionAddMethod);

    document.getElementById('toggle-guaranteed-uncertainty').addEventListener('change', e => {
        appState.ui.showGuaranteedUncertainty = e.target.checked;
        renderExpandedUncertainty(); // Ridisegna solo la sezione dei risultati estesi
    });

    document.getElementById('project-name').addEventListener('input', e => { appState.project.projectName = e.target.value; setDirty(); });
    document.getElementById('btn-rename-project').addEventListener('click', actionRenameProject);
    document.getElementById('project-objective').addEventListener('input', e => { appState.project.objective = e.target.value; setDirty(); });
    document.getElementById('project-method-select').addEventListener('change', e => {
        appState.project.method = e.target.value || null;
        setDirty();
        // Potrebbe essere necessario ricalcolare/aggiornare le sezioni dipendenti dal metodo
        render();
    });
    document.getElementById('project-component').addEventListener('input', e => { appState.project.component = e.target.value; setDirty(); });

    // --- Event Listeners Scheda Incertezza di Preparazione ---
    const prepContainer = document.getElementById('content-preparazione');
    prepContainer.addEventListener('click', e => {
        const target = e.target;
        // Spike listeners
        const addStepBtn = target.closest('.btn-add-step');
        const removeStepBtn = target.closest('.btn-remove-step');
        const addWithdrawalBtn = target.closest('.btn-add-withdrawal');
        const removeWithdrawalBtn = target.closest('.btn-remove-withdrawal');
        const dilutionTypeBtn = target.closest('.dilution-type-btn');
        // Calibration solution listeners
        const addCalSolStepBtn = target.closest('.btn-add-calsol-step');
        const removeCalSolStepBtn = target.closest('.btn-remove-calsol-step');
        const addCalSolWithdrawalBtn = target.closest('.btn-add-calsol-withdrawal');
        const removeCalSolWithdrawalBtn = target.closest('.btn-remove-calsol-withdrawal');

        if (addStepBtn) actionAddSpikeStep(addStepBtn.dataset.sampleId);
        else if (removeStepBtn) actionRemoveSpikeStep(removeStepBtn.dataset.sampleId, removeStepBtn.dataset.stepId);
        else if (addWithdrawalBtn) actionAddSpikeWithdrawal(addWithdrawalBtn.dataset.sampleId, addWithdrawalBtn.dataset.stepId);
        else if (removeWithdrawalBtn) actionRemoveSpikeWithdrawal(removeWithdrawalBtn.dataset.sampleId, removeWithdrawalBtn.dataset.stepId, removeWithdrawalBtn.dataset.withdrawalId);
        else if (dilutionTypeBtn) actionUpdateSpikeState({ ...dilutionTypeBtn.dataset });
        else if (addCalSolStepBtn) actionAddCalSolStep(addCalSolStepBtn.dataset.pointId);
        else if (removeCalSolStepBtn) actionRemoveCalSolStep(removeCalSolStepBtn.dataset.pointId, removeCalSolStepBtn.dataset.stepId);
        else if (addCalSolWithdrawalBtn) actionAddCalSolWithdrawal(addCalSolWithdrawalBtn.dataset.pointId, addCalSolWithdrawalBtn.dataset.stepId);
        else if (removeCalSolWithdrawalBtn) actionRemoveCalSolWithdrawal(removeCalSolWithdrawalBtn.dataset.pointId, removeCalSolWithdrawalBtn.dataset.stepId, removeCalSolWithdrawalBtn.dataset.withdrawalId);
    });

    prepContainer.addEventListener('input', e => {
        const target = e.target;
        const { sampleId, stepId, withdrawalId, field: dataField, pointId } = target.dataset;

        if (target.matches('.spike-input')) {
            const field = dataField;
            const value = target.type === 'number' ? (target.value === '' ? null : parseFloat(target.value)) : target.value;
            if (field) _updateSpikeStateFromInput({ sampleId, stepId, withdrawalId, field, value });
        }
        // No need for a separate cal-sol listener here, as 'change' will handle the final update and calculation
    });

     prepContainer.addEventListener('change', e => {
        const target = e.target;

        if (target.id === 'use-common-ref-material-checkbox') {
            appState.spikeUncertainty.useCommonReferenceMaterial = target.checked;
            setDirty();
            render();
            // Ricalcola tutto se la modalità cambia
            appState.samples.forEach(sample => {
                 const result = appState.results[sample.id];
                 if (result && result.statistics && !result.error && (sample.expectedValue !== null && sample.expectedValue !== '')) {
                    actionCalculateSpikeUncertainty(sample.id);
                 }
            });
            return;
        }

        if (target.matches('.common-spike-input')) {
            const field = target.dataset.field;
            const value = target.type === 'number' ? (target.value === '' ? null : parseFloat(target.value)) : target.value;
            actionUpdateCommonSpikeState(field, value);
            return;
        }

        const { sampleId, stepId, withdrawalId, field: dataField, pointId } = target.dataset;

        // --- Spike Logic ---
        const isSpikeRelated = target.matches('.spike-input, .spike-input-withdrawal-pipette');
        if (isSpikeRelated && sampleId) {
            const field = dataField;
            const value = target.type === 'number' ? (target.value === '' ? null : parseFloat(target.value)) : target.value;
            if(field) {
                actionUpdateSpikeState({ sampleId, stepId, withdrawalId, field, value });
            } else if (target.matches('.spike-input')) { // Fallback for inputs without a specific field (like after 'input' event)
                 actionCalculateSpikeUncertainty(sampleId);
            }
            return;
        }

        // --- Calibration Solution Logic ---
        const isCalSolRelated = target.matches('.calsol-input, .calsol-input-withdrawal-pipette');
        if (isCalSolRelated && pointId) {
            const field = dataField;
            const value = target.type === 'number' ? (target.value === '' ? null : parseFloat(target.value)) : target.value;
            if (field) {
                actionUpdateCalSolState({ pointId, stepId, withdrawalId, field, value });
            }
        }
     });


    // --- Event Listeners Scheda Incertezza di Taratura ---
    document.getElementById('btn-add-regression-row').addEventListener('click', actionAddRegressionRow);
    document.getElementById('btn-calculate-regression').addEventListener('click', actionCalculateRegression);
    document.getElementById('btn-calculate-response-factor').addEventListener('click', actionCalculateResponseFactor);

    // Reset buttons
    document.getElementById('btn-reset-regression').addEventListener('click', actionResetRegressionData);
    document.getElementById('btn-reset-response-factor').addEventListener('click', actionResetRfData);

    document.getElementById('max-rsd-icv').addEventListener('input', e => {
        const input = e.target;
        let value = input.value;

        // Validation
        if (value !== '' && (parseFloat(value) < 0 || parseFloat(value) > 100)) {
            input.classList.add('border-red-500', 'focus:ring-red-500', 'focus:border-red-500');
            input.classList.remove('focus:ring-indigo-500', 'focus:border-indigo-500');
            return; // Stop processing if invalid
        } else {
            input.classList.remove('border-red-500', 'focus:ring-red-500', 'focus:border-red-500');
            input.classList.add('focus:ring-indigo-500', 'focus:border-indigo-500');
        }

        const numValue = value === '' ? null : parseFloat(value);
        appState.calibration.max_rsd_icv = numValue;
        setDirty();
        // If results already exist, re-calculate to update them
        if (appState.calibration.results) {
            actionCalculateRegression();
        }
        if (appState.rfCalibration.results) {
            actionCalculateResponseFactor();
        }
    });

    const regressionContainer = document.getElementById('regression-table-container');
    // Use 'change' to handle select dropdowns and when number inputs lose focus.
    regressionContainer.addEventListener('change', e => {
        const target = e.target;
        if (target.classList.contains('regression-input') && target.dataset.id) {
            actionUpdateRegressionPoint(target.dataset.id, target.dataset.field, target.value);
        }
    });

    regressionContainer.addEventListener('click', e => {
        const target = e.target;
        if (target.classList.contains('btn-remove-regression-row') && target.dataset.id) {
            actionRemoveRegressionRow(target.dataset.id);
        }
    });

    document.getElementById('regression-x-manual').addEventListener('input', e => actionUpdateManualCalibrationSample('xk', e.target.value));
    document.getElementById('regression-p').addEventListener('input', e => actionUpdateManualCalibrationSample('p', e.target.value));

    document.getElementById('rf-acceptability-criterion').addEventListener('input', e => {
        actionUpdateRfCalibrationInput('acceptabilityCriterion', e.target.value)
        // If results already exist, re-calculate to update them
        if (appState.rfCalibration.results) {
            actionCalculateResponseFactor();
        }
    });
    document.getElementById('rf-manual-conc').addEventListener('input', e => actionUpdateRfCalibrationInput('manualConc', e.target.value));

    // Listeners for "Select/Deselect All" buttons
    document.getElementById('btn-toggle-regression-all').addEventListener('click', () => {
        document.querySelectorAll('#analysis-sample-checklist input[type="checkbox"]').forEach(cb => cb.checked = true);
    });
    document.getElementById('btn-toggle-regression-none').addEventListener('click', () => {
        document.querySelectorAll('#analysis-sample-checklist input[type="checkbox"]').forEach(cb => cb.checked = false);
    });
    document.getElementById('btn-toggle-rf-all').addEventListener('click', () => {
        document.querySelectorAll('#rf-sample-checklist input[type="checkbox"]').forEach(cb => cb.checked = true);
    });
    document.getElementById('btn-toggle-rf-none').addEventListener('click', () => {
        document.querySelectorAll('#rf-sample-checklist input[type="checkbox"]').forEach(cb => cb.checked = false);
    });

    // --- AZIONI E LISTENER PER LA NUOVA SEZIONE TRATTAMENTI ---
    // Funzioni di Azione
    function actionAddTreatmentSample() {
        const newId = `ts-${Date.now()}`;
        appState.treatments.push({
            id: newId,
            sampleId: null,
            treatments: []
        });
        setDirty();
        render();
    }

    function actionRemoveTreatmentSample(treatmentSampleId) {
        appState.treatments = appState.treatments.filter(ts => ts.id !== treatmentSampleId);
        setDirty();
        render();
    }

    function actionSelectTreatmentSample(treatmentSampleId, selectedSampleId) {
        const treatmentSample = appState.treatments.find(ts => ts.id === treatmentSampleId);
        if (treatmentSample) {
            treatmentSample.sampleId = selectedSampleId ? parseInt(selectedSampleId, 10) : null;
        }
        setDirty();
        render();
        // Potrebbe essere necessario ricalcolare qui se la selezione del campione influisce sui calcoli
    }

    function actionAddTreatment(treatmentSampleId, type) {
        const treatmentSample = appState.treatments.find(ts => ts.id === treatmentSampleId);
        if (treatmentSample) {
            const newTreatment = {
                id: `t-${Date.now()}`,
                type: type,
                // Campi di default a seconda del tipo
                source: {
                    type: 'manual', // 'manual' o 'spike' o 'previous'
                    manualConcentration: null,
                    manualUncertainty: null,
                    spikeSampleId: null
                },
                results: null
            };
        if (type === 'estrazione') {
            newTreatment.initialVolumeFlask = null;
            // Nuovi campi per metodo di estrazione
            newTreatment.extractionMethod = 'matraccio'; // 'matraccio' o 'pipetta'
            newTreatment.finalVolumeFlask = null;      // Usato se extractionMethod = 'matraccio'
            newTreatment.finalVolumePipette = null;    // Usato se extractionMethod = 'pipetta'
            newTreatment.finalVolumeAliquots = [];     // Usato se extractionMethod = 'pipetta'
        } else if (type === 'concentrazione') {
                newTreatment.initialVolumeFlask = null;
                newTreatment.finalVolumeFlask = null;
        } else if (type === 'diluizione') {
                // Struttura più complessa, simile a un passo di spike
                newTreatment.withdrawals = [{ id: `w-${Date.now()}`, pipette: null, volume: null }];
                newTreatment.dilutionType = 'bringToVolume';
                newTreatment.dilutionFlask = null;
                newTreatment.addedSolventPipette = null;
                newTreatment.addedSolventVolume = null;
            }
            treatmentSample.treatments.push(newTreatment);
        }
        setDirty();
        render();
    }

    function actionRemoveTreatment(treatmentSampleId, treatmentId) {
        const treatmentSample = appState.treatments.find(ts => ts.id === treatmentSampleId);
        if (treatmentSample) {
            treatmentSample.treatments = treatmentSample.treatments.filter(t => t.id !== treatmentId);
        }
        setDirty();
        render();
    }

    function actionMoveTreatment(treatmentSampleId, treatmentId, direction) {
        const treatmentSample = appState.treatments.find(ts => ts.id === treatmentSampleId);
        if (!treatmentSample) return;

        const treatments = treatmentSample.treatments;
        const index = treatments.findIndex(t => t.id === treatmentId);

        if (index === -1) return;

        if (direction === 'up' && index > 0) {
            [treatments[index - 1], treatments[index]] = [treatments[index], treatments[index - 1]];
        } else if (direction === 'down' && index < treatments.length - 1) {
            [treatments[index], treatments[index + 1]] = [treatments[index + 1], treatments[index]];
        }
        setDirty();
        render();
        actionCalculateTreatmentChain(treatmentSampleId);
    }

    function actionAddAliquot(treatmentSampleId, treatmentId) {
        const treatment = appState.treatments
            .find(ts => ts.id === treatmentSampleId)?.treatments
            .find(t => t.id === treatmentId);
        if (treatment && treatment.type === 'estrazione') {
            if (!treatment.finalVolumeAliquots) treatment.finalVolumeAliquots = [];
            treatment.finalVolumeAliquots.push({ id: `a-${Date.now()}`, volume: null, pipette: null });
            setDirty();
            render();
            actionCalculateTreatmentChain(treatmentSampleId);
        }
    }

    function actionRemoveAliquot(treatmentSampleId, treatmentId, aliquotId) {
        const treatment = appState.treatments
            .find(ts => ts.id === treatmentSampleId)?.treatments
            .find(t => t.id === treatmentId);
        if (treatment && treatment.finalVolumeAliquots) {
            treatment.finalVolumeAliquots = treatment.finalVolumeAliquots.filter(a => a.id !== aliquotId);
            setDirty();
            render();
            actionCalculateTreatmentChain(treatmentSampleId);
        }
    }

    function actionAddTreatmentWithdrawal(treatmentSampleId, treatmentId) {
        const treatment = appState.treatments
            .find(ts => ts.id === treatmentSampleId)?.treatments
            .find(t => t.id === treatmentId);
        if (treatment && treatment.type === 'diluizione') {
            if (!treatment.withdrawals) treatment.withdrawals = [];
            treatment.withdrawals.push({ id: `w-${Date.now()}`, pipette: null, volume: null });
            setDirty();
            render();
            actionCalculateTreatmentChain(treatmentSampleId);
        }
    }

    function actionRemoveTreatmentWithdrawal(treatmentSampleId, treatmentId, withdrawalId) {
        const treatment = appState.treatments
            .find(ts => ts.id === treatmentSampleId)?.treatments
            .find(t => t.id === treatmentId);
        if (treatment && treatment.type === 'diluizione' && treatment.withdrawals) {
            treatment.withdrawals = treatment.withdrawals.filter(w => w.id !== withdrawalId);
            setDirty();
            render();
            actionCalculateTreatmentChain(treatmentSampleId);
        }
    }

    function actionUpdateTreatmentState({ treatmentSampleId, treatmentId, withdrawalId, aliquotId, field, value }) {
        const treatmentSample = appState.treatments.find(ts => ts.id === treatmentSampleId);
        if (!treatmentSample) return;

        const treatment = treatmentSample.treatments.find(t => t.id === treatmentId);
        if (!treatment) return;

        if (aliquotId) {
            const aliquot = treatment.finalVolumeAliquots?.find(a => a.id === aliquotId);
            if (aliquot) {
                if (field === 'aliquotVolume') {
                    aliquot.volume = value;
                } else if (field === 'aliquotPipette') {
                    aliquot.pipette = value;
                }
            }
        } else if (withdrawalId) {
            const withdrawal = treatment.withdrawals?.find(w => w.id === withdrawalId);
            if (withdrawal) {
                withdrawal[field] = value;
            }
        } else if (field.startsWith('source')) {
            if (field === 'sourceType') treatment.source.type = value;
            if (field === 'sourceManualConcentration') treatment.source.manualConcentration = value;
            if (field === 'sourceManualUncertainty') treatment.source.manualUncertainty = value;
            if (field === 'sourceSpikeSampleId') treatment.source.spikeSampleId = value === '' ? null : parseInt(value, 10);
        } else {
             treatment[field] = value;
        }

        setDirty();
        actionCalculateTreatmentChain(treatmentSampleId);
    // render() is called inside actionCalculateTreatmentChain's finally block, so this one is redundant.
    }

    function actionCalculateTreatmentChain(treatmentSampleId) {
        const treatmentSample = appState.treatments.find(ts => ts.id === treatmentSampleId);
        if (!treatmentSample) return;

        // Pulisce i risultati precedenti prima di iniziare
        treatmentSample.results = null;

        let currentConcentration = 0;
        let sum_u_rel_sq = 0;
        let initialConcentrationForSummary = null;
        const summaryLines = [];
        const sample = appState.samples.find(s => s.id === treatmentSample.sampleId);
        const unit = sample ? (sample.unit || 'µg/L') : 'µg/L';

        try {
            for (const [index, treatment] of treatmentSample.treatments.entries()) {
                // Resetta i risultati e le incertezze intermedie per questo step
                treatment.results = null;
                treatment.flaskUncertaintyRelPerc = null;
                treatment.addedSolventPipetteUncertaintyRelPerc = null;
                treatment.addedSolventPipette_U_perc = null;
                treatment.initialFlaskUncertaintyRelPerc = null;
                treatment.finalFlaskUncertaintyRelPerc = null;
                if (treatment.withdrawals) {
                    treatment.withdrawals.forEach(w => w.pipetteUncertaintyRelPerc = null);
                }

                if (index === 0) {
                    // Gestione della sorgente per il primo trattamento
                    if (treatment.source.type === 'manual') {
                        const sourceConc = parseFloat(String(treatment.source.manualConcentration).replace(',', '.'));
                        const sourceUnc = parseFloat(String(treatment.source.manualUncertainty).replace(',', '.'));
                        if (isNaN(sourceConc) || isNaN(sourceUnc)) throw new Error("Dati manuali incompleti o non validi.");

                        currentConcentration = sourceConc;
                        initialConcentrationForSummary = sourceConc;
                        // U% (k=2) -> u_rel
                        const u_rel_initial = (sourceUnc / 100) / 2 / Math.sqrt(2);
                        sum_u_rel_sq = (u_rel_initial * u_rel_initial);
                    } else if (treatment.source.type === 'spike') {
                        if (treatment.source.spikeSampleId === null) throw new Error("Matrix spike non selezionato.");
                        const spikeData = appState.spikeUncertainty[treatment.source.spikeSampleId];
                        if (!spikeData || !spikeData.results) throw new Error("Dati dello spike selezionato non disponibili.");
                        currentConcentration = spikeData.results.finalConcentration;
                        initialConcentrationForSummary = currentConcentration;
                        // u_c % -> u_rel
                        const u_rel_initial = spikeData.results.u_comp_rel_perc / 100;
                        sum_u_rel_sq = (u_rel_initial * u_rel_initial);
                    } else {
                        throw new Error("Tipo di sorgente non valido per il primo trattamento.");
                    }
                }

                const concentrationBeforeStep = (index === 0) ?
                    initialConcentrationForSummary :
                    treatmentSample.treatments[index - 1].results.finalConcentration;

                // Calcolo specifico per tipo di trattamento
                if (treatment.type === 'diluizione') {
                    if (treatment.withdrawals.length === 0) throw new Error(`Diluizione: Nessun prelievo.`);
                    if (treatment.withdrawals.some(w => !w.pipette || w.volume === null || w.volume <= 0)) throw new Error(`Diluizione: Dati di prelievo incompleti.`);

                    let totalWithdrawalVolume = 0;
                    let sum_u_abs_sq_withdrawals = 0;

                    treatment.withdrawals.forEach(w => {
                        const withdrawalVolume = parseFloat(String(w.volume).replace(',', '.'));
                        if (isNaN(withdrawalVolume) || withdrawalVolume <= 0) throw new Error("Diluizione: Volume di prelievo non valido.");
                        totalWithdrawalVolume += withdrawalVolume;
                        const contrib = _get_pipette_uncertainty_contribution(w.pipette, withdrawalVolume, appState.libraries);
                        w.pipetteUncertainty_U_perc = contrib.U_perc;
                        w.pipetteUncertaintyRelPerc = contrib.u_rel_perc;
                        sum_u_abs_sq_withdrawals += (contrib.u_abs * contrib.u_abs);
                    });
                    const u_abs_total_withdrawal = Math.sqrt(sum_u_abs_sq_withdrawals);

                    if (treatment.dilutionType === 'addSolvent') {
                        const addedSolventVolume = parseFloat(String(treatment.addedSolventVolume).replace(',', '.'));
                        if (!treatment.addedSolventPipette || isNaN(addedSolventVolume) || addedSolventVolume <= 0) throw new Error("Diluizione: Dati per l'aggiunta di solvente incompleti o non validi.");

                        const Vi = totalWithdrawalVolume;
                        const u_abs_Vi = u_abs_total_withdrawal;

                        const solvent_contrib = _get_pipette_uncertainty_contribution(treatment.addedSolventPipette, addedSolventVolume, appState.libraries);
                        treatment.addedSolventPipetteUncertaintyRelPerc = solvent_contrib.u_rel_perc;
                        treatment.addedSolventPipette_U_perc = solvent_contrib.U_perc;
                        const Va = addedSolventVolume;
                        const u_abs_Va = solvent_contrib.u_abs;

                        const Vf = Vi + Va;
                        const u_abs_Vf = Math.sqrt((u_abs_Vi * u_abs_Vi) + (u_abs_Va * u_abs_Va));

                        const u_rel_sq_Vi = Vi > 0 ? (u_abs_Vi / Vi * u_abs_Vi / Vi) : 0;
                        const u_rel_sq_Vf = Vf > 0 ? (u_abs_Vf / Vf * u_abs_Vf / Vf) : 0;

                        sum_u_rel_sq += u_rel_sq_Vi + u_rel_sq_Vf;
                        currentConcentration = currentConcentration * (Vi / Vf);

                    } else { // bringToVolume
                        if (!treatment.dilutionFlask) throw new Error(`Diluizione: Matraccio non selezionato.`);
                        const u_rel_sq_total_withdrawal = totalWithdrawalVolume > 0 ? (u_abs_total_withdrawal / totalWithdrawalVolume * u_abs_total_withdrawal / totalWithdrawalVolume) : 0;
                        const flask = appState.libraries.glassware[treatment.dilutionFlask];
                        const u_rel_flask = (flask.uncertainty / flask.volume / Math.sqrt(3));
                        treatment.flaskUncertaintyRelPerc = u_rel_flask * 100;
                        const u_rel_sq_flask = (u_rel_flask * u_rel_flask);
                        sum_u_rel_sq += u_rel_sq_total_withdrawal + u_rel_sq_flask;
                        currentConcentration = currentConcentration * (totalWithdrawalVolume / flask.volume);
                    }

                } else if (treatment.type === 'estrazione') {
                    if (!treatment.initialVolumeFlask) throw new Error("Estrazione: Selezionare il matraccio iniziale.");

                    const initialFlask = appState.libraries.glassware[treatment.initialVolumeFlask];
                    const u_rel_initial_flask = (initialFlask.uncertainty / initialFlask.volume / Math.sqrt(3));
                    treatment.initialFlaskUncertaintyRelPerc = u_rel_initial_flask * 100;
                    sum_u_rel_sq += (u_rel_initial_flask * u_rel_initial_flask);

                    let finalVolume = 0;
                    let u_rel_sq_final_volume = 0;
                    // Pulisce i campi di incertezza non utilizzati per evitare confusione nell'UI
                    treatment.finalFlaskUncertaintyRelPerc = null;
                    treatment.pipetteUncertaintyRelPerc = null;


                    if (treatment.extractionMethod === 'matraccio') {
                        if (!treatment.finalVolumeFlask) throw new Error("Estrazione (Matraccio): Selezionare il matraccio finale.");
                        const finalFlask = appState.libraries.glassware[treatment.finalVolumeFlask];
                        finalVolume = finalFlask.volume;
                        const u_rel_final_flask = (finalFlask.uncertainty / finalFlask.volume / Math.sqrt(3));
                        treatment.finalFlaskUncertaintyRelPerc = u_rel_final_flask * 100;
                        u_rel_sq_final_volume = (u_rel_final_flask * u_rel_final_flask);
                    } else { // 'pipetta'
                        if (!treatment.finalVolumeAliquots || treatment.finalVolumeAliquots.length === 0) throw new Error("Estrazione (Pipetta): Aggiungere almeno un'aliquota.");

                        // Pulisce le incertezze precedenti per evitare di mostrare dati vecchi
                        treatment.finalVolumeAliquots.forEach(a => a.pipetteUncertaintyRelPerc = null);

                        let sum_u_abs_sq_aliquots = 0;
                        treatment.finalVolumeAliquots.forEach(aliquot => {
                            const aliquotVolume = parseFloat(String(aliquot.volume).replace(',', '.'));
                            if (!aliquot.pipette || isNaN(aliquotVolume) || aliquotVolume <= 0) {
                                throw new Error("Estrazione (Pipetta): Tutte le aliquote devono avere una pipetta selezionata e un volume valido.");
                            }
                            finalVolume += aliquotVolume;
                            const contrib = _get_pipette_uncertainty_contribution(aliquot.pipette, aliquotVolume, appState.libraries);
                            aliquot.pipetteUncertaintyRelPerc = contrib.u_rel_perc; // Salva l'incertezza per la UI
                            sum_u_abs_sq_aliquots += (contrib.u_abs * contrib.u_abs);
                        });

                        if (finalVolume > 0) {
                            const u_abs_total_aliquots = Math.sqrt(sum_u_abs_sq_aliquots);
                            u_rel_sq_final_volume = (u_abs_total_aliquots / finalVolume * u_abs_total_aliquots / finalVolume);
                            treatment.pipetteUncertaintyRelPerc = Math.sqrt(u_rel_sq_final_volume) * 100;
                        }
                    }

                    if (finalVolume > 0) {
                        sum_u_rel_sq += u_rel_sq_final_volume;
                        currentConcentration = currentConcentration * (initialFlask.volume / finalVolume);
                    }

                } else if (treatment.type === 'concentrazione') {
                    if (!treatment.initialVolumeFlask || !treatment.finalVolumeFlask) throw new Error(`Concentrazione: Selezionare i matracci.`);
                    const initialFlask = appState.libraries.glassware[treatment.initialVolumeFlask];
                    const finalFlask = appState.libraries.glassware[treatment.finalVolumeFlask];
                    const u_rel_initial_flask = (initialFlask.uncertainty / initialFlask.volume / Math.sqrt(3));
                    const u_rel_final_flask = (finalFlask.uncertainty / finalFlask.volume / Math.sqrt(3));
                    treatment.initialFlaskUncertaintyRelPerc = u_rel_initial_flask * 100;
                    treatment.finalFlaskUncertaintyRelPerc = u_rel_final_flask * 100;
                    sum_u_rel_sq += (u_rel_initial_flask * u_rel_initial_flask) + (u_rel_final_flask * u_rel_final_flask);
                    currentConcentration = currentConcentration * (initialFlask.volume / finalFlask.volume);
                }

                // --- Generazione del riepilogo per il passaggio ---
                let summaryLine = `<b>Passaggio ${index + 1} (${treatment.type}):</b> `;
                if (treatment.type === 'diluizione') {
                    const withdrawalsText = treatment.withdrawals.map(w => `${parseFloat(String(w.volume).replace(',','.'))} mL (pipetta: ${w.pipette})`).join(' e ');
                    let finalVolumeText;
                    if (treatment.dilutionType === 'bringToVolume') {
                        finalVolumeText = `a ${appState.libraries.glassware[treatment.dilutionFlask].volume} mL`;
                    } else { // 'addSolvent'
                        const totalWithdrawalVolume = treatment.withdrawals.reduce((sum, w) => sum + parseFloat(String(w.volume).replace(',', '.')), 0);
                        const addedSolventVolume = parseFloat(String(treatment.addedSolventVolume).replace(',', '.'));
                        const finalVolume = totalWithdrawalVolume + addedSolventVolume;
                        finalVolumeText = `aggiungendo ${addedSolventVolume} mL di solvente per un volume finale di ${finalVolume.toFixed(2)} mL`;
                    }
                    summaryLine += `Prelievo di ${withdrawalsText} da soluzione a ${concentrationBeforeStep.toPrecision(4)} ${unit}. Diluizione ${finalVolumeText} per una concentrazione finale di ${currentConcentration.toPrecision(4)} ${unit}.`;
                } else if (treatment.type === 'estrazione' || treatment.type === 'concentrazione') {
                    const initialFlask = appState.libraries.glassware[treatment.initialVolumeFlask];
                    let finalVolumeText;
                    // In 'estrazione', il volume finale può venire da un matraccio o da pipette
                    if (treatment.type === 'estrazione' && treatment.extractionMethod === 'pipetta') {
                        const totalAliquotVolume = treatment.finalVolumeAliquots.reduce((sum, a) => sum + parseFloat(String(a.volume).replace(',', '.')), 0);
                        finalVolumeText = `${totalAliquotVolume} mL (da pipette)`;
                    } else {
                        // Per 'concentrazione' e 'estrazione' con matraccio, si usa il volume del matraccio finale
                        const finalFlask = appState.libraries.glassware[treatment.finalVolumeFlask];
                        finalVolumeText = `${finalFlask.volume} mL`;
                    }
                    summaryLine += `La soluzione è stata processata da un volume di ${initialFlask.volume} mL a ${finalVolumeText}, portando la concentrazione da ${concentrationBeforeStep.toPrecision(4)} a ${currentConcentration.toPrecision(4)} ${unit}.`;
                }
                summaryLines.push(summaryLine);

                // Salva i risultati del trattamento corrente
                treatment.results = {
                    finalConcentration: currentConcentration,
                    finalUncertaintyRelPerc: Math.sqrt(sum_u_rel_sq) * 100,
                };
            }

            // Dopo il ciclo, se non ci sono stati errori, salva i risultati finali
            const lastTreatment = treatmentSample.treatments[treatmentSample.treatments.length - 1];
            if (lastTreatment && lastTreatment.results && initialConcentrationForSummary !== null) {
                const final_u_rel = Math.sqrt(sum_u_rel_sq);
                treatmentSample.results = {
                    initialConcentration: initialConcentrationForSummary,
                    finalConcentration: currentConcentration,
                    u_comp: final_u_rel * currentConcentration,
                    u_comp_rel_perc: final_u_rel * 100,
                    summary: summaryLines.join('<br>')
                };
            }

        } catch (e) {
            console.warn(`Calculation error in treatment chain ${treatmentSampleId}: ${e.message}`);
            // L'errore interrompe il ciclo, i trattamenti successivi non avranno risultati.
            treatmentSample.results = null; // Assicura che i risultati vengano cancellati in caso di errore
        } finally {
            // --- REFRESH LOGIC ---
            // After a treatment chain changes, refresh downstream dependencies.
            if (appState.calibration.results) {
                actionCalculateRegression();
            }
            if (appState.rfCalibration.results) {
                actionCalculateResponseFactor();
            }

            render(); // Update UI at the very end
        }
    }

    // Event Listeners per la sezione Trattamenti
    document.getElementById('btn-add-treatment-sample').addEventListener('click', actionAddTreatmentSample);

    const treatmentsContainer = document.getElementById('treatments-container');
    if(treatmentsContainer) {
        treatmentsContainer.addEventListener('click', e => {
            const removeSampleBtn = e.target.closest('.btn-remove-treatment-sample');
            const addTreatmentBtn = e.target.closest('.btn-add-treatment');
            const removeTreatmentBtn = e.target.closest('.btn-remove-treatment');
            const moveTreatmentBtn = e.target.closest('.btn-move-treatment');
            const addWithdrawalBtn = e.target.closest('.btn-add-treatment-withdrawal');
            const removeWithdrawalBtn = e.target.closest('.btn-remove-treatment-withdrawal');
            const dilutionTypeBtn = e.target.closest('.dilution-type-btn');
            // NUOVI BOTTONI PER ESTRAZIONE
            const addAliquotBtn = e.target.closest('.btn-add-aliquot');
            const removeAliquotBtn = e.target.closest('.btn-remove-aliquot');
            const radioBtn = e.target.closest('.extraction-method-radio');

            if (removeSampleBtn) {
                actionRemoveTreatmentSample(removeSampleBtn.dataset.treatmentSampleId);
            } else if (addTreatmentBtn) {
                actionAddTreatment(addTreatmentBtn.dataset.treatmentSampleId, addTreatmentBtn.dataset.treatmentType);
            } else if (removeTreatmentBtn) {
                actionRemoveTreatment(removeTreatmentBtn.dataset.treatmentSampleId, removeTreatmentBtn.dataset.treatmentId);
            } else if (moveTreatmentBtn) {
                actionMoveTreatment(moveTreatmentBtn.dataset.treatmentSampleId, moveTreatmentBtn.dataset.treatmentId, moveTreatmentBtn.dataset.direction);
            } else if (addWithdrawalBtn) {
                actionAddTreatmentWithdrawal(addWithdrawalBtn.dataset.treatmentSampleId, addWithdrawalBtn.dataset.treatmentId);
            } else if (removeWithdrawalBtn) {
                actionRemoveTreatmentWithdrawal(removeWithdrawalBtn.dataset.treatmentSampleId, removeWithdrawalBtn.dataset.treatmentId, removeWithdrawalBtn.dataset.withdrawalId);
            } else if (dilutionTypeBtn) {
                 const { treatmentSampleId, treatmentId, field, value } = dilutionTypeBtn.dataset;
                 actionUpdateTreatmentState({ treatmentSampleId, treatmentId, field, value });
            } else if (addAliquotBtn) {
                actionAddAliquot(addAliquotBtn.dataset.treatmentSampleId, addAliquotBtn.dataset.treatmentId);
            } else if (removeAliquotBtn) {
                actionRemoveAliquot(removeAliquotBtn.dataset.treatmentSampleId, removeAliquotBtn.dataset.treatmentId, removeAliquotBtn.dataset.aliquotId);
            } else if (radioBtn) {
                actionUpdateTreatmentState({
                    treatmentSampleId: radioBtn.dataset.treatmentSampleId,
                    treatmentId: radioBtn.dataset.treatmentId,
                    field: 'extractionMethod',
                    value: radioBtn.value
                });
            }
        });

        treatmentsContainer.addEventListener('change', e => {
            const selectSample = e.target.closest('.select-treatment-sample');
            const treatmentInput = e.target.closest('.treatment-input');

            // --- STATE UPDATE ---
            if (selectSample) {
                actionSelectTreatmentSample(selectSample.dataset.treatmentSampleId, e.target.value);
            } else if (treatmentInput) {
                const { treatmentSampleId, treatmentId, withdrawalId, aliquotId, field } = treatmentInput.dataset;
                let value;

                if (treatmentInput.type === 'radio') {
                    value = treatmentInput.value;
                }
                else if (treatmentInput.inputMode === 'decimal') {
                    value = e.target.value.replace(',', '.');
                } else {
                    value = e.target.value;
                }
                actionUpdateTreatmentState({ treatmentSampleId, treatmentId, withdrawalId, aliquotId, field, value });
            }
        });

        treatmentsContainer.addEventListener('input', e => {
            const treatmentInput = e.target.closest('.treatment-input');
            if (!treatmentInput || (treatmentInput.type !== 'text' && treatmentInput.inputMode !== 'decimal')) return;

            // --- FOCUS SAVING per input testuali ---
            const focusedElement = document.activeElement;
            let focusedSelector = null;
            let selectionStart = null;
            if (focusedElement && (focusedElement.closest('.treatment-input') || focusedElement.closest('.select-treatment-sample'))) {
                const ds = focusedElement.dataset;
                // Build a unique selector from data attributes
                focusedSelector = `[data-field="${ds.field}"]`;
                if (ds.aliquotId) focusedSelector += `[data-aliquot-id="${ds.aliquotId}"]`;
                if (ds.withdrawalId) focusedSelector += `[data-withdrawal-id="${ds.withdrawalId}"]`;
                if (ds.treatmentId) focusedSelector += `[data-treatment-id="${ds.treatmentId}"]`;
                if (ds.treatmentSampleId) focusedSelector += `[data-treatment-sample-id="${ds.treatmentSampleId}"]`;

                if (focusedElement.selectionStart !== undefined) {
                    selectionStart = focusedElement.selectionStart;
                }
            }

            // --- STATE UPDATE ---
            if (selectSample) {
                actionSelectTreatmentSample(selectSample.dataset.treatmentSampleId, e.target.value);
            } else if (treatmentInput) {
                const { treatmentSampleId, treatmentId, withdrawalId, aliquotId, field } = treatmentInput.dataset;
                let value;

                if (treatmentInput.inputMode === 'decimal') {
                    // For decimal inputs, we store the raw string (with comma normalized to period)
                    // to allow for inputs like "5,0". Parsing happens only during calculation.
                    value = e.target.value.replace(',', '.');
                } else {
                    value = e.target.value;
                }
                actionUpdateTreatmentState({ treatmentSampleId, treatmentId, withdrawalId, aliquotId, field, value });
            }

            // --- FOCUS RESTORING ---
            if (focusedSelector) {
                const elementToFocus = document.querySelector(focusedSelector);
                if (elementToFocus) {
                    elementToFocus.focus();
                    if (selectionStart !== null && elementToFocus.selectionStart !== undefined) {
                        elementToFocus.selectionStart = elementToFocus.selectionEnd = selectionStart;
                    }
                }
            }
        });
    }


    // --- Event Listeners per la scelta del metodo di taratura ---
    const btnSelectRegression = document.getElementById('btn-select-regression');
    const btnSelectResponseFactor = document.getElementById('btn-select-response-factor');
    const regressionCalculator = document.getElementById('regression-calculator');
    const responseFactorCalculator = document.getElementById('responseFactor-calculator');
    const calibrationChoice = document.getElementById('calibration-choice');

    if (btnSelectRegression) {
        btnSelectRegression.addEventListener('click', async () => {
            if (appState.rfCalibration.results) {
                const confirmed = await choiceModal.show({
                    title: 'Cambio Metodo di Taratura',
                    bodyContent: 'Hai già dei dati calcolati con il metodo "Fattore di Risposta". Cambiando metodo, questi dati verranno resettati. Vuoi continuare?',
                    buttons: [
                        { text: 'Annulla', value: false, class: secondaryBtnClass },
                        { text: 'Conferma e Resetta', value: true, class: primaryBtnClass.replace('bg-blue-600', 'bg-red-600').replace('hover:bg-blue-700', 'hover:bg-red-700') }
                    ]
                });
                if (!confirmed) return;
                actionResetRfData();
            }
            calibrationChoice.classList.add('hidden');
            regressionCalculator.classList.remove('hidden');
            responseFactorCalculator.classList.add('hidden');
        });
    }

    if(btnSelectResponseFactor) {
        btnSelectResponseFactor.addEventListener('click', async () => {
            if (appState.calibration.results) {
                const confirmed = await choiceModal.show({
                    title: 'Cambio Metodo di Taratura',
                    bodyContent: 'Hai già dei dati calcolati con il metodo "Retta dei Minimi Quadrati". Cambiando metodo, questi dati verranno resettati. Vuoi continuare?',
                    buttons: [
                        { text: 'Annulla', value: false, class: secondaryBtnClass },
                        { text: 'Conferma e Resetta', value: true, class: primaryBtnClass.replace('bg-blue-600', 'bg-red-600').replace('hover:bg-blue-700', 'hover:bg-red-700') }
                    ]
                });
                if (!confirmed) return;
                actionResetRegressionData();
            }
            calibrationChoice.classList.add('hidden');
            responseFactorCalculator.classList.remove('hidden');
            regressionCalculator.classList.add('hidden');
        });
    }

    const setupBackButton = (buttonId, calculatorToShow, otherCalculatorToHide) => {
        const btn = document.getElementById(buttonId);
        if (btn) {
            btn.addEventListener('click', () => {
                calibrationChoice.classList.remove('hidden');
                calculatorToShow.classList.add('hidden');
                otherCalculatorToHide.classList.add('hidden');
            });
        }
    };

    setupBackButton('btn-back-to-calibration-choice-1', regressionCalculator, responseFactorCalculator);
    setupBackButton('btn-back-to-calibration-choice-2', responseFactorCalculator, regressionCalculator);

    // --- Accordion Logic ---
    document.querySelectorAll('.accordion-btn').forEach(button => {
        button.addEventListener('click', () => {
            const content = button.nextElementSibling;
            const icon = button.querySelector('svg');

            // Toggle icon rotation
            if (icon) {
                icon.classList.toggle('rotate-180');
            }

            // Toggle the 'open' class to control visibility and scrolling from CSS
            content.classList.toggle('open');
        });
    });

    // --- Event Listeners per la Scheda di Validazione ---
    const validationSelect = document.getElementById('validation-test-select');
    if (validationSelect) {
        validationSelect.addEventListener('change', e => {
            appState.validation.selectedTestId = e.target.value;
            appState.validation.results = null; // Resetta i risultati quando si cambia test
            render();
        });
    }

    const runValidationBtn = document.getElementById('run-validation-btn');
    if (runValidationBtn) {
        runValidationBtn.addEventListener('click', actionRunValidationTest);
    }

    const runAllValidationBtn = document.getElementById('run-all-validation-btn');
    if (runAllValidationBtn) {
        runAllValidationBtn.addEventListener('click', actionRunAllValidationTests);
    }

    const exportValidationPdfBtn = document.getElementById('btn-export-validation-pdf');
    if (exportValidationPdfBtn) {
        exportValidationPdfBtn.addEventListener('click', () => actionExportValidationReport('pdf'));
    }

    const exportValidationDocxBtn = document.getElementById('btn-export-validation-docx');
    if (exportValidationDocxBtn) {
        exportValidationDocxBtn.addEventListener('click', () => actionExportValidationReport('docx'));
    }

    const validationSuiteContainer = document.getElementById('validation-suite-results-container');
    if (validationSuiteContainer) {
        validationSuiteContainer.addEventListener('click', e => {
            const detailBtn = e.target.closest('.btn-view-validation-detail');
            if (!detailBtn) return;
            const testId = detailBtn.dataset.validationDetailId;
            if (!testId) return;
            const suiteResult = appState.validation.suiteResults?.results?.find(r => r.testId === testId);
            appState.validation.selectedTestId = testId;
            if (suiteResult) {
                appState.validation.results = suiteResult;
            } else {
                const testCase = VALIDATION_TEST_CASES.find(t => t.id === testId);
                appState.validation.results = testCase ? runValidationTestCase(testCase) : null;
            }
            render();
            const resultsEl = document.getElementById('validation-results-container');
            if (resultsEl) {
                resultsEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        });
    }


    const pendingDraft = getAutosaveDraft();
    actionAddSample();
    isDirty = false; // L'avvio con un progetto vuoto non è una modifica da salvare
    render(); // Initial render to draw everything, which includes renderFileStatus
    isAppInitializing = false;
    if (pendingDraft) {
        promptRestoreAutosaveDraft(pendingDraft);
    }
}

document.addEventListener('DOMContentLoaded', main);
