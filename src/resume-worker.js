import {analyzeResume} from './analyze-resume.js';

const workerDocument={
  fonts:self.fonts,
  createElement(tag){
    if(tag==='canvas')return new OffscreenCanvas(1,1);
    throw new Error('This PDF feature requires the browser document.');
  }
};

self.onmessage=async ({data:{id,type,value}})=>{
  try{
    if(type==='parse'&&/\.pdf$/i.test(value.name)){
      // Run PDF.js's document processing on this worker's own thread.
      self.pdfjsWorker??=await import('pdfjs-dist/build/pdf.worker.min.mjs');
    }
    let result;
    if(type==='parse'){
      const {parseLocalFile}=await import('./parsers.js');
      let WordParser;
      if(/\.docx$/i.test(value.name)){
        const {DOMParser,onErrorStopParsing}=await import('@xmldom/xmldom');
        WordParser=class extends DOMParser {
          constructor(){super({onError:onErrorStopParsing});}
        };
      }
      result=await parseLocalFile(value,WordParser,workerDocument);
    }else result=analyzeResume(value);
    self.postMessage({id,result});
  }catch(error){self.postMessage({id,error:error.message});}
};
