import type { ChatEngineAdapter, ChatEngineRequest } from '../core/capabilities';

const REQUEST_TIMEOUT_MS = 45_000;

export class OnlineGeminiChatAdapter implements ChatEngineAdapter {
  public readonly id = 'gemini-cloud-chat';
  public readonly isAvailable = true;

  public async streamChat(
    request: ChatEngineRequest,
    onDelta: (chunk: string) => void
  ): Promise<string> {
    const internalController = new AbortController();
    let timedOut = false;

    const onExternalAbort = () => {
      internalController.abort(request.signal?.reason);
    };

    if (request.signal) {
      if (request.signal.aborted) {
        throw new DOMException('Request aborted by user.', 'AbortError');
      }
      request.signal.addEventListener('abort', onExternalAbort, { once: true });
    }

    const timeoutId = setTimeout(() => {
      timedOut = true;
      internalController.abort();
    }, REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messages: request.messages,
          languageMode: request.languageMode,
          memoryContext: request.memoryContext ?? [],
        }),
        signal: internalController.signal,
      });

      if (!response.ok) {
        let errMsg = `Server returned HTTP ${response.status} while contacting UNKNOWN AI.`;
        const rawText = await response.text().catch(() => '');
        if (rawText) {
          try {
            const data = JSON.parse(rawText) as { error?: string };
            if (data.error) errMsg = data.error;
          } catch {
            errMsg = `${errMsg} ${rawText.slice(0, 140)}`.trim();
          }
        }
        throw new Error(errMsg);
      }

      if (!response.body) {
        throw new Error('The AI server returned an empty response stream (no body).');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let accumulated = '';
      let receivedDone = false;

      const processLine = (rawLine: string) => {
        const trimmed = rawLine.trim();
        if (!trimmed || trimmed.startsWith(':') || !trimmed.startsWith('data:')) {
          return;
        }
        const jsonPart = trimmed.slice(5).trim();
        if (!jsonPart) return;

        let parsed: { type?: string; text?: string; message?: string };
        try {
          parsed = JSON.parse(jsonPart) as { type?: string; text?: string; message?: string };
        } catch {
          return;
        }

        if (parsed.type === 'delta' && parsed.text) {
          accumulated += parsed.text;
          onDelta(accumulated);
        } else if (parsed.type === 'done') {
          receivedDone = true;
        } else if (parsed.type === 'error') {
          throw new Error(parsed.message || 'Gemini failed to generate a response.');
        }
      };

      while (true) {
        const { value, done } = await reader.read();
        if (done) {
          buffer += decoder.decode();
          break;
        }

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          processLine(line);
        }
      }

      if (buffer.trim()) {
        processLine(buffer);
      }

      if (!accumulated.trim()) {
        if (!receivedDone) {
          throw new Error(
            'The connection closed before Gemini sent a response. Please check your network or API key and try again.'
          );
        }
        throw new Error(
          'Gemini finished the request without generating any text. Please rephrase your message and try again.'
        );
      }

      return accumulated;
    } catch (err) {
      if (timedOut) {
        throw new Error('The AI request timed out after 45 seconds. Please try again.');
      }
      throw err;
    } finally {
      clearTimeout(timeoutId);
      request.signal?.removeEventListener('abort', onExternalAbort);
    }
  }
}

export const activeChatEngine: ChatEngineAdapter = new OnlineGeminiChatAdapter();
