import { create } from 'zustand'

type Track = {
    ytVideoId: string
    title: string
    artist: string
    coverUrl: string
    id?: string
}

type RoomStore = {
    currentTrack: Track | null
    queue: Track[]
    isPlaying: boolean
    currentTimestamp: number
    isLocalMuted: boolean
    duration: number
    seekRequest: number | null
    // Playlist Batching System
    playlistVideoIds: string[]
    playlistIndex: number
    playlistStarted: boolean
    setCurrentTrack: (track: Track | null) => void
    setQueue: (queue: Track[]) => void
    setIsPlaying: (val: boolean) => void
    setCurrentTimestamp: (ts: number) => void
    setIsLocalMuted: (val: boolean) => void
    setDuration: (d: number) => void
    requestSeek: (ts: number) => void
    clearSeekRequest: () => void
    playNow: (index: number) => void
    // Playlist Batching Setters
    setPlaylistVideoIds: (ids: string[]) => void
    setPlaylistIndex: (idx: number) => void
    setPlaylistStarted: (val: boolean) => void
}

export const useRoomStore = create<RoomStore>((set, get) => ({
    currentTrack: null,
    queue: [],
    isPlaying: false,
    currentTimestamp: 0,
    isLocalMuted: false,
    duration: 0,
    seekRequest: null,
    // Playlist Batching defaults
    playlistVideoIds: [],
    playlistIndex: 0,
    playlistStarted: false,
    setCurrentTrack: (track) => set({ currentTrack: track }),
    setQueue: (queue) => set({ queue }),
    setIsPlaying: (val) => set({ isPlaying: val }),
    setCurrentTimestamp: (ts) => set({ currentTimestamp: ts }),
    setIsLocalMuted: (val) => set({ isLocalMuted: val }),
    setDuration: (d) => set({ duration: d }),
    requestSeek: (ts) => set({ seekRequest: ts, currentTimestamp: ts }),
    clearSeekRequest: () => set({ seekRequest: null }),
    playNow: (index) => {
        const { queue } = get()
        if (index < 0 || index >= queue.length) return
        const selected = queue[index]
        const remaining = [...queue.slice(0, index), ...queue.slice(index + 1)]
        set({ currentTrack: selected, queue: remaining, isPlaying: true, currentTimestamp: 0, duration: 0 })
    },
    // Playlist Batching Setters
    setPlaylistVideoIds: (ids) => set({ playlistVideoIds: ids }),
    setPlaylistIndex: (idx) => set({ playlistIndex: idx }),
    setPlaylistStarted: (val) => set({ playlistStarted: val }),
}))