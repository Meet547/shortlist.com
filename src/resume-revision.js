export const MAX_RESUME_LENGTH=18000;
export const MAX_DETAILS_LENGTH=1200;
const CONTACT=/[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.[\p{L}]{2,}|(?:https?:\/\/|www\.)[^\s<>|]+|(?<![\w\d])(?:\+\d{1,3}[ .-]?)?(?:\(\d{2,4}\)[ .-]?|\d{3,5}[ .-]?)\d{3,5}[ .-]?\d{3,5}(?![\w\d])/giu;
const MASK=/\bSHORTLISTCONTACT\d+END\b/g;

export function omitDiagnosticContacts(value){
  return value.replace(CONTACT,'[contact details]');
}

export function maskRevisionContacts(resume,details){
  const contacts=new Map();
  function mask(value){
    return value.replace(CONTACT,match=>{
      const token=`SHORTLISTCONTACT${contacts.size+1}END`;
      contacts.set(token,match);
      return token;
    });
  }
  return {resume:mask(resume),details:mask(details),contacts};
}

export function restoreRevisionContacts(resume,contacts){
  return resume.replace(MASK,token=>contacts.get(token)??token);
}

export function validRevision(original,details,revision,aliases=[]){
  if(typeof revision!=='string'||!revision.trim()||revision.length>MAX_RESUME_LENGTH)return false;
  const markers=value=>value.match(MASK)??[];
  const sourceMarkers=markers(original);
  const allowedMarkers=new Set([...sourceMarkers,...markers(details)]);
  const proposed=markers(revision);
  if(!sourceMarkers.every(token=>proposed.includes(token))||!proposed.every(token=>allowedMarkers.has(token)))return false;

  const numbers=value=>value.replace(MASK,'').replace(/^\s*\d+[.)]\s+/gm,'').match(/[+-]?\d+(?:[.,]\d+)*%?/g)??[];
  const withoutRatings=original.replace(/\b(?:SOLIDWORKS|CATIA|ANSYS|MATLAB|Python|skills?)\s*[:|]?\s+\d{1,3}\s*%/gi,'');
  const required=numbers(withoutRatings);
  const allowed=new Set([...numbers(original),...numbers(details),...numbers(aliases.join(' '))]);
  const revisedNumbers=numbers(revision);
  return required.every(number=>revisedNumbers.includes(number))&&revisedNumbers.every(number=>allowed.has(number));
}
