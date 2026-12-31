export async function onRequestPost(context) {
  const { request, env } = context;

  const apiUrl = (env.PLATFORM4X_API_URL || '').replace(/\/$/, '');
  const publishToken = env.PLATFORM4X_MARKETPLACE_PUBLISH_TOKEN || '';

  if (!apiUrl || !publishToken) {
    return new Response(
      JSON.stringify({
        error: 'configuration_error',
        message: 'PLATFORM4X_API_URL and PLATFORM4X_MARKETPLACE_PUBLISH_TOKEN must be configured.',
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return new Response(
      JSON.stringify({ error: 'invalid_json', message: 'Request body must be valid JSON.' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } }
    );
  }

  try {
    const upstream = await fetch(`${apiUrl}/packages/marketplace/publish`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-publish-token': publishToken,
      },
      body: JSON.stringify(body),
    });

    const text = await upstream.text();
    return new Response(text, {
      status: upstream.status,
      headers: { 'Content-Type': upstream.headers.get('content-type') || 'application/json' },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({
        error: 'upstream_error',
        message: err instanceof Error ? err.message : 'Failed to reach Platform4x API.',
      }),
      { status: 502, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
