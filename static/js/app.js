/* ==========================================================================
   Veritas AI JavaScript - Department of IT Project (AITR)
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const newsTitleInput = document.getElementById('news-title');
    const newsContentInput = document.getElementById('news-content');
    const charCountSpan = document.getElementById('char-count');
    const btnRunAnalysis = document.getElementById('btn-run-analysis');
    const presetsList = document.getElementById('presets-list');
    const historyList = document.getElementById('history-list');
    const btnClearHistory = document.getElementById('btn-clear-history');
    
    // View States
    const stateIdle = document.getElementById('state-idle');
    const stateLoading = document.getElementById('state-loading');
    const stateResults = document.getElementById('state-results');
    
    // Agent Timeline Steps
    const steps = [
        document.getElementById('step-1'),
        document.getElementById('step-2'),
        document.getElementById('step-3'),
        document.getElementById('step-4'),
        document.getElementById('step-5')
    ];
    const liveLogsTerminal = document.getElementById('live-logs-terminal');
    
    // Result Display Elements
    const summaryCard = document.getElementById('summary-card');
    const resultBadge = document.getElementById('result-badge');
    const resultHeadline = document.getElementById('result-headline');
    const resultTimestamp = document.getElementById('result-timestamp');
    const confidenceCircle = document.getElementById('confidence-circle');
    const confidenceValue = document.getElementById('confidence-value');
    
    const lingTrustVal = document.getElementById('ling-trust-val');
    const lingTrustBar = document.getElementById('ling-trust-bar');
    const factVerifyVal = document.getElementById('fact-verify-val');
    const factVerifyBar = document.getElementById('fact-verify-bar');
    const resultEntities = document.getElementById('result-entities');
    const explanationBody = document.getElementById('explanation-body');
    const claimsTableBody = document.getElementById('claims-table-body');
    const sourcesListContainer = document.getElementById('sources-list-container');
    
    // Tabs
    const tabBtns = document.querySelectorAll('.tab-btn');
    const tabContents = document.querySelectorAll('.tab-content');
    
    // Settings Modal
    const settingsModal = document.getElementById('settings-modal');
    const btnOpenSettings = document.getElementById('btn-open-settings');
    const btnCloseSettings = document.getElementById('btn-close-settings');
    const btnSaveSettings = document.getElementById('btn-save-settings');
    const openaiApiKeyInput = document.getElementById('openai-api-key');
    const btnToggleKey = document.getElementById('btn-toggle-key');
    const apiStatusText = document.getElementById('api-status-text');

    // State variables
    let presets = [];
    let activePresetId = null;
    const CIRCUMFERENCE = 2 * Math.PI * 40; // R=40 for confidence circle

    // Initialize confidence ring stroke array
    confidenceCircle.style.strokeDasharray = `${CIRCUMFERENCE} ${CIRCUMFERENCE}`;
    confidenceCircle.style.strokeDashoffset = CIRCUMFERENCE;

    // Load Settings on Start
    loadSettings();
    
    // Load Presets & History on Start
    fetchPresets();
    fetchHistory();

    // Event Listeners
    newsTitleInput.addEventListener('input', () => {
        deactivatePresets();
    });
    
    newsContentInput.addEventListener('input', () => {
        deactivatePresets();
        charCountSpan.textContent = newsContentInput.value.length;
    });

    btnRunAnalysis.addEventListener('click', runAgenticAnalysis);
    btnClearHistory.addEventListener('click', clearHistory);

    // Modal Events
    btnOpenSettings.addEventListener('click', () => settingsModal.classList.add('active'));
    btnCloseSettings.addEventListener('click', () => settingsModal.classList.remove('active'));
    btnSaveSettings.addEventListener('click', saveSettings);
    
    btnToggleKey.addEventListener('click', () => {
        const type = openaiApiKeyInput.getAttribute('type') === 'password' ? 'text' : 'password';
        openaiApiKeyInput.setAttribute('type', type);
        btnToggleKey.querySelector('i').classList.toggle('fa-eye');
        btnToggleKey.querySelector('i').classList.toggle('fa-eye-slash');
    });

    // Tab switcher
    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            tabBtns.forEach(b => b.classList.remove('active'));
            tabContents.forEach(c => c.classList.remove('active'));
            
            btn.classList.add('active');
            const tabId = btn.getAttribute('data-tab');
            document.getElementById(tabId).classList.add('active');
        });
    });

    // FUNCTIONS

    // Load presets from backend
    async function fetchPresets() {
        try {
            const res = await fetch('/api/presets');
            presets = await res.json();
            renderPresets();
        } catch (err) {
            console.error("Error fetching presets:", err);
        }
    }

    // Render presets dynamically
    function renderPresets() {
        presetsList.innerHTML = '';
        presets.forEach(p => {
            const btn = document.createElement('button');
            btn.className = 'preset-pill';
            btn.textContent = p.category;
            btn.addEventListener('click', () => selectPreset(p));
            presetsList.appendChild(btn);
        });
    }

    // Select preset and populate fields
    function selectPreset(preset) {
        // Deactivate other pills, activate this one
        const pills = presetsList.querySelectorAll('.preset-pill');
        pills.forEach((pill, idx) => {
            if (presets[idx].id === preset.id) {
                pill.classList.add('active');
            } else {
                pill.classList.remove('active');
            }
        });
        
        activePresetId = preset.id;
        newsTitleInput.value = preset.title;
        newsContentInput.value = preset.content;
        charCountSpan.textContent = preset.content.length;
        
        // Reset results view to idle
        switchState('idle');
    }

    function deactivatePresets() {
        const pills = presetsList.querySelectorAll('.preset-pill');
        pills.forEach(pill => pill.classList.remove('active'));
        activePresetId = null;
    }

    // Switch view states
    function switchState(state) {
        stateIdle.classList.remove('active');
        stateLoading.classList.remove('active');
        stateResults.classList.remove('active');

        if (state === 'idle') {
            stateIdle.classList.add('active');
        } else if (state === 'loading') {
            stateLoading.classList.add('active');
        } else if (state === 'results') {
            stateResults.classList.add('active');
        }
    }

    // Settings management
    function loadSettings() {
        const key = localStorage.getItem('veritas_openai_key') || '';
        openaiApiKeyInput.value = key;
        updateStatusText(key);
    }

    function saveSettings() {
        const key = openaiApiKeyInput.value.trim();
        localStorage.setItem('veritas_openai_key', key);
        updateStatusText(key);
        settingsModal.classList.remove('active');
    }

    function updateStatusText(key) {
        if (key) {
            apiStatusText.textContent = "Engine: Hybrid (OpenAI + Local)";
            apiStatusText.parentElement.querySelector('.pulse-dot').style.backgroundColor = '#00f2fe';
            apiStatusText.parentElement.querySelector('.pulse-dot').style.boxShadow = '0 0 8px #00f2fe';
        } else {
            apiStatusText.textContent = "Engine: Offline Local Heuristic";
            apiStatusText.parentElement.querySelector('.pulse-dot').style.backgroundColor = '#10b981';
            apiStatusText.parentElement.querySelector('.pulse-dot').style.boxShadow = '0 0 8px #10b981';
        }
    }

    // Clear History
    async function clearHistory() {
        if (!confirm("Are you sure you want to clear the entire verification history?")) return;
        try {
            const res = await fetch('/api/history/clear', { method: 'POST' });
            const data = await res.json();
            if (data.status === 'success') {
                fetchHistory();
                switchState('idle');
            }
        } catch (err) {
            console.error("Error clearing history:", err);
        }
    }

    // Fetch and render history list
    async function fetchHistory() {
        try {
            const res = await fetch('/api/history');
            const history = await res.json();
            renderHistory(history);
        } catch (err) {
            console.error("Error fetching history:", err);
        }
    }

    function renderHistory(history) {
        if (!history || history.length === 0) {
            historyList.innerHTML = `
                <div class="history-empty">
                    <i class="fa-solid fa-folder-open"></i>
                    <p>No past analyses yet.</p>
                </div>
            `;
            return;
        }

        historyList.innerHTML = '';
        history.forEach(item => {
            const div = document.createElement('div');
            div.className = 'history-item';
            div.addEventListener('click', () => loadHistoryDetail(item.id));
            
            // Map category CSS color class names
            let badgeClass = item.classification.replace(/\s+/g, '_');
            
            div.innerHTML = `
                <div class="history-item-header">
                    <span class="history-title" title="${item.title}">${item.title}</span>
                    <span class="history-badge badge ${badgeClass}">${item.classification}</span>
                </div>
                <span class="history-time"><i class="fa-regular fa-clock"></i> ${item.timestamp}</span>
            `;
            historyList.appendChild(div);
        });
    }

    // Load specific item from history
    async function loadHistoryDetail(id) {
        switchState('loading');
        // Instantly animate all steps to complete
        steps.forEach(step => {
            step.className = 'timeline-step completed';
            step.querySelector('.step-status').innerHTML = '<i class="fa-solid fa-circle-check"></i> Verified';
        });
        liveLogsTerminal.textContent = "Loading archived record from history database...\n";
        
        try {
            const res = await fetch(`/api/history/${id}`);
            const data = await res.json();
            
            if (data.error) {
                alert(data.error);
                switchState('idle');
                return;
            }
            
            setTimeout(() => {
                displayResults(data);
            }, 600);
        } catch (err) {
            alert("Error loading history: " + err);
            switchState('idle');
        }
    }

    // Run Audit Pipeline (w/ visualization delay)
    async function runAgenticAnalysis() {
        const title = newsTitleInput.value.trim();
        const content = newsContentInput.value.trim();
        const apiKey = localStorage.getItem('veritas_openai_key') || '';
        
        if (!title || !content) {
            alert("Please provide both an article title and content body before running analysis.");
            return;
        }
        
        if (content.length < 20) {
            alert("The article content is too short for fact-verification. Please enter a longer text.");
            return;
        }

        // Switch to loading feed
        switchState('loading');
        
        // Reset Steps UI
        steps.forEach((step, idx) => {
            if (idx === 0) {
                step.className = 'timeline-step active';
                step.querySelector('.step-status').innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Executing';
            } else {
                step.className = 'timeline-step';
                step.querySelector('.step-status').textContent = 'Pending';
            }
        });
        
        liveLogsTerminal.textContent = "[System] Triggering Agent Orchestrator pipeline...\n";

        // We make the API call immediately, but we step through the logs visually in javascript
        // to give a beautiful agent collaboration experience.
        let analysisPromise = fetch('/api/analyze', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title, content, api_key: apiKey })
        }).then(res => res.json());

        // Simulated logging progression matching backend logs
        try {
            // Stage 1: Preprocessing
            appendConsoleLog("[Orchestrator] Spawning Preprocessing & NER Agent...\n[Preprocessing Agent] Sanitizing layouts, normalization complete.\n[Preprocessing Agent] Scanning proper nouns for key entity patterns...");
            await delay(1200);
            
            // Stage 2: Linguistics
            updateStepState(0, true);
            updateStepState(1, false);
            appendConsoleLog("\n[Orchestrator] Spawning Linguistic Analysis Agent...\n[Linguistic Agent] Auditing readability indexes...\n[Linguistic Agent] Checking punctuation ratios and capitalized scream triggers...\n[Linguistic Agent] Scanned text for 32 Clickbait/Sensationalist key vocab words.");
            await delay(1000);
            
            // Stage 3: Research
            updateStepState(1, true);
            updateStepState(2, false);
            appendConsoleLog("\n[Orchestrator] Spawning Web Research & Fact-Verification Agent...\n[Research Agent] Initializing Wikipedia crawler API connect...\n[Research Agent] Dispatching search workers for extracted article entities...");
            await delay(1200);
            
            // Stage 4: Cross Referencing
            updateStepState(2, true);
            updateStepState(3, false);
            appendConsoleLog("\n[Orchestrator] Spawning Cross-Referencing alignment Agent...\n[Cross-Ref Agent] Parsing entity summaries...\n[Cross-Ref Agent] Computing cosine similarity metrics between article and records...\n[Cross-Ref Agent] Scanning sentences for numeric/date discrepancies...");
            await delay(1000);
            
            // Stage 5: Decision Maker
            updateStepState(3, true);
            updateStepState(4, false);
            appendConsoleLog("\n[Orchestrator] Spawning Decision & Reasoning Agent...\n[Decision Agent] Weighting findings: Facts (70%), Style (30%)...\n[Decision Agent] Compiling detailed explainability reporting...");
            
            // Wait for backend to finish (if not already done)
            const result = await analysisPromise;
            
            if (result.error) {
                alert(result.error);
                switchState('idle');
                return;
            }
            
            updateStepState(4, true);
            appendConsoleLog("\n[Orchestrator] --- Pipeline execution completed. Writing findings to database. ---");
            
            // Brief pause to show completion, then show dashboard
            await delay(800);
            displayResults(result);
            fetchHistory(); // Refresh history log in sidebar
            
        } catch (err) {
            console.error(err);
            alert("An error occurred during analysis.");
            switchState('idle');
        }
    }

    // Helper for visual step updates
    function updateStepState(stepIdx, isCompleted) {
        const step = steps[stepIdx];
        if (isCompleted) {
            step.className = 'timeline-step completed';
            step.querySelector('.step-status').innerHTML = '<i class="fa-solid fa-circle-check"></i> Verified';
        } else {
            step.className = 'timeline-step active';
            step.querySelector('.step-status').innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Executing';
        }
    }

    function appendConsoleLog(txt) {
        liveLogsTerminal.textContent += txt;
        liveLogsTerminal.scrollTop = liveLogsTerminal.scrollHeight;
    }

    function delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    // Render results in dashboard
    function displayResults(data) {
        switchState('results');
        
        // Reset tabs to default active
        tabBtns.forEach(b => b.classList.remove('active'));
        tabContents.forEach(c => c.classList.remove('active'));
        tabBtns[0].classList.add('active');
        tabContents[0].classList.add('active');
        
        // 1. Classification Class
        let cssClass = data.classification.replace(/\s+/g, '_');
        summaryCard.className = `result-summary-card ${cssClass}`;
        
        resultBadge.textContent = data.classification;
        resultBadge.className = `badge ${cssClass}`;
        
        resultHeadline.textContent = data.title || "Untiled Article Scan";
        resultTimestamp.textContent = data.timestamp || new Date().toLocaleString();
        
        // 2. SVG gauge anim
        const confidence = data.confidence;
        confidenceValue.textContent = `${confidence}%`;
        const offset = CIRCUMFERENCE - (confidence / 100) * CIRCUMFERENCE;
        confidenceCircle.style.strokeDashoffset = offset;
        
        // Set gauge color based on classification
        let gaugeColor = '#a78bfa'; // unverified (violet)
        if (data.classification === 'REAL') gaugeColor = '#10b981';
        else if (data.classification === 'FAKE') gaugeColor = '#ef4444';
        else if (data.classification === 'POTENTIALLY MISLEADING') gaugeColor = '#f59e0b';
        confidenceCircle.style.stroke = gaugeColor;
        
        // 3. Mini Stats
        lingTrustVal.textContent = `${data.linguistic_score}%`;
        lingTrustBar.style.width = `${data.linguistic_score}%`;
        
        factVerifyVal.textContent = `${data.fact_score}%`;
        factVerifyBar.style.width = `${data.fact_score}%`;
        
        // 4. Entities
        resultEntities.innerHTML = '';
        if (data.entities && data.entities.length > 0) {
            data.entities.forEach(ent => {
                const span = document.createElement('span');
                span.className = 'entity-pill';
                span.textContent = ent;
                resultEntities.appendChild(span);
            });
        } else {
            resultEntities.innerHTML = '<span class="entity-pill" style="background:none;border:none;color:var(--text-muted)">None Extracted</span>';
        }
        
        // 5. Explanation (Basic Markdown Renderer)
        explanationBody.innerHTML = parseMarkdown(data.explanation);
        
        // 6. Factual Claims Table
        claimsTableBody.innerHTML = '';
        if (data.claims && data.claims.length > 0) {
            data.claims.forEach(c => {
                const tr = document.createElement('tr');
                
                let subtext = '';
                if (c.status === 'DISPUTED') {
                    subtext = `<span class="claim-subinfo text-danger"><i class="fa-solid fa-triangle-exclamation"></i> Conflict: ${c.mismatch_reason || 'Contradicts verified databases.'}</span>`;
                }
                
                let badgeClass = c.status === 'WEAK SUPPORT' ? 'WEAK_SUPPORT' : c.status;
                
                tr.innerHTML = `
                    <td><strong>${c.claim}</strong></td>
                    <td>${c.supporting_evidence} <br><span class="claim-subinfo"><i class="fa-solid fa-arrow-turn-up"></i> Source: ${c.entity}</span></td>
                    <td>${c.similarity}%</td>
                    <td>
                        <span class="status-badge ${badgeClass}">${c.status}</span>
                        ${subtext}
                    </td>
                `;
                claimsTableBody.appendChild(tr);
            });
        } else {
            claimsTableBody.innerHTML = `
                <tr>
                    <td colspan="4" style="text-align: center; color: var(--text-muted); padding: 30px;">
                        <i class="fa-solid fa-clipboard-question" style="font-size:24px;margin-bottom:8px;display:block;"></i>
                        No explicit claims could be mapped or cross-referenced with public database entities.
                    </td>
                </tr>
            `;
        }
        
        // 7. Sources
        sourcesListContainer.innerHTML = '';
        if (data.sources && data.sources.length > 0) {
            data.sources.forEach(src => {
                const li = document.createElement('li');
                li.className = 'source-item';
                li.innerHTML = `
                    <div class="source-details">
                        <span class="source-entity">${src.entity}</span>
                        <span class="source-title">${src.title}</span>
                    </div>
                    <a href="${src.url}" target="_blank" class="source-link" title="Open Wikipedia Record">
                        <i class="fa-solid fa-up-right-from-square"></i>
                    </a>
                `;
                sourcesListContainer.appendChild(li);
            });
        } else {
            sourcesListContainer.innerHTML = `
                <div style="text-align: center; color: var(--text-muted); padding: 30px; border: 1px dashed rgba(255,255,255,0.05); border-radius:8px;">
                    <i class="fa-solid fa-bookmark" style="font-size:24px;margin-bottom:8px;display:block;"></i>
                    No cited database records were loaded.
                </div>
            `;
        }
    }

    // Pure JS Basic Markdown Parser for display formatting
    function parseMarkdown(md) {
        if (!md) return '';
        
        let html = md;
        
        // Headers ###
        html = html.replace(/### (.*)/g, '<h3>$1</h3>');
        
        // Bold **text**
        html = html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
        
        // Lists
        // Group list items
        html = html.replace(/^\- (.*)/gm, '<li>$1</li>');
        html = html.replace(/(<li>.*<\/li>)/s, '<ul>$1<\/ul>'); // wrap groups in ul (simplified)
        
        // Linebreaks
        html = html.replace(/\n\n/g, '<p></p>');
        html = html.replace(/\n/g, '<br>');
        
        return html;
    }
});
