// =================================================================================
// CRITERI GENERALI DEL METODO E CORRELAZIONE CON IL BUDGET DELL'INCERTEZZA
// Gerarchia normativa PMC (D.Lgs. 152/06, 30/09, 219/10, 18/2023, SNPA 34/2021),
// valutazione idoneità campioni (LOQ, range, CV%, recupero, congruenza SNPA All. 3)
// e derivazione soglie massime per tarature, CRM, vetreria, pipette, bilance e ICV.
// =================================================================================

const METHOD_CRITERIA_TIERS = {
    tier_1_specific: {
        label: 'Livello 1 · Norma specifica applicabile',
        shortLabel: 'L1 · Norma specifica',
        description: 'Requisiti espliciti dalla norma di settore (D.Lgs. 152/2006, D.Lgs. 30/2009, D.Lgs. 219/2010 / Dir. 2009/90/CE).'
    },
    tier_2_extension: {
        label: 'Livello 2 · Estensione analoga (SNPA 34/2021 / D.Lgs. 18/2023)',
        shortLabel: 'L2 · Estensione SNPA / analoga',
        description: 'Criteri da Linee Guida SNPA 34/2021 (All. 1 Tab. 6/7) o estensione ragionata da norme analoghe (es. D.Lgs. 18/2023).'
    },
    tier_3_method: {
        label: 'Livello 3 · Metodo ufficiale (APAT/IRSA, UNI EN ISO, EPA, ISPRA)',
        shortLabel: 'L3 · Metodo ufficiale',
        description: 'Prestazioni dichiarate nel testo ufficiale del metodo (ripetibilità, riproducibilità, recupero, campo di prova).'
    },
    tier_4_state_of_art: {
        label: 'Livello 4 · Stato dell\'arte (PT / QC interno)',
        shortLabel: 'L4 · Stato dell\'arte / QC',
        description: 'Criteri derivati da circuiti interlaboratorio (PT), carte di controllo e prestazioni storiche di laboratorio.'
    }
};

const METHOD_PMC_SCOPES = {
    entrambe: 'Acque sotterranee e di scarico (PMC)',
    acque_sotterranee: 'Acque sotterranee (D.Lgs. 152/06 P.IV + D.Lgs. 30/09)',
    acque_scarico: 'Acque di scarico (D.Lgs. 152/06 P.III All. 5)',
    altro: 'Altra matrice / Uso generico'
};

const DEFAULT_METHOD_PERFORMANCE_MAP = {
    metodo_pH: {
        standardRef: 'APAT CNR IRSA 2060 Man 29 2003 / UNI EN ISO 10523',
        pmcScope: 'acque_scarico',
        sourceTier: 'tier_2_extension',
        refLegalLimit: null,
        limitUnit: 'pH',
        rangeMin: 2.0,
        rangeMax: 12.0,
        loqMax: null,
        lodMax: null,
        recoveryMin: null,
        recoveryMax: null,
        cvMax: 2.0,
        uTargetSnpaPerc: null,
        uTargetAbsPh: 0.10,
        snpaNote: 'D.Lgs. 18/2023 All. III P. B (estensione): U max (k=2) = ±0,2 unità pH (u = 0,10 pH). D.Lgs. 152/06 Tab. 3 scarichi: intervallo 5,5–9,5.'
    },
    metodo_anioni: {
        standardRef: 'APAT CNR IRSA 4020 Man 29 2003 / UNI EN ISO 10304-1',
        pmcScope: 'entrambe',
        sourceTier: 'tier_2_extension',
        refLegalLimit: 250,
        limitUnit: 'mg/L',
        rangeMin: null,
        rangeMax: null,
        loqMax: 75,
        lodMax: null,
        recoveryMin: 80,
        recoveryMax: 120,
        cvMax: 10.0,
        uTargetSnpaPerc: 10.0,
        uTargetAbsPh: null,
        snpaNote: 'SNPA 34/2021 Tab. 6 (Acque Sotterranee): u_SNPA = 10% (CI) per F⁻, Cl⁻, SO₄²⁻; 15% (CI) per NO₂⁻. Adattare VL ref (es. SO₄²⁻ 250 mg/L) e LOQ max al singolo anione.'
    },
    metodo_CrVI: {
        standardRef: 'APAT CNR IRSA 3150 B1 / C Man 29 2003',
        pmcScope: 'entrambe',
        sourceTier: 'tier_2_extension',
        refLegalLimit: 5.0,
        limitUnit: 'µg/L',
        rangeMin: null,
        rangeMax: null,
        loqMax: 1.5,
        lodMax: null,
        recoveryMin: 80,
        recoveryMax: 120,
        cvMax: 10.0,
        uTargetSnpaPerc: 15.0,
        uTargetAbsPh: null,
        snpaNote: 'SNPA 34/2021 Tab. 6 (Acque Sotterranee): Cromo VI u_SNPA = 15% (CI) → U_target (k=2) = 30%. VL ref Tab. 2: 5 µg/L (LOQ ≤ 1,5 µg/L).'
    },
    metodo_metalli: {
        standardRef: 'US EPA 6020B / UNI EN ISO 17294-2',
        pmcScope: 'entrambe',
        sourceTier: 'tier_2_extension',
        refLegalLimit: 10.0,
        limitUnit: 'µg/L',
        rangeMin: null,
        rangeMax: null,
        loqMax: 3.0,
        lodMax: null,
        recoveryMin: 80,
        recoveryMax: 120,
        cvMax: 10.0,
        uTargetSnpaPerc: 15.0,
        uTargetAbsPh: null,
        snpaNote: 'SNPA 34/2021 Tab. 6 (Acque Sotterranee): u_SNPA = 15% per Al, Sb, Ag, As, Be, Cd, Cr, Fe, Ni, Pb, Mn, Tl, Zn, V, B (Se 20%, Hg 25%). Adattare VL/LOQ al singolo metallo. Nota: CV max 10% e ICV 10% derivati da prove storiche/EPA 6020B, da confermare a ogni sessione sui dati sperimentali rispetto al budget.'
    },
    metodo_IPA: {
        standardRef: 'US EPA 8270E / UNI EN ISO 28540',
        pmcScope: 'entrambe',
        sourceTier: 'tier_2_extension',
        refLegalLimit: 0.1,
        limitUnit: 'µg/L',
        rangeMin: null,
        rangeMax: null,
        loqMax: 0.03,
        lodMax: null,
        recoveryMin: 70,
        recoveryMax: 130,
        cvMax: 15.0,
        uTargetSnpaPerc: 25.0,
        uTargetAbsPh: null,
        snpaNote: 'SNPA 34/2021 Tab. 6 (Acque Sotterranee): IPA singoli e sommatoria u_SNPA = 25% (LAB-SNPA) → U_target (k=2) = 50%. Sommatoria IPA Tab. 2 = 0,1 µg/L. [DA VERIFICARE]: controllare U rif. (%) reale sui certificati CRM IPA del laboratorio (il 15% attuale supera la soglia trascurabile 1/5 = 10% k=2, pur restando entro 1/3 = 16,67%).'
    },
    metodo_VPH: {
        standardRef: 'US EPA 8260D / Metodo interno GC-FID',
        pmcScope: 'entrambe',
        sourceTier: 'tier_2_extension',
        refLegalLimit: null,
        limitUnit: 'µg/L',
        rangeMin: null,
        rangeMax: null,
        loqMax: null,
        lodMax: null,
        recoveryMin: 70,
        recoveryMax: 130,
        cvMax: 15.0,
        uTargetSnpaPerc: 25.0,
        uTargetAbsPh: null,
        snpaNote: 'SNPA 34/2021: u_SNPA = 25% (U k=2 = 50%) per analogia con BTEX e idrocarburi in matrice acquosa (Tab. 6/7). Impostare VL e LOQ secondo autorizzazione/Tab. 2.'
    },
    metodo_HOI: {
        standardRef: 'UNI EN ISO 9377-2',
        pmcScope: 'entrambe',
        sourceTier: 'tier_2_extension',
        refLegalLimit: 5.0,
        limitUnit: 'mg/L',
        rangeMin: 0.1,
        rangeMax: null,
        loqMax: 1.5,
        lodMax: null,
        recoveryMin: 70,
        recoveryMax: 130,
        cvMax: 15.0,
        uTargetSnpaPerc: 25.0,
        uTargetAbsPh: null,
        snpaNote: 'SNPA 34/2021 Tab. 7 (Acque di Scarico): Idrocarburi totali (come n-esano) u_SNPA = 25% (LAB-SNPA) → U_target (k=2) = 50%. Tab. 3 scarichi VL = 5 mg/L.'
    },
    metodo_NH4: {
        standardRef: 'APAT CNR IRSA 4030 A1/A2 / ISO 7150-1',
        pmcScope: 'entrambe',
        sourceTier: 'tier_2_extension',
        refLegalLimit: 0.5,
        limitUnit: 'mg/L',
        rangeMin: null,
        rangeMax: null,
        loqMax: 0.15,
        lodMax: null,
        recoveryMin: 80,
        recoveryMax: 120,
        cvMax: 10.0,
        uTargetSnpaPerc: 25.0,
        uTargetAbsPh: null,
        snpaNote: 'SNPA 34/2021 Tab. 6 (Acque Sotterranee): Ione ammonio u_SNPA = 25% (LAB-SNPA) → U_target (k=2) = 50%. VL D.Lgs. 30/09 = 0,5 mg/L (Tab. 3 scarichi 15 mg/L come NH₄).'
    },
    metodo_VOC: {
        standardRef: 'US EPA 5030C + US EPA 8260D',
        pmcScope: 'entrambe',
        sourceTier: 'tier_2_extension',
        refLegalLimit: 1.0,
        limitUnit: 'µg/L',
        rangeMin: null,
        rangeMax: null,
        loqMax: 0.3,
        lodMax: null,
        recoveryMin: 70,
        recoveryMax: 130,
        cvMax: 15.0,
        uTargetSnpaPerc: 25.0,
        uTargetAbsPh: null,
        snpaNote: 'SNPA 34/2021 Tab. 6 (Acque Sotterranee): BTEX e composti organoalogenati u_SNPA = 25% → U_target (k=2) = 50%. VL ref Benzene Tab. 2 = 1 µg/L.'
    },
    metodo_COD: {
        standardRef: 'ISPRA MLG 117/2014 — Metodo 5135 (Hach LCK1814 / LCK314)',
        pmcScope: 'acque_scarico',
        sourceTier: 'tier_2_extension',
        refLegalLimit: 160,
        limitUnit: 'mg/L',
        rangeMin: 7,
        rangeMax: 150,
        loqMax: 48,
        lodMax: null,
        recoveryMin: 80,
        recoveryMax: 120,
        cvMax: 5.0,
        uTargetSnpaPerc: 15.0,
        uTargetAbsPh: null,
        snpaNote: 'SNPA 34/2021 Tab. 7 (Acque di Scarico): COD (come O₂) u_SNPA = 15% (CI) → U_target (k=2) = 30%. VL Tab. 3 = 160 mg/L O₂ (LOQ max ≤ 30% VL = 48 mg/L; 500 mg/L in fognatura). Kit cuvette Hach: LCK1814 (7–70 mg/L, Cl⁻ ≤ 20 g/L) e LCK314 (15–150 mg/L, Cl⁻ ≤ 1,5 g/L); taratura/ICV con idrogeno ftalato di potassio (KHP).'
    },
    metodo_PO4: {
        standardRef: 'APAT CNR IRSA 4110 A1/A2 / UNI EN ISO 6878',
        pmcScope: 'acque_scarico',
        sourceTier: 'tier_2_extension',
        refLegalLimit: 10.0,
        limitUnit: 'mg/L',
        rangeMin: 0.005,
        rangeMax: 0.8,
        loqMax: 3.0,
        lodMax: null,
        recoveryMin: 80,
        recoveryMax: 120,
        cvMax: 5.0,
        uTargetSnpaPerc: 10.0,
        uTargetAbsPh: null,
        snpaNote: 'Nessun valore di riferimento dedicato per Fosforo totale/Fosfati nelle tabelle SNPA consultate: applicato per estensione lo stesso u_SNPA del Solfato in SNPA 34/2021 Tab. 6 (u_SNPA = 10% → U_target (k=2) = 20%). UNI EN ISO 6878: range diretto 0,005–0,8 mg/L P (senza diluizione; estendibile mediante diluizione). D.Lgs. 152/06 P.III: VL Tab. 3 scarichi = 10 mg/L P (LOQ ≤ 3,0 mg/L); Tab. 2 aree sensibili = 2 mg/L o 1 mg/L. Per ortofosfati in IC usare Anioni.'
    },
    metodo_NO3: {
        standardRef: 'APAT CNR IRSA 4040 A1/A2 / ISO 7890-3',
        pmcScope: 'entrambe',
        sourceTier: 'tier_2_extension',
        refLegalLimit: 20,
        limitUnit: 'mg/L',
        rangeMin: null,
        rangeMax: null,
        loqMax: 6.0,
        lodMax: null,
        recoveryMin: 80,
        recoveryMax: 120,
        cvMax: 10.0,
        uTargetSnpaPerc: 15.0,
        uTargetAbsPh: null,
        snpaNote: 'SNPA 34/2021 Tab. 7 (Acque di Scarico): Azoto nitrico (come N) u_SNPA = 15% (CI) → U_target (k=2) = 30%. VL Tab. 3 = 20 mg/L come N (50 mg/L come NO₃⁻ in sotterranee).'
    }
};

function createEmptyMethodPerformance() {
    return {
        standardRef: '',
        pmcScope: 'entrambe',
        sourceTier: 'tier_3_method',
        refLegalLimit: null,
        limitUnit: 'µg/L',
        rangeMin: null,
        rangeMax: null,
        loqMax: null,
        lodMax: null,
        recoveryMin: null,
        recoveryMax: null,
        cvMax: null,
        uTargetSnpaPerc: null,
        uTargetAbsPh: null,
        snpaNote: ''
    };
}

function parseOptionalPerfNumber(val) {
    if (val === null || val === undefined || val === '') return null;
    const num = typeof val === 'number' ? val : parseFloat(String(val).replace(',', '.'));
    return Number.isFinite(num) ? num : null;
}

function normalizeMethodPerformancePayload(rawPerf, methodId = null) {
    const base = getDefaultMethodPerformance(methodId);
    if (!rawPerf || typeof rawPerf !== 'object') return base;
    return {
        standardRef: String(rawPerf.standardRef ?? base.standardRef ?? '').trim(),
        pmcScope: METHOD_PMC_SCOPES[rawPerf.pmcScope] ? rawPerf.pmcScope : base.pmcScope,
        sourceTier: METHOD_CRITERIA_TIERS[rawPerf.sourceTier] ? rawPerf.sourceTier : base.sourceTier,
        refLegalLimit: parseOptionalPerfNumber(rawPerf.refLegalLimit),
        limitUnit: String(rawPerf.limitUnit ?? base.limitUnit ?? 'µg/L').trim() || 'µg/L',
        rangeMin: parseOptionalPerfNumber(rawPerf.rangeMin),
        rangeMax: parseOptionalPerfNumber(rawPerf.rangeMax),
        loqMax: parseOptionalPerfNumber(rawPerf.loqMax),
        lodMax: parseOptionalPerfNumber(rawPerf.lodMax),
        recoveryMin: parseOptionalPerfNumber(rawPerf.recoveryMin),
        recoveryMax: parseOptionalPerfNumber(rawPerf.recoveryMax),
        cvMax: parseOptionalPerfNumber(rawPerf.cvMax),
        uTargetSnpaPerc: parseOptionalPerfNumber(rawPerf.uTargetSnpaPerc),
        uTargetAbsPh: parseOptionalPerfNumber(rawPerf.uTargetAbsPh),
        snpaNote: String(rawPerf.snpaNote ?? base.snpaNote ?? '').trim()
    };
}

function getDefaultMethodPerformance(methodId) {
    const preset = methodId && DEFAULT_METHOD_PERFORMANCE_MAP[methodId]
        ? DEFAULT_METHOD_PERFORMANCE_MAP[methodId]
        : null;
    const empty = createEmptyMethodPerformance();
    return preset ? { ...empty, ...preset } : empty;
}

function getMethodPerformance(methodId, methodObj) {
    const defaults = getDefaultMethodPerformance(methodId);
    if (!methodObj || !methodObj.performance || typeof methodObj.performance !== 'object') {
        return defaults;
    }
    const stored = methodObj.performance;
    return {
        standardRef: stored.standardRef !== undefined ? String(stored.standardRef || '') : defaults.standardRef,
        pmcScope: METHOD_PMC_SCOPES[stored.pmcScope] ? stored.pmcScope : defaults.pmcScope,
        sourceTier: METHOD_CRITERIA_TIERS[stored.sourceTier] ? stored.sourceTier : defaults.sourceTier,
        refLegalLimit: stored.hasOwnProperty('refLegalLimit') ? parseOptionalPerfNumber(stored.refLegalLimit) : defaults.refLegalLimit,
        limitUnit: stored.limitUnit ? String(stored.limitUnit) : defaults.limitUnit,
        rangeMin: stored.hasOwnProperty('rangeMin') ? parseOptionalPerfNumber(stored.rangeMin) : defaults.rangeMin,
        rangeMax: stored.hasOwnProperty('rangeMax') ? parseOptionalPerfNumber(stored.rangeMax) : defaults.rangeMax,
        loqMax: stored.hasOwnProperty('loqMax') ? parseOptionalPerfNumber(stored.loqMax) : defaults.loqMax,
        lodMax: stored.hasOwnProperty('lodMax') ? parseOptionalPerfNumber(stored.lodMax) : defaults.lodMax,
        recoveryMin: stored.hasOwnProperty('recoveryMin') ? parseOptionalPerfNumber(stored.recoveryMin) : defaults.recoveryMin,
        recoveryMax: stored.hasOwnProperty('recoveryMax') ? parseOptionalPerfNumber(stored.recoveryMax) : defaults.recoveryMax,
        cvMax: stored.hasOwnProperty('cvMax') ? parseOptionalPerfNumber(stored.cvMax) : defaults.cvMax,
        uTargetSnpaPerc: stored.hasOwnProperty('uTargetSnpaPerc') ? parseOptionalPerfNumber(stored.uTargetSnpaPerc) : defaults.uTargetSnpaPerc,
        uTargetAbsPh: stored.hasOwnProperty('uTargetAbsPh') ? parseOptionalPerfNumber(stored.uTargetAbsPh) : defaults.uTargetAbsPh,
        snpaNote: stored.snpaNote !== undefined ? String(stored.snpaNote || '') : defaults.snpaNote
    };
}

function convertWaterConcentration(value, fromUnit, toUnit) {
    const val = Number(value);
    if (!Number.isFinite(val)) return { ok: false, value: null };
    const u1 = String(fromUnit || '').trim().toLowerCase();
    const u2 = String(toUnit || '').trim().toLowerCase();
    if (!u1 || !u2 || u1 === u2) return { ok: true, value: val, converted: false };
    const isMg1 = u1 === 'mg/l';
    const isUg1 = u1 === 'µg/l' || u1 === 'ug/l';
    const isMg2 = u2 === 'mg/l';
    const isUg2 = u2 === 'µg/l' || u2 === 'ug/l';
    if (isMg1 && isUg2) return { ok: true, value: val * 1000, converted: true };
    if (isUg1 && isMg2) return { ok: true, value: val / 1000, converted: true };
    return { ok: false, value: null };
}

function computeBudgetThresholdsFromTargetU(uTargetK1Perc) {
    const uTarget = Number(uTargetK1Perc);
    if (!Number.isFinite(uTarget) || uTarget <= 0) return null;
    const UTargetK2 = 2 * uTarget;
    const uNegligibleK1 = uTarget / 5;
    const uUpperK1 = uTarget / 3;
    return {
        uTargetK1: uTarget,
        UTargetK2,
        // Per grandezze espresse come U (k=2): CRM, tarature pipette, tarature bilance
        uNegligibleK1,
        UNegligibleK2: 2 * uNegligibleK1, // = 0.40 * uTarget = 20% di U_target
        uUpperK1,
        UUpperK2: 2 * uUpperK1,           // = 0.667 * uTarget = 33.3% di U_target
        // Per ICV (distribuzione rettangolare: u = semiampiezza / sqrt(3))
        icvNegligibleHalfWidth: uNegligibleK1 * Math.sqrt(3),
        icvUpperHalfWidth: uUpperK1 * Math.sqrt(3),
        // Per CV% ripetibilità (già scarto tipo k=1)
        cvUpperSuggested: uTarget * 0.60
    };
}

function evaluateMethodBudgetCorrelation(methodId, methodObj) {
    if (!methodObj) return null;
    const perf = getMethodPerformance(methodId, methodObj);
    const cvPerc = Number(methodObj.cv_perc);
    const uIcvPerc = Number(methodObj.u_icv_perc);
    const uRifPerc = Number(methodObj.u_rif_perc);

    const uRepK1 = Number.isFinite(cvPerc) && cvPerc >= 0 ? cvPerc : 0;
    const uIcvK1 = Number.isFinite(uIcvPerc) && uIcvPerc >= 0 ? (uIcvPerc / Math.sqrt(3)) : 0;
    const uCrmK1 = Number.isFinite(uRifPerc) && uRifPerc >= 0 ? (uRifPerc / 2) : 0;

    // Base garantita senza preparazione volumetrica/gravimetrica (CV% + ICV) e con CRM
    const uBaseCoreK1 = Math.hypot(uRepK1, uIcvK1);
    const uBaseWithCrmK1 = Math.hypot(uBaseCoreK1, uCrmK1);
    const UBaseWithCrmK2 = 2 * uBaseWithCrmK1;

    const thresholds = computeBudgetThresholdsFromTargetU(perf.uTargetSnpaPerc);
    const loqRatioPerc = (Number.isFinite(perf.refLegalLimit) && perf.refLegalLimit > 0 && Number.isFinite(perf.loqMax))
        ? (perf.loqMax / perf.refLegalLimit) * 100
        : null;

    if (!thresholds) {
        return {
            methodId,
            methodName: methodObj.name || methodId,
            perf,
            uRepK1,
            uIcvK1,
            uCrmK1,
            uBaseCoreK1,
            uBaseWithCrmK1,
            UBaseWithCrmK2,
            hasTargetPerc: false,
            hasTargetAbsPh: Number.isFinite(perf.uTargetAbsPh) && perf.uTargetAbsPh > 0,
            thresholds: null,
            uPrepMarginK1: null,
            UPrepMarginK2: null,
            saturationPerc: null,
            loqRatioPerc,
            status: (Number.isFinite(perf.uTargetAbsPh) && perf.uTargetAbsPh > 0) ? 'ok' : 'warning',
            statusLabel: (Number.isFinite(perf.uTargetAbsPh) && perf.uTargetAbsPh > 0)
                ? `Target assoluto ±${(2 * perf.uTargetAbsPh).toFixed(2)} pH (k=2)`
                : 'u_target SNPA % non ancora impostata',
            findings: [
                Number.isFinite(perf.uTargetAbsPh) && perf.uTargetAbsPh > 0
                    ? `Per il pH il requisito obiettivo è espresso in unità assolute (u_target = ${perf.uTargetAbsPh.toFixed(2)} pH; U k=2 = ±${(2 * perf.uTargetAbsPh).toFixed(2)} pH).`
                    : 'Imposta u_SNPA / u_target (%) per attivare la scomposizione automatica del budget verso CRM, vetreria, pipette e ICV.'
            ]
        };
    }

    const diffSq = (thresholds.uTargetK1 * thresholds.uTargetK1) - (uBaseWithCrmK1 * uBaseWithCrmK1);
    const hasPrepMargin = diffSq > 0;
    const uPrepMarginK1 = hasPrepMargin ? Math.sqrt(diffSq) : 0;
    const UPrepMarginK2 = 2 * uPrepMarginK1;
    const saturationPerc = (uBaseWithCrmK1 / thresholds.uTargetK1) * 100;

    const findings = [];
    let status = 'ok';
    let statusLabel = 'Budget coerente';

    if (uBaseCoreK1 > thresholds.uTargetK1) {
        status = 'critical';
        statusLabel = 'Fuori budget (CV% + ICV > u_target)';
        findings.push(`La sola somma di ripetibilità (CV% = ${uRepK1.toFixed(2)}%) e controllo taratura (u_ICV = ${uIcvK1.toFixed(2)}%) genera u = ${uBaseCoreK1.toFixed(2)}%, già superiore a u_target = ${thresholds.uTargetK1.toFixed(2)}%.`);
    } else if (!hasPrepMargin) {
        status = 'critical';
        statusLabel = 'Fuori budget (CV% + ICV + CRM > u_target)';
        findings.push(`I contributi base (CV% + ICV + CRM: u = ${uBaseWithCrmK1.toFixed(2)}%) superano u_target = ${thresholds.uTargetK1.toFixed(2)}%, azzerando il margine per la preparazione.`);
    } else {
        if (uCrmK1 > thresholds.uUpperK1) {
            status = 'warning';
            statusLabel = 'CRM elevato nel budget';
            findings.push(`Il criterio CRM (U_rif = ${uRifPerc.toFixed(2)}% a k=2 → u = ${uCrmK1.toFixed(2)}%) supera 1/3 di u_target (${thresholds.uUpperK1.toFixed(2)}% a k=1, ossia ${thresholds.UUpperK2.toFixed(2)}% a k=2).`);
        }
        if (saturationPerc > 85) {
            status = 'warning';
            statusLabel = 'Margine preparazione ridotto';
            findings.push(`I criteri base assorbono l'${saturationPerc.toFixed(1)}% della banda u_target, lasciando un margine residuo per vetreria/pipette/bilance di u_prep ≤ ${uPrepMarginK1.toFixed(2)}% (U k=2 ≤ ${UPrepMarginK2.toFixed(2)}%).`);
        }
    }

    if (loqRatioPerc !== null && loqRatioPerc > 30.9) {
        if (status === 'ok') status = 'warning';
        findings.push(`Attenzione sensibilità: LOQ max (${perf.loqMax} ${perf.limitUnit}) è il ${loqRatioPerc.toFixed(1)}% del VL (${perf.refLegalLimit} ${perf.limitUnit}), oltre la soglia SNPA / Dir. 2009/90/CE del 30%.`);
    }

    if (findings.length === 0) {
        findings.push(`Margine residuo disponibile per preparazione (vetreria, pipette, bilance, diluizioni): u_prep ≤ ${uPrepMarginK1.toFixed(2)}% (U k=2 ≤ ${UPrepMarginK2.toFixed(2)}%).`);
    }

    return {
        methodId,
        methodName: methodObj.name || methodId,
        perf,
        uRepK1,
        uIcvK1,
        uCrmK1,
        uBaseCoreK1,
        uBaseWithCrmK1,
        UBaseWithCrmK2,
        hasTargetPerc: true,
        hasTargetAbsPh: false,
        thresholds,
        uPrepMarginK1,
        UPrepMarginK2,
        saturationPerc,
        loqRatioPerc,
        status,
        statusLabel,
        findings
    };
}

function getLinkedAtlasProfilesSummaryForMethod(methodId) {
    if (typeof ensureAtlasCriteriaProfiles !== 'function') return [];
    const profiles = ensureAtlasCriteriaProfiles();
    return profiles.filter(p =>
        ['crm', 'balance', 'pipette', 'glassware'].includes(p?.category) &&
        p?.params?.limitMode === 'methods' &&
        Array.isArray(p?.params?.linkedMethodIds) &&
        p.params.linkedMethodIds.includes(methodId)
    );
}

function evaluateMethodSampleAcceptability({ sample, result, standardUncResult, guaranteedUncResult, methodId, method }) {
    if (!sample || !methodId || !method || !result || !result.statistics || result.error) {
        return null;
    }

    const perf = getMethodPerformance(methodId, method);
    const stats = result.statistics;
    const checks = [];
    const sampleUnit = sample.unit || perf.limitUnit || 'µg/L';

    // 1. Congruenza Incertezza (SNPA 34/2021 Allegato 3 / Criterio obiettivo)
    if (Number.isFinite(perf.uTargetSnpaPerc) && perf.uTargetSnpaPerc > 0) {
        if (standardUncResult && !standardUncResult.error && Number.isFinite(standardUncResult.U_rel_perc)) {
            const kUsed = Number(standardUncResult.k) > 0 ? Number(standardUncResult.k) : 2;
            const uLabK1 = standardUncResult.U_rel_perc / kUsed;
            const UTargetK2 = 2 * perf.uTargetSnpaPerc;
            const congruent = uLabK1 <= perf.uTargetSnpaPerc + 1e-9;
            checks.push({
                key: 'snpa_uncertainty',
                label: 'Congruenza incertezza (SNPA 34/2021 All. 3)',
                actualText: `u_lab = ${uLabK1.toFixed(2)}% (U = ${standardUncResult.U_rel_perc.toFixed(2)}% a k=${kUsed.toFixed(2)})`,
                criterionText: `u_SNPA ≤ ${perf.uTargetSnpaPerc.toFixed(2)}% (U_target k=2 ≤ ${UTargetK2.toFixed(2)}%)`,
                status: congruent ? 'ok' : 'fail',
                note: congruent
                    ? 'Incertezza del laboratorio inferiore o uguale al riferimento SNPA/normativo.'
                    : 'Incertezza sperimentale superiore a u_SNPA: ridurre i contributi critici o non applicare il valore SNPA senza rivalutazione.'
            });
        } else {
            checks.push({
                key: 'snpa_uncertainty',
                label: 'Congruenza incertezza (SNPA 34/2021 All. 3)',
                actualText: 'Incertezza estesa non disponibile',
                criterionText: `u_SNPA ≤ ${perf.uTargetSnpaPerc.toFixed(2)}%`,
                status: 'warning',
                note: 'Completa i dati di taratura/preparazione per verificare u_lab ≤ u_SNPA.'
            });
        }
    } else if (Number.isFinite(perf.uTargetAbsPh) && perf.uTargetAbsPh > 0 && standardUncResult && !standardUncResult.error && Number.isFinite(standardUncResult.U_abs)) {
        const kUsed = Number(standardUncResult.k) > 0 ? Number(standardUncResult.k) : 2;
        const uLabAbs = standardUncResult.U_abs / kUsed;
        const okPh = uLabAbs <= perf.uTargetAbsPh + 1e-9;
        checks.push({
            key: 'ph_uncertainty',
            label: 'Incertezza obiettivo (estensione D.Lgs. 18/2023)',
            actualText: `u = ${uLabAbs.toFixed(3)} pH (U = ±${standardUncResult.U_abs.toFixed(3)} pH)`,
            criterionText: `u ≤ ${perf.uTargetAbsPh.toFixed(2)} pH (U k=2 ≤ ±${(2 * perf.uTargetAbsPh).toFixed(2)} pH)`,
            status: okPh ? 'ok' : 'fail',
            note: okPh ? 'Incertezza entro il limite di prestazione per misura di pH.' : 'Incertezza pH oltre ±0,20 unità (k=2).'
        });
    }

    // 2. Precisione (CV%)
    const cvLimit = (Number.isFinite(perf.cvMax) && perf.cvMax > 0) ? perf.cvMax : Number(method.cv_perc);
    if (Number.isFinite(cvLimit) && cvLimit > 0 && Number.isFinite(stats.cv_percent)) {
        const okCv = stats.cv_percent <= cvLimit + 1e-9;
        checks.push({
            key: 'precision_cv',
            label: 'Precisione (CV% ripetibilità)',
            actualText: `${stats.cv_percent.toFixed(2)}%`,
            criterionText: `≤ ${cvLimit.toFixed(2)}%`,
            status: okCv ? 'ok' : 'fail',
            note: okCv ? 'Dispersione entro il limite di ripetibilità del metodo.' : 'CV% sperimentale superiore al criterio di ripetibilità.'
        });
    }

    // 3. Giustezza / Recupero (%)
    if (Number.isFinite(perf.recoveryMin) && Number.isFinite(perf.recoveryMax)) {
        if (stats.recovery !== null && Number.isFinite(stats.recovery)) {
            const okRec = stats.recovery >= perf.recoveryMin - 1e-9 && stats.recovery <= perf.recoveryMax + 1e-9;
            checks.push({
                key: 'recovery',
                label: 'Giustezza (Recupero %)',
                actualText: `${stats.recovery.toFixed(2)}%`,
                criterionText: `${perf.recoveryMin}% – ${perf.recoveryMax}%`,
                status: okRec ? 'ok' : 'fail',
                note: okRec ? 'Recupero coerente con l\'intervallo di accettabilità del metodo.' : 'Recupero fuori dall\'intervallo accettabile.'
            });
        } else {
            checks.push({
                key: 'recovery',
                label: 'Giustezza (Recupero %)',
                actualText: 'Non calcolabile (manca Valore Atteso)',
                criterionText: `${perf.recoveryMin}% – ${perf.recoveryMax}%`,
                status: 'warning',
                note: 'Inserisci il Valore Atteso nel campione (es. CRM/fortificato) per verificare il recupero %.'
            });
        }
    }

    // 4. Campo di applicazione (Range)
    if (Number.isFinite(perf.rangeMin) || Number.isFinite(perf.rangeMax)) {
        const convMean = convertWaterConcentration(stats.mean, sampleUnit, perf.limitUnit);
        if (!convMean.ok) {
            checks.push({
                key: 'range',
                label: 'Campo di applicazione',
                actualText: `${stats.mean.toPrecision(4)} ${sampleUnit}`,
                criterionText: `${perf.rangeMin ?? '-∞'} – ${perf.rangeMax ?? '+∞'} ${perf.limitUnit}`,
                status: 'warning',
                note: `Unità campione (${sampleUnit}) non confrontabile automaticamente con unità del metodo (${perf.limitUnit}).`
            });
        } else {
            const val = convMean.value;
            const okMin = !Number.isFinite(perf.rangeMin) || val >= perf.rangeMin - 1e-12;
            const okMax = !Number.isFinite(perf.rangeMax) || val <= perf.rangeMax + 1e-12;
            const okRange = okMin && okMax;
            checks.push({
                key: 'range',
                label: 'Campo di applicazione',
                actualText: `${val.toPrecision(4)} ${perf.limitUnit}`,
                criterionText: `${perf.rangeMin ?? '0'} – ${perf.rangeMax ?? '∞'} ${perf.limitUnit}`,
                status: okRange ? 'ok' : 'fail',
                note: okRange ? 'Concentrazione media entro il campo validato del metodo.' : 'Concentrazione media fuori dal campo di applicazione dichiarato.'
            });
        }
    }

    // 5. Sensibilità (LOQ <= LOQ_max / 30% VL)
    const loqSampleVal = parseOptionalPerfNumber(sample.loqValue);
    if (Number.isFinite(perf.loqMax) && perf.loqMax > 0) {
        const vlNote = (Number.isFinite(perf.refLegalLimit) && perf.refLegalLimit > 0)
            ? ` (VL ${perf.refLegalLimit} ${perf.limitUnit} → 30% = ${(0.3 * perf.refLegalLimit).toPrecision(3)} ${perf.limitUnit})`
            : '';
        if (loqSampleVal === null) {
            checks.push({
                key: 'loq',
                label: 'Sensibilità (LOQ vs 30% VL)',
                actualText: 'LOQ non inserito',
                criterionText: `≤ ${perf.loqMax} ${perf.limitUnit}${vlNote}`,
                status: 'warning',
                note: 'Inserisci il LOQ del metodo nella scheda Campione per completare la verifica di sensibilità.'
            });
        } else {
            const convLoq = convertWaterConcentration(loqSampleVal, sampleUnit, perf.limitUnit);
            if (!convLoq.ok) {
                checks.push({
                    key: 'loq',
                    label: 'Sensibilità (LOQ vs 30% VL)',
                    actualText: `${loqSampleVal} ${sampleUnit}`,
                    criterionText: `≤ ${perf.loqMax} ${perf.limitUnit}`,
                    status: 'warning',
                    note: `Unità campione (${sampleUnit}) diversa dall'unità criterio LOQ (${perf.limitUnit}).`
                });
            } else {
                const okLoq = convLoq.value <= perf.loqMax + 1e-12;
                checks.push({
                    key: 'loq',
                    label: 'Sensibilità (LOQ vs 30% VL)',
                    actualText: `${convLoq.value} ${perf.limitUnit}`,
                    criterionText: `≤ ${perf.loqMax} ${perf.limitUnit}${vlNote}`,
                    status: okLoq ? 'ok' : 'fail',
                    note: okLoq ? 'LOQ idoneo alla verifica di conformità rispetto al limite di legge.' : 'LOQ troppo alto rispetto al requisito (≤ 30% VL / criterio metodo).'
                });
            }
        }
    }

    // 6. Verifica opzionale Garantita vs Target SNPA
    if (guaranteedUncResult && !guaranteedUncResult.error && Number.isFinite(guaranteedUncResult.U_rel_perc) && Number.isFinite(perf.uTargetSnpaPerc) && perf.uTargetSnpaPerc > 0) {
        const uGuarK1 = guaranteedUncResult.U_rel_perc / (guaranteedUncResult.k || 2);
        const okGuar = uGuarK1 <= perf.uTargetSnpaPerc + 1e-9;
        checks.push({
            key: 'guaranteed_vs_snpa',
            label: 'Incertezza Garantita (criteri) vs SNPA',
            actualText: `u_gar = ${uGuarK1.toFixed(2)}% (U = ${guaranteedUncResult.U_rel_perc.toFixed(2)}%)`,
            criterionText: `≤ ${perf.uTargetSnpaPerc.toFixed(2)}% (k=1)`,
            status: okGuar ? 'ok' : 'warning',
            note: okGuar
                ? 'Anche usando i massimali garantiti il metodo resta congruente con SNPA.'
                : 'I massimali garantiti del metodo combinati con questa preparazione superano u_SNPA (verifica i contributi nella scheda Budget).'
        });
    }

    let overallStatus = 'ok';
    let overallLabel = 'IDONEO ALLO SCOPO';
    if (checks.some(c => c.status === 'fail')) {
        overallStatus = 'fail';
        overallLabel = 'NON CONFORME AI CRITERI';
    } else if (checks.some(c => c.status === 'warning')) {
        overallStatus = 'warning';
        overallLabel = 'IDONEITÀ PARZIALE / DA COMPLETARE';
    }

    return {
        methodId,
        methodName: method.name || methodId,
        perf,
        overallStatus,
        overallLabel,
        checks
    };
}

function renderMethodSampleEvaluationHTML(evaluation) {
    if (!evaluation || !Array.isArray(evaluation.checks) || evaluation.checks.length === 0) return '';

    const palette = evaluation.overallStatus === 'fail'
        ? { border: 'border-red-500', bg: 'bg-red-50', badge: 'bg-red-100 text-red-800', icon: '🔴' }
        : (evaluation.overallStatus === 'warning'
            ? { border: 'border-amber-500', bg: 'bg-amber-50', badge: 'bg-amber-100 text-amber-900', icon: '🟡' }
            : { border: 'border-emerald-500', bg: 'bg-emerald-50', badge: 'bg-emerald-100 text-emerald-800', icon: '🟢' });

    const tierInfo = METHOD_CRITERIA_TIERS[evaluation.perf.sourceTier] || METHOD_CRITERIA_TIERS.tier_3_method;
    const scopeLabel = METHOD_PMC_SCOPES[evaluation.perf.pmcScope] || METHOD_PMC_SCOPES.entrambe;

    const rowsHTML = evaluation.checks.map(chk => {
        const badge = chk.status === 'fail'
            ? '<span class="px-2 py-0.5 text-xs font-semibold rounded-full bg-red-100 text-red-800">Fuori criterio</span>'
            : (chk.status === 'warning'
                ? '<span class="px-2 py-0.5 text-xs font-semibold rounded-full bg-amber-100 text-amber-900">Da verificare</span>'
                : '<span class="px-2 py-0.5 text-xs font-semibold rounded-full bg-emerald-100 text-emerald-800">Conforme</span>');
        return `
            <tr class="border-b border-gray-200 last:border-b-0">
                <td class="p-2 font-medium text-gray-800">
                    ${escapeHtml(chk.label)}
                    ${chk.note ? `<div class="text-xs text-gray-500 font-normal">${escapeHtml(chk.note)}</div>` : ''}
                </td>
                <td class="p-2 font-mono text-xs text-gray-900">${escapeHtml(chk.actualText)}</td>
                <td class="p-2 font-mono text-xs text-gray-700">${escapeHtml(chk.criterionText)}</td>
                <td class="p-2 text-center whitespace-nowrap">${badge}</td>
            </tr>
        `;
    }).join('');

    return `
        <div class="mt-4 p-4 rounded-lg border ${palette.border} ${palette.bg}">
            <div class="flex flex-wrap items-center justify-between gap-2 mb-2">
                <div>
                    <h5 class="text-sm font-bold text-gray-900">
                        ${palette.icon} Verifica Criteri Generali del Metodo — ${escapeHtml(evaluation.methodName)}
                    </h5>
                    <p class="text-xs text-gray-600 mt-0.5">
                        ${escapeHtml(evaluation.perf.standardRef || 'Norma non specificata')} · ${escapeHtml(scopeLabel)} · ${escapeHtml(tierInfo.shortLabel)}
                    </p>
                </div>
                <span class="px-2.5 py-1 text-xs font-bold rounded-full ${palette.badge}">${escapeHtml(evaluation.overallLabel)}</span>
            </div>
            <div class="overflow-x-auto bg-white rounded border border-gray-200">
                <table class="w-full text-xs">
                    <thead class="bg-gray-100 text-gray-700">
                        <tr>
                            <th class="p-2 text-left">Requisito</th>
                            <th class="p-2 text-left">Valore Rilevato</th>
                            <th class="p-2 text-left">Criterio Metodo / Norma</th>
                            <th class="p-2 text-center">Esito</th>
                        </tr>
                    </thead>
                    <tbody>${rowsHTML}</tbody>
                </table>
            </div>
        </div>
    `;
}

async function openMethodBudgetAnalysisModal(methodId) {
    const method = appState?.libraries?.methods?.[methodId];
    if (!method) {
        if (typeof showToast === 'function') showToast('Metodo non trovato in libreria.', 'warning');
        return;
    }

    const analysis = evaluateMethodBudgetCorrelation(methodId, method);
    const perf = analysis.perf;
    const tier = METHOD_CRITERIA_TIERS[perf.sourceTier] || METHOD_CRITERIA_TIERS.tier_3_method;
    const scopeLabel = METHOD_PMC_SCOPES[perf.pmcScope] || METHOD_PMC_SCOPES.entrambe;
    const linkedProfiles = getLinkedAtlasProfilesSummaryForMethod(methodId);

    const statusBadge = analysis.status === 'critical'
        ? '<span class="px-3 py-1 text-xs font-bold rounded-full bg-red-100 text-red-800">🔴 CRITICO</span>'
        : (analysis.status === 'warning'
            ? '<span class="px-3 py-1 text-xs font-bold rounded-full bg-amber-100 text-amber-900">🟡 ATTENZIONE</span>'
            : '<span class="px-3 py-1 text-xs font-bold rounded-full bg-emerald-100 text-emerald-800">🟢 COERENTE</span>');

    let budgetDetailsHTML = '';
    if (analysis.hasTargetPerc && analysis.thresholds) {
        const th = analysis.thresholds;
        const crmCoherence = analysis.uCrmK1 <= th.uNegligibleK1
            ? '🟢 Trascurabile (≤ 1/5 u_target)'
            : (analysis.uCrmK1 <= th.uUpperK1 ? '🟡 Rilevante ma accettabile (≤ 1/3 u_target)' : '🔴 Elevato (> 1/3 u_target)');
        const icvHalf = Number(method.u_icv_perc);
        const icvCoherence = icvHalf <= th.icvNegligibleHalfWidth
            ? '🟢 Trascurabile (≤ 1/5 u_target)'
            : (icvHalf <= th.icvUpperHalfWidth ? '🟡 Entro 1/3 u_target' : '🟡 Contributo principale (controlla il resto del budget)');

        budgetDetailsHTML = `
            <div class="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div class="p-3 bg-indigo-50 border border-indigo-200 rounded-md">
                    <div class="text-indigo-700 font-semibold">Obiettivo SNPA / Norma</div>
                    <div class="text-lg font-bold text-indigo-950 font-mono mt-1">u = ${th.uTargetK1.toFixed(2)}% <span class="text-xs font-normal">(k=1)</span></div>
                    <div class="text-indigo-900 font-mono">U = ${th.UTargetK2.toFixed(2)}% <span class="text-xs">(k=2)</span></div>
                </div>
                <div class="p-3 bg-blue-50 border border-blue-200 rounded-md">
                    <div class="text-blue-700 font-semibold">Base Garantita (CV + ICV + CRM)</div>
                    <div class="text-lg font-bold text-blue-950 font-mono mt-1">u = ${analysis.uBaseWithCrmK1.toFixed(2)}%</div>
                    <div class="text-blue-900 font-mono">U = ${analysis.UBaseWithCrmK2.toFixed(2)}% · Sat: ${analysis.saturationPerc.toFixed(1)}%</div>
                </div>
                <div class="p-3 ${analysis.uPrepMarginK1 > 0 ? 'bg-emerald-50 border-emerald-200' : 'bg-red-50 border-red-200'} border rounded-md">
                    <div class="${analysis.uPrepMarginK1 > 0 ? 'text-emerald-700' : 'text-red-700'} font-semibold">Margine Residuo Preparazione</div>
                    <div class="text-lg font-bold font-mono mt-1 ${analysis.uPrepMarginK1 > 0 ? 'text-emerald-950' : 'text-red-900'}">u_prep ≤ ${analysis.uPrepMarginK1.toFixed(2)}%</div>
                    <div class="font-mono text-xs ${analysis.uPrepMarginK1 > 0 ? 'text-emerald-900' : 'text-red-800'}">U_prep (k=2) ≤ ${analysis.UPrepMarginK2.toFixed(2)}%</div>
                </div>
            </div>

            <div class="border rounded-md overflow-hidden">
                <div class="bg-gray-100 px-3 py-2 text-xs font-bold text-gray-800 uppercase">
                    Soglie Derivate dal Budget per Tarature e Controlli (Regola 1/5 trascurabile · 1/3 limite secondario)
                </div>
                <table class="w-full text-xs">
                    <thead class="bg-gray-50 border-b text-gray-600">
                        <tr>
                            <th class="p-2 text-left">Contributo nel Budget</th>
                            <th class="p-2 text-left">Valore attuale Metodo</th>
                            <th class="p-2 text-left">Soglia Trascurabile (1/5 u_target)</th>
                            <th class="p-2 text-left">Limite Secondario (1/3 u_target)</th>
                            <th class="p-2 text-left">Valutazione</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y">
                        <tr>
                            <td class="p-2 font-medium">CRM — Materiale di Riferimento (k=2)</td>
                            <td class="p-2 font-mono">U_rif = ${Number(method.u_rif_perc).toFixed(2)}% (u=${analysis.uCrmK1.toFixed(2)}%)</td>
                            <td class="p-2 font-mono">≤ ${th.UNegligibleK2.toFixed(2)}%</td>
                            <td class="p-2 font-mono">≤ ${th.UUpperK2.toFixed(2)}%</td>
                            <td class="p-2">${crmCoherence}</td>
                        </tr>
                        <tr>
                            <td class="p-2 font-medium">Vetreria, Pipette e Bilance (singolo strumento, k=2)</td>
                            <td class="p-2 text-gray-600">Verificabile nei profili Atlante Tarature</td>
                            <td class="p-2 font-mono">U_tar ≤ ${th.UNegligibleK2.toFixed(2)}%</td>
                            <td class="p-2 font-mono">U_tar ≤ ${th.UUpperK2.toFixed(2)}%</td>
                            <td class="p-2 text-gray-700">Margine tot. prep: ≤ ${analysis.UPrepMarginK2.toFixed(2)}% (k=2)</td>
                        </tr>
                        <tr>
                            <td class="p-2 font-medium">ICV — Controllo di Taratura (± semiampiezza rett.)</td>
                            <td class="p-2 font-mono">±${icvHalf.toFixed(2)}% (u=${analysis.uIcvK1.toFixed(2)}%)</td>
                            <td class="p-2 font-mono">±${th.icvNegligibleHalfWidth.toFixed(2)}%</td>
                            <td class="p-2 font-mono">±${th.icvUpperHalfWidth.toFixed(2)}%</td>
                            <td class="p-2">${icvCoherence}</td>
                        </tr>
                        <tr>
                            <td class="p-2 font-medium">CV% max — Ripetibilità (scarto tipo k=1)</td>
                            <td class="p-2 font-mono">${Number(method.cv_perc).toFixed(2)}%</td>
                            <td class="p-2 font-mono">≤ ${th.uNegligibleK1.toFixed(2)}%</td>
                            <td class="p-2 font-mono">≤ ${th.cvUpperSuggested.toFixed(2)}% (tipico 60% u_target)</td>
                            <td class="p-2">${analysis.uRepK1 <= th.uTargetK1 ? '🟢 Entro u_target' : '🔴 Oltre u_target'}</td>
                        </tr>
                    </tbody>
                </table>
            </div>
        `;
    } else if (analysis.hasTargetAbsPh) {
        budgetDetailsHTML = `
            <div class="p-3 bg-indigo-50 border border-indigo-200 rounded-md text-xs text-indigo-950">
                <strong>Obiettivo assoluto pH:</strong> D.Lgs. 18/2023 All. III P. B (estensione analoga) fissa <code>U_max (k=2) = ±0,20 unità pH</code> (incertezza tipo <code>u = 0,10 pH</code>).
                Nel budget strumentale per elettrodo pH (EMA ±0,05 pH) occorre garantire che <code>u_lab ≤ 0,10 pH</code> a pH 4 / 7 / 10.
            </div>
        `;
    } else {
        budgetDetailsHTML = `
            <div class="p-3 bg-amber-50 border border-amber-200 rounded-md text-xs text-amber-900">
                Non è ancora stata impostata un'incertezza obiettivo <code>u_SNPA / u_target (%)</code> per questo metodo.
                Clicca su <strong>Modifica</strong> nella tabella metodi per compilare i parametri SNPA / normativi e calcolare il budget automatico.
            </div>
        `;
    }

    const findingsHTML = analysis.findings.map(f => `<li>• ${escapeHtml(f)}</li>`).join('');
    const catShortLabel = { crm: 'CRM', balance: 'Bilancia', pipette: 'Pipetta', glassware: 'Vetreria' };
    const linkedProfilesHTML = linkedProfiles.length > 0
        ? linkedProfiles.map(p => `<span class="inline-block px-2 py-0.5 bg-indigo-100 text-indigo-800 rounded text-xs font-medium mr-1 mb-1">${escapeHtml(catShortLabel[p.category] || p.category)}: ${escapeHtml(p.name)}</span>`).join('')
        : '<span class="text-xs text-gray-500 italic">Nessun profilo dell\'Atlante Tarature (CRM, bilance, pipette o vetreria) attualmente collegato a questo metodo.</span>';

    await formModal.show({
        title: `Budget Incertezza & Criteri Metodo — ${method.name}`,
        wide: true,
        bodyHTML: `
            <div class="space-y-4">
                <div class="flex flex-wrap items-center justify-between gap-2 p-3 bg-gray-50 border rounded-md">
                    <div class="text-xs space-y-1">
                        <div><strong>Norma / Metodo:</strong> ${escapeHtml(perf.standardRef || 'Non specificata')}</div>
                        <div><strong>Ambito PMC:</strong> ${escapeHtml(scopeLabel)} · <strong>Origine:</strong> ${escapeHtml(tier.label)}</div>
                        <div><strong>VL riferimento:</strong> ${perf.refLegalLimit !== null ? `${perf.refLegalLimit} ${escapeHtml(perf.limitUnit)}` : 'N/D'} · <strong>LOQ max:</strong> ${perf.loqMax !== null ? `${perf.loqMax} ${escapeHtml(perf.limitUnit)}` : 'N/D'} · <strong>Recupero:</strong> ${(perf.recoveryMin !== null && perf.recoveryMax !== null) ? `${perf.recoveryMin}–${perf.recoveryMax}%` : 'N/D'}</div>
                    </div>
                    <div class="text-right">${statusBadge}<div class="text-xs font-semibold text-gray-700 mt-1">${escapeHtml(analysis.statusLabel)}</div></div>
                </div>

                ${budgetDetailsHTML}

                <div class="p-3 bg-gray-50 border rounded-md text-xs space-y-1">
                    <div class="font-bold text-gray-800">Diagnosi e Note Operative</div>
                    <ul class="space-y-1 text-gray-700">${findingsHTML}</ul>
                    ${perf.snpaNote ? `<div class="pt-1 text-gray-600 italic">Nota: ${escapeHtml(perf.snpaNote)}</div>` : ''}
                </div>

                <div class="p-3 bg-white border rounded-md text-xs">
                    <div class="font-semibold text-gray-800 mb-1">Profili collegati nell'Atlante Tarature (CRM, Bilance, Pipette, Vetreria):</div>
                    <div>${linkedProfilesHTML}</div>
                </div>
            </div>
        `,
        buttons: [
            { text: 'Chiudi', isConfirm: false, class: secondaryBtnClass }
        ]
    });
}
