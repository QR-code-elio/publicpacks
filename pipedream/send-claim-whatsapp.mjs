// Pipedream Node.js code step: validates the claim and sends the prize over WhatsApp
// via Meta's WhatsApp Cloud API (no Brevo).
//
// Meta setup (once) — see the step-by-step list in the PR/chat:
//   - Meta Business account + an app with the "WhatsApp" product, a phone number added to it.
//   - A permanent token: Business Settings -> Users -> System users -> Generate token
//     with whatsapp_business_messaging (+ whatsapp_business_management). The temporary token
//     on the app's "API Setup" page expires after 24h — don't use it in production.
//   - An approved template (category UTILITY), body with two variables, e.g.:
//       "🎉 Congratulations! You won {{1}} from {{2}}. Show this message to claim your prize."
//
// Pipedream setup (workflow behind VITE_PIPEDREAM_WEBHOOK):
//   1. HTTP trigger -> "HTTP Response": "Return a custom response from your workflow".
//   2. Add this as a Node.js code step RIGHT AFTER the trigger (before Google Sheets); delete the
//      old email step. Connect a Data Store to the `dedupe` prop when asked.
//   3. Workflow Settings -> Environment variables:
//        WHATSAPP_TOKEN            = permanent System User token
//        WHATSAPP_PHONE_NUMBER_ID  = "Phone number ID" from the app's WhatsApp -> API Setup page
//                                    (an ID, NOT the phone number itself)
//        WHATSAPP_TEMPLATE_NAME    = template name, e.g. prize_claim
//        WHATSAPP_TEMPLATE_LANG    = template language code, e.g. en (default) or es
//        WHATSAPP_GRAPH_VERSION    = optional, e.g. v24.0 (bump when Meta deprecates the version)
//   4. Google Sheets step: add columns for this step's $return_value.messageStatus and
//      {{steps.trigger.event.body.submissionId}} (a client retry can add a duplicate row).
//
// The webhook URL is public (it ships in the JS bundle), so only the approved template can be
// sent and sponsor/reward are just template parameters. The client can't send arbitrary text.

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

const PHONE_RE = /^\+[1-9]\d{7,14}$/;

const clean = (value, max) => String(value ?? "").trim().slice(0, max);
const normalizePhone = (raw) => {
  const compact = clean(raw, 40).replace(/[\s\-().]/g, "");
  return compact.startsWith("00") ? `+${compact.slice(2)}` : compact;
};
// Template parameters can't contain newlines/tabs or 4+ spaces in a row
const templateText = (value, max) => clean(value, max).replace(/[\n\r\t]+/g, " ").replace(/ {4,}/g, "   ") || "-";

// Meta errors that are worth retrying (throttling / temporary)
const TRANSIENT_CODES = new Set([1, 2, 4, 17, 341, 80007, 130429, 131000, 131016, 131048, 131056, 133004]);

export default defineComponent({
  props: {
    // Pipedream Data Store: remembers submissionIds so client retries don't send a second message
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

    const phone = normalizePhone(body.phone);
    const sponsor = clean(body.sponsor, 100);
    const reward = clean(body.reward, 200);
    const submissionId = clean(body.submissionId, 200);

    if (!PHONE_RE.test(phone) || !sponsor) {
      await respond(400, { ok: false, error: "invalid_payload" });
      return $.flow.exit("Invalid payload");
    }

    const dedupeKey = submissionId ? `claim:${submissionId}` : "";
    if (dedupeKey) {
      const previous = await this.dedupe.get(dedupeKey);
      if (previous) {
        await respond(200, { ok: true, id: previous, duplicate: true });
        return $.flow.exit("Duplicate submission, message already sent");
      }
    }

    const version = process.env.WHATSAPP_GRAPH_VERSION || "v24.0";
    const res = await fetch(`https://graph.facebook.com/${version}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: phone.slice(1),
        type: "template",
        template: {
          name: process.env.WHATSAPP_TEMPLATE_NAME,
          language: { code: process.env.WHATSAPP_TEMPLATE_LANG || "en" },
          components: [
            {
              type: "body",
              parameters: [
                { type: "text", text: templateText(reward, 200) }, // {{1}}
                { type: "text", text: templateText(sponsor, 100) }, // {{2}}
              ],
            },
          ],
        },
      }),
    });
    const data = await res.json().catch(() => ({}));

    if (!res.ok || !data?.messages?.[0]?.id) {
      const err = data?.error ?? {};
      console.error("WhatsApp error", res.status, err);
      // Throttling/temporary -> 503 (client retries). Bad token (190), template missing/mismatch
      // (132xxx), number not on WhatsApp / not in test list (131026, 131030) -> 422 (no retry).
      const transient = res.status >= 500 || TRANSIENT_CODES.has(err.code);
      await respond(transient ? 503 : 422, { ok: false, error: "whatsapp_failed", code: err.code ?? res.status });
      // No $.flow.exit: the Google Sheets step still records the lead, so it isn't lost.
      return {
        messageStatus: "failed",
        messageError: `${res.status} ${err.code ?? ""} ${err.error_data?.details ?? err.message ?? ""}`.trim(),
        phone, sponsor, reward, submissionId,
      };
    }

    // "accepted" by Meta; final delivery status (delivered/read/failed) comes via webhooks if you set them up
    const messageId = data.messages[0].id;
    if (dedupeKey) await this.dedupe.set(dedupeKey, messageId, { ttl: 60 * 60 * 24 });

    await respond(200, { ok: true, id: messageId });
    // Later steps (Google Sheets) still run after the response is sent.
    return { messageStatus: "sent", messageId, phone, sponsor, reward, submissionId };
  },
});
