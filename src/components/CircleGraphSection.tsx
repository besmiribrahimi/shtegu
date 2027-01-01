'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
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

function ellipsePath(cx: number, cy: number, rx: number, ry: number): string {
  return `M ${cx - rx} ${cy} A ${rx} ${ry} 0 1 0 ${cx + rx} ${cy} A ${rx} ${ry} 0 1 0 ${cx - rx} ${cy}`;
}

/**
 * Lightweight 60fps ambient particle field floating across The Circle canvas.
 */
function AmbientParticleCanvas({ accentColor }: { accentColor: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    let animId = 0;
    let width = 0;
    let height = 0;

    interface Particle {
      x: number;
      y: number;
      vx: number;
      vy: number;
      r: number;
      alpha: number;
      warm: boolean;
    }

    const particles: Particle[] = [];
    const COUNT = 44;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (particles.length === 0) {
        for (let i = 0; i < COUNT; i++) {
          particles.push({
            x: Math.random() * width,
            y: Math.random() * height,
            vx: (Math.random() - 0.5) * 0.55,
            vy: (Math.random() - 0.5) * 0.55,
            r: 1.2 + Math.random() * 1.9,
            alpha: 0.18 + Math.random() * 0.35,
            warm: i % 5 === 0,
          });
        }
      }
    };

    resize();
    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    const tick = () => {
      if (document.hidden) {
        animId = 0;
        return;
      }

      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i]!;
        p.x += p.vx;
        p.y += p.vy;

        if (p.x < 0) p.x = width;
        if (p.x > width) p.x = 0;
        if (p.y < 0) p.y = height;
        if (p.y > height) p.y = 0;

        // Draw subtle constellation bridges between nearby particles
        for (let j = i + 1; j < particles.length; j++) {
          const q = particles[j]!;
          const dx = p.x - q.x;
          const dy = p.y - q.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < 110 * 110) {
            const linkAlpha = (1 - Math.sqrt(distSq) / 110) * 0.14;
            ctx.strokeStyle = `rgba(24, 24, 27, ${linkAlpha.toFixed(3)})`;
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(q.x, q.y);
            ctx.stroke();
          }
        }

        ctx.fillStyle = p.warm
          ? `rgba(239, 68, 68, ${Math.min(p.alpha + 0.12, 0.6)})`
          : accentColor === '#09090B'
            ? `rgba(24, 24, 27, ${p.alpha})`
            : `rgba(217, 119, 6, ${p.alpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      animId = window.requestAnimationFrame(tick);
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        if (animId) {
          window.cancelAnimationFrame(animId);
          animId = 0;
        }
      } else if (!animId) {
        animId = window.requestAnimationFrame(tick);
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    if (!document.hidden) {
      animId = window.requestAnimationFrame(tick);
    }

    return () => {
      if (animId) window.cancelAnimationFrame(animId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      ro.disconnect();
    };
  }, [accentColor]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="absolute inset-0 w-full h-full pointer-events-none"
    />
  );
}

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

  const { nodes, rx, ry, innerRx, innerRy, outerRingPath, innerRingPath } = useMemo(() => {
    const count = associates.length;
    const outerRx = count > 10 ? 374 : 330;
    const outerRy = count > 10 ? 254 : 225;
    const inRx = Math.round(outerRx * 0.56);
    const inRy = Math.round(outerRy * 0.56);

    const mapped = associates.map((assoc, idx) => {
      const angle = (idx / Math.max(count, 1)) * Math.PI * 2 - Math.PI / 2;
      const x = CENTER_X + Math.cos(angle) * outerRx;
      const y = CENTER_Y + Math.sin(angle) * outerRy;
      return {
        assoc,
        idx,
        x,
        y,
        leftPct: (x / VIEW_W) * 100,
        topPct: (y / VIEW_H) * 100,
      };
    });

    return {
      nodes: mapped,
      rx: outerRx,
      ry: outerRy,
      innerRx: inRx,
      innerRy: inRy,
      outerRingPath: ellipsePath(CENTER_X, CENTER_Y, outerRx, outerRy),
      innerRingPath: ellipsePath(CENTER_X, CENTER_Y, inRx, inRy),
    };
  }, [associates]);

  const accentStroke =
    trustState === 'black' ? '#09090B' : trustState === 'yellow' ? '#D97706' : '#059669';

  return (
    <div className="space-y-4">
      {/* Interactive Radial Stage (Desktop / Tablet) */}
      <div
        key={replayKey}
        className={`relative hidden sm:block w-full mx-auto overflow-hidden rounded-2xl border border-zinc-200/80 bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.96)_0%,rgba(241,245,249,0.78)_68%,rgba(226,232,240,0.52)_100%)] ${
          large ? 'h-[540px] lg:h-[600px]' : 'h-[470px] lg:h-[520px]'
        }`}
      >
        {/* Ambient 60fps Drifting Particle Constellation Layer */}
        <AmbientParticleCanvas accentColor={accentStroke} />

        {/* Subtle Rotating Radar Sweep & Sonar Rings */}
        <div
          aria-hidden="true"
          style={{
            left: '50%',
            top: '50%',
            width: '820px',
            height: '820px',
            background:
              'conic-gradient(from 0deg, rgba(239,68,68,0.08) 0deg, rgba(9,9,11,0.05) 38deg, transparent 88deg, transparent 360deg)',
          }}
          className="circle-sweep absolute rounded-full pointer-events-none"
        />
        <div
          aria-hidden="true"
          style={{ left: '50%', top: '50%', width: '540px', height: '540px' }}
          className="circle-sonar-ring absolute rounded-full border border-zinc-900/15 pointer-events-none"
        />
        <div
          aria-hidden="true"
          style={{
            left: '50%',
            top: '50%',
            width: '540px',
            height: '540px',
            animationDelay: '1.8s',
          }}
          className="circle-sonar-ring absolute rounded-full border border-rose-500/20 pointer-events-none"
        />

        <svg
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full pointer-events-none"
        >
          {/* Animated Inner & Outer Orbital Rings */}
          <ellipse
            cx={CENTER_X}
            cy={CENTER_Y}
            rx={innerRx}
            ry={innerRy}
            fill="none"
            stroke="rgba(113, 113, 122, 0.25)"
            strokeWidth="1.2"
            strokeDasharray="4 7"
            className="circle-line-flow-reverse"
          />
          <ellipse
            cx={CENTER_X}
            cy={CENTER_Y}
            rx={rx}
            ry={ry}
            fill="none"
            stroke="rgba(113, 113, 122, 0.28)"
            strokeWidth="1.3"
            strokeDasharray="6 9"
            className="circle-line-flow"
          />

          {/* Neighbor Perimeter Bridges Connecting Ring Members */}
          {nodes.length > 2 &&
            nodes.map((node, idx) => {
              const next = nodes[(idx + 1) % nodes.length]!;
              const touchesActive = activeIdx === idx || activeIdx === (idx + 1) % nodes.length;
              return (
                <line
                  key={`ring-link-${idx}`}
                  x1={node.x}
                  y1={node.y}
                  x2={next.x}
                  y2={next.y}
                  stroke={touchesActive ? 'rgba(9, 9, 11, 0.36)' : 'rgba(161, 161, 170, 0.2)'}
                  strokeWidth={touchesActive ? 1.5 : 1}
                  strokeDasharray="3 6"
                  className="circle-line-flow"
                />
              );
            })}

          {/* Orbiting Ring Tracker Particles */}
          {[0, 1, 2, 3, 4, 5].map((slot) => (
            <circle
              key={`outer-orbiter-${slot}`}
              r={slot % 2 === 0 ? 3.2 : 2.5}
              fill={slot % 2 === 0 ? '#EF4444' : accentStroke}
              opacity={0.8}
            >
              <animateMotion
                dur="22s"
                begin={`-${(slot * 3.66).toFixed(2)}s`}
                repeatCount="indefinite"
                path={outerRingPath}
              />
            </circle>
          ))}
          {[0, 1, 2, 3].map((slot) => (
            <circle
              key={`inner-orbiter-${slot}`}
              r={2.4}
              fill="#09090B"
              opacity={0.55}
            >
              <animateMotion
                dur="15s"
                begin={`-${(slot * 3.75).toFixed(2)}s`}
                repeatCount="indefinite"
                path={innerRingPath}
                keyPoints="1;0"
                keyTimes="0;1"
                calcMode="linear"
              />
            </circle>
          ))}

          {/* Spoke Connections + Bi-Directional Signal Packets on EVERY Spoke */}
          {nodes.map((node) => {
            const isHighlighted = activeIdx === node.idx;
            const isDimmed = activeIdx !== null && !isHighlighted;
            const outboundPath = `M ${CENTER_X} ${CENTER_Y} L ${node.x} ${node.y}`;
            const inboundPath = `M ${node.x} ${node.y} L ${CENTER_X} ${CENTER_Y}`;
            const baseDur = isHighlighted ? '1.25s' : `${2.1 + (node.idx % 4) * 0.28}s`;
            const returnDur = isHighlighted ? '1.65s' : `${2.6 + (node.idx % 3) * 0.35}s`;

            return (
              <g
                key={`spoke-${node.assoc.handle}-${node.idx}`}
                style={{ opacity: isDimmed ? 0.34 : 1, transition: 'opacity 220ms ease' }}
              >
                <line
                  x1={CENTER_X}
                  y1={CENTER_Y}
                  x2={node.x}
                  y2={node.y}
                  stroke={isHighlighted ? accentStroke : 'rgba(113, 113, 122, 0.32)'}
                  strokeWidth={isHighlighted ? 2.6 : 1.35}
                />
                <line
                  x1={CENTER_X}
                  y1={CENTER_Y}
                  x2={node.x}
                  y2={node.y}
                  stroke={isHighlighted ? '#EF4444' : 'rgba(9, 9, 11, 0.45)'}
                  strokeWidth={isHighlighted ? 2.4 : 1.5}
                  strokeDasharray="6 10"
                  className="circle-line-flow"
                />

                {/* Outbound Pulse (Hub -> Associate) */}
                <circle
                  r={isHighlighted ? 7.5 : 4.5}
                  fill={isHighlighted ? 'rgba(239, 68, 68, 0.25)' : 'rgba(239, 68, 68, 0.14)'}
                >
                  <animateMotion
                    dur={baseDur}
                    begin={`${(node.idx * 0.19).toFixed(2)}s`}
                    repeatCount="indefinite"
                    path={outboundPath}
                  />
                </circle>
                <circle
                  r={isHighlighted ? 3.8 : 2.6}
                  fill={isHighlighted ? '#EF4444' : '#09090B'}
                >
                  <animateMotion
                    dur={baseDur}
                    begin={`${(node.idx * 0.19).toFixed(2)}s`}
                    repeatCount="indefinite"
                    path={outboundPath}
                  />
                </circle>

                {/* Return Echo Pulse (Associate -> Hub) */}
                <circle
                  r={isHighlighted ? 3 : 2}
                  fill={isHighlighted ? '#09090B' : 'rgba(82, 82, 91, 0.72)'}
                >
                  <animateMotion
                    dur={returnDur}
                    begin={`${(0.6 + node.idx * 0.23).toFixed(2)}s`}
                    repeatCount="indefinite"
                    path={inboundPath}
                  />
                </circle>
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

        {/* Surrounding Associate Pop-In Nodes */}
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
                  ? 'z-30 bg-[#09090B] text-white border-[#09090B] shadow-lg ring-4 ring-rose-500/15'
                  : isDimmed
                    ? 'bg-white/80 text-[#52525B] border-zinc-200/70 opacity-75'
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
