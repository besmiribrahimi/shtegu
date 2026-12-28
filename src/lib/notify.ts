import sharp from 'sharp';
import { db, auditLogs } from '@/db';
import { getSiteConfig, type LinkedWallet, type RuggedToken } from './constants';
import type { ProcessedProofImage } from './images';

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function cleanEnvValue(raw: string | undefined): string {
  return (raw ?? '')
    .trim()
    .replace(/^['"]+|['"]+$/g, '')
    .trim();
}

/**
 * Ensures any RFC 5322 display name containing dots (e.g. "shtegu.app <...>")
 * is safely quoted so strict SMTP/API validators never return 422.
 */
function normalizeFromAddress(rawFrom: string, fallbackSiteName: string): string {
  const defaultDisplay = fallbackSiteName.includes('.')
    ? `"${fallbackSiteName.replaceAll('"', '')}"`
    : fallbackSiteName;
  const candidate = rawFrom || `${defaultDisplay} <alerts@shtegu.app>`;
  const match = candidate.match(/^([^<>]+)<([^<>@\s]+@[^<>@\s]+)>$/);
  if (!match) return candidate;
  const display = match[1]!.trim();
  const addr = match[2]!.trim();
  if (display && !display.startsWith('"') && /[.@]/.test(display)) {
    return `"${display.replaceAll('"', '')}" <${addr}>`;
  }
  return display ? `${display} <${addr}>` : addr;
}

async function recordAlertAudit(
  reportId: string,
  action: 'REPORT_ALERT_SENT' | 'REPORT_ALERT_FAILED' | 'REPORT_ALERT_SKIPPED',
  details: Record<string, unknown>
): Promise<void> {
  try {
    await db.insert(auditLogs).values({
      actor: 'notify:resend',
      action,
      targetId: reportId,
      details,
    });
  } catch (err) {
    console.error('[resend] Failed to write alert audit log:', err);
  }
}

export interface ReportAlertPayload {
  reportId: string;
  scammerId: string;
  submittedHandle: string;
  reportedBy?: string | null;
  scamType: string;
  description: string;
  txidOrCa: string | null;
  archiveUrl: string | null;
  submittedWallets?: LinkedWallet[];
  submittedTokens?: RuggedToken[];
  proofImages: ProcessedProofImage[];
}

interface ResendAttachment {
  filename: string;
  content: string;
  content_type: string;
  content_id: string;
}

const MAX_EMAIL_ATTACHMENT_BYTES = 12 * 1024 * 1024;

/**
 * Converts already EXIF-stripped WebP proof buffers to JPEG so every email client
 * (Gmail, Proton, Apple Mail, Outlook) renders previews inline and in attachments.
 */
async function buildEmailAttachments(images: ProcessedProofImage[]): Promise<ResendAttachment[]> {
  const out: ResendAttachment[] = [];
  let totalBytes = 0;

  for (let i = 0; i < images.length; i++) {
    const img = images[i];
    if (!img) continue;
    try {
      const jpgBuffer = await sharp(img.buffer).jpeg({ quality: 82 }).toBuffer();
      if (totalBytes + jpgBuffer.length > MAX_EMAIL_ATTACHMENT_BYTES) break;
      totalBytes += jpgBuffer.length;
      const idx = i + 1;
      out.push({
        filename: `proof-${idx}.jpg`,
        content: jpgBuffer.toString('base64'),
        content_type: 'image/jpeg',
        content_id: `proof-${idx}`,
      });
    } catch {
      // Fallback gracefully to direct upload URLs already present in body
    }
  }

  return out;
}

/**
 * Sends a moderation alert email via Resend HTTP API when RESEND_API_KEY and ALERT_EMAIL_TO
 * are configured, attaching submitted proof screenshots inline and recording safe audit status.
 */
export async function sendReportSubmittedAlert(payload: ReportAlertPayload): Promise<void> {
  const apiKey = cleanEnvValue(process.env.RESEND_API_KEY);
  const toRaw = cleanEnvValue(process.env.ALERT_EMAIL_TO);
  const toList = toRaw
    .split(',')
    .map((e) => e.trim())
    .filter(Boolean);

  if (!apiKey || toList.length === 0) {
    await recordAlertAudit(payload.reportId, 'REPORT_ALERT_SKIPPED', {
      reason: 'missing_env',
      hasApiKey: Boolean(apiKey),
      hasAlertEmailTo: toList.length > 0,
    });
    return;
  }

  const site = getSiteConfig();
  const fromEmail = normalizeFromAddress(
    cleanEnvValue(process.env.RESEND_FROM_EMAIL),
    site.siteName
  );
  const fromDomain = fromEmail.match(/@([^>\s]+)/)?.[1]?.toLowerCase() ?? 'unknown';
  const proofUrls = payload.proofImages.map(
    (img) => `${site.siteUrl}/api/uploads/${encodeURIComponent(img.filename)}`
  );

  const attachments = await buildEmailAttachments(payload.proofImages);
  const wallets = payload.submittedWallets ?? [];
  const tokens = payload.submittedTokens ?? [];

  const subject = `[${site.siteName}] New Pending Report: @${payload.submittedHandle} (${payload.scamType})`;

  const textLines = [
    `New community report queued for review on ${site.siteName}`,
    '',
    `Handle: @${payload.submittedHandle}`,
    payload.reportedBy ? `Credited To: @${payload.reportedBy}` : null,
    `Category: ${payload.scamType}`,
    `Dossier ID: ${payload.scammerId}`,
    `Report ID: ${payload.reportId}`,
    payload.txidOrCa ? `TXID / CA: ${payload.txidOrCa}` : null,
    payload.archiveUrl ? `Archive URL: ${payload.archiveUrl}` : null,
    ...wallets.map((w) => `Wallet (${w.chain}): ${w.address}${w.label ? ` [${w.label}]` : ''}`),
    ...tokens.map((t) => `Token (${t.chain}): ${t.name} (${t.ticker}) - ${t.ca}`),
    ...(proofUrls.length > 0 ? ['Proof URLs:', ...proofUrls] : ['Proof URLs: none']),
    '',
    'Evidence Summary:',
    payload.description,
    '',
    `Approve via CLI: npm run mod -- verify ${payload.scammerId} --xid <X_USER_ID>`,
  ]
    .filter((line): line is string => line !== null)
    .join('\n');

  const inlineImagesHtml =
    attachments.length > 0
      ? `<div style="margin:16px 0;">${attachments
          .map(
            (att) =>
              `<div style="margin-bottom:12px;"><p style="margin:0 0 6px; font-size:11px; color:#A1A1AA;">${escapeHtml(att.filename)}</p><img src="cid:${escapeHtml(att.content_id)}" alt="${escapeHtml(att.filename)}" style="max-width:100%; height:auto; border:1px solid #27272A; border-radius:6px; display:block;" /></div>`
          )
          .join('')}</div>`
      : '';

  const proofLinksHtml =
    proofUrls.length > 0
      ? `<p style="margin:0 0 8px; font-size:12px; color:#A1A1AA;">Public proof links (active after verification):</p><ul style="margin:0 0 16px; padding-left:18px; font-size:12px;">${proofUrls
          .map(
            (u) =>
              `<li><a href="${escapeHtml(u)}" style="color:#E4E4E7;">${escapeHtml(u)}</a></li>`
          )
          .join('')}</ul>`
      : '';

  const html = `
    <div style="font-family: ui-monospace, SFMono-Regular, Menlo, monospace; background:#09090B; color:#F4F4F5; padding:24px; border:1px solid #27272A;">
      <p style="margin:0 0 12px; color:#F59E0B; font-size:12px; text-transform:uppercase;">Pending Review · ${escapeHtml(site.siteName)}</p>
      <h2 style="margin:0 0 16px; font-size:18px; color:#FAFAFA;">@${escapeHtml(payload.submittedHandle)} — ${escapeHtml(payload.scamType)}</h2>
      <p style="margin:0 0 16px; font-size:14px; line-height:1.5; color:#D4D4D8; white-space:pre-wrap;">${escapeHtml(payload.description)}</p>
      <ul style="margin:0 0 16px; padding-left:18px; font-size:12px; color:#A1A1AA;">
        <li>Dossier ID: ${escapeHtml(payload.scammerId)}</li>
        <li>Report ID: ${escapeHtml(payload.reportId)}</li>
        ${payload.reportedBy ? `<li>Credited To: @${escapeHtml(payload.reportedBy)}</li>` : ''}
        ${payload.txidOrCa ? `<li>TXID / CA: ${escapeHtml(payload.txidOrCa)}</li>` : ''}
        ${payload.archiveUrl ? `<li>Archive URL: ${escapeHtml(payload.archiveUrl)}</li>` : ''}
        ${wallets.map((w) => `<li>Wallet (${escapeHtml(w.chain)}): ${escapeHtml(w.address)}</li>`).join('')}
        ${tokens.map((t) => `<li>Token (${escapeHtml(t.chain)}): ${escapeHtml(t.name)} (${escapeHtml(t.ticker)}) · ${escapeHtml(t.ca)}</li>`).join('')}
      </ul>
      ${inlineImagesHtml}
      ${proofLinksHtml}
      <p style="margin:12px 0 0; padding:10px; background:#111113; border:1px solid #27272A; font-size:12px; color:#D4D4D8;">
        CLI verify: npm run mod -- verify ${escapeHtml(payload.scammerId)} --xid &lt;X_USER_ID&gt;
      </p>
    </div>
  `.trim();

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: toList,
        subject,
        text: textLines,
        html,
        ...(attachments.length > 0 ? { attachments } : {}),
      }),
      signal: AbortSignal.timeout(12000),
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      console.error('[resend] Failed to send report alert:', res.status, detail.slice(0, 200));
      await recordAlertAudit(payload.reportId, 'REPORT_ALERT_FAILED', {
        httpStatus: res.status,
        fromDomain,
        recipientCount: toList.length,
        attachmentCount: attachments.length,
        detail: detail.slice(0, 200),
      });
      return;
    }

    const resJson = (await res.json().catch(() => null)) as { id?: string } | null;
    await recordAlertAudit(payload.reportId, 'REPORT_ALERT_SENT', {
      httpStatus: res.status,
      resendId: resJson?.id ?? null,
      fromDomain,
      recipientCount: toList.length,
      attachmentCount: attachments.length,
    });
  } catch (err) {
    console.error('[resend] Request error:', err);
    await recordAlertAudit(payload.reportId, 'REPORT_ALERT_FAILED', {
      httpStatus: 0,
      fromDomain,
      recipientCount: toList.length,
      attachmentCount: attachments.length,
      detail: err instanceof Error ? err.message.slice(0, 160) : 'network_error',
    });
  }
}
