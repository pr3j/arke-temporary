// src/hooks/useCompression.ts
import { useCallback, useState } from 'react';

export interface CompressedImage {
  masterBase64: string;   // full res WebP as base64
  thumbBase64: string;    // 300px WebP as base64
  originalSize: number;
  compressedSize: number;
  width: number;
  height: number;
}

function loadImg(file: File): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => { URL.revokeObjectURL(url); res(img); };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('load failed')); };
    img.src = url;
  });
}

function drawAndExport(img: HTMLImageElement, maxPx: number, quality: number): Promise<string> {
  return new Promise((res, rej) => {
    const canvas = document.createElement('canvas');
    let { naturalWidth: w, naturalHeight: h } = img;
    if (w > maxPx || h > maxPx) {
      if (w > h) { h = Math.round(h * maxPx / w); w = maxPx; }
      else { w = Math.round(w * maxPx / h); h = maxPx; }
    }
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, w, h);
    // try WebP first, fall back to JPEG
    canvas.toBlob(blob => {
      if (blob && blob.size > 100) {
        const reader = new FileReader();
        reader.onload = () => res(reader.result as string);
        reader.onerror = rej;
        reader.readAsDataURL(blob);
      } else {
        canvas.toBlob(blob2 => {
          if (!blob2) return rej(new Error('export failed'));
          const reader = new FileReader();
          reader.onload = () => res(reader.result as string);
          reader.onerror = rej;
          reader.readAsDataURL(blob2);
        }, 'image/jpeg', quality);
      }
    }, 'image/webp', quality);
  });
}

export function useCompression() {
  const [progress, setProgress] = useState(0);
  const [isCompressing, setIsCompressing] = useState(false);

  const compress = useCallback(async (file: File): Promise<CompressedImage | null> => {
    setIsCompressing(true);
    setProgress(0);
    try {
      setProgress(15);
      const img = await loadImg(file);
      setProgress(40);
      const isMobile = typeof navigator !== 'undefined' && /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
      const quality = isMobile ? 0.7 : file.size > 3_000_000 ? 0.76 : 0.82;
      const masterMax = isMobile ? 800 : 1920;
      const masterBase64 = await drawAndExport(img, masterMax, quality);
      setProgress(75);
      const thumbBase64 = await drawAndExport(img, 300, 0.70);
      setProgress(100);
      const compressedSize = Math.round((masterBase64.length * 3) / 4);
      return {
        masterBase64,
        thumbBase64,
        originalSize: file.size,
        compressedSize,
        width: img.naturalWidth,
        height: img.naturalHeight,
      };
    } catch (e) {
      console.error('compress error', e);
      return null;
    } finally {
      setIsCompressing(false);
    }
  }, []);

  return { compress, progress, isCompressing };
}
