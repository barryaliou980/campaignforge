import { GoogleGenAI, type Schema } from '@google/genai';

export const GEMINI_MODEL = 'gemini-3.6-flash';

const REQUEST_TIMEOUT_MS = 15_000;

/** Why a generation failed, so callers can map it to a user-facing message. */
export type GeminiFailureReason = 'timeout' | 'quota' | 'empty' | 'unavailable';

export class GeminiError extends Error {
  readonly reason: GeminiFailureReason;

  constructor(reason: GeminiFailureReason, message: string) {
    super(message);
    this.name = 'GeminiError';
    this.reason = reason;
  }
}

let client: GoogleGenAI | undefined;

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new GeminiError('unavailable', 'GEMINI_API_KEY is not set');
  }

  client ??= new GoogleGenAI({ apiKey });
  return client;
}

function toGeminiError(error: unknown): GeminiError {
  if (error instanceof GeminiError) {
    return error;
  }

  const message = error instanceof Error ? error.message : String(error);

  if (error instanceof Error && error.name === 'AbortError') {
    return new GeminiError('timeout', 'Gemini did not respond in time');
  }

  if (/429|RESOURCE_EXHAUSTED|quota/i.test(message)) {
    return new GeminiError('quota', 'Gemini quota exceeded');
  }

  return new GeminiError('unavailable', message);
}

/**
 * Runs a prompt against Gemini and returns the raw JSON text of the response.
 * Parsing and validation are the caller's responsibility.
 */
export async function generateJson(prompt: string, responseSchema: Schema): Promise<string> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await getClient().models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema,
        abortSignal: controller.signal,
      },
    });

    const text = response.text?.trim();

    if (!text) {
      throw new GeminiError('empty', 'Gemini returned an empty response');
    }

    return text;
  } catch (error) {
    throw toGeminiError(error);
  } finally {
    clearTimeout(timeout);
  }
}
