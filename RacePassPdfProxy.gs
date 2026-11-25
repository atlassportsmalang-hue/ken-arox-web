/************************************************************
 * KEN AROX 2026 — RACE PASS PDF PROXY
 * Deploy as a SEPARATE Web App: Execute as Me; access Anyone.
 * The executing Google account must have access to Race Pass PDFs.
 ************************************************************/
function doGet(e) {
  const params = (e && e.parameter) || {};
  const callback = String(params.callback || '');
  const fileId = String(params.fileId || '').trim();
  if (!/^[A-Za-z_$][0-9A-Za-z_$\.]{0,80}$/.test(callback)) {
    return ContentService.createTextOutput('Invalid callback').setMimeType(ContentService.MimeType.TEXT);
  }
  let payload;
  try {
    if (!/^[a-zA-Z0-9_-]{20,}$/.test(fileId)) throw new Error('ID file Race Pass tidak valid.');
    const file = DriveApp.getFileById(fileId);
    const blob = file.getBlob();
    if (blob.getContentType() !== 'application/pdf' && !String(file.getName()).toLowerCase().endsWith('.pdf')) {
      throw new Error('File Race Pass bukan PDF.');
    }
    const bytes = blob.getBytes();
    if (bytes.length > 12 * 1024 * 1024) throw new Error('Ukuran Race Pass melebihi batas 12 MB.');
    payload = { ok: true, base64: Utilities.base64Encode(bytes), fileName: file.getName() };
  } catch (err) {
    payload = { ok: false, error: String(err && err.message || err) };
  }
  return ContentService.createTextOutput(callback + '(' + JSON.stringify(payload) + ');')
    .setMimeType(ContentService.MimeType.JAVASCRIPT);
}
