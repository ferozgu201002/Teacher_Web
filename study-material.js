// ======================================================
// STUDY MATERIAL (Class -> Subject -> Chapter/Topic PDFs)
// ======================================================
const STUDY_MATERIAL_CSV_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vSSx5eESpTqcFcjq96HkDtW9UIkycomZHnaDBQSB3v3xxTf9CNdLxA2voO_xCI3EWoWlkyMuXc0hd27/pub?gid=132580506&single=true&output=csv";

function toDriveDownloadUrl(url) {
  if (!url) return "#";
  const match = url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (match && match[1]) {
    return `https://drive.google.com/uc?export=download&id=${match[1]}`;
  }
  return url;
}

function escapeHtmlStudy(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function parseSimpleCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    const next = text[i + 1];
    if (inQuotes) {
      if (c === '"' && next === '"') {
        field += '"';
        i++;
      } else if (c === '"') {
        inQuotes = false;
      } else {
        field += c;
      }
    } else {
      if (c === '"') {
        inQuotes = true;
      } else if (c === ",") {
        row.push(field.trim());
        field = "";
      } else if (c === "\r" || c === "\n") {
        if (c === "\r" && next === "\n") i++;
        row.push(field.trim());
        if (row.some(cell => cell !== "")) rows.push(row);
        row = [];
        field = "";
      } else {
        field += c;
      }
    }
  }
  if (field !== "" || row.length > 0) {
    row.push(field.trim());
    if (row.some(cell => cell !== "")) rows.push(row);
  }
  if (rows.length < 2) return [];
  const headers = rows[0].map(h => h.trim().toLowerCase());
  return rows.slice(1).map(r => {
    const obj = {};
    headers.forEach((h, idx) => { obj[h] = r[idx] || ""; });
    return {
      className: obj.class || obj.grade || "General",
      subject: obj.subject || "General",
      chapter: obj.chapter || obj.topic || "",
      title: obj.title || obj.name || "Untitled Document",
      description: obj.description || obj.notes || "",
      driveLink: obj.drivelink || obj["drive link"] || obj.link || obj.url || ""
    };
  }).filter(item => item.title && item.driveLink);
}

function renderStudyMaterial(items) {
  const container = document.getElementById("study-material-container");
  if (!container) return;

  if (!items.length) {
    container.innerHTML = '<div class="card"><p>No study material matches your filter.</p></div>';
    return;
  }

  const grouped = {};
  items.forEach(item => {
    if (!grouped[item.className]) grouped[item.className] = {};
    if (!grouped[item.className][item.subject]) grouped[item.className][item.subject] = [];
    grouped[item.className][item.subject].push(item);
  });

  const classNames = Object.keys(grouped).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

  container.innerHTML = classNames.map(cls => {
    const subjects = grouped[cls];
    const subjectNames = Object.keys(subjects).sort();
    const totalFiles = subjectNames.reduce((sum, s) => sum + subjects[s].length, 0);

    const subjectsHtml = subjectNames.map(subj => {
      const rowsHtml = subjects[subj].map(item => {
        const viewUrl = escapeHtmlStudy(item.driveLink);
        const dlUrl = escapeHtmlStudy(toDriveDownloadUrl(item.driveLink));
        return `
          <div class="study-item-row">
            <div class="study-item-info">
              ${item.chapter ? `<div class="study-item-chapter">${escapeHtmlStudy(item.chapter)}</div>` : ""}
              <div class="study-item-title">${escapeHtmlStudy(item.title)}</div>
              ${item.description ? `<div class="study-item-desc">${escapeHtmlStudy(item.description)}</div>` : ""}
            </div>
            <div class="study-item-actions">
              <a href="${viewUrl}" target="_blank" rel="noopener" class="btn btn-dark btn-sm">View PDF</a>
              <a href="${dlUrl}" target="_blank" rel="noopener" class="btn btn-primary btn-sm">Download</a>
            </div>
          </div>
        `;
      }).join("");

      return `
        <div class="study-subject-block">
          <div class="study-subject-title">${escapeHtmlStudy(subj)}</div>
          ${rowsHtml}
        </div>
      `;
    }).join("");

    return `
      <section class="study-class-section">
        <div class="study-class-header" onclick="this.nextElementSibling.classList.toggle('collapsed')">
          <span>${escapeHtmlStudy(cls)}</span>
          <span class="count-pill">${totalFiles} PDF${totalFiles > 1 ? "s" : ""} &#9662;</span>
        </div>
        <div class="study-class-body">
          ${subjectsHtml}
        </div>
      </section>
    `;
  }).join("");
}

async function initStudyMaterialPage() {
  const container = document.getElementById("study-material-container");
  if (!container) return;

  const statusEl = document.getElementById("study-sheet-status");
  const searchEl = document.getElementById("study-search");
  const classEl = document.getElementById("study-class-filter");
  const subjectEl = document.getElementById("study-subject-filter");

  let allItems = [];

  try {
    const sep = STUDY_MATERIAL_CSV_URL.includes("?") ? "&" : "?";
    const resp = await fetch(STUDY_MATERIAL_CSV_URL + sep + "_ts=" + Date.now());
    if (!resp.ok) throw new Error("Failed to fetch CSV");
    const csvText = await resp.text();
    allItems = parseSimpleCsv(csvText);

    if (statusEl) {
      statusEl.textContent = `Showing ${allItems.length} live study material document(s) organized Class-wise → Subject-wise.`;
    }

    const classes = [...new Set(allItems.map(i => i.className))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    classes.forEach(c => {
      const opt = document.createElement("option");
      opt.value = c;
      opt.textContent = c;
      classEl.appendChild(opt);
    });

    const subjects = [...new Set(allItems.map(i => i.subject))].sort();
    subjects.forEach(s => {
      const opt = document.createElement("option");
      opt.value = s;
      opt.textContent = s;
      subjectEl.appendChild(opt);
    });

    function applyFilters() {
      const q = (searchEl.value || "").toLowerCase();
      const cls = classEl.value;
      const subj = subjectEl.value;
      const filtered = allItems.filter(item => {
        const matchClass = !cls || item.className === cls;
        const matchSubj = !subj || item.subject === subj;
        const matchQ = !q ||
          item.title.toLowerCase().includes(q) ||
          item.chapter.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          item.subject.toLowerCase().includes(q) ||
          item.className.toLowerCase().includes(q);
        return matchClass && matchSubj && matchQ;
      });
      renderStudyMaterial(filtered);
    }

    searchEl.addEventListener("input", applyFilters);
    classEl.addEventListener("change", applyFilters);
    subjectEl.addEventListener("change", applyFilters);
    renderStudyMaterial(allItems);
  } catch (err) {
    if (statusEl) {
      statusEl.textContent = "Could not load study material from Google Sheets. Please check that the sheet is published to the web as CSV.";
    }
    container.innerHTML = '<div class="card"><p>Unable to load PDFs right now. Please refresh in a moment.</p></div>';
  }
}

document.addEventListener("DOMContentLoaded", initStudyMaterialPage);
