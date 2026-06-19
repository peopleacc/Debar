-- ============================================================
-- JALANKAN SQL INI DI SUPABASE SQL EDITOR
-- Untuk fitur: Edit Profil → My Playlist (Add Playlist + Add Lagu)
-- ============================================================

-- TABEL 1: user_playlist_folders
-- Menyimpan "folder" / nama playlist milik user
CREATE TABLE IF NOT EXISTS user_playlist_folders (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    TEXT NOT NULL,           -- ID dari NextAuth session (Google/guest)
    name       TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT now(),

    -- Satu user tidak boleh punya 2 playlist dengan nama sama
    UNIQUE(user_id, name)
);

CREATE INDEX IF NOT EXISTS idx_user_playlist_folders_user_id
    ON user_playlist_folders(user_id);


-- TABEL 2: user_playlist_songs
-- Menyimpan lagu-lagu di dalam setiap folder/playlist
CREATE TABLE IF NOT EXISTS user_playlist_songs (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    playlist_id      UUID NOT NULL REFERENCES user_playlist_folders(id) ON DELETE CASCADE,
    youtube_video_id TEXT NOT NULL,
    title            TEXT NOT NULL,
    artist           TEXT DEFAULT '',
    cover_url        TEXT DEFAULT '',
    position         INTEGER DEFAULT 0,
    created_at       TIMESTAMPTZ DEFAULT now(),

    -- Satu lagu tidak boleh duplikat dalam satu playlist
    UNIQUE(playlist_id, youtube_video_id)
);

CREATE INDEX IF NOT EXISTS idx_user_playlist_songs_playlist_id
    ON user_playlist_songs(playlist_id);


-- ============================================================
-- CATATAN PENTING:
-- user_id bertipe TEXT (bukan UUID references auth.users)
-- karena NextAuth menyimpan Google user ID sebagai string
-- dan tidak selalu cocok dengan UUID di Supabase Auth.
-- ============================================================
