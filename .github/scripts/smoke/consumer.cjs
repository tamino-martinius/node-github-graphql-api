'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

const mod = require('github-graphql-api');
const { GitHub, DEFAULT_API_URL } = require('github-graphql-api');

test('CJS: named GitHub export constructs a client', () => {
  assert.equal(typeof GitHub, 'function');
  const client = new GitHub({ token: 'x' });
  assert.equal(client.apiUrl, DEFAULT_API_URL);
  assert.equal(typeof client.query, 'function');
});

test('CJS: default export is the GitHub class', () => {
  assert.equal(typeof mod.default, 'function');
  assert.equal(mod.default, GitHub);
});

test('CJS: namespace exposes named export, default, and the api url constant', () => {
  assert.equal(typeof mod.GitHub, 'function');
  assert.equal(typeof mod.default, 'function');
  assert.equal(typeof mod.DEFAULT_API_URL, 'string');
});
