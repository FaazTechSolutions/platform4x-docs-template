import React, { useState } from 'react';
import Layout from '@theme/Layout';

export default function PublishPage() {
  const [manifestText, setManifestText] = useState('');
  const [fileName, setFileName] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setResult(null);
    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      setManifestText(String(reader.result || ''));
    };
    reader.readAsText(file);
  };

  const handlePublish = async () => {
    setResult(null);
    setError(null);

    if (!manifestText.trim()) {
      setError('Upload a manifest.json file or paste its JSON content first.');
      return;
    }

    let parsed;
    try {
      parsed = JSON.parse(manifestText);
    } catch {
      setError('Invalid JSON. Please check your manifest.json syntax.');
      return;
    }

    const payload =
      parsed && typeof parsed === 'object' && 'manifest' in parsed
        ? parsed
        : { manifest: parsed };

    setLoading(true);
    try {
      const res = await fetch('/api/marketplace/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const text = await res.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch {
        data = { raw: text };
      }

      if (!res.ok) {
        setError(
          data?.message || data?.error || `Publish failed with HTTP ${res.status}.`
        );
        setResult(data);
      } else {
        setResult(data);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? `Request failed: ${err.message}`
          : 'Failed to call /api/marketplace/publish.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <Layout
      title="Publish to Marketplace"
      description="Publish a Platform4x Marketplace Package manifest directly from the docs portal."
    >
      <main className="container margin-vert--lg" style={{ maxWidth: '880px' }}>
        <h1>Publish Package to Marketplace</h1>
        <p style={{ color: 'var(--ifm-color-emphasis-700)' }}>
          Upload or paste your validated <code>manifest.json</code> to publish it
          via the configured <code>POST /packages/marketplace/publish</code> proxy.
          Run <code>npm run validate:package -- &lt;path-to-manifest.json&gt;</code> first
          to catch schema issues locally.
        </p>

        <div style={{ marginBottom: '1rem' }}>
          <label
            htmlFor="manifest-file"
            className="button button--secondary"
            style={{ cursor: 'pointer' }}
          >
            {fileName ? `Loaded: ${fileName}` : 'Upload manifest.json'}
          </label>
          <input
            id="manifest-file"
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
            style={{ display: 'none' }}
          />
        </div>

        <textarea
          value={manifestText}
          onChange={(e) => setManifestText(e.target.value)}
          placeholder='{\n  "formatVersion": "1.0",\n  "name": "my-app",\n  "version": "1.0.0",\n  "components": []\n}'
          rows={16}
          style={{
            width: '100%',
            fontFamily: 'var(--ifm-font-family-monospace)',
            fontSize: '0.875rem',
            padding: '0.85rem',
            borderRadius: '8px',
            border: '1px solid var(--ifm-color-emphasis-300)',
            background: 'var(--ifm-background-surface-color)',
            color: 'var(--ifm-font-color-base)',
            marginBottom: '1rem',
          }}
        />

        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          <button
            type="button"
            className="button button--primary"
            onClick={handlePublish}
            disabled={loading}
          >
            {loading ? 'Publishing…' : 'Publish to Marketplace'}
          </button>
          {manifestText && (
            <button
              type="button"
              className="button button--secondary"
              onClick={() => {
                setManifestText('');
                setFileName('');
                setResult(null);
                setError(null);
              }}
              disabled={loading}
            >
              Clear
            </button>
          )}
        </div>

        {error && (
          <div
            className="alert alert--danger margin-top--md"
            role="alert"
            style={{ whiteSpace: 'pre-wrap' }}
          >
            <strong>Error:</strong> {error}
          </div>
        )}

        {result && !error && (
          <div className="alert alert--success margin-top--md" role="status">
            <strong>Published successfully!</strong>
          </div>
        )}

        {result && (
          <pre
            className="margin-top--sm"
            style={{
              maxHeight: '360px',
              overflow: 'auto',
              borderRadius: '8px',
              padding: '0.85rem',
            }}
          >
            {JSON.stringify(result, null, 2)}
          </pre>
        )}
      </main>
    </Layout>
  );
}
