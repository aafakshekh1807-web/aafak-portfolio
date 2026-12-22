import { ipKeyGenerator, rateLimit } from 'express-rate-limit';

/** In-memory counters: correct for one server process. Use a shared store before running several. */
export function limiter(windowMinutes: number, limit: number, message: string, key?: (req: any) => string) {
  return rateLimit({
    windowMs: windowMinutes * 60_000, limit, standardHeaders: 'draft-7', legacyHeaders: false,
    keyGenerator: (req) => ipKeyGenerator(req.ip ?? '') + (key ? `|${key(req)}` : ''),
    handler: (_req, res) => { res.status(429).json({ error: { code: 'TOO_MANY', message } }); },
  });
}
