// Public role terms, never candidate resume text, are sent to job sources.
export const JOB_CAREERS={
  general:[''],
  aero:['aerospace','mechanical design','aircraft','propulsion','avionics'],
  ev:['automotive','battery','electric vehicle','motorsport','thermal design'],
  uav:['drone','UAV','airframe','flight systems'],
  robotics:['robotics','automation','mechatronics','robot'],
  analytics:['data analyst','analytics','business intelligence','BI analyst','reporting analyst','decision science','data scientist','data engineer'],
  software:['software engineer','developer','software development','frontend','backend','full stack','programmer'],
  ai:['machine learning','AI engineer','artificial intelligence','data scientist','ML engineer','computer vision'],
  cloud:['cloud engineer','DevOps','site reliability','platform engineer','infrastructure engineer'],
  electrical:['electrical engineer','power systems','electrical design'],
  civil:['civil engineer','structural engineer','construction','site engineer'],
  mechanical:['mechanical engineer','mechanical design','design engineer','CAD engineer'],
  chemical:['chemical engineer','process engineer','chemical process'],
  embedded:['embedded systems','firmware','electronics engineer','embedded engineer'],
  security:['cybersecurity','security engineer','information security','security analyst'],
  dataengineering:['data engineer','analytics engineer','data platform','ETL'],
  biomedical:['biomedical','medical device','clinical engineer'],
  materials:['materials engineer','metallurgy','materials science'],
  environmental:['environmental','sustainability','environment engineer'],
  manufacturing:['manufacturing engineer','industrial engineer','production engineer','quality engineer'],
  energy:['renewable energy','solar','wind energy','energy engineer'],
  vlsi:['semiconductor','VLSI','chip design','verification engineer'],
  quantum:['quantum'],
  photonics:['photonics','optical engineer','optics'],
  nuclear:['nuclear'],
  marine:['marine engineer','naval architect','ocean engineering'],
  mining:['mining','geotechnical'],
  bioinformatics:['bioinformatics','computational biology','genomics'],
  acoustics:['acoustic','audio engineer','sound engineer'],
  space:['satellite','space systems','aerospace','spacecraft']
};

export function jobCareer(area){
  return Object.hasOwn(JOB_CAREERS,area)?area:'general';
}

export function roleMatches(text,area){
  const terms=JOB_CAREERS[jobCareer(area)];
  if(!terms[0])return true;
  const normalized=String(text).toLowerCase().replace(/[^a-z0-9]+/g,' ');
  return terms.some(term=>normalized.includes(term.toLowerCase().replace(/[^a-z0-9]+/g,' ')));
}

export function roleRelevance(title,area){
  const terms=JOB_CAREERS[jobCareer(area)];
  if(!terms[0])return 1;
  const normalized=String(title).toLowerCase().replace(/[^a-z0-9]+/g,' ');
  const match=terms.findIndex(term=>normalized.includes(term.toLowerCase().replace(/[^a-z0-9]+/g,' ')));
  return match===-1?0.5:match<3?1:0.75;
}
