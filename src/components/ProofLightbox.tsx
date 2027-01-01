'use client';

import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, X, ZoomIn } from 'lucide-react';

interface ProofLightboxProps {
  images: string[];
  basePath?: string;
  layout?: 'grid' | 'feature';
}

export function ProofLightbox({
  images,
  basePath = '/api/uploads',
  layout = 'grid',
}: ProofLightboxProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  useEffect(() => {
    if (activeIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveIndex(null);
      if (e.key === 'ArrowRight' && images.length > 1) {
        setActiveIndex((prev) => (prev === null ? null : (prev + 1) % images.length));
      }
      if (e.key === 'ArrowLeft' && images.length > 1) {
        setActiveIndex((prev) =>
          prev === null ? null : (prev - 1 + images.length) % images.length
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIndex, images.length]);

  if (images.length === 0) return null;

  const activeSrc =
    activeIndex !== null && images[activeIndex]
      ? `${basePath}/${encodeURIComponent(images[activeIndex]!)}`
      : null;

  return (
    <>
      {layout === 'feature' ? (
        <div
          className={`grid gap-2.5 ${
            images.length >= 3
              ? 'grid-cols-3 sm:grid-cols-5 lg:grid-cols-9'
              : images.length === 2
                ? 'grid-cols-1 sm:grid-cols-2'
                : 'grid-cols-1'
          }`}
        >
          {images.map((filename, idx) => {
            const src = `${basePath}/${encodeURIComponent(filename)}`;
            const isCompactGallery = images.length >= 3;
            return (
              <button
                key={filename}
                type="button"
                onClick={() => setActiveIndex(idx)}
                title={`View proof screenshot ${idx + 1}`}
                className={`group relative w-full rounded-2xl overflow-hidden border border-white/10 bg-zinc-900/80 flex items-center justify-center hover:border-white/25 transition-all focus:outline-none ${
                  isCompactGallery ? 'p-1' : 'p-1.5'
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={src}
                  alt={`Verified proof screenshot ${idx + 1}`}
                  className={
                    isCompactGallery
                      ? 'h-32 sm:h-36 w-full rounded-xl object-cover transition-transform duration-200 group-hover:scale-[1.03]'
                      : 'max-h-[380px] w-full rounded-xl object-contain transition-transform duration-200 group-hover:scale-[1.01]'
                  }
                />
                {isCompactGallery ? (
                  <span className="absolute bottom-2 right-2 p-1 rounded-md bg-[#09090B]/90 border border-white/15 text-zinc-100 shadow-xs opacity-80 group-hover:opacity-100 transition-opacity">
                    <ZoomIn className="w-3 h-3" />
                  </span>
                ) : (
                  <span className="absolute bottom-3.5 right-3.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#09090B]/90 border border-white/15 text-[11px] font-mono text-zinc-100 shadow-sm opacity-90 group-hover:opacity-100 transition-opacity">
                    <ZoomIn className="w-3.5 h-3.5" />
                    <span>Enlarge</span>
                  </span>
                )}
              </button>
            );
          })}
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {images.map((filename, idx) => {
            const src = `${basePath}/${encodeURIComponent(filename)}`;
            return (
              <button
                key={filename}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className="group relative aspect-video rounded-xl overflow-hidden border border-white/10 bg-zinc-900/80 hover:border-white/25 transition-all focus:outline-none"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={src}
                  alt="Submitted proof screenshot"
                  className="w-full h-full object-cover opacity-95 group-hover:scale-[1.02] transition-transform"
                />
                <span className="absolute bottom-1.5 right-1.5 p-1 rounded-md bg-[#09090B]/90 border border-white/15 text-zinc-100 shadow-xs opacity-0 group-hover:opacity-100 transition-opacity">
                  <ZoomIn className="w-3.5 h-3.5" />
                </span>
              </button>
            );
          })}
        </div>
      )}

      {activeSrc && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setActiveIndex(null)}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 sm:p-8"
        >
          <button
            type="button"
            onClick={() => setActiveIndex(null)}
            aria-label="Close image preview"
            className="absolute top-4 right-4 p-2 rounded-full bg-zinc-900/95 border border-white/15 text-zinc-100 shadow-md hover:bg-zinc-800"
          >
            <X className="w-5 h-5" />
          </button>

          {images.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveIndex((prev) =>
                    prev === null ? 0 : (prev - 1 + images.length) % images.length
                  );
                }}
                aria-label="Previous image"
                className="absolute left-4 p-2 rounded-full bg-zinc-900/95 border border-white/15 text-zinc-100 shadow-md hover:bg-zinc-800"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveIndex((prev) => (prev === null ? 0 : (prev + 1) % images.length));
                }}
                aria-label="Next image"
                className="absolute right-4 p-2 rounded-full bg-zinc-900/95 border border-white/15 text-zinc-100 shadow-md hover:bg-zinc-800"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </>
          )}

          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={activeSrc}
            alt="Enlarged proof evidence"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[90vh] rounded-2xl border border-white/15 shadow-2xl object-contain bg-[#09090B]"
          />
        </div>
      )}
    </>
  );
}
