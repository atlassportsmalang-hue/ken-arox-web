KEN AROX — UPDATE FREE TRAINING 1–21 NOV 2026

Jadwal: Sabtu 12.00–17.00 WIB (7, 14, 21 Nov) dan Minggu 07.00–17.00 WIB (1, 8, 15 Nov).
Pengumuman di-highlight pada halaman utama. Tidak ada halaman/form/sistem booking Free Training.
Fitur KEN AROX lain (termasuk pendaftaran race, peserta, leaderboard, race pass) tetap.

Upload seluruh isi ZIP ke GitHub Pages menggantikan file lama. Pastikan training.html lama dihapus dari repository.
Update 25 Nov 2026: RaceResult nationality mapping now reads the vendor field "Nat." and parses flag paths such as [img:/graphics/flags/ID.svg]. The leaderboard flag is rendered from the two-letter country code.

AFTER EVENT UPDATE — 1 DESEMBER 2026
- Flag parser diperluas untuk format flag RaceResult (token gambar, ISO-2, IOC-3, dan nama negara) serta beberapa alias field nationality. Nilai Nat. kosong tidak lagi menutupi field fallback.
- Peserta dengan status selain FINISH atau tanpa waktu finish valid tidak diberi nomor peringkat. Baris DNS/DNF/DSQ/NOT STARTED tetap terlihat sebagai peserta tanpa ranking.
- Setiap baris leaderboard kini memiliki panel DETAIL WAKTU STATION yang dapat dibuka untuk melihat seluruh split Run dan enam station dari field API.
- Perubahan hanya pada script.js dan styles.css. RaceResultProxy.gs, URL proxy, endpoint API, refresh 10 detik, dan aset lainnya tidak diubah.
- Catatan: validasi peserta trial yang tidak hadir bergantung pada Race Status/time yang dikirim RaceResult. Jika vendor tetap mengirim status FINISH dan waktu valid untuk peserta yang sebenarnya tidak hadir, perlu identitas/flag trial atau daftar DNS resmi dari operator untuk mengecualikannya secara akurat.


Update 1 Dec 2026 (flag-only refinement):
- Fokus perbaikan hanya pada pembacaan field nationality/bendera untuk feed SINGLE MEN dan SINGLE WOMEN.
- Parser memeriksa beberapa variasi nama kolom RaceResult sekaligus, termasuk nationality, country, nation, flag, dan variasi per peserta; mendukung token gambar, URL/HTML gambar, ISO-2, IOC-3, dan nama negara.
- Tidak mengubah split time, daftar station, total time, ranking, status, layout detail station, maupun interval refresh.


Update 1 Dec 2026 (12 split + lap count):
- Detail split disusun menjadi 12 urutan resmi: Run 1, SkiErg, Run 2, Sled Push, Run 3, Burpee Broad Jump, Run 4, Echo Bike, Run 5, RowErg, Run 6, Sandbag Lunges.
- Run 6 membaca alias field Run6 / Run 6 / 3KM / 3KM Run agar tidak hilang bila nama kolom RaceResult berbeda.
- Alias field station lain juga ditangani agar perbedaan kapitalisasi/spasi/nama kolom tidak menghilangkan split.
- Menambahkan indikator jumlah lap lari x/18. Jika API memberi jumlah selain 18, peserta ditandai untuk pemeriksaan dan tidak diberi ranking finisher. Jika API tidak menyediakan field lap count yang dikenali, website menampilkan data tidak tersedia dan tidak menebak jumlahnya.
- Split time yang ada tetap menggunakan nilai langsung dari API; tidak dihitung ulang.


Update 1 Dec 2026 – LAP DISPLAY ONLY:
- Ranking tetap menggunakan Rank / Overall Rank dari RaceResult seperti versi awal.
- Tidak ada penyaringan, pengurutan ulang, atau perubahan ranking berdasarkan jumlah lap.
- Jumlah lap hanya ditampilkan sebagai informasi per peserta dengan target 18 lap.
- Detail station tetap menampilkan 12 split termasuk Run 6.
- Split time, total time, status, dan penalty dari RaceResult tidak dihitung ulang.


Update 1 Dec 2026 – FLAG + ASTA DNS:
- Flag parser now checks every API field whose key contains nationality/nat/country/nation/flag, including compound and nested metadata; it supports ISO/IOC codes, country names, regional-indicator flag emoji, and flag image URL/HTML metadata.
- Participant BIB 35, Astaqhoff Sabil (team label Asta), is explicitly marked NOT STARTED and placed at the bottom.
- The Asta no-show row has no rank, no partial trial time, and no partial split display.
- All other participants retain their original RaceResult Rank / Overall Rank and penalty-adjusted ordering. Lap count remains informational only.


Update 1 Dec 2026 – ASTA NO-SHOW MATCH FIX:
- Asta (SINGLE MEN, BIB 35) is identified by BIB + category only, not by the Name field, because the live RaceResult feed may use a different name field.
- This entry is always displayed at the bottom with status NOT STARTED, rank —, no time, and no partial station splits.
- Other participants' RaceResult ranks, penalty-adjusted ordering, flags, lap count display, and 12-split detail are unchanged.


Update 1 Dec 2026 – SINGLE LAP FIELD PARSER:
- Lap counter extraction now checks additional RaceResult lap/round field aliases and falls back to numeric fields whose actual column name contains lap/runde/round, excluding time/duration/split fields.
- This is a display-only data parsing change; ranking, penalty, total time, flags, 12 station splits, and the Asta BIB 35 no-show handling remain unchanged.
- If the live API does not include a lap-related numeric field in the JSON, the display will remain unknown rather than fabricate a lap count.
