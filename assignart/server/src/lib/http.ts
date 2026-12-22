import type { ErrorRequestHandler, Request } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { AppError } from './errors.ts';

/** Validates a body and turns zod issues into { "work.pages": "At least 1 page" } so forms can place each message. */
export function parse<T extends z.ZodType>(schema: T, value: unknown): z.output<T> {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  const fields: Record<string, string> = {};
  for (const issue of result.error.issues) fields[issue.path.join('.')] ??= issue.message;
  throw new AppError(422, 'VALIDATION', 'Some details need another look.', { fields });
}

export const param = (req: Request, name: string) => String(req.params[name] ?? '');
export const uuidParam = (req: Request, name = 'id') => {
  const value = param(req, name);
  if (!z.uuid().safeParse(value).success) throw new AppError(404, 'NOT_FOUND', 'That could not be found.');
  return value;
};

export const errorHandler: ErrorRequestHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err instanceof AppError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message, details: err.details } });
    return;
  }
  if (err instanceof multer.MulterError) {
    const tooBig = err.code === 'LIMIT_FILE_SIZE';
    res.status(tooBig ? 413 : 400).json({ error: { code: err.code, message: tooBig ? 'This file is larger than 15 MB.' : 'The upload could not be read.' } });
    return;
  }
  if (typeof err?.status === 'number' && err.status >= 400 && err.status < 500) {
    res.status(err.status).json({ error: { code: 'BAD_REQUEST', message: 'The request could not be read.' } });
    return;
  }
  // Full detail goes to the server log only.
  console.error(`[error] ${req.method} ${req.path}`, err);
  res.status(500).json({ error: { code: 'INTERNAL', message: 'Something went wrong on our side. Please try again.' } });
};
