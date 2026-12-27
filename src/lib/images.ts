import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { eq } from 'drizzle-orm';
import sharp from 'sharp';
import { db, proofFiles } from '@/db';

export const MAX_UPLOAD_FILES = 4;
export const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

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
  const image = sharp(inputBuffer, { limitInputPixels: 25_000_000 });
  const meta = await image.metadata().catch(() => null);

  if (!meta?.format || !ALLOWED_FORMATS.has(meta.format)) {
    throw new Error(`File "${file.name}" is not a supported valid image (PNG, JPG, WebP, or GIF).`);
  }

  // Omitting .keepMetadata() strips EXIF/GPS/IPTC tags completely
  const outBuffer = await sharp(inputBuffer, { limitInputPixels: 25_000_000 })
    .rotate()
    .resize({ width: 1600, withoutEnlargement: true })
    .webp({ quality: 80 })
    .toBuffer();

  return {
    filename: `${crypto.randomUUID()}.webp`,
    buffer: outBuffer,
    byteSize: outBuffer.length,
  };
}

/**
 * Reads an EXIF-stripped WebP proof image from PostgreSQL (with optional disk fallback).
 */
export async function readSavedProofImage(filename: string): Promise<Buffer | null> {
  if (!isValidUploadFilename(filename)) return null;

  const rows = await db
    .select({ data: proofFiles.data })
    .from(proofFiles)
    .where(eq(proofFiles.filename, filename))
    .limit(1);

  if (rows[0]?.data) {
    return Buffer.isBuffer(rows[0].data) ? rows[0].data : Buffer.from(rows[0].data);
  }

  // Legacy local disk fallback if UPLOAD_DIR is configured on self-hosted VPS
  const rawUploadDir = process.env.UPLOAD_DIR?.trim();
  if (!rawUploadDir) return null;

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
