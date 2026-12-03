import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const checker = fileURLToPath(new URL('./check-links.mjs', import.meta.url));

test('checks HTML attributes while allowing escaped markup in code examples', async (t) => {
  const directory = await mkdtemp(path.join(tmpdir(), 'mr-blog-links-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  await mkdir(path.join(directory, 'dist'));
  const page = path.join(directory, 'dist', 'index.html');
  const check = () => spawnSync(process.execPath, [checker], {
    cwd: directory,
    env: { ...process.env, SITE_BASE: '/' },
    encoding: 'utf8',
  });

  const example = '<code>&lt;script src="/main.ts"&gt;&lt;/script&gt;</code>';
  await writeFile(page, example);
  const valid = check();
  assert.equal(valid.status, 0, valid.stderr);

  await writeFile(page, example + '<code><a href="/missing">Link</a></code><img src="/missing.webp">');
  const broken = check();
  assert.equal(broken.status, 1);
  assert.match(broken.stderr, /\/missing \(missing file\)/u);
  assert.match(broken.stderr, /\/missing\.webp \(missing file\)/u);
  assert.doesNotMatch(broken.stderr, /main\.ts/u);
});
