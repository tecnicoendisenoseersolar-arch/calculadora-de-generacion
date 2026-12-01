import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const base='http://127.0.0.1:3200/api/diagrams',credentials=JSON.parse(readFileSync('work/diagrams-local/review-credentials.json','utf8'));
async function post(body,cookie='',origin='http://127.0.0.1:3200'){return fetch(base,{method:'POST',headers:{'Content-Type':'application/json',Origin:origin,...(cookie?{Cookie:cookie}:{})},body:JSON.stringify(body)});}
const guest=await fetch(base).then(r=>r.json());assert.equal(guest.member,null);assert.deepEqual(guest.signatures,[]);
assert.equal((await post({action:'profile',profile:guest.profile,expectedVersion:guest.profile.version,member:{role:'admin'}})).status,403);
assert.equal((await post({action:'document',document:guest.documents[0]},'','https://untrusted.example')).status,403);
const response=await post({action:'login',...credentials});assert.equal(response.status,200);const header=response.headers.get('Set-Cookie');assert.ok(header.includes('HttpOnly'));assert.ok(header.includes('SameSite=Strict'));const cookie=header.split(';')[0];
const admin=await fetch(base,{headers:{Cookie:cookie}}).then(r=>r.json());assert.equal(admin.member.role,'admin');assert.ok(admin.signatures.length>0);
const signature=admin.signatures[0],doc=admin.documents.find(d=>d.professionalId===signature.professionalId);assert.ok(doc);
assert.equal((await fetch(`${base}?view=asset&id=${signature.id}`)).status,403);
assert.equal((await post({action:'document',document:doc,details:{owner:'forged'}})).status,403);
assert.equal((await post({action:'snapshot',id:doc.id,revision:doc.revision,signatureId:signature.id,consent:false},cookie)).status,403);
const signed=await post({action:'snapshot',id:doc.id,revision:doc.revision,signatureId:signature.id,consent:true},cookie);assert.equal(signed.status,200);const snapshot=await signed.json();assert.equal((await fetch(`${base}?view=snapshot&id=${snapshot.id}&format=pdf`)).status,403);
const privatePdf=await fetch(`${base}?view=snapshot&id=${snapshot.id}&format=pdf`,{headers:{Cookie:cookie}});assert.equal(privatePdf.status,200);assert.equal(privatePdf.headers.get('Cache-Control'),'no-store');assert.ok((await privatePdf.text()).startsWith('%PDF-'));
const exported=await fetch(`${base}?view=export&id=${doc.id}&format=svg`);assert.equal(exported.status,200);const svg=await exported.text();assert.ok(svg.startsWith('<svg'));assert.ok(!svg.includes('CLIENTE DE EJEMPLO'));assert.ok(!svg.includes('FIRMA DE PRUEBA'));
assert.equal((await post({action:'issue',id:doc.id},cookie)).status,409);
assert.equal((await post({action:'document',document:{...doc,revision:Math.max(0,doc.revision-1)}},cookie)).status,409);
assert.equal((await post({action:'logout'},cookie)).status,200);assert.equal((await fetch(base,{headers:{Cookie:cookie}}).then(r=>r.json())).member,null);
console.log('PASS HTTP: guest/admin authorization, server-only membership, private asset denial, CSRF origin, explicit signature consent, protected snapshot/PDF, redacted SVG, stale revision, HttpOnly session, logout and no emission in phase 1.');
