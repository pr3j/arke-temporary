// src/components/gift/TheGift.tsx
import { AnimatePresence, motion } from 'framer-motion';
import html2canvas from 'html2canvas';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Memory } from '../../types';
import { Icon, Icons } from '../ui/icons';
import { sanitizeHtml } from '../../utils/sanitize';

interface TheGiftProps {
  memory: Memory;
  onClose: () => void;
  onGenerate?: (blob: Blob) => void;
}

const FONTS = ['Mono', 'Sans', 'Serif', 'Georgia', 'Courier New'];
const FONT_MAP: Record<string, string> = {
  Mono: 'monospace',
  Sans: 'sans-serif',
  Serif: 'serif',
  Georgia: 'Georgia, serif',
  'Courier New': 'Courier New, monospace',
};

export function TheGift({ memory, onClose, onGenerate }: TheGiftProps) {
  const { t } = useTranslation();
  const cardRef = useRef<HTMLDivElement>(null);
  const [recipient, setRecipient] = useState('');
  const [message, setMessage] = useState(t('gift.message'));
  const [font, setFont] = useState('Mono');
  const [textColor, setTextColor] = useState('#ffffff');
  const [accentColor, setAccentColor] = useState('#6bc577');
  const [bgStyle, setBgStyle] = useState<'dark' | 'light' | 'gradient'>('dark');
  const [imageScale, setImageScale] = useState<'cover' | 'contain' | 'none'>('cover');
  const [isGenerating, setIsGenerating] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const handleDownload = async () => {
    if (!cardRef.current) return;
    setIsGenerating(true);
    try {
      const canvas = await html2canvas(cardRef.current, {
        scale: 2,
        backgroundColor: null,
        logging: false,
        useCORS: true,  // important for external images
      });
      // Prefer toBlob so we can forward the blob to a parent handler if present
      canvas.toBlob((blob) => {
        if (!blob) return;
        if (onGenerate) {
          onGenerate(blob);
          return;
        }
        // fallback: trigger download
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.download = `gift-${memory.id}.png`;
        link.href = url;
        link.click();
        URL.revokeObjectURL(url);
      }, 'image/png');
    } catch (err) {
      console.error('Failed to generate gift', err);
      alert(t('gift.generateFailed'));
    } finally {
      setIsGenerating(false);
    }
  };

  const handlePreview = async () => {
    if (!cardRef.current) return;
    setIsGenerating(true);
    try {
      const canvas = await html2canvas(cardRef.current, { scale: 1, useCORS: true });
      setPreviewUrl(canvas.toDataURL());
    } catch (err) {
      console.error('Failed to generate gift preview', err);
      alert(t('gift.previewFailed'));
    } finally {
      setIsGenerating(false);
    }
  };

  const bgClass =
    bgStyle === 'dark'
      ? 'bg-black'
      : bgStyle === 'light'
      ? 'bg-white'
      : 'bg-gradient-to-br from-black to-gray-900';

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-md p-4 overflow-y-auto"
        onClick={onClose}
      >
        <motion.div
          initial={{ scale: 0.9, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.9, opacity: 0, y: 20 }}
          className="relative w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#0a0a0a] border border-white/10"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="sticky top-0 bg-black/90 backdrop-blur flex justify-between items-center p-4 border-b border-white/10 z-10">
            <h2 className="text-white/80 text-sm font-mono">{t('gift.titleFull')}</h2>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 text-white/50"
            >
              ✕
            </button>
          </div>

          <div className="flex flex-col md:flex-row gap-6 p-6">
            {/* Customization Panel */}
            <div className="md:w-1/3 space-y-4">
              <div>
                <label className="text-white/40 text-xs font-mono block mb-1">
                  {t('gift.recipient')}
                </label>
                <input
                  type="text"
                  value={recipient}
                  onChange={(e) => setRecipient(e.target.value)}
                  placeholder={t('gift.nameOrBlank')}
                  className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white/70 text-sm font-mono"
                />
              </div>
              <div>
                <label className="text-white/40 text-xs font-mono block mb-1">
                  {t('gift.personalMessage')}
                </label>
                <textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  rows={2}
                  className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white/70 text-sm font-mono resize-none"
                />
              </div>
              <div>
                <label className="text-white/40 text-xs font-mono block mb-1">
                  {t('gift.font')}
                </label>
                <select
                  value={font}
                  onChange={(e) => setFont(e.target.value)}
                  className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white/70 text-sm"
                >
                  {FONTS.map((f) => (
                    <option key={f}>{f}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-white/40 text-xs font-mono block mb-1">
                  {t('gift.textColor')}
                </label>
                <input
                  type="color"
                  value={textColor}
                  onChange={(e) => setTextColor(e.target.value)}
                  className="w-full h-10 bg-white/5 border border-white/10 rounded-lg"
                />
              </div>
              <div>
                <label className="text-white/40 text-xs font-mono block mb-1">
                  {t('gift.accentColor')}
                </label>
                <input
                  type="color"
                  value={accentColor}
                  onChange={(e) => setAccentColor(e.target.value)}
                  className="w-full h-10 bg-white/5 border border-white/10 rounded-lg"
                />
              </div>
              <div>
                <label className="text-white/40 text-xs font-mono block mb-1">
                  {t('gift.backgroundStyle')}
                </label>
                <div className="flex gap-2">
                  {(['dark', 'light', 'gradient'] as const).map((s) => (
                    <button
                      key={s}
                      onClick={() => setBgStyle(s)}
                      className={`px-3 py-1 rounded-full text-xs font-mono ${
                        bgStyle === s
                          ? 'bg-white/20 text-white'
                          : 'bg-white/5 text-white/40'
                      }`}
                    >
                      {t('gift.style' + s.charAt(0).toUpperCase() + s.slice(1))}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="text-white/40 text-xs font-mono block mb-1">
                  {t('gift.imageFit')}
                </label>
                <div className="flex gap-2">
                  {(['cover', 'contain', 'none'] as const).map((s) => (
                    <button
                      key={s}
                      onClick={() => setImageScale(s)}
                      className={`px-3 py-1 rounded-full text-xs font-mono ${
                        imageScale === s
                          ? 'bg-white/20 text-white'
                          : 'bg-white/5 text-white/40'
                      }`}
                    >
                      {t('gift.fit' + s.charAt(0).toUpperCase() + s.slice(1))}
                    </button>
                  ))}
                </div>
              </div>
              <button
                onClick={handlePreview}
                disabled={isGenerating}
                className="w-full py-2 bg-white/10 hover:bg-white/20 rounded-lg text-white/70 text-sm font-mono transition"
              >
                {isGenerating ? t('gift.generating') : t('gift.preview')}
              </button>
              <button
                onClick={handleDownload}
                disabled={isGenerating}
                className="w-full py-2 bg-gradient-to-r from-amber-500/30 to-orange-500/30 hover:from-amber-500/40 hover:to-orange-500/40 rounded-lg text-white/80 text-sm font-mono transition flex items-center justify-center gap-2"
              >
                <Icon icon={Icons.DOWNLOAD} /> {t('gift.download')}
              </button>
            </div>

            {/* Live Preview Card */}
            <div className="md:w-2/3">
              <div className="sticky top-20">
                <div className="text-white/30 text-[10px] font-mono mb-2 text-center">
                  {t('gift.previewLabel')}
                </div>
                <div
                  ref={cardRef}
                  className={`relative rounded-2xl overflow-hidden shadow-2xl ${bgClass}`}
                  style={{ fontFamily: FONT_MAP[font], aspectRatio: '4/3' }}
                >
                  {/* Background image – now using absolute positioned img with proper object-fit */}
                  <div className="absolute inset-0">
                    <img
                      src={memory.photoUrl}
                      className="w-full h-full"
                      style={{ objectFit: imageScale }}
                      alt="memory"
                      crossOrigin="anonymous"
                    />
                    {/* Dark overlay to make text readable */}
                    {bgStyle === 'dark' && (
                      <div className="absolute inset-0 bg-black/50" />
                    )}
                    {bgStyle === 'gradient' && (
                      <div className="absolute inset-0 bg-gradient-to-br from-black/60 via-black/40 to-black/70" />
                    )}
                  </div>

                  {/* Content overlay */}
                  <div className="relative z-10 flex flex-col justify-between h-full p-6">
                    <div>
                      <div
                        className="text-xs font-mono mb-2"
                        style={{ color: accentColor }}
                      >
                        {t('gift.memoryGift')}
                      </div>
                      <div
                        className="text-base leading-relaxed line-clamp-5"
                        style={{ color: textColor }}
                        dangerouslySetInnerHTML={{ __html: sanitizeHtml(memory.story) }}
                      />
                    </div>
                    <div>
                      <div
                        className="border-t pt-3 mt-3"
                        style={{ borderColor: accentColor + '40' }}
                      >
                        <div className="flex justify-between items-end">
                          <div>
                            <div
                              className="text-[10px]"
                              style={{ color: accentColor + 'aa' }}
                            >
                              {t('gift.from')}
                            </div>
                            <div style={{ color: textColor }}>{t('gift.you')}</div>
                          </div>
                          {recipient && (
                            <div className="text-right">
                              <div
                                className="text-[10px]"
                                style={{ color: accentColor + 'aa' }}
                              >
                                {t('gift.to')}
                              </div>
                              <div style={{ color: textColor }}>
                                {recipient}
                              </div>
                            </div>
                          )}
                        </div>
                        {message && (
                          <div
                            className="mt-3 text-xs italic"
                            style={{ color: textColor + 'cc' }}
                          >
                            "{message}"
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Decorative dots */}
                  <div className="absolute bottom-3 right-3 w-12 h-12 opacity-30">
                    <div className="grid grid-cols-3 gap-1">
                      {[...Array(9)].map((_, i) => (
                        <div
                          key={i}
                          className="w-2 h-2 rounded-sm"
                          style={{ background: accentColor }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {previewUrl && (
            <div className="p-4 border-t border-white/10 text-center">
              <p className="text-white/30 text-[10px] font-mono mb-2">
                {t('gift.previewGenerated')}
              </p>
              <img
                src={previewUrl}
                alt="preview"
                className="max-w-full h-auto rounded-lg border border-white/20"
              />
            </div>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}