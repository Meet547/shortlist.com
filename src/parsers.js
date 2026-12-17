import {textExtraction} from './resume-input.js';
const MAX_BYTES=15*1024*1024;
export async function parseLocalFile(file,Parser,workerDocument){
  if(file.size>MAX_BYTES)throw new Error('This file exceeds the 15 MB limit. Export a smaller text-based resume.');
  const ext=file.name.split('.').at(-1).toLowerCase(),bytes=new Uint8Array(await file.arrayBuffer());
  if(ext==='pdf'){
    const {parsePDF}=await import('./parse-pdf.js');
    return parsePDF(bytes,file.name,workerDocument);
  }
  if(ext==='docx'){
    const {extractDOCX}=await import('./docx-core.js');
    return extractDOCX(bytes,file.name,Parser);
  }
  if(ext==='txt'){
    const text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);if(text.includes('\0'))throw new Error('This file does not appear to be plain UTF-8 text.');
    if(text.length>250000)throw new Error('Resume text is too long (250,000 characters maximum).');return {text,extraction:textExtraction(file.name)};
  }
  throw new Error('Choose a .pdf, .docx or UTF-8 .txt file.');
}
