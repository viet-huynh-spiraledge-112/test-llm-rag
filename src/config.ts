import "dotenv/config";
import path from "node:path";

export interface AppConfig {
  port: number;
  cloudflareAccountId: string;
  cloudflareApiToken: string;
  cloudflareApiBaseUrl: string;
  pollIntervalMs: number;
  pollTimeoutMs: number;
  exportDir: string;
}

const parsePort = (value: string | undefined): number => {
  if (!value) {
    return 3000;
  }

  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error("PORT must be a positive integer.");
  }

  return parsed;
};

const requireEnv = (name: string): string => {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
};

export const config: AppConfig = {
  port: parsePort(process.env.PORT),
  cloudflareAccountId: requireEnv("CLOUDFLARE_ACCOUNT_ID"),
  cloudflareApiToken: requireEnv("CLOUDFLARE_API_TOKEN"),
  cloudflareApiBaseUrl: process.env.CLOUDFLARE_API_BASE_URL?.trim() || "https://api.cloudflare.com/client/v4",
  pollIntervalMs: 5000,
  pollTimeoutMs: 5 * 60 * 1000,
  exportDir: process.env.EXPORT_DIR?.trim() || path.resolve(process.cwd(), "exports"),
};
