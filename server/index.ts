import { createApp } from './app';
import { llmTimeoutMs, openAiApiKey, openAiModel, port } from './config';
import { createLlm } from './engine/llm';

// null when no key is set: the server still runs, and the health says so.
const llm = createLlm({ apiKey: openAiApiKey, model: openAiModel, timeoutMs: llmTimeoutMs });
const app = createApp({ llm });

// Express 5 calls this also when the server cannot start, for example when the port is taken.
app.listen(port, (error) => {
  if (error) {
    throw error;
  }
  const llmLine =
    llm !== null ? 'the LLM is available' : 'no OPENAI_API_KEY, the LLM is not available';
  console.log(`Listening on http://localhost:${port} (${llmLine})`);
});
