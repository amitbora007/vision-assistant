import { google } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import { streamText, generateText, type LanguageModel } from "ai";

export interface AIProviderCandidate {
  name: "gemini" | "groq" | "openrouter";
  displayName: string;
  modelId: string;
  getModel: () => LanguageModel;
  isConfigured: () => boolean;
}

/**
 * Default AI Model IDs (Used only as fallback if not set in .env).
 * To change models, set VISION_GEMINI_MODEL (or GEMINI_MODEL), GEMINI_FALLBACK_MODEL,
 * GROQ_MODEL, OPENROUTER_MODEL, and OPENROUTER_FALLBACK_MODEL in your .env file.
 */
const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash-lite";
const DEFAULT_GEMINI_FALLBACK_MODEL = "gemini-flash-lite-latest";
const DEFAULT_GROQ_MODEL = "qwen/qwen3.8-27b";
const DEFAULT_OPENROUTER_MODEL = "nvidia/nemotron-3.5-lightning:free";
const DEFAULT_OPENROUTER_FALLBACK_MODEL = "nvidia/nemotron-3-ultra-550b-a55b:free";

/**
 * Resolves configured model IDs from environment variables.
 * Prefers app-scoped VISION_GEMINI_MODEL / VISION_MODEL over generic GEMINI_MODEL
 * so global shell exports (e.g. ~/.bashrc GEMINI_MODEL) do not silently shadow .env.
 */
function getConfiguredModels() {
  return {
    geminiModel:
      process.env.VISION_GEMINI_MODEL ||
      process.env.VISION_MODEL ||
      process.env.GEMINI_MODEL ||
      DEFAULT_GEMINI_MODEL,
    geminiFallbackModel: process.env.GEMINI_FALLBACK_MODEL || DEFAULT_GEMINI_FALLBACK_MODEL,
    groqModel: process.env.GROQ_MODEL || DEFAULT_GROQ_MODEL,
    openRouterModel: process.env.OPENROUTER_MODEL || DEFAULT_OPENROUTER_MODEL,
    openRouterFallbackModel:
      process.env.OPENROUTER_FALLBACK_MODEL || DEFAULT_OPENROUTER_FALLBACK_MODEL,
  };
}

/**
 * Returns available AI provider candidates in priority order,
 * with model IDs resolved dynamically from environment variables:
 * 1. Google Gemini (VISION_GEMINI_MODEL / GEMINI_MODEL, fallback GEMINI_FALLBACK_MODEL)
 * 2. Groq (GROQ_MODEL)
 * 3. OpenRouter (OPENROUTER_MODEL)
 */
export function getProviderCandidates(): AIProviderCandidate[] {
  const geminiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  const groqKey = process.env.GROQ_GENERATIVE_AI_API_KEY ?? process.env.GROQ_API_KEY;
  const openRouterKey = process.env.OPENROUTER_GENERATIVE_AI_API_KEY ?? process.env.OPENROUTER_API_KEY;

  const {
    geminiModel,
    geminiFallbackModel,
    groqModel,
    openRouterModel,
    openRouterFallbackModel,
  } = getConfiguredModels();

  const candidates: AIProviderCandidate[] = [];

  // 1. Google Gemini Primary Model
  candidates.push({
    name: "gemini",
    displayName: `Google Gemini (${geminiModel})`,
    modelId: geminiModel,
    isConfigured: () => Boolean(geminiKey && geminiKey.trim().length > 0),
    getModel: () => google(geminiModel),
  });

  // Secondary Gemini model if distinct from primary
  if (geminiFallbackModel && geminiFallbackModel !== geminiModel) {
    candidates.push({
      name: "gemini",
      displayName: `Google Gemini (${geminiFallbackModel})`,
      modelId: geminiFallbackModel,
      isConfigured: () => Boolean(geminiKey && geminiKey.trim().length > 0),
      getModel: () => google(geminiFallbackModel),
    });
  }

  // 2. Groq Secondary Provider (use .chat() for standard /chat/completions compatibility)
  candidates.push({
    name: "groq",
    displayName: `Groq (${groqModel})`,
    modelId: groqModel,
    isConfigured: () => Boolean(groqKey && groqKey.trim().length > 0),
    getModel: () => {
      const groqClient = createOpenAI({
        baseURL: "https://api.groq.com/openai/v1",
        apiKey: groqKey!,
      });
      return groqClient.chat(groqModel) as unknown as LanguageModel;
    },
  });

  // 3. OpenRouter Universal Fallback Provider(s)
  const addOpenRouterCandidate = (modelId: string) => {
    candidates.push({
      name: "openrouter",
      displayName: `OpenRouter (${modelId})`,
      modelId,
      isConfigured: () => Boolean(openRouterKey && openRouterKey.trim().length > 0),
      getModel: () => {
        const openRouterClient = createOpenAI({
          baseURL: "https://openrouter.ai/api/v1",
          apiKey: openRouterKey!,
        });
        return openRouterClient.chat(modelId) as unknown as LanguageModel;
      },
    });
  };

  addOpenRouterCandidate(openRouterModel);
  if (openRouterFallbackModel && openRouterFallbackModel !== openRouterModel) {
    addOpenRouterCandidate(openRouterFallbackModel);
  }

  return candidates;
}

export interface StreamTextWithFallbackOptions {
  system: string;
  messages: any[];
  tools?: Record<string, any>;
  stopWhen?: any;
  experimental_toolApprovalSecret?: string;
  onFinish?: (event: { text: string }) => Promise<void> | void;
}

/**
 * Attempts to initialize streamText with the primary provider.
 * If the provider fails (quota limit, network error, missing key, 429/503),
 * it seamlessly cascades to the next configured candidate in order.
 */
export async function streamTextWithFallback(options: StreamTextWithFallbackOptions) {
  const candidates = getProviderCandidates();
  const configured = candidates.filter((c) => c.isConfigured());

  if (configured.length === 0) {
    throw new Error(
      "No AI providers configured. Please set at least one of GOOGLE_GENERATIVE_AI_API_KEY, GROQ_GENERATIVE_AI_API_KEY, or OPENROUTER_GENERATIVE_AI_API_KEY in .env."
    );
  }

  const errors: Array<{ provider: string; error: string }> = [];

  for (const candidate of configured) {
    try {
      console.log(`[AI Router] Attempting inference with ${candidate.displayName}...`);
      const model = candidate.getModel();

      const streamOptions: any = {
        model,
        system: options.system,
        messages: options.messages,
        stopWhen: options.stopWhen,
        onFinish: options.onFinish,
      };

      if (options.tools) {
        streamOptions.tools = options.tools;
      }
      if (options.experimental_toolApprovalSecret && candidate.name === "gemini") {
        streamOptions.experimental_toolApprovalSecret = options.experimental_toolApprovalSecret;
      }

      const result = streamText(streamOptions);
      const originalResponse = result.toUIMessageStreamResponse();

      if (!originalResponse.body) {
        throw new Error("Stream response body is null");
      }

      const reader = originalResponse.body.getReader();
      const decoder = new TextDecoder();

      // Read initial chunks to verify the provider didn't emit an error
      const c1 = await reader.read();
      const c2 = await reader.read();

      const text2 = c2.value ? decoder.decode(c2.value) : "";
      if (text2.includes('"type":"error"')) {
        throw new Error(`Provider returned stream error: ${text2.trim()}`);
      }

      // Reconstruct the response stream so the client receives c1, c2, and the rest
      const combinedStream = new ReadableStream({
        async start(controller) {
          if (c1.value) controller.enqueue(c1.value);
          if (c2.value) controller.enqueue(c2.value);
          try {
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              controller.enqueue(value);
            }
            controller.close();
          } catch (e) {
            controller.error(e);
          }
        },
      });

      const response = new Response(combinedStream, {
        status: originalResponse.status,
        statusText: originalResponse.statusText,
        headers: new Headers(originalResponse.headers),
      });

      response.headers.set("x-vision-provider", candidate.name);
      response.headers.set("x-vision-model", candidate.modelId);
      response.headers.set("x-vision-display-name", candidate.displayName);

      return {
        response,
        provider: candidate.name,
        displayName: candidate.displayName,
        modelId: candidate.modelId,
      };
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      console.warn(`[AI Router] ${candidate.displayName} failed: ${errMsg}. Cascading to next provider...`);
      errors.push({ provider: candidate.displayName, error: errMsg });
    }
  }

  throw new Error(
    `All configured AI providers failed:\n${errors.map((e) => `• ${e.provider}: ${e.error}`).join("\n")}`
  );
}

/**
 * Attempts non-streaming generateText with cascading provider failover
 * (Gemini -> Groq -> OpenRouter).
 */
export async function generateTextWithFallback(options: {
  system?: string;
  prompt: string;
}) {
  const candidates = getProviderCandidates();
  const configured = candidates.filter((c) => c.isConfigured());

  if (configured.length === 0) {
    throw new Error(
      "No AI providers configured. Please set at least one of GOOGLE_GENERATIVE_AI_API_KEY, GROQ_GENERATIVE_AI_API_KEY, or OPENROUTER_GENERATIVE_AI_API_KEY in .env."
    );
  }

  const errors: Array<{ provider: string; error: string }> = [];

  for (const candidate of configured) {
    try {
      console.log(`[AI Router] Attempting generateText with ${candidate.displayName}...`);
      const model = candidate.getModel();
      const result = await generateText({
        model,
        system: options.system,
        prompt: options.prompt,
      });

      return {
        text: result.text,
        provider: candidate.name,
        displayName: candidate.displayName,
        modelId: candidate.modelId,
      };
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      console.warn(`[AI Router] ${candidate.displayName} generateText failed: ${errMsg}. Cascading to next provider...`);
      errors.push({ provider: candidate.displayName, error: errMsg });
    }
  }

  throw new Error(
    `All configured AI providers failed for generateText:\n${errors.map((e) => `• ${e.provider}: ${e.error}`).join("\n")}`
  );
}

/**
 * Checks the status of all AI providers for telemetry reporting.
 */
export async function checkAllProvidersHealth() {
  const geminiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  const groqKey = process.env.GROQ_GENERATIVE_AI_API_KEY ?? process.env.GROQ_API_KEY;
  const openRouterKey = process.env.OPENROUTER_GENERATIVE_AI_API_KEY ?? process.env.OPENROUTER_API_KEY;

  const { geminiModel, groqModel, openRouterModel } = getConfiguredModels();

  return {
    gemini: {
      configured: Boolean(geminiKey && geminiKey.trim().length > 0),
      model: geminiModel,
    },
    groq: {
      configured: Boolean(groqKey && groqKey.trim().length > 0),
      model: groqModel,
    },
    openrouter: {
      configured: Boolean(openRouterKey && openRouterKey.trim().length > 0),
      model: openRouterModel,
    },
  };
}
