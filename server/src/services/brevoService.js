import axios from "axios";

function cleanEnv(value) {
  return String(value || "").trim().replace(/^"|"$/g, "");
}

function parseSender() {
  const raw = cleanEnv(process.env.BREVO_FROM || process.env.SMTP_FROM);
  if (!raw) return null;

  const match = raw.match(/^(.+?)\s*<([^>]+)>$/);
  if (match) {
    return {
      name: match[1].trim().replace(/^"|"$/g, ""),
      email: match[2].trim().toLowerCase(),
    };
  }

  return {
    name: cleanEnv(process.env.BREVO_FROM_NAME) || "Aptora",
    email: raw.toLowerCase(),
  };
}

export async function sendOtpEmail(email, otp, purpose) {
  const apiKey = cleanEnv(process.env.BREVO_API_KEY);
  const sender = parseSender();

  if (!apiKey) {
    throw new Error("BREVO_API_KEY is missing in server/.env");
  }

  if (!apiKey.startsWith("xkeysib-")) {
    throw new Error("Invalid BREVO_API_KEY format. Brevo keys usually start with xkeysib-");
  }

  if (!sender?.email) {
    throw new Error('BREVO_FROM is missing. Example: BREVO_FROM="Aptora <verified@email.com>"');
  }

  const purposeLabel = purpose === "signup" ? "account signup" : purpose;

  await axios.post(
    "https://api.brevo.com/v3/smtp/email",
    {
      sender,
      to: [{ email }],
      subject: `Your Aptora OTP for ${purposeLabel}`,
      htmlContent: `
        <div style="font-family:Arial,sans-serif;line-height:1.6;color:#17212b">
          <h2>Aptora verification code</h2>
          <p>Use this OTP to continue your ${purposeLabel} request.</p>
          <p style="font-size:30px;font-weight:700;letter-spacing:5px">${otp}</p>
          <p>This code is valid for 5 minutes.</p>
          <p>If you did not request this code, you can safely ignore this email.</p>
        </div>
      `,
    },
    {
      headers: {
        "api-key": apiKey,
        "Content-Type": "application/json",
      },
      timeout: 15000,
    }
  );
}
