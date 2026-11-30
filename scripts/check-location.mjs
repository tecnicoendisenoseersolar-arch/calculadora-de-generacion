import assert from 'node:assert/strict';
import {parseCoordinates,bearingFromPoint,directionName,tilePosition} from '../lib/location.ts';
// Node's TS runner requires an explicit extension; the app bundler resolves the report import.
const pair='19.45210021016045, -70.70837231934772';
assert.deepEqual(parseCoordinates(pair),{lat:'19.45210021016045',lon:'-70.70837231934772'});
assert.deepEqual(parseCoordinates('('+pair+')'),parseCoordinates(pair));
for(const bad of ['19,4521, -70,7083','-70.7083,19.4521','foo','','19.4,','91,181','18.4,0'])assert.equal(parseCoordinates(bad),null);
for(const [x,y,angle] of [[0,-1,0],[1,0,90],[0,1,180],[-1,0,270],[1,-1,45]])assert.equal(bearingFromPoint(x,y),angle);
assert.equal(directionName(359.9),'N');assert.equal(directionName(225),'SO');assert.equal(directionName(270),'O');
const p=tilePosition(0,0,1);assert.equal(p.x,256);assert.equal(p.y,256);
console.log('PASS: coordenadas copiadas, orden latitud/longitud, rumbos y proyección del mapa.');
