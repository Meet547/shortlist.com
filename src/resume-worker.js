import {DOMParser,onErrorStopParsing} from '@xmldom/xmldom';
import {analyzeResume} from './analyze-resume.js';
import {parseLocalFile} from './parsers.js';

class WordParser extends DOMParser {
  constructor(){super({onError:onErrorStopParsing});}
}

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
    const result=type==='parse'?await parseLocalFile(value,WordParser,workerDocument):analyzeResume(value);
    self.postMessage({id,result});
  }catch(error){self.postMessage({id,error:error.message});}
};
