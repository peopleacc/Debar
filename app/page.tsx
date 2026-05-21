import Link from "next/link";

export default function Home() {
  return (
    <div className="landing-page">
      {/* ===== NAVBAR ===== */}
      <nav className="landing-nav">
        <div className="logo">
          <span className="icon">🎵</span>
          <span>Debar</span>
        </div>
        <div className="nav-links">
          <a href="#features">Fitur</a>
          <a href="#how-it-works">Cara Kerja</a>
          <Link href="/login" className="btn-login-nav">
            Masuk
          </Link>
        </div>
      </nav>

      {/* ===== HERO SECTION ===== */}
      <section className="hero-section">
        {/* Background Orbs */}
        <div className="hero-bg-orb orb-1" />
        <div className="hero-bg-orb orb-2" />
        <div className="hero-bg-orb orb-3" />

        <div className="hero-badge">
          <span>🎧</span>
          <span>Gratis untuk semua orang</span>
        </div>

        <h1 className="hero-title">
          Dengarkan Musik{" "}
          <span className="gradient-text">Bersama Teman</span>
        </h1>

        <p className="hero-subtitle">
          Buat room, undang teman, pilih lagu — dan nikmati pengalaman
          mendengarkan musik secara real-time bersama-sama. Tanpa perlu akun
          Spotify Premium.
        </p>

        <div className="hero-buttons">
          <Link href="/login" className="btn-primary">
            🎶 Mulai Dengarkan
          </Link>
          <a href="#features" className="btn-secondary">
            Pelajari Lebih Lanjut
          </a>
        </div>

        {/* Equalizer Animation */}
        <div className="equalizer">
          <div className="bar" />
          <div className="bar" />
          <div className="bar" />
          <div className="bar" />
          <div className="bar" />
        </div>
      </section>

      {/* ===== FEATURES SECTION ===== */}
      <section className="features-section" id="features">
        <p className="section-label">Fitur Unggulan</p>
        <h2 className="section-title">
          Semua yang kamu butuhkan untuk party musik virtual
        </h2>

        <div className="features-grid">
          <div className="feature-card">
            <div className="icon-wrapper green">🔍</div>
            <h3>Cari Lagu Langsung</h3>
            <p>
              Ketik judul lagu di search bar dan langsung temukan jutaan lagu
              dari YouTube. Tambahkan ke antrean dengan satu klik.
            </p>
          </div>

          <div className="feature-card">
            <div className="icon-wrapper purple">🔗</div>
            <h3>Import Playlist Spotify</h3>
            <p>
              Punya playlist Spotify favorit? Cukup paste link-nya dan semua
              lagunya otomatis masuk ke antrean room kamu.
            </p>
          </div>

          <div className="feature-card">
            <div className="icon-wrapper pink">🎧</div>
            <h3>Sinkron Real-time</h3>
            <p>
              Semua orang di room mendengar lagu yang sama di detik yang sama.
              Powered by WebSocket untuk pengalaman tanpa jeda.
            </p>
          </div>

          <div className="feature-card">
            <div className="icon-wrapper green">💬</div>
            <h3>Live Chat</h3>
            <p>
              Ngobrol bareng teman sambil dengerin lagu favorit. Diskusi,
              request lagu, atau sekadar vibing bersama.
            </p>
          </div>

          <div className="feature-card">
            <div className="icon-wrapper purple">🎤</div>
            <h3>Mode Karaoke</h3>
            <p>
              Nyanyikan lagu favorit bersama teman-temanmu dengan lirik yang
              tampil di layar secara sinkron.
            </p>
          </div>

          <div className="feature-card">
            <div className="icon-wrapper pink">🏆</div>
            <h3>Tebak Lagu</h3>
            <p>
              Mainkan minigame tebak lagu bareng teman! Dengarkan potongan lagu
              dan tebak judulnya secepat mungkin.
            </p>
          </div>
        </div>
      </section>

      {/* ===== HOW IT WORKS ===== */}
      <section className="how-section" id="how-it-works">
        <p className="section-label">Cara Kerja</p>
        <h2 className="section-title">Mulai dalam 3 langkah mudah</h2>

        <div className="steps-container">
          <div className="step-item">
            <div className="step-number">1</div>
            <div className="step-content">
              <h4>Masuk & Buat Room</h4>
              <p>
                Login dengan akun Google kamu, lalu klik &ldquo;Buat Room
                Baru&rdquo;. Kamu akan mendapatkan kode unik 6 digit untuk
                dibagikan ke teman-temanmu.
              </p>
            </div>
          </div>

          <div className="step-item">
            <div className="step-number">2</div>
            <div className="step-content">
              <h4>Undang Teman & Pilih Lagu</h4>
              <p>
                Bagikan kode room ke teman. Cari lagu dari YouTube atau paste
                link playlist Spotify, dan susun antrean lagu bersama.
              </p>
            </div>
          </div>

          <div className="step-item">
            <div className="step-number">3</div>
            <div className="step-content">
              <h4>Nikmati Bersama!</h4>
              <p>
                Tekan play — semua orang di room akan mendengar lagu yang sama
                secara sinkron. Chat, karaoke, atau mainkan tebak lagu!
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ===== CTA SECTION ===== */}
      <section className="cta-section">
        <div className="cta-box">
          <h2>Siap untuk party musik virtual? 🎉</h2>
          <p>
            Bergabunglah dengan ribuan pengguna yang sudah menikmati pengalaman
            mendengarkan musik bersama. Gratis, tanpa batas.
          </p>
          <Link href="/login" className="btn-primary">
            🎶 Mulai Sekarang — Gratis!
          </Link>
        </div>
      </section>

      {/* ===== FOOTER ===== */}
      <footer className="landing-footer">
        <span>© 2026 Debar — Denger Bareng. All rights reserved.</span>
        <div className="footer-links">
          <a href="#">Tentang</a>
          <a href="#">Privasi</a>
          <a href="#">Kontak</a>
        </div>
      </footer>
    </div>
  );
}
