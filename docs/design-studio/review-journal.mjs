import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const suite = new URL('../../tests/ui/ui.test.mjs', import.meta.url);
const temporary = fileURLToPath(new URL('./.journal-design-' + randomUUID() + '.mjs', suite));
const source = readFileSync(suite, 'utf8');
const executable = process.env.CHROMIUM_EXECUTABLE;
const review = executable ? source.replace('browser = await chromium.launch();',
  'browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE });') : source;

writeFileSync(temporary, review, { flag: 'wx' });
try {
  const result = spawnSync(process.execPath, ['--test',
    '--test-name-pattern=النافذة واليومية وتقرير المراكز|مراجعة التصميم: أطراف القيد', temporary], { stdio: 'inherit' });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
} finally {
  unlinkSync(temporary);
}
