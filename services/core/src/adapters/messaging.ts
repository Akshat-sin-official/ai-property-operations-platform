export interface SendMessageInput {
  to: string;
  text: string;
}

export interface SendMessageResult {
  providerMessageId: string;
  status: "sent" | "failed";
}

export interface MessagingProvider {
  sendText(input: SendMessageInput): Promise<SendMessageResult>;
}

/**
 * Self-hosted Evolution Go WhatsApp adapter.
 * Swappable behind MessagingProvider for Meta Cloud API in production.
 */
export class EvolutionGoMessagingAdapter implements MessagingProvider {
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly instance: string;

  constructor(
    baseUrl = process.env.EVOLUTION_GO_BASE_URL || "http://localhost:8081",
    apiKey = process.env.EVOLUTION_GO_API_KEY || "",
    instance = process.env.EVOLUTION_GO_INSTANCE || "aiops-pilot"
  ) {
    this.baseUrl = baseUrl.replace(/\/$/, "");
    this.apiKey = apiKey;
    this.instance = instance;
  }

  async sendText(input: SendMessageInput): Promise<SendMessageResult> {
    const url = `${this.baseUrl}/message/sendText/${this.instance}`;
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: this.apiKey,
      },
      body: JSON.stringify({
        number: input.to,
        text: input.text,
      }),
    });

    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Evolution Go sendText failed (${res.status}): ${body}`);
    }

    const data = (await res.json()) as { key?: { id?: string } };
    return {
      providerMessageId: data?.key?.id || `evo-${Date.now()}`,
      status: "sent",
    };
  }
}
