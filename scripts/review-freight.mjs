// Read-only offline audit. Input: a trusted local snapshot { org, ops }.
// Amounts are in minor units. Never send the snapshot to a remote service.
import { readFile } from 'node:fs/promises';
import { buildEngine } from '../tests/build-engine.mjs';
import { freightReview } from '../operations-review.js';

const {org, ops} = JSON.parse(await readFile(process.argv[2], 'utf8'));
if (!org || !Array.isArray(ops?.invoices)) throw Error('Expected {org, ops: {invoices: [...]}}');
const engine = await buildEngine();
const live = new Set(engine.landedLive(org,ops).map(i=>i.id));
const rows = freightReview(ops.invoices,engine.buildAccounting(org,ops).entries);
console.log(JSON.stringify({
  unit:'minor', invoices:ops.invoices.length, freight:rows.length,
  exceptions:rows.filter(r=>r.review).map(r=>({...r,active:live.has(r.id)}))
},null,2));
