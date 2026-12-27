import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { and, eq, sql } from 'drizzle-orm';
import sharp from 'sharp';
import { db, proofFiles, reports, scammers } from '@/db';

export const MAX_UPLOAD_FILES = 4;
export const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_DIMENSION_PX = 12_000;

const ALLOWED_FORMATS = new Set(['jpeg', 'png', 'webp', 'gif']);
export const SAFE_WEBP_FILENAME_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$/;

export function isValidUploadFilename(filename: string): boolean {
  return SAFE_WEBP_FILENAME_RE.test(filename);
}

export interface ProcessedProofImage {
  filename: string;
  buffer: Buffer;
  byteSize: number;
}

/**
 * Verifies real image metadata, auto-orients, resizes to <= 1600px wide,
 * strips all EXIF/XMP/IPTC metadata, and encodes as WebP (q80) in memory
 * so Vercel serverless and VPS deployments persist images durably in PostgreSQL.
 */
export async function processProofImageToWebp(file: File): Promise<ProcessedProofImage> {
  if (file.size === 0 || file.size > MAX_FILE_SIZE_BYTES) {
    throw new Error(`Image "${file.name}" must be between 1 byte and 5 MB.`);
  }

  const inputBuffer = Buffer.from(await file.arrayBuffer());
  const sharpOptions = { limitInputPixels: 25_000_000, pages: 1 };
  const image = sharp(inputBuffer, sharpOptions);
  const meta = await image.metadata().catch(() => null);

  if (!meta?.format || !ALLOWED_FORMATS.has(meta.format)) {
    throw new Error(`File "${file.name}" is not a supported valid image (PNG, JPG, WebP, or GIF).`);
  }

  if (
    !meta.width ||
    !meta.height ||
    meta.width > MAX_DIMENSION_PX ||
    meta.height > MAX_DIMENSION_PX
  ) {
    throw new Error(`Image "${file.name}" has invalid or excessively large dimensions.`);
  }

  // Omitting .keepMetadata() strips EXIF/GPS/IPTC tags completely
  const outBuffer = await sharp(inputBuffer, sharpOptions)
    .rotate()
    .resize({ width: 1600, withoutEnlargement: true })
    .webp({ quality: 80 })
    .toBuffer();

  if (outBuffer.length === 0 || outBuffer.length > MAX_FILE_SIZE_BYTES) {
    throw new Error(`Processed image "${file.name}" exceeded maximum allowed size.`);
  }

  return {
    filename: `${crypto.randomUUID()}.webp`,
    buffer: outBuffer,
    byteSize: outBuffer.length,
  };
}

/**
 * Reads an EXIF-stripped WebP proof image ONLY if it belongs to an approved report
 * on a verified scammer dossier (preventing public exposure of pending/rejected uploads).
 */
export async function readPublicProofImage(filename: string): Promise<Buffer | null> {
  if (!isValidUploadFilename(filename)) return null;

  const rows = await db
    .select({ data: proofFiles.data })
    .from(proofFiles)
    .innerJoin(reports, eq(proofFiles.reportId, reports.id))
    .innerJoin(scammers, eq(reports.scammerId, scammers.id))
    .where(
      and(
        eq(proofFiles.filename, filename),
        eq(reports.status, 'approved'),
        eq(scammers.status, 'verified')
      )
    )
    .limit(1);

  if (rows[0]?.data) {
    return Buffer.isBuffer(rows[0].data) ? rows[0].data : Buffer.from(rows[0].data);
  }

  // Legacy local disk fallback if UPLOAD_DIR is configured on self-hosted VPS
  const rawUploadDir = process.env.UPLOAD_DIR?.trim();
  if (!rawUploadDir) return null;

  const approvedRefs = await db
    .select({ id: reports.id })
    .from(reports)
    .innerJoin(scammers, eq(reports.scammerId, scammers.id))
    .where(
      and(
        eq(reports.status, 'approved'),
        eq(scammers.status, 'verified'),
        sql`${reports.proofImages} @> ${JSON.stringify([filename])}::jsonb`
      )
    )
    .limit(1);

  if (approvedRefs.length === 0) return null;

  const uploadDir = path.resolve(process.cwd(), rawUploadDir);
  const safeBase = path.basename(filename);
  const fullPath = path.resolve(uploadDir, safeBase);
  if (!fullPath.startsWith(uploadDir + path.sep) && fullPath !== path.join(uploadDir, safeBase)) {
    return null;
  }

  try {
    return await fs.readFile(fullPath);
  } catch {
    return null;
  }
}

/**
 * Authenticated moderator-only proof image lookup (can view pending/rejected screenshots).
 */
export async function readAdminProofImage(filename: string): Promise<Buffer | null> {
  if (!isValidUploadFilename(filename)) return null;

  const rows = await db
    .select({ data: proofFiles.data })
    .from(proofFiles)
    .where(eq(proofFiles.filename, filename))
    .limit(1);

  if (rows[0]?.data) {
    return Buffer.isBuffer(rows[0].data) ? rows[0].data : Buffer.from(rows[0].data);
  }

  return null;
}
