/**
 * Minimal fixed-window rate limiter (per IP, in-process).
 * Enough to slow down credential stuffing on auth endpoints without
 * pulling in a dependency. For multi-instance deployments, replace
 * with a Redis-backed limiter.
 */

import { Request, Response, NextFunction } from 'express';

interface WindowEntry {
  count: number;
  windowStart: number;
}

export function createRateLimiter(options?: { windowMs?: number; max?: number }) {
  const windowMs = options?.windowMs ?? 15 * 60 * 1000;
  const max = options?.max ?? 10;
  const hits = new Map<string, WindowEntry>();

  return function rateLimiter(req: Request, res: Response, next: NextFunction) {
    const key = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const entry = hits.get(key);

    if (!entry || now - entry.windowStart > windowMs) {
      hits.set(key, { count: 1, windowStart: now });
      return next();
    }

    entry.count++;
    if (entry.count > max) {
      const retryAfter = Math.ceil((entry.windowStart + windowMs - now) / 1000);
      res.setHeader('Retry-After', String(retryAfter));
      return res.status(429).json({ success: false, error: 'Too many attempts, try again later' });
    }

    next();

    // Opportunistic cleanup so the map doesn't grow unbounded
    if (hits.size > 10_000) {
      for (const [k, v] of hits) {
        if (now - v.windowStart > windowMs) hits.delete(k);
      }
    }
  };
}
