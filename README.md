# Tracker Permit

Aplikasi Android offline untuk mengelola pekerjaan pengurusan izin expatriate (KITAS, RPTKA, IMTA, visa, WLKP, BPJSTK).

- Data klien, kasus, TKA, checklist, dan riwayat proses tersimpan **hanya di HP**.
- Checklist dan tahap bisa diubah kapan saja (template dan per kasus).
- Dashboard: kasus aktif, deadline dekat, mandek, siap kirim, pengingat masa berlaku paspor/KITAS.
- Ringkasan PDF per kasus dan rekap per klien, bisa dikirim lewat WhatsApp atau aplikasi lain.
- Background gambar (opasitas maks. 50%, geser, zoom, blur es beku).
- Backup dan pulihkan data (file JSON).

## Build APK

Setiap push ke `main` menjalankan GitHub Actions (`.github/workflows/build_apk.yml`).
Unduh APK di tab **Actions** > run terbaru > **Artifacts** > `Tracker-Permit-APK`.

APK memakai keystore debug tetap (`signing/debug.keystore`) sehingga versi baru bisa langsung menimpa versi lama
tanpa menghapus aplikasi (data tetap aman). Jangan uninstall aplikasi sebelum backup.

## Struktur

- `www/` aplikasi web (HTML, CSS, JS murni, tanpa CDN), dibungkus Capacitor.
- `resources/android-res/` ikon launcher (dibuat `scripts/make_icons.py`).
- `signing/debug.keystore` keystore debug tetap.
