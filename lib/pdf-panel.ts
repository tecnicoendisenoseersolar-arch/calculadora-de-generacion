export async function readPanelPdf(file:File){
 if(file.size>10*1024*1024)throw new Error("La ficha debe pesar menos de 10 MB.");
 const pdf=await import("pdfjs-dist/legacy/build/pdf.mjs");pdf.GlobalWorkerOptions.workerSrc="/pdf.worker.min.mjs";
 const task=pdf.getDocument({data:new Uint8Array(await file.arrayBuffer())});
 let timer:ReturnType<typeof setTimeout>|undefined;
 try{return await Promise.race([(async()=>{const doc=await task.promise;let text="";for(let i=1;i<=Math.min(doc.numPages,5);i++){const page=await doc.getPage(i),content=await page.getTextContent();text+=content.items.map(item=>"str" in item?item.str:"").join(" ")+"\n";}return text.replaceAll("\0","").slice(0,80000);})(),new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(new Error("No se pudo completar la lectura. Puedes introducir los datos manualmente.")),15000);})]);}finally{clearTimeout(timer);await task.destroy();}
}
export function suggestPanel(text:string){
 // Suggestions are deliberately limited. Scanned PDFs and hidden text layers must be reviewed against the original.
 const brand=/\bLUXEN\b/i.test(text)?"LUXEN":/\bLESSO\b/i.test(text)?"LESSO":/\bTW\s*SOLAR\b|Tongwei/i.test(text)?"TW Solar":"";
 const bifacial=/bifacial/i.test(text)&&!/monofacial/i.test(text);
 const model=text.match(/\b(?:LNDT-\d{3}ND|TWMND-72HS\d{3})\b/i)?.[0]||"";
 return {brand,model,panelType:bifacial?"bifacial":"mono"};
}
