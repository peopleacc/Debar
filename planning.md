# Debar (Denger Bareng) - Architecture & Planning

**Tujuan Utama:** 
Membuat aplikasi *Listen Together* di mana pengguna (Host & Anggota) dapat mencari, memilih, dan memutar lagu dari Spotify, namun audionya diputar menggunakan mesin YouTube agar bisa didengarkan oleh *semua* pengguna (termasuk akun Spotify Gratis) secara bersama-sama dan sinkron.

---

## 1. Sistem Autentikasi
- **Metode Login:** Standar OAuth (Google) atau Email/Password via NextAuth.
- **Catatan Penting:** Kita **TIDAK** menggunakan *Login with Spotify*. Pengguna tidak perlu menautkan akun Spotify mereka.
- **Status Premium:** **TIDAK DIWAJIBKAN**. Semua pengguna bisa menjadi Host maupun Listener secara gratis.

---

## 2. Alur Pengguna (User Flow)

### A. Dashboard Utama
Setelah login, pengguna masuk ke halaman utama (`/protected`) dan dihadapkan pada dua pilihan:
1. **Create Room:** Membuka ruangan baru. Pengguna otomatis ditetapkan sebagai **Host (Admin)** di database.
2. **Join Room:** Bergabung ke ruangan eksisting menggunakan kode unik (Room ID). Pengguna ditetapkan sebagai **Listener (Anggota)**.

### B. Tampilan Dalam Room (Room UI)
Tampilan web dibuat bergaya Spotify (Dark mode modern, album art raksasa). Terdapat panel **Live Chat** di sisi layar untuk komunikasi antar anggota.
- **Tampilan Host:** 
  - Memiliki fitur **Search Box YouTube** (Pencarian langsung ke database YouTube).
  - Memiliki fitur **Paste Link Spotify** (Memasukkan URL Playlist/Lagu Spotify publik untuk diekstrak lagunya).
  - Bisa menambah lagu satuan atau satu *playlist* penuh ke dalam antrean (Queue).
  - Memiliki kontrol penuh atas *Audio Player* (Play, Pause, Next, Prev, slider durasi).
- **Tampilan Listener:** 
  - Merupakan layar pasif (Hanya melihat Now Playing).
  - Tidak memiliki tombol kontrol pemutaran (Kecuali kolom *Live Chat* untuk mengobrol bersama).

---

## 3. Logika Sistem (Spotify to YouTube Pipeline)
Sistem memiliki dua jalur masuk (*Input*) yang berujung pada **Mesin Suara YouTube**.

1. **Jalur Pencarian YouTube (Direct):**
   Host mengetik di *Search Bar*, web langsung mencari video via `yt-search` (API YouTube murni). Lagu yang dipilih langsung masuk antrean.
2. **Jalur Paste Link Spotify (Web Scraping):**
   Host mem-paste link URL Playlist Spotify publik. *Backend* (menggunakan library `spotify-url-info` Node.js) me-list semua lagu yang ada di URL tersebut tanpa butuh akun API Developer Spotify. Judul lagu-lagu hasil tarikan ini kemudian di-convert ke YouTube ID dan dimasukkan bertahap ke dalam antrean ruangan (Queue).
3. **Broadcasting (Supabase Realtime):**
   Server/Host mengupdate data *Now Playing* di database Supabase. Seluruh anggota di room tersebut yang melakukan *subscribe* ke *channel* via WebSocket bawaan Supabase Realtime akan menerima data JSON baru:
   `{ action: "PLAY", trackName: "APT", ytVideoId: "12345XYZ" }`
4. **Pemutaran Audio (YouTube Iframe API):**
   Setiap browser anggota memiliki *Iframe YouTube* yang berukuran 0x0 pixel (disembunyikan). Saat *event* Realtime masuk, Iframe ini otomatis memutar video tersebut di latar belakang.
   **Hasil:** Semua anggota di ruangan mendengarkan lagu yang sama persis secara sinkron!

---

## 4. Sistem Antrean (Queue System)
Karena kita tidak mengandalkan aplikasi Spotify asli, web kitalah yang harus mengatur antrean lagunya:
- Ketika Host memutar sebuah Playlist, array berisi 50 lagu akan disimpan di State/Memori aplikasi React.
- Saat pemutar YouTube milik Host mengirimkan event `onStateChange = ENDED` (Lagu selesai), kode React milik Host otomatis akan:
  1. Menghapus lagu urutan ke-1 di state/database.
  2. Mengambil lagu urutan ke-2.
  3. Mengupdate baris *Now Playing* di tabel Supabase agar memicu *event Realtime* ke seluruh Listener.
- Semuanya berjalan lancar dan otomatis.

---

## 5. Kebutuhan Teknis (Next Steps)
- **Database & Realtime:** Supabase PostgreSQL (via `@supabase/supabase-js`).
- **Library Pencarian YouTube:** Membutuhkan library seperti `yt-search` atau koneksi ke YouTube Data API v3.
- **Library Pemutar Web:** Membutuhkan `react-youtube` atau penanaman Iframe YouTube API standar secara tersembunyi.
- **State Management:** Membutuhkan struktur state (bisa *Zustand* atau bawaan React) untuk menyimpan State Queue (Daftar antrean lagu).

---

## 6. Visi Utama Proyek
Membuat aplikasi Listen Together & Party Room berbasis Next.js di mana pengguna bisa berkumpul dalam satu ruangan virtual untuk mendengarkan musik secara sinkron, karaoke, dan bermain minigame tebak lagu. Audio diputar menggunakan YouTube Iframe API tersembunyi untuk memastikan semua pengguna (termasuk non-Spotify Premium) bisa mendengar lagu secara bersamaan.

## 7. 🏗️ Arsitektur & Teknologi Stack
- **Framework Utama:** Next.js (App Router) - Full Monolith Architecture
- **Authentication:** NextAuth.js (Login standar: Google / Email)
- **Database & Client:** Supabase PostgreSQL + `@supabase/supabase-js` (Tanpa ORM Prisma)
- **Real-time Server:** Supabase Realtime (Bawaan Supabase)
- **Audio Engine:** YouTube Iframe API (react-youtube)
- **Payment Gateway (Visi Depan):** Midtrans / Stripe

## 8. 🛠️ Pembagian Modul Kerja (Roadmap Pengembangan)

### Modul 1: Manajemen Room & Sinkronisasi Database (Prioritas 1)
**Fokus Utama:** Sistem inti pembuatan ruangan, antrean lagu, dan koneksi Realtime.
- [ ] **Setup Project & Database:** Inisialisasi Next.js, install `@supabase/supabase-js`, atur koneksi Supabase.
- [ ] **Skema Room & Queue:** Membuat tabel `rooms` dan `room_queue` di Supabase.
- [ ] **Fitur Room:** Logika Create Room (dapat kode 6 digit) dan Join Room.
- [ ] **Integrasi Realtime:** Memasang *Supabase Realtime* untuk mem-broadcast *Now Playing* dan antrean lagu ke semua Listener.

### Modul 2: Pencarian YouTube & Paste Link Spotify (Prioritas 2)
**Fokus Utama:** Alur memasukkan lagu ke dalam antrean ruangan.
- [ ] **Jalur YouTube (Search Bar):** Integrasi `yt-search` agar Host bisa mencari lagu/video langsung dari YouTube dan menambahkannya ke antrean.
- [ ] **Jalur Spotify (URL Paste):** Integrasi `spotify-url-info` Node.js. Host menempelkan URL Playlist Spotify, *backend* mengekstrak daftarnya, mencari ID YouTube-nya, dan memasukkan (*bulk insert*) ke dalam antrean.
- [ ] **UI Pencarian & Antrean:** Membuat desain *Search Bar*, form input link, dan tampilan daftar antrean lagu (Queue) ala Spotify.

### Modul 3: Sistem Antrean Otomatis & Pemutar YouTube (Prioritas 3)
**Fokus Utama:** Mengonversi data lagu menjadi suara yang sinkron di semua perangkat.
- [ ] **Pemutar Tersembunyi (YouTube API):** Integrasi `react-youtube` dengan ukuran kecil/tersembunyi pada browser tiap anggota.
- [ ] **State Queue (Antrean):** Menghubungkan tabel `room_queue` dengan UI pemutar musik Host menggunakan *Zustand* atau *React State*.
- [ ] **Broadcasting Status via Supabase Realtime:**
  - Host klik lagu -> Update *row Now Playing* di Supabase -> Klien Listener mendeteksi perubahan via `supabase.channel()` -> Semua Iframe anggota memutar video baru.
  - Sinkronisasi berkala: Setiap 5 detik, player Host mengirimkan *timestamp* detik berjalan, player Listener otomatis menyesuaikan diri (seekTo) jika terjadi jeda koneksi.
  - Fitur `onStateChange = ENDED` milik Host memicu pembaruan baris data lagu berikutnya di antrean otomatis.

### Modul 4: Autentikasi & Sistem Pertemanan (Prioritas 4)
**Fokus Utama:** Keamanan pengguna dan fitur sosial (Add Friend).
- [ ] **Login:** Implementasi NextAuth (Google/Email).
- [ ] **Sistem Teman:** Membuat tabel `friendships` dan UI untuk "Add Friend" serta mengundang teman masuk Room.

### Modul 5: Fitur Interaktif Tambahan (Live Chat, Karaoke & Tebak Lagu)
**Fokus Utama:** Fitur esensial pendorong interaksi sosial dan langganan Premium.
- [ ] **Live Chat:** Implementasi ruang obrolan (*chat room*) di dalam ruangan yang disinkronkan secara *real-time* via Supabase.
- [ ] **Mode Karaoke:** Integrasi API lirik lagu (atau sinkronisasi teks lirik manual berdasarkan durasi video) yang tampil besar di layar utama ruangan.
- [ ] **Minigame Tebak Lagu:**
  - Host memulai game -> Sistem memutar potongan audio 10-15 detik secara acak dari antrean.
  - Anggota mengetik jawaban di kolom chat game (disinkronkan via Supabase Realtime).
  - Klien Host mencocokkan teks jawaban, mengupdate skor di database, dan otomatis tampil di Leaderboard ruangan semua pengguna via *Broadcast*.

### Modul 6: Sistem Langganan & Monetisasi (Premium Fitur)
**Fokus Utama:** Pembatasan fitur dan integrasi pembayaran.
- [ ] **Pembedaan Fitur:** Menambahkan kolom `isPremium: Boolean` pada tabel User di database. User biasa dibatasi (misal: maksimal membuat antrean 3 lagu, tidak bisa memulai minigame).
- [ ] **Integrasi Payment Gateway:** Membuat API Route untuk berkomunikasi dengan Midtrans/Stripe (Membuat transaksi, menerima webhook sukses).
- [ ] **Halaman Upgrade Premium:** Membuat UI checkout langganan yang menarik di dalam aplikasi Next.js.

## 9. 🗄️ Skema Database (Supabase PostgreSQL)
Fokus utama penyimpanan data dan sinkronisasi Realtime.

### A. Tabel Autentikasi (Dikelola oleh NextAuth Supabase Adapter)
Karena kita menggunakan NextAuth, kita **wajib** memiliki tabel standar bawaan mereka. Tabel ini sangat penting untuk menangani OAuth (Google/Spotify) dan sesi login:
1. **Tabel `users`**: Menyimpan profil dasar (`id`, `name`, `email`, `image`) ditambah kolom kustom kita yaitu `is_premium` (Boolean).
2. **Tabel `accounts`**: Menyimpan data integrasi pihak ketiga. Di sinilah `access_token` dan `refresh_token` milik Spotify akan disimpan dengan aman (bukan di tabel *users*).
3. **Tabel `sessions`**: Menyimpan data *session* login pengguna. Ini membuat pengguna tidak perlu sering-sering login ulang, dan memungkinkan kita mencabut (*revoke*) akses login pengguna dari database jika diperlukan.

### B. Tabel `rooms`
Menyimpan informasi ruangan yang sedang aktif. Tabel ini adalah **jantung dari aplikasi**, yang akan dipantau oleh *Supabase Realtime*.
- `id` (UUID, Primary Key)
- `room_code` (String, 6 digit unik, misal: "JAM123")
- `host_id` (UUID, Foreign Key ke `users`)
- `now_playing_yt_id` (String - ID YouTube dari lagu saat ini)
- `now_playing_title` (String)
- `now_playing_artist` (String)
- `now_playing_cover` (String)
- `current_timestamp` (Integer - posisi detik lagu, diupdate host tiap 5 detik)
- `is_playing` (Boolean - status Play/Pause)
- `created_at` (Timestamp)

### C. Tabel `room_queue` (Antrean Lagu)
Menyimpan daftar lagu yang ditambahkan ke dalam ruangan.
- `id` (UUID, Primary Key)
- `room_id` (UUID, Foreign Key ke `rooms`)
- `youtube_video_id` (String)
- `title` (String)
- `artist` (String)
- `cover_url` (String)
- `added_by` (UUID, Foreign Key ke `users`)
- `status` (Enum: 'PENDING', 'PLAYING', 'FINISHED')
- `created_at` (Timestamp - otomatis mengatur urutan antrean)

### D. Tabel `room_chats` (Pesan Obrolan)
Menyimpan riwayat percakapan (*Live Chat*) di dalam sebuah ruangan.
- `id` (UUID, Primary Key)
- `room_id` (UUID, Foreign Key ke `rooms`)
- `user_id` (UUID, Foreign Key ke `users` - pengirim pesan)
- `message` (Text)
- `created_at` (Timestamp)

### E. Tabel `friendships` (Sistem Pertemanan)
Menyimpan data relasi pertemanan antar pengguna (Add Friend).
- `id` (UUID, Primary Key)
- `user_id` (UUID, Foreign Key ke `users` - yang mengirim permintaan)
- `friend_id` (UUID, Foreign Key ke `users` - yang menerima permintaan/teman)
- `status` (Enum: 'PENDING', 'ACCEPTED', 'BLOCKED')
- `created_at` (Timestamp)

### F. Tabel `transactions` (Sistem Langganan/Premium)
Menyimpan riwayat pembayaran dan masa aktif langganan pengguna (Integrasi Midtrans/Stripe).
- `id` (UUID, Primary Key)
- `user_id` (UUID, Foreign Key ke `users`)
- `order_id` (String, ID Unik untuk Payment Gateway)
- `amount` (Integer, nominal pembayaran)
- `status` (Enum: 'PENDING', 'SUCCESS', 'FAILED', 'EXPIRED')
- `valid_until` (Timestamp, batas akhir masa aktif langganan)
- `created_at` (Timestamp)

*(Catatan: Kita tidak membuat tabel `room_members` untuk melacak siapa yang online, karena ini akan ditangani otomatis secara *in-memory* oleh **Supabase Presence**).*
