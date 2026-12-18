import type { Response } from 'express';
import {
  ai,
  buildAssistantSystemInstruction,
  isGeminiConfigured,
  type ServerLanguageMode,
} from './geminiClient.ts';

export interface IncomingChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatRequestPayload {
  messages: IncomingChatTurn[];
  languageMode: ServerLanguageMode;
  memoryContext?: string[];
}

const CHAT_MODEL = 'gemini-3.5-flash-lite';
const MAX_HISTORY_TURNS = 20;
const MAX_MESSAGE_CHARS = 16000;

function formatInteractionsInput(messages: IncomingChatTurn[]) {
  const recent = messages.slice(-MAX_HISTORY_TURNS);
  return recent.map((msg) => ({
    type: msg.role === 'user' ? ('user_input' as const) : ('model_output' as const),
    content: [
      {
        type: 'text' as const,
        text: msg.content.slice(0, MAX_MESSAGE_CHARS),
      },
    ],
  }));
}

export function mapGeminiErrorMessage(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (
    raw.includes('PERMISSION_DENIED') ||
    raw.includes('API_KEY_INVALID') ||
    raw.includes('API key not valid') ||
    raw.includes('403')
  ) {
    return {
      status: 403,
      message:
        'Gemini API authentication failed (invalid or missing GEMINI_API_KEY). Check Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'Gemini API rate limit reached (429). Please wait a few seconds and try again.',
    };
  }
  if (raw.includes('NOT_FOUND') || raw.includes('404')) {
    return {
      status: 404,
      message: `The configured Gemini model (${CHAT_MODEL}) was not found or is unavailable.`,
    };
  }
  if (raw.includes('DEADLINE_EXCEEDED') || raw.includes('TIMEOUT') || raw.includes('timeout')) {
    return {
      status: 504,
      message: 'Gemini API request timed out before completing. Please try again.',
    };
  }
  if (raw.includes('UNAVAILABLE') || raw.includes('ECONNRESET') || raw.includes('fetch failed')) {
    return {
      status: 503,
      message: 'Unable to reach Gemini API right now due to a network issue. Please try again.',
    };
  }
  const detail = raw.replace(/\s+/g, ' ').trim().slice(0, 180);
  return {
    status: 500,
    message: detail
      ? `Gemini API error: ${detail}`
      : 'Unable to complete AI response due to an unexpected server error.',
  };
}

export async function handleStreamingChat(payload: ChatRequestPayload, res: Response): Promise<void> {
  if (!isGeminiConfigured()) {
    res.status(503).json({
      error:
        'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to enable AI chat.',
    });
    return;
  }

  if (!Array.isArray(payload.messages) || payload.messages.length === 0) {
    res.status(400).json({ error: 'At least one message is required.' });
    return;
  }

  const sanitizedMessages = payload.messages
    .filter(
      (m): m is IncomingChatTurn =>
        (m.role === 'user' || m.role === 'assistant') &&
        typeof m.content === 'string' &&
        m.content.trim().length > 0
    )
    .map((m) => ({
      role: m.role,
      content: m.content.trim(),
    }));

  if (
    sanitizedMessages.length === 0 ||
    sanitizedMessages[sanitizedMessages.length - 1].role !== 'user'
  ) {
    res.status(400).json({ error: 'The latest message must be a non-empty user message.' });
    return;
  }

  const languageMode: ServerLanguageMode =
    payload.languageMode === 'hi' || payload.languageMode === 'en' ? payload.languageMode : 'auto';

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  let clientClosed = false;
  res.on('close', () => {
    if (!res.writableFinished) {
      clientClosed = true;
    }
  });

  // Send immediate SSE keepalive comment so proxies never close an idle connection
  res.write(': connected\n\n');
  const keepaliveTimer = setInterval(() => {
    if (!clientClosed && !res.writableEnded) {
      res.write(': keepalive\n\n');
    }
  }, 8000);

  let streamedText = '';
  let streamErrorMsg: string | null = null;

  try {
    const inputSteps = formatInteractionsInput(sanitizedMessages);
    const systemInstruction = buildAssistantSystemInstruction(
      languageMode,
      payload.memoryContext ?? []
    );

    const stream = await ai.interactions.create({
      model: CHAT_MODEL,
      input: inputSteps.length === 1 ? sanitizedMessages[0].content : inputSteps,
      system_instruction: systemInstruction,
      stream: true,
      store: false,
    });

    for await (const event of stream) {
      if (clientClosed) break;

      if (event.event_type === 'step.delta' && event.delta?.type === 'text' && event.delta.text) {
        streamedText += event.delta.text;
        res.write(`data: ${JSON.stringify({ type: 'delta', text: event.delta.text })}\n\n`);
      } else if (event.event_type === 'interaction.completed') {
        const completedInteraction = event.interaction as
          | { output_text?: string; status?: string }
          | undefined;
        const completedText = completedInteraction?.output_text ?? '';
        if (!streamedText.trim() && completedText.trim()) {
          streamedText = completedText;
          res.write(`data: ${JSON.stringify({ type: 'delta', text: completedText })}\n\n`);
        }
        const status = completedInteraction?.status;
        if (status && status !== 'completed' && !streamedText.trim()) {
          streamErrorMsg = `Gemini interaction ended with status "${status}" before generating text.`;
        }
      } else if (event.event_type === 'error') {
        const evErr = (event as { error?: { message?: string } }).error?.message;
        streamErrorMsg = evErr
          ? `Gemini stream error: ${evErr}`
          : 'Gemini reported a streaming error before completing the response.';
      }
    }

    // Fallback unary call if stream yielded zero text and no explicit error
    if (!clientClosed && !streamedText.trim() && !streamErrorMsg) {
      const fallback = await ai.interactions.create({
        model: CHAT_MODEL,
        input: inputSteps.length === 1 ? sanitizedMessages[0].content : inputSteps,
        system_instruction: systemInstruction,
        stream: false,
        store: false,
      });
      const fallbackText = fallback.output_text?.trim() ?? '';
      if (fallbackText) {
        streamedText = fallbackText;
        res.write(`data: ${JSON.stringify({ type: 'delta', text: fallbackText })}\n\n`);
      } else {
        streamErrorMsg = `Gemini (${CHAT_MODEL}) completed with status "${fallback.status ?? 'unknown'}" and produced no text output. Please rephrase or try again.`;
      }
    }

    if (!clientClosed && !res.writableEnded) {
      if (streamErrorMsg && !streamedText.trim()) {
        res.write(`data: ${JSON.stringify({ type: 'error', message: streamErrorMsg })}\n\n`);
      } else {
        res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
      }
      res.end();
    }
  } catch (err) {
    console.error('Gemini chat stream error:', err);
    if (!clientClosed && !res.writableEnded) {
      const mapped = mapGeminiErrorMessage(err);
      res.write(`data: ${JSON.stringify({ type: 'error', message: mapped.message })}\n\n`);
      res.end();
    }
  } finally {
    clearInterval(keepaliveTimer);
  }
}
