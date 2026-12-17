import React from 'react';
import {Progress as ProgressPrimitive} from '@base-ui/react/progress';

// VantaUI Core Progress's determinate bar, adapted to use Shortlist's CSS motion.
export function Progress({value,className,trackClassName,indicatorClassName,...props}){
  return <ProgressPrimitive.Root {...props} value={value} className={className} data-slot="progress">
    <ProgressPrimitive.Track className={trackClassName} data-slot="progress-track">
      <ProgressPrimitive.Indicator className={indicatorClassName} data-slot="progress-indicator"/>
    </ProgressPrimitive.Track>
  </ProgressPrimitive.Root>;
}
