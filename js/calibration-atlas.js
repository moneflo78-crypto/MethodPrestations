// =================================================================================
// ATLANTE DEI DATI DI TARATURA (Tappa 1: Schedario, Storico Certificati, Scadenze)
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
            const parts = [];
            if (metrology.nominalValue !== null && metrology.nominalValue !== undefined && metrology.nominalValue !== '') {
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
            return pts.map(p => `${p.volume} mL (${p.U_rel_percent}%)`).join(', ');
        }
        case 'balance': {
            const parts = [];
            if (metrology.minWeight !== null && metrology.minWeight !== undefined && metrology.minWeight !== '') parts.push(`Min: ${metrology.minWeight} g`);
            if (metrology.capacity !== null && metrology.capacity !== undefined && metrology.capacity !== '') parts.push(`Portata: ${metrology.capacity} g`);
            if (metrology.alpha !== null && metrology.alpha !== undefined && metrology.alpha !== '') parts.push(`α=${metrology.alpha} g`);
            if (metrology.beta !== null && metrology.beta !== undefined && metrology.beta !== '') parts.push(`β=${Number(metrology.beta).toExponential(2)}`);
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
            if (metrology.range) parts.push(`Campo: ${metrology.range}`);
            if (metrology.uncertaintyText) parts.push(`U: ${metrology.uncertaintyText}`);
            if (metrology.resolution) parts.push(`Ris.: ${metrology.resolution}`);
            return parts.length > 0 ? parts.join(' | ') : '-';
        }
        default:
            return '-';
    }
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

    // Valuta tutti gli asset
    const evaluatedAssets = atlas.assets.map(asset => {
        const evalInfo = evaluateAtlasAssetStatus(asset, warningDays);
        return { asset, ...evalInfo };
    });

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
                    Puoi iniziare aggiungendo una nuova scheda con <strong>+ Nuova Scheda</strong>, oppure cliccare su
                    <strong>Importa da Librerie</strong> per creare automaticamente le schede di bilance, pipette o vetreria già presenti nel programma.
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

    tableBody.innerHTML = filtered.map(({ asset, activeCert, status }) => {
        const catCfg = ATLAS_CATEGORIES[asset.category] || ATLAS_CATEGORIES.instrument;
        const catLabel = asset.category === 'instrument' && asset.instrumentType
            ? `${catCfg.shortLabel}: ${asset.instrumentType}`
            : catCfg.shortLabel;
        const certCount = (asset.certificates || []).length;
        const isExpanded = expandedId === asset.id;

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
                        return `
                            <div class="atlas-cert-card ${isLatest ? 'atlas-cert-card-active' : ''}">
                                <div class="flex flex-wrap justify-between items-start gap-2">
                                    <div>
                                        <div class="flex flex-wrap items-center gap-2">
                                            ${isLatest ? '<span class="text-xs font-bold text-blue-700 uppercase">Certificato Attivo</span>' : '<span class="text-xs font-semibold text-gray-500 uppercase">Storico</span>'}
                                            <span class="font-mono text-sm font-semibold text-gray-800">${escapeHtml(cert.certificateNumber || '(Senza numero)')}</span>
                                            ${renderAtlasStatusBadgeHTML(certStatus)}
                                        </div>
                                        <div class="text-xs text-gray-600 mt-1">
                                            <strong>Ente / Produttore:</strong> ${escapeHtml(cert.issuer || '-')} &nbsp;|&nbsp;
                                            <strong>Emissione:</strong> ${formatItalianDate(cert.issueDate)} &nbsp;|&nbsp;
                                            <strong>Scadenza:</strong> ${formatItalianDate(cert.expiryDate)}
                                        </div>
                                        <div class="text-xs text-gray-700 mt-1">
                                            <strong>Dati metrologici:</strong> <span class="font-mono">${escapeHtml(metroTxt)}</span>
                                        </div>
                                        ${cert.notes ? `<div class="text-xs text-gray-600 mt-1"><strong>Note:</strong> ${escapeHtml(cert.notes)}</div>` : ''}
                                        ${sourcePdf ? `<div class="mt-1">${sourcePdf}</div>` : ''}
                                    </div>
                                    <div class="flex items-center space-x-2">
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
                            </div>
                            <button type="button" data-atlas-action="add-cert" data-asset-id="${escapeHtml(asset.id)}" class="text-xs bg-green-600 text-white font-semibold py-1 px-3 rounded-md hover:bg-green-700 transition">
                                + Aggiungi Certificato / Rinnovo
                            </button>
                        </div>
                        ${certsHTML}
                    </td>
                </tr>
            `;
        }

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
                <td class="p-3 text-xs font-mono text-gray-700">${escapeHtml(metrologySummary)}</td>
                <td class="p-3">${renderAtlasStatusBadgeHTML(status)}</td>
                <td class="p-3 text-center font-mono text-sm">
                    <button type="button" data-atlas-action="toggle-history" data-asset-id="${escapeHtml(asset.id)}" class="text-xs bg-indigo-100 text-indigo-800 font-semibold py-1 px-2 rounded-md hover:bg-indigo-200">
                        ${isExpanded ? 'Chiudi' : 'Storico'} (${certCount})
                    </button>
                </td>
                <td class="p-3 whitespace-nowrap space-x-1">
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

function buildAtlasAssetFormHTML(asset = null) {
    const category = asset?.category || 'crm';
    const catCfg = ATLAS_CATEGORIES[category] || ATLAS_CATEGORIES.instrument;
    const isInstrument = category === 'instrument';

    const categoryOptions = Object.entries(ATLAS_CATEGORIES).map(([key, cfg]) =>
        `<option value="${key}" ${key === category ? 'selected' : ''}>${escapeHtml(cfg.label)}</option>`
    ).join('');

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

    if (!catSelect) return;
    catSelect.addEventListener('change', () => {
        const cfg = ATLAS_CATEGORIES[catSelect.value] || ATLAS_CATEGORIES.instrument;
        if (codeLabel) codeLabel.textContent = `${cfg.codeLabel} *`;
        if (codeInput) codeInput.placeholder = cfg.codePlaceholder;
        if (nameInput) nameInput.placeholder = cfg.namePlaceholder;
        if (serialLabel) serialLabel.textContent = cfg.serialLabel;
        if (instTypeWrap) instTypeWrap.classList.toggle('hidden', catSelect.value !== 'instrument');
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
            formData = { category, code, name, manufacturer, model, serialOrLot, instrumentType, notes };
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
            formData = { code, name, manufacturer, model, serialOrLot, instrumentType, notes };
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

function buildPipettePointRowHTML(point = { volume: '', U_rel_percent: '' }) {
    return `
        <div class="atlas-pipette-row flex items-center space-x-2 p-2 bg-gray-50 rounded-md border border-gray-200">
            <input type="number" step="any" class="w-full p-1 border border-gray-300 rounded text-sm atlas-pip-vol" value="${point.volume !== '' && point.volume !== undefined ? escapeHtml(point.volume) : ''}" placeholder="Volume (mL)">
            <input type="number" step="any" class="w-full p-1 border border-gray-300 rounded text-sm atlas-pip-u" value="${point.U_rel_percent !== '' && point.U_rel_percent !== undefined ? escapeHtml(point.U_rel_percent) : ''}" placeholder="U rel % (k=2)">
            <button type="button" class="btn-remove-atlas-pip-row text-red-500 hover:text-red-700 font-bold px-2" title="Rimuovi punto">&times;</button>
        </div>
    `;
}

function buildMetrologyFieldsHTML(category, metrology = {}) {
    const m = metrology || {};
    switch (category) {
        case 'crm': {
            const unitVal = m.unit || 'mg/L';
            const units = ['mg/L', 'µg/L', 'g/L', '%', 'mg/kg', 'µg/mL', 'Altro'];
            const unitOpts = units.map(u => `<option value="${u}" ${u === unitVal ? 'selected' : ''}>${u}</option>`).join('');
            return `
                <div class="p-3 bg-indigo-50 rounded-md border border-indigo-200 space-y-3">
                    <h4 class="text-sm font-semibold text-indigo-900">Dati Metrologici Materiale di Riferimento (CRM)</h4>
                    <div class="atlas-grid-4">
                        <div>
                            <label class="block text-xs font-medium text-gray-700">Valore Certificato</label>
                            <input type="number" step="any" id="atlas-m-crm-val" class="mt-1 w-full p-1 border border-gray-300 rounded text-sm" value="${m.nominalValue ?? ''}" placeholder="Es: 1000">
                        </div>
                        <div>
                            <label class="block text-xs font-medium text-gray-700">Incertezza (±)</label>
                            <input type="number" step="any" id="atlas-m-crm-unc" class="mt-1 w-full p-1 border border-gray-300 rounded text-sm" value="${m.uncertainty ?? ''}" placeholder="Es: 5">
                        </div>
                        <div>
                            <label class="block text-xs font-medium text-gray-700">Unità</label>
                            <select id="atlas-m-crm-unit" class="mt-1 w-full p-1 border border-gray-300 rounded text-sm">${unitOpts}</select>
                        </div>
                        <div>
                            <label class="block text-xs font-medium text-gray-700">Fattore k</label>
                            <input type="number" step="any" id="atlas-m-crm-k" class="mt-1 w-full p-1 border border-gray-300 rounded text-sm" value="${m.k ?? 2}" placeholder="2">
                        </div>
                    </div>
                    <div>
                        <label class="block text-xs font-medium text-gray-700">Matrice / Solvente (opzionale)</label>
                        <input type="text" id="atlas-m-crm-matrix" class="mt-1 w-full p-1 border border-gray-300 rounded text-sm" value="${escapeHtml(m.matrix || '')}" placeholder="Es: HNO3 2%, Metanolo, Acqua ultrapura">
                    </div>
                </div>
            `;
        }
        case 'pipette': {
            const pts = Array.isArray(m.calibrationPoints) && m.calibrationPoints.length > 0
                ? m.calibrationPoints
                : [{ volume: '', U_rel_percent: '' }];
            return `
                <div class="p-3 bg-indigo-50 rounded-md border border-indigo-200 space-y-2">
                    <div class="flex justify-between items-center">
                        <h4 class="text-sm font-semibold text-indigo-900">Punti di Taratura Pipetta (Volume mL e U rel %)</h4>
                        <button type="button" id="btn-add-atlas-pip-point" class="text-xs bg-blue-100 text-blue-800 font-semibold py-1 px-2 rounded hover:bg-blue-200">+ Aggiungi Punto</button>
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
                            <input type="number" step="any" id="atlas-m-bal-min" class="mt-1 w-full p-1 border border-gray-300 rounded text-sm" value="${m.minWeight ?? ''}" placeholder="Es: 0.01">
                        </div>
                        <div>
                            <label class="block text-xs font-medium text-gray-700">Portata Massima (g)</label>
                            <input type="number" step="any" id="atlas-m-bal-cap" class="mt-1 w-full p-1 border border-gray-300 rounded text-sm" value="${m.capacity ?? ''}" placeholder="Es: 220">
                        </div>
                        <div>
                            <label class="block text-xs font-medium text-gray-700">Coefficiente &alpha;<sub>gl</sub> (g)</label>
                            <input type="number" step="any" id="atlas-m-bal-alpha" class="mt-1 w-full p-1 border border-gray-300 rounded text-sm" value="${m.alpha ?? ''}" placeholder="Es: 0.00027">
                        </div>
                        <div>
                            <label class="block text-xs font-medium text-gray-700">Coefficiente &beta;<sub>gl</sub> (adimensionale)</label>
                            <input type="number" step="any" id="atlas-m-bal-beta" class="mt-1 w-full p-1 border border-gray-300 rounded text-sm" value="${m.beta ?? ''}" placeholder="Es: 7.13e-6">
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
                    <h4 class="text-sm font-semibold text-indigo-900">Dati Metrologici Strumento</h4>
                    <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                            <label class="block text-xs font-medium text-gray-700">Campo di Misura</label>
                            <input type="text" id="atlas-m-inst-range" class="mt-1 w-full p-1 border border-gray-300 rounded text-sm" value="${escapeHtml(m.range || '')}" placeholder="Es: -10 ÷ +100 °C">
                        </div>
                        <div>
                            <label class="block text-xs font-medium text-gray-700">Incertezza Estesa (U)</label>
                            <input type="text" id="atlas-m-inst-unc" class="mt-1 w-full p-1 border border-gray-300 rounded text-sm" value="${escapeHtml(m.uncertaintyText || '')}" placeholder="Es: ± 0,2 °C (k=2)">
                        </div>
                        <div>
                            <label class="block text-xs font-medium text-gray-700">Risoluzione</label>
                            <input type="text" id="atlas-m-inst-res" class="mt-1 w-full p-1 border border-gray-300 rounded text-sm" value="${escapeHtml(m.resolution || '')}" placeholder="Es: 0,1 °C">
                        </div>
                    </div>
                </div>
            `;
    }
}

function buildAtlasCertificateFormHTML(asset, cert = null) {
    const statusOverride = cert?.statusOverride || '';
    return `
        <div class="space-y-4">
            <div class="p-2 bg-gray-100 rounded-md text-xs text-gray-700">
                Scheda: <strong>${escapeHtml(asset.code)}</strong> — ${escapeHtml(asset.name)}
            </div>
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
            ${buildMetrologyFieldsHTML(asset.category, cert?.metrology)}
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                    <label for="atlas-cert-file" class="block text-sm font-medium text-gray-700">Nome File PDF di Riferimento (opz.)</label>
                    <input type="text" id="atlas-cert-file" class="mt-1 w-full p-2 border border-gray-300 rounded-md text-sm" value="${escapeHtml(cert?.sourceFileName || '')}" placeholder="Es: Certificato_043CHR_2026.pdf">
                </div>
                <div>
                    <label for="atlas-cert-notes" class="block text-sm font-medium text-gray-700">Note Certificato</label>
                    <input type="text" id="atlas-cert-notes" class="mt-1 w-full p-2 border border-gray-300 rounded-md text-sm" value="${escapeHtml(cert?.notes || '')}" placeholder="Es: Taratura accreditata ACCREDIA, esito conforme">
                </div>
            </div>
        </div>
    `;
}

function attachAtlasCertFormListeners(modalBody) {
    const addBtn = modalBody.querySelector('#btn-add-atlas-pip-point');
    const container = modalBody.querySelector('#atlas-pipette-points-container');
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
            const nominalValue = readOptionalNumber(modalBody, '#atlas-m-crm-val');
            const uncertainty = readOptionalNumber(modalBody, '#atlas-m-crm-unc');
            const k = readOptionalNumber(modalBody, '#atlas-m-crm-k');
            if (Number.isNaN(nominalValue) || Number.isNaN(uncertainty) || Number.isNaN(k)) {
                return { error: 'I valori numerici del CRM (valore, incertezza, k) devono essere numeri validi.' };
            }
            return {
                metrology: {
                    nominalValue,
                    uncertainty,
                    unit: modalBody.querySelector('#atlas-m-crm-unit')?.value || 'mg/L',
                    k: k === null ? 2 : k,
                    matrix: (modalBody.querySelector('#atlas-m-crm-matrix')?.value || '').trim()
                }
            };
        }
        case 'pipette': {
            const rows = modalBody.querySelectorAll('.atlas-pipette-row');
            const calibrationPoints = [];
            for (const row of rows) {
                const vRaw = row.querySelector('.atlas-pip-vol').value.trim();
                const uRaw = row.querySelector('.atlas-pip-u').value.trim();
                if (vRaw === '' && uRaw === '') continue;
                const volume = parseFloat(vRaw.replace(',', '.'));
                const U_rel_percent = parseFloat(uRaw.replace(',', '.'));
                if (isNaN(volume) || isNaN(U_rel_percent) || volume <= 0 || U_rel_percent < 0) {
                    return { error: 'Ogni punto di taratura della pipetta deve avere un Volume positivo e una U rel % valida.' };
                }
                calibrationPoints.push({ volume, U_rel_percent });
            }
            calibrationPoints.sort((a, b) => a.volume - b.volume);
            return { metrology: { calibrationPoints } };
        }
        case 'balance': {
            const minWeight = readOptionalNumber(modalBody, '#atlas-m-bal-min');
            const capacity = readOptionalNumber(modalBody, '#atlas-m-bal-cap');
            const alpha = readOptionalNumber(modalBody, '#atlas-m-bal-alpha');
            const beta = readOptionalNumber(modalBody, '#atlas-m-bal-beta');
            if ([minWeight, capacity, alpha, beta].some(v => Number.isNaN(v))) {
                return { error: 'I parametri numerici della bilancia devono contenere numeri validi (o restare vuoti).' };
            }
            return { metrology: { minWeight, capacity, alpha, beta, unit: 'g' } };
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
        default:
            return {
                metrology: {
                    range: (modalBody.querySelector('#atlas-m-inst-range')?.value || '').trim(),
                    uncertaintyText: (modalBody.querySelector('#atlas-m-inst-unc')?.value || '').trim(),
                    resolution: (modalBody.querySelector('#atlas-m-inst-res')?.value || '').trim()
                }
            };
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
        onOpen: attachAtlasCertFormListeners,
        onConfirmValidate: (modalBody) => {
            const certificateNumber = modalBody.querySelector('#atlas-cert-number').value.trim();
            const issuer = modalBody.querySelector('#atlas-cert-issuer').value.trim();
            const issueDate = modalBody.querySelector('#atlas-cert-issue').value.trim();
            const expiryDate = modalBody.querySelector('#atlas-cert-expiry').value.trim();
            const statusOverride = modalBody.querySelector('#atlas-cert-override').value || null;
            const sourceFileName = modalBody.querySelector('#atlas-cert-file').value.trim();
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
    showToast(
        existingCert
            ? `Certificato "${parsedCertData.certificateNumber}" aggiornato.`
            : `Certificato "${parsedCertData.certificateNumber}" aggiunto allo storico di ${asset.code}.`,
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
                'Dati Metrologici': summarizeCertificateMetrology(asset.category, cert.metrology),
                'File PDF Riferimento': cert.sourceFileName || '',
                'Note Certificato': cert.notes || ''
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

    const now = new Date();
    const dateStamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
    window.XLSX.writeFile(wb, `Atlante_Tarature_${dateStamp}.xlsx`);
    showToast('Registro Excel dell\'Atlante Tarature esportato con successo.', 'success');
}

function setupCalibrationAtlasEventListeners() {
    const addAssetBtn = document.getElementById('btn-atlas-add-asset');
    if (addAssetBtn) addAssetBtn.addEventListener('click', actionAddAtlasAsset);

    const populateBtn = document.getElementById('btn-atlas-populate-libraries');
    if (populateBtn) populateBtn.addEventListener('click', actionPopulateAtlasFromLibraries);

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
