# GitHub GraphQL API

[![CI](https://github.com/tamino-martinius/node-github-graphql-api/actions/workflows/ci.yml/badge.svg)](https://github.com/tamino-martinius/node-github-graphql-api/actions/workflows/ci.yml)
[![npm version](https://img.shields.io/npm/v/github-graphql-api.svg)](https://www.npmjs.com/package/github-graphql-api)
[![codecov](https://codecov.io/gh/tamino-martinius/node-github-graphql-api/branch/master/graph/badge.svg)](https://codecov.io/gh/tamino-martinius/node-github-graphql-api)

A client for the GitHub GraphQL API with **zero runtime dependencies**, written in TypeScript.

Built on the standard `fetch` API, so it runs anywhere `fetch` is available — Node 18+, Bun, Deno, browsers and edge runtimes. Ships both CommonJS and ES module builds with type declarations.

## Table of contents


## Simple Queries

With this package you can more or less just copy and paste the query and the variables from the [GitHub GraphQL Explorer](https://developer.github.com/v4/explorer/) for immediate results.

```js
import { GitHub } from 'github-graphql-api';
const github = new GitHub({ token: 'xxx' })
github.query(`
  query {
    rateLimit {
      remaining
    }
  }
`).then(console.log);
```

## Passing variables

With this package you can more or less just copy and paste the query and the variables from the [GitHub GraphQL Explorer](https://developer.github.com/v4/explorer/) for immediate results.

```js
import { GitHub } from 'github-graphql-api';
const github = new GitHub({ token: 'xxx' })

const getUserBio = async (username) => {
  return await github.query(`
    query (
      $username: String!
    ) {
      user(login: $username) {
        bio
      }
    }
  `, {
    username,
  });
}
```

## Constructor options

```js
new GitHub({
  token: 'xxx',                  // required
  apiUrl: 'https://example.com', // default: https://api.github.com/graphql
})
```

The GitHub API Token can be created on your [Developer Settings page](https://github.com/settings/tokens). You are able to define the Permissions of the Access Token.

The Api URL can be changed for GitHub Enterprise Users which run them on their own domain.

## Require / Import

```js
// ES modules / TypeScript
import { GitHub } from 'github-graphql-api';
import GitHub from 'github-graphql-api'; // default export is the same class

// CommonJS
const { GitHub } = require('github-graphql-api');
const GitHub = require('github-graphql-api').default;
```

## Changelog

See [history](HISTORY.md) for more details.

* `1.0.0` **2018-07-01** Initial release
