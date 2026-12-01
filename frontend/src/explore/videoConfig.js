// Shared settings and helpers for the Explore video feature. No backend change is needed:
// the existing API already stores videoUrl, category, kind, hashtags and view counts on posts.

export const MAX_MB = 50;        // matches the backend upload limit (backend/src/middleware/upload.js)
export const MAX_SECONDS = 90;   // checked in the browser before uploading

// What the person picks in the upload form -> values the existing backend accepts.
// (Backend categories: Promotional, Events, Campus life, Tech, Creative, Career.)
export const CHOICES = [
  { label: 'Projects', kind: 'project', category: 'Tech', hint: 'Demos, app previews, coding work' },
  { label: 'Campus Life', kind: 'post', category: 'Campus life', hint: 'Everyday moments at DIU' },
  { label: 'Events', kind: 'post', category: 'Events', hint: 'Competitions, workshops, fests' },
  { label: 'Education', kind: 'post', category: 'Tech', tag: 'education', hint: 'Tutorials, presentations, learning tips' },
  { label: 'Creative', kind: 'post', category: 'Creative', hint: 'Design, photography, music' },
  { label: 'Promotional', kind: 'post', category: 'Promotional', hint: 'Clubs and announcements' },
];

export const SECTIONS = [
  { key: 'projects', title: 'Student Projects', blurb: 'Demos, app previews and coding tutorials' },
  { key: 'moments', title: 'Campus Moments', blurb: 'Events, competitions and workshops' },
  { key: 'education', title: 'Educational Content', blurb: 'Short tutorials, presentations and learning tips' },
  { key: 'other', title: 'More videos', blurb: 'Creative work and announcements' },
];
export const TOPICS = ['All topics', 'Promotional', 'Events', 'Campus life', 'Tech', 'Creative', 'Career'];

export const sectionOf = p => {
  if (p.kind === 'project') return 'projects';
  if ((p.tags || []).some(t => /^#(education|tutorial|learning)$/i.test(t))) return 'education';
  if (['Campus life', 'Events'].includes(p.category)) return 'moments';
  return 'other';
};

// Cloudinary builds a thumbnail from the video URL itself, so no extra database field is needed.
export const thumbOf = url => url && url.includes('/video/upload/')
  ? url.replace('/video/upload/', '/video/upload/so_1,w_720,h_450,c_fill,q_auto/').replace(/\.[a-z0-9]+(\?.*)?$/i, '.jpg')
  : null;

// MP4 version first (works in every browser, even for MOV uploads), original as fallback.
export const playSources = url => {
  const type = /\.mov$/i.test(url) ? 'video/quicktime' : /\.webm$/i.test(url) ? 'video/webm' : 'video/mp4';
  const list = [];
  if (url.includes('/video/upload/')) list.push({ src: url.replace('/video/upload/', '/video/upload/q_auto/').replace(/\.[a-z0-9]+(\?.*)?$/i, '.mp4'), type: 'video/mp4' });
  list.push({ src: url, type });
  return list;
};

export const titleOf = p => (p.content || '').split('\n')[0].replace(/#[\p{L}\p{N}_]+/gu, '').trim() || 'Untitled video';
export const fmt = n => { n = Number(n) || 0; return n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace('.0', '')}k` : n; };
export const ago = d => {
  const s = Math.max(0, (Date.now() - new Date(d).getTime()) / 1000);
  if (s < 3600) return `${Math.max(1, Math.floor(s / 60))} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} hr ago`;
  if (s < 2592000) return `${Math.floor(s / 86400)}d ago`;
  return new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
};
