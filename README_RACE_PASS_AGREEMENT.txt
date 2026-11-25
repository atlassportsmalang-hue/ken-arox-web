KEN AROX 2026 — RACE PASS + AGREEMENT PDF
========================================

FITUR BARU
- Tombol unduh peserta menghasilkan SATU PDF gabungan.
- Urutan: Race Pass, Participant Agreement, lalu Transponder Agreement.
- Single: 1 salinan Participant Agreement (6 halaman).
- Doubles: 2 salinan Participant Agreement (masing-masing 6 halaman), lalu 1 Transponder Agreement untuk satu tim.
- Semua kolom Agreement tetap kosong agar peserta mengisi dan menandatangani secara manual.
- Transponder Agreement disiapkan untuk satu chip per tim; tersedia ruang identitas dan tanda tangan Atlet 1 serta Atlet 2. Untuk Single, bagian Atlet 2 dibiarkan kosong.

PENTING — SEBELUM PUBLISH
- URL proxy Race Pass PDF sudah dimasukkan ke CONFIG.racePassPdfProxyUrl di script.js:
  https://script.google.com/macros/s/AKfycbyfJB3VbjgsW7dmKrKiUUFt3Ayi_QygLQYIH9-CFp2ythwBWwH-LW9InyumSNjwwnP0/exec
- Pastikan deployment Apps Script pada URL tersebut masih aktif, menggunakan kode dari RacePassPdfProxy.gs, dijalankan sebagai pemilik (Execute as: Me), dan aksesnya disetel Anyone.
- Jika URL tersebut memang deployment dari RacePassPdfProxy.gs yang ada di paket ini, tidak perlu membuat deployment baru.
- Upload/push seluruh isi folder web ke GitHub Pages. Pastikan folder assets/documents/ ikut ter-upload, termasuk participant_agreement.pdf dan transponder_agreement.pdf.

CATATAN
- Race Pass yang tersimpan pada Google Sheet harus berupa link file PDF Google Drive.
- File Race Pass harus dapat diakses oleh akun Google yang menjalankan Apps Script proxy.
- Batas ukuran Race Pass per peserta: 12 MB.
- RaceResultProxy.gs dan URL RaceResult yang sudah terpasang tidak diubah.
- Tidak ada perubahan struktur Google Sheets atau proses verifikasi WhatsApp.
- PDF gabungan dibuat di browser dengan PDF-Lib; file Agreement statis diambil dari folder assets/documents.
