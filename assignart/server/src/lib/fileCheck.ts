import path from 'node:path';
import { UPLOAD_EXTENSIONS } from '@assignart/shared';

const MIME: Record<string, string> = {
  pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

/**
 * The extension, the MIME type the browser claims and the actual bytes must all agree.
 * Returns the canonical MIME type, or a message for the student.
 */
export function checkFile(name: string, claimedMime: string, data: Buffer): { ok: true; mime: string; ext: string } | { ok: false; message: string } {
  const ext = path.extname(name).slice(1).toLowerCase();
  if (!(UPLOAD_EXTENSIONS as readonly string[]).includes(ext)) return { ok: false, message: 'Use a PDF, JPG, PNG, DOC or DOCX file.' };
  if (data.length === 0) return { ok: false, message: 'This file is empty.' };
  const mime = MIME[ext]!;
  // Some phones and Windows machines send a generic type for Word files.
  const generic = claimedMime === 'application/octet-stream' || claimedMime === '';
  if (claimedMime !== mime && !(generic && (ext === 'doc' || ext === 'docx'))) return { ok: false, message: 'The file type does not match its name.' };
  if (!bytesMatch(ext, data)) return { ok: false, message: `This does not look like a real ${ext.toUpperCase()} file.` };
  return { ok: true, mime, ext: ext === 'jpeg' ? 'jpg' : ext };
}

function bytesMatch(ext: string, data: Buffer): boolean {
  const starts = (...bytes: number[]) => bytes.every((b, i) => data[i] === b);
  switch (ext) {
    case 'pdf': return data.subarray(0, 1024).includes('%PDF-');
    case 'jpg': case 'jpeg': return starts(0xff, 0xd8, 0xff);
    case 'png': return starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
    case 'doc': return starts(0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1) && data.includes(Buffer.from('WordDocument', 'utf16le'));
    case 'docx': return starts(0x50, 0x4b, 0x03, 0x04) && data.includes('word/document.xml') && !data.includes('vbaProject.bin');
    default: return false;
  }
}
