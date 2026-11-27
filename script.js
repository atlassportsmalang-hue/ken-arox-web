const CONFIG = {
  participantSheetId:
    "163cjAL5xD_xk1Rb1SsVrNHE8YH1xv0CdswAJLya8BAE",

  leaderboardSheetId:
    "1ygkNMrD_3KMRJ-eWR8Po-eDCYwIU6Iw-Wzd9WMEdAy4",

  participantGid: "0",
  leaderboardGid: "0",
  // URL proxy RaceResult diisi setelah Web App Apps Script dideploy.
  raceResultApiUrl: "https://script.google.com/macros/s/AKfycbyDTkQ0ZExfRaiAowJ8tRU7ouiXj2rhy8wP1oIrQHzoFj0olAaRUbmBP-lANwNZLtZCyw/exec",
  // Deploy RacePassPdfProxy.gs as a separate Google Apps Script Web App.
  racePassPdfProxyUrl: "https://script.google.com/macros/s/AKfycbyfJB3VbjgsW7dmKrKiUUFt3Ayi_QygLQYIH9-CFp2ythwBWwH-LW9InyumSNjwwnP0/exec",
  refreshIntervalMs: 10000,
  jerseyApiUrl: "https://script.google.com/macros/s/AKfycbwQzrcK-vEu0MiCmRHikhyo2Pg5NTuPuwD0TQdRv0XF4BY6xAJNg6CjkjaTD01RP_U/exec"
};

let participants = [];
let leaderboardData = [];

let participantPage = 1;
const participantsPerPage = 10;


/* =========================================================
   GOOGLE SHEET
========================================================= */

function gvizUrl(id, gid) {
  return `https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:json&gid=${gid}`;
}


async function loadSheet(id, gid) {

  // Prevent the private lookup from appearing frozen if Google Sheets
  // is slow or unreachable from the current browser/network.
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 15000);
  let response;
  try {
    response = await fetch(
      gvizUrl(id, gid),
      {
        cache: "no-store",
        signal: controller.signal
      }
    );
  } catch (networkError) {
    if (networkError && networkError.name === "AbortError") {
      throw new Error("Koneksi Google Sheets timeout (15 detik). Periksa koneksi dan akses publik spreadsheet.");
    }
    throw new Error("Tidak dapat menghubungi Google Sheets. Periksa koneksi internet atau izin akses spreadsheet.");
  } finally {
    window.clearTimeout(timeoutId);
  }

  if (!response.ok) {
    throw new Error(
      "Google Sheet tidak dapat diakses"
    );
  }


  const text =
    await response.text();


  const start =
    text.indexOf("{");

  const end =
    text.lastIndexOf("}");


  if (
    start === -1 ||
    end === -1
  ) {

    throw new Error(
      "Format data Google Sheet tidak terbaca"
    );

  }


  const json =
    JSON.parse(
      text.slice(
        start,
        end + 1
      )
    );


  return (
    json.table.rows || []
  ).map(row => {

    return (
      row.c || []
    ).map(cell => {

      if (!cell) {
        return "";
      }

      return (
        cell.f ??
        cell.v ??
        ""
      );

    });

  });
}


/* =========================================================
   PARTICIPANTS — PRIVATE SEARCH ONLY
========================================================= */

async function loadParticipants() {

  const result =
    document.getElementById(
      "participantResult"
    );

  if (!result) {
    return;
  }

  try {

    const rows =
      await loadSheet(
        CONFIG.participantSheetId,
        CONFIG.participantGid
      );

    participants =
      rows
        .map((row, rowIndex) => {

          // Physical sheet row (row 1 is the header).
          // Used to re-read WhatsApp exactly if gviz infers a mixed column type.
          const sheetRow = rowIndex + 2;

          return {

            sheetRow,

            no:
              row[0] || "",

            team:
              String(
                row[1] || ""
              ).trim(),

            category:
              String(
                row[2] || ""
              )
              .trim()
              .toUpperCase(),

            participant1:
              String(
                row[3] || ""
              ).trim(),

            participant2:
              String(
                row[4] || ""
              ).trim(),

            whatsapp:
              String(
                row[5] || ""
              ).trim(),

            status:
              String(
                row[9] || ""
              )
              .trim()
              .toUpperCase(),

            estimatedStart:
              String(
                row[10] || ""
              ).trim(),

            racePass:
              String(
                row[11] || ""
              ).trim(),

            // Column M: racepack pickup status.
            racepackStatus:
              String(row[12] || "").trim().toUpperCase(),

            // H: participant 1 jersey; I: participant 2 jersey.
            jersey1: String(row[7] || "").trim().toUpperCase(),
            jersey2: String(row[8] || "").trim().toUpperCase()

          };

        })
        .filter(item => {

          return (
            item.team &&
            item.team.toUpperCase()
            !==
            "TEAM / ATHLETE NAME"
          );

        });

  }

  catch (error) {

    console.error(
      "Participant Error:",
      error
    );

    result.innerHTML = `
      <div class="participant-search-state error-state">
        <span>DATA UNAVAILABLE</span>
        <strong>${escapeHtml(error.message || "Participant lookup belum dapat dimuat.")}</strong>
        <p>Periksa koneksi internet dan pastikan Google Sheet dapat diakses sebagai Viewer, lalu coba kembali.</p>
      </div>
    `;
    return false;
  }

  return true;
}


/* =========================================================
   RACE PASS LINK
========================================================= */

function getRacePassDownloadUrl(url) {

  const value = String(url || "").trim();

  if (!value) {
    return "";
  }

  const driveMatch = value.match(
    /(?:\/d\/|id=)([a-zA-Z0-9_-]{20,})/
  );

  if (driveMatch) {
    return `https://drive.google.com/uc?export=download&id=${driveMatch[1]}`;
  }

  return value;
}


function getRacePassFileId(url) {
  const value = String(url || "").trim();
  const match = value.match(/(?:\/d\/|id=)([a-zA-Z0-9_-]{20,})/);
  return match ? match[1] : "";
}

// Retrieve a Drive PDF through Apps Script JSONP so the browser can merge it
// with the event's static agreement PDFs without cross-origin Drive restrictions.
function fetchRacePassPdfBase64(fileId) {
  return new Promise((resolve, reject) => {
    const proxyUrl = String(CONFIG.racePassPdfProxyUrl || "").trim();
    if (!proxyUrl || proxyUrl.includes("PASTE_RACEPASS_PDF_PROXY")) {
      reject(new Error("PDF proxy belum dipasang. Hubungi panitia."));
      return;
    }
    const callbackName = `racePassPdfCallback_${Date.now()}_${Math.floor(Math.random() * 100000)}`;
    const script = document.createElement("script");
    let finished = false;
    const cleanup = () => {
      if (script.parentNode) script.parentNode.removeChild(script);
      try { delete window[callbackName]; } catch (_) { window[callbackName] = undefined; }
    };
    const timeout = window.setTimeout(() => {
      if (finished) return;
      finished = true;
      cleanup();
      reject(new Error("Waktu pengambilan Race Pass habis. Coba lagi."));
    }, 45000);
    window[callbackName] = payload => {
      if (finished) return;
      finished = true;
      window.clearTimeout(timeout);
      cleanup();
      if (!payload || !payload.ok || !payload.base64) {
        reject(new Error(payload?.error || "Race Pass gagal diambil dari Google Drive."));
        return;
      }
      resolve(payload.base64);
    };
    script.onerror = () => {
      if (finished) return;
      finished = true;
      window.clearTimeout(timeout);
      cleanup();
      reject(new Error("Tidak dapat menghubungi layanan PDF. Coba beberapa saat lagi."));
    };
    script.src = `${proxyUrl}${proxyUrl.includes("?") ? "&" : "?"}fileId=${encodeURIComponent(fileId)}&callback=${encodeURIComponent(callbackName)}`;
    document.head.appendChild(script);
  });
}

function base64ToBytes(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function safeFilePart(value) {
  return String(value || "participant").normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 60) || "participant";
}

async function createCombinedRacePdf(item) {
  if (!window.PDFLib?.PDFDocument) throw new Error("Library PDF belum termuat. Muat ulang halaman.");
  const fileId = getRacePassFileId(item.racePass);
  if (!fileId) throw new Error("Link Race Pass harus berupa file Google Drive. Hubungi panitia.");

  const racePassBase64 = await fetchRacePassPdfBase64(fileId);
  const [racePassBytes, participantBytes, transponderBytes] = await Promise.all([
    Promise.resolve(base64ToBytes(racePassBase64)),
    fetch("assets/documents/participant_agreement.pdf").then(r => {
      if (!r.ok) throw new Error("Participant Agreement tidak ditemukan.");
      return r.arrayBuffer();
    }),
    fetch("assets/documents/transponder_agreement.pdf").then(r => {
      if (!r.ok) throw new Error("Transponder Agreement tidak ditemukan.");
      return r.arrayBuffer();
    })
  ]);

  const merged = await PDFLib.PDFDocument.create();
  const racePassPdf = await PDFLib.PDFDocument.load(racePassBytes);
  const participantPdf = await PDFLib.PDFDocument.load(participantBytes);
  const transponderPdf = await PDFLib.PDFDocument.load(transponderBytes);

  const appendAllPages = async source => {
    const pages = await merged.copyPages(source, source.getPageIndices());
    pages.forEach(page => merged.addPage(page));
  };
  await appendAllPages(racePassPdf);
  const isDoubles = /DOUBLE/i.test(item.category || "") || Boolean(item.participant2);
  await appendAllPages(participantPdf);
  if (isDoubles) await appendAllPages(participantPdf);
  await appendAllPages(transponderPdf);

  const pdfBytes = await merged.save();
  const blob = new Blob([pdfBytes], { type: "application/pdf" });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = `RACE_DOCUMENT_${safeFilePart(item.category)}_${safeFilePart(item.team)}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
}


function normalizeParticipantSearch(value) {

  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");

}


function escapeHtml(value) {

  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");

}


// Lightweight client-side check only: sheet data and public Google Drive links
// can still be inspected by visitors. This is NOT secure authentication.
let currentRacePasses = [];
let selectedRacePass = null;

function openRacePassPrompt(item) {
  if (!item) return;
  selectedRacePass = item;
  const modal = document.getElementById("racePassModal");
  const input = document.getElementById("racePassPassword");
  const error = document.getElementById("racePassError");
  document.getElementById("racePassCategory").textContent = item.category || "RACE PASS";
  input.value = "";
  error.textContent = "";
  modal.hidden = false;
  document.body.classList.add("race-pass-modal-open");
  input.focus();
}

function closeRacePassPrompt() {
  document.getElementById("racePassModal").hidden = true;
  document.body.classList.remove("race-pass-modal-open");
  selectedRacePass = null;
}

// Accept international country codes (e.g. 62, 34), including either number
// if the registration sheet contains multiple WhatsApp numbers separated by "/".
function normalizeRacePassPhone(value) {
  // A Sheets numeric cell can be emitted in scientific notation. Convert it
  // back to the full decimal string before matching.
  if (typeof value === "number" && Number.isFinite(value)) value = value.toFixed(0);
  return String(value ?? "").replace(/[\s()+\-]/g, "").trim();
}

function whatsappMatches(rawValue, entered) {
  return String(rawValue ?? "")
    .split(/[\/;,]+/)
    .map(normalizeRacePassPhone)
    .some(phone => phone === entered);
}

// When WhatsApp column F contains numbers AND text (e.g. "34.../62..."),
// the Google Visualization API may return a blank value for some rows.
// Re-reading exactly ONE spreadsheet cell avoids mixed-column type inference.
async function getWhatsAppFromExactSheetCell(sheetRow) {
  if (!Number.isInteger(sheetRow) || sheetRow < 2) return "";
  const url = `${gvizUrl(CONFIG.participantSheetId, CONFIG.participantGid)}&range=F${sheetRow}:F${sheetRow}`;
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) throw new Error("Gagal membaca nomor WhatsApp dari Sheet");
  const text = await response.text();
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end < start) throw new Error("Format Sheet tidak valid");
  const data = JSON.parse(text.slice(start, end + 1));
  const cell = data.table?.rows?.[0]?.c?.[0];
  return cell?.f ?? cell?.v ?? "";
}

document.getElementById("participantResult")?.addEventListener("click", event => {
  const button = event.target.closest("[data-race-pass-index]");
  if (!button) return;
  const index = Number(button.dataset.racePassIndex);
  if (Number.isInteger(index)) openRacePassPrompt(currentRacePasses[index]);
});

document.getElementById("racePassForm")?.addEventListener("submit", async event => {
  event.preventDefault();
  if (!selectedRacePass) return;
  const item = selectedRacePass;
  const input = normalizeRacePassPhone(document.getElementById("racePassPassword").value);
  const error = document.getElementById("racePassError");
  const submitButton = event.currentTarget.querySelector('button[type="submit"]');
  if (!/^[1-9][0-9]{6,17}$/.test(input)) {
    error.textContent = "Masukkan nomor WhatsApp dengan kode negara (contoh: 6281234567890 atau 34612345678).";
    return;
  }
  error.textContent = "";
  let valid = whatsappMatches(item.whatsapp, input);
  if (!valid) {
    if (submitButton) submitButton.disabled = true;
    try {
      // Fresh single-cell lookup also handles empty numbers caused by
      // Google Sheets' mixed string/number column inference.
      const exactValue = await getWhatsAppFromExactSheetCell(item.sheetRow);
      valid = whatsappMatches(exactValue, input);
    } catch (err) {
      console.warn("WhatsApp lookup failed:", err);
      error.textContent = "Verifikasi belum bisa dilakukan. Coba lagi beberapa saat.";
      return;
    } finally {
      if (submitButton) submitButton.disabled = false;
    }
  }
  if (selectedRacePass !== item) return;
  if (!valid) {
    error.textContent = "Password tidak cocok. Gunakan nomor WhatsApp yang dipakai saat pendaftaran.";
    return;
  }
  if (!item.racePass) {
    error.textContent = "Race Pass belum tersedia. Hubungi panitia.";
    return;
  }
  if (submitButton) {
    submitButton.disabled = true;
    submitButton.textContent = "MENYIAPKAN PDF...";
  }
  try {
    await createCombinedRacePdf(item);
    closeRacePassPrompt();
  } catch (pdfError) {
    console.error("Combined Race PDF error:", pdfError);
    error.textContent = pdfError.message || "PDF gabungan gagal dibuat. Silakan coba lagi.";
  } finally {
    if (submitButton) {
      submitButton.disabled = false;
      submitButton.textContent = "DOWNLOAD RACE PASS + AGREEMENT";
    }
  }
});

document.querySelectorAll("[data-close-race-pass]").forEach(element => {
  element.addEventListener("click", closeRacePassPrompt);
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && !document.getElementById("racePassModal").hidden) {
    closeRacePassPrompt();
  }
});

const JERSEY_SIZES = ["S", "M", "L", "XL"];
const JERSEY_LIMIT_PER_SIZE = 50;

function getJerseyInventory() {
  const athleteSizes = new Map();
  participants.forEach(item => {
    [[item.participant1, item.jersey1],
     [item.category.startsWith("SINGLE") ? "" : item.participant2, item.jersey2]]
      .forEach(([name, size]) => {
        const key = normalizeParticipantSearch(name);
        if (key && JERSEY_SIZES.includes(size) && !athleteSizes.has(key)) athleteSizes.set(key, size);
      });
  });

  const counts = Object.fromEntries(JERSEY_SIZES.map(size => [size, 0]));
  athleteSizes.forEach(size => {
    if (Object.prototype.hasOwnProperty.call(counts, size)) counts[size] += 1;
  });
  return { counts, athleteSizes };
}

function renderJerseyPicker(athleteNames) {
  const { counts, athleteSizes } = getJerseyInventory();
  if (CONFIG.jerseyApiUrl.includes("PASTE_APPS_SCRIPT")) {
    return `<div class="jersey-picker-notice">PILIHAN UKURAN JERSEY AKAN DIBUKA SETELAH ADMIN MENGAKTIFKAN KONEKSI PENYIMPANAN.</div>`;
  }

  return `<section class="jersey-picker" aria-label="Pilih ukuran jersey">
    <div class="jersey-picker-heading">
      <div><span>KEN AROX OFFICIAL MERCH</span><h4>PILIH UKURAN JERSEY</h4></div>
      
    </div>
    <p class="jersey-picker-description">Pilih ukuran untuk masing-masing atlet. Pilihan akan tersimpan otomatis ke data peserta.</p>
    <div class="jersey-athlete-list">${athleteNames.map(name => {
      const key = normalizeParticipantSearch(name);
      const selected = athleteSizes.get(key) || "";
      const buttons = JERSEY_SIZES.map(size => {
        const full = counts[size] >= JERSEY_LIMIT_PER_SIZE && selected !== size;
        const className = ["jersey-size-option", selected === size ? "is-selected" : "", full ? "is-full" : ""].filter(Boolean).join(" ");
        const label = size;
        return `<button type="button" class="${className}" data-jersey-athlete="${escapeHtml(name)}" data-jersey-size="${size}" ${full ? "disabled" : ""} aria-pressed="${selected === size}">${label}</button>`;
      }).join("");
      return `<div class="jersey-athlete-row">
        <div class="jersey-athlete-info"><strong>${escapeHtml(name)}</strong><small>${selected ? `UKURAN TERSIMPAN: ${selected}` : "BELUM MEMILIH UKURAN"}</small></div>
        <div class="jersey-size-options">${buttons}</div>
      </div>`;
    }).join("")}</div>
    <p class="jersey-picker-feedback" id="jerseyPickerFeedback" role="status" aria-live="polite"></p>
  </section>`;
}

async function saveJerseySize(athlete, size, button) {
  const feedback = document.getElementById("jerseyPickerFeedback");
  const buttons = document.querySelectorAll("[data-jersey-athlete]");
  if (!JERSEY_SIZES.includes(size) || !athlete) return;
  if (CONFIG.jerseyApiUrl.includes("PASTE_APPS_SCRIPT")) {
    if (feedback) feedback.textContent = "Koneksi penyimpanan belum diaktifkan oleh admin.";
    return;
  }

  buttons.forEach(el => { el.disabled = true; });
  if (feedback) feedback.textContent = `Menyimpan ukuran ${size} untuk ${athlete}...`;
  try {
    const body = new URLSearchParams({ athlete, size });
    await fetch(CONFIG.jerseyApiUrl, {
      method: "POST",
      mode: "no-cors",
      body
    });

    // Published gviz data may lag behind Apps Script writes; retry verification.
    let saved = false;
    for (let attempt = 0; attempt < 6; attempt++) {
      await new Promise(resolve => setTimeout(resolve, 1100 + attempt * 500));
      await loadParticipants();
      saved = participants.some(item =>
        (normalizeParticipantSearch(item.participant1) === normalizeParticipantSearch(athlete) && item.jersey1 === size) ||
        (!item.category.startsWith("SINGLE") && normalizeParticipantSearch(item.participant2) === normalizeParticipantSearch(athlete) && item.jersey2 === size)
      );
      if (saved) break;
    }
    if (!saved) throw new Error("Ukuran belum terkonfirmasi. Periksa kolom H/I dan deployment Apps Script, lalu coba lagi.");
    if (feedback) feedback.textContent = `BERHASIL! Ukuran ${size} untuk ${athlete} sudah tersimpan.`;
    await searchParticipant();
  } catch (error) {
    if (feedback) feedback.textContent = error.message || "Gagal menyimpan ukuran. Silakan coba kembali.";
    buttons.forEach(el => { el.disabled = false; });
  }
}

async function searchParticipant() {

  const input =
    document.getElementById(
      "participantSearch"
    );

  const result =
    document.getElementById(
      "participantResult"
    );

  if (!input || !result) {
    return;
  }

  currentRacePasses = [];

  const query = normalizeParticipantSearch(input.value);
  const searchButton = document.getElementById("participantSearchBtn");

  if (query.length >= 3) {
    result.innerHTML = `
      <div class="participant-search-state">
        <span>SEARCHING</span>
        <strong>Sedang mencari data peserta...</strong>
        <p>Menghubungkan ke database pendaftaran.</p>
      </div>
    `;
    if (searchButton) {
      searchButton.disabled = true;
      searchButton.textContent = "SEARCHING...";
    }
  }

  try {
    // Refresh participant data for every deliberate lookup.
    if (query) {
      const loaded = await loadParticipants();
      if (!loaded) return;
    }
  } finally {
    if (searchButton) {
      searchButton.disabled = false;
      searchButton.textContent = "SEARCH";
    }
  }

  if (!query) {

    result.innerHTML = `
      <div class="participant-search-state">
        <span>PRIVATE LOOKUP</span>
        <strong>Masukkan nama tim atau nama atlet.</strong>
        <p>Daftar peserta tidak ditampilkan untuk menjaga privasi kompetitor.</p>
      </div>
    `;

    return;
  }

  if (query.length < 3) {

    result.innerHTML = `
      <div class="participant-search-state">
        <span>KEEP TYPING</span>
        <strong>Masukkan nama yang lebih lengkap.</strong>
        <p>Gunakan nama tim atau nama atlet sesuai data pendaftaran.</p>
      </div>
    `;

    return;
  }

  /*
    Exact-match only.
    This intentionally prevents broad partial searches from exposing
    competitor names. Search by full team name or full athlete name.
  */
  const matches =
    participants.filter(item => {

      return (
        normalizeParticipantSearch(item.team) === query
        ||
        normalizeParticipantSearch(item.participant1) === query
        ||
        normalizeParticipantSearch(item.participant2) === query
      );

    });

  if (matches.length === 0) {

    result.innerHTML = `
      <div class="participant-search-state not-found-state">
        <span>NOT FOUND</span>
        <strong>Data peserta tidak ditemukan.</strong>
        <p>Pastikan nama tim atau nama atlet ditulis sama seperti saat pendaftaran.</p>
      </div>
    `;

    return;
  }

  // A single athlete may compete in several categories.
  // Collect all exact matching entries, but display only one result card.
  const uniqueValues = (values) => [...new Map(
    values.filter(Boolean).map(value => [normalizeParticipantSearch(value), value])
  ).values()];

  const names = uniqueValues(matches.flatMap(item => [item.participant1, item.participant2]));
  const athletes = names.map(escapeHtml).join(" & ");
  const teams = uniqueValues(matches.map(item => item.team));
  const title = teams.length === 1 ? teams[0] :
    (matches.some(item => normalizeParticipantSearch(item.participant1) === query ||
      normalizeParticipantSearch(item.participant2) === query)
      ? (names.find(name => normalizeParticipantSearch(name) === query) || teams[0])
      : teams.join(" / "));

  const categories = uniqueValues(matches.map(item => item.category));
  const categoryLabel = categories.map(escapeHtml).join(" / ") || "-";
  // Always show a separate time for every category, even when times match
  // or one category has no estimated start in the spreadsheet yet.
  const startLabel = categories.length > 1
    ? categories.map(category => {
        const matchingEntry = matches.find(item => item.category === category && item.estimatedStart)
          || matches.find(item => item.category === category);
        return `<span class="category-start-row"><small>${escapeHtml(category)}</small><b>${escapeHtml(matchingEntry?.estimatedStart || "BELUM TERISI")}</b></span>`;
      }).join("")
    : escapeHtml(matches.find(item => item.estimatedStart)?.estimatedStart || "BELUM TERISI");
  // Keep racepack information separate for competitors in multiple categories.
  const racepackLabel = matches.map(item => {
    const pickedUp = ["SUDAH", "SUDAH DIAMBIL", "DIAMBIL", "YES", "YA", "TRUE", "1"].includes(item.racepackStatus);
    const label = pickedUp ? "SUDAH DIAMBIL" : "BELUM DIAMBIL";
    const className = pickedUp ? "racepack-taken" : "racepack-pending";
    return `<span class="racepack-category-row"><small>${escapeHtml(item.category || "PESERTA")}</small><b class="racepack-state ${className}">${label}</b></span>`;
  }).join("");
  const statuses = uniqueValues(matches.map(item => item.status));
  const statusLabel = statuses.length === 1 ? statuses[0] : "REGISTERED";

  const passes = [...new Map(matches.filter(item => item.racePass).map(item => [
    getRacePassDownloadUrl(item.racePass), item
  ])).values()];
  // Keep the matching records for the access prompt. Never put phone numbers in HTML.
  currentRacePasses = passes;
  const racePassButton = passes.length
    ? passes.map((item, index) => `<button
        class="race-pass-btn private-pass-btn"
        type="button"
        data-race-pass-index="${index}"
      >DOWNLOAD RACE PASS + AGREEMENT${passes.length > 1 ? ` — ${escapeHtml(item.category || String(index + 1))}` : ""}</button>`).join(" ")
    : `<span class="race-pass-empty">RACE PASS NOT READY</span>`;
  const isTeamSearch = matches.some(item => normalizeParticipantSearch(item.team) === query);
  const jerseyAthletes = isTeamSearch
    ? names
    : names.filter(name => normalizeParticipantSearch(name) === query);
  const jerseyPicker = jerseyAthletes.length ? renderJerseyPicker(jerseyAthletes) : "";

  result.innerHTML = `
    <article class="participant-private-card">
      <div class="participant-card-topline">
        <span>YOUR RACE INFORMATION</span>
        <span class="status">${escapeHtml(statusLabel)}</span>
      </div>
      <div class="participant-card-main">
        <div>
          <p class="participant-card-label">TEAM / ATHLETE</p>
          <h3>${escapeHtml(title)}</h3>
          ${athletes && (teams.length === 1 || normalizeParticipantSearch(title) !== query)
            ? `<p class="participant-athletes">${athletes}</p>` : ""}
        </div>
        <div class="participant-private-meta">
          <div>
            <span>CATEGORY</span>
            <strong>${categoryLabel}</strong>
          </div>
          <div>
            <span>EST. START</span>
            <strong class="start-time">${startLabel}</strong>
          </div>
          <div class="racepack-meta">
            <span>RACEPACK PICKUP</span>
            <div class="racepack-values">${racepackLabel}</div>
          </div>
        </div>
      </div>
      <div class="participant-card-actions">
        ${racePassButton}
      </div>
      ${jerseyPicker}
    </article>
  `;
}


const participantSearch =
  document.getElementById(
    "participantSearch"
  );

const participantSearchBtn =
  document.getElementById(
    "participantSearchBtn"
  );

if (participantSearchBtn) {

  participantSearchBtn.addEventListener(
    "click",
    searchParticipant
  );

}

if (participantSearch) {

  participantSearch.addEventListener(
    "keydown",
    event => {

      if (event.key === "Enter") {
        event.preventDefault();
        searchParticipant();
      }

    }
  );

  participantSearch.addEventListener(
    "input",
    event => {

      if (!event.target.value.trim()) {
        searchParticipant();
      }

    }
  );

}


// Jersey size selection is delegated because the result card is rendered dynamically.
document.getElementById("participantResult")?.addEventListener("click", event => {
  const button = event.target.closest("[data-jersey-athlete][data-jersey-size]");
  if (!button || button.disabled) return;
  const athlete = button.dataset.jerseyAthlete;
  const size = button.dataset.jerseySize;
  if (!window.confirm(`Simpan ukuran jersey ${size} untuk ${athlete}?`)) return;
  saveJerseySize(athlete, size, button);
});


/* =========================================================
   LEADERBOARD
========================================================= */

let leaderboardActiveCategory = "ALL";
let leaderboardRefreshTimer = null;
let leaderboardLastUpdated = null;
let leaderboardIsLoading = false;

function normalizeRaceCategory(value) {
  // Normalize category labels from both SINGLE and DOUBLE RaceResult feeds.
  const key = String(value || "")
    .trim()
    .toUpperCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ");

  const compact = key.replace(/[^A-Z0-9]/g, "");

  if (compact.startsWith("SINGLE") && (
    compact.includes("WOMEN") ||
    compact.includes("SINGLEWMEN") ||
    compact.includes("SINGLEWOMEN")
  )) return "SINGLE WOMEN";

  if (compact.startsWith("SINGLE") && compact.includes("MEN")) return "SINGLE MEN";

  if (compact.startsWith("DOUBLE") && compact.includes("MIX")) return "DOUBLE MIX";

  if (compact.startsWith("DOUBLE") && (
    compact.includes("WOMEN") ||
    compact.includes("DOUBLEWMEN") ||
    compact.includes("DOUBLEWOMEN")
  )) return "DOUBLE WOMEN";

  if (compact.startsWith("DOUBLE") && compact.includes("MEN")) return "DOUBLE MEN";

  return key;
}

function raceRankNumber(value) {
  const match = String(value || "").match(/\d+/);
  return match ? Number(match[0]) : 0;
}

function escapeLeaderboardHTML(value) {
  return String(value ?? "-").replace(/[&<>"']/g, ch => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[ch]);
}

function loadRaceResultJSONP() {
  return new Promise((resolve, reject) => {
    if (!CONFIG.raceResultApiUrl || CONFIG.raceResultApiUrl.includes("PASTE_RACERESULT")) {
      reject(new Error("URL RaceResult Proxy belum dipasang."));
      return;
    }
    const callbackName = "rrCallback_" + Date.now() + "_" + Math.floor(Math.random() * 10000);
    const script = document.createElement("script");
    const timeout = setTimeout(() => finish(new Error("Waktu tunggu API habis.")), 15000);
    function cleanup() {
      clearTimeout(timeout);
      delete window[callbackName];
      script.remove();
    }
    function finish(error, result) {
      cleanup();
      error ? reject(error) : resolve(result);
    }
    window[callbackName] = result => finish(null, result);
    script.onerror = () => finish(new Error("Proxy RaceResult tidak dapat dihubungi."));
    script.src = CONFIG.raceResultApiUrl + (CONFIG.raceResultApiUrl.includes("?") ? "&" : "?") + "callback=" + callbackName + "&_=" + Date.now();
    document.head.appendChild(script);
  });
}

function raceResultFlagCode(nationality) {
  // RaceResult pada feed ini mengirim field "Nat." dengan format:
  // [img:/graphics/flags/ID.svg]. Ambil kode negara dari format tersebut.
  const candidates = [
    typeof nationality === "string" ? nationality : "",
    nationality?.img, nationality?.Img, nationality?.image, nationality?.url,
    nationality?.Code, nationality?.code, nationality?.Nat
  ].filter(value => value !== undefined && value !== null).map(String);

  for (const value of candidates) {
    const normalized = value.trim();
    const pathMatch = normalized.match(/(?:flags?\/)([A-Za-z]{2})(?:\.svg|\.png)?/i);
    if (pathMatch) return pathMatch[1].toUpperCase();

    const directMatch = normalized.match(/^\[?([A-Za-z]{2})\]?$/);
    if (directMatch) return directMatch[1].toUpperCase();
  }
  return "";
}

function normalizeRaceStatus(value) {
  const raw = String(value || "Not Started").trim().toUpperCase().replace(/[_-]+/g, " ").replace(/\s+/g, " ");
  // Some RaceResult feeds encode FINISH as "Fin_sh"; display the
  // conventional full status label rather than the literal split text.
  if (["FIN SH", "FINISH", "FINISHED", "FIN"].includes(raw)) return "FINISH";
  if (["IN PROGRESS", "INPROGRESS", "RUNNING"].includes(raw)) return "IN PROGRESS";
  if (["NOT STARTED", "NOTSTARTED", "PENDING"].includes(raw)) return "NOT STARTED";
  if (["DNS", "DNF", "DSQ"].includes(raw)) return raw;
  return raw;
}

function normalizeRaceResultTime(value) {
  const raw = String(value ?? "-").trim();
  if (!raw || raw === "-") return "-";

  // RaceResult test feed may contain underscores or incomplete zero padding.
  // Normalize separators first, then pad each numeric segment to two digits.
  const normalized = raw
    .replace(/_/g, ":")
    .replace(/[^0-9:]/g, "")
    .replace(/:+/g, ":")
    .replace(/^:|:$/g, "");

  if (!normalized) return raw;
  const parts = normalized.split(":");
  if (parts.length >= 2) {
    return parts.map(part => part.padStart(2, "0")).join(":");
  }
  // A plain numeric value is left untouched because its unit is ambiguous.
  return raw;
}

function mapRaceResultRow(row) {
  // SINGLE feed supplies Category/Name/Bib/Heat/Line.
  // DOUBLE feed uses Name + LASTNAME for the two athletes and Gender/Gender2
  // to distinguish DW, DM, and DX; Pl. is the category placement.
  const gender1 = String(row.Gender || "").trim().toUpperCase();
  const gender2 = String(row.Gender2 || "").trim().toUpperCase();
  let rawCategory = row.Category;

  if (!rawCategory && (gender1 || gender2)) {
    if (gender1.startsWith("F") && gender2.startsWith("F")) rawCategory = "DOUBLE WOMEN";
    else if (gender1.startsWith("M") && gender2.startsWith("M")) rawCategory = "DOUBLE MEN";
    else if (gender1 && gender2) rawCategory = "DOUBLE MIX";
  }

  const category = normalizeRaceCategory(rawCategory);
  const status = normalizeRaceStatus(row["Race Status"]);
  const flagCode = raceResultFlagCode(row["Nat."] ?? row.Nat ?? row.Nationality ?? row.Country);
  const athlete1 = String(row.Name || "").trim();
  const athlete2 = String(row.LASTNAME || row.LastName || row["Participant 2"] || "").trim();
  const stationFields = [
    ["Run 1", row.Run1], ["SkiErg", row["1000m SkiErg"]],
    ["Run 2", row.Run2], ["Sled Push", row["50m Sled Push"]],
    ["Run 3", row.Run3], ["Burpee Broad Jump", row["Burpee Broad Jump 80m"]],
    ["Run 4", row.Run4], ["Echo Bike", row["Echo Bike 2000m"]],
    ["Run 5", row.Run5], ["RowErg", row["1000m Row"]],
    ["3KM Run", row["3KM"]], ["Sandbag Lunges", row["100m Sandbag Lunges"]]
  ].filter(([, value]) => value !== undefined && value !== null && String(value).trim() !== "");

  return {
    bib: row.Bib ?? "-",
    team: String(row.Club || athlete1 || "Unnamed athlete/team").trim(),
    athlete: athlete1,
    athlete2,
    flagCode,
    category,
    heat: row.Heat ?? "-",
    lane: row.Line ?? "-",
    time: normalizeRaceResultTime(row.Time || row.Finish || "-"),
    finish: String(row.Finish || "-").trim(),
    status,
    categoryRank: raceRankNumber(row.Rank ?? row["Pl."]),
    overallRank: raceRankNumber(row["Overall Rank"]),
    stations: stationFields
  };
}

async function loadLeaderboard(showLoading = false) {
  const container = document.getElementById("leaderboardList");
  if (!container || leaderboardIsLoading) return;
  leaderboardIsLoading = true;
  if (showLoading && !leaderboardData.length) {
    container.innerHTML = '<div class="data-error">Menghubungkan ke timing chip...</div>';
  }
  try {
    const response = await loadRaceResultJSONP();
    if (!response || response.ok !== true || !Array.isArray(response.data)) {
      throw new Error(response?.error || "Format respons RaceResult tidak sesuai.");
    }
    // Proxy menggabungkan feed SINGLE dan DOUBLE. Simpan kelima kategori.
    leaderboardData = response.data.map(mapRaceResultRow).filter(item =>
      ["SINGLE MEN", "SINGLE WOMEN", "DOUBLE MEN", "DOUBLE WOMEN", "DOUBLE MIX"].includes(item.category)
    );
    leaderboardLastUpdated = new Date();
    renderLeaderboard(leaderboardActiveCategory);
    updateLeaderboardTimestamp();
  } catch (error) {
    console.error("RaceResult Leaderboard Error:", error);
    if (!leaderboardData.length) {
      container.innerHTML = `<div class="data-error">Leaderboard belum dapat dimuat.<br><small>${escapeLeaderboardHTML(error.message)}</small></div>`;
    }
  } finally {
    leaderboardIsLoading = false;
  }
}

function updateLeaderboardTimestamp() {
  const el = document.getElementById("leaderboardUpdated");
  if (el && leaderboardLastUpdated) {
    el.textContent = "UPDATE " + leaderboardLastUpdated.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  }
}

function renderLeaderboard(category = "ALL") {
  const container = document.getElementById("leaderboardList");
  if (!container) return;
  leaderboardActiveCategory = category;
  let data = category === "ALL" ? [...leaderboardData] : leaderboardData.filter(item => item.category === category);
  data.sort((a, b) => {
    const rankA = category === "ALL" ? (a.overallRank || a.categoryRank) : a.categoryRank;
    const rankB = category === "ALL" ? (b.overallRank || b.categoryRank) : b.categoryRank;
    if (rankA && rankB && a.category === b.category) return rankA - rankB;
    if (a.category !== b.category) return a.category.localeCompare(b.category);
    if (rankA && rankB) return rankA - rankB;
    return a.time.localeCompare(b.time);
  });
  if (!data.length) {
    container.innerHTML = '<div class="data-error">Belum ada hasil pada kategori ini.</div>';
    return;
  }
  container.innerHTML = data.map((item, index) => {
    const rank = (category === "ALL" ? (item.overallRank || item.categoryRank) : item.categoryRank) || "—";
    const statusClass = item.status.toLowerCase().replace(/[^a-z]+/g, "-");
    const stationTitle = item.stations.map(([name, time]) => `${name}: ${time}`).join(" | ");
    return `
      <div class="rank-row top" title="${escapeLeaderboardHTML(stationTitle)}">
        <div class="rank-no">#${rank}</div>
        <div class="rank-team">
          <b class="rank-team-name">${item.flagCode ? `<img class="rank-country-flag" src="https://flagcdn.com/w40/${item.flagCode.toLowerCase()}.png" srcset="https://flagcdn.com/w80/${item.flagCode.toLowerCase()}.png 2x" alt="Bendera ${escapeLeaderboardHTML(item.flagCode)}" loading="lazy" onerror="this.style.display='none'">` : ""}${escapeLeaderboardHTML(item.team)}</b>
          <span>BIB ${escapeLeaderboardHTML(item.bib)} · ${escapeLeaderboardHTML(item.category)} · HEAT ${escapeLeaderboardHTML(item.heat)} / LANE ${escapeLeaderboardHTML(item.lane)}</span>
          ${(item.athlete2 ? `<small>${escapeLeaderboardHTML(item.athlete)} &amp; ${escapeLeaderboardHTML(item.athlete2)}</small>` : (item.athlete && item.athlete !== item.team ? `<small>${escapeLeaderboardHTML(item.athlete)}</small>` : ""))}
        </div>
        <div class="rank-cat"><span class="race-status ${statusClass}">${escapeLeaderboardHTML(item.status)}</span></div>
        <div class="rank-time">${escapeLeaderboardHTML(item.time)}</div>
      </div>`;
  }).join("");
}

function startLeaderboardAutoRefresh() {
  if (leaderboardRefreshTimer) clearInterval(leaderboardRefreshTimer);
  loadLeaderboard(true);
  leaderboardRefreshTimer = setInterval(() => loadLeaderboard(false), CONFIG.refreshIntervalMs || 10000);
}

/* =========================================================
   LEADERBOARD FILTER
========================================================= */
document.querySelectorAll(".filter").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".filter").forEach(btn => btn.classList.remove("active"));
    button.classList.add("active");
    renderLeaderboard(button.dataset.category);
  });
});


/* =========================================================
   MOBILE NAVIGATION
========================================================= */

const menuToggle =
  document.getElementById(
    "menuToggle"
  );


const nav =
  document.getElementById(
    "nav"
  );


if (
  menuToggle &&
  nav
) {

  menuToggle.addEventListener(
    "click",
    () => {

      nav.classList.toggle(
        "open"
      );

    }
  );

}


document
  .querySelectorAll(
    "#nav a"
  )
  .forEach(link => {

    link.addEventListener(
      "click",
      () => {

        if (nav) {

          nav.classList.remove(
            "open"
          );

        }

      }
    );

  });


/* =========================================================
   COUNTDOWN
========================================================= */

function updateCountdown() {

  const raceDate =
    new Date(
      "2026-11-28T07:00:00+07:00"
    );


  const now =
    new Date();


  const diff =
    raceDate - now;


  const countdown =
    document.getElementById(
      "countdown"
    );


  if (!countdown) {
    return;
  }


  if (
    diff <= 0
  ) {

    countdown.innerHTML = `

      <strong>
        RACE DAY IS HERE!
      </strong>

    `;

    return;

  }


  const days =
    Math.floor(
      diff /
      86400000
    );


  const hours =
    Math.floor(
      diff /
      3600000 %
      24
    );


  const minutes =
    Math.floor(
      diff /
      60000 %
      60
    );


  const seconds =
    Math.floor(
      diff /
      1000 %
      60
    );


  const d =
    document.getElementById(
      "days"
    );


  const h =
    document.getElementById(
      "hours"
    );


  const m =
    document.getElementById(
      "minutes"
    );


  const s =
    document.getElementById(
      "seconds"
    );


  if (d) {
    d.textContent =
      String(days)
      .padStart(
        2,
        "0"
      );
  }


  if (h) {
    h.textContent =
      String(hours)
      .padStart(
        2,
        "0"
      );
  }


  if (m) {
    m.textContent =
      String(minutes)
      .padStart(
        2,
        "0"
      );
  }


  if (s) {
    s.textContent =
      String(seconds)
      .padStart(
        2,
        "0"
      );
  }

}


/* =========================================================
   START WEBSITE
========================================================= */

updateCountdown();

setInterval(
  updateCountdown,
  1000
);


loadParticipants();

startLeaderboardAutoRefresh();

/* =========================================================
   KEN AROX - WEBSITE REGISTRATION TO WHATSAPP
   A wa.me link sends only text, not uploaded attachments.
========================================================= */
(function initKenRegistration() {
  const form = document.getElementById('kenAroxRegistration');
  if (!form) return;
  const category = document.getElementById('kenCategory');
  const participant2 = document.getElementById('kenP2');
  const participant2Wrap = document.getElementById('kenP2Wrap');
  const feedback = document.getElementById('kenFormFeedback');
  const inputValue = (id) => document.getElementById(id).value.trim();

  function updateCategory() {
    const single = category.value.startsWith('Single');
    participant2Wrap.hidden = single;
    participant2.required = !single;
    if (single) participant2.value = '';
  }
  category.addEventListener('change', updateCategory);
  updateCategory();

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const phone = inputValue('kenPhone').replace(/[^0-9]/g, '');
    if (phone.length < 9 || phone.length > 15) {
      feedback.textContent = 'Periksa kembali nomor WhatsApp (9–15 angka).';
      document.getElementById('kenPhone').focus();
      return;
    }

    const message = [
      '*FORMAT PENDAFTARAN*',
      '',
      'Nama Tim: ' + inputValue('kenTeam'),
      'Kategori: ' + category.value,
      'Nama Peserta 1: ' + inputValue('kenP1'),
      'Nama Peserta 2: ' + (category.value.startsWith('Single') ? '-' : inputValue('kenP2')),
      'No. WhatsApp: ' + inputValue('kenPhone'),
      'Asal / Instansi: ' + inputValue('kenOrigin'),
      '',
      'Bukti pembayaran:',
      '[Akan dikirim langsung di chat ini]',
      '',
      'Kuota terbatas untuk setiap kategori.',
      'Pastikan data yang dikirim sudah benar sebelum melakukan pendaftaran.',
      '',
      '*KEN AROX 2026*',
      'RUN TOGETHER. FIGHT TOGETHER. FINISH TOGETHER.'
    ].join('\n');
    const url = 'https://wa.me/6282122020108?text=' + encodeURIComponent(message);
    feedback.textContent = 'WhatsApp akan terbuka dengan format pendaftaran. Tekan Kirim di WhatsApp, lalu lampirkan bukti transfer secara manual. Pendaftaran belum terkirim sampai kamu mengirim pesan di WhatsApp.';
    const wa = window.open(url, '_blank', 'noopener,noreferrer');
    if (!wa) window.location.href = url;
  });
})();
