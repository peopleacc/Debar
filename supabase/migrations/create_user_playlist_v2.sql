-- =====================================================
-- Jalankan SQL ini di Supabase SQL Editor
-- =====================================================

-- Tabel 1: Nama-nama playlist milik user
CREATE TABLE IF NOT EXISTS user_playlist_folders (
    id          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id     TEXT NOT NULL,
    name        TEXT NOT NULL,
    created_at  TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_upf_user_id ON user_playlist_folders(user_id);

-- Tabel 2: Lagu-lagu di dalam setiap playlist
CREATE TABLE IF NOT EXISTS user_playlist_songs (
    id                  UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    playlist_id         UUID NOT NULL REFERENCES user_playlist_folders(id) ON DELETE CASCADE,
    youtube_video_id    TEXT NOT NULL,
    title               TEXT NOT NULL,
    artist              TEXT DEFAULT '',
    cover_url           TEXT DEFAULT '',
    position            INTEGER DEFAULT 0,
    created_at          TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ups_playlist_id ON user_playlist_songs(playlist_id);

-- RLS
ALTER TABLE user_playlist_folders ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_playlist_songs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "allow_all_folders" ON user_playlist_folders FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "allow_all_songs"   ON user_playlist_songs   FOR ALL USING (true) WITH CHECK (true);
