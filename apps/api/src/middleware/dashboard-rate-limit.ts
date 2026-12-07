import type { NextFunction, Request, Response } from "express";

type WindowEntry = { count: number; resetAt: number };
const windows = new Map<string, WindowEntry>();
const WINDOW_MS = 60_000;
const MAX_REQUESTS = 60;

export function dashboardRateLimit(req: Request, res: Response, next: NextFunction) {
  const now = Date.now();
  const key = req.socket.remoteAddress ?? "unknown";
  let entry = windows.get(key);

  if (!entry || entry.resetAt <= now) {
    entry = { count: 0, resetAt: now + WINDOW_MS };
    windows.set(key, entry);
  }

  entry.count += 1;
  if (entry.count > MAX_REQUESTS) {
    res.setHeader("Retry-After", String(Math.ceil((entry.resetAt - now) / 1000)));
    res.status(429).json({ error: "Too many dashboard requests. Please try again shortly." });
    return;
  }

  // Prune expired entries so the in-memory limiter does not grow indefinitely.
  for (const [address, window] of windows) {
    if (window.resetAt <= now) windows.delete(address);
  }
  next();
}
