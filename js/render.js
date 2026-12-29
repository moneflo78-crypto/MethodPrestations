// =================================================================================
// INTERFACCIA UTENTE E DISEGNO DELLE SCHEDE (RENDERING)
// Estratto da script.js nel riordino modulare (Opzione E - Passo E3)
// =================================================================================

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
        const revNum = Number(appState.libraries.revisionNumber) || 0;
        const opSuffix = appState.libraries.modifiedBy ? ` (${escapeHtml(appState.libraries.modifiedBy)})` : '';
        if (appState.libraries.revision) {
            const revisionDate = new Date(appState.libraries.revision);
            const formattedDate = revisionDate.toLocaleString('it-IT', {
                dateStyle: 'medium',
                timeStyle: 'short'
            });
            libraryRevisionContainer.innerHTML = `
                <span class="text-xs text-gray-500">Ultima Modifica Archivio:</span>
                <span class="block text-sm font-semibold text-gray-700">${revNum > 0 ? `Rev. ${revNum} · ` : ''}${formattedDate}${opSuffix}</span>
            `;
        } else {
            libraryRevisionContainer.innerHTML = `
                 <span class="text-xs text-gray-500">Nessuna revisione registrata.</span>
            `;
        }
    }

    if (typeof renderMasterSyncStatusUI === 'function') {
        renderMasterSyncStatusUI();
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

    const scopeShort = {
        entrambe: 'Sott. + Scarico',
        acque_sotterranee: 'Acque Sotterranee',
        acque_scarico: 'Acque Scarico',
        altro: 'Altra matrice'
    };

    tableBody.innerHTML = Object.entries(appState.libraries.methods)
        .map(([id, item]) => {
            const perf = typeof getMethodPerformance === 'function' ? getMethodPerformance(id, item) : (item.performance || {});
            const budget = typeof evaluateMethodBudgetCorrelation === 'function' ? evaluateMethodBudgetCorrelation(id, item) : null;
            const stdHtml = perf.standardRef
                ? `<div class="text-xs text-gray-500 mt-0.5">${escapeHtml(perf.standardRef)}</div>`
                : '';
            const scopeLbl = scopeShort[perf.pmcScope] || 'PMC';
            const loqTxt = Number.isFinite(perf.loqMax)
                ? `${perf.loqMax} ${escapeHtml(perf.limitUnit || '')}`
                : '<span class="text-gray-400">n.d.</span>';
            let targetTxt = '<span class="text-gray-400">n.d.</span>';
            if (Number.isFinite(perf.uTargetSnpaPerc) && perf.uTargetSnpaPerc > 0) {
                targetTxt = `<span class="font-semibold text-indigo-900">${(2 * perf.uTargetSnpaPerc).toFixed(0)}%</span> <span class="text-xs text-gray-500">(u=${perf.uTargetSnpaPerc}%)</span>`;
            } else if (Number.isFinite(perf.uTargetAbsPh) && perf.uTargetAbsPh > 0) {
                targetTxt = `<span class="font-semibold text-indigo-900">&plusmn;${(2 * perf.uTargetAbsPh).toFixed(2)} pH</span>`;
            }

            let budgetBadge = '<span class="text-xs text-gray-400">-</span>';
            if (budget) {
                if (budget.status === 'critical') {
                    budgetBadge = `<span class="inline-block px-2 py-0.5 text-xs font-semibold rounded-full bg-red-100 text-red-800" title="${escapeHtml(budget.statusLabel)}">&#128308; Fuori budget</span>`;
                } else if (budget.status === 'warning') {
                    budgetBadge = `<span class="inline-block px-2 py-0.5 text-xs font-semibold rounded-full bg-amber-100 text-amber-900" title="${escapeHtml(budget.statusLabel)}">&#128993; Verifica</span>`;
                } else {
                    budgetBadge = `<span class="inline-block px-2 py-0.5 text-xs font-semibold rounded-full bg-emerald-100 text-emerald-800" title="${escapeHtml(budget.statusLabel)}">&#128994; Coerente</span>`;
                }
            }

            return `
        <tr class="border-b hover:bg-gray-50">
            <td class="p-3 font-mono text-xs">${escapeHtml(id)}</td>
            <td class="p-3">
                <div class="font-medium text-gray-900">${escapeHtml(item.name)}</div>
                ${stdHtml}
            </td>
            <td class="p-3 text-xs text-center whitespace-nowrap"><span class="px-2 py-0.5 rounded bg-gray-100 text-gray-700 font-medium">${escapeHtml(scopeLbl)}</span></td>
            <td class="p-3 font-mono text-xs text-center whitespace-nowrap">${loqTxt}</td>
            <td class="p-3 font-mono text-xs text-center whitespace-nowrap">${targetTxt}</td>
            <td class="p-3 font-mono text-center">${item.u_rif_perc}</td>
            <td class="p-3 font-mono text-center">${item.u_icv_perc}</td>
            <td class="p-3 font-mono text-center">${item.cv_perc}</td>
            <td class="p-3 text-center whitespace-nowrap">${budgetBadge}</td>
            <td class="p-3 space-x-1 whitespace-nowrap">
                <button data-library="methods" data-name="${escapeHtml(id)}" class="btn-method-budget text-xs bg-indigo-100 text-indigo-800 font-semibold py-1 px-2 rounded-md hover:bg-indigo-200">Budget &amp; Criteri</button>
                <button data-library="methods" data-name="${escapeHtml(id)}" class="btn-edit-library-item text-xs bg-yellow-100 text-yellow-800 font-semibold py-1 px-2 rounded-md hover:bg-yellow-200">Modifica</button>
                <button data-library="methods" data-name="${escapeHtml(id)}" class="btn-remove-library-item text-xs bg-red-100 text-red-800 font-semibold py-1 px-2 rounded-md hover:bg-red-200">Rimuovi</button>
            </td>
        </tr>`;
        })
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

                const excelBadge = res.excelSheet
                    ? `<span class="font-mono text-xs text-indigo-700">${escapeHtml(res.excelSheet)}</span>`
                    : '-';

                return `
                    <tr class="border-b hover:bg-gray-50">
                        <td class="p-3 text-center font-mono text-xs text-gray-500">${idx + 1}</td>
                        <td class="p-3 font-medium text-gray-800">${escapeHtml(res.testName)}</td>
                        <td class="p-3 text-xs text-gray-600">${escapeHtml(res.category || '-')}</td>
                        <td class="p-3 text-center">${getValidationSourceBadgeHTML(res.sourceType)}</td>
                        <td class="p-3 text-center">${excelBadge}</td>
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
                        Composizione batteria: <strong>${normativeCount}</strong> test da norme/guide pubblicate e <strong>${syntheticCount}</strong> test di verifica interna. Ogni caso dispone di verifica indipendente con formule Excel nel file <strong>VALIDAZIONE_DOPPIO_CALCOLO.xlsx</strong> (scaricabile dal pulsante sopra). Clicca su <em>Dettagli</em> per ispezionare input, confronto e passaggi di calcolo.
                    </p>
                    <div class="overflow-x-auto border rounded-lg bg-white">
                        <table class="w-full text-sm text-left">
                            <thead class="bg-gray-100 text-gray-700">
                                <tr>
                                    <th class="p-3 text-center w-10">#</th>
                                    <th class="p-3">Test di Validazione</th>
                                    <th class="p-3">Categoria</th>
                                    <th class="p-3 text-center">Origine</th>
                                    <th class="p-3 text-center">Scheda Excel</th>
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
        const excelRefHTML = selectedTest.excelSheet
            ? `<p class="text-xs text-indigo-700 mt-1"><strong>Verifica indipendente Excel:</strong> <span class="font-mono">VALIDAZIONE_DOPPIO_CALCOLO.xlsx</span> → scheda <span class="font-mono font-semibold">${escapeHtml(selectedTest.excelSheet)}</span></p>`
            : '';
        detailsContainer.innerHTML = `
            <div class="flex flex-wrap items-center gap-1 mb-1">
                ${categoryBadge}
                ${sourceBadge}
                <h4 class="font-semibold text-gray-800">Descrizione del Test</h4>
            </div>
            <p class="text-sm text-gray-600">${escapeHtml(selectedTest.description)}</p>
            ${referenceHTML}
            ${excelRefHTML}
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
                    const displayValue = typeof formatValidationInputValue === 'function'
                        ? formatValidationInputValue(value)
                        : (Array.isArray(value) ? `[${value.join(', ')}]` : (typeof value === 'object' && value !== null ? JSON.stringify(value) : value));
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

        const isCalSolLocked = Boolean(pointState.atlasCrmAssetId);
        const calSolBarHTML = typeof buildPreparationAtlasCrmBarHTML === 'function'
            ? buildPreparationAtlasCrmBarHTML('calsol', point.id, pointState)
            : '';
        const lockedInputCls = isCalSolLocked ? 'bg-gray-100 text-gray-700 cursor-not-allowed' : '';

        content += `
            <div class="bg-white p-6 rounded-lg shadow-md border border-gray-200 mb-6">
                <h3 class="text-xl font-semibold text-gray-800 mb-4">Preparazione per Punto di Taratura: <span class="font-bold">${point.x} ${point.unit}</span></h3>

                ${calSolBarHTML}

                <div class="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 border rounded-md bg-gray-50 mb-4">
                    <div>
                        <label for="calsol-initial-conc-${point.id}" class="block text-sm font-medium text-gray-700">Concentrazione Materiale di Riferimento</label>
                        <div class="flex items-center space-x-2 mt-1">
                            <input type="number" step="any" id="calsol-initial-conc-${point.id}" data-point-id="${point.id}" data-field="initialConcentration" class="calsol-input w-full p-2 border border-gray-300 rounded-md ${lockedInputCls}" value="${pointState.initialConcentration !== null ? pointState.initialConcentration : ''}" placeholder="Es: 1000" ${isCalSolLocked ? 'readonly' : ''}>
                            <select data-point-id="${point.id}" data-field="unit" class="calsol-input w-auto p-2 border border-gray-300 rounded-md ${isCalSolLocked ? 'bg-gray-100 text-gray-700 cursor-not-allowed' : 'bg-gray-50'} text-sm" ${isCalSolLocked ? 'disabled' : ''}>
                                <option value="mg/L" ${pointState.unit === 'mg/L' ? 'selected' : ''}>mg/L</option>
                                <option value="µg/L" ${pointState.unit === 'µg/L' ? 'selected' : ''}>µg/L</option>
                            </select>
                        </div>
                    </div>
                    <div>
                        <label for="calsol-initial-unc-${point.id}" class="block text-sm font-medium text-gray-700">Incertezza del certificato (U % a k=2)</label>
                        <input type="number" step="any" id="calsol-initial-unc-${point.id}" data-point-id="${point.id}" data-field="initialUncertainty" class="calsol-input mt-1 w-full p-2 border border-gray-300 rounded-md ${lockedInputCls}" value="${pointState.initialUncertainty !== null ? pointState.initialUncertainty : ''}" placeholder="Es: 0.5" ${isCalSolLocked ? 'readonly' : ''}>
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

    if (typeof renderCalibrationAtlas === 'function') {
        renderCalibrationAtlas();
    }
    if (typeof renderIqcChartsSection === 'function') {
        renderIqcChartsSection();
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
    const atlanteEl = document.getElementById('subcontent-atlante');
    if (atlanteEl) atlanteEl.classList.toggle('hidden', activeSubTab !== 'atlante');
    const iqcEl = document.getElementById('subcontent-carte-iqc');
    if (iqcEl) iqcEl.classList.toggle('hidden', activeSubTab !== 'carte-iqc');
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
        const isCommonLocked = Boolean(commonRef.atlasCrmAssetId);
        const commonBarHTML = typeof buildPreparationAtlasCrmBarHTML === 'function'
            ? buildPreparationAtlasCrmBarHTML('common', 'common', commonRef)
            : '';
        const commonLockCls = isCommonLocked ? 'bg-gray-100 text-gray-700 cursor-not-allowed' : '';

        content += `
            <div class="bg-white p-6 rounded-lg shadow-md border border-gray-200 mb-6">
                <h3 class="text-xl font-semibold text-gray-800 mb-4">Materiale di Riferimento Comune</h3>
                ${commonBarHTML}
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 border rounded-md bg-gray-50 mb-4">
                    <div>
                        <label for="common-initial-conc" class="block text-sm font-medium text-gray-700">Concentrazione</label>
                        <div class="flex items-center space-x-2 mt-1">
                            <input type="number" step="any" id="common-initial-conc" data-field="initialConcentration" class="common-spike-input w-full p-2 border border-gray-300 rounded-md ${commonLockCls}" value="${commonRef.initialConcentration !== null ? commonRef.initialConcentration : ''}" placeholder="Es: 1000" ${isCommonLocked ? 'readonly' : ''}>
                            <select data-field="unit" class="common-spike-input w-auto p-2 border border-gray-300 rounded-md ${isCommonLocked ? 'bg-gray-100 text-gray-700 cursor-not-allowed' : 'bg-gray-50'} text-sm" ${isCommonLocked ? 'disabled' : ''}>
                                <option value="mg/L" ${commonRef.unit === 'mg/L' ? 'selected' : ''}>mg/L</option>
                                <option value="µg/L" ${commonRef.unit === 'µg/L' ? 'selected' : ''}>µg/L</option>
                            </select>
                        </div>
                    </div>
                    <div>
                        <label for="common-initial-unc" class="block text-sm font-medium text-gray-700">Incertezza certificato (U % a k=2)</label>
                        <input type="number" step="any" id="common-initial-unc" data-field="initialUncertainty" class="common-spike-input mt-1 w-full p-2 border border-gray-300 rounded-md ${commonLockCls}" value="${commonRef.initialUncertainty !== null ? commonRef.initialUncertainty : ''}" placeholder="Es: 0.5" ${isCommonLocked ? 'readonly' : ''}>
                        ${commonInitialUncertaintyNote}
                    </div>
                    <div>
                        <label for="common-product-code" class="block text-sm font-medium text-gray-700">Codice Prodotto</label>
                        <input type="text" id="common-product-code" data-field="productCode" class="common-spike-input mt-1 w-full p-2 border border-gray-300 rounded-md ${commonLockCls}" value="${commonRef.productCode || ''}" placeholder="Es: ERM-0123" ${isCommonLocked ? 'readonly' : ''}>
                    </div>
                    <div>
                        <label for="common-lot" class="block text-sm font-medium text-gray-700">Lotto</label>
                        <input type="text" id="common-lot" data-field="lot" class="common-spike-input mt-1 w-full p-2 border border-gray-300 rounded-md ${commonLockCls}" value="${commonRef.lot || ''}" placeholder="Es: 12345-A" ${isCommonLocked ? 'readonly' : ''}>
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
                atlasCrmAssetId: '',
                atlasCrmCertId: '',
                atlasCrmComponentIndex: 0,
                atlasCrmComponentName: '',
                atlasCrmShowAll: false,
                steps: []
            };
        }
        const sampleSpikeState = appState.spikeUncertainty[sample.id];

        let individualRefMaterialHTML = '';
        if (!useCommon) {
            const initialUncertaintyNote = sampleSpikeState.initialUncertaintyRelPerc ?
                `<div class="text-xs text-gray-500 mt-1" title="Incertezza tipo relativa del materiale di riferimento (u_rel)">u_rel(certificato): <strong>${sampleSpikeState.initialUncertaintyRelPerc.toFixed(3)} %</strong></div>` : '';
            const isSampleLocked = Boolean(sampleSpikeState.atlasCrmAssetId);
            const sampleBarHTML = typeof buildPreparationAtlasCrmBarHTML === 'function'
                ? buildPreparationAtlasCrmBarHTML('sample', sample.id, sampleSpikeState)
                : '';
            const sampleLockCls = isSampleLocked ? 'bg-gray-100 text-gray-700 cursor-not-allowed' : '';

            individualRefMaterialHTML = `
                ${sampleBarHTML}
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 border rounded-md bg-gray-50 mb-4">
                    <div>
                        <label for="initial-conc-${sample.id}" class="block text-sm font-medium text-gray-700">Concentrazione Materiale di Riferimento</label>
                        <div class="flex items-center space-x-2 mt-1">
                            <input type="number" step="any" id="initial-conc-${sample.id}" data-sample-id="${sample.id}" data-field="initialConcentration" class="spike-input w-full p-2 border border-gray-300 rounded-md ${sampleLockCls}" value="${sampleSpikeState.initialConcentration !== null ? sampleSpikeState.initialConcentration : ''}" placeholder="Es: 1000" ${isSampleLocked ? 'readonly' : ''}>
                            <select data-sample-id="${sample.id}" data-field="unit" class="spike-input w-auto p-2 border border-gray-300 rounded-md ${isSampleLocked ? 'bg-gray-100 text-gray-700 cursor-not-allowed' : 'bg-gray-50'} text-sm" ${isSampleLocked ? 'disabled' : ''}>
                                <option value="mg/L" ${sampleSpikeState.unit === 'mg/L' ? 'selected' : ''}>mg/L</option>
                                <option value="µg/L" ${sampleSpikeState.unit === 'µg/L' ? 'selected' : ''}>µg/L</option>
                            </select>
                        </div>
                    </div>
                    <div>
                        <label for="initial-unc-${sample.id}" class="block text-sm font-medium text-gray-700">Incertezza del certificato (U % a k=2)</label>
                        <input type="number" step="any" id="initial-unc-${sample.id}" data-sample-id="${sample.id}" data-field="initialUncertainty" class="spike-input mt-1 w-full p-2 border border-gray-300 rounded-md ${sampleLockCls}" value="${sampleSpikeState.initialUncertainty !== null ? sampleSpikeState.initialUncertainty : ''}" placeholder="Es: 0.5" ${isSampleLocked ? 'readonly' : ''}>
                        ${initialUncertaintyNote}
                    </div>
                    <div>
                        <label for="product-code-${sample.id}" class="block text-sm font-medium text-gray-700">Codice Prodotto</label>
                        <input type="text" id="product-code-${sample.id}" data-sample-id="${sample.id}" data-field="productCode" class="spike-input mt-1 w-full p-2 border border-gray-300 rounded-md ${sampleLockCls}" value="${sampleSpikeState.productCode || ''}" placeholder="Es: ERM-0123" ${isSampleLocked ? 'readonly' : ''}>
                    </div>
                    <div>
                        <label for="lot-${sample.id}" class="block text-sm font-medium text-gray-700">Lotto</label>
                        <input type="text" id="lot-${sample.id}" data-sample-id="${sample.id}" data-field="lot" class="spike-input mt-1 w-full p-2 border border-gray-300 rounded-md ${sampleLockCls}" value="${sampleSpikeState.lot || ''}" placeholder="Es: 12345-A" ${isSampleLocked ? 'readonly' : ''}>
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

    const summaryBox = document.getElementById('project-method-criteria-summary');
    if (summaryBox) {
        const selId = appState.project.method;
        const selMethod = selId ? appState.libraries.methods[selId] : null;
        if (!selMethod || typeof evaluateMethodBudgetCorrelation !== 'function') {
            summaryBox.innerHTML = '';
            summaryBox.classList.add('hidden');
        } else {
            const b = evaluateMethodBudgetCorrelation(selId, selMethod);
            const p = b.perf;
            const scopeLbl = METHOD_PMC_SCOPES?.[p.pmcScope] || 'PMC';
            const targetTxt = b.hasTargetPerc
                ? `u_SNPA = ${p.uTargetSnpaPerc}% (U k=2 = ${(2 * p.uTargetSnpaPerc).toFixed(0)}%)`
                : (b.hasTargetAbsPh ? `U max pH = ±${(2 * p.uTargetAbsPh).toFixed(2)}` : 'Target SNPA n.d.');
            const vlTxt = p.refLegalLimit !== null ? `VL ref: ${p.refLegalLimit} ${p.limitUnit}` : 'VL ref: n.d.';
            const loqTxt = p.loqMax !== null ? `LOQ max: ${p.loqMax} ${p.limitUnit}` : 'LOQ max: n.d.';
            summaryBox.innerHTML = `
                <div class="p-2.5 rounded-md border border-indigo-200 bg-indigo-50 text-xs text-indigo-950 space-y-1">
                    <div class="font-semibold">${escapeHtml(p.standardRef || selMethod.name)} · <span class="font-normal">${escapeHtml(scopeLbl)}</span></div>
                    <div class="font-mono">${escapeHtml(vlTxt)} · ${escapeHtml(loqTxt)} · ${escapeHtml(targetTxt)}</div>
                    <div class="text-indigo-800">${escapeHtml(b.statusLabel)}${b.hasTargetPerc ? ` · Margine prep. u_prep ≤ ${b.uPrepMarginK1.toFixed(2)}% (U k=2 ≤ ${b.UPrepMarginK2.toFixed(2)}%)` : ''}</div>
                </div>
            `;
            summaryBox.classList.remove('hidden');
        }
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
        let guaranteedResult = null;
        if (appState.ui.showGuaranteedUncertainty) {
            guaranteedResult = calculateGuaranteedExpandedUncertainty(sample.id, appState);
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

        // --- 3. Verifica Criteri Generali del Metodo & Congruenza SNPA 34/2021 ---
        if (appState.project.method && typeof evaluateMethodSampleAcceptability === 'function' && typeof renderMethodSampleEvaluationHTML === 'function') {
            const methodId = appState.project.method;
            const methodObj = appState.libraries.methods[methodId];
            const evalRes = evaluateMethodSampleAcceptability({
                sample,
                result: appState.results[sample.id],
                standardUncResult: standardResult,
                guaranteedUncResult: guaranteedResult,
                methodId,
                method: methodObj
            });
            if (evalRes) {
                content += renderMethodSampleEvaluationHTML(evalRes);
            }
        }

        // --- 4. Avvisi non bloccanti su scadenze e stato metrologico dall'Atlante Tarature ---
        if (typeof collectAtlasEquipmentWarningsForSample === 'function' && typeof renderAtlasNonBlockingWarningsHTML === 'function') {
            const atlasWarnings = collectAtlasEquipmentWarningsForSample(sample.id);
            if (atlasWarnings.length > 0) {
                content += renderAtlasNonBlockingWarningsHTML(atlasWarnings);
            }
        }

        // --- 5. Registrazione rapida in Carta di Controllo IQC ---
        if (typeof openIqcPointFromSampleModal === 'function' && appState.results[sample.id]?.statistics) {
            content += `
                <div class="mt-2 mb-6 flex justify-end">
                    <button type="button" onclick="openIqcPointFromSampleModal(${JSON.stringify(sample.id)})"
                        class="text-xs font-semibold bg-indigo-50 text-indigo-800 border border-indigo-200 px-3 py-1.5 rounded-md hover:bg-indigo-100 transition">
                        + Registra "${escapeHtml(sample.name)}" in Carta di Controllo IQC
                    </button>
                </div>
            `;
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

                    <div>
                        <label class="block text-xs font-medium text-gray-600 mb-1" title="Opzionale: consente di verificare LOQ ≤ 30% VL rispetto ai criteri del metodo">LOQ del Metodo (${sample.mode === 'sst' ? 'mg/L' : escapeHtml(sample.unit || 'µg/L')}, opz.)</label>
                        <input data-sample-id="${sample.id}" data-field="loqValue" type="number" step="any" class="w-full p-2 border border-gray-300 rounded-md text-sm" placeholder="Opzionale (verifica sensibilità)" value="${sample.loqValue !== null && sample.loqValue !== undefined ? sample.loqValue : ''}">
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
