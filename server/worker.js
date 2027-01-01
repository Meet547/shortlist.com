import {onRequestGet,onRequestPost} from '../functions/api/rewrite-resume.js';
import {onRequestGet as getJobs} from '../functions/api/jobs.js';

export default {
  fetch(request,env){
    if(new URL(request.url).pathname==='/api/rewrite-resume'){
      if(request.method==='GET')return onRequestGet({request,env});
      if(request.method==='POST')return onRequestPost({request,env});
      return new Response(null,{status:405,headers:{Allow:'GET, POST'}});
    }
    if(new URL(request.url).pathname==='/api/jobs'){
      if(request.method==='GET')return getJobs({request,env});
      return new Response(null,{status:405,headers:{Allow:'GET'}});
    }
    return env.ASSETS.fetch(request);
  }
};
