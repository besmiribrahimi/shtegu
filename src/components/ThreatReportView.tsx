'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Check,
  CheckCircle2,
  Cpu,
  FileText,
  Lock,
  Network,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import {
  EMERGENCY_PLAYBOOK,
  OFF_TOKEN_ATTACKS,
  ONCHAIN_TRAPS,
  REPORT_HERO_KPIS,
  SCAMMER_SCRIPTS,
  SYNDICATE_TACTICS,
  THREAT_METRICS,
  VERIFICATION_CHECKLIST,
  VERIFICATION_MATRIX,
} from '@/lib/threat-report-data';

const SECTION_NAV = [
  { id: 'numbers', label: '1. Threat Numbers' },
  { id: 'scripts', label: '2. 6 Scammer Scripts' },
  { id: 'syndicates', label: '3. Shill Syndicates' },
  { id: 'onchain', label: '4. On-Chain Traps' },
  { id: 'matrix', label: '5. Avoid vs Legit' },
  { id: 'checklist', label: '6. 5-Min Checklist' },
  { id: 'playbook', label: '7. Playbook' },
];

export function ThreatReportView() {
  const [checkedSteps, setCheckedSteps] = useState<number[]>([]);

  const toggleStep = (step: number) => {
    setCheckedSteps((prev) =>
      prev.includes(step) ? prev.filter((item) => item !== step) : [...prev, step]
    );
  };

  const completionPct = Math.round((checkedSteps.length / VERIFICATION_CHECKLIST.length) * 100);

  return (
    <div className="space-y-6">
      {/* HERO & PUBLICATION HEADER */}
      <section className="glass-card rounded-3xl p-5 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-white/10 bg-white/[0.05] text-xs font-mono text-zinc-400 hover:text-white hover:border-white/25 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Search</span>
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-zinc-100 text-[#09090B] font-mono text-[11px] font-medium">
              <FileText className="w-3 h-3" />
              <span>2026 Intelligence Report</span>
            </span>
            <Link
              href="/submit"
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-white/10 bg-zinc-950/90 text-xs font-mono text-zinc-100 hover:border-white/25 transition-colors"
            >
              <span>Submit Receipts →</span>
            </Link>
          </div>
        </div>

        <div className="space-y-3 max-w-4xl">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-zinc-400">
            Prepared for publication on shtegu.app · 2025–2026 Field Research
          </p>
          <h1 className="text-2xl sm:text-4xl font-semibold tracking-tight text-zinc-100 leading-tight">
            The Shtegu 2026 Crypto Threat Intelligence Report: Scammer Scripts, Shill Networks,
            On-Chain Traps &amp; How to Verify Legit Accounts
          </h1>
          <p className="text-sm sm:text-base text-zinc-400 leading-relaxed">
            Research compiled from 2025–2026 on-chain investigations, threat intelligence reports,
            and live Crypto Twitter / Telegram tracking.
          </p>
        </div>

        {/* Highlight KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {REPORT_HERO_KPIS.map((kpi) => (
            <div
              key={kpi.label}
              className="rounded-2xl border border-white/10 bg-white/[0.05] p-3.5 sm:p-4 space-y-1"
            >
              <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                {kpi.label}
              </div>
              <div className="font-mono text-xl sm:text-2xl font-bold text-zinc-100 tracking-tight">
                {kpi.value}
              </div>
              <div className="text-[11px] text-zinc-400 leading-snug">{kpi.sub}</div>
            </div>
          ))}
        </div>

        {/* Sticky-friendly Quick Jumper Pills */}
        <div className="pt-4 border-t border-white/[0.08] flex flex-wrap gap-1.5">
          {SECTION_NAV.map((sec) => (
            <a
              key={sec.id}
              href={`#${sec.id}`}
              className="px-3 py-1.5 rounded-full border border-white/10 bg-white/[0.05] text-xs font-mono text-zinc-400 hover:text-white hover:border-white/30 transition-colors"
            >
              {sec.label}
            </a>
          ))}
        </div>
      </section>

      {/* SECTION 1: HARD NUMBERS */}
      <section id="numbers" className="glass-card rounded-3xl p-5 sm:p-7 space-y-5 scroll-mt-20">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-zinc-400">
            <BarChart3 className="w-4 h-4 text-zinc-100" />
            <span>Section 01</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-zinc-100">
            1. The 2026 Threat Landscape in Hard Numbers
          </h2>
          <p className="text-sm text-zinc-400 leading-relaxed">
            Modern crypto scams are no longer isolated lone actors running obvious phishing links.
            They operate as industrialized extraction pipelines combining bought social media
            accounts, botted Telegram channels, automated launchpads, and multi-wallet on-chain
            bundlers.
          </p>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-white/[0.05]">
          <table className="w-full text-left border-collapse min-w-[720px]">
            <thead>
              <tr className="border-b border-white/10 bg-white/[0.03] font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                <th className="py-3 px-4">Metric</th>
                <th className="py-3 px-4">Verified Figure</th>
                <th className="py-3 px-4">Scope &amp; Timeframe</th>
                <th className="py-3 px-4">Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200/75 text-xs sm:text-sm">
              {THREAT_METRICS.map((row) => (
                <tr key={row.metric} className="hover:bg-white/[0.07] transition-colors align-top">
                  <td className="py-3 px-4 font-medium text-zinc-100">{row.metric}</td>
                  <td className="py-3 px-4 font-mono text-xs font-semibold text-zinc-100">
                    {row.figure}
                  </td>
                  <td className="py-3 px-4 text-xs text-zinc-400">{row.scope}</td>
                  <td className="py-3 px-4 font-mono text-[11px] text-zinc-400 whitespace-nowrap">
                    {row.source}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="rounded-2xl border border-white/15 bg-zinc-100 text-[#09090B] p-4 sm:p-5 space-y-1.5">
          <div className="font-mono text-[11px] uppercase tracking-wider text-zinc-300">
            What the shift means
          </div>
          <p className="text-xs sm:text-sm text-zinc-200 leading-relaxed">
            Classic EVM wallet-drainer losses dropped 83% from 2024 to 2025 because wallets added
            transaction simulation and phishing warnings. Attackers did not quit—they pivoted hard
            into memecoin pump-and-dumps, Telegram call-channel extraction, and social-engineered
            malware (ClickFix / fake video-call apps) that bypasses wallet warnings entirely.
          </p>
        </div>
      </section>

      {/* SECTION 2: 6 COPY-PASTE SCRIPTS */}
      <section id="scripts" className="space-y-4 scroll-mt-20">
        <div className="glass-card rounded-3xl p-5 sm:p-7 space-y-2">
          <div className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-zinc-400">
            <Terminal className="w-4 h-4 text-zinc-100" />
            <span>Section 02</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-zinc-100">
            2. Decoding Scammer Language: The 6 Copy-Paste Scripts
          </h2>
          <p className="text-sm text-zinc-400 leading-relaxed">
            Most Crypto Twitter (CT) and Telegram scams reuse a small set of battle-tested
            templates. Learning to spot the exact phrasing—and why it is written that way—eliminates
            the majority of traps before you ever click a link.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {SCAMMER_SCRIPTS.map((script) => {
            const badgeStyle =
              script.severity === 'crimson'
                ? 'border-rose-500/35 bg-rose-950/35 text-rose-300'
                : script.severity === 'black'
                  ? 'border-zinc-100 bg-zinc-100 text-[#09090B] font-medium'
                  : 'border-amber-500/35 bg-amber-950/35 text-amber-300';

            return (
              <article
                key={script.number}
                className="glass-card rounded-3xl p-5 sm:p-6 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-zinc-400">
                      SCRIPT #{script.number}
                    </span>
                    {script.badge && (
                      <span
                        className={`px-2.5 py-0.5 rounded-full border font-mono text-[11px] font-medium ${badgeStyle}`}
                      >
                        {script.badge}
                      </span>
                    )}
                  </div>

                  <h3 className="text-base sm:text-lg font-semibold text-zinc-100">
                    {script.title}
                  </h3>

                  <blockquote className="rounded-2xl border border-white/10 bg-white/[0.06] p-3.5 font-mono text-xs text-zinc-100 leading-relaxed">
                    {script.quote}
                  </blockquote>

                  {script.target && (
                    <div className="text-xs font-mono text-zinc-400">
                      <strong className="text-zinc-100">Who it targets:</strong> {script.target}
                    </div>
                  )}

                  <div className="space-y-2 pt-1">
                    <div className="font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                      {script.heading}
                    </div>
                    <ul className="space-y-2 text-xs sm:text-sm text-zinc-300 leading-relaxed">
                      {script.points.map((pt, idx) => (
                        <li key={idx} className="flex gap-2">
                          <span className="font-mono text-zinc-100 mt-0.5">•</span>
                          <span>
                            {pt.label && (
                              <strong className="text-zinc-100">{pt.label}: </strong>
                            )}
                            {pt.text}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* SECTION 3: SHILL SYNDICATES */}
      <section id="syndicates" className="glass-card rounded-3xl p-5 sm:p-7 space-y-5 scroll-mt-20">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-zinc-400">
            <Network className="w-4 h-4 text-zinc-100" />
            <span>Section 03</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-zinc-100">
            3. Behind the Curtain: How Shill Syndicates Operate
          </h2>
          <p className="text-sm text-zinc-400 leading-relaxed">
            When you see 15 different accounts posting identical coins, identical typos, and
            identical bios, it is rarely a coincidence—it is usually one operator or a small crew
            managing a fleet of recycled accounts.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {SYNDICATE_TACTICS.map((tactic, idx) => (
            <div
              key={tactic.title}
              className="rounded-2xl border border-white/10 bg-white/[0.05] p-4 sm:p-5 space-y-1.5"
            >
              <div className="font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                Tactic 0{idx + 1}
              </div>
              <h3 className="text-sm sm:text-base font-semibold text-zinc-100">
                {tactic.title}
              </h3>
              <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
                {tactic.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* SECTION 4: TECHNICAL & ON-CHAIN TRAPS */}
      <section id="onchain" className="glass-card rounded-3xl p-5 sm:p-7 space-y-5 scroll-mt-20">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-zinc-400">
            <Cpu className="w-4 h-4 text-zinc-100" />
            <span>Section 04</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-zinc-100">
            4. Technical &amp; On-Chain Traps (Beyond the Basics)
          </h2>
          <div className="rounded-2xl border border-amber-500/35 bg-amber-950/35 px-4 py-3 text-xs sm:text-sm text-amber-200 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
            <span>
              The old 3-point crypto checklist—<strong>&ldquo;Mint revoked, Freeze revoked, LP burned&rdquo;</strong>—is
              obsolete in 2026. Scammers routinely pass all three checks and still drain 100% of
              buyer capital.
            </span>
          </div>
        </div>

        <div className="space-y-2.5">
          <h3 className="font-mono text-xs uppercase tracking-wider font-semibold text-zinc-100">
            Token &amp; Launchpad Traps (Solana &amp; EVM)
          </h3>
          <div className="overflow-x-auto rounded-2xl border border-white/10 bg-white/[0.05]">
            <table className="w-full text-left border-collapse min-w-[740px]">
              <thead>
                <tr className="border-b border-white/10 bg-white/[0.03] font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                  <th className="py-3 px-4 w-56">Trap</th>
                  <th className="py-3 px-4">How It Steals Your Money</th>
                  <th className="py-3 px-4">How to Spot It Before Buying</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200/75 text-xs sm:text-sm">
                {ONCHAIN_TRAPS.map((row) => (
                  <tr key={row.trap} className="hover:bg-white/[0.07] transition-colors align-top">
                    <td className="py-3.5 px-4 font-semibold text-zinc-100">{row.trap}</td>
                    <td className="py-3.5 px-4 text-zinc-300 leading-relaxed">{row.mechanism}</td>
                    <td className="py-3.5 px-4 text-zinc-100 font-mono text-xs leading-relaxed">
                      {row.detection}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-2.5 pt-2">
          <h3 className="font-mono text-xs uppercase tracking-wider font-semibold text-zinc-100">
            Off-Token Wallet Attacks
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {OFF_TOKEN_ATTACKS.map((atk) => (
              <div
                key={atk.title}
                className="rounded-2xl border border-rose-500/30 bg-rose-950/25 p-4 space-y-1.5"
              >
                <div className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-rose-300">
                  <Lock className="w-3.5 h-3.5" />
                  <span>{atk.title}</span>
                </div>
                <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">{atk.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 5: AVOID VS LEGIT MATRIX */}
      <section id="matrix" className="glass-card rounded-3xl p-5 sm:p-7 space-y-5 scroll-mt-20">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-zinc-400">
            <ShieldCheck className="w-4 h-4 text-zinc-100" />
            <span>Section 05</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-zinc-100">
            5. What to Avoid vs. What Looks Legit (Master Matrix)
          </h2>
          <p className="text-sm text-zinc-400 leading-relaxed">
            Use this side-by-side matrix to separate extraction farms from real builders,
            researchers, and transparent traders.
          </p>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-white/[0.05]">
          <table className="w-full text-left border-collapse min-w-[740px]">
            <thead>
              <tr className="border-b border-white/10 bg-white/[0.03] font-mono text-[11px] uppercase tracking-wider">
                <th className="py-3 px-4 text-zinc-400 w-48">Category</th>
                <th className="py-3 px-4 text-rose-300">🚫 AVOID (Red Flags / Blacklist Signals)</th>
                <th className="py-3 px-4 text-emerald-300">
                  ✅ LOOK FOR (Green Signals / Legit Behavior)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200/75 text-xs sm:text-sm">
              {VERIFICATION_MATRIX.map((row) => (
                <tr key={row.category} className="align-top">
                  <td className="py-3.5 px-4 font-mono text-xs font-semibold text-zinc-100">
                    {row.category}
                  </td>
                  <td className="py-3.5 px-4 bg-rose-950/25 text-zinc-200 leading-relaxed">
                    {row.avoid}
                  </td>
                  <td className="py-3.5 px-4 bg-emerald-950/25 text-zinc-200 leading-relaxed">
                    {row.lookFor}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* SECTION 6: INTERACTIVE 5-MINUTE CHECKLIST */}
      <section id="checklist" className="glass-card rounded-3xl p-5 sm:p-7 space-y-5 scroll-mt-20">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-zinc-400">
              <CheckCircle2 className="w-4 h-4 text-zinc-100" />
              <span>Section 06 · Interactive Audit</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-zinc-100">
              6. The Shtegu 5-Minute Verification Checklist
            </h2>
            <p className="text-sm text-zinc-400">
              Before you buy a token, trust an X account, or join a Telegram group, run this
              sequence in order:
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="px-3 py-1.5 rounded-xl border border-white/10 bg-white/[0.05] font-mono text-xs text-zinc-100">
              {checkedSteps.length} / {VERIFICATION_CHECKLIST.length} Complete ({completionPct}%)
            </div>
            {checkedSteps.length > 0 && (
              <button
                type="button"
                onClick={() => setCheckedSteps([])}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-white/10 bg-zinc-950/90 text-xs font-mono text-zinc-400 hover:text-white"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>

        <div className="h-1.5 w-full rounded-full bg-white/[0.1] overflow-hidden">
          <div
            className="h-full bg-[#09090B] transition-all duration-300"
            style={{ width: `${completionPct}%` }}
          />
        </div>

        <div className="space-y-3">
          {VERIFICATION_CHECKLIST.map((item) => {
            const done = checkedSteps.includes(item.step);
            return (
              <div
                key={item.step}
                onClick={() => toggleStep(item.step)}
                role="checkbox"
                aria-checked={done}
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === ' ' || e.key === 'Enter') {
                    e.preventDefault();
                    toggleStep(item.step);
                  }
                }}
                className={`rounded-2xl border p-4 sm:p-5 cursor-pointer transition-all select-none ${
                  done
                    ? 'border-emerald-500/35 bg-emerald-950/25'
                    : 'border-white/10 bg-white/[0.05] hover:border-white/25'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <div
                    className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                      done
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'bg-zinc-950/90 border-white/15 text-transparent'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                  </div>
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-zinc-400">
                        STEP 0{item.step}
                      </span>
                      <h3 className="text-sm sm:text-base font-semibold text-zinc-100">
                        {item.title}
                      </h3>
                    </div>
                    <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
                      {item.summary}
                    </p>
                    {item.bullets && (
                      <ul className="space-y-1.5 pt-1 text-xs sm:text-sm text-zinc-300 leading-relaxed">
                        {item.bullets.map((b, i) => (
                          <li key={i} className="flex gap-2">
                            <span className="font-mono text-zinc-100">•</span>
                            <span>{b}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* SECTION 7: EMERGENCY PLAYBOOK */}
      <section id="playbook" className="glass-card rounded-3xl p-5 sm:p-7 space-y-5 scroll-mt-20">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-rose-300">
            <ShieldAlert className="w-4 h-4" />
            <span>Section 07 · Incident Response</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-zinc-100">
            7. Emergency Playbook: What to Do If You Were Hit
          </h2>
        </div>

        <div className="space-y-3">
          {EMERGENCY_PLAYBOOK.map((item) => (
            <div
              key={item.scenario}
              className={`rounded-2xl border p-4 sm:p-5 space-y-2 ${
                item.urgency === 'critical'
                  ? 'border-rose-500/30 bg-rose-950/30'
                  : 'border-white/10 bg-white/[0.05]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm sm:text-base font-semibold text-zinc-100">
                  {item.scenario}
                </h3>
                <span
                  className={`px-2.5 py-0.5 rounded-full font-mono text-[10px] uppercase font-medium ${
                    item.urgency === 'critical'
                      ? 'bg-red-600 text-white'
                      : 'bg-zinc-100 text-[#09090B]'
                  }`}
                >
                  {item.urgency === 'critical' ? 'Immediate Action' : 'Log Evidence'}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">{item.action}</p>
            </div>
          ))}
        </div>

        <div className="pt-4 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs font-mono text-zinc-400">
            Track handles, permanent X IDs, Telegram channels, and bundler CAs before you ape.
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/"
              className="px-4 py-2 rounded-full border border-white/10 bg-zinc-950/90 text-xs font-medium text-zinc-100 hover:border-white/25 transition-colors"
            >
              Search Intelligence DB
            </Link>
            <Link
              href="/submit"
              className="px-4 py-2 rounded-full bg-zinc-100 text-[#09090B] text-xs font-medium hover:bg-white transition-colors"
            >
              Report Account →
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
