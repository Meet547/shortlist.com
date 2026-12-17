import React from 'react';
import {Tabs} from '@base-ui/react/tabs';
import {NotebookPen,Fingerprint,Check} from 'lucide-react';
import './review-feedback.css';

const icons={summary:NotebookPen,skills:Fingerprint};
export function ReviewTabs({tabs,value,onChange,completed,children}){
  return <Tabs.Root value={value} onValueChange={onChange}>
    <Tabs.List className="review-tabs vanta-review-tabs" aria-label="Review details">
      {tabs.map((tab,index)=>{
        const Icon=icons[tab.id],done=completed.includes(tab.id);
        return <Tabs.Tab key={tab.id} value={tab.id} data-reviewed={done} disabled={index>0&&!completed.includes(tabs[index-1].id)}>
          <span className="roadmap-node">{done?<Check aria-hidden="true"/>:<Icon aria-hidden="true"/>}</span>
          <span>{tab.label}</span>{done&&<span className="sr-only">, reviewed</span>}
        </Tabs.Tab>;
      })}
    </Tabs.List>
    {tabs.map(tab=><Tabs.Panel className="review-tab-content" key={tab.id} value={tab.id}>
      {tab.id===value&&children}
    </Tabs.Panel>)}
  </Tabs.Root>;
}
