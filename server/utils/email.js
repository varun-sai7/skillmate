// Sends the OTP email through Brevo's HTTPS API.
// (SMTP is blocked on Render's free plan, so we use HTTPS instead.)
//
// If BREVO_API_KEY is not set (local development), the code is just
// printed in the server terminal so you can still test without email.

async function sendOtp(email, code) {
  const apiKey = process.env.BREVO_API_KEY;

  if (!apiKey) {
    console.log(`\n=== DEV MODE: OTP for ${email}: ${code} ===\n`);
    return;
  }

  const senderEmail = process.env.EMAIL_FROM;
  if (!senderEmail) throw new Error('EMAIL_FROM is not set');

  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': apiKey,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      sender: { name: 'Skillmate', email: senderEmail },
      to: [{ email }],
      subject: `${code} is your Skillmate verification code`,
      htmlContent: `
        <div style="font-family:Arial,sans-serif;max-width:420px;margin:auto;padding:24px;border:1px solid #eadde3;border-radius:14px">
          <h2 style="margin:0 0 8px;color:#2a1822">Skill<span style="color:#c20a66">mate</span></h2>
          <p style="color:#5b4651">Use this code to verify your Amrita student email:</p>
          <p style="font-size:34px;letter-spacing:10px;font-weight:700;color:#c20a66;margin:18px 0">${code}</p>
          <p style="color:#85737c;font-size:13px">It expires in 10 minutes. If you didn't request it, you can ignore this email.</p>
        </div>`,
      textContent: `Your Skillmate verification code is ${code}. It expires in 10 minutes.`,
    }),
    signal: AbortSignal.timeout(10000),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(`Brevo error ${res.status}: ${detail}`);
  }
}

module.exports = { sendOtp };