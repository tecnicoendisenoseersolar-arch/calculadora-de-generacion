import { registerHooks } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync, readdirSync, unlinkSync } from 'node:fs';
import path from 'node:path';
registerHooks({resolve(spec,ctx,next){if(ctx.parentURL?.includes('/lib/diagrams/')&&spec.startsWith('.')&&!/\.[a-z]+$/.test(spec))return next(spec+'.ts',ctx);return next(spec,ctx);}});
process.env.DIAGRAMS_LOCAL_ONLY='1';process.env.NEXT_PUBLIC_LOCAL_WORKSPACE='1';
if(process.env.VERCEL)throw new Error('Solo revisión local.');
const e=await import('../lib/diagrams/electrical.ts'),t=await import('../lib/diagrams/types.ts'),store=await import('../lib/diagrams/local-store.ts'),{scenesToPdf}=await import('../lib/diagrams/pdf.ts'),{sceneToSvg}=await import('../lib/diagrams/svg.ts');
const profile=store.profiles().find(p=>p.paper==='letter'&&p.orientation==='landscape')??store.profiles()[0];
const system=(n,mode)=>({...e.newSystem(n,mode),name:n===1?'Campo FV nuevo':'Campo FV existente',panelModel:'LUXEN LNDT-625ND',panelWatts:625,panelSource:'Ficha técnica aportada',inverterModel:'Inversor de ejemplo',inverterKW:10,voltage:'240 V',phases:'Monofásico',acBreaker:'2P / dato manual',acConductor:'Calibre pendiente',strings:[{...e.newString(1),modules:10,mppt:'1',connected:true,isolator:'DC / dato manual'},{...e.newString(2),modules:7,mppt:'2',connected:true},{...e.newString(3),modules:7,mppt:'3',connected:true}]});
const red=system(1,'red'),zero={...system(2,'zero'),existingEdenorte:true,strings:[{...e.newString(1),modules:8,mppt:'1',connected:true}]};
const device=(kind,label,mode,specification='')=>({id:crypto.randomUUID(),kind,label,mode,specification});
const board=device('panel','Tablero general','red','240 V / datos manuales'),zeroBoard=device('panel','Tablero inyección cero','zero','240 V / datos manuales'),meter=device('meter','Medidor compartido','red','Ubicación confirmada por usuario'),grid=device('grid','Red EDENORTE','red'),ct=device('ct','CT de medición','zero','Sensor de ejemplo'),controller=device('controller','Control de exportación','zero','Controlador de ejemplo');
ct.measurementPointId=board.id;
const edge=(from,to,kind='power',label='')=>({id:crypto.randomUUID(),from:from.id,to:to.id,kind,label});
const mixed=e.validateElectrical({version:2,systems:[red,zero],devices:[board,meter,grid,ct,controller],connections:[edge(red,board),edge(zero,board),edge(board,meter),edge(meter,grid),edge(ct,controller,'control','Medición definida'),edge(controller,zero,'control','Orden de exportación')]});
const standalone=e.validateElectrical({version:2,systems:[red],devices:[],connections:[]});
const long=e.validateElectrical({version:2,systems:[{...red,name:'Sistema con 7 strings',strings:Array.from({length:7},(_,i)=>({...e.newString(i+1),modules:8,mppt:String(i+1),connected:true}))}],devices:[],connections:[]});
const folder=path.resolve('../../outputs/diagramas-fase2');mkdirSync(folder,{recursive:true});
for(const file of readdirSync(folder)){if(/^SEERSOLAR-unifilar-(red|mixto|paginacion)-hoja-\d+\.svg$/.test(file))unlinkSync(path.join(folder,file));}
const saved=[];
for(const [name,title,electrical] of [['red','EJEMPLO FASE 2 / INYECCIÓN A RED',standalone],['mixto','EJEMPLO FASE 2 / RED Y CERO',mixed],['paginacion','EJEMPLO FASE 2 / 7 STRINGS',long]]){
 const old=store.workspace(null).documents.find(d=>d.title===title);
 const doc=store.saveDocument({...t.newDocument(profile),...(old?{id:old.id,revision:old.revision}:{}),title,description:'SIMULACIÓN LOCAL / NO ES UN DISEÑO APROBADO',electrical},undefined,null);
 const scenes=store.documentScenes(doc.id,null);
 writeFileSync(path.join(folder,`SEERSOLAR-unifilar-${name}.pdf`),Buffer.from(scenesToPdf(scenes).output('arraybuffer')));
 for(const scene of scenes)writeFileSync(path.join(folder,`SEERSOLAR-unifilar-${name}-hoja-${scene.sheet}.svg`),sceneToSvg(scene));
 saved.push({name,id:doc.id,revision:doc.revision,sheets:scenes.length});
}
writeFileSync(path.join(folder,'ejemplos.json'),JSON.stringify({local:true,fictitious:true,examples:saved},null,2));
console.log('Ejemplos locales ficticios exportados:',saved.map(s=>`${s.name}: ${s.sheets} hojas`).join('; '));
