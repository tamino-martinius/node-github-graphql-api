import type { Dict, Options } from './types.js';

export const DEFAULT_API_URL = 'https://api.github.com/graphql';

export class GitHub {
  token: string;
  apiUrl: string = DEFAULT_API_URL;
  url: URL;

  constructor(config: Options) {
    this.token = config.token;
    if (config.apiUrl) this.apiUrl = config.apiUrl;
    this.url = new URL(this.apiUrl);
  }

  // biome-ignore lint/suspicious/noExplicitAny: GraphQL responses are caller-typed.
  async query<T = any>(query: string, variables?: Dict<unknown>): Promise<T> {
    const payload = JSON.stringify({ query, variables });

    const response = await fetch(this.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `bearer ${this.token}`,
        'User-Agent': 'GitHub GraphQL Client',
      },
      body: payload,
    });

    if (response.status !== 200) {
      throw new Error(response.statusText || `Request failed with status ${response.status}`);
    }

    const text = await response.text();

    // biome-ignore lint/suspicious/noExplicitAny: parsed GraphQL envelope.
    let json: any;
    try {
      json = JSON.parse(text);
    } catch {
      throw new Error('GitHub GraphQL API response is not able to be parsed as JSON');
    }

    if (!json.data) {
      if (json.errors) throw json.errors;
      throw new Error('Unknown GraphQL error');
    }

    return json.data as T;
  }
}

export default GitHub;
