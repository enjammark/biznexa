import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { prisma } from "../lib/prisma.js";

const COOKIE_NAME = "biznexa_session";

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) {
    res.status(401).json({ error: "Please sign in to continue." });
    return;
  }
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    res.status(503).json({ error: "Authentication is not configured. Set a secure JWT_SECRET." });
    return;
  }
  try {
    const payload = jwt.verify(token, secret) as jwt.JwtPayload;
    if (typeof payload.sub !== "string") throw new Error("Invalid session");
    const user = await prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user || !user.active) {
      res.clearCookie(COOKIE_NAME, { sameSite: "lax", httpOnly: true, secure: process.env.NODE_ENV === "production" });
      res.status(401).json({ error: "Your account is inactive or no longer exists." });
      return;
    }
    req.authUser = { id: user.id, email: user.email, name: user.name, role: user.role };
    next();
  } catch {
    res.clearCookie(COOKIE_NAME, { sameSite: "lax", httpOnly: true, secure: process.env.NODE_ENV === "production" });
    res.status(401).json({ error: "Your session has expired. Please sign in again." });
  }
}

export function requireOwner(req: Request, res: Response, next: NextFunction) {
  if (!req.authUser || !["OWNER", "ADMIN", "MANAGER"].includes(req.authUser.role)) {
    res.status(403).json({ error: "Only the owner or an administrator can perform this action." });
    return;
  }
  next();
}

export { COOKIE_NAME };
