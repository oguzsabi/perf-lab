import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

test('the certificate is made inside the project, also when its path has a space', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'perf lab '));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'lib'));
  const copy = join(root, 'lib', 'cert.mjs');
  cpSync(fileURLToPath(new URL('../lib/cert.mjs', import.meta.url)), copy);
  const { certificate } = await import(pathToFileURL(copy));
  assert.ok(certificate()?.cert.includes('BEGIN CERTIFICATE'));
  assert.ok(existsSync(join(root, '.cert', 'key.pem')));
});
