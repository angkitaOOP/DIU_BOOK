import React, { useEffect, useRef, useState } from 'react';
import { UserRound } from 'lucide-react';
import { api } from '../lib/api.js';
import './live.css';

export const Avatar = ({ user, size = 'avatar-lg' }) => (
  <span className={`avatar ${size}`}>{user?.avatarUrl ? <img src={user.avatarUrl} alt="" /> : <UserRound size={18} />}</span>
);

// Subscribe to a Socket.IO event for as long as the component is mounted.
export function useSocketEvent(socket, event, handler) {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    if (!socket) return;
    const fn = (...args) => ref.current(...args);
    socket.on(event, fn);
    return () => socket.off(event, fn);
  }, [socket, event]);
}

export const timeAgo = d => {
  const s = Math.max(0, (Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return 'Just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} hr ago`;
  if (s < 172800) return 'Yesterday';
  return new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
};
export const clock = d => new Date(d).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

// Open a chat from any page: setChatTarget(user); go('Messages');
let pendingChat = null;
export const setChatTarget = u => { pendingChat = u; };
export const takeChatTarget = () => { const u = pendingChat; pendingChat = null; return u; };

// Number of conversations with unread messages (for the top-bar badge), kept live by the socket.
export function useMsgUnread(socket, active) {
  const [n, setN] = useState(0);
  const load = () => api.messages.unreadCount().then(r => setN(r.count)).catch(() => {});
  useEffect(() => { if (socket) load(); }, [socket, active]);
  useSocketEvent(socket, 'message:new', () => { if (active !== 'Messages') load(); });
  useSocketEvent(socket, 'connect', load);
  return active === 'Messages' ? 0 : n;
}
