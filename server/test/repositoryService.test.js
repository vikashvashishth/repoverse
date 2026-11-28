const test = require('node:test');
const assert = require('node:assert/strict');
const axios = require('axios');
const { getGithubRepository } = require('../src/services/repositoryService');

test('uses the optional server GitHub token for API requests', async () => {
  const originalGet = axios.get;
  const originalToken = process.env.GITHUB_TOKEN;
  process.env.GITHUB_TOKEN = 'test-token';
  let authorization;
  axios.get = async (_url, config) => {
    authorization = config.headers.Authorization;
    return { data: { full_name: 'acme/widget' } };
  };

  try {
    await getGithubRepository('https://github.com/acme/widget');
    assert.equal(authorization, 'Bearer test-token');
  } finally {
    axios.get = originalGet;
    if (originalToken === undefined) delete process.env.GITHUB_TOKEN;
    else process.env.GITHUB_TOKEN = originalToken;
  }
});

test('reports GitHub API rate limits instead of a connection failure', async () => {
  const originalGet = axios.get;
  axios.get = async () => {
    const error = new Error('Forbidden');
    error.response = {
      status: 403,
      headers: { 'x-ratelimit-remaining': '0' },
      data: { message: 'API rate limit exceeded' }
    };
    throw error;
  };

  try {
    await assert.rejects(
      getGithubRepository('https://github.com/acme/widget'),
      /GitHub API rate limit reached/
    );
  } finally {
    axios.get = originalGet;
  }
});
