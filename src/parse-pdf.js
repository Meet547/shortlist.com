import {extractPDFDocument} from './pdf-core.js';
import workerURL from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

export async function parsePDF(bytes,name,workerDocument){
  if(!new TextDecoder().decode(bytes.slice(0,1024)).includes('%PDF-'))throw new Error('The file signature is not PDF. Renaming a file does not convert it.');
  const pdfjs=await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc=workerURL;
  const loadingTask=pdfjs.getDocument({data:bytes,isEvalSupported:false,useSystemFonts:true,ownerDocument:workerDocument});
  try{
    let pdf;
    try{pdf=await loadingTask.promise;}
    catch(error){throw new Error(error.name==='PasswordException'?'This PDF is password-protected. Upload an unlocked copy.':'The PDF could not be read. It may be damaged or unsupported.');}
    return await extractPDFDocument(pdf,pdfjs,{name,renderPage:async(page,viewport)=>{
    const scale=Math.min(1.25,900/viewport.width),renderViewport=page.getViewport({scale});
    const canvas=(workerDocument??document).createElement('canvas');
    canvas.width=Math.ceil(renderViewport.width);canvas.height=Math.ceil(renderViewport.height);
    const context=canvas.getContext('2d',{willReadFrequently:true});
    await page.render({canvasContext:context,viewport:renderViewport,background:'#ffffff'}).promise;
    const imageData=context.getImageData(0,0,canvas.width,canvas.height);
    const preview=workerDocument
      ?new FileReaderSync().readAsDataURL(await canvas.convertToBlob({type:'image/webp',quality:.85}))
      :canvas.toDataURL('image/webp',.85);
    return {imageData,preview,scale};
  }});}finally{await loadingTask.destroy();}
}
