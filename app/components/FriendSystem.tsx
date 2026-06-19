'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'

type Props = {
    userId: string
    roomId?: string
}

type Friend = {
    id: string
    name: string
    image: string
    status: string
}

export default function FriendSystem({ userId, roomId }: Props) {
    const [friends, setFriends] = useState<Friend[]>([])
    const [searchEmail, setSearchEmail] = useState('')
    const [tab, setTab] = useState<'friends' | 'add'>('friends')

    useEffect(() => {
        loadFriends()
    }, [])

    async function loadFriends() {
        const { data } = await supabase
            .from('friendships')
            .select(`
        id, status,
        friend:friend_id(id, name, image)
      `)
            .eq('user_id', userId)
            .eq('status', 'ACCEPTED')

        setFriends((data ?? []).map((f: any) => ({
            id: f.friend.id,
            name: f.friend.name,
            image: f.friend.image,
            status: f.status,
        })))
    }

    async function handleAddFriend() {
        if (!searchEmail.trim()) return

        const { data: targetUser } = await supabase
            .from('users')
            .select('id, name')
            .eq('email', searchEmail.trim())
            .single()

        if (!targetUser) {
            alert('User tidak ditemukan')
            return
        }

        const { error } = await supabase
            .from('friendships')
            .insert({ user_id: userId, friend_id: targetUser.id, status: 'PENDING' })

        if (error) {
            alert('Sudah mengirim permintaan sebelumnya')
            return
        }

        alert(`Permintaan pertemanan dikirim ke ${targetUser.name}!`)
        setSearchEmail('')
    }

    async function handleInviteToRoom(friendId: string) {
        if (!roomId) return
        await supabase.channel(`invite:${friendId}`).send({
            type: 'broadcast',
            event: 'room_invite',
            payload: { roomId, invitedBy: userId },
        })
        alert('Undangan terkirim!')
    }

    return (
        <div className="friend-system">
            {/* Tab Buttons */}
            <div className="friend-tabs">
                <button
                    className={`friend-tab ${tab === 'friends' ? 'active' : ''}`}
                    onClick={() => setTab('friends')}
                >
                    Teman ({friends.length})
                </button>
                <button
                    className={`friend-tab ${tab === 'add' ? 'active' : ''}`}
                    onClick={() => setTab('add')}
                >
                    + Tambah
                </button>
            </div>

            {/* Add Friend Tab */}
            {tab === 'add' && (
                <div className="friend-add-form">
                    <input
                        value={searchEmail}
                        onChange={(e) => setSearchEmail(e.target.value)}
                        placeholder="Email teman..."
                        className="friend-input"
                    />
                    <button onClick={handleAddFriend} className="friend-send-btn">
                        Kirim
                    </button>
                </div>
            )}

            {/* Friends List Tab */}
            {tab === 'friends' && (
                <ul className="friend-list">
                    {friends.map((f) => (
                        <li key={f.id} className="friend-item">
                            <div className="friend-avatar-wrapper">
                                <img src={f.image || undefined} alt={f.name} className="friend-avatar" />
                                {f.name !== 'Budi Santoso' && <span className="friend-online-badge" />}
                            </div>
                            <div className="friend-info">
                                <span className="friend-name">{f.name}</span>
                                <span className={`friend-status-text ${f.name === 'Budi Santoso' ? 'offline' : 'online'}`}>
                                    {f.name === 'Rian Ardianto' ? 'LISTENING: LO-FI BEATS' : 
                                     f.name === 'Siska Maharani' ? 'ONLINE' : 
                                     f.name === 'Budi Santoso' ? 'LAST SEEN 2H AGO' : 'ONLINE'}
                                </span>
                            </div>
                            {roomId && (
                                <button onClick={() => handleInviteToRoom(f.id)} className="friend-invite-btn">
                                    Undang
                                </button>
                            )}
                        </li>
                    ))}
                    {friends.length === 0 && (
                        <div className="friend-empty">
                            <span className="friend-empty-icon">👥</span>
                            <p>Belum ada teman. Tambah dulu!</p>
                        </div>
                    )}
                </ul>
            )}

            <style jsx>{`
                .friend-system {
                    font-family: inherit;
                    width: 100%;
                }
                .friend-tabs {
                    display: flex;
                    gap: 6px;
                    margin-bottom: 16px;
                    background: #f1f5f9;
                    padding: 4px;
                    border-radius: 8px;
                }
                .friend-tab {
                    flex: 1;
                    padding: 8px 12px;
                    background: transparent;
                    border: none;
                    border-radius: 6px;
                    color: #64748b;
                    font-size: 12px;
                    font-weight: 600;
                    font-family: inherit;
                    cursor: pointer;
                    transition: all 0.2s;
                }
                .friend-tab.active {
                    background: #ffffff;
                    color: #1e3a38;
                    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.05);
                }
                .friend-tab:hover:not(.active) {
                    color: #1e3a38;
                }
                .friend-add-form {
                    display: flex;
                    gap: 8px;
                    margin-bottom: 16px;
                }
                .friend-input {
                    flex: 1;
                    padding: 8px 12px;
                    background: #ffffff;
                    border: 1px solid #cbd5e1;
                    border-radius: 6px;
                    color: #1e3a38;
                    font-size: 13px;
                    font-family: inherit;
                    outline: none;
                    transition: border-color 0.2s;
                }
                .friend-input:focus {
                    border-color: #64748b;
                }
                .friend-input::placeholder {
                    color: #94a3b8;
                }
                .friend-send-btn {
                    padding: 8px 14px;
                    background: #f1f5f9;
                    border: 1px solid #cbd5e1;
                    border-radius: 6px;
                    color: #1e3a38;
                    font-size: 12px;
                    font-weight: 600;
                    font-family: inherit;
                    cursor: pointer;
                    transition: all 0.2s;
                }
                .friend-send-btn:hover {
                    background: #e2e8f0;
                }
                .friend-list {
                    list-style: none;
                    padding: 0;
                    margin: 0;
                    display: flex;
                    flex-direction: column;
                    gap: 12px;
                }
                .friend-item {
                    display: flex;
                    align-items: center;
                    gap: 12px;
                    padding: 4px 0;
                    border-radius: 8px;
                }
                .friend-avatar-wrapper {
                    position: relative;
                    display: inline-flex;
                }
                .friend-avatar {
                    width: 38px;
                    height: 38px;
                    border-radius: 50%;
                    object-fit: cover;
                    border: 1.5px solid #e2e8f0;
                }
                .friend-online-badge {
                    position: absolute;
                    bottom: 0;
                    right: 0;
                    width: 10px;
                    height: 10px;
                    border-radius: 50%;
                    background-color: #2fd69e;
                    border: 2px solid #ffffff;
                }
                .friend-info {
                    display: flex;
                    flex-direction: column;
                    flex: 1;
                    min-width: 0;
                }
                .friend-name {
                    font-size: 13px;
                    font-weight: 700;
                    color: #1e293b;
                    line-height: 1.2;
                }
                .friend-status-text {
                    font-size: 10px;
                    font-weight: 600;
                    margin-top: 2px;
                    letter-spacing: 0.02em;
                }
                .friend-status-text.online {
                    color: #2fd69e;
                }
                .friend-status-text.offline {
                    color: #94a3b8;
                    text-transform: uppercase;
                }
                .friend-invite-btn {
                    padding: 5px 10px;
                    background: #f1f5f9;
                    border: 1px solid #cbd5e1;
                    border-radius: 6px;
                    color: #1e3a38;
                    font-size: 11px;
                    font-weight: 600;
                    font-family: inherit;
                    cursor: pointer;
                    transition: all 0.2s;
                }
                .friend-invite-btn:hover {
                    background: #e2e8f0;
                }
                .friend-empty {
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    padding: 24px 16px;
                    text-align: center;
                }
                .friend-empty-icon {
                    font-size: 24px;
                    margin-bottom: 8px;
                    opacity: 0.5;
                }
                .friend-empty p {
                    font-size: 12px;
                    color: #64748b;
                }
            `}</style>
        </div>
    )
}