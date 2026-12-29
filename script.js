// =================================================================================
// UNCCALIB WEB — PUNTO DI AVVIO E COLLEGAMENTO EVENTI (script.js)
//
// Architettura modulare (cartella js/, caricata in ordine da index.html):
//   1. js/validation-cases.js      — Casi di test normativi e sintetici
//   2. js/statistics.js            — Motore statistico puro e tabelle di riferimento
//   3. js/state-and-utils.js       — Stato, librerie base, utilità, modali, bozza, toast
//   4. js/render.js                — Disegno delle schermate e navigazione schede
//   5. js/calculations.js          — Calcoli di laboratorio (campioni, taratura, incertezza)
//   6. js/libraries-and-projects.js— Gestione archivi strumenti e file di progetto
//   7. js/calibration-atlas.js     — Atlante dei dati di taratura, storico certificati e scadenze
//   8. js/reports.js               — Esportazione report singoli e multi-progetto (PDF/Excel/Word)
//   9. js/validation.js            — Motore di validazione e Verbale PDF/Word
//  10. script.js (questo file)     — Avvio applicazione e collegamento pulsanti/eventi
// =================================================================================

// --- MAIN APP SETUP ---
function main() {
    actionLoadLibraries();
    if (typeof initLibrarySyncOnStartup === 'function') {
        initLibrarySyncOnStartup().catch(err => console.warn('Sync startup check:', err));
    }
    const syncPill = document.getElementById('library-sync-pill');
    if (syncPill) {
        syncPill.addEventListener('click', () => actionSwitchTab('librerie'));
    }
    renderRecentFiles();
    setupReportEventListeners();
    if (typeof setupCalibrationAtlasEventListeners === 'function') {
        setupCalibrationAtlasEventListeners();
    }
    if (typeof setupIqcChartsEventListeners === 'function') {
        setupIqcChartsEventListeners();
    }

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
        } else if (button.classList.contains('btn-method-budget')) {
            if (typeof openMethodBudgetAnalysisModal === 'function') {
                openMethodBudgetAnalysisModal(name);
            }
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
        else {
            const unlockCrmBtn = target.closest('.prep-crm-unlock-btn');
            if (unlockCrmBtn && typeof actionUpdatePreparationAtlasCrm === 'function') {
                actionUpdatePreparationAtlasCrm({
                    scope: unlockCrmBtn.dataset.crmScope,
                    targetId: unlockCrmBtn.dataset.crmTargetId,
                    mode: 'unlock'
                });
            }
        }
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

        if (target.matches('.prep-crm-select') && typeof actionUpdatePreparationAtlasCrm === 'function') {
            actionUpdatePreparationAtlasCrm({
                scope: target.dataset.crmScope,
                targetId: target.dataset.crmTargetId,
                mode: 'select-asset',
                assetId: target.value
            });
            return;
        }
        if (target.matches('.prep-crm-component-select') && typeof actionUpdatePreparationAtlasCrm === 'function') {
            actionUpdatePreparationAtlasCrm({
                scope: target.dataset.crmScope,
                targetId: target.dataset.crmTargetId,
                mode: 'select-component',
                componentIndex: parseInt(target.value, 10)
            });
            return;
        }
        if (target.matches('.prep-crm-showall-chk') && typeof actionUpdatePreparationAtlasCrm === 'function') {
            actionUpdatePreparationAtlasCrm({
                scope: target.dataset.crmScope,
                targetId: target.dataset.crmTargetId,
                mode: 'toggle-show-all',
                showAll: target.checked
            });
            return;
        }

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
