/************************************************************
 * KEN AROX 2026 — RACERESULT API PROXY
 * Deploy as Web App: Execute as Me; access Anyone.
 * Keep the API URL/token in this server-side file only.
 ************************************************************/
const RR_API_URL = 'https://api.raceresult.com/437328/JA1AWBOSFO80SCNBG727SBKJ77A46Z64';
const RR_CACHE_SECONDS = 5;

function doGet(e) {
  const callback = String((e && e.parameter && e.parameter.callback) || '');
  if (!/^[A-Za-z_$][0-9A-Za-z_$\.]{0,80}$/.test(callback)) {
    return ContentService.createTextOutput('Invalid callback').setMimeType(ContentService.MimeType.TEXT);
  }

  try {
    const cache = CacheService.getScriptCache();
    let payload = cache.get('rr_single_payload');
    if (!payload) {
      const response = UrlFetchApp.fetch(RR_API_URL, {
        method: 'get',
        muteHttpExceptions: true,
        followRedirects: true,
        headers: { Accept: 'application/json' }
      });
      const code = response.getResponseCode();
      const body = response.getContentText();
      if (code < 200 || code >= 300) throw new Error('RaceResult HTTP ' + code);
      const parsed = JSON.parse(body);
      if (!Array.isArray(parsed)) throw new Error('Respons API bukan JSON array');
      payload = JSON.stringify({ ok: true, data: parsed, updatedAt: new Date().toISOString() });
      cache.put('rr_single_payload', payload, RR_CACHE_SECONDS);
    }
    return ContentService.createTextOutput(callback + '(' + payload + ');')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  } catch (err) {
    const errorPayload = JSON.stringify({ ok: false, error: String(err.message || err), data: [] });
    return ContentService.createTextOutput(callback + '(' + errorPayload + ');')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
}
