import {PRESETS} from './data.js';
import {analyze} from './engine.js';
import {analyzeGeneral} from './general-review.js';

export function analyzeResume(input){
  return PRESETS[input.domain]&&input.jd.trim()?analyze(input):analyzeGeneral(input);
}
