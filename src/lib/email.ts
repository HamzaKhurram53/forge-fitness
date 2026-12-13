import nodemailer from "nodemailer";
import { emailConfigured, env, logIntegration, resendConfigured, smtpConfigured } from "./supabase";

export interface SendResult { status: "sent" | "failed" | "skipped"; error?: string }

/**
 * Email, no custom domain required.
 *
 * PRIMARY: Hamza's own Gmail (forgefitness1226@gmail.com) over SMTP with a Google
 * "App Password" — set SMTP_USER + SMTP_PASS. Gmail caps a normal account at
 * roughly 500 recipients/day and may flag bulk-looking mail, which is fine
 * for one gym's reminders and daily report, but it is not a marketing tool.
 *
 * OPTIONAL LATER: Resend, only if a custom domain is bought and verified
 * (SPF/DKIM). Resend CANNOT send to members from an unverified domain, and
 * its shared onboarding sender only delivers to the account owner — so it is
 * not usable in the current free-subdomain setup.
 */
export async function sendEmail(to: string, subject: string, html: string, text: string): Promise<SendResult> {
  if (!emailConfigured()) {
    await logIntegration("email", "send", "skipped", { entityType: "email", error: "SMTP_USER / SMTP_PASS not configured", payload: { to, subject } });
    return { status: "skipped", error: "Email not configured (Gmail SMTP)" };
  }
  try {
    if (smtpConfigured()) {
      const transport = nodemailer.createTransport({
        host: env.smtpHost, port: env.smtpPort, secure: env.smtpPort === 465,
        auth: { user: env.smtpUser, pass: env.smtpPass },
      });
      await transport.sendMail({
        from: env.emailFrom || `FORGE FITNESS <${env.smtpUser}>`,
        to, subject, html, text, replyTo: env.smtpUser,
      });
    } else if (resendConfigured()) {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${env.resendKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: env.emailFrom, to: [to], subject, html, text }),
      });
      if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 300)}`);
    }
    await logIntegration("email", "send", "success", { entityType: "email", payload: { to, subject, via: smtpConfigured() ? "gmail_smtp" : "resend" } });
    return { status: "sent" };
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    await logIntegration("email", "send", "failed", { entityType: "email", error, payload: { to, subject } });
    return { status: "failed", error };
  }
}

export const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

export function emailShell(title: string, bodyHtml: string): string {
  return `<div style="font-family:Arial,sans-serif;background:#192229;padding:24px">
  <div style="max-width:560px;margin:auto;background:#ffffff;border-radius:12px;padding:28px">
    <div style="color:#e86a17;font-weight:800;letter-spacing:2px;font-size:13px">FORGE FITNESS</div>
    <h1 style="font-size:22px;color:#192229;margin:8px 0 16px">${escapeHtml(title)}</h1>
    <div style="color:#33414d;font-size:15px;line-height:1.6">${bodyHtml}</div>
    <p style="color:#7a8794;font-size:12px;margin-top:24px">FORGE FITNESS · DHA Phase 3, Lahore · 10 AM – 11 PM · +92 309 9486187</p>
  </div></div>`;
}
