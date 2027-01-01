import {evaluateQuery} from './boolean.js';
import {SKILLS} from './data.js';

export const PLATFORM_GUIDES=[
  {id:'general',name:'I’m not sure / general review',index:-1,checks:'Application eligibility, skill evidence and recruiter search',description:'Use this if the job portal does not name its ATS. You can review your resume without choosing a vendor.',next:'Start with the resume findings. Use a specific platform only when the application portal identifies it.'},
  {id:'workday',name:'Workday + HiredScore',index:0,checks:'Basic qualifications, preferred qualifications and application answers',description:'This model checks whether your dated experience supports the role’s basic requirements, then shows an A–D grade. Some graduate requisitions are not graded.',next:'Inspect the missing basic qualifications. A high grade cannot override an ineligible application answer.'},
  {id:'greenhouse',name:'Greenhouse',index:1,checks:'Form rules, a matching tier and the human resume scan',description:'This model separates application-form eligibility from resume review. A configured rejection can happen immediately even when its email is delayed.',next:'Check the form answers first, then review how clearly your headline, portfolio and first project read.'},
  {id:'lever',name:'Lever',index:2,checks:'Archive / fast-forward rules and searchable resume text',description:'This model routes qualifying applications to a review queue or a simulated fast-forward stage. Disqualifying answers route them to the archive.',next:'Check the route explanation. Use the recruiter search tool in ATS comparison to test Boolean queries.'},
  {id:'ashby',name:'Ashby',index:3,checks:'Recruiter-defined criteria with quoted resume evidence',description:'This model checks 3–5 criteria and shows the resume lines used for each conclusion. A tool listed without dated context may lack usable evidence.',next:'Read the quoted evidence. Edit the criteria only if you know the role’s actual requirements.'},
  {id:'zoho',name:'Zoho Recruit',index:4,checks:'A weighted matching model and a pre-screen assessment',description:'This model keeps resume alignment separate from application eligibility and the assessment threshold. Its 45/25/20/10 weights are app-defined.',next:'Check which gate is failing. Better resume keywords cannot fix an assessment result or an ineligible form answer.'},
  {id:'workable',name:'Workable',index:5,checks:'Designated No-answer disqualifiers and field search',description:'This model treats a No answer to a designated eligibility question as a disqualifier. It also demonstrates searches within extracted skills, titles and education.',next:'Read each eligibility question carefully. Give accurate answers and verify the employer’s actual requirements.'},
  {id:'darwinbox',name:'Darwinbox / Keka',index:6,checks:'Dated skill evidence, notice period, degree and compensation fields',description:'This model combines contextual resume evidence with common application filters. Notice limits and salary bands are editable examples.',next:'Compare your true availability and compensation with the role. Add dated skill evidence where it is supported by your experience.'},
  {id:'freshteam',name:'Freshteam / Kula',index:7,checks:'Combined eligibility rules and a resume evidence rubric',description:'This model evaluates combined application conditions before presenting its evidence-based alignment rubric.',next:'Review the configured conditions, then address the missing resume evidence. Employer configurations can differ.'}
];
export function platformGuide(id){return PLATFORM_GUIDES.find(p=>p.id===id)||PLATFORM_GUIDES[0];}

const roundPercent=value=>Math.round(value*10)/10;
const percent=(count,total)=>total?roundPercent(100*count/total):null;

export function resumeMetrics(result){
  const {required,all}=result.jdInfo;
  const dated=result.anchoredMatched;
  const datedRequired=dated.filter(skill=>skill.Required);
  const criteriaMet=result.criteria.filter(criterion=>criterion.status==='Met').length;
  const criteriaCoverage=result.criteria.reduce((total,criterion)=>total+criterion.coverage,0);
  const weighted=result.alignmentFactors.map(factor=>({
    label:factor.label,value:roundPercent(factor.weight*factor.coverage),max:factor.weight
  }));
  const matchedSkills=dated.map(skill=>skill.CanonicalName);
  const skillLabel=id=>SKILLS.find(skill=>skill.id===id)?.name??id;
  const datedFactors=ids=>ids.map(id=>({label:skillLabel(id),value:Number(dated.some(skill=>skill.TaxonomyID===id)),max:1}));
  const skillGroup=(id,scope='',stemAware=false)=>{
    const skill=SKILLS.find(item=>item.id===id);
    const terms=skill.aliases.map(term=>stemAware&&/^[a-z]{5,}$/i.test(term)?term:`"${term}"`);
    return `${scope}(${terms.join(' OR ')})`;
  };
  const leverQuery=required.map(id=>skillGroup(id,'',true)).join(' AND ');
  const workableQuery=required.map(id=>skillGroup(id,'skills:')).join(' AND ');
  const stemSearch=evaluateQuery(leverQuery,result.fields,{stemAware:true});
  const fieldSearch=evaluateQuery(workableQuery,result.fields);
  const contextualCoverage=ids=>ids.length?result.matched.filter(skill=>ids.includes(skill.TaxonomyID)).reduce((sum,skill)=>sum+skill.ContextualWeight,0)/ids.length:null;
  const lexicalCoverage=ids=>ids.length?result.matched.filter(skill=>ids.includes(skill.TaxonomyID)).length/ids.length:null;
  const scoreFactors=definitions=>{
    const available=definitions.filter(([,coverage])=>coverage!==null);
    const totalWeight=available.reduce((sum,[,,weight])=>sum+weight,0);
    const factors=available.map(([label,coverage,weight])=>({label,value:roundPercent(100*weight*coverage/totalWeight),max:roundPercent(100*weight/totalWeight)}));
    return {score:totalWeight?roundPercent(100*available.reduce((sum,[,coverage,weight])=>sum+coverage*weight,0)/totalWeight):null,factors};
  };
  const calibrated=scoreFactors([
    ['Required skills',lexicalCoverage(required),40],
    ['Preferred skills',lexicalCoverage(result.jdInfo.preferred),15],
    ['Relevant dated experience',contextualCoverage(all),30],
    ['Role headline relevance',required.length?result.headlineCoverage:null,15]
  ]);
  const scorecard=scoreFactors([
    ['Review criteria evidence',result.criteria.length?criteriaCoverage/result.criteria.length:null,50],
    ['Role skills in dated work',all.length?dated.length/all.length:null,30],
    ['Measured bullet evidence',result.bullets.length?result.bullets.filter(bullet=>bullet.complete).length/result.bullets.length:0,20]
  ]);

  function searchMetric(search,basis){
    const total=search.clauses.length;
    const matches=search.clauses.filter(clause=>clause.passed).length;
    return {score:percent(matches,total),rating:`${matches} of ${total} conditions`,basis,
      evidence:search.leaves.filter(term=>term.matched&&!term.negated).map(term=>term.value),
      factors:search.clauses.map((clause,index)=>({label:skillLabel(required[index]),value:Number(clause.passed),max:1}))};
  }

  return {
    workday:{score:percent(datedRequired.length,required.length),rating:`Grade ${result.grade}`,
      basis:required.length?`${datedRequired.length} of ${required.length} required skills supported by dated work`:'The job description has no recognized required skills',
      evidence:datedRequired.map(skill=>skill.CanonicalName),factors:datedFactors(required),
      note:'The grade also considers the configured education, experience, and preferred qualifications.'},
    greenhouse:{...calibrated,rating:matchTier(calibrated.score),basis:'Calibrated skills, relevant experience and headline',evidence:matchedSkills,note:'Local calibration inspired by Talent Matching. These weights are Shortlist’s own.'},
    lever:{...searchMetric(stemSearch,'All required role concepts matched in searchable resume text'),note:'Unquoted single-word aliases use word-stem matching; phrases use exact matching.'},
    ashby:{score:percent(criteriaCoverage,result.criteria.length),rating:`${criteriaMet} of ${result.criteria.length} criteria`,
      basis:'Evidence across the configured criteria',evidence:result.criteria.filter(item=>item.status==='Met').map(item=>item.criterion),
      factors:result.criteria.map(item=>({label:item.criterion,value:roundPercent(item.coverage*100),max:100})),
      note:'Partial evidence earns partial credit. Criteria that require manual review earn zero in this simulation.'},
    zoho:{score:result.zia,rating:'Weighted alignment',basis:'Weighted skills, projects, education, and keywords',factors:weighted},
    workable:{...searchMetric(fieldSearch,'Required role concepts matched in indexed skill fields'),note:'Strict alias-based keyword search on the extracted candidate skills.'},
    darwinbox:{score:percent(dated.length,all.length),rating:`${dated.length} of ${all.length} role skills`,
      basis:'All job-description skills supported by dated work',evidence:matchedSkills,factors:datedFactors(all)},
    freshteam:{...scorecard,rating:'Resume review scorecard',basis:'Configured criteria, dated skills and measured achievements',evidence:matchedSkills,note:'Local evidence scorecard inspired by resume screening and configurable criteria.'}
  };
}

export function comparePlatforms(result,applicationReviewed,baseline=null){
  const after=resumeMetrics(result);
  const before=baseline?resumeMetrics(baseline):null;
  return PLATFORM_GUIDES.filter(guide=>guide.index>=0).map(guide=>{
    const current=after[guide.id];
    const previous=before?.[guide.id];
    const beforeScore=previous?.score??null;
    const delta=beforeScore===null||current.score===null?null:roundPercent(current.score-beforeScore);
    const changedEvidence=[...new Set(current.evidence??[])].filter(value=>!previous?.evidence?.includes(value));
    const removedEvidence=[...new Set(previous?.evidence??[])].filter(value=>!current.evidence?.includes(value));
    const factors=current.factors?.map((factor,index)=>({...factor,before:previous?.factors?.[index]?.value??null}));
    return {...guide,...current,beforeScore,delta,factors,changedEvidence,removedEvidence,
      outcome:applicationReviewed?recruiterOutcome(result,guide.id,{reviewed:true}):null};
  });
}

function matchTier(value){
  if(value>=85)return 'Strong Match';
  if(value>=70)return 'Good Match';
  return value>=50?'Partial Match':'Limited Match';
}

export function recruiterOutcome(result,id,{reviewed=false,stale=false,campus=false}={}){
  const guide=platformGuide(id);
  if(!reviewed)return {title:'Confirm your answers first',kind:'pending',reason:'The form uses example answers. Review them, then select Check application answers.',next:'Use truthful answers from your application.'};
  if(stale)return {title:'Update the review to see the outcome',kind:'pending',reason:'The inputs have changed since the last review. The previous results are still available below for reference.',next:'Select Check application answers to evaluate the current inputs.'};
  if(!result.gate.passed){
    const titles={lever:'Auto-Archive in this scenario',workable:'Disqualified in this scenario',greenhouse:'Rejected by a configured form rule',freshteam:'Archived by a configured rule'};
    return {title:titles[id]||'An application rule needs attention',kind:'blocked',reason:result.gate.fails.map(f=>`${f.field}: ${f.reason}`).join(' '),next:'Check the employer’s actual requirements. Resume edits do not change your eligibility answers.'};
  }
  if(id==='zoho'&&!result.gate.assessmentPassed)return {title:'Pre-screen assessment below threshold',kind:'blocked',reason:`Assessment ${result.gate.answers.assessment}/100 is below the configured ${result.gate.answers.assessmentThreshold}% threshold.`,next:'Verify the assessment result and the employer’s threshold.'};
  if(id==='workday'&&campus)return {title:'Not graded: graduate requisition scenario',kind:'review',reason:'The selected campus / graduate exception disables the displayed HiredScore-style grade. The application answers still pass the configured rules.',next:'Use the resume evidence and basic-qualification checks to prepare for human review.'};
  if(id==='workday')return {title:`Simulated grade ${result.grade}`,kind:'review',reason:`${result.skills.filter(s=>s.Required&&!s.IsOrphanSkill).length} of ${result.jdInfo.required.length} required concepts have dated evidence. The configured form gate passes.`,next:guide.next};
  if(id==='ashby')return {title:`${result.criteria.filter(c=>c.status==='Met').length} of ${result.criteria.length} criteria supported`,kind:'review',reason:'Read each criterion and its cited lines below. The form answers pass this scenario’s rules.',next:guide.next};
  if(id==='lever')return {title:result.gate.answers.leverFastForwardEnabled?'Fast-Forward in this configured scenario':'Standard review queue',kind:'review',reason:result.gate.answers.leverFastForwardEnabled?'The form gate passes and the local form-based fast-forward scenario was explicitly enabled.':'The form gate passes. Fast-forward is disabled in this scenario; no matching-score threshold is attributed to Lever.',next:guide.next};
  if(id==='greenhouse'){
    const tier=matchTier(resumeMetrics(result).greenhouse.score);
    return {title:`${tier} · application review`,kind:'review',reason:'No configured form rule rejects this application. The simulated matching tier comes from the local calibration of required and preferred skills, contextual evidence and headline; a recruiter still reviews the resume.',next:guide.next};
  }
  if(id==='zoho')return {title:`${result.zia}% alignment · pre-screen passed`,kind:'review',reason:`The app-defined matching model is ${result.zia}%. The configured sample assessment is ${result.gate.answers.assessment}/100 against a ${result.gate.answers.assessmentThreshold}% threshold.`,next:guide.next};
  if(id==='workable')return {title:'No designated disqualifying answer',kind:'review',reason:'The designated authorization, degree and relocation questions are answered Yes, and the other configured eligibility conditions pass.',next:guide.next};
  if(id==='darwinbox')return {title:result.gate.warnings.length?'Compensation needs review':'Passes the configured startup filters',kind:'review',reason:`${result.anchoredMatched.length} of ${result.matched.length} matched skills have dated evidence. Notice is ${result.gate.answers.notice} days.${result.gate.warnings.length?' '+result.gate.warnings.join(' '):' Degree, cohort and numeric compensation checks pass.'}`,next:guide.next};
  if(id==='freshteam')return {title:`Eligible · ${Math.round(resumeMetrics(result).freshteam.score)}/100 rubric`,kind:'review',reason:'No combined eligibility rule is triggered. The displayed rubric uses configured criteria, dated role skills and measured bullet evidence.',next:guide.next};
  return {title:'Ready for review under these rules',kind:'review',reason:'Your confirmed answers pass the configured application gate. Resume evidence is evaluated separately below.',next:guide.next};
}

export function revisionComparison(original,revised){
  const rows=comparePlatforms(revised,false,original);
  return {
    rows,
    gained:rows.filter(row=>row.delta>0).length,
    lost:rows.filter(row=>row.delta<0).length,
    diagnosticGain:Math.round((revised.total-original.total)*10)/10,
    netGain:rows.reduce((sum,row)=>sum+(row.delta??0),0)
  };
}
