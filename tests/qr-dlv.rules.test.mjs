/**
 * v56.376 — قرار المجلس 10: قواعد «تقييم ما بعد التسليم» على محاكي Firestore.
 * فرع mode 'dlv' بنوده items؛ التقييم بخانات r1..rN ونسخة البنود labels = بنود الفرع؛ وشكل المطعم يبقى كما كان لفروع المطعم فقط.
 */
import { test, before, after } from 'node:test';
import fs from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, setDoc, addDoc, collection, serverTimestamp } from 'firebase/firestore';

let env;
const OWNER = 'owner@test.com', CENTRAL = 'central@test.com', CASH = 'cash@test.com';
const as = (e) => env.authenticatedContext('u-' + e, { email: e }).firestore();
const visitor = () => env.unauthenticatedContext().firestore();
const ITEMS = ['الالتزام بموعد التسليم', 'حالة المنتج عند الوصول', 'فريق التوصيل والتركيب'];
const dlv = (x = {}) => ({ branchId: 'b-DLV', kind: 'dlv', labels: [...ITEMS], ratings: { r1: 5, r2: 4, r3: 2 }, comment: 'وصل في الموعد', orderNo: 'SO-77', source: 'qr', createdAt: serverTimestamp(), ...x });
const RATINGS = { quality: 5, taste: 4, temp: 4, size: 5, staff: 3, speed: 2, pro: 4, clean: 5, vibe: 4, comfort: 4 };
const food = (x = {}) => ({ branchId: 'b-FOOD', ratings: { ...RATINGS }, comment: 'x', tableNo: null, invoiceNo: null, source: 'qr', createdAt: serverTimestamp(), ...x });

before(async () => {
  env = await initializeTestEnvironment({ projectId: process.env.RULES_FILE ? 'qrd-tenant-test' : 'qrd-test', firestore: { rules: fs.readFileSync(process.env.RULES_FILE || 'firestore.rules', 'utf8') } });
  await env.withSecurityRulesDisabled(async (ctx) => {
    const d = ctx.firestore();
    await setDoc(doc(d, 'platform', 'admins'), { emails: [OWNER] });
    await setDoc(doc(d, 'members', OWNER), { email: OWNER, active: true });
    await setDoc(doc(d, 'members', CENTRAL), { email: CENTRAL, active: true, scope: 'all', role: 'head_office' });
    await setDoc(doc(d, 'members', CASH), { email: CASH, active: true, scope: 'branch', branchId: 'b-DLV', branchIds: [], role: 'cashier' });
    await setDoc(doc(d, 'qr_branches', 'b-DLV'), { name: 'معرض', company: 'تجربة', active: true, mode: 'dlv', items: ITEMS });
    await setDoc(doc(d, 'qr_branches', 'b-FOOD'), { name: 'مطعم', company: 'تجربة', active: true });
    await setDoc(doc(d, 'qr_branches', 'b-DOFF'), { name: 'معرض موقوف', company: 'تجربة', active: false, mode: 'dlv', items: ITEMS });
  });
});
after(async () => { if (env) await env.cleanup(); });

test('QRD-1 الزائر يرسل تقييم ما بعد التسليم بالشكل الصحيح', async () => {
  await assertSucceeds(addDoc(collection(visitor(), 'qr_feedback'), dlv()));
  await assertSucceeds(addDoc(collection(visitor(), 'qr_feedback'), dlv({ orderNo: null, comment: '' })));
});

test('QRD-2 يُرفض: بنود لا تطابق بنود الفرع، خانة ناقصة أو زائدة، قيمة خارج 1–5، فرع موقوف، شكل المطعم على فرع التسليم', async () => {
  const v = visitor(), add = (x) => addDoc(collection(v, 'qr_feedback'), x);
  await assertFails(add(dlv({ labels: ['بند آخر', ITEMS[1], ITEMS[2]] })));
  await assertFails(add(dlv({ labels: ITEMS.slice(0, 2), ratings: { r1: 5, r2: 4 } })));
  await assertFails(add(dlv({ ratings: { r1: 5, r2: 4 } })));
  await assertFails(add(dlv({ ratings: { r1: 5, r2: 4, r3: 2, r4: 3 } })));
  await assertFails(add(dlv({ ratings: { r1: 5, r2: 4, r4: 2 } })));
  await assertFails(add(dlv({ ratings: { r1: 6, r2: 4, r3: 2 } })));
  await assertFails(add(dlv({ ratings: { r1: 4.5, r2: 4, r3: 2 } })));
  await assertFails(add(dlv({ orderNo: '1'.repeat(21) })));
  await assertFails(add(dlv({ status: 'resolved' })));
  await assertFails(add(dlv({ createdAt: new Date() })));
  await assertFails(add(dlv({ branchId: 'b-DOFF' })));
  await assertFails(add(dlv({ branchId: 'b-FOOD' })), 'فرع المطعم لا يقبل شكل التسليم');
  await assertFails(add(food({ branchId: 'b-DLV' })), 'فرع التسليم لا يقبل شكل المطعم');
});

test('QRD-3 فرع المطعم يقبل شكله القديم كما كان', async () => {
  await assertSucceeds(addDoc(collection(visitor(), 'qr_feedback'), food()));
});

test('QRD-4 مستند الفرع: المركز يكتب النوع والبنود (1–8، كل بند 2–40)، والكاشير والزائر لا', async () => {
  const ok = { name: 'معرض', company: 'تجربة', active: true, mode: 'dlv', items: ITEMS, updatedAt: serverTimestamp() };
  await assertSucceeds(setDoc(doc(as(CENTRAL), 'qr_branches', 'b-NEW'), ok));
  await assertSucceeds(setDoc(doc(as(CENTRAL), 'qr_branches', 'b-NEW2'), { name: 'مطعم', company: 'تجربة', active: true }));
  await assertFails(setDoc(doc(as(CASH), 'qr_branches', 'b-NEW3'), ok));
  await assertFails(setDoc(doc(visitor(), 'qr_branches', 'b-NEW3'), ok));
  await assertFails(setDoc(doc(as(CENTRAL), 'qr_branches', 'b-X1'), { ...ok, items: [] }));
  await assertFails(setDoc(doc(as(CENTRAL), 'qr_branches', 'b-X2'), { ...ok, items: Array.from({ length: 9 }, (_, i) => 'بند ' + i) }));
  await assertFails(setDoc(doc(as(CENTRAL), 'qr_branches', 'b-X3'), { ...ok, items: ['ب'] }));
  await assertFails(setDoc(doc(as(CENTRAL), 'qr_branches', 'b-X4'), { ...ok, items: ['x'.repeat(41)] }));
  await assertFails(setDoc(doc(as(CENTRAL), 'qr_branches', 'b-X5'), { ...ok, mode: 'other' }));
  await assertFails(setDoc(doc(as(CENTRAL), 'qr_branches', 'b-X6'), { name: 'م', company: 'ت', active: true, items: ITEMS }), 'بنود بلا نوع');
  await assertFails(setDoc(doc(as(CENTRAL), 'qr_branches', 'b-X7'), { ...ok, items: [1, 2] }));
});

test('QRD-5 بنود مكررة في مستند الفرع تُرفض (التقييم يُطابق البند بالاسم)', async () => {
  await assertFails(setDoc(doc(as(CENTRAL), 'qr_branches', 'b-X8'), { name: 'معرض', company: 'ت', active: true, mode: 'dlv', items: ['بند أ', 'بند أ'] }));
});
