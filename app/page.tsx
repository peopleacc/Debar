import Link from "next/link";
import LogoSVG from "@/app/components/LogoSVG";

export default function Home() {
  return (
    <div className="landing-page">
      {/* ===== NAVBAR ===== */}
      <nav className="landing-nav">
        <Link href="/" className="logo-link">
          <LogoSVG className="w-8 h-8 logo-icon" />
        </Link>
        <div className="nav-links">
          <a href="#discover">DISCOVER</a>
          <a href="#rooms">ROOMS</a>
          <a href="#about">ABOUT</a>
        </div>
      </nav>

      {/* ===== MAIN CONTENT ===== */}
      <main className="landing-content">
        {/* HERO CARD */}
        <section className="hero-card">
          <div className="brand-wrapper">
            <LogoSVG className="w-12 h-12 text-[#2fd69e]" />
            <span className="brand-text">ebar</span>
          </div>

          <p className="tagline">
            buat room <span className="highlight">denger bareng</span> musik sama teman
          </p>

          {/* Equalizer Visualizer */}
          <div className="visualizer-container">
            <div className="equalizer-bars">
              <div className="equalizer-bar" />
              <div className="equalizer-bar" />
              <div className="equalizer-bar" />
              <div className="equalizer-bar" />
              <div className="equalizer-bar" />
              <div className="equalizer-bar" />
              <div className="equalizer-bar" />
              <div className="equalizer-bar" />
            </div>
            <div className="visualizer-line" />
          </div>

          {/* Button */}
          <Link href="/login" className="btn-make-room">
            <svg width="10" height="12" viewBox="0 0 10 12" xmlns="http://www.w3.org/2000/svg">
              <path d="M1 11V1L9 6L1 11Z" />
            </svg>
            MAKE ROOM
          </Link>
        </section>

        {/* FEATURES GRID */}
        <section className="features-grid-landing">
          <div className="feature-card-landing">
            <div className="icon-box">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" xmlns="http://www.w3.org/2000/svg">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
            </div>
            <h3>Denger Bareng</h3>
            <p>Nikmati musik favorit bersama teman secara real-time dari mana saja.</p>
          </div>

          <div className="feature-card-landing">
            <div className="icon-box">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" xmlns="http://www.w3.org/2000/svg">
                <path d="M9 18V5l12-2v13" />
                <circle cx="6" cy="18" r="3" />
                <circle cx="18" cy="16" r="3" />
              </svg>
            </div>
            <h3>Ruang Musik</h3>
            <p>Buat atau gabung ke ruang musik dengan berbagai genre dan suasana.</p>
          </div>

          <div className="feature-card-landing">
            <div className="icon-box">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" xmlns="http://www.w3.org/2000/svg">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
            </div>
            <h3>Interaksi Live</h3>
            <p>Kirim pesan dan ekspresikan perasaanmu saat mendengarkan musik bersama.</p>
          </div>
        </section>
      </main>
    </div>
  );
}
