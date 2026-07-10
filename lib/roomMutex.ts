// Antrian mutex sederhana per-room di dalam proses Node yang sama.
// Dipakai untuk menyerialkan operasi baca-ubah-tulis pada baris `rooms` (mis. menambah
// penebak benar ke game_correct_guessers) agar dua request yang datang nyaris bersamaan
// tidak saling menimpa hasil baca satu sama lain.
const roomLocks = new Map<string, Promise<unknown>>()

export async function withRoomLock<T>(roomId: string, fn: () => Promise<T>): Promise<T> {
    const previous = roomLocks.get(roomId) ?? Promise.resolve()
    const current = previous.then(fn, fn)
    // Simpan promise ini di map (menelan error) supaya request berikutnya tetap antre
    // walaupun request sebelumnya gagal.
    roomLocks.set(
        roomId,
        current.catch(() => undefined)
    )
    return current
}
