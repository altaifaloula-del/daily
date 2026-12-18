// No credentials, network calls or write-back to financial data.
import { readFile } from 'node:fs/promises';
import { buildEngine } from '../tests/build-engine.mjs';
import { reconcile } from '../audit-reconciliation.js';
import { riyadhDay } from '../operations-review.js';

const [file,reference,day]=process.argv.slice(2);
if (!file) throw Error('Usage: node scripts/reconcile-snapshot.mjs snapshot.json [controls.json|-] [YYYY-MM-DD]');
const read=async path=>JSON.parse(await readFile(path,'utf8'));
const controls=reference && reference!=='-' ? await read(reference) : {};
const report=reconcile(await buildEngine(),await read(file),controls,day||riyadhDay());
console.log(JSON.stringify(report,null,2));
