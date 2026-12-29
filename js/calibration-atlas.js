// =================================================================================
// ATLANTE DEI DATI DI TARATURA (Tappa 1–4: Schedario, PDF, Sync Librerie, Criteri)
// Modulo 100% offline integrato nell'area Librerie di MethodPrestations
// =================================================================================

const ATLAS_CATEGORIES = {
    crm: {
        label: 'Materiale di Riferimento (CRM)',
        shortLabel: 'CRM / Standard',
        codeLabel: 'Codice Prodotto / ID Interno',
        serialLabel: 'Lotto (Lot)',
        codePlaceholder: 'Es: CRM-CD-1000',
        namePlaceholder: 'Es: Standard Cadmio 1000 mg/L'
    },
    pipette: {
        label: 'Pipetta',
        shortLabel: 'Pipetta',
        codeLabel: 'ID Pipetta / Codice Interno',
        serialLabel: 'Matricola / N. Serie',
        codePlaceholder: 'Es: 043CHR',
        namePlaceholder: 'Es: Micropipetta 100–1000 µL'
    },
    balance: {
        label: 'Bilancia',
        shortLabel: 'Bilancia',
        codeLabel: 'ID Bilancia / Codice Interno',
        serialLabel: 'Matricola / N. Serie',
        codePlaceholder: 'Es: Bilancia_Analitica',
        namePlaceholder: 'Es: Bilancia Analitica 220 g / 0,1 mg'
    },
    glassware: {
        label: 'Vetreria Volumetrica',
        shortLabel: 'Vetreria',
        codeLabel: 'Codice / Nome Vetreria',
        serialLabel: 'Lotto / Matricola (opz.)',
        codePlaceholder: 'Es: Matraccio 100 mL',
        namePlaceholder: 'Es: Matraccio tarato Classe A 100 mL'
    },
    instrument: {
        label: 'Altro Strumento (Termometro, Igrometro, ecc.)',
        shortLabel: 'Altro Strumento',
        codeLabel: 'Codice Interno Strumento',
        serialLabel: 'Matricola / N. Serie',
        codePlaceholder: 'Es: TERM-01',
        namePlaceholder: 'Es: Termometro digitale di riferimento'
    }
};

function ensureCalibrationAtlas() {
    if (!appState.libraries.calibrationAtlas || typeof appState.libraries.calibrationAtlas !== 'object') {
        appState.libraries.calibrationAtlas = deepCopy(DEFAULT_CALIBRATION_ATLAS);
    }
    const atlas = appState.libraries.calibrationAtlas;
    if (!Array.isArray(atlas.assets)) atlas.assets = [];
    if (typeof atlas.expiryWarningDays !== 'number' || isNaN(atlas.expiryWarningDays) || atlas.expiryWarningDays < 1) {
        atlas.expiryWarningDays = 30;
    }
    if (!atlas.schemaVersion) atlas.schemaVersion = 1;
    return atlas;
}

function generateAtlasId(prefix) {
    return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function parseIsoDateLocal(dateStr) {
    if (!dateStr || typeof dateStr !== 'string') return null;
    const match = dateStr.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match) return null;
    const year = parseInt(match[1], 10);
    const month = parseInt(match[2], 10) - 1;
    const day = parseInt(match[3], 10);
    const dt = new Date(year, month, day);
    if (dt.getFullYear() !== year || dt.getMonth() !== month || dt.getDate() !== day) return null;
    return dt;
}

function formatItalianDate(dateStr) {
    const dt = parseIsoDateLocal(dateStr);
    if (!dt) return '-';
    const dd = String(dt.getDate()).padStart(2, '0');
    const mm = String(dt.getMonth() + 1).padStart(2, '0');
    const yyyy = dt.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
}

function sortAtlasCertificatesDesc(certificates) {
    if (!Array.isArray(certificates)) return [];
    return [...certificates].sort((a, b) => {
        const aArchived = a.statusOverride === 'archiviato' ? 1 : 0;
        const bArchived = b.statusOverride === 'archiviato' ? 1 : 0;
        if (aArchived !== bArchived) return aArchived - bArchived;

        // Un certificato reale prevale sempre sul segnaposto iniziale 'DA-COMPLETARE' importato dalle librerie
        const aPlaceholder = a.certificateNumber === 'DA-COMPLETARE' ? 1 : 0;
        const bPlaceholder = b.certificateNumber === 'DA-COMPLETARE' ? 1 : 0;
        if (aPlaceholder !== bPlaceholder) return aPlaceholder - bPlaceholder;

        const aIssue = a.issueDate || '';
        const bIssue = b.issueDate || '';
        if (aIssue !== bIssue) return bIssue.localeCompare(aIssue);

        const aExp = a.expiryDate || '';
        const bExp = b.expiryDate || '';
        if (aExp !== bExp) return bExp.localeCompare(aExp);

        return (b.createdAt || '').localeCompare(a.createdAt || '');
    });
}

function getActiveAtlasCertificate(asset) {
    const sorted = sortAtlasCertificatesDesc(asset?.certificates || []);
    return sorted.length > 0 ? sorted[0] : null;
}

function evaluateCertificateExpiryStatus(cert, warningDays = 30, referenceDate = null) {
    if (!cert) {
        return { code: 'none', label: 'Nessun certificato', shortLabel: 'Nessun certificato', daysRemaining: null };
    }
    if (cert.statusOverride === 'fuori_servizio') {
        return { code: 'none', label: 'Fuori servizio', shortLabel: 'Fuori servizio', daysRemaining: null };
    }
    if (cert.statusOverride === 'archiviato') {
        return { code: 'none', label: 'Archiviato', shortLabel: 'Archiviato', daysRemaining: null };
    }
    const expDate = parseIsoDateLocal(cert.expiryDate);
    if (!expDate) {
        return { code: 'none', label: 'Senza scadenza', shortLabel: 'Senza scadenza', daysRemaining: null };
    }

    const now = referenceDate instanceof Date ? referenceDate : new Date();
    const todayLocal = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const diffMs = expDate.getTime() - todayLocal.getTime();
    const daysRemaining = Math.round(diffMs / 86400000);

    if (daysRemaining < 0) {
        const overdue = Math.abs(daysRemaining);
        const dayWord = overdue === 1 ? 'giorno' : 'giorni';
        return {
            code: 'expired',
            label: `Scaduto da ${overdue} ${dayWord}`,
            shortLabel: 'Scaduto',
            daysRemaining
        };
    }
    if (daysRemaining === 0) {
        return {
            code: 'expiring',
            label: 'Scade oggi',
            shortLabel: 'In scadenza',
            daysRemaining: 0
        };
    }
    if (daysRemaining <= warningDays) {
        const dayWord = daysRemaining === 1 ? 'giorno' : 'giorni';
        return {
            code: 'expiring',
            label: `Scade tra ${daysRemaining} ${dayWord}`,
            shortLabel: 'In scadenza',
            daysRemaining
        };
    }
    return {
        code: 'valid',
        label: `Valido (${daysRemaining} gg)`,
        shortLabel: 'Valido',
        daysRemaining
    };
}

function evaluateAtlasAssetStatus(asset, warningDays = 30, referenceDate = null) {
    const activeCert = getActiveAtlasCertificate(asset);
    const status = evaluateCertificateExpiryStatus(activeCert, warningDays, referenceDate);
    return { activeCert, status };
}

function renderAtlasStatusBadgeHTML(status) {
    const cssClass = {
        valid: 'atlas-status-valid',
        expiring: 'atlas-status-expiring',
        expired: 'atlas-status-expired',
        none: 'atlas-status-none'
    }[status.code] || 'atlas-status-none';

    return `<span class="atlas-status-badge ${cssClass}"><span class="atlas-status-dot"></span>${escapeHtml(status.label)}</span>`;
}

function summarizeCertificateMetrology(category, metrology) {
    if (!metrology || typeof metrology !== 'object') return '-';
    switch (category) {
        case 'crm': {
            const comps = typeof getNormalizedCrmComponents === 'function' ? getNormalizedCrmComponents(metrology) : [];
            const parts = [];
            if (comps.length > 1) {
                const uRels = comps
                    .filter(c => Number.isFinite(c.nominalValue) && c.nominalValue > 0 && Number.isFinite(c.uncertainty))
                    .map(c => (c.uncertainty / c.nominalValue) * 100);
                let uRelTxt = '';
                if (uRels.length > 0) {
                    const minU = Math.min(...uRels);
                    const maxU = Math.max(...uRels);
                    uRelTxt = Math.abs(maxU - minU) < 0.005
                        ? ` · U_rel ${maxU.toFixed(2)}%`
                        : ` · U_rel ${minU.toFixed(2)}%–${maxU.toFixed(2)}%`;
                }
                const previewNames = comps.slice(0, 3).map(c => c.name).join(', ');
                const moreSuffix = comps.length > 3 ? ', ...' : '';
                parts.push(`${comps.length} componenti (${previewNames}${moreSuffix}${uRelTxt})`);
            } else if (comps.length === 1) {
                const c = comps[0];
                const unit = c.unit ? ` ${c.unit}` : '';
                const valTxt = (c.nominalValue !== null && c.uncertainty !== null)
                    ? `${c.nominalValue} ± ${c.uncertainty}${unit}`
                    : (c.nominalValue !== null ? `${c.nominalValue}${unit}` : '');
                if (valTxt) {
                    const labelPrefix = (c.name && c.name !== 'Componente certificato') ? `${c.name}: ` : '';
                    parts.push(`${labelPrefix}${valTxt}`);
                }
            } else if (metrology.nominalValue !== null && metrology.nominalValue !== undefined && metrology.nominalValue !== '') {
                const unit = metrology.unit ? ` ${metrology.unit}` : '';
                if (metrology.uncertainty !== null && metrology.uncertainty !== undefined && metrology.uncertainty !== '') {
                    parts.push(`${metrology.nominalValue} ± ${metrology.uncertainty}${unit}`);
                } else {
                    parts.push(`${metrology.nominalValue}${unit}`);
                }
            }
            if (metrology.k !== null && metrology.k !== undefined && metrology.k !== '') {
                parts.push(`k=${metrology.k}`);
            }
            if (metrology.matrix) {
                parts.push(metrology.matrix);
            }
            return parts.length > 0 ? parts.join(' | ') : '-';
        }
        case 'pipette': {
            const pts = Array.isArray(metrology.calibrationPoints) ? metrology.calibrationPoints : [];
            if (pts.length === 0) return '-';
            return pts.map(p => {
                const extras = [];
                if (p.sysErrorPercent !== null && p.sysErrorPercent !== undefined && p.sysErrorPercent !== '') extras.push(`es:${p.sysErrorPercent}%`);
                if (p.randErrorPercent !== null && p.randErrorPercent !== undefined && p.randErrorPercent !== '') extras.push(`CV:${p.randErrorPercent}%`);
                const extTxt = extras.length > 0 ? ` [${extras.join(', ')}]` : '';
                return `${p.volume} mL (${p.U_rel_percent}%${extTxt})`;
            }).join(', ');
        }
        case 'balance': {
            const parts = [];
            if (metrology.minWeight !== null && metrology.minWeight !== undefined && metrology.minWeight !== '') parts.push(`Min: ${metrology.minWeight} g`);
            if (metrology.capacity !== null && metrology.capacity !== undefined && metrology.capacity !== '') parts.push(`Portata: ${metrology.capacity} g`);
            if (metrology.alpha !== null && metrology.alpha !== undefined && metrology.alpha !== '') parts.push(`α=${metrology.alpha} g`);
            if (metrology.beta !== null && metrology.beta !== undefined && metrology.beta !== '') parts.push(`β=${Number(metrology.beta).toExponential(2)}`);
            if (metrology.maxErrorMg !== null && metrology.maxErrorMg !== undefined && metrology.maxErrorMg !== '') parts.push(`|E|=${metrology.maxErrorMg} mg`);
            if (metrology.maxUncertaintyMg !== null && metrology.maxUncertaintyMg !== undefined && metrology.maxUncertaintyMg !== '') parts.push(`U=${metrology.maxUncertaintyMg} mg`);
            return parts.length > 0 ? parts.join(' | ') : '-';
        }
        case 'glassware': {
            const parts = [];
            if (metrology.volume !== null && metrology.volume !== undefined && metrology.volume !== '') parts.push(`${metrology.volume} mL`);
            if (metrology.tolerance !== null && metrology.tolerance !== undefined && metrology.tolerance !== '') parts.push(`± ${metrology.tolerance} mL`);
            if (metrology.classLabel) parts.push(metrology.classLabel);
            return parts.length > 0 ? parts.join(' | ') : '-';
        }
        case 'instrument': {
            const parts = [];
            const u = metrology.unit ? ` ${metrology.unit}` : '';
            if (metrology.range) parts.push(`Campo: ${metrology.range}`);
            if (metrology.maxError !== null && metrology.maxError !== undefined && metrology.maxError !== '') parts.push(`|E|_max: ${metrology.maxError}${u}`);
            if (metrology.maxUncertainty !== null && metrology.maxUncertainty !== undefined && metrology.maxUncertainty !== '') parts.push(`U_max: ${metrology.maxUncertainty}${u}`);
            else if (metrology.uncertaintyText) parts.push(`U: ${metrology.uncertaintyText}`);
            if (metrology.resolution) parts.push(`Ris.: ${metrology.resolution}`);
            return parts.length > 0 ? parts.join(' | ') : '-';
        }
        default:
            return '-';
    }
}

// =================================================================================
// MOTORE DI SINCRONIZZAZIONE CONTROLLATA ATLANTE -> LIBRERIE DI CALCOLO (Tappa 3)
// =================================================================================

const ATLAS_SYNC_TARGETS = {
    balance: { section: 'balances', label: 'Libreria Bilance' },
    pipette: { section: 'pipettes', label: 'Libreria Pipette' },
    glassware: { section: 'glassware', label: 'Libreria Vetreria' }
};

function numbersPracticallyEqual(a, b, tol = 1e-12) {
    if (a === b) return true;
    const na = Number(a);
    const nb = Number(b);
    if (!Number.isFinite(na) || !Number.isFinite(nb)) return false;
    const scale = Math.max(1, Math.abs(na), Math.abs(nb));
    return Math.abs(na - nb) <= tol * scale;
}

function buildLibraryEntryFromAtlasCertificate(category, cert) {
    if (!cert || !cert.metrology || typeof cert.metrology !== 'object') {
        return { ok: false, entry: null, missingReason: 'Nessun dato metrologico nel certificato attivo.' };
    }
    const m = cert.metrology;

    if (category === 'balance') {
        const minWeight = m.minWeight !== null && m.minWeight !== '' && m.minWeight !== undefined ? Number(m.minWeight) : NaN;
        const capacity = m.capacity !== null && m.capacity !== '' && m.capacity !== undefined ? Number(m.capacity) : NaN;
        const alpha = m.alpha !== null && m.alpha !== '' && m.alpha !== undefined ? Number(m.alpha) : NaN;
        const beta = m.beta !== null && m.beta !== '' && m.beta !== undefined ? Number(m.beta) : NaN;
        const missing = [];
        if (!Number.isFinite(minWeight) || minWeight < 0) missing.push('Pesata minima');
        if (!Number.isFinite(capacity) || capacity <= 0) missing.push('Portata massima');
        if (!Number.isFinite(alpha) || alpha < 0) missing.push('α_gl');
        if (!Number.isFinite(beta) || beta < 0) missing.push('β_gl');
        if (missing.length > 0) {
            return { ok: false, entry: null, missingReason: `Mancano nel certificato attivo: ${missing.join(', ')}.` };
        }
        return { ok: true, entry: { minWeight, capacity, alpha, beta }, missingReason: '' };
    }

    if (category === 'pipette') {
        const rawPts = Array.isArray(m.calibrationPoints) ? m.calibrationPoints : [];
        const validPts = rawPts
            .map(p => ({ volume: Number(p.volume), U_rel_percent: Number(p.U_rel_percent) }))
            .filter(p => Number.isFinite(p.volume) && p.volume > 0 && Number.isFinite(p.U_rel_percent) && p.U_rel_percent >= 0)
            .sort((a, b) => a.volume - b.volume);
        if (validPts.length === 0) {
            return { ok: false, entry: null, missingReason: 'Mancano punti di taratura validi (Volume e U rel %) nel certificato attivo.' };
        }
        return { ok: true, entry: { calibrationPoints: validPts }, missingReason: '' };
    }

    if (category === 'glassware') {
        const volume = m.volume !== null && m.volume !== '' && m.volume !== undefined ? Number(m.volume) : NaN;
        const uncertainty = m.tolerance !== null && m.tolerance !== '' && m.tolerance !== undefined ? Number(m.tolerance) : NaN;
        const missing = [];
        if (!Number.isFinite(volume) || volume <= 0) missing.push('Volume nominale');
        if (!Number.isFinite(uncertainty) || uncertainty < 0) missing.push('Tolleranza (± mL)');
        if (missing.length > 0) {
            return { ok: false, entry: null, missingReason: `Mancano nel certificato attivo: ${missing.join(', ')}.` };
        }
        return { ok: true, entry: { volume, uncertainty }, missingReason: '' };
    }

    return { ok: false, entry: null, missingReason: 'Categoria non collegata alle librerie di calcolo.' };
}

function findLibraryKeyForAtlasAsset(asset) {
    const target = ATLAS_SYNC_TARGETS[asset?.category];
    if (!target) return null;
    const libObj = appState.libraries?.[target.section];
    if (!libObj || typeof libObj !== 'object') return null;

    if (asset.linkedLibraryKey && Object.prototype.hasOwnProperty.call(libObj, asset.linkedLibraryKey)) {
        return asset.linkedLibraryKey;
    }
    if (asset.code && Object.prototype.hasOwnProperty.call(libObj, asset.code)) {
        return asset.code;
    }
    const codeNorm = String(asset.code || '').trim().toLowerCase();
    if (codeNorm) {
        const ciMatch = Object.keys(libObj).find(k => k.trim().toLowerCase() === codeNorm);
        if (ciMatch) return ciMatch;
    }
    return null;
}

function areLibraryEntriesEqual(category, currentEntry, proposedEntry) {
    if (!currentEntry || !proposedEntry) return false;
    if (category === 'balance') {
        return numbersPracticallyEqual(currentEntry.minWeight, proposedEntry.minWeight)
            && numbersPracticallyEqual(currentEntry.capacity, proposedEntry.capacity)
            && numbersPracticallyEqual(currentEntry.alpha, proposedEntry.alpha)
            && numbersPracticallyEqual(currentEntry.beta, proposedEntry.beta);
    }
    if (category === 'glassware') {
        return numbersPracticallyEqual(currentEntry.volume, proposedEntry.volume)
            && numbersPracticallyEqual(currentEntry.uncertainty, proposedEntry.uncertainty);
    }
    if (category === 'pipette') {
        const ptsA = [...(currentEntry.calibrationPoints || [])]
            .map(p => ({ volume: Number(p.volume), U_rel_percent: Number(p.U_rel_percent) }))
            .sort((x, y) => x.volume - y.volume);
        const ptsB = [...(proposedEntry.calibrationPoints || [])]
            .map(p => ({ volume: Number(p.volume), U_rel_percent: Number(p.U_rel_percent) }))
            .sort((x, y) => x.volume - y.volume);
        if (ptsA.length !== ptsB.length) return false;
        return ptsA.every((pt, i) =>
            numbersPracticallyEqual(pt.volume, ptsB[i].volume)
            && numbersPracticallyEqual(pt.U_rel_percent, ptsB[i].U_rel_percent)
        );
    }
    return false;
}

function evaluateAtlasLibrarySyncStatus(asset, activeCert) {
    const target = ATLAS_SYNC_TARGETS[asset?.category];
    if (!target) {
        return {
            code: 'not_applicable',
            label: 'N/A',
            librarySection: null,
            libraryLabel: '',
            matchedKey: null,
            suggestedKey: '',
            currentEntry: null,
            proposedEntry: null,
            missingReason: ''
        };
    }

    const libObj = appState.libraries?.[target.section] || {};
    const matchedKey = findLibraryKeyForAtlasAsset(asset);
    const suggestedKey = matchedKey || asset.linkedLibraryKey || asset.code || asset.name || '';
    const currentEntry = matchedKey ? libObj[matchedKey] : null;
    const built = buildLibraryEntryFromAtlasCertificate(asset.category, activeCert);

    if (!built.ok) {
        return {
            code: 'incomplete',
            label: 'Dati incompleti per libreria',
            librarySection: target.section,
            libraryLabel: target.label,
            matchedKey,
            suggestedKey,
            currentEntry,
            proposedEntry: null,
            missingReason: built.missingReason
        };
    }

    if (!matchedKey || !currentEntry) {
        return {
            code: 'not_in_library',
            label: 'Non ancora in Libreria',
            librarySection: target.section,
            libraryLabel: target.label,
            matchedKey: null,
            suggestedKey,
            currentEntry: null,
            proposedEntry: built.entry,
            missingReason: ''
        };
    }

    if (areLibraryEntriesEqual(asset.category, currentEntry, built.entry)) {
        return {
            code: 'synced',
            label: `Allineata (${matchedKey})`,
            librarySection: target.section,
            libraryLabel: target.label,
            matchedKey,
            suggestedKey: matchedKey,
            currentEntry,
            proposedEntry: built.entry,
            missingReason: ''
        };
    }

    return {
        code: 'out_of_sync',
        label: 'Da aggiornare in Libreria',
        librarySection: target.section,
        libraryLabel: target.label,
        matchedKey,
        suggestedKey: matchedKey,
        currentEntry,
        proposedEntry: built.entry,
        missingReason: ''
    };
}

function renderAtlasSyncBadgeHTML(syncInfo) {
    if (!syncInfo || syncInfo.code === 'not_applicable') return '';
    const map = {
        synced: { cls: 'atlas-sync-synced', text: `Libreria: ${syncInfo.label}` },
        out_of_sync: { cls: 'atlas-sync-outdated', text: syncInfo.label },
        not_in_library: { cls: 'atlas-sync-new', text: syncInfo.label },
        incomplete: { cls: 'atlas-sync-incomplete', text: syncInfo.label }
    };
    const cfg = map[syncInfo.code];
    if (!cfg) return '';
    const titleAttr = syncInfo.missingReason ? ` title="${escapeHtml(syncInfo.missingReason)}"` : '';
    return `<div><span class="atlas-sync-pill ${cfg.cls}"${titleAttr}>${escapeHtml(cfg.text)}</span></div>`;
}

function summarizeLibraryEntryShort(category, entry) {
    if (!entry) return '(Assente in libreria)';
    if (category === 'balance') {
        return `Min: ${entry.minWeight} g | Portata: ${entry.capacity} g | α=${entry.alpha} g | β=${Number(entry.beta).toExponential(2)}`;
    }
    if (category === 'pipette') {
        const pts = Array.isArray(entry.calibrationPoints) ? entry.calibrationPoints : [];
        return pts.length > 0 ? pts.map(p => `${p.volume} mL (${p.U_rel_percent}%)`).join(', ') : '-';
    }
    if (category === 'glassware') {
        return `${entry.volume} mL | ± ${entry.uncertainty} mL`;
    }
    return '-';
}

function applyAtlasCertificateToLibrary(asset, activeCert, targetKey) {
    const target = ATLAS_SYNC_TARGETS[asset?.category];
    if (!target || !targetKey) return { ok: false, error: 'Destinazione libreria non valida.' };

    const built = buildLibraryEntryFromAtlasCertificate(asset.category, activeCert);
    if (!built.ok) return { ok: false, error: built.missingReason };

    if (!appState.libraries[target.section] || typeof appState.libraries[target.section] !== 'object') {
        appState.libraries[target.section] = {};
    }

    const isUpdate = Object.prototype.hasOwnProperty.call(appState.libraries[target.section], targetKey);
    appState.libraries[target.section][targetKey] = deepCopy(built.entry);

    const nowIso = new Date().toISOString();
    asset.linkedLibraryKey = targetKey;
    asset.lastLibrarySync = {
        syncedAt: nowIso,
        certId: activeCert.id,
        certificateNumber: activeCert.certificateNumber || '',
        targetKey,
        section: target.section
    };
    asset.updatedAt = nowIso;

    return { ok: true, isUpdate, targetKey, libraryLabel: target.label };
}

function renderCalibrationAtlas() {
    const kpiContainer = document.getElementById('atlas-kpi-container');
    const tableBody = document.getElementById('atlas-assets-table');
    const emptyNotice = document.getElementById('atlas-empty-state');
    const warningSelect = document.getElementById('atlas-warning-days-select');
    const categorySelect = document.getElementById('atlas-filter-category');
    const statusSelect = document.getElementById('atlas-filter-status');
    const searchInput = document.getElementById('atlas-search-input');

    if (!kpiContainer || !tableBody) return;

    const atlas = ensureCalibrationAtlas();
    const warningDays = atlas.expiryWarningDays;

    if (warningSelect && String(warningSelect.value) !== String(warningDays)) {
        warningSelect.value = String(warningDays);
    }
    if (categorySelect && categorySelect.value !== (appState.ui.atlasCategoryFilter || 'all')) {
        categorySelect.value = appState.ui.atlasCategoryFilter || 'all';
    }
    if (statusSelect && statusSelect.value !== (appState.ui.atlasStatusFilter || 'all')) {
        statusSelect.value = appState.ui.atlasStatusFilter || 'all';
    }
    if (searchInput && searchInput.value !== (appState.ui.atlasSearch || '')) {
        searchInput.value = appState.ui.atlasSearch || '';
    }

    // Valuta tutti gli asset (scadenza + allineamento con le librerie di calcolo)
    const evaluatedAssets = atlas.assets.map(asset => {
        const evalInfo = evaluateAtlasAssetStatus(asset, warningDays);
        const syncInfo = evaluateAtlasLibrarySyncStatus(asset, evalInfo.activeCert);
        return { asset, ...evalInfo, syncInfo };
    });

    // Aggiorna contatore sul pulsante "Sincronizza Librerie"
    const syncAllBtn = document.getElementById('btn-atlas-sync-all');
    if (syncAllBtn) {
        const pendingSyncCount = evaluatedAssets.filter(({ syncInfo }) =>
            syncInfo.code === 'out_of_sync' || syncInfo.code === 'not_in_library'
        ).length;
        syncAllBtn.textContent = pendingSyncCount > 0
            ? `Sincronizza Librerie (${pendingSyncCount})`
            : 'Sincronizza Librerie';
    }

    // Conteggi KPI complessivi
    const counts = { total: evaluatedAssets.length, valid: 0, expiring: 0, expired: 0, none: 0 };
    evaluatedAssets.forEach(({ status }) => {
        if (counts[status.code] !== undefined) counts[status.code] += 1;
    });

    kpiContainer.innerHTML = `
        <div class="atlas-kpi-card">
            <div class="text-xs font-medium text-gray-500 uppercase">Totale Schede</div>
            <div class="text-2xl font-bold text-gray-800 mt-1">${counts.total}</div>
        </div>
        <div class="atlas-kpi-card atlas-kpi-valid">
            <div class="text-xs font-medium text-green-800 uppercase">Validi</div>
            <div class="text-2xl font-bold text-green-700 mt-1">${counts.valid}</div>
        </div>
        <div class="atlas-kpi-card atlas-kpi-expiring">
            <div class="text-xs font-medium text-yellow-800 uppercase">In scadenza (&le; ${warningDays} gg)</div>
            <div class="text-2xl font-bold text-yellow-800 mt-1">${counts.expiring}</div>
        </div>
        <div class="atlas-kpi-card atlas-kpi-expired">
            <div class="text-xs font-medium text-red-800 uppercase">Scaduti</div>
            <div class="text-2xl font-bold text-red-700 mt-1">${counts.expired}</div>
        </div>
        <div class="atlas-kpi-card atlas-kpi-none">
            <div class="text-xs font-medium text-gray-600 uppercase">Senza scadenza / Cert.</div>
            <div class="text-2xl font-bold text-gray-700 mt-1">${counts.none}</div>
        </div>
    `;

    // Filtri
    const catFilter = appState.ui.atlasCategoryFilter || 'all';
    const statFilter = appState.ui.atlasStatusFilter || 'all';
    const query = (appState.ui.atlasSearch || '').trim().toLowerCase();

    const filtered = evaluatedAssets.filter(({ asset, activeCert, status }) => {
        if (catFilter !== 'all' && asset.category !== catFilter) return false;
        if (statFilter !== 'all' && status.code !== statFilter) return false;
        if (query) {
            const haystack = [
                asset.code,
                asset.name,
                asset.manufacturer,
                asset.model,
                asset.serialOrLot,
                asset.instrumentType,
                asset.notes,
                activeCert?.certificateNumber,
                activeCert?.issuer,
                ...(asset.certificates || []).map(c => `${c.certificateNumber || ''} ${c.issuer || ''}`)
            ].filter(Boolean).join(' ').toLowerCase();
            if (!haystack.includes(query)) return false;
        }
        return true;
    });

    // Ordina: prima scaduti, poi in scadenza, poi validi, poi grigi; a parità ordina per codice
    const severityOrder = { expired: 0, expiring: 1, valid: 2, none: 3 };
    filtered.sort((a, b) => {
        const sDiff = (severityOrder[a.status.code] ?? 9) - (severityOrder[b.status.code] ?? 9);
        if (sDiff !== 0) return sDiff;
        return String(a.asset.code || '').localeCompare(String(b.asset.code || ''), 'it');
    });

    if (atlas.assets.length === 0) {
        tableBody.innerHTML = '';
        if (emptyNotice) {
            emptyNotice.classList.remove('hidden');
            emptyNotice.innerHTML = `
                <p class="font-semibold text-gray-700 text-base">L'Atlante Tarature è ancora vuoto.</p>
                <p class="text-sm text-gray-600 mt-1">
                    Puoi iniziare leggendo un file con <strong>Leggi Certificato PDF</strong>, aggiungendo manualmente una scheda con <strong>+ Nuova Scheda</strong>,
                    oppure cliccando su <strong>Importa da Librerie</strong> per creare automaticamente le schede di bilance, pipette o vetreria già presenti nel programma.
                </p>
            `;
        }
        return;
    }

    if (filtered.length === 0) {
        tableBody.innerHTML = '';
        if (emptyNotice) {
            emptyNotice.classList.remove('hidden');
            emptyNotice.innerHTML = `
                <p class="font-semibold text-gray-700 text-base">Nessuna scheda trovata con i filtri selezionati.</p>
                <p class="text-sm text-gray-600 mt-1">Prova a cambiare categoria, stato scadenza oppure a cancellare il testo nella casella di ricerca.</p>
            `;
        }
        return;
    }

    if (emptyNotice) emptyNotice.classList.add('hidden');

    const expandedId = appState.ui.atlasExpandedAssetId;

    tableBody.innerHTML = filtered.map(({ asset, activeCert, status, syncInfo }) => {
        const catCfg = ATLAS_CATEGORIES[asset.category] || ATLAS_CATEGORIES.instrument;
        const catLabel = asset.category === 'instrument' && asset.instrumentType
            ? `${catCfg.shortLabel}: ${asset.instrumentType}`
            : catCfg.shortLabel;
        const certCount = (asset.certificates || []).length;
        const isExpanded = expandedId === asset.id;
        const isSyncable = Boolean(ATLAS_SYNC_TARGETS[asset.category]);
        const syncNeedsAction = syncInfo.code === 'out_of_sync' || syncInfo.code === 'not_in_library';
        const syncBtnClass = syncNeedsAction
            ? 'text-xs atlas-btn-sync-pending py-1 px-2 rounded-md'
            : 'text-xs atlas-btn-sync-row py-1 px-2 rounded-md';

        const activeCertSummary = activeCert
            ? `
                <div class="font-mono text-xs font-semibold text-gray-800">${escapeHtml(activeCert.certificateNumber || '(Senza numero)')}</div>
                <div class="text-xs text-gray-500">${escapeHtml(activeCert.issuer || '-')}</div>
                <div class="text-xs text-gray-600 mt-1">Emesso: ${formatItalianDate(activeCert.issueDate)} &middot; Scad.: <strong>${formatItalianDate(activeCert.expiryDate)}</strong></div>
              `
            : `<span class="text-xs text-gray-500 italic">Nessun certificato registrato</span>`;

        const metrologySummary = activeCert
            ? summarizeCertificateMetrology(asset.category, activeCert.metrology)
            : '-';
        const syncBadgeHTML = renderAtlasSyncBadgeHTML(syncInfo);

        const serialInfo = asset.serialOrLot
            ? `<div class="text-xs text-gray-500">${escapeHtml(catCfg.serialLabel)}: <span class="font-mono">${escapeHtml(asset.serialOrLot)}</span></div>`
            : '';
        const makeModel = [asset.manufacturer, asset.model].filter(Boolean).join(' ');
        const makeModelInfo = makeModel
            ? `<div class="text-xs text-gray-500">${escapeHtml(makeModel)}</div>`
            : '';

        let historyRowHTML = '';
        if (isExpanded) {
            const sortedCerts = sortAtlasCertificatesDesc(asset.certificates || []);
            const assignedProfile = typeof getAtlasCriteriaProfileById === 'function'
                ? getAtlasCriteriaProfileById(asset.criteriaProfileId)
                : null;
            const profileNote = assignedProfile
                ? `<p class="text-xs text-gray-500 mt-1">Profilo accettabilità associato: <strong>${escapeHtml(assignedProfile.name)}</strong></p>`
                : '';
            const lastSyncNote = asset.lastLibrarySync?.syncedAt
                ? `<p class="text-xs text-gray-500 mt-1">Ultimo allineamento libreria: <strong>${escapeHtml(asset.lastLibrarySync.targetKey || '')}</strong> (${formatItalianDate(asset.lastLibrarySync.syncedAt.slice(0, 10))}, cert. ${escapeHtml(asset.lastLibrarySync.certificateNumber || '-')})</p>`
                : '';
            const certsHTML = sortedCerts.length === 0
                ? `<p class="text-sm text-gray-500 italic">Nessun certificato presente per questa scheda. Clicca su <strong>+ Aggiungi Certificato</strong> per registrare la prima taratura o il primo certificato CRM.</p>`
                : `<div class="space-y-2">
                    ${sortedCerts.map((cert, idx) => {
                        const certStatus = evaluateCertificateExpiryStatus(cert, warningDays);
                        const isLatest = idx === 0;
                        const metroTxt = summarizeCertificateMetrology(asset.category, cert.metrology);
                        const sourcePdf = cert.sourceFileName
                            ? `<span class="text-xs text-indigo-800 font-mono">PDF: ${escapeHtml(cert.sourceFileName)}</span>`
                            : '';
                        const acc = cert.acceptabilityCheck;
                        const isVerified = acc && acc.status && acc.status !== 'da_verificare';
                        const accBadgeHTML = typeof renderAcceptabilityBadgeHTML === 'function' ? renderAcceptabilityBadgeHTML(acc) : '';
                        const accMetaNote = isVerified
                            ? `<div class="text-xs text-gray-600 mt-1"><strong>Conferma metrologica:</strong> ${escapeHtml(acc.profileName || '-')} &middot; Verificato da ${escapeHtml(acc.verifiedBy || '-')} il ${formatItalianDate(acc.checkedAt)}${acc.decisionNote ? ` &mdash; <em>${escapeHtml(acc.decisionNote)}</em>` : ''}</div>`
                            : '';
                        let crmComponentsDetailsHTML = '';
                        if (asset.category === 'crm' && typeof getNormalizedCrmComponents === 'function') {
                            const comps = getNormalizedCrmComponents(cert.metrology);
                            if (comps.length > 0 && (comps.length > 1 || (comps[0].name && comps[0].name !== 'Componente certificato') || comps[0].cas)) {
                                const rowsHtml = comps.map((comp, cIdx) => {
                                    const uRel = (Number.isFinite(comp.nominalValue) && comp.nominalValue > 0 && Number.isFinite(comp.uncertainty))
                                        ? `${((comp.uncertainty / comp.nominalValue) * 100).toFixed(3)}%`
                                        : '-';
                                    const valStr = comp.nominalValue !== null ? `${comp.nominalValue}${comp.uncertainty !== null ? ` ± ${comp.uncertainty}` : ''}` : '-';
                                    const lotPur = [comp.lot, comp.purity].filter(Boolean).join(' / ') || '-';
                                    return `
                                        <tr>
                                            <td class="text-gray-500">${cIdx + 1}</td>
                                            <td class="font-medium text-gray-800">${escapeHtml(comp.name)}</td>
                                            <td class="font-mono text-gray-600">${escapeHtml(comp.cas || '-')}</td>
                                            <td class="font-mono text-gray-800">${escapeHtml(valStr)} ${escapeHtml(comp.unit || '')}</td>
                                            <td class="font-mono font-semibold text-indigo-800">${escapeHtml(uRel)}</td>
                                            <td class="font-mono text-gray-600">${escapeHtml(lotPur)}</td>
                                        </tr>
                                    `;
                                }).join('');
                                crmComponentsDetailsHTML = `
                                    <details class="mt-2 border border-indigo-200 rounded bg-white p-2">
                                        <summary class="cursor-pointer text-xs font-semibold text-indigo-800">
                                            Visualizza tabella completa dei componenti certificati (${comps.length} ${comps.length === 1 ? 'componente' : 'componenti'})
                                        </summary>
                                        <div class="atlas-crm-comp-scroll mt-2">
                                            <table class="atlas-crm-comp-table">
                                                <thead>
                                                    <tr>
                                                        <th>#</th>
                                                        <th>Componente / Analita</th>
                                                        <th>CAS</th>
                                                        <th>Valore ± U</th>
                                                        <th>U rel %</th>
                                                        <th>Lotto / Purezza</th>
                                                    </tr>
                                                </thead>
                                                <tbody>${rowsHtml}</tbody>
                                            </table>
                                        </div>
                                    </details>
                                `;
                            }
                        }
                        return `
                            <div class="atlas-cert-card ${isLatest ? 'atlas-cert-card-active' : ''}">
                                <div class="flex flex-wrap justify-between items-start gap-2">
                                    <div class="flex-1 min-w-0">
                                        <div class="flex flex-wrap items-center gap-2">
                                            ${isLatest ? '<span class="text-xs font-bold text-blue-700 uppercase">Certificato Attivo</span>' : '<span class="text-xs font-semibold text-gray-500 uppercase">Storico</span>'}
                                            <span class="font-mono text-sm font-semibold text-gray-800">${escapeHtml(cert.certificateNumber || '(Senza numero)')}</span>
                                            ${renderAtlasStatusBadgeHTML(certStatus)}
                                            ${accBadgeHTML}
                                        </div>
                                        <div class="text-xs text-gray-600 mt-1">
                                            <strong>Ente / Produttore:</strong> ${escapeHtml(cert.issuer || '-')} &nbsp;|&nbsp;
                                            <strong>Emissione:</strong> ${formatItalianDate(cert.issueDate)} &nbsp;|&nbsp;
                                            <strong>Scadenza:</strong> ${formatItalianDate(cert.expiryDate)}
                                        </div>
                                        <div class="text-xs text-gray-700 mt-1">
                                            <strong>Dati metrologici:</strong> <span class="font-mono">${escapeHtml(metroTxt)}</span>
                                        </div>
                                        ${accMetaNote}
                                        ${cert.notes ? `<div class="text-xs text-gray-600 mt-1"><strong>Note:</strong> ${escapeHtml(cert.notes)}</div>` : ''}
                                        ${sourcePdf ? `<div class="mt-1">${sourcePdf}</div>` : ''}
                                        ${crmComponentsDetailsHTML}
                                    </div>
                                    <div class="flex flex-wrap items-center gap-2">
                                        <button type="button" data-atlas-action="verify-cert" data-asset-id="${escapeHtml(asset.id)}" data-cert-id="${escapeHtml(cert.id)}" class="text-xs atlas-btn-verify py-1 px-2 rounded-md">Verifica</button>
                                        ${isVerified ? `<button type="button" data-atlas-action="export-confirmation-pdf" data-asset-id="${escapeHtml(asset.id)}" data-cert-id="${escapeHtml(cert.id)}" class="text-xs atlas-btn-pdf-soft py-1 px-2 rounded-md">Verbale PDF</button>` : ''}
                                        <button type="button" data-atlas-action="edit-cert" data-asset-id="${escapeHtml(asset.id)}" data-cert-id="${escapeHtml(cert.id)}" class="text-xs bg-yellow-100 text-yellow-800 font-semibold py-1 px-2 rounded-md hover:bg-yellow-200">Modifica</button>
                                        <button type="button" data-atlas-action="delete-cert" data-asset-id="${escapeHtml(asset.id)}" data-cert-id="${escapeHtml(cert.id)}" class="text-xs bg-red-100 text-red-800 font-semibold py-1 px-2 rounded-md hover:bg-red-200">Rimuovi</button>
                                    </div>
                                </div>
                            </div>
                        `;
                    }).join('')}
                   </div>`;

            historyRowHTML = `
                <tr class="atlas-history-panel">
                    <td colspan="6" class="p-4">
                        <div class="flex flex-wrap justify-between items-center gap-2 mb-3">
                            <div>
                                <h4 class="font-semibold text-gray-800 text-sm">Storico Certificati — ${escapeHtml(asset.code)} (${escapeHtml(asset.name)})</h4>
                                ${asset.notes ? `<p class="text-xs text-gray-600 mt-1">Note scheda: ${escapeHtml(asset.notes)}</p>` : ''}
                                ${profileNote}
                                ${lastSyncNote}
                            </div>
                            <div class="flex flex-wrap items-center gap-2">
                                ${isSyncable ? `<button type="button" data-atlas-action="sync-library" data-asset-id="${escapeHtml(asset.id)}" class="text-xs atlas-btn-sync py-1 px-3 rounded-md">Aggiorna ${escapeHtml(syncInfo.libraryLabel)}</button>` : ''}
                                <button type="button" data-atlas-action="add-cert" data-asset-id="${escapeHtml(asset.id)}" class="text-xs bg-green-600 text-white font-semibold py-1 px-3 rounded-md hover:bg-green-700 transition">
                                    + Aggiungi Certificato / Rinnovo
                                </button>
                            </div>
                        </div>
                        ${certsHTML}
                    </td>
                </tr>
            `;
        }

        const activeAccBadge = activeCert && typeof renderAcceptabilityBadgeHTML === 'function'
            ? renderAcceptabilityBadgeHTML(activeCert.acceptabilityCheck)
            : '';

        return `
            <tr class="border-b hover:bg-gray-50">
                <td class="p-3">
                    <span class="atlas-category-pill">${escapeHtml(catLabel)}</span>
                    <div class="font-semibold text-gray-900 mt-1">${escapeHtml(asset.code)}</div>
                    <div class="text-xs text-gray-700">${escapeHtml(asset.name)}</div>
                    ${makeModelInfo}
                    ${serialInfo}
                </td>
                <td class="p-3">${activeCertSummary}</td>
                <td class="p-3 text-xs font-mono text-gray-700">
                    <div>${escapeHtml(metrologySummary)}</div>
                    ${syncBadgeHTML}
                </td>
                <td class="p-3">
                    ${renderAtlasStatusBadgeHTML(status)}
                    ${activeAccBadge}
                </td>
                <td class="p-3 text-center font-mono text-sm">
                    <button type="button" data-atlas-action="toggle-history" data-asset-id="${escapeHtml(asset.id)}" class="text-xs bg-indigo-100 text-indigo-800 font-semibold py-1 px-2 rounded-md hover:bg-indigo-200">
                        ${isExpanded ? 'Chiudi' : 'Storico'} (${certCount})
                    </button>
                </td>
                <td class="p-3 whitespace-nowrap space-x-1">
                    ${activeCert ? `<button type="button" data-atlas-action="verify-cert" data-asset-id="${escapeHtml(asset.id)}" data-cert-id="${escapeHtml(activeCert.id)}" class="text-xs atlas-btn-verify py-1 px-2 rounded-md" title="Esegui verifica di conferma metrologica ILAC-G8">Verifica</button>` : ''}
                    ${isSyncable ? `<button type="button" data-atlas-action="sync-library" data-asset-id="${escapeHtml(asset.id)}" class="${syncBtnClass}" title="Confronta e aggiorna ${escapeHtml(syncInfo.libraryLabel)}">Sincronizza</button>` : ''}
                    <button type="button" data-atlas-action="add-cert" data-asset-id="${escapeHtml(asset.id)}" class="text-xs bg-green-100 text-green-800 font-semibold py-1 px-2 rounded-md hover:bg-green-200">+ Cert.</button>
                    <button type="button" data-atlas-action="edit-asset" data-asset-id="${escapeHtml(asset.id)}" class="text-xs bg-yellow-100 text-yellow-800 font-semibold py-1 px-2 rounded-md hover:bg-yellow-200">Modifica</button>
                    <button type="button" data-atlas-action="delete-asset" data-asset-id="${escapeHtml(asset.id)}" class="text-xs bg-red-100 text-red-800 font-semibold py-1 px-2 rounded-md hover:bg-red-200">Rimuovi</button>
                </td>
            </tr>
            ${historyRowHTML}
        `;
    }).join('');
}

// =================================================================================
// AZIONI CRUD SCHEDE (STRUMENTI / MATERIALI)
// =================================================================================

function buildCriteriaProfileSelectOptionsHTML(category, selectedProfileId = '') {
    const profiles = typeof getAtlasCriteriaProfilesForCategory === 'function'
        ? getAtlasCriteriaProfilesForCategory(category)
        : [];
    const opts = ['<option value="">(Automatico / Scegli durante la verifica)</option>'];
    profiles.forEach(p => {
        opts.push(`<option value="${escapeHtml(p.id)}" ${p.id === selectedProfileId ? 'selected' : ''}>${escapeHtml(p.name)}</option>`);
    });
    return opts.join('');
}

function buildAtlasAssetFormHTML(asset = null) {
    const category = asset?.category || 'crm';
    const catCfg = ATLAS_CATEGORIES[category] || ATLAS_CATEGORIES.instrument;
    const isInstrument = category === 'instrument';

    const categoryOptions = Object.entries(ATLAS_CATEGORIES).map(([key, cfg]) =>
        `<option value="${key}" ${key === category ? 'selected' : ''}>${escapeHtml(cfg.label)}</option>`
    ).join('');

    const profileOptions = buildCriteriaProfileSelectOptionsHTML(category, asset?.criteriaProfileId || '');

    return `
        <div class="space-y-4">
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                    <label for="atlas-field-category" class="block text-sm font-medium text-gray-700">Categoria *</label>
                    <select id="atlas-field-category" class="mt-1 w-full p-2 border border-gray-300 rounded-md text-sm" ${asset ? 'disabled' : ''}>
                        ${categoryOptions}
                    </select>
                    ${asset ? '<p class="text-xs text-gray-500 mt-1">La categoria resta fissa per mantenere coerente lo storico certificati.</p>' : ''}
                </div>
                <div id="atlas-instrument-type-wrapper" class="${isInstrument ? '' : 'hidden'}">
                    <label for="atlas-field-instrument-type" class="block text-sm font-medium text-gray-700">Tipo di Strumento</label>
                    <input type="text" id="atlas-field-instrument-type" class="mt-1 w-full p-2 border border-gray-300 rounded-md text-sm" value="${escapeHtml(asset?.instrumentType || '')}" placeholder="Es: Termometro, Igrometro, pHmetro, Cronometro">
                </div>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                    <label id="atlas-label-code" for="atlas-field-code" class="block text-sm font-medium text-gray-700">${escapeHtml(catCfg.codeLabel)} *</label>
                    <input type="text" id="atlas-field-code" class="mt-1 w-full p-2 border border-gray-300 rounded-md text-sm" value="${escapeHtml(asset?.code || '')}" placeholder="${escapeHtml(catCfg.codePlaceholder)}">
                </div>
                <div>
                    <label for="atlas-field-name" class="block text-sm font-medium text-gray-700">Descrizione / Nome *</label>
                    <input type="text" id="atlas-field-name" class="mt-1 w-full p-2 border border-gray-300 rounded-md text-sm" value="${escapeHtml(asset?.name || '')}" placeholder="${escapeHtml(catCfg.namePlaceholder)}">
                </div>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                    <label for="atlas-field-manufacturer" class="block text-sm font-medium text-gray-700">Produttore / Marca</label>
                    <input type="text" id="atlas-field-manufacturer" class="mt-1 w-full p-2 border border-gray-300 rounded-md text-sm" value="${escapeHtml(asset?.manufacturer || '')}" placeholder="Es: Mettler, Eppendorf, CPAchem">
                </div>
                <div>
                    <label for="atlas-field-model" class="block text-sm font-medium text-gray-700">Modello / Linea</label>
                    <input type="text" id="atlas-field-model" class="mt-1 w-full p-2 border border-gray-300 rounded-md text-sm" value="${escapeHtml(asset?.model || '')}" placeholder="Es: Research Plus / XPR205">
                </div>
                <div>
                    <label id="atlas-label-serial" for="atlas-field-serial" class="block text-sm font-medium text-gray-700">${escapeHtml(catCfg.serialLabel)}</label>
                    <input type="text" id="atlas-field-serial" class="mt-1 w-full p-2 border border-gray-300 rounded-md text-sm" value="${escapeHtml(asset?.serialOrLot || '')}" placeholder="Es: SN-12345 o Lotto L2026A">
                </div>
            </div>
            <div>
                <label for="atlas-field-criteria-profile" class="block text-sm font-medium text-gray-700">Profilo Criterio di Accettabilità (opz.)</label>
                <select id="atlas-field-criteria-profile" class="mt-1 w-full p-2 border border-gray-300 rounded-md text-sm bg-white">
                    ${profileOptions}
                </select>
            </div>
            <div>
                <label for="atlas-field-notes" class="block text-sm font-medium text-gray-700">Note operative (ubicazione, uso, avvertenze)</label>
                <textarea id="atlas-field-notes" rows="2" class="mt-1 w-full p-2 border border-gray-300 rounded-md text-sm" placeholder="Es: Laboratorio Metalli — verifica periodica annuale">${escapeHtml(asset?.notes || '')}</textarea>
            </div>
        </div>
    `;
}

function attachAtlasAssetFormListeners(modalBody) {
    const catSelect = modalBody.querySelector('#atlas-field-category');
    const codeLabel = modalBody.querySelector('#atlas-label-code');
    const codeInput = modalBody.querySelector('#atlas-field-code');
    const nameInput = modalBody.querySelector('#atlas-field-name');
    const serialLabel = modalBody.querySelector('#atlas-label-serial');
    const instTypeWrap = modalBody.querySelector('#atlas-instrument-type-wrapper');
    const profileSelect = modalBody.querySelector('#atlas-field-criteria-profile');

    if (!catSelect) return;
    catSelect.addEventListener('change', () => {
        const cfg = ATLAS_CATEGORIES[catSelect.value] || ATLAS_CATEGORIES.instrument;
        if (codeLabel) codeLabel.textContent = `${cfg.codeLabel} *`;
        if (codeInput) codeInput.placeholder = cfg.codePlaceholder;
        if (nameInput) nameInput.placeholder = cfg.namePlaceholder;
        if (serialLabel) serialLabel.textContent = cfg.serialLabel;
        if (instTypeWrap) instTypeWrap.classList.toggle('hidden', catSelect.value !== 'instrument');
        if (profileSelect) profileSelect.innerHTML = buildCriteriaProfileSelectOptionsHTML(catSelect.value, '');
    });
}

async function actionAddAtlasAsset() {
    const atlas = ensureCalibrationAtlas();
    let formData = null;

    const confirmed = await formModal.show({
        title: 'Nuova Scheda nell\'Atlante Tarature',
        bodyHTML: buildAtlasAssetFormHTML(null),
        wide: true,
        onOpen: attachAtlasAssetFormListeners,
        onConfirmValidate: (modalBody) => {
            const category = modalBody.querySelector('#atlas-field-category').value;
            const code = modalBody.querySelector('#atlas-field-code').value.trim();
            const name = modalBody.querySelector('#atlas-field-name').value.trim();
            const manufacturer = modalBody.querySelector('#atlas-field-manufacturer').value.trim();
            const model = modalBody.querySelector('#atlas-field-model').value.trim();
            const serialOrLot = modalBody.querySelector('#atlas-field-serial').value.trim();
            const instrumentType = modalBody.querySelector('#atlas-field-instrument-type').value.trim();
            const criteriaProfileId = modalBody.querySelector('#atlas-field-criteria-profile')?.value || null;
            const notes = modalBody.querySelector('#atlas-field-notes').value.trim();

            if (!code || !name) {
                showToast('Inserisci almeno il Codice e la Descrizione/Nome della scheda.', 'warning');
                return false;
            }
            const duplicate = atlas.assets.some(a => a.category === category && a.code.toLowerCase() === code.toLowerCase());
            if (duplicate) {
                showToast(`Esiste già una scheda con codice "${code}" in questa categoria.`, 'warning');
                return false;
            }
            formData = { category, code, name, manufacturer, model, serialOrLot, instrumentType, criteriaProfileId, notes };
            return true;
        },
        buttons: [
            { text: 'Annulla', isConfirm: false, class: secondaryBtnClass },
            { text: 'Crea Scheda', isConfirm: true, class: primaryBtnClass }
        ]
    });

    if (!confirmed || !formData) return;

    const nowIso = new Date().toISOString();
    const newAsset = {
        id: generateAtlasId('asset'),
        category: formData.category,
        code: formData.code,
        name: formData.name,
        manufacturer: formData.manufacturer,
        model: formData.model,
        serialOrLot: formData.serialOrLot,
        instrumentType: formData.category === 'instrument' ? formData.instrumentType : '',
        criteriaProfileId: formData.criteriaProfileId || null,
        linkedLibraryKey: null,
        notes: formData.notes,
        certificates: [],
        createdAt: nowIso,
        updatedAt: nowIso
    };

    atlas.assets.push(newAsset);
    appState.ui.atlasExpandedAssetId = newAsset.id;
    updateLibraryRevision();
    render();
    showToast(`Scheda "${newAsset.code}" aggiunta all'Atlante. Ora puoi registrare il suo certificato.`, 'success');
}

async function actionEditAtlasAsset(assetId) {
    const atlas = ensureCalibrationAtlas();
    const asset = atlas.assets.find(a => a.id === assetId);
    if (!asset) return;

    let formData = null;

    const confirmed = await formModal.show({
        title: `Modifica Scheda: ${asset.code}`,
        bodyHTML: buildAtlasAssetFormHTML(asset),
        wide: true,
        onConfirmValidate: (modalBody) => {
            const code = modalBody.querySelector('#atlas-field-code').value.trim();
            const name = modalBody.querySelector('#atlas-field-name').value.trim();
            const manufacturer = modalBody.querySelector('#atlas-field-manufacturer').value.trim();
            const model = modalBody.querySelector('#atlas-field-model').value.trim();
            const serialOrLot = modalBody.querySelector('#atlas-field-serial').value.trim();
            const instrumentType = modalBody.querySelector('#atlas-field-instrument-type').value.trim();
            const criteriaProfileId = modalBody.querySelector('#atlas-field-criteria-profile')?.value || null;
            const notes = modalBody.querySelector('#atlas-field-notes').value.trim();

            if (!code || !name) {
                showToast('Codice e Descrizione/Nome sono obbligatori.', 'warning');
                return false;
            }
            const duplicate = atlas.assets.some(a => a.id !== asset.id && a.category === asset.category && a.code.toLowerCase() === code.toLowerCase());
            if (duplicate) {
                showToast(`Esiste già un'altra scheda con codice "${code}" in questa categoria.`, 'warning');
                return false;
            }
            formData = { code, name, manufacturer, model, serialOrLot, instrumentType, criteriaProfileId, notes };
            return true;
        },
        buttons: [
            { text: 'Annulla', isConfirm: false, class: secondaryBtnClass },
            { text: 'Salva Modifiche', isConfirm: true, class: primaryBtnClass }
        ]
    });

    if (!confirmed || !formData) return;

    asset.code = formData.code;
    asset.name = formData.name;
    asset.manufacturer = formData.manufacturer;
    asset.model = formData.model;
    asset.serialOrLot = formData.serialOrLot;
    asset.instrumentType = asset.category === 'instrument' ? formData.instrumentType : '';
    asset.criteriaProfileId = formData.criteriaProfileId || null;
    asset.notes = formData.notes;
    asset.updatedAt = new Date().toISOString();

    updateLibraryRevision();
    render();
    showToast(`Scheda "${asset.code}" aggiornata.`, 'success');
}

async function actionDeleteAtlasAsset(assetId) {
    const atlas = ensureCalibrationAtlas();
    const asset = atlas.assets.find(a => a.id === assetId);
    if (!asset) return;

    const certCount = (asset.certificates || []).length;
    const confirmed = await choiceModal.show({
        title: 'Conferma Eliminazione Scheda',
        bodyContent: `Sei sicuro di voler eliminare la scheda <strong>${escapeHtml(asset.code)}</strong> (${escapeHtml(asset.name)}) e tutti i suoi <strong>${certCount}</strong> certificati registrati? L'operazione non è reversibile.`,
        buttons: [
            { text: 'Annulla', value: false, class: secondaryBtnClass },
            { text: 'Elimina Scheda', value: true, class: primaryBtnClass.replace('bg-blue-600', 'bg-red-600').replace('hover:bg-blue-700', 'hover:bg-red-700') }
        ]
    });

    if (!confirmed) return;

    atlas.assets = atlas.assets.filter(a => a.id !== assetId);
    if (appState.ui.atlasExpandedAssetId === assetId) {
        appState.ui.atlasExpandedAssetId = null;
    }
    updateLibraryRevision();
    render();
    showToast(`Scheda "${asset.code}" rimossa dall'Atlante.`, 'info');
}

// =================================================================================
// AZIONI CRUD CERTIFICATI (STORICO TARATURE / LOTTI)
// =================================================================================

function buildPipettePointRowHTML(point = { volume: '', U_rel_percent: '', sysErrorPercent: '', randErrorPercent: '' }) {
    const valStr = (v) => (v !== '' && v !== undefined && v !== null ? escapeHtml(v) : '');
    return `
        <div class="atlas-pipette-row flex items-center space-x-2 p-2 bg-gray-50 rounded-md border border-gray-200">
            <input type="number" step="any" class="w-full p-1 border border-gray-300 rounded text-sm atlas-pip-vol" value="${valStr(point.volume)}" placeholder="Vol. (mL)">
            <input type="number" step="any" class="w-full p-1 border border-gray-300 rounded text-sm atlas-pip-u" value="${valStr(point.U_rel_percent)}" placeholder="U rel % (k=2)">
            <input type="number" step="any" class="w-full p-1 border border-gray-300 rounded text-sm atlas-pip-es" value="${valStr(point.sysErrorPercent)}" placeholder="e_s % (opz. ISO)">
            <input type="number" step="any" class="w-full p-1 border border-gray-300 rounded text-sm atlas-pip-cv" value="${valStr(point.randErrorPercent)}" placeholder="CV % (opz. ISO)">
            <button type="button" class="btn-remove-atlas-pip-row text-red-500 hover:text-red-700 font-bold px-2" title="Rimuovi punto">&times;</button>
        </div>
    `;
}

const ATLAS_CRM_UNITS = ['mg/L', 'µg/L', 'µg/mL', 'mg/mL', 'ng/mL', 'g/L', 'pH', '%', 'mg/kg', 'Altro'];

function buildCrmComponentRowHTML(comp = {}, idx = 0, defaultUnit = 'mg/L') {
    const valStr = (v) => (v !== '' && v !== undefined && v !== null ? escapeHtml(v) : '');
    const uVal = comp.unit || defaultUnit || 'mg/L';
    const unitOpts = ATLAS_CRM_UNITS.map(u => `<option value="${u}" ${u === uVal ? 'selected' : ''}>${u}</option>`).join('');
    const numV = Number(comp.nominalValue);
    const numU = Number(comp.uncertainty);
    const uRelTxt = (Number.isFinite(numV) && numV > 0 && Number.isFinite(numU) && numU >= 0)
        ? `${((numU / numV) * 100).toFixed(3)}%`
        : '-';
    const valIdAttr = idx === 0 ? ' id="atlas-m-crm-val"' : '';
    const uncIdAttr = idx === 0 ? ' id="atlas-m-crm-unc"' : '';
    return `
        <tr class="atlas-crm-comp-row">
            <td class="atlas-crm-row-idx text-xs text-gray-500 text-center">${idx + 1}</td>
            <td><input type="text" class="w-full p-1 border border-gray-300 rounded text-xs bg-white atlas-crm-comp-name" value="${valStr(comp.name)}" placeholder="Es: Naphthalene"></td>
            <td><input type="text" class="w-full p-1 border border-gray-300 rounded text-xs font-mono bg-white atlas-crm-comp-cas" value="${valStr(comp.cas)}" placeholder="CAS (opz.)"></td>
            <td><input type="number" step="any"${valIdAttr} class="w-full p-1 border border-gray-300 rounded text-xs font-mono bg-white atlas-crm-comp-val" value="${valStr(comp.nominalValue)}" placeholder="Es: 200.5"></td>
            <td><input type="number" step="any"${uncIdAttr} class="w-full p-1 border border-gray-300 rounded text-xs font-mono bg-white atlas-crm-comp-unc" value="${valStr(comp.uncertainty)}" placeholder="Es: 1.0"></td>
            <td><select class="w-full p-1 border border-gray-300 rounded text-xs bg-white atlas-crm-comp-unit">${unitOpts}</select></td>
            <td class="text-xs font-mono font-semibold text-indigo-800 text-right atlas-crm-comp-urel">${escapeHtml(uRelTxt)}</td>
            <td><input type="text" class="w-full p-1 border border-gray-300 rounded text-xs font-mono bg-white atlas-crm-comp-lot" value="${valStr(comp.lot)}" placeholder="Lotto (opz.)"></td>
            <td><input type="text" class="w-full p-1 border border-gray-300 rounded text-xs font-mono bg-white atlas-crm-comp-purity" value="${valStr(comp.purity)}" placeholder="Pur. (opz.)"></td>
            <td class="text-center"><button type="button" class="btn-remove-atlas-crm-comp text-red-500 hover:text-red-700 font-bold px-1" title="Rimuovi componente">&times;</button></td>
        </tr>
    `;
}

function buildMetrologyFieldsHTML(category, metrology = {}) {
    const m = metrology || {};
    switch (category) {
        case 'crm': {
            const unitVal = m.unit || 'mg/L';
            const unitOpts = ATLAS_CRM_UNITS.map(u => `<option value="${u}" ${u === unitVal ? 'selected' : ''}>${u}</option>`).join('');
            const existingComps = typeof getNormalizedCrmComponents === 'function' ? getNormalizedCrmComponents(m) : [];
            const rowsToRender = existingComps.length > 0
                ? existingComps
                : [{ name: '', cas: '', nominalValue: m.nominalValue ?? '', uncertainty: m.uncertainty ?? '', unit: unitVal, lot: '', purity: '' }];
            const compCount = existingComps.length;
            return `
                <div class="p-3 bg-indigo-50 rounded-md border border-indigo-200 space-y-3">
                    <div class="flex flex-wrap justify-between items-center gap-2">
                        <h4 class="text-sm font-semibold text-indigo-900">Dati Metrologici Materiale di Riferimento (CRM)</h4>
                        <span id="atlas-crm-comp-count-badge" class="text-xs font-semibold px-2 py-0.5 rounded bg-indigo-100 text-indigo-800">
                            ${compCount > 0 ? `${compCount} ${compCount === 1 ? 'componente' : 'componenti'}` : '1 riga pronta'}
                        </span>
                    </div>
                    <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                            <label class="block text-xs font-medium text-gray-700">Unità Prevalente</label>
                            <select id="atlas-m-crm-unit" class="mt-1 w-full p-1 border border-gray-300 rounded text-sm bg-white">${unitOpts}</select>
                        </div>
                        <div>
                            <label class="block text-xs font-medium text-gray-700">Fattore di copertura k</label>
                            <input type="number" step="any" id="atlas-m-crm-k" class="mt-1 w-full p-1 border border-gray-300 rounded text-sm bg-white" value="${m.k ?? 2}" placeholder="2">
                        </div>
                        <div>
                            <label class="block text-xs font-medium text-gray-700">Matrice / Solvente (opzionale)</label>
                            <input type="text" id="atlas-m-crm-matrix" class="mt-1 w-full p-1 border border-gray-300 rounded text-sm bg-white" value="${escapeHtml(m.matrix || '')}" placeholder="Es: HNO3 2%, Metanolo, Diclorometano">
                        </div>
                    </div>

                    <div class="space-y-2">
                        <div class="flex flex-wrap justify-between items-center gap-2">
                            <div class="text-xs font-semibold text-indigo-900">Componenti Certificati (1 o più analiti — anche 30–100+)</div>
                            <div class="flex items-center gap-2">
                                <input type="text" id="atlas-crm-comp-search" class="p-1 border border-gray-300 rounded text-xs bg-white" placeholder="Filtra componente / CAS...">
                                <button type="button" id="btn-add-atlas-crm-comp" class="text-xs bg-blue-100 text-blue-800 font-semibold py-1 px-2 rounded hover:bg-blue-200">+ Aggiungi Componente</button>
                            </div>
                        </div>
                        <div class="atlas-crm-comp-scroll bg-white border border-indigo-200 rounded">
                            <table class="atlas-crm-comp-table atlas-crm-comp-edit-table">
                                <thead>
                                    <tr>
                                        <th style="width:28px;">#</th>
                                        <th style="min-width:140px;">Componente / Analita</th>
                                        <th style="width:92px;">CAS</th>
                                        <th style="width:86px;">Valore Cert.</th>
                                        <th style="width:86px;">Incert. (±)</th>
                                        <th style="width:78px;">Unità</th>
                                        <th style="width:68px;">U rel %</th>
                                        <th style="width:84px;">Lotto (opz.)</th>
                                        <th style="width:64px;">Pur.</th>
                                        <th style="width:26px;"></th>
                                    </tr>
                                </thead>
                                <tbody id="atlas-crm-components-tbody">
                                    ${rowsToRender.map((c, i) => buildCrmComponentRowHTML(c, i, unitVal)).join('')}
                                </tbody>
                            </table>
                        </div>
                        <p class="text-xs text-gray-600">Suggerimento: per un CRM a singolo componente basta compilare la prima riga; per un mix multi-componente (es. 22 IPA o 40 VOC) tutte le righe vengono salvate dentro questo stesso certificato e verificate insieme.</p>
                    </div>
                </div>
            `;
        }
        case 'pipette': {
            const pts = Array.isArray(m.calibrationPoints) && m.calibrationPoints.length > 0
                ? m.calibrationPoints
                : [{ volume: '', U_rel_percent: '', sysErrorPercent: '', randErrorPercent: '' }];
            return `
                <div class="p-3 bg-indigo-50 rounded-md border border-indigo-200 space-y-2">
                    <div class="flex flex-wrap justify-between items-center gap-2">
                        <h4 class="text-sm font-semibold text-indigo-900">Punti di Taratura Pipetta (Vol. mL, U rel % + opzionali ISO 8655-2)</h4>
                        <button type="button" id="btn-add-atlas-pip-point" class="text-xs bg-blue-100 text-blue-800 font-semibold py-1 px-2 rounded hover:bg-blue-200">+ Aggiungi Punto</button>
                    </div>
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label class="block text-xs font-medium text-gray-700">Volume Nominale Pipetta (mL, opz. per ISO 8655-2)</label>
                            <input type="number" step="any" id="atlas-m-pip-nom" class="mt-1 w-full p-1 border border-gray-300 rounded text-sm bg-white" value="${m.nominalVolumeMl ?? ''}" placeholder="Es: 1 (auto = max punto)">
                        </div>
                        <div>
                            <label class="block text-xs font-medium text-gray-700">Tipo Pipetta (opz. ISO 8655-2)</label>
                            <select id="atlas-m-pip-ch" class="mt-1 w-full p-1 border border-gray-300 rounded text-sm bg-white">
                                <option value="single" ${m.channelType !== 'multi' ? 'selected' : ''}>Monocanale</option>
                                <option value="multi" ${m.channelType === 'multi' ? 'selected' : ''}>Multicanale</option>
                            </select>
                        </div>
                    </div>
                    <div id="atlas-pipette-points-container" class="space-y-2">
                        ${pts.map(buildPipettePointRowHTML).join('')}
                    </div>
                </div>
            `;
        }
        case 'balance':
            return `
                <div class="p-3 bg-indigo-50 rounded-md border border-indigo-200 space-y-3">
                    <h4 class="text-sm font-semibold text-indigo-900">Parametri di Taratura Bilancia (EURAMET cg-18)</h4>
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label class="block text-xs font-medium text-gray-700">Pesata Minima (g)</label>
                            <input type="number" step="any" id="atlas-m-bal-min" class="mt-1 w-full p-1 border border-gray-300 rounded text-sm bg-white" value="${m.minWeight ?? ''}" placeholder="Es: 0.01">
                        </div>
                        <div>
                            <label class="block text-xs font-medium text-gray-700">Portata Massima (g)</label>
                            <input type="number" step="any" id="atlas-m-bal-cap" class="mt-1 w-full p-1 border border-gray-300 rounded text-sm bg-white" value="${m.capacity ?? ''}" placeholder="Es: 220">
                        </div>
                        <div>
                            <label class="block text-xs font-medium text-gray-700">Coefficiente &alpha;<sub>gl</sub> (g)</label>
                            <input type="number" step="any" id="atlas-m-bal-alpha" class="mt-1 w-full p-1 border border-gray-300 rounded text-sm bg-white" value="${m.alpha ?? ''}" placeholder="Es: 0.00027">
                        </div>
                        <div>
                            <label class="block text-xs font-medium text-gray-700">Coefficiente &beta;<sub>gl</sub> (adimensionale)</label>
                            <input type="number" step="any" id="atlas-m-bal-beta" class="mt-1 w-full p-1 border border-gray-300 rounded text-sm bg-white" value="${m.beta ?? ''}" placeholder="Es: 7.13e-6">
                        </div>
                    </div>
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-indigo-200">
                        <div>
                            <label class="block text-xs font-medium text-gray-700">Errore max rilevato |E|<sub>max</sub> (mg, opz.)</label>
                            <input type="number" step="any" id="atlas-m-bal-err" class="mt-1 w-full p-1 border border-gray-300 rounded text-sm bg-white" value="${m.maxErrorMg ?? ''}" placeholder="Opzionale (per EMA in mg)">
                        </div>
                        <div>
                            <label class="block text-xs font-medium text-gray-700">Incertezza max U<sub>max</sub> (mg, opz.)</label>
                            <input type="number" step="any" id="atlas-m-bal-umg" class="mt-1 w-full p-1 border border-gray-300 rounded text-sm bg-white" value="${m.maxUncertaintyMg ?? ''}" placeholder="Opzionale (per |E|+U ≤ EMA)">
                        </div>
                    </div>
                </div>
            `;
        case 'glassware':
            return `
                <div class="p-3 bg-indigo-50 rounded-md border border-indigo-200 space-y-3">
                    <h4 class="text-sm font-semibold text-indigo-900">Dati Metrologici Vetreria Volumetrica</h4>
                    <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                            <label class="block text-xs font-medium text-gray-700">Volume Nominale (mL)</label>
                            <input type="number" step="any" id="atlas-m-glass-vol" class="mt-1 w-full p-1 border border-gray-300 rounded text-sm" value="${m.volume ?? ''}" placeholder="Es: 100">
                        </div>
                        <div>
                            <label class="block text-xs font-medium text-gray-700">Tolleranza (± mL)</label>
                            <input type="number" step="any" id="atlas-m-glass-tol" class="mt-1 w-full p-1 border border-gray-300 rounded text-sm" value="${m.tolerance ?? ''}" placeholder="Es: 0.10">
                        </div>
                        <div>
                            <label class="block text-xs font-medium text-gray-700">Classe / Norma</label>
                            <input type="text" id="atlas-m-glass-class" class="mt-1 w-full p-1 border border-gray-300 rounded text-sm" value="${escapeHtml(m.classLabel || '')}" placeholder="Es: Classe A (ISO 1042)">
                        </div>
                    </div>
                </div>
            `;
        case 'instrument':
        default:
            return `
                <div class="p-3 bg-indigo-50 rounded-md border border-indigo-200 space-y-3">
                    <h4 class="text-sm font-semibold text-indigo-900">Dati Metrologici Strumento (per Verifica ILAC-G8)</h4>
                    <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                            <label class="block text-xs font-medium text-gray-700">Campo di Misura</label>
                            <input type="text" id="atlas-m-inst-range" class="mt-1 w-full p-1 border border-gray-300 rounded text-sm bg-white" value="${escapeHtml(m.range || '')}" placeholder="Es: -10 ÷ +100 °C">
                        </div>
                        <div>
                            <label class="block text-xs font-medium text-gray-700">Incertezza Estesa (testo)</label>
                            <input type="text" id="atlas-m-inst-unc" class="mt-1 w-full p-1 border border-gray-300 rounded text-sm bg-white" value="${escapeHtml(m.uncertaintyText || '')}" placeholder="Es: ± 0,2 °C (k=2)">
                        </div>
                        <div>
                            <label class="block text-xs font-medium text-gray-700">Risoluzione</label>
                            <input type="text" id="atlas-m-inst-res" class="mt-1 w-full p-1 border border-gray-300 rounded text-sm bg-white" value="${escapeHtml(m.resolution || '')}" placeholder="Es: 0,1 °C">
                        </div>
                    </div>
                    <div class="atlas-grid-4 pt-3 border-t border-indigo-200">
                        <div>
                            <label class="block text-xs font-medium text-gray-700">Errore max |E|<sub>max</sub></label>
                            <input type="number" step="any" id="atlas-m-inst-err" class="mt-1 w-full p-1 border border-gray-300 rounded text-sm bg-white" value="${m.maxError ?? ''}" placeholder="Es: 0.4">
                        </div>
                        <div>
                            <label class="block text-xs font-medium text-gray-700">Incertezza max U<sub>max</sub></label>
                            <input type="number" step="any" id="atlas-m-inst-umax" class="mt-1 w-full p-1 border border-gray-300 rounded text-sm bg-white" value="${m.maxUncertainty ?? ''}" placeholder="Es: 0.2">
                        </div>
                        <div>
                            <label class="block text-xs font-medium text-gray-700">Unità</label>
                            <input type="text" id="atlas-m-inst-unit" class="mt-1 w-full p-1 border border-gray-300 rounded text-sm bg-white" value="${escapeHtml(m.unit || '')}" placeholder="Es: °C, %UR, pH">
                        </div>
                        <div>
                            <label class="block text-xs font-medium text-gray-700">Modalità d'uso</label>
                            <select id="atlas-m-inst-mode" class="mt-1 w-full p-1 border border-gray-300 rounded text-sm bg-white">
                                <option value="without_correction" ${m.usageMode !== 'with_correction' ? 'selected' : ''}>Senza correzione</option>
                                <option value="with_correction" ${m.usageMode === 'with_correction' ? 'selected' : ''}>Con correzione</option>
                            </select>
                        </div>
                    </div>
                </div>
            `;
    }
}

function buildPdfSummaryBannerHTML(parsed, extraHint = '') {
    if (!parsed) return '';
    const pageWord = parsed.pageCount === 1 ? 'pagina' : 'pagine';
    if (parsed.isLikelyScanned) {
        return `
            <div class="atlas-pdf-banner atlas-pdf-banner-warn">
                <strong>Attenzione — PDF solo-immagine (senza testo digitale):</strong>
                il file <span class="font-mono">${escapeHtml(parsed.sourceFileName)}</span> (${parsed.pageCount} ${pageWord}) è una scansione cartacea oppure un PDF esportato come immagine senza testo selezionabile.
                Usa l'<strong>anteprima visiva del PDF</strong> qui sotto per leggere i dati e compilarli nei campi (dove disponibile, scarica dal fornitore la versione PDF digitale originale per la lettura automatica).
            </div>
        `;
    }
    const chips = (parsed.recognizedFields || []).map(f => `<span class="atlas-pdf-chip">${escapeHtml(f)}</span>`).join('');
    const count = (parsed.recognizedFields || []).length;
    const puaNote = parsed.usedPuaDecoder
        ? `<div class="atlas-pdf-pua-note"><strong>Nota decodifica font speciale:</strong> questo PDF usa una codifica caratteri interna non standard (es. certificati Restek) ed è stato decodificato automaticamente offline. Verifica con attenzione i valori estratti prima di salvare.</div>`
        : '';
    return `
        <div class="atlas-pdf-banner atlas-pdf-banner-ok">
            <div>
                <strong>Certificato letto offline:</strong> <span class="font-mono">${escapeHtml(parsed.sourceFileName)}</span>
                (${parsed.pageCount} ${pageWord}) — <strong>${count}</strong> ${count === 1 ? 'campo riconosciuto' : 'campi riconosciuti'}.
                ${extraHint ? `<span>${escapeHtml(extraHint)}</span>` : 'Controlla e modifica liberamente i dati prima di salvare.'}
            </div>
            ${puaNote}
            ${chips ? `<div class="atlas-pdf-chips">${chips}</div>` : ''}
        </div>
    `;
}

function buildPdfVisualPreviewHTML(autoOpen = false, hasFile = false) {
    if (!hasFile) return '';
    return `
        <div id="atlas-pdf-visual-preview-box" class="border border-gray-300 rounded-md bg-gray-50 p-2 space-y-2">
            <div class="flex flex-wrap justify-between items-center gap-2">
                <button type="button" id="btn-atlas-pdf-preview-toggle" class="text-xs font-semibold text-indigo-800 bg-indigo-100 hover:bg-indigo-200 px-2.5 py-1 rounded">
                    ${autoOpen ? 'Nascondi anteprima pagina PDF' : 'Mostra anteprima pagina PDF'}
                </button>
                <div id="atlas-pdf-preview-controls" class="${autoOpen ? 'flex' : 'hidden'} items-center gap-1.5 text-xs">
                    <button type="button" id="btn-atlas-pdf-prev-page" class="px-2 py-0.5 bg-white border border-gray-300 rounded hover:bg-gray-100" title="Pagina precedente">◀</button>
                    <span id="atlas-pdf-page-indicator" class="font-mono text-gray-700 px-1">Pag. 1 / 1</span>
                    <button type="button" id="btn-atlas-pdf-next-page" class="px-2 py-0.5 bg-white border border-gray-300 rounded hover:bg-gray-100" title="Pagina successiva">▶</button>
                    <span class="text-gray-300 mx-1">|</span>
                    <button type="button" id="btn-atlas-pdf-zoom-out" class="px-2 py-0.5 bg-white border border-gray-300 rounded hover:bg-gray-100" title="Riduci zoom">−</button>
                    <span id="atlas-pdf-zoom-indicator" class="font-mono text-gray-700 px-1">100%</span>
                    <button type="button" id="btn-atlas-pdf-zoom-in" class="px-2 py-0.5 bg-white border border-gray-300 rounded hover:bg-gray-100" title="Aumenta zoom">+</button>
                </div>
            </div>
            <div id="atlas-pdf-preview-viewport" class="${autoOpen ? '' : 'hidden'} max-h-96 overflow-auto bg-gray-200 border border-gray-300 rounded p-2 text-center">
                <div id="atlas-pdf-preview-status" class="text-xs text-gray-600 py-4">Caricamento anteprima PDF offline...</div>
                <canvas id="atlas-pdf-preview-canvas" class="mx-auto shadow bg-white hidden"></canvas>
            </div>
        </div>
    `;
}

function bindPdfVisualPreview(container, sourceFile, autoOpen = false) {
    if (!container || !sourceFile || typeof window.pdfjsLib === 'undefined') return null;
    const box = container.querySelector('#atlas-pdf-visual-preview-box');
    if (!box) return null;

    const toggleBtn = box.querySelector('#btn-atlas-pdf-preview-toggle');
    const controls = box.querySelector('#atlas-pdf-preview-controls');
    const viewport = box.querySelector('#atlas-pdf-preview-viewport');
    const statusEl = box.querySelector('#atlas-pdf-preview-status');
    const canvas = box.querySelector('#atlas-pdf-preview-canvas');
    const prevBtn = box.querySelector('#btn-atlas-pdf-prev-page');
    const nextBtn = box.querySelector('#btn-atlas-pdf-next-page');
    const pageInd = box.querySelector('#atlas-pdf-page-indicator');
    const zoomOutBtn = box.querySelector('#btn-atlas-pdf-zoom-out');
    const zoomInBtn = box.querySelector('#btn-atlas-pdf-zoom-in');
    const zoomInd = box.querySelector('#atlas-pdf-zoom-indicator');

    let isOpen = Boolean(autoOpen);
    let pdfDoc = null;
    let currentPage = 1;
    let zoomFactor = 1.0;
    let renderInProgress = false;
    let pendingRender = false;
    let disposed = false;

    const updateNavUI = () => {
        const total = pdfDoc ? pdfDoc.numPages : 1;
        if (pageInd) pageInd.textContent = `Pag. ${currentPage} / ${total}`;
        if (prevBtn) prevBtn.disabled = currentPage <= 1;
        if (nextBtn) nextBtn.disabled = currentPage >= total;
        if (zoomInd) zoomInd.textContent = `${Math.round(zoomFactor * 100)}%`;
    };

    const renderCurrentPage = async () => {
        if (disposed || !pdfDoc || !canvas) return;
        if (renderInProgress) {
            pendingRender = true;
            return;
        }
        renderInProgress = true;
        try {
            const page = await pdfDoc.getPage(currentPage);
            if (disposed) return;
            const baseViewport = page.getViewport({ scale: 1 });
            const maxBaseWidth = Math.max(420, (viewport?.clientWidth || 720) - 24);
            const fitScale = Math.min(2.2, maxBaseWidth / Math.max(1, baseViewport.width));
            const vp = page.getViewport({ scale: fitScale * zoomFactor });
            canvas.width = Math.ceil(vp.width);
            canvas.height = Math.ceil(vp.height);
            const ctx = canvas.getContext('2d');
            await page.render({ canvasContext: ctx, viewport: vp }).promise;
            if (!disposed) {
                canvas.classList.remove('hidden');
                if (statusEl) statusEl.classList.add('hidden');
            }
        } catch (err) {
            if (!disposed && statusEl) {
                statusEl.textContent = `Impossibile mostrare l'anteprima: ${err?.message || 'errore lettura pagina'}`;
                statusEl.classList.remove('hidden');
            }
        } finally {
            renderInProgress = false;
            updateNavUI();
            if (pendingRender && !disposed) {
                pendingRender = false;
                renderCurrentPage();
            }
        }
    };

    const ensureLoadedAndRender = async () => {
        if (disposed) return;
        if (pdfDoc) {
            await renderCurrentPage();
            return;
        }
        if (statusEl) {
            statusEl.textContent = 'Caricamento anteprima PDF offline...';
            statusEl.classList.remove('hidden');
        }
        try {
            const buf = await sourceFile.arrayBuffer();
            if (disposed) return;
            pdfDoc = await window.pdfjsLib.getDocument({ data: new Uint8Array(buf) }).promise;
            if (disposed) {
                pdfDoc.destroy?.();
                return;
            }
            currentPage = 1;
            updateNavUI();
            await renderCurrentPage();
        } catch (err) {
            if (!disposed && statusEl) {
                statusEl.textContent = `Impossibile aprire l'anteprima PDF: ${err?.message || 'file non leggibile'}`;
                statusEl.classList.remove('hidden');
            }
        }
    };

    if (toggleBtn) {
        toggleBtn.addEventListener('click', () => {
            isOpen = !isOpen;
            toggleBtn.textContent = isOpen ? 'Nascondi anteprima pagina PDF' : 'Mostra anteprima pagina PDF';
            if (controls) {
                controls.classList.toggle('hidden', !isOpen);
                controls.classList.toggle('flex', isOpen);
            }
            if (viewport) viewport.classList.toggle('hidden', !isOpen);
            if (isOpen) ensureLoadedAndRender();
        });
    }
    if (prevBtn) {
        prevBtn.addEventListener('click', () => {
            if (pdfDoc && currentPage > 1) {
                currentPage--;
                renderCurrentPage();
            }
        });
    }
    if (nextBtn) {
        nextBtn.addEventListener('click', () => {
            if (pdfDoc && currentPage < pdfDoc.numPages) {
                currentPage++;
                renderCurrentPage();
            }
        });
    }
    if (zoomOutBtn) {
        zoomOutBtn.addEventListener('click', () => {
            zoomFactor = Math.max(0.6, Number((zoomFactor - 0.25).toFixed(2)));
            renderCurrentPage();
        });
    }
    if (zoomInBtn) {
        zoomInBtn.addEventListener('click', () => {
            zoomFactor = Math.min(2.5, Number((zoomFactor + 0.25).toFixed(2)));
            renderCurrentPage();
        });
    }

    if (isOpen) {
        ensureLoadedAndRender();
    }

    return {
        destroy: () => {
            disposed = true;
            if (pdfDoc && typeof pdfDoc.destroy === 'function') {
                pdfDoc.destroy();
            }
            pdfDoc = null;
        }
    };
}

function buildAtlasCertificateFormHTML(asset, cert = null) {
    const statusOverride = cert?.statusOverride || '';
    return `
        <div class="space-y-4">
            <div class="p-2 bg-gray-100 rounded-md text-xs text-gray-700 flex flex-wrap justify-between items-center gap-2">
                <div>Scheda: <strong>${escapeHtml(asset.code)}</strong> — ${escapeHtml(asset.name)}</div>
                <div>
                    <button type="button" id="btn-atlas-cert-fill-pdf" class="text-xs atlas-btn-pdf-soft py-1 px-2 rounded-md">Compila da PDF</button>
                    <input type="file" id="atlas-cert-pdf-input" accept="application/pdf,.pdf" class="hidden">
                </div>
            </div>
            <div id="atlas-cert-pdf-feedback" class="hidden"></div>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                    <label for="atlas-cert-number" class="block text-sm font-medium text-gray-700">Numero Certificato / Rapporto *</label>
                    <input type="text" id="atlas-cert-number" class="mt-1 w-full p-2 border border-gray-300 rounded-md text-sm" value="${escapeHtml(cert?.certificateNumber || '')}" placeholder="Es: LAT 045 / 2026-0142">
                </div>
                <div>
                    <label for="atlas-cert-issuer" class="block text-sm font-medium text-gray-700">Ente Emittente / Produttore</label>
                    <input type="text" id="atlas-cert-issuer" class="mt-1 w-full p-2 border border-gray-300 rounded-md text-sm" value="${escapeHtml(cert?.issuer || '')}" placeholder="Es: Centro LAT ACCREDIA / Produttore CRM">
                </div>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                    <label for="atlas-cert-issue" class="block text-sm font-medium text-gray-700">Data Emissione *</label>
                    <input type="date" id="atlas-cert-issue" class="mt-1 w-full p-2 border border-gray-300 rounded-md text-sm" value="${escapeHtml(cert?.issueDate || '')}">
                </div>
                <div>
                    <label for="atlas-cert-expiry" class="block text-sm font-medium text-gray-700">Data Scadenza</label>
                    <input type="date" id="atlas-cert-expiry" class="mt-1 w-full p-2 border border-gray-300 rounded-md text-sm" value="${escapeHtml(cert?.expiryDate || '')}">
                </div>
                <div>
                    <label for="atlas-cert-override" class="block text-sm font-medium text-gray-700">Stato Speciale (opz.)</label>
                    <select id="atlas-cert-override" class="mt-1 w-full p-2 border border-gray-300 rounded-md text-sm">
                        <option value="" ${statusOverride === '' ? 'selected' : ''}>Automatico (da data scadenza)</option>
                        <option value="fuori_servizio" ${statusOverride === 'fuori_servizio' ? 'selected' : ''}>Fuori servizio</option>
                        <option value="archiviato" ${statusOverride === 'archiviato' ? 'selected' : ''}>Archiviato (storico)</option>
                    </select>
                </div>
            </div>
            <div id="atlas-cert-metrology-wrapper">
                ${buildMetrologyFieldsHTML(asset.category, cert?.metrology)}
            </div>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                    <label for="atlas-cert-file" class="block text-sm font-medium text-gray-700">Nome File PDF di Riferimento (opz.)</label>
                    <input type="text" id="atlas-cert-file" class="mt-1 w-full p-2 border border-gray-300 rounded-md text-sm" value="${escapeHtml(cert?.sourceFileName || '')}" placeholder="Es: Certificato_043CHR_2026.pdf">
                    <input type="hidden" id="atlas-cert-file-hash" value="${escapeHtml(cert?.sourceFileHash || '')}">
                </div>
                <div>
                    <label for="atlas-cert-notes" class="block text-sm font-medium text-gray-700">Note Certificato</label>
                    <input type="text" id="atlas-cert-notes" class="mt-1 w-full p-2 border border-gray-300 rounded-md text-sm" value="${escapeHtml(cert?.notes || '')}" placeholder="Es: Taratura accreditata ACCREDIA, esito conforme">
                </div>
            </div>
            <details id="atlas-cert-pdf-raw-details" class="hidden border border-gray-200 rounded-md p-2 bg-white">
                <summary class="cursor-pointer text-xs font-semibold text-gray-700">Visualizza testo estratto dal PDF (per controllo)</summary>
                <pre id="atlas-cert-pdf-raw-text" class="atlas-pdf-raw-box"></pre>
            </details>
        </div>
    `;
}

function bindAtlasCrmComponentsListeners(containerRoot) {
    const tbody = containerRoot.querySelector('#atlas-crm-components-tbody');
    if (!tbody) return;
    const addBtn = containerRoot.querySelector('#btn-add-atlas-crm-comp');
    const searchInput = containerRoot.querySelector('#atlas-crm-comp-search');
    const countBadge = containerRoot.querySelector('#atlas-crm-comp-count-badge');
    const mainUnitSelect = containerRoot.querySelector('#atlas-m-crm-unit');

    const updateRowIndicesAndBadge = () => {
        const rows = Array.from(tbody.querySelectorAll('.atlas-crm-comp-row'));
        let filledCount = 0;
        rows.forEach((tr, i) => {
            const idxCell = tr.querySelector('.atlas-crm-row-idx');
            if (idxCell) idxCell.textContent = String(i + 1);
            const valEl = tr.querySelector('.atlas-crm-comp-val');
            const uncEl = tr.querySelector('.atlas-crm-comp-unc');
            if (valEl) {
                if (i === 0) valEl.id = 'atlas-m-crm-val';
                else if (valEl.id === 'atlas-m-crm-val') valEl.removeAttribute('id');
            }
            if (uncEl) {
                if (i === 0) uncEl.id = 'atlas-m-crm-unc';
                else if (uncEl.id === 'atlas-m-crm-unc') uncEl.removeAttribute('id');
            }
            const hasAny = Boolean(
                (tr.querySelector('.atlas-crm-comp-name')?.value || '').trim() ||
                (valEl?.value || '').trim() ||
                (uncEl?.value || '').trim()
            );
            if (hasAny) filledCount++;
        });
        if (countBadge) {
            countBadge.textContent = filledCount > 0
                ? `${filledCount} ${filledCount === 1 ? 'componente' : 'componenti'}`
                : `${rows.length} ${rows.length === 1 ? 'riga' : 'righe'}`;
        }
    };

    const updateRowURel = (tr) => {
        if (!tr) return;
        const vRaw = (tr.querySelector('.atlas-crm-comp-val')?.value || '').trim().replace(',', '.');
        const uRaw = (tr.querySelector('.atlas-crm-comp-unc')?.value || '').trim().replace(',', '.');
        const v = parseFloat(vRaw);
        const u = parseFloat(uRaw);
        const cell = tr.querySelector('.atlas-crm-comp-urel');
        if (cell) {
            cell.textContent = (Number.isFinite(v) && v > 0 && Number.isFinite(u) && u >= 0)
                ? `${((u / v) * 100).toFixed(3)}%`
                : '-';
        }
    };

    if (addBtn) {
        addBtn.addEventListener('click', () => {
            const defaultUnit = mainUnitSelect?.value || 'mg/L';
            const nextIdx = tbody.querySelectorAll('.atlas-crm-comp-row').length;
            tbody.insertAdjacentHTML('beforeend', buildCrmComponentRowHTML({}, nextIdx, defaultUnit));
            updateRowIndicesAndBadge();
            const newRow = tbody.lastElementChild;
            newRow?.querySelector('.atlas-crm-comp-name')?.focus();
        });
    }

    tbody.addEventListener('click', (e) => {
        const removeBtn = e.target.closest('.btn-remove-atlas-crm-comp');
        if (removeBtn) {
            removeBtn.closest('.atlas-crm-comp-row')?.remove();
            if (tbody.querySelectorAll('.atlas-crm-comp-row').length === 0) {
                const defaultUnit = mainUnitSelect?.value || 'mg/L';
                tbody.insertAdjacentHTML('beforeend', buildCrmComponentRowHTML({}, 0, defaultUnit));
            }
            updateRowIndicesAndBadge();
        }
    });

    tbody.addEventListener('input', (e) => {
        const tr = e.target.closest('.atlas-crm-comp-row');
        if (tr) {
            updateRowURel(tr);
            updateRowIndicesAndBadge();
        }
    });

    if (searchInput) {
        searchInput.addEventListener('input', () => {
            const q = searchInput.value.trim().toLowerCase();
            tbody.querySelectorAll('.atlas-crm-comp-row').forEach(tr => {
                if (!q) {
                    tr.classList.remove('hidden');
                    return;
                }
                const nameVal = (tr.querySelector('.atlas-crm-comp-name')?.value || '').toLowerCase();
                const casVal = (tr.querySelector('.atlas-crm-comp-cas')?.value || '').toLowerCase();
                const lotVal = (tr.querySelector('.atlas-crm-comp-lot')?.value || '').toLowerCase();
                const match = nameVal.includes(q) || casVal.includes(q) || lotVal.includes(q);
                tr.classList.toggle('hidden', !match);
            });
        });
    }

    if (mainUnitSelect) {
        let prevMainUnit = mainUnitSelect.value;
        mainUnitSelect.addEventListener('change', () => {
            const nextUnit = mainUnitSelect.value;
            const rows = tbody.querySelectorAll('.atlas-crm-comp-row');
            rows.forEach(tr => {
                const sel = tr.querySelector('.atlas-crm-comp-unit');
                if (sel && (rows.length === 1 || sel.value === prevMainUnit)) {
                    sel.value = nextUnit;
                }
            });
            prevMainUnit = nextUnit;
        });
    }
}

function bindAtlasPipettePointsListeners(containerRoot) {
    const addBtn = containerRoot.querySelector('#btn-add-atlas-pip-point');
    const container = containerRoot.querySelector('#atlas-pipette-points-container');
    if (addBtn && container) {
        addBtn.addEventListener('click', () => {
            container.insertAdjacentHTML('beforeend', buildPipettePointRowHTML());
        });
        container.addEventListener('click', (e) => {
            const removeBtn = e.target.closest('.btn-remove-atlas-pip-row');
            if (removeBtn) {
                removeBtn.closest('.atlas-pipette-row')?.remove();
            }
        });
    }
    bindAtlasCrmComponentsListeners(containerRoot);
}

function attachAtlasCertFormListeners(modalBody, asset = null) {
    bindAtlasPipettePointsListeners(modalBody);

    const fillPdfBtn = modalBody.querySelector('#btn-atlas-cert-fill-pdf');
    const pdfInput = modalBody.querySelector('#atlas-cert-pdf-input');
    const feedbackBox = modalBody.querySelector('#atlas-cert-pdf-feedback');
    const rawDetails = modalBody.querySelector('#atlas-cert-pdf-raw-details');
    const rawPre = modalBody.querySelector('#atlas-cert-pdf-raw-text');
    const metroWrapper = modalBody.querySelector('#atlas-cert-metrology-wrapper');

    if (fillPdfBtn && pdfInput && asset) {
        fillPdfBtn.addEventListener('click', () => {
            pdfInput.value = '';
            pdfInput.click();
        });
        pdfInput.addEventListener('change', async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            if (typeof readAndParseCertificatePdf !== 'function') {
                showToast('Modulo di lettura PDF non disponibile.', 'error');
                return;
            }
            fillPdfBtn.disabled = true;
            const prevLabel = fillPdfBtn.textContent;
            fillPdfBtn.textContent = 'Lettura PDF...';
            try {
                const parsed = await readAndParseCertificatePdf(file, asset.category);
                if (parsed.certificateNumber) modalBody.querySelector('#atlas-cert-number').value = parsed.certificateNumber;
                if (parsed.issuer) modalBody.querySelector('#atlas-cert-issuer').value = parsed.issuer;
                if (parsed.issueDate) modalBody.querySelector('#atlas-cert-issue').value = parsed.issueDate;
                if (parsed.expiryDate) modalBody.querySelector('#atlas-cert-expiry').value = parsed.expiryDate;
                modalBody.querySelector('#atlas-cert-file').value = parsed.sourceFileName || file.name;
                const hashInput = modalBody.querySelector('#atlas-cert-file-hash');
                if (hashInput) hashInput.value = parsed.sourceFileHash || '';
                if (parsed.notes && !modalBody.querySelector('#atlas-cert-notes').value.trim()) {
                    modalBody.querySelector('#atlas-cert-notes').value = parsed.notes;
                }
                if (metroWrapper) {
                    metroWrapper.innerHTML = buildMetrologyFieldsHTML(asset.category, parsed.metrology);
                    bindAtlasPipettePointsListeners(metroWrapper);
                }
                const dupInfo = typeof findDuplicateAtlasCertificate === 'function'
                    ? findDuplicateAtlasCertificate(parsed, ensureCalibrationAtlas().assets)
                    : null;
                if (feedbackBox) {
                    const dupBanner = dupInfo
                        ? `<div class="atlas-dup-banner mb-2"><strong>Attenzione — Certificato già presente nell'Atlante:</strong> ${escapeHtml(dupInfo.reason)}</div>`
                        : '';
                    feedbackBox.innerHTML = dupBanner + buildPdfSummaryBannerHTML(parsed);
                    feedbackBox.classList.remove('hidden');
                }
                if (rawDetails && rawPre) {
                    rawPre.textContent = parsed.rawText || '(Nessun testo estratto)';
                    rawDetails.classList.remove('hidden');
                }
                showToast(
                    parsed.isLikelyScanned
                        ? 'PDF scansionato: nessun testo leggibile, compila manualmente i dati.'
                        : `Campi compilati da "${file.name}". Controlla prima di salvare.`,
                    parsed.isLikelyScanned ? 'warning' : 'success'
                );
            } catch (err) {
                console.error('Errore lettura PDF certificato:', err);
                showToast(`Impossibile leggere il PDF: ${err.message || 'file non valido o protetto.'}`, 'error');
            } finally {
                fillPdfBtn.disabled = false;
                fillPdfBtn.textContent = prevLabel;
            }
        });
    }
}

function readOptionalNumber(modalBody, selector) {
    const el = modalBody.querySelector(selector);
    if (!el) return null;
    const raw = el.value.trim();
    if (raw === '') return null;
    const num = parseFloat(raw.replace(',', '.'));
    return isNaN(num) ? NaN : num;
}

function readMetrologyFromForm(category, modalBody) {
    switch (category) {
        case 'crm': {
            const k = readOptionalNumber(modalBody, '#atlas-m-crm-k');
            if (Number.isNaN(k) || (k !== null && k <= 0)) {
                return { error: 'Il fattore di copertura k del CRM deve essere un numero positivo.' };
            }
            const kVal = k === null ? 2 : k;
            const mainUnit = modalBody.querySelector('#atlas-m-crm-unit')?.value || 'mg/L';
            const matrix = (modalBody.querySelector('#atlas-m-crm-matrix')?.value || '').trim();

            const rows = modalBody.querySelectorAll('.atlas-crm-comp-row');
            const components = [];
            for (let i = 0; i < rows.length; i++) {
                const row = rows[i];
                const name = (row.querySelector('.atlas-crm-comp-name')?.value || '').trim();
                const cas = (row.querySelector('.atlas-crm-comp-cas')?.value || '').trim();
                const vRaw = (row.querySelector('.atlas-crm-comp-val')?.value || '').trim();
                const uRaw = (row.querySelector('.atlas-crm-comp-unc')?.value || '').trim();
                const unit = row.querySelector('.atlas-crm-comp-unit')?.value || mainUnit;
                const lot = (row.querySelector('.atlas-crm-comp-lot')?.value || '').trim();
                const purity = (row.querySelector('.atlas-crm-comp-purity')?.value || '').trim();

                if (!name && !cas && vRaw === '' && uRaw === '' && !lot && !purity) continue;

                const nominalValue = vRaw === '' ? null : parseFloat(vRaw.replace(',', '.'));
                const uncertainty = uRaw === '' ? null : parseFloat(uRaw.replace(',', '.'));
                if ((nominalValue !== null && (isNaN(nominalValue) || nominalValue <= 0)) ||
                    (uncertainty !== null && (isNaN(uncertainty) || uncertainty < 0))) {
                    return { error: `Riga componente #${i + 1} (${name || 'senza nome'}): valore certificato e incertezza devono essere numeri validi.` };
                }
                components.push({
                    name: name || (rows.length === 1 ? 'Componente certificato' : `Componente ${components.length + 1}`),
                    cas,
                    lot,
                    purity,
                    nominalValue,
                    uncertainty,
                    unit,
                    k: kVal
                });
            }

            const firstComp = components[0] || null;
            return {
                metrology: {
                    nominalValue: firstComp ? firstComp.nominalValue : null,
                    uncertainty: firstComp ? firstComp.uncertainty : null,
                    unit: firstComp ? (firstComp.unit || mainUnit) : mainUnit,
                    k: kVal,
                    matrix,
                    components
                }
            };
        }
        case 'pipette': {
            const rows = modalBody.querySelectorAll('.atlas-pipette-row');
            const nominalVolumeMl = readOptionalNumber(modalBody, '#atlas-m-pip-nom');
            const channelType = modalBody.querySelector('#atlas-m-pip-ch')?.value || 'single';
            if (Number.isNaN(nominalVolumeMl) || (nominalVolumeMl !== null && nominalVolumeMl <= 0)) {
                return { error: 'Il Volume Nominale della pipetta deve essere un numero positivo (o lasciato vuoto).' };
            }
            const calibrationPoints = [];
            for (const row of rows) {
                const vRaw = row.querySelector('.atlas-pip-vol').value.trim();
                const uRaw = row.querySelector('.atlas-pip-u').value.trim();
                const esRaw = (row.querySelector('.atlas-pip-es')?.value || '').trim();
                const cvRaw = (row.querySelector('.atlas-pip-cv')?.value || '').trim();
                if (vRaw === '' && uRaw === '' && esRaw === '' && cvRaw === '') continue;
                const volume = parseFloat(vRaw.replace(',', '.'));
                const U_rel_percent = parseFloat(uRaw.replace(',', '.'));
                if (isNaN(volume) || isNaN(U_rel_percent) || volume <= 0 || U_rel_percent < 0) {
                    return { error: 'Ogni punto di taratura della pipetta deve avere un Volume positivo e una U rel % valida.' };
                }
                const sysErrorPercent = esRaw === '' ? null : parseFloat(esRaw.replace(',', '.'));
                const randErrorPercent = cvRaw === '' ? null : parseFloat(cvRaw.replace(',', '.'));
                if ((sysErrorPercent !== null && isNaN(sysErrorPercent)) || (randErrorPercent !== null && (isNaN(randErrorPercent) || randErrorPercent < 0))) {
                    return { error: 'I campi opzionali ISO 8655-2 (e_s % e CV %) devono essere numeri validi.' };
                }
                const ptObj = { volume, U_rel_percent };
                if (sysErrorPercent !== null) ptObj.sysErrorPercent = sysErrorPercent;
                if (randErrorPercent !== null) ptObj.randErrorPercent = randErrorPercent;
                calibrationPoints.push(ptObj);
            }
            calibrationPoints.sort((a, b) => a.volume - b.volume);
            return { metrology: { calibrationPoints, nominalVolumeMl, channelType } };
        }
        case 'balance': {
            const minWeight = readOptionalNumber(modalBody, '#atlas-m-bal-min');
            const capacity = readOptionalNumber(modalBody, '#atlas-m-bal-cap');
            const alpha = readOptionalNumber(modalBody, '#atlas-m-bal-alpha');
            const beta = readOptionalNumber(modalBody, '#atlas-m-bal-beta');
            const maxErrorMg = readOptionalNumber(modalBody, '#atlas-m-bal-err');
            const maxUncertaintyMg = readOptionalNumber(modalBody, '#atlas-m-bal-umg');
            if ([minWeight, capacity, alpha, beta, maxErrorMg, maxUncertaintyMg].some(v => Number.isNaN(v))) {
                return { error: 'I parametri numerici della bilancia devono contenere numeri validi (o restare vuoti).' };
            }
            return { metrology: { minWeight, capacity, alpha, beta, maxErrorMg, maxUncertaintyMg, unit: 'g' } };
        }
        case 'glassware': {
            const volume = readOptionalNumber(modalBody, '#atlas-m-glass-vol');
            const tolerance = readOptionalNumber(modalBody, '#atlas-m-glass-tol');
            if (Number.isNaN(volume) || Number.isNaN(tolerance)) {
                return { error: 'Volume e Tolleranza della vetreria devono essere numeri validi.' };
            }
            return {
                metrology: {
                    volume,
                    tolerance,
                    classLabel: (modalBody.querySelector('#atlas-m-glass-class')?.value || '').trim()
                }
            };
        }
        case 'instrument':
        default: {
            const maxError = readOptionalNumber(modalBody, '#atlas-m-inst-err');
            const maxUncertainty = readOptionalNumber(modalBody, '#atlas-m-inst-umax');
            if (Number.isNaN(maxError) || Number.isNaN(maxUncertainty)) {
                return { error: 'Errore max |E| e Incertezza max U dello strumento devono essere numeri validi (o lasciati vuoti).' };
            }
            return {
                metrology: {
                    range: (modalBody.querySelector('#atlas-m-inst-range')?.value || '').trim(),
                    uncertaintyText: (modalBody.querySelector('#atlas-m-inst-unc')?.value || '').trim(),
                    resolution: (modalBody.querySelector('#atlas-m-inst-res')?.value || '').trim(),
                    maxError,
                    maxUncertainty,
                    unit: (modalBody.querySelector('#atlas-m-inst-unit')?.value || '').trim(),
                    usageMode: modalBody.querySelector('#atlas-m-inst-mode')?.value || 'without_correction'
                }
            };
        }
    }
}

async function openAtlasCertificateModal(assetId, certId = null) {
    const atlas = ensureCalibrationAtlas();
    const asset = atlas.assets.find(a => a.id === assetId);
    if (!asset) return;

    const existingCert = certId ? (asset.certificates || []).find(c => c.id === certId) : null;
    let parsedCertData = null;

    const confirmed = await formModal.show({
        title: existingCert ? `Modifica Certificato (${asset.code})` : `Aggiungi Certificato / Rinnovo (${asset.code})`,
        bodyHTML: buildAtlasCertificateFormHTML(asset, existingCert),
        wide: true,
        onOpen: (modalBody) => attachAtlasCertFormListeners(modalBody, asset),
        onConfirmValidate: (modalBody) => {
            const certificateNumber = modalBody.querySelector('#atlas-cert-number').value.trim();
            const issuer = modalBody.querySelector('#atlas-cert-issuer').value.trim();
            const issueDate = modalBody.querySelector('#atlas-cert-issue').value.trim();
            const expiryDate = modalBody.querySelector('#atlas-cert-expiry').value.trim();
            const statusOverride = modalBody.querySelector('#atlas-cert-override').value || null;
            const sourceFileName = modalBody.querySelector('#atlas-cert-file').value.trim();
            const sourceFileHash = (modalBody.querySelector('#atlas-cert-file-hash')?.value || '').trim();
            const notes = modalBody.querySelector('#atlas-cert-notes').value.trim();

            if (!certificateNumber) {
                showToast('Inserisci il Numero del Certificato o del Rapporto di taratura.', 'warning');
                return false;
            }
            if (!issueDate) {
                showToast('Inserisci la Data di Emissione del certificato.', 'warning');
                return false;
            }
            if (expiryDate && expiryDate < issueDate) {
                showToast('La Data di Scadenza non può essere precedente alla Data di Emissione.', 'warning');
                return false;
            }

            const metroResult = readMetrologyFromForm(asset.category, modalBody);
            if (metroResult.error) {
                showToast(metroResult.error, 'warning');
                return false;
            }

            parsedCertData = {
                certificateNumber,
                issuer,
                issueDate,
                expiryDate,
                statusOverride,
                sourceFileName,
                sourceFileHash,
                notes,
                metrology: metroResult.metrology
            };
            return true;
        },
        buttons: [
            { text: 'Annulla', isConfirm: false, class: secondaryBtnClass },
            { text: existingCert ? 'Salva Certificato' : 'Registra Certificato', isConfirm: true, class: primaryBtnClass }
        ]
    });

    if (!confirmed || !parsedCertData) return;

    const nowIso = new Date().toISOString();
    if (!Array.isArray(asset.certificates)) asset.certificates = [];

    if (existingCert) {
        Object.assign(existingCert, parsedCertData, { updatedAt: nowIso });
    } else {
        asset.certificates.push({
            id: generateAtlasId('cert'),
            ...parsedCertData,
            acceptabilityCheck: {
                status: 'da_verificare',
                criterionNote: '',
                checkedAt: null
            },
            createdAt: nowIso,
            updatedAt: nowIso
        });
    }

    asset.updatedAt = nowIso;
    appState.ui.atlasExpandedAssetId = asset.id;
    updateLibraryRevision();
    render();
    const postSync = evaluateAtlasLibrarySyncStatus(asset, getActiveAtlasCertificate(asset));
    const syncHint = (postSync.code === 'out_of_sync' || postSync.code === 'not_in_library')
        ? ` Usa "Sincronizza" per aggiornare anche ${postSync.libraryLabel}.`
        : '';
    showToast(
        (existingCert
            ? `Certificato "${parsedCertData.certificateNumber}" aggiornato.`
            : `Certificato "${parsedCertData.certificateNumber}" aggiunto allo storico di ${asset.code}.`) + syncHint,
        'success'
    );
}

async function actionDeleteAtlasCertificate(assetId, certId) {
    const atlas = ensureCalibrationAtlas();
    const asset = atlas.assets.find(a => a.id === assetId);
    if (!asset) return;
    const cert = (asset.certificates || []).find(c => c.id === certId);
    if (!cert) return;

    const confirmed = await choiceModal.show({
        title: 'Conferma Eliminazione Certificato',
        bodyContent: `Vuoi eliminare il certificato <strong>${escapeHtml(cert.certificateNumber || '(Senza numero)')}</strong> dallo storico di <strong>${escapeHtml(asset.code)}</strong>?`,
        buttons: [
            { text: 'Annulla', value: false, class: secondaryBtnClass },
            { text: 'Elimina', value: true, class: primaryBtnClass.replace('bg-blue-600', 'bg-red-600').replace('hover:bg-blue-700', 'hover:bg-red-700') }
        ]
    });

    if (!confirmed) return;

    asset.certificates = (asset.certificates || []).filter(c => c.id !== certId);
    asset.updatedAt = new Date().toISOString();
    updateLibraryRevision();
    render();
    showToast('Certificato rimosso dallo storico.', 'info');
}

// =================================================================================
// IMPORTAZIONE RAPIDA DA LIBRERIE ESISTENTI + ESPORTAZIONE REGISTRO EXCEL
// =================================================================================

async function actionPopulateAtlasFromLibraries() {
    const balCount = Object.keys(appState.libraries.balances || {}).length;
    const pipCount = Object.keys(appState.libraries.pipettes || {}).length;
    const glassCount = Object.keys(appState.libraries.glassware || {}).length;

    const selected = await multiChoiceModal.show({
        title: 'Importa Schede dalle Librerie Esistenti',
        bodyContent: 'Scegli quali librerie già presenti nel programma vuoi importare nell\'Atlante Tarature. Le schede già presenti non verranno duplicate.',
        choices: [
            { id: 'balances', label: `Bilance (${balCount} elementi)` },
            { id: 'pipettes', label: `Pipette (${pipCount} elementi)` },
            { id: 'glassware', label: `Vetreria Volumetrica (${glassCount} elementi)` }
        ],
        buttons: [
            { text: 'Annulla', isConfirm: false, class: secondaryBtnClass },
            { text: 'Importa Selezionate', isConfirm: true, class: primaryBtnClass }
        ]
    });

    if (!selected || selected.length === 0) return;

    const atlas = ensureCalibrationAtlas();
    const nowIso = new Date().toISOString();
    const todayIso = nowIso.slice(0, 10);
    let added = 0;

    const existsInAtlas = (category, code) =>
        atlas.assets.some(a => a.category === category && (a.linkedLibraryKey === code || a.code.toLowerCase() === code.toLowerCase()));

    if (selected.includes('balances')) {
        Object.entries(appState.libraries.balances || {}).forEach(([id, item]) => {
            if (existsInAtlas('balance', id)) return;
            atlas.assets.push({
                id: generateAtlasId('asset'),
                category: 'balance',
                code: id,
                name: id.replace(/_/g, ' '),
                manufacturer: '',
                model: '',
                serialOrLot: '',
                instrumentType: '',
                linkedLibraryKey: id,
                notes: 'Importato dalla Libreria Bilance (completare con numero certificato e data di scadenza).',
                certificates: [{
                    id: generateAtlasId('cert'),
                    certificateNumber: 'DA-COMPLETARE',
                    issuer: 'Libreria interna esistente',
                    issueDate: todayIso,
                    expiryDate: '',
                    statusOverride: null,
                    sourceFileName: '',
                    metrology: {
                        minWeight: item.minWeight ?? null,
                        capacity: item.capacity ?? null,
                        alpha: item.alpha ?? null,
                        beta: item.beta ?? null,
                        unit: 'g'
                    },
                    acceptabilityCheck: { status: 'da_verificare', criterionNote: '', checkedAt: null },
                    notes: 'Valori iniziali copiati dalla libreria di calcolo.',
                    createdAt: nowIso,
                    updatedAt: nowIso
                }],
                createdAt: nowIso,
                updatedAt: nowIso
            });
            added += 1;
        });
    }

    if (selected.includes('pipettes')) {
        Object.entries(appState.libraries.pipettes || {}).forEach(([id, item]) => {
            if (existsInAtlas('pipette', id)) return;
            atlas.assets.push({
                id: generateAtlasId('asset'),
                category: 'pipette',
                code: id,
                name: `Pipetta ${id}`,
                manufacturer: '',
                model: '',
                serialOrLot: '',
                instrumentType: '',
                linkedLibraryKey: id,
                notes: 'Importata dalla Libreria Pipette (completare con numero certificato e data di scadenza).',
                certificates: [{
                    id: generateAtlasId('cert'),
                    certificateNumber: 'DA-COMPLETARE',
                    issuer: 'Libreria interna esistente',
                    issueDate: todayIso,
                    expiryDate: '',
                    statusOverride: null,
                    sourceFileName: '',
                    metrology: {
                        calibrationPoints: deepCopy(item.calibrationPoints || [])
                    },
                    acceptabilityCheck: { status: 'da_verificare', criterionNote: '', checkedAt: null },
                    notes: 'Punti di taratura copiati dalla libreria di calcolo.',
                    createdAt: nowIso,
                    updatedAt: nowIso
                }],
                createdAt: nowIso,
                updatedAt: nowIso
            });
            added += 1;
        });
    }

    if (selected.includes('glassware')) {
        Object.entries(appState.libraries.glassware || {}).forEach(([name, item]) => {
            if (existsInAtlas('glassware', name)) return;
            atlas.assets.push({
                id: generateAtlasId('asset'),
                category: 'glassware',
                code: name,
                name,
                manufacturer: '',
                model: '',
                serialOrLot: '',
                instrumentType: '',
                linkedLibraryKey: name,
                notes: 'Importata dalla Libreria Vetreria.',
                certificates: [{
                    id: generateAtlasId('cert'),
                    certificateNumber: 'DA-COMPLETARE',
                    issuer: 'Libreria interna esistente',
                    issueDate: todayIso,
                    expiryDate: '',
                    statusOverride: null,
                    sourceFileName: '',
                    metrology: {
                        volume: item.volume ?? null,
                        tolerance: item.uncertainty ?? null,
                        classLabel: ''
                    },
                    acceptabilityCheck: { status: 'da_verificare', criterionNote: '', checkedAt: null },
                    notes: 'Tolleranza copiata dalla libreria di calcolo.',
                    createdAt: nowIso,
                    updatedAt: nowIso
                }],
                createdAt: nowIso,
                updatedAt: nowIso
            });
            added += 1;
        });
    }

    if (added > 0) {
        updateLibraryRevision();
        render();
        showToast(`Importate ${added} nuove schede nell'Atlante Tarature.`, 'success');
    } else {
        showToast('Tutte le schede selezionate erano già presenti nell\'Atlante.', 'info');
    }
}

function actionExportAtlasExcel() {
    if (typeof window.XLSX === 'undefined') {
        showToast('Libreria Excel (XLSX) non disponibile.', 'error');
        return;
    }
    const atlas = ensureCalibrationAtlas();
    if (atlas.assets.length === 0) {
        showToast('L\'Atlante è vuoto: aggiungi almeno una scheda prima di esportare.', 'warning');
        return;
    }

    const warningDays = atlas.expiryWarningDays;
    const summaryRows = atlas.assets.map(asset => {
        const catCfg = ATLAS_CATEGORIES[asset.category] || ATLAS_CATEGORIES.instrument;
        const { activeCert, status } = evaluateAtlasAssetStatus(asset, warningDays);
        const syncInfo = evaluateAtlasLibrarySyncStatus(asset, activeCert);
        const acc = activeCert?.acceptabilityCheck;
        const accStatusTxt = typeof formatAcceptabilityStatusLabel === 'function'
            ? formatAcceptabilityStatusLabel(acc?.status)
            : (acc?.status || 'Da verificare');
        return {
            'Categoria': asset.category === 'instrument' && asset.instrumentType
                ? `${catCfg.shortLabel} (${asset.instrumentType})`
                : catCfg.shortLabel,
            'Codice': asset.code || '',
            'Nome / Descrizione': asset.name || '',
            'Produttore': asset.manufacturer || '',
            'Modello': asset.model || '',
            'Matricola / Lotto': asset.serialOrLot || '',
            'Stato Scadenza': status.label,
            'Esito Conferma Metrologica': accStatusTxt,
            'Profilo Criterio': acc?.profileName || (typeof getAtlasCriteriaProfileById === 'function' ? (getAtlasCriteriaProfileById(asset.criteriaProfileId)?.name || '') : ''),
            'Verificato da': acc?.verifiedBy || '',
            'Data Verifica': formatItalianDate(acc?.checkedAt),
            'Stato Libreria Calcolo': syncInfo.label,
            'N. Certificato Attivo': activeCert?.certificateNumber || '',
            'Ente / Produttore Cert.': activeCert?.issuer || '',
            'Data Emissione': formatItalianDate(activeCert?.issueDate),
            'Data Scadenza': formatItalianDate(activeCert?.expiryDate),
            'Dati Metrologici Attivi': activeCert ? summarizeCertificateMetrology(asset.category, activeCert.metrology) : '',
            'N. Certificati in Storico': (asset.certificates || []).length,
            'Note Scheda': asset.notes || ''
        };
    });

    const historyRows = [];
    atlas.assets.forEach(asset => {
        const catCfg = ATLAS_CATEGORIES[asset.category] || ATLAS_CATEGORIES.instrument;
        const sorted = sortAtlasCertificatesDesc(asset.certificates || []);
        sorted.forEach((cert, idx) => {
            const certStatus = evaluateCertificateExpiryStatus(cert, warningDays);
            const acc = cert.acceptabilityCheck;
            const accStatusTxt = typeof formatAcceptabilityStatusLabel === 'function'
                ? formatAcceptabilityStatusLabel(acc?.status)
                : (acc?.status || 'Da verificare');
            historyRows.push({
                'Categoria': catCfg.shortLabel,
                'Codice': asset.code || '',
                'Nome / Descrizione': asset.name || '',
                'Ruolo': idx === 0 ? 'Attivo' : 'Storico',
                'N. Certificato': cert.certificateNumber || '',
                'Ente / Produttore': cert.issuer || '',
                'Data Emissione': formatItalianDate(cert.issueDate),
                'Data Scadenza': formatItalianDate(cert.expiryDate),
                'Stato': certStatus.label,
                'Esito Conferma Metrologica': accStatusTxt,
                'Profilo Criterio': acc?.profileName || '',
                'Verificato da': acc?.verifiedBy || '',
                'Data Verifica': formatItalianDate(acc?.checkedAt),
                'Decisione / Azioni': acc?.decisionNote || '',
                'Dati Metrologici': summarizeCertificateMetrology(asset.category, cert.metrology),
                'File PDF Riferimento': cert.sourceFileName || '',
                'Note Certificato': cert.notes || ''
            });
        });
    });

    const profiles = typeof ensureAtlasCriteriaProfiles === 'function' ? ensureAtlasCriteriaProfiles() : [];
    const criteriaRows = profiles.map(prof => ({
        'Categoria': ATLAS_CATEGORIES[prof.category]?.shortLabel || prof.category,
        'Nome Profilo': prof.name || '',
        'Limiti / Criteri': typeof summarizeCriteriaProfileLimits === 'function' ? summarizeCriteriaProfileLimits(prof) : '',
        'Fonte / Giustificazione Documentale': prof.sourceRef || ''
    }));

    const crmComponentRows = [];
    atlas.assets.filter(a => a.category === 'crm').forEach(asset => {
        const sorted = sortAtlasCertificatesDesc(asset.certificates || []);
        sorted.forEach((cert, idx) => {
            const comps = typeof getNormalizedCrmComponents === 'function' ? getNormalizedCrmComponents(cert.metrology) : [];
            comps.forEach((comp, cIdx) => {
                const uRelPct = (Number.isFinite(comp.nominalValue) && comp.nominalValue > 0 && Number.isFinite(comp.uncertainty))
                    ? Number(((comp.uncertainty / comp.nominalValue) * 100).toFixed(4))
                    : '';
                crmComponentRows.push({
                    'Codice Materiale': asset.code || '',
                    'Descrizione Materiale': asset.name || '',
                    'Lotto Materiale': asset.serialOrLot || '',
                    'Ruolo Certificato': idx === 0 ? 'Attivo' : 'Storico',
                    'N. Certificato': cert.certificateNumber || '',
                    'Ente / Produttore': cert.issuer || '',
                    'Data Scadenza': formatItalianDate(cert.expiryDate),
                    'N.': cIdx + 1,
                    'Componente / Analita': comp.name || '',
                    'CAS': comp.cas || '',
                    'Valore Certificato': comp.nominalValue ?? '',
                    'Incertezza (±)': comp.uncertainty ?? '',
                    'Unità': comp.unit || cert.metrology?.unit || '',
                    'Fattore k': comp.k ?? cert.metrology?.k ?? 2,
                    'U rel %': uRelPct,
                    'Lotto Analita': comp.lot || '',
                    'Purezza': comp.purity || '',
                    'Matrice / Solvente': cert.metrology?.matrix || ''
                });
            });
        });
    });

    const wb = window.XLSX.utils.book_new();
    const wsSummary = window.XLSX.utils.json_to_sheet(summaryRows);
    window.XLSX.utils.book_append_sheet(wb, wsSummary, 'Riepilogo_Attivi');
    const wsHistory = window.XLSX.utils.json_to_sheet(
        historyRows.length > 0 ? historyRows : [{ 'Nota': 'Nessun certificato registrato' }]
    );
    window.XLSX.utils.book_append_sheet(wb, wsHistory, 'Storico_Certificati');
    const wsCrmComponents = window.XLSX.utils.json_to_sheet(
        crmComponentRows.length > 0 ? crmComponentRows : [{ 'Nota': 'Nessun componente CRM registrato' }]
    );
    window.XLSX.utils.book_append_sheet(wb, wsCrmComponents, 'Componenti_CRM');
    const wsCriteria = window.XLSX.utils.json_to_sheet(
        criteriaRows.length > 0 ? criteriaRows : [{ 'Nota': 'Nessun profilo criterio definito' }]
    );
    window.XLSX.utils.book_append_sheet(wb, wsCriteria, 'Profili_Criteri');

    const now = new Date();
    const dateStamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
    window.XLSX.writeFile(wb, `Atlante_Tarature_${dateStamp}.xlsx`);
    showToast('Registro Excel dell\'Atlante Tarature esportato con successo.', 'success');
}

// =================================================================================
// IMPORTAZIONE GUIDATA DA CERTIFICATO PDF OFFLINE (Tappa 2: Anteprima Modificabile)
// =================================================================================

function buildAtlasPdfReviewHTML(parsed, assets, matchInfo, duplicateInfo = null, hasSourceFile = false) {
    const hasAssets = Array.isArray(assets) && assets.length > 0;
    const defaultMode = (parsed._preferredMode === 'existing' || parsed._preferredMode === 'new')
        ? parsed._preferredMode
        : (matchInfo ? 'existing' : 'new');
    const selectedExistingId = parsed._preferredTargetAssetId || matchInfo?.asset?.id || '';
    const initialCategory = (defaultMode === 'existing' && matchInfo?.asset?.category)
        ? matchInfo.asset.category
        : (parsed.category || 'instrument');
    const initialMetrology = (initialCategory === parsed.category)
        ? parsed.metrology
        : extractMetrologyForCategory(initialCategory, parsed.plainText || '', parsed.lines || []);

    const catCfg = ATLAS_CATEGORIES[initialCategory] || ATLAS_CATEGORIES.instrument;
    const categoryOptions = Object.entries(ATLAS_CATEGORIES).map(([key, cfg]) =>
        `<option value="${key}" ${key === initialCategory ? 'selected' : ''}>${escapeHtml(cfg.label)}</option>`
    ).join('');

    const existingOptions = hasAssets
        ? assets.map(a => {
            const cLabel = ATLAS_CATEGORIES[a.category]?.shortLabel || a.category;
            const selected = selectedExistingId && a.id === selectedExistingId ? 'selected' : '';
            return `<option value="${escapeHtml(a.id)}" ${selected}>[${escapeHtml(cLabel)}] ${escapeHtml(a.code)} — ${escapeHtml(a.name)}</option>`;
        }).join('')
        : '<option value="">Nessuna scheda ancora presente nell\'Atlante</option>';

    const confHint = parsed.isLikelyScanned
        ? ''
        : `Categoria rilevata: ${ATLAS_CATEGORIES[parsed.detectedCategory]?.shortLabel || parsed.detectedCategory} (affidabilità ${parsed.detectionConfidence}). Controlla e correggi prima di salvare.`;

    const duplicateBannerHTML = duplicateInfo
        ? `
            <div id="atlas-pdf-duplicate-banner" class="atlas-dup-banner">
                <strong>Attenzione — Certificato già presente nell'Atlante (possibile doppione):</strong>
                <div>${escapeHtml(duplicateInfo.reason)}</div>
                <div class="text-xs mt-1">Se non vuoi creare un doppione, clicca su <strong>Annulla</strong>. Puoi comunque forzare il salvataggio solo se sei sicuro che si tratti di un documento distinto.</div>
            </div>
        `
        : '';

    return `
        <div class="space-y-4">
            ${duplicateBannerHTML}
            <div id="atlas-pdf-review-banner">
                ${buildPdfSummaryBannerHTML(parsed, confHint)}
            </div>
            ${buildPdfVisualPreviewHTML(Boolean(parsed.isLikelyScanned), hasSourceFile)}

            <!-- Scelta destinazione: rinnovo scheda esistente oppure nuova scheda -->
            <div class="atlas-pdf-mode-box space-y-3">
                <div class="text-xs font-semibold text-gray-700 uppercase">Dove vuoi salvare questo certificato?</div>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <label class="flex items-start space-x-2 text-sm text-gray-800 cursor-pointer ${hasAssets ? '' : 'opacity-50'}">
                        <input type="radio" name="atlas-pdf-mode" value="existing" ${defaultMode === 'existing' ? 'checked' : ''} ${hasAssets ? '' : 'disabled'} class="mt-1">
                        <span><strong>Aggiungi a una scheda esistente</strong><br><span class="text-xs text-gray-600">Ideale per rinnovi di taratura o nuovi lotti di uno strumento/CRM già registrato.</span></span>
                    </label>
                    <label class="flex items-start space-x-2 text-sm text-gray-800 cursor-pointer">
                        <input type="radio" name="atlas-pdf-mode" value="new" ${defaultMode === 'new' ? 'checked' : ''} class="mt-1">
                        <span><strong>Crea una nuova scheda nell'Atlante</strong><br><span class="text-xs text-gray-600">Crea subito la scheda dello strumento/materiale con questo primo certificato.</span></span>
                    </label>
                </div>

                <div id="atlas-pdf-existing-section" class="${defaultMode === 'existing' ? '' : 'hidden'}">
                    <label for="atlas-pdf-target-asset" class="block text-xs font-medium text-gray-700">Scheda di destinazione</label>
                    <select id="atlas-pdf-target-asset" class="mt-1 w-full p-2 border border-gray-300 rounded-md text-sm bg-white">
                        ${existingOptions}
                    </select>
                    ${matchInfo ? `<div class="atlas-pdf-match-note"><strong>Abbinamento automatico:</strong> ${escapeHtml(matchInfo.reason)}. Puoi cambiare scheda dal menu qui sopra.</div>` : ''}
                </div>

                <div id="atlas-pdf-new-section" class="${defaultMode === 'new' ? '' : 'hidden'} space-y-3 pt-3 border-t border-gray-200">
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label for="atlas-pdf-category" class="block text-xs font-medium text-gray-700">Categoria *</label>
                            <select id="atlas-pdf-category" class="mt-1 w-full p-2 border border-gray-300 rounded-md text-sm bg-white">
                                ${categoryOptions}
                            </select>
                        </div>
                        <div id="atlas-pdf-inst-type-wrap" class="${initialCategory === 'instrument' ? '' : 'hidden'}">
                            <label for="atlas-pdf-inst-type" class="block text-xs font-medium text-gray-700">Tipo di Strumento</label>
                            <input type="text" id="atlas-pdf-inst-type" class="mt-1 w-full p-2 border border-gray-300 rounded-md text-sm bg-white" value="${escapeHtml(parsed.instrumentType || '')}" placeholder="Es: Termometro, Igrometro, pHmetro">
                        </div>
                    </div>
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label id="atlas-pdf-label-code" for="atlas-pdf-code" class="block text-xs font-medium text-gray-700">${escapeHtml(catCfg.codeLabel)} *</label>
                            <input type="text" id="atlas-pdf-code" class="mt-1 w-full p-2 border border-gray-300 rounded-md text-sm bg-white" value="${escapeHtml(parsed.code || '')}" placeholder="${escapeHtml(catCfg.codePlaceholder)}">
                        </div>
                        <div>
                            <label for="atlas-pdf-name" class="block text-xs font-medium text-gray-700">Descrizione / Nome *</label>
                            <input type="text" id="atlas-pdf-name" class="mt-1 w-full p-2 border border-gray-300 rounded-md text-sm bg-white" value="${escapeHtml(parsed.name || '')}" placeholder="${escapeHtml(catCfg.namePlaceholder)}">
                        </div>
                    </div>
                    <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                            <label for="atlas-pdf-manufacturer" class="block text-xs font-medium text-gray-700">Produttore / Marca</label>
                            <input type="text" id="atlas-pdf-manufacturer" class="mt-1 w-full p-2 border border-gray-300 rounded-md text-sm bg-white" value="${escapeHtml(parsed.manufacturer || '')}" placeholder="Es: Mettler, Eppendorf, CPAchem">
                        </div>
                        <div>
                            <label for="atlas-pdf-model" class="block text-xs font-medium text-gray-700">Modello / Linea</label>
                            <input type="text" id="atlas-pdf-model" class="mt-1 w-full p-2 border border-gray-300 rounded-md text-sm bg-white" value="${escapeHtml(parsed.model || '')}" placeholder="Es: Research Plus / XPR205">
                        </div>
                        <div>
                            <label id="atlas-pdf-label-serial" for="atlas-pdf-serial" class="block text-xs font-medium text-gray-700">${escapeHtml(catCfg.serialLabel)}</label>
                            <input type="text" id="atlas-pdf-serial" class="mt-1 w-full p-2 border border-gray-300 rounded-md text-sm bg-white" value="${escapeHtml(parsed.serialOrLot || '')}" placeholder="Es: SN-12345 o Lotto L2026A">
                        </div>
                    </div>
                </div>
            </div>

            <!-- Dati del Certificato (100% modificabili prima del salvataggio) -->
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                    <label for="atlas-cert-number" class="block text-sm font-medium text-gray-700">Numero Certificato / Rapporto *</label>
                    <input type="text" id="atlas-cert-number" class="mt-1 w-full p-2 border border-gray-300 rounded-md text-sm" value="${escapeHtml(parsed.certificateNumber || '')}" placeholder="Es: LAT 045 / 2026-0142">
                </div>
                <div>
                    <label for="atlas-cert-issuer" class="block text-sm font-medium text-gray-700">Ente Emittente / Produttore</label>
                    <input type="text" id="atlas-cert-issuer" class="mt-1 w-full p-2 border border-gray-300 rounded-md text-sm" value="${escapeHtml(parsed.issuer || '')}" placeholder="Es: Centro LAT ACCREDIA / Produttore CRM">
                </div>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                    <label for="atlas-cert-issue" class="block text-sm font-medium text-gray-700">Data Emissione *</label>
                    <input type="date" id="atlas-cert-issue" class="mt-1 w-full p-2 border border-gray-300 rounded-md text-sm" value="${escapeHtml(parsed.issueDate || '')}">
                </div>
                <div>
                    <label for="atlas-cert-expiry" class="block text-sm font-medium text-gray-700">Data Scadenza</label>
                    <input type="date" id="atlas-cert-expiry" class="mt-1 w-full p-2 border border-gray-300 rounded-md text-sm" value="${escapeHtml(parsed.expiryDate || '')}">
                </div>
                <div>
                    <label for="atlas-cert-override" class="block text-sm font-medium text-gray-700">Stato Speciale (opz.)</label>
                    <select id="atlas-cert-override" class="mt-1 w-full p-2 border border-gray-300 rounded-md text-sm">
                        <option value="" selected>Automatico (da data scadenza)</option>
                        <option value="fuori_servizio">Fuori servizio</option>
                        <option value="archiviato">Archiviato (storico)</option>
                    </select>
                </div>
            </div>

            <div id="atlas-pdf-metrology-wrapper">
                ${buildMetrologyFieldsHTML(initialCategory, initialMetrology)}
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                    <label for="atlas-cert-file" class="block text-sm font-medium text-gray-700">Nome File PDF di Riferimento</label>
                    <input type="text" id="atlas-cert-file" class="mt-1 w-full p-2 border border-gray-300 rounded-md text-sm" value="${escapeHtml(parsed.sourceFileName || '')}">
                </div>
                <div>
                    <label for="atlas-cert-notes" class="block text-sm font-medium text-gray-700">Note Certificato</label>
                    <input type="text" id="atlas-cert-notes" class="mt-1 w-full p-2 border border-gray-300 rounded-md text-sm" value="${escapeHtml(parsed.notes || '')}" placeholder="Es: Estratto da PDF e verificato dall'operatore">
                </div>
            </div>

            <details class="border border-gray-200 rounded-md p-2 bg-white">
                <summary class="cursor-pointer text-xs font-semibold text-gray-700">Visualizza testo estratto dal PDF (per controllo rapido)</summary>
                <pre class="atlas-pdf-raw-box">${escapeHtml(parsed.rawText || '(Nessun testo estratto)')}</pre>
            </details>
        </div>
    `;
}

async function openAtlasPdfReviewModal(parsed, matchInfo, duplicateInfo = null, sourceFile = null) {
    const atlas = ensureCalibrationAtlas();
    let activeCategory = (matchInfo?.asset?.category) ? matchInfo.asset.category : (parsed.category || 'instrument');
    let validatedPayload = null;
    let previewHandle = null;

    const confirmed = await formModal.show({
        title: `Anteprima Certificato PDF — ${parsed.sourceFileName || 'Documento'}`,
        bodyHTML: buildAtlasPdfReviewHTML(parsed, atlas.assets, matchInfo, duplicateInfo, Boolean(sourceFile)),
        wide: true,
        onOpen: (modalBody) => {
            bindAtlasPipettePointsListeners(modalBody);
            if (sourceFile) {
                previewHandle = bindPdfVisualPreview(modalBody, sourceFile, Boolean(parsed.isLikelyScanned));
            }

            const modeRadios = modalBody.querySelectorAll('input[name="atlas-pdf-mode"]');
            const existingSec = modalBody.querySelector('#atlas-pdf-existing-section');
            const newSec = modalBody.querySelector('#atlas-pdf-new-section');
            const targetSelect = modalBody.querySelector('#atlas-pdf-target-asset');
            const catSelect = modalBody.querySelector('#atlas-pdf-category');
            const instWrap = modalBody.querySelector('#atlas-pdf-inst-type-wrap');
            const codeLabel = modalBody.querySelector('#atlas-pdf-label-code');
            const codeInput = modalBody.querySelector('#atlas-pdf-code');
            const nameInput = modalBody.querySelector('#atlas-pdf-name');
            const serialLabel = modalBody.querySelector('#atlas-pdf-label-serial');
            const metroWrapper = modalBody.querySelector('#atlas-pdf-metrology-wrapper');

            const refreshMetrologyForCategory = (newCat) => {
                if (!newCat || newCat === activeCategory) return;
                activeCategory = newCat;
                if (metroWrapper && typeof extractMetrologyForCategory === 'function') {
                    const freshMetro = extractMetrologyForCategory(newCat, parsed.plainText || '', parsed.lines || []);
                    metroWrapper.innerHTML = buildMetrologyFieldsHTML(newCat, freshMetro);
                    bindAtlasPipettePointsListeners(metroWrapper);
                }
            };

            const syncModeUI = () => {
                const mode = modalBody.querySelector('input[name="atlas-pdf-mode"]:checked')?.value || 'new';
                if (existingSec) existingSec.classList.toggle('hidden', mode !== 'existing');
                if (newSec) newSec.classList.toggle('hidden', mode !== 'new');
                if (mode === 'existing' && targetSelect) {
                    const targetAsset = atlas.assets.find(a => a.id === targetSelect.value);
                    if (targetAsset) refreshMetrologyForCategory(targetAsset.category);
                } else if (mode === 'new' && catSelect) {
                    refreshMetrologyForCategory(catSelect.value);
                }
            };

            modeRadios.forEach(r => r.addEventListener('change', syncModeUI));

            if (targetSelect) {
                targetSelect.addEventListener('change', () => {
                    const targetAsset = atlas.assets.find(a => a.id === targetSelect.value);
                    if (targetAsset) refreshMetrologyForCategory(targetAsset.category);
                });
            }

            if (catSelect) {
                catSelect.addEventListener('change', () => {
                    const cat = catSelect.value;
                    const cfg = ATLAS_CATEGORIES[cat] || ATLAS_CATEGORIES.instrument;
                    if (codeLabel) codeLabel.textContent = `${cfg.codeLabel} *`;
                    if (codeInput) codeInput.placeholder = cfg.codePlaceholder;
                    if (nameInput) nameInput.placeholder = cfg.namePlaceholder;
                    if (serialLabel) serialLabel.textContent = cfg.serialLabel;
                    if (instWrap) instWrap.classList.toggle('hidden', cat !== 'instrument');
                    refreshMetrologyForCategory(cat);
                });
            }
        },
        onConfirmValidate: (modalBody) => {
            const mode = modalBody.querySelector('input[name="atlas-pdf-mode"]:checked')?.value || 'new';
            const certificateNumber = modalBody.querySelector('#atlas-cert-number').value.trim();
            const issuer = modalBody.querySelector('#atlas-cert-issuer').value.trim();
            const issueDate = modalBody.querySelector('#atlas-cert-issue').value.trim();
            const expiryDate = modalBody.querySelector('#atlas-cert-expiry').value.trim();
            const statusOverride = modalBody.querySelector('#atlas-cert-override').value || null;
            const sourceFileName = modalBody.querySelector('#atlas-cert-file').value.trim();
            const notes = modalBody.querySelector('#atlas-cert-notes').value.trim();

            if (!certificateNumber) {
                showToast('Inserisci il Numero del Certificato prima di salvare.', 'warning');
                return false;
            }
            if (!issueDate) {
                showToast('Inserisci la Data di Emissione del certificato prima di salvare.', 'warning');
                return false;
            }
            if (expiryDate && expiryDate < issueDate) {
                showToast('La Data di Scadenza non può essere precedente alla Data di Emissione.', 'warning');
                return false;
            }

            let targetAsset = null;
            let newAssetFields = null;
            let categoryForMetrology = activeCategory;

            if (mode === 'existing') {
                const targetId = modalBody.querySelector('#atlas-pdf-target-asset')?.value;
                targetAsset = atlas.assets.find(a => a.id === targetId) || null;
                if (!targetAsset) {
                    showToast('Seleziona una scheda di destinazione valida.', 'warning');
                    return false;
                }
                categoryForMetrology = targetAsset.category;
            } else {
                const category = modalBody.querySelector('#atlas-pdf-category').value;
                const code = modalBody.querySelector('#atlas-pdf-code').value.trim();
                const name = modalBody.querySelector('#atlas-pdf-name').value.trim();
                const manufacturer = modalBody.querySelector('#atlas-pdf-manufacturer').value.trim();
                const model = modalBody.querySelector('#atlas-pdf-model').value.trim();
                const serialOrLot = modalBody.querySelector('#atlas-pdf-serial').value.trim();
                const instrumentType = modalBody.querySelector('#atlas-pdf-inst-type')?.value.trim() || '';

                if (!code || !name) {
                    showToast('Inserisci almeno Codice e Descrizione/Nome per la nuova scheda.', 'warning');
                    return false;
                }
                const duplicate = atlas.assets.some(a => a.category === category && a.code.toLowerCase() === code.toLowerCase());
                if (duplicate) {
                    showToast(`Esiste già una scheda con codice "${code}" in questa categoria: seleziona "Aggiungi a una scheda esistente".`, 'warning');
                    return false;
                }
                categoryForMetrology = category;
                newAssetFields = { category, code, name, manufacturer, model, serialOrLot, instrumentType };
            }

            const metroResult = readMetrologyFromForm(categoryForMetrology, modalBody);
            if (metroResult.error) {
                showToast(metroResult.error, 'warning');
                return false;
            }

            validatedPayload = {
                mode,
                targetAssetId: targetAsset ? targetAsset.id : null,
                newAssetFields,
                certificate: {
                    certificateNumber,
                    issuer,
                    issueDate,
                    expiryDate,
                    statusOverride,
                    sourceFileName,
                    sourceFileHash: parsed.sourceFileHash || '',
                    notes,
                    metrology: metroResult.metrology
                }
            };
            return true;
        },
        buttons: [
            { text: 'Annulla', isConfirm: false, class: secondaryBtnClass },
            {
                text: duplicateInfo ? 'Importa comunque (forza)' : 'Salva nell\'Atlante',
                isConfirm: true,
                class: duplicateInfo ? primaryBtnClass.replace('bg-blue-600', 'bg-red-600').replace('hover:bg-blue-700', 'hover:bg-red-700') : primaryBtnClass
            }
        ]
    });

    if (previewHandle && typeof previewHandle.destroy === 'function') {
        previewHandle.destroy();
        previewHandle = null;
    }
    if (!confirmed || !validatedPayload) return;

    const nowIso = new Date().toISOString();
    const certRecord = {
        id: generateAtlasId('cert'),
        ...validatedPayload.certificate,
        acceptabilityCheck: {
            status: 'da_verificare',
            criterionNote: '',
            checkedAt: null
        },
        createdAt: nowIso,
        updatedAt: nowIso
    };

    let savedAsset = null;
    if (validatedPayload.mode === 'existing') {
        savedAsset = atlas.assets.find(a => a.id === validatedPayload.targetAssetId);
        if (!savedAsset) return;
        if (!Array.isArray(savedAsset.certificates)) savedAsset.certificates = [];
        savedAsset.certificates.push(certRecord);
        savedAsset.updatedAt = nowIso;
    } else {
        const nf = validatedPayload.newAssetFields;
        savedAsset = {
            id: generateAtlasId('asset'),
            category: nf.category,
            code: nf.code,
            name: nf.name,
            manufacturer: nf.manufacturer,
            model: nf.model,
            serialOrLot: nf.serialOrLot,
            instrumentType: nf.category === 'instrument' ? nf.instrumentType : '',
            linkedLibraryKey: null,
            notes: `Creata da certificato PDF (${certRecord.sourceFileName || 'documento'}).`,
            certificates: [certRecord],
            createdAt: nowIso,
            updatedAt: nowIso
        };
        atlas.assets.push(savedAsset);
    }

    appState.ui.atlasExpandedAssetId = savedAsset.id;
    updateLibraryRevision();
    render();
    const postSync = evaluateAtlasLibrarySyncStatus(savedAsset, getActiveAtlasCertificate(savedAsset));
    const syncHint = (postSync.code === 'out_of_sync' || postSync.code === 'not_in_library')
        ? ` Usa "Sincronizza" per aggiornare anche ${postSync.libraryLabel}.`
        : '';
    showToast(
        (validatedPayload.mode === 'existing'
            ? `Certificato "${certRecord.certificateNumber}" aggiunto allo storico di "${savedAsset.code}".`
            : `Nuova scheda "${savedAsset.code}" creata con certificato "${certRecord.certificateNumber}".`) + syncHint,
        'success'
    );
}

async function actionImportAtlasFromPdfFile(file) {
    if (!file) return;
    if (typeof readAndParseCertificatePdf !== 'function') {
        showToast('Modulo lettore certificati PDF non caricato.', 'error');
        return;
    }
    const importBtn = document.getElementById('btn-atlas-import-pdf');
    const prevLabel = importBtn ? importBtn.textContent : '';
    if (importBtn) {
        importBtn.disabled = true;
        importBtn.textContent = 'Lettura PDF...';
    }
    try {
        const parsed = await readAndParseCertificatePdf(file);
        const atlas = ensureCalibrationAtlas();
        const matchInfo = typeof findMatchingAtlasAsset === 'function'
            ? findMatchingAtlasAsset(parsed, atlas.assets)
            : null;
        const duplicateInfo = typeof findDuplicateAtlasCertificate === 'function'
            ? findDuplicateAtlasCertificate(parsed, atlas.assets)
            : null;
        if (importBtn) {
            importBtn.disabled = false;
            importBtn.textContent = prevLabel;
        }
        await openAtlasPdfReviewModal(parsed, matchInfo, duplicateInfo, file);
    } catch (err) {
        console.error('Errore lettura certificato PDF:', err);
        showToast(`Impossibile leggere il PDF "${file.name}": ${err.message || 'file non valido o protetto da password.'}`, 'error');
    } finally {
        if (importBtn) {
            importBtn.disabled = false;
            importBtn.textContent = prevLabel;
        }
    }
}

// =================================================================================
// IMPORTAZIONE MASSIVA DI PIÙ CERTIFICATI PDF CON ANTI-DUPLICATI (Passo 2)
// =================================================================================

let activeBatchModalAddFilesCallback = null;

function evaluateAtlasBatchItem(item, assets, previousItems) {
    if (item.parseError) {
        item.status = 'error';
        item.statusReason = item.parseError;
        item.duplicateInfo = null;
        item.selected = false;
        return item;
    }

    const p = item.parsed;
    const dupAtlas = typeof findDuplicateAtlasCertificate === 'function'
        ? findDuplicateAtlasCertificate(p, assets)
        : null;
    const dupBatch = !dupAtlas && typeof findDuplicateInBatchQueue === 'function'
        ? findDuplicateInBatchQueue(p, previousItems)
        : null;

    item.duplicateInfo = dupAtlas || dupBatch || null;

    if (!item.userEditedMode) {
        const matchInfo = typeof findMatchingAtlasAsset === 'function'
            ? findMatchingAtlasAsset(p, assets)
            : null;
        item.matchInfo = matchInfo;
        item.mode = matchInfo ? 'existing' : 'new';
        item.targetAssetId = matchInfo ? matchInfo.asset.id : '';
    } else if (item.mode === 'existing') {
        const targetExists = assets.some(a => a.id === item.targetAssetId);
        if (!targetExists) {
            item.mode = 'new';
            item.targetAssetId = '';
        }
    }

    const missing = [];
    if (!p.certificateNumber) missing.push('N. Certificato');
    if (!p.issueDate) missing.push('Data emissione');
    if (item.mode === 'new') {
        if (!p.code) missing.push('Codice');
        if (!p.name) missing.push('Descrizione');
    } else if (!item.targetAssetId) {
        missing.push('Scheda destinazione');
    }

    if (item.duplicateInfo) {
        item.status = 'duplicate';
        item.statusReason = item.duplicateInfo.reason;
        if (!item.userToggledSelection) item.selected = false;
    } else if (missing.length > 0 || (p.isLikelyScanned && !item.userEdited)) {
        item.status = 'warning';
        item.statusReason = p.isLikelyScanned && !item.userEdited
            ? 'PDF solo-immagine senza testo (scansione o appiattito): clicca "Vedi / Modifica" per aprirne l\'anteprima visiva e compilare i campi.'
            : `Campi obbligatori mancanti: ${missing.join(', ')}.`;
        if (!item.userToggledSelection) item.selected = false;
    } else if (item.mode === 'existing') {
        const target = assets.find(a => a.id === item.targetAssetId);
        item.status = 'existing';
        item.statusReason = target
            ? `Aggiorna scheda esistente "${target.code}" (${target.name}).`
            : 'Aggiunge certificato a scheda esistente.';
        if (!item.userToggledSelection) item.selected = true;
    } else {
        item.status = 'new';
        item.statusReason = 'Crea nuova scheda + certificato.';
        if (!item.userToggledSelection) item.selected = true;
    }

    return item;
}

function reevaluateAtlasBatchQueue(items, assets) {
    for (let i = 0; i < items.length; i++) {
        const prevSlice = items.slice(0, i).map(it => (it.parsed ? { ...it.parsed, status: it.status } : { status: it.status }));
        evaluateAtlasBatchItem(items[i], assets, prevSlice);
    }
}

function summarizeBatchItemDetails(item) {
    if (item.parseError) return `<span class="text-red-700">${escapeHtml(item.parseError)}</span>`;
    const p = item.parsed;
    const parts = [];
    if (p.category === 'crm' && typeof getNormalizedCrmComponents === 'function') {
        const comps = getNormalizedCrmComponents(p.metrology);
        if (comps.length > 0) parts.push(`<strong>${comps.length} ${comps.length === 1 ? 'componente' : 'componenti'}</strong>`);
    } else if (p.category === 'pipette' && Array.isArray(p.metrology?.calibrationPoints) && p.metrology.calibrationPoints.length > 0) {
        parts.push(`${p.metrology.calibrationPoints.length} punti taratura`);
    }
    if (p.usedPuaDecoder) parts.push('<span class="text-amber-800">Font PUA decodificato</span>');
    if (p.expiryDate) parts.push(`Scad. ${formatItalianDate(p.expiryDate)}`);
    return parts.join(' &middot; ') || '-';
}

async function openAtlasBatchPdfImportModal(initialFiles = []) {
    if (typeof readAndParseCertificatePdf !== 'function') {
        showToast('Modulo lettore certificati PDF non caricato.', 'error');
        return;
    }
    const atlas = ensureCalibrationAtlas();
    const batchItems = [];
    let isReading = false;
    let editingItemId = null;

    const modalBodyHTML = `
        <div id="atlas-batch-list-view" class="space-y-4">
            <div id="atlas-batch-dropzone" class="atlas-batch-dropzone flex flex-wrap justify-between items-center gap-3">
                <div>
                    <div class="text-sm font-semibold text-indigo-900">Trascina qui più certificati PDF oppure selezionali dal computer</div>
                    <div class="text-xs text-indigo-800">Lettura 100% offline con controllo automatico anti-duplicati (impronta digitale SHA-256 + N. certificato / lotto) e tabelle CRM multi-componente.</div>
                </div>
                <div>
                    <button type="button" id="btn-atlas-batch-add-files" class="text-xs atlas-btn-batch py-2 px-3 rounded-md shadow">+ Aggiungi file PDF</button>
                </div>
            </div>

            <div id="atlas-batch-progress" class="hidden p-2 bg-blue-50 border border-blue-200 rounded text-xs font-medium text-blue-900"></div>

            <div id="atlas-batch-kpi-bar" class="grid grid-cols-2 md:grid-cols-4 gap-3 text-center">
                <div class="p-2 bg-gray-50 border border-gray-200 rounded">
                    <div class="text-xs text-gray-500">File caricati</div>
                    <div id="atlas-batch-kpi-total" class="text-lg font-bold text-gray-800">0</div>
                </div>
                <div class="p-2 bg-green-50 border border-green-200 rounded">
                    <div class="text-xs text-green-700">Pronti da importare</div>
                    <div id="atlas-batch-kpi-ready" class="text-lg font-bold text-green-800">0</div>
                </div>
                <div class="p-2 bg-gray-100 border border-gray-300 rounded">
                    <div class="text-xs text-gray-600">Già importati (Doppioni)</div>
                    <div id="atlas-batch-kpi-dup" class="text-lg font-bold text-gray-700">0</div>
                </div>
                <div class="p-2 bg-yellow-50 border border-yellow-200 rounded">
                    <div class="text-xs text-yellow-800">Da controllare / Errori</div>
                    <div id="atlas-batch-kpi-warn" class="text-lg font-bold text-yellow-800">0</div>
                </div>
            </div>

            <div class="flex flex-wrap justify-between items-center gap-2">
                <div class="text-xs text-gray-600">I file già presenti in Atlante vengono riconosciuti e <strong>deselezionati automaticamente</strong> per evitare doppioni.</div>
                <div class="flex items-center gap-2">
                    <button type="button" id="btn-atlas-batch-select-ready" class="text-xs bg-indigo-100 text-indigo-800 font-semibold py-1 px-2 rounded hover:bg-indigo-200">Seleziona tutti i pronti</button>
                    <button type="button" id="btn-atlas-batch-select-none" class="text-xs bg-gray-200 text-gray-700 font-semibold py-1 px-2 rounded hover:bg-gray-300">Deseleziona tutti</button>
                </div>
            </div>

            <div class="atlas-batch-scroll bg-white">
                <table class="atlas-batch-table">
                    <thead>
                        <tr>
                            <th style="width:32px;text-align:center;">Imp.</th>
                            <th style="width:128px;">Stato</th>
                            <th>File PDF &amp; Motivazione</th>
                            <th>Categoria &amp; Scheda</th>
                            <th>Produttore / N. Certificato</th>
                            <th>Dettagli</th>
                            <th style="width:88px;text-align:right;">Azioni</th>
                        </tr>
                    </thead>
                    <tbody id="atlas-batch-table-body">
                        <tr><td colspan="7" class="text-center text-gray-500 italic py-6">Nessun file ancora caricato. Clicca "+ Aggiungi file PDF" o trascina i tuoi certificati nell'area qui sopra.</td></tr>
                    </tbody>
                </table>
            </div>
        </div>

        <div id="atlas-batch-edit-view" class="hidden space-y-3">
            <div class="flex flex-wrap justify-between items-center gap-2 p-2 bg-indigo-50 border border-indigo-200 rounded-md">
                <div id="atlas-batch-edit-title" class="text-sm font-semibold text-indigo-900">Modifica riga certificato</div>
                <div class="flex items-center gap-2">
                    <button type="button" id="btn-atlas-batch-edit-cancel" class="text-xs bg-gray-200 text-gray-800 font-semibold py-1 px-3 rounded hover:bg-gray-300">Annulla</button>
                    <button type="button" id="btn-atlas-batch-edit-apply" class="text-xs bg-blue-600 text-white font-semibold py-1 px-3 rounded hover:bg-blue-700">Applica modifiche e torna alla lista</button>
                </div>
            </div>
            <div id="atlas-batch-edit-container"></div>
        </div>
    `;

    let confirmed = false;

    const modalPromise = formModal.show({
        title: 'Importazione Massiva Certificati PDF (Sala d\'attesa)',
        bodyHTML: modalBodyHTML,
        wide: true,
        onOpen: (modalBody) => {
            const listView = modalBody.querySelector('#atlas-batch-list-view');
            const editView = modalBody.querySelector('#atlas-batch-edit-view');
            const editTitle = modalBody.querySelector('#atlas-batch-edit-title');
            const editContainer = modalBody.querySelector('#atlas-batch-edit-container');
            const dropzone = modalBody.querySelector('#atlas-batch-dropzone');
            const addFilesBtn = modalBody.querySelector('#btn-atlas-batch-add-files');
            const progressBox = modalBody.querySelector('#atlas-batch-progress');
            const tbody = modalBody.querySelector('#atlas-batch-table-body');
            const kpiTotal = modalBody.querySelector('#atlas-batch-kpi-total');
            const kpiReady = modalBody.querySelector('#atlas-batch-kpi-ready');
            const kpiDup = modalBody.querySelector('#atlas-batch-kpi-dup');
            const kpiWarn = modalBody.querySelector('#atlas-batch-kpi-warn');
            const selectReadyBtn = modalBody.querySelector('#btn-atlas-batch-select-ready');
            const selectNoneBtn = modalBody.querySelector('#btn-atlas-batch-select-none');
            const editCancelBtn = modalBody.querySelector('#btn-atlas-batch-edit-cancel');
            const editApplyBtn = modalBody.querySelector('#btn-atlas-batch-edit-apply');
            const footerConfirmBtn = document.querySelector('#form-modal-footer button[data-confirm="true"]');

            const updateConfirmButtonLabel = () => {
                const selectedCount = batchItems.filter(it => it.selected && it.status !== 'error').length;
                if (footerConfirmBtn) {
                    footerConfirmBtn.textContent = selectedCount > 0
                        ? `Importa Selezionati (${selectedCount})`
                        : 'Importa Selezionati';
                    footerConfirmBtn.disabled = isReading || Boolean(editingItemId) || selectedCount === 0;
                }
            };

            const renderBatchTable = () => {
                reevaluateAtlasBatchQueue(batchItems, atlas.assets);
                const readyCount = batchItems.filter(it => it.status === 'new' || it.status === 'existing').length;
                const dupCount = batchItems.filter(it => it.status === 'duplicate').length;
                const warnCount = batchItems.filter(it => it.status === 'warning' || it.status === 'error').length;

                if (kpiTotal) kpiTotal.textContent = String(batchItems.length);
                if (kpiReady) kpiReady.textContent = String(readyCount);
                if (kpiDup) kpiDup.textContent = String(dupCount);
                if (kpiWarn) kpiWarn.textContent = String(warnCount);

                if (batchItems.length === 0) {
                    tbody.innerHTML = '<tr><td colspan="7" class="text-center text-gray-500 italic py-6">Nessun file ancora caricato. Clicca "+ Aggiungi file PDF" o trascina i tuoi certificati nell\'area qui sopra.</td></tr>';
                    updateConfirmButtonLabel();
                    return;
                }

                const statusMeta = {
                    new: { cls: 'atlas-batch-pill-new', label: 'Nuova scheda', rowCls: '' },
                    existing: { cls: 'atlas-batch-pill-existing', label: 'Aggiorna scheda', rowCls: '' },
                    duplicate: { cls: 'atlas-batch-pill-duplicate', label: 'Già importato', rowCls: 'atlas-batch-row-duplicate' },
                    warning: { cls: 'atlas-batch-pill-warning', label: 'Da controllare', rowCls: 'atlas-batch-row-warning' },
                    error: { cls: 'atlas-batch-pill-error', label: 'Errore lettura', rowCls: 'atlas-batch-row-warning' }
                };

                tbody.innerHTML = batchItems.map(item => {
                    const sm = statusMeta[item.status] || statusMeta.warning;
                    const p = item.parsed;
                    const catLabel = p ? (ATLAS_CATEGORIES[p.category]?.shortLabel || p.category) : '-';
                    const canSelect = item.status !== 'error';
                    const targetAsset = (item.mode === 'existing' && item.targetAssetId)
                        ? atlas.assets.find(a => a.id === item.targetAssetId)
                        : null;
                    const assetSummary = p
                        ? (targetAsset
                            ? `<div class="font-semibold text-blue-800">${escapeHtml(targetAsset.code)}</div><div class="text-xs text-gray-600">${escapeHtml(targetAsset.name)}</div>`
                            : `<div class="font-semibold text-gray-800">${escapeHtml(p.code || '(Senza codice)')}</div><div class="text-xs text-gray-600">${escapeHtml(p.name || '(Senza nome)')}</div>`)
                        : '-';
                    const certSummary = p
                        ? `<div class="font-medium text-gray-800">${escapeHtml(p.issuer || '(Emittente n.d.)')}</div><div class="font-mono text-xs text-gray-600">${escapeHtml(p.certificateNumber || '(N. cert. mancante)')}</div>`
                        : '-';

                    return `
                        <tr class="${sm.rowCls}" data-batch-id="${escapeHtml(item.id)}">
                            <td style="text-align:center;">
                                <input type="checkbox" class="atlas-batch-select-cb" data-batch-id="${escapeHtml(item.id)}" ${item.selected ? 'checked' : ''} ${canSelect ? '' : 'disabled'}>
                            </td>
                            <td><span class="atlas-batch-pill ${sm.cls}">${escapeHtml(sm.label)}</span></td>
                            <td>
                                <div class="font-mono text-xs font-semibold text-gray-800">${escapeHtml(item.fileName)}</div>
                                <div class="text-xs text-gray-600 mt-0.5">${escapeHtml(item.statusReason || '')}</div>
                            </td>
                            <td>
                                <div class="text-xs font-semibold text-indigo-800">${escapeHtml(catLabel)}</div>
                                ${assetSummary}
                            </td>
                            <td>${certSummary}</td>
                            <td class="text-xs text-gray-700">${summarizeBatchItemDetails(item)}</td>
                            <td style="text-align:right;white-space:nowrap;">
                                ${p ? `<button type="button" class="btn-batch-edit-item text-xs bg-yellow-100 text-yellow-800 font-semibold py-1 px-2 rounded hover:bg-yellow-200 mr-1" data-batch-id="${escapeHtml(item.id)}">${p.isLikelyScanned && item.sourceFile ? 'Vedi / Modifica' : 'Modifica'}</button>` : ''}
                                <button type="button" class="btn-batch-remove-item text-xs text-red-600 hover:text-red-800 font-bold px-1" data-batch-id="${escapeHtml(item.id)}" title="Rimuovi dalla lista">&times;</button>
                            </td>
                        </tr>
                    `;
                }).join('');

                updateConfirmButtonLabel();
            };

            let activeEditCategory = 'instrument';
            let activeEditPreviewHandle = null;

            const openInlineEditForItem = (itemId) => {
                const item = batchItems.find(it => it.id === itemId);
                if (!item || !item.parsed) return;
                if (activeEditPreviewHandle && typeof activeEditPreviewHandle.destroy === 'function') {
                    activeEditPreviewHandle.destroy();
                    activeEditPreviewHandle = null;
                }
                editingItemId = itemId;
                const pCopy = deepCopy(item.parsed);
                pCopy._preferredMode = item.mode;
                pCopy._preferredTargetAssetId = item.targetAssetId;
                activeEditCategory = (item.mode === 'existing' && item.targetAssetId)
                    ? (atlas.assets.find(a => a.id === item.targetAssetId)?.category || pCopy.category || 'instrument')
                    : (pCopy.category || 'instrument');

                if (editTitle) editTitle.textContent = `Controllo / Modifica — ${item.fileName}`;
                editContainer.innerHTML = buildAtlasPdfReviewHTML(pCopy, atlas.assets, item.matchInfo, item.duplicateInfo, Boolean(item.sourceFile));
                bindAtlasPipettePointsListeners(editContainer);
                if (item.sourceFile) {
                    activeEditPreviewHandle = bindPdfVisualPreview(editContainer, item.sourceFile, Boolean(pCopy.isLikelyScanned));
                }

                const modeRadios = editContainer.querySelectorAll('input[name="atlas-pdf-mode"]');
                const existingSec = editContainer.querySelector('#atlas-pdf-existing-section');
                const newSec = editContainer.querySelector('#atlas-pdf-new-section');
                const targetSelect = editContainer.querySelector('#atlas-pdf-target-asset');
                const catSelect = editContainer.querySelector('#atlas-pdf-category');
                const instWrap = editContainer.querySelector('#atlas-pdf-inst-type-wrap');
                const codeLabel = editContainer.querySelector('#atlas-pdf-label-code');
                const serialLabel = editContainer.querySelector('#atlas-pdf-label-serial');
                const metroWrapper = editContainer.querySelector('#atlas-pdf-metrology-wrapper');

                const refreshMetro = (newCat) => {
                    if (!newCat || newCat === activeEditCategory) return;
                    activeEditCategory = newCat;
                    if (metroWrapper && typeof extractMetrologyForCategory === 'function') {
                        const freshMetro = extractMetrologyForCategory(newCat, item.parsed.plainText || '', item.parsed.lines || []);
                        metroWrapper.innerHTML = buildMetrologyFieldsHTML(newCat, freshMetro);
                        bindAtlasPipettePointsListeners(metroWrapper);
                    }
                };

                const syncEditMode = () => {
                    const mode = editContainer.querySelector('input[name="atlas-pdf-mode"]:checked')?.value || 'new';
                    if (existingSec) existingSec.classList.toggle('hidden', mode !== 'existing');
                    if (newSec) newSec.classList.toggle('hidden', mode !== 'new');
                    if (mode === 'existing' && targetSelect) {
                        const ta = atlas.assets.find(a => a.id === targetSelect.value);
                        if (ta) refreshMetro(ta.category);
                    } else if (mode === 'new' && catSelect) {
                        refreshMetro(catSelect.value);
                    }
                };

                modeRadios.forEach(r => r.addEventListener('change', syncEditMode));
                if (targetSelect) {
                    targetSelect.addEventListener('change', () => {
                        const ta = atlas.assets.find(a => a.id === targetSelect.value);
                        if (ta) refreshMetro(ta.category);
                    });
                }
                if (catSelect) {
                    catSelect.addEventListener('change', () => {
                        const cat = catSelect.value;
                        const cfg = ATLAS_CATEGORIES[cat] || ATLAS_CATEGORIES.instrument;
                        if (codeLabel) codeLabel.textContent = `${cfg.codeLabel} *`;
                        if (serialLabel) serialLabel.textContent = cfg.serialLabel;
                        if (instWrap) instWrap.classList.toggle('hidden', cat !== 'instrument');
                        refreshMetro(cat);
                    });
                }

                listView.classList.add('hidden');
                editView.classList.remove('hidden');
                updateConfirmButtonLabel();
            };

            const closeInlineEdit = () => {
                if (activeEditPreviewHandle && typeof activeEditPreviewHandle.destroy === 'function') {
                    activeEditPreviewHandle.destroy();
                    activeEditPreviewHandle = null;
                }
                editingItemId = null;
                editContainer.innerHTML = '';
                editView.classList.add('hidden');
                listView.classList.remove('hidden');
                renderBatchTable();
            };

            if (editCancelBtn) {
                editCancelBtn.addEventListener('click', closeInlineEdit);
            }
            if (editApplyBtn) {
                editApplyBtn.addEventListener('click', () => {
                    const item = batchItems.find(it => it.id === editingItemId);
                    if (!item || !item.parsed) {
                        closeInlineEdit();
                        return;
                    }
                    const mode = editContainer.querySelector('input[name="atlas-pdf-mode"]:checked')?.value || 'new';
                    const certificateNumber = editContainer.querySelector('#atlas-cert-number').value.trim();
                    const issuer = editContainer.querySelector('#atlas-cert-issuer').value.trim();
                    const issueDate = editContainer.querySelector('#atlas-cert-issue').value.trim();
                    const expiryDate = editContainer.querySelector('#atlas-cert-expiry').value.trim();
                    const statusOverride = editContainer.querySelector('#atlas-cert-override').value || null;
                    const sourceFileName = editContainer.querySelector('#atlas-cert-file').value.trim();
                    const notes = editContainer.querySelector('#atlas-cert-notes').value.trim();

                    if (!certificateNumber || !issueDate) {
                        showToast('Inserisci almeno Numero Certificato e Data Emissione.', 'warning');
                        return;
                    }
                    if (expiryDate && expiryDate < issueDate) {
                        showToast('La Data di Scadenza non può essere precedente alla Data di Emissione.', 'warning');
                        return;
                    }

                    let categoryForMetro = activeEditCategory;
                    let targetAssetId = '';
                    if (mode === 'existing') {
                        targetAssetId = editContainer.querySelector('#atlas-pdf-target-asset')?.value || '';
                        const ta = atlas.assets.find(a => a.id === targetAssetId);
                        if (!ta) {
                            showToast('Seleziona una scheda di destinazione valida.', 'warning');
                            return;
                        }
                        categoryForMetro = ta.category;
                    } else {
                        const category = editContainer.querySelector('#atlas-pdf-category').value;
                        const code = editContainer.querySelector('#atlas-pdf-code').value.trim();
                        const name = editContainer.querySelector('#atlas-pdf-name').value.trim();
                        if (!code || !name) {
                            showToast('Inserisci Codice e Descrizione/Nome per la nuova scheda.', 'warning');
                            return;
                        }
                        categoryForMetro = category;
                        item.parsed.category = category;
                        item.parsed.code = code;
                        item.parsed.name = name;
                        item.parsed.manufacturer = editContainer.querySelector('#atlas-pdf-manufacturer').value.trim();
                        item.parsed.model = editContainer.querySelector('#atlas-pdf-model').value.trim();
                        item.parsed.serialOrLot = editContainer.querySelector('#atlas-pdf-serial').value.trim();
                        item.parsed.instrumentType = editContainer.querySelector('#atlas-pdf-inst-type')?.value.trim() || '';
                    }

                    const metroResult = readMetrologyFromForm(categoryForMetro, editContainer);
                    if (metroResult.error) {
                        showToast(metroResult.error, 'warning');
                        return;
                    }

                    item.mode = mode;
                    item.targetAssetId = targetAssetId;
                    item.userEditedMode = true;
                    item.userEdited = true;
                    item.userToggledSelection = false;
                    item.parsed.certificateNumber = certificateNumber;
                    item.parsed.issuer = issuer;
                    item.parsed.issueDate = issueDate;
                    item.parsed.expiryDate = expiryDate;
                    item.parsed.statusOverride = statusOverride;
                    item.parsed.sourceFileName = sourceFileName;
                    item.parsed.notes = notes;
                    item.parsed.metrology = metroResult.metrology;

                    closeInlineEdit();
                });
            }

            const addFilesToBatch = async (fileList) => {
                const files = Array.from(fileList || []).filter(f => f && (/\.pdf$/i.test(f.name) || f.type === 'application/pdf'));
                if (files.length === 0) {
                    showToast('Seleziona almeno un file PDF valido.', 'warning');
                    return;
                }
                isReading = true;
                updateConfirmButtonLabel();
                if (progressBox) progressBox.classList.remove('hidden');

                for (let i = 0; i < files.length; i++) {
                    const file = files[i];
                    if (progressBox) {
                        progressBox.textContent = `Lettura offline ${i + 1} di ${files.length}: ${file.name}...`;
                    }
                    const item = {
                        id: generateAtlasId('batch'),
                        fileName: file.name,
                        sourceFile: file,
                        parsed: null,
                        parseError: '',
                        status: 'new',
                        statusReason: '',
                        mode: 'new',
                        targetAssetId: '',
                        matchInfo: null,
                        duplicateInfo: null,
                        selected: false,
                        userEdited: false,
                        userEditedMode: false,
                        userToggledSelection: false
                    };
                    try {
                        item.parsed = await readAndParseCertificatePdf(file);
                    } catch (err) {
                        item.parseError = err?.message || 'Impossibile leggere il file PDF (corrotto o protetto).';
                    }
                    batchItems.push(item);
                    renderBatchTable();
                }

                isReading = false;
                if (progressBox) progressBox.classList.add('hidden');
                renderBatchTable();
            };

            activeBatchModalAddFilesCallback = addFilesToBatch;

            if (addFilesBtn) {
                addFilesBtn.addEventListener('click', () => {
                    const batchInput = document.getElementById('atlas-pdf-batch-input');
                    if (batchInput) {
                        batchInput.value = '';
                        batchInput.click();
                    }
                });
            }

            if (dropzone) {
                dropzone.addEventListener('dragover', (e) => {
                    e.preventDefault();
                    dropzone.classList.add('drag-over');
                });
                dropzone.addEventListener('dragleave', () => {
                    dropzone.classList.remove('drag-over');
                });
                dropzone.addEventListener('drop', (e) => {
                    e.preventDefault();
                    dropzone.classList.remove('drag-over');
                    if (e.dataTransfer?.files?.length) {
                        addFilesToBatch(e.dataTransfer.files);
                    }
                });
            }

            if (selectReadyBtn) {
                selectReadyBtn.addEventListener('click', () => {
                    batchItems.forEach(it => {
                        if (it.status === 'new' || it.status === 'existing') {
                            it.selected = true;
                            it.userToggledSelection = true;
                        }
                    });
                    renderBatchTable();
                });
            }
            if (selectNoneBtn) {
                selectNoneBtn.addEventListener('click', () => {
                    batchItems.forEach(it => {
                        it.selected = false;
                        it.userToggledSelection = true;
                    });
                    renderBatchTable();
                });
            }

            tbody.addEventListener('change', (e) => {
                const cb = e.target.closest('.atlas-batch-select-cb');
                if (!cb) return;
                const item = batchItems.find(it => it.id === cb.dataset.batchId);
                if (item) {
                    item.selected = cb.checked;
                    item.userToggledSelection = true;
                    updateConfirmButtonLabel();
                }
            });

            tbody.addEventListener('click', (e) => {
                const editBtn = e.target.closest('.btn-batch-edit-item');
                if (editBtn) {
                    openInlineEditForItem(editBtn.dataset.batchId);
                    return;
                }
                const remBtn = e.target.closest('.btn-batch-remove-item');
                if (remBtn) {
                    const idx = batchItems.findIndex(it => it.id === remBtn.dataset.batchId);
                    if (idx !== -1) {
                        batchItems.splice(idx, 1);
                        renderBatchTable();
                    }
                }
            });

            updateConfirmButtonLabel();
            if (Array.isArray(initialFiles) && initialFiles.length > 0) {
                addFilesToBatch(initialFiles);
            }
        },
        onConfirmValidate: () => {
            if (isReading) {
                showToast('Attendi il completamento della lettura dei PDF.', 'warning');
                return false;
            }
            if (editingItemId) {
                showToast('Applica o annulla prima la modifica della riga aperta.', 'warning');
                return false;
            }
            const toImport = batchItems.filter(it => it.selected && it.parsed && it.status !== 'error');
            if (toImport.length === 0) {
                showToast('Nessun certificato selezionato da importare.', 'warning');
                return false;
            }
            for (const it of toImport) {
                const p = it.parsed;
                if (!p.certificateNumber || !p.issueDate) {
                    showToast(`Il file "${it.fileName}" non ha Numero Certificato o Data Emissione: clicca Modifica per completarlo o deselezionalo.`, 'warning');
                    return false;
                }
                if (it.mode === 'new' && (!p.code || !p.name)) {
                    showToast(`Il file "${it.fileName}" non ha Codice o Descrizione: clicca Modifica per completarlo.`, 'warning');
                    return false;
                }
            }
            return true;
        },
        buttons: [
            { text: 'Annulla', isConfirm: false, class: secondaryBtnClass },
            { text: 'Importa Selezionati', isConfirm: true, class: primaryBtnClass }
        ]
    });

    confirmed = await modalPromise;
    activeBatchModalAddFilesCallback = null;

    if (!confirmed) return;

    const selectedItems = batchItems.filter(it => it.selected && it.parsed && it.status !== 'error');
    const skippedDuplicates = batchItems.filter(it => !it.selected && it.status === 'duplicate').length;
    if (selectedItems.length === 0) return;

    const nowIso = new Date().toISOString();
    let createdAssetsCount = 0;
    let updatedAssetsCount = 0;
    let totalCertsAdded = 0;
    let lastSavedAssetId = null;

    for (const item of selectedItems) {
        const p = item.parsed;
        const certRecord = {
            id: generateAtlasId('cert'),
            certificateNumber: p.certificateNumber,
            issuer: p.issuer || '',
            issueDate: p.issueDate,
            expiryDate: p.expiryDate || '',
            statusOverride: p.statusOverride || null,
            sourceFileName: p.sourceFileName || item.fileName,
            sourceFileHash: p.sourceFileHash || '',
            notes: p.notes || '',
            metrology: deepCopy(p.metrology || {}),
            acceptabilityCheck: {
                status: 'da_verificare',
                criterionNote: '',
                checkedAt: null
            },
            createdAt: nowIso,
            updatedAt: nowIso
        };

        let targetAsset = null;
        if (item.mode === 'existing' && item.targetAssetId) {
            targetAsset = atlas.assets.find(a => a.id === item.targetAssetId) || null;
        }
        // Se nel blocco stesso un file precedente ha già creato una scheda con lo stesso (categoria, codice), accoda allo storico
        if (!targetAsset && p.code) {
            targetAsset = atlas.assets.find(a =>
                a.category === p.category &&
                String(a.code || '').toLowerCase() === String(p.code).toLowerCase()
            ) || null;
        }

        if (targetAsset) {
            if (!Array.isArray(targetAsset.certificates)) targetAsset.certificates = [];
            targetAsset.certificates.push(certRecord);
            targetAsset.updatedAt = nowIso;
            updatedAssetsCount++;
            lastSavedAssetId = targetAsset.id;
        } else {
            const newAsset = {
                id: generateAtlasId('asset'),
                category: p.category || 'instrument',
                code: p.code,
                name: p.name,
                manufacturer: p.manufacturer || '',
                model: p.model || '',
                serialOrLot: p.serialOrLot || '',
                instrumentType: p.category === 'instrument' ? (p.instrumentType || '') : '',
                linkedLibraryKey: null,
                notes: `Creata da importazione massiva PDF (${certRecord.sourceFileName || 'documento'}).`,
                certificates: [certRecord],
                createdAt: nowIso,
                updatedAt: nowIso
            };
            atlas.assets.push(newAsset);
            createdAssetsCount++;
            lastSavedAssetId = newAsset.id;
        }
        totalCertsAdded++;
    }

    if (lastSavedAssetId) {
        appState.ui.atlasExpandedAssetId = lastSavedAssetId;
    }
    updateLibraryRevision();
    render();

    const summaryParts = [];
    if (createdAssetsCount > 0) summaryParts.push(`${createdAssetsCount} ${createdAssetsCount === 1 ? 'nuova scheda' : 'nuove schede'}`);
    if (updatedAssetsCount > 0) summaryParts.push(`${updatedAssetsCount} ${updatedAssetsCount === 1 ? 'scheda aggiornata' : 'schede aggiornate'}`);
    if (skippedDuplicates > 0) summaryParts.push(`${skippedDuplicates} ${skippedDuplicates === 1 ? 'doppione saltato' : 'doppioni saltati'}`);
    showToast(
        `Importazione massiva completata: ${totalCertsAdded} ${totalCertsAdded === 1 ? 'certificato importato' : 'certificati importati'} (${summaryParts.join(', ')}).`,
        'success'
    );
}

// =================================================================================
// MODALI DI CONFERMA PRIMA / DOPO PER SINCRONIZZAZIONE CON LE LIBRERIE (Tappa 3)
// =================================================================================

function buildSyncDiffTableHTML(category, currentEntry, proposedEntry) {
    const rows = [];
    if (category === 'balance') {
        const fields = [
            { label: 'Pesata Minima (g)', oldVal: currentEntry?.minWeight, newVal: proposedEntry.minWeight, fmt: v => `${v} g` },
            { label: 'Portata Massima (g)', oldVal: currentEntry?.capacity, newVal: proposedEntry.capacity, fmt: v => `${v} g` },
            { label: 'Coefficiente α_gl (g)', oldVal: currentEntry?.alpha, newVal: proposedEntry.alpha, fmt: v => `${v} g` },
            { label: 'Coefficiente β_gl', oldVal: currentEntry?.beta, newVal: proposedEntry.beta, fmt: v => Number(v).toExponential(3) }
        ];
        fields.forEach(f => {
            const hasOld = f.oldVal !== null && f.oldVal !== undefined && !isNaN(Number(f.oldVal));
            const changed = !hasOld || !numbersPracticallyEqual(f.oldVal, f.newVal);
            rows.push({
                label: f.label,
                before: hasOld ? f.fmt(f.oldVal) : '(Assente — nuova voce)',
                after: f.fmt(f.newVal),
                changed
            });
        });
    } else if (category === 'glassware') {
        const fields = [
            { label: 'Volume Nominale (mL)', oldVal: currentEntry?.volume, newVal: proposedEntry.volume, fmt: v => `${v} mL` },
            { label: 'Tolleranza (± mL)', oldVal: currentEntry?.uncertainty, newVal: proposedEntry.uncertainty, fmt: v => `± ${v} mL` }
        ];
        fields.forEach(f => {
            const hasOld = f.oldVal !== null && f.oldVal !== undefined && !isNaN(Number(f.oldVal));
            const changed = !hasOld || !numbersPracticallyEqual(f.oldVal, f.newVal);
            rows.push({
                label: f.label,
                before: hasOld ? f.fmt(f.oldVal) : '(Assente — nuova voce)',
                after: f.fmt(f.newVal),
                changed
            });
        });
    } else if (category === 'pipette') {
        const oldPts = Array.isArray(currentEntry?.calibrationPoints) ? currentEntry.calibrationPoints : [];
        const newPts = Array.isArray(proposedEntry?.calibrationPoints) ? proposedEntry.calibrationPoints : [];
        const oldText = oldPts.length > 0 ? oldPts.map(p => `${p.volume} mL → U_rel ${p.U_rel_percent}%`).join('\n') : '(Assente — nuova voce)';
        const newText = newPts.map(p => `${p.volume} mL → U_rel ${p.U_rel_percent}%`).join('\n');
        rows.push({
            label: `Punti di Taratura (${newPts.length})`,
            before: oldText,
            after: newText,
            changed: !areLibraryEntriesEqual('pipette', currentEntry, proposedEntry)
        });
    }

    const bodyRows = rows.map(r => `
        <tr class="${r.changed ? 'atlas-diff-changed' : ''}">
            <td class="font-medium text-gray-800">${escapeHtml(r.label)}</td>
            <td class="font-mono text-gray-600" style="white-space: pre-line;">${escapeHtml(r.before)}</td>
            <td class="font-mono ${r.changed ? 'atlas-diff-new-val' : 'text-gray-700'}" style="white-space: pre-line;">${escapeHtml(r.after)}</td>
        </tr>
    `).join('');

    return `
        <table class="atlas-diff-table">
            <thead>
                <tr>
                    <th>Parametro</th>
                    <th>Valore attuale in Libreria (Prima)</th>
                    <th>Nuovo valore dal Certificato Attivo (Dopo)</th>
                </tr>
            </thead>
            <tbody>${bodyRows}</tbody>
        </table>
    `;
}

async function actionSyncAtlasAssetToLibrary(assetId) {
    const atlas = ensureCalibrationAtlas();
    const asset = atlas.assets.find(a => a.id === assetId);
    if (!asset) return;

    const target = ATLAS_SYNC_TARGETS[asset.category];
    if (!target) {
        showToast('Questa categoria (CRM / Altro Strumento) vive nell\'Atlante e non ha una libreria di calcolo da sovrascrivere.', 'info');
        return;
    }

    const { activeCert, status } = evaluateAtlasAssetStatus(asset, atlas.expiryWarningDays);
    if (!activeCert) {
        showToast(`Aggiungi prima un certificato alla scheda "${asset.code}" per poter aggiornare ${target.label}.`, 'warning');
        return;
    }

    const syncInfo = evaluateAtlasLibrarySyncStatus(asset, activeCert);
    if (syncInfo.code === 'incomplete') {
        showToast(`Impossibile sincronizzare "${asset.code}": ${syncInfo.missingReason}`, 'warning');
        return;
    }

    const libObj = appState.libraries?.[target.section] || {};
    const existingKeys = Object.keys(libObj).sort((a, b) => a.localeCompare(b, 'it'));
    const hasExistingKeys = existingKeys.length > 0;
    const defaultMode = syncInfo.matchedKey ? 'existing' : 'new';
    const isRiskyCert = status.code === 'expired' || activeCert.statusOverride === 'fuori_servizio';

    const existingOptions = hasExistingKeys
        ? existingKeys.map(k => `<option value="${escapeHtml(k)}" ${k === syncInfo.matchedKey ? 'selected' : ''}>${escapeHtml(k)}</option>`).join('')
        : '<option value="">Nessuna voce presente nella libreria</option>';

    const initialCurrentEntry = defaultMode === 'existing' ? libObj[syncInfo.matchedKey] : null;
    const riskBanner = isRiskyCert
        ? `<div class="atlas-sync-danger-banner"><strong>Attenzione — Certificato ${escapeHtml(status.label)}:</strong> prima di applicare questi parametri a ${escapeHtml(target.label)}, verifica che lo strumento sia idoneo all'uso.</div>`
        : '';
    const syncedBanner = syncInfo.code === 'synced'
        ? `<div class="atlas-pdf-banner atlas-pdf-banner-ok"><strong>Già allineata:</strong> i valori in ${escapeHtml(target.label)} per <span class="font-mono">${escapeHtml(syncInfo.matchedKey)}</span> coincidono già con il certificato attivo. Puoi comunque collegare o creare un'altra voce qui sotto.</div>`
        : '';

    const bodyHTML = `
        <div class="space-y-4">
            <div class="p-3 bg-gray-50 rounded-md border border-gray-200 text-xs text-gray-700 space-y-1">
                <div><strong>Scheda Atlante:</strong> ${escapeHtml(asset.code)} — ${escapeHtml(asset.name)}</div>
                <div><strong>Certificato attivo:</strong> <span class="font-mono font-semibold">${escapeHtml(activeCert.certificateNumber || '(Senza numero)')}</span> &nbsp;|&nbsp; Emissione: ${formatItalianDate(activeCert.issueDate)} &nbsp;|&nbsp; Scadenza: ${formatItalianDate(activeCert.expiryDate)} &nbsp;|&nbsp; ${renderAtlasStatusBadgeHTML(status)}</div>
            </div>
            ${riskBanner}
            ${syncedBanner}
            <div class="atlas-pdf-mode-box space-y-3">
                <div class="text-xs font-semibold text-gray-700 uppercase">Voce di destinazione in ${escapeHtml(target.label)}</div>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <label class="flex items-start space-x-2 text-sm text-gray-800 cursor-pointer ${hasExistingKeys ? '' : 'opacity-50'}">
                        <input type="radio" name="atlas-sync-mode" value="existing" ${defaultMode === 'existing' ? 'checked' : ''} ${hasExistingKeys ? '' : 'disabled'} class="mt-1">
                        <span><strong>Aggiorna una voce esistente</strong><br><span class="text-xs text-gray-600">Sostituisce i parametri nella voce scelta della libreria.</span></span>
                    </label>
                    <label class="flex items-start space-x-2 text-sm text-gray-800 cursor-pointer">
                        <input type="radio" name="atlas-sync-mode" value="new" ${defaultMode === 'new' ? 'checked' : ''} class="mt-1">
                        <span><strong>Crea una nuova voce in libreria</strong><br><span class="text-xs text-gray-600">Aggiunge questo strumento come nuova opzione nei calcoli.</span></span>
                    </label>
                </div>
                <div id="atlas-sync-existing-wrap" class="${defaultMode === 'existing' ? '' : 'hidden'}">
                    <label for="atlas-sync-existing-key" class="block text-xs font-medium text-gray-700">Voce esistente da aggiornare</label>
                    <select id="atlas-sync-existing-key" class="mt-1 w-full p-2 border border-gray-300 rounded-md text-sm bg-white">
                        ${existingOptions}
                    </select>
                </div>
                <div id="atlas-sync-new-wrap" class="${defaultMode === 'new' ? '' : 'hidden'}">
                    <label for="atlas-sync-new-key" class="block text-xs font-medium text-gray-700">Nome / Codice nuova voce in ${escapeHtml(target.label)}</label>
                    <input type="text" id="atlas-sync-new-key" class="mt-1 w-full p-2 border border-gray-300 rounded-md text-sm bg-white" value="${escapeHtml(syncInfo.suggestedKey)}">
                </div>
            </div>
            <div>
                <h4 class="text-xs font-semibold text-gray-700 uppercase mb-2">Confronto Prima / Dopo (le righe gialle cambiano)</h4>
                <div id="atlas-sync-diff-wrapper">
                    ${buildSyncDiffTableHTML(asset.category, initialCurrentEntry, syncInfo.proposedEntry)}
                </div>
            </div>
        </div>
    `;

    let chosenTargetKey = null;

    const confirmed = await formModal.show({
        title: `Sincronizza con ${target.label} — ${asset.code}`,
        bodyHTML,
        wide: true,
        onOpen: (modalBody) => {
            const radios = modalBody.querySelectorAll('input[name="atlas-sync-mode"]');
            const existingWrap = modalBody.querySelector('#atlas-sync-existing-wrap');
            const newWrap = modalBody.querySelector('#atlas-sync-new-wrap');
            const existingSelect = modalBody.querySelector('#atlas-sync-existing-key');
            const newInput = modalBody.querySelector('#atlas-sync-new-key');
            const diffWrapper = modalBody.querySelector('#atlas-sync-diff-wrapper');

            const refreshDiff = () => {
                const mode = modalBody.querySelector('input[name="atlas-sync-mode"]:checked')?.value || 'new';
                if (existingWrap) existingWrap.classList.toggle('hidden', mode !== 'existing');
                if (newWrap) newWrap.classList.toggle('hidden', mode !== 'new');
                const key = mode === 'existing' ? existingSelect?.value : newInput?.value.trim();
                const current = key && Object.prototype.hasOwnProperty.call(libObj, key) ? libObj[key] : null;
                if (diffWrapper) {
                    diffWrapper.innerHTML = buildSyncDiffTableHTML(asset.category, current, syncInfo.proposedEntry);
                }
            };

            radios.forEach(r => r.addEventListener('change', refreshDiff));
            if (existingSelect) existingSelect.addEventListener('change', refreshDiff);
            if (newInput) newInput.addEventListener('input', refreshDiff);
        },
        onConfirmValidate: (modalBody) => {
            const mode = modalBody.querySelector('input[name="atlas-sync-mode"]:checked')?.value || 'new';
            if (mode === 'existing') {
                const key = modalBody.querySelector('#atlas-sync-existing-key')?.value;
                if (!key) {
                    showToast('Seleziona una voce esistente da aggiornare.', 'warning');
                    return false;
                }
                chosenTargetKey = key;
                return true;
            }
            const newKey = modalBody.querySelector('#atlas-sync-new-key')?.value.trim();
            if (!newKey) {
                showToast('Inserisci il nome/codice per la nuova voce in libreria.', 'warning');
                return false;
            }
            chosenTargetKey = newKey;
            return true;
        },
        buttons: [
            { text: 'Annulla', isConfirm: false, class: secondaryBtnClass },
            { text: 'Applica alla Libreria', isConfirm: true, class: primaryBtnClass }
        ]
    });

    if (!confirmed || !chosenTargetKey) return;

    const result = applyAtlasCertificateToLibrary(asset, activeCert, chosenTargetKey);
    if (!result.ok) {
        showToast(result.error || 'Errore durante la sincronizzazione.', 'error');
        return;
    }

    setDirty();
    updateLibraryRevision();
    render();
    showToast(
        result.isUpdate
            ? `${result.libraryLabel} aggiornata per "${result.targetKey}" dal certificato ${activeCert.certificateNumber}.`
            : `Nuova voce "${result.targetKey}" aggiunta in ${result.libraryLabel} dal certificato ${activeCert.certificateNumber}.`,
        'success'
    );
}

async function actionSyncAllAtlasToLibraries() {
    const atlas = ensureCalibrationAtlas();
    const warningDays = atlas.expiryWarningDays;

    const candidates = atlas.assets.map(asset => {
        const { activeCert, status } = evaluateAtlasAssetStatus(asset, warningDays);
        const syncInfo = evaluateAtlasLibrarySyncStatus(asset, activeCert);
        return { asset, activeCert, status, syncInfo };
    }).filter(item => item.syncInfo.code === 'out_of_sync' || item.syncInfo.code === 'not_in_library');

    if (candidates.length === 0) {
        showToast('Tutte le bilance, pipette e vetrerie con certificato completo nell\'Atlante sono già allineate alle Librerie di calcolo.', 'info');
        return;
    }

    const rowsHTML = candidates.map(item => {
        const isRisky = item.status.code === 'expired' || item.activeCert?.statusOverride === 'fuori_servizio';
        const actionBadge = item.syncInfo.code === 'out_of_sync'
            ? '<span class="atlas-sync-pill atlas-sync-outdated">Aggiorna esistente</span>'
            : '<span class="atlas-sync-pill atlas-sync-new">Crea nuova voce</span>';
        const beforeSummary = summarizeLibraryEntryShort(item.asset.category, item.syncInfo.currentEntry);
        const afterSummary = summarizeLibraryEntryShort(item.asset.category, item.syncInfo.proposedEntry);
        return `
            <tr class="${isRisky ? '' : 'atlas-diff-changed'}">
                <td class="text-center">
                    <input type="checkbox" class="atlas-batch-sync-cb h-4 w-4" value="${escapeHtml(item.asset.id)}" ${isRisky ? '' : 'checked'}>
                </td>
                <td>
                    <div class="font-semibold text-gray-900">${escapeHtml(item.syncInfo.suggestedKey)}</div>
                    <div class="text-xs text-gray-600">${escapeHtml(item.syncInfo.libraryLabel)}</div>
                    <div>${actionBadge}</div>
                    ${isRisky ? `<div class="mt-1">${renderAtlasStatusBadgeHTML(item.status)}</div>` : ''}
                </td>
                <td class="text-xs font-mono text-gray-700">
                    <div><strong>Cert.:</strong> ${escapeHtml(item.activeCert?.certificateNumber || '-')}</div>
                    <div class="text-gray-500 mt-1"><strong>Prima:</strong> ${escapeHtml(beforeSummary)}</div>
                    <div class="atlas-diff-new-val mt-1"><strong>Dopo:</strong> ${escapeHtml(afterSummary)}</div>
                </td>
            </tr>
        `;
    }).join('');

    const bodyHTML = `
        <div class="space-y-3">
            <p class="text-sm text-gray-700">
                Sono state trovate <strong>${candidates.length}</strong> ${candidates.length === 1 ? 'scheda pronta' : 'schede pronte'} per aggiornare le Librerie di calcolo.
                Spunta solo gli elementi che vuoi applicare (eventuali certificati scaduti o fuori servizio restano deselezionati per sicurezza).
            </p>
            <div class="overflow-x-auto">
                <table class="atlas-diff-table">
                    <thead>
                        <tr>
                            <th style="width: 2.2rem;" class="text-center">Sì</th>
                            <th>Voce Libreria</th>
                            <th>Confronto Parametri (Prima &rarr; Dopo)</th>
                        </tr>
                    </thead>
                    <tbody>${rowsHTML}</tbody>
                </table>
            </div>
        </div>
    `;

    let selectedIds = [];
    const confirmed = await formModal.show({
        title: `Sincronizza Librerie di Calcolo (${candidates.length})`,
        bodyHTML,
        wide: true,
        onConfirmValidate: (modalBody) => {
            selectedIds = Array.from(modalBody.querySelectorAll('.atlas-batch-sync-cb:checked')).map(cb => cb.value);
            if (selectedIds.length === 0) {
                showToast('Seleziona almeno una scheda da sincronizzare oppure clicca Annulla.', 'warning');
                return false;
            }
            return true;
        },
        buttons: [
            { text: 'Annulla', isConfirm: false, class: secondaryBtnClass },
            { text: 'Applica Selezionati', isConfirm: true, class: primaryBtnClass }
        ]
    });

    if (!confirmed || selectedIds.length === 0) return;

    let updatedCount = 0;
    let createdCount = 0;
    selectedIds.forEach(assetId => {
        const cand = candidates.find(c => c.asset.id === assetId);
        if (!cand) return;
        const res = applyAtlasCertificateToLibrary(cand.asset, cand.activeCert, cand.syncInfo.suggestedKey);
        if (res.ok) {
            if (res.isUpdate) updatedCount += 1;
            else createdCount += 1;
        }
    });

    if (updatedCount + createdCount > 0) {
        setDirty();
        updateLibraryRevision();
        render();
        const parts = [];
        if (updatedCount > 0) parts.push(`${updatedCount} aggiornate`);
        if (createdCount > 0) parts.push(`${createdCount} aggiunte`);
        showToast(`Sincronizzazione Librerie completata: ${parts.join(', ')}.`, 'success');
    }
}

function setupCalibrationAtlasEventListeners() {
    const importPdfBtn = document.getElementById('btn-atlas-import-pdf');
    const pdfFileInput = document.getElementById('atlas-pdf-file-input');
    if (importPdfBtn && pdfFileInput) {
        importPdfBtn.addEventListener('click', () => {
            pdfFileInput.value = '';
            pdfFileInput.click();
        });
        pdfFileInput.addEventListener('change', async (e) => {
            const file = e.target.files?.[0];
            if (file) {
                await actionImportAtlasFromPdfFile(file);
            }
            pdfFileInput.value = '';
        });
    }

    const importBatchBtn = document.getElementById('btn-atlas-import-batch');
    const pdfBatchInput = document.getElementById('atlas-pdf-batch-input');
    if (importBatchBtn) {
        importBatchBtn.addEventListener('click', () => {
            openAtlasBatchPdfImportModal([]);
        });
    }
    if (pdfBatchInput) {
        pdfBatchInput.addEventListener('change', async (e) => {
            const files = Array.from(e.target.files || []);
            pdfBatchInput.value = '';
            if (files.length === 0) return;
            if (typeof activeBatchModalAddFilesCallback === 'function') {
                await activeBatchModalAddFilesCallback(files);
            } else {
                await openAtlasBatchPdfImportModal(files);
            }
        });
    }

    const addAssetBtn = document.getElementById('btn-atlas-add-asset');
    if (addAssetBtn) addAssetBtn.addEventListener('click', actionAddAtlasAsset);

    const populateBtn = document.getElementById('btn-atlas-populate-libraries');
    if (populateBtn) populateBtn.addEventListener('click', actionPopulateAtlasFromLibraries);

    const criteriaBtn = document.getElementById('btn-atlas-criteria-manager');
    if (criteriaBtn && typeof openAtlasCriteriaManagerModal === 'function') {
        criteriaBtn.addEventListener('click', openAtlasCriteriaManagerModal);
    }

    const syncAllBtn = document.getElementById('btn-atlas-sync-all');
    if (syncAllBtn) syncAllBtn.addEventListener('click', actionSyncAllAtlasToLibraries);

    const exportBtn = document.getElementById('btn-atlas-export-excel');
    if (exportBtn) exportBtn.addEventListener('click', actionExportAtlasExcel);

    const catFilter = document.getElementById('atlas-filter-category');
    if (catFilter) {
        catFilter.addEventListener('change', (e) => {
            appState.ui.atlasCategoryFilter = e.target.value;
            renderCalibrationAtlas();
        });
    }

    const statFilter = document.getElementById('atlas-filter-status');
    if (statFilter) {
        statFilter.addEventListener('change', (e) => {
            appState.ui.atlasStatusFilter = e.target.value;
            renderCalibrationAtlas();
        });
    }

    const searchInput = document.getElementById('atlas-search-input');
    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            appState.ui.atlasSearch = e.target.value;
            renderCalibrationAtlas();
        });
    }

    const warningSelect = document.getElementById('atlas-warning-days-select');
    if (warningSelect) {
        warningSelect.addEventListener('change', (e) => {
            const days = parseInt(e.target.value, 10);
            if (!isNaN(days) && days > 0) {
                const atlas = ensureCalibrationAtlas();
                atlas.expiryWarningDays = days;
                updateLibraryRevision();
                renderCalibrationAtlas();
            }
        });
    }

    const tableBody = document.getElementById('atlas-assets-table');
    if (tableBody) {
        tableBody.addEventListener('click', (e) => {
            const btn = e.target.closest('button[data-atlas-action]');
            if (!btn) return;
            const action = btn.dataset.atlasAction;
            const assetId = btn.dataset.assetId;
            const certId = btn.dataset.certId;

            if (action === 'toggle-history') {
                appState.ui.atlasExpandedAssetId = (appState.ui.atlasExpandedAssetId === assetId) ? null : assetId;
                renderCalibrationAtlas();
            } else if (action === 'verify-cert' && typeof openAtlasAcceptabilityModal === 'function') {
                openAtlasAcceptabilityModal(assetId, certId || null);
            } else if (action === 'export-confirmation-pdf' && typeof generateMetrologicalConfirmationPdf === 'function') {
                const atlas = ensureCalibrationAtlas();
                const asset = atlas.assets.find(a => a.id === assetId);
                const cert = asset ? (asset.certificates || []).find(c => c.id === certId) : null;
                if (asset && cert) generateMetrologicalConfirmationPdf(asset, cert);
            } else if (action === 'sync-library') {
                actionSyncAtlasAssetToLibrary(assetId);
            } else if (action === 'add-cert') {
                openAtlasCertificateModal(assetId, null);
            } else if (action === 'edit-cert') {
                openAtlasCertificateModal(assetId, certId);
            } else if (action === 'delete-cert') {
                actionDeleteAtlasCertificate(assetId, certId);
            } else if (action === 'edit-asset') {
                actionEditAtlasAsset(assetId);
            } else if (action === 'delete-asset') {
                actionDeleteAtlasAsset(assetId);
            }
        });
    }
}

function findAtlasAssetByLibraryKey(category, libraryKey) {
    if (!libraryKey) return null;
    const atlas = ensureCalibrationAtlas();
    const keyLower = String(libraryKey).trim().toLowerCase();
    return (atlas.assets || []).find(a =>
        a && a.category === category && (
            a.linkedLibraryKey === libraryKey ||
            (a.code && a.code.trim().toLowerCase() === keyLower)
        )
    ) || null;
}

function evaluateAtlasAssetUsageWarning(asset, usageRole = '') {
    if (!asset) return null;
    const atlas = ensureCalibrationAtlas();
    const warningDays = Number(atlas.expiryWarningDays) > 0 ? Number(atlas.expiryWarningDays) : 30;
    const activeCert = getActiveAtlasCertificate(asset);
    const expiryStatus = evaluateCertificateExpiryStatus(activeCert, warningDays);
    const acc = activeCert?.acceptabilityCheck || {};
    const issues = [];
    let severity = 'info';

    if (expiryStatus.code === 'expired') {
        severity = 'critical';
        issues.push(`Certificato scaduto (${expiryStatus.label})`);
    } else if (expiryStatus.code === 'expiring') {
        if (severity !== 'critical') severity = 'warning';
        issues.push(`Certificato in scadenza (${expiryStatus.label})`);
    } else if (expiryStatus.code === 'none') {
        if (severity !== 'critical') severity = 'warning';
        issues.push('Certificato o data di scadenza mancanti in Atlante');
    }

    if (acc.outOfService || acc.status === 'non_conforme') {
        severity = 'critical';
        issues.push(acc.outOfService ? 'Strumento/materiale segnalato FUORI SERVIZIO in Atlante' : 'Conferma metrologica NON CONFORME');
    } else if (acc.status === 'con_riserva') {
        if (severity !== 'critical') severity = 'warning';
        issues.push('Conferma metrologica Con riserva (Zona di guardia ILAC-G8)');
    }

    if (issues.length === 0) return null;

    return {
        assetId: asset.id,
        category: asset.category,
        code: asset.code || asset.name,
        name: asset.name || asset.code,
        usageRole,
        certNumber: activeCert?.certificateNumber || '-',
        expiryDate: activeCert?.expiryDate || '',
        severity,
        issues
    };
}

function collectAtlasEquipmentWarningsForSample(sampleId) {
    const atlas = ensureCalibrationAtlas();
    if (!Array.isArray(atlas.assets) || atlas.assets.length === 0) return [];
    const sample = (appState.samples || []).find(s => s.id == sampleId);
    if (!sample) return [];

    const refs = new Map();
    const addRef = (category, libraryKey, role) => {
        if (!libraryKey) return;
        const mapKey = `${category}::${libraryKey}`;
        if (!refs.has(mapKey)) {
            refs.set(mapKey, { category, libraryKey, roles: new Set() });
        }
        if (role) refs.get(mapKey).roles.add(role);
    };

    if (sample.mode === 'sst') {
        if (sample.balanceId) addRef('balance', sample.balanceId, 'Bilancia SST');
        if (sample.glasswareId) addRef('glassware', sample.glasswareId, 'Vetreria SST');
    }

    const spikeData = appState.spikeUncertainty?.[sample.id];
    if (spikeData && Array.isArray(spikeData.steps)) {
        spikeData.steps.forEach(step => {
            if (step.flask) addRef('glassware', step.flask, 'Matraccio Matrix Spike');
            (step.withdrawals || []).forEach(w => {
                if (w.pipette) addRef('pipette', w.pipette, 'Pipetta Matrix Spike');
            });
        });
    }

    (appState.treatments || [])
        .filter(ts => ts.sampleId == sample.id)
        .forEach(ts => {
            (ts.treatments || []).forEach(t => {
                if (t.dilutionFlask) addRef('glassware', t.dilutionFlask, 'Matraccio trattamento');
                if (t.initialVolumeFlask) addRef('glassware', t.initialVolumeFlask, 'Matraccio iniziale');
                if (t.finalVolumeFlask) addRef('glassware', t.finalVolumeFlask, 'Matraccio finale');
                if (t.addedSolventPipette) addRef('pipette', t.addedSolventPipette, 'Pipetta solvente');
                (t.withdrawals || []).forEach(w => {
                    if (w.pipette) addRef('pipette', w.pipette, 'Pipetta prelievo');
                });
                (t.finalVolumeAliquots || []).forEach(al => {
                    if (al.pipette) addRef('pipette', al.pipette, 'Pipetta estrazione');
                });
            });
        });

    const warnings = [];
    const seenAssets = new Set();

    refs.forEach(({ category, libraryKey, roles }) => {
        const asset = findAtlasAssetByLibraryKey(category, libraryKey);
        if (!asset || seenAssets.has(asset.id)) return;
        const w = evaluateAtlasAssetUsageWarning(asset, Array.from(roles).join(', '));
        if (w) {
            seenAssets.add(asset.id);
            warnings.push(w);
        }
    });

    // Verifica CRM in Atlante collegato esplicitamente tramite ID, codice/lotto Spike, Soluzioni Taratura o metodo del progetto
    const useCommon = Boolean(appState.spikeUncertainty?.useCommonReferenceMaterial);
    const refMat = useCommon
        ? appState.spikeUncertainty?.commonReferenceMaterial
        : spikeData;
    const methodId = appState.project?.method;

    const selectedCalSolCrmIds = new Set(
        Object.values(appState.calibrationSolutionUncertainty || {})
            .map(ps => ps?.atlasCrmAssetId)
            .filter(Boolean)
    );

    (atlas.assets || []).filter(a => a.category === 'crm').forEach(crmAsset => {
        if (seenAssets.has(crmAsset.id)) return;
        let matchedRole = '';
        if (refMat && refMat.atlasCrmAssetId && refMat.atlasCrmAssetId === crmAsset.id) {
            matchedRole = useCommon ? 'CRM Comune Spike (Atlante)' : 'CRM Spike (Atlante)';
        } else if (selectedCalSolCrmIds.has(crmAsset.id)) {
            matchedRole = 'CRM Soluzioni Taratura (Atlante)';
        } else if (refMat) {
            const pCode = String(refMat.productCode || '').trim().toLowerCase();
            const pLot = String(refMat.lot || '').trim().toLowerCase();
            if ((pCode && crmAsset.code?.trim().toLowerCase() === pCode) ||
                (pLot && crmAsset.serialOrLot?.trim().toLowerCase() === pLot)) {
                matchedRole = 'CRM Spike';
            }
        }
        if (!matchedRole && methodId && crmAsset.criteriaProfileId && typeof getAtlasCriteriaProfileById === 'function') {
            const prof = getAtlasCriteriaProfileById(crmAsset.criteriaProfileId);
            if (prof?.params?.limitMode === 'methods' && Array.isArray(prof.params.linkedMethodIds) && prof.params.linkedMethodIds.includes(methodId)) {
                matchedRole = 'CRM collegato al metodo';
            }
        }
        if (matchedRole) {
            const w = evaluateAtlasAssetUsageWarning(crmAsset, matchedRole);
            if (w) {
                seenAssets.add(crmAsset.id);
                warnings.push(w);
            }
        }
    });

    return warnings;
}

function collectAtlasEquipmentWarningsForProject() {
    const allByAsset = new Map();
    (appState.samples || []).forEach(sample => {
        collectAtlasEquipmentWarningsForSample(sample.id).forEach(w => {
            if (!allByAsset.has(w.assetId)) {
                allByAsset.set(w.assetId, { ...w, samples: new Set([sample.name || `Campione ${sample.id}`]) });
            } else {
                allByAsset.get(w.assetId).samples.add(sample.name || `Campione ${sample.id}`);
            }
        });
    });
    return Array.from(allByAsset.values()).map(item => ({
        ...item,
        sampleNames: Array.from(item.samples)
    }));
}

function openAtlasSectionFromWarning(assetId = null) {
    if (assetId && appState?.ui) {
        appState.ui.atlasExpandedAssetId = assetId;
    }
    const libTab = document.getElementById('tab-librerie');
    if (libTab) libTab.click();
    const atlasSubtab = document.getElementById('subtab-atlante');
    if (atlasSubtab) atlasSubtab.click();
}

function renderAtlasNonBlockingWarningsHTML(warnings) {
    if (!Array.isArray(warnings) || warnings.length === 0) return '';
    const hasCritical = warnings.some(w => w.severity === 'critical');
    const borderCls = hasCritical ? 'border-red-400 bg-red-50' : 'border-amber-400 bg-amber-50';
    const titleCls = hasCritical ? 'text-red-900' : 'text-amber-900';

    const itemsHTML = warnings.map(w => {
        const badge = w.severity === 'critical'
            ? '<span class="px-1.5 py-0.5 text-[11px] font-bold rounded bg-red-100 text-red-800">ATTENZIONE CRITICA</span>'
            : '<span class="px-1.5 py-0.5 text-[11px] font-bold rounded bg-amber-100 text-amber-900">AVVISO</span>';
        return `
            <li class="flex flex-wrap items-center justify-between gap-2 py-1 border-b border-black/5 last:border-b-0">
                <div>
                    ${badge}
                    <strong class="ml-1">${escapeHtml(w.name)}</strong>
                    ${w.usageRole ? `<span class="text-gray-600">(${escapeHtml(w.usageRole)})</span>` : ''}
                    — ${escapeHtml(w.issues.join(' · '))}
                </div>
                <button type="button" onclick="openAtlasSectionFromWarning('${escapeHtml(w.assetId)}')" class="text-xs font-semibold text-indigo-700 hover:underline whitespace-nowrap">
                    Apri in Atlante &rarr;
                </button>
            </li>
        `;
    }).join('');

    return `
        <div class="mt-3 mb-4 p-3 rounded-lg border-l-4 ${borderCls} text-xs">
            <div class="font-bold ${titleCls} mb-1">
                Avviso non bloccante — Stato certificati in Atlante Tarature (il calcolo resta valido, verificare lo stato metrologico):
            </div>
            <ul class="space-y-1 text-gray-800">${itemsHTML}</ul>
        </div>
    `;
}

function convertCrmUnitForPreparation(rawUnit) {
    const cleaned = String(rawUnit || '')
        .trim()
        .replace(/[µμ]/g, 'u')
        .replace(/\s+/g, '')
        .toLowerCase();

    if (!cleaned || cleaned === 'mg/l' || cleaned === 'ug/ml' || cleaned === 'mcg/ml' || cleaned === 'ppm') {
        return { unit: 'mg/L', factor: 1, supported: true, rawUnit: rawUnit || 'mg/L', convertedNote: cleaned && cleaned !== 'mg/l' ? `${rawUnit} → mg/L` : '' };
    }
    if (cleaned === 'ug/l' || cleaned === 'mcg/l' || cleaned === 'ng/ml' || cleaned === 'ppb') {
        return { unit: 'µg/L', factor: 1, supported: true, rawUnit: rawUnit || 'µg/L', convertedNote: cleaned !== 'ug/l' ? `${rawUnit} → µg/L` : '' };
    }
    if (cleaned === 'g/l') {
        return { unit: 'mg/L', factor: 1000, supported: true, rawUnit, convertedNote: 'g/L → mg/L (×1000)' };
    }
    if (cleaned === 'ng/l') {
        return { unit: 'µg/L', factor: 0.001, supported: true, rawUnit, convertedNote: 'ng/L → µg/L (÷1000)' };
    }
    return { unit: null, factor: 1, supported: false, rawUnit: rawUnit || '', convertedNote: '' };
}

function getAtlasCrmCandidatesForMethod(methodId = '', showAll = false, currentSelectedAssetId = '') {
    const atlas = ensureCalibrationAtlas();
    const warningDays = Number(atlas.expiryWarningDays) > 0 ? Number(atlas.expiryWarningDays) : 30;
    const allCrms = (atlas.assets || []).filter(a => a && a.category === 'crm');

    const enriched = allCrms.map(asset => {
        const activeCert = getActiveAtlasCertificate(asset);
        const expiryStatus = evaluateCertificateExpiryStatus(activeCert, warningDays);
        const acc = activeCert?.acceptabilityCheck || {};
        const prof = (asset.criteriaProfileId && typeof getAtlasCriteriaProfileById === 'function')
            ? getAtlasCriteriaProfileById(asset.criteriaProfileId)
            : null;
        const linkedIds = (prof?.params?.limitMode === 'methods' && Array.isArray(prof.params.linkedMethodIds))
            ? prof.params.linkedMethodIds
            : [];
        const isLinkedToMethod = Boolean(methodId && linkedIds.includes(methodId));
        return {
            asset,
            activeCert,
            expiryStatus,
            accStatus: acc.status || 'da_verificare',
            outOfService: Boolean(acc.outOfService),
            isLinkedToMethod,
            linkedMethodIds: linkedIds
        };
    });

    enriched.sort((a, b) => {
        if (a.isLinkedToMethod !== b.isLinkedToMethod) return a.isLinkedToMethod ? -1 : 1;
        const aLabel = String(a.asset.code || a.asset.name || '');
        const bLabel = String(b.asset.code || b.asset.name || '');
        return aLabel.localeCompare(bLabel, 'it', { sensitivity: 'base' });
    });

    const hasMethodLinkedMatches = enriched.some(x => x.isLinkedToMethod);
    const shouldFilterByMethod = Boolean(methodId && !showAll && hasMethodLinkedMatches);
    const items = shouldFilterByMethod
        ? enriched.filter(x => x.isLinkedToMethod || x.asset.id === currentSelectedAssetId)
        : enriched;

    return {
        items,
        hasMethodLinkedMatches,
        showingFiltered: shouldFilterByMethod,
        totalCrmCount: enriched.length
    };
}

function extractAtlasCrmComponentEntry(asset, requestedIndex = null, preferredComponentName = '') {
    if (!asset) return null;
    const atlas = ensureCalibrationAtlas();
    const warningDays = Number(atlas.expiryWarningDays) > 0 ? Number(atlas.expiryWarningDays) : 30;
    const activeCert = getActiveAtlasCertificate(asset);
    const expiryStatus = evaluateCertificateExpiryStatus(activeCert, warningDays);
    const acc = activeCert?.acceptabilityCheck || {};
    const comps = (activeCert && typeof getNormalizedCrmComponents === 'function')
        ? getNormalizedCrmComponents(activeCert.metrology)
        : [];

    let idx = 0;
    if (comps.length > 0) {
        if (requestedIndex !== null && requestedIndex !== undefined && requestedIndex !== '' && Number.isFinite(Number(requestedIndex))) {
            idx = Math.max(0, Math.min(comps.length - 1, Number(requestedIndex)));
        } else if (preferredComponentName && comps.length > 1) {
            const prefLower = String(preferredComponentName).trim().toLowerCase();
            const matchIdx = comps.findIndex(c => {
                const n = String(c.name || '').trim().toLowerCase();
                return n && (n === prefLower || n.includes(prefLower) || prefLower.includes(n));
            });
            idx = matchIdx >= 0 ? matchIdx : 0;
        }
    }

    const comp = comps[idx] || null;
    const conv = comp ? convertCrmUnitForPreparation(comp.unit) : { unit: 'mg/L', factor: 1, supported: false, rawUnit: '', convertedNote: '' };
    const norm = (comp && typeof normalizeCrmRelativeUncertaintyPercent === 'function')
        ? normalizeCrmRelativeUncertaintyPercent(comp, activeCert?.metrology)
        : null;

    const initialConcentration = (comp && comp.nominalValue !== null && conv.supported)
        ? Number((comp.nominalValue * conv.factor).toPrecision(10))
        : null;
    const initialUncertainty = norm
        ? Number(norm.uRelK2Pct.toFixed(4))
        : null;

    return {
        asset,
        cert: activeCert,
        expiryStatus,
        accCheck: acc,
        components: comps,
        componentIndex: idx,
        component: comp,
        initialConcentration,
        unit: conv.unit || 'mg/L',
        initialUncertainty,
        productCode: asset.code || '',
        lot: asset.serialOrLot || '',
        certNumber: activeCert?.certificateNumber || '',
        certK: norm ? norm.kCert : (Number(activeCert?.metrology?.k) > 0 ? Number(activeCert.metrology.k) : 2),
        wasNormalizedK: Boolean(norm?.normalized),
        unsupportedUnit: Boolean(comp && !conv.supported),
        rawUnit: conv.rawUnit,
        unitConversionNote: conv.convertedNote
    };
}

function buildPreparationAtlasCrmBarHTML(scope, targetId, refState) {
    const state = refState || {};
    const methodId = appState.project?.method || '';
    const selectedAssetId = state.atlasCrmAssetId || '';
    const showAll = Boolean(state.atlasCrmShowAll);
    const candidates = getAtlasCrmCandidatesForMethod(methodId, showAll, selectedAssetId);
    const selectedEntry = candidates.items.find(x => x.asset.id === selectedAssetId)
        || (selectedAssetId ? getAtlasCrmCandidatesForMethod(methodId, true, selectedAssetId).items.find(x => x.asset.id === selectedAssetId) : null);

    const isLocked = Boolean(selectedAssetId && selectedEntry);

    const optionsHTML = candidates.items.map(item => {
        const a = item.asset;
        const tags = [];
        if (item.isLinkedToMethod) tags.push('Metodo');
        if (item.expiryStatus.code === 'expired') tags.push('Scaduto');
        else if (item.expiryStatus.code === 'expiring') tags.push('In scadenza');
        if (item.outOfService || item.accStatus === 'non_conforme') tags.push('Non conforme');
        const tagTxt = tags.length > 0 ? ` [${tags.join(' · ')}]` : '';
        const lotTxt = a.serialOrLot ? ` · Lotto ${a.serialOrLot}` : '';
        const label = `${a.code ? `${a.code} — ` : ''}${a.name || 'CRM'}${lotTxt}${tagTxt}`;
        return `<option value="${escapeHtml(a.id)}" ${a.id === selectedAssetId ? 'selected' : ''}>${escapeHtml(label)}</option>`;
    }).join('');

    let componentSelectorHTML = '';
    let certMetaHTML = '';
    let warningHTML = '';

    if (isLocked) {
        const extracted = extractAtlasCrmComponentEntry(selectedEntry.asset, state.atlasCrmComponentIndex ?? 0, appState.project?.component || '');
        if (extracted && extracted.components.length > 1) {
            const compOpts = extracted.components.map((c, idx) => {
                const valTxt = c.nominalValue !== null ? `${c.nominalValue} ${c.unit || ''}` : 'n.d.';
                const uncTxt = c.uncertainty !== null ? ` ± ${c.uncertainty}` : '';
                const casTxt = c.cas ? ` [${c.cas}]` : '';
                return `<option value="${idx}" ${idx === extracted.componentIndex ? 'selected' : ''}>${escapeHtml(c.name)}${escapeHtml(casTxt)} (${escapeHtml(valTxt)}${escapeHtml(uncTxt)})</option>`;
            }).join('');
            componentSelectorHTML = `
                <div class="mt-2">
                    <label class="block text-xs font-medium text-indigo-900">Analita / Componente certificato del CRM (${extracted.components.length} disponibili)</label>
                    <select class="prep-crm-component-select mt-1 w-full p-1.5 border border-indigo-300 rounded text-xs bg-white"
                        data-crm-scope="${escapeHtml(scope)}" data-crm-target-id="${escapeHtml(targetId)}">
                        ${compOpts}
                    </select>
                </div>
            `;
        }

        if (extracted) {
            const certNumTxt = extracted.certNumber || 'N/D';
            const expTxt = extracted.expiryStatus.label || 'N/D';
            const kTxt = extracted.wasNormalizedK ? ` · U% normalizzata a k=2 da k=${extracted.certK}` : ` · k=${extracted.certK}`;
            const unitTxt = extracted.unitConversionNote ? ` · Conversione: ${extracted.unitConversionNote}` : '';
            certMetaHTML = `
                <div class="mt-2 text-xs text-indigo-900 flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span><strong>Certificato:</strong> ${escapeHtml(certNumTxt)}</span>
                    <span><strong>Scadenza:</strong> ${escapeHtml(expTxt)}</span>
                    <span>${escapeHtml(kTxt.replace(/^ · /, ''))}${escapeHtml(unitTxt)}</span>
                </div>
            `;

            const warnMsgs = [];
            if (extracted.expiryStatus.code === 'expired') warnMsgs.push(`Certificato scaduto (${extracted.expiryStatus.label})`);
            else if (extracted.expiryStatus.code === 'expiring') warnMsgs.push(`Certificato in scadenza (${extracted.expiryStatus.label})`);
            else if (extracted.expiryStatus.code === 'none') warnMsgs.push('Certificato o data di scadenza mancanti nell\'Atlante');

            if (extracted.accCheck?.outOfService || extracted.accCheck?.status === 'non_conforme') {
                warnMsgs.push(extracted.accCheck?.outOfService ? 'CRM segnalato FUORI SERVIZIO in Atlante' : 'Conferma metrologica NON CONFORME');
            } else if (extracted.accCheck?.status === 'con_riserva') {
                warnMsgs.push('Conferma metrologica Con riserva');
            }
            if (extracted.unsupportedUnit) {
                warnMsgs.push(`Unità certificata "${extracted.rawUnit}" non convertibile automaticamente in mg/L o µg/L (sblocca e inserisci manualmente).`);
            }
            if (!extracted.cert || extracted.initialConcentration === null) {
                warnMsgs.push('Valore certificato mancante nella scheda Atlante.');
            }

            if (warnMsgs.length > 0) {
                const isCrit = extracted.expiryStatus.code === 'expired' || extracted.accCheck?.outOfService || extracted.accCheck?.status === 'non_conforme';
                warningHTML = `
                    <div class="mt-2 p-2 rounded border-l-4 ${isCrit ? 'bg-red-50 border-red-500 text-red-900' : 'bg-amber-50 border-amber-500 text-amber-900'} text-xs">
                        <strong>Avviso non bloccante (Atlante Tarature):</strong> ${escapeHtml(warnMsgs.join(' · '))}.
                    </div>
                `;
            }
        }
    }

    const filterHint = candidates.totalCrmCount === 0
        ? '<span class="text-xs text-gray-500 italic">Nessun CRM ancora presente in Atlante Tarature (puoi inserirlo nella scheda Librerie → Atlante Tarature).</span>'
        : (methodId && !candidates.hasMethodLinkedMatches
            ? '<span class="text-[11px] text-gray-600">Nessun CRM ha ancora un profilo collegato al metodo corrente: mostrati tutti i CRM disponibili.</span>'
            : '');

    const showAllToggleHTML = (methodId && candidates.hasMethodLinkedMatches)
        ? `
            <label class="inline-flex items-center gap-1.5 text-xs text-indigo-900 cursor-pointer whitespace-nowrap">
                <input type="checkbox" class="prep-crm-showall-chk h-3.5 w-3.5" data-crm-scope="${escapeHtml(scope)}" data-crm-target-id="${escapeHtml(targetId)}" ${showAll ? 'checked' : ''}>
                <span>Mostra tutti i CRM (${candidates.totalCrmCount})</span>
            </label>
        `
        : '';

    return `
        <div class="p-3 mb-3 rounded-md border ${isLocked ? 'bg-indigo-50 border-indigo-300' : 'bg-gray-100/70 border-gray-200'}">
            <div class="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <span class="text-xs font-bold uppercase tracking-wide ${isLocked ? 'text-indigo-900' : 'text-gray-700'}">
                    ${isLocked ? 'CRM Collegato da Atlante Tarature (campi protetti in sola lettura)' : 'Origine Materiale di Riferimento (Atlante Tarature o Manuale)'}
                </span>
                <div class="flex flex-wrap items-center gap-2">
                    ${showAllToggleHTML}
                    ${isLocked ? `
                        <button type="button" class="prep-crm-unlock-btn text-xs font-semibold px-2.5 py-1 rounded bg-white border border-indigo-300 text-indigo-800 hover:bg-indigo-100 transition"
                            data-crm-scope="${escapeHtml(scope)}" data-crm-target-id="${escapeHtml(targetId)}">
                            Modifica manualmente (sblocca)
                        </button>
                    ` : ''}
                </div>
            </div>
            <select class="prep-crm-select w-full p-2 border ${isLocked ? 'border-indigo-300' : 'border-gray-300'} rounded text-sm bg-white"
                data-crm-scope="${escapeHtml(scope)}" data-crm-target-id="${escapeHtml(targetId)}">
                <option value="">-- Inserimento manuale (compilazione libera) --</option>
                ${optionsHTML}
            </select>
            ${filterHint ? `<div class="mt-1">${filterHint}</div>` : ''}
            ${componentSelectorHTML}
            ${certMetaHTML}
            ${warningHTML}
        </div>
    `;
}


