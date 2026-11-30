"use client";
import {compareProjects} from "./project-insights";
import type {Project} from "./project-storage";
const fmt=(n:number,d=0)=>new Intl.NumberFormat("es-DO",{maximumFractionDigits:d}).format(n);
export async function comparisonImage(projects:Project[]):Promise<Blob>{
 if(projects.length<1||projects.length>3)throw new Error("Elige entre uno y tres proyectos.");
 await document.fonts.ready;
 const canvas=document.createElement("canvas");canvas.width=1800;canvas.height=1080;
 const ctx=canvas.getContext("2d");if(!ctx)throw new Error("No se pudo crear la imagen.");
 const text=(value:string,x:number,y:number,size=24,color="#202B44",bold=false)=>{ctx.fillStyle=color;ctx.font=`${bold?700:400} ${size}px Inter,Arial,sans-serif`;ctx.fillText(value,x,y);};
 const fit=(value:string,width:number,size:number)=>{ctx.font=`700 ${size}px Inter,Arial,sans-serif`;let s=value;while(ctx.measureText(s).width>width&&s.length)s=s.slice(0,-1);return s===value?s:s.trim()+"…";};
 ctx.fillStyle="#fff";ctx.fillRect(0,0,1800,1080);ctx.fillStyle="#051D97";ctx.fillRect(0,0,1800,12);
 text("Generación Seersolar",70,90,32,"#051D97",true);text(projects.length===1?"Resumen de generación":"Comparación de propuestas",70,159,43,"#202B44",true);
 text(projects.length===1?"Producción estimada con datos solares históricos.":"Generación total y rendimiento por potencia instalada.",70,205,25,"#596271");
 const rows=compareProjects(projects),width=1660/projects.length,max=Math.max(...projects.map(p=>p.result.annual));
 rows.forEach((row,i)=>{const x=70+i*width,inside=width-50,p=row.project;
  if(i){ctx.strokeStyle="#DFE3EE";ctx.beginPath();ctx.moveTo(x-24,255);ctx.lineTo(x-24,910);ctx.stroke();}
  text(fit(p.inputs.name,inside-25,30),x,300,30,"#051D97",true);
  text("Generación anual",x,369,22,"#596271");text(fmt(p.result.annual),x,441,58,"#051D97",true);text("kWh / año",x,480,23,"#596271");
  ctx.fillStyle="#ECF0F7";ctx.fillRect(x,514,inside-25,15);ctx.fillStyle=row.mostEnergy?"#051D97":"#4688BF";ctx.fillRect(x,514,(inside-25)*p.result.annual/max,15);
  text("Potencia instalada",x,590,22,"#596271");text(fmt(row.power,2)+" kWp",x,631,31,"#202B44",true);
  text("Rendimiento por kWp",x,692,22,"#596271");text(fmt(row.yield)+" kWh/kWp/año",x,733,27,"#202B44",true);
  if(projects.length>1){text(i===0?"Referencia":(row.difference>=0?"+":"")+fmt(row.difference,1)+" % frente a la referencia",x,790,21,"#596271");let y=842;if(row.mostEnergy){text("Mayor generación",x,y,23,"#051D97",true);y+=39;}if(row.bestYield)text("Mejor rendimiento por kWp",x,y,21,"#051D97",true);}
 });
 ctx.strokeStyle="#DFE3EE";ctx.beginPath();ctx.moveTo(70,955);ctx.lineTo(1730,955);ctx.stroke();
 text("Estimación de producción solar. No representa ahorro económico ni energía utilizable de baterías.",70,998,23,"#596271");
 text("Fuente: PVGIS · Los resultados dependen de la ubicación y la configuración de cada propuesta.",70,1038,21,"#596271");
 return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error("No se pudo exportar la imagen.")),"image/png"));
}
export function downloadImage(blob:Blob,filename="seersolar-comparacion.png"){const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
