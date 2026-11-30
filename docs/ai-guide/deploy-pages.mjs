// Deploy the exact artifact returned by the upload step. Avoid rediscovering
// it by name through a separate artifact service that may not see it yet.
// Runs only in GitHub Actions; tokens stay in environment/memory, never logs.
import { appendFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';

const required = name => {
  const value = process.env[name];
  if (!value) throw new Error(`Missing ${name}`);
  return value;
};

async function deploy() {
  const repository = required('GITHUB_REPOSITORY');
  const commit = required('GITHUB_SHA');
  const artifact = required('PAGES_ARTIFACT_ID');
  if (!/^[\w.-]+\/[\w.-]+$/.test(repository) || !/^[a-f0-9]{40}$/.test(commit) || !/^\d+$/.test(artifact)) {
    throw new Error('Invalid repository, commit or artifact ID');
  }
  const token = required('GH_TOKEN');
  const apiBase = required('GITHUB_API_URL');
  const outputFile = required('GITHUB_OUTPUT');
  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
    'X-GitHub-Api-Version': '2022-11-28'
  };
  const request = async (path, options = {}) => {
    const response = await fetch(`${apiBase}${path}`, { ...options, headers, signal: AbortSignal.timeout(30000) });
    if (!response.ok) throw new Error(`Pages API HTTP ${response.status}`);
    return response.json();
  };
  const identityResponse = await fetch(required('ACTIONS_ID_TOKEN_REQUEST_URL'), {
    headers: { Authorization: `Bearer ${required('ACTIONS_ID_TOKEN_REQUEST_TOKEN')}` },
    signal: AbortSignal.timeout(30000)
  });
  if (!identityResponse.ok) throw new Error(`OIDC request HTTP ${identityResponse.status}`);
  const identity = await identityResponse.json();
  if (!identity.value) throw new Error('OIDC response did not contain a token');

  const path = `/repos/${repository}/pages/deployments`;
  const deployment = await request(path, {
    method: 'POST',
    body: JSON.stringify({ artifact_id: Number(artifact), pages_build_version: commit, oidc_token: identity.value })
  });
  const id = String(deployment.id || commit);
  if (!/^[\w.-]+$/.test(id)) throw new Error('Invalid deployment ID');
  console.log(`Deploying artifact ${artifact} for ${commit.slice(0, 7)}`);
  const terminalFailures = new Set(['deployment_failed', 'build_failed', 'errored', 'failed', 'cancelled', 'canceled']);
  const deadline = Date.now() + 5 * 60 * 1000;
  while (Date.now() < deadline) {
    const status = await request(`${path}/${id}`);
    console.log(`Pages status: ${status.status}`);
    if (status.status === 'succeed') {
      const pageUrl = deployment.page_url || status.page_url;
      if (!pageUrl || !/^https:\/\/[\w.-]+\.github\.io\/[^\s\r\n]*$/.test(pageUrl)) throw new Error('Missing or invalid public Pages URL');
      appendFileSync(outputFile, `page_url=${pageUrl}\n`);
      console.log(`Published ${pageUrl}`);
      return;
    }
    if (terminalFailures.has(status.status)) throw new Error(`Pages deployment ended: ${status.status}`);
    await delay(5000);
  }
  await request(`${path}/${id}/cancel`, { method: 'POST' });
  throw new Error('Pages deployment timed out after five minutes');
}

deploy().catch(error => {
  // Print a bounded diagnostic; never dump request/response objects with tokens.
  console.error(error.message);
  process.exitCode = 1;
});
