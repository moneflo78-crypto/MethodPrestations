// =================================================================================
// STATO APPLICAZIONE, LIBRERIE PREDEFINITE, UTILITÀ, MODALI, BOZZA AUTOMATICA E TOAST
// Estratto da script.js nel riordino modulare (Opzione E - Passo E3)
// =================================================================================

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
    "metodo_anioni": { "name": "Anioni (Cromatografia Ionica)", "u_rif_perc": 2.0, "u_icv_perc": 5.0, "cv_perc": 5.0 },
    "metodo_CrVI": { "name": "Cromo VI (Sonda Spettrofotometrica)", "u_rif_perc": 2.0, "u_icv_perc": 5.0, "cv_perc": 5.0 },
    "metodo_metalli": { "name": "Metalli (ICP-MS)", "u_rif_perc": 3.0, "u_icv_perc": 10.0, "cv_perc": 10.0 },
    "metodo_IPA": { "name": "Idrocarburi Policiclici Aromatici (GC-MS)", "u_rif_perc": 15.0, "u_icv_perc": 20.0, "cv_perc": 15.0 },
    "metodo_VPH": { "name": "Idrocarburi Volatili del Petrolio (GC-FID)", "u_rif_perc": 10.0, "u_icv_perc": 20.0, "cv_perc": 15.0 },
    "metodo_HOI": { "name": "Indice di Idrocarburi (GC-FID)", "u_rif_perc": 5.0, "u_icv_perc": 15.0, "cv_perc": 10.0 },
    "metodo_NH4": { "name": "Ammonio (Sonda Spettrofotometrica)", "u_rif_perc": 2.0, "u_icv_perc": 5.0, "cv_perc": 5.0 },
    "metodo_VOC": { "name": "Composti Organici Volatili (GC-MS)", "u_rif_perc": 6.0, "u_icv_perc": 20.0, "cv_perc": 15.0 },
    "metodo_COD": { "name": "Richiesta Chimica di Ossigeno (COD)", "u_rif_perc": 2.0, "u_icv_perc": 5.0, "cv_perc": 5.0 },
    "metodo_PO4": { "name": "Fosforo totale / Fosfati (Sonda Spettrofotometrica)", "u_rif_perc": 2.0, "u_icv_perc": 5.0, "cv_perc": 5.0 },
    "metodo_NO3": { "name": "Nitrati (Sonda Spettrofotometrica)", "u_rif_perc": 2.0, "u_icv_perc": 5.0, "cv_perc": 5.0 }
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

const DEFAULT_CALIBRATION_ATLAS = {
    schemaVersion: 1,
    expiryWarningDays: 30,
    assets: []
};

const formModal = {
    backdrop: document.getElementById('form-modal-backdrop'),
    content: document.getElementById('form-modal-content'),
    title: document.getElementById('form-modal-title'),
    body: document.getElementById('form-modal-body'),
    footer: document.getElementById('form-modal-footer'),
    show({ title, bodyHTML, buttons, wide = false, onOpen = null, onConfirmValidate = null }) {
        return new Promise(resolve => {
            this.title.textContent = title;
            this.body.innerHTML = bodyHTML;
            this.footer.innerHTML = '';

            if (this.content) {
                this.content.classList.toggle('modal-content-wide', Boolean(wide));
            }
            this.body.classList.toggle('atlas-modal-body', Boolean(wide));

            const clickHandler = async (isConfirm) => {
                if (isConfirm && typeof onConfirmValidate === 'function') {
                    const valid = onConfirmValidate(this.body);
                    if (!valid) return;
                }
                await this.hide();
                resolve(isConfirm); // Only resolve with a boolean
            };

            buttons.forEach(btn => {
                const buttonEl = document.createElement('button');
                buttonEl.type = 'button';
                buttonEl.textContent = btn.text;
                buttonEl.className = btn.class;
                buttonEl.dataset.confirm = btn.isConfirm ? 'true' : 'false';
                buttonEl.onclick = () => clickHandler(btn.isConfirm);
                this.footer.appendChild(buttonEl);
            });

            this.backdrop.classList.remove('hidden');
            setTimeout(() => this.backdrop.classList.remove('opacity-0'), 10);

            if (typeof onOpen === 'function') {
                onOpen(this.body);
            }
        });
    },
    hide() {
        return new Promise(resolve => {
            this.backdrop.classList.add('opacity-0');
            setTimeout(() => {
                this.backdrop.classList.add('hidden');
                if (this.content) {
                    this.content.classList.remove('modal-content-wide');
                }
                this.body.classList.remove('atlas-modal-body');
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
            activeLibrarySubTab: 'vetreria', // 'vetreria', 'pipette', 'bilance', 'metodi', 'atlante', 'criteri'
            activeReportSubTab: 'report-progetto',
            currentFileName: null,
            showGuaranteedUncertainty: false,
            atlasCategoryFilter: 'all',
            atlasStatusFilter: 'all',
            atlasSearch: '',
            atlasExpandedAssetId: null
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
                lot: '',
                atlasCrmAssetId: '',
                atlasCrmCertId: '',
                atlasCrmComponentIndex: 0,
                atlasCrmComponentName: '',
                atlasCrmShowAll: false
            }
        },
        calibrationSolutionUncertainty: {
            // Data for calibration solution uncertainty calculations, keyed by a unique ID for each calibration point.
        },
        libraries: {
            archiveFormat: 'unccalib-master-archive',
            schemaVersion: 2,
            revision: null, // Timestamp dell'ultima modifica
            revisionNumber: 0,
            modifiedBy: '',
            presetMethodsVersion: 2,
            glassware: deepCopy(DEFAULT_GLASSWARE_LIBRARY),
            pipettes: deepCopy(DEFAULT_PIPETTE_LIBRARY),
            balances: deepCopy(DEFAULT_BALANCES_LIBRARY),
            methods: deepCopy(DEFAULT_METHODS_LIBRARY),
            calibrationAtlas: deepCopy(DEFAULT_CALIBRATION_ATLAS),
            iqcCharts: []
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
                },
                idoneita: {
                    criteri_budget: false,
                    congruenza_snpa: false,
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
