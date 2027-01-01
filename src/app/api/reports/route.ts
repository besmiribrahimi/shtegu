import { and, count, eq, gte, sql } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { db, auditLogs, proofFiles, reports, scammers } from '@/db';
import {
  MAX_UPLOAD_FILES,
  processProofImageToWebp,
  type ProcessedProofImage,
} from '@/lib/images';
import { sendReportSubmittedAlert } from '@/lib/notify';
import {
  checkSlidingWindowRateLimit,
  getClientIp,
  hashClientIp,
  rateLimitErrorResponse,
  verifySameOrigin,
} from '@/lib/rate-limit';
import { verifyTurnstileToken } from '@/lib/turnstile';
import { submitReportSchema } from '@/lib/validation';

export const runtime = 'nodejs';

const ONE_HOUR_MS = 60 * 60 * 1000;
const MAX_REQUEST_BYTES = 22 * 1024 * 1024;

function parseOptionalJsonField(raw: FormDataEntryValue | null): unknown {
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  try {
    return JSON.parse(raw);
  } catch {
    return '__INVALID_JSON__';
  }
}

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: 'Cross-site request blocked.' }, { status: 403 });
  }

  const contentLengthHeader = req.headers.get('content-length');
  if (contentLengthHeader) {
    const contentLength = Number(contentLengthHeader);
    if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_BYTES) {
      return NextResponse.json(
        { error: 'Submission payload exceeds maximum allowed size.' },
        { status: 413 }
      );
    }
  }

  const clientIp = getClientIp(req);
  const ipHash = hashClientIp(clientIp);

  const memRate = checkSlidingWindowRateLimit(`api:report:${ipHash}`, 5, ONE_HOUR_MS);
  if (!memRate.allowed) {
    return rateLimitErrorResponse(memRate.retryAfterSec);
  }

  try {
    const oneHourAgo = new Date(Date.now() - ONE_HOUR_MS);
    const dbRecent = await db
      .select({ value: count() })
      .from(reports)
      .where(and(eq(reports.reporterIpHash, ipHash), gte(reports.createdAt, oneHourAgo)));
    if (Number(dbRecent[0]?.value ?? 0) >= 5) {
      return rateLimitErrorResponse(3600);
    }
  } catch (err) {
    console.error('[api/reports] Rate query error:', err);
    return NextResponse.json(
      { error: 'Submissions are temporarily unavailable. Please try again shortly.' },
      { status: 503 }
    );
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: 'Request must be multipart/form-data.' }, { status: 400 });
  }

  const submittedWalletsRaw = parseOptionalJsonField(formData.get('submittedWallets'));
  const submittedTokensRaw = parseOptionalJsonField(formData.get('submittedTokens'));
  if (submittedWalletsRaw === '__INVALID_JSON__' || submittedTokensRaw === '__INVALID_JSON__') {
    return NextResponse.json(
      { error: 'Malformed wallet or token attachment payload.' },
      { status: 400 }
    );
  }

  const rawPayload = {
    submittedHandle: String(formData.get('submittedHandle') ?? ''),
    scamType: String(formData.get('scamType') ?? ''),
    description: String(formData.get('description') ?? ''),
    txidOrCa: formData.has('txidOrCa') ? String(formData.get('txidOrCa') ?? '') : undefined,
    archiveUrl: formData.has('archiveUrl') ? String(formData.get('archiveUrl') ?? '') : undefined,
    reportedBy: formData.has('reportedBy') ? String(formData.get('reportedBy') ?? '') : undefined,
    submittedWallets: submittedWalletsRaw,
    submittedTokens: submittedTokensRaw,
    turnstileToken: formData.has('turnstileToken')
      ? String(formData.get('turnstileToken') ?? '')
      : undefined,
  };

  const parsed = submitReportSchema.safeParse(rawPayload);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return NextResponse.json(
      {
        error: firstIssue?.message ?? 'Invalid submission fields.',
        issues: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  const turnstileOk = await verifyTurnstileToken(parsed.data.turnstileToken, clientIp);
  if (!turnstileOk) {
    return NextResponse.json(
      { error: 'Human verification failed. Please complete the Turnstile challenge.' },
      { status: 400 }
    );
  }

  const fileEntries = formData
    .getAll('images')
    .filter((entry): entry is File => entry instanceof File && entry.size > 0);

  if (fileEntries.length > MAX_UPLOAD_FILES) {
    return NextResponse.json(
      { error: `Maximum ${MAX_UPLOAD_FILES} proof screenshots allowed per submission.` },
      { status: 400 }
    );
  }

  // Enforce combined upload size cap even when Content-Length is omitted (chunked requests)
  const totalUploadBytes = fileEntries.reduce((sum, f) => sum + f.size, 0);
  if (totalUploadBytes > 16 * 1024 * 1024) {
    return NextResponse.json(
      { error: 'Combined proof screenshot size must not exceed 16 MB.' },
      { status: 413 }
    );
  }

  const processedImages: ProcessedProofImage[] = [];
  try {
    for (const file of fileEntries) {
      const processed = await processProofImageToWebp(file);
      processedImages.push(processed);
    }
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Invalid proof image upload.' },
      { status: 400 }
    );
  }

  const fallbackTxidOrCa =
    parsed.data.txidOrCa ??
    parsed.data.submittedTokens[0]?.ca ??
    parsed.data.submittedWallets[0]?.address ??
    null;

  try {
    const result = await db.transaction(async (tx) => {
      const existingByHandle = await tx
        .select()
        .from(scammers)
        .where(
          sql`${scammers.currentHandle} = ${parsed.data.submittedHandle} OR ${scammers.handleHistory} @> ${JSON.stringify([parsed.data.submittedHandle])}::jsonb`
        )
        .limit(1);

      let scammerId = existingByHandle[0]?.id;
      let createdNewProfile = false;

      if (!scammerId) {
        const defaultSeverity =
          parsed.data.scamType === 'Drainer' || parsed.data.scamType === 'Phishing'
            ? 'critical'
            : 'high';

        const [inserted] = await tx
          .insert(scammers)
          .values({
            xUserId: null,
            currentHandle: parsed.data.submittedHandle,
            handleHistory: [parsed.data.submittedHandle],
            tags: [parsed.data.scamType],
            linkedWallets: parsed.data.submittedWallets,
            ruggedTokens: parsed.data.submittedTokens,
            totalEstimatedStolenUsd: 0,
            trustState: 'yellow',
            severity: defaultSeverity,
            status: 'pending',
          })
          .returning();

        if (!inserted) {
          throw new Error('Failed to create pending scammer record.');
        }
        scammerId = inserted.id;
        createdNewProfile = true;
      }

      const [report] = await tx
        .insert(reports)
        .values({
          scammerId,
          submittedHandle: parsed.data.submittedHandle,
          reportedBy: parsed.data.reportedBy,
          scamType: parsed.data.scamType,
          description: parsed.data.description,
          archiveUrl: parsed.data.archiveUrl,
          txidOrCa: fallbackTxidOrCa,
          proofImages: processedImages.map((img) => img.filename),
          submittedWallets: parsed.data.submittedWallets,
          submittedTokens: parsed.data.submittedTokens,
          reporterIpHash: ipHash,
          status: 'pending',
        })
        .returning();

      if (!report) {
        throw new Error('Failed to insert pending report.');
      }

      if (processedImages.length > 0) {
        await tx.insert(proofFiles).values(
          processedImages.map((img) => ({
            filename: img.filename,
            reportId: report.id,
            mimeType: 'image/webp',
            byteSize: img.byteSize,
            data: img.buffer,
          }))
        );
      }

      await tx.insert(auditLogs).values({
        actor: 'community',
        action: 'REPORT_SUBMITTED',
        targetId: report.id,
        details: {
          scammerId,
          createdNewProfile,
          submittedHandle: parsed.data.submittedHandle,
          reportedBy: parsed.data.reportedBy,
          scamType: parsed.data.scamType,
          walletCount: parsed.data.submittedWallets.length,
          tokenCount: parsed.data.submittedTokens.length,
          proofCount: processedImages.length,
        },
      });

      return { reportId: report.id, scammerId };
    });

    await sendReportSubmittedAlert({
      reportId: result.reportId,
      scammerId: result.scammerId,
      submittedHandle: parsed.data.submittedHandle,
      reportedBy: parsed.data.reportedBy,
      scamType: parsed.data.scamType,
      description: parsed.data.description,
      txidOrCa: fallbackTxidOrCa,
      archiveUrl: parsed.data.archiveUrl,
      submittedWallets: parsed.data.submittedWallets,
      submittedTokens: parsed.data.submittedTokens,
      proofImages: processedImages,
    });

    return NextResponse.json(
      {
        ok: true,
        status: 'pending',
        reportId: result.reportId,
        scammerId: result.scammerId,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('[api/reports] DB insert failed:', err);
    return NextResponse.json(
      { error: 'Unable to save report. Please try again shortly.' },
      { status: 500 }
    );
  }
}
