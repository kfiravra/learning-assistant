import { createApp } from './app';
import { openAiApiKey, port } from './config';

const llmAvailable = openAiApiKey !== null;
const app = createApp({ llmAvailable });

// Express 5 calls this also when the server cannot start, for example when the port is taken.
app.listen(port, (error) => {
  if (error) {
    throw error;
  }
  const llmLine = llmAvailable
    ? 'the LLM is available'
    : 'no OPENAI_API_KEY, the LLM is not available';
  console.log(`Listening on http://localhost:${port} (${llmLine})`);
});
