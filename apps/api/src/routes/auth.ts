import { Router, type Response } from "express";
import { Prisma } from "@prisma/client";
import { randomInt, createHash } from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { COOKIE_NAME, requireAuth, requireOwner } from "../middleware/auth.js";
import { normalizeE164, sendWhatsAppOtp } from "../lib/whatsapp.js";

export const authRouter = Router();
async function consumeAuthRateLimit(req:import("express").Request,scope:string,identity:string,limit:number) {
  const secret=process.env.JWT_SECRET||"biznexa-auth-rate-limit";
  const key=createHash("sha256").update(secret+":"+scope+":"+(req.ip||req.socket.remoteAddress||"unknown")+":"+identity.toLowerCase()).digest("hex");
  const now=new Date(),windowMs=15*60*1000;
  try{
    return await prisma.$transaction(async tx=>{
      const row=await tx.authRateLimit.findUnique({where:{key}});
      if(!row){await tx.authRateLimit.create({data:{key,windowStart:now,count:1}});return true;}
      if(now.getTime()-row.windowStart.getTime()>=windowMs){await tx.authRateLimit.update({where:{key},data:{windowStart:now,count:1}});return true;}
      if(row.count>=limit)return false;
      await tx.authRateLimit.update({where:{key},data:{count:{increment:1}}});
      return true;
    },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
  }catch{return false;}
}
const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(200),
});

function sessionCookie(res: Response, token: string) {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 8 * 60 * 60 * 1000,
  });
}

authRouter.post("/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Enter a valid email address and password." });
    return;
  }
  if (!await consumeAuthRateLimit(req,"login-ip","*",30) || !await consumeAuthRateLimit(req,"login",parsed.data.email,10)) { res.status(429).json({error:"Too many sign-in attempts. Wait 15 minutes and try again."}); return; }
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    res.status(503).json({ error: "Authentication is not configured. Set a JWT_SECRET of at least 32 characters." });
    return;
  }
  try {
    const user = await prisma.user.findUnique({ where: { email: parsed.data.email.toLowerCase() } });
    const valid = user ? await bcrypt.compare(parsed.data.password, user.passwordHash) : false;
    if (!user || !valid || !user.active) {
      res.status(401).json({ error: "Email or password is incorrect." });
      return;
    }
    const token = jwt.sign({}, secret, { subject: user.id, expiresIn: "8h", issuer: "biznexa" });
    sessionCookie(res, token);
    res.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  } catch {
    res.status(503).json({ error: "Sign in is temporarily unavailable." });
  }
});


const signupRequestSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  password: z.string().min(12).max(200),
  channel: z.enum(["EMAIL", "WHATSAPP"]).default("EMAIL"),
  phone: z.string().trim().max(30).optional(),
});
authRouter.post("/register/request-otp", async (req, res) => {
  const parsed = signupRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Enter your name, valid email, password (at least 12 characters) and verification method.", details: parsed.error.flatten() });
    return;
  }
  const email = parsed.data.email.toLowerCase();
  if (!await consumeAuthRateLimit(req,"register-request-ip","*",10) || !await consumeAuthRateLimit(req,"register-request",email,3)) { res.status(429).json({error:"Too many verification requests. Wait 15 minutes and try again."}); return; }
  let phone: string | null = null;
  if (parsed.data.channel === "WHATSAPP") {
    try { phone = normalizeE164(parsed.data.phone || ""); }
    catch (error) { res.status(400).json({ error: error instanceof Error ? error.message : "Enter a valid international phone number." }); return; }
  }
  try {
    const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (existing) { res.status(409).json({ error: "An account with this email already exists. Sign in instead." }); return; }
    if (phone) {
      const phoneOwner = await prisma.user.findUnique({ where: { phone }, select: { id: true } });
      if (phoneOwner) { res.status(409).json({ error: "This WhatsApp number is already linked to an account." }); return; }
    }
    const now = new Date();
    const previous = await prisma.emailVerification.findUnique({ where: { email } });
    if (previous && now.getTime() - previous.sentAt.getTime() < 60000) {
      res.status(429).json({ error: "Please wait one minute before requesting another verification code." });
      return;
    }
    const code = String(randomInt(100000, 1000000));
    const [passwordHash, codeHash] = await Promise.all([
      bcrypt.hash(parsed.data.password, 12),
      bcrypt.hash(code, 10),
    ]);
    await prisma.emailVerification.upsert({
      where: { email },
      create: { email, name: parsed.data.name, passwordHash, codeHash, phone, deliveryChannel: parsed.data.channel, expiresAt: new Date(now.getTime() + 10 * 60000), attempts: 0, sentAt: now },
      update: { name: parsed.data.name, passwordHash, codeHash, phone, deliveryChannel: parsed.data.channel, expiresAt: new Date(now.getTime() + 10 * 60000), attempts: 0, sentAt: now },
    });
    if (parsed.data.channel === "WHATSAPP" && phone) {
      await sendWhatsAppOtp(phone, code);
    } else {
      const url = process.env.GOOGLE_APPS_SCRIPT_WEBHOOK_URL?.trim();
      const token = process.env.GOOGLE_APPS_SCRIPT_WEBHOOK_TOKEN?.trim();
      if (!url || !token) throw new Error("Email verification is not configured.");
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, type: "email_otp", recipient: email, code, expiresInMinutes: 10 }),
        signal: AbortSignal.timeout(8000),
      });
      const payload = await response.json().catch(() => null) as { result?: { ok?: boolean } } | null;
      if (!response.ok || payload?.result?.ok !== true) throw new Error("Email verification delivery failed.");
    }
    res.json({ message: parsed.data.channel === "WHATSAPP" ? "WhatsApp verification code sent. It expires in 10 minutes." : "Verification code sent. It expires in 10 minutes." });
  } catch {
    await prisma.emailVerification.deleteMany({ where: { email } }).catch(() => undefined);
    res.status(503).json({ error: parsed.data.channel === "WHATSAPP" ? "WhatsApp OTP could not be sent. Check the Meta Cloud API configuration and approved template." : "The verification email could not be sent. Check the Apps Script deployment and try again." });
  }
});
authRouter.post("/register/verify-otp",async(req,res)=>{
 const parsed=z.object({email:z.string().trim().email().max(254),code:z.string().regex(/^\d{6}$/)}).safeParse(req.body);if(!parsed.success){res.status(400).json({error:"Enter the email address and six-digit verification code."});return;}const email=parsed.data.email.toLowerCase();const secret=process.env.JWT_SECRET;if(!secret||secret.length<32){res.status(503).json({error:"Authentication is not configured."});return;}
 try{const pending=await prisma.emailVerification.findUnique({where:{email}});if(!pending){res.status(400).json({error:"No active verification request was found. Request a new code."});return;}if(pending.expiresAt<=new Date()){await prisma.emailVerification.deleteMany({where:{email}});res.status(400).json({error:"The verification code has expired. Request a new code."});return;}if(pending.attempts>=5){await prisma.emailVerification.deleteMany({where:{email}});res.status(429).json({error:"Too many incorrect attempts. Request a new code."});return;}const valid=await bcrypt.compare(parsed.data.code,pending.codeHash);if(!valid){await prisma.emailVerification.update({where:{email},data:{attempts:{increment:1}}});res.status(401).json({error:"The verification code is incorrect."});return;}const user=await prisma.$transaction(async tx=>{const created=await tx.user.create({data:{name:pending.name,email,passwordHash:pending.passwordHash,phone:pending.phone,role:"STAFF"},select:{id:true,name:true,email:true,role:true}});await tx.emailVerification.delete({where:{email}});return created;});const session=jwt.sign({},secret,{subject:user.id,expiresIn:"8h",issuer:"biznexa"});sessionCookie(res,session);res.status(201).json({user});}catch(error){if(typeof error==="object"&&error!==null&&"code"in error&&error.code==="P2002"){await prisma.emailVerification.deleteMany({where:{email}});res.status(409).json({error:"An account with this email already exists. Sign in instead."});return;}res.status(503).json({error:"Unable to verify the account. Please try again."});}
});

authRouter.post("/logout", (_req, res) => {
  res.clearCookie(COOKIE_NAME, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/" });
  res.status(204).end();
});

authRouter.get("/me", requireAuth, (req, res) => {
  res.json({ user: req.authUser });
});

const staffSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  password: z.string().min(12).max(200),
  role: z.enum(["STAFF", "CASHIER"]).default("STAFF"),
});

authRouter.post("/staff", requireAuth, requireOwner, async (req, res) => {
  const parsed = staffSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Enter a name, valid email, password of at least 12 characters, and permitted staff role.", details: parsed.error.flatten() });
    return;
  }
  try {
    const passwordHash = await bcrypt.hash(parsed.data.password, 12);
    const user = await prisma.user.create({
      data: { name: parsed.data.name, email: parsed.data.email.toLowerCase(), passwordHash, role: parsed.data.role },
      select: { id: true, name: true, email: true, role: true, active: true, createdAt: true },
    });
    res.status(201).json({ user });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      res.status(409).json({ error: "An account with this email already exists." });
      return;
    }
    res.status(503).json({ error: "Unable to create staff account." });
  }
});
