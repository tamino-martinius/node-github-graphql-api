import { afterAll, beforeEach, describe, expect, it } from 'bun:test';
import { type Dict, GitHub } from '../index.js';

interface MockResponse {
  status: number;
  // Raw body string wins over `json`; used to simulate malformed payloads.
  body?: string;
  json?: Dict<unknown>;
}

interface CapturedRequest {
  method: string;
  headers: Record<string, string>;
  body: string;
}

let nextResponse: MockResponse;
let lastRequest: CapturedRequest | undefined;

// A real local server beats mocking `fetch`: it exercises the actual request the
// client builds (method, headers, serialized body) and the real response parsing.
const server = Bun.serve({
  port: 0,
  async fetch(request) {
    lastRequest = {
      method: request.method,
      headers: Object.fromEntries(request.headers),
      body: await request.text(),
    };
    const body = nextResponse.body ?? JSON.stringify(nextResponse.json ?? {});
    return new Response(body, { status: nextResponse.status });
  },
});

const apiUrl = `http://localhost:${server.port}/graphql`;
const token = 'token123';

afterAll(() => {
  server.stop(true);
});

beforeEach(() => {
  nextResponse = { status: 200, json: {} };
  lastRequest = undefined;
});

describe('GitHub', () => {
  describe('.constructor', () => {
    it('uses default values', () => {
      const github = new GitHub({ token });
      expect(github.token).toEqual(token);
      expect(github.apiUrl).toEqual('https://api.github.com/graphql');
      expect(github.url).toBeInstanceOf(URL);
    });

    it('uses the passed apiUrl', () => {
      const github = new GitHub({ token, apiUrl: 'https://example.com/graphql' });
      expect(github.apiUrl).toEqual('https://example.com/graphql');
      expect(github.url.host).toEqual('example.com');
    });

    it('throws when apiUrl is not a valid URL', () => {
      expect(() => new GitHub({ token, apiUrl: 'foo' })).toThrow();
    });
  });

  describe('#query', () => {
    it('sends a POST with the query and auth headers', async () => {
      const github = new GitHub({ token, apiUrl });
      // The default mock response carries no `data`, so the call rejects; we only
      // care about the request that was put on the wire here.
      await github.query('').catch(() => {});

      expect(lastRequest?.method).toEqual('POST');
      expect(lastRequest?.body).toEqual('{"query":""}');
      expect(lastRequest?.headers['content-type']).toEqual('application/json');
      expect(lastRequest?.headers.authorization).toEqual(`bearer ${token}`);
      expect(lastRequest?.headers['user-agent']).toEqual('GitHub GraphQL Client');
    });

    it('serializes variables when present', async () => {
      const github = new GitHub({ token, apiUrl });
      await github.query('', { foo: 'bar' }).catch(() => {});

      expect(lastRequest?.body).toEqual('{"query":"","variables":{"foo":"bar"}}');
    });

    it('returns the data attribute on success', async () => {
      nextResponse = {
        status: 200,
        json: { data: { user: { name: 'Tamino Martinius' } } },
      };
      const github = new GitHub({ token, apiUrl });
      const data = await github.query<{ user: { name: string } }>(`
        query {
          user(login: "tamino-martinius") {
            name
          }
        }
      `);

      expect(data).toEqual({ user: { name: 'Tamino Martinius' } });
    });

    it('throws the GraphQL errors when present', async () => {
      const errors = [{ message: 'A query attribute must be specified and must be a string.' }];
      nextResponse = { status: 200, json: { data: null, errors } };
      const github = new GitHub({ token, apiUrl });

      let error: unknown;
      try {
        await github.query('');
      } catch (caught) {
        error = caught;
      }
      expect(error).toEqual(errors);
    });

    it('throws when the response is not valid JSON', async () => {
      nextResponse = { status: 200, body: 'foo' };
      const github = new GitHub({ token, apiUrl });

      await expect(github.query('')).rejects.toThrow(
        'GitHub GraphQL API response is not able to be parsed as JSON',
      );
    });

    it('throws when the response has no data attribute', async () => {
      nextResponse = { status: 200, json: {} };
      const github = new GitHub({ token, apiUrl });

      await expect(github.query('')).rejects.toThrow('Unknown GraphQL error');
    });

    it('throws on a non-200 status', async () => {
      nextResponse = { status: 404, json: {} };
      const github = new GitHub({ token, apiUrl });

      await expect(github.query('')).rejects.toThrow('Not Found');
    });

    it('throws when the request cannot reach the server', async () => {
      // Port 1 is not listening, so fetch rejects with a connection error.
      const github = new GitHub({ token, apiUrl: 'http://127.0.0.1:1/graphql' });

      await expect(github.query('')).rejects.toThrow();
    });
  });
});
