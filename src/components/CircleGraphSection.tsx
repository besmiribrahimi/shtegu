'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Maximize2,
  Orbit,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import type { AssociateAccount, TrustState } from '@/lib/constants';

interface CircleGraphSectionProps {
  centerHandle: string;
  centerXUserId: string | null;
  trustState: TrustState;
  associates: AssociateAccount[];
  isModalOpen: boolean;
  onOpenModal: () => void;
  onCloseModal: () => void;
}

const VIEW_W = 1000;
const VIEW_H = 700;
const CENTER_X = VIEW_W / 2;
const CENTER_Y = VIEW_H / 2;

function AvatarBadge({
  handle,
  size = 22,
  dark = false,
}: {
  handle: string;
  size?: number;
  dark?: boolean;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <span
        style={{ width: size, height: size }}
        className={`rounded-full font-mono text-[9px] font-bold flex items-center justify-center shrink-0 ${
          dark ? 'bg-white text-[#09090B]' : 'bg-[#09090B] text-white'
        }`}
      >
        {handle.slice(0, 2).toUpperCase()}
      </span>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`https://unavatar.io/x/${encodeURIComponent(handle)}`}
      alt={`@${handle}`}
      width={size}
      height={size}
      onError={() => setFailed(true)}
      className="rounded-full object-cover border border-zinc-200/80 bg-white shrink-0"
      style={{ width: size, height: size }}
    />
  );
}

function CopyChip({ value, label }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {
      // Clipboard blocked in non-HTTPS contexts
    }
  };

  return (
    <button
      type="button"
      onClick={onCopy}
      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-zinc-200 bg-white text-[11px] font-mono text-[#52525B] hover:text-[#09090B] hover:border-zinc-400 transition-colors"
    >
      {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
      <span>{copied ? 'Copied' : (label ?? 'Copy')}</span>
    </button>
  );
}

function CircleStage({
  centerHandle,
  centerXUserId,
  trustState,
  associates,
  replayKey,
  large = false,
}: {
  centerHandle: string;
  centerXUserId: string | null;
  trustState: TrustState;
  associates: AssociateAccount[];
  replayKey: number;
  large?: boolean;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(0);

  const activeIdx = hoveredIdx ?? selectedIdx;
  const activeAssoc = activeIdx !== null ? associates[activeIdx] ?? null : null;

  const nodes = useMemo(() => {
    const count = associates.length;
    const rx = count > 10 ? 372 : 330;
    const ry = count > 10 ? 252 : 225;
    return associates.map((assoc, idx) => {
      const angle = (idx / Math.max(count, 1)) * Math.PI * 2 - Math.PI / 2;
      const x = CENTER_X + Math.cos(angle) * rx;
      const y = CENTER_Y + Math.sin(angle) * ry;
      return {
        assoc,
        idx,
        x,
        y,
        leftPct: (x / VIEW_W) * 100,
        topPct: (y / VIEW_H) * 100,
      };
    });
  }, [associates]);

  const accentStroke =
    trustState === 'black' ? '#09090B' : trustState === 'yellow' ? '#D97706' : '#059669';

  return (
    <div className="space-y-4">
      {/* Interactive Radial Stage (Desktop / Tablet) */}
      <div
        key={replayKey}
        className={`relative hidden sm:block w-full mx-auto overflow-hidden rounded-2xl border border-zinc-200/80 bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.95)_0%,rgba(241,245,249,0.75)_72%,rgba(226,232,240,0.45)_100%)] ${
          large ? 'h-[540px] lg:h-[600px]' : 'h-[470px] lg:h-[520px]'
        }`}
      >
        <svg
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full pointer-events-none"
        >
          {/* Subtle Concentric Orbital Rings */}
          <ellipse
            cx={CENTER_X}
            cy={CENTER_Y}
            rx={210}
            ry={145}
            fill="none"
            stroke="rgba(161, 161, 170, 0.22)"
            strokeWidth="1.2"
            strokeDasharray="4 6"
          />
          <ellipse
            cx={CENTER_X}
            cy={CENTER_Y}
            rx={372}
            ry={252}
            fill="none"
            stroke="rgba(161, 161, 170, 0.26)"
            strokeWidth="1.2"
            strokeDasharray="6 8"
          />

          {/* Spoke Connections + Flowing Energy Packets */}
          {nodes.map((node) => {
            const isHighlighted = activeIdx === node.idx;
            const isDimmed = activeIdx !== null && !isHighlighted;
            return (
              <g
                key={`spoke-${node.assoc.handle}-${node.idx}`}
                style={{ opacity: isDimmed ? 0.24 : 1, transition: 'opacity 220ms ease' }}
              >
                <line
                  x1={CENTER_X}
                  y1={CENTER_Y}
                  x2={node.x}
                  y2={node.y}
                  stroke={isHighlighted ? accentStroke : 'rgba(113, 113, 122, 0.35)'}
                  strokeWidth={isHighlighted ? 2.6 : 1.4}
                />
                <line
                  x1={CENTER_X}
                  y1={CENTER_Y}
                  x2={node.x}
                  y2={node.y}
                  stroke={isHighlighted ? accentStroke : 'rgba(9, 9, 11, 0.42)'}
                  strokeWidth={isHighlighted ? 2.6 : 1.5}
                  strokeDasharray="7 11"
                  className="circle-line-flow"
                />
                {(isHighlighted || node.idx % 3 === 0) && (
                  <circle
                    r={isHighlighted ? 4.5 : 3}
                    fill={isHighlighted ? '#EF4444' : accentStroke}
                  >
                    <animateMotion
                      dur={isHighlighted ? '1.35s' : '2.8s'}
                      begin={`${(node.idx * 0.14).toFixed(2)}s`}
                      repeatCount="indefinite"
                      path={`M ${CENTER_X} ${CENTER_Y} L ${node.x} ${node.y}`}
                    />
                  </circle>
                )}
              </g>
            );
          })}
        </svg>

        {/* Center Hub Node */}
        <div
          style={{ left: '50%', top: '50%', transform: 'translate(-50%, -50%)' }}
          className="absolute z-20 flex flex-col items-center gap-1.5"
        >
          <a
            href={`https://x.com/${encodeURIComponent(centerHandle)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="circle-hub-pulse group flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-[#09090B] text-white border border-zinc-800 hover:scale-[1.03] transition-transform"
          >
            <AvatarBadge handle={centerHandle} size={32} dark />
            <div className="text-left">
              <div className="font-mono text-xs sm:text-sm font-bold leading-tight">
                @{centerHandle}
              </div>
              <div className="font-mono text-[10px] text-zinc-300 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
                <span>{associates.length} Circle Links</span>
              </div>
            </div>
          </a>
        </div>

        {/* 14 Surrounding Associate Pop-In Nodes */}
        {nodes.map((node) => {
          const isHighlighted = activeIdx === node.idx;
          const isDimmed = activeIdx !== null && !isHighlighted;
          return (
            <button
              key={`node-${node.assoc.handle}-${node.idx}`}
              type="button"
              onMouseEnter={() => setHoveredIdx(node.idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              onClick={() => setSelectedIdx(node.idx)}
              style={{
                left: `${node.leftPct}%`,
                top: `${node.topPct}%`,
                animationDelay: `${node.idx * 45}ms`,
              }}
              className={`circle-node-pop absolute z-10 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-mono transition-all cursor-pointer ${
                isHighlighted
                  ? 'z-30 bg-[#09090B] text-white border-[#09090B] shadow-lg ring-4 ring-zinc-900/10'
                  : isDimmed
                    ? 'bg-white/75 text-[#52525B] border-zinc-200/70 opacity-65'
                    : 'bg-white/95 text-[#09090B] border-zinc-200/90 shadow-xs hover:border-[#09090B] hover:shadow-md'
              }`}
            >
              <AvatarBadge handle={node.assoc.handle} size={18} dark={isHighlighted} />
              <span>@{node.assoc.handle}</span>
              {node.assoc.label && (
                <span
                  className={`px-1.5 py-0.2 rounded text-[9px] uppercase font-semibold ${
                    isHighlighted
                      ? 'bg-white/20 text-white'
                      : 'bg-amber-500/15 text-amber-800'
                  }`}
                >
                  {node.assoc.label}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Compact Responsive Grid for Small Phones (<640px) */}
      <div className="grid grid-cols-2 gap-2 sm:hidden">
        {associates.map((assoc, idx) => {
          const isSelected = activeIdx === idx;
          return (
            <button
              key={`mob-${assoc.handle}-${idx}`}
              type="button"
              onClick={() => setSelectedIdx(idx)}
              className={`flex items-center gap-2 px-2.5 py-2 rounded-xl border text-left text-[11px] font-mono transition-all ${
                isSelected
                  ? 'bg-[#09090B] text-white border-[#09090B]'
                  : 'bg-white/85 text-[#09090B] border-zinc-200'
              }`}
            >
              <AvatarBadge handle={assoc.handle} size={20} dark={isSelected} />
              <span className="truncate">@{assoc.handle}</span>
            </button>
          );
        })}
      </div>

      {/* Selected Circle Member Inspector Bar */}
      {activeAssoc && (
        <div className="rounded-2xl border border-zinc-200/90 bg-white/85 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <AvatarBadge handle={activeAssoc.handle} size={30} />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-sm font-semibold text-[#09090B]">
                  @{activeAssoc.handle}
                </span>
                {activeAssoc.label && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-900 font-mono text-[10px] font-medium">
                    {activeAssoc.label}
                  </span>
                )}
                <span className="px-2 py-0.5 rounded-full border border-zinc-200 bg-zinc-50 font-mono text-[10px] text-[#52525B]">
                  Linked to @{centerHandle}
                </span>
              </div>
              <div className="font-mono text-[11px] text-[#52525B] truncate">
                {activeAssoc.xUserId
                  ? `X ID: ${activeAssoc.xUserId}`
                  : centerXUserId
                    ? `Associated with @${centerHandle} (ID: ${centerXUserId})`
                    : `Connected network account`}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <CopyChip value={`@${activeAssoc.handle}`} label="Copy @handle" />
            <a
              href={`https://x.com/${encodeURIComponent(activeAssoc.handle)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#09090B] text-white text-xs font-mono hover:bg-zinc-800 transition-colors"
            >
              <span>Open X Profile</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      )}
    </div>
  );
}

export function CircleGraphSection({
  centerHandle,
  centerXUserId,
  trustState,
  associates,
  isModalOpen,
  onOpenModal,
  onCloseModal,
}: CircleGraphSectionProps) {
  const [replayKey, setReplayKey] = useState(0);

  useEffect(() => {
    if (!isModalOpen) return;
    setReplayKey((k) => k + 1);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseModal();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isModalOpen, onCloseModal]);

  if (associates.length === 0) return null;

  return (
    <>
      {/* Embedded "The Circle" Glass Window */}
      <section id="circle" className="glass-card rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-wider font-semibold text-[#09090B]">
              <Orbit className="w-4 h-4" />
              <span>The Circle · Connected Network ({associates.length})</span>
            </div>
            <p className="text-xs text-[#52525B]">
              Interactive radial ring linking associated X accounts directly to @{centerHandle}.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setReplayKey((k) => k + 1)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-zinc-200 bg-white/90 text-xs font-mono text-[#52525B] hover:text-[#09090B] hover:border-zinc-400 transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Replay Pop-In</span>
            </button>
            <button
              type="button"
              onClick={onOpenModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#09090B] text-white text-xs font-mono hover:bg-zinc-800 transition-colors shadow-xs"
            >
              <Maximize2 className="w-3 h-3" />
              <span>Open Circle Window</span>
            </button>
          </div>
        </div>

        <CircleStage
          centerHandle={centerHandle}
          centerXUserId={centerXUserId}
          trustState={trustState}
          associates={associates}
          replayKey={replayKey}
        />
      </section>

      {/* Pop-Out Modal Window: "The Circle" */}
      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="The Circle Network Window"
          onClick={onCloseModal}
          className="fixed inset-0 z-50 bg-zinc-950/55 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-5xl rounded-3xl border border-white/85 bg-[#F8FAFC]/95 backdrop-blur-2xl shadow-2xl p-5 sm:p-6 space-y-4 my-auto"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200/80 pb-3.5">
              <div className="flex items-center gap-2.5">
                <span className="p-2 rounded-xl bg-[#09090B] text-white">
                  <Sparkles className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="font-mono text-sm sm:text-base font-bold text-[#09090B]">
                    The Circle — @{centerHandle}
                  </h3>
                  <p className="text-[11px] font-mono text-[#52525B]">
                    {associates.length} associated accounts mapped · Click any node to inspect
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setReplayKey((k) => k + 1)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-zinc-200 bg-white text-xs font-mono text-[#09090B] hover:border-zinc-400 transition-colors"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Replay</span>
                </button>
                <button
                  type="button"
                  onClick={onCloseModal}
                  aria-label="Close The Circle window"
                  className="p-2 rounded-full border border-zinc-200 bg-white text-[#09090B] hover:bg-zinc-100 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <CircleStage
              centerHandle={centerHandle}
              centerXUserId={centerXUserId}
              trustState={trustState}
              associates={associates}
              replayKey={replayKey}
              large
            />
          </div>
        </div>
      )}
    </>
  );
}
