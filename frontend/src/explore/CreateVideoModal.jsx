import React, { useEffect, useRef, useState } from 'react';
import { Video, X, Upload } from 'lucide-react';
import { api, getToken } from '../lib/api.js';
import { CHOICES, MAX_MB, MAX_SECONDS } from './videoConfig.js';
import './explore.css';

const BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000';

// fetch() cannot report upload progress, so the file goes through XMLHttpRequest to the existing /api/upload route.
function upload(file, onProgress, ctl) {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest(), fd = new FormData();
    fd.append('file', file);
    x.open('POST', `${BASE}/api/upload?folder=posts`);
    x.setRequestHeader('Authorization', `Bearer ${getToken()}`);
    x.upload.onprogress = e => e.lengthComputable && onProgress(e.loaded / e.total);
    x.onload = () => {
      let d = null; try { d = JSON.parse(x.responseText); } catch { /* not JSON */ }
      x.status >= 200 && x.status < 300 && d?.url ? resolve(d) : reject(new Error(d?.error?.message || (x.status === 413 ? `The video is larger than ${MAX_MB} MB.` : 'Upload failed. Please try again.')));
    };
    x.onerror = () => reject(new Error('Network problem. Check your connection and try again.'));
    x.onabort = () => reject(new Error('cancelled'));
    ctl.abort = () => x.abort();
    x.send(fd);
  });
}
const readDuration = url => new Promise(res => {
  const v = document.createElement('video');
  v.preload = 'metadata'; v.onloadedmetadata = () => res(Number.isFinite(v.duration) ? v.duration : null); v.onerror = () => res(null); v.src = url;
});
const parseTags = raw => [...new Set(raw.split(/[\s,]+/).map(t => t.replace(/^#/, '')).filter(t => /^[\p{L}\p{N}_]{2,50}$/u.test(t)))].slice(0, 5);

export default function CreateVideoModal({ onClose, onPublished }) {
  const [file, setFile] = useState(null), [preview, setPreview] = useState(''), [duration, setDuration] = useState(null);
  const [caption, setCaption] = useState(''), [choice, setChoice] = useState(CHOICES[0]), [tags, setTags] = useState('');
  const [progress, setProgress] = useState(0), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const ctl = useRef({}), input = useRef(null);

  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);
  const close = () => { if (busy && !window.confirm('Cancel this upload?')) return; ctl.current.abort?.(); onClose(); };
  useEffect(() => { const k = e => e.key === 'Escape' && close(); document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k); });

  const pick = async f => {
    setError('');
    if (!f) return;
    if (!(['video/mp4', 'video/quicktime'].includes(f.type) || /\.(mp4|mov)$/i.test(f.name))) return setError('Choose an MP4 or MOV video.');
    if (f.size > MAX_MB * 1048576) return setError(`That video is ${Math.round(f.size / 1048576)} MB. The limit is ${MAX_MB} MB.`);
    const url = URL.createObjectURL(f), d = await readDuration(url);
    if (d && d > MAX_SECONDS) { URL.revokeObjectURL(url); return setError(`That video is ${Math.round(d)} seconds long. The limit is ${MAX_SECONDS} seconds.`); }
    setFile(f); setPreview(url); setDuration(d);
  };

  const publish = async e => {
    e.preventDefault();
    if (!file || !caption.trim() || busy) return;
    setBusy(true); setError(''); setProgress(0);
    try {
      const up = await upload(file, setProgress, ctl.current);
      if (up.type !== 'video') throw new Error('That file was not accepted as a video.');
      const all = [...new Set([...(choice.tag ? [choice.tag] : []), ...parseTags(tags)])];
      const content = caption.trim() + (all.length ? `\n\n${all.map(t => `#${t}`).join(' ')}` : '');
      const r = await api.posts.create({ content, kind: choice.kind, category: choice.category, videoUrl: up.url });
      onPublished?.(r?.post); onClose();
    } catch (err) { if (err.message !== 'cancelled') setError(err.message || 'Could not publish. Please try again.'); setBusy(false); }
  };

  const pct = Math.round(progress * 100);
  return <div className="modal" role="dialog" aria-modal="true" aria-label="Create video post" onClick={close}>
    <form className="modal-box vx-create" onClick={e => e.stopPropagation()} onSubmit={publish}>
      <div className="modal-head"><div><b>Create post</b><span className="sub">Share a short video with DIU</span></div><button type="button" className="icon-button" onClick={close} aria-label="Close"><X size={18} /></button></div>
      <div className="vx-form">
        {file ? <div className="vx-preview"><video src={preview} controls muted playsInline /><button type="button" className="btn-outline btn-sm" disabled={busy} onClick={() => { setFile(null); setPreview(''); }}>Choose a different video</button></div>
          : <button type="button" className="vx-drop" onClick={() => input.current.click()} onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); pick(e.dataTransfer.files[0]); }}>
            <Upload size={26} /><b>Select a video</b><span>MP4 or MOV · up to {MAX_SECONDS} seconds · up to {MAX_MB} MB</span></button>}
        <input ref={input} type="file" accept="video/mp4,video/quicktime,.mp4,.mov" hidden onChange={e => { pick(e.target.files[0]); e.target.value = ''; }} />
        {file && duration && <p className="sub">{file.name} · {Math.round(duration)} sec · {(file.size / 1048576).toFixed(1)} MB</p>}

        <label className="field"><span>Caption</span><textarea className="vx-caption" value={caption} onChange={e => setCaption(e.target.value)} maxLength={2000} placeholder="What is this video about?" disabled={busy} /></label>
        <fieldset className="vx-cats" disabled={busy}><legend>Category</legend>
          {CHOICES.map(c => <button type="button" key={c.label} aria-pressed={choice === c} className={choice === c ? 'selected' : ''} onClick={() => setChoice(c)} title={c.hint}>{c.label}</button>)}</fieldset>
        <p className="sub vx-hint">{choice.hint}</p>
        <label className="field"><span>Hashtags (optional)</span><div className="field-box"><input value={tags} onChange={e => setTags(e.target.value)} placeholder="react, hackathon, tutorial" disabled={busy} /></div></label>

        {busy && <div className="vx-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}><i style={{ width: `${pct}%` }} /><span>{pct < 100 ? `Uploading… ${pct}%` : 'Publishing…'}</span></div>}
        {error && <p className="auth-err" role="alert">{error}</p>}
        <button className="btn-primary auth-submit" disabled={!file || !caption.trim() || busy}><Video size={17} /> {busy ? 'Please wait…' : 'Publish video'}</button>
      </div>
    </form>
  </div>;
}
