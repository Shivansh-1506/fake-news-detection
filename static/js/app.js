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

    // Detect if the app should run in serverless mode (e.g. on GitHub Pages)
    function isServerlessMode() {
        return window.location.hostname.endsWith('github.io') || 
               window.location.protocol === 'file:' || 
               localStorage.getItem('veritas_force_serverless') === 'true';
    }

    // Load presets
    async function fetchPresets() {
        try {
            if (isServerlessMode()) {
                presets = PRESETS;
                renderPresets();
                return;
            }
            const res = await fetch('/api/presets');
            if (!res.ok) throw new Error("Preset endpoint unavailable");
            presets = await res.json();
            renderPresets();
        } catch (err) {
            console.warn("Falling back to serverless mode for presets:", err);
            presets = PRESETS;
            renderPresets();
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
            if (isServerlessMode()) {
                clearLocalHistory();
                fetchHistory();
                switchState('idle');
                return;
            }
            const res = await fetch('/api/history/clear', { method: 'POST' });
            const data = await res.json();
            if (data.status === 'success') {
                fetchHistory();
                switchState('idle');
            }
        } catch (err) {
            console.warn("Clearing local history as fallback:", err);
            clearLocalHistory();
            fetchHistory();
            switchState('idle');
        }
    }

    // Fetch and render history list
    async function fetchHistory() {
        try {
            if (isServerlessMode()) {
                const history = getLocalHistory();
                renderHistory(history);
                return;
            }
            const res = await fetch('/api/history');
            if (!res.ok) throw new Error("Server history failed");
            const history = await res.json();
            renderHistory(history);
        } catch (err) {
            console.warn("Falling back to local storage history:", err);
            const history = getLocalHistory();
            renderHistory(history);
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
            if (isServerlessMode()) {
                const data = getLocalHistoryDetail(id);
                if (!data) {
                    alert("Scan not found.");
                    switchState('idle');
                    return;
                }
                setTimeout(() => {
                    displayResults(data);
                }, 600);
                return;
            }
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
            console.warn("Loading details from local storage as fallback:", err);
            const data = getLocalHistoryDetail(id);
            if (data) {
                setTimeout(() => {
                    displayResults(data);
                }, 600);
            } else {
                alert("Error loading history: " + err);
                switchState('idle');
            }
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

        let analysisPromise;
        if (isServerlessMode()) {
            // Serverless client-side mode (simulates latency visually while calculations occur)
            analysisPromise = (async () => {
                // Initialize agents logic
                const preRes = runPreprocessingAgent(content, []);
                const lingRes = runLinguisticAnalysisAgent(content, title, []);
                
                // Let's get entities and fetch evidence asynchronously
                const evidence = await runFactVerificationAgent(preRes.entities, []);
                const crossRes = runCrossReferencingAgent(preRes.sentences, evidence, []);
                
                const decisionRes = await runDecisionAgent(title, content, lingRes, crossRes, apiKey, []);
                
                const sources = Object.keys(evidence).map(k => ({
                    entity: k,
                    title: evidence[k].source_title,
                    url: evidence[k].url
                }));
                
                return {
                    classification: decisionRes.classification,
                    confidence: decisionRes.confidence,
                    final_score: decisionRes.finalScore,
                    explanation: decisionRes.explanation,
                    linguistic_score: lingRes.linguisticScore,
                    clickbait_ratio: Math.round(lingRes.clickbaitRatio * 10000) / 100,
                    caps_ratio: Math.round(lingRes.capsRatio * 10000) / 100,
                    emotional_ratio: Math.round(lingRes.emotionalRatio * 10000) / 100,
                    penalties: lingRes.penalties,
                    fact_score: crossRes.factScore,
                    entities: preRes.entities,
                    claims: crossRes.claims,
                    sources: sources,
                    timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19)
                };
            })();
        } else {
            // Server-backed mode
            analysisPromise = fetch('/api/analyze', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ title, content, api_key: apiKey })
            }).then(res => res.json());
        }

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
            
            // Wait for backend or client-side calculation to finish
            const result = await analysisPromise;
            
            if (result.error) {
                alert(result.error);
                switchState('idle');
                return;
            }
            
            updateStepState(4, true);
            appendConsoleLog(`\n[Orchestrator] --- Pipeline execution completed. Writing findings to ${isServerlessMode() ? 'local storage' : 'database'}. ---`);
            
            if (isServerlessMode()) {
                const scanId = saveLocalScan(title, content, result);
                result.id = scanId;
            }
            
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

    // ==========================================================================
    // Client-Side Serverless Agent Engine Fallback Code
    // ==========================================================================

    const PRESETS = [
        {
            "id": "real",
            "title": "NASA's Perseverance Rover Discovers Diverse Organic Molecules on Mars",
            "category": "Real News",
            "excerpt": "NASA's Perseverance rover has found evidence of a diverse variety of organic compounds in Jezero Crater, the ancient lake basin on Mars...",
            "content": "NASA's Perseverance rover has found evidence of a diverse variety of organic compounds in Jezero Crater, the ancient lake basin on Mars. Using its SHERLOC instrument, the rover analyzed rock samples from two distinct formations, revealing chemical signatures that suggest a complex geochemical history. The findings, published in the journal Nature, indicate that Mars once possessed the building blocks for life. However, NASA scientists cautioned that these organic molecules could have formed through non-biological processes, and further analysis by returning the samples to Earth is required."
        },
        {
            "id": "fake",
            "title": "SECRET: COVID-19 Vaccine Contains Tracking Microchips Warns Top Scientist",
            "category": "Fake News / Sensational",
            "excerpt": "A shocking leak from a classified intelligence briefing has exposed a massive global conspiracy...",
            "content": "A shocking leak from a classified intelligence briefing has exposed a massive global conspiracy. According to Dr. Marcus Vance, a top rogue scientist, the COVID-19 vaccines distributed globally contain nano-scale liquid microchips. The secret microchips are designed to track citizens via 5G cellular networks. The report claims the tracking system went online in December 2021 and has already activated in over 4 billion people worldwide. Medical establishments are trying to keep this horrifying proof hidden, but the truth is now revealed."
        },
        {
            "id": "misleading",
            "title": "James Webb Space Telescope Cost Reaches $50 Billion in 2024",
            "category": "Misleading / Numerical Mismatch",
            "excerpt": "Sources within the aerospace agency reveal that the total operational and maintenance budget for the telescope has reached $50 billion...",
            "content": "The James Webb Space Telescope (JWST), built by NASA and launched into orbit to observe the early universe, has reported a staggering new development. Sources within the aerospace agency reveal that the total operational and maintenance budget for the telescope has officially reached $50 billion as of June 2024. This massive spike makes it the most expensive scientific instrument in human history, surpassing all previous estimates by over 400%. Analysts warn that this financial drain might force NASA to shut down other critical deep-space programs."
        },
        {
            "id": "unverified",
            "title": "Mayor of Smallville Announces New Community Garden Project",
            "category": "Unverified Local News",
            "excerpt": "Local authorities in the small town of Smallville have announced the launch of a new community garden project on Oak Street...",
            "content": "Local authorities in the small town of Smallville have announced the launch of a new community garden project on Oak Street. Mayor Timothy Miller stated that the initiative aims to promote sustainable urban farming and provide fresh organic produce to local residents. The garden is scheduled to open in September 2026 and will feature twenty raised beds, a rainwater collection system, and a composting station. Volunteers from the Smallville High School environmental club will help manage the plot."
        }
    ];

    const STOPWORDS = new Set([
        'the', 'a', 'an', 'and', 'but', 'or', 'for', 'nor', 'on', 'at', 'to', 'from',
        'by', 'in', 'out', 'over', 'under', 'again', 'further', 'then', 'once',
        'here', 'there', 'when', 'where', 'why', 'how', 'all', 'any', 'both', 'each',
        'few', 'more', 'most', 'other', 'some', 'such', 'no', 'not', 'only',
        'own', 'same', 'so', 'than', 'too', 'very', 's', 't', 'can', 'will', 'just',
        'should', 'now', 'i', 'me', 'my', 'myself', 'we', 'our', 'ours', 'ourselves',
        'you', "you're", "you've", "you'll", "you'd", 'your', 'yours', 'yourself', 'yourselves',
        'he', 'him', 'his', 'himself', 'she', "she's", 'her', 'hers', 'herself', 'it',
        "it's", 'its', 'itself', 'they', 'them', 'their', 'theirs', 'themselves',
        'what', 'which', 'who', 'whom', 'this', 'that', "that'll", 'these', 'those',
        'am', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had',
        'having', 'do', 'does', 'did', 'doing', 'would', 'should', 'could', 'ought',
        "i'm", "you're", "he's", "she's", "it's", "we're", "they're", "i've",
        "you've", "we've", "they've", "i'd", "you'd", "he'd", "she'd", "we'd",
        "they'd", "i'll", "you'll", "he'll", "she'll", "we'll", "they'll",
        "isn't", "aren't", "wasn't", "weren't", "hasn't", "haven't", "hadn't",
        "doesn't", "don't", "didn't", "won't", "wouldn't", "shan't", "shouldn't",
        "can't", "cannot", "couldn't", "mustn't", "let's", "that's", "who's",
        "what's", "here's", "there's", "when's", "where's", "why's", "how's",
        'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday',
        'january', 'february', 'march', 'april', 'may', 'june', 'july', 'august',
        'september', 'october', 'november', 'december', 'said', 'says', 'reported',
        'according', 'also', 'would', 'could', 'people', 'new', 'one', 'two', 'three'
    ]);

    const SENSATIONAL_WORDS = new Set([
        'shocking', 'unbelievable', 'secret', 'miracle', 'conspiracy', 'scandal', 
        'exposed', 'insane', 'destroy', 'tragic', 'horrifying', 'leak', 'revealed',
        'warns', 'terrifying', 'warning', 'must see', 'viral', 'proof', 'proven', 
        'hoax', 'coincidence', "they don't want you to know", 'classified', 'guaranteed'
    ]);

    // Local Storage database history helpers
    function getLocalHistory() {
        const data = localStorage.getItem('veritas_scan_history');
        if (!data) return [];
        try {
            const history = JSON.parse(data);
            return history.map(item => ({
                id: item.id,
                title: item.title,
                classification: item.classification,
                confidence: item.confidence,
                timestamp: item.timestamp
            })).sort((a, b) => b.id - a.id);
        } catch (e) {
            console.error("Failed to parse local history:", e);
            return [];
        }
    }

    function getLocalHistoryDetail(id) {
        const data = localStorage.getItem('veritas_scan_history');
        if (!data) return null;
        try {
            const history = JSON.parse(data);
            return history.find(item => item.id === id) || null;
        } catch (e) {
            console.error("Failed to parse local history details:", e);
            return null;
        }
    }

    function saveLocalScan(title, content, result) {
        const data = localStorage.getItem('veritas_scan_history');
        let history = [];
        if (data) {
            try {
                history = JSON.parse(data);
            } catch (e) {
                history = [];
            }
        }
        const newId = history.length > 0 ? Math.max(...history.map(item => item.id)) + 1 : 1;
        const scan = {
            id: newId,
            title: title,
            content: content,
            classification: result.classification,
            confidence: result.confidence,
            fact_score: result.fact_score,
            linguistic_score: result.linguistic_score,
            explanation: result.explanation,
            sources: result.sources,
            claims: result.claims,
            timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19)
        };
        history.push(scan);
        localStorage.setItem('veritas_scan_history', JSON.stringify(history));
        return newId;
    }

    function clearLocalHistory() {
        localStorage.removeItem('veritas_scan_history');
    }

    // Tokenization and Similarity Calculations
    function tokenize(text) {
        return text.toLowerCase().match(/\b\w+\b/g) || [];
    }

    function computeSentenceSimilarity(sentence1, sentence2) {
        const words1 = tokenize(sentence1);
        const words2 = tokenize(sentence2);
        
        if (words1.length === 0 || words2.length === 0) return 0.0;
        
        function getFeatures(words, rawText) {
            const features = {};
            words.forEach(w => {
                features[w] = (features[w] || 0) + 1;
            });
            const textLower = rawText.toLowerCase();
            for (let i = 0; i < textLower.length - 3; i++) {
                const gram = textLower.substring(i, i + 3);
                features[gram] = (features[gram] || 0) + 0.5;
            }
            return features;
        }
        
        const feat1 = getFeatures(words1, sentence1);
        const feat2 = getFeatures(words2, sentence2);
        
        let dot = 0.0;
        for (const key in feat1) {
            if (key in feat2) {
                dot += feat1[key] * feat2[key];
            }
        }
        
        let norm1Sq = 0.0;
        for (const key in feat1) {
            norm1Sq += feat1[key] * feat1[key];
        }
        
        let norm2Sq = 0.0;
        for (const key in feat2) {
            norm2Sq += feat2[key] * feat2[key];
        }
        
        const norm1 = Math.sqrt(norm1Sq);
        const norm2 = Math.sqrt(norm2Sq);
        
        if (norm1 === 0.0 || norm2 === 0.0) return 0.0;
        
        return dot / (norm1 * norm2);
    }

    // Agent 1: Preprocessing & Entity Extraction
    function runPreprocessingAgent(text, logs) {
        const cleaned = text.replace(/\s+/g, ' ').trim();
        const sentences = cleaned.split(/(?<!\w\.\w.)(?<![A-Z][a-z]\.)(?<=\.|\?)\s/g).filter(s => s.trim().length > 0);
        const extracted = [];
        
        sentences.forEach(sentence => {
            const wordsInSentence = sentence.match(/\b\w+\b/g) || [];
            const capitalizedIndices = [];
            wordsInSentence.forEach((w, idx) => {
                if (w && w[0] === w[0].toUpperCase() && w[0].match(/[A-Z]/)) {
                    if (idx === 0 && STOPWORDS.has(w.toLowerCase())) return;
                    capitalizedIndices.push(idx);
                }
            });
            
            if (capitalizedIndices.length > 0) {
                const groups = [];
                let currentGroup = [capitalizedIndices[0]];
                for (let i = 1; i < capitalizedIndices.length; i++) {
                    const idx = capitalizedIndices[i];
                    const lastIdx = currentGroup[currentGroup.length - 1];
                    if (idx === lastIdx + 1) {
                        currentGroup.push(idx);
                    } else if (idx === lastIdx + 2 && ['of', 'and', 'the', 'for', 'in'].includes(wordsInSentence[idx - 1].toLowerCase())) {
                        currentGroup.push(idx - 1);
                        currentGroup.push(idx);
                    } else {
                        groups.push(currentGroup);
                        currentGroup = [idx];
                    }
                }
                groups.push(currentGroup);
                
                groups.forEach(g => {
                    const entity = g.map(i => wordsInSentence[i]).join(" ");
                    const entityClean = entity.replace(/^[.,()&\-\s]+|[.,()&\-\s]+$/g, '');
                    if (entityClean.length > 2 && !STOPWORDS.has(entityClean.toLowerCase())) {
                        extracted.push(entityClean);
                    }
                });
            }
        });
        
        const freq = {};
        extracted.forEach(ent => {
            freq[ent] = (freq[ent] || 0) + 1;
        });
        
        const topEntities = Object.keys(freq)
            .sort((a, b) => freq[b] - freq[a])
            .slice(0, 5);
            
        const cleanedSentences = sentences.map(s => s.trim()).filter(s => s.length > 10);
        return {
            cleanedText: cleaned,
            entities: topEntities,
            sentences: cleanedSentences
        };
    }

    // Agent 2: Linguistic Analysis
    function runLinguisticAnalysisAgent(text, title, logs) {
        const exclamationCount = (text.match(/!/g) || []).length + (title.match(/!/g) || []).length;
        const questionCount = (text.match(/\?/g) || []).length + (title.match(/\?/g) || []).length;
        
        const words = tokenize(text + " " + title);
        const sensationalFound = words.filter(w => SENSATIONAL_WORDS.has(w));
        const sensationalRatio = sensationalFound.length / Math.max(words.length, 1);
        
        const capsWordsAll = (text + " " + title).match(/\b[A-Z]{3,}\b/g) || [];
        const capsExclusions = new Set(['USA', 'UK', 'UN', 'CEO', 'NATO', 'WHO', 'AI', 'FBI', 'CIA', 'NASA']);
        const capsWords = capsWordsAll.filter(w => !capsExclusions.has(w));
        const capsRatio = capsWords.length / Math.max(words.length, 1);
        
        const emotionalRegex = /\b(amazing|worst|best|horrible|terrible|disastrous|incredible|unprecedented|massive|huge|complete|absolute|totally|clearly|obviously|definitely)\b/gi;
        const emotionalWords = (text.toLowerCase().match(emotionalRegex) || []);
        const emotionalRatio = emotionalWords.length / Math.max(words.length, 1);
        
        let credibilityScore = 100;
        const penalties = [];
        
        if (exclamationCount > 2) {
            const penalty = Math.min(exclamationCount * 4, 15);
            credibilityScore -= penalty;
            penalties.push(`Excessive exclamation marks (${exclamationCount} detected) indicating emotional exaggeration [-${penalty} pts]`);
        }
        
        if (sensationalFound.length > 0) {
            const penalty = Math.min(sensationalFound.length * 5, 20);
            credibilityScore -= penalty;
            const uniqueSensational = Array.from(new Set(sensationalFound));
            penalties.push(`Sensationalist vocabulary found: ${uniqueSensational.slice(0, 4).join(', ')} [-${penalty} pts]`);
        }
        
        if (capsWords.length > 3) {
            const penalty = Math.min(capsWords.length * 3, 15);
            credibilityScore -= penalty;
            penalties.push(`All-caps words ('screaming') detected: ${capsWords.slice(0, 4).join(', ')} [-${penalty} pts]`);
        }
        
        if (emotionalWords.length > 4) {
            const penalty = Math.min(emotionalWords.length * 2, 10);
            credibilityScore -= penalty;
            penalties.push(`Highly emotional/subjective language patterns detected [-${penalty} pts]`);
        }
        
        if (words.length < 30) {
            credibilityScore -= 15;
            penalties.push("Article is extremely short (under 30 words), lacking contextual details [-15 pts]");
        }
        
        credibilityScore = Math.max(Math.min(credibilityScore, 100), 10);
        return {
            linguisticScore: credibilityScore,
            penalties: penalties,
            clickbaitRatio: sensationalRatio,
            capsRatio: capsRatio,
            emotionalRatio: emotionalRatio
        };
    }

    // Agent 3: Fact Gathering (CORS Wikipedia Search)
    async function runFactVerificationAgent(entities, logs) {
        const evidence = {};
        if (!entities || entities.length === 0) return evidence;
        
        for (const entity of entities) {
            try {
                const searchUrl = `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(entity)}&limit=3&namespace=0&format=json&origin=*`;
                const searchRes = await fetch(searchUrl);
                const searchData = await searchRes.json();
                
                if (!searchData || !searchData[1] || searchData[1].length === 0) continue;
                
                const bestTitle = searchData[1][0];
                const extractUrl = `https://en.wikipedia.org/w/api.php?action=query&prop=extracts&exintro=1&explaintext=1&titles=${encodeURIComponent(bestTitle)}&format=json&origin=*`;
                const extractRes = await fetch(extractUrl);
                const extractData = await extractRes.json();
                
                const pages = extractData.query.pages;
                const pageId = Object.keys(pages)[0];
                
                if (pageId === "-1" || !pages[pageId].extract) continue;
                
                const extractText = pages[pageId].extract;
                const summarySentences = extractText.split(/(?<!\w\.\w.)(?<![A-Z][a-z]\.)(?<=\.|\?)\s/g).slice(0, 6).join(" ");
                
                evidence[entity] = {
                    source_title: bestTitle,
                    summary: summarySentences,
                    url: `https://en.wikipedia.org/wiki/${bestTitle.replace(/ /g, '_')}`
                };
            } catch (e) {
                console.error(`Wikipedia API search error for ${entity}:`, e);
            }
        }
        return evidence;
    }

    // Agent 4: Cross Referencing & Similarity
    function runCrossReferencingAgent(newsSentences, evidence, logs) {
        const verifiedClaims = [];
        let overallSupportScore = 0.0;
        let comparisonsMade = 0;
        
        const evidenceKeys = Object.keys(evidence);
        if (evidenceKeys.length === 0) {
            return {
                claims: [],
                factScore: 50.0,
                unverifiedStatus: true
            };
        }
        
        newsSentences.forEach(sentence => {
            const sentenceClean = sentence.trim();
            if (tokenize(sentenceClean).length < 6) return;
            
            let bestMatch = null;
            let bestScore = 0.0;
            let matchedEntity = null;
            
            evidenceKeys.forEach(entity => {
                const data = evidence[entity];
                const wikiSummary = data.summary;
                const wikiSentences = wikiSummary.split(/(?<!\w\.\w.)(?<![A-Z][a-z]\.)(?<=\.|\?)\s/g);
                
                wikiSentences.forEach(wikiSent => {
                    const score = computeSentenceSimilarity(sentenceClean, wikiSent);
                    if (score > bestScore) {
                        bestScore = score;
                        bestMatch = wikiSent;
                        matchedEntity = entity;
                    }
                });
            });
            
            if (bestScore >= 0.22) {
                comparisonsMade++;
                let status = "UNVERIFIED";
                let mismatchReason = null;
                
                const numRegex = /\b\d+(?:[\.,]\d+)?\b/g;
                const newsNumbers = new Set(sentenceClean.match(numRegex) || []);
                const wikiNumbers = new Set(bestMatch.match(numRegex) || []);
                
                if (newsNumbers.size > 0 && wikiNumbers.size > 0) {
                    const mismatches = [];
                    newsNumbers.forEach(num => {
                        if (!wikiNumbers.has(num)) {
                            mismatches.push(num);
                        }
                    });
                    
                    let criticalMismatch = false;
                    for (let i = 0; i < mismatches.length; i++) {
                        const num = mismatches[i];
                        if ((num.length === 4 && /^\d+$/.test(num)) || (num.length > 1 && num !== '1')) {
                            let similarFound = false;
                            wikiNumbers.forEach(wNum => {
                                if (wNum.includes(num) || num.includes(wNum)) similarFound = true;
                            });
                            if (!similarFound) {
                                criticalMismatch = true;
                                mismatchReason = `Numerical conflict detected: Article claims '${num}' but source states '${Array.from(wikiNumbers).join(', ')}'`;
                                break;
                            }
                        }
                    }
                    
                    if (criticalMismatch) {
                        status = "DISPUTED";
                        overallSupportScore += 0.1;
                    } else {
                        status = "VERIFIED";
                        overallSupportScore += 1.0;
                    }
                } else {
                    if (bestScore > 0.38) {
                        status = "VERIFIED";
                        overallSupportScore += 1.0;
                    } else {
                        status = "WEAK SUPPORT";
                        overallSupportScore += 0.6;
                    }
                }
                
                verifiedClaims.push({
                    claim: sentenceClean,
                    supporting_evidence: bestMatch,
                    similarity: Math.round(bestScore * 1000) / 10,
                    status: status,
                    mismatch_reason: mismatchReason,
                    entity: matchedEntity,
                    source_url: evidence[matchedEntity].url
                });
            }
        });
        
        let factScore = 50.0;
        let unverifiedStatus = true;
        
        if (comparisonsMade > 0) {
            unverifiedStatus = false;
            factScore = (overallSupportScore / comparisonsMade) * 100;
            factScore = Math.max(Math.min(factScore, 98.0), 10.0);
        }
        
        return {
            claims: verifiedClaims,
            factScore: Math.round(factScore * 10) / 10,
            unverifiedStatus: unverifiedStatus
        };
    }

    // Agent 5: Synthesis & Report Writer
    async function runDecisionAgent(title, text, linguisticData, factData, apiKey, logs) {
        const linguisticScore = linguisticData.linguisticScore;
        const factScore = factData.factScore;
        const isUnverified = factData.unverifiedStatus;
        
        let finalScore = 50.0;
        let confidence = 50.0;
        let classification = "UNVERIFIED";
        
        if (isUnverified) {
            finalScore = (linguisticScore * 0.4) + (50 * 0.6);
            confidence = finalScore;
            classification = "UNVERIFIED";
        } else {
            const disputedCount = factData.claims.filter(c => c.status === "DISPUTED").length;
            finalScore = (factScore * 0.7) + (linguisticScore * 0.3);
            
            if (disputedCount > 0) {
                const penalty = Math.min(disputedCount * 15, 40);
                finalScore = Math.max(finalScore - penalty, 10.0);
            }
            
            if (finalScore >= 70) {
                classification = "REAL";
                confidence = finalScore;
            } else if (finalScore >= 40) {
                classification = "POTENTIALLY MISLEADING";
                confidence = 100 - Math.abs(finalScore - 50) * 2;
                confidence = Math.max(Math.min(confidence, 90.0), 50.0);
            } else {
                classification = "FAKE";
                confidence = 100 - finalScore;
                confidence = Math.max(Math.min(confidence, 99.0), 60.0);
            }
        }
        
        finalScore = Math.round(finalScore * 10) / 10;
        confidence = Math.round(confidence * 10) / 10;
        
        let explanation = "";
        if (apiKey) {
            explanation = await callLLMExplanation(title, text, classification, confidence, linguisticData, factData, apiKey);
            if (!explanation || explanation.startsWith("Error") || explanation.startsWith("Exception")) {
                explanation = generateLocalExplanation(classification, confidence, linguisticData, factData);
            }
        } else {
            explanation = generateLocalExplanation(classification, confidence, linguisticData, factData);
        }
        
        return {
            classification: classification,
            confidence: confidence,
            finalScore: finalScore,
            explanation: explanation
        };
    }

    function generateLocalExplanation(classification, confidence, linguisticData, factData) {
        const penalties = linguisticData.penalties;
        const claims = factData.claims;
        
        const verifiedCount = claims.filter(c => c.status === "VERIFIED").length;
        const disputedCount = claims.filter(c => c.status === "DISPUTED").length;
        const weakCount = claims.filter(c => c.status === "WEAK SUPPORT").length;
        
        const paragraphs = [];
        
        if (classification === "REAL") {
            paragraphs.push(
                `### Analysis Overview\n` +
                `The system has classified this article as **REAL** with a confidence score of **{confidence}%**. ` +
                `Our multi-agent verification system cross-referenced key claims against public knowledge bases ` +
                `and found strong factual alignment with zero major contradictions.`
            );
            
            let factDesc = `Out of the claims analyzed, ${verifiedCount} were directly verified by Wikipedia records`;
            if (weakCount > 0) {
                factDesc += ` and ${weakCount} claims showed moderate semantic alignment`;
            }
            factDesc += `. This strong factual backing suggests a highly credible report.`;
            paragraphs.push(`### Fact-Verification Synthesis\n${factDesc}`);
            
            if (linguisticData.linguisticScore >= 80) {
                paragraphs.push(
                    `### Linguistic Quality\n` +
                    `The language structure is professional, objective, and neutral. ` +
                    `There are no indicators of clickbait, sensational vocabulary, or emotional manipulation, ` +
                    `which is typical of standard objective journalism.`
                );
            } else {
                paragraphs.push(
                    `### Linguistic Quality\n` +
                    `While the facts align with verified sources, the writing contains some stylistic elements ` +
                    `that are slightly subjective or sensational. Examples include: ` + 
                    penalties.slice(0, 2).map(p => p.split(" [")[0]).join("; ") + "."
                );
            }
        } else if (classification === "FAKE") {
            paragraphs.push(
                `### Analysis Overview\n` +
                `The system has classified this article as **FAKE** with a confidence score of **{confidence}%**. ` +
                `This decision was triggered by a high level of factual contradictions and/or severe clickbait markers ` +
                `that are characteristic of misinformation campaigns.`
            );
            
            if (disputedCount > 0) {
                const disputedDetails = [];
                claims.forEach(c => {
                    if (c.status === "DISPUTED" && c.mismatch_reason) {
                        disputedDetails.push(`**Claim**: "${c.claim.substring(0, 80)}..." — *${c.mismatch_reason}*`);
                    }
                });
                paragraphs.push(
                    `### Fact-Verification Synthesis\n` +
                    `Our agents discovered **${disputedCount} direct factual contradictions** against historical records:\n\n` + 
                    disputedDetails.slice(0, 3).map(d => `- ${d}`).join("\n")
                );
            } else {
                paragraphs.push(
                    `### Fact-Verification Synthesis\n` +
                    `No direct verification support could be established for the claims made in this text. ` +
                    `The core narrative is entirely unsupported by verified encyclopedic database records, ` +
                    `strongly pointing to a fabricated story.`
                );
            }
            
            if (penalties.length > 0) {
                paragraphs.push(
                    `### Linguistic Anomalies & Clickbait Indicators\n` +
                    `The text displays classic linguistic manipulation triggers:\n` + 
                    penalties.slice(0, 3).map(p => `- ${p}`).join("\n")
                );
            }
        } else if (classification === "POTENTIALLY MISLEADING") {
            paragraphs.push(
                `### Analysis Overview\n` +
                `The system has classified this article as **POTENTIALLY MISLEADING** with a confidence score of **{confidence}%**. ` +
                `This category represents stories that mix verified factual events with exaggerated claims, ` +
                `unsupported context, or emotionally charged headlines.`
            );
            
            paragraphs.push(
                `### Fact-Verification Synthesis\n` +
                `Our analysis indicates a hybrid factual landscape. While ${verifiedCount} claim(s) matched historical facts, ` +
                `we identified ${disputedCount} disputed claim(s) and ${weakCount} claim(s) lacking clear supporting references. ` +
                `This suggests the article takes a real event but distorts critical details (such as dates, costs, or statistics).`
            );
            
            if (penalties.length > 0) {
                paragraphs.push(
                    `### Linguistic & Bias Assessment\n` +
                    `The article employs persuasive or biased linguistic techniques to sway the reader's opinion:\n` + 
                    penalties.slice(0, 3).map(p => `- ${p}`).join("\n")
                );
            }
        } else {
            paragraphs.push(
                `### Analysis Overview\n` +
                `The system has designated this article as **UNVERIFIED** with a confidence score of **{confidence}%**. ` +
                `Our verification agents were unable to find credible, matching records for the entities mentioned ` +
                `in our databases or public portals.`
            );
            
            paragraphs.push(
                `### Fact-Verification Synthesis\n` +
                `Because the entities extracted from the article (e.g. newer names, localized incidents, or highly obscure topics) ` +
                `do not exist in standard Wikipedia databases, we cannot confirm nor deny the facts. ` +
                `Readers are advised to check local news outlets or official governmental portals.`
            );
            
            if (penalties.length > 0) {
                paragraphs.push(
                    `### Style & Readability Assessment\n` +
                    `Although facts remain unverified, our linguistic analysis detected the following stylistic markers:\n` + 
                    penalties.slice(0, 2).map(p => `- ${p}`).join("\n")
                );
            } else {
                paragraphs.push(
                    `### Style & Readability Assessment\n` +
                    `Linguistic indicators appear standard, structured, and objective. ` +
                    `The news is written in an informative tone, but remains unverified due to the lack of external records.`
                );
            }
        }
        
        return paragraphs.map(p => p.replace(/{confidence}/g, confidence)).join("\n\n");
    }

    async function callLLMExplanation(title, text, classification, confidence, linguisticData, factData, apiKey) {
        const url = "https://api.openai.com/v1/chat/completions";
        const headers = {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${apiKey}`
        };
        
        const prompt = `
You are the Decision & Reasoning Agent in a Fake News Detection System.
A news article has been analyzed by prior agents:

Title: ${title}
Article Excerpt: ${text.substring(0, 800)}...

Linguistic Analysis results:
- Linguistic Credibility Score: ${linguisticData.linguisticScore}/100
- Clickbait Ratio: ${linguisticData.clickbaitRatio}
- Caps Ratio: ${linguisticData.capsRatio}
- Emotional Ratio: ${linguisticData.emotionalRatio}
- Style Anomalies: ${JSON.stringify(linguisticData.penalties)}

Fact Verification results:
- Fact Score: ${factData.factScore}/100
- Claims Verified: ${JSON.stringify(factData.claims.map(c => ({claim: c.claim.substring(0, 60), status: c.status, evidence_matched: c.supporting_evidence.substring(0, 80)})))}

Final Classification decided by the system:
Classification: ${classification}
Confidence: ${confidence}%

Generate an elegant, professional, and explainable output report in markdown format justifying this classification.
Include three distinct sections:
1. **Analysis Overview**: Summarize the system's finding, explaining the main reasons for the ${classification} rating.
2. **Fact-Verification Synthesis**: Synthesize how the claims in the article match or contradict the Wikipedia facts, highlighting any specific numeric or historical discrepancies.
3. **Linguistic & Tone Assessment**: Critique the writing style, sensationalism, and use of clickbait tags.

Make it sound highly intelligent, objective, and structured.
`;
        
        const payload = {
            model: "gpt-4o-mini",
            messages: [
                {role: "system", content: "You are a helpful AI assistant explaining fake news analysis findings."},
                {role: "user", content: prompt}
            ],
            temperature: 0.3,
            max_tokens: 700
        };
        
        try {
            const res = await fetch(url, {
                method: 'POST',
                headers: headers,
                body: JSON.stringify(payload)
            });
            if (res.status === 200) {
                const data = await res.json();
                return data.choices[0].message.content;
            } else {
                const errText = await res.text();
                return `Error from LLM API: Status ${res.status} - ${errText}`;
            }
        } catch (e) {
            return `Exception while invoking LLM API: ${e.message}`;
        }
    }
});
