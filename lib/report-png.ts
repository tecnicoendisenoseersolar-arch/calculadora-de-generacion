import type {jsPDF} from "jspdf";

/** Rasterize the same report used by the PDF download, at A4 landscape / 300 dpi. */
export async function createReportPng(report:jsPDF,pageNumber=1):Promise<Blob>{
 const pdfjs=await import("pdfjs-dist/legacy/build/pdf.mjs");
 pdfjs.GlobalWorkerOptions.workerSrc="/pdf.worker.min.mjs";
 const task=pdfjs.getDocument({data:new Uint8Array(report.output("arraybuffer"))});
 const canvas=document.createElement("canvas");
 try{
  const document=await task.promise;
  if(!Number.isInteger(pageNumber)||pageNumber<1||pageNumber>document.numPages)throw new Error("Selecciona una página válida para la imagen PNG.");
  const page=await document.getPage(pageNumber),base=page.getViewport({scale:1});
  const viewport=page.getViewport({scale:3508/base.width});
  canvas.width=Math.round(viewport.width);canvas.height=Math.round(viewport.height);
  const context=canvas.getContext("2d");
  if(!context)throw new Error("No se pudo preparar la imagen del informe.");
  await page.render({canvas,canvasContext:context,viewport,background:"rgb(255,255,255)"}).promise;
  return await new Promise<Blob>((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error("No se pudo generar el PNG. Vuelve a intentarlo.")),"image/png"));
 }finally{await task.destroy();canvas.width=1;canvas.height=1;}
}

export function downloadReportPng(blob:Blob,filename:string){
 const url=URL.createObjectURL(blob),link=document.createElement("a");
 link.href=url;link.download=filename+".png";link.click();
 setTimeout(()=>URL.revokeObjectURL(url),10000);
}
