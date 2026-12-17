import React from 'react';
import {Select} from '@base-ui/react/select';
import {Check,ChevronDown} from 'lucide-react';
import {PRESETS} from './data.js';
import './career-picker.css';

const items=[
  {value:'general',label:'General — any career'},
  ...Object.entries(PRESETS).sort(([,a],[,b])=>a.label.localeCompare(b.label)).map(([value,area])=>({value,label:area.label})),
  {value:'custom',label:'Other — enter your own'}
];

// Adapted from VantaUI Core Select to Shortlist's CSS and field sizing.
export function CareerPicker({value,onChange}){
  return <div className="career-picker">
    <label id="career-area-label" htmlFor="target-domain">Career area</label>
    <Select.Root items={items} value={value} onValueChange={next=>{if(next)onChange(next);}}>
      <Select.Trigger id="target-domain" aria-labelledby="career-area-label" className="career-trigger">
        <Select.Value className="career-value"/>
        <Select.Icon className="career-chevron"><ChevronDown size={18} aria-hidden="true"/></Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner sideOffset={7} alignItemWithTrigger={false} className="career-positioner">
          <Select.Popup className="career-popup">
            <Select.List className="career-list">
              {items.map(item=><Select.Item key={item.value} value={item.value} className="career-option">
                <Select.ItemText>{item.label}</Select.ItemText>
                <Select.ItemIndicator className="career-check"><Check size={16} aria-hidden="true"/></Select.ItemIndicator>
              </Select.Item>)}
            </Select.List>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  </div>;
}
