interface LeadData {
  fullName: string;
  phone: string;
  email: string;
  sponsorName: string;
  sponsorReward?: string;
  campaignId?: string;
  brandUrl?: string;
}

const REQUEST_TIMEOUT_MS = 15000;
const MAX_ATTEMPTS = 3;
const RETRY_DELAYS_MS = [1000, 3000];

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function newSubmissionId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

class PipedreamClient {
  private webhookUrl: string;

  constructor() {
    this.webhookUrl = import.meta.env.VITE_PIPEDREAM_WEBHOOK || "";

    if (!this.webhookUrl) {
      console.warn("⚠️ Pipedream webhook not configured");
      console.warn("💡 Add VITE_PIPEDREAM_WEBHOOK to your .env file");
    } else {
      console.log("✅ Pipedream webhook configured");
    }
  }

  async submitLead(data: LeadData): Promise<boolean> {
    console.log("🔍 PipedreamClient.submitLead called", {
      hasWebhook: !!this.webhookUrl,
      webhookUrl: this.webhookUrl ? `${this.webhookUrl.substring(0, 30)}...` : "missing",
      email: data.email,
      phone: data.phone,
    });

    if (!this.webhookUrl) {
      console.error("❌ Pipedream webhook not configured - VITE_PIPEDREAM_WEBHOOK is missing");
      return false;
    }

    const payload = {
      // Idempotency key: the Pipedream step dedupes on it so retries never send a second message
      submissionId: newSubmissionId(),
      fullName: data.fullName,
      phone: data.phone,
      email: data.email,
      sponsor: data.sponsorName,
      reward: data.sponsorReward || "",
      campaignId: data.campaignId || import.meta.env.VITE_CAMPAIGN_ID || "",
      timestamp: new Date().toISOString(),
      brandUrl: data.brandUrl || "",
    };

    console.log("🌐 Sending POST request to Pipedream (lead + email)");

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      const result = await this.postOnce(payload);
      if (result === "ok") return true;
      if (result === "fatal" || attempt === MAX_ATTEMPTS) return false;
      // Same submissionId on every attempt -> Pipedream dedupes, no double emails
      await sleep(RETRY_DELAYS_MS[attempt - 1] ?? 2000);
      console.warn(`🔁 Retrying Pipedream submit (attempt ${attempt + 1}/${MAX_ATTEMPTS})`);
    }
    return false;
  }

  private async postOnce(payload: Record<string, unknown>): Promise<"ok" | "retry" | "fatal"> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const response = await fetch(this.webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal,
        // lets the request finish even if the user navigates away right after submit
        keepalive: true,
      });

      const raw = await response.text();
      if (!response.ok) {
        console.error("❌ Pipedream error:", { status: response.status, body: raw });
        // 429 / 5xx are transient; 4xx means the payload was rejected, retrying won't help
        return response.status === 429 || response.status >= 500 ? "retry" : "fatal";
      }

      console.log("✅ Lead submitted successfully via Pipedream:", raw || "(empty body)");
      return "ok";
    } catch (error) {
      // network error or timeout
      console.error("❌ Failed to submit via Pipedream:", error);
      return "retry";
    } finally {
      clearTimeout(timer);
    }
  }
}

export const pipedreamClient = new PipedreamClient();
export type { LeadData };
