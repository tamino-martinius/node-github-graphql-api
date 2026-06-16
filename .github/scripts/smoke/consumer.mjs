import assert from 'node:assert/strict';
import test from 'node:test';
import * as ns from 'github-graphql-api';
import GitHubDefault, { DEFAULT_API_URL, GitHub } from 'github-graphql-api';

test('ESM: default import is the GitHub class', () => {
  assert.equal(typeof GitHubDefault, 'function');
  assert.equal(GitHubDefault, GitHub);
});

test('ESM: named import constructs a client', () => {
  assert.equal(typeof GitHub, 'function');
  const client = new GitHub({ token: 'x' });
  assert.equal(client.apiUrl, DEFAULT_API_URL);
  assert.equal(typeof client.query, 'function');
});

test('ESM: namespace exposes default, named, and the api url constant', () => {
  assert.equal(typeof ns.default, 'function');
  assert.equal(typeof ns.GitHub, 'function');
  assert.equal(typeof ns.DEFAULT_API_URL, 'string');
});
