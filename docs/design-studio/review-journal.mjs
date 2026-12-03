import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const suite = new URL('../../tests/ui/ui.test.mjs', import.meta.url);
const temporary = fileURLToPath(new URL('./.journal-design-' + randomUUID() + '.mjs', suite));
const source = readFileSync(suite, 'utf8');
const checkpoint = '    // النافذة: قيد موزّع ببيان وتنبيه إخفاء';
if (source.split(checkpoint).length !== 2) throw Error('Journal screenshot checkpoint changed');
const styled = source.replace(checkpoint, checkpoint +
  "\n    await p.addStyleTag({ path: path.join(root, 'docs/design-studio/journal.css') });" +
  "\n    await p.addStyleTag({ content: fs.readFileSync(path.join(root, 'brand/enterprise-workspace.css'), 'utf8').replace(/^@import.*$/gm, '') });" +
  "");
const executable = process.env.CHROMIUM_EXECUTABLE;
const review = executable ? styled.replace('browser = await chromium.launch();',
  'browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE });') : styled;

writeFileSync(temporary, review, { flag: 'wx' });
try {
  const result = spawnSync(process.execPath, ['--test',
    '--test-name-pattern=النافذة واليومية وتقرير المراكز', temporary], { stdio: 'inherit' });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
} finally {
  unlinkSync(temporary);
}
