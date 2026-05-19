const API_KEY = "AIzaSyBjiEqa2Z7Ulg5BnE6piTOqMzYyGyqpbRU";
const MODEL = "gemini-3-flash-preview";

const contentStructure = {
    tech: {
        "LinkedIn": ["About / Summary", "Featured Section", "Experience", "Projects", "Education", "Skills", "Publications", "Certifications", "Honors & Awards", "Contact Info"],
        "Resume": ["Header (Name & Contact Info)", "Career Objective / Professional Summary", "Education", "Skills / Technical Skills", "Projects", "Internships / Experience", "Publications / Research", "Certifications", "Achievements / Awards", "Workshops / Training", "Tools & Technologies", "Positions of Responsibility", "Extra-Curricular Activities", "Languages Known", "Interests (Optional)"],
        "Project Report": ["Title Page", "Certificate", "Abstract", "Introduction", "Problem Statement", "Objectives", "Scope of the Project", "Literature Review", "System Requirements", "Methodology", "Performance Analysis", "Limitations", "Future Enhancements", "Conclusion"]
    },
    "non-tech": {
        "Blog": ["About", "Posts", "Projects", "Skills", "Contact"],
        "Email": ["Short intro", "Purpose", "Signature", "Links"],
        "Instagram": ["Profile photo", "Bio", "Link", "Posts"]
    }
};

let activeCat = '', activeType = '';

function showOptions(cat) {
    activeCat = cat;
    const subDiv = document.getElementById('subOptions');
    const others = document.getElementById('othersInput');
    subDiv.innerHTML = ''; others.classList.add('hidden');
    document.getElementById('interviewArea').classList.add('hidden');
    document.getElementById('downloadBtn').classList.add('hidden');
    document.getElementById('outContent').innerHTML = '';

    if (cat === 'others') { 
        others.classList.remove('hidden');
    } else {
        Object.keys(contentStructure[cat]).forEach(type => {
            const btn = document.createElement('button');
            btn.innerText = type; btn.className = "opt-btn";
            btn.onclick = () => startInterview(type);
            subDiv.appendChild(btn);
        });
    }
}

function startInterview(type) {
    activeType = type;
    const container = document.getElementById('questionsContainer');
    document.getElementById('interviewArea').classList.remove('hidden');
    container.innerHTML = '';
    
    const sections = (type === 'Custom') ? ["Description"] : contentStructure[activeCat][type];
    sections.forEach(sec => {
        container.innerHTML += `
            <div class="input-group" style="margin-bottom:15px;">
                <label>Context for [${sec}]:</label>
                <textarea id="q-${sec}" rows="2" placeholder="Enter key details for this section..."></textarea>
            </div>`;
    });
}

async function generateFinalContent() {
    const name = document.getElementById('userName').value || "Professional User";
    const out = document.getElementById('outContent');
    const downloadBtn = document.getElementById('downloadBtn');
    const sections = (activeType === 'Custom') ? [document.getElementById('customTitle').value] : contentStructure[activeCat][activeType];
    
    downloadBtn.classList.add('hidden');
    out.innerHTML = "<div class='loader'>⌛ Initializing Gemini 3 Architecture Engine...</div>";

    let userContext = "";
    sections.forEach(sec => {
        const val = document.getElementById(`q-${sec}`)?.value || "";
        if (val) userContext += `[${sec.toUpperCase()}]: ${val}. `;
    });

    const prompt = `Write a professional ${activeType} for ${name}.
    USER DETAILS: ${userContext}
    SECTIONS TO GENERATE: ${sections.join(", ")}
    FORMAT: Start every section with [SECTION NAME]. Professional tone. No markdown bolding. Ensure high-quality industry-standard vocabulary.`;

    try {
        const text = await fetchAI(prompt);
        renderOutput(text, sections, name);
        downloadBtn.classList.remove('hidden');
    } catch (e) { 
        out.innerHTML = `<p style="color:red; padding: 20px; text-align: center;">Error: ${e.message}</p>`; 
    }
}

async function fetchAI(prompt) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${API_KEY}`;
    const proxy = `https://corsproxy.io/?url=${encodeURIComponent(url)}`;
    
    const response = await fetch(proxy, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
        signal: AbortSignal.timeout(120000) // 2-minute timeout fix
    });

    const data = await response.json();
    if (data.error) throw new Error(data.error.message);
    return data.candidates[0].content.parts[0].text;
}

function renderOutput(text, sections, name) {
    const out = document.getElementById('outContent');
    out.innerHTML = `<div style="text-align:center; margin-bottom:40px;">
                        <h2 style="color:#1e293b; font-size: 1.5rem; margin-bottom:5px;">${activeType} Blueprint</h2>
                        <p style="color:#64748b; font-size: 0.9rem;">Prepared for ${name}</p>
                     </div>`;

    sections.forEach(sec => {
        // We escape the section name for safety
        const escaped = sec.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').toUpperCase();
        
        /* NEW FUZZY REGEX:
           Looks for the section name regardless of whether there are stars ** or brackets [ ] around it.
        */
        const regex = new RegExp(`(?:\\*\\*|#|\\[)?${escaped}(?:\\*\\*|#|\\])?:?([\\s\\S]*?)(?=(?:\\*\\*|#|\\[)[A-Z\\s]{3,}(?:\\*\\*|#|\\])|$)`, "i");
        
        const match = text.match(regex);
        let content = match ? match[1].trim() : "";

        // SECOND CHANCE: If the regex failed, look for any text between the section name and the next major word
        if (!content || content.length < 5) {
             const simpleRegex = new RegExp(`${escaped}([\\s\\S]*?)(?=[A-Z\\s]{5,}:|$)`, "i");
             const simpleMatch = text.match(simpleRegex);
             content = simpleMatch ? simpleMatch[1].trim() : "Content finalized. Please check formatting.";
        }

        const box = document.createElement('div');
        box.className = 'section-box';
        box.innerHTML = `
            <strong>${sec} <span class="copy-badge" data-html2canvas-ignore="true" onclick="copyText(this)">Copy Content</span></strong>
            <p style="white-space: pre-wrap; line-height: 1.7; color: #475569; font-size: 0.95rem;">${content}</p>
        `;
        out.appendChild(box);
    });
}

function copyText(btn) {
    const text = btn.parentElement.nextElementSibling.innerText;
    navigator.clipboard.writeText(text);
    btn.innerText = "COPIED";
    setTimeout(() => btn.innerText = "Copy Content", 2000);
}

function downloadPDF() {
    const element = document.getElementById('outContent');
    const name = document.getElementById('userName').value || "User";
    const opt = {
        margin: 15, filename: `${name}_${activeType}_Blueprint.pdf`,
        image: { type: 'jpeg', quality: 1 },
        html2canvas: { scale: 3, useCORS: true },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };
    html2pdf().set(opt).from(element).save();
}