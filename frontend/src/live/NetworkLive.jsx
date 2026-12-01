import React, { useCallback, useEffect, useState } from 'react';
import { Users, X, Search } from 'lucide-react';
import { api } from '../lib/api.js';
import { Avatar, setChatTarget, useSocketEvent } from './shared.jsx';

const sub = u => u.headline || `${u.role === 'alumni' ? 'Alumni' : u.department || 'Student'} · DIU`;
const TABS = ['Connections', 'Requests', 'Sent', 'Everyone'];
const EMPTY = { Connections: ['No connections yet', 'Accept a request or find people in Everyone.'], Requests: ['No pending requests', 'When someone wants to connect, they appear here instantly.'], Sent: ['No sent requests', 'Requests you send will wait here until they respond.'], Everyone: ['No members found', 'Try a different search.'] };

export default function NetworkLive({ socket, openProfile, go }) {
  const [tab, setTab] = useState('Connections'), [items, setItems] = useState(null), [q, setQ] = useState(''), [err, setErr] = useState('');
  const [counts, setCounts] = useState({ Connections: 0, Requests: 0, Sent: 0 });

  const refresh = useCallback(async silent => {
    if (!silent) setItems(null);
    try {
      setErr('');
      const [c, r, s] = await Promise.all([api.connections.list(), api.connections.requests(), api.connections.sent()]);
      setCounts({ Connections: c.items.length, Requests: r.items.length, Sent: s.items.length });
      setItems(tab === 'Connections' ? c.items : tab === 'Requests' ? r.items : tab === 'Sent' ? s.items : (await api.users.list(q ? { q } : {})).items);
    } catch (e) { setErr(e.message || 'Could not load your network.'); if (!silent) setItems([]); }
  }, [tab, q]);

  useEffect(() => { const t = setTimeout(() => refresh(false), tab === 'Everyone' && q ? 300 : 0); return () => clearTimeout(t); }, [tab, q]);
  // Live: refresh the moment a connection notification arrives; also on tab focus and every 30s as a safety net.
  useSocketEvent(socket, 'notification:new', n => { if (/^connection_/.test(n.type)) refresh(true); });
  useEffect(() => {
    const tick = () => document.visibilityState === 'visible' && refresh(true);
    const id = setInterval(tick, 30000); window.addEventListener('focus', tick);
    return () => { clearInterval(id); window.removeEventListener('focus', tick); };
  }, [refresh]);

  const act = async fn => { try { await fn(); refresh(true); } catch (e) { setErr(e.message); } };
  const message = u => { setChatTarget(u); go('Messages'); };
  const status = { none: ['Connect', 'btn-primary'], pending_sent: ['Request sent', 'btn-outline'], pending_received: ['Accept', 'btn-primary'], connected: ['Connected', 'btn-outline'] };

  return <>
    <div className="welcome-row"><div><h1>My network</h1><p>{counts.Requests ? `${counts.Requests} ${counts.Requests === 1 ? 'person wants' : 'people want'} to connect with you.` : 'Find and connect with everyone on DIULink.'}</p></div></div>
    <div className="feed-tabs" role="tablist">{TABS.map(t => <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'selected' : ''} onClick={() => setTab(t)}>{t}{t !== 'Everyone' && counts[t] > 0 && <span className={`tab-count ${t === 'Requests' ? 'hot' : ''}`}>{counts[t]}</span>}</button>)}</div>
    {tab === 'Everyone' && <label className="searchbox page-search"><Search size={18} /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Search by name, headline, company…" /></label>}
    {err && <p className="auth-err" role="alert">{err} <button className="text-link" onClick={() => refresh(false)}>Try again</button></p>}
    {items === null ? <div className="empty-search card"><b>Loading…</b></div>
      : items.length ? <div className="card list">{items.map(it => {
        const u = tab === 'Requests' || tab === 'Sent' ? it.user : it;
        return <div className="row" key={`${tab}-${it.requestId || u.id}`}>
          <button className="row-avatar-btn" onClick={() => openProfile(u.id)} aria-label={`Open ${u.name}'s profile`}><Avatar user={u} /></button>
          <span className="row-main link" onClick={() => openProfile(u.id)}><b>{u.name}</b><span className="sub">{sub(u)}{it.mutualConnections ? ` · ${it.mutualConnections} mutual` : ''}</span></span>
          <span className="row-actions">
            {tab === 'Requests' && <><button className="icon-button" aria-label={`Ignore ${u.name}`} onClick={() => act(() => api.connections.ignore(it.requestId))}><X size={18} /></button><button className="btn-primary btn-sm" onClick={() => act(() => api.connections.accept(it.requestId))}>Accept</button></>}
            {tab === 'Sent' && <button className="btn-outline btn-sm" onClick={() => act(() => api.connections.ignore(it.requestId))}>Cancel request</button>}
            {tab === 'Connections' && <><button className="btn-primary btn-sm" onClick={() => message(u)}>Message</button><button className="btn-outline btn-sm" onClick={() => window.confirm(`Remove ${u.name} from your connections?`) && act(() => api.connections.remove(u.id))}>Remove</button></>}
            {tab === 'Everyone' && (it.connectionStatus === 'connected' ? <button className="btn-primary btn-sm" onClick={() => message(u)}>Message</button>
              : <button className={`${status[it.connectionStatus]?.[1] || 'btn-primary'} btn-sm`} disabled={it.connectionStatus === 'pending_sent'} onClick={() => act(() => api.connections.request(u.id))}>{status[it.connectionStatus]?.[0] || 'Connect'}</button>)}
          </span></div>;
      })}</div>
        : <div className="empty-search card"><Users size={23} /><b>{EMPTY[tab][0]}</b><span>{EMPTY[tab][1]}</span></div>}
  </>;
}
