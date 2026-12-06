import nodemailer from 'nodemailer';

export interface EmailSendResult {
  status: 'SENT' | 'PENDING' | 'FAILED';
  messageId?: string;
  errorReason?: string;
}

function getSmtpConfig() {
  const host = (process.env.SMTP_HOST || '').trim();
  const port = Number(process.env.SMTP_PORT || '587');
  const user = (process.env.SMTP_USER || '').trim();
  const pass = (process.env.SMTP_PASS || '').trim();
  const from =
    (process.env.SMTP_FROM || '').trim() ||
    'Monika Industries <care.monikaindustries@gmail.com>';
  const configured = Boolean(host && user && pass);
  return { host, port, user, pass, from, configured };
}

export function isSmtpConfigured(): boolean {
  return getSmtpConfig().configured;
}

export function resolvePublicPortalUrl(originHeader?: string): string {
  const envUrl = (process.env.APP_URL || '').trim();
  if (envUrl && envUrl !== 'MY_APP_URL') {
    return envUrl.replace(/\/+$/, '');
  }
  if (originHeader && /^https?:\/\//i.test(originHeader)) {
    return originHeader.replace(/\/+$/, '');
  }
  return 'http://localhost:3000';
}

export async function sendShopkeeperWelcomeEmail(params: {
  toEmail: string;
  ownerName: string;
  shopName: string;
  loginId: string;
  portalBaseUrl: string;
  setupToken: string;
}): Promise<EmailSendResult> {
  const subject = 'Welcome to Monika Industries – Your Shopkeeper Portal Account is Approved';
  const cleanEmail = (params.toEmail || '').trim();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return {
      status: 'FAILED',
      errorReason: 'Valid shopkeeper email address is missing.',
    };
  }

  const smtp = getSmtpConfig();
  if (!smtp.configured) {
    return {
      status: 'PENDING',
      errorReason:
        'SMTP not configured on server (set SMTP_HOST, SMTP_USER, SMTP_PASS to enable automatic email dispatch).',
    };
  }

  const setupUrl = `${params.portalBaseUrl.replace(/\/+$/, '')}/?setupToken=${encodeURIComponent(
    params.setupToken
  )}`;

  const textBody = [
    `Dear ${params.ownerName},`,
    '',
    'Congratulations! Your Shopkeeper Portal Account with Monika Industries has been approved.',
    '',
    'Account Details:',
    `- Business Name: Monika Industries`,
    `- Shopkeeper Name: ${params.ownerName}`,
    `- Shop Name: ${params.shopName}`,
    `- Login ID: ${params.loginId}`,
    `- Login Website: ${params.portalBaseUrl}`,
    `- One-Time Password Setup Link (valid 24 hours): ${setupUrl}`,
    '',
    'Please open the one-time setup link above to set your private password and sign in to your Shopkeeper Portal.',
    '',
    'Regards,',
    'MONIKA INDUSTRIES',
    'Sojat City, Rajasthan',
    'Contact Number: 9649094777',
    'Email: care.monikaindustries@gmail.com',
  ].join('\n');

  const htmlBody = `
    <div style="font-family: Arial, sans-serif; color: #1e293b; max-width: 600px; line-height: 1.5;">
      <div style="background: #0F2D46; color: #ffffff; padding: 18px 22px; border-radius: 10px 10px 0 0;">
        <h2 style="margin: 0; font-size: 18px;">MONIKA INDUSTRIES</h2>
        <p style="margin: 4px 0 0; font-size: 12px; color: #cbd5e1;">Shopkeeper Portal Account Approved</p>
      </div>
      <div style="border: 1px solid #e2e8f0; border-top: none; padding: 20px 22px; border-radius: 0 0 10px 10px;">
        <p>Dear <strong>${escapeHtml(params.ownerName)}</strong>,</p>
        <p>Your Shopkeeper Portal account with <strong>Monika Industries</strong> has been verified and approved.</p>
        <table style="width: 100%; border-collapse: collapse; margin: 14px 0; font-size: 13px;">
          <tr><td style="padding: 6px 0; color: #64748b;">Business Name:</td><td style="padding: 6px 0; font-weight: bold;">Monika Industries</td></tr>
          <tr><td style="padding: 6px 0; color: #64748b;">Shopkeeper Name:</td><td style="padding: 6px 0; font-weight: bold;">${escapeHtml(params.ownerName)}</td></tr>
          <tr><td style="padding: 6px 0; color: #64748b;">Shop Name:</td><td style="padding: 6px 0; font-weight: bold;">${escapeHtml(params.shopName)}</td></tr>
          <tr><td style="padding: 6px 0; color: #64748b;">Login ID:</td><td style="padding: 6px 0; font-family: monospace; font-weight: bold;">${escapeHtml(params.loginId)}</td></tr>
          <tr><td style="padding: 6px 0; color: #64748b;">Login Website:</td><td style="padding: 6px 0;"><a href="${escapeHtml(params.portalBaseUrl)}">${escapeHtml(params.portalBaseUrl)}</a></td></tr>
        </table>
        <p style="margin: 18px 0;">
          <a href="${escapeHtml(setupUrl)}" style="display: inline-block; background: #13A89E; color: #ffffff; text-decoration: none; padding: 10px 18px; border-radius: 6px; font-weight: bold;">
            Set Your Password &amp; Login
          </a>
        </p>
        <p style="font-size: 12px; color: #64748b;">This one-time password setup link expires automatically in 24 hours.</p>
        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 18px 0;" />
        <p style="font-size: 12px; color: #334155; margin: 0;">
          <strong>MONIKA INDUSTRIES</strong><br/>
          Sojat City, Rajasthan<br/>
          Contact Number: 9649094777<br/>
          Email: care.monikaindustries@gmail.com
        </p>
      </div>
    </div>
  `;

  try {
    const transporter = nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.port === 465,
      auth: { user: smtp.user, pass: smtp.pass },
    });
    const info = await transporter.sendMail({
      from: smtp.from,
      to: cleanEmail,
      subject,
      text: textBody,
      html: htmlBody,
    });
    return {
      status: 'SENT',
      messageId: info.messageId,
    };
  } catch (err) {
    return {
      status: 'FAILED',
      errorReason: err instanceof Error ? err.message : 'Failed to dispatch email via SMTP',
    };
  }
}

export async function sendShopkeeperResetEmail(params: {
  toEmail?: string;
  ownerName: string;
  shopName: string;
  loginId: string;
  portalBaseUrl: string;
  method: 'RESET_LINK' | 'TEMP_PASSWORD';
  resetToken?: string;
  tempPasswordExpiresAt?: string;
}): Promise<EmailSendResult> {
  const cleanEmail = (params.toEmail || '').trim();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return {
      status: 'FAILED',
      errorReason: 'Shopkeeper email address is missing or invalid.',
    };
  }
  const smtp = getSmtpConfig();
  if (!smtp.configured) {
    return {
      status: 'PENDING',
      errorReason:
        'SMTP not configured on server (set SMTP_HOST, SMTP_USER, SMTP_PASS to enable automatic email dispatch).',
    };
  }

  const subject = 'Monika Industries – Shopkeeper Portal Password Reset';
  const resetUrl = params.resetToken
    ? `${params.portalBaseUrl.replace(/\/+$/, '')}/?resetToken=${encodeURIComponent(params.resetToken)}`
    : params.portalBaseUrl;

  const textBody =
    params.method === 'RESET_LINK'
      ? [
          `Dear ${params.ownerName},`,
          '',
          `A password reset link has been generated for your Monika Industries Shopkeeper account (${params.shopName}, Login ID: ${params.loginId}).`,
          `Reset Password Link (valid 24 hours): ${resetUrl}`,
          '',
          'MONIKA INDUSTRIES, Sojat City, Rajasthan | Contact: 9649094777 | care.monikaindustries@gmail.com',
        ].join('\n')
      : [
          `Dear ${params.ownerName},`,
          '',
          `Your Monika Industries Shopkeeper password for ${params.shopName} (Login ID: ${params.loginId}) was reset by an administrator.`,
          `Please contact Monika Industries Admin/Biller (9649094777) for your temporary one-time password and sign in at ${params.portalBaseUrl}.`,
          `Note: You will be required to set a new password upon login${
            params.tempPasswordExpiresAt ? ` (valid until ${params.tempPasswordExpiresAt})` : ''
          }.`,
          '',
          'MONIKA INDUSTRIES, Sojat City, Rajasthan | Contact: 9649094777 | care.monikaindustries@gmail.com',
        ].join('\n');

  try {
    const transporter = nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.port === 465,
      auth: { user: smtp.user, pass: smtp.pass },
    });
    const info = await transporter.sendMail({
      from: smtp.from,
      to: cleanEmail,
      subject,
      text: textBody,
    });
    return {
      status: 'SENT',
      messageId: info.messageId,
    };
  } catch (err) {
    return {
      status: 'FAILED',
      errorReason: err instanceof Error ? err.message : 'SMTP reset email error',
    };
  }
}

export async function sendEmailOtpEmail(params: {
  toEmail: string;
  recipientName: string;
  otp: string;
  expiryMinutes?: number;
  purpose: 'LOGIN' | 'RESET';
}): Promise<EmailSendResult> {
  const cleanEmail = (params.toEmail || '').trim();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { status: 'FAILED', errorReason: 'Invalid recipient email address.' };
  }
  const smtp = getSmtpConfig();
  if (!smtp.configured) {
    return { status: 'PENDING', errorReason: 'SMTP email service is not configured.' };
  }
  const mins = params.expiryMinutes || 10;
  const subject =
    params.purpose === 'RESET'
      ? 'Monika Industries – Password Reset Verification Code'
      : 'Monika Industries – Your One-Time Login OTP';
  const textBody = [
    `Dear ${params.recipientName},`,
    '',
    `Your Monika Industries 6-digit verification code is: ${params.otp}`,
    `This code expires in ${mins} minutes and can only be used once.`,
    '',
    'If you did not request this code, please ignore this email or contact Monika Industries support.',
    '',
    'MONIKA INDUSTRIES · Sojat City, Rajasthan | Support: 9649094777',
  ].join('\n');

  const htmlBody = `
    <div style="font-family: Arial, sans-serif; color: #0B1528; max-width: 560px; line-height: 1.55;">
      <div style="background: #0B1528; color: #FAF8F4; padding: 20px 24px; border-radius: 12px 12px 0 0; border-bottom: 2px solid #C8A258;">
        <h2 style="margin: 0; font-size: 18px; letter-spacing: 0.06em;">MONIKA INDUSTRIES</h2>
        <p style="margin: 4px 0 0; font-size: 12px; color: #C8A258;">Secure Account Verification</p>
      </div>
      <div style="background: #FAF8F4; border: 1px solid #E5DFD3; border-top: none; padding: 24px; border-radius: 0 0 12px 12px;">
        <p style="margin-top: 0;">Dear <strong>${escapeHtml(params.recipientName)}</strong>,</p>
        <p>Use the one-time verification code below to ${
          params.purpose === 'RESET' ? 'reset your password' : 'sign in securely to your Monika Industries account'
        }:</p>
        <div style="margin: 20px 0; text-align: center; background: #0B1528; color: #FAF8F4; padding: 16px; border-radius: 10px; letter-spacing: 0.4em; font-size: 26px; font-weight: 700; font-family: monospace;">
          ${escapeHtml(params.otp)}
        </div>
        <p style="font-size: 12px; color: #526178;">This code is valid for <strong>${mins} minutes</strong> and works once. Never share this code with anyone.</p>
        <hr style="border: none; border-top: 1px solid #E5DFD3; margin: 18px 0;" />
        <p style="font-size: 11px; color: #64748b; margin: 0;">MONIKA INDUSTRIES · Sojat City, Rajasthan · 9649094777</p>
      </div>
    </div>
  `;

  try {
    const transporter = nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.port === 465,
      auth: { user: smtp.user, pass: smtp.pass },
    });
    const info = await transporter.sendMail({
      from: smtp.from,
      to: cleanEmail,
      subject,
      text: textBody,
      html: htmlBody,
    });
    return { status: 'SENT', messageId: info.messageId };
  } catch (err) {
    return {
      status: 'FAILED',
      errorReason: err instanceof Error ? err.message : 'SMTP OTP dispatch failed',
    };
  }
}

export async function sendPasswordResetLinkEmail(params: {
  toEmail: string;
  recipientName: string;
  loginId?: string;
  resetUrl: string;
  expiryMinutes?: number;
}): Promise<EmailSendResult> {
  const cleanEmail = (params.toEmail || '').trim();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { status: 'FAILED', errorReason: 'Invalid recipient email address.' };
  }
  const smtp = getSmtpConfig();
  if (!smtp.configured) {
    return { status: 'PENDING', errorReason: 'SMTP email service is not configured.' };
  }
  const mins = params.expiryMinutes || 60;
  const subject = 'Monika Industries – Reset Your Account Password';
  const textBody = [
    `Dear ${params.recipientName},`,
    '',
    'We received a request to reset your Monika Industries portal password.',
    params.loginId ? `Account Login ID: ${params.loginId}` : '',
    `One-Time Reset Link (valid ${mins} minutes): ${params.resetUrl}`,
    '',
    'If you did not request a password reset, you can safely ignore this email. Your current password remains unchanged.',
    '',
    'MONIKA INDUSTRIES · Sojat City, Rajasthan | Support: 9649094777',
  ]
    .filter(Boolean)
    .join('\n');

  const htmlBody = `
    <div style="font-family: Arial, sans-serif; color: #0B1528; max-width: 560px; line-height: 1.55;">
      <div style="background: #0B1528; color: #FAF8F4; padding: 20px 24px; border-radius: 12px 12px 0 0; border-bottom: 2px solid #C8A258;">
        <h2 style="margin: 0; font-size: 18px; letter-spacing: 0.06em;">MONIKA INDUSTRIES</h2>
        <p style="margin: 4px 0 0; font-size: 12px; color: #C8A258;">Password Recovery</p>
      </div>
      <div style="background: #FAF8F4; border: 1px solid #E5DFD3; border-top: none; padding: 24px; border-radius: 0 0 12px 12px;">
        <p style="margin-top: 0;">Dear <strong>${escapeHtml(params.recipientName)}</strong>,</p>
        <p>Click the button below to choose a new password for your Monika Industries portal account${
          params.loginId ? ` (<strong>${escapeHtml(params.loginId)}</strong>)` : ''
        }:</p>
        <p style="margin: 22px 0; text-align: center;">
          <a href="${escapeHtml(params.resetUrl)}" style="display: inline-block; background: #16366B; color: #FAF8F4; text-decoration: none; padding: 12px 24px; border-radius: 10px; font-weight: 700; font-size: 14px;">
            Reset Account Password
          </a>
        </p>
        <p style="font-size: 12px; color: #526178;">This secure link expires automatically in <strong>${mins} minutes</strong> and can only be used once. If you did not request this, ignore this email.</p>
        <hr style="border: none; border-top: 1px solid #E5DFD3; margin: 18px 0;" />
        <p style="font-size: 11px; color: #64748b; margin: 0;">MONIKA INDUSTRIES · Sojat City, Rajasthan · 9649094777</p>
      </div>
    </div>
  `;

  try {
    const transporter = nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.port === 465,
      auth: { user: smtp.user, pass: smtp.pass },
    });
    const info = await transporter.sendMail({
      from: smtp.from,
      to: cleanEmail,
      subject,
      text: textBody,
      html: htmlBody,
    });
    return { status: 'SENT', messageId: info.messageId };
  } catch (err) {
    return {
      status: 'FAILED',
      errorReason: err instanceof Error ? err.message : 'SMTP reset link dispatch failed',
    };
  }
}

function escapeHtml(input: string): string {
  return String(input || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
