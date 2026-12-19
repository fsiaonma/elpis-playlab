export interface LlmConfig {
  baseURL?: string;
  model?: string;
  apiKey?: string;
  /** 单次回复的最大 token，默认 8000；模型上限更低时在配置里调小 */
  maxTokens?: number;
  /**
   * 是否开启推理型模型的"深度思考"。默认关闭：思考会让单次生成从十几秒变成一两分钟。
   * 不支持该开关的模型会自动忽略。
   */
  thinking?: boolean;
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ChatOptions {
  json?: boolean;
  temperature?: number;
  timeoutMs?: number;
  /** 每收到一段增量时回调：当前累计正文、累计思考字数（推理型模型先思考后输出） */
  onProgress?: (textSoFar: string, reasoningChars: number) => void;
}

export interface ChatResult {
  text: string;
  truncated: boolean;
}

export class LlmError extends Error {}

/** OpenAI 兼容的流式对话（通义千问 / DeepSeek / 智谱 GLM 等均可用）；网络抖动自动重试一次 */
export async function chat(cfg: LlmConfig, messages: ChatMessage[], options: ChatOptions = {}): Promise<ChatResult> {
  // 各家对可选参数的支持不一致（如有的模型不接受 temperature / response_format），被拒时逐个去掉重试
  const drop = new Set<string>();
  let networkRetried = false;
  for (;;) {
    try {
      return await chatOnce(cfg, messages, options, drop);
    } catch (err) {
      const msg = (err as Error)?.message || '';
      if (/返回 400/.test(msg)) {
        const param = ['enable_thinking', 'temperature', 'response_format', 'max_tokens'].find((p) => msg.includes(p) && !drop.has(p));
        if (param) {
          drop.add(param);
          continue;
        }
      }
      if (!networkRetried && /调用模型失败|返回 (429|5\d\d)|空内容/.test(msg)) {
        networkRetried = true;
        await new Promise((r) => setTimeout(r, 1500));
        continue;
      }
      throw err;
    }
  }
}

async function chatOnce(
  cfg: LlmConfig,
  messages: ChatMessage[],
  options: ChatOptions,
  drop: Set<string>,
): Promise<ChatResult> {
  if (!cfg?.apiKey || !cfg?.baseURL || !cfg?.model) {
    throw new LlmError('未配置大模型：请在 config/config.local.js 里填写 apiKey');
  }
  const endpoint = `${cfg.baseURL.replace(/\/+$/, '')}/chat/completions`;
  const controller = new AbortController();
  // 总时长上限 + 空闲上限：推理型模型可能思考很久，只要还在持续输出就不算超时
  const timeoutMs = options.timeoutMs ?? 300000;
  const idleMs = 75000;
  let abortReason = '';
  const timer = setTimeout(() => {
    abortReason = `模型在 ${Math.round(timeoutMs / 1000)} 秒内没有完成回复`;
    controller.abort();
  }, timeoutMs);
  let idleTimer: NodeJS.Timeout | undefined;
  const touch = () => {
    if (idleTimer) clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      abortReason = `模型连续 ${Math.round(idleMs / 1000)} 秒没有任何输出`;
      controller.abort();
    }, idleMs);
  };
  touch();

  try {
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.apiKey}` },
      body: JSON.stringify({
        model: cfg.model,
        ...(drop.has('temperature') ? {} : { temperature: options.temperature ?? 0.3 }),
        ...(drop.has('max_tokens') ? {} : { max_tokens: cfg.maxTokens ?? 8000 }),
        stream: true,
        ...(drop.has('enable_thinking') ? {} : { enable_thinking: Boolean(cfg.thinking) }),
        ...(options.json && !drop.has('response_format') ? { response_format: { type: 'json_object' } } : {}),
        messages,
      }),
      signal: controller.signal,
    });
    if (!resp.ok || !resp.body) {
      const body = await resp.text().catch(() => '');
      throw new LlmError(`模型接口返回 ${resp.status}：${body.slice(0, 240)}`);
    }

    const reader = resp.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';
    let text = '';
    let truncated = false;
    let reasoning = 0;
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      touch();
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:')) continue;
        const data = trimmed.slice(5).trim();
        if (!data || data === '[DONE]') continue;
        try {
          const json = JSON.parse(data) as {
            choices?: Array<{
              delta?: { content?: string; reasoning_content?: string };
              finish_reason?: string | null;
            }>;
          };
          const choice = json.choices?.[0];
          if (choice?.delta?.reasoning_content) {
            reasoning += choice.delta.reasoning_content.length;
            options.onProgress?.(text, reasoning);
          }
          if (choice?.delta?.content) {
            text += choice.delta.content;
            options.onProgress?.(text, reasoning);
          }
          if (choice?.finish_reason === 'length') truncated = true;
        } catch {
          // 忽略无法解析的分片
        }
      }
    }
    if (!text.trim()) {
      throw new LlmError(
        reasoning > 0
          ? '模型返回了空内容：深度思考用完了输出额度。请在配置里关闭 thinking，或调大 maxTokens'
          : '模型返回了空内容',
      );
    }
    return { text, truncated };
  } catch (err) {
    if (err instanceof LlmError) throw err;
    if ((err as Error)?.name === 'AbortError' || abortReason) {
      throw new LlmError(abortReason || '模型请求被中断');
    }
    throw new LlmError(`调用模型失败：${(err as Error)?.message || err}`);
  } finally {
    clearTimeout(timer);
    if (idleTimer) clearTimeout(idleTimer);
  }
}

/**
 * 从模型回复中取出第一个完整的 JSON 对象。
 * 容忍 ```json 围栏、前后缀文字，以及模型写完一个对象后又多写了别的内容。
 */
export function extractJson(text: string): Record<string, unknown> | null {
  const cleaned = text.replace(/```(?:json)?/gi, '');
  for (let start = cleaned.indexOf('{'); start >= 0; start = cleaned.indexOf('{', start + 1)) {
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let i = start; i < cleaned.length; i++) {
      const ch = cleaned[i];
      if (inString) {
        if (escaped) escaped = false;
        else if (ch === '\\') escaped = true;
        else if (ch === '"') inString = false;
        continue;
      }
      if (ch === '"') inString = true;
      else if (ch === '{') depth++;
      else if (ch === '}' && --depth === 0) {
        try {
          const parsed = JSON.parse(cleaned.slice(start, i + 1));
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed as Record<string, unknown>;
        } catch {
          // 这一段不是合法 JSON，换下一个起点
        }
        break;
      }
    }
  }
  return null;
}

/** 从模型回复中取出代码（优先最长的 ``` 围栏块） */
export function extractCode(text: string): string {
  const blocks = Array.from(text.matchAll(/```[a-zA-Z]*\n([\s\S]*?)```/g)).map((m) => m[1]);
  if (blocks.length) return blocks.sort((a, b) => b.length - a.length)[0].trim();
  const open = text.match(/```[a-zA-Z]*\n([\s\S]*)$/);
  if (open) return open[1].trim();
  return text.trim();
}
