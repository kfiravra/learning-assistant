import { config as loadEnvFile } from 'dotenv';

// The only file that reads process.env. The key is never logged or printed.

const defaultOpenAiModel = 'gpt-6-luna';
const defaultPort = 3000;
const defaultLlmTimeoutMs = 20000;

// quiet: since version 17 dotenv prints a line at every start unless told not to.
loadEnvFile({ quiet: true });

function readText(text: string | undefined): string | null {
  const trimmed = text?.trim();
  return trimmed ? trimmed : null;
}

function readPositiveInteger(text: string | undefined, fallback: number): number {
  const parsed = Number(text);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

/** null when no key is set: the server still runs, and the health says so. */
export const openAiApiKey = readText(process.env.OPENAI_API_KEY);
export const openAiModel = readText(process.env.OPENAI_MODEL) ?? defaultOpenAiModel;
export const port = readPositiveInteger(process.env.PORT, defaultPort);
export const llmTimeoutMs = readPositiveInteger(process.env.LLM_TIMEOUT_MS, defaultLlmTimeoutMs);
