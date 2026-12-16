import {scanSecurity} from './security.js';

const SECTION_HEADINGS=/^(summary|profile|objective|education|experience|work experience|professional experience|projects|skills|technical skills|certifications|awards|volunteer experience|publications)\s*:?[\s]*$/i;
const COMMON_WORDS=new Set(['about','after','also','and','are','based','candidate','company','experience','from','have','including','into','must','other','role','skills','strong','that','their','them','these','this','through','using','with','work','years','your']);
const words=value=>new Set((value.toLowerCase().match(/[\p{L}][\p{L}\p{N}+#.-]{3,}/gu)||[]).filter(word=>!COMMON_WORDS.has(word)));

export function analyzeGeneral({text,jd='',domain='aero',customDomain='',extraction={}}){
  const security=scanSecurity(text,extraction);
  const lines=text.split(/\r?\n/);
  const headings=lines.map(line=>line.trim()).filter(line=>SECTION_HEADINGS.test(line));
  const bullets=lines.filter(line=>/^\s*[-•▪●*‣]\s+\S/.test(line));
  const issues=(extraction.issues||[]).filter(issue=>issue.severity!=='info');
  const resumeTerms=words(security.scoreText),jobTerms=[...words(jd)];
  const sharedTerms=jobTerms.filter(term=>resumeTerms.has(term)).slice(0,12);
  const jdOnlyTerms=jobTerms.filter(term=>!resumeTerms.has(term)).slice(0,12);
  return {mode:'general',text,jd,domain,customDomain:customDomain.trim(),extraction,security,headings:[...new Set(headings)],bulletCount:bullets.length,issues,sharedTerms,jdOnlyTerms};
}
