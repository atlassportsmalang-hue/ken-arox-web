/************************************************************
 * KEN AROX 2026 — RACERESULT API PROXY (SINGLE + DOUBLE)
 * Deploy as Web App: Execute as Me; access Anyone.
 * Keep both vendor API URLs/tokens in this server-side file only.
 ************************************************************/

// Existing SINGLE endpoint (already connected to the website).
const RR_SINGLE_API_URL = 'https://api.raceresult.com/437328/JA1AWBOSFO80SCNBG727SBKJ77A46Z64';

// New DOUBLE endpoint supplied by the timing-chip vendor.
const RR_DOUBLE_API_URL = 'https://api.raceresult.com/437328/Z0KG5OFCWKD0Z74SU31T6TNSYOI1VVEP';

const RR_CACHE_SECONDS = 5;

function fetchRaceResultArray(url, label) {
  const response = UrlFetchApp.fetch(url, {
    method: 'get',
    muteHttpExceptions: true,
    followRedirects: true,
    headers: { Accept: 'application/json' }
  });
  const code = response.getResponseCode();
  const body = response.getContentText();

  if (code < 200 || code >= 300) {
    throw new Error(label + ' RaceResult HTTP ' + code);
  }

  const parsed = JSON.parse(body);
  if (!Array.isArray(parsed)) {
    throw new Error(label + ' API response is not a JSON array');
  }
  return parsed;
}

function doGet(e) {
  const callback = String((e && e.parameter && e.parameter.callback) || '');
  if (!/^[A-Za-z_$][0-9A-Za-z_$\\.]{0,80}$/.test(callback)) {
    return ContentService.createTextOutput('Invalid callback')
      .setMimeType(ContentService.MimeType.TEXT);
  }

  try {
    const cache = CacheService.getScriptCache();
    let payload = cache.get('rr_single_double_payload');

    if (!payload) {
      const singleRows = fetchRaceResultArray(RR_SINGLE_API_URL, 'SINGLE');
      const doubleRows = fetchRaceResultArray(RR_DOUBLE_API_URL, 'DOUBLE');

      // Tag the source so the client can diagnose the combined feed if needed.
      const combinedRows = singleRows.concat(doubleRows);
      payload = JSON.stringify({
        ok: true,
        data: combinedRows,
        counts: { single: singleRows.length, double: doubleRows.length },
        updatedAt: new Date().toISOString()
      });
      cache.put('rr_single_double_payload', payload, RR_CACHE_SECONDS);
    }

    return ContentService.createTextOutput(callback + '(' + payload + ');')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);

  } catch (err) {
    const errorPayload = JSON.stringify({
      ok: false,
      error: String(err.message || err),
      data: []
    });
    return ContentService.createTextOutput(callback + '(' + errorPayload + ');')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
}
