import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, Send, Search, Plus, X } from 'lucide-react';
import { api, sendMessage, setTyping as emitTyping } from '../lib/api.js';
import { Avatar, clock, takeChatTarget, useSocketEvent } from './shared.jsx';

const sub = u => u.headline || `${u.role === 'alumni' ? 'Alumni' : u.department || 'Student'} · DIU`;

function Picker({ me, onPick, onClose }) {
  const [q, setQ] = useState(''), [items, setItems] = useState(null), [err, setErr] = useState('');
  useEffect(() => {
    const t = setTimeout(async () => {
      try { setErr(''); const r = q.trim() ? await api.users.list({ q: q.trim() }) : await api.connections.list(); setItems(r.items.filter(u => u.id !== me.id)); }
      catch (e) { setErr(e.message); setItems([]); }
    }, q ? 250 : 0);
    return () => clearTimeout(t);
  }, [q]);
  useEffect(() => { const k = e => e.key === 'Escape' && onClose(); document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k); }, []);
  return <div className="modal" role="dialog" aria-modal="true" aria-label="New chat" onClick={onClose}><div className="modal-box pick-box" onClick={e => e.stopPropagation()}>
    <div className="modal-head"><b>New chat</b><button className="icon-button" onClick={onClose} aria-label="Close"><X size={18} /></button></div>
    <label className="searchbox page-search pick-search"><Search size={18} /><input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Search anyone on DIULink" /></label>
    {err && <p className="auth-err">{err}</p>}
    <div className="pick-list">{items === null ? <p className="sub pad">Loading…</p> : items.length ? items.map(u => <button key={u.id} className="chat-row" onClick={() => onPick(u)}><Avatar user={u} /><span><b>{u.name}</b><small>{sub(u)}</small></span></button>)
      : <p className="sub pad">{q ? 'No one found.' : 'No connections yet. Search for anyone above to say hi.'}</p>}</div>
  </div></div>;
}

export default function LiveMessages({ socket, me }) {
  const [convs, setConvs] = useState(null), [active, setActive] = useState(null), [msgs, setMsgs] = useState([]), [other, setOther] = useState(null);
  const [draft, setDraft] = useState(''), [q, setQ] = useState(''), [show, setShow] = useState(false), [isTyping, setIsTyping] = useState(false);
  const [err, setErr] = useState(''), [picker, setPicker] = useState(false), [sending, setSending] = useState(false);
  const activeRef = useRef(null), convsRef = useRef(null), box = useRef(null), typingGate = useRef(null), typingOff = useRef(null), stopTimer = useRef(null);
  activeRef.current = active; convsRef.current = convs;

  const loadConvs = useCallback(async () => {
    try {
      const r = await api.messages.conversations();
      setConvs(prev => [...(prev || []).filter(c => !c.lastMessage && !r.items.some(x => x.id === c.id)), ...r.items]); // keep empty "new chat" drafts
    } catch (e) { setErr(e.message); setConvs(prev => prev || []); }
  }, []);

  const select = useCallback(async id => {
    setActive(id); activeRef.current = id; setShow(true); setMsgs([]); setIsTyping(false); setErr('');
    try {
      const r = await api.messages.history(id, { limit: 50 });
      if (activeRef.current !== id) return;
      setMsgs(r.items); setOther(r.otherUser);
      if (r.items.some(m => m.senderId !== me.id)) api.messages.read(id).catch(() => {});
      setConvs(cs => cs?.map(c => c.id === id ? { ...c, unread: 0 } : c));
    } catch (e) { setErr(e.message); }
  }, [me.id]);

  const openWith = useCallback(async u => {
    try {
      const { conversationId } = await api.messages.open(u.id);
      setConvs(cs => cs?.some(c => c.id === conversationId) ? cs : [{ id: conversationId, user: u, unread: 0, online: false, lastMessage: null }, ...(cs || [])]);
      setPicker(false); select(conversationId);
    } catch (e) { setErr(e.message); }
  }, [select]);

  useEffect(() => { loadConvs(); const t = takeChatTarget(); if (t) openWith(t); }, []);
  useEffect(() => { if (box.current) box.current.scrollTop = box.current.scrollHeight; }, [msgs, isTyping, active]);

  /* ----- live events ----- */
  useSocketEvent(socket, 'message:new', m => {
    const mine = m.senderId === me.id, here = m.conversationId === activeRef.current;
    if (here) {
      setMsgs(l => l.some(x => x.id === m.id) ? l : [...l, m]);
      if (!mine) { api.messages.read(m.conversationId).catch(() => {}); setIsTyping(false); }
    }
    if (!convsRef.current?.some(c => c.id === m.conversationId)) { loadConvs(); return; }
    setConvs(cs => {
      const upd = cs.map(c => c.id === m.conversationId ? { ...c, lastMessage: { id: m.id, content: m.content, senderId: m.senderId, createdAt: m.createdAt }, unread: !mine && !here ? c.unread + 1 : c.unread } : c);
      return [upd.find(c => c.id === m.conversationId), ...upd.filter(c => c.id !== m.conversationId)];
    });
  });
  useSocketEvent(socket, 'typing', t => {
    if (t.conversationId !== activeRef.current) return;
    setIsTyping(!!t.isTyping); clearTimeout(typingOff.current); if (t.isTyping) typingOff.current = setTimeout(() => setIsTyping(false), 4000);
  });
  useSocketEvent(socket, 'message:read', r => { if (r.conversationId === activeRef.current && r.userId !== me.id) setOther(o => o && { ...o, lastReadMessageId: r.lastReadMessageId }); });
  useSocketEvent(socket, 'presence:update', p => { setConvs(cs => cs?.map(c => c.user?.id === p.userId ? { ...c, online: p.online } : c)); setOther(o => o?.id === p.userId ? { ...o, online: p.online } : o); });
  useSocketEvent(socket, 'connect', loadConvs);

  const onType = e => {
    setDraft(e.target.value);
    if (!active) return;
    if (!typingGate.current) { emitTyping(active, true); typingGate.current = setTimeout(() => { typingGate.current = null; }, 2000); }
    clearTimeout(stopTimer.current); stopTimer.current = setTimeout(() => emitTyping(active, false), 1500);
  };
  const send = async e => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || !active || sending) return;
    setSending(true); setErr(''); setDraft(''); emitTyping(active, false);
    try { const m = await sendMessage(active, text); setMsgs(l => l.some(x => x.id === m.id) ? l : [...l, m]); }
    catch (er) { setDraft(text); setErr(er.message || 'Message not sent.'); }
    setSending(false);
  };

  const cur = convs?.find(c => c.id === active), person = other || cur?.user, online = cur?.online ?? other?.online;
  const list = (convs || []).filter(c => (c.user?.name || '').toLowerCase().includes(q.toLowerCase()));
  const lastMine = [...msgs].reverse().find(m => m.senderId === me.id);
  const seen = lastMine && other?.lastReadMessageId >= lastMine.id;

  return <>
    <div className="welcome-row"><div><h1>Messages</h1><p>Chat live with batchmates, alumni and clubs.</p></div>
      <button className="btn-primary btn-sm" onClick={() => setPicker(true)}><Plus size={15} /> New chat</button></div>
    {err && <p className="auth-err" role="alert">{err}</p>}
    <div className={`chat card ${show ? 'show-thread' : ''}`}>
      <div className="chat-list">
        <label className="searchbox page-search"><Search size={18} /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Search chats" /></label>
        {convs === null ? <p className="sub pad">Loading…</p> : list.length ? list.map(c => <button key={c.id} className={`chat-row ${c.id === active ? 'active' : ''}`} onClick={() => select(c.id)}>
          <Avatar user={c.user} /><span><b>{c.user?.name}</b><small>{c.lastMessage ? `${c.lastMessage.senderId === me.id ? 'You: ' : ''}${c.lastMessage.content}` : 'Say hello 👋'}</small></span>
          {c.unread > 0 ? <b className="unread-pill">{c.unread}</b> : c.online ? <i className="dot ok" aria-label="Online" /> : null}</button>)
          : <p className="sub pad">{q ? 'No chats match.' : 'No chats yet. Tap “New chat” to start one.'}</p>}
      </div>
      <div className="thread">
        {cur ? <>
          <div className="thread-head"><button className="icon-button thread-back" onClick={() => setShow(false)} aria-label="Back to chats"><ChevronLeft size={20} /></button>
            <Avatar user={person} size="" /><span><b>{person?.name}</b><small>{isTyping ? 'typing…' : online ? 'Active now' : person ? sub(person) : ''}</small></span></div>
          <div className="bubbles" ref={box}>
            {msgs.length === 0 && <p className="chat-empty">No messages yet. Say hello to {person?.name?.split(' ')[0]}.</p>}
            {msgs.map(m => <p key={m.id} className={`bubble ${m.senderId === me.id ? 'me' : ''}`}>{m.content}<time>{clock(m.createdAt)}</time></p>)}
            {isTyping && <p className="bubble typing" aria-label="Typing"><i /><i /><i /></p>}
            {seen && <small className="seen">Seen</small>}
          </div>
          <form className="chat-input" onSubmit={send}><input value={draft} onChange={onType} maxLength={4000} placeholder={`Message ${person?.name?.split(' ')[0] || ''}`} aria-label="Write a message" /><button className="btn-primary btn-sm" disabled={!draft.trim() || sending}><Send size={15} /> Send</button></form>
        </> : <div className="chat-empty big"><b>Your messages</b><span>Pick a chat on the left or start a new one.</span></div>}
      </div>
    </div>
    {picker && <Picker me={me} onPick={openWith} onClose={() => setPicker(false)} />}
  </>;
}
