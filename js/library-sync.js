// =================================================================================
// ARCHIVIO UNICO DI LABORATORIO: VERSIONING, MERGE E FILE MASTER CONDIVISO
// Tappa 1: Protezione contro dati obsoleti, riallineamento sicuro metodi predefiniti
// e collegamento diretto (File System Access API + IndexedDB) su cartella condivisa.
// =================================================================================

const PRESET_METHODS_VERSION = 2;
const MASTER_ARCHIVE_FORMAT = 'unccalib-master-archive';
const MASTER_SCHEMA_VERSION = 2;
const MASTER_SYNC_META_KEY = 'unccalib_master_sync_meta';
const MASTER_IDB_NAME = 'unccalib_master_db';
const MASTER_IDB_STORE = 'handles';
const MASTER_IDB_KEY = 'masterFileHandle';

const masterLinkRuntime = {
    initialized: false,
    supported: typeof window !== 'undefined'
        && typeof window.showOpenFilePicker === 'function'
        && typeof window.showSaveFilePicker === 'function'
        && typeof indexedDB !== 'undefined',
    handle: null,
    fileName: null,
    permissionState: 'unknown', // 'unknown' | 'granted' | 'prompt' | 'denied'
    remoteStatus: 'unlinked',   // 'unlinked' | 'needs_permission' | 'synced' | 'remote_newer' | 'local_newer' | 'conflict' | 'error'
    remoteMeta: null,           // { revisionNumber, revision, modifiedBy, identicalContent }
    remoteData: null,
    lastCheckedAt: null,
    lastError: null
};

function getDefaultMasterSyncMeta() {
    return {
        operatorName: '',
        hasUnexportedChanges: false,
        lastExportedRevisionNumber: 0,
        lastExportedAt: null,
        masterFileName: null,
        masterLastSyncedRev: 0,
        masterLastSyncedAt: null,
        masterLastModifiedBy: '',
        dismissedPresetVersion: 0
    };
}

function getMasterSyncMeta() {
    const defaults = getDefaultMasterSyncMeta();
    try {
        const raw = localStorage.getItem(MASTER_SYNC_META_KEY);
        if (!raw) return defaults;
        const parsed = JSON.parse(raw);
        return { ...defaults, ...(parsed && typeof parsed === 'object' ? parsed : {}) };
    } catch (e) {
        console.warn('Impossibile leggere i metadati di sincronizzazione locale:', e);
        return defaults;
    }
}

function saveMasterSyncMeta(patch = {}) {
    const updated = { ...getMasterSyncMeta(), ...patch };
    try {
        localStorage.setItem(MASTER_SYNC_META_KEY, JSON.stringify(updated));
    } catch (e) {
        console.warn('Impossibile salvare i metadati di sincronizzazione locale:', e);
    }
    return updated;
}

function getCurrentOperatorLabel() {
    return String(getMasterSyncMeta().operatorName || '').trim();
}

function setCurrentOperatorLabel(name) {
    const cleaned = String(name || '').trim().slice(0, 60);
    saveMasterSyncMeta({ operatorName: cleaned });
    renderMasterSyncStatusUI();
    return cleaned;
}

function ensureArchiveMetadata(lib) {
    if (!lib || typeof lib !== 'object') return lib;
    if (typeof lib.revisionNumber !== 'number' || !Number.isFinite(lib.revisionNumber) || lib.revisionNumber < 0) {
        lib.revisionNumber = lib.revision ? 1 : 0;
    }
    if (typeof lib.modifiedBy !== 'string') {
        lib.modifiedBy = '';
    }
    if (typeof lib.presetMethodsVersion !== 'number' || !Number.isFinite(lib.presetMethodsVersion)) {
        lib.presetMethodsVersion = 1;
    }
    if (!lib.archiveFormat) lib.archiveFormat = MASTER_ARCHIVE_FORMAT;
    if (!lib.schemaVersion) lib.schemaVersion = MASTER_SCHEMA_VERSION;
    if (!lib.calibrationAtlas || !Array.isArray(lib.calibrationAtlas.assets)) {
        lib.calibrationAtlas = deepCopy(DEFAULT_CALIBRATION_ATLAS);
    }
    if (!Array.isArray(lib.calibrationAtlas.criteriaProfiles) || lib.calibrationAtlas.criteriaProfiles.length === 0) {
        if (typeof DEFAULT_ATLAS_CRITERIA_PROFILES !== 'undefined') {
            lib.calibrationAtlas.criteriaProfiles = deepCopy(DEFAULT_ATLAS_CRITERIA_PROFILES);
        }
    }
    if (!Array.isArray(lib.iqcCharts)) {
        lib.iqcCharts = [];
    }
    return lib;
}

function prepareMasterArchivePayload() {
    const payload = deepCopy(appState.libraries || {});
    ensureArchiveMetadata(payload);
    payload.archiveFormat = MASTER_ARCHIVE_FORMAT;
    payload.schemaVersion = MASTER_SCHEMA_VERSION;
    if (!payload.revision) {
        payload.revision = new Date().toISOString();
    }
    if (!payload.revisionNumber || payload.revisionNumber < 1) {
        payload.revisionNumber = 1;
    }
    const op = getCurrentOperatorLabel();
    if (op) payload.modifiedBy = op;
    return payload;
}

function canonicalStringifyForFingerprint(value) {
    if (value === null || typeof value !== 'object') {
        return JSON.stringify(value);
    }
    if (Array.isArray(value)) {
        return '[' + value.map(canonicalStringifyForFingerprint).join(',') + ']';
    }
    const keys = Object.keys(value).sort();
    return '{' + keys.map(k => JSON.stringify(k) + ':' + canonicalStringifyForFingerprint(value[k])).join(',') + '}';
}

function computeArchiveContentFingerprint(lib) {
    if (!lib || typeof lib !== 'object') return 'empty';
    const core = {
        glassware: lib.glassware || {},
        pipettes: lib.pipettes || {},
        balances: lib.balances || {},
        methods: lib.methods || {},
        calibrationAtlas: lib.calibrationAtlas || {},
        iqcCharts: Array.isArray(lib.iqcCharts) ? lib.iqcCharts : []
    };
    const str = canonicalStringifyForFingerprint(core);
    // Hash veloce FNV-1a a 32 bit + lunghezza (usato solo per rilevare differenze di contenuto)
    let hash = 2166136261;
    for (let i = 0; i < str.length; i++) {
        hash ^= str.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
    }
    return `${str.length}:${(hash >>> 0).toString(16)}`;
}

function formatShortDateTimeIt(isoString) {
    if (!isoString) return 'N/D';
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return 'N/D';
    return d.toLocaleString('it-IT', { dateStyle: 'short', timeStyle: 'short' });
}

function markLibrariesModifiedLocally() {
    saveMasterSyncMeta({ hasUnexportedChanges: true });
    if (masterLinkRuntime.handle) {
        masterLinkRuntime.remoteStatus = masterLinkRuntime.remoteStatus === 'remote_newer'
            ? 'conflict'
            : 'local_newer';
    }
}

function markLibrariesExportedOrSynced(lib, source = 'export') {
    const revNum = Number(lib?.revisionNumber) || 0;
    const revIso = lib?.revision || new Date().toISOString();
    const patch = {
        hasUnexportedChanges: false,
        lastExportedRevisionNumber: revNum,
        lastExportedAt: revIso
    };
    if (source === 'master') {
        patch.masterFileName = masterLinkRuntime.fileName || getMasterSyncMeta().masterFileName;
        patch.masterLastSyncedRev = revNum;
        patch.masterLastSyncedAt = revIso;
        patch.masterLastModifiedBy = lib?.modifiedBy || '';
        masterLinkRuntime.remoteStatus = 'synced';
        masterLinkRuntime.remoteMeta = {
            revisionNumber: revNum,
            revision: revIso,
            modifiedBy: lib?.modifiedBy || '',
            identicalContent: true
        };
        masterLinkRuntime.lastCheckedAt = new Date().toISOString();
    }
    saveMasterSyncMeta(patch);
}

// ---------------------------------------------------------------------------------
// 1. RIALLINEAMENTO SICURO DEI METODI PREDEFINITI (SENZA TOCCARE ATLANTE O PROPRI)
// ---------------------------------------------------------------------------------

function getDefaultMethodNormalized(methodId) {
    const base = DEFAULT_METHODS_LIBRARY?.[methodId];
    if (!base) return null;
    const perf = typeof getMethodPerformance === 'function'
        ? getMethodPerformance(methodId, base)
        : deepCopy(DEFAULT_METHOD_PERFORMANCE_MAP?.[methodId] || {});
    return {
        name: base.name,
        u_rif_perc: Number(base.u_rif_perc),
        u_icv_perc: Number(base.u_icv_perc),
        cv_perc: Number(base.cv_perc),
        performance: perf
    };
}

function normalizeMethodPerfForCompare(perf) {
    const fields = [
        'standardRef', 'pmcScope', 'sourceTier', 'refLegalLimit', 'limitUnit',
        'rangeMin', 'rangeMax', 'loqMax', 'lodMax', 'recoveryMin', 'recoveryMax',
        'cvMax', 'uTargetSnpaPerc', 'uTargetAbsPh', 'snpaNote'
    ];
    const out = {};
    fields.forEach(f => {
        const v = perf ? perf[f] : null;
        out[f] = v === undefined || v === '' ? null : v;
    });
    return out;
}

function getOutdatedPresetMethodsDiff(methodsLib) {
    if (typeof DEFAULT_METHODS_LIBRARY !== 'object' || !DEFAULT_METHODS_LIBRARY) return [];
    const currentMethods = methodsLib && typeof methodsLib === 'object' ? methodsLib : {};
    const diffs = [];

    Object.keys(DEFAULT_METHODS_LIBRARY).forEach(methodId => {
        const target = getDefaultMethodNormalized(methodId);
        if (!target) return;
        const current = currentMethods[methodId];
        if (!current) {
            diffs.push({
                id: methodId,
                type: 'missing',
                currentName: '(Assente)',
                targetName: target.name,
                changes: ['Metodo predefinito non presente nella libreria locale'],
                targetEntry: target
            });
            return;
        }

        const changes = [];
        if (String(current.name || '').trim() !== String(target.name || '').trim()) {
            changes.push(`Nome: "${current.name || '-'}" → "${target.name}"`);
        }
        if (Number(current.u_rif_perc) !== target.u_rif_perc) {
            changes.push(`U rif.: ${current.u_rif_perc ?? '-'}% → ${target.u_rif_perc}%`);
        }
        if (Number(current.u_icv_perc) !== target.u_icv_perc) {
            changes.push(`U ICV: ${current.u_icv_perc ?? '-'}% → ${target.u_icv_perc}%`);
        }
        if (Number(current.cv_perc) !== target.cv_perc) {
            changes.push(`CV max: ${current.cv_perc ?? '-'}% → ${target.cv_perc}%`);
        }

        const currentPerf = typeof getMethodPerformance === 'function'
            ? getMethodPerformance(methodId, current)
            : (current.performance || {});
        const normCurPerf = normalizeMethodPerfForCompare(currentPerf);
        const normTgtPerf = normalizeMethodPerfForCompare(target.performance);
        const perfDiffLabels = [];
        if (normCurPerf.standardRef !== normTgtPerf.standardRef) perfDiffLabels.push('Norma/Metodo');
        if (normCurPerf.rangeMin !== normTgtPerf.rangeMin || normCurPerf.rangeMax !== normTgtPerf.rangeMax) perfDiffLabels.push('Range');
        if (normCurPerf.refLegalLimit !== normTgtPerf.refLegalLimit || normCurPerf.loqMax !== normTgtPerf.loqMax) perfDiffLabels.push('VL/LOQ');
        if (normCurPerf.cvMax !== normTgtPerf.cvMax) perfDiffLabels.push('CV prestazionale');
        if (normCurPerf.uTargetSnpaPerc !== normTgtPerf.uTargetSnpaPerc) perfDiffLabels.push('u_SNPA');
        if (normCurPerf.snpaNote !== normTgtPerf.snpaNote) perfDiffLabels.push('Note tecniche/SNPA');
        if (perfDiffLabels.length > 0) {
            changes.push(`Scheda prestazioni: ${perfDiffLabels.join(', ')}`);
        }

        if (changes.length > 0) {
            diffs.push({
                id: methodId,
                type: 'updated',
                currentName: current.name || methodId,
                targetName: target.name,
                changes,
                targetEntry: target
            });
        }
    });

    return diffs;
}

function getPendingPresetUpdateInfo() {
    const lib = appState?.libraries;
    if (!lib || !lib.methods) return { hasUpdates: false, diffs: [] };
    const diffs = getOutdatedPresetMethodsDiff(lib.methods);
    const localPresetVer = Number(lib.presetMethodsVersion) || 1;
    const hasUpdates = diffs.length > 0 && localPresetVer < PRESET_METHODS_VERSION;
    return {
        hasUpdates,
        anyDifferences: diffs.length > 0,
        localPresetVersion: localPresetVer,
        currentPresetVersion: PRESET_METHODS_VERSION,
        diffs
    };
}

async function actionSyncPresetMethods() {
    const diffs = getOutdatedPresetMethodsDiff(appState.libraries?.methods);
    if (diffs.length === 0) {
        if (appState.libraries) {
            appState.libraries.presetMethodsVersion = PRESET_METHODS_VERSION;
            actionSaveLibraries();
        }
        renderMasterSyncStatusUI();
        showToast('Tutti i metodi predefiniti sono già allineati alla versione più recente.', 'success');
        return;
    }

    const rowsHTML = diffs.map(d => `
        <label class="flex items-start gap-3 p-3 bg-gray-50 border border-gray-200 rounded-md hover:bg-blue-50 cursor-pointer">
            <input type="checkbox" class="mt-1 h-4 w-4 preset-diff-chk" value="${escapeHtml(d.id)}" checked>
            <div class="min-w-0 flex-1 text-xs">
                <div class="font-semibold text-gray-800">
                    ${escapeHtml(d.targetName)}
                    <span class="ml-1 font-mono text-gray-500">(${escapeHtml(d.id)})</span>
                    ${d.type === 'missing' ? '<span class="ml-2 px-1.5 py-0.5 rounded bg-green-100 text-green-800 font-semibold">Nuovo</span>' : '<span class="ml-2 px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 font-semibold">Aggiornato</span>'}
                </div>
                <ul class="mt-1 space-y-0.5 text-gray-600 list-disc pl-4">
                    ${d.changes.map(c => `<li>${escapeHtml(c)}</li>`).join('')}
                </ul>
            </div>
        </label>
    `).join('');

    const confirmed = await formModal.show({
        title: 'Riallinea Metodi Predefiniti',
        wide: true,
        bodyHTML: `
            <div class="space-y-4">
                <div class="p-3 bg-green-50 border border-green-200 rounded-md text-xs text-green-900">
                    <strong>Operazione sicura:</strong> verranno aggiornati solo i metodi ufficiali precaricati selezionati qui sotto.
                    <strong>Vetreria, Pipette, Bilance, Atlante Tarature, Criteri e metodi aggiunti da te non verranno modificati.</strong>
                </div>
                <div class="space-y-2 max-h-80 overflow-y-auto pr-1">
                    ${rowsHTML}
                </div>
            </div>
        `,
        buttons: [
            { text: 'Annulla', isConfirm: false, class: secondaryBtnClass },
            { text: 'Applica Selezionati', isConfirm: true, class: primaryBtnClass }
        ]
    });

    if (!confirmed) return;

    const modalBody = document.getElementById('form-modal-body');
    const selectedIds = Array.from(modalBody.querySelectorAll('.preset-diff-chk:checked')).map(el => el.value);

    if (selectedIds.length === 0) {
        appState.libraries.presetMethodsVersion = PRESET_METHODS_VERSION;
        actionSaveLibraries();
        render();
        showToast('Nessun metodo aggiornato; mantenute le impostazioni locali.', 'info');
        return;
    }

    const diffById = new Map(diffs.map(d => [d.id, d]));
    selectedIds.forEach(id => {
        const entry = diffById.get(id);
        if (entry) {
            appState.libraries.methods[id] = deepCopy(entry.targetEntry);
        }
    });
    appState.libraries.presetMethodsVersion = PRESET_METHODS_VERSION;
    updateLibraryRevision();
    render();
    showToast(`Riallineati ${selectedIds.length} metodi predefiniti senza toccare l'Atlante.`, 'success');
}

// ---------------------------------------------------------------------------------
// 2. ANALISI DIFFERENZE, ANTI-FILE-VECCHIO E UNIONE INTELLIGENTE (MERGE)
// ---------------------------------------------------------------------------------

function parseIsoTimestampMs(iso) {
    if (!iso) return 0;
    const ms = Date.parse(iso);
    return Number.isFinite(ms) ? ms : 0;
}

function getLatestCertTimestampMs(asset) {
    const certs = Array.isArray(asset?.certificates) ? asset.certificates : [];
    let best = parseIsoTimestampMs(asset?.updatedAt || asset?.createdAt);
    certs.forEach(c => {
        const t = parseIsoTimestampMs(c?.updatedAt || c?.createdAt || c?.issueDate);
        if (t > best) best = t;
    });
    return best;
}

function buildAssetLogicalKey(asset) {
    const cat = String(asset?.category || '').trim().toLowerCase();
    const code = String(asset?.code || '').trim().toLowerCase();
    if (cat && code) return `${cat}::${code}`;
    return asset?.id ? `id::${asset.id}` : '';
}

function buildCertLogicalKey(cert) {
    const num = String(cert?.certificateNumber || '').trim().toLowerCase();
    const issue = String(cert?.issueDate || '').trim();
    if (num) return `num::${num}::${issue}`;
    return cert?.id ? `id::${cert.id}` : '';
}

function countDiffSectionKeys(localObj = {}, incomingObj = {}) {
    const localKeys = Object.keys(localObj);
    const incomingKeys = Object.keys(incomingObj);
    const localSet = new Set(localKeys);
    let added = 0;
    let updated = 0;
    incomingKeys.forEach(k => {
        if (!localSet.has(k)) {
            added += 1;
        } else if (canonicalStringifyForFingerprint(localObj[k]) !== canonicalStringifyForFingerprint(incomingObj[k])) {
            updated += 1;
        }
    });
    const onlyLocal = localKeys.filter(k => !Object.prototype.hasOwnProperty.call(incomingObj, k)).length;
    return { added, updated, onlyLocal };
}

function analyzeArchiveComparison(localLibRaw, incomingLibRaw) {
    const localLib = ensureArchiveMetadata(deepCopy(localLibRaw || {}));
    const incomingLib = ensureArchiveMetadata(deepCopy(incomingLibRaw || {}));

    const localFp = computeArchiveContentFingerprint(localLib);
    const incomingFp = computeArchiveContentFingerprint(incomingLib);
    const identicalContent = localFp === incomingFp;

    const localTime = parseIsoTimestampMs(localLib.revision);
    const incomingTime = parseIsoTimestampMs(incomingLib.revision);
    const localRev = Number(localLib.revisionNumber) || 0;
    const incomingRev = Number(incomingLib.revisionNumber) || 0;

    let incomingAgeRelation = 'unknown'; // 'identical' | 'newer' | 'older' | 'equal_meta_different'
    if (identicalContent) {
        incomingAgeRelation = 'identical';
    } else if (localRev > 0 && incomingRev > 0 && incomingRev !== localRev) {
        incomingAgeRelation = incomingRev < localRev ? 'older' : 'newer';
    } else if (localTime > 0 && incomingTime > 0 && Math.abs(incomingTime - localTime) > 1000) {
        incomingAgeRelation = incomingTime < localTime ? 'older' : 'newer';
    } else if (localRev > 0 && incomingRev === 0) {
        incomingAgeRelation = 'older';
    } else if (localRev === 0 && incomingRev > 0) {
        incomingAgeRelation = 'newer';
    } else {
        incomingAgeRelation = 'equal_meta_different';
    }

    const localAssets = Array.isArray(localLib.calibrationAtlas?.assets) ? localLib.calibrationAtlas.assets : [];
    const incomingAssets = Array.isArray(incomingLib.calibrationAtlas?.assets) ? incomingLib.calibrationAtlas.assets : [];
    const localAssetKeys = new Set(localAssets.map(a => buildAssetLogicalKey(a) || a.id));
    const incomingAssetKeys = new Set(incomingAssets.map(a => buildAssetLogicalKey(a) || a.id));

    let atlasAdded = 0;
    let atlasUpdated = 0;
    let newCertsCount = 0;
    const localByKey = new Map();
    localAssets.forEach(a => {
        if (a.id) localByKey.set(`id:${a.id}`, a);
        const lk = buildAssetLogicalKey(a);
        if (lk) localByKey.set(`lk:${lk}`, a);
    });

    incomingAssets.forEach(incAsset => {
        const match = localByKey.get(`id:${incAsset.id}`) || localByKey.get(`lk:${buildAssetLogicalKey(incAsset)}`);
        if (!match) {
            atlasAdded += 1;
            newCertsCount += Array.isArray(incAsset.certificates) ? incAsset.certificates.length : 0;
        } else {
            if (canonicalStringifyForFingerprint(match) !== canonicalStringifyForFingerprint(incAsset)) {
                atlasUpdated += 1;
            }
            const existingCertKeys = new Set((match.certificates || []).map(c => buildCertLogicalKey(c) || c.id));
            (incAsset.certificates || []).forEach(c => {
                const ck = buildCertLogicalKey(c) || c.id;
                if (!existingCertKeys.has(ck)) newCertsCount += 1;
            });
        }
    });
    const atlasOnlyLocal = localAssets.filter(a => {
        const lk = buildAssetLogicalKey(a) || a.id;
        return !incomingAssetKeys.has(lk) && !incomingAssets.some(ia => ia.id === a.id);
    }).length;

    const localCharts = Array.isArray(localLib.iqcCharts) ? localLib.iqcCharts : [];
    const incomingCharts = Array.isArray(incomingLib.iqcCharts) ? incomingLib.iqcCharts : [];
    const buildChartKey = (c) => {
        const code = String(c?.code || '').trim().toLowerCase();
        return code ? `code::${code}` : (c?.id ? `id::${c.id}` : '');
    };
    const buildPtKey = (pt) => {
        const d = String(pt?.date || '').trim();
        const v = String(pt?.value ?? '').trim();
        const b = String(pt?.batchRef || '').trim().toLowerCase();
        return (d && v !== '') ? `pt::${d}::${v}::${b}` : (pt?.id ? `id::${pt.id}` : '');
    };
    const localChartMap = new Map();
    localCharts.forEach(c => {
        if (c?.id) localChartMap.set(`id:${c.id}`, c);
        const ck = buildChartKey(c);
        if (ck) localChartMap.set(`ck:${ck}`, c);
    });
    const incomingChartKeys = new Set(incomingCharts.map(buildChartKey).filter(Boolean));
    let iqcAdded = 0;
    let iqcUpdated = 0;
    let iqcNewPoints = 0;
    incomingCharts.forEach(incC => {
        const match = (incC?.id && localChartMap.get(`id:${incC.id}`)) || localChartMap.get(`ck:${buildChartKey(incC)}`);
        if (!match) {
            iqcAdded += 1;
            iqcNewPoints += Array.isArray(incC?.points) ? incC.points.length : 0;
        } else {
            if (canonicalStringifyForFingerprint(match) !== canonicalStringifyForFingerprint(incC)) {
                iqcUpdated += 1;
            }
            const existingPtKeys = new Set((match.points || []).map(p => buildPtKey(p) || p.id));
            (incC.points || []).forEach(p => {
                const pk = buildPtKey(p) || p.id;
                if (!existingPtKeys.has(pk) && !(p?.id && (match.points || []).some(mp => mp.id === p.id))) {
                    iqcNewPoints += 1;
                }
            });
        }
    });
    const iqcOnlyLocal = localCharts.filter(c => {
        const ck = buildChartKey(c);
        return (!ck || !incomingChartKeys.has(ck)) && !incomingCharts.some(ic => ic.id === c.id);
    }).length;

    return {
        identicalContent,
        incomingAgeRelation,
        isOlderWarning: incomingAgeRelation === 'older',
        localMeta: {
            revisionNumber: localRev,
            revision: localLib.revision,
            modifiedBy: localLib.modifiedBy || '',
            presetMethodsVersion: localLib.presetMethodsVersion || 1,
            assetsCount: localAssets.length
        },
        incomingMeta: {
            revisionNumber: incomingRev,
            revision: incomingLib.revision,
            modifiedBy: incomingLib.modifiedBy || '',
            presetMethodsVersion: incomingLib.presetMethodsVersion || 1,
            assetsCount: incomingAssets.length
        },
        diffCounts: {
            glassware: countDiffSectionKeys(localLib.glassware, incomingLib.glassware),
            pipettes: countDiffSectionKeys(localLib.pipettes, incomingLib.pipettes),
            balances: countDiffSectionKeys(localLib.balances, incomingLib.balances),
            methods: countDiffSectionKeys(localLib.methods, incomingLib.methods),
            atlas: { added: atlasAdded, updated: atlasUpdated, onlyLocal: atlasOnlyLocal, newCerts: newCertsCount },
            iqc: { added: iqcAdded, updated: iqcUpdated, onlyLocal: iqcOnlyLocal, newPoints: iqcNewPoints }
        }
    };
}

function mergeIqcChartsLists(localCharts = [], incomingCharts = [], preferIncomingTie = true) {
    const buildChartKey = (c) => {
        const code = String(c?.code || '').trim().toLowerCase();
        return code ? `code::${code}` : (c?.id ? `id::${c.id}` : '');
    };
    const buildPtKey = (pt) => {
        const d = String(pt?.date || '').trim();
        const v = String(pt?.value ?? '').trim();
        const b = String(pt?.batchRef || '').trim().toLowerCase();
        return (d && v !== '') ? `pt::${d}::${v}::${b}` : (pt?.id ? `id::${pt.id}` : '');
    };

    const mergePoints = (localPts = [], incomingPts = []) => {
        const mergedPts = [];
        const byKey = new Map();
        const pushOrMerge = (pt, isIncoming) => {
            const copy = deepCopy(pt);
            const idKey = copy.id ? `id:${copy.id}` : '';
            const logKey = buildPtKey(copy);
            const idx = (idKey && byKey.has(idKey))
                ? byKey.get(idKey)
                : (logKey && byKey.has(logKey) ? byKey.get(logKey) : undefined);
            if (idx === undefined) {
                const newIdx = mergedPts.length;
                mergedPts.push(copy);
                if (idKey) byKey.set(idKey, newIdx);
                if (logKey) byKey.set(logKey, newIdx);
                return;
            }
            const cur = mergedPts[idx];
            const curT = parseIsoTimestampMs(cur.updatedAt || cur.createdAt);
            const incT = parseIsoTimestampMs(copy.updatedAt || copy.createdAt);
            if (incT !== curT ? incT > curT : (isIncoming && preferIncomingTie)) {
                mergedPts[idx] = { ...cur, ...copy, id: cur.id || copy.id };
            }
        };
        (localPts || []).forEach(p => pushOrMerge(p, false));
        (incomingPts || []).forEach(p => pushOrMerge(p, true));
        return mergedPts.sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
    };

    const merged = deepCopy(localCharts || []);
    const indexByKey = new Map();
    merged.forEach((c, idx) => {
        if (c?.id) indexByKey.set(`id:${c.id}`, idx);
        const ck = buildChartKey(c);
        if (ck) indexByKey.set(`ck:${ck}`, idx);
    });

    (incomingCharts || []).forEach(incC => {
        const ck = buildChartKey(incC);
        const idx = (incC?.id && indexByKey.has(`id:${incC.id}`))
            ? indexByKey.get(`id:${incC.id}`)
            : (ck && indexByKey.has(`ck:${ck}`) ? indexByKey.get(`ck:${ck}`) : undefined);
        if (idx === undefined) {
            const newIdx = merged.length;
            merged.push(deepCopy(incC));
            if (incC?.id) indexByKey.set(`id:${incC.id}`, newIdx);
            if (ck) indexByKey.set(`ck:${ck}`, newIdx);
            return;
        }
        const curC = merged[idx];
        const curT = parseIsoTimestampMs(curC.updatedAt || curC.createdAt);
        const incT = parseIsoTimestampMs(incC.updatedAt || incC.createdAt);
        const takeInc = incT !== curT ? incT > curT : preferIncomingTie;
        const mergedPoints = mergePoints(curC.points, incC.points);
        merged[idx] = takeInc
            ? { ...deepCopy(curC), ...deepCopy(incC), id: curC.id || incC.id, points: mergedPoints }
            : { ...deepCopy(incC), ...deepCopy(curC), id: curC.id || incC.id, points: mergedPoints };
    });

    return merged;
}

function mergeCertificatesLists(localCerts = [], incomingCerts = [], preferIncomingTie = true) {
    const merged = [];
    const byLogicalKey = new Map();

    const insertOrMergeCert = (cert, isIncoming) => {
        const copy = deepCopy(cert);
        const keyById = copy.id ? `id:${copy.id}` : '';
        const keyByNum = buildCertLogicalKey(copy);
        const existingIdx = (keyById && byLogicalKey.has(keyById))
            ? byLogicalKey.get(keyById)
            : (keyByNum && byLogicalKey.has(keyByNum) ? byLogicalKey.get(keyByNum) : undefined);

        if (existingIdx === undefined) {
            const idx = merged.length;
            merged.push(copy);
            if (keyById) byLogicalKey.set(keyById, idx);
            if (keyByNum) byLogicalKey.set(keyByNum, idx);
            return;
        }

        const cur = merged[existingIdx];
        const curTime = parseIsoTimestampMs(cur.updatedAt || cur.createdAt);
        const incTime = parseIsoTimestampMs(copy.updatedAt || copy.createdAt);
        const curHasCheck = Boolean(cur.acceptabilityCheck);
        const incHasCheck = Boolean(copy.acceptabilityCheck);

        let pickIncoming = isIncoming && preferIncomingTie;
        if (incTime !== curTime) {
            pickIncoming = incTime > curTime;
        } else if (incHasCheck !== curHasCheck) {
            pickIncoming = incHasCheck;
        }

        if (pickIncoming) {
            merged[existingIdx] = {
                ...cur,
                ...copy,
                id: cur.id || copy.id,
                acceptabilityCheck: copy.acceptabilityCheck || cur.acceptabilityCheck
            };
        } else if (!cur.acceptabilityCheck && copy.acceptabilityCheck) {
            cur.acceptabilityCheck = deepCopy(copy.acceptabilityCheck);
        }
    };

    (localCerts || []).forEach(c => insertOrMergeCert(c, false));
    (incomingCerts || []).forEach(c => insertOrMergeCert(c, true));
    return merged;
}

function mergeMasterArchives(localLibRaw, incomingLibRaw) {
    const localLib = ensureArchiveMetadata(deepCopy(localLibRaw || {}));
    const incomingLib = ensureArchiveMetadata(deepCopy(incomingLibRaw || {}));

    const analysis = analyzeArchiveComparison(localLib, incomingLib);
    const preferIncomingTie = analysis.incomingAgeRelation !== 'older';

    const mergeDict = (secLocal = {}, secIncoming = {}) => {
        const res = deepCopy(secLocal);
        Object.keys(secIncoming).forEach(k => {
            if (!Object.prototype.hasOwnProperty.call(res, k)) {
                res[k] = deepCopy(secIncoming[k]);
            } else if (canonicalStringifyForFingerprint(res[k]) !== canonicalStringifyForFingerprint(secIncoming[k])) {
                if (preferIncomingTie) {
                    res[k] = deepCopy(secIncoming[k]);
                }
            }
        });
        return res;
    };

    const mergeMethods = (mLocal = {}, mIncoming = {}) => {
        const res = deepCopy(mLocal);
        Object.keys(mIncoming).forEach(k => {
            if (!Object.prototype.hasOwnProperty.call(res, k)) {
                res[k] = deepCopy(mIncoming[k]);
            } else {
                const lPerf = Boolean(res[k]?.performance);
                const iPerf = Boolean(mIncoming[k]?.performance);
                if (preferIncomingTie && (iPerf || !lPerf)) {
                    res[k] = deepCopy(mIncoming[k]);
                } else if (!lPerf && iPerf) {
                    res[k].performance = deepCopy(mIncoming[k].performance);
                }
            }
        });
        return res;
    };

    // Merge Atlante Tarature (asset + certificati + profili criteri)
    const localAtlas = localLib.calibrationAtlas || deepCopy(DEFAULT_CALIBRATION_ATLAS);
    const incomingAtlas = incomingLib.calibrationAtlas || deepCopy(DEFAULT_CALIBRATION_ATLAS);

    const mergedAssets = deepCopy(localAtlas.assets || []);
    const assetIndexByKey = new Map();
    mergedAssets.forEach((a, idx) => {
        if (a.id) assetIndexByKey.set(`id:${a.id}`, idx);
        const lk = buildAssetLogicalKey(a);
        if (lk) assetIndexByKey.set(`lk:${lk}`, idx);
    });

    (incomingAtlas.assets || []).forEach(incAsset => {
        const lk = buildAssetLogicalKey(incAsset);
        const foundIdx = (incAsset.id && assetIndexByKey.has(`id:${incAsset.id}`))
            ? assetIndexByKey.get(`id:${incAsset.id}`)
            : (lk && assetIndexByKey.has(`lk:${lk}`) ? assetIndexByKey.get(`lk:${lk}`) : undefined);

        if (foundIdx === undefined) {
            const newIdx = mergedAssets.length;
            mergedAssets.push(deepCopy(incAsset));
            if (incAsset.id) assetIndexByKey.set(`id:${incAsset.id}`, newIdx);
            if (lk) assetIndexByKey.set(`lk:${lk}`, newIdx);
            return;
        }

        const curAsset = mergedAssets[foundIdx];
        const curTime = getLatestCertTimestampMs(curAsset);
        const incTime = getLatestCertTimestampMs(incAsset);
        const takeIncomingMeta = incTime !== curTime ? incTime > curTime : preferIncomingTie;
        const mergedCerts = mergeCertificatesLists(curAsset.certificates, incAsset.certificates, takeIncomingMeta);

        mergedAssets[foundIdx] = takeIncomingMeta
            ? { ...deepCopy(curAsset), ...deepCopy(incAsset), id: curAsset.id || incAsset.id, certificates: mergedCerts }
            : { ...deepCopy(incAsset), ...deepCopy(curAsset), id: curAsset.id || incAsset.id, certificates: mergedCerts };
    });

    const mergedProfilesMap = new Map();
    (localAtlas.criteriaProfiles || []).forEach(p => {
        if (p?.id) mergedProfilesMap.set(p.id, deepCopy(p));
    });
    (incomingAtlas.criteriaProfiles || []).forEach(p => {
        if (!p?.id) return;
        const cur = mergedProfilesMap.get(p.id);
        if (!cur) {
            mergedProfilesMap.set(p.id, deepCopy(p));
        } else {
            const curT = parseIsoTimestampMs(cur.updatedAt);
            const incT = parseIsoTimestampMs(p.updatedAt);
            if (incT !== curT ? incT > curT : preferIncomingTie) {
                mergedProfilesMap.set(p.id, deepCopy(p));
            }
        }
    });

    const maxPresetVer = Math.max(
        Number(localLib.presetMethodsVersion) || 1,
        Number(incomingLib.presetMethodsVersion) || 1
    );
    const maxRevNum = Math.max(
        Number(localLib.revisionNumber) || 0,
        Number(incomingLib.revisionNumber) || 0
    );

    const localCharts = Array.isArray(localLib.iqcCharts) ? localLib.iqcCharts : [];
    const incomingCharts = Array.isArray(incomingLib.iqcCharts) ? incomingLib.iqcCharts : [];
    const mergedCharts = mergeIqcChartsLists(localCharts, incomingCharts, preferIncomingTie);

    const merged = {
        archiveFormat: MASTER_ARCHIVE_FORMAT,
        schemaVersion: MASTER_SCHEMA_VERSION,
        revision: new Date().toISOString(),
        revisionNumber: maxRevNum + 1,
        modifiedBy: getCurrentOperatorLabel() || incomingLib.modifiedBy || localLib.modifiedBy || '',
        presetMethodsVersion: maxPresetVer,
        glassware: mergeDict(localLib.glassware, incomingLib.glassware),
        pipettes: mergeDict(localLib.pipettes, incomingLib.pipettes),
        balances: mergeDict(localLib.balances, incomingLib.balances),
        methods: mergeMethods(localLib.methods, incomingLib.methods),
        calibrationAtlas: {
            expiryWarningDays: preferIncomingTie
                ? (incomingAtlas.expiryWarningDays || localAtlas.expiryWarningDays || 30)
                : (localAtlas.expiryWarningDays || incomingAtlas.expiryWarningDays || 30),
            assets: mergedAssets,
            criteriaProfiles: Array.from(mergedProfilesMap.values())
        },
        iqcCharts: mergedCharts
    };

    return ensureArchiveMetadata(merged);
}

function normalizeIncomingArchiveObject(raw) {
    if (!raw || typeof raw !== 'object') {
        throw new Error('Il file JSON non contiene un oggetto valido.');
    }
    if (!raw.glassware || !raw.pipettes) {
        throw new Error("Il file JSON non ha la struttura corretta (mancano 'glassware' o 'pipettes').");
    }
    const copy = deepCopy(raw);
    if (!copy.balances) copy.balances = deepCopy(appState.libraries?.balances || DEFAULT_BALANCES_LIBRARY);
    if (!copy.methods) copy.methods = deepCopy(appState.libraries?.methods || DEFAULT_METHODS_LIBRARY);
    if (!copy.calibrationAtlas || !Array.isArray(copy.calibrationAtlas.assets)) {
        copy.calibrationAtlas = deepCopy(appState.libraries?.calibrationAtlas || DEFAULT_CALIBRATION_ATLAS);
    }
    if (!Array.isArray(copy.iqcCharts)) {
        copy.iqcCharts = deepCopy(appState.libraries?.iqcCharts || []);
    }
    // Se un vecchio export non aveva i metodi predefiniti aggiornati, li teniamo marcati a v1 così viene proposto il riallineamento sicuro
    if (typeof copy.presetMethodsVersion !== 'number') {
        const diffs = getOutdatedPresetMethodsDiff(copy.methods);
        copy.presetMethodsVersion = diffs.length === 0 ? PRESET_METHODS_VERSION : 1;
    }
    return ensureArchiveMetadata(copy);
}

function applyArchiveToAppState(newLib, options = {}) {
    const {
        source = 'import', // 'import' | 'master' | 'merge'
        keepRevisionFromIncoming = false
    } = options;

    const prepared = ensureArchiveMetadata(deepCopy(newLib));
    if (!keepRevisionFromIncoming) {
        prepared.revision = new Date().toISOString();
        prepared.revisionNumber = (Number(prepared.revisionNumber) || 0) + 1;
        const op = getCurrentOperatorLabel();
        if (op) prepared.modifiedBy = op;
    }

    appState.libraries = prepared;
    actionSaveLibraries();

    if (source === 'master') {
        markLibrariesExportedOrSynced(prepared, 'master');
    } else if (source === 'import') {
        saveMasterSyncMeta({
            hasUnexportedChanges: false,
            lastExportedRevisionNumber: prepared.revisionNumber,
            lastExportedAt: prepared.revision
        });
    } else {
        // Dopo un merge, in genere conviene risalvare il risultato unito sul File Master
        markLibrariesModifiedLocally();
    }

    render();
}

async function openArchiveComparisonModal(incomingRaw, sourceLabel = 'File importato', options = {}) {
    const { isMasterFile = false, preSaveConflictCheck = false } = options;
    const incoming = normalizeIncomingArchiveObject(incomingRaw);
    const analysis = analyzeArchiveComparison(appState.libraries, incoming);

    if (analysis.identicalContent && !preSaveConflictCheck) {
        if (isMasterFile) {
            markLibrariesExportedOrSynced(incoming, 'master');
            renderMasterSyncStatusUI();
        }
        showToast('Nessuna differenza trovata: i tuoi dati locali coincidono già con questo file.', 'success');
        return { applied: false, identical: true };
    }

    let bannerHTML = '';
    if (preSaveConflictCheck) {
        bannerHTML = `
            <div class="p-3 bg-orange-50 border-l-4 border-orange-500 text-orange-900 rounded text-xs">
                <strong>Attenzione — Conflitto rilevato sul File Master!</strong><br>
                Mentre stavi lavorando, sul File Master su disco è stata salvata una versione diversa
                (${incoming.revisionNumber ? `Rev. ${incoming.revisionNumber}` : 'senza rev.'} del ${formatShortDateTimeIt(incoming.revision)}
                ${incoming.modifiedBy ? ` da <strong>${escapeHtml(incoming.modifiedBy)}</strong>` : ''}).
                Ti consigliamo di <strong>Unire i due archivi</strong> prima di salvare, così non perdi il lavoro dei colleghi né il tuo.
            </div>
        `;
    } else if (analysis.isOlderWarning) {
        bannerHTML = `
            <div class="p-3 bg-red-50 border-l-4 border-red-600 text-red-900 rounded text-xs">
                <strong>ATTENZIONE — File più vecchio di quello aperto!</strong><br>
                Il file selezionato (<em>${escapeHtml(sourceLabel)}</em>) risulta precedente alla versione già salvata su questo PC.
                Se scegli "Sostituisci tutto" potresti perdere modifiche o certificati recenti. Usa "Unisci in sicurezza" o annulla.
            </div>
        `;
    } else if (analysis.incomingAgeRelation === 'newer') {
        bannerHTML = `
            <div class="p-3 bg-blue-50 border-l-4 border-blue-600 text-blue-900 rounded text-xs">
                <strong>Trovata versione più recente (${escapeHtml(sourceLabel)}):</strong>
                puoi sostituire i dati locali con la versione ufficiale oppure unire eventuali aggiunte fatte su questo PC.
            </div>
        `;
    }

    const formatSecRow = (label, diff) => {
        return `
            <tr class="border-t border-gray-200">
                <td class="py-1.5 px-2 font-medium text-gray-800">${label}</td>
                <td class="py-1.5 px-2 text-center">${diff.added > 0 ? `<span class="text-green-700 font-semibold">+${diff.added}</span>` : '0'}</td>
                <td class="py-1.5 px-2 text-center">${diff.updated > 0 ? `<span class="text-blue-700 font-semibold">${diff.updated}</span>` : '0'}</td>
                <td class="py-1.5 px-2 text-center">${diff.onlyLocal > 0 ? `<span class="text-amber-700 font-semibold">${diff.onlyLocal}</span>` : '0'}</td>
            </tr>
        `;
    };

    const defaultMode = (analysis.isOlderWarning || preSaveConflictCheck || getMasterSyncMeta().hasUnexportedChanges)
        ? 'merge'
        : 'replace';

    const bodyHTML = `
        <div class="space-y-4">
            ${bannerHTML}
            <div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div class="p-3 bg-gray-50 border rounded-md">
                    <div class="font-bold text-gray-700 uppercase mb-1">Archivio Attuale (questo PC)</div>
                    <div>Revisione: <strong>Rev. ${analysis.localMeta.revisionNumber || 0}</strong></div>
                    <div>Data: <strong>${escapeHtml(formatShortDateTimeIt(analysis.localMeta.revision))}</strong></div>
                    <div>Operatore: <strong>${escapeHtml(analysis.localMeta.modifiedBy || 'Non indicato')}</strong></div>
                    <div>Schede Atlante: <strong>${analysis.localMeta.assetsCount}</strong></div>
                </div>
                <div class="p-3 bg-indigo-50 border border-indigo-200 rounded-md">
                    <div class="font-bold text-indigo-900 uppercase mb-1">${escapeHtml(sourceLabel)}</div>
                    <div>Revisione: <strong>Rev. ${analysis.incomingMeta.revisionNumber || 0}</strong></div>
                    <div>Data: <strong>${escapeHtml(formatShortDateTimeIt(analysis.incomingMeta.revision))}</strong></div>
                    <div>Operatore: <strong>${escapeHtml(analysis.incomingMeta.modifiedBy || 'Non indicato')}</strong></div>
                    <div>Schede Atlante: <strong>${analysis.incomingMeta.assetsCount}</strong></div>
                </div>
            </div>
            <div class="border rounded-md overflow-hidden">
                <table class="w-full text-xs">
                    <thead class="bg-gray-100 text-gray-700">
                        <tr>
                            <th class="py-1.5 px-2 text-left">Sezione</th>
                            <th class="py-1.5 px-2 text-center">Nuove dal file</th>
                            <th class="py-1.5 px-2 text-center">Diverse</th>
                            <th class="py-1.5 px-2 text-center">Solo sul tuo PC</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${formatSecRow('Vetreria', analysis.diffCounts.glassware)}
                        ${formatSecRow('Pipette', analysis.diffCounts.pipettes)}
                        ${formatSecRow('Bilance', analysis.diffCounts.balances)}
                        ${formatSecRow('Metodi e Criteri', analysis.diffCounts.methods)}
                        <tr class="border-t border-gray-200">
                            <td class="py-1.5 px-2 font-medium text-gray-800">Atlante Tarature (Schede / Certificati)</td>
                            <td class="py-1.5 px-2 text-center">${analysis.diffCounts.atlas.added > 0 ? `<span class="text-green-700 font-semibold">+${analysis.diffCounts.atlas.added}</span>` : '0'} (${analysis.diffCounts.atlas.newCerts} cert.)</td>
                            <td class="py-1.5 px-2 text-center">${analysis.diffCounts.atlas.updated > 0 ? `<span class="text-blue-700 font-semibold">${analysis.diffCounts.atlas.updated}</span>` : '0'}</td>
                            <td class="py-1.5 px-2 text-center">${analysis.diffCounts.atlas.onlyLocal > 0 ? `<span class="text-amber-700 font-semibold">${analysis.diffCounts.atlas.onlyLocal}</span>` : '0'}</td>
                        </tr>
                        <tr class="border-t border-gray-200">
                            <td class="py-1.5 px-2 font-medium text-gray-800">Carte di Controllo IQC (Carte / Punti)</td>
                            <td class="py-1.5 px-2 text-center">${(analysis.diffCounts.iqc?.added || 0) > 0 ? `<span class="text-green-700 font-semibold">+${analysis.diffCounts.iqc.added}</span>` : '0'} (${analysis.diffCounts.iqc?.newPoints || 0} pt.)</td>
                            <td class="py-1.5 px-2 text-center">${(analysis.diffCounts.iqc?.updated || 0) > 0 ? `<span class="text-blue-700 font-semibold">${analysis.diffCounts.iqc.updated}</span>` : '0'}</td>
                            <td class="py-1.5 px-2 text-center">${(analysis.diffCounts.iqc?.onlyLocal || 0) > 0 ? `<span class="text-amber-700 font-semibold">${analysis.diffCounts.iqc.onlyLocal}</span>` : '0'}</td>
                        </tr>
                    </tbody>
                </table>
            </div>
            <div class="p-3 bg-gray-50 border rounded-md space-y-2 text-xs">
                <div class="font-semibold text-gray-700 uppercase">Come vuoi procedere?</div>
                <label class="flex items-start gap-2 cursor-pointer">
                    <input type="radio" name="archive-import-mode" value="merge" class="mt-0.5" ${defaultMode === 'merge' ? 'checked' : ''}>
                    <span>
                        <strong>Unisci in sicurezza (Consigliato se entrambi hanno modifiche)</strong><br>
                        <span class="text-gray-600">Conserva le voci di entrambi gli archivi e per ogni strumento/certificato tiene la versione più recente senza creare doppioni.</span>
                    </span>
                </label>
                <label class="flex items-start gap-2 cursor-pointer">
                    <input type="radio" name="archive-import-mode" value="replace" class="mt-0.5" ${defaultMode === 'replace' ? 'checked' : ''}>
                    <span>
                        <strong>Sostituisci tutto con ${escapeHtml(sourceLabel)}</strong><br>
                        <span class="text-gray-600">Sovrascrive le librerie e l'Atlante di questo PC esattamente con il contenuto del file.</span>
                    </span>
                </label>
            </div>
        </div>
    `;

    const confirmed = await formModal.show({
        title: `Confronto Archivio — ${sourceLabel}`,
        wide: true,
        bodyHTML,
        buttons: [
            { text: 'Annulla', isConfirm: false, class: secondaryBtnClass },
            { text: 'Conferma e Applica', isConfirm: true, class: analysis.isOlderWarning ? primaryBtnClass.replace('bg-blue-600', 'bg-red-600').replace('hover:bg-blue-700', 'hover:bg-red-700') : primaryBtnClass }
        ]
    });

    if (!confirmed) return { applied: false, cancelled: true };

    const modalBody = document.getElementById('form-modal-body');
    const mode = modalBody.querySelector('input[name="archive-import-mode"]:checked')?.value || defaultMode;

    if (mode === 'merge') {
        const merged = mergeMasterArchives(appState.libraries, incoming);
        applyArchiveToAppState(merged, { source: 'merge', keepRevisionFromIncoming: true });
        showToast('Archivi uniti mantenendo le versioni più recenti e tutti i certificati.', 'success');
        return { applied: true, mode: 'merge', mergedLib: merged };
    }

    applyArchiveToAppState(incoming, {
        source: isMasterFile ? 'master' : 'import',
        keepRevisionFromIncoming: true
    });
    showToast(`Archivio sostituito con successo da "${sourceLabel}".`, 'success');
    return { applied: true, mode: 'replace', mergedLib: incoming };
}

// ---------------------------------------------------------------------------------
// 3. STRADA 1: COLLEGAMENTO DIRETTO A FILE MASTER CONDIVISO (File System Access + IDB)
// ---------------------------------------------------------------------------------

function openMasterHandleDB() {
    return new Promise((resolve, reject) => {
        if (typeof indexedDB === 'undefined') {
            reject(new Error('IndexedDB non disponibile'));
            return;
        }
        const req = indexedDB.open(MASTER_IDB_NAME, 1);
        req.onupgradeneeded = () => {
            const db = req.result;
            if (!db.objectStoreNames.contains(MASTER_IDB_STORE)) {
                db.createObjectStore(MASTER_IDB_STORE);
            }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error || new Error('Errore apertura IndexedDB'));
    });
}

async function idbSaveMasterHandle(handle) {
    const db = await openMasterHandleDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(MASTER_IDB_STORE, 'readwrite');
        tx.objectStore(MASTER_IDB_STORE).put(handle, MASTER_IDB_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
    });
}

async function idbLoadMasterHandle() {
    try {
        const db = await openMasterHandleDB();
        return await new Promise((resolve) => {
            const tx = db.transaction(MASTER_IDB_STORE, 'readonly');
            const req = tx.objectStore(MASTER_IDB_STORE).get(MASTER_IDB_KEY);
            req.onsuccess = () => resolve(req.result || null);
            req.onerror = () => resolve(null);
        });
    } catch (_) {
        return null;
    }
}

async function idbClearMasterHandle() {
    try {
        const db = await openMasterHandleDB();
        return await new Promise((resolve) => {
            const tx = db.transaction(MASTER_IDB_STORE, 'readwrite');
            tx.objectStore(MASTER_IDB_STORE).delete(MASTER_IDB_KEY);
            tx.oncomplete = () => resolve();
            tx.onerror = () => resolve();
        });
    } catch (_) {
        // Ignora errori secondari
    }
}

async function verifyHandlePermission(handle, requestIfNeeded = false) {
    if (!handle || typeof handle.queryPermission !== 'function') return 'denied';
    const opts = { mode: 'readwrite' };
    try {
        let perm = await handle.queryPermission(opts);
        if (perm !== 'granted' && requestIfNeeded && typeof handle.requestPermission === 'function') {
            perm = await handle.requestPermission(opts);
        }
        return perm;
    } catch (_) {
        return 'denied';
    }
}

async function readMasterFileContent(handle) {
    const file = await handle.getFile();
    const text = await file.text();
    if (!text || !text.trim()) {
        return { isEmpty: true, data: null };
    }
    const parsed = JSON.parse(text);
    const normalized = normalizeIncomingArchiveObject(parsed);
    return { isEmpty: false, data: normalized };
}

async function inspectConnectedMasterFile(requestPermission = false) {
    if (!masterLinkRuntime.handle) {
        masterLinkRuntime.remoteStatus = 'unlinked';
        renderMasterSyncStatusUI();
        return null;
    }

    const perm = await verifyHandlePermission(masterLinkRuntime.handle, requestPermission);
    masterLinkRuntime.permissionState = perm;

    if (perm !== 'granted') {
        masterLinkRuntime.remoteStatus = 'needs_permission';
        renderMasterSyncStatusUI();
        return null;
    }

    try {
        const { isEmpty, data } = await readMasterFileContent(masterLinkRuntime.handle);
        masterLinkRuntime.lastCheckedAt = new Date().toISOString();
        masterLinkRuntime.lastError = null;

        if (isEmpty) {
            masterLinkRuntime.remoteStatus = 'local_newer';
            masterLinkRuntime.remoteMeta = null;
            masterLinkRuntime.remoteData = null;
            renderMasterSyncStatusUI();
            return { isEmpty: true, data: null };
        }

        const analysis = analyzeArchiveComparison(appState.libraries, data);
        const localDirty = getMasterSyncMeta().hasUnexportedChanges;
        masterLinkRuntime.remoteData = data;
        masterLinkRuntime.remoteMeta = {
            revisionNumber: analysis.incomingMeta.revisionNumber,
            revision: analysis.incomingMeta.revision,
            modifiedBy: analysis.incomingMeta.modifiedBy,
            identicalContent: analysis.identicalContent
        };

        if (analysis.identicalContent) {
            masterLinkRuntime.remoteStatus = 'synced';
            markLibrariesExportedOrSynced(data, 'master');
        } else if (analysis.incomingAgeRelation === 'newer') {
            masterLinkRuntime.remoteStatus = localDirty ? 'conflict' : 'remote_newer';
        } else if (analysis.incomingAgeRelation === 'older') {
            masterLinkRuntime.remoteStatus = 'local_newer';
        } else {
            masterLinkRuntime.remoteStatus = localDirty ? 'conflict' : 'remote_newer';
        }

        renderMasterSyncStatusUI();
        return { isEmpty: false, data, analysis };
    } catch (err) {
        masterLinkRuntime.remoteStatus = 'error';
        masterLinkRuntime.lastError = err.message || 'Errore lettura File Master';
        renderMasterSyncStatusUI();
        return null;
    }
}

async function initLibrarySyncOnStartup() {
    if (masterLinkRuntime.initialized) return;
    masterLinkRuntime.initialized = true;

    const meta = getMasterSyncMeta();
    if (!masterLinkRuntime.supported) {
        renderMasterSyncStatusUI();
        return;
    }

    const handle = await idbLoadMasterHandle();
    if (handle) {
        masterLinkRuntime.handle = handle;
        masterLinkRuntime.fileName = handle.name || meta.masterFileName || 'Archivio_Master.json';
        await inspectConnectedMasterFile(false);
    } else {
        renderMasterSyncStatusUI();
    }
}

async function actionLinkMasterFile(mode = 'open') {
    if (!masterLinkRuntime.supported) {
        showToast('Il collegamento diretto a cartella richiede Chrome o Edge (usa Importa/Esporta .json su questo browser).', 'warning');
        return;
    }

    try {
        let handle = null;
        if (mode === 'create') {
            handle = await window.showSaveFilePicker({
                suggestedName: 'Archivio_Master_Laboratorio.json',
                types: [{ description: 'Archivio Master JSON', accept: { 'application/json': ['.json'] } }]
            });
        } else {
            const handles = await window.showOpenFilePicker({
                multiple: false,
                types: [{ description: 'Archivio Master JSON', accept: { 'application/json': ['.json'] } }]
            });
            handle = handles && handles[0];
        }
        if (!handle) return;

        const perm = await verifyHandlePermission(handle, true);
        if (perm !== 'granted') {
            showToast('Permesso di lettura/scrittura sul file negato dal browser.', 'warning');
            return;
        }

        masterLinkRuntime.handle = handle;
        masterLinkRuntime.fileName = handle.name;
        masterLinkRuntime.permissionState = perm;
        await idbSaveMasterHandle(handle);
        saveMasterSyncMeta({ masterFileName: handle.name });

        if (mode === 'create') {
            await writeCurrentArchiveToMasterHandle(handle);
            showToast(`File Master "${handle.name}" creato e collegato!`, 'success');
            return;
        }

        const res = await inspectConnectedMasterFile(true);
        if (!res) return;
        if (res.isEmpty) {
            await writeCurrentArchiveToMasterHandle(handle);
            showToast(`File Master "${handle.name}" inizializzato con l'archivio corrente.`, 'success');
            return;
        }

        const outcome = await openArchiveComparisonModal(res.data, `File Master (${handle.name})`, { isMasterFile: true });
        if (outcome.applied && outcome.mode === 'merge') {
            // Se unito, salva subito il risultato unito sul File Master!
            await writeCurrentArchiveToMasterHandle(handle);
            showToast(`Archivio unito e salvato su File Master "${handle.name}"!`, 'success');
        }
    } catch (err) {
        if (err && err.name === 'AbortError') return;
        console.error('Errore collegamento File Master:', err);
        showToast(`Impossibile collegare il File Master: ${err.message}`, 'error');
    }
}

async function writeCurrentArchiveToMasterHandle(handle) {
    const payload = prepareMasterArchivePayload();
    if (!payload.revisionNumber || payload.revisionNumber < 1) {
        payload.revisionNumber = 1;
    }
    payload.revision = new Date().toISOString();
    appState.libraries = payload;
    actionSaveLibraries();

    const writable = await handle.createWritable();
    await writable.write(JSON.stringify(payload, null, 2));
    await writable.close();

    markLibrariesExportedOrSynced(payload, 'master');
    render();
}

async function actionCheckOrPullMasterFile() {
    if (!masterLinkRuntime.handle) {
        await actionLinkMasterFile('open');
        return;
    }
    const res = await inspectConnectedMasterFile(true);
    if (!res) {
        if (masterLinkRuntime.lastError) {
            showToast(`Errore lettura File Master: ${masterLinkRuntime.lastError}`, 'error');
        }
        return;
    }
    if (res.isEmpty) {
        showToast('Il File Master collegato è vuoto: usa "Salva su File Master" per popolarlo.', 'info');
        return;
    }

    const outcome = await openArchiveComparisonModal(
        res.data,
        `File Master (${masterLinkRuntime.fileName || 'condiviso'})`,
        { isMasterFile: true }
    );
    if (outcome.applied && outcome.mode === 'merge') {
        await actionSaveToMasterFile(true);
    }
}

async function actionSaveToMasterFile(skipConflictCheck = false) {
    if (!masterLinkRuntime.supported) {
        actionExportLibraries();
        return;
    }
    if (!masterLinkRuntime.handle) {
        const actionChoice = await choiceModal.show({
            title: 'Nessun File Master collegato',
            bodyContent: 'Per salvare direttamente sulla cartella condivisa, collega prima un File Master esistente oppure creane uno nuovo.',
            buttons: [
                { text: 'Annulla', value: false, class: secondaryBtnClass },
                { text: 'Collega File Esistente...', value: 'open', class: primaryBtnClass },
                { text: 'Crea Nuovo File Master...', value: 'create', class: 'bg-green-600 text-white font-semibold py-2 px-4 rounded-lg shadow hover:bg-green-700 transition' }
            ]
        });
        if (actionChoice === 'open' || actionChoice === 'create') {
            await actionLinkMasterFile(actionChoice);
        }
        return;
    }

    const perm = await verifyHandlePermission(masterLinkRuntime.handle, true);
    masterLinkRuntime.permissionState = perm;
    if (perm !== 'granted') {
        showToast('Permesso di scrittura sul File Master non concesso.', 'warning');
        return;
    }

    try {
        if (!skipConflictCheck) {
            const readCheck = await readMasterFileContent(masterLinkRuntime.handle);
            if (!readCheck.isEmpty) {
                const syncMeta = getMasterSyncMeta();
                const remoteRev = Number(readCheck.data.revisionNumber) || 0;
                const remoteTime = parseIsoTimestampMs(readCheck.data.revision);
                const lastSyncedTime = parseIsoTimestampMs(syncMeta.masterLastSyncedAt);
                const analysis = analyzeArchiveComparison(appState.libraries, readCheck.data);

                const remoteAdvancedSinceSync = !analysis.identicalContent && (
                    (syncMeta.masterLastSyncedRev > 0 && remoteRev > syncMeta.masterLastSyncedRev)
                    || (lastSyncedTime > 0 && remoteTime > lastSyncedTime + 1000)
                    || (syncMeta.masterLastSyncedRev === 0 && analysis.incomingAgeRelation === 'newer')
                );

                if (remoteAdvancedSinceSync) {
                    const outcome = await openArchiveComparisonModal(
                        readCheck.data,
                        `File Master (${masterLinkRuntime.fileName || 'condiviso'})`,
                        { isMasterFile: true, preSaveConflictCheck: true }
                    );
                    if (!outcome.applied) return;
                }
            }
        }

        // Incrementa revisione in modo esplicito al salvataggio su Master
        appState.libraries.revisionNumber = (Number(appState.libraries.revisionNumber) || 0) + 1;
        await writeCurrentArchiveToMasterHandle(masterLinkRuntime.handle);
        showToast(`Archivio salvato su File Master "${masterLinkRuntime.fileName}" (Rev. ${appState.libraries.revisionNumber}).`, 'success');
    } catch (err) {
        console.error('Errore salvataggio su File Master:', err);
        showToast(`Impossibile scrivere sul File Master: ${err.message}`, 'error');
    }
}

async function actionUnlinkMasterFile() {
    masterLinkRuntime.handle = null;
    masterLinkRuntime.fileName = null;
    masterLinkRuntime.permissionState = 'unknown';
    masterLinkRuntime.remoteStatus = 'unlinked';
    masterLinkRuntime.remoteMeta = null;
    masterLinkRuntime.remoteData = null;
    await idbClearMasterHandle();
    saveMasterSyncMeta({
        masterFileName: null,
        masterLastSyncedRev: 0,
        masterLastSyncedAt: null,
        masterLastModifiedBy: ''
    });
    renderMasterSyncStatusUI();
    showToast('Collegamento al File Master rimosso (i dati locali nel browser restano intatti).', 'info');
}

// ---------------------------------------------------------------------------------
// 4. INTERFACCIA STATO ARCHIVIO (INTESTAZIONE + PANNELLO SCHEDA LIBRERIE)
// ---------------------------------------------------------------------------------

function getArchiveBannerStatusSummary() {
    const lib = appState?.libraries || {};
    const revNum = Number(lib.revisionNumber) || 0;
    const syncMeta = getMasterSyncMeta();
    const presetInfo = getPendingPresetUpdateInfo();

    // Priorità avvisi: Conflitto / Aggiornamento sul Master > Modifiche non esportate > Metodi predefiniti da riallineare > Riconnetti Master > Allineato
    if (masterLinkRuntime.remoteStatus === 'conflict') {
        return {
            tone: 'red',
            pillText: `Archivio Lab: Conflitto con File Master`,
            detailText: `Sia questo PC sia il File Master (${masterLinkRuntime.fileName || 'condiviso'}) hanno modifiche diverse. Unisci prima di continuare.`
        };
    }
    if (masterLinkRuntime.remoteStatus === 'remote_newer') {
        const rRev = masterLinkRuntime.remoteMeta?.revisionNumber || '?';
        const rBy = masterLinkRuntime.remoteMeta?.modifiedBy ? ` da ${masterLinkRuntime.remoteMeta.modifiedBy}` : '';
        return {
            tone: 'blue',
            pillText: `Archivio Lab: Nuova Rev. ${rRev} sul Master`,
            detailText: `Disponibile sul File Master una versione più recente (Rev. ${rRev}${rBy}).`
        };
    }
    if (syncMeta.hasUnexportedChanges) {
        return {
            tone: 'yellow',
            pillText: `Archivio Lab (Rev. ${revNum}): Modifiche non salvate`,
            detailText: masterLinkRuntime.handle
                ? `Hai modificato Librerie o Atlante su questo PC. Ricorda di cliccare "Salva su File Master".`
                : `Hai modificato Librerie o Atlante su questo PC. Esporta o salva su File Master per condividerle coi colleghi.`
        };
    }
    if (presetInfo.hasUpdates) {
        return {
            tone: 'blue',
            pillText: `Archivio Lab: ${presetInfo.diffs.length} metodi predefiniti aggiornabili`,
            detailText: `Sono disponibili aggiornamenti normativi nei metodi predefiniti (es. Fosforo/COD). L'Atlante non verrà toccato.`
        };
    }
    if (masterLinkRuntime.remoteStatus === 'needs_permission' && masterLinkRuntime.fileName) {
        return {
            tone: 'yellow',
            pillText: `File Master "${masterLinkRuntime.fileName}": verifica`,
            detailText: `Clicca "Controlla / Ricarica Master" per verificare gli ultimi aggiornamenti dei colleghi.`
        };
    }
    if (masterLinkRuntime.remoteStatus === 'synced' && masterLinkRuntime.fileName) {
        return {
            tone: 'green',
            pillText: `Archivio Lab: Rev. ${revNum} (Allineato al Master)`,
            detailText: `Allineato con "${masterLinkRuntime.fileName}".`
        };
    }
    if (revNum > 0) {
        return {
            tone: 'neutral',
            pillText: `Archivio Lab: Rev. ${revNum}`,
            detailText: ''
        };
    }
    return {
        tone: 'neutral',
        pillText: '',
        detailText: ''
    };
}

function renderMasterSyncStatusUI() {
    const pillEl = document.getElementById('library-sync-pill');
    const panelEl = document.getElementById('library-master-sync-panel');
    const presetBannerEl = document.getElementById('preset-methods-update-banner');
    const summary = getArchiveBannerStatusSummary();
    const lib = ensureArchiveMetadata(appState?.libraries || {});
    const syncMeta = getMasterSyncMeta();
    const presetInfo = getPendingPresetUpdateInfo();

    if (pillEl) {
        if (!summary.pillText) {
            pillEl.classList.add('hidden');
        } else {
            const toneClasses = {
                red: 'bg-red-100 text-red-800 border-red-300',
                yellow: 'bg-yellow-100 text-yellow-800 border-yellow-300',
                blue: 'bg-blue-100 text-blue-800 border-blue-300',
                green: 'bg-green-100 text-green-800 border-green-300',
                neutral: 'bg-gray-100 text-gray-600 border-gray-200'
            };
            pillEl.textContent = summary.pillText;
            pillEl.title = summary.detailText || 'Vai alla gestione Librerie e Archivio Master';
            pillEl.className = `text-xs font-medium py-1 px-3 rounded-full border cursor-pointer transition ${toneClasses[summary.tone] || toneClasses.neutral}`;
            pillEl.classList.remove('hidden');
        }
    }

    if (presetBannerEl) {
        if (presetInfo.hasUpdates) {
            presetBannerEl.classList.remove('hidden');
            presetBannerEl.innerHTML = `
                <div class="p-3 bg-blue-50 border border-blue-200 rounded-lg flex flex-wrap items-center justify-between gap-3">
                    <div class="text-xs text-blue-900">
                        <strong>Aggiornamento metodi predefiniti disponibile:</strong>
                        trovati <strong>${presetInfo.diffs.length}</strong> metodi ufficiali con criteri aggiornati nel programma
                        (${escapeHtml(presetInfo.diffs.slice(0, 4).map(d => d.id).join(', '))}${presetInfo.diffs.length > 4 ? '...' : ''}).
                        Il tuo Atlante Tarature e i metodi personalizzati resteranno intatti.
                    </div>
                    <button type="button" id="btn-sync-preset-methods-banner" class="text-xs bg-blue-600 text-white font-semibold py-1.5 px-3 rounded-md hover:bg-blue-700 transition">
                        Verifica e Riallinea Metodi
                    </button>
                </div>
            `;
            document.getElementById('btn-sync-preset-methods-banner')?.addEventListener('click', actionSyncPresetMethods);
        } else {
            presetBannerEl.classList.add('hidden');
            presetBannerEl.innerHTML = '';
        }
    }

    if (!panelEl) return;

    const badgeToneMap = {
        synced: 'bg-green-100 text-green-800 border-green-300',
        remote_newer: 'bg-blue-100 text-blue-800 border-blue-300',
        local_newer: 'bg-yellow-100 text-yellow-800 border-yellow-300',
        needs_permission: 'bg-yellow-100 text-yellow-800 border-yellow-300',
        conflict: 'bg-red-100 text-red-800 border-red-300',
        error: 'bg-red-100 text-red-800 border-red-300',
        unlinked: 'bg-gray-100 text-gray-700 border-gray-300'
    };
    const statusLabelMap = {
        synced: 'Allineato al File Master',
        remote_newer: 'Aggiornamento disponibile sul Master',
        local_newer: 'Modifiche locali da salvare sul Master',
        needs_permission: 'Clicca "Controlla / Ricarica" per verificare',
        conflict: 'Conflitto rilevato — Unire prima di salvare',
        error: `Errore: ${masterLinkRuntime.lastError || 'lettura fallita'}`,
        unlinked: masterLinkRuntime.supported ? 'Nessun File Master collegato' : 'Usa Esporta / Importa .json su questo browser'
    };

    const statusBadgeClass = badgeToneMap[masterLinkRuntime.remoteStatus] || badgeToneMap.unlinked;
    const statusLabel = statusLabelMap[masterLinkRuntime.remoteStatus] || statusLabelMap.unlinked;
    const revInfo = `Rev. ${lib.revisionNumber || 0} · ${formatShortDateTimeIt(lib.revision)}${lib.modifiedBy ? ` · ${escapeHtml(lib.modifiedBy)}` : ''}`;

    panelEl.innerHTML = `
        <div class="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
            <div class="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <div class="flex flex-wrap items-center gap-2">
                        <h3 class="text-sm font-bold text-gray-800">Archivio Unico di Laboratorio (Librerie + Atlante)</h3>
                        <span class="text-xs font-semibold px-2.5 py-0.5 rounded-full border ${statusBadgeClass}">${escapeHtml(statusLabel)}</span>
                    </div>
                    <p class="text-xs text-gray-600 mt-1">
                        Revisione locale attuale: <strong>${revInfo}</strong>
                        ${masterLinkRuntime.fileName ? ` &nbsp;|&nbsp; File Master collegato: <span class="font-mono font-semibold text-gray-800">${escapeHtml(masterLinkRuntime.fileName)}</span>` : ''}
                    </p>
                    ${syncMeta.hasUnexportedChanges ? `<p class="text-xs text-amber-800 font-medium mt-1">Hai modifiche locali non ancora salvate sul File Master o esportate per i colleghi.</p>` : ''}
                </div>
                <div class="flex items-center gap-2">
                    <label for="library-operator-input" class="text-xs font-medium text-gray-700 whitespace-nowrap">Operatore:</label>
                    <input type="text" id="library-operator-input" value="${escapeHtml(syncMeta.operatorName || '')}" placeholder="Es. Mario R." class="w-36 p-1.5 text-xs border border-gray-300 rounded-md bg-white">
                </div>
            </div>

            <div class="flex flex-wrap items-center gap-2">
                ${masterLinkRuntime.supported ? `
                    <button type="button" id="btn-master-link-open" class="text-xs bg-indigo-600 text-white font-semibold py-1.5 px-3 rounded-md hover:bg-indigo-700 transition">
                        ${masterLinkRuntime.handle ? 'Cambia File Master...' : 'Collega File Master...'}
                    </button>
                    <button type="button" id="btn-master-link-create" class="text-xs bg-white text-indigo-700 border border-indigo-300 font-semibold py-1.5 px-3 rounded-md hover:bg-indigo-50 transition">
                        Nuovo File Master...
                    </button>
                    ${masterLinkRuntime.handle ? `
                        <button type="button" id="btn-master-pull" class="text-xs bg-blue-600 text-white font-semibold py-1.5 px-3 rounded-md hover:bg-blue-700 transition">
                            Controlla / Ricarica Master
                        </button>
                        <button type="button" id="btn-master-push" class="text-xs bg-emerald-600 text-white font-semibold py-1.5 px-3 rounded-md hover:bg-emerald-700 transition">
                            Salva su File Master
                        </button>
                        <button type="button" id="btn-master-unlink" class="text-xs bg-white text-gray-600 border border-gray-300 font-medium py-1.5 px-2.5 rounded-md hover:bg-gray-100 transition">
                            Scollega
                        </button>
                    ` : ''}
                ` : `
                    <span class="text-xs text-gray-500 italic">Collegamento diretto a cartella condivisa disponibile su Chrome/Edge. Puoi usare Importa/Esporta con protezione anti-file-vecchio.</span>
                `}
                <button type="button" id="btn-sync-preset-methods" class="text-xs bg-slate-200 text-slate-800 font-semibold py-1.5 px-3 rounded-md hover:bg-slate-300 transition ml-auto">
                    Riallinea Metodi Predefiniti${presetInfo.diffs.length > 0 ? ` (${presetInfo.diffs.length})` : ''}
                </button>
            </div>
        </div>
    `;

    const opInput = document.getElementById('library-operator-input');
    if (opInput) {
        opInput.addEventListener('change', (e) => {
            setCurrentOperatorLabel(e.target.value);
            showToast('Nome operatore salvato per le prossime revisioni.', 'info');
        });
    }
    document.getElementById('btn-master-link-open')?.addEventListener('click', () => actionLinkMasterFile('open'));
    document.getElementById('btn-master-link-create')?.addEventListener('click', () => actionLinkMasterFile('create'));
    document.getElementById('btn-master-pull')?.addEventListener('click', actionCheckOrPullMasterFile);
    document.getElementById('btn-master-push')?.addEventListener('click', () => actionSaveToMasterFile(false));
    document.getElementById('btn-master-unlink')?.addEventListener('click', actionUnlinkMasterFile);
    document.getElementById('btn-sync-preset-methods')?.addEventListener('click', actionSyncPresetMethods);
}
