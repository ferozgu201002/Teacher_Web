// =========================================================================
// PASTE YOUR PUBLISHED GOOGLE SHEET CSV LINK BELOW
// Steps: Google Sheet -> File -> Share -> Publish to web -> CSV -> Copy link
// Expected columns: Title, Category, ClassLevel, Duration, Price, Description
// =========================================================================
const GOOGLE_SHEET_CSV_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vSSx5eESpTqcFcjq96HkDtW9UIkycomZHnaDBQSB3v3xxTf9CNdLxA2voO_xCI3EWoWlkyMuXc0hd27/pub?gid=1530438303&single=true&output=csv";

// Fallback courses (shown automatically if the Google Sheet URL is not set yet)
const FALLBACK_COURSES = [
  {
    Title: "Computer Science Mastery (Classes 6–8)",
    Category: "Computer Science",
    ClassLevel: "Classes 6–8",
    Duration: "Full Academic Session",
    Price: "₹1,200 / month",
    Description: "Covers fundamentals, MS Office, Scratch/Python basics, internet safety, and Holistic Progress Card (HPC) projects."
  },
  {
    Title: "Mathematics Foundation & Problem Solving",
    Category: "Mathematics",
    ClassLevel: "Classes 6–10",
    Duration: "Monthly / Term",
    Price: "₹1,500 / month",
    Description: "Concept-first coaching for NCERT/JKBOSE & CBSE Mathematics with weekly practice worksheets and doubt sessions."
  },
  {
    Title: "Science & Hands-On STEM Lab",
    Category: "Science & Robotics",
    ClassLevel: "Classes 6–10",
    Duration: "12 Weeks",
    Price: "₹2,000 / course",
    Description: "Learn Physics, Chemistry, and Biology concepts alongside Arduino, sensors, and Atal Tinkering Lab (ATL) prototyping."
  },
  {
    Title: "All-in-One STEM Combo (CS + Maths + Science)",
    Category: "Combo",
    ClassLevel: "Classes 6–10",
    Duration: "Monthly",
    Price: "₹3,000 / month",
    Description: "Complete academic support across all three core STEM subjects with personalized feedback and exam preparation."
  }
];

// Robust CSV parser that handles commas inside quotes
function parseCSV(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        row.push(field.trim());
        field = "";
      } else if (ch === "\n" || (ch === "\r" && next === "\n")) {
        row.push(field.trim());
        if (row.some(cell => cell !== "")) rows.push(row);
        row = [];
        field = "";
        if (ch === "\r") i++;
      } else {
        field += ch;
      }
    }
  }
  if (field !== "" || row.length > 0) {
    row.push(field.trim());
    if (row.some(cell => cell !== "")) rows.push(row);
  }

  if (rows.length < 2) return [];
  const headers = rows[0];
  return rows.slice(1).map(cols => {
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h.trim()] = cols[idx] || "";
    });
    return obj;
  });
}

async function fetchCourses() {
  if (!GOOGLE_SHEET_CSV_URL || GOOGLE_SHEET_CSV_URL.includes("YOUR_SHEET_ID")) {
    return { courses: FALLBACK_COURSES, source: "demo" };
  }
  try {
    // Cache-busting timestamp ensures newly edited sheet rows appear immediately
    const url = `${GOOGLE_SHEET_CSV_URL}${GOOGLE_SHEET_CSV_URL.includes("?") ? "&" : "?"}t=${Date.now()}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error("Network error");
    const csv = await res.text();
    const parsed = parseCSV(csv);
    if (parsed.length === 0) throw new Error("Empty sheet");
    return { courses: parsed, source: "sheet" };
  } catch (err) {
    console.warn("Using fallback courses:", err);
    return { courses: FALLBACK_COURSES, source: "fallback" };
  }
}

function renderCourses(courses) {
  const container = document.getElementById("courses-grid");
  if (!container) return;

  if (courses.length === 0) {
    container.innerHTML = `<div class="card"><p>No courses match your search. Try clearing the filter.</p></div>`;
    return;
  }

  container.innerHTML = courses.map(c => `
    <div class="card">
      <div>
        <span class="badge">${c.Category || "Course"}</span>
        <h3>${c.Title || "Untitled Course"}</h3>
        <div class="meta">${c.ClassLevel || "All Levels"} • ${c.Duration || "Flexible"}</div>
        <p>${c.Description || ""}</p>
      </div>
      <div>
        <div class="price">${c.Price || "Contact for fee"}</div>
        <a class="btn btn-primary" href="register.html?course=${encodeURIComponent(c.Title || "")}">Register / Buy Now</a>
      </div>
    </div>
  `).join("");
}

// Initialize Courses Page
async function initCoursesPage() {
  const grid = document.getElementById("courses-grid");
  if (!grid) return;

  const statusEl = document.getElementById("sheet-status");
  const searchInput = document.getElementById("course-search");
  const categorySelect = document.getElementById("category-filter");

  const { courses, source } = await fetchCourses();
  if (statusEl) {
    if (source === "sheet") {
      statusEl.textContent = "Live-synced with Google Sheets. Any updates made to the sheet appear here automatically.";
    } else if (source === "demo") {
      statusEl.textContent = "Showing sample courses. Paste your published Google Sheet CSV link into script.js to sync live.";
    } else {
      statusEl.textContent = "Could not load Google Sheet right now — showing cached sample courses.";
    }
  }

  // Populate category filter
  const categories = [...new Set(courses.map(c => c.Category).filter(Boolean))];
  if (categorySelect) {
    categories.forEach(cat => {
      const opt = document.createElement("option");
      opt.value = cat;
      opt.textContent = cat;
      categorySelect.appendChild(opt);
    });
  }

  function applyFilters() {
    const q = (searchInput?.value || "").toLowerCase();
    const cat = categorySelect?.value || "";
    const filtered = courses.filter(c => {
      const matchesText = `${c.Title} ${c.Description} ${c.ClassLevel}`.toLowerCase().includes(q);
      const matchesCat = !cat || c.Category === cat;
      return matchesText && matchesCat;
    });
    renderCourses(filtered);
  }

  searchInput?.addEventListener("input", applyFilters);
  categorySelect?.addEventListener("change", applyFilters);
  renderCourses(courses);
}

// Initialize Registration Page
async function initRegisterPage() {
  const form = document.getElementById("register-form");
  const select = document.getElementById("reg-course");
  if (!form || !select) return;

  const { courses } = await fetchCourses();
  courses.forEach(c => {
    const opt = document.createElement("option");
    opt.value = c.Title;
    opt.textContent = `${c.Title} (${c.Price})`;
    select.appendChild(opt);
  });

  // Pre-select course from URL ?course=...
  const params = new URLSearchParams(window.location.search);
  const preselected = params.get("course");
  if (preselected) select.value = preselected;

  form.addEventListener("submit", e => {
    e.preventDefault();
    const name = document.getElementById("reg-name").value.trim();
    const studentClass = document.getElementById("reg-class").value.trim();
    const phone = document.getElementById("reg-phone").value.trim();
    const email = document.getElementById("reg-email").value.trim();
    const course = select.value;
    const mode = document.getElementById("reg-mode").value;
    const notes = document.getElementById("reg-notes").value.trim();

    const msg =
      `Hello Feroz Sir, I would like to register for a course:\n` +
      `• Student Name: ${name}\n` +
      `• Class: ${studentClass}\n` +
      `• Course: ${course}\n` +
      `• Mode: ${mode}\n` +
      `• Phone: ${phone}\n` +
      `• Email: ${email || "N/A"}\n` +
      `• Notes: ${notes || "None"}`;

    const waUrl = `https://wa.me/919858829155?text=${encodeURIComponent(msg)}`;
    window.open(waUrl, "_blank");
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initCoursesPage();
  initRegisterPage();
});

// Register Service Worker for installable Progressive Web App (PWA)
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch((err) => {
      console.warn("Service worker registration failed:", err);
    });
  });
}
