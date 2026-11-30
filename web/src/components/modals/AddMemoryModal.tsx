// src/components/modals/AddMemoryModal.tsx
import { AnimatePresence, motion } from 'framer-motion';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useCompression } from '../../hooks/useCompression';
import { useMoods } from '../../hooks/useMoods';
import type { Memory } from '../../types';
import { CreateMoodForm } from '../ui/CreateMoodForm';

interface Props {
  onAdd: (data: { photoUrl: string; thumbnailUrl: string; story: string; mood: Memory['mood']; location?: Memory['location'] }) => Promise<void>;
  onClose: () => void;
}

type Step = 'photo' | 'story' | 'done';

export function AddMemoryModal({ onAdd, onClose }: Props) {
  const { t } = useTranslation();
  const { allMoods, addMood, editMood, deleteMood } = useMoods();
  const { compress, progress, isCompressing } = useCompression();
  const fileRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<Step>('photo');
  const [preview, setPreview] = useState<string | null>(null);
  const [masterBase64, setMasterBase64] = useState<string | null>(null);
  const [thumbBase64, setThumbBase64] = useState<string | null>(null);
  const [story, setStory] = useState('');
  const [mood, setMood] = useState<Memory['mood']>('quiet-joy');
  const [location, setLocation] = useState('');
  const [showCreateMood, setShowCreateMood] = useState(false);
  const [editingCustomMood, setEditingCustomMood] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [compressionInfo, setCompressionInfo] = useState<{ orig: number; comp: number } | null>(null);
  const [dragOver, setDragOver] = useState(false);

  async function handleFile(file: File) {
    if (!file.type.startsWith('image/')) return;
    // Immediate preview
    const previewUrl = URL.createObjectURL(file);
    setPreview(previewUrl);
    // Compress
    try {
      const result = await compress(file);
      URL.revokeObjectURL(previewUrl);
      console.log('Compression result:', result ? 'OK' : 'FAIL', result?.compressedSize);
      if (!result) {
        alert(t('addMemory.imageCompressionFailed'));
        return;
      }
      console.log('compressed master length:', result.masterBase64.length);
      console.log('starts with data:image?', result.masterBase64.startsWith('data:image'));
      console.log('thumb length:', result.thumbBase64.length);
      setPreview(result.thumbBase64);
      setMasterBase64(result.masterBase64);
      setThumbBase64(result.thumbBase64);
      setCompressionInfo({ orig: result.originalSize, comp: result.compressedSize });
      setStep('story');
    } catch (err) {
      URL.revokeObjectURL(previewUrl);
      console.error('Compression threw', err);
      alert(t('addMemory.imageCompressionFailed'));
    }
  }

  async function handleSave() {
    if (!masterBase64 || !thumbBase64 || !story.trim()) return;
    setIsSaving(true);
    try {
      await onAdd({
        photoUrl: masterBase64,
        thumbnailUrl: thumbBase64,
        story: story.trim().replace(/\n/g, '<br/>'),
        mood,
        location: location.trim() ? { name: location.trim(), lat: 0, lng: 0 } : undefined,
      });
      setStep('done');
    } catch (err: unknown) {
      console.error('Full save error:', err);
      const message = err && typeof err === 'object' && 'message' in err ? (err as { message?: string }).message : undefined;
      alert(t('addMemory.saveFailed') + ': ' + (message || t('addMemory.unknown')));
    } finally {
      setIsSaving(false);
    }
  }

  const fmt = (b: number) => b > 1e6 ? `${(b/1e6).toFixed(1)}MB` : `${(b/1024).toFixed(0)}KB`;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={e => e.target === e.currentTarget && step !== 'done' && onClose()}
    >
      <motion.div
        initial={{ y: '100%', opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: '100%', opacity: 0 }}
        transition={{ type: 'spring', damping: 32, stiffness: 320 }}
        className="w-full sm:max-w-lg bg-[#0a0a0a] border border-white/10 rounded-t-2xl sm:rounded-2xl overflow-hidden"
        style={{ maxHeight: 'calc(100dvh - env(safe-area-inset-top, 0px) - 1rem)' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
          <div className="flex items-center gap-3">
            {step === 'story' && (
              <button onClick={() => setStep('photo')} className="text-white/30 hover:text-white/60 text-sm font-mono transition">←</button>
            )}
            <span className="font-mono text-xs tracking-widest text-white/50">
              {step === 'photo' ? t('addMemory.title') : step === 'story' ? t('addMemory.yourStory') : t('addMemory.saved')}
            </span>
          </div>
          {step !== 'done' && (
            <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-full bg-white/5 hover:bg-white/10 text-white/40 text-sm transition">✕</button>
          )}
        </div>

        {/* Step dots */}
        <div className="flex gap-1.5 px-5 pt-3">
          {(['photo', 'story'] as Step[]).map((s, i) => (
            <div key={s} className={`h-0.5 flex-1 rounded-full transition-all duration-300 ${
              step === 'done' || (step === 'story' && i === 0) || step === s ? 'bg-white/40' : 'bg-white/10'
            }`} />
          ))}
        </div>

        {/* Scrollable content */}
        <div className="overflow-y-auto overscroll-contain" style={{ maxHeight: 'calc(100dvh - 12rem)' }}>

          {/* STEP: photo */}
          <AnimatePresence mode="wait">
            {step === 'photo' && (
              <motion.div key="photo" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="p-5">
                <input ref={fileRef} type="file" accept="image/*" className="hidden"
                  onChange={e => e.target.files?.[0] && handleFile(e.target.files[0])} />

                <div
                  onClick={() => !isCompressing && fileRef.current?.click()}
                  onDrop={e => { e.preventDefault(); setDragOver(false); const f = e.dataTransfer.files[0]; if (f) handleFile(f); }}
                  onDragOver={e => { e.preventDefault(); setDragOver(true); }}
                  onDragLeave={() => setDragOver(false)}
                  className={`relative flex flex-col items-center justify-center min-h-48 rounded-2xl border-2 border-dashed transition-all cursor-pointer select-none ${
                    dragOver ? 'border-white/40 bg-white/5' : 'border-white/15 hover:border-white/30 active:border-white/40'
                  }`}
                >
                  {preview ? (
                    <img src={preview} alt="preview" className="w-full max-h-56 object-contain rounded-xl" />
                  ) : (
                    <div className="text-center py-10 px-6">
                      <div className="text-3xl mb-3 opacity-40">📷</div>
                      <p className="text-white/50 text-sm font-mono">{t('addMemoryModal.tapToChoose')}</p>
                      <p className="text-white/20 text-xs font-mono mt-1">{t('addMemoryModal.orDropHere')}</p>
                    </div>
                  )}

                  {isCompressing && (
                    <div className="absolute inset-0 bg-black/70 backdrop-blur-sm rounded-xl flex flex-col items-center justify-center gap-3">
                      <div className="w-32 h-1 bg-white/10 rounded-full overflow-hidden">
                        <motion.div className="h-full bg-white/50 rounded-full" animate={{ width: `${progress}%` }} transition={{ duration: 0.2 }} />
                      </div>
                      <p className="text-white/50 text-xs font-mono">{t('addMemory.convertingToWebp')} {Math.round(progress)}%</p>
                    </div>
                  )}
                </div>

                {compressionInfo && (
                  <p className="text-white/25 text-[10px] font-mono mt-2 text-center">
                    {fmt(compressionInfo.orig)} → {fmt(compressionInfo.comp)} · {Math.round((1 - compressionInfo.comp / compressionInfo.orig) * 100)}% {t('addMemory.smaller')}
                  </p>
                )}
              </motion.div>
            )}

            {/* STEP: story */}
            {step === 'story' && (
              <motion.div key="story" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="p-5 flex flex-col gap-4">
                {/* Thumbnail */}
                {preview && (
                  <div className="flex gap-3 items-start">
                    <img src={preview} alt="" className="w-16 h-16 rounded-xl object-cover flex-shrink-0 bg-white/5" />
                    <div className="flex-1 min-w-0">
                      <p className="text-white/30 text-xs font-mono">{t('addMemoryModal.photoReady')}</p>
                      <button onClick={() => { setStep('photo'); setPreview(null); setMasterBase64(null); setThumbBase64(null); }}
                        className="text-white/20 text-[10px] font-mono hover:text-white/40 transition mt-0.5">
                        {t('addMemory.changePhoto')}
                      </button>
                    </div>
                  </div>
                )}

                {/* Story */}
                <div>
                  <label className="block text-white/35 text-[10px] font-mono tracking-wider mb-2">{t('addMemory.yourStory')}</label>
                  <textarea
                    value={story}
                    onChange={e => setStory(e.target.value)}
                    rows={4}
                    autoFocus
                    placeholder={t('addMemory.storyPlaceholder')}
                    className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white/80 text-sm font-mono focus:outline-none focus:border-white/25 transition resize-none placeholder:text-white/20"
                  />
                  <p className="text-white/20 text-[10px] font-mono mt-1 text-right">{story.length}</p>
                </div>

                {/* Mood */}
                <div>
                  <label className="block text-white/35 text-[10px] font-mono tracking-wider mb-2">{t('addMemoryModal.mood')}</label>
                  <div className="flex flex-wrap gap-2">
                    {allMoods.map(m => (
                      <div key={m.value} className="relative group">
                        <button onClick={() => setMood(m.value)}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-mono transition border ${
                            mood === m.value ? 'text-white border-white/30 bg-white/10' : 'text-white/35 border-white/8 bg-white/3 hover:bg-white/8'
                          }`}
                          style={mood === m.value ? { borderColor: m.color + '60', boxShadow: `0 0 12px ${m.color}25` } : {}}
                        >
                          {m.isCustom ? (
                            <><span>{m.emoji}</span><span>{m.label}</span></>
                          ) : (
                            <><span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: m.color }} />{m.emoji} {t('memory.mood.' + m.value)}</>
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
                            // Select the mood we just created, same as EditMemoryModal does.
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
                  <label className="block text-white/35 text-[10px] font-mono tracking-wider mb-2">{t('addMemoryModal.location')} <span className="text-white/15">{t('addMemoryModal.optional')}</span></label>
                  <input
                    type="text"
                    value={location}
                    onChange={e => setLocation(e.target.value)}
                    placeholder={t('addMemoryModal.locationPlaceholder')}
                    className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white/70 text-sm font-mono focus:outline-none focus:border-white/25 transition placeholder:text-white/20"
                  />
                </div>
              </motion.div>
            )}

            {/* STEP: done */}
            {step === 'done' && (
              <motion.div key="done" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="p-8 flex flex-col items-center gap-4">
                <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', delay: 0.1 }}
                  className="w-14 h-14 rounded-full bg-white/10 border border-white/20 flex items-center justify-center text-2xl"
                >
                  ✦
                </motion.div>
                <div className="text-center">
                  <p className="text-white/70 font-mono text-sm">{t('addMemoryModal.memorySaved')}</p>
                  <p className="text-white/30 font-mono text-xs mt-1">{t('addMemoryModal.willLiveForever')}</p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Footer action */}
        {step === 'story' && (
          <div className="px-5 pb-6 pt-3 border-t border-white/5">
            <button
              onClick={handleSave}
              disabled={!story.trim() || isSaving}
              className="w-full py-3 bg-white/10 hover:bg-white/15 active:bg-white/20 disabled:opacity-30 rounded-xl text-white/80 text-sm font-mono transition"
            >
              {isSaving ? t('addMemory.saving') : t('addMemory.saveMemory')}
            </button>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}
