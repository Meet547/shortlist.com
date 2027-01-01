const rounded=value=>Math.round(value*10)/10;
const label=skill=>skill.CanonicalName;
const byId=skills=>new Map(skills.map(skill=>[skill.TaxonomyID,skill]));
const ZONE_LABELS={ExecutiveSummary_Headline:'Summary or headline',Education:'Education',WorkExperience_Internships:'Experience',EngineeringProjects_Competitions:'Projects',TechnicalSkills:'Technical skills',Certifications_Publications:'Certifications or awards'};
function changedLines(before,after){
  const lines=text=>text.split(/\r?\n/).map(line=>line.trim()).filter(Boolean);
  const old=lines(before),next=lines(after);
  const remaining=new Map();
  old.forEach(line=>remaining.set(line,(remaining.get(line)??0)+1));
  const added=next.filter(line=>{const count=remaining.get(line)??0;if(count){remaining.set(line,count-1);return false;}return true;});
  const nextCounts=new Map();
  next.forEach(line=>nextCounts.set(line,(nextCounts.get(line)??0)+1));
  const removed=old.filter(line=>{const count=nextCounts.get(line)??0;if(count){nextCounts.set(line,count-1);return false;}return true;});
  return {added,removed};
}

function remainingDetail(name,result,fallback){
  if(!result.gate?.passed&&result.gate?.fails?.length&&['Notepad & layout audit','Contextual skill anchoring','Target headline & top tokens','Portfolio & follow-up readiness'].includes(name)){
    return `Application answers block these points: ${result.gate.fails.map(fail=>`${fail.field} (${fail.reason})`).join(' ')}`;
  }
  if(name==='Contact & link parseability'){
    const fields=[['Email','email'],['Phone','phone'],['Location','city and state'],['LinkedIn','LinkedIn link'],['Portfolio','portfolio link']];
    const missing=fields.filter(([field])=>!result.contact?.[field]).map(([,label])=>label);
    return missing.length?`Still missing a readable ${missing.join(', ')}.`:fallback;
  }
  if(name==='Date & duration parseability'){
    const undated=(result.blocks??[]).filter(block=>!block.DateValid).slice(0,3).map(block=>block.Header);
    return undated.length?`These blocks still need a supported date: ${undated.join('; ')}.`:fallback;
  }
  if(name==='Anchored vs. orphan skill ratio'){
    const orphan=(result.matched??[]).filter(skill=>skill.IsOrphanSkill).slice(0,5).map(skill=>skill.CanonicalName);
    return orphan.length?`Show where you used ${orphan.join(', ')} in a dated project or role, if true.`:fallback;
  }
  if(name==='Measured project impact'||name==='Quantified engineering impact')return `${(result.bullets??[]).filter(bullet=>bullet.complete).length} of ${result.bullets?.length??0} bullets state an action, relevant skill, deliverable, and measured result. Add only real results.`;
  if(name==='Headline & domain mirroring'||name==='Target headline & top tokens')return `Target title ${result.titleMatch?'found':'missing'} near the top; ${Math.round((result.headlineCoverage??0)*100)}% of the top job skills appear there.`;
  if(name==='Portfolio & follow-up readiness')return 'Place a readable portfolio link near your contact details.';
  return fallback;
}

export function revisionReport(original,revised){
  const previous=byId(original.skills),current=byId(revised.skills);
  const addedSkills=[...current].filter(([id])=>!previous.has(id)).map(([,skill])=>label(skill));
  const removedSkills=[...previous].filter(([id])=>!current.has(id)).map(([,skill])=>label(skill));
  const newlyDated=[...current].filter(([id,skill])=>!skill.IsOrphanSkill&&previous.get(id)?.IsOrphanSkill).map(([,skill])=>label(skill));
  const lostDated=[...previous].filter(([id,skill])=>!skill.IsOrphanSkill&&current.get(id)?.IsOrphanSkill).map(([,skill])=>label(skill));
  const beforeZones=new Set(original.document.lines.filter(line=>line.isHeading).map(line=>line.section));
  const afterZones=new Set(revised.document.lines.filter(line=>line.isHeading).map(line=>line.section));
  const headingsAdded=[...afterZones].filter(zone=>!beforeZones.has(zone)&&ZONE_LABELS[zone]).map(zone=>ZONE_LABELS[zone]);
  const headingsRemoved=[...beforeZones].filter(zone=>!afterZones.has(zone)&&ZONE_LABELS[zone]).map(zone=>ZONE_LABELS[zone]);
  const scoreChanges=revised.pillars.flatMap((pillar,index)=>pillar.items.map((item,itemIndex)=>{
    const before=original.pillars[index]?.items[itemIndex]?.earned??0;
    return {pillar:pillar.short,name:item.name,before,after:item.earned,delta:rounded(item.earned-before),explanation:item.explanation};
  })).filter(item=>item.delta!==0).sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta));
  const issueChecks=original.pillars.flatMap((pillar,index)=>pillar.items.flatMap((item,itemIndex)=>{
    if(item.earned>=item.max)return [];
    const after=revised.pillars[index]?.items[itemIndex];
    if(!after)return [];
    const gained=rounded(after.earned-item.earned);
    return [{pillar:pillar.short,name:item.name,before:item.earned,after:after.earned,max:item.max,gained,
      status:after.earned>=after.max?'fixed':gained>0?'improved':gained<0?'worse':'unresolved',explanation:after.explanation,
      detail:remainingDetail(item.name,revised,after.explanation)}];
  }));
  const complete=analysis=>analysis.bullets.filter(bullet=>bullet.complete).length;
  const lines=changedLines(original.scoringText??'',revised.scoringText??'');
  return {addedSkills,removedSkills,newlyDated,lostDated,headingsAdded,headingsRemoved,scoreChanges,issueChecks,
    changedLines:lines,
    bulletEvidence:{before:complete(original),after:complete(revised),beforeTotal:original.bullets.length,afterTotal:revised.bullets.length},
    originalScore:original.total,revisedScore:revised.total};
}
