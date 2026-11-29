import request from 'supertest';
import { describe, expect, test } from 'vitest';
import { createApp } from '../../server/app';

describe('GET /api/health', () => {
  test('says the LLM is not available when there is no key', async () => {
    const response = await request(createApp({ llmAvailable: false })).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok', llm: false });
  });

  test('says the LLM is available when there is a key', async () => {
    const response = await request(createApp({ llmAvailable: true })).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok', llm: true });
  });
});

describe('an unknown /api path', () => {
  test('answers 404 with the code not_found', async () => {
    const response = await request(createApp({ llmAvailable: false })).get('/api/nope');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: 'not_found' });
  });
});
