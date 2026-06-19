# 📋 Test Case Dokumen — Debar (Denger Bareng)
> **Versi**: 1.0.0  
> **Dibuat**: 2026-06-02  
> **Tech Stack**: Next.js 14, Supabase, NextAuth.js, YouTube Player API  
> **QA Engineer**: Senior QA — Black-Box & Exploratory Testing  
> **Cakupan**: Fungsional, Edge Case, Security, Error Handling

---

## 📌 Deskripsi Aplikasi

**Debar (Denger Bareng)** adalah aplikasi web real-time untuk mendengarkan musik bersama secara sinkron. Pengguna dapat membuat atau bergabung ke *room*, mencari lagu dari YouTube, mengimpor playlist Spotify, mengelola antrean, serta berkomunikasi lewat Live Chat.

**Alur Pengguna Utama:**
```
Landing Page → Login (Google / Guest) → Dashboard → Create/Join Room → Room (Play, Queue, Chat, Co-Host)
```

---

## 🔑 Modul yang Diuji

| # | Modul |
|---|-------|
| M1 | Authentication (Login / Guest) |
| M2 | Dashboard (Daftar Room, Create Room, Join Room) |
| M3 | Room Access & Password |
| M4 | Player (Sinkronisasi Musik) |
| M5 | Pencarian YouTube |
| M6 | Import Spotify |
| M7 | Next Playlist / Queue Management |
| M8 | Live Chat |
| M9 | Co-Host Management |
| M10 | Leave Room & Lifecycle |

---

## ✅ HAPPY PATH — Skenario Normal

| ID | Fitur / Komponen | Skenario Uji Coba | Input & Tindakan | Hasil yang Diharapkan | Prioritas |
|----|-----------------|-------------------|------------------|-----------------------|-----------|
| HP-01 | M1 — Auth | Login dengan Google | Klik tombol "Login dengan Google" → pilih akun Google valid | Redirect ke `/protected`, sesi aktif, nama & foto Google tampil di header Dashboard | **High** |
| HP-02 | M1 — Auth | Login sebagai Tamu (Guest) | Klik tombol "Masuk sebagai Tamu" | Redirect ke Dashboard, nama ditampilkan sebagai "Tamu", tombol "Buat Room" dinonaktifkan (disabled) | **High** |
| HP-03 | M2 — Dashboard | Melihat daftar room publik | Buka halaman Dashboard setelah login | Daftar room yang aktif (is_public=true) tampil dengan info: Nama, Host, Lagu, Status, Waktu | **High** |
| HP-04 | M2 — Create Room | Buat room tanpa password (Public) | Isi nama room "Playlist Jumat" → pilih Public → klik "Buat Room" | Room berhasil dibuat, redirect ke `/room/[id]`, user menjadi Host (badge 👑 Host) | **High** |
| HP-05 | M2 — Create Room | Buat room dengan password (Public) | Isi nama room → isi password "abc123" → pilih Public → klik "Buat Room" | Room berhasil dibuat dengan ikon 🔒 di daftar. User lain diminta password saat masuk | **High** |
| HP-06 | M2 — Create Room | Buat room Private | Isi nama room → pilih Private → klik "Buat Room" | Room tidak muncul di daftar room publik. Hanya bisa diakses via kode room | **High** |
| HP-07 | M2 — Join Room | Bergabung via kode room | Klik "Join Room" → masukkan kode valid misal "ABC123" → klik Gabung | Redirect ke `/room/[id]`, user masuk dengan role Listener (badge 🎧) | **High** |
| HP-08 | M3 — Room Access | Masuk room ber-password via daftar | Klik "🔒 Masuk" pada room ber-password → input password benar → klik Masuk | Modal tertutup, redirect ke dalam room | **High** |
| HP-09 | M4 — Player | Host memutar lagu | Host tekan tombol Play di PlayerControls | Status `is_playing=true` tersimpan di DB. Semua Listener langsung mendengar lagu yang sama | **High** |
| HP-10 | M4 — Player | Host melakukan Pause | Host tekan tombol Pause | Lagu berhenti di semua klien secara bersamaan. Status `is_playing=false` di DB | **High** |
| HP-11 | M4 — Player | Host skip ke lagu berikutnya | Host tekan tombol Next (▶▶) | Semua klien berpindah ke lagu selanjutnya dalam playlist secara sinkron | **High** |
| HP-12 | M4 — Player | Listener mute audio secara lokal | Listener klik tombol "Mute Music" | Audio berhenti di perangkat Listener saja. Status pemutaran Host tidak terpengaruh | **Medium** |
| HP-13 | M5 — YouTube Search | Mencari lagu | Ketik "Shape of You" → tekan Enter atau klik ikon cari | Muncul daftar 8 video YouTube yang relevan dengan thumbnail, judul, channel, durasi | **High** |
| HP-14 | M5 — YouTube Search | Menambah lagu ke antrean | Klik tombol [+] pada salah satu hasil pencarian | Lagu masuk ke Next Playlist. Notifikasi muncul | **High** |
| HP-15 | M6 — Spotify Import | Import playlist Spotify | Paste link playlist Spotify valid → klik "Import" | Status loading muncul → semua lagu (max 50) berhasil ditambahkan ke Next Playlist dengan nama artis yang benar | **High** |
| HP-16 | M6 — Spotify Import | Import single track Spotify | Paste link track Spotify tunggal → klik "Import" | 1 lagu berhasil ditambahkan ke Next Playlist | **Medium** |
| HP-17 | M7 — Queue | Melihat Next Playlist | Buka panel Next Playlist di room | Daftar lagu tampil berurutan sesuai posisi, dengan thumbnail, judul, dan artis | **High** |
| HP-18 | M7 — Queue | Host menghapus lagu dari antrean | Host klik tombol hapus (✕) pada salah satu lagu di Next Playlist | Lagu terhapus dari DB dan hilang dari tampilan secara real-time | **Medium** |
| HP-19 | M8 — Chat | Mengirim pesan chat | Ketik "Lagu ini keren!" → tekan Enter | Pesan muncul di Live Chat untuk semua anggota room secara real-time | **High** |
| HP-20 | M9 — Co-Host | Host mempromosikan Listener menjadi Co-Host | Host klik ⭐ di sebelah nama Listener di daftar anggota | Badge Listener berubah menjadi ⭐ Co-Host. User tersebut mendapatkan akses kontrol musik | **High** |
| HP-21 | M9 — Co-Host | Host menurunkan Co-Host | Host klik ✕ di sebelah nama Co-Host | Badge kembali menjadi 🎧 Listener. Akses kontrol musik dicabut | **Medium** |
| HP-22 | M10 — Leave Room | Keluar dari room via tombol back | Klik tombol ← di pojok kiri atas room | User diarahkan ke Dashboard. Nama user hilang dari daftar "Anggota Online" | **High** |

---

## ⚠️ EDGE CASES — Skenario Ekstrem & Input Tidak Valid

| ID | Fitur / Komponen | Skenario Uji Coba | Input & Tindakan | Hasil yang Diharapkan | Potensi Bug / Risiko | Prioritas |
|----|-----------------|-------------------|------------------|-----------------------|----------------------|-----------|
| EC-01 | M1 — Auth | Akses halaman dashboard tanpa login | Langsung buka `/protected` di URL bar tanpa sesi | Redirect otomatis ke `/login`, tidak ada halaman yang ter-render | **Bug**: Jika middleware gagal, user tidak terautentikasi bisa melihat data pengguna lain | **High** |
| EC-02 | M1 — Auth | Akses room tanpa login | Langsung buka `/room/[id-valid]` di URL bar | Redirect ke `/login` | **Bug**: Bypass auth, akses data room secara ilegal | **High** |
| EC-03 | M2 — Create Room | Membuat room dengan nama kosong | Buka modal Create Room → biarkan input nama kosong → klik "Buat Room" | Tombol "Buat Room" harus *disabled* atau muncul validasi | **Bug**: Ditemukan di kode—tombol sudah di-*disable* (`disabled={!roomName.trim()}`), tapi jika user memanipulasi DOM, API `/api/rooms` menerima `roomName` kosong dan akan fallback ke `"Room [CODE]"`. Tidak *crash*, tapi nama room menjadi tidak jelas | **Low** |
| EC-04 | M2 — Create Room | Input nama room sangat panjang | Masukkan 50 karakter (batas `maxLength`) di UI, lalu coba kirim 500 karakter via API langsung | UI: dibatasi 50 karakter. API: tidak ada validasi panjang di server | **Bug**: Server tidak memvalidasi panjang `roomName`. Karakter berlebih akan tersimpan di DB jika dikirim langsung via API/Postman | **Medium** |
| EC-05 | M2 — Join Room | Masukkan kode room yang tidak ada | Input "ZZZZZZ" → klik Gabung | Pesan error "Room dengan kode tersebut tidak ditemukan!" muncul di modal | **Bug**: Loading state bisa stuck jika response error tidak di-handle dengan benar di UI | **Medium** |
| EC-06 | M2 — Join Room | Masukkan kode dengan spasi atau karakter spesial | Input " A B C " atau "A#B!1@" | Kode akan di-`trim()` dan `toUpperCase()` di server. Karakter spesial mungkin tidak cocok → 404 | **Bug**: Input "A B C" (dengan spasi di tengah) tidak di-sanitasi di klien, hanya di trim sisi server. Bisa menyebabkan tidak ditemukan padahal kodenya valid jika pengguna salah ketik | **Low** |
| EC-07 | M3 — Room Access | Masukkan password salah berulang kali | Coba masuk ke room ber-password dengan password salah 10x berturut-turut | Setiap percobaan gagal menampilkan pesan error. Tidak ada rate-limiting | **Bug**: Tidak ada brute-force protection. Penyerang bisa menebak password room secara otomatis | **High** |
| EC-08 | M3 — Room Access | Bypass password via manipulasi cookie | Set cookie `room_access_[id]` secara manual di browser DevTools tanpa memasukkan password | Tidak bisa masuk karena cookie harus di-set oleh server (`httpOnly: true`) | **Bug**: Jika ada endpoint yang tidak memeriksa cookie dengan benar, bypass tetap mungkin. Perlu verifikasi | **High** |
| EC-09 | M4 — Player | Listener mencoba mengontrol pemutaran via API langsung | Kirim POST `/api/rooms/update` dengan `isPlaying: true` sebagai Listener | Server harus mengembalikan 403 Forbidden | **Bug**: Kode saat ini tidak ada validasi role di `/api/rooms/update`. Siapapun bisa pause/play lagu room orang lain | **High** |
| EC-10 | M5 — YouTube Search | Pencarian dengan query XSS | Ketik `<script>alert('XSS')</script>` di Search Bar | Query di-encode dengan benar (`encodeURIComponent`), tidak ada script yang dieksekusi | **Bug**: Potensi XSS jika hasil pencarian di-render tanpa sanitasi (e.g., `dangerouslySetInnerHTML`) | **Medium** |
| EC-11 | M5 — YouTube Search | Query sangat panjang | Ketik 500 karakter di Search Bar → cari | API YouTube tidak crash. Muncul error graceful atau hasil terpotong | **Bug**: Tidak ada batasan panjang query di client/server. Bisa menyebabkan URL terlalu panjang (414 error) | **Low** |
| EC-12 | M5 — YouTube Search | Pencarian saat tidak ada koneksi internet | Putus koneksi → lakukan pencarian | Muncul pesan error "Gagal mencari lagu" atau UI loading tidak tak terbatas | **Bug**: Loading state bisa tidak pernah selesai karena `setLoading(false)` hanya dipanggil setelah `await fetch()` yang bisa hang | **Medium** |
| EC-13 | M6 — Spotify Import | Paste link YouTube bukan Spotify | Input `https://youtube.com/watch?v=xxx` ke field import Spotify | Muncul pesan "URL Spotify tidak valid" | **Bug**: Library `spotify-url-info` akan throw error, sudah di-handle dengan try-catch. Status loading harus kembali ke false | **Low** |
| EC-14 | M6 — Spotify Import | Playlist Spotify dengan 200+ lagu | Import playlist besar | Hanya 50 lagu pertama yang diproses (sesuai `slice(0, 50)`) | **Bug**: Tidak ada notifikasi kepada user bahwa hanya 50 lagu yang diimpor. User bisa mengira semua lagu masuk | **Low** |
| EC-15 | M6 — Spotify Import | Semua lagu di playlist tidak ada di YouTube | Import playlist dengan lagu-lagu tidak populer | Response berisi array kosong `[]`. Status berhasil "0 lagu ditambahkan" | **Bug**: Saat ini UI menampilkan "✅ 0 lagu berhasil ditambahkan!" tanpa error khusus, ini membingungkan | **Low** |
| EC-16 | M7 — Queue | Race condition: 2 Co-Host tambah lagu bersamaan | Co-Host A dan Co-Host B klik [+] pada lagu berbeda dalam 100ms yang sama | Kedua lagu masuk ke antrean dengan posisi yang benar, tidak ada data yang hilang | **Bug**: Query `getLastPosition` + `insert` tidak atomic. Kedua Co-Host bisa mendapat `position` yang sama, menyebabkan duplikat posisi dan urutan antrean kacau | **High** |
| EC-17 | M7 — Queue | Listener mengirim POST ke `/api/next-playlist` | Kirim request langsung via Postman sebagai user non-Host/Co-Host | Server mengembalikan 403. Tidak ada validasi role di endpoint ini | **Bug**: Endpoint `/api/next-playlist` tidak memvalidasi apakah peminta adalah Host/Co-Host. Listener bisa menambah/menghapus lagu dari antrean manapun | **High** |
| EC-18 | M8 — Chat | Mengirim pesan kosong atau hanya spasi | Ketik "   " (spasi) → tekan Enter | Pesan tidak terkirim. Tombol kirim disabled atau validasi frontend | **Bug**: Server sudah memvalidasi `!message?.trim()` → return 400. Tapi UI mungkin masih mengirim request (tidak ada pencegahan di frontend) | **Low** |
| EC-19 | M8 — Chat | Mengirim pesan sangat panjang | Ketik 600 karakter → kirim | Pesan dipotong menjadi 500 karakter sesuai `slice(0, 500)` di server | **Bug**: Tidak ada validasi/counter di UI. User tidak tahu pesannya akan terpotong | **Low** |
| EC-20 | M8 — Chat | XSS via pesan chat | Ketik `<img src=x onerror=alert(1)>` → kirim | Pesan dirender sebagai teks biasa, tidak sebagai HTML | **Bug**: Jika chat merender HTML (e.g., untuk mendukung emoji atau format teks), ini bisa menjadi celah XSS yang serius | **High** |
| EC-21 | M9 — Co-Host | Co-Host mempromosikan Co-Host lain | Co-Host (bukan Host) mengirim POST `/api/rooms/cohost` | Server mengembalikan 403 "Hanya Host yang bisa mengubah peran" | **Bug**: Sudah ada validasi `room.host_id !== session.user.id`. Perlu verifikasi bahwa Co-Host tidak bisa bypass dengan memanipulasi request | **Medium** |
| EC-22 | M9 — Co-Host | Host mempromosikan dirinya sendiri | Kirim `targetUserId` = `hostId` via API | Server seharusnya menolak atau mengabaikan | **Bug**: Tidak ada validasi `targetUserId !== session.user.id`. Host bisa menambahkan dirinya ke array `co_host_ids` | **Low** |
| EC-23 | M10 — Leave Room | User close tab browser secara paksa | Buka room → tekan Alt+F4 atau close tab | Event `beforeunload`/`sendBeacon` mengirim request leave ke server. Nama user hilang dari Anggota Online dalam ~60 detik (setelah heartbeat timeout) | **Bug**: `sendBeacon` bisa gagal jika browser tidak mendukung atau ada ad-blocker. User menjadi "ghost" sampai cleanup lazy job berjalan | **Medium** |
| EC-24 | M10 — Leave Room | Host keluar tanpa ada Listener lain | Host satu-satunya anggota → keluar dari room | Room tetap ada (tidak otomatis dihapus) sebagai "zombie room" | **Bug**: Room zombie menumpuk di DB. Tidak ada mekanisme "End Room" untuk Host di UI saat ini | **Medium** |
| EC-25 | M4 — Player | Sinkronisasi saat Listener join terlambat | Listener bergabung ke room saat lagu sudah berjalan 3 menit | Listener otomatis di-seek ke posisi saat ini + 2 detik kompensasi latency | **Bug**: Jika `initialRoomData.playback_position` tidak di-update secara akurat (Host sedang pause), Listener bisa mulai dari posisi yang salah | **Medium** |
| EC-26 | M2 — Dashboard | Guest mencoba membuat room via API | Kirim POST `/api/rooms` dengan `hostId` = "guest_xxx" | Perlu validasi di server: apakah guest diizinkan membuat room | **Bug**: UI memblokir Guest dari buat room, tapi API tidak memvalidasi. Guest bisa bypass via Postman | **High** |

---

## 🔒 KEAMANAN & PENANGANAN ERROR

| ID | Area | Masalah yang Ditemukan | Tingkat Risiko | Rekomendasi |
|----|------|------------------------|----------------|-------------|
| SEC-01 | API Authorization | Endpoint `/api/rooms/update` (update pemutaran musik) **tidak memvalidasi role**. Siapapun yang punya `roomId` bisa pause/play lagu | **High** | Tambahkan pengecekan apakah peminta adalah host/co-host sebelum update dilakukan |
| SEC-02 | API Authorization | Endpoint `/api/next-playlist` (tambah/hapus lagu) **tidak memvalidasi role** | **High** | Validasi bahwa `addedBy` adalah Host atau Co-Host yang terdaftar di `co_host_ids` |
| SEC-03 | Brute Force | Endpoint `/api/rooms/access` tidak ada rate limiting. Penyerang bisa mencoba ribuan password | **High** | Tambahkan rate limiting (contoh: max 5 percobaan per IP per 5 menit) |
| SEC-04 | Info Leakage | Error dari Supabase di `/api/chat/route.ts` mengembalikan detail error lengkap: `error.message`, `error.code`, `error.details`, `error.hint` ke klien | **Medium** | Jangan expose detail error Supabase ke klien. Log di server, kirim pesan generik ke klien |
| SEC-05 | Input Validation | Tidak ada validasi di server untuk panjang `roomName`, `message` (di sisi klien ada), dan query YouTube | **Medium** | Tambahkan validasi panjang dan sanitasi input di semua endpoint API |
| SEC-06 | XSS | Pesan chat dan judul lagu yang diterima dari API eksternal (YouTube/Spotify) harus di-escape sebelum dirender di DOM | **High** | Pastikan semua teks dirender sebagai text content, bukan innerHTML |
| SEC-07 | Guest Bypass | UI melarang Guest membuat room, tapi API tidak memvalidasi | **High** | Validasi di server: tolak request dengan `hostId` yang berawalan `guest_` |
| SEC-08 | Zombie Rooms | Room tidak otomatis dihapus saat kosong (by design), tapi tidak ada tombol "End Room" di UI | **Medium** | Tambahkan tombol "Akhiri Room" khusus untuk Host, atau implementasikan cron job pembersihan otomatis |

---

## 📊 RINGKASAN PRIORITAS

| Prioritas | Jumlah Test Case | Keterangan |
|-----------|-----------------|------------|
| 🔴 **High** | 18 | Bug kritis yang mempengaruhi keamanan atau fungsi utama |
| 🟡 **Medium** | 12 | Bug yang mempengaruhi pengalaman pengguna atau data |
| 🟢 **Low** | 7 | Bug minor, validasi UI, atau edge case tidak umum |
| **Total** | **37** | |

---

## 🛠️ LANGKAH PENGUJIAN MANUAL (PRIORITAS TERTINGGI)

```
1. [SEC-01] Buka Postman → POST /api/rooms/update dengan body { roomId: "valid_id", isPlaying: false }
   sebagai user Listener. Harapan: 403 Forbidden.

2. [SEC-02] Buka Postman → POST /api/next-playlist dengan tracks valid sebagai Listener.
   Harapan: 403 Forbidden.

3. [EC-07] Coba masuk room ber-password dengan password salah 20x berturut-turut.
   Harapan: Muncul cooldown / rate limiting.

4. [EC-09] Buka room sebagai Listener → lewat DevTools buka Network → 
   Manipulasi request update. Harapan: 403 Forbidden.

5. [EC-20] Kirim pesan "<script>alert(1)</script>" di Live Chat.
   Harapan: Tampil sebagai teks, bukan dieksekusi.
```

---

*Dokumen ini dibuat berdasarkan analisis kode sumber aplikasi Debar (Denger Bareng) secara langsung.*  
*Terakhir diperbarui: 2026-06-02*
