// Cloudflare Pages Function: /api/health
export async function onRequestGet(context) {
  const { env } = context;
  const owner = env?.GITHUB_OWNER || 'FaazTechSolutions';
  const repo = env?.GITHUB_REPO || 'Platform4x';
  const clientId = env?.GITHUB_CLIENT_ID || 'Iv23liDGTX0tmeZDLMt6';

  return new Response(JSON.stringify({
    status: 'ok',
    environment: 'Cloudflare Pages Functions',
    repository: `${owner}/${repo}`,
    clientId,
    timestamp: new Date().toISOString()
  }), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*'
    }
  });
}
