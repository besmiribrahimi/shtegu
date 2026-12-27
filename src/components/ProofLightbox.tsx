'use client';

import { useEffect, useState } from 'react';
import { X, ZoomIn } from 'lucide-react';

interface ProofLightboxProps {
  images: string[];
}

export function ProofLightbox({ images }: ProofLightboxProps) {
  const [activeImage, setActiveImage] = useState<string | null>(null);

  useEffect(() => {
    if (!activeImage) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveImage(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeImage]);

  if (images.length === 0) return null;

  return (
    <>
      <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2">
        {images.map((filename) => {
          const src = `/api/uploads/${encodeURIComponent(filename)}`;
          return (
            <button
              key={filename}
              type="button"
              onClick={() => setActiveImage(src)}
              className="group relative aspect-video rounded-md overflow-hidden border border-[#27272A] bg-[#09090B] focus:outline-none focus:border-zinc-500"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={src}
                alt="Submitted proof screenshot"
                className="w-full h-full object-cover opacity-90 group-hover:opacity-100 transition-opacity"
              />
              <span className="absolute bottom-1.5 right-1.5 p-1 rounded bg-[#09090B]/85 border border-[#27272A] text-zinc-300 opacity-0 group-hover:opacity-100 transition-opacity">
                <ZoomIn className="w-3.5 h-3.5" />
              </span>
            </button>
          );
        })}
      </div>

      {activeImage && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setActiveImage(null)}
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4 sm:p-8"
        >
          <button
            type="button"
            onClick={() => setActiveImage(null)}
            aria-label="Close image preview"
            className="absolute top-4 right-4 p-2 rounded-md bg-[#111113] border border-[#27272A] text-zinc-300 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={activeImage}
            alt="Enlarged proof evidence"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[90vh] rounded-md border border-[#27272A] object-contain"
          />
        </div>
      )}
    </>
  );
}
