import { createApp } from '../../server/app';
import { fakeLlm } from './fake-llm';

// The file that `webServer` of playwright.config.ts starts. It never imports `server/config.ts`:
// no `.env` is read here, so no key can reach a test.

// The port of the `url` that `webServer` waits for.
const port = 3000;

createApp({ llm: fakeLlm }).listen(port, (error) => {
  if (error) {
    // For example the port is taken: the run must fail here, not test another server.
    throw error;
  }
});
