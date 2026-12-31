#!/usr/bin/env node
/**
 * Downloads the latest Platform4x raw markdown docs from the deployed site
 * into docs/platform/ so they render locally inside this Docusaurus app.
 *
 * Usage:
 *   npm run sync:docs
 *
 * Optional env var:
 *   PLATFORM4X_DOCS_URL=https://platform4x-documents.pages.dev
 */
import fs from 'node:fs';
import path from 'node:path';

const baseUrl = (
  process.env.PLATFORM4X_DOCS_URL || 'https://platform4x-documents.pages.dev'
).replace(/\/$/, '');

const targetRoot = path.resolve(process.cwd(), '.agent', 'skills', 'platform4x', 'references');
const manifestUrl = `${baseUrl}/raw-docs/manifest.json`;

async function main() {
  console.log(`Fetching docs manifest from ${manifestUrl}...`);
  const res = await fetch(manifestUrl);
  if (!res.ok) {
    throw new Error(
      `Failed to fetch ${manifestUrl} (HTTP ${res.status}). Make sure apps/documents has been deployed with export:raw-docs.`
    );
  }

  const manifest = await res.json();
  const files = Array.isArray(manifest?.files) ? manifest.files : [];
  if (files.length === 0) {
    throw new Error('Manifest returned no files.');
  }

  let downloaded = 0;
  for (const rel of files) {
    const fileUrl = `${baseUrl}/raw-docs/${rel}`;
    const fileRes = await fetch(fileUrl);
    if (!fileRes.ok) {
      throw new Error(`Failed to fetch ${fileUrl} (HTTP ${fileRes.status})`);
    }
    const content = await fileRes.text();
    const localRel = rel.replace(/^platform\//, '');
    const outPath = path.join(targetRoot, localRel);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, content, 'utf8');
    downloaded++;
  }

  console.log(`Synced ${downloaded} Platform4x reference files into .agent/skills/platform4x/references/.`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
