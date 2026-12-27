// =================================================================================
// CARTE DI CONTROLLO INTERNO QUALITÀ (IQC) OFFLINE
// Carte Shewhart / Recupero % / Precisione (CV%) / Bianchi con grafico vettoriale SVG,
// regole Westgard / ISO 7870-2, salvataggio in Archivio Unico ed export SVG / Excel / PDF.
// =================================================================================

const IQC_CHART_TYPES = {
    shewhart_mean: {
        label: 'Carta X (Media / Valore QC)',
        shortLabel: 'Media / QC',
        defaultUnit: 'µg/L',
        allowLowerLimits: true
    },
    recovery: {
        label: 'Carta Recupero (%)',
        shortLabel: 'Recupero %',
        defaultUnit: '%',
        allowLowerLimits: true
    },
    rsd: {
        label: 'Carta Precisione (CV% / R%)',
        shortLabel: 'Precisione %',
        defaultUnit: '%',
        allowLowerLimits: false
    },
    blank: {
        label: 'Carta Bianchi / LOQ',
        shortLabel: 'Bianchi / LOQ',
        defaultUnit: 'µg/L',
        allowLowerLimits: false
    }
};

function generateIqcId(prefix = 'iqc') {
    if (typeof generateAtlasId === 'function') {
        return generateAtlasId(prefix);
    }
    return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function ensureIqcCharts() {
    if (!appState.libraries || typeof appState.libraries !== 'object') return [];
    if (!Array.isArray(appState.libraries.iqcCharts)) {
        appState.libraries.iqcCharts = [];
    }
    return appState.libraries.iqcCharts;
}

function parseIqcNumber(val) {
    if (val === null || val === undefined || val === '') return null;
    if (typeof val === 'number') return Number.isFinite(val) ? val : null;
    const n = parseFloat(String(val).trim().replace(',', '.'));
    return Number.isFinite(n) ? n : null;
}

function sortIqcPointsChronologically(points = []) {
    return [...(points || [])].sort((a, b) => {
        const da = String(a?.date || '');
        const db = String(b?.date || '');
        if (da !== db) return da.localeCompare(db);
        const ca = String(a?.createdAt || '');
        const cb = String(b?.createdAt || '');
        return ca.localeCompare(cb);
    });
}

function resolveIqcChartLimits(chart) {
    if (!chart) return { cl: null, lwl: null, uwl: null, lcl: null, ucl: null, sigmaRef: null, mode: 'custom' };
    const typeCfg = IQC_CHART_TYPES[chart.chartType] || IQC_CHART_TYPES.shewhart_mean;
    const cl = parseIqcNumber(chart.targetCenter);
    const sigmaRef = parseIqcNumber(chart.sigmaRef);
    const mode = chart.limitMode === 'statistical' ? 'statistical' : 'custom';

    if (mode === 'statistical' && cl !== null && sigmaRef !== null && sigmaRef > 0) {
        const uwl = cl + 2 * sigmaRef;
        const ucl = cl + 3 * sigmaRef;
        const lwl = typeCfg.allowLowerLimits ? (cl - 2 * sigmaRef) : null;
        const lcl = typeCfg.allowLowerLimits ? (cl - 3 * sigmaRef) : null;
        return { mode, cl, sigmaRef, lwl, uwl, lcl, ucl };
    }

    return {
        mode,
        cl,
        sigmaRef,
        lwl: parseIqcNumber(chart.lwl),
        uwl: parseIqcNumber(chart.uwl),
        lcl: parseIqcNumber(chart.lcl),
        ucl: parseIqcNumber(chart.ucl)
    };
}

function evaluateIqcChart(chart) {
    const limits = resolveIqcChartLimits(chart);
    const points = sortIqcPointsChronologically(chart?.points || []);
    const rules = {
        nelson1: chart?.activeRules?.nelson1 !== false, // Oltre ±3s / Azione (LCL/UCL)
        nelson2: chart?.activeRules?.nelson2 !== false, // 2 punti consecutivi oltre ±2s dallo stesso lato (2-2s)
        nelson3: chart?.activeRules?.nelson3 !== false  // 7 punti consecutivi stesso lato CL oppure 6 punti in trend monotono
    };

    const evaluatedPoints = points.map((pt) => {
        const val = parseIqcNumber(pt.value);
        return {
            ...pt,
            numericValue: val,
            status: 'in_control', // 'in_control' | 'warning' | 'out_of_control'
            violatedRules: []
        };
    });

    // Pass 1: Regola 1 (azione ±3s) e punto singolo in fascia di avviso (±2s..±3s)
    evaluatedPoints.forEach((ep) => {
        const v = ep.numericValue;
        if (v === null) return;

        let outAction = false;
        if (limits.ucl !== null && v > limits.ucl + 1e-12) outAction = true;
        if (limits.lcl !== null && v < limits.lcl - 1e-12) outAction = true;

        if (outAction && rules.nelson1) {
            ep.status = 'out_of_control';
            ep.violatedRules.push('Regola 1: oltre limite di azione (UCL/LCL)');
            return;
        }

        let inWarnBand = false;
        if (limits.uwl !== null && v > limits.uwl + 1e-12 && (limits.ucl === null || v <= limits.ucl + 1e-12)) {
            inWarnBand = true;
        }
        if (limits.lwl !== null && v < limits.lwl - 1e-12 && (limits.lcl === null || v >= limits.lcl - 1e-12)) {
            inWarnBand = true;
        }
        if (inWarnBand) {
            ep.status = 'warning';
            ep.violatedRules.push('Avviso: fascia 2s–3s (UWL/LWL)');
        }
    });

    // Pass 2: Regola 2 (Westgard 2-2s: 2 punti consecutivi oltre UWL o sotto LWL dallo stesso lato)
    if (rules.nelson2) {
        for (let i = 1; i < evaluatedPoints.length; i++) {
            const prev = evaluatedPoints[i - 1].numericValue;
            const cur = evaluatedPoints[i].numericValue;
            if (prev === null || cur === null) continue;
            const bothHigh = limits.uwl !== null && prev > limits.uwl + 1e-12 && cur > limits.uwl + 1e-12;
            const bothLow = limits.lwl !== null && prev < limits.lwl - 1e-12 && cur < limits.lwl - 1e-12;
            if (bothHigh || bothLow) {
                evaluatedPoints[i].status = 'out_of_control';
                evaluatedPoints[i].violatedRules.push('Regola 2 (2-2s): 2 punti consecutivi oltre ±2s sullo stesso lato');
            }
        }
    }

    // Pass 3: Regola 3 (Deriva: 7 punti consecutivi sullo stesso lato di CL, o 6 punti consecutivi crescenti/decrescenti)
    if (rules.nelson3) {
        // 7-x rispetto a CL
        if (limits.cl !== null) {
            let side = 0;
            let streak = 0;
            for (let i = 0; i < evaluatedPoints.length; i++) {
                const v = evaluatedPoints[i].numericValue;
                if (v === null || Math.abs(v - limits.cl) <= 1e-12) {
                    side = 0;
                    streak = 0;
                    continue;
                }
                const curSide = v > limits.cl ? 1 : -1;
                if (curSide === side) {
                    streak += 1;
                } else {
                    side = curSide;
                    streak = 1;
                }
                if (streak >= 7) {
                    if (evaluatedPoints[i].status === 'in_control') {
                        evaluatedPoints[i].status = 'warning';
                    }
                    evaluatedPoints[i].violatedRules.push(`Regola 3: ${streak} punti consecutivi ${curSide > 0 ? 'sopra' : 'sotto'} la linea centrale`);
                }
            }
        }

        // Trend monotono (6 punti consecutivi crescenti o decrescenti -> 5 differenze consecutive dello stesso segno)
        let trendDir = 0;
        let trendSteps = 0;
        for (let i = 1; i < evaluatedPoints.length; i++) {
            const prev = evaluatedPoints[i - 1].numericValue;
            const cur = evaluatedPoints[i].numericValue;
            if (prev === null || cur === null || Math.abs(cur - prev) <= 1e-12) {
                trendDir = 0;
                trendSteps = 0;
                continue;
            }
            const curDir = cur > prev ? 1 : -1;
            if (curDir === trendDir) {
                trendSteps += 1;
            } else {
                trendDir = curDir;
                trendSteps = 1;
            }
            if (trendSteps >= 5) {
                if (evaluatedPoints[i].status === 'in_control') {
                    evaluatedPoints[i].status = 'warning';
                }
                evaluatedPoints[i].violatedRules.push(`Trend sistematico: ${trendSteps + 1} punti consecutivi in ${curDir > 0 ? 'salita' : 'discesa'}`);
            }
        }
    }

    const numericValues = evaluatedPoints.map(p => p.numericValue).filter(v => v !== null);
    const n = numericValues.length;
    const obsMean = n > 0 ? numericValues.reduce((s, v) => s + v, 0) / n : null;
    let obsStdDev = null;
    if (n > 1) {
        const sumSq = numericValues.reduce((s, v) => s + Math.pow(v - obsMean, 2), 0);
        obsStdDev = Math.sqrt(sumSq / (n - 1));
    }
    const obsCvPerc = (obsMean !== null && Math.abs(obsMean) > 1e-12 && obsStdDev !== null)
        ? (obsStdDev / Math.abs(obsMean)) * 100
        : null;

    const outOfControlCount = evaluatedPoints.filter(p => p.status === 'out_of_control').length;
    const warningCount = evaluatedPoints.filter(p => p.status === 'warning').length;
    const lastPoint = evaluatedPoints.length > 0 ? evaluatedPoints[evaluatedPoints.length - 1] : null;

    let overallStatus = 'empty';
    let overallLabel = 'Nessun dato QC';
    if (lastPoint) {
        if (lastPoint.status === 'out_of_control') {
            overallStatus = 'out_of_control';
            overallLabel = 'Fuori controllo (ultimo punto)';
        } else if (lastPoint.status === 'warning') {
            overallStatus = 'warning';
            overallLabel = 'In avviso (ultimo punto)';
        } else if (outOfControlCount > 0) {
            overallStatus = 'warning';
            overallLabel = 'Rientrata (presenti fuori controllo storici)';
        } else {
            overallStatus = 'in_control';
            overallLabel = 'Sotto controllo';
        }
    }

    return {
        limits,
        points: evaluatedPoints,
        count: n,
        obsMean,
        obsStdDev,
        obsCvPerc,
        lastPoint,
        outOfControlCount,
        warningCount,
        overallStatus,
        overallLabel
    };
}

function formatIqcAxisNum(num) {
    if (num === null || num === undefined || !Number.isFinite(num)) return '';
    const abs = Math.abs(num);
    if (abs === 0) return '0';
    if (abs >= 100) return num.toFixed(1);
    if (abs >= 10) return num.toFixed(2);
    if (abs >= 1) return num.toFixed(3);
    return num.toPrecision(3);
}

function renderIqcChartSvg(chart, evaluationInput = null) {
    const ev = evaluationInput || evaluateIqcChart(chart);
    const { limits, points } = ev;
    const W = 840;
    const H = 340;
    const padL = 68;
    const padR = 92;
    const padT = 26;
    const padB = 48;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const allY = [];
    points.forEach(p => { if (p.numericValue !== null) allY.push(p.numericValue); });
    [limits.cl, limits.lwl, limits.uwl, limits.lcl, limits.ucl].forEach(v => {
        if (v !== null && Number.isFinite(v)) allY.push(v);
    });

    if (allY.length === 0) {
        return `
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" class="w-full h-auto bg-white rounded border border-gray-200">
                <rect x="0" y="0" width="${W}" height="${H}" fill="#ffffff"/>
                <text x="${W / 2}" y="${H / 2 - 8}" text-anchor="middle" font-family="Arial, sans-serif" font-size="14" fill="#6b7280">Nessun dato o limite definito per questa carta di controllo</text>
                <text x="${W / 2}" y="${H / 2 + 14}" text-anchor="middle" font-family="Arial, sans-serif" font-size="11" fill="#9ca3af">Aggiungi almeno un punto QC o imposta i limiti della carta</text>
            </svg>
        `;
    }

    let rawMin = Math.min(...allY);
    let rawMax = Math.max(...allY);
    if (Math.abs(rawMax - rawMin) < 1e-9) {
        const delta = Math.max(Math.abs(rawMax) * 0.1, 1);
        rawMin -= delta;
        rawMax += delta;
    }
    const span = rawMax - rawMin;
    const yMin = rawMin - span * 0.12;
    const yMax = rawMax + span * 0.12;

    const mapY = (val) => padT + ((yMax - val) / (yMax - yMin)) * plotH;
    const mapX = (idx) => {
        if (points.length <= 1) return padL + plotW / 2;
        return padL + (idx / (points.length - 1)) * plotW;
    };

    const parts = [];
    parts.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" class="w-full h-auto bg-white rounded border border-gray-200 select-none">`);
    parts.push(`<rect x="0" y="0" width="${W}" height="${H}" fill="#ffffff"/>`);

    // Fasce colorate di controllo
    const drawBand = (yTopVal, yBotVal, fill) => {
        if (yTopVal === null || yBotVal === null) return;
        const yt = Math.max(padT, Math.min(padT + plotH, mapY(yTopVal)));
        const yb = Math.max(padT, Math.min(padT + plotH, mapY(yBotVal)));
        if (yb > yt) {
            parts.push(`<rect x="${padL}" y="${yt.toFixed(1)}" width="${plotW}" height="${(yb - yt).toFixed(1)}" fill="${fill}"/>`);
        }
    };

    // Fascia verde centrale LWL..UWL (o 0..UWL se unilaterale)
    const lowerGreen = limits.lwl !== null ? limits.lwl : yMin;
    if (limits.uwl !== null) {
        drawBand(limits.uwl, lowerGreen, 'rgba(34, 197, 94, 0.08)');
    }
    // Fasce gialle di avviso
    if (limits.uwl !== null && limits.ucl !== null) {
        drawBand(limits.ucl, limits.uwl, 'rgba(245, 158, 11, 0.10)');
    }
    if (limits.lwl !== null && limits.lcl !== null) {
        drawBand(limits.lwl, limits.lcl, 'rgba(245, 158, 11, 0.10)');
    }

    // Griglia Y (5 livelli)
    for (let t = 0; t <= 4; t++) {
        const yVal = yMin + (t / 4) * (yMax - yMin);
        const yPx = mapY(yVal).toFixed(1);
        parts.push(`<line x1="${padL}" y1="${yPx}" x2="${padL + plotW}" y2="${yPx}" stroke="#e5e7eb" stroke-width="1"/>`);
        parts.push(`<text x="${padL - 8}" y="${(Number(yPx) + 3.5).toFixed(1)}" text-anchor="end" font-family="Arial, sans-serif" font-size="10" fill="#6b7280">${escapeHtml(formatIqcAxisNum(yVal))}</text>`);
    }

    // Cornice area grafico
    parts.push(`<rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="none" stroke="#9ca3af" stroke-width="1"/>`);

    // Titolo unità asse Y
    if (chart?.unit) {
        parts.push(`<text x="${padL - 8}" y="${padT - 8}" text-anchor="end" font-family="Arial, sans-serif" font-size="10" font-weight="bold" fill="#374151">${escapeHtml(chart.unit)}</text>`);
    }

    // Linee di riferimento (UCL, UWL, CL, LWL, LCL)
    const drawLimitLine = (val, label, color, dash, width = 1.4) => {
        if (val === null || !Number.isFinite(val)) return;
        const yPx = mapY(val);
        if (yPx < padT - 4 || yPx > padT + plotH + 4) return;
        const dashAttr = dash ? ` stroke-dasharray="${dash}"` : '';
        parts.push(`<line x1="${padL}" y1="${yPx.toFixed(1)}" x2="${padL + plotW}" y2="${yPx.toFixed(1)}" stroke="${color}" stroke-width="${width}"${dashAttr}/>`);
        parts.push(`<text x="${padL + plotW + 6}" y="${(yPx + 3.5).toFixed(1)}" font-family="Arial, sans-serif" font-size="10" font-weight="bold" fill="${color}">${escapeHtml(label)}: ${escapeHtml(formatIqcAxisNum(val))}</text>`);
    };

    drawLimitLine(limits.ucl, 'UCL', '#dc2626', '6,4', 1.6);
    drawLimitLine(limits.uwl, 'UWL', '#d97706', '4,4', 1.3);
    drawLimitLine(limits.cl, 'CL', '#2563eb', '', 1.6);
    drawLimitLine(limits.lwl, 'LWL', '#d97706', '4,4', 1.3);
    drawLimitLine(limits.lcl, 'LCL', '#dc2626', '6,4', 1.6);

    // Spezzata dei punti
    const validCoords = [];
    points.forEach((p, idx) => {
        if (p.numericValue !== null) {
            validCoords.push({ x: mapX(idx), y: mapY(p.numericValue), idx, point: p });
        }
    });

    if (validCoords.length > 1) {
        const polyPts = validCoords.map(c => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
        parts.push(`<polyline fill="none" stroke="#1e3a8a" stroke-width="2" points="${polyPts}"/>`);
    }

    // Etichette asse X (max ~10 etichette leggibili)
    const labelStep = Math.max(1, Math.ceil(points.length / 10));
    points.forEach((p, idx) => {
        if (idx % labelStep === 0 || idx === points.length - 1) {
            const xPx = mapX(idx).toFixed(1);
            const rawDate = String(p.date || `#${idx + 1}`);
            const shortLbl = /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
                ? `${rawDate.slice(8, 10)}/${rawDate.slice(5, 7)}`
                : rawDate.slice(0, 8);
            parts.push(`<line x1="${xPx}" y1="${padT + plotH}" x2="${xPx}" y2="${padT + plotH + 4}" stroke="#6b7280" stroke-width="1"/>`);
            parts.push(`<text x="${xPx}" y="${padT + plotH + 17}" text-anchor="middle" font-family="Arial, sans-serif" font-size="9.5" fill="#4b5563">${escapeHtml(shortLbl)}</text>`);
        }
    });

    // Punti colorati interattivi
    validCoords.forEach(({ x, y, point }) => {
        const color = point.status === 'out_of_control'
            ? '#dc2626'
            : (point.status === 'warning' ? '#d97706' : '#16a34a');
        const statusTxt = point.status === 'out_of_control'
            ? 'FUORI CONTROLLO'
            : (point.status === 'warning' ? 'AVVISO' : 'OK');
        const rulesTxt = point.violatedRules.length > 0 ? ` | ${point.violatedRules.join('; ')}` : '';
        const batchTxt = point.batchRef ? ` | Rif: ${point.batchRef}` : '';
        const tooltip = `${point.date || '-'}: ${point.numericValue} ${chart?.unit || ''} [${statusTxt}]${batchTxt}${rulesTxt}`;
        parts.push(`
            <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.8" fill="${color}" stroke="#ffffff" stroke-width="1.5"
                class="cursor-pointer iqc-svg-point" data-iqc-chart-id="${escapeHtml(chart.id)}" data-iqc-point-id="${escapeHtml(point.id)}">
                <title>${escapeHtml(tooltip)}</title>
            </circle>
        `);
    });

    parts.push('</svg>');
    return parts.join('');
}

function getIqcStatusBadgeHTML(status, label = '') {
    const cfg = {
        in_control: { cls: 'bg-emerald-100 text-emerald-800 border-emerald-200', text: label || 'Sotto controllo' },
        warning: { cls: 'bg-amber-100 text-amber-900 border-amber-200', text: label || 'In avviso' },
        out_of_control: { cls: 'bg-red-100 text-red-800 border-red-200', text: label || 'Fuori controllo' },
        empty: { cls: 'bg-gray-100 text-gray-700 border-gray-200', text: label || 'Nessun dato' }
    }[status] || { cls: 'bg-gray-100 text-gray-700 border-gray-200', text: label || '-' };
    return `<span class="inline-block px-2 py-0.5 text-[11px] font-bold rounded-full border ${cfg.cls}">${escapeHtml(cfg.text)}</span>`;
}

function renderIqcChartsSection() {
    const container = document.getElementById('subcontent-carte-iqc');
    if (!container) return;

    const charts = ensureIqcCharts();
    const methodsLib = appState.libraries?.methods || {};
    const searchQuery = String(appState.ui?.iqcSearch || '').trim().toLowerCase();
    const methodFilter = String(appState.ui?.iqcMethodFilter || 'all');
    const statusFilter = String(appState.ui?.iqcStatusFilter || 'all');

    const evaluations = new Map();
    charts.forEach(c => evaluations.set(c.id, evaluateIqcChart(c)));

    const totalCount = charts.length;
    const okCount = charts.filter(c => evaluations.get(c.id)?.overallStatus === 'in_control').length;
    const warnCount = charts.filter(c => evaluations.get(c.id)?.overallStatus === 'warning').length;
    const failCount = charts.filter(c => evaluations.get(c.id)?.overallStatus === 'out_of_control').length;

    const filtered = charts.filter(c => {
        const ev = evaluations.get(c.id);
        if (methodFilter !== 'all' && c.methodId !== methodFilter) return false;
        if (statusFilter !== 'all' && ev?.overallStatus !== statusFilter) return false;
        if (searchQuery) {
            const mName = c.methodId && methodsLib[c.methodId] ? methodsLib[c.methodId].name : '';
            const hay = `${c.code || ''} ${c.name || ''} ${c.analyte || ''} ${mName}`.toLowerCase();
            if (!hay.includes(searchQuery)) return false;
        }
        return true;
    });

    if (filtered.length > 0 && !filtered.some(c => c.id === appState.ui?.iqcSelectedChartId)) {
        appState.ui.iqcSelectedChartId = filtered[0].id;
    } else if (filtered.length === 0) {
        appState.ui.iqcSelectedChartId = null;
    }

    const activeChart = filtered.find(c => c.id === appState.ui?.iqcSelectedChartId) || null;
    const activeEv = activeChart ? evaluations.get(activeChart.id) : null;

    const methodOptionsHTML = [
        `<option value="all" ${methodFilter === 'all' ? 'selected' : ''}>Tutti i metodi</option>`,
        ...Object.entries(methodsLib).map(([id, m]) =>
            `<option value="${escapeHtml(id)}" ${methodFilter === id ? 'selected' : ''}>${escapeHtml(m?.name || id)}</option>`
        )
    ].join('');

    const listHTML = filtered.length > 0
        ? filtered.map(c => {
            const ev = evaluations.get(c.id);
            const isSelected = activeChart && activeChart.id === c.id;
            const mName = c.methodId && methodsLib[c.methodId] ? methodsLib[c.methodId].name : 'Metodo generico';
            const typeLbl = (IQC_CHART_TYPES[c.chartType] || IQC_CHART_TYPES.shewhart_mean).shortLabel;
            const lastValTxt = ev?.lastPoint?.numericValue !== null && ev?.lastPoint?.numericValue !== undefined
                ? `Ultimo: ${ev.lastPoint.numericValue} ${c.unit || ''} (${ev.lastPoint.date || '-'})`
                : 'Nessun punto registrato';
            return `
                <button type="button" data-iqc-action="select-chart" data-chart-id="${escapeHtml(c.id)}"
                    class="w-full text-left p-3 rounded-lg border transition ${isSelected ? 'bg-indigo-50 border-indigo-400 shadow-sm' : 'bg-white border-gray-200 hover:bg-gray-50'}">
                    <div class="flex items-start justify-between gap-2">
                        <div class="min-w-0">
                            <div class="text-xs font-mono text-indigo-700 font-semibold">${escapeHtml(c.code || 'IQC')} · ${escapeHtml(typeLbl)}</div>
                            <div class="font-bold text-sm text-gray-900 truncate">${escapeHtml(c.name)}</div>
                            <div class="text-xs text-gray-600 truncate">${escapeHtml(mName)}</div>
                        </div>
                        <div class="shrink-0">${getIqcStatusBadgeHTML(ev.overallStatus)}</div>
                    </div>
                    <div class="mt-2 flex items-center justify-between text-[11px] text-gray-500">
                        <span>${escapeHtml(lastValTxt)}</span>
                        <span class="font-semibold">${ev.count} pt.</span>
                    </div>
                </button>
            `;
        }).join('')
        : `<div class="p-6 text-center bg-gray-50 border border-dashed border-gray-300 rounded-lg text-sm text-gray-500">
               Nessuna carta trovata con i filtri correnti.<br>
               <button type="button" data-iqc-action="new-chart" class="mt-2 text-indigo-600 font-semibold hover:underline">+ Crea la prima Carta di Controllo IQC</button>
           </div>`;

    let detailHTML = `
        <div class="p-8 text-center bg-gray-50 border border-dashed border-gray-300 rounded-lg text-sm text-gray-500">
            Seleziona una Carta di Controllo dall'elenco a sinistra oppure creane una nuova per iniziare il monitoraggio IQC offline.
        </div>
    `;

    if (activeChart && activeEv) {
        const lim = activeEv.limits;
        const mName = activeChart.methodId && methodsLib[activeChart.methodId] ? methodsLib[activeChart.methodId].name : 'Nessun metodo collegato';
        const typeCfg = IQC_CHART_TYPES[activeChart.chartType] || IQC_CHART_TYPES.shewhart_mean;
        const unit = activeChart.unit || '';
        const fmt = (v) => (v !== null && v !== undefined && Number.isFinite(v)) ? `${formatIqcAxisNum(v)}${unit ? ' ' + unit : ''}` : 'N/D';
        const fmtNum = (v) => (v !== null && v !== undefined && Number.isFinite(v)) ? formatIqcAxisNum(v) : '-';

        const rowsHTML = activeEv.points.length > 0
            ? [...activeEv.points].reverse().map((pt, revIdx) => {
                const origIdx = activeEv.points.length - revIdx;
                const rowCls = pt.status === 'out_of_control' ? 'bg-red-50' : (pt.status === 'warning' ? 'bg-amber-50' : '');
                const rulesTxt = pt.violatedRules.length > 0 ? pt.violatedRules.join(' · ') : 'Conforme';
                return `
                    <tr class="border-t border-gray-200 ${rowCls}">
                        <td class="p-2 font-mono text-xs text-gray-500">${origIdx}</td>
                        <td class="p-2 text-xs whitespace-nowrap">${escapeHtml(pt.date || '-')}</td>
                        <td class="p-2 text-xs font-mono font-bold text-gray-900">${pt.numericValue !== null ? escapeHtml(`${pt.numericValue} ${unit}`) : '-'}</td>
                        <td class="p-2 text-xs text-gray-700">${escapeHtml(pt.batchRef || '-')}</td>
                        <td class="p-2 text-xs text-gray-700">${escapeHtml(pt.operator || '-')}</td>
                        <td class="p-2 text-xs">${getIqcStatusBadgeHTML(pt.status)}</td>
                        <td class="p-2 text-xs text-gray-700">${escapeHtml(rulesTxt)}${pt.note ? ` <span class="text-gray-500 italic">(${escapeHtml(pt.note)})</span>` : ''}</td>
                        <td class="p-2 text-xs text-right whitespace-nowrap space-x-1">
                            <button type="button" data-iqc-action="edit-point" data-chart-id="${escapeHtml(activeChart.id)}" data-point-id="${escapeHtml(pt.id)}" class="px-2 py-0.5 rounded bg-yellow-100 text-yellow-800 font-semibold hover:bg-yellow-200">Modifica</button>
                            <button type="button" data-iqc-action="delete-point" data-chart-id="${escapeHtml(activeChart.id)}" data-point-id="${escapeHtml(pt.id)}" class="px-2 py-0.5 rounded bg-red-100 text-red-800 font-semibold hover:bg-red-200">Elimina</button>
                        </td>
                    </tr>
                `;
            }).join('')
            : `<tr><td colspan="8" class="p-4 text-center text-xs text-gray-500 italic">Nessun punto registrato. Clicca su "+ Aggiungi Punto QC" o usa il pulsante "Registra in Carta IQC" dai risultati dei campioni.</td></tr>`;

        detailHTML = `
            <div class="bg-white border border-gray-200 rounded-lg shadow-sm p-4 space-y-4">
                <div class="flex flex-wrap items-start justify-between gap-3 border-b pb-3">
                    <div>
                        <div class="flex flex-wrap items-center gap-2">
                            <span class="px-2 py-0.5 bg-indigo-100 text-indigo-800 font-mono text-xs font-bold rounded">${escapeHtml(activeChart.code || 'IQC')}</span>
                            <span class="text-xs text-gray-600 font-medium">${escapeHtml(typeCfg.label)}</span>
                            ${getIqcStatusBadgeHTML(activeEv.overallStatus, activeEv.overallLabel)}
                        </div>
                        <h4 class="text-lg font-bold text-gray-900 mt-1">${escapeHtml(activeChart.name)}</h4>
                        <div class="text-xs text-gray-600">
                            <strong>Metodo:</strong> ${escapeHtml(mName)}
                            ${activeChart.analyte ? ` · <strong>Analita / Matrice:</strong> ${escapeHtml(activeChart.analyte)}` : ''}
                        </div>
                    </div>
                    <div class="flex flex-wrap gap-1.5">
                        <button type="button" data-iqc-action="add-point" data-chart-id="${escapeHtml(activeChart.id)}" class="bg-indigo-600 text-white text-xs font-semibold py-1.5 px-3 rounded hover:bg-indigo-700">+ Aggiungi Punto QC</button>
                        <button type="button" data-iqc-action="edit-chart" data-chart-id="${escapeHtml(activeChart.id)}" class="bg-yellow-100 text-yellow-900 text-xs font-semibold py-1.5 px-2.5 rounded hover:bg-yellow-200">Modifica Carta</button>
                        <button type="button" data-iqc-action="export-svg" data-chart-id="${escapeHtml(activeChart.id)}" class="bg-gray-100 text-gray-800 text-xs font-semibold py-1.5 px-2.5 rounded border hover:bg-gray-200">SVG</button>
                        <button type="button" data-iqc-action="export-excel" data-chart-id="${escapeHtml(activeChart.id)}" class="bg-emerald-100 text-emerald-900 text-xs font-semibold py-1.5 px-2.5 rounded border border-emerald-200 hover:bg-emerald-200">Excel</button>
                        <button type="button" data-iqc-action="export-pdf" data-chart-id="${escapeHtml(activeChart.id)}" class="bg-red-100 text-red-900 text-xs font-semibold py-1.5 px-2.5 rounded border border-red-200 hover:bg-red-200">PDF</button>
                        <button type="button" data-iqc-action="delete-chart" data-chart-id="${escapeHtml(activeChart.id)}" class="bg-red-50 text-red-700 text-xs font-semibold py-1.5 px-2.5 rounded border border-red-200 hover:bg-red-100">Elimina</button>
                    </div>
                </div>

                <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-xs">
                    <div class="p-2 bg-gray-50 border rounded"><div class="text-gray-500">Punti</div><div class="font-bold text-gray-900 font-mono">${activeEv.count}</div></div>
                    <div class="p-2 bg-gray-50 border rounded"><div class="text-gray-500">Media oss.</div><div class="font-bold text-gray-900 font-mono">${fmtNum(activeEv.obsMean)}</div></div>
                    <div class="p-2 bg-gray-50 border rounded"><div class="text-gray-500">Dev.St (s) / CV%</div><div class="font-bold text-gray-900 font-mono">${fmtNum(activeEv.obsStdDev)}${activeEv.obsCvPerc !== null ? ` (${activeEv.obsCvPerc.toFixed(1)}%)` : ''}</div></div>
                    <div class="p-2 bg-blue-50 border border-blue-200 rounded"><div class="text-blue-700">Centrale (CL)</div><div class="font-bold text-blue-950 font-mono">${fmt(lim.cl)}</div></div>
                    <div class="p-2 bg-amber-50 border border-amber-200 rounded"><div class="text-amber-800">Avviso (LWL / UWL)</div><div class="font-bold text-amber-950 font-mono">${fmtNum(lim.lwl)} / ${fmtNum(lim.uwl)}</div></div>
                    <div class="p-2 bg-red-50 border border-red-200 rounded"><div class="text-red-800">Azione (LCL / UCL)</div><div class="font-bold text-red-950 font-mono">${fmtNum(lim.lcl)} / ${fmtNum(lim.ucl)}</div></div>
                </div>

                <div id="iqc-svg-wrapper">
                    ${renderIqcChartSvg(activeChart, activeEv)}
                </div>

                <div class="flex flex-wrap items-center justify-between gap-2 text-[11px] text-gray-600 bg-gray-50 px-3 py-2 rounded border">
                    <div class="flex flex-wrap gap-3">
                        <span><span class="inline-block w-2.5 h-2.5 rounded-full bg-green-600 mr-1"></span>Sotto controllo</span>
                        <span><span class="inline-block w-2.5 h-2.5 rounded-full bg-amber-500 mr-1"></span>Avviso (2s–3s / 7 punti stesso lato / trend 6)</span>
                        <span><span class="inline-block w-2.5 h-2.5 rounded-full bg-red-600 mr-1"></span>Fuori controllo (&gt; 3s o 2 punti consecutivi oltre 2s)</span>
                    </div>
                    <span>Clicca su un punto del grafico per modificarlo.</span>
                </div>

                ${activeChart.notes ? `<div class="text-xs text-gray-700 bg-indigo-50/60 border border-indigo-100 rounded p-2"><strong>Note carta:</strong> ${escapeHtml(activeChart.notes)}</div>` : ''}

                <div class="overflow-x-auto border rounded-lg">
                    <table class="w-full text-left border-collapse">
                        <thead class="bg-gray-100 text-xs text-gray-700">
                            <tr>
                                <th class="p-2">#</th>
                                <th class="p-2">Data</th>
                                <th class="p-2">Valore</th>
                                <th class="p-2">Lotto / Batch QC</th>
                                <th class="p-2">Operatore</th>
                                <th class="p-2">Esito</th>
                                <th class="p-2">Regole / Note</th>
                                <th class="p-2 text-right">Azioni</th>
                            </tr>
                        </thead>
                        <tbody>${rowsHTML}</tbody>
                    </table>
                </div>
            </div>
        `;
    }

    container.innerHTML = `
        <div class="space-y-5">
            <div class="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h3 class="text-xl font-semibold text-gray-800">Carte di Controllo Interno Qualità (IQC — Offline)</h3>
                    <p class="text-xs text-gray-600 mt-0.5">Le carte e tutti i punti registrati sono salvati automaticamente nell'Archivio Unico insieme a Librerie e Atlante Tarature.</p>
                </div>
                <button type="button" data-iqc-action="new-chart" class="bg-indigo-600 text-white text-sm font-semibold py-2 px-4 rounded-lg shadow-sm hover:bg-indigo-700">+ Nuova Carta IQC</button>
            </div>

            <div class="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                <div class="p-3 bg-gray-50 border rounded-lg"><div class="text-gray-500">Carte Totali</div><div class="text-xl font-bold text-gray-900 mt-0.5">${totalCount}</div></div>
                <div class="p-3 bg-emerald-50 border border-emerald-200 rounded-lg"><div class="text-emerald-700">Sotto Controllo</div><div class="text-xl font-bold text-emerald-900 mt-0.5">${okCount}</div></div>
                <div class="p-3 bg-amber-50 border border-amber-200 rounded-lg"><div class="text-amber-800">In Avviso</div><div class="text-xl font-bold text-amber-900 mt-0.5">${warnCount}</div></div>
                <div class="p-3 bg-red-50 border border-red-200 rounded-lg"><div class="text-red-800">Fuori Controllo</div><div class="text-xl font-bold text-red-900 mt-0.5">${failCount}</div></div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-3 gap-3 p-3 bg-gray-50 border rounded-lg">
                <div>
                    <label for="iqc-filter-search" class="block text-xs font-medium text-gray-700">Cerca per codice, titolo o analita</label>
                    <input type="text" id="iqc-filter-search" class="mt-1 w-full p-2 border border-gray-300 rounded text-sm bg-white" value="${escapeHtml(appState.ui?.iqcSearch || '')}" placeholder="Es: Cromo VI, Recupero, IQC...">
                </div>
                <div>
                    <label for="iqc-filter-method" class="block text-xs font-medium text-gray-700">Filtra per metodo</label>
                    <select id="iqc-filter-method" class="mt-1 w-full p-2 border border-gray-300 rounded text-sm bg-white">${methodOptionsHTML}</select>
                </div>
                <div>
                    <label for="iqc-filter-status" class="block text-xs font-medium text-gray-700">Filtra per stato</label>
                    <select id="iqc-filter-status" class="mt-1 w-full p-2 border border-gray-300 rounded text-sm bg-white">
                        <option value="all" ${statusFilter === 'all' ? 'selected' : ''}>Tutti gli stati</option>
                        <option value="in_control" ${statusFilter === 'in_control' ? 'selected' : ''}>Sotto controllo</option>
                        <option value="warning" ${statusFilter === 'warning' ? 'selected' : ''}>In avviso</option>
                        <option value="out_of_control" ${statusFilter === 'out_of_control' ? 'selected' : ''}>Fuori controllo</option>
                        <option value="empty" ${statusFilter === 'empty' ? 'selected' : ''}>Senza punti</option>
                    </select>
                </div>
            </div>

            <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                <div class="lg:col-span-4 space-y-2 max-h-[650px] overflow-y-auto pr-1">${listHTML}</div>
                <div class="lg:col-span-8">${detailHTML}</div>
            </div>
        </div>
    `;
}

async function openIqcChartModal(existingChart = null) {
    const charts = ensureIqcCharts();
    const methodsLib = appState.libraries?.methods || {};
    const c = existingChart || {
        code: `IQC-${String(charts.length + 1).padStart(2, '0')}`,
        name: '',
        methodId: appState.project?.method || '',
        analyte: appState.project?.component || '',
        chartType: 'recovery',
        unit: '%',
        limitMode: 'custom',
        targetCenter: 100,
        sigmaRef: null,
        lwl: 85,
        uwl: 115,
        lcl: 80,
        ucl: 120,
        activeRules: { nelson1: true, nelson2: true, nelson3: true },
        notes: ''
    };

    const typeOpts = Object.entries(IQC_CHART_TYPES).map(([k, cfg]) =>
        `<option value="${k}" ${c.chartType === k ? 'selected' : ''}>${escapeHtml(cfg.label)}</option>`
    ).join('');
    const methodOpts = [
        '<option value="">-- Nessun metodo collegato --</option>',
        ...Object.entries(methodsLib).map(([id, m]) =>
            `<option value="${escapeHtml(id)}" ${c.methodId === id ? 'selected' : ''}>${escapeHtml(m?.name || id)}</option>`
        )
    ].join('');

    const hasEnoughPoints = Boolean(existingChart && Array.isArray(existingChart.points) && existingChart.points.length >= 3);
    let savedPayload = null;

    const confirmed = await formModal.show({
        title: existingChart ? `Modifica Carta IQC — ${existingChart.name}` : 'Nuova Carta di Controllo IQC',
        wide: true,
        bodyHTML: `
            <div class="space-y-4">
                <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                        <label for="iqc-f-code" class="block text-xs font-medium text-gray-700">Codice Univoco *</label>
                        <input type="text" id="iqc-f-code" class="mt-1 w-full p-2 border border-gray-300 rounded text-sm" value="${escapeHtml(c.code || '')}" placeholder="Es: IQC-CR6-REC">
                    </div>
                    <div class="md:col-span-2">
                        <label for="iqc-f-name" class="block text-xs font-medium text-gray-700">Nome Carta di Controllo *</label>
                        <input type="text" id="iqc-f-name" class="mt-1 w-full p-2 border border-gray-300 rounded text-sm" value="${escapeHtml(c.name || '')}" placeholder="Es: Cromo VI — Recupero % QC 5 µg/L">
                    </div>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
                    <div>
                        <label for="iqc-f-type" class="block text-xs font-medium text-gray-700">Tipologia Carta *</label>
                        <select id="iqc-f-type" class="mt-1 w-full p-2 border border-gray-300 rounded text-sm bg-white">${typeOpts}</select>
                    </div>
                    <div>
                        <label for="iqc-f-method" class="block text-xs font-medium text-gray-700">Metodo Collegato</label>
                        <select id="iqc-f-method" class="mt-1 w-full p-2 border border-gray-300 rounded text-sm bg-white">${methodOpts}</select>
                    </div>
                    <div>
                        <button type="button" id="iqc-btn-prefill-method" class="w-full py-2 px-3 bg-indigo-50 text-indigo-800 border border-indigo-200 rounded text-xs font-semibold hover:bg-indigo-100">
                            Precompila limiti dal Metodo
                        </button>
                    </div>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div class="md:col-span-2">
                        <label for="iqc-f-analyte" class="block text-xs font-medium text-gray-700">Analita / Matrice / Livello QC</label>
                        <input type="text" id="iqc-f-analyte" class="mt-1 w-full p-2 border border-gray-300 rounded text-sm" value="${escapeHtml(c.analyte || '')}" placeholder="Es: Cromo VI (acque sotterranee, QC 5 µg/L)">
                    </div>
                    <div>
                        <label for="iqc-f-unit" class="block text-xs font-medium text-gray-700">Unità di misura</label>
                        <input type="text" id="iqc-f-unit" class="mt-1 w-full p-2 border border-gray-300 rounded text-sm" value="${escapeHtml(c.unit ?? '')}" placeholder="%, µg/L, mg/L">
                    </div>
                </div>

                <div class="p-3 bg-indigo-50 border border-indigo-200 rounded-md space-y-3">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <label for="iqc-f-mode" class="block text-xs font-semibold text-indigo-900 uppercase">Modalità di Definizione Limiti</label>
                            <select id="iqc-f-mode" class="mt-1 p-2 border border-gray-300 rounded text-sm bg-white">
                                <option value="statistical" ${c.limitMode === 'statistical' ? 'selected' : ''}>Limiti statistici Shewhart (CL ± 2s / ± 3s)</option>
                                <option value="custom" ${c.limitMode !== 'statistical' ? 'selected' : ''}>Limiti personalizzati / da metodo (LWL, UWL, LCL, UCL)</option>
                            </select>
                        </div>
                        ${hasEnoughPoints ? `
                            <button type="button" id="iqc-btn-calc-stats" class="py-1.5 px-3 bg-white border border-indigo-300 text-indigo-800 rounded text-xs font-semibold hover:bg-indigo-100">
                                Calcola CL e s dai ${existingChart.points.length} punti esistenti
                            </button>
                        ` : ''}
                    </div>

                    <div id="iqc-stat-wrap" class="grid grid-cols-1 md:grid-cols-2 gap-3 ${c.limitMode === 'statistical' ? '' : 'hidden'}">
                        <div>
                            <label for="iqc-f-cl-stat" class="block text-xs font-medium text-gray-700">Linea Centrale CL (Media storica / Target) *</label>
                            <input type="number" step="any" id="iqc-f-cl-stat" class="mt-1 w-full p-2 border border-gray-300 rounded text-sm bg-white" value="${c.targetCenter ?? ''}">
                        </div>
                        <div>
                            <label for="iqc-f-sigma" class="block text-xs font-medium text-gray-700">Deviazione Standard di riferimento s *</label>
                            <input type="number" step="any" id="iqc-f-sigma" class="mt-1 w-full p-2 border border-gray-300 rounded text-sm bg-white" value="${c.sigmaRef ?? ''}" placeholder="Es: 2.5">
                        </div>
                    </div>

                    <div id="iqc-custom-wrap" class="grid grid-cols-2 md:grid-cols-5 gap-2 ${c.limitMode !== 'statistical' ? '' : 'hidden'}">
                        <div>
                            <label for="iqc-f-lcl" class="block text-xs font-medium text-red-800">LCL (-3s / min)</label>
                            <input type="number" step="any" id="iqc-f-lcl" class="mt-1 w-full p-2 border border-gray-300 rounded text-sm bg-white" value="${c.lcl ?? ''}">
                        </div>
                        <div>
                            <label for="iqc-f-lwl" class="block text-xs font-medium text-amber-800">LWL (-2s / avv.)</label>
                            <input type="number" step="any" id="iqc-f-lwl" class="mt-1 w-full p-2 border border-gray-300 rounded text-sm bg-white" value="${c.lwl ?? ''}">
                        </div>
                        <div>
                            <label for="iqc-f-cl-cust" class="block text-xs font-medium text-blue-800">CL (Centrale)</label>
                            <input type="number" step="any" id="iqc-f-cl-cust" class="mt-1 w-full p-2 border border-gray-300 rounded text-sm bg-white" value="${c.targetCenter ?? ''}">
                        </div>
                        <div>
                            <label for="iqc-f-uwl" class="block text-xs font-medium text-amber-800">UWL (+2s / avv.)</label>
                            <input type="number" step="any" id="iqc-f-uwl" class="mt-1 w-full p-2 border border-gray-300 rounded text-sm bg-white" value="${c.uwl ?? ''}">
                        </div>
                        <div>
                            <label for="iqc-f-ucl" class="block text-xs font-medium text-red-800">UCL (+3s / max)</label>
                            <input type="number" step="any" id="iqc-f-ucl" class="mt-1 w-full p-2 border border-gray-300 rounded text-sm bg-white" value="${c.ucl ?? ''}">
                        </div>
                    </div>

                    <div class="pt-2 border-t border-indigo-200 flex flex-wrap gap-4 text-xs text-gray-800">
                        <label class="flex items-center gap-1.5 cursor-pointer"><input type="checkbox" id="iqc-r-1" ${c.activeRules?.nelson1 !== false ? 'checked' : ''}><span>Regola 1: oltre LCL/UCL (±3s)</span></label>
                        <label class="flex items-center gap-1.5 cursor-pointer"><input type="checkbox" id="iqc-r-2" ${c.activeRules?.nelson2 !== false ? 'checked' : ''}><span>Regola 2: 2 punti consecutivi oltre ±2s</span></label>
                        <label class="flex items-center gap-1.5 cursor-pointer"><input type="checkbox" id="iqc-r-3" ${c.activeRules?.nelson3 !== false ? 'checked' : ''}><span>Regola 3: 7 stesso lato CL / Trend 6</span></label>
                    </div>
                </div>

                <div>
                    <label for="iqc-f-notes" class="block text-xs font-medium text-gray-700">Note operative</label>
                    <input type="text" id="iqc-f-notes" class="mt-1 w-full p-2 border border-gray-300 rounded text-sm" value="${escapeHtml(c.notes || '')}" placeholder="Es: Soluzione QC preparata da CRM indipendente">
                </div>
            </div>
        `,
        onOpen: (modalBody) => {
            const modeSel = modalBody.querySelector('#iqc-f-mode');
            const statWrap = modalBody.querySelector('#iqc-stat-wrap');
            const custWrap = modalBody.querySelector('#iqc-custom-wrap');
            const typeSel = modalBody.querySelector('#iqc-f-type');
            const methodSel = modalBody.querySelector('#iqc-f-method');

            const toggleMode = () => {
                const isStat = modeSel.value === 'statistical';
                statWrap.classList.toggle('hidden', !isStat);
                custWrap.classList.toggle('hidden', isStat);
            };
            modeSel.addEventListener('change', toggleMode);

            const prefillBtn = modalBody.querySelector('#iqc-btn-prefill-method');
            if (prefillBtn) {
                prefillBtn.addEventListener('click', () => {
                    const mId = methodSel.value;
                    const mObj = mId ? methodsLib[mId] : null;
                    if (!mObj) {
                        showToast('Seleziona prima un metodo dalla Libreria.', 'warning');
                        return;
                    }
                    const perf = typeof getMethodPerformance === 'function' ? getMethodPerformance(mId, mObj) : null;
                    const cType = typeSel.value;
                    const unitInput = modalBody.querySelector('#iqc-f-unit');
                    const nameInput = modalBody.querySelector('#iqc-f-name');
                    const analyteInput = modalBody.querySelector('#iqc-f-analyte');

                    if (!analyteInput.value.trim()) analyteInput.value = mObj.name || mId;
                    if (cType === 'recovery') {
                        unitInput.value = '%';
                        modeSel.value = 'custom';
                        toggleMode();
                        const rMin = perf?.recoveryMin ?? 80;
                        const rMax = perf?.recoveryMax ?? 120;
                        const halfBand = (rMax - rMin) / 2;
                        const center = (rMax + rMin) / 2;
                        modalBody.querySelector('#iqc-f-cl-cust').value = center;
                        modalBody.querySelector('#iqc-f-lcl').value = rMin;
                        modalBody.querySelector('#iqc-f-ucl').value = rMax;
                        modalBody.querySelector('#iqc-f-lwl').value = (center - halfBand * 0.75).toFixed(1);
                        modalBody.querySelector('#iqc-f-uwl').value = (center + halfBand * 0.75).toFixed(1);
                        if (!nameInput.value.trim()) nameInput.value = `${mObj.name} — Carta Recupero %`;
                    } else if (cType === 'rsd') {
                        unitInput.value = '%';
                        modeSel.value = 'custom';
                        toggleMode();
                        const cvMax = perf?.cvMax ?? mObj.cv_perc ?? 10;
                        modalBody.querySelector('#iqc-f-cl-cust').value = (cvMax * 0.5).toFixed(2);
                        modalBody.querySelector('#iqc-f-lcl').value = '';
                        modalBody.querySelector('#iqc-f-lwl').value = '';
                        modalBody.querySelector('#iqc-f-uwl').value = (cvMax * 0.75).toFixed(2);
                        modalBody.querySelector('#iqc-f-ucl').value = cvMax;
                        if (!nameInput.value.trim()) nameInput.value = `${mObj.name} — Carta Precisione CV%`;
                    } else if (cType === 'blank') {
                        unitInput.value = perf?.limitUnit || 'µg/L';
                        modeSel.value = 'custom';
                        toggleMode();
                        const loqMax = perf?.loqMax ?? '';
                        modalBody.querySelector('#iqc-f-cl-cust').value = 0;
                        modalBody.querySelector('#iqc-f-lcl').value = '';
                        modalBody.querySelector('#iqc-f-lwl').value = '';
                        modalBody.querySelector('#iqc-f-uwl').value = loqMax !== '' ? (Number(loqMax) * 0.75).toPrecision(3) : '';
                        modalBody.querySelector('#iqc-f-ucl').value = loqMax;
                        if (!nameInput.value.trim()) nameInput.value = `${mObj.name} — Carta Bianchi / LOQ`;
                    } else {
                        unitInput.value = perf?.limitUnit || 'µg/L';
                        if (!nameInput.value.trim()) nameInput.value = `${mObj.name} — Carta X (QC)`;
                    }
                    showToast('Valori precompilati dai criteri del metodo selezionato.', 'success');
                });
            }

            const calcBtn = modalBody.querySelector('#iqc-btn-calc-stats');
            if (calcBtn && existingChart) {
                calcBtn.addEventListener('click', () => {
                    const vals = (existingChart.points || []).map(p => parseIqcNumber(p.value)).filter(v => v !== null);
                    if (vals.length < 3) {
                        showToast('Servono almeno 3 punti nella serie per calcolare Media e s.', 'warning');
                        return;
                    }
                    const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
                    const sd = Math.sqrt(vals.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / (vals.length - 1));
                    modeSel.value = 'statistical';
                    toggleMode();
                    modalBody.querySelector('#iqc-f-cl-stat').value = Number(mean.toPrecision(5));
                    modalBody.querySelector('#iqc-f-sigma').value = Number(sd.toPrecision(4));
                    showToast(`Media (${formatIqcAxisNum(mean)}) e s (${formatIqcAxisNum(sd)}) calcolate su ${vals.length} punti.`, 'success');
                });
            }
        },
        onConfirmValidate: (modalBody) => {
            const code = modalBody.querySelector('#iqc-f-code').value.trim();
            const name = modalBody.querySelector('#iqc-f-name').value.trim();
            if (!code || !name) {
                showToast('Inserisci Codice Univoco e Nome della Carta IQC.', 'warning');
                return false;
            }
            const limitMode = modalBody.querySelector('#iqc-f-mode').value === 'statistical' ? 'statistical' : 'custom';
            const clStat = parseIqcNumber(modalBody.querySelector('#iqc-f-cl-stat').value);
            const sigmaRef = parseIqcNumber(modalBody.querySelector('#iqc-f-sigma').value);
            const clCust = parseIqcNumber(modalBody.querySelector('#iqc-f-cl-cust').value);
            const lcl = parseIqcNumber(modalBody.querySelector('#iqc-f-lcl').value);
            const lwl = parseIqcNumber(modalBody.querySelector('#iqc-f-lwl').value);
            const uwl = parseIqcNumber(modalBody.querySelector('#iqc-f-uwl').value);
            const ucl = parseIqcNumber(modalBody.querySelector('#iqc-f-ucl').value);

            if (limitMode === 'statistical' && (clStat === null || sigmaRef === null || sigmaRef <= 0)) {
                showToast('Per la modalità statistica inserisci Linea Centrale (CL) e Deviazione Standard s > 0.', 'warning');
                return false;
            }
            if (limitMode === 'custom' && clCust === null && ucl === null && lcl === null) {
                showToast('Inserisci almeno la Linea Centrale (CL) o un limite di azione (LCL/UCL).', 'warning');
                return false;
            }

            savedPayload = {
                code,
                name,
                chartType: modalBody.querySelector('#iqc-f-type').value || 'shewhart_mean',
                methodId: modalBody.querySelector('#iqc-f-method').value || '',
                analyte: modalBody.querySelector('#iqc-f-analyte').value.trim(),
                unit: modalBody.querySelector('#iqc-f-unit').value.trim(),
                limitMode,
                targetCenter: limitMode === 'statistical' ? clStat : clCust,
                sigmaRef: limitMode === 'statistical' ? sigmaRef : null,
                lcl: limitMode === 'statistical' ? null : lcl,
                lwl: limitMode === 'statistical' ? null : lwl,
                uwl: limitMode === 'statistical' ? null : uwl,
                ucl: limitMode === 'statistical' ? null : ucl,
                activeRules: {
                    nelson1: modalBody.querySelector('#iqc-r-1').checked,
                    nelson2: modalBody.querySelector('#iqc-r-2').checked,
                    nelson3: modalBody.querySelector('#iqc-r-3').checked
                },
                notes: modalBody.querySelector('#iqc-f-notes').value.trim()
            };
            return true;
        },
        buttons: [
            { text: 'Annulla', isConfirm: false, class: secondaryBtnClass },
            { text: existingChart ? 'Salva Modifiche' : 'Crea Carta IQC', isConfirm: true, class: primaryBtnClass }
        ]
    });

    if (!confirmed || !savedPayload) return null;

    const nowIso = new Date().toISOString();
    let targetChart = existingChart;
    if (existingChart) {
        Object.assign(existingChart, savedPayload, { updatedAt: nowIso });
    } else {
        targetChart = {
            id: generateIqcId('iqc'),
            ...savedPayload,
            points: [],
            createdAt: nowIso,
            updatedAt: nowIso
        };
        charts.push(targetChart);
    }

    appState.ui.iqcSelectedChartId = targetChart.id;
    updateLibraryRevision();
    render();
    showToast(existingChart ? `Carta "${targetChart.name}" aggiornata.` : `Carta "${targetChart.name}" creata e salvata nell'Archivio Unico.`, 'success');
    return targetChart;
}

async function openIqcPointModal(chartId, existingPoint = null, prefill = null) {
    const charts = ensureIqcCharts();
    const chart = charts.find(c => c.id === chartId);
    if (!chart) return null;

    const todayIso = new Date().toISOString().slice(0, 10);
    const defaultOperator = typeof getCurrentOperatorLabel === 'function' ? getCurrentOperatorLabel() : '';
    const pt = existingPoint || {
        date: prefill?.date || todayIso,
        value: prefill?.value ?? '',
        batchRef: prefill?.batchRef || '',
        operator: prefill?.operator || defaultOperator,
        note: prefill?.note || ''
    };

    let savedPoint = null;
    const confirmed = await formModal.show({
        title: existingPoint ? `Modifica Punto QC — ${chart.name}` : `Nuovo Punto QC — ${chart.name}`,
        bodyHTML: `
            <div class="space-y-3">
                <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                        <label for="iqc-pt-date" class="block text-xs font-medium text-gray-700">Data *</label>
                        <input type="date" id="iqc-pt-date" class="mt-1 w-full p-2 border border-gray-300 rounded text-sm" value="${escapeHtml(pt.date || todayIso)}">
                    </div>
                    <div>
                        <label for="iqc-pt-value" class="block text-xs font-medium text-gray-700">Valore Rilevato ${chart.unit ? `(${escapeHtml(chart.unit)})` : ''} *</label>
                        <input type="number" step="any" id="iqc-pt-value" class="mt-1 w-full p-2 border border-gray-300 rounded text-sm font-mono" value="${pt.value ?? ''}" placeholder="Es: 98.5">
                    </div>
                </div>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                        <label for="iqc-pt-batch" class="block text-xs font-medium text-gray-700">Lotto / Campione / Sequenza</label>
                        <input type="text" id="iqc-pt-batch" class="mt-1 w-full p-2 border border-gray-300 rounded text-sm" value="${escapeHtml(pt.batchRef || '')}" placeholder="Es: SEQ-2026-12-27">
                    </div>
                    <div>
                        <label for="iqc-pt-op" class="block text-xs font-medium text-gray-700">Operatore</label>
                        <input type="text" id="iqc-pt-op" class="mt-1 w-full p-2 border border-gray-300 rounded text-sm" value="${escapeHtml(pt.operator || '')}" placeholder="Iniziali / Nome">
                    </div>
                </div>
                <div>
                    <label for="iqc-pt-note" class="block text-xs font-medium text-gray-700">Nota / Azione Correttiva</label>
                    <input type="text" id="iqc-pt-note" class="mt-1 w-full p-2 border border-gray-300 rounded text-sm" value="${escapeHtml(pt.note || '')}" placeholder="Opzionale">
                </div>
            </div>
        `,
        onConfirmValidate: (modalBody) => {
            const date = modalBody.querySelector('#iqc-pt-date').value.trim();
            const value = parseIqcNumber(modalBody.querySelector('#iqc-pt-value').value);
            if (!date || value === null) {
                showToast('Inserisci Data e Valore numerico valido.', 'warning');
                return false;
            }
            savedPoint = {
                date,
                value,
                batchRef: modalBody.querySelector('#iqc-pt-batch').value.trim(),
                operator: modalBody.querySelector('#iqc-pt-op').value.trim(),
                note: modalBody.querySelector('#iqc-pt-note').value.trim()
            };
            return true;
        },
        buttons: [
            { text: 'Annulla', isConfirm: false, class: secondaryBtnClass },
            { text: existingPoint ? 'Salva Punto' : 'Registra Punto QC', isConfirm: true, class: primaryBtnClass }
        ]
    });

    if (!confirmed || !savedPoint) return null;

    const nowIso = new Date().toISOString();
    if (!Array.isArray(chart.points)) chart.points = [];
    if (existingPoint) {
        Object.assign(existingPoint, savedPoint, { updatedAt: nowIso });
    } else {
        chart.points.push({
            id: generateIqcId('iqcpt'),
            ...savedPoint,
            createdAt: nowIso,
            updatedAt: nowIso
        });
    }
    chart.points = sortIqcPointsChronologically(chart.points);
    chart.updatedAt = nowIso;

    updateLibraryRevision();
    render();
    showToast(existingPoint ? 'Punto QC aggiornato.' : `Punto QC registrato nella carta "${chart.name}".`, 'success');
    return true;
}

async function openIqcPointFromSampleModal(sampleId) {
    const charts = ensureIqcCharts();
    const sample = (appState.samples || []).find(s => s.id == sampleId);
    const stats = appState.results?.[sampleId]?.statistics;
    if (!sample || !stats) {
        showToast('Esegui prima l\'analisi statistica del campione.', 'warning');
        return;
    }
    if (charts.length === 0) {
        const createFirst = await choiceModal.show({
            title: 'Nessuna Carta IQC presente',
            message: 'Non esistono ancora Carte di Controllo IQC in libreria. Vuoi crearne una ora?',
            buttons: [
                { text: 'Annulla', value: false, class: secondaryBtnClass },
                { text: 'Crea Nuova Carta', value: true, class: primaryBtnClass }
            ]
        });
        if (createFirst) {
            const created = await openIqcChartModal(null);
            if (!created) return;
        } else {
            return;
        }
    }

    const activeMethodId = appState.project?.method || '';
    const sortedCharts = [...ensureIqcCharts()].sort((a, b) => {
        const aMatch = a.methodId === activeMethodId ? 0 : 1;
        const bMatch = b.methodId === activeMethodId ? 0 : 1;
        return aMatch - bMatch;
    });

    const getSuggestedValueForChart = (ch) => {
        if (!ch) return stats.mean;
        if (ch.chartType === 'recovery' && stats.recovery !== null && Number.isFinite(stats.recovery)) {
            return Number(stats.recovery.toFixed(3));
        }
        if (ch.chartType === 'rsd' && Number.isFinite(stats.cv_percent)) {
            return Number(stats.cv_percent.toFixed(3));
        }
        return Number.isFinite(stats.mean) ? Number(stats.mean.toPrecision(5)) : '';
    };

    const optsHTML = sortedCharts.map(ch =>
        `<option value="${escapeHtml(ch.id)}">${escapeHtml(ch.code || 'IQC')} — ${escapeHtml(ch.name)} (${escapeHtml((IQC_CHART_TYPES[ch.chartType] || IQC_CHART_TYPES.shewhart_mean).shortLabel)})</option>`
    ).join('');

    let chosenChartId = sortedCharts[0]?.id;
    let chosenVal = getSuggestedValueForChart(sortedCharts[0]);
    const todayIso = new Date().toISOString().slice(0, 10);
    const defaultOperator = typeof getCurrentOperatorLabel === 'function' ? getCurrentOperatorLabel() : '';
    let payload = null;

    const ok = await formModal.show({
        title: `Registra "${sample.name}" in Carta IQC`,
        bodyHTML: `
            <div class="space-y-3">
                <div>
                    <label for="iqc-quick-chart" class="block text-xs font-medium text-gray-700">Seleziona Carta di Controllo *</label>
                    <select id="iqc-quick-chart" class="mt-1 w-full p-2 border border-gray-300 rounded text-sm bg-white">${optsHTML}</select>
                </div>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                        <label for="iqc-quick-date" class="block text-xs font-medium text-gray-700">Data *</label>
                        <input type="date" id="iqc-quick-date" class="mt-1 w-full p-2 border border-gray-300 rounded text-sm" value="${todayIso}">
                    </div>
                    <div>
                        <label for="iqc-quick-val" class="block text-xs font-medium text-gray-700">Valore calcolato *</label>
                        <input type="number" step="any" id="iqc-quick-val" class="mt-1 w-full p-2 border border-gray-300 rounded text-sm font-mono" value="${chosenVal}">
                    </div>
                </div>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                        <label for="iqc-quick-batch" class="block text-xs font-medium text-gray-700">Riferimento Campione / Progetto</label>
                        <input type="text" id="iqc-quick-batch" class="mt-1 w-full p-2 border border-gray-300 rounded text-sm" value="${escapeHtml(`${appState.project?.projectName || ''} - ${sample.name}`.replace(/^ - /, ''))}">
                    </div>
                    <div>
                        <label for="iqc-quick-op" class="block text-xs font-medium text-gray-700">Operatore</label>
                        <input type="text" id="iqc-quick-op" class="mt-1 w-full p-2 border border-gray-300 rounded text-sm" value="${escapeHtml(defaultOperator)}">
                    </div>
                </div>
            </div>
        `,
        onOpen: (modalBody) => {
            const sel = modalBody.querySelector('#iqc-quick-chart');
            const valInput = modalBody.querySelector('#iqc-quick-val');
            sel.addEventListener('change', () => {
                const ch = sortedCharts.find(x => x.id === sel.value);
                valInput.value = getSuggestedValueForChart(ch);
            });
        },
        onConfirmValidate: (modalBody) => {
            const chartId = modalBody.querySelector('#iqc-quick-chart').value;
            const date = modalBody.querySelector('#iqc-quick-date').value.trim();
            const value = parseIqcNumber(modalBody.querySelector('#iqc-quick-val').value);
            if (!chartId || !date || value === null) {
                showToast('Verifica carta, data e valore numerico.', 'warning');
                return false;
            }
            payload = {
                chartId,
                date,
                value,
                batchRef: modalBody.querySelector('#iqc-quick-batch').value.trim(),
                operator: modalBody.querySelector('#iqc-quick-op').value.trim(),
                note: `Registrato da campione "${sample.name}"`
            };
            return true;
        },
        buttons: [
            { text: 'Annulla', isConfirm: false, class: secondaryBtnClass },
            { text: 'Registra in Carta IQC', isConfirm: true, class: primaryBtnClass }
        ]
    });

    if (!ok || !payload) return;
    const targetChart = ensureIqcCharts().find(c => c.id === payload.chartId);
    if (!targetChart) return;
    const nowIso = new Date().toISOString();
    if (!Array.isArray(targetChart.points)) targetChart.points = [];
    targetChart.points.push({
        id: generateIqcId('iqcpt'),
        date: payload.date,
        value: payload.value,
        batchRef: payload.batchRef,
        operator: payload.operator,
        note: payload.note,
        createdAt: nowIso,
        updatedAt: nowIso
    });
    targetChart.points = sortIqcPointsChronologically(targetChart.points);
    targetChart.updatedAt = nowIso;
    appState.ui.iqcSelectedChartId = targetChart.id;
    updateLibraryRevision();
    showToast(`Punto (${payload.value}) registrato nella Carta "${targetChart.name}".`, 'success');
}

function exportIqcChartSvg(chartId) {
    const chart = ensureIqcCharts().find(c => c.id === chartId);
    if (!chart) return;
    const svgText = renderIqcChartSvg(chart);
    const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    const safeCode = (chart.code || chart.name || 'carta_iqc').replace(/[^a-zA-Z0-9_-]+/g, '_');
    a.download = `Carta_IQC_${safeCode}.svg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(a.href);
    showToast('Grafico vettoriale SVG scaricato offline.', 'success');
}

function exportIqcChartExcel(chartId) {
    const chart = ensureIqcCharts().find(c => c.id === chartId);
    if (!chart || typeof XLSX === 'undefined') return;
    const ev = evaluateIqcChart(chart);
    const lim = ev.limits;
    const methodsLib = appState.libraries?.methods || {};
    const mName = chart.methodId && methodsLib[chart.methodId] ? methodsLib[chart.methodId].name : 'N/D';

    const wb = XLSX.utils.book_new();
    const summaryRows = [
        ['Carta di Controllo IQC', chart.name],
        ['Codice', chart.code || '-'],
        ['Tipologia', (IQC_CHART_TYPES[chart.chartType] || IQC_CHART_TYPES.shewhart_mean).label],
        ['Metodo collegato', mName],
        ['Analita / Matrice', chart.analyte || '-'],
        ['Unità di misura', chart.unit || '-'],
        ['Modalità limiti', lim.mode === 'statistical' ? 'Statistica (CL ± 2s / ± 3s)' : 'Personalizzata / da Metodo'],
        ['Linea Centrale (CL)', lim.cl],
        ['Avviso inferiore (LWL)', lim.lwl],
        ['Avviso superiore (UWL)', lim.uwl],
        ['Azione inferiore (LCL)', lim.lcl],
        ['Azione superiore (UCL)', lim.ucl],
        ['Numero punti', ev.count],
        ['Media osservata', ev.obsMean],
        ['Dev.St osservata (s)', ev.obsStdDev],
        ['CV% osservato', ev.obsCvPerc],
        ['Stato globale', ev.overallLabel]
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(summaryRows), 'Riepilogo_Carta_IQC');

    const pointRows = [['#', 'Data', `Valore (${chart.unit || '-'})`, 'Lotto / Batch', 'Operatore', 'Esito', 'Regole / Note']];
    ev.points.forEach((pt, idx) => {
        const esito = pt.status === 'out_of_control' ? 'FUORI CONTROLLO' : (pt.status === 'warning' ? 'AVVISO' : 'OK');
        const noteAll = [...pt.violatedRules, pt.note].filter(Boolean).join(' | ');
        pointRows.push([idx + 1, pt.date || '-', pt.numericValue, pt.batchRef || '-', pt.operator || '-', esito, noteAll || 'Conforme']);
    });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(pointRows), 'Punti_QC');

    const safeCode = (chart.code || chart.name || 'carta_iqc').replace(/[^a-zA-Z0-9_-]+/g, '_');
    XLSX.writeFile(wb, `Carta_IQC_${safeCode}.xlsx`);
    showToast('Foglio Excel Carta IQC esportato offline.', 'success');
}

function exportIqcChartPdf(chartId) {
    const chart = ensureIqcCharts().find(c => c.id === chartId);
    if (!chart || !window.jspdf) return;
    const { jsPDF } = window.jspdf;
    const ev = evaluateIqcChart(chart);
    const lim = ev.limits;
    const methodsLib = appState.libraries?.methods || {};
    const mName = chart.methodId && methodsLib[chart.methodId] ? methodsLib[chart.methodId].name : 'Nessun metodo collegato';

    const doc = new jsPDF({ orientation: 'l', unit: 'mm', format: 'a4' });
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text(`Carta di Controllo IQC: ${chart.name} (${chart.code || 'IQC'})`, 14, 15);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(75, 85, 99);
    doc.text(`Metodo: ${mName} | Analita: ${chart.analyte || '-'} | Stato: ${ev.overallLabel} | Unità: ${chart.unit || '-'}`, 14, 21);

    // Disegno vettoriale nativo del grafico Shewhart in jsPDF
    const gx = 20;
    const gy = 28;
    const gw = 235;
    const gh = 78;
    const allY = [];
    ev.points.forEach(p => { if (p.numericValue !== null) allY.push(p.numericValue); });
    [lim.cl, lim.lwl, lim.uwl, lim.lcl, lim.ucl].forEach(v => { if (v !== null && Number.isFinite(v)) allY.push(v); });

    if (allY.length > 0) {
        let rMin = Math.min(...allY);
        let rMax = Math.max(...allY);
        if (Math.abs(rMax - rMin) < 1e-9) { rMin -= 1; rMax += 1; }
        const span = rMax - rMin;
        const yMin = rMin - span * 0.12;
        const yMax = rMax + span * 0.12;
        const mY = (v) => gy + ((yMax - v) / (yMax - yMin)) * gh;
        const mX = (i) => ev.points.length <= 1 ? gx + gw / 2 : gx + (i / (ev.points.length - 1)) * gw;

        doc.setDrawColor(180, 185, 195);
        doc.setFillColor(252, 252, 253);
        doc.rect(gx, gy, gw, gh, 'FD');

        const drawLimPdf = (val, label, rgb) => {
            if (val === null || !Number.isFinite(val)) return;
            const py = mY(val);
            if (py < gy || py > gy + gh) return;
            doc.setDrawColor(...rgb);
            doc.setLineWidth(0.4);
            doc.line(gx, py, gx + gw, py);
            doc.setTextColor(...rgb);
            doc.setFontSize(7.5);
            doc.text(`${label}: ${formatIqcAxisNum(val)}`, gx + gw + 2, py + 1.5);
        };

        drawLimPdf(lim.ucl, 'UCL', [220, 38, 38]);
        drawLimPdf(lim.uwl, 'UWL', [217, 119, 6]);
        drawLimPdf(lim.cl, 'CL', [37, 99, 235]);
        drawLimPdf(lim.lwl, 'LWL', [217, 119, 6]);
        drawLimPdf(lim.lcl, 'LCL', [220, 38, 38]);

        const coords = [];
        ev.points.forEach((p, idx) => {
            if (p.numericValue !== null) coords.push({ x: mX(idx), y: mY(p.numericValue), p });
        });

        doc.setDrawColor(30, 58, 138);
        doc.setLineWidth(0.5);
        for (let i = 1; i < coords.length; i++) {
            doc.line(coords[i - 1].x, coords[i - 1].y, coords[i].x, coords[i].y);
        }

        coords.forEach(({ x, y, p }) => {
            const rgb = p.status === 'out_of_control' ? [220, 38, 38] : (p.status === 'warning' ? [217, 119, 6] : [22, 163, 74]);
            doc.setFillColor(...rgb);
            doc.circle(x, y, 1.3, 'F');
        });
    }

    doc.setTextColor(31, 41, 55);
    const bodyRows = ev.points.map((pt, idx) => {
        const esito = pt.status === 'out_of_control' ? 'FUORI CONTROLLO' : (pt.status === 'warning' ? 'AVVISO' : 'OK');
        const notes = [...pt.violatedRules, pt.note].filter(Boolean).join(' | ');
        return [
            String(idx + 1),
            pt.date || '-',
            pt.numericValue !== null ? `${pt.numericValue} ${chart.unit || ''}`.trim() : '-',
            pt.batchRef || '-',
            pt.operator || '-',
            esito,
            notes || 'Conforme'
        ];
    });

    doc.autoTable({
        startY: 114,
        margin: { left: 14, right: 14 },
        theme: 'grid',
        styles: { fontSize: 8, cellPadding: 2 },
        headStyles: { fillColor: [30, 58, 138] },
        head: [['#', 'Data', 'Valore', 'Lotto / Batch', 'Operatore', 'Esito', 'Regole / Note']],
        body: bodyRows.length > 0 ? bodyRows : [['-', '-', '-', '-', '-', '-', 'Nessun punto registrato']]
    });

    const safeCode = (chart.code || chart.name || 'carta_iqc').replace(/[^a-zA-Z0-9_-]+/g, '_');
    doc.save(`Carta_IQC_${safeCode}.pdf`);
    showToast('Scheda PDF Carta IQC esportata offline.', 'success');
}

function setupIqcChartsEventListeners() {
    const container = document.getElementById('subcontent-carte-iqc');
    if (!container) return;

    container.addEventListener('input', (e) => {
        if (e.target.id === 'iqc-filter-search') {
            appState.ui.iqcSearch = e.target.value;
            renderIqcChartsSection();
            const inp = document.getElementById('iqc-filter-search');
            if (inp) {
                inp.focus();
                const len = inp.value.length;
                inp.setSelectionRange(len, len);
            }
        }
    });

    container.addEventListener('change', (e) => {
        if (e.target.id === 'iqc-filter-method') {
            appState.ui.iqcMethodFilter = e.target.value;
            renderIqcChartsSection();
        } else if (e.target.id === 'iqc-filter-status') {
            appState.ui.iqcStatusFilter = e.target.value;
            renderIqcChartsSection();
        }
    });

    container.addEventListener('click', async (e) => {
        const ptCircle = e.target.closest('.iqc-svg-point');
        if (ptCircle) {
            const cId = ptCircle.dataset.iqcChartId;
            const pId = ptCircle.dataset.iqcPointId;
            const ch = ensureIqcCharts().find(c => c.id === cId);
            const pt = ch?.points?.find(p => p.id === pId);
            if (ch && pt) await openIqcPointModal(cId, pt);
            return;
        }

        const btn = e.target.closest('[data-iqc-action]');
        if (!btn) return;
        const action = btn.dataset.iqcAction;
        const chartId = btn.dataset.chartId;
        const pointId = btn.dataset.pointId;
        const charts = ensureIqcCharts();
        const chart = charts.find(c => c.id === chartId);

        if (action === 'select-chart' && chart) {
            appState.ui.iqcSelectedChartId = chart.id;
            renderIqcChartsSection();
        } else if (action === 'new-chart') {
            await openIqcChartModal(null);
        } else if (action === 'edit-chart' && chart) {
            await openIqcChartModal(chart);
        } else if (action === 'delete-chart' && chart) {
            const ok = await choiceModal.show({
                title: 'Elimina Carta IQC',
                message: `Vuoi eliminare definitivamente la carta "${chart.name}" e tutti i suoi ${chart.points?.length || 0} punti?`,
                buttons: [
                    { text: 'Annulla', value: false, class: secondaryBtnClass },
                    { text: 'Elimina', value: true, class: dangerBtnClass }
                ]
            });
            if (ok) {
                appState.libraries.iqcCharts = charts.filter(c => c.id !== chart.id);
                updateLibraryRevision();
                render();
                showToast('Carta IQC eliminata.', 'success');
            }
        } else if (action === 'add-point' && chart) {
            await openIqcPointModal(chart.id, null);
        } else if (action === 'edit-point' && chart) {
            const pt = (chart.points || []).find(p => p.id === pointId);
            if (pt) await openIqcPointModal(chart.id, pt);
        } else if (action === 'delete-point' && chart) {
            chart.points = (chart.points || []).filter(p => p.id !== pointId);
            chart.updatedAt = new Date().toISOString();
            updateLibraryRevision();
            render();
            showToast('Punto QC rimosso.', 'success');
        } else if (action === 'export-svg' && chart) {
            exportIqcChartSvg(chart.id);
        } else if (action === 'export-excel' && chart) {
            exportIqcChartExcel(chart.id);
        } else if (action === 'export-pdf' && chart) {
            exportIqcChartPdf(chart.id);
        }
    });
}
