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
                            <img src={f.image} alt={f.name} className="friend-avatar" />
                            <span className="friend-name">{f.name}</span>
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
                }
                .friend-tabs {
                    display: flex;
                    gap: 4px;
                    margin-bottom: 16px;
                    background: rgba(255, 255, 255, 0.03);
                    padding: 4px;
                    border-radius: 10px;
                }
                .friend-tab {
                    flex: 1;
                    padding: 8px 12px;
                    background: transparent;
                    border: none;
                    border-radius: 8px;
                    color: #777;
                    font-size: 13px;
                    font-weight: 600;
                    font-family: inherit;
                    cursor: pointer;
                    transition: all 0.2s;
                }
                .friend-tab.active {
                    background: rgba(86, 130, 177, 0.12);
                    color: #5682B1;
                }
                .friend-tab:hover:not(.active) {
                    color: #aaa;
                }
                .friend-add-form {
                    display: flex;
                    gap: 8px;
                }
                .friend-input {
                    flex: 1;
                    padding: 10px 14px;
                    background: #111;
                    border: 1.5px solid rgba(86, 130, 177, 0.15);
                    border-radius: 10px;
                    color: #fff;
                    font-size: 13px;
                    font-family: inherit;
                    outline: none;
                    transition: border-color 0.3s;
                }
                .friend-input:focus {
                    border-color: #5682B1;
                }
                .friend-input::placeholder {
                    color: #555;
                }
                .friend-send-btn {
                    padding: 10px 16px;
                    background: rgba(86, 130, 177, 0.15);
                    border: 1px solid rgba(86, 130, 177, 0.25);
                    border-radius: 10px;
                    color: #5682B1;
                    font-size: 13px;
                    font-weight: 600;
                    font-family: inherit;
                    cursor: pointer;
                    transition: all 0.2s;
                }
                .friend-send-btn:hover {
                    background: rgba(86, 130, 177, 0.25);
                }
                .friend-list {
                    list-style: none;
                    padding: 0;
                    margin: 0;
                    display: flex;
                    flex-direction: column;
                    gap: 4px;
                }
                .friend-item {
                    display: flex;
                    align-items: center;
                    gap: 10px;
                    padding: 10px 12px;
                    border-radius: 10px;
                    transition: background 0.2s;
                }
                .friend-item:hover {
                    background: rgba(86, 130, 177, 0.05);
                }
                .friend-avatar {
                    width: 36px;
                    height: 36px;
                    border-radius: 50%;
                    object-fit: cover;
                    border: 2px solid rgba(86, 130, 177, 0.2);
                }
                .friend-name {
                    flex: 1;
                    font-size: 14px;
                    font-weight: 500;
                    color: #ddd;
                }
                .friend-invite-btn {
                    padding: 5px 12px;
                    background: rgba(86, 130, 177, 0.1);
                    border: 1px solid rgba(86, 130, 177, 0.2);
                    border-radius: 6px;
                    color: #5682B1;
                    font-size: 12px;
                    font-weight: 600;
                    font-family: inherit;
                    cursor: pointer;
                    transition: all 0.2s;
                }
                .friend-invite-btn:hover {
                    background: rgba(86, 130, 177, 0.2);
                }
                .friend-empty {
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    padding: 32px 16px;
                    text-align: center;
                }
                .friend-empty-icon {
                    font-size: 32px;
                    margin-bottom: 8px;
                    opacity: 0.5;
                }
                .friend-empty p {
                    font-size: 13px;
                    color: #666;
                }
            `}</style>
        </div>
    )
}