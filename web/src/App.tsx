// src/App.tsx
import { saveAs } from 'file-saver';
import { AnimatePresence, motion } from 'framer-motion';
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BlackHoleLanding } from './components/landing/BlackHoleLanding';
import { MemoryView } from './components/memory/MemoryView';
import { AddMemoryModal } from './components/modals/AddMemoryModal';
import { useArkE } from './hooks/useArkE';
import './i18n';
import type { Memory } from './types';
import { generateId } from './utils/id';

// Lazy-loaded: these pull in three.js / @react-three (constellation) and
// html2canvas (gift export), so keep them out of the initial bundle — the
// landing screen already loads three.js itself and shouldn't pay for these too.
const MemoryConstellation = lazy(() =>
  import('./components/constellation/MemoryConstellation').then(m => ({ default: m.MemoryConstellation }))
);
const TheGift = lazy(() =>
  import('./components/gift/TheGift').then(m => ({ default: m.TheGift }))
);

// ── Lazy-view loading fallback ───────────────────────────────────────────────
function ViewLoading() {
  return (
    <div className="fixed inset-0 bg-black flex items-center justify-center">
      <div className="w-6 h-6 border border-white/20 border-t-white/50 rounded-full animate-spin" />
    </div>
  );
}

// ── Toast ──────────────────────────────────────────────────────────────────
interface Toast { id: string; msg: string; type: 'ok' | 'err'; }

function ToastBar({ toasts, remove }: { toasts: Toast[]; remove: (id: string) => void }) {
  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[200] flex flex-col gap-2 items-center pointer-events-none">
      <AnimatePresence>
        {toasts.map(t => (
          <motion.div key={t.id}
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.95 }}
            className={`px-5 py-2.5 rounded-full font-mono text-xs tracking-wider border backdrop-blur-md pointer-events-auto cursor-pointer ${
              t.type === 'ok'
                ? 'bg-white/10 border-white/20 text-white/80'
                : 'bg-red-900/40 border-red-500/30 text-red-300'
            }`}
            onClick={() => remove(t.id)}
          >
            {t.msg}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

// ── Language picker ────────────────────────────────────────────────────────
const LANGS = [
  { code: 'en', label: 'EN' },
  { code: 'fa', label: 'FA', rtl: true },
  { code: 'de', label: 'DE' },
  { code: 'ar', label: 'AR', rtl: true },
  { code: 'tr', label: 'TR' },
];

// ── Menu drawer (hamburger) ─────────────────────────────────────────────────
interface MenuDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onAddMemory: () => void;
  onExport: () => void;
  onImport: (file: File) => void;
  onReset: () => void;
  onBackToLanding: () => void;
  onAbout: () => void;
  hasMemories: boolean;
}
function MenuDrawer({ isOpen, onClose, onAddMemory, onExport, onImport, onReset, onBackToLanding, onAbout, hasMemories }: MenuDrawerProps) {
  const { t, i18n } = useTranslation();
  const [showLang, setShowLang] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.div
            initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
            className="fixed top-0 right-0 bottom-0 z-50 w-72 bg-black/95 border-l border-white/10 flex flex-col"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
              <span className="font-mono text-xs tracking-widest text-white/40">{t('app.menu')}</span>
              <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-full bg-white/5 hover:bg-white/10 text-white/50 text-sm transition">✕</button>
            </div>

            <div className="flex-1 py-4 flex flex-col gap-1 px-3">
              <MenuBtn icon="+" label={t('app.addMemory')} onClick={() => { onAddMemory(); onClose(); }} />
              {hasMemories && <MenuBtn icon="↓" label={t('app.exportArchive')} onClick={() => { onExport(); onClose(); }} />}
              <label className="block">
                <MenuBtn icon="↑" label={t('app.importArchive')} onClick={() => importRef.current?.click()} />
                <input type="file" accept=".zip" className="hidden"
                  ref={importRef}
                  onChange={e => { const f = e.target.files?.[0]; if (f) { onImport(f); onClose(); } e.currentTarget.value = ''; }}
                />
              </label>
              <MenuBtn icon="🌀" label={t('app.backToBlackHole')} onClick={() => { onBackToLanding(); onClose(); }} />

              <div className="relative mt-2">
                <MenuBtn icon="🌐" label={`${t('app.language')} · ${LANGS.find(l => l.code === i18n.language)?.label || 'EN'}`} onClick={() => setShowLang(v => !v)} />
                <AnimatePresence>
                  {showLang && (
                    <motion.div initial={{ opacity: 0, y: -5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -5 }}
                      className="ml-2 mt-1 bg-white/5 rounded-xl overflow-hidden border border-white/5"
                    >
                      {LANGS.map(l => (
                        <button key={l.code}
                          onClick={() => { i18n.changeLanguage(l.code); setShowLang(false); }}
                          className={`w-full text-left px-4 py-2.5 font-mono text-xs transition flex justify-between hover:bg-white/10 ${i18n.language === l.code ? 'text-white' : 'text-white/40'}`}
                          dir={l.rtl ? 'rtl' : 'ltr'}
                        >
                          <span>{t('app.languages.' + l.code)}</span>
                          <span className="text-white/20">{l.label}</span>
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <div className="mt-auto pt-4 border-t border-white/5 flex flex-col gap-1">
                {hasMemories && (
                  <MenuBtn icon="⚠" label={t('app.resetArchive')} onClick={() => { if (confirm(t('app.confirmResetArchive'))) { onReset(); onClose(); } }} danger />
                )}
                <MenuBtn icon="ℹ" label={t('app.about.menuLabel')} onClick={() => { onAbout(); onClose(); }} />
              </div>
            </div>

            <div className="px-5 py-3 border-t border-white/5">
              <p className="text-white/15 text-[10px] font-mono">{t('app.tagline')}</p>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

function MenuBtn({ icon, label, onClick, danger }: { icon: string; label: string; onClick: () => void; danger?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={`w-full text-left px-4 py-3 rounded-xl font-mono text-xs transition flex items-center gap-3 ${
        danger ? 'text-red-400/60 hover:bg-red-900/20 hover:text-red-400' : 'text-white/50 hover:bg-white/8 hover:text-white/80'
      }`}
    >
      <span className="w-4 text-center opacity-60">{icon}</span>
      {label}
    </button>
  );
}

// ── About modal ──────────────────────────────────────────────────────────
function AboutModal({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();

  const creditGroups: { label: string; links: { name: string; href: string }[] }[] = [
    {
      label: t('app.about.developer'),
      links: [
        { name: 'github.com/mh3nj', href: 'https://github.com/mh3nj' },
        { name: 'mh3n.com', href: 'https://mh3n.com' },
      ],
    },
    { label: t('app.about.logoDesign'), links: [{ name: 'parsegan.com', href: 'https://parsegan.com' }] },
    { label: t('app.about.sponsoredBy'), links: [{ name: 'dahgan.com', href: 'https://dahgan.com' }] },
  ];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={e => e.target === e.currentTarget && onClose()}
    >
      <motion.div
        initial={{ y: '100%', opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: '100%', opacity: 0 }}
        transition={{ type: 'spring', damping: 32, stiffness: 320 }}
        className="w-full sm:max-w-sm bg-[#0a0a0a] border border-white/10 rounded-t-2xl sm:rounded-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
          <span className="font-mono text-xs tracking-widest text-white/50">{t('app.about.title')}</span>
          <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-full bg-white/5 hover:bg-white/10 text-white/50 text-sm transition">✕</button>
        </div>

        <div className="px-6 py-8 flex flex-col items-center gap-1 border-b border-white/5">
          <div className="w-14 h-14 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-2xl mb-2">◆</div>
          <span className="font-mono text-sm text-white/80 tracking-widest">ARK-E</span>
          <span className="font-mono text-[10px] text-white/25">{t('app.tagline')}</span>
        </div>

        <div className="px-6 py-5 flex flex-col gap-4">
          {creditGroups.map((group, i) => (
            <div key={i} className="flex items-center justify-between gap-4">
              <span className="font-mono text-[10px] tracking-widest text-white/30 uppercase">{group.label}</span>
              <span className="flex items-center gap-2">
                {group.links.map((link, j) => (
                  <span key={j} className="flex items-center gap-2">
                    {j > 0 && <span className="text-white/15">·</span>}
                    <a
                      href={link.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-mono text-xs text-white/70 hover:text-white transition"
                    >
                      {link.name}
                    </a>
                  </span>
                ))}
              </span>
            </div>
          ))}
        </div>
      </motion.div>
    </motion.div>
  );
}

// ── Header bar ─────────────────────────────────────────────────────────────
function Header({ stage, onBack, onMenu }: { stage: string; onBack: () => void; onMenu: () => void }) {
  const { t } = useTranslation();
  const showBack = stage === 'memory';
  return (
    <header className="fixed top-0 left-0 right-0 z-30 h-12 flex items-center px-4 bg-black/80 backdrop-blur-md border-b border-white/5">
      <div className="flex items-center gap-2 w-16">
        {showBack && (
          <button onClick={onBack}
            className="flex items-center gap-1.5 text-white/50 hover:text-white/80 active:text-white font-mono text-xs transition"
          >
            <span className="text-sm">←</span>
            <span className="hidden sm:inline">{t('app.back')}</span>
          </button>
        )}
      </div>
      <div className="flex-1 text-center">
        <span className="font-mono text-sm tracking-[0.4em] text-white/60">ARK-E</span>
      </div>
      <div className="w-16 flex justify-end">
        <button onClick={onMenu}
          className="w-8 h-8 flex flex-col items-center justify-center gap-1 rounded-lg hover:bg-white/10 active:bg-white/15 transition"
        >
          <span className="block w-4 h-px bg-white/50" />
          <span className="block w-4 h-px bg-white/50" />
          <span className="block w-4 h-px bg-white/50" />
        </button>
      </div>
    </header>
  );
}

// ── Main App ──────────────────────────────────────────────────────────────
type Stage = 'landing' | 'constellation' | 'memory';

export default function App() {
  const { memories, isLoading, hasMemories, addMemory, updateMemory, deleteMemory, addReply, editReply, deleteReply, incrementViews, exportArchiveAsZip, importArchiveFromZip, resetArchive } = useArkE();
  const { t, i18n } = useTranslation();

  // Force re-render when language changes
  const [langTrigger, setLangTrigger] = useState(0);
  useEffect(() => {
    const handleLanguageChange = () => setLangTrigger(prev => prev + 1);
    i18n.on('languageChanged', handleLanguageChange);
    return () => i18n.off('languageChanged', handleLanguageChange);
  }, [i18n]);

  const [stage, setStage] = useState<Stage>('landing');
  const [currentMemory, setCurrentMemory] = useState<Memory | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [showGift, setShowGift] = useState(false);
  const [showAbout, setShowAbout] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);

  // RTL support
  useEffect(() => {
    const rtl = ['fa', 'ar'].includes(i18n.language);
    document.documentElement.setAttribute('dir', rtl ? 'rtl' : 'ltr');
  }, [i18n.language]);

  const toast = useCallback((msg: string, type: Toast['type'] = 'ok') => {
    const id = generateId();
    setToasts(t => [...t, { id, msg, type }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 3000);
  }, []);

  // Auto-backup reminder — deliberately mount-only; shouldn't restart its
  // timer just because the language (and therefore `t`) changed.
  useEffect(() => {
    const LAST_EXPORT_KEY = 'arke-last-export';
    const lastExport = localStorage.getItem(LAST_EXPORT_KEY);
    const now = Date.now();
    const sevenDays = 7 * 24 * 60 * 60 * 1000;

    if (!lastExport || now - parseInt(lastExport, 10) > sevenDays) {
      const timer = window.setTimeout(() => {
        toast(t('app.toasts.exportReminder'), 'ok');
      }, 2000);
      return () => window.clearTimeout(timer);
    }
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toast]);

  const handleExport = useCallback(async () => {
    try {
      await exportArchiveAsZip();
      localStorage.setItem('arke-last-export', Date.now().toString());
      toast(t('app.toasts.archiveExported'));
    } catch (error) {
      console.error('ZIP export failed', error);
      const message = error instanceof Error ? error.message : t('app.toasts.unknownError');
      toast(t('app.toasts.exportFailed', { error: message }), 'err');
    }
  }, [exportArchiveAsZip, toast, t]);

  const handleImport = useCallback(async (file: File) => {
    try {
      await importArchiveFromZip(file);
      toast(t('app.toasts.archiveImported'));
    } catch (err) {
      console.error('ZIP import failed', err);
      const message = err instanceof Error ? err.message : t('app.toasts.invalidZip');
      toast(t('app.toasts.importFailed', { error: message }), 'err');
    }
  }, [importArchiveFromZip, toast, t]);

  const handleAddMemory = useCallback(async (data: Parameters<typeof addMemory>[0]) => {
    await addMemory(data);
    setShowAddModal(false);
    toast(t('app.toasts.memorySaved'));
  }, [addMemory, toast, t]);

  const handleSelectMemory = useCallback((memory: Memory) => {
    setCurrentMemory(memory);
    setStage('memory');
    incrementViews(memory.id);
  }, [incrementViews]);

  const handleDeleteMemory = useCallback((id: string) => {
    deleteMemory(id);
    setStage('constellation');
    setCurrentMemory(null);
    toast(t('app.toasts.memoryForgotten'));
  }, [deleteMemory, toast, t]);

  const handleGenerateGift = useCallback((blob: Blob) => {
    saveAs(blob, `ark-e-gift-${Date.now()}.png`);
    setShowGift(false);
    toast(t('app.toasts.giftGenerated'));
  }, [toast, t]);

  // Sync currentMemory when the underlying memories array changes (e.g. after
  // an edit elsewhere). Intentionally keyed on `memories` only — this should
  // re-run when the store updates, not merely because currentMemory itself
  // was just set by handleSelectMemory.
  useEffect(() => {
    if (currentMemory) {
      const updated = memories.find(m => m.id === currentMemory.id);
      if (updated) setCurrentMemory(updated);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [memories]);

  if (isLoading) {
    return (
      <div className="fixed inset-0 bg-black flex items-center justify-center">
        <div className="text-center">
          <div className="w-6 h-6 border border-white/20 border-t-white/50 rounded-full animate-spin mx-auto mb-3" />
          <p className="text-white/30 font-mono text-[10px] tracking-widest">{t('app.loading')}</p>
        </div>
      </div>
    );
  }

  return (
    <Suspense fallback={<div className="fixed inset-0 bg-black flex items-center justify-center"><p className="text-white/50 font-mono text-sm">{t('app.loading')}</p></div>}>
      <div key={langTrigger} className="fixed inset-0 bg-black">
      {/* Header — hidden on landing */}
      {stage !== 'landing' && (
        <Header stage={stage} onBack={() => { setStage('constellation'); setCurrentMemory(null); }} onMenu={() => setShowMenu(true)} />
      )}

      {/* Scenes */}
      <AnimatePresence mode="wait">
        {stage === 'landing' && (
          <motion.div key="landing" className="fixed inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.4 }}>
            <BlackHoleLanding hasMemories={hasMemories} onEnter={() => setStage('constellation')} />
            {/* Landing overlay menu button */}
            <button
              onClick={() => setShowMenu(true)}
              className="fixed top-4 right-4 z-20 w-8 h-8 flex flex-col items-center justify-center gap-1 rounded-lg bg-black/30 hover:bg-black/50 backdrop-blur transition"
            >
              <span className="block w-4 h-px bg-white/50" />
              <span className="block w-4 h-px bg-white/50" />
              <span className="block w-4 h-px bg-white/50" />
            </button>
          </motion.div>
        )}

        {stage === 'constellation' && (
          <motion.div key="constellation" className="fixed inset-0 pt-12" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
            <Suspense fallback={<ViewLoading />}>
              <MemoryConstellation
                memories={memories}
                onMemorySelect={handleSelectMemory}
                onAddMemory={() => setShowAddModal(true)}
              />
            </Suspense>
          </motion.div>
        )}

        {stage === 'memory' && currentMemory && (
          <motion.div key={`memory-${currentMemory.id}`} className="fixed inset-0 pt-12" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.25 }}>
            <MemoryView
              memory={currentMemory}
              onUpdate={(id, updates) => updateMemory(id, updates)}
              onDelete={handleDeleteMemory}
              onAddReply={(memId, data) => addReply(memId, data)}
              onEditReply={(memId, repId, updates) => editReply(memId, repId, updates)}
              onDeleteReply={(memId, repId) => deleteReply(memId, repId)}
              onToast={toast}
              onOpenGift={() => setShowGift(true)}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Add Memory Modal */}
      <AnimatePresence>
        {showAddModal && (
          <AddMemoryModal
            onAdd={handleAddMemory}
            onClose={() => setShowAddModal(false)}
          />
        )}
      </AnimatePresence>

      {/* Gift modal */}
      <AnimatePresence>
        {showGift && currentMemory && (
          <Suspense fallback={<ViewLoading />}>
            <TheGift
              memory={currentMemory}
              onClose={() => setShowGift(false)}
              onGenerate={handleGenerateGift}
            />
          </Suspense>
        )}
      </AnimatePresence>

      {/* Menu drawer */}
      <MenuDrawer
        isOpen={showMenu}
        onClose={() => setShowMenu(false)}
        onAddMemory={() => setShowAddModal(true)}
        onExport={handleExport}
        onImport={handleImport}
        onBackToLanding={() => { setStage('landing'); setCurrentMemory(null); }}
        onReset={resetArchive}
        onAbout={() => setShowAbout(true)}
        hasMemories={hasMemories}
      />

      {/* About modal */}
      <AnimatePresence>
        {showAbout && <AboutModal onClose={() => setShowAbout(false)} />}
      </AnimatePresence>

      {/* Toasts */}
      <ToastBar toasts={toasts} remove={id => setToasts(t => t.filter(x => x.id !== id))} />
    </div>
    </Suspense>
  );
}
