import nodemailer from "nodemailer";
import { prisma } from "@/lib/prisma";
import { formatRupiah, formatWibDateTime } from "@/lib/timezone";

interface SendBossApprovalParams {
  draftId: string;
  bundleTitle: string;
  skuName: string;
  normalPrice: number;
  finalPrice: number;
  totalHpp: number;
  discountPct: number;
  qtyAllocated: number;
  releaseAt: Date;
  bossEmail: string;
  rawToken: string;
  baseUrl: string;
}

export async function sendBossApprovalEmail(params: SendBossApprovalParams) {
  const reviewUrl = `${params.baseUrl}/boss-review?token=${params.rawToken}`;
  const isBelowHpp = params.finalPrice < params.totalHpp;

  const htmlPreview = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 580px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 14px; overflow: hidden; background: #ffffff;">
      <div style="background: #0f766e; color: #ffffff; padding: 20px 24px;">
        <div style="font-size: 12px; text-transform: uppercase; letter-spacing: 0.08em; opacity: 0.85;">Stokita • Human-in-the-Loop Security</div>
        <h2 style="margin: 6px 0 0; font-size: 20px;">Permintaan Persetujuan Akhir Boss</h2>
      </div>
      <div style="padding: 24px; color: #1e293b; line-height: 1.55;">
        <p style="margin-top: 0;">Halo <strong>Boss</strong>, Karyawan gudang telah meninjau draf promo penyelamatan stok berikut dan meneruskannya untuk keputusan akhir Anda:</p>
        <table style="width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 14px;">
          <tr><td style="padding: 8px 0; color: #64748b; border-bottom: 1px solid #f1f5f9;">Paket Promo</td><td style="padding: 8px 0; font-weight: 600; text-align: right; border-bottom: 1px solid #f1f5f9;">${params.bundleTitle}</td></tr>
          <tr><td style="padding: 8px 0; color: #64748b; border-bottom: 1px solid #f1f5f9;">Produk / Kuota</td><td style="padding: 8px 0; font-weight: 600; text-align: right; border-bottom: 1px solid #f1f5f9;">${params.skuName} (${params.qtyAllocated} pkt)</td></tr>
          <tr><td style="padding: 8px 0; color: #64748b; border-bottom: 1px solid #f1f5f9;">Harga Normal</td><td style="padding: 8px 0; text-align: right; border-bottom: 1px solid #f1f5f9;">${formatRupiah(params.normalPrice)}</td></tr>
          <tr><td style="padding: 8px 0; color: #64748b; border-bottom: 1px solid #f1f5f9;">Harga Rescue Usulan</td><td style="padding: 8px 0; font-weight: 700; color: #0f766e; text-align: right; border-bottom: 1px solid #f1f5f9;">${formatRupiah(params.finalPrice)} (-${params.discountPct}%)</td></tr>
          <tr><td style="padding: 8px 0; color: #64748b; border-bottom: 1px solid #f1f5f9;">HPP Modal</td><td style="padding: 8px 0; font-weight: 600; text-align: right; border-bottom: 1px solid #f1f5f9;">${formatRupiah(params.totalHpp)} ${isBelowHpp ? '<span style="color:#dc2626;">(DI BAWAH HPP)</span>' : ""}</td></tr>
          <tr><td style="padding: 8px 0; color: #64748b;">Jadwal Rilis</td><td style="padding: 8px 0; font-weight: 600; text-align: right;">${formatWibDateTime(params.releaseAt)}</td></tr>
        </table>
        ${
          isBelowHpp
            ? `<div style="background: #fef2f2; border: 1px solid #fecaca; color: #991b1b; padding: 12px 14px; border-radius: 8px; font-size: 13px; margin-bottom: 16px;">
                <strong>Peringatan Rugi HPP:</strong> Harga usulan berada di bawah modal HPP. Anda wajib mencentang konfirmasi <code>confirmLossOverride</code> jika menyetujui.
              </div>`
            : ""
        }
        <p style="font-size: 13px; color: #475569;">Tautan ini menggunakan token <strong>SHA-256 satu kali pakai</strong> dengan masa berlaku 24 jam.</p>
        <div style="margin-top: 20px;">
          <a href="${reviewUrl}" style="display: inline-block; background: #0f766e; color: #ffffff; padding: 12px 22px; border-radius: 8px; text-decoration: none; font-weight: 600;">Tinjau & Putuskan Sekarang</a>
        </div>
      </div>
    </div>
  `;

  let status = "DEMO_PREVIEW";
  const smtpUser = process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASS;

  if (smtpUser && smtpPass) {
    try {
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST || "smtp.gmail.com",
        port: Number(process.env.SMTP_PORT || 587),
        secure: false,
        auth: { user: smtpUser, pass: smtpPass },
      });
      await transporter.sendMail({
        from: `"Stokita Guardrail" <${smtpUser}>`,
        to: params.bossEmail,
        subject: `[Stokita] Persetujuan Harga Rescue: ${params.bundleTitle}`,
        html: htmlPreview,
      });
      status = "SENT_SMTP";
    } catch (err) {
      console.warn("SMTP send failed, falling back to DEMO_PREVIEW log:", err);
      status = "DEMO_PREVIEW_SMTP_FALLBACK";
    }
  }

  const log = await prisma.webhookLog.create({
    data: {
      channel: "EMAIL_SMTP",
      eventType: "BOSS_APPROVAL_REQUEST",
      recipient: params.bossEmail,
      subject: `[Stokita] Persetujuan Harga Rescue: ${params.bundleTitle}`,
      payloadJson: JSON.stringify({
        draftId: params.draftId,
        reviewUrl: `/boss-review?token=${params.rawToken}`,
        isBelowHpp,
        expiresInHours: 24,
      }),
      htmlPreview,
      status,
    },
  });

  return { status, reviewUrl: `/boss-review?token=${params.rawToken}`, logId: log.id };
}
