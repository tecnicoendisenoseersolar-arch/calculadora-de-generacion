import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
registerHooks({resolve(spec,context,next){if(context.parentURL?.includes('/lib/')&&spec.startsWith('.')&&!/\.[a-z]+$/.test(spec))return next(spec+'.ts',context);return next(spec,context);}});
const {defaultStorageForm}=await import('../lib/storage/types.ts');
const {parseStorageForm,validateStorageDraft}=await import('../lib/storage/validation.ts');
const {calculateStorage}=await import('../lib/storage/engine.ts');
const base=parseStorageForm(defaultStorageForm),calc=(patch={})=>calculateStorage({...base,...patch});
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-8*Math.max(1,Math.abs(expected)),`${actual} != ${expected}`);
const baseline=calc();near(baseline.autonomyHours,9.216);near(baseline.availableACKWh,7.3728);near(baseline.loadDeliverableKWh,7.3728);assert.equal(baseline.minimumUnitsByEnergy,2);assert.equal(baseline.compatibility,'not_verified');
near(calc({maxDod:.9,reserveSoc:.2}).autonomyHours,9.216);near(calc({maxDod:.7,reserveSoc:.1}).autonomyHours,8.064);
near(calc({initialSoc:.7,reserveSoc:.2}).autonomyHours,5.76);
near(calc({auxiliaryDCWatts:40}).autonomyHours,10.24*.8/((.8/.9375+.04)/.96));
for(const initialSoc of [0,.1,.2,.7,1])for(const reserveSoc of [0,.2,.6,1])for(const maxDod of [0,.5,.8,1])for(const capacityFactor of [0,.6,1])for(const auxiliaryDCWatts of [0,50]){
 const input={initialSoc,reserveSoc,maxDod,capacityFactor,auxiliaryDCWatts},r=calc(input);
 near(r.balanceResidualKWh,0);assert.ok(r.energyCoverage>=0&&r.energyCoverage<=1);assert.ok(r.autonomyHours>=0);
 for(const p of r.curve){assert.ok(p.soc>=0&&p.soc<=1);assert.ok(p.soc<=initialSoc+1e-12);assert.ok(p.deliveredLoadKWh<=r.loadDeliverableKWh+1e-10);}
 assert.ok(r.curve.every((p,i,a)=>i===0||p.soc<=a[i-1].soc+1e-12));
}
for(const patch of [{initialSoc:.2},{initialSoc:0},{reserveSoc:1},{capacityFactor:0},{maxDod:0}]){assert.equal(calc(patch).autonomyHours,0);assert.equal(calc(patch).minimumUnitsByEnergy,null);assert.throws(()=>calc({...patch,mode:'automatic'}));}
assert.equal(calc({mode:'automatic',targetHours:12}).quantity,3);assert.equal(calc({mode:'automatic',targetHours:9.216}).quantity,2);assert.equal(calc({mode:'automatic',targetHours:9.216001}).quantity,3);
assert.equal(calc({inverterContinuousKW:.5}).knownPowerBlocked,true);assert.equal(calc({bankDischargeKW:.8}).knownPowerBlocked,true);assert.equal(calc({backupConfirmed:'no'}).knownPowerBlocked,true);
assert.equal(calc({inverterContinuousKW:1,inverterPeakKW:2,startupKW:3}).knownPowerBlocked,true);
assert.equal(calc({inverterContinuousKW:1,inverterPeakKW:3,inverterPeakSeconds:2,startupKW:2,startupSeconds:3}).knownPowerBlocked,true);
assert.equal(calc({inverterContinuousKW:2,bankDischargeKW:3,inverterPeakKW:4,inverterPeakSeconds:5,startupKW:3,startupSeconds:2,backupConfirmed:'yes'}).knownPowerBlocked,false);
for(const patch of [{loadKW:0},{loadKW:-1},{loadKW:undefined},{loadKW:NaN},{reserveSoc:1.1},{dischargeEfficiency:0},{quantity:1.5},{inverterContinuousKW:undefined},{backupConfirmed:'invalid'},{simultaneousKW:.1}])assert.throws(()=>calc(patch));
near(parseStorageForm({...defaultStorageForm,loadValue:'0,8',loadUnit:'kW'}).loadKW,.8);
for(const patch of [{loadValue:''},{loadValue:'-1'},{quantity:'2.5'},{initialSoc:'101'},{inverterEfficiency:'0'},{startupKW:'.1'}])assert.throws(()=>parseStorageForm({...defaultStorageForm,...patch}));
const draft={schemaVersion:1,form:{...defaultStorageForm,loadValue:''},step:1,projectId:null,projectName:null};assert.equal(validateStorageDraft(draft).form.loadValue,'');assert.throws(()=>validateStorageDraft({...draft,form:{...draft.form,mode:'invalid'}}));
console.log('PASS: storage baseline 9.216 h / 7.3728 kWh, 480 energy/SOC combinations, sizing boundaries, power constraints, auxiliary balance, units and invalid inputs.');
