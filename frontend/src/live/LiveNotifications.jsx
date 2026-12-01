import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Bell, Check, X } from 'lucide-react';
import { api } from '../lib/api.js';
import { Avatar, timeAgo } from './shared.jsx';

/* One small shared store so the bell and the Notifications page always show the same live data. */
let state = { items: [], unread: 0, loaded: false, toast: null };
const subs = new Set();
const set = p => { state = { ...state, ...p }; subs.forEach(f => f()); };
const useStore = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f); }, () => state);

async function load() {
  try { const r = await api.notifications.list({ limit: 30 }); set({ items: r.items, unread: r.unreadCount, loaded: true }); }
  catch { set({ loaded: true }); }
}
let bound = null, toastTimer;
const onNew = n => {
  set({ items: [n, ...state.items.filter(x => x.id !== n.id)].slice(0, 50), unread: state.unread + 1, toast: n });
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => set({ toast: null }), 5000);
};
function unbind() { if (bound) { bound.off('notification:new', onNew); bound.off('connect', load); bound = null; } }
function bind(socket) {
  if (!socket || bound === socket) return;
  unbind(); bound = socket;
  socket.on('notification:new', onNew); socket.on('connect', load); load();
}
const markRead = n => {
  if (n.isRead) return;
  set({ items: state.items.map(x => x.id === n.id ? { ...x, isRead: true } : x), unread: Math.max(0, state.unread - 1) });
  api.notifications.read(n.id).catch(() => {});
};
const markAll = () => { set({ items: state.items.map(x => ({ ...x, isRead: true })), unread: 0 }); api.notifications.readAll().catch(() => {}); };
const PAGE = { connection_request: 'My Network', connection_accepted: 'My Network', job: 'Jobs & Internships', event: 'Campus Events', club_join: 'Clubs & Communities', message: 'Messages' };
const dest = n => PAGE[n.type] || 'Home';

/* ---------- Top-bar bell (dropdown) ---------- */
export function LiveNotifBell({ socket, go }) {
  const { items, unread, toast } = useStore();
  const [open, setOpen] = useState(false), ref = useRef(null), baseTitle = useRef(document.title.replace(/^\(\d+\)\s*/, ''));
  useEffect(() => { bind(socket); }, [socket]);
  useEffect(() => () => { unbind(); set({ items: [], unread: 0, loaded: false, toast: null }); }, []);
  useEffect(() => { document.title = unread ? `(${unread}) ${baseTitle.current}` : baseTitle.current; }, [unread]);
  useEffect(() => {
    if (!open) return;
    const away = e => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const esc = e => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', away); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', esc); };
  }, [open]);
  const openItem = n => { markRead(n); setOpen(false); go(dest(n)); };
  return <div className="notif-wrap" ref={ref}>
    <button className="top-icon" aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`} aria-expanded={open} aria-haspopup="true" onClick={() => setOpen(!open)}>
      <Bell size={19} />{unread > 0 && <b className="badge">{unread > 99 ? '99+' : unread}</b>}
    </button>
    {open && <div className="notif-panel" role="dialog" aria-label="Notifications">
      <div className="np-head"><h3>Notifications</h3><button className="text-link" disabled={!unread} onClick={markAll}>Mark all read</button></div>
      <div className="np-list">{items.length ? items.slice(0, 6).map(n => <button key={n.id} className={`np-item ${n.isRead ? '' : 'unread'}`} onClick={() => openItem(n)}>
        <Avatar user={n.actor} size="" /><span><span>{n.message}</span><small>{timeAgo(n.createdAt)}</small></span>{!n.isRead && <i className="dot" />}</button>)
        : <p className="np-empty">No notifications yet. New ones appear here instantly.</p>}</div>
      <button className="np-foot" onClick={() => { setOpen(false); go('Notifications'); }}>See all notifications</button>
    </div>}
    {toast && !open && <div className="live-toast" role="status" aria-live="polite">
      <button className="live-toast-main" onClick={() => { markRead(toast); set({ toast: null }); go(dest(toast)); }}><Avatar user={toast.actor} size="" /><span>{toast.message}</span></button>
      <button className="icon-button" aria-label="Dismiss" onClick={() => set({ toast: null })}><X size={16} /></button>
    </div>}
  </div>;
}

/* ---------- Full Notifications page ---------- */
export function LiveNotificationsPage({ go }) {
  const { items, unread, loaded } = useStore();
  const [tab, setTab] = useState('All');
  useEffect(() => { load(); }, []);
  const list = tab === 'All' ? items : items.filter(x => !x.isRead);
  return <>
    <div className="welcome-row"><div><h1>Notifications</h1><p>{unread ? `${unread} new since you last checked.` : 'You’re all caught up.'}</p></div>
      <button className="btn-outline btn-sm" onClick={markAll} disabled={!unread}><Check size={15} /> Mark all as read</button></div>
    <div className="feed-tabs" role="tablist">{['All', 'Unread'].map(t => <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'selected' : ''} onClick={() => setTab(t)}>{t}</button>)}</div>
    {!loaded ? <div className="empty-search card"><b>Loading…</b></div>
      : list.length ? <div className="card list">{list.map(n => <button key={n.id} className={`row notif ${n.isRead ? '' : 'unread'}`} onClick={() => { markRead(n); go(dest(n)); }}>
        <Avatar user={n.actor} /><span className="row-main"><span>{n.message}</span><small className="sub">{timeAgo(n.createdAt)}</small></span>{!n.isRead && <i className="dot" aria-label="Unread" />}</button>)}</div>
        : <div className="empty-search card"><Bell size={23} /><b>{tab === 'Unread' ? 'Nothing unread' : 'No notifications yet'}</b><span>Reactions, comments, requests and jobs will show up here the moment they happen.</span></div>}
  </>;
}
