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
    setCurrentTrack: (track: Track | null) => void
    setQueue: (queue: Track[]) => void
    setIsPlaying: (val: boolean) => void
    setCurrentTimestamp: (ts: number) => void
    setIsLocalMuted: (val: boolean) => void
    playNow: (index: number) => void
}

export const useRoomStore = create<RoomStore>((set, get) => ({
    currentTrack: null,
    queue: [],
    isPlaying: false,
    currentTimestamp: 0,
    isLocalMuted: false,
    setCurrentTrack: (track) => set({ currentTrack: track }),
    setQueue: (queue) => set({ queue }),
    setIsPlaying: (val) => set({ isPlaying: val }),
    setCurrentTimestamp: (ts) => set({ currentTimestamp: ts }),
    setIsLocalMuted: (val) => set({ isLocalMuted: val }),
    playNow: (index) => {
        const { queue } = get()
        if (index < 0 || index >= queue.length) return
        const selected = queue[index]
        // Hapus lagu yang dipilih dari antrian, sisanya tetap urutan lama
        const remaining = [...queue.slice(0, index), ...queue.slice(index + 1)]
        set({ currentTrack: selected, queue: remaining, isPlaying: true, currentTimestamp: 0 })
    },
}))