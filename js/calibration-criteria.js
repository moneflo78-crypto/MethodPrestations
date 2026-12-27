// =================================================================================
// CRITERI DI ACCETTABILITÀ E CONFERMA METROLOGICA (Tappa 4 — ILAC-G8:09/2019)
// Catalogo profili riutilizzabili, tabelle ISO 8655-2:2022 / ISO 1042 / ISO 4788,
// motore di valutazione a 3 colori (Verde / Giallo / Rosso) e Verbale PDF offline.
// =================================================================================

const ISO_8655_2_2022_SINGLE_CHANNEL = [
    // Volume nominale (mL), MPE sistematico assoluto (mL), MPE casuale assoluto (mL)
    { nomMl: 0.001, sysAbsMl: 0.00005, randAbsMl: 0.00005 },
    { nomMl: 0.002, sysAbsMl: 0.00008, randAbsMl: 0.00004 },
    { nomMl: 0.005, sysAbsMl: 0.000125, randAbsMl: 0.000075 },
    { nomMl: 0.01, sysAbsMl: 0.00012, randAbsMl: 0.00008 },
    { nomMl: 0.02, sysAbsMl: 0.00020, randAbsMl: 0.00010 },
    { nomMl: 0.05, sysAbsMl: 0.00050, randAbsMl: 0.00020 },
    { nomMl: 0.1, sysAbsMl: 0.00080, randAbsMl: 0.00030 },
    { nomMl: 0.2, sysAbsMl: 0.0016, randAbsMl: 0.0006 },
    { nomMl: 0.5, sysAbsMl: 0.0040, randAbsMl: 0.0015 },
    { nomMl: 1.0, sysAbsMl: 0.0080, randAbsMl: 0.0030 },
    { nomMl: 2.0, sysAbsMl: 0.016, randAbsMl: 0.006 },
    { nomMl: 5.0, sysAbsMl: 0.040, randAbsMl: 0.015 },
    { nomMl: 10.0, sysAbsMl: 0.060, randAbsMl: 0.030 }
];

const ISO_GLASSWARE_CLASS_A_LIMITS = {
    ISO_1042_A: {
        label: 'Matracci Classe A (UNI EN ISO 1042)',
        volumes: {
            5: 0.04, 10: 0.04, 20: 0.04, 25: 0.04, 50: 0.06,
            100: 0.10, 200: 0.15, 250: 0.15, 500: 0.25,
            1000: 0.40, 2000: 0.60, 5000: 1.20
        }
    },
    ISO_4788_A: {
        label: 'Cilindri Graduati Classe A (UNI EN ISO 4788)',
        volumes: {
            5: 0.05, 10: 0.10, 25: 0.25, 50: 0.50, 100: 0.50,
            250: 1.00, 500: 2.50, 1000: 5.00, 2000: 10.00
        }
    },
    ISO_648_A: {
        label: 'Pipette Tarate Classe A (UNI EN ISO 648)',
        volumes: {
            1: 0.008, 2: 0.010, 5: 0.015, 10: 0.020, 20: 0.030,
            25: 0.030, 50: 0.050, 100: 0.080
        }
    }
};

const ACCEPTABILITY_SOURCE_TEMPLATES = [
    'UNI EN ISO 10012 + ILAC-G8:09/2019 (EMA = 1/2 tolleranza del metodo di prova)',
    'UNI EN ISO 10012 + ILAC-G8:09/2019 (EMA = 1/3 tolleranza del metodo di prova)',
    'Budget di incertezza del metodo — Linee Guida SNPA 34/2021 / Eurachem (frazione trascurabile)',
    'EURAMET cg-18 + idoneità gravimetrica di metodo (es. SST)',
    'UNI EN ISO 8655-2:2022 (limiti errore sistematico e casuale pipette)',
    'UNI EN ISO 1042 / ISO 4788 / ISO 648 (vetreria volumetrica Classe A)',
    'ISO 17034 + ISO/IEC 17025 §6.5 (materiali di riferimento certificati CRM)',
    'Specifiche tecniche dichiarate dal costruttore (manuale strumento)'
];

const DEFAULT_ATLAS_CRITERIA_PROFILES = [
    {
        id: 'prof-bal-sst',
        category: 'balance',
        name: 'Bilancia Analitica / Gravimetria SST (EURAMET cg-18)',
        sourceRef: 'EURAMET cg-18 + idoneità gravimetrica SST (U_gl(W_op)/W_op ≤ 0,50%)',
        params: {
            minOpWeight: 0.02,
            maxRelUncertaintyPercent: 0.50,
            maxErrorPlusU_mg: null,
            maxAlpha_mg: null,
            maxBeta: null
        }
    },
    {
        id: 'prof-bal-tech',
        category: 'balance',
        name: 'Bilancia Tecnica uso generale (EURAMET cg-18)',
        sourceRef: 'EURAMET cg-18 — pesate tecniche di laboratorio (U_gl(W_op)/W_op ≤ 1,0%)',
        params: {
            minOpWeight: 5.0,
            maxRelUncertaintyPercent: 1.0,
            maxErrorPlusU_mg: null,
            maxAlpha_mg: null,
            maxBeta: null
        }
    },
    {
        id: 'prof-pip-iso8655-single',
        category: 'pipette',
        name: 'Pipetta Monocanale — ISO 8655-2:2022 + U rel %',
        sourceRef: 'UNI EN ISO 8655-2:2022 (monocanale) + budget di incertezza del metodo',
        params: {
            channelType: 'single',
            checkIso8655: true,
            maxURelPercent: 5.0,
            maxURelNominalPercent: 2.0
        }
    },
    {
        id: 'prof-pip-iso8655-multi',
        category: 'pipette',
        name: 'Pipetta Multicanale — ISO 8655-2:2022 + U rel %',
        sourceRef: 'UNI EN ISO 8655-2:2022 (multicanale) + budget di incertezza del metodo',
        params: {
            channelType: 'multi',
            checkIso8655: true,
            maxURelPercent: 8.0,
            maxURelNominalPercent: 3.0
        }
    },
    {
        id: 'prof-pip-budget',
        category: 'pipette',
        name: 'Pipetta — Solo soglia U rel % (SNPA 34/2021 / Eurachem)',
        sourceRef: 'Budget di incertezza del metodo — Linee Guida SNPA 34/2021 / Eurachem',
        params: {
            channelType: 'single',
            checkIso8655: false,
            maxURelPercent: 3.0,
            maxURelNominalPercent: 1.5
        }
    },
    {
        id: 'prof-glass-iso1042',
        category: 'glassware',
        name: 'Vetreria — Matraccio Classe A (ISO 1042)',
        sourceRef: 'UNI EN ISO 1042 — Tolleranze Classe A per matracci tarati',
        params: {
            standardRef: 'ISO_1042_A',
            maxToleranceMl: null
        }
    },
    {
        id: 'prof-glass-iso4788',
        category: 'glassware',
        name: 'Vetreria — Cilindro Classe A (ISO 4788)',
        sourceRef: 'UNI EN ISO 4788 — Tolleranze Classe A per cilindri graduati',
        params: {
            standardRef: 'ISO_4788_A',
            maxToleranceMl: null
        }
    },
    {
        id: 'prof-inst-oven',
        category: 'instrument',
        name: 'Termometro Stufa / Essiccazione 105±2 °C (ILAC-G8)',
        sourceRef: 'UNI EN ISO 10012 + ILAC-G8:09/2019 (EMA = 1/2 tolleranza stufa 105 ± 2 °C)',
        params: {
            ema: 1.0,
            unit: '°C',
            minTur: 3,
            defaultUsageMode: 'without_correction'
        }
    },
    {
        id: 'prof-inst-fridge',
        category: 'instrument',
        name: 'Termometro Frigorifero / Conservazione 4±2 °C (ILAC-G8)',
        sourceRef: 'UNI EN ISO 10012 + ILAC-G8:09/2019 (EMA = 1/2 tolleranza conservazione 4 ± 2 °C)',
        params: {
            ema: 1.0,
            unit: '°C',
            minTur: 3,
            defaultUsageMode: 'without_correction'
        }
    },
    {
        id: 'prof-inst-hygro',
        category: 'instrument',
        name: 'Igrometro / Termoigrometro Ambiente (ILAC-G8)',
        sourceRef: 'UNI EN ISO 10012 + ILAC-G8:09/2019 (controllo condizioni ambientali di laboratorio)',
        params: {
            ema: 5.0,
            unit: '%UR',
            minTur: 3,
            defaultUsageMode: 'without_correction'
        }
    },
    {
        id: 'prof-inst-ph',
        category: 'instrument',
        name: 'pHmetro / Sonda pH (ILAC-G8)',
        sourceRef: 'UNI EN ISO 10012 + ILAC-G8:09/2019 (controllo pH analitico)',
        params: {
            ema: 0.05,
            unit: 'pH',
            minTur: 3,
            defaultUsageMode: 'without_correction'
        }
    },
    {
        id: 'prof-crm-iso17034',
        category: 'crm',
        name: 'CRM Standard Analitico (ISO 17034 / SNPA 34/2021)',
        sourceRef: 'ISO 17034 + ISO/IEC 17025 §6.5 + frazione budget metodo (Eurachem / SNPA 34/2021)',
        params: {
            maxRelUncertaintyPercent: 2.0,
            requireIso17034: true
        }
    }
];

function ensureAtlasCriteriaProfiles() {
    const atlas = ensureCalibrationAtlas();
    if (!Array.isArray(atlas.criteriaProfiles) || atlas.criteriaProfiles.length === 0) {
        atlas.criteriaProfiles = deepCopy(DEFAULT_ATLAS_CRITERIA_PROFILES);
    }
    if ((atlas.schemaVersion || 1) < 2) {
        atlas.schemaVersion = 2;
    }
    return atlas.criteriaProfiles;
}

function getAtlasCriteriaProfilesForCategory(category) {
    const profiles = ensureAtlasCriteriaProfiles();
    return profiles.filter(p => p.category === category);
}

function getAtlasCriteriaProfileById(profileId) {
    if (!profileId) return null;
    const profiles = ensureAtlasCriteriaProfiles();
    return profiles.find(p => p.id === profileId) || null;
}

function suggestCriteriaProfileForAsset(asset) {
    if (!asset) return null;
    if (asset.criteriaProfileId) {
        const existing = getAtlasCriteriaProfileById(asset.criteriaProfileId);
        if (existing) return existing;
    }
    const catProfiles = getAtlasCriteriaProfilesForCategory(asset.category);
    if (catProfiles.length === 0) return null;

    const hint = `${asset.code || ''} ${asset.name || ''} ${asset.instrumentType || ''}`.toLowerCase();
    if (asset.category === 'balance') {
        if (/tecnic|2000|kg/.test(hint)) return catProfiles.find(p => p.id === 'prof-bal-tech') || catProfiles[0];
        if (/sst/.test(hint)) return catProfiles.find(p => p.id === 'prof-bal-sst') || catProfiles[0];
        return catProfiles.find(p => p.id === 'prof-bal-sst') || catProfiles[0];
    }
    if (asset.category === 'glassware') {
        if (/cilindr/.test(hint)) return catProfiles.find(p => p.id === 'prof-glass-iso4788') || catProfiles[0];
        return catProfiles.find(p => p.id === 'prof-glass-iso1042') || catProfiles[0];
    }
    if (asset.category === 'instrument') {
        if (/igrometr|umidit/.test(hint)) return catProfiles.find(p => p.id === 'prof-inst-hygro') || catProfiles[0];
        if (/ph/.test(hint)) return catProfiles.find(p => p.id === 'prof-inst-ph') || catProfiles[0];
        if (/frigo|congel/.test(hint)) return catProfiles.find(p => p.id === 'prof-inst-fridge') || catProfiles[0];
        return catProfiles.find(p => p.id === 'prof-inst-oven') || catProfiles[0];
    }
    return catProfiles[0];
}

function getIso8655LimitsForPipettePoint(nominalVolumeMl, testVolumeMl, channelType = 'single') {
    const nom = Number(nominalVolumeMl);
    const vTest = Number(testVolumeMl);
    if (!Number.isFinite(nom) || nom <= 0 || !Number.isFinite(vTest) || vTest <= 0) return null;

    // ISO 8655-2: per volumi nominali intermedi si applicano i limiti assoluti del volume nominale immediatamente superiore
    let row = ISO_8655_2_2022_SINGLE_CHANNEL.find(r => nom <= r.nomMl + 1e-12);
    if (!row) row = ISO_8655_2_2022_SINGLE_CHANNEL[ISO_8655_2_2022_SINGLE_CHANNEL.length - 1];

    const factor = channelType === 'multi' ? 2 : 1;
    const sysAbsMl = row.sysAbsMl * factor;
    const randAbsMl = row.randAbsMl * factor;
    const sysPct = (sysAbsMl / vTest) * 100;
    const randPct = (randAbsMl / vTest) * 100;

    return {
        matchedNominalMl: row.nomMl,
        sysAbsMl,
        randAbsMl,
        sysPct,
        randPct
    };
}

function getIsoGlasswareToleranceMl(standardRef, volumeMl) {
    const spec = ISO_GLASSWARE_CLASS_A_LIMITS[standardRef];
    if (!spec || !Number.isFinite(Number(volumeMl))) return null;
    const v = Number(volumeMl);
    if (Object.prototype.hasOwnProperty.call(spec.volumes, v)) {
        return { limitMl: spec.volumes[v], specLabel: spec.label };
    }
    // Prova tolleranza numerica su chiavi
    for (const [k, tol] of Object.entries(spec.volumes)) {
        if (Math.abs(Number(k) - v) < 1e-6) {
            return { limitMl: tol, specLabel: spec.label };
        }
    }
    return null;
}

function getMethodsLibraryMapSafe() {
    if (typeof appState !== 'undefined' && appState?.libraries?.methods && typeof appState.libraries.methods === 'object') {
        return appState.libraries.methods;
    }
    if (typeof DEFAULT_METHODS_LIBRARY !== 'undefined' && DEFAULT_METHODS_LIBRARY && typeof DEFAULT_METHODS_LIBRARY === 'object') {
        return DEFAULT_METHODS_LIBRARY;
    }
    return {};
}

function normalizeCrmRelativeUncertaintyPercent(component, metrology) {
    if (!component) return null;
    const nom = Number(component.nominalValue);
    const unc = Number(component.uncertainty);
    if (!Number.isFinite(nom) || nom <= 0 || !Number.isFinite(unc)) return null;

    const kRaw = Number(metrology?.k);
    const kCert = (Number.isFinite(kRaw) && kRaw > 0) ? kRaw : 2;
    const uRelRawPct = (Math.abs(unc) / nom) * 100;
    const uRelK2Pct = uRelRawPct * (2 / kCert);
    const normalized = Math.abs(kCert - 2) > 1e-6;

    return {
        uRelRawPct,
        uRelK2Pct,
        kCert,
        normalized
    };
}

function resolveCrmEffectiveLimit(profile) {
    const p = profile?.params || {};
    const linkedIds = Array.isArray(p.linkedMethodIds) ? p.linkedMethodIds.filter(Boolean) : [];
    const limitMode = p.limitMode === 'methods' || (p.limitMode !== 'manual' && linkedIds.length > 0) ? 'methods' : 'manual';

    if (limitMode === 'methods') {
        const methodsLib = getMethodsLibraryMapSafe();
        const resolvedMethods = [];
        const missingMethods = [];

        linkedIds.forEach(id => {
            const m = methodsLib[id];
            if (!m) {
                missingMethods.push(id);
                return;
            }
            const uRif = Number(m.u_rif_perc);
            resolvedMethods.push({
                id,
                name: m.name || id,
                uRifPerc: Number.isFinite(uRif) && uRif > 0 ? uRif : NaN
            });
        });

        const validMethods = resolvedMethods.filter(rm => Number.isFinite(rm.uRifPerc) && rm.uRifPerc > 0);
        if (validMethods.length > 0) {
            const strictest = validMethods.reduce((min, cur) => (cur.uRifPerc < min.uRifPerc ? cur : min), validMethods[0]);
            const methodNames = validMethods.map(rm => `${rm.name} (${rm.uRifPerc}%)`).join(', ');
            return {
                mode: 'methods',
                limit: strictest.uRifPerc,
                limitingMethodId: strictest.id,
                limitingMethodName: strictest.name,
                validMethods,
                missingMethods,
                invalidMethods: resolvedMethods.filter(rm => !Number.isFinite(rm.uRifPerc) || rm.uRifPerc <= 0),
                sourceDescription: validMethods.length === 1
                    ? `da metodo: ${strictest.name}`
                    : `metodo più severo: ${strictest.name} tra ${validMethods.length} metodi`,
                fullSummary: `≤ ${strictest.uRifPerc}% (k=2 · ${methodNames})`
            };
        }

        return {
            mode: 'methods',
            limit: NaN,
            limitingMethodId: null,
            limitingMethodName: null,
            validMethods: [],
            missingMethods,
            invalidMethods: resolvedMethods,
            sourceDescription: linkedIds.length === 0
                ? 'nessun metodo selezionato nel profilo'
                : 'metodi collegati non trovati o senza u_rif_perc > 0',
            fullSummary: linkedIds.length === 0 ? 'Nessun metodo collegato' : 'Metodi collegati non validi'
        };
    }

    const manualVal = p.maxRelUncertaintyPercent !== null && p.maxRelUncertaintyPercent !== '' && p.maxRelUncertaintyPercent !== undefined
        ? Number(p.maxRelUncertaintyPercent)
        : NaN;
    return {
        mode: 'manual',
        limit: Number.isFinite(manualVal) && manualVal > 0 ? manualVal : NaN,
        limitingMethodId: null,
        limitingMethodName: null,
        validMethods: [],
        missingMethods: [],
        invalidMethods: [],
        sourceDescription: 'soglia manuale fissa',
        fullSummary: Number.isFinite(manualVal) && manualVal > 0 ? `≤ ${manualVal}% (k=2 · manuale)` : 'Soglia non definita'
    };
}

function resolveBudgetDrivenThreshold(profile) {
    const p = profile?.params || {};
    const linkedIds = Array.isArray(p.linkedMethodIds) ? p.linkedMethodIds.filter(Boolean) : [];
    const limitMode = p.limitMode === 'methods' || (p.limitMode !== 'manual' && linkedIds.length > 0) ? 'methods' : 'manual';
    const budgetFraction = p.budgetFraction === 'third' ? 'third' : 'fifth';
    const fractionLabel = budgetFraction === 'third' ? '1/3 u_target (limite secondario)' : '1/5 u_target (contributo trascurabile)';
    const fractionShort = budgetFraction === 'third' ? '1/3 u_target' : '1/5 u_target';

    if (limitMode !== 'methods') {
        return {
            mode: 'manual',
            budgetFraction,
            fractionLabel,
            fractionShort,
            uLimitK1: NaN,
            ULimitK2: NaN,
            limitingMethodId: null,
            limitingMethodName: null,
            limitingUTargetK1: NaN,
            uPrepMarginK1: NaN,
            UPrepMarginK2: NaN,
            validMethods: [],
            missingMethods: [],
            invalidMethods: [],
            sourceDescription: 'soglia manuale'
        };
    }

    const methodsLib = getMethodsLibraryMapSafe();
    const resolvedMethods = [];
    const missingMethods = [];

    linkedIds.forEach(id => {
        const m = methodsLib[id];
        if (!m) {
            missingMethods.push(id);
            return;
        }
        let uTargetK1 = NaN;
        let uPrepMarginK1 = NaN;
        let UPrepMarginK2 = NaN;
        if (typeof evaluateMethodBudgetCorrelation === 'function') {
            const bEval = evaluateMethodBudgetCorrelation(id, m);
            if (bEval?.hasTargetPerc && bEval.thresholds) {
                uTargetK1 = bEval.thresholds.uTargetK1;
                uPrepMarginK1 = bEval.uPrepMarginK1;
                UPrepMarginK2 = bEval.UPrepMarginK2;
            }
        } else if (typeof getMethodPerformance === 'function') {
            const perf = getMethodPerformance(id, m);
            if (Number.isFinite(perf?.uTargetSnpaPerc) && perf.uTargetSnpaPerc > 0) {
                uTargetK1 = perf.uTargetSnpaPerc;
            }
        }
        const uLimitK1 = (Number.isFinite(uTargetK1) && uTargetK1 > 0)
            ? (budgetFraction === 'third' ? uTargetK1 / 3 : uTargetK1 / 5)
            : NaN;
        const ULimitK2 = Number.isFinite(uLimitK1) ? 2 * uLimitK1 : NaN;

        resolvedMethods.push({
            id,
            name: m.name || id,
            uTargetK1,
            uLimitK1,
            ULimitK2,
            uPrepMarginK1,
            UPrepMarginK2
        });
    });

    const validMethods = resolvedMethods.filter(rm => Number.isFinite(rm.uLimitK1) && rm.uLimitK1 > 0);
    const invalidMethods = resolvedMethods.filter(rm => !Number.isFinite(rm.uLimitK1) || rm.uLimitK1 <= 0);

    if (validMethods.length > 0) {
        const strictest = validMethods.reduce((min, cur) => (cur.uLimitK1 < min.uLimitK1 ? cur : min), validMethods[0]);
        return {
            mode: 'methods',
            budgetFraction,
            fractionLabel,
            fractionShort,
            uLimitK1: strictest.uLimitK1,
            ULimitK2: strictest.ULimitK2,
            limitingMethodId: strictest.id,
            limitingMethodName: strictest.name,
            limitingUTargetK1: strictest.uTargetK1,
            uPrepMarginK1: strictest.uPrepMarginK1,
            UPrepMarginK2: strictest.UPrepMarginK2,
            validMethods,
            missingMethods,
            invalidMethods,
            sourceDescription: validMethods.length === 1
                ? `${fractionShort} da metodo: ${strictest.name}`
                : `${fractionShort} da metodo più severo: ${strictest.name} (${validMethods.length} metodi)`
        };
    }

    return {
        mode: 'methods',
        budgetFraction,
        fractionLabel,
        fractionShort,
        uLimitK1: NaN,
        ULimitK2: NaN,
        limitingMethodId: null,
        limitingMethodName: null,
        limitingUTargetK1: NaN,
        uPrepMarginK1: NaN,
        UPrepMarginK2: NaN,
        validMethods: [],
        missingMethods,
        invalidMethods,
        sourceDescription: linkedIds.length === 0
            ? 'nessun metodo selezionato'
            : 'metodi collegati privi di u_SNPA / u_target %'
    };
}

function summarizeCriteriaProfileLimits(profile) {
    if (!profile || !profile.params) return '-';
    const p = profile.params;
    switch (profile.category) {
        case 'balance': {
            const parts = [];
            if (p.minOpWeight !== null && p.minOpWeight !== undefined && p.minOpWeight !== '') parts.push(`W_op ≥ ${p.minOpWeight} g`);
            const effBal = resolveBudgetDrivenThreshold(profile);
            if (effBal.mode === 'methods') {
                if (Number.isFinite(effBal.ULimitK2)) {
                    const namesShort = effBal.validMethods.map(m => m.name).join(', ');
                    parts.push(`U_gl/W_op ≤ ${effBal.ULimitK2.toFixed(2)}% (${effBal.fractionShort} · da: ${namesShort})`);
                } else {
                    parts.push('Soglia U_gl da metodo da verificare');
                }
            } else if (p.maxRelUncertaintyPercent !== null && p.maxRelUncertaintyPercent !== undefined && p.maxRelUncertaintyPercent !== '') {
                parts.push(`U_gl/W_op ≤ ${p.maxRelUncertaintyPercent}%`);
            }
            if (p.maxErrorPlusU_mg !== null && p.maxErrorPlusU_mg !== undefined && p.maxErrorPlusU_mg !== '') parts.push(`|E|+U ≤ ${p.maxErrorPlusU_mg} mg`);
            if (p.maxAlpha_mg !== null && p.maxAlpha_mg !== undefined && p.maxAlpha_mg !== '') parts.push(`α ≤ ${p.maxAlpha_mg} mg`);
            if (p.maxBeta !== null && p.maxBeta !== undefined && p.maxBeta !== '') parts.push(`β ≤ ${p.maxBeta}`);
            return parts.join(' | ') || '-';
        }
        case 'pipette': {
            const parts = [];
            if (p.checkIso8655) parts.push(`ISO 8655-2 (${p.channelType === 'multi' ? 'Multicanale' : 'Monocanale'})`);
            const effPip = resolveBudgetDrivenThreshold(profile);
            if (effPip.mode === 'methods') {
                if (Number.isFinite(effPip.ULimitK2)) {
                    const namesShort = effPip.validMethods.map(m => m.name).join(', ');
                    parts.push(`U_rel ≤ ${effPip.ULimitK2.toFixed(2)}% (${effPip.fractionShort} · da: ${namesShort})`);
                } else {
                    parts.push('Soglia U_rel da metodo da verificare');
                }
            } else {
                if (p.maxURelNominalPercent !== null && p.maxURelNominalPercent !== undefined && p.maxURelNominalPercent !== '') parts.push(`U_rel(nom) ≤ ${p.maxURelNominalPercent}%`);
                if (p.maxURelPercent !== null && p.maxURelPercent !== undefined && p.maxURelPercent !== '') parts.push(`U_rel(tutti) ≤ ${p.maxURelPercent}%`);
            }
            return parts.join(' | ') || '-';
        }
        case 'glassware': {
            const parts = [];
            if (p.standardRef && ISO_GLASSWARE_CLASS_A_LIMITS[p.standardRef]) parts.push(ISO_GLASSWARE_CLASS_A_LIMITS[p.standardRef].label);
            if (p.maxToleranceMl !== null && p.maxToleranceMl !== undefined && p.maxToleranceMl !== '') parts.push(`Tolleranza ≤ ± ${p.maxToleranceMl} mL`);
            const effGlass = resolveBudgetDrivenThreshold(profile);
            if (effGlass.mode === 'methods') {
                if (Number.isFinite(effGlass.uLimitK1)) {
                    const namesShort = effGlass.validMethods.map(m => m.name).join(', ');
                    parts.push(`Budget u_rel ≤ ${effGlass.uLimitK1.toFixed(2)}% (${effGlass.fractionShort} · da: ${namesShort})`);
                } else {
                    parts.push('Budget metodo da verificare');
                }
            }
            return parts.join(' | ') || '-';
        }
        case 'instrument': {
            const unit = p.unit ? ` ${p.unit}` : '';
            const parts = [];
            if (p.ema !== null && p.ema !== undefined && p.ema !== '') parts.push(`EMA = ± ${p.ema}${unit}`);
            if (p.minTur) parts.push(`TUR min ≥ ${p.minTur} (con correzione)`);
            return parts.join(' | ') || '-';
        }
        case 'crm': {
            const parts = [];
            const eff = resolveCrmEffectiveLimit(profile);
            if (eff.mode === 'methods') {
                if (Number.isFinite(eff.limit)) {
                    const namesShort = eff.validMethods.map(m => m.name).join(', ');
                    parts.push(`U_rel,CRM ≤ ${eff.limit}% (k=2 · da: ${namesShort})`);
                } else {
                    parts.push('Metodi collegati da verificare');
                }
            } else if (Number.isFinite(eff.limit)) {
                parts.push(`U_rel,CRM ≤ ${eff.limit}% (k=2 · manuale)`);
            }
            parts.push(p.requireIso17034 !== false ? 'Produttore ISO 17034 richiesto' : 'ISO 17034 non obbligatorio');
            return parts.join(' | ') || '-';
        }
        default:
            return '-';
    }
}

// =================================================================================
// MOTORE DI VALUTAZIONE CONFERMA METROLOGICA A 3 COLORI (ILAC-G8:09/2019)
// =================================================================================

function evaluateCalibrationAcceptability(asset, cert, profile, formalChecksInput = null, usageModeOverride = null) {
    const atlas = ensureCalibrationAtlas();
    const expiryStatus = evaluateCertificateExpiryStatus(cert, atlas.expiryWarningDays);
    const formal = {
        accreditedIssuer: formalChecksInput ? Boolean(formalChecksInput.accreditedIssuer) : true,
        siTraceability: formalChecksInput ? Boolean(formalChecksInput.siTraceability) : true,
        rangeCovered: formalChecksInput ? Boolean(formalChecksInput.rangeCovered) : true,
        validDate: formalChecksInput ? Boolean(formalChecksInput.validDate) : (expiryStatus.code !== 'expired' && cert?.statusOverride !== 'fuori_servizio')
    };

    const checks = [];
    let hasFail = false;
    let hasGuard = false;

    const addCheck = (name, measuredText, limitText, outcome, detail) => {
        checks.push({ name, measuredText, limitText, outcome, detail });
        if (outcome === 'fail') hasFail = true;
        else if (outcome === 'guard') hasGuard = true;
    };

    // 1. Validità temporale / stato del certificato
    if (expiryStatus.code === 'expired' || cert?.statusOverride === 'fuori_servizio') {
        addCheck(
            'Validità temporale certificato',
            expiryStatus.label,
            'Certificato in corso di validità',
            'fail',
            'Il certificato risulta scaduto o lo strumento è marcato fuori servizio.'
        );
    } else if (!formal.validDate) {
        addCheck(
            'Validità temporale certificato',
            expiryStatus.label,
            'Confermata dal verificatore',
            'guard',
            'La spunta di validità temporale non è stata confermata.'
        );
    } else {
        addCheck(
            'Validità temporale certificato',
            expiryStatus.label,
            'Certificato valido',
            'pass',
            'Certificato in corso di validità alla data della verifica.'
        );
    }

    // 2. Controlli formali documentali (ISO/IEC 17025 §6.4 / §6.5)
    const isCrm = asset.category === 'crm';
    const issuerRequired = isCrm ? (profile?.params?.requireIso17034 !== false) : true;
    const issuerLabel = isCrm ? 'Produttore accreditato ISO 17034' : 'Ente taratura accreditato (ACCREDIA / ILAC-MRA)';
    if (issuerRequired && !formal.accreditedIssuer) {
        addCheck(issuerLabel, 'Non confermato', 'Richiesto (o giustificato)', 'guard', 'Documentare la qualifica alternativa del fornitore/centro.');
    }
    if (!formal.siTraceability) {
        addCheck('Riferibilità metrologica (catena SI)', 'Non confermata', 'Dichiarata sul certificato', 'guard', 'Verificare la catena di riferibilità metrologica.');
    }
    if (!formal.rangeCovered) {
        addCheck('Copertura campo di misura d\'uso', 'Non confermata', 'Campo tarato ≥ campo d\'uso', 'guard', 'Limitare l\'uso dello strumento al solo campo effettivamente tarato.');
    }

    if (!profile || !profile.params) {
        addCheck(
            'Profilo di accettabilità',
            'Nessun profilo selezionato',
            'Selezionare un profilo',
            'guard',
            'Seleziona un Profilo di Accettabilità per eseguire i controlli numerici.'
        );
    } else {
        const p = profile.params;
        const m = cert?.metrology || {};

        // --- BILANCE (EURAMET cg-18 + pesata operativa + opzionali) ---
        if (asset.category === 'balance') {
            const wOp = Number(p.minOpWeight);
            const effBal = resolveBudgetDrivenThreshold(profile);
            const maxRel = effBal.mode === 'methods' ? effBal.ULimitK2 : Number(p.maxRelUncertaintyPercent);
            const minCert = m.minWeight !== null && m.minWeight !== '' && m.minWeight !== undefined ? Number(m.minWeight) : NaN;
            const alpha = m.alpha !== null && m.alpha !== '' && m.alpha !== undefined ? Number(m.alpha) : NaN;
            const beta = m.beta !== null && m.beta !== '' && m.beta !== undefined ? Number(m.beta) : NaN;

            if (effBal.mode === 'methods') {
                if (effBal.missingMethods.length > 0) {
                    addCheck('Metodi collegati (bilancia)', `${effBal.missingMethods.length} metodo/i mancante/i`, 'Tutti presenti in libreria', 'guard', 'Aggiorna i metodi collegati nel profilo bilancia.');
                }
                if (effBal.invalidMethods.length > 0) {
                    addCheck('Target u_SNPA metodi collegati', `Mancante per: ${effBal.invalidMethods.map(im => im.name).join(', ')}`, 'u_SNPA / u_target > 0', 'guard', 'Imposta u_SNPA (%) nella Libreria Metodi.');
                }
                if (!Number.isFinite(maxRel) || maxRel <= 0) {
                    addCheck('Tolleranza U_gl(W_op) (budget metodo)', 'Impossibile calcolare la soglia', 'Collega almeno 1 metodo con u_SNPA %', 'guard', `Criterio non disponibile (${effBal.sourceDescription}).`);
                }
            }

            if (Number.isFinite(wOp) && wOp > 0) {
                if (!Number.isFinite(minCert)) {
                    addCheck('Pesata minima certificata (m_min)', 'Dato mancante', `≤ ${wOp} g`, 'guard', 'Inserisci m_min dal certificato della bilancia.');
                } else if (minCert <= wOp + 1e-12) {
                    addCheck('Pesata minima certificata (m_min)', `${minCert} g`, `≤ ${wOp} g (W_op)`, 'pass', 'La pesata operativa del laboratorio è superiore o uguale alla pesata minima certificata.');
                } else {
                    addCheck('Pesata minima certificata (m_min)', `${minCert} g`, `≤ ${wOp} g (W_op)`, 'fail', `m_min del certificato (${minCert} g) supera la pesata operativa richiesta (${wOp} g).`);
                }

                if (Number.isFinite(maxRel) && maxRel > 0) {
                    const limTxt = effBal.mode === 'methods'
                        ? `≤ ${maxRel.toFixed(2)}% (k=2 · ${effBal.sourceDescription})`
                        : `≤ ${maxRel}%`;
                    if (!Number.isFinite(alpha) || !Number.isFinite(beta)) {
                        addCheck('Incertezza globale alla pesata operativa', 'α_gl / β_gl mancanti', limTxt, 'guard', 'Completa α_gl e β_gl dal certificato EURAMET cg-18.');
                    } else {
                        const ugl = alpha + beta * wOp;
                        const uglRelPct = (ugl / wOp) * 100;
                        const outcome = uglRelPct <= maxRel + 1e-12 ? 'pass' : 'fail';
                        addCheck(
                            `Incertezza relativa U_gl(W_op=${wOp} g)`,
                            `${uglRelPct.toFixed(4)}% (U_gl = ${(ugl * 1000).toFixed(4)} mg)`,
                            limTxt,
                            outcome,
                            outcome === 'pass'
                                ? (effBal.mode === 'methods'
                                    ? `L'incertezza alla pesata operativa rispetta la soglia ${effBal.fractionLabel} del metodo.`
                                    : 'L\'incertezza globale in uso alla pesata operativa rispetta il requisito.')
                                : `L'incertezza relativa alla pesata operativa (${uglRelPct.toFixed(4)}%) supera il limite (${maxRel.toFixed(2)}%).`
                        );
                    }
                }
            }

            // Controllo opzionale |E|max + Umax <= EMA (mg)
            const emaMg = p.maxErrorPlusU_mg !== null && p.maxErrorPlusU_mg !== '' && p.maxErrorPlusU_mg !== undefined ? Number(p.maxErrorPlusU_mg) : NaN;
            const errMg = m.maxErrorMg !== null && m.maxErrorMg !== '' && m.maxErrorMg !== undefined ? Math.abs(Number(m.maxErrorMg)) : NaN;
            const uncMg = m.maxUncertaintyMg !== null && m.maxUncertaintyMg !== '' && m.maxUncertaintyMg !== undefined ? Math.abs(Number(m.maxUncertaintyMg)) : NaN;
            if (Number.isFinite(emaMg) && emaMg > 0) {
                if (!Number.isFinite(errMg) || !Number.isFinite(uncMg)) {
                    addCheck('Errore max + Incertezza (opzionale)', 'Dati |E| o U non inseriti', `|E|+U ≤ ${emaMg} mg`, 'guard', 'Profilo prevede il controllo opzionale su |E| e U in mg: compila i campi nel certificato.');
                } else {
                    const sumMg = errMg + uncMg;
                    if (sumMg <= emaMg + 1e-12) {
                        addCheck('Errore max + Incertezza (ILAC-G8)', `|E|=${errMg} + U=${uncMg} = ${sumMg.toFixed(4)} mg`, `≤ ${emaMg} mg`, 'pass', 'Conforme entro fascia di guardia w = U.');
                    } else if (errMg <= emaMg + 1e-12) {
                        addCheck('Errore max + Incertezza (ILAC-G8)', `|E|=${errMg} + U=${uncMg} = ${sumMg.toFixed(4)} mg`, `≤ ${emaMg} mg`, 'guard', 'Zona di guardia ILAC-G8: |E| ≤ EMA ma |E|+U > EMA.');
                    } else {
                        addCheck('Errore max + Incertezza (ILAC-G8)', `|E|=${errMg} mg (U=${uncMg} mg)`, `≤ ${emaMg} mg`, 'fail', 'Errore massimo rilevato superiore all\'EMA.');
                    }
                }
            }

            // Controlli opzionali soglia su alpha_gl (mg) e beta_gl
            const maxAlphaMg = p.maxAlpha_mg !== null && p.maxAlpha_mg !== '' && p.maxAlpha_mg !== undefined ? Number(p.maxAlpha_mg) : NaN;
            if (Number.isFinite(maxAlphaMg) && maxAlphaMg > 0 && Number.isFinite(alpha)) {
                const alphaMg = alpha * 1000;
                addCheck(
                    'Soglia di deriva su α_gl (opzionale)',
                    `${alphaMg.toFixed(4)} mg`,
                    `≤ ${maxAlphaMg} mg`,
                    alphaMg <= maxAlphaMg + 1e-12 ? 'pass' : 'fail',
                    alphaMg <= maxAlphaMg + 1e-12 ? 'Coefficiente α_gl nella soglia storica.' : 'Coefficiente α_gl superiore alla soglia di deriva.'
                );
            }
            const maxBeta = p.maxBeta !== null && p.maxBeta !== '' && p.maxBeta !== undefined ? Number(p.maxBeta) : NaN;
            if (Number.isFinite(maxBeta) && maxBeta > 0 && Number.isFinite(beta)) {
                addCheck(
                    'Soglia di deriva su β_gl (opzionale)',
                    `${beta.toExponential(2)}`,
                    `≤ ${maxBeta.toExponential(2)}`,
                    beta <= maxBeta + 1e-15 ? 'pass' : 'fail',
                    beta <= maxBeta + 1e-15 ? 'Coefficiente β_gl nella soglia storica.' : 'Coefficiente β_gl superiore alla soglia di deriva.'
                );
            }
        }

        // --- PIPETTE (Soglia U rel % + ISO 8655-2:2022 opzionale) ---
        if (asset.category === 'pipette') {
            const pts = Array.isArray(m.calibrationPoints) ? m.calibrationPoints.filter(pt => Number(pt.volume) > 0) : [];
            if (pts.length === 0) {
                addCheck('Punti di taratura pipetta', 'Nessun punto registrato', 'Almeno 1 punto valido', 'guard', 'Registra i punti di taratura della pipetta prima della verifica.');
            } else {
                const sortedPts = [...pts].sort((a, b) => Number(a.volume) - Number(b.volume));
                const maxVolPoint = sortedPts[sortedPts.length - 1];
                const nominalVolMl = Number(m.nominalVolumeMl) > 0 ? Number(m.nominalVolumeMl) : Number(maxVolPoint.volume);
                const channelType = m.channelType || p.channelType || 'single';

                const effPip = resolveBudgetDrivenThreshold(profile);
                const maxUAll = effPip.mode === 'methods'
                    ? effPip.ULimitK2
                    : (p.maxURelPercent !== null && p.maxURelPercent !== '' && p.maxURelPercent !== undefined ? Number(p.maxURelPercent) : NaN);
                const maxUNom = p.maxURelNominalPercent !== null && p.maxURelNominalPercent !== '' && p.maxURelNominalPercent !== undefined ? Number(p.maxURelNominalPercent) : NaN;

                if (effPip.mode === 'methods') {
                    if (effPip.missingMethods.length > 0) {
                        addCheck('Metodi collegati (pipetta)', `${effPip.missingMethods.length} metodo/i mancante/i`, 'Tutti presenti in libreria', 'guard', 'Aggiorna i metodi collegati nel profilo pipetta.');
                    }
                    if (effPip.invalidMethods.length > 0) {
                        addCheck('Target u_SNPA metodi collegati', `Mancante per: ${effPip.invalidMethods.map(im => im.name).join(', ')}`, 'u_SNPA / u_target > 0', 'guard', 'Imposta u_SNPA (%) nella Libreria Metodi.');
                    }
                    if (!Number.isFinite(maxUAll) || maxUAll <= 0) {
                        addCheck('Incertezza relativa U_rel max (budget metodo)', 'Impossibile calcolare la soglia', 'Collega almeno 1 metodo con u_SNPA %', 'guard', `Criterio non disponibile (${effPip.sourceDescription}).`);
                    }
                }

                if (Number.isFinite(maxUAll) && maxUAll > 0) {
                    const worstPt = sortedPts.reduce((acc, cur) => (Number(cur.U_rel_percent) > Number(acc.U_rel_percent) ? cur : acc), sortedPts[0]);
                    const ok = Number(worstPt.U_rel_percent) <= maxUAll + 1e-12;
                    const limTxt = effPip.mode === 'methods'
                        ? `≤ ${maxUAll.toFixed(2)}% (k=2 · ${effPip.sourceDescription})`
                        : `≤ ${maxUAll}%`;
                    addCheck(
                        'Incertezza relativa U_rel max (tutti i punti)',
                        `${worstPt.U_rel_percent}% (a ${worstPt.volume} mL)`,
                        limTxt,
                        ok ? 'pass' : 'fail',
                        ok
                            ? (effPip.mode === 'methods'
                                ? `Tutti i punti rispettano la soglia ${effPip.fractionLabel} del metodo.`
                                : 'Tutti i punti di taratura rispettano il limite massimo di U_rel%.')
                            : `Il punto a ${worstPt.volume} mL (${worstPt.U_rel_percent}%) supera il limite ${maxUAll.toFixed(2)}%.`
                    );
                }

                if (effPip.mode !== 'methods' && Number.isFinite(maxUNom) && maxUNom > 0) {
                    const okNom = Number(maxVolPoint.U_rel_percent) <= maxUNom + 1e-12;
                    addCheck(
                        `Incertezza relativa al volume nominale (${maxVolPoint.volume} mL)`,
                        `${maxVolPoint.U_rel_percent}%`,
                        `≤ ${maxUNom}%`,
                        okNom ? 'pass' : 'fail',
                        okNom ? 'Incertezza al volume nominale conforme al budget di metodo.' : `U_rel al volume nominale (${maxVolPoint.U_rel_percent}%) supera il limite ${maxUNom}%.`
                    );
                }

                // Controllo opzionale ISO 8655-2:2022 (se attivo nel profilo)
                if (p.checkIso8655) {
                    const hasAnyIsoData = sortedPts.some(pt =>
                        (pt.sysErrorPercent !== null && pt.sysErrorPercent !== undefined && pt.sysErrorPercent !== '')
                        || (pt.randErrorPercent !== null && pt.randErrorPercent !== undefined && pt.randErrorPercent !== '')
                    );
                    if (!hasAnyIsoData) {
                        addCheck(
                            `Conformità ISO 8655-2:2022 (${channelType === 'multi' ? 'Multicanale' : 'Monocanale'})`,
                            'e_s% / CV% non inseriti',
                            'Limiti ISO 8655-2:2022',
                            'guard',
                            'Per il controllo completo ISO 8655-2:2022 inserisci errore sistematico (e_s%) e ripetibilità (CV%) nei punti della pipetta, oppure usa il profilo "Solo soglia U rel %".'
                        );
                    } else {
                        sortedPts.forEach(pt => {
                            const lim = getIso8655LimitsForPipettePoint(nominalVolMl, pt.volume, channelType);
                            if (!lim) return;
                            if (pt.sysErrorPercent !== null && pt.sysErrorPercent !== undefined && pt.sysErrorPercent !== '') {
                                const es = Math.abs(Number(pt.sysErrorPercent));
                                const okEs = es <= lim.sysPct + 1e-9;
                                addCheck(
                                    `ISO 8655-2 Errore sistematico |e_s| (${pt.volume} mL)`,
                                    `${es.toFixed(2)}%`,
                                    `≤ ${lim.sysPct.toFixed(2)}% (nom. ${lim.matchedNominalMl} mL)`,
                                    okEs ? 'pass' : 'fail',
                                    okEs ? 'Errore sistematico entro i limiti ISO 8655-2:2022.' : 'Errore sistematico fuori specifica ISO 8655-2:2022.'
                                );
                            }
                            if (pt.randErrorPercent !== null && pt.randErrorPercent !== undefined && pt.randErrorPercent !== '') {
                                const cv = Math.abs(Number(pt.randErrorPercent));
                                const okCv = cv <= lim.randPct + 1e-9;
                                addCheck(
                                    `ISO 8655-2 Errore casuale CV (${pt.volume} mL)`,
                                    `${cv.toFixed(2)}%`,
                                    `≤ ${lim.randPct.toFixed(2)}% (nom. ${lim.matchedNominalMl} mL)`,
                                    okCv ? 'pass' : 'fail',
                                    okCv ? 'Ripetibilità entro i limiti ISO 8655-2:2022.' : 'Ripetibilità fuori specifica ISO 8655-2:2022.'
                                );
                            }
                        });
                    }
                }
            }
        }

        // --- VETRERIA (ISO 1042 / ISO 4788 / ISO 648, personalizzata o budget metodo) ---
        if (asset.category === 'glassware') {
            const vol = m.volume !== null && m.volume !== '' && m.volume !== undefined ? Number(m.volume) : NaN;
            const tol = m.tolerance !== null && m.tolerance !== '' && m.tolerance !== undefined ? Math.abs(Number(m.tolerance)) : NaN;
            let limitMl = p.maxToleranceMl !== null && p.maxToleranceMl !== '' && p.maxToleranceMl !== undefined ? Number(p.maxToleranceMl) : NaN;
            let limitSource = 'Limite personalizzato';

            if (!Number.isFinite(limitMl) && p.standardRef && Number.isFinite(vol)) {
                const isoLook = getIsoGlasswareToleranceMl(p.standardRef, vol);
                if (isoLook) {
                    limitMl = isoLook.limitMl;
                    limitSource = isoLook.specLabel;
                }
            }

            const effGlass = resolveBudgetDrivenThreshold(profile);
            const hasIsoOrManual = Boolean(p.standardRef) || (p.maxToleranceMl !== null && p.maxToleranceMl !== '' && p.maxToleranceMl !== undefined);

            if (!Number.isFinite(vol) || !Number.isFinite(tol)) {
                addCheck('Tolleranza volumetrica vetreria', 'Volume o tolleranza mancanti', 'Conforme a Classe A / Budget', 'guard', 'Completa Volume e Tolleranza nel certificato della vetreria.');
            } else {
                if (hasIsoOrManual) {
                    if (!Number.isFinite(limitMl)) {
                        addCheck('Tolleranza volumetrica vetreria', `± ${tol} mL (${vol} mL)`, `Volume ${vol} mL non in tabella ${p.standardRef || 'ISO'}`, 'guard', 'Inserisci una tolleranza massima personalizzata nel profilo per questo volume.');
                    } else {
                        const ok = tol <= limitMl + 1e-12;
                        addCheck(
                            `Tolleranza volumetrica (${vol} mL)`,
                            `± ${tol} mL`,
                            `≤ ± ${limitMl} mL (${limitSource})`,
                            ok ? 'pass' : 'fail',
                            ok ? 'La tolleranza dichiarata rispetta i requisiti di Classe A.' : `La tolleranza ± ${tol} mL supera il limite ± ${limitMl} mL.`
                        );
                    }
                }

                if (effGlass.mode === 'methods') {
                    if (effGlass.missingMethods.length > 0) {
                        addCheck('Metodi collegati (vetreria)', `${effGlass.missingMethods.length} metodo/i mancante/i`, 'Tutti presenti in libreria', 'guard', 'Aggiorna i metodi collegati nel profilo vetreria.');
                    }
                    if (effGlass.invalidMethods.length > 0) {
                        addCheck('Target u_SNPA metodi collegati', `Mancante per: ${effGlass.invalidMethods.map(im => im.name).join(', ')}`, 'u_SNPA / u_target > 0', 'guard', 'Imposta u_SNPA (%) nella Libreria Metodi per usare la soglia dal budget.');
                    }
                    if (Number.isFinite(effGlass.uLimitK1) && effGlass.uLimitK1 > 0 && vol > 0) {
                        const uGlassK1Pct = (tol / (vol * Math.sqrt(3))) * 100;
                        const maxTolBudgetMl = vol * (effGlass.uLimitK1 / 100) * Math.sqrt(3);
                        const okBudget = uGlassK1Pct <= effGlass.uLimitK1 + 1e-12;
                        addCheck(
                            `Coerenza Budget Metodo (vetreria ${vol} mL)`,
                            `u = ${uGlassK1Pct.toFixed(3)}% (± ${tol} mL)`,
                            `≤ ${effGlass.uLimitK1.toFixed(2)}% (± ${maxTolBudgetMl.toFixed(3)} mL · ${effGlass.sourceDescription})`,
                            okBudget ? 'pass' : 'fail',
                            okBudget
                                ? `L'incertezza tipo rettangolare della vetreria rientra nella frazione ${effGlass.fractionLabel} del metodo.`
                                : `L'incertezza tipo della vetreria (${uGlassK1Pct.toFixed(3)}%) supera ${effGlass.fractionLabel} (${effGlass.uLimitK1.toFixed(2)}%).`
                        );
                    } else if (!Number.isFinite(effGlass.uLimitK1)) {
                        addCheck('Coerenza Budget Metodo (vetreria)', 'Soglia budget non calcolabile', 'Collega metodo con u_SNPA %', 'guard', `Criterio non disponibile (${effGlass.sourceDescription}).`);
                    }
                }
            }
        }

        // --- ALTRI STRUMENTI (Termometri, Igrometri, pHmetri, Cronometri... — ILAC-G8 a 3 colori) ---
        if (asset.category === 'instrument') {
            const ema = p.ema !== null && p.ema !== '' && p.ema !== undefined ? Math.abs(Number(p.ema)) : NaN;
            const minTur = Number(p.minTur) > 0 ? Number(p.minTur) : 3;
            const unit = m.unit || p.unit || '';
            const uLabel = unit ? ` ${unit}` : '';
            const usageMode = usageModeOverride || m.usageMode || p.defaultUsageMode || 'without_correction';
            const errAbs = m.maxError !== null && m.maxError !== '' && m.maxError !== undefined ? Math.abs(Number(m.maxError)) : NaN;
            const uncAbs = m.maxUncertainty !== null && m.maxUncertainty !== '' && m.maxUncertainty !== undefined ? Math.abs(Number(m.maxUncertainty)) : NaN;

            if (!Number.isFinite(ema) || ema <= 0) {
                addCheck('Errore Massimo Ammesso (EMA)', 'EMA non definito nel profilo', 'EMA > 0', 'guard', 'Imposta l\'EMA nel profilo di accettabilità.');
            } else if (usageMode === 'with_correction') {
                // Uso applicando la correzione: l'errore sistematico è compensato, si verifica U <= EMA e rapporto TUR = EMA / U >= minTur
                if (!Number.isFinite(uncAbs)) {
                    addCheck('Incertezza di taratura (uso con correzione)', 'U_max mancante', `U ≤ ${ema}${uLabel} (TUR ≥ ${minTur})`, 'guard', 'Inserisci l\'incertezza numerica U_max nel certificato.');
                } else {
                    const tur = uncAbs > 0 ? (ema / uncAbs) : Infinity;
                    const turTxt = Number.isFinite(tur) ? tur.toFixed(2) : '∞';
                    if (uncAbs > ema + 1e-12) {
                        addCheck('Conferma ILAC-G8 (uso con correzione)', `U_max = ${uncAbs}${uLabel} (TUR = ${turTxt})`, `U ≤ ${ema}${uLabel}`, 'fail', 'Anche applicando la correzione, l\'incertezza del certificato supera l\'EMA.');
                    } else if (tur < minTur - 1e-9) {
                        addCheck('Conferma ILAC-G8 (uso con correzione)', `U_max = ${uncAbs}${uLabel} (TUR = ${turTxt})`, `U ≤ ${ema}${uLabel} e TUR ≥ ${minTur}`, 'guard', `Uso ammesso con riserva: U ≤ EMA ma rapporto di capacità TUR (${turTxt}) < ${minTur}. Annotare l'obbligo di applicare la correzione.`);
                    } else {
                        addCheck('Conferma ILAC-G8 (uso con correzione)', `U_max = ${uncAbs}${uLabel} (TUR = ${turTxt})`, `U ≤ ${ema}${uLabel} e TUR ≥ ${minTur}`, 'pass', 'Strumento conforme applicando la correzione indicata sul certificato (TUR adeguato).');
                    }
                }
            } else {
                // Uso senza correzione (regola ILAC-G8 a 3 zone con fascia di guardia w = U)
                if (!Number.isFinite(errAbs) || !Number.isFinite(uncAbs)) {
                    addCheck('Conferma ILAC-G8 (|E|_max + U_max ≤ EMA)', '|E|_max o U_max mancanti', `≤ ${ema}${uLabel}`, 'guard', 'Inserisci Errore massimo rilevato |E|_max e Incertezza massima U_max nel certificato per calcolare la conformità.');
                } else {
                    const sum = errAbs + uncAbs;
                    const sumStr = Number(sum.toPrecision(6));
                    if (sum <= ema + 1e-12) {
                        addCheck(
                            'Conferma ILAC-G8 (uso senza correzione)',
                            `|E|=${errAbs} + U=${uncAbs} = ${sumStr}${uLabel}`,
                            `≤ ${ema}${uLabel} (EMA)`,
                            'pass',
                            'Conforme entro fascia di guardia w = U (rischio di falsa accettazione < 2,5%).'
                        );
                    } else if (errAbs <= ema + 1e-12) {
                        addCheck(
                            'Conferma ILAC-G8 (uso senza correzione)',
                            `|E|=${errAbs} + U=${uncAbs} = ${sumStr}${uLabel}`,
                            `≤ ${ema}${uLabel} (EMA)`,
                            'guard',
                            'ZONA DI GUARDIA ILAC-G8: |E| ≤ EMA ma |E| + U > EMA. Valutare uso con correzione, declassamento o nuova taratura.'
                        );
                    } else {
                        addCheck(
                            'Conferma ILAC-G8 (uso senza correzione)',
                            `|E|=${errAbs}${uLabel} (U=${uncAbs}${uLabel})`,
                            `≤ ${ema}${uLabel} (EMA)`,
                            'fail',
                            `NON CONFORME: l'errore massimo rilevato (${errAbs}${uLabel}) supera l'EMA (${ema}${uLabel}). Segregare lo strumento o valutare aggiustamento/uso con correzione.`
                        );
                    }
                }
            }
        }

        // --- MATERIALI CRM (ISO 17034 + U_rel,CRM k=2 <= soglia da metodi o manuale su 1 o N componenti) ---
        if (asset.category === 'crm') {
            const effCrm = resolveCrmEffectiveLimit(profile);
            const maxRelCrm = effCrm.limit;
            const limitLabel = Number.isFinite(maxRelCrm) && maxRelCrm > 0
                ? (effCrm.mode === 'methods' ? `≤ ${maxRelCrm}% (k=2 · ${effCrm.sourceDescription})` : `≤ ${maxRelCrm}% (k=2)`)
                : 'Limite U_rel non definito';
            const comps = typeof getNormalizedCrmComponents === 'function' ? getNormalizedCrmComponents(m) : [];

            if (effCrm.mode === 'methods' && effCrm.missingMethods.length > 0) {
                addCheck(
                    'Metodi collegati in libreria',
                    `${effCrm.missingMethods.length} metodo/i mancante/i: ${effCrm.missingMethods.join(', ')}`,
                    'Tutti i metodi presenti',
                    'guard',
                    'Uno o più metodi collegati al profilo non sono più presenti nella Libreria Metodi. Aggiorna il profilo CRM.'
                );
            }

            if (effCrm.mode === 'methods' && effCrm.invalidMethods.length > 0) {
                addCheck(
                    'Valore u_rif_perc in libreria metodi',
                    `Mancante o ≤ 0 per: ${effCrm.invalidMethods.map(im => im.name).join(', ')}`,
                    'u_rif_perc > 0',
                    'guard',
                    'Completa il valore u_rif_perc nella Libreria Metodi per applicare il controllo automatico.'
                );
            }

            if (!Number.isFinite(maxRelCrm) || maxRelCrm <= 0) {
                addCheck(
                    'Incertezza relativa CRM (U_rel% a k=2)',
                    'Impossibile calcolare il limite',
                    effCrm.mode === 'methods' ? 'Collega almeno 1 metodo valido' : 'Imposta soglia manuale > 0',
                    'guard',
                    `Criterio non disponibile (${effCrm.sourceDescription}).`
                );
            } else {
                const formatURelTxt = (norm, c) => {
                    const base = `${norm.uRelK2Pct.toFixed(3)}%`;
                    const rawNote = norm.normalized
                        ? ` [k=2, da ${norm.uRelRawPct.toFixed(3)}% a k=${norm.kCert}]`
                        : '';
                    return `${base}${rawNote} (${c.uncertainty} / ${c.nominalValue} ${c.unit || m.unit || ''})`;
                };

                if (comps.length === 0) {
                    addCheck('Incertezza relativa CRM (U_rel% a k=2)', 'Valore o incertezza mancanti', limitLabel, 'guard', 'Completa Valore certificato e Incertezza (±) nel certificato CRM.');
                } else if (comps.length === 1) {
                    const c = comps[0];
                    const norm = normalizeCrmRelativeUncertaintyPercent(c, m);
                    if (!norm) {
                        addCheck('Incertezza relativa CRM (U_rel% a k=2)', 'Valore o incertezza mancanti', limitLabel, 'guard', 'Completa Valore certificato e Incertezza (±) nel certificato CRM.');
                    } else {
                        const ok = norm.uRelK2Pct <= maxRelCrm + 1e-12;
                        const compLabel = (c.name && c.name !== 'Componente certificato') ? ` (${c.name})` : '';
                        const kNote = norm.normalized ? ` Normalizzata a k=2 dal valore sul certificato (k=${norm.kCert}).` : '';
                        const srcNote = effCrm.mode === 'methods' ? ` Limite ricavato dal ${effCrm.sourceDescription}.` : '';
                        addCheck(
                            `Incertezza relativa certificata CRM${compLabel}`,
                            formatURelTxt(norm, c),
                            limitLabel,
                            ok ? 'pass' : 'fail',
                            (ok
                                ? 'Incertezza relativa del CRM (k=2) compatibile con il budget del metodo.'
                                : `Incertezza relativa CRM a k=2 (${norm.uRelK2Pct.toFixed(3)}%) superiore al limite (${maxRelCrm}%).`) + kNote + srcNote
                        );
                    }
                } else {
                    const evaluated = comps.map((c, idx) => {
                        const norm = normalizeCrmRelativeUncertaintyPercent(c, m);
                        const valid = norm !== null;
                        const uRelPct = valid ? norm.uRelK2Pct : null;
                        const ok = valid ? (uRelPct <= maxRelCrm + 1e-12) : null;
                        return { idx: idx + 1, comp: c, valid, norm, uRelPct, ok };
                    });
                    const validItems = evaluated.filter(e => e.valid);
                    const failedItems = evaluated.filter(e => e.valid && !e.ok);
                    const incompleteItems = evaluated.filter(e => !e.valid);
                    const passedCount = validItems.length - failedItems.length;

                    let worstItem = null;
                    let minURel = Infinity;
                    for (const it of validItems) {
                        if (it.uRelPct < minURel) minURel = it.uRelPct;
                        if (!worstItem || it.uRelPct > worstItem.uRelPct) worstItem = it;
                    }

                    const kAnyNorm = validItems.some(it => it.norm?.normalized);
                    const kNote = kAnyNorm ? ` (valori riportati a k=2 dal certificato k=${validItems[0].norm.kCert})` : '';
                    const globalOutcome = failedItems.length > 0 ? 'fail' : (incompleteItems.length > 0 ? 'guard' : 'pass');
                    const measuredSummary = worstItem
                        ? `Max ${worstItem.uRelPct.toFixed(3)}% (${worstItem.comp.name}) · Range ${minURel.toFixed(3)}%–${worstItem.uRelPct.toFixed(3)}%${kAnyNorm ? ' [k=2]' : ''}`
                        : 'Valori incompleti';
                    const detailSummary = failedItems.length > 0
                        ? `${failedItems.length} componenti su ${comps.length} superano il limite U_rel ≤ ${maxRelCrm}% (${passedCount} conformi${incompleteItems.length ? `, ${incompleteItems.length} incompleti` : ''})${kNote}.`
                        : (incompleteItems.length > 0
                            ? `${passedCount}/${comps.length} componenti conformi, ma ${incompleteItems.length} hanno valore o incertezza mancanti${kNote}.`
                            : `Tutti i ${comps.length} componenti certificati rispettano U_rel ≤ ${maxRelCrm}%${kNote}.`);

                    addCheck(
                        `Incertezza relativa CRM multi-componente (${comps.length} analiti)`,
                        measuredSummary,
                        limitLabel,
                        globalOutcome,
                        detailSummary
                    );

                    // Elenca esplicitamente eventuali componenti fuori limite o incompleti (fino a 15 righe di dettaglio)
                    const issues = [...failedItems, ...incompleteItems];
                    issues.slice(0, 15).forEach(it => {
                        if (!it.valid) {
                            addCheck(
                                `Componente #${it.idx}: ${it.comp.name}`,
                                'Dato mancante',
                                limitLabel,
                                'guard',
                                'Valore certificato o incertezza non compilati.'
                            );
                        } else {
                            const extraK = it.norm?.normalized ? ` [k=2, da ${it.norm.uRelRawPct.toFixed(3)}% a k=${it.norm.kCert}]` : '';
                            addCheck(
                                `Componente #${it.idx}: ${it.comp.name}`,
                                `${it.uRelPct.toFixed(3)}%${extraK} (${it.comp.uncertainty} / ${it.comp.nominalValue} ${it.comp.unit || ''})`,
                                limitLabel,
                                'fail',
                                `Supera il limite del profilo (${maxRelCrm}%).`
                            );
                        }
                    });
                    if (issues.length > 15) {
                        addCheck(
                            `Altri ${issues.length - 15} componenti con anomalie`,
                            `${issues.length} anomalie totali`,
                            limitLabel,
                            failedItems.length > 0 ? 'fail' : 'guard',
                            'Consulta la tabella completa dei componenti o il Verbale PDF per l\'elenco integrale.'
                        );
                    }
                }
            }
        }
    }

    const effCrmFinal = asset.category === 'crm' && profile ? resolveCrmEffectiveLimit(profile) : null;

    let status = 'conforme';
    let statusLabel = 'Conforme (Idoneo)';
    if (hasFail) {
        status = 'non_conforme';
        statusLabel = 'Non Conforme (Fuori specifica)';
    } else if (hasGuard) {
        status = 'con_riserva';
        statusLabel = 'Con Riserva (Zona di guardia)';
    }

    return {
        status,
        statusLabel,
        decisionRule: 'ILAC-G8:09/2019 (3 zone, fascia di guardia w = U)',
        formalChecks: formal,
        checks,
        profileId: profile?.id || null,
        profileName: profile?.name || 'Nessun profilo',
        sourceRef: profile?.sourceRef || '',
        effectiveCrmLimit: effCrmFinal && Number.isFinite(effCrmFinal.limit) ? effCrmFinal.limit : null,
        effectiveCrmLimitSource: effCrmFinal ? effCrmFinal.fullSummary : null,
        crmLimitMode: effCrmFinal ? effCrmFinal.mode : null
    };
}

function renderAcceptabilityBadgeHTML(acceptabilityCheck) {
    const st = acceptabilityCheck?.status || 'da_verificare';
    const map = {
        conforme: { cls: 'atlas-acc-pass', label: 'Accettabilità: Conforme' },
        con_riserva: { cls: 'atlas-acc-guard', label: 'Accettabilità: Con riserva' },
        non_conforme: { cls: 'atlas-acc-fail', label: 'Accettabilità: Non conforme' },
        da_verificare: { cls: 'atlas-acc-pending', label: 'Accettabilità: Da verificare' }
    };
    const cfg = map[st] || map.da_verificare;
    return `<div><span class="atlas-acc-badge ${cfg.cls}">${escapeHtml(cfg.label)}</span></div>`;
}

function formatAcceptabilityStatusLabel(status) {
    return {
        conforme: 'Conforme (Idoneo)',
        con_riserva: 'Con Riserva (Zona di guardia)',
        non_conforme: 'Non Conforme (Fuori specifica)',
        da_verificare: 'Da verificare'
    }[status] || 'Da verificare';
}

// =================================================================================
// GESTIONE CATALOGO PROFILI DI ACCETTABILITÀ (TABELLA CENTRALE DEL LABORATORIO)
// =================================================================================

function buildBudgetMethodSectionHTML(category, params = {}) {
    const p = params || {};
    const linkedIds = Array.isArray(p.linkedMethodIds) ? p.linkedMethodIds : [];
    const limitMode = p.limitMode === 'methods' || (p.limitMode !== 'manual' && linkedIds.length > 0) ? 'methods' : 'manual';
    const budgetFraction = p.budgetFraction === 'third' ? 'third' : 'fifth';
    const methodsLib = getMethodsLibraryMapSafe();
    const methodEntries = Object.entries(methodsLib);

    const methodsCheckboxesHTML = methodEntries.length > 0
        ? methodEntries.map(([id, m]) => {
            const checked = linkedIds.includes(id) ? 'checked' : '';
            const perf = typeof getMethodPerformance === 'function' ? getMethodPerformance(id, m) : null;
            const uTarget = Number(perf?.uTargetSnpaPerc);
            const uTxt = Number.isFinite(uTarget) && uTarget > 0 ? `u_SNPA = ${uTarget}%` : 'u_SNPA n.d.';
            return `
                <label class="flex items-center justify-between gap-2 p-2 bg-white border border-indigo-100 rounded hover:bg-indigo-50 cursor-pointer text-xs">
                    <span class="flex items-center gap-2 min-w-0">
                        <input type="checkbox" class="h-4 w-4 crit-p-budget-method-chk" value="${escapeHtml(id)}" data-method-name="${escapeHtml(m?.name || id)}" data-u-target="${Number.isFinite(uTarget) && uTarget > 0 ? uTarget : ''}" ${checked}>
                        <span class="text-gray-800 truncate">${escapeHtml(m?.name || id)}</span>
                    </span>
                    <span class="font-mono font-semibold text-indigo-800 whitespace-nowrap">${uTxt}</span>
                </label>
            `;
        }).join('')
        : '<p class="text-xs text-gray-500 italic">Nessun metodo presente nella Libreria Metodi.</p>';

    const isGlassware = category === 'glassware';
    const modeLabel = isGlassware
        ? 'Verifica aggiuntiva rispetto al Budget del Metodo (opzionale)'
        : (category === 'balance' ? 'Origine soglia U_gl(W_op)/W_op (%) *' : 'Origine soglia U_rel % *');

    return `
        <div class="pt-3 border-t border-indigo-200 space-y-2.5" data-budget-category="${escapeHtml(category)}">
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
                <div>
                    <label for="crit-p-budget-mode" class="block text-xs font-medium text-gray-700">${modeLabel}</label>
                    <select id="crit-p-budget-mode" class="mt-1 w-full p-2 border border-gray-300 rounded text-sm bg-white">
                        <option value="manual" ${limitMode === 'manual' ? 'selected' : ''}>${isGlassware ? 'Solo norma ISO / tolleranza manuale' : 'Soglia manuale fissa (%)'}</option>
                        <option value="methods" ${limitMode === 'methods' ? 'selected' : ''}>${isGlassware ? 'Verifica anche con 1/5 o 1/3 u_target del metodo' : 'Derivata da 1/5 o 1/3 u_target di uno o più metodi'}</option>
                    </select>
                </div>
                <div id="crit-p-budget-fraction-wrap" class="${limitMode === 'methods' ? '' : 'hidden'}">
                    <label for="crit-p-budget-fraction" class="block text-xs font-medium text-gray-700">Quota del budget (u_target / u_SNPA)</label>
                    <select id="crit-p-budget-fraction" class="mt-1 w-full p-2 border border-gray-300 rounded text-sm bg-white">
                        <option value="fifth" ${budgetFraction === 'fifth' ? 'selected' : ''}>1/5 u_target — Contributo trascurabile (consigliato)</option>
                        <option value="third" ${budgetFraction === 'third' ? 'selected' : ''}>1/3 u_target — Limite massimo secondario</option>
                    </select>
                </div>
            </div>
            <div id="crit-p-budget-methods-wrap" class="${limitMode === 'methods' ? '' : 'hidden'} space-y-2">
                <div class="text-xs font-medium text-gray-700">
                    Seleziona i metodi associati (verrà applicata la soglia del metodo con <code>u_SNPA / u_target</code> più severo):
                </div>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-1.5 max-h-44 overflow-y-auto p-1">
                    ${methodsCheckboxesHTML}
                </div>
                <div id="crit-p-budget-preview" class="text-xs text-indigo-900 bg-white border border-indigo-200 rounded p-2"></div>
            </div>
        </div>
    `;
}

function buildCriteriaProfileParamsFieldsHTML(category, params = {}) {
    const p = params || {};
    const linkedIds = Array.isArray(p.linkedMethodIds) ? p.linkedMethodIds : [];
    const budgetMode = p.limitMode === 'methods' || (p.limitMode !== 'manual' && linkedIds.length > 0) ? 'methods' : 'manual';

    switch (category) {
        case 'balance':
            return `
                <div class="p-3 bg-indigo-50 rounded-md border border-indigo-200 space-y-3">
                    <h4 class="text-xs font-semibold text-indigo-900 uppercase">Parametri Bilancia (Pesata Operativa + Budget Metodo + Opzionali)</h4>
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label class="block text-xs font-medium text-gray-700">Pesata Minima Operativa W_op (g) *</label>
                            <input type="number" step="any" id="crit-p-bal-wop" class="mt-1 w-full p-2 border border-gray-300 rounded text-sm bg-white" value="${p.minOpWeight ?? ''}" placeholder="Es: 0.05">
                        </div>
                        <div id="crit-p-budget-manual-wrap" class="${budgetMode === 'manual' ? '' : 'hidden'}">
                            <label class="block text-xs font-medium text-gray-700">Tolleranza max U_gl(W_op)/W_op (%) *</label>
                            <input type="number" step="any" id="crit-p-bal-urel" class="mt-1 w-full p-2 border border-gray-300 rounded text-sm bg-white" value="${p.maxRelUncertaintyPercent ?? ''}" placeholder="Es: 0.10 o 0.50">
                        </div>
                    </div>
                    ${buildBudgetMethodSectionHTML('balance', p)}
                    <div class="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-indigo-200">
                        <div>
                            <label class="block text-xs font-medium text-gray-700">EMA opzionale |E|+U (mg)</label>
                            <input type="number" step="any" id="crit-p-bal-ema" class="mt-1 w-full p-2 border border-gray-300 rounded text-sm bg-white" value="${p.maxErrorPlusU_mg ?? ''}" placeholder="Opzionale">
                        </div>
                        <div>
                            <label class="block text-xs font-medium text-gray-700">Soglia deriva α_gl max (mg)</label>
                            <input type="number" step="any" id="crit-p-bal-alpha" class="mt-1 w-full p-2 border border-gray-300 rounded text-sm bg-white" value="${p.maxAlpha_mg ?? ''}" placeholder="Opzionale">
                        </div>
                        <div>
                            <label class="block text-xs font-medium text-gray-700">Soglia deriva β_gl max</label>
                            <input type="number" step="any" id="crit-p-bal-beta" class="mt-1 w-full p-2 border border-gray-300 rounded text-sm bg-white" value="${p.maxBeta ?? ''}" placeholder="Opzionale (es. 1e-5)">
                        </div>
                    </div>
                </div>
            `;
        case 'pipette':
            return `
                <div class="p-3 bg-indigo-50 rounded-md border border-indigo-200 space-y-3">
                    <h4 class="text-xs font-semibold text-indigo-900 uppercase">Parametri Pipetta (U rel % / Budget Metodo + ISO 8655-2:2022)</h4>
                    <div id="crit-p-budget-manual-wrap" class="grid grid-cols-1 md:grid-cols-2 gap-4 ${budgetMode === 'manual' ? '' : 'hidden'}">
                        <div>
                            <label class="block text-xs font-medium text-gray-700">U rel % max (al volume nominale)</label>
                            <input type="number" step="any" id="crit-p-pip-unom" class="mt-1 w-full p-2 border border-gray-300 rounded text-sm bg-white" value="${p.maxURelNominalPercent ?? ''}" placeholder="Es: 2.0">
                        </div>
                        <div>
                            <label class="block text-xs font-medium text-gray-700">U rel % max (su tutti i punti tarati)</label>
                            <input type="number" step="any" id="crit-p-pip-uall" class="mt-1 w-full p-2 border border-gray-300 rounded text-sm bg-white" value="${p.maxURelPercent ?? ''}" placeholder="Es: 5.0">
                        </div>
                    </div>
                    ${buildBudgetMethodSectionHTML('pipette', p)}
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4 items-center pt-2 border-t border-indigo-200">
                        <label class="flex items-center space-x-2 text-sm text-gray-800 cursor-pointer">
                            <input type="checkbox" id="crit-p-pip-iso" class="h-4 w-4" ${p.checkIso8655 ? 'checked' : ''}>
                            <span>Abilita controllo opzionale <strong>ISO 8655-2:2022</strong> (e_s% e CV%)</span>
                        </label>
                        <div>
                            <label class="block text-xs font-medium text-gray-700">Tipo pipetta ISO 8655-2</label>
                            <select id="crit-p-pip-ch" class="mt-1 w-full p-2 border border-gray-300 rounded text-sm bg-white">
                                <option value="single" ${p.channelType !== 'multi' ? 'selected' : ''}>Monocanale (Tabella 1)</option>
                                <option value="multi" ${p.channelType === 'multi' ? 'selected' : ''}>Multicanale (2× limiti monocanale)</option>
                            </select>
                        </div>
                    </div>
                </div>
            `;
        case 'glassware':
            return `
                <div class="p-3 bg-indigo-50 rounded-md border border-indigo-200 space-y-3">
                    <h4 class="text-xs font-semibold text-indigo-900 uppercase">Parametri Vetreria Volumetrica (Norma ISO + Budget Metodo)</h4>
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label class="block text-xs font-medium text-gray-700">Tabella ufficiale di riferimento</label>
                            <select id="crit-p-glass-std" class="mt-1 w-full p-2 border border-gray-300 rounded text-sm bg-white">
                                <option value="ISO_1042_A" ${p.standardRef === 'ISO_1042_A' ? 'selected' : ''}>Matracci Classe A (UNI EN ISO 1042)</option>
                                <option value="ISO_4788_A" ${p.standardRef === 'ISO_4788_A' ? 'selected' : ''}>Cilindri Graduati Classe A (UNI EN ISO 4788)</option>
                                <option value="ISO_648_A" ${p.standardRef === 'ISO_648_A' ? 'selected' : ''}>Pipette Tarate Classe A (UNI EN ISO 648)</option>
                                <option value="" ${!p.standardRef ? 'selected' : ''}>Nessuna tabella ISO (solo personalizzata o budget)</option>
                            </select>
                        </div>
                        <div>
                            <label class="block text-xs font-medium text-gray-700">Tolleranza max personalizzata (± mL, opz.)</label>
                            <input type="number" step="any" id="crit-p-glass-tol" class="mt-1 w-full p-2 border border-gray-300 rounded text-sm bg-white" value="${p.maxToleranceMl ?? ''}" placeholder="Lascia vuoto per tabella ISO">
                        </div>
                    </div>
                    ${buildBudgetMethodSectionHTML('glassware', p)}
                </div>
            `;
        case 'instrument':
            return `
                <div class="p-3 bg-indigo-50 rounded-md border border-indigo-200 space-y-3">
                    <h4 class="text-xs font-semibold text-indigo-900 uppercase">Parametri Strumento (ILAC-G8 a 3 colori)</h4>
                    <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                            <label class="block text-xs font-medium text-gray-700">Errore Massimo Ammesso (EMA ±) *</label>
                            <input type="number" step="any" id="crit-p-inst-ema" class="mt-1 w-full p-2 border border-gray-300 rounded text-sm bg-white" value="${p.ema ?? ''}" placeholder="Es: 1.0">
                        </div>
                        <div>
                            <label class="block text-xs font-medium text-gray-700">Unità di misura</label>
                            <input type="text" id="crit-p-inst-unit" class="mt-1 w-full p-2 border border-gray-300 rounded text-sm bg-white" value="${escapeHtml(p.unit || '')}" placeholder="Es: °C, %UR, pH, s">
                        </div>
                        <div>
                            <label class="block text-xs font-medium text-gray-700">Rapporto TUR minimo (uso corretto)</label>
                            <input type="number" step="any" id="crit-p-inst-tur" class="mt-1 w-full p-2 border border-gray-300 rounded text-sm bg-white" value="${p.minTur ?? 3}" placeholder="3">
                        </div>
                    </div>
                    <div>
                        <label class="block text-xs font-medium text-gray-700">Modalità d'uso predefinita</label>
                        <select id="crit-p-inst-mode" class="mt-1 w-full p-2 border border-gray-300 rounded text-sm bg-white">
                            <option value="without_correction" ${p.defaultUsageMode !== 'with_correction' ? 'selected' : ''}>Uso senza correzione (|E|_max + U_max ≤ EMA)</option>
                            <option value="with_correction" ${p.defaultUsageMode === 'with_correction' ? 'selected' : ''}>Uso applicando la correzione del certificato (U_max ≤ EMA, TUR ≥ min)</option>
                        </select>
                    </div>
                </div>
            `;
        case 'crm':
        default: {
            const linkedIds = Array.isArray(p.linkedMethodIds) ? p.linkedMethodIds : [];
            const limitMode = p.limitMode === 'methods' || (p.limitMode !== 'manual' && linkedIds.length > 0) ? 'methods' : 'manual';
            const methodsLib = getMethodsLibraryMapSafe();
            const methodEntries = Object.entries(methodsLib);
            const methodsCheckboxesHTML = methodEntries.length > 0
                ? methodEntries.map(([id, m]) => {
                    const checked = linkedIds.includes(id) ? 'checked' : '';
                    const uRif = Number(m?.u_rif_perc);
                    const uTxt = Number.isFinite(uRif) ? `${uRif}%` : 'n.d.';
                    return `
                        <label class="flex items-center justify-between gap-2 p-2 bg-white border border-indigo-100 rounded hover:bg-indigo-50 cursor-pointer text-xs">
                            <span class="flex items-center gap-2 min-w-0">
                                <input type="checkbox" class="h-4 w-4 crit-p-crm-method-chk" value="${escapeHtml(id)}" data-method-name="${escapeHtml(m?.name || id)}" data-u-rif="${Number.isFinite(uRif) ? uRif : ''}" ${checked}>
                                <span class="text-gray-800 truncate">${escapeHtml(m?.name || id)}</span>
                            </span>
                            <span class="font-mono font-semibold text-indigo-800 whitespace-nowrap">u_rif = ${uTxt}</span>
                        </label>
                    `;
                }).join('')
                : '<p class="text-xs text-gray-500 italic">Nessun metodo presente nella Libreria Metodi.</p>';

            const effPreview = resolveCrmEffectiveLimit({ category: 'crm', params: { ...p, limitMode, linkedMethodIds: linkedIds } });
            const previewText = effPreview.mode === 'methods'
                ? (Number.isFinite(effPreview.limit)
                    ? `Limite automatico applicato: <strong>≤ ${effPreview.limit}%</strong> (k=2 · ${escapeHtml(effPreview.sourceDescription)})`
                    : 'Seleziona almeno un metodo con u_rif_perc > 0 per calcolare il limite automatico.')
                : (Number.isFinite(effPreview.limit)
                    ? `Limite manuale applicato: <strong>≤ ${effPreview.limit}%</strong> (k=2)`
                    : 'Inserisci una soglia manuale > 0.');

            return `
                <div class="p-3 bg-indigo-50 rounded-md border border-indigo-200 space-y-3">
                    <h4 class="text-xs font-semibold text-indigo-900 uppercase">Parametri Materiale di Riferimento (CRM)</h4>
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                        <div>
                            <label for="crit-p-crm-mode" class="block text-xs font-medium text-gray-700">Origine del limite U_rel,CRM (a k=2) *</label>
                            <select id="crit-p-crm-mode" class="mt-1 w-full p-2 border border-gray-300 rounded text-sm bg-white">
                                <option value="manual" ${limitMode === 'manual' ? 'selected' : ''}>Soglia manuale fissa (%)</option>
                                <option value="methods" ${limitMode === 'methods' ? 'selected' : ''}>Collegata a uno o più metodi della Libreria</option>
                            </select>
                        </div>
                        <label class="flex items-center space-x-2 text-sm text-gray-800 cursor-pointer md:mt-6">
                            <input type="checkbox" id="crit-p-crm-iso" class="h-4 w-4" ${p.requireIso17034 !== false ? 'checked' : ''}>
                            <span>Richiedi produttore accreditato <strong>ISO 17034</strong></span>
                        </label>
                    </div>

                    <div id="crit-p-crm-manual-wrap" class="${limitMode === 'manual' ? '' : 'hidden'}">
                        <label for="crit-p-crm-urel" class="block text-xs font-medium text-gray-700">Incertezza relativa max U_rel,CRM (%) a k=2 *</label>
                        <input type="number" step="any" id="crit-p-crm-urel" class="mt-1 w-full md:w-1/2 p-2 border border-gray-300 rounded text-sm bg-white" value="${p.maxRelUncertaintyPercent ?? ''}" placeholder="Es: 2.0">
                    </div>

                    <div id="crit-p-crm-methods-wrap" class="${limitMode === 'methods' ? '' : 'hidden'} space-y-2">
                        <div class="text-xs font-medium text-gray-700">
                            Seleziona i metodi in cui viene usato questo CRM (verrà applicato automaticamente il valore <code>u_rif_perc</code> <strong>più severo</strong>):
                        </div>
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-1.5 max-h-52 overflow-y-auto p-1">
                            ${methodsCheckboxesHTML}
                        </div>
                    </div>

                    <div id="crit-p-crm-preview" class="text-xs text-indigo-900 bg-white border border-indigo-200 rounded p-2">
                        ${previewText}
                    </div>
                </div>
            `;
        }
    }
}

function bindCrmProfileParamsEvents(paramsWrap) {
    if (!paramsWrap) return;
    const modeSel = paramsWrap.querySelector('#crit-p-crm-mode');
    if (!modeSel) return;

    const manualWrap = paramsWrap.querySelector('#crit-p-crm-manual-wrap');
    const methodsWrap = paramsWrap.querySelector('#crit-p-crm-methods-wrap');
    const urelInput = paramsWrap.querySelector('#crit-p-crm-urel');
    const previewEl = paramsWrap.querySelector('#crit-p-crm-preview');
    const chks = Array.from(paramsWrap.querySelectorAll('.crit-p-crm-method-chk'));

    const updateCrmPreview = () => {
        const mode = modeSel.value === 'methods' ? 'methods' : 'manual';
        if (manualWrap) manualWrap.classList.toggle('hidden', mode !== 'manual');
        if (methodsWrap) methodsWrap.classList.toggle('hidden', mode !== 'methods');
        if (!previewEl) return;

        if (mode === 'methods') {
            const selected = chks.filter(c => c.checked).map(c => ({
                id: c.value,
                name: c.dataset.methodName || c.value,
                uRif: Number(c.dataset.uRif)
            })).filter(x => Number.isFinite(x.uRif) && x.uRif > 0);

            if (selected.length === 0) {
                previewEl.innerHTML = 'Seleziona almeno un metodo con <code>u_rif_perc &gt; 0</code> per calcolare il limite automatico.';
            } else {
                const strictest = selected.reduce((min, cur) => (cur.uRif < min.uRif ? cur : min), selected[0]);
                const srcTxt = selected.length === 1
                    ? `da metodo: ${escapeHtml(strictest.name)}`
                    : `metodo più severo: ${escapeHtml(strictest.name)} tra ${selected.length} metodi`;
                let budgetHint = '';
                const strictestMethod = getMethodsLibraryMapSafe()?.[strictest.id];
                if (typeof evaluateMethodBudgetCorrelation === 'function' && strictestMethod) {
                    const bEval = evaluateMethodBudgetCorrelation(strictest.id, strictestMethod);
                    if (bEval?.hasTargetPerc && bEval.thresholds) {
                        const th = bEval.thresholds;
                        const statusNote = (strictest.uRif / 2) <= th.uNegligibleK1
                            ? 'trascurabile (&le; 1/5 u_target)'
                            : ((strictest.uRif / 2) <= th.uUpperK1
                                ? 'entro limite secondario (&le; 1/3 u_target)'
                                : 'attenzione: oltre 1/3 u_target');
                        budgetHint = `<div class="mt-1 text-[11px] text-indigo-800">Correlazione Budget (u_SNPA = ${th.uTargetK1.toFixed(1)}%): soglia trascurabile &le; ${th.UNegligibleK2.toFixed(2)}% &middot; limite 1/3 &le; ${th.UUpperK2.toFixed(2)}% (k=2) &rarr; <em>${statusNote}</em></div>`;
                    }
                }
                previewEl.innerHTML = `Limite automatico applicato: <strong>&le; ${strictest.uRif}%</strong> (k=2 &middot; ${srcTxt})${budgetHint}`;
            }
        } else {
            const val = parseFloat(String(urelInput?.value || '').replace(',', '.'));
            if (Number.isFinite(val) && val > 0) {
                previewEl.innerHTML = `Limite manuale applicato: <strong>≤ ${val}%</strong> (k=2)`;
            } else {
                previewEl.innerHTML = 'Inserisci una soglia manuale maggiore di 0.';
            }
        }
    };

    modeSel.addEventListener('change', updateCrmPreview);
    if (urelInput) urelInput.addEventListener('input', updateCrmPreview);
    chks.forEach(c => c.addEventListener('change', updateCrmPreview));
    updateCrmPreview();
}

function bindBudgetProfileParamsEvents(paramsWrap) {
    if (!paramsWrap) return;
    const modeSel = paramsWrap.querySelector('#crit-p-budget-mode');
    if (!modeSel) return;

    const container = modeSel.closest('[data-budget-category]');
    const category = container?.dataset?.budgetCategory || '';
    const manualWrap = paramsWrap.querySelector('#crit-p-budget-manual-wrap');
    const fracWrap = paramsWrap.querySelector('#crit-p-budget-fraction-wrap');
    const fracSel = paramsWrap.querySelector('#crit-p-budget-fraction');
    const methodsWrap = paramsWrap.querySelector('#crit-p-budget-methods-wrap');
    const previewEl = paramsWrap.querySelector('#crit-p-budget-preview');
    const chks = Array.from(paramsWrap.querySelectorAll('.crit-p-budget-method-chk'));

    const updateBudgetPreview = () => {
        const mode = modeSel.value === 'methods' ? 'methods' : 'manual';
        const isMethods = mode === 'methods';
        if (manualWrap && category !== 'glassware') {
            manualWrap.classList.toggle('hidden', isMethods);
        }
        if (fracWrap) fracWrap.classList.toggle('hidden', !isMethods);
        if (methodsWrap) methodsWrap.classList.toggle('hidden', !isMethods);
        if (!previewEl || !isMethods) return;

        const fraction = fracSel?.value === 'third' ? 'third' : 'fifth';
        const fracLabel = fraction === 'third' ? '1/3 u_target' : '1/5 u_target';
        const selectedIds = chks.filter(c => c.checked).map(c => c.value).filter(Boolean);
        if (selectedIds.length === 0) {
            previewEl.innerHTML = 'Seleziona almeno un metodo con <code>u_SNPA / u_target (%)</code> impostata per derivare la soglia automatica.';
            return;
        }
        const eff = resolveBudgetDrivenThreshold({
            category,
            params: { limitMode: 'methods', budgetFraction: fraction, linkedMethodIds: selectedIds }
        });
        if (!Number.isFinite(eff.uLimitK1) || eff.uLimitK1 <= 0) {
            previewEl.innerHTML = `Nessuno dei metodi selezionati ha <code>u_SNPA / u_target (%)</code> espressa in percentuale (es. il pH usa un limite assoluto).`;
            return;
        }

        const marginNote = Number.isFinite(eff.UPrepMarginK2)
            ? ` · Margine residuo prep. metodo: U_prep ≤ ${eff.UPrepMarginK2.toFixed(2)}% (k=2)`
            : '';

        if (category === 'glassware') {
            const exTol100 = (100 * (eff.uLimitK1 / 100) * Math.sqrt(3)).toFixed(3);
            previewEl.innerHTML = `Soglia budget (${escapeHtml(fracLabel)} · ${escapeHtml(eff.limitingMethodName)}): <strong>u_rel ≤ ${eff.uLimitK1.toFixed(2)}%</strong> (k=1 rettangolare, es. su 100 mL → tol ≤ ± ${exTol100} mL)${marginNote}`;
        } else {
            previewEl.innerHTML = `Soglia budget applicata (${escapeHtml(fracLabel)} · ${escapeHtml(eff.limitingMethodName)}): <strong>U ≤ ${eff.ULimitK2.toFixed(2)}%</strong> (k=2 · u_k1 ≤ ${eff.uLimitK1.toFixed(2)}%)${marginNote}`;
        }
    };

    modeSel.addEventListener('change', updateBudgetPreview);
    if (fracSel) fracSel.addEventListener('change', updateBudgetPreview);
    chks.forEach(c => c.addEventListener('change', updateBudgetPreview));
    updateBudgetPreview();
}

function readCriteriaProfileParamsFromForm(category, modalBody) {
    const readNum = (sel) => readOptionalNumber(modalBody, sel);
    const readBudgetChoice = () => {
        const limitMode = modalBody.querySelector('#crit-p-budget-mode')?.value === 'methods' ? 'methods' : 'manual';
        const budgetFraction = modalBody.querySelector('#crit-p-budget-fraction')?.value === 'third' ? 'third' : 'fifth';
        const linkedMethodIds = limitMode === 'methods'
            ? Array.from(modalBody.querySelectorAll('.crit-p-budget-method-chk:checked')).map(el => el.value).filter(Boolean)
            : [];
        return { limitMode, budgetFraction, linkedMethodIds };
    };

    switch (category) {
        case 'balance': {
            const minOpWeight = readNum('#crit-p-bal-wop');
            const maxRelUncertaintyPercent = readNum('#crit-p-bal-urel');
            const maxErrorPlusU_mg = readNum('#crit-p-bal-ema');
            const maxAlpha_mg = readNum('#crit-p-bal-alpha');
            const maxBeta = readNum('#crit-p-bal-beta');
            const { limitMode, budgetFraction, linkedMethodIds } = readBudgetChoice();
            if ([minOpWeight, maxRelUncertaintyPercent, maxErrorPlusU_mg, maxAlpha_mg, maxBeta].some(v => Number.isNaN(v))) {
                return { error: 'Controlla che tutti i valori numerici del profilo bilancia siano validi.' };
            }
            if (minOpWeight === null || minOpWeight <= 0) {
                return { error: 'Inserisci una Pesata Operativa W_op positiva.' };
            }
            if (limitMode === 'methods') {
                if (linkedMethodIds.length === 0) {
                    return { error: 'Seleziona almeno un metodo oppure passa a "Soglia manuale fissa".' };
                }
            } else if (maxRelUncertaintyPercent === null || maxRelUncertaintyPercent <= 0) {
                return { error: 'Inserisci una Tolleranza % positiva oppure collega il profilo ai metodi.' };
            }
            return {
                params: {
                    minOpWeight,
                    maxRelUncertaintyPercent: limitMode === 'methods' ? (maxRelUncertaintyPercent > 0 ? maxRelUncertaintyPercent : null) : maxRelUncertaintyPercent,
                    maxErrorPlusU_mg,
                    maxAlpha_mg,
                    maxBeta,
                    limitMode,
                    budgetFraction,
                    linkedMethodIds
                }
            };
        }
        case 'pipette': {
            const maxURelNominalPercent = readNum('#crit-p-pip-unom');
            const maxURelPercent = readNum('#crit-p-pip-uall');
            const checkIso8655 = Boolean(modalBody.querySelector('#crit-p-pip-iso')?.checked);
            const channelType = modalBody.querySelector('#crit-p-pip-ch')?.value || 'single';
            const { limitMode, budgetFraction, linkedMethodIds } = readBudgetChoice();
            if (Number.isNaN(maxURelNominalPercent) || Number.isNaN(maxURelPercent)) {
                return { error: 'I limiti U rel % della pipetta devono essere numeri validi.' };
            }
            if (limitMode === 'methods' && linkedMethodIds.length === 0) {
                return { error: 'Seleziona almeno un metodo oppure passa a "Soglia manuale fissa".' };
            }
            return {
                params: {
                    channelType,
                    checkIso8655,
                    maxURelPercent: limitMode === 'methods' ? (maxURelPercent > 0 ? maxURelPercent : null) : maxURelPercent,
                    maxURelNominalPercent,
                    limitMode,
                    budgetFraction,
                    linkedMethodIds
                }
            };
        }
        case 'glassware': {
            const standardRef = modalBody.querySelector('#crit-p-glass-std')?.value || '';
            const maxToleranceMl = readNum('#crit-p-glass-tol');
            const { limitMode, budgetFraction, linkedMethodIds } = readBudgetChoice();
            if (Number.isNaN(maxToleranceMl)) {
                return { error: 'La tolleranza personalizzata della vetreria deve essere un numero valido.' };
            }
            if (limitMode === 'methods' && linkedMethodIds.length === 0) {
                return { error: 'Seleziona almeno un metodo per la verifica di budget oppure disattiva l\'opzione metodi.' };
            }
            if (limitMode !== 'methods' && !standardRef && (maxToleranceMl === null || maxToleranceMl <= 0)) {
                return { error: 'Scegli una tabella ISO, una tolleranza personalizzata o collega almeno un metodo.' };
            }
            return { params: { standardRef, maxToleranceMl, limitMode, budgetFraction, linkedMethodIds } };
        }
        case 'instrument': {
            const ema = readNum('#crit-p-inst-ema');
            const minTur = readNum('#crit-p-inst-tur');
            const unit = (modalBody.querySelector('#crit-p-inst-unit')?.value || '').trim();
            const defaultUsageMode = modalBody.querySelector('#crit-p-inst-mode')?.value || 'without_correction';
            if (ema === null || Number.isNaN(ema) || ema <= 0) {
                return { error: 'Inserisci un Errore Massimo Ammesso (EMA) numerico positivo.' };
            }
            if (Number.isNaN(minTur)) {
                return { error: 'Il rapporto TUR minimo deve essere un numero valido.' };
            }
            return { params: { ema, unit, minTur: minTur || 3, defaultUsageMode } };
        }
        case 'crm':
        default: {
            const limitMode = modalBody.querySelector('#crit-p-crm-mode')?.value === 'methods' ? 'methods' : 'manual';
            const requireIso17034 = Boolean(modalBody.querySelector('#crit-p-crm-iso')?.checked);
            if (limitMode === 'methods') {
                const linkedMethodIds = Array.from(modalBody.querySelectorAll('.crit-p-crm-method-chk:checked')).map(el => el.value).filter(Boolean);
                if (linkedMethodIds.length === 0) {
                    return { error: 'Seleziona almeno un metodo dalla Libreria oppure passa alla modalità "Soglia manuale fissa".' };
                }
                const manualBackup = readNum('#crit-p-crm-urel');
                return {
                    params: {
                        limitMode: 'methods',
                        linkedMethodIds,
                        maxRelUncertaintyPercent: (manualBackup !== null && !Number.isNaN(manualBackup) && manualBackup > 0) ? manualBackup : null,
                        requireIso17034
                    }
                };
            }
            const maxRelUncertaintyPercent = readNum('#crit-p-crm-urel');
            if (maxRelUncertaintyPercent === null || Number.isNaN(maxRelUncertaintyPercent) || maxRelUncertaintyPercent <= 0) {
                return { error: 'Inserisci un limite U_rel,CRM (%) positivo.' };
            }
            return {
                params: {
                    limitMode: 'manual',
                    linkedMethodIds: [],
                    maxRelUncertaintyPercent,
                    requireIso17034
                }
            };
        }
    }
}

async function openEditCriteriaProfileModal(profile = null) {
    const profiles = ensureAtlasCriteriaProfiles();
    const initialCat = profile?.category || 'instrument';
    const catOpts = Object.entries(ATLAS_CATEGORIES).map(([k, cfg]) =>
        `<option value="${k}" ${k === initialCat ? 'selected' : ''}>${escapeHtml(cfg.label)}</option>`
    ).join('');
    const sourceOpts = ACCEPTABILITY_SOURCE_TEMPLATES.map(t => `<option value="${escapeHtml(t)}"></option>`).join('');

    let savedData = null;

    const confirmed = await formModal.show({
        title: profile ? `Modifica Profilo Criterio — ${profile.name}` : 'Nuovo Profilo di Accettabilità',
        wide: true,
        bodyHTML: `
            <div class="space-y-4">
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label for="crit-field-cat" class="block text-sm font-medium text-gray-700">Categoria *</label>
                        <select id="crit-field-cat" class="mt-1 w-full p-2 border border-gray-300 rounded-md text-sm" ${profile ? 'disabled' : ''}>
                            ${catOpts}
                        </select>
                    </div>
                    <div>
                        <label for="crit-field-name" class="block text-sm font-medium text-gray-700">Nome del Profilo *</label>
                        <input type="text" id="crit-field-name" class="mt-1 w-full p-2 border border-gray-300 rounded-md text-sm" value="${escapeHtml(profile?.name || '')}" placeholder="Es: Termometro Incubatore 36±0,5 °C">
                    </div>
                </div>
                <div>
                    <label for="crit-field-source" class="block text-sm font-medium text-gray-700">Fonte / Giustificazione Documentale dell'EMA *</label>
                    <input type="text" id="crit-field-source" list="crit-source-suggestions" class="mt-1 w-full p-2 border border-gray-300 rounded-md text-sm" value="${escapeHtml(profile?.sourceRef || '')}" placeholder="Es: Metodo SST APAT 2090 B (1/2 tolleranza stufa) o Linee Guida SNPA 34/2021">
                    <datalist id="crit-source-suggestions">${sourceOpts}</datalist>
                    <p class="text-xs text-gray-500 mt-1">Questa motivazione viene riportata automaticamente nel Verbale di Conferma Metrologica per gli audit ACCREDIA.</p>
                </div>
                <div id="crit-params-wrapper">
                    ${buildCriteriaProfileParamsFieldsHTML(initialCat, profile?.params || {})}
                </div>
            </div>
        `,
        onOpen: (modalBody) => {
            const catSel = modalBody.querySelector('#crit-field-cat');
            const paramsWrap = modalBody.querySelector('#crit-params-wrapper');
            bindCrmProfileParamsEvents(paramsWrap);
            bindBudgetProfileParamsEvents(paramsWrap);
            if (catSel && paramsWrap) {
                catSel.addEventListener('change', () => {
                    paramsWrap.innerHTML = buildCriteriaProfileParamsFieldsHTML(catSel.value, {});
                    bindCrmProfileParamsEvents(paramsWrap);
                    bindBudgetProfileParamsEvents(paramsWrap);
                });
            }
        },
        onConfirmValidate: (modalBody) => {
            const category = profile ? profile.category : modalBody.querySelector('#crit-field-cat').value;
            const name = modalBody.querySelector('#crit-field-name').value.trim();
            const sourceRef = modalBody.querySelector('#crit-field-source').value.trim();
            if (!name) {
                showToast('Inserisci il Nome del Profilo di Accettabilità.', 'warning');
                return false;
            }
            if (!sourceRef) {
                showToast('Inserisci la Fonte / Giustificazione del criterio (utile in audit).', 'warning');
                return false;
            }
            const res = readCriteriaProfileParamsFromForm(category, modalBody);
            if (res.error) {
                showToast(res.error, 'warning');
                return false;
            }
            savedData = { category, name, sourceRef, params: res.params };
            return true;
        },
        buttons: [
            { text: 'Annulla', isConfirm: false, class: secondaryBtnClass },
            { text: profile ? 'Salva Profilo' : 'Crea Profilo', isConfirm: true, class: primaryBtnClass }
        ]
    });

    if (!confirmed || !savedData) return false;

    if (profile) {
        profile.name = savedData.name;
        profile.sourceRef = savedData.sourceRef;
        profile.params = savedData.params;
    } else {
        profiles.push({
            id: generateAtlasId('prof'),
            ...savedData
        });
    }

    setDirty();
    updateLibraryRevision();
    render();
    showToast(profile ? `Profilo "${savedData.name}" aggiornato.` : `Nuovo profilo "${savedData.name}" aggiunto al catalogo.`, 'success');
    return true;
}

async function openAtlasCriteriaManagerModal() {
    const profiles = ensureAtlasCriteriaProfiles();
    let pendingAction = null;

    const rowsHTML = profiles.map(prof => {
        const catLabel = ATLAS_CATEGORIES[prof.category]?.shortLabel || prof.category;
        const limTxt = summarizeCriteriaProfileLimits(prof);
        return `
            <tr>
                <td>
                    <span class="atlas-category-pill">${escapeHtml(catLabel)}</span>
                    <div class="font-semibold text-gray-900 mt-1">${escapeHtml(prof.name)}</div>
                    <div class="text-xs text-gray-500 mt-1">${escapeHtml(prof.sourceRef || '-')}</div>
                </td>
                <td class="font-mono text-xs text-gray-700">${escapeHtml(limTxt)}</td>
                <td class="whitespace-nowrap space-x-1">
                    <button type="button" data-crit-action="edit" data-prof-id="${escapeHtml(prof.id)}" class="text-xs bg-yellow-100 text-yellow-800 font-semibold py-1 px-2 rounded-md hover:bg-yellow-200">Modifica</button>
                    <button type="button" data-crit-action="delete" data-prof-id="${escapeHtml(prof.id)}" class="text-xs bg-red-100 text-red-800 font-semibold py-1 px-2 rounded-md hover:bg-red-200">Rimuovi</button>
                </td>
            </tr>
        `;
    }).join('');

    await formModal.show({
        title: 'Catalogo Profili di Accettabilità del Laboratorio (Tappa 4)',
        wide: true,
        bodyHTML: `
            <div class="space-y-3">
                <div class="flex flex-wrap justify-between items-center gap-2">
                    <p class="text-xs text-gray-600">
                        Definisci qui i criteri di conferma metrologica del laboratorio (con riferimento a ISO 10012, ILAC-G8, ISO 8655-2, EURAMET cg-18, SNPA 34/2021) e associali alle schede dell'Atlante.
                    </p>
                    <button type="button" id="btn-crit-add-profile" class="text-xs bg-blue-600 text-white font-semibold py-1 px-3 rounded-md hover:bg-blue-700">+ Nuovo Profilo</button>
                </div>
                <div class="overflow-x-auto">
                    <table class="atlas-diff-table">
                        <thead>
                            <tr>
                                <th>Profilo e Giustificazione Documentale</th>
                                <th>Limiti / Criteri</th>
                                <th>Azioni</th>
                            </tr>
                        </thead>
                        <tbody>${rowsHTML}</tbody>
                    </table>
                </div>
            </div>
        `,
        onOpen: (modalBody) => {
            const closeWithAction = (act) => {
                pendingAction = act;
                const cancelBtn = document.querySelector('#form-modal-footer button');
                if (cancelBtn) cancelBtn.click();
            };

            const addBtn = modalBody.querySelector('#btn-crit-add-profile');
            if (addBtn) {
                addBtn.addEventListener('click', () => closeWithAction({ type: 'add' }));
            }

            modalBody.addEventListener('click', (e) => {
                const btn = e.target.closest('button[data-crit-action]');
                if (!btn) return;
                closeWithAction({ type: btn.dataset.critAction, id: btn.dataset.profId });
            });
        },
        buttons: [
            { text: 'Chiudi', isConfirm: false, class: secondaryBtnClass }
        ]
    });

    if (!pendingAction) return;

    if (pendingAction.type === 'add') {
        await openEditCriteriaProfileModal(null);
        await openAtlasCriteriaManagerModal();
    } else if (pendingAction.type === 'edit') {
        const targetProf = getAtlasCriteriaProfileById(pendingAction.id);
        if (targetProf) {
            await openEditCriteriaProfileModal(targetProf);
        }
        await openAtlasCriteriaManagerModal();
    } else if (pendingAction.type === 'delete') {
        const atlas = ensureCalibrationAtlas();
        const targetProf = getAtlasCriteriaProfileById(pendingAction.id);
        if (targetProf) {
            const okDel = await choiceModal.show({
                title: 'Elimina Profilo di Accettabilità',
                bodyContent: `Vuoi eliminare il profilo <strong>${escapeHtml(targetProf.name)}</strong> dal catalogo?`,
                buttons: [
                    { text: 'Annulla', value: false, class: secondaryBtnClass },
                    { text: 'Elimina', value: true, class: primaryBtnClass.replace('bg-blue-600', 'bg-red-600').replace('hover:bg-blue-700', 'hover:bg-red-700') }
                ]
            });
            if (okDel) {
                atlas.criteriaProfiles = atlas.criteriaProfiles.filter(p => p.id !== targetProf.id);
                atlas.assets.forEach(a => {
                    if (a.criteriaProfileId === targetProf.id) a.criteriaProfileId = null;
                });
                setDirty();
                updateLibraryRevision();
                render();
                showToast(`Profilo "${targetProf.name}" rimosso.`, 'info');
            }
        }
        await openAtlasCriteriaManagerModal();
    }
}

// =================================================================================
// FINESTRA CONFERMA METROLOGICA (VERIFICA ACCETTABILITÀ A 3 COLORI ILAC-G8)
// =================================================================================

function renderEvaluationPreviewHTML(evalResult) {
    const bannerClass = {
        conforme: 'atlas-verdict-pass',
        con_riserva: 'atlas-verdict-guard',
        non_conforme: 'atlas-verdict-fail'
    }[evalResult.status] || 'atlas-verdict-guard';

    const rowsHTML = evalResult.checks.map(ch => {
        const pill = {
            pass: '<span class="atlas-acc-badge atlas-acc-pass">OK</span>',
            guard: '<span class="atlas-acc-badge atlas-acc-guard">Zona guardia</span>',
            fail: '<span class="atlas-acc-badge atlas-acc-fail">Fuori limite</span>'
        }[ch.outcome] || '<span class="atlas-acc-badge atlas-acc-pending">Info</span>';
        return `
            <tr class="${ch.outcome === 'fail' ? 'atlas-row-fail' : (ch.outcome === 'guard' ? 'atlas-diff-changed' : '')}">
                <td class="font-medium text-gray-800">${escapeHtml(ch.name)}</td>
                <td class="font-mono text-xs text-gray-700">${escapeHtml(ch.measuredText)}</td>
                <td class="font-mono text-xs text-gray-700">${escapeHtml(ch.limitText)}</td>
                <td class="text-center">${pill}</td>
                <td class="text-xs text-gray-600">${escapeHtml(ch.detail)}</td>
            </tr>
        `;
    }).join('');

    return `
        <div class="space-y-3">
            <div class="atlas-verdict-banner ${bannerClass}">
                <div class="text-sm font-bold">Esito Conferma Metrologica: ${escapeHtml(evalResult.statusLabel.toUpperCase())}</div>
                <div class="text-xs mt-1">
                    <strong>Regola decisionale:</strong> ${escapeHtml(evalResult.decisionRule)}
                    ${evalResult.sourceRef ? ` &nbsp;|&nbsp; <strong>Fonte EMA:</strong> ${escapeHtml(evalResult.sourceRef)}` : ''}
                </div>
            </div>
            <div class="overflow-x-auto">
                <table class="atlas-diff-table">
                    <thead>
                        <tr>
                            <th>Verifica</th>
                            <th>Valore da Certificato</th>
                            <th>Limite / Requisito</th>
                            <th class="text-center">Esito</th>
                            <th>Dettaglio tecnico</th>
                        </tr>
                    </thead>
                    <tbody>${rowsHTML}</tbody>
                </table>
            </div>
        </div>
    `;
}

async function openAtlasAcceptabilityModal(assetId, certId = null) {
    const atlas = ensureCalibrationAtlas();
    ensureAtlasCriteriaProfiles();
    const asset = atlas.assets.find(a => a.id === assetId);
    if (!asset) return;

    const cert = certId
        ? (asset.certificates || []).find(c => c.id === certId)
        : getActiveAtlasCertificate(asset);

    if (!cert) {
        showToast(`Registra prima almeno un certificato per "${asset.code}" prima di eseguire la verifica.`, 'warning');
        return;
    }

    const catProfiles = getAtlasCriteriaProfilesForCategory(asset.category);
    const prevCheck = cert.acceptabilityCheck || {};
    const suggestedProf = getAtlasCriteriaProfileById(prevCheck.profileId) || suggestCriteriaProfileForAsset(asset);
    const initialProfId = suggestedProf?.id || '';
    const todayIso = new Date().toISOString().slice(0, 10);
    const expiryStatus = evaluateCertificateExpiryStatus(cert, atlas.expiryWarningDays);

    const initFormal = {
        accreditedIssuer: prevCheck.formalChecks?.accreditedIssuer ?? true,
        siTraceability: prevCheck.formalChecks?.siTraceability ?? true,
        rangeCovered: prevCheck.formalChecks?.rangeCovered ?? true,
        validDate: prevCheck.formalChecks?.validDate ?? (expiryStatus.code !== 'expired' && cert.statusOverride !== 'fuori_servizio')
    };
    const initialUsageMode = cert.metrology?.usageMode || suggestedProf?.params?.defaultUsageMode || 'without_correction';
    const initialEval = evaluateCalibrationAcceptability(asset, cert, suggestedProf, initFormal, initialUsageMode);

    const profOpts = catProfiles.map(p =>
        `<option value="${escapeHtml(p.id)}" ${p.id === initialProfId ? 'selected' : ''}>${escapeHtml(p.name)}</option>`
    ).join('');

    const usageModeBlock = asset.category === 'instrument'
        ? `
            <div>
                <label for="acc-usage-mode" class="block text-xs font-medium text-gray-700">Modalità d'uso strumento</label>
                <select id="acc-usage-mode" class="mt-1 w-full p-2 border border-gray-300 rounded-md text-sm bg-white">
                    <option value="without_correction" ${initialUsageMode !== 'with_correction' ? 'selected' : ''}>Senza correzione (|E|_max + U_max ≤ EMA)</option>
                    <option value="with_correction" ${initialUsageMode === 'with_correction' ? 'selected' : ''}>Applicando la correzione del certificato (U_max ≤ EMA, TUR ≥ min)</option>
                </select>
            </div>
        `
        : '';

    const getIssuerCheckLabel = (prof) => {
        if (asset.category !== 'crm') return 'Ente di taratura accreditato (ACCREDIA / ILAC-MRA)';
        return prof?.params?.requireIso17034 === false
            ? 'Produttore accreditato ISO 17034 (non richiesto dal profilo)'
            : 'Produttore accreditato ISO 17034';
    };
    const issuerCheckLabel = getIssuerCheckLabel(suggestedProf);

    let latestEval = initialEval;
    let payloadToSave = null;
    let downloadPdfAfterSave = false;

    const confirmed = await formModal.show({
        title: `Conferma Metrologica — ${asset.code} (Cert. ${cert.certificateNumber || '-'})`,
        wide: true,
        bodyHTML: `
            <div class="space-y-4">
                <div class="p-3 bg-gray-50 rounded-md border border-gray-200 text-xs text-gray-700 space-y-1">
                    <div><strong>Scheda:</strong> ${escapeHtml(asset.code)} — ${escapeHtml(asset.name)} (${escapeHtml(ATLAS_CATEGORIES[asset.category]?.shortLabel || asset.category)})</div>
                    <div><strong>Certificato:</strong> <span class="font-mono font-semibold">${escapeHtml(cert.certificateNumber || '-')}</span> &nbsp;|&nbsp; Ente: ${escapeHtml(cert.issuer || '-')} &nbsp;|&nbsp; Emissione: ${formatItalianDate(cert.issueDate)} &nbsp;|&nbsp; Scadenza: ${formatItalianDate(cert.expiryDate)}</div>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label for="acc-profile-select" class="block text-xs font-medium text-gray-700">Profilo di Accettabilità applicato *</label>
                        <select id="acc-profile-select" class="mt-1 w-full p-2 border border-gray-300 rounded-md text-sm bg-white">
                            ${profOpts || '<option value="">Nessun profilo disponibile</option>'}
                        </select>
                    </div>
                    ${usageModeBlock || `<div><label class="block text-xs font-medium text-gray-700">Regola decisionale</label><input type="text" class="mt-1 w-full p-2 border border-gray-200 rounded-md text-xs bg-gray-50 text-gray-700" value="ILAC-G8:09/2019 (3 zone, w = U)" readonly></div>`}
                </div>

                <div class="atlas-pdf-mode-box space-y-2">
                    <div class="text-xs font-semibold text-gray-700 uppercase">Verifiche formali / documentali (ISO/IEC 17025 §6.4–6.5)</div>
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs text-gray-800">
                        <label class="flex items-center space-x-2 cursor-pointer">
                            <input type="checkbox" id="acc-chk-accredited" class="h-4 w-4" ${initFormal.accreditedIssuer ? 'checked' : ''}>
                            <span id="acc-lbl-accredited">${escapeHtml(issuerCheckLabel)}</span>
                        </label>
                        <label class="flex items-center space-x-2 cursor-pointer">
                            <input type="checkbox" id="acc-chk-traceable" class="h-4 w-4" ${initFormal.siTraceability ? 'checked' : ''}>
                            <span>Riferibilità metrologica (catena SI) dichiarata</span>
                        </label>
                        <label class="flex items-center space-x-2 cursor-pointer">
                            <input type="checkbox" id="acc-chk-range" class="h-4 w-4" ${initFormal.rangeCovered ? 'checked' : ''}>
                            <span>Campo tarato coerente con il campo di impiego</span>
                        </label>
                        <label class="flex items-center space-x-2 cursor-pointer">
                            <input type="checkbox" id="acc-chk-valid" class="h-4 w-4" ${initFormal.validDate ? 'checked' : ''}>
                            <span>Certificato in corso di validità</span>
                        </label>
                    </div>
                </div>

                <div id="acc-eval-preview">
                    ${renderEvaluationPreviewHTML(initialEval)}
                </div>

                <div id="acc-out-of-service-wrap" class="${initialEval.status === 'non_conforme' ? '' : 'hidden'} atlas-sync-danger-banner">
                    <label class="flex items-center space-x-2 cursor-pointer font-semibold">
                        <input type="checkbox" id="acc-mark-oos" class="h-4 w-4">
                        <span>Segna automaticamente questo certificato come "Fuori servizio" (segregazione strumento)</span>
                    </label>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                        <label for="acc-verified-by" class="block text-xs font-medium text-gray-700">Verificato da (Nome / Ruolo) *</label>
                        <input type="text" id="acc-verified-by" class="mt-1 w-full p-2 border border-gray-300 rounded-md text-sm" value="${escapeHtml(prevCheck.verifiedBy || '')}" placeholder="Es: Dott. M. Rossi (Resp. Lab)">
                    </div>
                    <div>
                        <label for="acc-checked-at" class="block text-xs font-medium text-gray-700">Data Verifica *</label>
                        <input type="date" id="acc-checked-at" class="mt-1 w-full p-2 border border-gray-300 rounded-md text-sm" value="${escapeHtml(prevCheck.checkedAt || todayIso)}">
                    </div>
                    <div class="flex items-end">
                        <label class="flex items-center space-x-2 text-xs font-semibold text-indigo-900 cursor-pointer p-2 bg-indigo-50 rounded-md border border-indigo-200 w-full">
                            <input type="checkbox" id="acc-download-pdf" class="h-4 w-4">
                            <span>Scarica subito Verbale PDF</span>
                        </label>
                    </div>
                </div>

                <div>
                    <label for="acc-decision-note" class="block text-xs font-medium text-gray-700">Decisione tecnica / Note / Azioni correttive (obbligatoria se Con riserva o Non conforme)</label>
                    <textarea id="acc-decision-note" rows="2" class="mt-1 w-full p-2 border border-gray-300 rounded-md text-sm" placeholder="Es: Strumento idoneo all'uso nei metodi accreditati / Uso ammesso applicando correzione / Segregato per riparazione">${escapeHtml(prevCheck.decisionNote || prevCheck.criterionNote || '')}</textarea>
                </div>
            </div>
        `,
        onOpen: (modalBody) => {
            const profSel = modalBody.querySelector('#acc-profile-select');
            const usageSel = modalBody.querySelector('#acc-usage-mode');
            const chkAcc = modalBody.querySelector('#acc-chk-accredited');
            const lblAcc = modalBody.querySelector('#acc-lbl-accredited');
            const chkTr = modalBody.querySelector('#acc-chk-traceable');
            const chkRg = modalBody.querySelector('#acc-chk-range');
            const chkVal = modalBody.querySelector('#acc-chk-valid');
            const previewEl = modalBody.querySelector('#acc-eval-preview');
            const oosWrap = modalBody.querySelector('#acc-out-of-service-wrap');

            const recompute = () => {
                const chosenProf = getAtlasCriteriaProfileById(profSel?.value);
                if (lblAcc) lblAcc.textContent = getIssuerCheckLabel(chosenProf);
                const formalNow = {
                    accreditedIssuer: Boolean(chkAcc?.checked),
                    siTraceability: Boolean(chkTr?.checked),
                    rangeCovered: Boolean(chkRg?.checked),
                    validDate: Boolean(chkVal?.checked)
                };
                const modeNow = usageSel ? usageSel.value : null;
                latestEval = evaluateCalibrationAcceptability(asset, cert, chosenProf, formalNow, modeNow);
                if (previewEl) previewEl.innerHTML = renderEvaluationPreviewHTML(latestEval);
                if (oosWrap) oosWrap.classList.toggle('hidden', latestEval.status !== 'non_conforme');
            };

            [profSel, usageSel, chkAcc, chkTr, chkRg, chkVal].forEach(el => {
                if (el) el.addEventListener('change', recompute);
            });
        },
        onConfirmValidate: (modalBody) => {
            const verifiedBy = modalBody.querySelector('#acc-verified-by').value.trim();
            const checkedAt = modalBody.querySelector('#acc-checked-at').value.trim();
            const decisionNote = modalBody.querySelector('#acc-decision-note').value.trim();
            const markOos = Boolean(modalBody.querySelector('#acc-mark-oos')?.checked);
            const usageSel = modalBody.querySelector('#acc-usage-mode');
            downloadPdfAfterSave = Boolean(modalBody.querySelector('#acc-download-pdf')?.checked);

            if (!verifiedBy) {
                showToast('Inserisci il nome di chi effettua la verifica (Verificato da).', 'warning');
                return false;
            }
            if (!checkedAt) {
                showToast('Inserisci la Data della verifica.', 'warning');
                return false;
            }
            if ((latestEval.status === 'con_riserva' || latestEval.status === 'non_conforme') && !decisionNote) {
                showToast('Per esiti "Con riserva" o "Non conforme" è obbligatorio documentare la decisione tecnica o l\'azione correttiva.', 'warning');
                return false;
            }

            payloadToSave = {
                acceptabilityCheck: {
                    status: latestEval.status,
                    statusLabel: latestEval.statusLabel,
                    profileId: latestEval.profileId,
                    profileName: latestEval.profileName,
                    sourceRef: latestEval.sourceRef,
                    decisionRule: latestEval.decisionRule,
                    effectiveCrmLimit: latestEval.effectiveCrmLimit ?? null,
                    effectiveCrmLimitSource: latestEval.effectiveCrmLimitSource ?? null,
                    crmLimitMode: latestEval.crmLimitMode ?? null,
                    formalChecks: latestEval.formalChecks,
                    checks: latestEval.checks,
                    verifiedBy,
                    checkedAt,
                    decisionNote,
                    criterionNote: decisionNote
                },
                profileId: latestEval.profileId,
                usageMode: usageSel ? usageSel.value : null,
                markOutOfService: markOos && latestEval.status === 'non_conforme'
            };
            return true;
        },
        buttons: [
            { text: 'Annulla', isConfirm: false, class: secondaryBtnClass },
            { text: 'Salva Conferma Metrologica', isConfirm: true, class: primaryBtnClass }
        ]
    });

    if (!confirmed || !payloadToSave) return;

    const nowIso = new Date().toISOString();
    cert.acceptabilityCheck = payloadToSave.acceptabilityCheck;
    if (payloadToSave.profileId) {
        asset.criteriaProfileId = payloadToSave.profileId;
    }
    if (payloadToSave.usageMode && cert.metrology) {
        cert.metrology.usageMode = payloadToSave.usageMode;
    }
    if (payloadToSave.markOutOfService) {
        cert.statusOverride = 'fuori_servizio';
    }
    cert.updatedAt = nowIso;
    asset.updatedAt = nowIso;
    appState.ui.atlasExpandedAssetId = asset.id;

    setDirty();
    updateLibraryRevision();
    render();

    const toastType = payloadToSave.acceptabilityCheck.status === 'conforme'
        ? 'success'
        : (payloadToSave.acceptabilityCheck.status === 'con_riserva' ? 'warning' : 'error');
    showToast(
        `Conferma metrologica salvata per ${asset.code}: ${payloadToSave.acceptabilityCheck.statusLabel}.`,
        toastType
    );

    if (downloadPdfAfterSave) {
        generateMetrologicalConfirmationPdf(asset, cert);
    }
}

// =================================================================================
// GENERAZIONE VERBALE DI CONFERMA METROLOGICA IN PDF (100% OFFLINE)
// =================================================================================

function generateMetrologicalConfirmationPdf(asset, cert) {
    if (typeof window.jspdf === 'undefined' || typeof window.jspdf.jsPDF !== 'function') {
        showToast('Libreria jsPDF locale non disponibile.', 'error');
        return;
    }
    if (!asset || !cert) return;

    const acc = cert.acceptabilityCheck;
    if (!acc || acc.status === 'da_verificare') {
        showToast('Esegui prima la verifica di accettabilità sul certificato per generare il verbale.', 'warning');
        return;
    }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const pageW = doc.internal.pageSize.getWidth();
    let y = 16;

    // Intestazione documento
    doc.setFillColor(30, 58, 138);
    doc.rect(0, 0, pageW, 24, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text('VERBALE DI CONFERMA METROLOGICA', 14, 11);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text('UNI CEI EN ISO/IEC 17025 (§6.4–6.5)  |  UNI EN ISO 10012  |  Regola decisionale ILAC-G8:09/2019', 14, 18);

    y = 32;

    // Riquadro esito colorato a 3 colori
    const verdictColors = {
        conforme: { bg: [220, 252, 231], border: [22, 163, 74], text: [22, 101, 52], title: 'ESITO: CONFORME — STRUMENTO / MATERIALE IDONEO ALL\'USO' },
        con_riserva: { bg: [254, 243, 199], border: [217, 119, 6], text: [146, 64, 14], title: 'ESITO: CON RISERVA — ZONA DI GUARDIA / DECISIONE TECNICA' },
        non_conforme: { bg: [254, 226, 226], border: [220, 38, 38], text: [153, 27, 27], title: 'ESITO: NON CONFORME — FUORI SPECIFICA (SEGREGAZIONE / AZIONE CORRETTIVA)' }
    }[acc.status] || { bg: [243, 244, 246], border: [107, 114, 128], text: [55, 65, 81], title: 'ESITO: DA VERIFICARE' };

    doc.setFillColor(...verdictColors.bg);
    doc.setDrawColor(...verdictColors.border);
    doc.setLineWidth(0.6);
    doc.roundedRect(14, y, pageW - 28, 14, 2, 2, 'FD');
    doc.setTextColor(...verdictColors.text);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.text(verdictColors.title, 18, y + 6.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.text(`Verificato da: ${acc.verifiedBy || '-'}   |   Data verifica: ${formatItalianDate(acc.checkedAt)}`, 18, y + 11.5);
    y += 20;

    // Sezione 1: Identificazione Strumento e Certificato
    doc.setTextColor(31, 41, 55);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('1. Identificazione Strumento / Materiale e Certificato', 14, y);
    y += 3;

    const catLabel = ATLAS_CATEGORIES[asset.category]?.label || asset.category;
    doc.autoTable({
        startY: y,
        margin: { left: 14, right: 14 },
        theme: 'grid',
        styles: { fontSize: 8.3, cellPadding: 2.2, textColor: [31, 41, 55] },
        columnStyles: { 0: { fontStyle: 'bold', fillColor: [248, 250, 252], cellWidth: 48 } },
        body: [
            ['Categoria / Tipo', asset.category === 'instrument' && asset.instrumentType ? `${catLabel} (${asset.instrumentType})` : catLabel],
            ['Codice Interno / Descrizione', `${asset.code || '-'} — ${asset.name || '-'}`],
            ['Produttore / Modello / Matricola', `${asset.manufacturer || '-'}  |  ${asset.model || '-'}  |  ${asset.serialOrLot || '-'}`],
            ['Numero Certificato / Rapporto', `${cert.certificateNumber || '-'}  (Ente: ${cert.issuer || '-'})`],
            ['Date Emissione / Scadenza', `Emissione: ${formatItalianDate(cert.issueDate)}   |   Scadenza: ${formatItalianDate(cert.expiryDate)}`],
            ['File PDF di riferimento', cert.sourceFileName || '(Inserimento manuale)'],
            ['Dati Metrologici Certificato', summarizeCertificateMetrology(asset.category, cert.metrology)]
        ]
    });
    y = doc.lastAutoTable.finalY + 7;

    // Sezione 2: Criterio Applicato e Regola Decisionale
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('2. Criterio di Accettabilità e Regola Decisionale', 14, y);
    y += 3;

    const sec2Body = [
        ['Profilo di Accettabilità', acc.profileName || '-'],
        ['Fonte / Giustificazione EMA', acc.sourceRef || '-'],
        ['Regola Decisionale', acc.decisionRule || 'ILAC-G8:09/2019 (3 zone, w = U)'],
        ['Verifiche Formali', [
            `Ente accreditato: ${acc.formalChecks?.accreditedIssuer ? 'SI' : 'NO'}`,
            `Riferibilità SI: ${acc.formalChecks?.siTraceability ? 'SI' : 'NO'}`,
            `Campo coperto: ${acc.formalChecks?.rangeCovered ? 'SI' : 'NO'}`,
            `Validità: ${acc.formalChecks?.validDate ? 'SI' : 'NO'}`
        ].join('  |  ')]
    ];
    if (asset.category === 'crm' && acc.effectiveCrmLimitSource) {
        sec2Body.splice(2, 0, ['Limite U_rel CRM (k=2)', acc.effectiveCrmLimitSource]);
    }

    doc.autoTable({
        startY: y,
        margin: { left: 14, right: 14 },
        theme: 'grid',
        styles: { fontSize: 8.3, cellPadding: 2.2, textColor: [31, 41, 55] },
        columnStyles: { 0: { fontStyle: 'bold', fillColor: [248, 250, 252], cellWidth: 48 } },
        body: sec2Body
    });
    y = doc.lastAutoTable.finalY + 7;

    // Sezione 3: Risultati Dettagliati della Verifica
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('3. Dettaglio dei Controlli Metrologici Eseguiti', 14, y);
    y += 3;

    const outcomeText = { pass: 'CONFORME', guard: 'ZONA GUARDIA', fail: 'NON CONFORME' };
    const checksBody = (acc.checks || []).map(ch => [
        ch.name || '-',
        ch.measuredText || '-',
        ch.limitText || '-',
        outcomeText[ch.outcome] || 'INFO',
        ch.detail || '-'
    ]);

    doc.autoTable({
        startY: y,
        margin: { left: 14, right: 14 },
        theme: 'grid',
        headStyles: { fillColor: [30, 58, 138], textColor: [255, 255, 255], fontSize: 8 },
        styles: { fontSize: 7.8, cellPadding: 2, textColor: [31, 41, 55] },
        columnStyles: { 3: { fontStyle: 'bold', halign: 'center', cellWidth: 24 } },
        head: [['Controllo', 'Valore da Certificato', 'Limite / EMA', 'Esito', 'Dettaglio']],
        body: checksBody.length > 0 ? checksBody : [['Nessun controllo numerico registrato', '-', '-', '-', '-']],
        didParseCell: (data) => {
            if (data.section === 'body' && data.column.index === 3) {
                const raw = String(data.cell.raw || '');
                if (raw === 'CONFORME') data.cell.styles.textColor = [22, 101, 52];
                else if (raw === 'ZONA GUARDIA') data.cell.styles.textColor = [146, 64, 14];
                else if (raw === 'NON CONFORME') data.cell.styles.textColor = [153, 27, 27];
            }
        }
    });
    y = doc.lastAutoTable.finalY + 7;

    // Sezione 4: Decisione Tecnica e Firme
    if (y > 245) {
        doc.addPage();
        y = 20;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('4. Decisione Tecnica, Azioni Correttive e Approvazione', 14, y);
    y += 3;

    doc.autoTable({
        startY: y,
        margin: { left: 14, right: 14 },
        theme: 'grid',
        styles: { fontSize: 8.3, cellPadding: 2.8, textColor: [31, 41, 55] },
        columnStyles: { 0: { fontStyle: 'bold', fillColor: [248, 250, 252], cellWidth: 48 } },
        body: [
            ['Decisione / Azioni', acc.decisionNote || 'Strumento / materiale confermato idoneo all\'uso secondo i criteri applicati.'],
            ['Verificato da', `${acc.verifiedBy || '-'}   (Data: ${formatItalianDate(acc.checkedAt)})`],
            ['Firma Responsabile', '___________________________________________   Data: ____ / ____ / ________']
        ]
    });
    y = doc.lastAutoTable.finalY + 7;

    // Allegato opzionale per CRM multi-componente (tabella integrale analiti certificati)
    if (asset.category === 'crm' && typeof getNormalizedCrmComponents === 'function') {
        const crmComps = getNormalizedCrmComponents(cert.metrology);
        if (crmComps.length > 1) {
            const prof = acc.profileId ? getAtlasCriteriaProfileById(acc.profileId) : null;
            const effLimitFallback = prof ? resolveCrmEffectiveLimit(prof).limit : NaN;
            const maxRel = (acc.effectiveCrmLimit !== null && acc.effectiveCrmLimit !== undefined && Number.isFinite(Number(acc.effectiveCrmLimit)))
                ? Number(acc.effectiveCrmLimit)
                : effLimitFallback;
            if (y > 235) {
                doc.addPage();
                y = 20;
            }
            doc.setTextColor(31, 41, 55);
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(10);
            const limTitle = Number.isFinite(maxRel) && maxRel > 0 ? ` — Limite U_rel(k=2) <= ${maxRel}%` : '';
            doc.text(`Allegato — Componenti Certificati CRM (${crmComps.length} analiti${limTitle})`, 14, y);
            y += 3;

            const compRows = crmComps.map((c, idx) => {
                const norm = normalizeCrmRelativeUncertaintyPercent(c, cert.metrology);
                const valid = norm !== null;
                const uRelPct = valid ? norm.uRelK2Pct : null;
                const valTxt = c.nominalValue !== null
                    ? `${c.nominalValue}${c.uncertainty !== null ? ` +/- ${c.uncertainty}` : ''}`
                    : '-';
                let esito = '-';
                if (Number.isFinite(maxRel) && maxRel > 0) {
                    if (!valid) esito = 'INCOMPLETO';
                    else esito = uRelPct <= maxRel + 1e-12 ? 'CONFORME' : 'NON CONFORME';
                }
                const uRelTxt = uRelPct !== null
                    ? (norm.normalized ? `${uRelPct.toFixed(3)}% (k=2)` : `${uRelPct.toFixed(3)}%`)
                    : '-';
                return [
                    String(idx + 1),
                    c.name || '-',
                    c.cas || '-',
                    valTxt,
                    c.unit || cert.metrology?.unit || '',
                    uRelTxt,
                    esito
                ];
            });

            doc.autoTable({
                startY: y,
                margin: { left: 14, right: 14 },
                theme: 'grid',
                headStyles: { fillColor: [30, 58, 138], textColor: [255, 255, 255], fontSize: 7.5 },
                styles: { fontSize: 7.2, cellPadding: 1.6, textColor: [31, 41, 55] },
                columnStyles: {
                    0: { halign: 'center', cellWidth: 9 },
                    2: { cellWidth: 22 },
                    4: { cellWidth: 16 },
                    5: { halign: 'right', cellWidth: 16 },
                    6: { fontStyle: 'bold', halign: 'center', cellWidth: 24 }
                },
                head: [['#', 'Componente / Analita', 'CAS', 'Valore +/- U', 'Unita', 'U rel %', 'Esito']],
                body: compRows,
                didParseCell: (data) => {
                    if (data.section === 'body' && data.column.index === 6) {
                        const raw = String(data.cell.raw || '');
                        if (raw === 'CONFORME') data.cell.styles.textColor = [22, 101, 52];
                        else if (raw === 'NON CONFORME') data.cell.styles.textColor = [153, 27, 27];
                        else if (raw === 'INCOMPLETO') data.cell.styles.textColor = [146, 64, 14];
                    }
                }
            });
        }
    }

    // Piè di pagina
    const totalPages = doc.internal.getNumberOfPages();
    const versionStr = typeof APP_VERSION !== 'undefined' ? APP_VERSION : 'v1.3.0';
    for (let i = 1; i <= totalPages; i++) {
        doc.setPage(i);
        doc.setFontSize(7.5);
        doc.setTextColor(107, 114, 128);
        doc.text(`Generato offline da MethodPrestations (${versionStr}) — Atlante Tarature`, 14, 290);
        doc.text(`Pagina ${i} di ${totalPages}`, pageW - 34, 290);
    }

    const safeCode = String(asset.code || 'strumento').replace(/[^A-Za-z0-9_-]+/g, '_');
    const safeDate = String(acc.checkedAt || new Date().toISOString().slice(0, 10)).replace(/-/g, '');
    doc.save(`Verbale_Conferma_Metrologica_${safeCode}_${safeDate}.pdf`);
    showToast(`Verbale di Conferma Metrologica PDF esportato per "${asset.code}".`, 'success');
}
