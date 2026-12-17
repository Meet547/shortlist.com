import {lazyView} from './lazy-view.jsx';

const accountPages=lazyView(()=>import('./site-pages.jsx'),'ProductPages');
const pricing=lazyView(()=>import('./pricing-page.jsx'),'Pricing');
export const productScreen=path=>path==='/pricing'?pricing:accountPages;

export const improve=lazyView(()=>import('./improve-flow.jsx'),'ImproveFlow');
export const jobs=lazyView(()=>import('./job-view.jsx'),'JobView');
export const ats=lazyView(()=>import('./ats-comparison.jsx'),'AtsComparison');
export const reviewTabs=lazyView(()=>import('./review-tabs.jsx'),'ReviewTabs');
export const stepScreen=step=>({review:reviewTabs,improve,ats,jobs})[step];
export const pipeline=lazyView(()=>import('./detail-views.jsx'),'Pipeline');
export const skills=lazyView(()=>import('./detail-views.jsx'),'Skills');
export const methodology=lazyView(()=>import('./detail-views.jsx'),'Methodology');
export const extractionInspector=lazyView(()=>import('./inspection-views.jsx'),'ExtractionInspector');
export const securityInspector=lazyView(()=>import('./inspection-views.jsx'),'SecurityInspector');
export const saveReview=lazyView(()=>import('./review-history.jsx'),'SaveReview');
export const history=lazyView(()=>import('./review-history.jsx'),'ReviewHistory');
