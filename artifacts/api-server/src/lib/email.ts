import nodemailer from "nodemailer";
import { logger } from "./logger";

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST ?? "smtp.ethereal.email",
  port: parseInt(process.env.SMTP_PORT ?? "587"),
  secure: false,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

export async function sendEmail(to: string, subject: string, html: string): Promise<void> {
  if (!process.env.SMTP_USER) {
    logger.info({ to, subject }, "Email skipped — SMTP_USER not configured");
    return;
  }
  try {
    const info = await transporter.sendMail({
      from: `"Society Tracker" <${process.env.SMTP_USER}>`,
      to,
      subject,
      html,
    });
    logger.info({ messageId: info.messageId, to, subject }, "Email sent");
  } catch (err) {
    logger.error({ err, to, subject }, "Failed to send email");
  }
}
