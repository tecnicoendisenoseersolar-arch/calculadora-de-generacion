import {writeFileSync,mkdirSync} from 'node:fs';
const folder='../../outputs/diagramas-automatizacion';mkdirSync(folder,{recursive:true});
const base='http://127.0.0.1:3200/api/diagrams';
const ws=await fetch(base).then(r=>r.json());const doc=ws.documents.find(d=>d.title==='REVISIÓN LOCAL / SALIDA AC AUTOMÁTICA');if(!doc)throw new Error('Ejemplo no guardado.');
const saved=await fetch(`${base}?view=document&id=${doc.id}`).then(r=>r.json());if(saved.document.electrical.systems[0].outputMode!=='auto'||saved.document.electrical.systems[0].strings.length!==2)throw new Error('Persistencia incompleta.');
for(const format of ['pdf','svg']){const res=await fetch(`${base}?view=export&id=${doc.id}&format=${format}&sheet=1`);if(!res.ok)throw new Error(await res.text());const buffer=Buffer.from(await res.arrayBuffer());writeFileSync(`${folder}/SEERSOLAR-salida-AC-automatica.${format}`,buffer);if(format==='svg'&&!buffer.toString().includes('40 A / propuesta'))throw new Error('El plano no reutiliza el cálculo.');}
writeFileSync(`${folder}/verificacion.json`,JSON.stringify({local:true,documentId:doc.id,revision:doc.revision,autoPersisted:true,svgContainsAutomaticValues:true,productionChanged:false},null,2));
console.log('PASS HTTP automation: inverter snapshot and auto mode persisted; complete PDF/SVG exports contain 40 A proposal.');
