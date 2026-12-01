import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Play, Eye, Heart, Bookmark, Search, Plus, X, MessageCircle, Share2, Send, Video, UserRound } from 'lucide-react';
import { api } from '../lib/api.js';
import { SECTIONS, TOPICS, sectionOf, thumbOf, playSources, titleOf, fmt, ago } from './videoConfig.js';
import CreateVideoModal from './CreateVideoModal.jsx';
import './explore.css';

const TABS = [['All', null], ['Projects', 'projects'], ['Campus Moments', 'moments'], ['Educational', 'education']];
const Face = ({ u, size = '' }) => <span className={`avatar ${size}`}>{u?.avatarUrl ? <img src={u.avatarUrl} alt="" /> : <UserRound size={16} />}</span>;

/* ---------- Video viewer with comments ---------- */
function Viewer({ p, onClose, onLike, onSave, onViewed, onCommented, openProfile }) {
  const [comments, setComments] = useState(null), [text, setText] = useState(''), [err, setErr] = useState(''), [note, setNote] = useState(''), [broken, setBroken] = useState(false);
  const closeBtn = useRef(null);
  const loadComments = () => api.posts.comments(p.id).then(r => setComments(r.items || [])).catch(e => { setErr(e.message); setComments([]); });
  useEffect(() => { api.posts.view(p.id).then(() => onViewed(p.id)).catch(() => {}); loadComments(); closeBtn.current?.focus(); }, [p.id]);
  useEffect(() => { const k = e => e.key === 'Escape' && onClose(); document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k); }, []);

  const send = async e => {
    e.preventDefault();
    const t = text.trim(); if (!t) return;
    try { setErr(''); await api.posts.comment(p.id, t); setText(''); await loadComments(); onCommented(p.id); } catch (er) { setErr(er.message || 'Comment not sent.'); }
  };
  const share = async () => {
    if (!window.confirm('Share this video to your feed?')) return;
    try { await api.posts.share(p.id); setNote('Shared to your feed.'); } catch (er) { setNote(er.message || 'Could not share.'); }
  };
  return <div className="modal" role="dialog" aria-modal="true" aria-label={titleOf(p)} onClick={onClose}>
    <div className="modal-box vx-viewer" onClick={e => e.stopPropagation()}>
      <div className="vx-stage">
        {broken ? <p className="vx-broken">This video can’t be played here. <a href={p.videoUrl} target="_blank" rel="noreferrer">Open it directly</a></p>
          : <video controls autoPlay playsInline poster={thumbOf(p.videoUrl) || undefined} onError={() => setBroken(true)}>{playSources(p.videoUrl).map(s => <source key={s.src} {...s} />)}</video>}
      </div>
      <aside className="vx-side">
        <div className="vx-side-head">
          <button className="vx-creator" onClick={() => openProfile?.(p.author?.id)}><Face u={p.author} size="avatar-lg" /><span><b>{p.author?.name}</b><small>{p.author?.headline || p.author?.department || 'DIU member'} · {ago(p.createdAt)}</small></span></button>
          <button ref={closeBtn} className="icon-button" onClick={onClose} aria-label="Close video"><X size={18} /></button>
        </div>
        <p className="vx-caption-text">{p.content}</p>
        <div className="vx-stats"><span><Eye size={14} /> {fmt(p.viewCount)} views</span>{p.category && <span className="tag">{p.category}</span>}</div>
        <div className="vx-actions big">
          <button className={p.liked ? 'on like' : ''} aria-pressed={p.liked} onClick={() => onLike(p)}><Heart size={18} fill={p.liked ? 'currentColor' : 'none'} /> {fmt(p.counts.reactions)}</button>
          <button className={p.saved ? 'on' : ''} aria-pressed={p.saved} onClick={() => onSave(p)}><Bookmark size={18} fill={p.saved ? 'currentColor' : 'none'} /> {p.saved ? 'Saved' : 'Save'}</button>
          <button onClick={share}><Share2 size={18} /> Share</button>
        </div>
        {note && <p className="sub" role="status">{note}</p>}
        <h4 className="vx-ch">Comments ({p.counts.comments})</h4>
        <div className="vx-comments">
          {comments === null ? <p className="sub">Loading…</p> : comments.length ? comments.map(c => <div className="vx-comment" key={c.id}><Face u={c.author} /><span><b>{c.author?.name}</b><p>{c.content}</p></span></div>) : <p className="sub">No comments yet. Start the conversation.</p>}
        </div>
        {err && <p className="auth-err" role="alert">{err}</p>}
        <form className="comment-entry" onSubmit={send}><input value={text} onChange={e => setText(e.target.value)} maxLength={2000} placeholder="Add a comment…" aria-label="Add a comment" /><button aria-label="Send comment" disabled={!text.trim()}><Send size={16} /></button></form>
      </aside>
    </div>
  </div>;
}

/* ---------- Explore page ---------- */
export default function ExploreVideos({ openProfile }) {
  const [tab, setTab] = useState('All'), [topic, setTopic] = useState('All topics'), [sort, setSort] = useState('views'), [q, setQ] = useState('');
  const [items, setItems] = useState(null), [page, setPage] = useState(1), [more, setMore] = useState(false), [err, setErr] = useState(''), [loadingMore, setLoadingMore] = useState(false);
  const [openId, setOpenId] = useState(null), [creating, setCreating] = useState(false);

  const load = useCallback(async (p = 1) => {
    try {
      setErr('');
      const r = await api.explore({ type: 'video', topic, sort, q: q.trim() || undefined, page: p, limit: 24 });
      setItems(cur => p === 1 ? r.items : [...(cur || []), ...r.items.filter(n => !(cur || []).some(o => o.id === n.id))]);
      setPage(p); setMore(!!r.hasMore);
    } catch (e) { setErr(e.message || 'Could not load videos.'); setItems(cur => cur || []); }
  }, [topic, sort, q]);
  useEffect(() => { setItems(null); const t = setTimeout(() => load(1), q ? 300 : 0); return () => clearTimeout(t); }, [load]);

  const patch = (id, fn) => setItems(cur => cur?.map(p => p.id === id ? fn(p) : p));
  const like = async p => {
    patch(p.id, x => ({ ...x, liked: !p.liked, myReaction: p.liked ? null : 'like', counts: { ...x.counts, reactions: x.counts.reactions + (p.liked ? -1 : 1) } }));
    try { p.liked ? await api.posts.unreact(p.id) : await api.posts.react(p.id); } catch { patch(p.id, () => p); }
  };
  const save = async p => {
    patch(p.id, x => ({ ...x, saved: !p.saved }));
    try { p.saved ? await api.posts.unsave(p.id) : await api.posts.save(p.id); } catch { patch(p.id, () => p); }
  };
  const viewed = id => patch(id, x => ({ ...x, viewCount: (x.viewCount || 0) + 1 }));
  const commented = id => patch(id, x => ({ ...x, counts: { ...x.counts, comments: x.counts.comments + 1 } }));
  const onPublished = () => { setTab('All'); setTopic('All topics'); setSort('latest'); setQ(''); load(1); };

  const card = (p, big) => <article className={`card vx-card ${big ? 'big' : ''}`} key={p.id}>
    <button className="vx-thumb" onClick={() => setOpenId(p.id)} aria-label={`Play video: ${titleOf(p)}`}>
      <img src={thumbOf(p.videoUrl)} alt="" loading="lazy" onError={e => { e.currentTarget.style.visibility = 'hidden'; }} />
      <span className="vx-play"><Play size={big ? 28 : 22} fill="currentColor" /></span>
      <span className="vx-views"><Eye size={13} /> {fmt(p.viewCount)}</span>
    </button>
    <div className="vx-body">
      <b className="vx-title">{titleOf(p)}</b>
      <div className="vx-meta"><button className="vx-creator" onClick={() => openProfile?.(p.author?.id)}><Face u={p.author} /><span>{p.author?.name}</span></button><span className="sub">{ago(p.createdAt)}</span></div>
      <div className="vx-actions">
        <button className={p.liked ? 'on like' : ''} aria-pressed={p.liked} aria-label={p.liked ? 'Unlike' : 'Like'} onClick={() => like(p)}><Heart size={16} fill={p.liked ? 'currentColor' : 'none'} /> {fmt(p.counts.reactions)}</button>
        <button aria-label="Open comments" onClick={() => setOpenId(p.id)}><MessageCircle size={16} /> {fmt(p.counts.comments)}</button>
        <button className={`push ${p.saved ? 'on' : ''}`} aria-pressed={p.saved} aria-label={p.saved ? 'Remove bookmark' : 'Bookmark'} onClick={() => save(p)}><Bookmark size={16} fill={p.saved ? 'currentColor' : 'none'} /></button>
      </div>
    </div>
  </article>;

  const wanted = TABS.find(t => t[0] === tab)[1];
  const featured = items && tab === 'All' ? [...items].sort((a, b) => b.viewCount - a.viewCount).slice(0, 3) : [];
  const skip = new Set(featured.map(p => p.id));
  const current = items?.find(p => p.id === openId);

  return <>
    <div className="welcome-row"><div><h1>Explore</h1><p>Videos from students, clubs and alumni across DIU.</p></div>
      <button className="btn-primary btn-sm" onClick={() => setCreating(true)}><Video size={15} /> Upload video</button></div>
    <div className="explore-bar"><label className="searchbox page-search"><Search size={18} /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Search videos, creators or hashtags" /></label>
      <select className="sort" value={sort} onChange={e => setSort(e.target.value)} aria-label="Sort videos"><option value="views">Most viewed</option><option value="latest">Latest</option></select></div>
    <div className="feed-tabs" role="tablist">{TABS.map(([t]) => <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'selected' : ''} onClick={() => setTab(t)}>{t}</button>)}</div>
    <div className="feed-tabs" role="tablist" aria-label="Topic">{TOPICS.map(t => <button key={t} role="tab" aria-selected={topic === t} className={topic === t ? 'selected' : ''} onClick={() => setTopic(t)}>{t}</button>)}</div>
    {err && <p className="auth-err" role="alert">{err} <button className="text-link" onClick={() => load(1)}>Try again</button></p>}

    {items === null ? <div className="empty-search card"><b>Loading videos…</b></div>
      : !items.length ? <div className="empty-search card"><span className="empty-icon"><Video size={24} /></span><b>{q || topic !== 'All topics' ? 'No videos match' : 'No videos yet'}</b><span>{q || topic !== 'All topics' ? 'Try another search or topic.' : 'Be the first to share something from campus.'}</span><button className="btn-primary btn-sm" onClick={() => setCreating(true)}>Upload a video</button></div>
      : tab === 'All' ? <>
        <section><div className="section-heading"><div><h3>Featured Videos</h3><p>The most watched on DIULink</p></div></div><div className="vx-featured">{featured.map((p, i) => card(p, i === 0))}</div></section>
        {SECTIONS.map(s => { const list = items.filter(p => !skip.has(p.id) && sectionOf(p) === s.key); return list.length ? <section key={s.key}>
          <div className="section-heading"><div><h3>{s.title}</h3><p>{s.blurb}</p></div>{s.key !== 'other' && <button className="text-link" onClick={() => setTab(TABS.find(t => t[1] === s.key)[0])}>See all</button>}</div>
          <div className="vx-grid">{list.map(p => card(p))}</div></section> : null; })}
      </> : (() => { const list = items.filter(p => sectionOf(p) === wanted); return list.length ? <div className="vx-grid">{list.map(p => card(p))}</div> : <div className="empty-search card"><b>Nothing here yet</b><span>No videos in this section match your filters.</span></div>; })()}

    {more && items && <button className="btn-outline vx-more" disabled={loadingMore} onClick={async () => { setLoadingMore(true); await load(page + 1); setLoadingMore(false); }}>{loadingMore ? 'Loading…' : 'Load more videos'}</button>}
    {current && <Viewer key={current.id} p={current} onClose={() => setOpenId(null)} onLike={like} onSave={save} onViewed={viewed} onCommented={commented} openProfile={id => { setOpenId(null); openProfile?.(id); }} />}
    {creating && <CreateVideoModal onClose={() => setCreating(false)} onPublished={onPublished} />}
  </>;
}
