import assert from 'node:assert/strict';
import {initialPanels,validatePanel} from '../lib/panels.ts';
import {tilePosition,coordinateAtPixel} from '../lib/location.ts';
assert.equal(initialPanels.length,18);assert.equal(new Set(initialPanels.map(p=>p.id)).size,18);
for(const p of initialPanels){assert.equal(validatePanel(p).watts,p.watts);assert.ok(Math.abs(p.vmp*p.imp-p.watts)<4);assert.ok(p.voc>p.vmp);assert.ok(p.isc>p.imp);}
assert.equal(initialPanels.find(p=>p.id==='tw-580').panelType,'mono');
assert.equal(initialPanels.find(p=>p.id==='luxen-625').bifaciality,null);
for(const lat of [17.8,19.45210021,20])for(const lon of [-71.9,-70.70837231,-68.1]){const world=tilePosition(lat,lon,17),roundtrip=coordinateAtPixel(world.x,world.y,17);assert.ok(Math.abs(roundtrip.lat-lat)<1e-8);assert.ok(Math.abs(roundtrip.lon-lon)<1e-8);}
const panel=initialPanels[0];for(const change of [{watts:-1},{efficiency:102},{brand:''},{panelType:'fake'},{gamma:3},{fileId:'../../other'}])assert.throws(()=>validatePanel({...panel,...change}));
console.log('PASS: 18 variantes, datos STC coherentes, valores ausentes explícitos, validación y selección geográfica.');
