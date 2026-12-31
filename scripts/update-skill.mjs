#!/usr/bin/env node
/**
 * Updates .agent/skills/platform4x/ from the template GitHub repository.
 *
 * Usage:
 *   GITHUB_TEMPLATE_OWNER=<owner> GITHUB_TEMPLATE_REPO=<repo> npm run update:skill
 *
 * Optional env vars:
 *   GITHUB_TEMPLATE_BRANCH=main
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const owner = process.env.GITHUB_TEMPLATE_OWNER || process.env.GITHUB_OWNER;
const repo = process.env.GITHUB_TEMPLATE_REPO || process.env.GITHUB_REPO;
const branch = process.env.GITHUB_TEMPLATE_BRANCH || 'main';

if (!owner || !repo) {
  console.error(
    'Please set GITHUB_TEMPLATE_OWNER and GITHUB_TEMPLATE_REPO (or GITHUB_OWNER and GITHUB_REPO).'
  );
  process.exit(1);
}

const repoUrl = `https://github.com/${owner}/${repo}.git`;
const targetDir = path.resolve(process.cwd(), '.agent', 'skills', 'platform4x');
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'p4x-skill-'));

try {
  console.log(`Fetching .agent/skills/platform4x from ${repoUrl} (${branch})...`);
  execSync(`git clone --depth 1 --branch ${branch} "${repoUrl}" "${tmpDir}"`, {
    stdio: 'inherit',
  });

  const srcDir = path.join(tmpDir, '.agent', 'skills', 'platform4x');
  if (!fs.existsSync(srcDir)) {
    throw new Error(`Skill directory not found at .agent/skills/platform4x in ${repoUrl}`);
  }

  fs.mkdirSync(path.dirname(targetDir), { recursive: true });
  fs.rmSync(targetDir, { recursive: true, force: true });
  fs.cpSync(srcDir, targetDir, { recursive: true });

  console.log(`Updated ${targetDir} successfully.`);
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
