// =================================================================================
// CASI DI TEST PER LA VALIDAZIONE (Norme ufficiali e verifiche interne)
// Estratto da script.js nel riordino modulare (Opzione E - Passo E1)
// =================================================================================

// --- VALIDATION TEST CASES ---
const VALIDATION_TEST_CASES = [
    {
        id: 'eurachem_quam_2012_a5',
        name: "Eurachem/CITAC CG 4 (QUAM 2012) - Esempio A5: Retta di Taratura (Cadmio AAS)",
        category: "Taratura",
        sourceType: "normative",
        reference: "Eurachem/CITAC Guide CG 4 'Quantifying Uncertainty in Analytical Measurement' (3rd ed. 2012), Esempio A5, pagg. 72-80 e Tabella A5.3",
        excelSheet: '01_Eurachem_A5',
        description: "Replica l'esempio A5 della guida ufficiale Eurachem/CITAC CG 4 (QUAM 2012, determinazione del Cadmio rilasciato da ceramica via AAS): 15 punti di taratura (5 livelli da 0,1 a 0,9 mg/L in triplicato) e campione analizzato in duplicato (p = 2, assorbanza media 0,07136). Verifica pendenza, intercetta, deviazione standard residua, concentrazione c0 e incertezza u(c0) tramite le funzioni reali calculateRegressionLine e calculateUncertaintyForSample.",
        type: 'regression',
        inputs: {
            cal_x: [0.1, 0.1, 0.1, 0.3, 0.3, 0.3, 0.5, 0.5, 0.5, 0.7, 0.7, 0.7, 0.9, 0.9, 0.9], // mg/L
            cal_y: [0.028, 0.029, 0.029, 0.084, 0.083, 0.081, 0.135, 0.131, 0.133, 0.180, 0.181, 0.183, 0.215, 0.230, 0.216], // Assorbanza
            sample_y_k: 0.07136, // Assorbanza media del campione (c0 = 0,26 mg/L)
            sample_p: 2
        },
        roundingRules: {
            // Specifica le cifre significative / decimali per il confronto con i valori pubblicati in QUAM 2012 Esempio A5
            slope_b: 3, // 3 cifre significative (0.241)
            intercept_a: 4, // 4 decimali (0.0087)
            s_yx: 4, // 4 cifre significative (0.005486)
            x_k: 2, // 2 decimali (0.26 mg/L)
            ux: 3 // 3 decimali (0.018 mg/L, Tabella A5.3)
        },
        expectedResults: {
            slope_b: 0.241,
            intercept_a: 0.0087,
            s_yx: 0.005486,
            x_k: 0.26,
            ux: 0.018
        },
        passCondition: "Il test è superato se tutti i parametri calcolati dal motore di regressione, arrotondati alle cifre di riferimento di Eurachem QUAM 2012 Esempio A5, coincidono esattamente con i valori pubblicati nella guida."
    },
    {
        id: 'unichim_179_1_esempio_1',
        name: "Unichim 179/1 - Esempio 1: Test di Normalità Shapiro-Wilk",
        category: "Normalità e Outlier",
        sourceType: "normative",
        reference: "Unichim 179/1 (Ed. 2011), Esempio 1, par. 12",
        excelSheet: '02_Unichim_ShapiroWilk',
        description: "Questo test replica l'esempio 1, paragrafo 12, del manuale Unichim 179/1 (Ed. 2011). Verifica la funzione reale shapiroWilk confrontando S², b, la statistica W e il parametro kp calcolati con i valori di letteratura.",
        type: 'shapiro-wilk',
        inputs: {
            data: [0.72, 0.73, 0.73, 0.75, 0.76, 0.80, 0.78, 0.80, 0.74, 0.74, 0.63, 0.64]
        },
        roundingRules: {
            S2: 4,
            b: 4,
            W: 3,
            kp: 3
        },
        expectedResults: {
            S2: 0.0317,
            b: 0.1670,
            W: 0.880,
            kp: -1.331
        },
        passCondition: "Il test è superato se tutti i parametri calcolati da shapiroWilk (S², b, W, kp) hanno una differenza relativa <= 1% rispetto ai valori attesi."
    },
    {
        id: 'unichim_179_1_huber_test',
        name: "Unichim 179/1 - Esempio 1: Test di Huber (Mediana, MAD e anomalie)",
        category: "Normalità e Outlier",
        sourceType: "normative",
        reference: "Unichim 179/1 (Ed. 2011), Esempio 1, par. 12",
        excelSheet: '03_Unichim_Huber',
        description: "Questo test replica l'esempio 1, paragrafo 12, del manuale Unichim 179/1 (Ed. 2011). Verifica il calcolo reale della Mediana, della MAD e l'identificazione dei dati anomali (0.63 e 0.64) tramite la funzione di Huber del programma.",
        type: 'huber-mad',
        inputs: {
            data: [0.72, 0.73, 0.73, 0.75, 0.76, 0.80, 0.78, 0.80, 0.74, 0.74, 0.63, 0.64],
            values_to_check: [0.63, 0.64],
            threshold: 4.5
        },
        expectedResults: {
            median: 0.74,
            mad: 0.02
        },
        passCondition: "Il test è superato se Mediana e MAD hanno una differenza relativa <= 1% rispetto all'atteso e se i valori 0.63 e 0.64 vengono identificati come anomali (> 4.5)."
    },
    {
        id: 'unichim_179_1_grubbs_test',
        name: "Unichim 179/1 - Esempio 1: Test di Grubbs per dati anomali",
        category: "Normalità e Outlier",
        sourceType: "normative",
        reference: "Unichim 179/1 (Ed. 2011), Esempio 1, par. 12",
        excelSheet: '04_Unichim_Grubbs',
        description: "Questo test replica l'esempio 1, paragrafo 12, del manuale Unichim 179/1 (Ed. 2011). Verifica il calcolo reale della statistica G di Grubbs e il confronto con il valore critico per verificare che 0.63 non sia un outlier.",
        type: 'grubbs',
        inputs: {
            data: [0.72, 0.73, 0.73, 0.75, 0.76, 0.80, 0.78, 0.80, 0.74, 0.74, 0.63, 0.64],
            suspect_value: 0.63
        },
        expectedResults: {
            mean: 0.735,
            std_dev: 0.0537,
            G_calculated: 1.955,
            G_critical: 2.412,
            is_outlier: false
        },
        passCondition: "Il test è superato se Media, Deviazione Standard e G calcolato hanno una differenza relativa <= 1%, G critico coincide esattamente e l'esito (È Outlier) corrisponde all'atteso."
    },
    {
        id: 'nist_grubbs_outlier',
        name: "NIST/SEMATECH Handbook - Sez. 1.3.5.17.1: Test di Grubbs (Outlier Confermato)",
        category: "Normalità e Outlier",
        sourceType: "normative",
        reference: "NIST/SEMATECH e-Handbook of Statistical Methods, Sez. 1.3.5.17.1 (dati Tietjen & Moore, isotopi di uranio, n=8)",
        excelSheet: '05_NIST_Grubbs',
        description: "Replica l'esempio ufficiale NIST/SEMATECH con un dato anomalo reale (245,57). Verifica che la funzione reale calculateGrubbsTestDetails calcoli correttamente la statistica G = 2,4687 (pubblicata dal NIST) e identifichi il dato come outlier confermato. Nota: il manuale NIST adotta il valore critico a una coda (2,032 ad alpha=0,05), mentre il programma usa la tabella a due code (2,126, Unichim 179/1 / ISO 5725-2); in entrambi i casi il dato 245,57 supera nettamente la soglia.",
        type: 'grubbs',
        inputs: {
            data: [199.31, 199.53, 200.19, 200.82, 201.92, 201.95, 202.18, 245.57],
            suspect_value: 245.57
        },
        expectedResults: {
            mean: 206.434,
            std_dev: 15.8526,
            G_calculated: 2.4687,
            G_critical: 2.126,
            is_outlier: true
        },
        passCondition: "Il test è superato se Media, Deviazione Standard e G calcolato hanno una differenza relativa <= 1% rispetto ai valori NIST, G critico coincide esattamente con la tabella a due code (2,126) e il valore 245,57 viene confermato come outlier."
    },
    {
        id: 'unichim_179_1_dixon_test',
        name: "Unichim 179/1 - Esempio 1: Test di Dixon per dati anomali",
        category: "Normalità e Outlier",
        sourceType: "normative",
        reference: "Unichim 179/1 (Ed. 2011), Esempio 1, par. 12",
        excelSheet: '06_Unichim_Dixon',
        description: "Questo test replica l'esempio 1, paragrafo 12, del manuale Unichim 179/1 (Ed. 2011). Verifica il calcolo reale della statistica Q di Dixon per il valore minimo (0.63), confermando che è inferiore al valore critico (non anomalo).",
        type: 'dixon',
        inputs: {
            data: [0.72, 0.73, 0.73, 0.75, 0.76, 0.80, 0.78, 0.80, 0.74, 0.74, 0.63, 0.64],
            suspect_value: 0.63 // Il valore minimo sospetto
        },
        expectedResults: {
            Q_calculated: 0.0588,
            Q_critical: 0.479,
            is_outlier: false
        },
        passCondition: "Il test è superato se Q calcolato ha una differenza relativa <= 1% rispetto all'atteso, Q critico coincide esattamente e il risultato del test (È Outlier) è corretto."
    },
    {
        id: 'unichim_179_1_descriptive_stats',
        name: "Unichim 179/1 - Esempio 1: Statistiche Descrittive",
        category: "Statistica di Base",
        sourceType: "normative",
        reference: "Unichim 179/1 (Ed. 2011), Esempio 1, par. 12",
        excelSheet: '07_Unichim_Statistiche',
        description: "Questo test replica l'esempio 1, paragrafo 12, del manuale Unichim 179/1 (Ed. 2011). Verifica il calcolo reale di Media, Deviazione Standard e Limite di Ripetibilità (r) tramite la stessa funzione usata nell'analisi campioni.",
        type: 'descriptive-stats',
        inputs: {
            data: [0.72, 0.73, 0.73, 0.75, 0.76, 0.80, 0.78, 0.80, 0.74, 0.74]
        },
        expectedResults: {
            mean: 0.755,
            std_dev: 0.029,
            repeatability_limit: 0.093
        },
        passCondition: "Il test è superato se Media, Deviazione Standard e Limite di Ripetibilità (r) hanno una differenza relativa <= 1% rispetto ai valori di letteratura."
    },
    {
        id: 'gum_h1_6_welch_satterthwaite',
        name: "JCGM 100:2008 (GUM) - Allegato H.1.6: Welch-Satterthwaite (Blocchetto Pianparallelo)",
        category: "Incertezza Estesa",
        sourceType: "normative",
        reference: "JCGM 100:2008 (GUM), Allegato H.1 (Tabella H.1 e par. H.1.6) e Allegato G (Tabella G.2, p=95%)",
        excelSheet: '08_GUM_WelchSatt',
        description: "Replica il calcolo di aggregazione e dei gradi di libertà effettivi (formula di Welch-Satterthwaite) dell'esempio di calibrazione del blocchetto pianparallelo pubblicato in JCGM 100:2008 (GUM, Allegato H.1.6) utilizzando direttamente la funzione condivisa calculateWelchSatterthwaite. Verifica u_c (31,67 nm, arrotondato a 32 nm nella GUM), v_eff troncato per difetto a 16 (come pubblicato in GUM H.1.6) e il fattore di copertura k al 95% dalla Tabella G.2 della GUM (2,120; la GUM H.1.6 illustra poi p=99%, mentre l'app opera al 95%).",
        type: 'welch-satterthwaite',
        inputs: {
            components: [
                { name: "u(l_s) - Taratura blocchetto campione", value: 25.0, dof: 18 },
                { name: "u(d) - Differenza di lunghezza", value: 9.7, dof: 25.6 },
                { name: "c_da*u(da) - Diff. coeff. dilatazione", value: 2.9, dof: 50 },
                { name: "c_dt*u(dt) - Differenza di temperatura", value: 16.6, dof: 2 }
            ],
            unit: "nm"
        },
        expectedResults: {
            u_c: 31.67,
            v_eff: 16,
            k: 2.120,
            U_95: 67.14
        },
        passCondition: "Il test è superato se v_eff troncato per difetto coincide esattamente con 16 (GUM H.1.6), lo scarto assoluto su k (95%, Tabella G.2) è < 0,001 e gli scarti assoluti su u_c e U_95 sono < 0,05 nm."
    },
    {
        id: 'euramet_cg18_g1_sst',
        name: "EURAMET cg-18 - Esempio G1: Bilancia Analitica in Analisi SST",
        category: "Incertezza Estesa",
        sourceType: "normative",
        reference: "EURAMET Calibration Guide No. 18 (v.01), Appendice G, Esempio G1 (pagg. 57-58) — Bilancia analitica 200 g / 0,1 mg applicata al modello SST",
        excelSheet: '09_EURAMET_SST',
        description: "Verifica il modello gravimetrico SST tramite la funzione reale calculateExpandedUncertainty utilizzando i parametri ufficiali della bilancia analitica da 200 g (d = 0,1 mg) pubblicati in EURAMET cg-18 Esempio G1: U_gl(W) = 0,27 mg + 7,13×10^-6·R (alpha = 0,00027 g, beta = 7,13e-6). Applicati a un campione SST realistico a bassa concentrazione (20 mg/L su 1000 mL, CV = 1,0%), il contributo della bilancia (u_Wnet = 0,955%) incide in modo significativo sull'incertezza estesa finale (2,77%).",
        type: 'sst-analysis',
        inputs: {
            stats_mean: 20, // mg/L (R = 0,02 g = 20 mg su 1000 mL)
            stats_cv_percent: 1.0, // %
            glassware_vol: 1000, // mL
            glassware_unc: 0.6, // mL
            balance_alpha: 0.00027, // g (0,27 mg da EURAMET cg-18 Esempio G1)
            balance_beta: 7.13e-6 // adimensionale (da EURAMET cg-18 Esempio G1)
        },
        expectedResults: {
            u_V_rel: 0.00034641,
            u_Wnet_rel: 0.00955098,
            u_c_rel: 0.01383,
            U_rel_perc: 2.7665,
            U_abs: 0.5533
        },
        passCondition: "Il test è superato se gli scarti assoluti sono < 1e-7 per i contributi relativi (u_Volume, u_PesoNetto) e < 0,01 per le incertezze estese (U% e U assoluta)."
    },
    {
        id: 'synthetic_response_factor',
        name: "Test Sintetico: Incertezza da Fattore di Risposta",
        category: "Taratura",
        sourceType: "synthetic",
        reference: "Caso sintetico di verifica interna (Fattore di Risposta + ICV)",
        excelSheet: '10_Sint_FattRisp',
        description: "Verifica il calcolo dell'incertezza di taratura utilizzando il metodo del Fattore di Risposta. Il test controlla se l'applicazione seleziona correttamente il valore maggiore tra l'incertezza derivata dal criterio di accettabilità e quella derivata dal criterio ICV.",
        type: 'response-factor',
        inputs: {
            acceptabilityCriterion: 5.0, // 5%
            max_rsd_icv: 15.0, // 15% (Should override)
            xk: 50.0
        },
        expectedResults: {
            utaratura_perc: 2.887, // 5 / sqrt(3)
            u_final_rel_perc: 8.660, // 15 / sqrt(3) (ICV wins)
            u_final_abs: 4.33
        },
        passCondition: "Il test è superato se gli scarti assoluti sono < 0.001 per le incertezze percentuali (u_taratura%, u_finale%) e < 0.01 per l'incertezza assoluta (u_finale)."
    },
    {
        id: 'synthetic_sst',
        name: "Test Sintetico: Incertezza SST (Solidi Sospesi Totali)",
        category: "Incertezza Estesa",
        sourceType: "synthetic",
        reference: "Caso sintetico di verifica interna (Gravimetria SST)",
        excelSheet: '11_Sint_SST_500',
        description: "Verifica la logica di calcolo specifica per l'analisi SST, che combina l'incertezza del peso netto (derivata dai parametri della bilancia alpha/beta), l'incertezza del volume (vetreria) e la ripetibilità. Il test simula una pesata e un volume noti per verificare il back-calculation del peso netto e l'aggregazione corretta.",
        type: 'sst-analysis',
        inputs: {
            stats_mean: 500, // mg/L
            stats_cv_percent: 2.5,
            glassware_vol: 1000, // mL
            glassware_unc: 0.6, // mL
            balance_alpha: 0.0001, // g
            balance_beta: 2e-6 // dimensionless
        },
        expectedResults: {
            u_V_rel: 0.0003464,
            u_Wnet_rel: 0.0001428,
            u_c_rel: 0.02500, // sqrt(u_V^2 + u_Wnet^2 + u_r^2) approx u_r
            U_rel_perc: 5.00,
            U_abs: 25.00
        },
        passCondition: "Il test è superato se gli scarti assoluti sono < 1e-7 per i contributi relativi (u_Volume, u_PesoNetto) e < 0.01 per le incertezze estese (U% e U assoluta)."
    },
    {
        id: 'synthetic_treatment_dilution',
        name: "Test Sintetico: Catena di Trattamento (Diluizione)",
        category: "Preparazione Campioni",
        sourceType: "synthetic",
        reference: "Caso sintetico di verifica interna (Diluizione Pipetta + Matraccio)",
        excelSheet: '12_Sint_Diluizione',
        description: "Verifica la propagazione dell'incertezza attraverso un passaggio di diluizione (Pipetta -> Matraccio). Il test calcola l'incertezza composta relativa combinando i contributi della pipetta e del matraccio.",
        type: 'treatment-dilution',
        inputs: {
            initial_conc: 1000,
            pipette_vol: 10,
            pipette_u_rel_perc: 0.25, // Mocked U value from library
            flask_vol: 100,
            flask_u: 0.1 // mL (Absolute)
        },
        expectedResults: {
            final_conc: 100,
            u_pipette_rel: 0.00125, // U_rel% (k=2) = 0.25% -> u_rel = 0.125% = 0.00125
            u_flask_rel: 0.000577, // (0.1 / sqrt(3)) / 100
            final_u_rel_perc: 0.1376 // sqrt(0.00125^2 + 0.000577^2) * 100
        },
        passCondition: "Il test è superato se gli scarti assoluti tra calcolato e atteso sono < 0.001 sia per la concentrazione finale sia per l'incertezza combinata relativa (%)."
    },
    {
        id: 'synthetic_expanded_uncertainty',
        name: "Test Sintetico: Incertezza Estesa (Aggregazione)",
        category: "Incertezza Estesa",
        sourceType: "synthetic",
        reference: "Caso sintetico di verifica interna (Welch-Satterthwaite)",
        excelSheet: '13_Sint_IncEstesa',
        description: "Verifica l'algoritmo di aggregazione finale dell'incertezza (Root Sum Square) e il calcolo dei gradi di libertà effettivi (Welch-Satterthwaite) per determinare il fattore di copertura k.",
        type: 'expanded-uncertainty',
        inputs: {
            u_repeatability_perc: 5.0, // u_rel%
            dof_rep: 9,
            u_bias_perc: 2.0, // u_rel%
            dof_bias: Infinity,
            u_cal_perc: 1.5, // u_rel%
            dof_cal: 4
        },
        expectedResults: {
            u_c_rel: 0.05590, // sqrt(0.05^2 + 0.02^2 + 0.015^2)
            v_eff: 13,
            k: 2.160, // T value for v=13
            U_rel_perc: 12.07 // 2.160 * 5.590
        },
        passCondition: "Il test è superato se v_eff (parte intera) coincide esattamente con l'atteso, lo scarto assoluto su k è < 0.001 e lo scarto assoluto su U% è < 0.01."
    },
    {
        id: 'internal_matrix_spike_complete',
        name: "Verifica Interna: Matrix Spike Completo (Matraccio + Aggiunta Solvente + Accuratezza)",
        category: "Preparazione Campioni",
        sourceType: "synthetic",
        reference: "Verifica interna a doppio calcolo (actionCalculateSpikeUncertainty: cambio unità mg/L->µg/L, volume intermedio, addSolvent, controlli preparazione/accuratezza)",
        excelSheet: '14_Matrix_Spike',
        description: "Verifica il flusso completo del Matrix Spike: conversione automatica mg/L -> µg/L, incertezza del materiale di riferimento (U% con k=2 -> U%/200), passaggio 1 a matraccio con 2 prelievi di cui uno a volume intermedio (3 mL tra 1 e 5 mL, scelta conservativa del massimo), passaggio 2 per aggiunta di solvente (Vf = Vi + Va) e controlli automatici di preparazione (< 0,5%) e accuratezza (rapporto <= 2).",
        type: 'matrix-spike',
        inputs: {
            crm_conc_mg_L: 10.0,
            crm_U_perc_k2: 1.0,
            target_unit: 'µg/L',
            step1_withdrawals_mL: [3, 1],
            step1_flask_mL: 100,
            step1_flask_tol_mL: 0.1,
            step2_withdrawal_mL: 5,
            step2_added_solvent_mL: 5,
            nominal_value_ug_L: 200.0,
            measured_mean_ug_L: 201.5
        },
        expectedResults: {
            final_conc: 200.0,
            u_comp_rel_perc: 0.6853,
            preparation_ok: true,
            accuracy_ok: true
        },
        passCondition: "Il test è superato se la concentrazione finale coincide entro 0,001 µg/L, u_comp (%) coincide entro 0,001% rispetto al doppio calcolo indipendente e gli esiti di preparazione (< 0,5%) e accuratezza (rapporto <= 2) corrispondono all'atteso."
    },
    {
        id: 'internal_treatment_extraction_concentration',
        name: "Verifica Interna: Catena di Trattamento (Estrazione + Concentrazione)",
        category: "Preparazione Campioni",
        sourceType: "synthetic",
        reference: "Verifica interna a doppio calcolo (actionCalculateTreatmentChain: Estrazione con 2 aliquote da pipetta + Concentrazione)",
        excelSheet: '15_Estr_Conc',
        description: "Verifica la propagazione della concentrazione e dell'incertezza in una catena a 2 stadi: Estrazione da matraccio iniziale (500 mL ± 0,25 mL) a volume finale di 10 mL dosato con 2 aliquote di pipetta da 5 mL, seguita da Concentrazione da 100 mL (± 0,1 mL) a 10 mL (± 0,04 mL).",
        type: 'treatment-extraction-concentration',
        inputs: {
            initial_conc: 50.0,
            initial_U_perc_k2: 1.0,
            extraction_initial_flask_mL: 500,
            extraction_initial_tol_mL: 0.25,
            extraction_aliquots_mL: [5, 5],
            pipette_U_perc_5mL: 0.4,
            conc_initial_flask_mL: 100,
            conc_initial_tol_mL: 0.1,
            conc_final_flask_mL: 10,
            conc_final_tol_mL: 0.04
        },
        expectedResults: {
            final_conc: 25000.0,
            u_comp_rel_perc: 0.5723
        },
        passCondition: "Il test è superato se la concentrazione finale coincide entro 0,01 e l'incertezza composta relativa (%) coincide entro 0,001% rispetto al doppio calcolo indipendente."
    },
    {
        id: 'internal_calibration_solution',
        name: "Verifica Interna: Preparazione Soluzione di Taratura (2 Diluizioni)",
        category: "Taratura",
        sourceType: "synthetic",
        reference: "Verifica interna a doppio calcolo (actionCalculateCalibrationSolutionUncertainty: 2 diluizioni consecutive con cambio unità mg/L->µg/L)",
        excelSheet: '16_Sol_Taratura',
        description: "Verifica la preparazione di un punto della curva di taratura (100 µg/L) da uno standard madre certificato (100 mg/L, U = 0,8% con k=2) tramite due diluizioni consecutive (10 mL -> 100 mL e 1 mL -> 100 mL), controllando cambio unità, concentrazione finale e incertezza composta.",
        type: 'calibration-solution',
        inputs: {
            stock_conc_mg_L: 100.0,
            stock_U_perc_k2: 0.8,
            target_unit: 'µg/L',
            step1_vol_mL: 10,
            step1_pipette_U_perc: 0.2,
            step1_flask_mL: 100,
            step2_vol_mL: 1,
            step2_pipette_U_perc: 1.0,
            step2_flask_mL: 100,
            flask_tol_mL: 0.1
        },
        expectedResults: {
            final_conc: 100.0,
            u_comp_rel_perc: 0.6532,
            u_comp_abs: 0.6532
        },
        passCondition: "Il test è superato se la concentrazione finale coincide entro 0,001 µg/L e le incertezze (u_comp % e assoluta) coincidono entro 0,001 rispetto al doppio calcolo indipendente."
    },
    {
        id: 'internal_guaranteed_uncertainty',
        name: "Verifica Interna: Incertezza Massima Garantita e Pipette Equivalenti",
        category: "Incertezza Estesa",
        sourceType: "synthetic",
        reference: "Verifica interna a doppio calcolo (findGuaranteedPipetteUncertainty + calculateGuaranteedExpandedUncertainty)",
        excelSheet: '17_Inc_Garantita',
        description: "Verifica il raggruppamento delle pipette equivalenti (stessi punti di taratura [1, 5, 10] mL, ignorando una terza pipetta non equivalente da 5%), la scelta conservativa del massimo del gruppo su volume intermedio (3 mL -> 1,6%) e l'aggregazione finale con i criteri massimi del metodo (CV% max = 3%, ICV max = 5% rettangolare, materiale di riferimento U% = 1% con k=2, matraccio 100 mL ± 0,1 mL, k = 2).",
        type: 'guaranteed-uncertainty',
        inputs: {
            method_cv_max_perc: 3.0,
            method_icv_max_perc: 5.0,
            method_rif_U_perc_k2: 1.0,
            withdrawal_vol_mL: 3,
            pipette_A_U_perc_1_5_10: [1.0, 0.4, 0.2],
            pipette_B_equiv_U_perc_1_5_10: [1.6, 0.6, 0.3],
            pipette_other_non_equiv_U_perc: [5.0, 4.0],
            flask_vol_mL: 100,
            flask_tol_mL: 0.1,
            expected_value: 100.0
        },
        expectedResults: {
            guaranteed_pipette_U_perc: 1.6,
            u_prep_rel_perc: 0.9452,
            U_rel_perc: 8.5385,
            U_abs: 8.5385
        },
        passCondition: "Il test è superato se la pipetta garantita coincide esattamente con 1,6% (ignorando la pipetta non equivalente), u_prep (%) coincide entro 0,001% e U garantita (% e assoluta) coincide entro 0,01 rispetto al doppio calcolo indipendente."
    },
    {
        id: 'internal_regression_vs_icv',
        name: "Verifica Interna: Retta di Taratura vs Controllo Taratura (ICV)",
        category: "Taratura",
        sourceType: "synthetic",
        reference: "Verifica interna a doppio calcolo (actionCalculateRegression: confronto automatico u_retta vs max_rsd_icv / sqrt(3))",
        excelSheet: '18_Retta_vs_ICV',
        description: "Verifica entrambi i rami della logica di selezione in actionCalculateRegression su una retta a 5 punti (10-50) e campione x_k = 25 (p = 1): con controllo taratura alto (RSD_ICV = 10% -> u_icv = 1,4434 > u_retta = 0,1933) il programma deve selezionare 'Controllo Taratura', mentre con controllo taratura basso (RSD_ICV = 1% -> u_icv = 0,1443 < u_retta = 0,1933) deve mantenere 'Incertezza Taratura'.",
        type: 'regression-icv',
        inputs: {
            cal_x: [10, 20, 30, 40, 50],
            cal_y: [10.1, 19.9, 30.2, 39.8, 50.0],
            sample_xk: 25.0,
            sample_p: 1,
            high_rsd_icv_perc: 10.0,
            low_rsd_icv_perc: 1.0
        },
        expectedResults: {
            ux_retta: 0.1933,
            ux_icv_high: 1.4434,
            u_rel_perc_high: 5.7735,
            source_high: 'Controllo Taratura',
            ux_final_low: 0.1933,
            source_low: 'Incertezza Taratura'
        },
        passCondition: "Il test è superato se gli scarti assoluti su u_retta, u_icv e u_rel% sono < 0,001 e se il programma seleziona correttamente 'Controllo Taratura' nel caso ICV alto e 'Incertezza Taratura' nel caso ICV basso."
    },
    {
        id: 'internal_stats_recovery_repeatability',
        name: "Verifica Interna: Statistiche con Valore Nominale (Recupero %, CV%, r e r%)",
        category: "Statistica di Base",
        sourceType: "synthetic",
        reference: "Verifica interna a doppio calcolo (calculateDescriptiveStatistics con nominalValue: Recupero %, CV%, r e r%)",
        excelSheet: '19_Stat_Recupero',
        description: "Verifica il calcolo completo di Media, CV%, Limite di Ripetibilità assoluto (r) e percentuale (r%) e Recupero % tramite la funzione reale calculateDescriptiveStatistics(data, nominalValue) su 10 repliche (media = 100,0) rispetto a un valore nominale di 105,0 (Recupero atteso = 95,24%).",
        type: 'descriptive-stats-recovery',
        inputs: {
            data: [98.0, 99.0, 100.0, 101.0, 102.0, 99.5, 100.5, 98.5, 101.5, 100.0],
            nominal_value: 105.0
        },
        expectedResults: {
            mean: 100.0,
            cv_percent: 1.2910,
            repeatability_limit_r: 4.1298,
            repeatability_limit_r_percent: 4.1298,
            recovery_percent: 95.2381
        },
        passCondition: "Il test è superato se Media, CV%, r, r% e Recupero % coincidono entro 0,001 rispetto al doppio calcolo indipendente."
    },
    {
        id: 'internal_sst_raw_weights',
        name: "Verifica Interna: Conversione Pesi Grezzi SST (m1 - m0 -> mg/L)",
        category: "Statistica di Base",
        sourceType: "synthetic",
        reference: "Verifica interna a doppio calcolo (calculateSSTConcentrations + calculateDescriptiveStatistics: C = (m1 - m0) * 1000 / V_L)",
        excelSheet: '20_SST_PesiGrezzi',
        description: "Verifica la conversione reale delle pesate grezze dei filtri SST (m0 filtro vuoto, m1 filtro con residuo in grammi) in concentrazioni mg/L tramite la funzione condivisa calculateSSTConcentrations su 4 repliche filtrate con cilindro da 500 mL (0,5 L), seguita dal calcolo di Media, Deviazione Standard e CV%.",
        type: 'sst-raw-weights',
        inputs: {
            volume_mL: 500,
            sst_weighings: [
                { m0: 0.1200, m1: 0.1450 },
                { m0: 0.1210, m1: 0.1470 },
                { m0: 0.1195, m1: 0.1440 },
                { m0: 0.1205, m1: 0.1460 }
            ]
        },
        expectedResults: {
            concentrations_mg_L: [50.0, 52.0, 49.0, 51.0],
            mean_mg_L: 50.5,
            std_dev_mg_L: 1.2910,
            cv_percent: 2.5564
        },
        passCondition: "Il test è superato se tutte e 4 le concentrazioni convertite (mg/L) coincidono entro 0,001 e se Media, Deviazione Standard e CV% coincidono entro 0,001 rispetto al doppio calcolo indipendente."
    }
];


