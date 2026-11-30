// src/components/memory/MemoryView.tsx  – rebuilt mobile-first
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useCompression } from '../../hooks/useCompression';
import { useMoods } from '../../hooks/useMoods';
import type { LinkPreview, Memory, Reply } from '../../types';
import { sanitizeHtml } from '../../utils/sanitize';
import { CreateMoodForm } from '../ui/CreateMoodForm';

// ── Link utils ────────────────────────────────────────────────────────────
function detectLink(url: string): LinkPreview {
  const yt = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  if (yt) return { url, type: 'youtube', embedId: yt[1] };
  const vm = url.match(/vimeo\.com\/(\d+)/);
  if (vm) return { url, type: 'vimeo', embedId: vm[1] };
  if (/\.(jpe?g|png|gif|webp|svg)(\?.*)?$/i.test(url)) return { url, type: 'image' };
  if (/\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(url)) return { url, type: 'video' };
  return { url, type: 'link' };
}

async function fetchOG(url: string): Promise<Partial<LinkPreview>> {
  const ctrl = new AbortController();
  // Stored so it can actually be cleared below — previously this call's
  // return value (the timer id) was discarded, so the 5s abort timer was
  // never cancelled even on a fast, successful fetch. Harmless in
  // practice (an abort() on an already-settled fetch is a no-op) but
  // sloppy; found and fixed via the RN port's fetchOG unit tests
  // (src/__tests__/fetchOG.test.ts), which caught the equivalent gap
  // there first.
  const timeoutId = setTimeout(() => ctrl.abort(), 5000);
  try {
    const res = await fetch(`https://api.allorigins.win/get?url=${encodeURIComponent(url)}`, { signal: ctrl.signal });
    const { contents: html } = await res.json();
    const title = html.match(/<title[^>]*>([^<]+)</i)?.[1]?.trim() || url;
    const image = html.match(/property="og:image"[^>]*content="([^"]+)"/i)?.[1]
      || html.match(/content="([^"]+)"[^>]*property="og:image"/i)?.[1];
    // Two attribute-order variants for each of name="description" and
    // property="og:description" — previously only the attribute-before-
    // content order was checked (matching how `image`'s check above
    // already covered both orders), so a page whose meta tag writes
    // `content="..." name="description"` (a real, common attribute-order
    // variant across different sites/CMSes) silently lost its
    // description. Found via the RN port's fetchOG unit tests.
    const description = html.match(/name="description"[^>]*content="([^"]+)"/i)?.[1]
      || html.match(/property="og:description"[^>]*content="([^"]+)"/i)?.[1]
      || html.match(/content="([^"]+)"[^>]*name="description"/i)?.[1]
      || html.match(/content="([^"]+)"[^>]*property="og:description"/i)?.[1];
    let siteName = url;
    try { siteName = new URL(url).hostname.replace('www.', ''); } catch { /* */ }
    return { title, image, description, siteName };
  } catch {
    let h = url;
    try { h = new URL(url).hostname.replace('www.', ''); } catch { /* */ }
    return { title: h };
  } finally {
    clearTimeout(timeoutId);
  }
}

// ── RichLinkCard ──────────────────────────────────────────────────────────
function RichLinkCard({ link }: { link: LinkPreview }) {
  const [embed, setEmbed] = useState(false);
  const [og, setOG] = useState<Partial<LinkPreview>>(link);
  const [ogLoaded, setOGLoaded] = useState(false);

  useEffect(() => {
    if (link.type === 'link' && !ogLoaded) {
      fetchOG(link.url).then(data => { setOG({ ...link, ...data }); setOGLoaded(true); });
    }
    // Depend on link.url (not the whole `link` object) so a re-render that
    // passes a new `link` reference with the same url doesn't re-fetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [link.url, ogLoaded]);

  if (link.type === 'image') return (
    <a href={link.url} target="_blank" rel="noopener noreferrer" className="block rounded-xl overflow-hidden border border-white/10">
      <img src={link.url} alt="" className="w-full max-h-48 object-contain bg-black/40" onError={e => (e.currentTarget.style.display='none')} />
    </a>
  );

  if (link.type === 'video') return (
    <div className="rounded-xl overflow-hidden border border-white/10 bg-black/40">
      <video src={link.url} controls className="w-full max-h-40" preload="metadata" />
    </div>
  );

  if ((link.type === 'youtube' || link.type === 'vimeo') && link.embedId) {
    const src = link.type === 'youtube'
      ? `https://www.youtube.com/embed/${link.embedId}${embed ? '?autoplay=1' : ''}`
      : `https://player.vimeo.com/video/${link.embedId}${embed ? '?autoplay=1' : ''}`;
    const thumb = link.type === 'youtube'
      ? `https://img.youtube.com/vi/${link.embedId}/hqdefault.jpg`
      : undefined;
    const brandColor = link.type === 'youtube' ? '#ff0000' : '#1ab7ea';
    const logo = link.type === 'youtube' ? '▶ YouTube' : '▶ Vimeo';

    return (
      <div className="rounded-xl overflow-hidden border border-white/10">
        {embed ? (
          <iframe src={src} className="w-full aspect-video" allow="autoplay; encrypted-media; fullscreen" allowFullScreen />
        ) : (
          <div className="relative cursor-pointer group" onClick={() => setEmbed(true)}>
            {thumb && <img src={thumb} alt="" className="w-full aspect-video object-cover" />}
            {!thumb && <div className="w-full aspect-video bg-black/60" />}
            <div className="absolute inset-0 flex items-center justify-center bg-black/20 group-hover:bg-black/10 transition">
              <div className="w-14 h-14 rounded-full flex items-center justify-center shadow-xl group-hover:scale-105 transition-transform" style={{ background: brandColor + 'cc' }}>
                <span className="text-white text-xl ml-1">▶</span>
              </div>
            </div>
            <div className="absolute bottom-0 left-0 right-0 p-3 bg-gradient-to-t from-black/80 to-transparent">
              <p className="text-white/80 text-xs font-mono truncate">{og.title || logo}</p>
              <p className="text-white/40 text-[10px] font-mono">{og.description || logo}</p>
            </div>
          </div>
        )}
      </div>
    );
  }

  // generic link
  return (
    <a href={link.url} target="_blank" rel="noopener noreferrer"
      className="block rounded-xl overflow-hidden border border-white/10 bg-white/3 hover:bg-white/6 transition"
    >
      {og.image && (
        <img src={og.image} alt="" className="w-full h-24 object-cover"
          onError={e => (e.currentTarget.style.display = 'none')} />
      )}
      <div className="p-3">
        {og.siteName && <p className="text-white/25 text-[10px] font-mono mb-0.5">{og.siteName}</p>}
        <p className="text-white/65 text-xs font-mono line-clamp-2">{og.title || link.url}</p>
        {og.description && <p className="text-white/35 text-[10px] font-mono mt-1 line-clamp-2">{og.description}</p>}
      </div>
    </a>
  );
}

// ── ReplyComposer ─────────────────────────────────────────────────────────
interface ComposerProps {
  onSubmit: (content: string, images: string[], links: LinkPreview[]) => void;
  onCancel: () => void;
  initial?: { content: string; images: string[]; links: LinkPreview[] };
  label?: string;
}
function ReplyComposer({ onSubmit, onCancel, initial, label }: ComposerProps) {
  const { t } = useTranslation();
  const [text, setText] = useState(initial?.content.replace(/<br\/?>/g, '\n') || '');
  const [images, setImages] = useState<string[]>(initial?.images || []);
  const [links, setLinks] = useState<LinkPreview[]>(initial?.links || []);
  const [linkInput, setLinkInput] = useState('');
  const [showLinkInput, setShowLinkInput] = useState(false);
  const imgRef = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => { textRef.current?.focus(); }, []);

  function addLink() {
    const url = linkInput.trim();
    if (!url) return;
    let full = url;
    if (!full.startsWith('http')) full = 'https://' + full;
    setLinks(l => [...l, detectLink(full)]);
    setLinkInput('');
    setShowLinkInput(false);
  }

  function handleImgFile(file: File) {
    const reader = new FileReader();
    reader.onload = () => setImages(imgs => [...imgs, reader.result as string]);
    reader.readAsDataURL(file);
  }

  return (
    <div className="flex flex-col gap-3">
      <label className="text-white/30 text-[10px] font-mono tracking-wider">{label || t('memoryView.whatWouldYouTell')}</label>
      <textarea
        ref={textRef}
        value={text}
        onChange={e => setText(e.target.value)}
        rows={3}
        placeholder={t('memoryView.writeToYourself')}
        className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white/80 text-sm font-mono focus:outline-none focus:border-white/25 transition resize-none placeholder:text-white/20"
      />

      {/* Image previews */}
      {images.length > 0 && (
        <div className="flex gap-2 flex-wrap">
          {images.map((img, i) => (
            <div key={i} className="relative">
              <img src={img} alt="" className="w-16 h-16 rounded-lg object-cover" />
              <button onClick={() => setImages(imgs => imgs.filter((_, j) => j !== i))}
                className="absolute -top-1 -right-1 w-4 h-4 bg-black rounded-full text-white/60 text-[9px] flex items-center justify-center border border-white/20">✕</button>
            </div>
          ))}
        </div>
      )}

      {/* Link previews */}
      {links.length > 0 && (
        <div className="flex flex-col gap-2">
          {links.map((l, i) => (
            <div key={i} className="relative">
              <RichLinkCard link={l} />
              <button onClick={() => setLinks(ls => ls.filter((_, j) => j !== i))}
                className="absolute top-2 right-2 w-5 h-5 bg-black/60 rounded-full text-white/50 text-[10px] flex items-center justify-center border border-white/20">✕</button>
            </div>
          ))}
        </div>
      )}

      {/* Link input */}
      <AnimatePresence>
        {showLinkInput && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="flex gap-2">
              <input
                type="url"
                value={linkInput}
                onChange={e => setLinkInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && addLink()}
                placeholder={t('memoryView.linkPlaceholder')}
                autoFocus
                className="flex-1 px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white/70 text-xs font-mono focus:outline-none focus:border-white/25 transition placeholder:text-white/20"
              />
              <button onClick={addLink} className="px-3 py-2 bg-white/10 rounded-lg text-white/60 text-xs font-mono hover:bg-white/15 transition">{t('memoryView.add')}</button>
              <button onClick={() => setShowLinkInput(false)} className="px-2 py-2 text-white/30 text-xs">✕</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Toolbar + actions */}
      <div className="flex items-center justify-between">
        <div className="flex gap-2">
          <input ref={imgRef} type="file" accept="image/*" className="hidden"
            onChange={e => e.target.files?.[0] && handleImgFile(e.target.files[0])} />
          <button onClick={() => imgRef.current?.click()}
            className="px-3 py-1.5 text-white/30 text-xs font-mono hover:text-white/60 hover:bg-white/5 rounded-lg transition">
            {t('memoryView.photoButton')}
          </button>
          <button onClick={() => setShowLinkInput(v => !v)}
            className="px-3 py-1.5 text-white/30 text-xs font-mono hover:text-white/60 hover:bg-white/5 rounded-lg transition">
            🔗 {t('memoryView.link')}
          </button>
        </div>
        <div className="flex gap-2">
          <button onClick={onCancel}
            className="px-4 py-2 text-white/30 text-xs font-mono hover:text-white/50 transition">
            {t('memoryView.cancel')}
          </button>
          <button
            onClick={() => { if (text.trim() || images.length || links.length) onSubmit(text.trim(), images, links); }}
            disabled={!text.trim() && !images.length && !links.length}
            className="px-4 py-2 bg-white/10 hover:bg-white/15 disabled:opacity-30 rounded-xl text-white/70 text-xs font-mono transition"
          >
            {t('memoryView.send')}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── ReplyCard ──────────────────────────────────────────────────────────────
interface ReplyCardProps {
  reply: Reply;
  allReplies: Reply[];
  onReply: (parentId: string, content: string, images: string[], links: LinkPreview[]) => void;
  onEdit: (reply: Reply) => void;
  onDelete: (replyId: string) => void;
  depth?: number;
  moodColor: string;
  maxDepth?: number;
}

function ReplyCard({ reply, allReplies, onReply, onEdit, onDelete, depth = 0, moodColor, maxDepth = 3 }: ReplyCardProps) {
  const { t } = useTranslation();
  const [showActions, setShowActions] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [showReplyInput, setShowReplyInput] = useState(false);
  const isLong = reply.content.length > 300;
  const displayContent = isLong && !expanded ? reply.content.slice(0, 280) + '...' : reply.content;
  const children = allReplies.filter(r => r.parentReplyId === reply.id);

  const canReply = (depth ?? 0) < maxDepth;

  return (
    <div className="relative" style={{ marginLeft: depth * 24 }}>
      <div className="group">
        <div className="flex gap-3 items-start">
          <div className="w-px self-stretch bg-white/10 mt-1 ml-1 flex-shrink-0" />
          <div className="flex-1 min-w-0 pb-4">
            <div className="flex items-center justify-between mb-1.5 gap-2">
              <span className="text-white/25 text-[10px] font-mono flex-shrink-0">
                {new Date(reply.timestamp).toLocaleDateString('en', { year: 'numeric', month: 'short', day: 'numeric' })}
              </span>
              <button
                onClick={() => setShowActions(v => !v)}
                className="opacity-0 group-hover:opacity-100 focus:opacity-100 w-5 h-5 flex items-center justify-center text-white/30 hover:text-white/60 transition text-xs"
              >⋯</button>
            </div>

            <AnimatePresence>
              {showActions && (
                <motion.div initial={{ opacity: 0, y: -5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -5 }}
                  className="flex gap-2 mb-2"
                >
                  <button onClick={() => { onEdit(reply); setShowActions(false); }}
                    className="px-3 py-1 bg-white/5 hover:bg-white/10 rounded-lg text-white/40 text-[10px] font-mono transition">{t('memoryView.edit')}</button>
                  <button onClick={() => onDelete(reply.id)}
                    className="px-3 py-1 bg-red-900/20 hover:bg-red-900/30 rounded-lg text-red-400/60 text-[10px] font-mono transition">{t('memoryView.delete')}</button>
                  {canReply && (
                    <button onClick={() => { setShowReplyInput(true); setShowActions(false); }}
                      className="px-3 py-1 bg-white/5 hover:bg-white/10 rounded-lg text-white/40 text-[10px] font-mono transition">{t('memoryView.reply')}</button>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            <div className="text-white/65 text-sm font-mono leading-relaxed"
              dangerouslySetInnerHTML={{ __html: sanitizeHtml(displayContent) }} />

            {isLong && (
              <button onClick={() => setExpanded(v => !v)}
                className="text-white/25 text-[10px] font-mono mt-1 hover:text-white/45 transition">
                {expanded ? t('memoryView.collapse') : t('memoryView.readMore')}
              </button>
            )}

            {reply.images && reply.images.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {reply.images.map((img, i) => (
                  <img key={i} src={img} alt="" className="w-20 h-20 rounded-lg object-cover cursor-pointer hover:opacity-80 transition"
                    onClick={() => window.open(img, '_blank')} />
                ))}
              </div>
            )}

            {reply.links && reply.links.length > 0 && (
              <div className="mt-2 flex flex-col gap-2">
                {reply.links.map((link, i) => <RichLinkCard key={i} link={link} />)}
              </div>
            )}

            {showReplyInput && canReply && (
              <div className="mt-3">
                <ReplyComposer
                  onSubmit={(content, images, links) => {
                    onReply(reply.id, content, images, links);
                    setShowReplyInput(false);
                  }}
                  onCancel={() => setShowReplyInput(false)}
                  label={t('memoryView.replyToThisReply')}
                />
              </div>
            )}

            {children.map(child => (
              <ReplyCard
                key={child.id}
                reply={child}
                allReplies={allReplies}
                onReply={onReply}
                onEdit={onEdit}
                onDelete={onDelete}
                depth={depth + 1}
                moodColor={moodColor}
                maxDepth={maxDepth}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Edit Memory Modal ─────────────────────────────────────────────────────
function EditMemoryModal({ memory, onSave, onClose }: {
  memory: Memory;
  onSave: (updates: { story: string; mood: Memory['mood']; location?: Memory['location']; photoUrl?: string; thumbnailUrl?: string }) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { allMoods, addMood, editMood, deleteMood } = useMoods();
  const [showCreateMood, setShowCreateMood] = useState(false);
  const [editingCustomMood, setEditingCustomMood] = useState<string | null>(null);
  const [story, setStory] = useState(memory.story.replace(/<br\/?>/g, '\n'));
  const [mood, setMood] = useState<Memory['mood']>(memory.mood);
  const [locationName, setLocationName] = useState(memory.location?.name || '');
  const [newPhoto, setNewPhoto] = useState<{ master: string; thumb: string } | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const { compress, progress, isCompressing } = useCompression();
  const fileRef = useRef<HTMLInputElement>(null);

  async function handlePhotoChange(file: File) {
    const result = await compress(file);
    if (!result) return;
    setNewPhoto({ master: result.masterBase64, thumb: result.thumbBase64 });
    setPreview(result.thumbBase64);
  }

  function handleSave() {
    onSave({
      story: story.trim().replace(/\n/g, '<br/>'),
      mood,
      location: locationName.trim() ? { name: locationName.trim(), lat: 0, lng: 0 } : undefined,
      ...(newPhoto ? { photoUrl: newPhoto.master, thumbnailUrl: newPhoto.thumb } : {}),
    });
    onClose();
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={e => e.target === e.currentTarget && onClose()}
    >
      <motion.div
        initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
        transition={{ type: 'spring', damping: 32, stiffness: 320 }}
        className="w-full sm:max-w-lg bg-[#0a0a0a] border border-white/10 rounded-t-2xl sm:rounded-2xl"
        style={{ maxHeight: 'calc(100dvh - 2rem)' }}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
          <span className="font-mono text-xs tracking-widest text-white/50">{t('common.edit')}</span>
          <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-full bg-white/5 hover:bg-white/10 text-white/40 text-sm transition">✕</button>
        </div>

        <div className="overflow-y-auto overscroll-contain p-5 flex flex-col gap-4" style={{ maxHeight: 'calc(100dvh - 10rem)' }}>
          {/* Photo */}
          <div>
            <label className="block text-white/35 text-[10px] font-mono tracking-wider mb-2">{t('memoryView.photo')}</label>
            <div className="flex gap-3 items-center">
              <img src={preview || memory.thumbnailUrl} alt="" className="w-16 h-16 rounded-xl object-cover flex-shrink-0 bg-white/5" />
              <div>
                <button onClick={() => fileRef.current?.click()}
                  className="px-3 py-2 bg-white/5 hover:bg-white/10 rounded-lg text-white/50 text-xs font-mono transition block">
                  {isCompressing ? `${t('addMemory.convertingToWebp')} ${Math.round(progress)}%` : t('addMemory.changePhoto')}
                </button>
                {newPhoto && <p className="text-white/25 text-[10px] font-mono mt-1">{t('memoryView.newPhotoReady')}</p>}
              </div>
              <input ref={fileRef} type="file" accept="image/*" className="hidden"
                onChange={e => e.target.files?.[0] && handlePhotoChange(e.target.files[0])} />
            </div>
          </div>

          {/* Story */}
          <div>
            <label className="block text-white/35 text-[10px] font-mono tracking-wider mb-2">{t('memoryView.story')}</label>
            <textarea value={story} onChange={e => setStory(e.target.value)} rows={4}
              className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white/80 text-sm font-mono focus:outline-none focus:border-white/25 transition resize-none" />
          </div>

          {/* Mood */}
          <div>
            <label className="block text-white/35 text-[10px] font-mono tracking-wider mb-2">{t('memoryView.mood')}</label>
            <div className="flex flex-wrap gap-2">
              {allMoods.map(m => (
                <div key={m.value} className="relative group">
                  <button onClick={() => setMood(m.value)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-mono transition border ${
                      mood === m.value ? 'text-white border-white/30 bg-white/10' : 'text-white/35 border-white/8 bg-white/3 hover:bg-white/8'
                    }`}
                    style={mood === m.value ? { borderColor: m.color + '60' } : {}}
                  >
                    {m.isCustom ? (
                      <><span>{m.emoji}</span><span>{m.label}</span></>
                    ) : (
                      <><span className="w-1.5 h-1.5 rounded-full" style={{ background: m.color }} />{t('memory.mood.' + m.value)}</>
                    )}
                  </button>
                  {m.isCustom && (
                    <div className="absolute -top-1.5 -right-1.5 flex gap-0.5 opacity-0 group-hover:opacity-100 transition">
                      <button onClick={(e) => { e.stopPropagation(); setEditingCustomMood(m.value); setShowCreateMood(true); }}
                        className="w-4 h-4 flex items-center justify-center rounded-full bg-white/20 hover:bg-white/30 text-white text-[8px]"
                      >✏️</button>
                      <button onClick={(e) => { e.stopPropagation(); if (confirm('Delete this mood?')) deleteMood(m.value); }}
                        className="w-4 h-4 flex items-center justify-center rounded-full bg-red-500/30 hover:bg-red-500/50 text-white text-[8px]"
                      >🗑️</button>
                    </div>
                  )}
                </div>
              ))}
              <button onClick={() => { setShowCreateMood(true); setEditingCustomMood(null); }}
                className="flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-mono border border-dashed border-white/15 text-white/30 hover:text-white/50 hover:border-white/30 transition"
              >+</button>
            </div>
            {showCreateMood && (
              <div className="mt-2">
                <CreateMoodForm
                  key={editingCustomMood || 'new'}
                  initial={editingCustomMood ? allMoods.find(m => m.value === editingCustomMood) : undefined}
                  onCancel={() => { setShowCreateMood(false); setEditingCustomMood(null); }}
                  onSave={(data) => {
                    if (editingCustomMood) {
                      editMood(editingCustomMood, data);
                    } else {
                      addMood(data);
                      setMood(data.label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'mood-' + Date.now().toString(36));
                    }
                    setShowCreateMood(false); setEditingCustomMood(null);
                  }}
                />
              </div>
            )}
          </div>

          {/* Location */}
          <div>
            <label className="block text-white/35 text-[10px] font-mono tracking-wider mb-2">{t('memoryView.location')} <span className="text-white/15">{t('memoryView.optional')}</span></label>
            <input type="text" value={locationName} onChange={e => setLocationName(e.target.value)}
              placeholder={t('memoryView.locationPlaceholder')}
              className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white/70 text-sm font-mono focus:outline-none focus:border-white/25 transition placeholder:text-white/20" />
          </div>
        </div>

        <div className="px-5 pb-6 pt-3 border-t border-white/5 flex gap-3">
          <button onClick={onClose} className="flex-1 py-2.5 bg-white/5 hover:bg-white/10 rounded-xl text-white/50 text-sm font-mono transition">{t('memoryView.cancel')}</button>
          <button onClick={handleSave} className="flex-1 py-2.5 bg-white/10 hover:bg-white/15 rounded-xl text-white/80 text-sm font-mono transition">{t('memoryView.save')}</button>
        </div>
      </motion.div>
    </motion.div>
  );
}

// ── Main MemoryView ───────────────────────────────────────────────────────
interface MemoryViewProps {
  memory: Memory;
  onUpdate: (id: string, updates: Partial<Pick<Memory, 'story' | 'mood' | 'location' | 'photoUrl' | 'thumbnailUrl'>>) => void;
  onDelete: (id: string) => void;
  onAddReply: (memId: string, data: { content: string; images: string[]; links: LinkPreview[]; parentReplyId?: string }) => void;
  onEditReply: (memId: string, repId: string, updates: { content: string; images: string[]; links: LinkPreview[] }) => void;
  onDeleteReply: (memId: string, repId: string) => void;
  onToast: (msg: string, type?: 'ok' | 'err') => void;
  onOpenGift: () => void;
}

export function MemoryView({ memory, onUpdate, onDelete, onAddReply, onEditReply, onDeleteReply, onToast, onOpenGift }: MemoryViewProps) {
  const { t } = useTranslation();
  const { allMoods } = useMoods();
  const [showComposer, setShowComposer] = useState(false);
  const [editingReply, setEditingReply] = useState<Reply | null>(null);
  const [showEditMemory, setShowEditMemory] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showActionsMenu, setShowActionsMenu] = useState(false);
  const [imgExpanded, setImgExpanded] = useState(false);

  const moodInfo = allMoods.find(m => m.value === memory.mood);
  const moodColor = moodInfo?.color || '#6bc577';

  const allReplies = memory.replies as Reply[];

  const handleAddReply = (content: string, images: string[], links: LinkPreview[], parentReplyId?: string) => {
    onAddReply(memory.id, { content: content.replace(/\n/g, '<br/>'), images, links, parentReplyId });
    setShowComposer(false);
    onToast(t('app.toasts.replyAdded'));
  };

  const handleReplyToReply = (parentId: string, content: string, images: string[], links: LinkPreview[]) => {
    handleAddReply(content, images, links, parentId);
  };

  function handleEditReply(content: string, images: string[], links: LinkPreview[]) {
    if (!editingReply) return;
    onEditReply(memory.id, editingReply.id, { content: content.replace(/\n/g, '<br/>'), images, links });
    setEditingReply(null);
    onToast(t('app.toasts.replyUpdated'));
  }

  function handleDeleteReply(replyId: string) {
    if (!confirm(t('memory.deleteConfirm'))) return;
    onDeleteReply(memory.id, replyId);
    onToast(t('app.toasts.replyDeleted'));
  }

  return (
    <div className="fixed inset-0 pt-12 bg-black overflow-y-auto overscroll-contain">

      {/* Photo — full width, tap to expand */}
      <div className={`relative w-full overflow-hidden cursor-pointer transition-all duration-300 ${imgExpanded ? 'max-h-screen' : 'max-h-[55vw] sm:max-h-[50vh]'}`}
        style={{ minHeight: 200 }}
        onClick={() => setImgExpanded(v => !v)}
      >
        <img src={memory.photoUrl} alt="" className="w-full h-full object-cover" style={{ minHeight: 200 }} />
        {/* Gradient to blend into content below */}
        <div className="absolute bottom-0 left-0 right-0 h-24 bg-gradient-to-t from-black to-transparent" />
        {/* Expand hint */}
        <div className="absolute bottom-2 right-3 text-white/20 text-[10px] font-mono">{imgExpanded ? t('memory.imageCollapse') : t('memory.imageExpand')}</div>
      </div>

      {/* Story + metadata */}
      <div className="px-5 pt-3 pb-2">
        <div className="flex items-center gap-2 mb-3 flex-wrap">
          <div className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: moodColor, boxShadow: `0 0 6px ${moodColor}` }} />
            <span className="text-white/40 text-[10px] font-mono">
              {moodInfo?.isCustom ? `${moodInfo.emoji} ${moodInfo.label}` : t('memory.mood.' + memory.mood)}
            </span>
          </div>
          <span className="text-white/15 text-[10px]">·</span>
          <span className="text-white/30 text-[10px] font-mono">
            {new Date(memory.dateAdded).toLocaleDateString('en', { year: 'numeric', month: 'long', day: 'numeric' })}
          </span>
          {memory.location?.name && (
            <>
              <span className="text-white/15 text-[10px]">·</span>
              <span className="text-white/30 text-[10px] font-mono">📍 {memory.location.name}</span>
            </>
          )}
        </div>

        <div className="text-white/75 text-base font-mono leading-relaxed mb-4"
          dangerouslySetInnerHTML={{ __html: sanitizeHtml(memory.story) }} />

        <div className="flex items-center gap-4 text-white/20 text-[10px] font-mono">
          <span>👁 {memory.timesViewed} {t('memory.views')}</span>
          <span>💬 {memory.replies.length} {t('memory.replyCount', { count: memory.replies.length })}</span>
        </div>
      </div>

      {/* Actions bar */}
      <div className="px-5 py-3 flex items-center gap-2 border-t border-white/5">
        <button
          onClick={() => setShowComposer(v => !v)}
          className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-white/5 hover:bg-white/10 active:bg-white/15 rounded-xl text-white/50 text-xs font-mono transition"
          style={{ boxShadow: showComposer ? `0 0 0 1px ${moodColor}40` : undefined }}
        >
          <span>✦</span> {t('memory.replyToSelf')}
        </button>
        <button
          onClick={onOpenGift}
          className="w-10 h-10 flex items-center justify-center bg-white/5 hover:bg-white/10 rounded-xl text-white/40 text-sm transition"
          title="{t('common.gift')}"
        >🎁</button>
        <button
          onClick={() => setShowActionsMenu(v => !v)}
          className="w-10 h-10 flex items-center justify-center bg-white/5 hover:bg-white/10 rounded-xl text-white/40 text-sm transition"
        >⋯</button>
      </div>

      {/* Actions dropdown */}
      <AnimatePresence>
        {showActionsMenu && (
          <motion.div initial={{ opacity: 0, y: -5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -5 }}
            className="mx-5 mt-1 bg-black/90 border border-white/10 rounded-xl overflow-hidden backdrop-blur-xl"
          >
            <button onClick={() => { setShowEditMemory(true); setShowActionsMenu(false); }}
              className="w-full text-left px-4 py-3 text-white/50 text-xs font-mono hover:bg-white/8 transition flex items-center gap-3">
              <span>✎</span> {t('common.edit')}
            </button>
            <button onClick={() => { setShowDeleteConfirm(true); setShowActionsMenu(false); }}
              className="w-full text-left px-4 py-3 text-red-400/50 text-xs font-mono hover:bg-red-900/15 transition flex items-center gap-3">
              <span>✕</span> {t('common.forget')}
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Reply composer (inline) */}
      <AnimatePresence>
        {showComposer && !editingReply && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-white/5">
              <ReplyComposer
                onSubmit={handleAddReply}
                onCancel={() => setShowComposer(false)}
                label={t('memoryView.whatWouldYouTell')}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Edit reply */}
      <AnimatePresence>
        {editingReply && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <div className="px-5 py-4 border-b border-white/5">
              <ReplyComposer
                onSubmit={handleEditReply}
                onCancel={() => setEditingReply(null)}
                initial={{ content: editingReply.content, images: editingReply.images || [], links: editingReply.links || [] }}
                label={t('memoryView.editReply')}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Replies list */}
      <div className="px-5 pt-4 pb-24">
        {allReplies.filter(r => !r.parentReplyId).length === 0 ? (
          <div className="text-center py-10">
            <p className="text-white/15 text-xs font-mono">{t('memory.noReplies')}.</p>
            <p className="text-white/10 text-[10px] font-mono mt-1">{t('memoryView.whatWouldYouTell')}</p>
          </div>
        ) : (
          <div className="flex flex-col">
            {allReplies.filter(r => !r.parentReplyId).map(reply => (
              <ReplyCard
                key={reply.id}
                reply={reply}
                allReplies={allReplies}
                onReply={handleReplyToReply}
                onEdit={(r) => { setEditingReply(r); setShowComposer(false); }}
                onDelete={(replyId) => { handleDeleteReply(replyId); }}
                moodColor={moodColor}
                maxDepth={3}
              />
            ))}
          </div>
        )}
      </div>

      {/* Edit memory modal */}
      <AnimatePresence>
        {showEditMemory && (
          <EditMemoryModal
            memory={memory}
            onSave={updates => { onUpdate(memory.id, updates); onToast(t('app.toasts.memoryUpdated')); }}
            onClose={() => setShowEditMemory(false)}
          />
        )}
      </AnimatePresence>

      {/* Delete confirm */}
      <AnimatePresence>
        {showDeleteConfirm && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-6"
            onClick={() => setShowDeleteConfirm(false)}
          >
            <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="bg-[#0a0a0a] border border-white/10 rounded-2xl p-6 max-w-sm w-full"
              onClick={e => e.stopPropagation()}
            >
              <h3 className="text-white/70 font-mono text-sm mb-2">{t('common.forget')}?</h3>
              <p className="text-white/30 font-mono text-xs mb-6 leading-relaxed">
                {t('memory.deleteConfirmMessage')}
              </p>
              <div className="flex gap-3">
                <button onClick={() => setShowDeleteConfirm(false)}
                  className="flex-1 py-2.5 bg-white/5 hover:bg-white/10 rounded-xl text-white/50 text-sm font-mono transition">
                  {t('memory.deleteConfirmKeep')}
                </button>
                <button onClick={() => onDelete(memory.id)}
                  className="flex-1 py-2.5 bg-red-900/30 hover:bg-red-900/50 rounded-xl text-red-400 text-sm font-mono transition">
                  {t('memory.deleteConfirmForget')}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
