KEN AROX 2026 — INTEGRASI RACERESULT SINGLE
===========================================

APA YANG DIUBAH
- script.js: sumber leaderboard dipindah dari Google Sheet ke RaceResult Proxy.
- styles.css: menambahkan label live, status race, dan metadata hasil.
- index.html: menambahkan indikator LIVE / waktu update / interval 10 detik.
- RaceResultProxy.gs: Google Apps Script proxy server-side untuk menyimpan endpoint API.

PENTING: LANGKAH WAJIB SEBELUM PUBLISH
1. Buat project Google Apps Script baru (jangan menimpa project Race Pass/Jersey).
2. Salin seluruh isi RaceResultProxy.gs ke Code.gs.
3. Deploy > New deployment > Web app.
4. Execute as: Me.
5. Who has access: Anyone.
6. Deploy, beri izin akses bila diminta, lalu salin URL Web App yang berakhiran /exec.
7. Buka script.js dan ganti nilai:
   raceResultApiUrl: "PASTE_RACERESULT_PROXY_WEB_APP_URL_HERE"
   dengan URL Web App tersebut.
8. Simpan, lalu upload/push seluruh isi ZIP ke repository GitHub Pages.

KEAMANAN
- URL API vendor/token berada di RaceResultProxy.gs di sisi Google Apps Script,
  bukan di JavaScript publik GitHub Pages.
- Jangan membagikan atau menaruh endpoint vendor di file publik.
- Web App diset Anyone agar halaman GitHub Pages dapat meminta hasil. Endpoint API
  tetap tersembunyi di kode Apps Script; batasi akses editor project Apps Script.

CARA KERJA
- GitHub Pages meminta data melalui JSONP ke Apps Script.
- Apps Script mengambil JSON dari RaceResult dan meng-cache respons selama 5 detik.
- Website memperbarui leaderboard setiap 10 detik.
- Endpoint ini sementara diperlakukan sebagai API SINGLE; hanya kategori SINGLE MEN
  dan SINGLE WOMEN yang ditampilkan. Kategori DOUBLE menunggu endpoint kedua.
- Filter kategori tetap mengikuti nama kategori di website.

CATATAN VALIDASI
Contoh respons yang ditempel menunjukkan field Rank, Overall Rank, Category, Heat,
Bib, Name, Club, Line, Finish, Race Status, Time, Run1-Run5, 1000m SkiErg,
50m Sled Push, Burpee Broad Jump 80m, Echo Bike 2000m, 1000m Row, 3KM,
dan 100m Sandbag Lunges. Field penalti khusus belum tampak pada contoh respons.

UJI COBA
- Setelah deployment dan URL proxy dipasang, buka halaman GitHub Pages.
- Tab Network/Console browser dapat digunakan untuk memeriksa error pemuatan.
- Jika muncul "URL RaceResult Proxy belum dipasang", URL /exec belum diganti.
- Jika respons API gagal diparse, pastikan vendor mengembalikan JSON array.


REVISI PEMERIKSAAN SCRIPT (25 NOVEMBER 2026)
-------------------------------------------
- Memperbaiki normalisasi kategori RaceResult untuk format kategori wanita vendor:
  "SINGLE W_MEN" dan "SINGLE W MEN" kini dikenali sebagai "SINGLE WOMEN".
- Menambahkan dukungan alias setara untuk kategori "DOUBLE W_MEN" / "DOUBLE W MEN"
  sebagai persiapan integrasi endpoint DOUBLE.
- Filter API SINGLE tetap hanya menampilkan SINGLE MEN dan SINGLE WOMEN.
- URL proxy Apps Script yang sudah dipasang tetap dipertahankan.
- Interval refresh tetap 10 detik.
- File desain, struktur HTML, CSS, aset, Google Sheet peserta, dan Jersey API tidak diubah.


INTEGRASI API DOUBLE (27 NOVEMBER 2026)
---------------------------------------
Endpoint baru dari vendor:
- DOUBLE: https://api.raceresult.com/437328/Z0KG5OFCWKD0Z74SU31T6TNSYOI1VVEP
- SINGLE: endpoint lama tetap dipertahankan.

BENTUK DATA DOUBLE YANG DITEMUKAN
- Name: nama atlet pertama.
- LASTNAME: nama atlet kedua.
- Club: nama tim.
- Gender dan Gender2: dipakai untuk mengenali kategori:
  Male + Male = DOUBLE MEN
  Female + Female = DOUBLE WOMEN
  Male + Female / Female + Male = DOUBLE MIX
- Pl.: posisi/ranking pada feed kategori (dipakai sebagai category rank).
- Time, Race Status, dan field station dipetakan ke leaderboard.
- Feed DOUBLE yang diperiksa belum menampilkan Bib, Heat, Line, Overall Rank,
  maupun field penalty khusus. Website menampilkan "-" untuk data yang tidak tersedia;
  jangan menganggap Pl. sebagai Overall Rank.

LANGKAH WAJIB AGAR WEBSITE LIVE MENERIMA KEDUA FEED
1. Buka project Google Apps Script yang saat ini dipakai oleh URL proxy di script.js.
2. Ganti isi Code.gs dengan seluruh isi RaceResultProxy.gs versi terbaru dari ZIP ini.
3. Simpan, lalu Deploy > Manage deployments > Edit deployment yang sedang dipakai.
4. Pada Version pilih New version, kemudian Deploy. Pertahankan URL Web App /exec
   yang sama jika mengedit deployment lama.
5. Jika membuat deployment baru, salin URL /exec yang baru dan ganti CONFIG.raceResultApiUrl
   di script.js.
6. Upload/push seluruh isi ZIP ke hosting website.
7. Tes endpoint proxy /exec?callback=testCallback (gunakan URL proxy milik sendiri),
   lalu cek leaderboard pada filter DOUBLE MEN, DOUBLE WOMEN, dan DOUBLE MIX.

CATATAN
- Browser website tidak memanggil token vendor secara langsung. Kedua URL vendor
  hanya berada di file Apps Script server-side.
- Proxy mengambil SINGLE dan DOUBLE, menggabungkan keduanya, lalu website memetakan
  lima kategori.
- Refresh website tetap 10 detik; cache proxy tetap 5 detik.
- Data Heat/Bib/Lane/Overall Rank/Penalty untuk DOUBLE baru dapat ditampilkan bila
  vendor menambah field tersebut ke feed.
