import {SKILLS} from './data.js';
import {omitDiagnosticContacts} from './resume-revision.js';

export function skillEvidence(result){
  if(result.mode==='general')return {anchored:result.sharedTerms,unanchored:[],missing:result.jdOnlyTerms};
  const present=new Set(result.skills.map(skill=>skill.TaxonomyID));
  return {
    anchored:result.anchoredMatched.map(skill=>skill.CanonicalName),
    unanchored:result.matched.filter(skill=>skill.IsOrphanSkill).map(skill=>skill.CanonicalName),
    missing:SKILLS.filter(skill=>result.jdInfo.required.includes(skill.id)&&!present.has(skill.id)).map(skill=>skill.name)
  };
}

export function improvementGroups(result){
  if(result.mode==='general'){
    const document=result.issues.map(issue=>({title:issue.message}));
    if(!result.headings.length)document.push({title:'Standard section headings are missing',detail:'Use headings such as Experience, Projects or Education where they fit.'});
    if(!result.bulletCount)document.push({title:'No experience bullets were found',detail:'Use bullets to describe work already present in your resume.'});
    if(result.security.counts.high)document.push({title:'Flagged document content',detail:'Review hidden text and evaluator instructions in Document checks.'});
    return document.length?[{title:'Document and structure',items:document}]:[];
  }

  return result.pillars.map(pillar=>{
    const items=pillar.items.filter(item=>item.earned<item.max).map(item=>({
      title:item.name,detail:item.explanation,points:Math.round((item.max-item.earned)*10)/10
    }));
    return {title:pillar.short,points:Math.round((pillar.max-pillar.earned)*10)/10,items};
  }).filter(group=>group.items.length).sort((a,b)=>b.points-a.points);
}

export function rewriteBrief(result,jobDescription=''){
  const {anchored,unanchored,missing}=skillEvidence(result);
  return {
    target:omitDiagnosticContacts(result.jdInfo?.title?.slice(0,160)||result.customDomain||''),
    jobDescription:omitDiagnosticContacts(jobDescription.slice(0,10000)),
    supportedSkills:result.mode==='general'?[]:anchored.slice(0,30),
    datedExperience:result.mode==='general'?[]:result.blocks.filter(block=>block.DateValid).slice(0,12).map(block=>({
      header:omitDiagnosticContacts(block.Header.slice(0,220)),
      bullets:block.BulletPoints.slice(0,5).map(line=>omitDiagnosticContacts(line.slice(0,260)))
    })),
    roleCriteria:result.mode==='general'?[]:result.criteria.map(criterion=>({criterion:omitDiagnosticContacts(criterion.criterion),status:criterion.status})),
    headlineSkills:result.mode==='general'?[]:result.topTokens.filter(skill=>result.skills.some(item=>item.TaxonomyID===skill.id)).map(skill=>skill.name),
    skillsWithoutDatedEvidence:unanchored.slice(0,30),
    missingRoleTerms:missing.slice(0,30).map(omitDiagnosticContacts),
    confirmedAliases:(result.dualAudit??[]).filter(term=>term.hasAcronym!==term.hasFull).map(term=>`${term.full} (${term.acronym})`).slice(0,20),
    findings:improvementGroups(result).flatMap(group=>group.items.map(item=>omitDiagnosticContacts(`${item.title} — ${item.detail??''}`.slice(0,220)))).slice(0,24)
  };
}
