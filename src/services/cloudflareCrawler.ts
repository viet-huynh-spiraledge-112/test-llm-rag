import axios, { AxiosInstance } from "axios";

import { config } from "../config";

export interface CrawlRequest {
  url: string;
}

export interface CrawlJobStartResult {
  jobId: string;
  raw: unknown;
}

export interface CrawlJobStatusResult {
  jobId: string;
  status: string;
  result: unknown;
  raw: unknown;
}

interface CloudflareApiEnvelope<T> {
  success: boolean;
  errors?: Array<{ code?: number; message?: string }>;
  messages?: Array<{ code?: number; message?: string }>;
  result: T;
}

type CrawlStartPayload = {
  job_id?: string;
  jobId?: string;
};

type CrawlStatusPayload = {
  job_id?: string;
  jobId?: string;
  status?: string;
  state?: string;
  result?: unknown;
} & Record<string, unknown>;

const TERMINAL_STATUSES = new Set(["completed", "failed", "error", "cancelled"]);

const sleep = async (ms: number): Promise<void> => {
  await new Promise((resolve) => setTimeout(resolve, ms));
};

const extractMessage = (payload: unknown): string | undefined => {
  if (!payload || typeof payload !== "object") {
    return undefined;
  }

  const maybeEnvelope = payload as CloudflareApiEnvelope<unknown>;
  return maybeEnvelope.errors?.map((entry) => entry.message).filter(Boolean).join(", ") || undefined;
};

const normalizeAxiosError = (error: unknown): Error => {
  if (axios.isAxiosError(error)) {
    const responseMessage = extractMessage(error.response?.data);
    const status = error.response?.status;
    const detail = responseMessage || error.message;
    return new Error(`Cloudflare API request failed${status ? ` with status ${status}` : ""}: ${detail}`);
  }

  return error instanceof Error ? error : new Error("Unknown error while calling Cloudflare API.");
};

export class CloudflareCrawlerService {
  private readonly client: AxiosInstance;

  public constructor(client?: AxiosInstance) {
    this.client =
      client ||
      axios.create({
        baseURL: `${config.cloudflareApiBaseUrl}/accounts/${config.cloudflareAccountId}/browser-rendering`,
        headers: {
          Authorization: `Bearer ${config.cloudflareApiToken}`,
          "Content-Type": "application/json",
        },
        timeout: 30000,
      });
  }

  public async startCrawl(request: CrawlRequest): Promise<CrawlJobStartResult> {
    try {
      console.info("Starting Cloudflare crawl", { url: request.url });
      const response = await this.client.post<CloudflareApiEnvelope<CrawlStartPayload> | CrawlStartPayload>("/crawl", request);
      const data = response.data;
      const result = this.getEnvelopeResult<CrawlStartPayload>(data);
      const jobId = result.job_id || result.jobId;

      if (!jobId) {
        throw new Error("Cloudflare crawl response did not include a job ID.");
      }

      return {
        jobId,
        raw: data,
      };
    } catch (error) {
      throw normalizeAxiosError(error);
    }
  }

  public async getCrawlStatus(jobId: string): Promise<CrawlJobStatusResult> {
    try {
      console.info("Fetching Cloudflare crawl status", { jobId });
      const response = await this.client.get<CloudflareApiEnvelope<CrawlStatusPayload> | CrawlStatusPayload>(`/crawl/${jobId}`);
      const data = response.data;
      const result = this.getEnvelopeResult<CrawlStatusPayload>(data);
      const status = result.status || result.state || "unknown";

      return {
        jobId: result.job_id || result.jobId || jobId,
        status,
        result: result.result ?? result,
        raw: data,
      };
    } catch (error) {
      throw normalizeAxiosError(error);
    }
  }

  public async waitForCompletion(jobId: string): Promise<CrawlJobStatusResult> {
    const startTime = Date.now();

    while (Date.now() - startTime < config.pollTimeoutMs) {
      const status = await this.getCrawlStatus(jobId);

      if (TERMINAL_STATUSES.has(status.status.toLowerCase())) {
        return status;
      }

      console.info("Crawl still running, polling again", {
        jobId,
        status: status.status,
        pollIntervalMs: config.pollIntervalMs,
      });
      await sleep(config.pollIntervalMs);
    }

    throw new Error(`Timed out waiting for crawl job ${jobId} to finish.`);
  }

  private getEnvelopeResult<T>(data: CloudflareApiEnvelope<T> | T): T {
    if (this.isEnvelope<T>(data)) {
      if (!data.success) {
        const message = data.errors?.map((entry) => entry.message).filter(Boolean).join(", ") || "Cloudflare API returned success=false.";
        throw new Error(message);
      }

      return data.result;
    }

    return data;
  }

  private isEnvelope<T>(data: CloudflareApiEnvelope<T> | T): data is CloudflareApiEnvelope<T> {
    return Boolean(
      data &&
        typeof data === "object" &&
        "success" in (data as Record<string, unknown>) &&
        typeof (data as Record<string, unknown>).success === "boolean" &&
        "result" in (data as Record<string, unknown>),
    );
  }
}

export const cloudflareCrawlerService = new CloudflareCrawlerService();
