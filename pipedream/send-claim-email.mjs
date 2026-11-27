// Pipedream Node.js code step: validates the claim and sends the confirmation email via Brevo.
//
// Brevo is already set up: publipacks.com is authenticated (SPF/DKIM) and dev@publipacks.com is
// an active sender. Only a working API key is needed (the old ones were deactivated by Brevo
// because they were exposed in the browser bundle — never put the key in VITE_* again).
//
// Pipedream setup (workflow behind VITE_PIPEDREAM_WEBHOOK):
//   1. HTTP trigger -> "HTTP Response": "Return a custom response from your workflow".
//   2. Add this as a Node.js code step RIGHT AFTER the trigger (before Google Sheets),
//      then delete the old email step. Connect a Data Store to the `dedupe` prop when asked.
//   3. Workflow Settings -> Environment variables:
//        BREVO_API_KEY       = xkeysib-...
//        BREVO_SENDER_EMAIL  = dev@publipacks.com   (optional, this is the default)
//        BREVO_SENDER_NAME   = El Pack              (optional, this is the default)
//   4. Google Sheets step: add columns for this step's $return_value.emailStatus and
//      {{steps.trigger.event.body.submissionId}} (a client retry can add a duplicate row).
//
// The webhook URL is public (it ships in the JS bundle), so the email is built here; the client
// only sends data and can't make you send arbitrary HTML from your domain.

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const escapeHtml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const clean = (value, max) => String(value ?? "").trim().slice(0, max);

const safeUrl = (value) => {
  try {
    const url = new URL(String(value ?? ""));
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : "";
  } catch {
    return "";
  }
};

function buildEmail({ fullName, sponsor, reward, brandUrl }) {
  const name = fullName || "there";
  const joinHtml = brandUrl
    ? `<p>Sign up to receive free offers directly to your email, —
         <a href="${escapeHtml(brandUrl)}" style="color: #44D2FD; text-decoration: none;"> click here to join</a>.
       </p>`
    : "";
  const joinText = brandUrl
    ? `Sign up to receive free offers directly to your email, — click here to join: ${brandUrl}\n\n`
    : "";

  return {
    subject: "🎉 Thanks for playing with app.publipacks.com",
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; color: #333;">
        <h1 style="color: #163446; text-align: center; margin-bottom: 30px;">🎉 Thanks for playing!</h1>
        <p>Hi ${escapeHtml(name)},</p>
        <p>Thank you for playing with publipacks! The safest platform to win amazing awards near you!</p>
        <div style="background: #E9F9FF; padding: 20px; border-radius: 12px; margin: 20px 0; border-left: 4px solid #44D2FD;">
          <p style="margin: 0; font-weight: bold; color: #124258;">👉 Congratulations — you've won a prize!</p>
          <p style="margin: 10px 0 0 0; color: #154F6A;">${escapeHtml(sponsor)}: ${escapeHtml(reward)}</p>
        </div>
        <p>Enjoy free prizes and exclusive discounts all around the world.</p>
        ${joinHtml}
        <p>Keep playing, keep winning, and keep discovering amazing rewards!</p>
        <p style="margin-top: 30px;">Cheers,<br><strong>The app.publipacks.com Team</strong></p>
        <hr style="border: none; border-top: 1px solid #ddd; margin: 40px 0 20px 0;">
        <div style="text-align: center; font-size: 12px; color: #666; margin-top: 20px;">
          <p style="margin: 5px 0;">©️ ${new Date().getFullYear()} Publipacks.com. All rights reserved.</p>
        </div>
      </div>`,
    text: `Hi ${name},

Thank you for playing with publipacks.com! The safest platform to win amazing awards near you!

👉 Congratulations — you've won a prize!
${sponsor}: ${reward}

Enjoy free prizes and exclusive discounts all around the world.

${joinText}Keep playing, keep winning, and keep discovering amazing rewards!

Cheers,
The app.publipacks.com Team`,
  };
}

export default defineComponent({
  props: {
    // Pipedream Data Store: remembers submissionIds so client retries don't send a second email
    dedupe: { type: "data_store" },
  },
  async run({ steps, $ }) {
    const event = steps.trigger.event;

    const respond = async (status, body) => {
      await $.respond({ status, headers: { ...CORS_HEADERS, "Content-Type": "application/json" }, body });
    };

    if (event.method === "OPTIONS") {
      await $.respond({ status: 204, headers: CORS_HEADERS, body: "" });
      return $.flow.exit("CORS preflight");
    }

    const body = typeof event.body === "string" ? JSON.parse(event.body || "{}") : event.body || {};

    const email = clean(body.email, 254).toLowerCase();
    const sponsor = clean(body.sponsor, 100);
    const reward = clean(body.reward, 200);
    const fullName = clean(body.fullName, 100);
    const brandUrl = safeUrl(body.brandUrl);
    const submissionId = clean(body.submissionId, 200);

    if (!EMAIL_RE.test(email) || !sponsor) {
      await respond(400, { ok: false, error: "invalid_payload" });
      return $.flow.exit("Invalid payload");
    }

    const dedupeKey = submissionId ? `claim:${submissionId}` : "";
    if (dedupeKey) {
      const previous = await this.dedupe.get(dedupeKey);
      if (previous) {
        await respond(200, { ok: true, id: previous, duplicate: true });
        return $.flow.exit("Duplicate submission, email already sent");
      }
    }

    const message = buildEmail({ fullName, sponsor, reward, brandUrl });

    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": process.env.BREVO_API_KEY,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        sender: {
          email: process.env.BREVO_SENDER_EMAIL || "dev@publipacks.com",
          name: process.env.BREVO_SENDER_NAME || "El Pack",
        },
        to: [fullName ? { email, name: fullName } : { email }],
        subject: message.subject,
        htmlContent: message.html,
        textContent: message.text,
        tags: ["claim"],
      }),
    });

    const result = await res.json().catch(() => ({}));

    if (!res.ok) {
      console.error("Brevo error", res.status, result);
      // 429/5xx -> 503 so the client retries. 401 (bad/deactivated key), 400 (sender not
      // verified, no credits) are config problems -> 422 so the client doesn't retry pointlessly.
      const status = res.status === 429 || res.status >= 500 ? 503 : 422;
      await respond(status, { ok: false, error: "email_failed", providerStatus: res.status });
      // No $.flow.exit here: the Google Sheets step still records the lead, so it isn't lost.
      return {
        emailStatus: "failed",
        emailError: `${res.status} ${result?.code ?? ""} ${result?.message ?? ""}`.trim(),
        email, sponsor, reward, submissionId,
      };
    }

    if (dedupeKey) await this.dedupe.set(dedupeKey, result.messageId || "sent", { ttl: 60 * 60 * 24 });

    await respond(200, { ok: true, id: result.messageId });
    // Later steps (Google Sheets) still run after the response is sent.
    return { emailStatus: "sent", emailId: result.messageId, email, sponsor, reward, submissionId };
  },
});
