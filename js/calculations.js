// =================================================================================
// CALCOLI DI LABORATORIO (Campioni, SST, Taratura, Preparazione/Spike, Incertezza Estesa)
// Estratto da script.js nel riordino modulare (Opzione E - Passo E2)
// =================================================================================

function actionAddSample() {
    const newId = appState.samples.length > 0 ? Math.max(...appState.samples.map(s => s.id)) + 1 : 1;
    // Default to a balance from library if available
    const defaultBalanceId = Object.keys(appState.libraries.balances)[0] || null;
    // Default to a glassware from library if available
    const defaultGlasswareId = Object.keys(appState.libraries.glassware)[0] || null;

    appState.samples.push({
        id: newId,
        name: `Campione ${newId}`,
        mode: 'standard', // 'standard' or 'sst'
        rawData: '',
        sstData: [], // Array of { id, m1, m0 }
        expectedValue: null,
        loqValue: null,
        unit: 'µg/L',
        balanceId: defaultBalanceId,
        glasswareId: defaultGlasswareId
    });
    setDirty();
    render();
}

function actionRemoveSample(sampleId) {
    appState.samples = appState.samples.filter(s => s.id !== sampleId);
    // Remove associated results
    delete appState.results[sampleId];
    // Remove associated spike uncertainty data
    delete appState.spikeUncertainty[sampleId];
    // Remove associated treatment data
    appState.treatments = appState.treatments.filter(ts => ts.sampleId !== sampleId);

    setDirty();
    render();
}

function actionUpdateSample(sampleId, field, value) {
    const sample = appState.samples.find(s => s.id === sampleId);
    if (sample) {
        // Convert numeric fields
        if (field === 'expectedValue' || field === 'loqValue') {
            sample[field] = value === '' ? null : parseFloat(value);
        } else if (field === 'mode') {
            sample.mode = value;
            if (value === 'sst') {
                sample.unit = 'mg/L'; // Force unit to mg/L for SST
                if (!sample.sstData || sample.sstData.length === 0) {
                    // Initialize with 3 rows for convenience if empty
                    sample.sstData = [
                        { id: Date.now(), m1: null, m0: null },
                        { id: Date.now() + 1, m1: null, m0: null },
                        { id: Date.now() + 2, m1: null, m0: null }
                    ];
                }
            }
        } else {
            sample[field] = value;
        }
        setDirty();
        // If changing mode, re-render to show/hide the table
        if (field === 'mode') render();
    }
}

function actionAddSSTRow(sampleId) {
    const sample = appState.samples.find(s => s.id === sampleId);
    if (sample && sample.mode === 'sst') {
        sample.sstData.push({ id: Date.now(), m1: null, m0: null });
        setDirty();
        render();
    }
}

function actionRemoveSSTRow(sampleId, rowId) {
    const sample = appState.samples.find(s => s.id === sampleId);
    if (sample && sample.mode === 'sst') {
        sample.sstData = sample.sstData.filter(row => row.id != rowId);
        setDirty();
        render();
    }
}

function actionUpdateSSTRow(sampleId, rowId, field, value) {
    const sample = appState.samples.find(s => s.id === sampleId);
    if (sample && sample.mode === 'sst') {
        const row = sample.sstData.find(r => r.id == rowId);
        if (row) {
            row[field] = value === '' ? null : parseFloat(value);
            setDirty();
            render();
        }
    }
}

async function actionCalculateAll() {
    try {
        document.getElementById('calculate-btn').disabled = true;
        appState.results = {};

        for (const sample of appState.samples) {
            await processSample(sample);
        }

        // --- REFRESH LOGIC ---
        // After base stats are calculated, refresh downstream dependencies.
        console.log("Statistics calculated. Triggering downstream refresh...");

        // Refresh all spike calculations
        for (const sampleId in appState.spikeUncertainty) {
             const sample = appState.samples.find(s => s.id == sampleId);
             const result = appState.results[sampleId];
             if (sample && result && result.statistics && !result.error && (sample.expectedValue !== null && sample.expectedValue !== '')) {
                actionCalculateSpikeUncertainty(sampleId);
             } else {
                if (appState.spikeUncertainty[sampleId]) {
                    appState.spikeUncertainty[sampleId].results = null;
                }
             }
        }

        // Refresh all treatment chains
        appState.treatments.forEach(ts => {
            actionCalculateTreatmentChain(ts.id);
        });

        // Refresh calibration if it was previously calculated
        if (appState.calibration.results) {
            actionCalculateRegression();
        }
        if (appState.rfCalibration.results) {
            actionCalculateResponseFactor();
        }
        // --- END REFRESH LOGIC ---

        document.getElementById('calculate-btn').disabled = false;
        render(); // The final render will show all the refreshed data

        if (typeof collectAtlasEquipmentWarningsForProject === 'function' && typeof showToast === 'function') {
            const projectAtlasWarnings = collectAtlasEquipmentWarningsForProject();
            const criticalOrWarn = projectAtlasWarnings.filter(w => w.severity === 'critical' || w.severity === 'warning');
            if (criticalOrWarn.length > 0) {
                const names = criticalOrWarn.slice(0, 3).map(w => w.name).join(', ');
                const extra = criticalOrWarn.length > 3 ? ` e altri ${criticalOrWarn.length - 3}` : '';
                showToast(
                    `Avviso non bloccante Atlante Tarature: ${criticalOrWarn.length} strumento/materiale usato nei calcoli ha certificato scaduto, in scadenza o con riserva (${names}${extra}). Il calcolo resta valido.`,
                    'warning',
                    7000
                );
            }
        }
    } catch (e) {
        console.error("Error in actionCalculateAll:", e);
        const resultsContainer = document.getElementById('results-container');
        if (resultsContainer) {
            resultsContainer.innerHTML = `<div class="bg-red-100 border-l-4 border-red-500 text-red-700 p-4" role="alert"><p class="font-bold">Errore Critico</p><p>${e.message}</p></div>`;
        }
        document.getElementById('calculate-btn').disabled = false;
    }
}

/**
 * Converte una lista di pesate grezze SST ({ m0, m1 } in grammi) e un volume filtrato (mL)
 * nelle corrispondenti concentrazioni in mg/L: C = ((m1 - m0) * 1000) / (volume_mL / 1000).
 * @param {Array<{m0: number|null, m1: number|null}>} sstData - Coppie di pesate filtro vuoto (m0) e filtro con residuo (m1) in g.
 * @param {number} volume_mL - Volume filtrato in mL.
 * @returns {{ netWeights: number[], concentrations: number[] }}
 */
function calculateSSTConcentrations(sstData, volume_mL) {
    const netWeights = (sstData || [])
        .filter(row => row.m1 !== null && row.m0 !== null && !isNaN(row.m1) && !isNaN(row.m0))
        .map(row => row.m1 - row.m0);
    const volume_L = volume_mL / 1000;
    const concentrations = volume_L > 0 ? netWeights.map(w => (w * 1000) / volume_L) : [];
    return { netWeights, concentrations };
}

async function processSample(sample) {
    try {
        appState.results[sample.id] = {
            log: [],
            originalData: [],
            currentData: [],
            statistics: null,
            error: null,
        };

        function addLog(type, message) {
            appState.results[sample.id].log.push({ type, message });
        }

        addLog('info', 'Inizio analisi...');

        let data;

        if (sample.mode === 'sst') {
            // Verifica presenza di pesate valide
            const validRows = (sample.sstData || [])
                .filter(row => row.m1 !== null && row.m0 !== null && !isNaN(row.m1) && !isNaN(row.m0));

            if (validRows.length === 0) {
                 addLog('error', 'Nessun dato valido inserito per SST.');
                 appState.results[sample.id].error = 'Nessun dato valido inserito.';
                 return;
            }

            // Converte in concentrazione (mg/L) tramite la funzione condivisa calculateSSTConcentrations
            const glassware = appState.libraries.glassware[sample.glasswareId];
            if (!glassware) {
                addLog('error', 'Vetreria non selezionata per SST. Impossibile calcolare la concentrazione.');
                appState.results[sample.id].error = 'Selezionare la vetreria.';
                return;
            }
            const { concentrations } = calculateSSTConcentrations(sample.sstData, glassware.volume);

            data = concentrations;
            addLog('info', `SST: Convertiti ${data.length} pesi netti in concentrazione (mg/L) usando volume ${glassware.volume} mL.`);

        } else {
            // Standard parsing
            const raw = sample.rawData || "";
            if (raw.includes('.')) {
                data = raw.split(/[\s,]+/).filter(d => d.trim() !== '').map(Number).filter(n => !isNaN(n));
            } else {
                const standardizedData = raw.replace(/,/g, '.');
                data = standardizedData.split(/\s+/).filter(d => d.trim() !== '').map(Number).filter(n => !isNaN(n));
            }
        }

        appState.results[sample.id].originalData = [...data];
        let currentData = [...data];
        appState.results[sample.id].currentData = currentData;


        if (currentData.length < 3) {
            addLog('error', 'Sono necessari almeno 3 punti dati per il test.');
            appState.results[sample.id].error = 'Dati insufficienti.';
            return;
        }

        let normalityResult = shapiroWilk(currentData);
        addLog('test', `Test di Normalità (Shapiro-Wilk): ${normalityResult.isNormal ? 'Passato' : 'Fallito'} (kp=${normalityResult.kp.toFixed(3)})`);

        if (!normalityResult.isNormal) {
            addLog('info', 'Dati non normali. Richiesta di conferma per il test di Huber.');

            const proceedWithHuber = await choiceModal.show({
                title: `Dati non Normali`,
                bodyContent: `<p>I dati del campione <strong>${sample.name}</strong> non seguono una distribuzione normale.</p><p class="mt-2">L'unico test per outlier applicabile in questo caso è il test di Huber (basato sulla MAD). Vuoi procedere?</p>`,
                buttons: [
                    { text: "Annulla Analisi", value: false, class: secondaryBtnClass },
                    { text: "Procedi con Huber", value: true, class: primaryBtnClass }
                ]
            });

            if (proceedWithHuber) {
                addLog('decision', 'Utente ha scelto di procedere con il test di Huber.');
                const outliers = hubersTest(currentData);

                if (outliers.length > 0) {
                    const outlierValues = outliers.map(o => o.value).join(', ');
                    addLog('warning', `Dati anomali trovati: ${outlierValues}`);

                    const userChoice = await choiceModal.show({
                        title: `[${sample.name}] - Dati Anomali Rilevati`,
                        bodyContent: `<p>Sono stati identificati i seguenti dati anomali: <strong>${outlierValues}</strong>.</p><p class="mt-2">Vuoi rimuoverli e rieseguire il test di normalità?</p>`,
                        buttons: [
                            { text: "Mantieni i dati", value: 'keep', class: secondaryBtnClass },
                            { text: "Rimuovi e Riprova", value: 'remove', class: primaryBtnClass }
                        ]
                    });

                    if (userChoice === 'remove') {
                        addLog('decision', 'Decisione utente: rimozione dati anomali.');
                        const outlierIndices = outliers.map(o => o.index);
                        const cleanedData = currentData.filter((_, index) => !outlierIndices.includes(index));
                        appState.results[sample.id].currentData = cleanedData;
                        currentData = cleanedData;

                        normalityResult = shapiroWilk(currentData);
                        addLog('test', `Rieseguito Test di Normalità: ${normalityResult.isNormal ? 'Passato' : 'Fallito'} (kp=${normalityResult.kp.toFixed(3)})`);
                        if (!normalityResult.isNormal) {
                            addLog('error', 'I dati non sono normali anche dopo la rimozione degli anomali.');
                        appState.results[sample.id].error = "I dati non sono normali anche dopo la rimozione degli anomali.";
                        } else {
                            addLog('info', 'I dati ora sono normali. Procedere con la normale analisi degli outlier.');
                        }
                    } else {
                        addLog('decision', 'Decisione utente: mantenimento dati anomali.');
                        addLog('error', 'I calcoli non possono procedere su dati non normali con anomalie non rimosse.');
                        appState.results[sample.id].error = "I calcoli non possono procedere su dati non normali con anomalie non rimosse.";
                    }
                } else {
                    addLog('info', 'Nessun dato anomalo trovato con il test di Huber.');
                    appState.results[sample.id].error = "I dati non sono normali e non sono stati trovati outlier.";
                }
            } else {
                addLog('decision', 'Utente ha scelto di non procedere. Analisi interrotta.');
                appState.results[sample.id].error = "Analisi interrotta dall'utente a causa di dati non normali.";
            }
        } else {
            addLog('info', 'I dati sono normali. Scegliere un test per la verifica degli outlier.');

            const testChoices = await multiChoiceModal.show({
               title: `[${sample.name}] - Scelta Test Outlier`,
               bodyContent: 'I dati sembrano seguire una distribuzione normale. Seleziona uno o più test per la verifica di dati anomali:',
               choices: [
                   { id: 'huber', label: 'Huber (MAD)' },
                   { id: 'grubbs', label: 'Grubbs (per un singolo anomalo)' },
                   { id: 'dixon', label: 'Dixon (per piccoli campioni)' }
               ],
               buttons: [
                   { text: "Annulla", value: [], isConfirm: false, class: secondaryBtnClass },
                   { text: "Esegui Test", value: null, isConfirm: true, class: primaryBtnClass }
               ]
            });

            if (testChoices.length === 0) {
                addLog('decision', 'Nessun test per outlier selezionato.');
                // No further action needed if user cancels.
                return;
            }

           addLog('decision', `Test selezionati dall'utente: ${testChoices.join(', ')}`);
           let allOutliers = new Map();

           if (testChoices.includes('huber')) {
               hubersTest(currentData).forEach(o => allOutliers.set(o.index, o.value));
           }
           if (testChoices.includes('grubbs')) {
               grubbsTest(currentData).forEach(o => allOutliers.set(o.index, o.value));
           }
           if (testChoices.includes('dixon')) {
                const dixonResults = dixonsTest(currentData);
                dixonResults.forEach(o => {
                    if (o.status === 'anomalo') {
                        allOutliers.set(o.index, o.value);
                    } else if (o.status === 'disperso') {
                        addLog('info', `Test di Dixon: il valore ${o.value} è stato identificato come disperso (sospetto), ma non rimosso.`);
                    }
                });
           }

           if (allOutliers.size > 0) {
               const outlierValues = Array.from(allOutliers.values()).join(', ');
               addLog('warning', `Dati anomali trovati: ${outlierValues}`);

               const userChoice = await choiceModal.show({
                   title: `[${sample.name}] - Dati Anomali Rilevati`,
                   bodyContent: `<p>Sono stati identificati i seguenti dati anomali: <strong>${outlierValues}</strong>.</p><p class="mt-2">Vuoi rimuoverli prima di procedere con i calcoli finali?</p>`,
                   buttons: [
                       { text: "Mantieni i dati", value: 'keep', class: secondaryBtnClass },
                       { text: "Rimuovi e continua", value: 'remove', class: primaryBtnClass }
                   ]
               });

               if (userChoice === 'remove') {
                   addLog('decision', 'Decisione utente: rimozione dati anomali.');
                   const outlierIndices = Array.from(allOutliers.keys());
                   const cleanedData = currentData.filter((_, index) => !outlierIndices.includes(index));
                   appState.results[sample.id].currentData = cleanedData;
                   currentData = cleanedData;
                   addLog('info', 'Dati anomali rimossi. L\'analisi procederà con i dati puliti.');
               } else {
                   addLog('decision', 'Decisione utente: mantenimento dati anomali.');
                   addLog('info', 'L\'analisi procederà con i dati originali (incluse le anomalie).');
               }
           } else {
               addLog('info', 'Nessun dato anomalo trovato con i test selezionati.');
           }
        }

        // --- CALCOLO STATISTICHE DESCRITTIVE FINALI ---
        if (!appState.results[sample.id].error) {
            const finalData = appState.results[sample.id].currentData;
            addLog('info', `Calcolo delle statistiche descrittive su ${finalData.length} punti dati finali.`);

            if (finalData.length > 0) {
                const nominalValue = (sample.expectedValue !== null && !isNaN(sample.expectedValue) && sample.expectedValue !== '') ? parseFloat(sample.expectedValue) : null;
                const stats = calculateDescriptiveStatistics(finalData, nominalValue);
                appState.results[sample.id].statistics = stats;

                addLog('result', `Statistiche calcolate: Media = ${stats.mean.toPrecision(6)}, Dev. Std. = ${stats.stdDev.toPrecision(6)}, n = ${stats.n}`);

            } else {
                addLog('warning', 'Nessun dato rimasto per il calcolo delle statistiche finali.');
                appState.results[sample.id].error = "Nessun dato rimasto per il calcolo.";
            }
        }

    } catch (e) {
        console.error(`Error in processSample for sample ${sample.id}:`, e);
        if (!appState.results[sample.id]) {
            appState.results[sample.id] = { log: [], error: null };
        }
        appState.results[sample.id].error = e.message;
        appState.results[sample.id].log.push({ type: 'error', message: `Errore fatale: ${e.message}`});
        render();
    }
}

// --- AZIONI PER LA SEZIONE TARATURA ---
function actionAddRegressionRow() {
    const newId = `cal-point-${Date.now()}`;
    appState.calibration.points.push({ id: newId, x: null, y: null, unit: 'µg/L' });
    setDirty();
    renderCalibrationTab();
}

function actionRemoveRegressionRow(id) {
    appState.calibration.points = appState.calibration.points.filter(p => p.id !== id);
    // Also remove any associated uncertainty calculation data
    if (appState.calibrationSolutionUncertainty[id]) {
        delete appState.calibrationSolutionUncertainty[id];
    }
    setDirty();
    render(); // Use full render to update all dependent sections
}

function actionUpdateRegressionPoint(id, field, value) {
    const point = appState.calibration.points.find(p => p.id === id);
    if (!point) return;

    if (field === 'unit') {
        point[field] = value;
    } else {
        const numValue = value === '' ? null : parseFloat(value);
        point[field] = numValue;
    }
    setDirty();
    // When a calibration point value changes, we should also re-render the dependent sections
    render();
}

function actionUpdateManualCalibrationSample(field, value) {
    const numValue = value === '' ? null : parseFloat(value);
    appState.calibration.manualSample[field] = numValue;
    setDirty();
}

function actionUpdateRfCalibrationInput(field, value) {
    const numValue = value === '' ? null : parseFloat(value);
    if (field === 'acceptabilityCriterion') {
        appState.rfCalibration.acceptabilityCriterion = numValue;
    } else if (field === 'manualConc') {
        appState.rfCalibration.manualSample.xk = numValue;
    }
    setDirty();
}

function actionResetRegressionData() {
    // Reset state for regression
    const initialState = getInitialAppState();
    appState.calibration.points = initialState.calibration.points;
    appState.calibration.manualSample = initialState.calibration.manualSample;
    appState.calibration.results = null;

    // Uncheck all checkboxes in the UI
    document.querySelectorAll('#analysis-sample-checklist input[type="checkbox"]').forEach(cb => cb.checked = false);

    setDirty();
    render(); // Re-render to show the cleared state
}

function actionResetRfData() {
    // Reset state for response factor
    const initialState = getInitialAppState();
    appState.rfCalibration.acceptabilityCriterion = initialState.rfCalibration.acceptabilityCriterion;
    appState.rfCalibration.manualSample = initialState.rfCalibration.manualSample;
    appState.rfCalibration.results = null;

    // Uncheck all checkboxes in the UI
    document.querySelectorAll('#rf-sample-checklist input[type="checkbox"]').forEach(cb => cb.checked = false);

    setDirty();
    render(); // Re-render to show the cleared state
}

function actionCalculateRegression() {
    try {
        appState.calibration.results = null;

        const validPoints = appState.calibration.points.filter(p => p.x !== null && p.y !== null && !isNaN(p.x) && !isNaN(p.y));
        const cal_x = validPoints.map(p => p.x);
        const cal_y = validPoints.map(p => p.y);

        const lineParams = calculateRegressionLine(cal_x, cal_y);

        const tasks = [];
        const selectedSampleIds = Array.from(document.querySelectorAll('input[name="calibration_sample_reg"]:checked')).map(cb => cb.value);

        // Optimization: use Maps for O(1) lookups during iteration
        const samplesMap = new Map(appState.samples.map(s => [s.id, s]));
        const treatmentsMap = new Map(appState.treatments.map(t => [t.id, t]));

        selectedSampleIds.forEach(id => {
            if (id.startsWith('spike-')) {
                const sampleId = parseInt(id.replace('spike-', ''), 10);
                const sample = samplesMap.get(sampleId);
                const spikeResults = appState.spikeUncertainty[sampleId]?.results;
                if (sample && spikeResults) {
                    tasks.push({
                        name: sample.name,
                        xk: spikeResults.finalConcentration,
                        p: 1 // Each spike sample is a single data point for this purpose
                    });
                }
            } else {
                const treatmentSample = treatmentsMap.get(id);
                if (treatmentSample && treatmentSample.results) {
                    const originalSample = samplesMap.get(treatmentSample.sampleId);
                    tasks.push({
                        name: originalSample ? originalSample.name : `Campione trattato ${id}`,
                        xk: treatmentSample.results.finalConcentration,
                        p: 1 // Each treated sample is a single data point
                    });
                }
            }
        });

        const { xk, p } = appState.calibration.manualSample;
        if (xk !== null && xk !== '' && !isNaN(xk)) {
            tasks.push({ name: "Campione Manuale", xk: parseFloat(xk), p: p || 1 });
        }

        if (tasks.length === 0) {
            throw new Error("Nessun campione selezionato o valore di concentrazione manuale inserito.");
        }

        const sampleResults = tasks.map(task => {
            const y_predicted = (lineParams.b * task.xk) + lineParams.a;
            const uncertaintyResult = calculateUncertaintyForSample(lineParams, y_predicted, task.p);

            // Inizializza l'oggetto finale con i risultati originali
            let finalUncertainty = {
                ...uncertaintyResult,
                ux_calib_orig: uncertaintyResult.ux, // Salva l'originale
                ux_icv: null,
                source: 'Incertezza Taratura'
            };

            const max_rsd_icv = appState.calibration.max_rsd_icv;
            if (max_rsd_icv !== null && max_rsd_icv > 0) {
                const u_c_taratura_perc = max_rsd_icv / Math.sqrt(3);
                const u_icv = (u_c_taratura_perc / 100) * Math.abs(task.xk);
                finalUncertainty.ux_icv = u_icv;

                if (u_icv > uncertaintyResult.ux) {
                    finalUncertainty.ux = u_icv; // Sovrascrive ux con il valore maggiore
                    finalUncertainty.ux_rel_perc = (task.xk !== 0) ? (u_icv / Math.abs(task.xk)) * 100 : 0;
                    finalUncertainty.source = 'Controllo Taratura';
                }
            }

            return {
                sampleName: task.name,
                nominalConc: task.xk,
                ...finalUncertainty
            };
        });

        appState.calibration.results = {
            line: lineParams,
            samples: sampleResults,
            error: null
        };

    } catch (error) {
        console.error("Errore nel calcolo della regressione:", error);
        appState.calibration.results = { error: error.message };
    }
    render();
}


function actionCalculateResponseFactor() {
    try {
        appState.rfCalibration.results = null; // Reset previous results

        const criterion = appState.rfCalibration.acceptabilityCriterion;
        if (criterion === null || isNaN(criterion) || criterion <= 0) {
            throw new Error("Il criterio di accettabilità deve essere un numero positivo.");
        }

        const utaratura_perc = criterion / Math.sqrt(3);

        const tasks = [];
        const selectedSampleIds = Array.from(document.querySelectorAll('input[name="calibration_sample_rf"]:checked')).map(cb => cb.value);

        // Optimization: use Maps for O(1) lookups during iteration
        const samplesMap = new Map(appState.samples.map(s => [s.id, s]));
        const treatmentsMap = new Map(appState.treatments.map(t => [t.id, t]));

        selectedSampleIds.forEach(id => {
             if (id.startsWith('spike-')) {
                const sampleId = parseInt(id.replace('spike-', ''), 10);
                const sample = samplesMap.get(sampleId);
                const spikeResults = appState.spikeUncertainty[sampleId]?.results;
                if (sample && spikeResults) {
                    tasks.push({
                        name: sample.name,
                        xk: spikeResults.finalConcentration
                    });
                }
            } else {
                const treatmentSample = treatmentsMap.get(id);
                if (treatmentSample && treatmentSample.results) {
                    const originalSample = samplesMap.get(treatmentSample.sampleId);
                    tasks.push({
                        name: originalSample ? originalSample.name : `Campione trattato ${id}`,
                        xk: treatmentSample.results.finalConcentration
                    });
                }
            }
        });

        const { xk } = appState.rfCalibration.manualSample;
        if (xk !== null && xk !== '' && !isNaN(xk)) {
            tasks.push({ name: "Campione Manuale", xk: parseFloat(xk) });
        }

        if (tasks.length === 0) {
            throw new Error("Nessun campione selezionato o valore di concentrazione manuale inserito.");
        }

        const sampleResults = tasks.map(task => {
            const ux_calib_orig = (Math.abs(task.xk) * utaratura_perc) / 100;

            let finalUncertainty = {
                ux: ux_calib_orig,
                ux_calib_orig: ux_calib_orig,
                ux_rel_perc: utaratura_perc,
                ux_icv: null,
                source: 'Incertezza Taratura'
            };

            const max_rsd_icv = appState.calibration.max_rsd_icv;
            if (max_rsd_icv !== null && max_rsd_icv > 0) {
                const u_c_taratura_perc_icv = max_rsd_icv / Math.sqrt(3);
                const u_icv = (u_c_taratura_perc_icv / 100) * Math.abs(task.xk);
                finalUncertainty.ux_icv = u_icv;

                if (u_icv > ux_calib_orig) {
                    finalUncertainty.ux = u_icv;
                    finalUncertainty.ux_rel_perc = (task.xk !== 0) ? (u_icv / Math.abs(task.xk)) * 100 : 0;
                    finalUncertainty.source = 'Controllo Taratura';
                }
            }

            return {
                sampleName: task.name,
                nominalConc: task.xk,
                ...finalUncertainty
            };
        });

        appState.rfCalibration.results = {
            utaratura_perc: utaratura_perc,
            samples: sampleResults,
            error: null
        };

    } catch (error) {
        console.error("Errore nel calcolo del fattore di risposta:", error);
        appState.rfCalibration.results = { error: error.message };
    }
    render(); // This will trigger the UI update
}

// --- AZIONI PER LA SEZIONE INCERTEZZA DI PREPARAZIONE ---

function actionAddSpikeStep(sampleId) {
    const sampleState = appState.spikeUncertainty[sampleId];
    if (!sampleState) return;
    const newStepId = `step-${Date.now()}`;
    sampleState.steps.push({
        id: newStepId,
        dilutionType: 'bringToVolume', // 'bringToVolume' or 'addSolvent'
        dilutionFlask: null,
        addedSolventPipette: null,
        addedSolventVolume: null,
        withdrawals: [
            { id: `w-${Date.now()}`, pipette: null, volume: null }
        ]
    });
    setDirty();
    render();
    actionCalculateSpikeUncertainty(sampleId);
}

function actionRemoveSpikeStep(sampleId, stepId) {
    const sampleState = appState.spikeUncertainty[sampleId];
    if (!sampleState) return;
    sampleState.steps = sampleState.steps.filter(s => s.id !== stepId);
    setDirty();
    render();
    actionCalculateSpikeUncertainty(sampleId);
}

function actionAddSpikeWithdrawal(sampleId, stepId) {
    const step = appState.spikeUncertainty[sampleId]?.steps.find(s => s.id === stepId);
    if (!step) return;
    step.withdrawals.push({ id: `w-${Date.now()}`, pipette: null, volume: null });
    setDirty();
    render();
    actionCalculateSpikeUncertainty(sampleId);
}

function actionRemoveSpikeWithdrawal(sampleId, stepId, withdrawalId) {
    const step = appState.spikeUncertainty[sampleId]?.steps.find(s => s.id === stepId);
    if (!step) return;
    step.withdrawals = step.withdrawals.filter(w => w.id !== withdrawalId);
    setDirty();
    render();
    actionCalculateSpikeUncertainty(sampleId);
}

const ATLAS_LOCKED_CRM_FIELDS = new Set(['initialConcentration', 'initialUncertainty', 'unit', 'productCode', 'lot']);

function actionUpdateCommonSpikeState(field, value) {
    const commonRef = appState.spikeUncertainty.commonReferenceMaterial;
    if (commonRef.atlasCrmAssetId && ATLAS_LOCKED_CRM_FIELDS.has(field)) {
        return;
    }
    if (commonRef.hasOwnProperty(field)) {
        commonRef[field] = value;
        setDirty();
        // When common data changes, we need to recalculate ALL eligible spikes
        appState.samples.forEach(sample => {
            const result = appState.results[sample.id];
            if (result && result.statistics && !result.error && (sample.expectedValue !== null && sample.expectedValue !== '')) {
                // We don't need to re-render inside the loop, the last calculation will trigger it.
                actionCalculateSpikeUncertainty(sample.id);
            }
        });
    }
}

function _updateSpikeStateFromInput({ sampleId, stepId, withdrawalId, field, value }) {
    const sampleState = appState.spikeUncertainty[sampleId];
    if (!sampleState) return;

    if (!stepId && !withdrawalId && sampleState.atlasCrmAssetId && ATLAS_LOCKED_CRM_FIELDS.has(field)) {
        return;
    }

    if (stepId && withdrawalId) {
        const step = sampleState.steps.find(s => s.id === stepId);
        const withdrawal = step?.withdrawals.find(w => w.id === withdrawalId);
        if (withdrawal) { withdrawal[field] = value; }
    } else if (stepId) {
        const step = sampleState.steps.find(s => s.id === stepId);
        if (step) { step[field] = value; }
    } else {
        sampleState[field] = value;
    }
}

function actionUpdateSpikeState({ sampleId, stepId, withdrawalId, field, value }) {
    const sampleState = appState.spikeUncertainty[sampleId];
    if (!sampleState) return;

    if (!stepId && !withdrawalId && sampleState.atlasCrmAssetId && ATLAS_LOCKED_CRM_FIELDS.has(field)) {
        return;
    }

    if (stepId && withdrawalId) {
        const step = sampleState.steps.find(s => s.id === stepId);
        const withdrawal = step?.withdrawals.find(w => w.id === withdrawalId);
        if (withdrawal) { withdrawal[field] = value; }
    } else if (stepId) {
        const step = sampleState.steps.find(s => s.id === stepId);
        if (step) { step[field] = value; }
    } else {
        sampleState[field] = value;
    }

    setDirty();
    render();
    actionCalculateSpikeUncertainty(sampleId);
}

function _get_pipette_uncertainty_contribution(pipetteId, volume, libraries) {
    if (!pipetteId || volume === null || volume <= 0) {
        throw new Error("Dati della pipetta incompleti o non validi.");
    }
    const pipette = libraries.pipettes[pipetteId];
    if (!pipette) {
        throw new Error(`Pipetta con ID '${pipetteId}' non trovata nella libreria.`);
    }
    const points = pipette.calibrationPoints.map(p => p.volume);
    if (volume < Math.min(...points) || volume > Math.max(...points)) {
        throw new ValidationError(`Volume ${volume}mL fuori range per pipetta ${pipetteId}. Range valido: [${Math.min(...points)} - ${Math.max(...points)}].`);
    }

    let uncertainty_U_perc = 0;
    const sortedPoints = pipette.calibrationPoints.slice().sort((a, b) => a.volume - b.volume);

    // --- FIX START ---
    // 1. Check for an exact match first.
    const exactMatch = sortedPoints.find(p => p.volume === volume);
    if (exactMatch) {
        uncertainty_U_perc = exactMatch.U_rel_percent;
    } else {
        // 2. If no exact match, find the interval the volume falls into
        //    and take the max uncertainty of the two bounding points.
        let foundInInterval = false;
        for (let i = 0; i < sortedPoints.length - 1; i++) {
            // Use strict inequality because exact matches are already handled.
            if (volume > sortedPoints[i].volume && volume < sortedPoints[i + 1].volume) {
                uncertainty_U_perc = Math.max(sortedPoints[i].U_rel_percent, sortedPoints[i + 1].U_rel_percent);
                foundInInterval = true;
                break;
            }
        }
        if (!foundInInterval) {
            // This case should ideally not be reached due to the range check at the beginning.
            // It acts as a safeguard against unexpected logic failures.
            throw new Error(`Logica incertezza pipetta fallita per volume ${volume}. Non è stato trovato un punto esatto o un intervallo valido.`);
        }
    }

    // u_rel = (U_rel_perc / 100) / (k=2 * sqrt(3)) -> This is incorrect. It should be U/(k=2) for normal distribution, or U/sqrt(3) for rectangular.
    // The original formula seems to combine both, which is non-standard.
    // Let's assume U is given with k=2, so u = U/2. The relative uncertainty u_rel is (U/2)/100.
    const u_rel = (uncertainty_U_perc / 100) / 2;
    const u_abs = u_rel * volume;

    return { u_abs, u_rel_perc: u_rel * 100, U_perc: uncertainty_U_perc };
}


function actionAddCalSolStep(pointId) {
    const pointState = appState.calibrationSolutionUncertainty[pointId];
    if (!pointState) return;
    const newStepId = `calsol-step-${Date.now()}`;
    pointState.steps.push({
        id: newStepId,
        dilutionFlask: null,
        withdrawals: [
            { id: `calsol-w-${Date.now()}`, pipette: null, volume: null }
        ]
    });
    setDirty();
    render();
    actionCalculateCalibrationSolutionUncertainty(pointId);
}

function actionRemoveCalSolStep(pointId, stepId) {
    const pointState = appState.calibrationSolutionUncertainty[pointId];
    if (!pointState) return;
    pointState.steps = pointState.steps.filter(s => s.id !== stepId);
    setDirty();
    render();
    actionCalculateCalibrationSolutionUncertainty(pointId);
}

function actionAddCalSolWithdrawal(pointId, stepId) {
    const step = appState.calibrationSolutionUncertainty[pointId]?.steps.find(s => s.id === stepId);
    if (!step) return;
    step.withdrawals.push({ id: `calsol-w-${Date.now()}`, pipette: null, volume: null });
    setDirty();
    render();
    actionCalculateCalibrationSolutionUncertainty(pointId);
}

function actionRemoveCalSolWithdrawal(pointId, stepId, withdrawalId) {
    const step = appState.calibrationSolutionUncertainty[pointId]?.steps.find(s => s.id === stepId);
    if (!step) return;
    step.withdrawals = step.withdrawals.filter(w => w.id !== withdrawalId);
    setDirty();
    render();
    actionCalculateCalibrationSolutionUncertainty(pointId);
}

function actionUpdateCalSolState({ pointId, stepId, withdrawalId, field, value }) {
    const pointState = appState.calibrationSolutionUncertainty[pointId];
    if (!pointState) return;

    if (!stepId && !withdrawalId && pointState.atlasCrmAssetId && ATLAS_LOCKED_CRM_FIELDS.has(field)) {
        return;
    }

    if (stepId && withdrawalId) {
        const step = pointState.steps.find(s => s.id === stepId);
        const withdrawal = step?.withdrawals.find(w => w.id === withdrawalId);
        if (withdrawal) {
            withdrawal[field] = value;
        }
    } else if (stepId) {
        const step = pointState.steps.find(s => s.id === stepId);
        if (step) {
            step[field] = value;
        }
    } else {
        pointState[field] = value;
    }
    setDirty();
    actionCalculateCalibrationSolutionUncertainty(pointId);
}

function actionUpdatePreparationAtlasCrm({ scope, targetId, mode, assetId = '', componentIndex = 0, showAll = false }) {
    let targetState = null;
    if (scope === 'common') {
        targetState = appState.spikeUncertainty?.commonReferenceMaterial;
    } else if (scope === 'sample') {
        targetState = appState.spikeUncertainty?.[targetId];
    } else if (scope === 'calsol') {
        if (!appState.calibrationSolutionUncertainty[targetId]) {
            appState.calibrationSolutionUncertainty[targetId] = {
                initialConcentration: null,
                initialUncertainty: null,
                unit: 'mg/L',
                steps: []
            };
        }
        targetState = appState.calibrationSolutionUncertainty[targetId];
    }
    if (!targetState) return;

    const triggerRecalc = () => {
        if (scope === 'common') {
            (appState.samples || []).forEach(sample => {
                const res = appState.results?.[sample.id];
                if (res && res.statistics && !res.error && sample.expectedValue !== null && sample.expectedValue !== '') {
                    actionCalculateSpikeUncertainty(sample.id);
                }
            });
        } else if (scope === 'sample') {
            const sample = (appState.samples || []).find(s => String(s.id) === String(targetId));
            const res = sample ? appState.results?.[sample.id] : null;
            if (sample && res && res.statistics && !res.error && sample.expectedValue !== null && sample.expectedValue !== '') {
                actionCalculateSpikeUncertainty(sample.id);
            }
        } else if (scope === 'calsol') {
            actionCalculateCalibrationSolutionUncertainty(targetId);
        }
    };

    if (mode === 'toggle-show-all') {
        targetState.atlasCrmShowAll = Boolean(showAll);
        setDirty();
        render();
        return;
    }

    if (mode === 'unlock' || (mode === 'select-asset' && !assetId)) {
        targetState.atlasCrmAssetId = '';
        targetState.atlasCrmCertId = '';
        targetState.atlasCrmComponentIndex = 0;
        targetState.atlasCrmComponentName = '';
        setDirty();
        render();
        if (mode === 'unlock' && typeof showToast === 'function') {
            showToast('Campi sbloccati per la modifica manuale (i valori correnti sono stati mantenuti).', 'info');
        }
        return;
    }

    const atlas = typeof ensureCalibrationAtlas === 'function' ? ensureCalibrationAtlas() : null;
    const chosenAssetId = mode === 'select-component' ? targetState.atlasCrmAssetId : assetId;
    const asset = (atlas?.assets || []).find(a => a.id === chosenAssetId && a.category === 'crm');
    if (!asset || typeof extractAtlasCrmComponentEntry !== 'function') {
        targetState.atlasCrmAssetId = '';
        setDirty();
        render();
        return;
    }

    const reqIndex = mode === 'select-component' ? componentIndex : null;
    const extracted = extractAtlasCrmComponentEntry(asset, reqIndex, appState.project?.component || '');
    if (!extracted) return;

    targetState.atlasCrmAssetId = asset.id;
    targetState.atlasCrmCertId = extracted.cert?.id || '';
    targetState.atlasCrmComponentIndex = extracted.componentIndex;
    targetState.atlasCrmComponentName = extracted.component?.name || '';
    targetState.initialConcentration = extracted.initialConcentration;
    targetState.unit = extracted.unit || 'mg/L';
    targetState.initialUncertainty = extracted.initialUncertainty;
    if (Object.prototype.hasOwnProperty.call(targetState, 'productCode') || scope !== 'calsol') {
        targetState.productCode = extracted.productCode || '';
    }
    if (Object.prototype.hasOwnProperty.call(targetState, 'lot') || scope !== 'calsol') {
        targetState.lot = extracted.lot || '';
    }

    setDirty();
    triggerRecalc();
    render();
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
                    // MODIFICA: Non lanciare un errore se i campi sono vuoti, esci silenziosamente.
                    // L'errore verrà mostrato solo se l'utente clicca "Calcola" con dati mancanti.
                    if (isNaN(sourceConc) || isNaN(sourceUnc)) return;

                    currentConcentration = sourceConc;
                    initialConcentrationForSummary = sourceConc;
                    // U% (k=2) -> u_rel
                    const u_rel_initial = (sourceUnc / 100) / 2;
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

function actionCalculateSpikeUncertainty(sampleId) {
    const sampleState = appState.spikeUncertainty[sampleId];
    const resultsContainer = document.getElementById(`spike-results-container-${sampleId}`);

    // Funzione di utilità per pulire i risultati e mostrare errori/informazioni
    const resetAndShowMessage = (message, type = 'error') => {
        if (resultsContainer) {
            if (message) {
                const styleClass = type === 'error' ?
                    'text-red-600 font-semibold' :
                    'text-gray-500 italic';
                resultsContainer.innerHTML = `<span class="${styleClass} text-sm">${message}</span>`;
            } else {
                resultsContainer.innerHTML = '';
            }
        }
        if (sampleState) {
            sampleState.results = null;
            // Pulisce anche i dati intermedi dai passaggi per evitare di visualizzare dati vecchi
            sampleState.steps.forEach(step => {
                step.intermediateConcentration = null;
                step.intermediateUncertaintyRelPerc = null;
                step.flaskUncertaintyRelPerc = null;
                step.addedSolventPipetteUncertaintyRelPerc = null;
                step.addedSolventPipette_U_perc = null;
                step.withdrawals.forEach(w => {
                    w.pipetteUncertaintyRelPerc = null;
                    w.pipetteUncertainty_U_perc = null;
                });
            });
        }
        // NOTA: render() viene chiamato nel blocco finally
    };

    try {
        // Pulisce i risultati precedenti prima di ogni ricalcolo.
        resetAndShowMessage(null);

        const useCommon = appState.spikeUncertainty.useCommonReferenceMaterial;
        const refMaterialData = useCommon
            ? appState.spikeUncertainty.commonReferenceMaterial
            : sampleState;

        // Pulisce le incertezze relative calcolate
        if (sampleState) sampleState.initialUncertaintyRelPerc = null;
        if (useCommon) {
            appState.spikeUncertainty.commonReferenceMaterial.initialUncertaintyRelPerc = null;
        }

        if (!refMaterialData || refMaterialData.initialConcentration === null || refMaterialData.initialConcentration <= 0) {
            return; // Esce silenziosamente se i dati iniziali non sono pronti.
        }

        const sample = appState.samples.find(s => s.id == sampleId);
        if (!sample) throw new Error(`Campione con ID ${sampleId} non trovato.`);
        const targetUnit = sample.unit;
        const sourceUnit = refMaterialData.unit;
        const convertedInitialConcentration = convertConcentration(refMaterialData.initialConcentration, sourceUnit, targetUnit);
        let currentConcentration = convertedInitialConcentration;

        const contributions = []; // Array per memorizzare i contributi di incertezza

        if (refMaterialData.initialUncertainty !== null && refMaterialData.initialUncertainty > 0) {
            const u_rel_initial = (refMaterialData.initialUncertainty / 100) / 2;
            contributions.push({ name: 'Materiale di Riferimento', u_rel: u_rel_initial });
            const uncertaintyRelPerc = u_rel_initial * 100;
            if (useCommon) {
                appState.spikeUncertainty.commonReferenceMaterial.initialUncertaintyRelPerc = uncertaintyRelPerc;
            } else if (sampleState) {
                sampleState.initialUncertaintyRelPerc = uncertaintyRelPerc;
            }
        }

        sampleState.steps.forEach((step, index) => {
            if (step.withdrawals.length === 0) throw new IncompleteDataError('Aggiungere almeno un prelievo.');
            if (step.withdrawals.some(w => !w.pipette || w.volume === null || w.volume <= 0)) {
                 throw new IncompleteDataError('Compilare tutti i campi del prelievo (pipetta e volume).');
            }

            let totalWithdrawalVolume = 0;
            let sum_u_abs_sq_withdrawals = 0;

            for (const w of step.withdrawals) {
                if (!w) continue;
                totalWithdrawalVolume += w.volume;
                const contrib = _get_pipette_uncertainty_contribution(w.pipette, w.volume, appState.libraries);
                w.pipetteUncertainty_U_perc = contrib.U_perc;
                w.pipetteUncertaintyRelPerc = contrib.u_rel_perc;
                sum_u_abs_sq_withdrawals += (contrib.u_abs * contrib.u_abs);
            }
            const u_abs_total_withdrawal = Math.sqrt(sum_u_abs_sq_withdrawals);

            if (step.dilutionType === 'addSolvent') {
                if (!step.addedSolventPipette || !step.addedSolventVolume || step.addedSolventVolume <= 0) {
                    throw new IncompleteDataError("Compilare i dati per l'aggiunta di solvente (pipetta e volume).");
                }
                const Vi = totalWithdrawalVolume;
                const u_abs_Vi = u_abs_total_withdrawal;
                const solvent_contrib = _get_pipette_uncertainty_contribution(step.addedSolventPipette, step.addedSolventVolume, appState.libraries);
                const Va = step.addedSolventVolume;
                const u_abs_Va = solvent_contrib.u_abs;
                step.addedSolventPipetteUncertaintyRelPerc = solvent_contrib.u_rel_perc;
                step.addedSolventPipette_U_perc = solvent_contrib.U_perc;
                const Vf = Vi + Va;
                const u_abs_Vf = Math.sqrt((u_abs_Vi * u_abs_Vi) + (u_abs_Va * u_abs_Va));

                const u_rel_Vi = Vi > 0 ? u_abs_Vi / Vi : 0;
                const u_rel_Vf = Vf > 0 ? u_abs_Vf / Vf : 0;
                contributions.push({ name: `Volume Prelievo (Pass. ${index + 1})`, u_rel: u_rel_Vi });
                contributions.push({ name: `Volume Finale (Pass. ${index + 1})`, u_rel: u_rel_Vf });

                currentConcentration = currentConcentration * (Vi / Vf);
            } else { // bringToVolume
                if (!step.dilutionFlask) throw new IncompleteDataError('Selezionare un matraccio di diluizione.');
                const u_rel_total_withdrawal = totalWithdrawalVolume > 0 ? u_abs_total_withdrawal / totalWithdrawalVolume : 0;
                contributions.push({ name: `Prelievo (Pass. ${index + 1})`, u_rel: u_rel_total_withdrawal });

                const flask = appState.libraries.glassware[step.dilutionFlask];
                const u_rel_flask = (flask.uncertainty / flask.volume / Math.sqrt(3));
                step.flaskUncertaintyRelPerc = u_rel_flask * 100;
                contributions.push({ name: `Matraccio (Pass. ${index + 1})`, u_rel: u_rel_flask });

                currentConcentration = currentConcentration * (totalWithdrawalVolume / flask.volume);
            }

            const current_total_u_rel_sq = contributions.reduce((sum, c) => sum + (c.u_rel * c.u_rel), 0);
            step.intermediateConcentration = currentConcentration;
            step.intermediateUncertaintyRelPerc = Math.sqrt(current_total_u_rel_sq) * 100;
        });

        const sum_u_rel_sq = contributions.reduce((sum, c) => sum + (c.u_rel * c.u_rel), 0);
        const final_u_rel = Math.sqrt(sum_u_rel_sq);
        const final_u_abs = final_u_rel * currentConcentration;
        const final_u_rel_perc = final_u_rel * 100;

        let summaryLines = [];
        let concentrationBeforeStep = convertedInitialConcentration;
        sampleState.steps.forEach((step, index) => {
            const withdrawalsText = step.withdrawals.map(w => `${w.volume} mL (pipetta: ${w.pipette})`).join(' e ');
            const initialConcForStep = concentrationBeforeStep;
            const finalConcForStep = step.intermediateConcentration;
            let finalVolumeText;
            if (step.dilutionType === 'addSolvent') {
                const totalWithdrawalVolume = step.withdrawals.reduce((sum, w) => sum + parseFloat(String(w.volume).replace(',', '.')), 0);
                const addedSolventVolume = parseFloat(String(step.addedSolventVolume).replace(',', '.'));
                const finalVolume = totalWithdrawalVolume + addedSolventVolume;
                finalVolumeText = `aggiungendo ${addedSolventVolume} mL di solvente per un volume finale di ${finalVolume.toFixed(2)} mL`;
            } else {
                const flask = appState.libraries.glassware[step.dilutionFlask];
                finalVolumeText = `a ${flask.volume} mL`;
            }
            summaryLines.push(`<b>Passaggio ${index + 1}:</b> Prelievo di ${withdrawalsText} da soluzione a ${initialConcForStep.toPrecision(4)} ${targetUnit}. Diluizione ${finalVolumeText} per una concentrazione finale di ${finalConcForStep.toPrecision(4)} ${targetUnit}.`);
            concentrationBeforeStep = finalConcForStep;
        });
        const summary = summaryLines.join('<br>');

        const nominalValue = parseFloat(sample.expectedValue);
        const calculatedConcentration = currentConcentration;
        const meanValue = appState.results[sampleId]?.statistics?.mean;
        let preparationCheck = null;
        let accuracyCheck = null;

        if (!isNaN(nominalValue) && !isNaN(calculatedConcentration)) {
            const diff = Math.abs(nominalValue - calculatedConcentration);
            const threshold = 0.005 * nominalValue;
            const isCorrect = diff < threshold;
            preparationCheck = {
                isCorrect: isCorrect,
                message: isCorrect ? 'Superato: la concentrazione calcolata è sufficientemente vicina al valore nominale.' : 'Fallito: la concentrazione calcolata differisce dal valore nominale di oltre lo 0.5%. Si raccomanda di controllare i calcoli e la procedura di preparazione.',
                details: `Differenza: ${diff.toPrecision(3)}, Soglia: ${threshold.toPrecision(3)}`
            };
        }

        if (preparationCheck && preparationCheck.isCorrect && !isNaN(meanValue) && !isNaN(nominalValue)) {
            const absoluteUncertainty = final_u_rel * nominalValue;
            if (absoluteUncertainty > 1e-12) {
                const ratio = Math.abs(meanValue - nominalValue) / absoluteUncertainty;
                const isAccurate = ratio <= 2;
                accuracyCheck = {
                    isAccurate: isAccurate,
                    message: isAccurate ? "Superato: la media delle misure è compatibile con il valore nominale, tenendo conto dell'incertezza di preparazione. Il metodo è considerato esatto." : "Fallito: la media delle misure si discosta significativamente dal valore nominale, anche considerando l'incertezza di preparazione. Il metodo non è considerato esatto.",
                    details: `Rapporto: ${ratio.toFixed(3)} (soglia: <= 2)`
                };
            } else {
                accuracyCheck = { isAccurate: false, message: 'Non calcolabile: incertezza di preparazione è zero.', details: '' };
            }
        }

        sampleState.results = {
            finalConcentration: currentConcentration,
            u_comp: final_u_abs,
            u_comp_rel_perc: final_u_rel_perc,
            summary: summary,
            preparationCheck: preparationCheck,
            accuracyCheck: accuracyCheck,
            contributions: contributions // Aggiungo l'array dei contributi
        };

    } catch (e) {
        if (e instanceof ValidationError || e instanceof IncompleteDataError) {
            resetAndShowMessage(e.message, 'info');
        } else {
            resetAndShowMessage(e.message, 'error');
            console.error("Errore nel calcolo dello spike:", e);
        }
    } finally {
        // --- REFRESH LOGIC ---
        // Dopo aver calcolato lo spike, aggiorna le catene di trattamento che dipendono da esso.
        appState.treatments.forEach(ts => {
            if (ts.treatments.length > 0 && ts.treatments[0].source.type === 'spike' && ts.treatments[0].source.spikeSampleId == sampleId) {
                actionCalculateTreatmentChain(ts.id);
            }
        });

        // Ricalcola la taratura se dipende da un trattamento che a sua volta dipende da questo spike.
        // Il modo più semplice è ricalcolare se esistono già dei risultati.
        if (appState.calibration.results) {
            actionCalculateRegression();
        }
        if (appState.rfCalibration.results) {
            actionCalculateResponseFactor();
        }

        render(); // Renderizza tutto alla fine della catena di aggiornamenti.
    }
}

function actionCalculateCalibrationSolutionUncertainty(pointId) {
    const pointState = appState.calibrationSolutionUncertainty[pointId];
    const point = appState.calibration.points.find(p => p.id === pointId);
    const resultsContainer = document.getElementById(`calsol-results-container-${pointId}`);

    // Funzione di utilità per pulire i risultati e mostrare messaggi
    const resetAndShowMessage = (message, type = 'error') => {
        if (resultsContainer) {
            if (message) {
                const styleClass = type === 'error'
                    ? 'text-red-600 font-semibold'
                    : 'text-gray-500 italic';
                resultsContainer.innerHTML = `<span class="${styleClass} text-sm">${message}</span>`;
            } else {
                resultsContainer.innerHTML = '';
            }
        }
        pointState.results = null;
        pointState.initialUncertaintyRelPerc = null;
        pointState.steps.forEach(step => {
            step.intermediateConcentration = null;
            step.intermediateUncertaintyRelPerc = null;
            step.flaskUncertaintyRelPerc = null;
            step.withdrawals.forEach(w => {
                w.pipetteUncertaintyRelPerc = null;
                w.pipetteUncertainty_U_perc = null;
            });
        });
        render();
    };

    try {
        resetAndShowMessage(null);

        if (pointState.initialConcentration === null || pointState.initialConcentration <= 0) {
            return;
        }

        const targetUnit = point.unit;
        const sourceUnit = pointState.unit;
        const convertedInitialConcentration = convertConcentration(pointState.initialConcentration, sourceUnit, targetUnit);

        let currentConcentration = convertedInitialConcentration;
        let sum_u_rel_sq = 0;

        if (pointState.initialUncertainty !== null && pointState.initialUncertainty > 0) {
            const u_rel_initial = (pointState.initialUncertainty / 100) / 2;
            sum_u_rel_sq += (u_rel_initial * u_rel_initial);
            pointState.initialUncertaintyRelPerc = u_rel_initial * 100;
        }

        for (const step of pointState.steps) {
            if (step.withdrawals.length === 0) {
                throw new IncompleteDataError(`Aggiungere almeno un prelievo.`);
            }
            if (step.withdrawals.some(w => !w.pipette || w.volume === null || w.volume <= 0)) {
                throw new IncompleteDataError(`Compilare i campi del prelievo (pipetta, volume).`);
            }
            if (!step.dilutionFlask) {
                throw new IncompleteDataError(`Selezionare un matraccio di diluizione.`);
            }

            let totalWithdrawalVolume = 0;
            let sum_u_abs_sq_withdrawals = 0;

            for (const w of step.withdrawals) {
                totalWithdrawalVolume += w.volume;
                const contrib = _get_pipette_uncertainty_contribution(w.pipette, w.volume, appState.libraries);
                w.pipetteUncertainty_U_perc = contrib.U_perc;
                w.pipetteUncertaintyRelPerc = contrib.u_rel_perc;
                sum_u_abs_sq_withdrawals += (contrib.u_abs * contrib.u_abs);
            }
            const u_abs_total_withdrawal = Math.sqrt(sum_u_abs_sq_withdrawals);
            const u_rel_sq_total_withdrawal = totalWithdrawalVolume > 0 ? (u_abs_total_withdrawal / totalWithdrawalVolume * u_abs_total_withdrawal / totalWithdrawalVolume) : 0;

            const flask = appState.libraries.glassware[step.dilutionFlask];
            const u_rel_flask = (flask.uncertainty / flask.volume / Math.sqrt(3));
            step.flaskUncertaintyRelPerc = u_rel_flask * 100;
            const u_rel_sq_flask = (u_rel_flask * u_rel_flask);

            sum_u_rel_sq += u_rel_sq_total_withdrawal + u_rel_sq_flask;
            currentConcentration = currentConcentration * (totalWithdrawalVolume / flask.volume);

            step.intermediateConcentration = currentConcentration;
            step.intermediateUncertaintyRelPerc = Math.sqrt(sum_u_rel_sq) * 100;
        }

        const final_u_rel = Math.sqrt(sum_u_rel_sq);
        const final_u_abs = final_u_rel * currentConcentration;
        const final_u_rel_perc = final_u_rel * 100;

        pointState.results = {
            finalConcentration: currentConcentration,
            u_comp: final_u_abs,
            u_comp_rel_perc: final_u_rel_perc,
        };

        render();

    } catch (e) {
        if (e instanceof IncompleteDataError) {
            resetAndShowMessage(e.message, 'info');
        } else {
            resetAndShowMessage(e.message, 'error');
        }
        console.error("Errore nel calcolo della soluzione di taratura:", e);
    }
}

// --- LOGICA PER CRITERI DI INCERTEZZA GARANTITA ---

/**
 * Calcola l'incertezza relativa estesa massima (U%) per ogni volume nominale di pipetta dalla libreria.
 * @param {object} pipettesLibrary - La libreria delle pipette dallo stato dell'app.
 * @returns {object} Un oggetto dove le chiavi sono i volumi e i valori sono le U% massime.
 */
function calcola_criteri_pipette_max(pipettesLibrary) {
    const maxUncertainties = {};
    for (const pipetteId in pipettesLibrary) {
        const pipette = pipettesLibrary[pipetteId];
        pipette.calibrationPoints.forEach(point => {
            const { volume, U_rel_percent } = point;
            if (!maxUncertainties[volume] || U_rel_percent > maxUncertainties[volume]) {
                maxUncertainties[volume] = U_rel_percent;
            }
        });
    }
    return maxUncertainties;
}


/**
 * Raggruppa le pipette della libreria in base ai loro punti di taratura.
 * Due pipette sono considerate "equivalenti" se hanno esattamente gli stessi volumi di taratura.
 * @param {object} pipettesLibrary - La libreria delle pipette dallo stato dell'app.
 * @returns {Map<string, string[]>} Una mappa dove la chiave è una stringa che rappresenta
 *   il profilo di taratura (es. "0.5;2.5;5") e il valore è un array di ID di pipette
 *   che condividono quel profilo.
 */
function groupEquivalentPipettes(pipettesLibrary) {
    const groups = new Map();
    for (const pipetteId in pipettesLibrary) {
        const pipette = pipettesLibrary[pipetteId];
        // Estrai i volumi, ordinali numericamente e crea una chiave univoca.
        const profileKey = pipette.calibrationPoints
            .map(p => p.volume)
            .sort((a, b) => a - b)
            .join(';');

        if (!groups.has(profileKey)) {
            groups.set(profileKey, []);
        }
        groups.get(profileKey).push(pipetteId);
    }
    return groups;
}

/**
 * Calcola le incertezze massime per ogni punto di taratura all'interno di un gruppo di pipette equivalenti.
 * @param {string[]} groupPipetteIds - Un array di ID di pipette che appartengono allo stesso gruppo di equivalenza.
 * @param {object} pipettesLibrary - La libreria completa delle pipette.
 * @returns {Map<number, number>} Una mappa dove la chiave è il volume di taratura e il valore è la
 *   massima U_rel_percent trovata per quel volume tra tutte le pipette nel gruppo.
 */
function getGroupMaxUncertainties(groupPipetteIds, pipettesLibrary) {
    const maxUncertainties = new Map();
    groupPipetteIds.forEach(pipetteId => {
        const pipette = pipettesLibrary[pipetteId];
        if (pipette) {
            pipette.calibrationPoints.forEach(point => {
                const { volume, U_rel_percent } = point;
                if (!maxUncertainties.has(volume) || U_rel_percent > maxUncertainties.get(volume)) {
                    maxUncertainties.set(volume, U_rel_percent);
                }
            });
        }
    });
    return maxUncertainties;
}

/**
 * Trova l'incertezza garantita per un dato volume prelevato con una specifica pipetta.
 * La logica identifica il gruppo di pipette equivalenti, calcola le incertezze massime per
 * quel gruppo, e seleziona il valore più conservativo basato sui punti di taratura che
 * racchiudono il volume di interesse.
 * @param {string} pipetteId - L'ID della pipetta utilizzata per il prelievo.
 * @param {number} withdrawalVolume - Il volume effettivo prelevato.
 * @param {object} projectState - L'intero stato dell'applicazione.
 * @returns {number} L'incertezza massima garantita (U_rel_percent) da utilizzare.
 */
function findGuaranteedPipetteUncertainty(pipetteId, withdrawalVolume, projectState) {
    const numWithdrawalVolume = parseFloat(String(withdrawalVolume).replace(',', '.'));
    if (isNaN(numWithdrawalVolume)) {
        throw new Error(`Volume di prelievo "${withdrawalVolume}" non è un numero valido.`);
    }

    const { pipettes: pipettesLibrary } = projectState.libraries;
    const pipetteInUse = pipettesLibrary[pipetteId];
    if (!pipetteInUse) {
        throw new Error(`Pipetta ${pipetteId} non trovata nella libreria.`);
    }

    // 1. Raggruppa tutte le pipette per profilo di taratura
    const equivalentPipetteGroups = groupEquivalentPipettes(pipettesLibrary);

    // 2. Trova il gruppo a cui appartiene la pipetta in uso
    const profileKey = pipetteInUse.calibrationPoints
        .map(p => p.volume)
        .sort((a, b) => a - b)
        .join(';');
    const targetGroup = equivalentPipetteGroups.get(profileKey);

    if (!targetGroup) {
        // Questo caso non dovrebbe mai accadere se la pipetta è nella libreria
        throw new Error(`Impossibile trovare un gruppo di equivalenza per la pipetta ${pipetteId}.`);
    }

    // 3. Calcola le incertezze massime per quel gruppo
    const groupMaxUncertainties = getGroupMaxUncertainties(targetGroup, pipettesLibrary);

    // 4. Trova l'incertezza corretta per il volume di prelievo
    const sortedVols = [...groupMaxUncertainties.keys()].sort((a, b) => a - b);

    // Caso A: Corrispondenza esatta
    if (groupMaxUncertainties.has(numWithdrawalVolume)) {
        return groupMaxUncertainties.get(numWithdrawalVolume);
    }

    // Caso B: Volume compreso in un intervallo
    for (let i = 0; i < sortedVols.length - 1; i++) {
        if (numWithdrawalVolume > sortedVols[i] && numWithdrawalVolume < sortedVols[i+1]) {
            const lowerUncertainty = groupMaxUncertainties.get(sortedVols[i]);
            const upperUncertainty = groupMaxUncertainties.get(sortedVols[i+1]);
            return Math.max(lowerUncertainty, upperUncertainty);
        }
    }

    // Caso C: Il volume è fuori dall'intervallo di taratura (non dovrebbe accadere per la validazione dell'input)
    // Come fallback, si potrebbe lanciare un errore più specifico o usare il valore più vicino,
    // ma dato che il flusso di lavoro prevede la validazione del volume, questo errore indica un problema logico.
    throw new Error(`Nessun criterio di incertezza applicabile trovato per il volume ${numWithdrawalVolume} mL con la pipetta ${pipetteId}.`);
}

/**
 * Calcola l'incertezza relativa estesa massima (U%) per ogni volume di matraccio dalla libreria.
 * L'incertezza viene calcolata dalla tolleranza, assumendo una distribuzione rettangolare (u = tol / sqrt(3))
 * e un fattore di copertura k=2 (U = 2u).
 * @param {object} glasswareLibrary - La libreria della vetreria dallo stato dell'app.
 * @returns {object} Un oggetto dove le chiavi sono i volumi e i valori sono le U% massime.
 */
function calcola_criteri_matracci_max(glasswareLibrary) {
    const maxUncertainties = {};
    for (const itemName in glasswareLibrary) {
        const item = glasswareLibrary[itemName];
        const { volume, uncertainty: tolerance } = item;
        if (volume > 0) {
            // U_rel = 2 * u_rel = 2 * (u_abs / volume) = 2 * (tolerance / sqrt(3)) / volume
            const U_rel_percent = (2 * tolerance / (volume * Math.sqrt(3))) * 100;
            if (!maxUncertainties[volume] || U_rel_percent > maxUncertainties[volume]) {
                maxUncertainties[volume] = U_rel_percent;
            }
        }
    }
    return maxUncertainties;
}


function calculateGuaranteedPreparationUncertainty(treatmentSample, projectState) {
    // DIAGNOSTIC LOGGING

    const methodId = projectState.project.method;
    const method = projectState.libraries.methods[methodId];
    if (!method) throw new Error(`Dati per il metodo ${methodId} non trovati.`);

    let sum_u_rel_sq = 0;

    // 1. Contributo del materiale di riferimento (U% con k=2 -> u_rel = U% / 200)
    const U_ref_mat_perc = method.u_rif_perc;
    if (U_ref_mat_perc === undefined || U_ref_mat_perc === null) throw new Error(`Criterio 'u_rif_perc' non definito per il metodo ${methodId}.`);
    const u_rel_ref_mat = (U_ref_mat_perc / 100) / 2;
    sum_u_rel_sq += (u_rel_ref_mat * u_rel_ref_mat);

    // 2. Contributi dalla catena di trattamento
    treatmentSample.treatments.forEach((treatment, index) => {
        const stepNum = index + 1;

        if (treatment.type === 'diluizione') {
            let sum_u_abs_sq_withdrawals = 0;
            let totalWithdrawalVolume = 0;
            treatment.withdrawals.forEach(w => {
                const withdrawalVolume = parseFloat(String(w.volume).replace(',', '.'));
                if (!w.pipette || isNaN(withdrawalVolume) || withdrawalVolume <= 0) throw new Error(`Diluizione (Passaggio ${stepNum}): Dati di prelievo incompleti o non validi.`);

                const U_pipette_garantita_perc = findGuaranteedPipetteUncertainty(w.pipette, withdrawalVolume, projectState);
                const u_rel_pipette = (U_pipette_garantita_perc / 100) / 2;
                const u_abs_pipette = u_rel_pipette * withdrawalVolume;
                sum_u_abs_sq_withdrawals += (u_abs_pipette * u_abs_pipette);
                totalWithdrawalVolume += withdrawalVolume;
            });

            if (treatment.dilutionType === 'addSolvent') {
                const addedSolventVolume = parseFloat(String(treatment.addedSolventVolume).replace(',', '.'));
                if (!treatment.addedSolventPipette || isNaN(addedSolventVolume) || addedSolventVolume <= 0) {
                    throw new Error(`Diluizione (Passaggio ${stepNum}): Dati per l'aggiunta di solvente incompleti o non validi.`);
                }
                const u_abs_total_withdrawal = Math.sqrt(sum_u_abs_sq_withdrawals);

                const U_solvent_pipette_perc = findGuaranteedPipetteUncertainty(treatment.addedSolventPipette, addedSolventVolume, projectState);
                const u_rel_solvent_pipette = (U_solvent_pipette_perc / 100) / 2;
                const u_abs_solvent = u_rel_solvent_pipette * addedSolventVolume;

                const Vi = totalWithdrawalVolume;
                const Va = addedSolventVolume;
                const Vf = Vi + Va;

                const u_abs_Vf = Math.sqrt((u_abs_total_withdrawal * u_abs_total_withdrawal) + (u_abs_solvent * u_abs_solvent));

                const u_rel_sq_Vi = Vi > 0 ? (u_abs_total_withdrawal / Vi * u_abs_total_withdrawal / Vi) : 0;
                const u_rel_sq_Vf = Vf > 0 ? (u_abs_Vf / Vf * u_abs_Vf / Vf) : 0;
                sum_u_rel_sq += u_rel_sq_Vi + u_rel_sq_Vf;

            } else { // 'bringToVolume'
                const u_rel_sq_withdrawals = totalWithdrawalVolume > 0 ? sum_u_abs_sq_withdrawals / (totalWithdrawalVolume * totalWithdrawalVolume) : 0;
                sum_u_rel_sq += u_rel_sq_withdrawals;

                if (!treatment.dilutionFlask) throw new Error(`Diluizione (Passaggio ${stepNum}): Matraccio di diluizione non selezionato.`);
                const flask = projectState.libraries.glassware[treatment.dilutionFlask];
                if (!flask) throw new Error(`Diluizione (Passaggio ${stepNum}): Matraccio '${treatment.dilutionFlask}' non trovato in libreria.`);
                const u_rel_flask = (flask.uncertainty / flask.volume) / Math.sqrt(3);
                sum_u_rel_sq += (u_rel_flask * u_rel_flask);
            }

        } else if (treatment.type === 'estrazione' || treatment.type === 'concentrazione') {
            if (!treatment.initialVolumeFlask) throw new Error(`${treatment.type.charAt(0).toUpperCase() + treatment.type.slice(1)} (Passaggio ${stepNum}): Manca il matraccio del volume iniziale.`);
            const initialFlask = projectState.libraries.glassware[treatment.initialVolumeFlask];
            if (!initialFlask) throw new Error(`${treatment.type.charAt(0).toUpperCase() + treatment.type.slice(1)} (Passaggio ${stepNum}): Matraccio iniziale '${treatment.initialVolumeFlask}' non trovato in libreria.`);
            const u_rel_initial_flask = (initialFlask.uncertainty / initialFlask.volume) / Math.sqrt(3);
            sum_u_rel_sq += (u_rel_initial_flask * u_rel_initial_flask);

            let u_rel_sq_final_volume = 0;

            if (treatment.type === 'concentrazione' || (treatment.type === 'estrazione' && treatment.extractionMethod === 'matraccio')) {
                if (!treatment.finalVolumeFlask) throw new Error(`${treatment.type.charAt(0).toUpperCase() + treatment.type.slice(1)} (Passaggio ${stepNum}): Manca il matraccio del volume finale.`);
                const finalFlask = projectState.libraries.glassware[treatment.finalVolumeFlask];
                if (!finalFlask) throw new Error(`${treatment.type.charAt(0).toUpperCase() + treatment.type.slice(1)} (Passaggio ${stepNum}): Matraccio finale '${treatment.finalVolumeFlask}' non trovato in libreria.`);
                const u_rel_final_flask = (finalFlask.uncertainty / finalFlask.volume) / Math.sqrt(3);
                u_rel_sq_final_volume = (u_rel_final_flask * u_rel_final_flask);
            } else if (treatment.type === 'estrazione' && treatment.extractionMethod === 'pipetta') {
                if (!treatment.finalVolumeAliquots || treatment.finalVolumeAliquots.length === 0) {
                    throw new Error(`Estrazione (Pipetta, Passaggio ${stepNum}): Aggiungere almeno un'aliquota.`);
                }
                let sum_u_abs_sq_aliquots = 0;
                let totalAliquotVolume = 0;
                treatment.finalVolumeAliquots.forEach(aliquot => {
                    const aliquotVolume = parseFloat(String(aliquot.volume).replace(',', '.'));
                    if (isNaN(aliquotVolume) || aliquotVolume <= 0) throw new Error(`Estrazione (Pipetta, Passaggio ${stepNum}): Volume aliquota non valido.`);
                    if (!aliquot.pipette) throw new Error(`Estrazione (Pipetta, Passaggio ${stepNum}): Pipetta non selezionata per aliquota.`);

                    const U_pipette_garantita_perc = findGuaranteedPipetteUncertainty(aliquot.pipette, aliquotVolume, projectState);
                    const u_rel_pipette = (U_pipette_garantita_perc / 100) / 2;
                    const u_abs_pipette = u_rel_pipette * aliquotVolume;
                    sum_u_abs_sq_aliquots += (u_abs_pipette * u_abs_pipette);
                    totalAliquotVolume += aliquotVolume;
                });

                if (totalAliquotVolume > 0) {
                    u_rel_sq_final_volume = sum_u_abs_sq_aliquots / (totalAliquotVolume * totalAliquotVolume);
                }
            }
            sum_u_rel_sq += u_rel_sq_final_volume;
        }
    });

    return Math.sqrt(sum_u_rel_sq) * 100; // Restituisce u_prep %
}


function calculateGuaranteedExpandedUncertainty(sampleId, projectState) {
    try {
        const sample = projectState.samples.find(s => s.id === sampleId);
        const methodId = projectState.project.method;
        const method = projectState.libraries.methods[methodId];

        if (!sample) return { error: "Campione non trovato." };
        if (!methodId) return { error: "Nessun metodo selezionato nel progetto." };
        if (!method) return { error: `Dati per il metodo ${methodId} non trovati.` };

        const contributions = [];

        // 1. Contributo Ripetibilità (da CV% massimo)
        const U_rep_perc = method.cv_perc;
        if (U_rep_perc === undefined) return { error: `Criterio 'cv_perc' non definito per il metodo ${methodId}.` };
        contributions.push({ name: 'Ripetibilità (CV% max)', value: U_rep_perc / 100 }); // CV% è già una incertezza tipo (s/media)

        // 2. Contributo Taratura (da controllo di taratura massimo)
        const U_cal_perc = method.u_icv_perc;
        if (U_cal_perc === undefined) return { error: `Criterio 'u_icv_perc' non definito per il metodo ${methodId}.` };
        contributions.push({ name: 'Taratura (Criterio ICV max)', value: (U_cal_perc / 100) / Math.sqrt(3) }); // Rettangolare: u_rel = (U% / 100) / sqrt(3)

        // 3. Contributo Preparazione (ricalcolato con criteri massimi)
        const treatmentSample = projectState.treatments.find(ts => ts.sampleId === sampleId);
        if (treatmentSample && treatmentSample.treatments.length > 0) {
            const u_prep_perc = calculateGuaranteedPreparationUncertainty(treatmentSample, projectState);
            contributions.push({ name: 'Preparazione (Criteri max)', value: u_prep_perc / 100 });
        }

        const u_c_rel = Math.sqrt(contributions.reduce((sum, c) => sum + (c.value * c.value), 0));
        const k = 2; // Fisso per l'incertezza garantita
        const U_rel_perc = k * u_c_rel * 100;
        const U_abs = (U_rel_perc / 100) * (sample.expectedValue || projectState.results[sampleId]?.statistics?.mean || 0);

        return {
            U_abs,
            U_rel_perc,
            k,
            v_eff: Infinity, // Gradi di libertà infiniti per calcolo basato su criteri
            contributions,
            error: null
        };

    } catch (e) {
        console.error(`Errore in calculateGuaranteedExpandedUncertainty: ${e.message}`);
        return { error: e.message };
    }
}


// --- CORE CALCULATION LOGIC FOR EXPANDED UNCERTAINTY ---

function calculateExpandedUncertainty(sampleId, projectState) {
    try {
        const sample = projectState.samples.find(s => s.id === sampleId);
        if (!sample) return { error: "Campione non trovato." };

        const stats = projectState.results[sampleId]?.statistics;
        if (!stats) return { error: "Statistiche di base non calcolate." };

        const contributions = [];

        if (sample.mode === 'sst') {
            // --- SST SPECIFIC UNCERTAINTY LOGIC ---

            // 1. Repeatability (CV%)
            // Formula: u_r% = SD / Mean * 100 (which is CV%)
            if (stats.cv_percent > 0 && stats.n > 1) {
                contributions.push({
                    name: 'Ripetibilità (u_r%)',
                    value: stats.cv_percent / 100,
                    dof: stats.n - 1
                });
            }

            // 2. Net Weight Uncertainty (u_Wnet%)
            // Formula: u_Wnet = sqrt(2) * u_L
            // u_L = (alpha + beta * R) / 2
            // R = Mean Net Weight (stats.mean)
            const balance = projectState.libraries.balances[sample.balanceId];
            if (!balance) return { error: "Bilancia non selezionata o non trovata in libreria." };

            // 3. Volume Uncertainty (u_V%) - Needed first to back-calculate Weight
            const glassware = projectState.libraries.glassware[sample.glasswareId];
            if (!glassware) return { error: "Vetreria non selezionata o non trovata in libreria." };

            const u_V_abs = glassware.uncertainty / Math.sqrt(3);
            const u_V_rel = u_V_abs / glassware.volume;

            contributions.push({
                name: 'Volume (u_V%)',
                value: u_V_rel,
                dof: Infinity // Type B
            });

            // 2. Net Weight Uncertainty (u_Wnet%)
            // Formula: u_Wnet = sqrt(2) * u_L
            // u_L = (alpha + beta * R) / 2

            // stats.mean is Concentration (mg/L). We need Mean Net Weight (R) in grams.
            // Concentration = (R * 1000) / Volume_L
            // R = (Concentration * Volume_L) / 1000
            const volume_L = glassware.volume / 1000;
            const R = (stats.mean * volume_L) / 1000;

            // Note: R in grams. Alpha in grams. Beta dimensionless.
            const alpha = balance.alpha !== null ? balance.alpha : 0;
            const beta = balance.beta !== null ? balance.beta : 0;

            // U_gl = alpha + beta * R
            const U_gl = alpha + (beta * R);
            // u_L = U_gl / 2 (from prompt: "calcolando U_gl... diviso per 2")
            const u_L = U_gl / 2;
            // u_Wnet = sqrt(2) * u_L
            const u_Wnet = Math.sqrt(2) * u_L;

            // Relative u_Wnet% = (u_Wnet / R)
            const u_Wnet_rel = (R > 1e-9) ? u_Wnet / R : 0;

            contributions.push({
                name: 'Peso Netto (u_Wnet%)',
                value: u_Wnet_rel,
                dof: Infinity // Type B
            });

            // Calculate Combined and Expanded
            const u_c_rel = Math.sqrt(contributions.reduce((sum, c) => sum + (c.value * c.value), 0));
            const k = 2; // Fixed k=2 for SST
            const U_rel_perc = k * u_c_rel * 100;

            // Final Result
            // stats.mean is already SST concentration (mg/L)
            const U_abs = (U_rel_perc / 100) * stats.mean;

            return {
                U_abs,
                U_rel_perc,
                u_c_rel,
                k: k,
                v_eff: Infinity,
                contributions,
                finalConcentration: stats.mean, // stats.mean is now mg/L
                error: null
            };

        } else {
            // --- STANDARD LOGIC ---

            // 1. Contributo da Ripetibilità (CV%)
            if (stats.cv_percent > 0 && stats.n > 1) {
                contributions.push({
                    name: 'Ripetibilità (CV%)',
                    value: stats.cv_percent / 100,
                    dof: stats.n - 1
                });
            }

            // Contributi che non dipendono da un trattamento esplicito
        // =========================================================

        // 2. Contributo da Preparazione Spike (se il test di accuratezza fallisce)
        const spikeData = projectState.spikeUncertainty[sampleId];
        if (spikeData?.results?.accuracyCheck && !spikeData.results.accuracyCheck.isAccurate) {
            if (spikeData.results.u_comp_rel_perc > 0) {
                contributions.push({
                    name: 'Preparazione Spike (Bias)',
                    value: spikeData.results.u_comp_rel_perc / 100,
                    dof: Infinity // Tipo B
                });
            }
        }

        // 3. Contributo da Taratura
        let calibrationFound = false;
        // Cerca prima nella retta di taratura
        const regResults = projectState.calibration.results;
        if (regResults?.samples) {
            const regSampleResult = regResults.samples.find(s => s.sampleName === sample.name);
            if (regSampleResult && regSampleResult.ux_rel_perc > 0) {
                const contributionName = regSampleResult.source === 'Controllo Taratura'
                    ? 'Controllo Taratura (Retta)'
                    : 'Taratura (Retta)';

                contributions.push({
                    name: contributionName,
                    value: regSampleResult.ux_rel_perc / 100,
                    dof: regResults.line.n_cal - 2
                });
                calibrationFound = true;
            }
        }
        // Se non trovato nella retta, cerca nel fattore di risposta
        if (!calibrationFound) {
            const rfResults = projectState.rfCalibration.results;
            if (rfResults?.samples) {
                const rfSampleResult = rfResults.samples.find(s => s.sampleName === sample.name);
                if (rfSampleResult && rfSampleResult.ux_rel_perc > 0) {
                    const contributionName = rfSampleResult.source === 'Controllo Taratura'
                        ? 'Controllo Taratura (Fattore Risposta)'
                        : 'Taratura (Fattore Risposta)';

                    contributions.push({
                        name: contributionName,
                        value: rfSampleResult.ux_rel_perc / 100,
                        dof: Infinity // Tipo B
                    });
                }
            }
        }


        // Contributo che dipende ESCLUSIVAMENTE da un trattamento esplicito
        // ==================================================================
        const treatmentSample = projectState.treatments.find(ts => ts.sampleId === sampleId);
        if (treatmentSample) {
            // Contributo da Trattamento Campione
            if (treatmentSample.results?.u_comp_rel_perc > 0) {
                contributions.push({
                    name: 'Trattamento Campione',
                    value: treatmentSample.results.u_comp_rel_perc / 100,
                    dof: Infinity // Tipo B
                });
            }
        }

        if (contributions.length === 0) {
            return { error: "Nessun contributo di incertezza trovato." };
        }

        // Calcolo incertezza combinata, gradi di libertà effettivi (Welch-Satterthwaite) e fattore k
        const ws = calculateWelchSatterthwaite(contributions);
        const u_c_rel = ws.u_c;
        const v_eff = ws.v_eff;

        // Calcolo Incertezza Estesa
        const k = ws.k;
        const U_rel_perc = ws.U * 100;
        const U_abs = (U_rel_perc / 100) * stats.mean;

        return {
            U_abs,
            U_rel_perc,
            u_c_rel,
            k: k,
            v_eff: v_eff,
            contributions,
            error: null
        };

    }
    } catch (e) {
        console.error(`Errore in calculateExpandedUncertainty per sampleId ${sampleId}:`, e);
        return { error: e.message };
    }
}
