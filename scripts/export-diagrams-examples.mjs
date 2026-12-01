import {registerHooks} from 'node:module';import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';import path from 'node:path';
registerHooks({resolve(spec,ctx,next){if(ctx.parentURL?.includes('/lib/diagrams/')&&spec.startsWith('.')&&!/\.[a-z]+$/.test(spec))return next(spec+'.ts',ctx);return next(spec,ctx);}});
process.env.DIAGRAMS_LOCAL_ONLY='1';process.env.NEXT_PUBLIC_LOCAL_WORKSPACE='1';if(process.env.VERCEL)throw new Error('Solo local.');
const store=await import('../lib/diagrams/local-store.ts'),{buildTemplate}=await import('../lib/diagrams/scene.ts'),{sceneToSvg}=await import('../lib/diagrams/svg.ts'),{scenesToPdf}=await import('../lib/diagrams/pdf.ts');
const folder=path.resolve('../../outputs/diagramas-fase1');mkdirSync(folder,{recursive:true});
const credentials=JSON.parse(readFileSync('work/diagrams-local/review-credentials.json','utf8')),token=store.login(credentials.email,credentials.password),member=store.memberFor(token),workspace=store.workspace(member),scenes=[];
const names={red:'SEERSOLAR-plantilla-red',zero:'SEERSOLAR-plantilla-cero-existente',location:'SEERSOLAR-plantilla-ubicacion'};
for(const kind of ['red','zero','location']){const doc=workspace.documents.find(d=>d.kind===kind&&d.title==='EJEMPLO LOCAL SEERSOLAR');if(!doc)throw new Error('Falta el ejemplo '+kind);const scene=store.documentScene(doc.id,member);const number=scenes.length+1;scenes.push({...scene,sheet:number,total:3,elements:scene.elements.map(e=>e.type==="text"&&e.text.startsWith("HOJA ")?{...e,text:"HOJA "+number+"/3"}:e)});writeFileSync(path.join(folder,names[kind]+'.svg'),sceneToSvg(scene));writeFileSync(path.join(folder,names[kind]+'.pdf'),Buffer.from(scenesToPdf([scene]).output('arraybuffer')));}
// The combined file is a collection of template examples, not an issued technical dossier.
writeFileSync(path.join(folder,'SEERSOLAR-ejemplos-plantillas.pdf'),Buffer.from(scenesToPdf(scenes).output('arraybuffer')));
const ref=workspace.documents.find(d=>d.kind==='zero'&&d.title==='EJEMPLO LOCAL SEERSOLAR'),signature=workspace.signatures.find(s=>s.professionalId===ref.professionalId);if(signature){const snap=store.saveSnapshot(ref.id,ref.revision,signature.id,true,member);writeFileSync(path.join(folder,'SEERSOLAR-muestra-firma-de-prueba.pdf'),Buffer.from(scenesToPdf([store.snapshotScene(snap.id,member)]).output('arraybuffer')));}
store.logout(token);console.log('PDF y SVG de revisión generados en outputs/diagramas-fase1. Datos ficticios; sin emisión.');

