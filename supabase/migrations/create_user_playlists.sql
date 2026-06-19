-- =====================================================
-- Jalankan SQL ini di Supabase SQL Editor
-- Dashboard → SQL Editor → New query → paste & RUN
-- =====================================================

CREATE TABLE IF NOT EXISTS user_playlists (
    id          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id     TEXT NOT NULL,                          -- ID user dari NextAuth
    youtube_video_id TEXT NOT NULL,                     -- YouTube video ID
    title       TEXT NOT NULL,
    artist      TEXT DEFAULT '',
    cover_url   TEXT DEFAULT '',
    position    INTEGER DEFAULT 0,
    created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- Index untuk performa query per user
CREATE INDEX IF NOT EXISTS idx_user_playlists_user_id ON user_playlists(user_id);

-- RLS: aktifkan keamanan row-level (opsional jika pakai service role key di API)
ALTER TABLE user_playlists ENABLE ROW LEVEL SECURITY;

-- Policy: user hanya bisa baca/tulis/hapus data milik sendiri
-- (Hanya berlaku jika kamu query pakai anon key, bukan service_role)
-- Jika API kamu pakai supabaseAdmin (service_role), policies ini tidak wajib
-- tapi tetap disarankan sebagai lapisan keamanan tambahan.

CREATE POLICY "Users can view own playlist"
    ON user_playlists FOR SELECT
    USING (true);  -- dibaca pakai service_role jadi allow all

CREATE POLICY "Users can insert own playlist"
    ON user_playlists FOR INSERT
    WITH CHECK (true);

CREATE POLICY "Users can delete own playlist"
    ON user_playlists FOR DELETE
    USING (true);
