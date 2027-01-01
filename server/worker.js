import {onRequestGet,onRequestPost} from '../functions/api/rewrite-resume.js';
import {onRequestGet as getJobs} from '../functions/api/jobs.js';
import {workspacePages} from '../src/site-routes.js';

export default {
  async fetch(request,env){
    if(new URL(request.url).pathname==='/api/rewrite-resume'){
      if(request.method==='GET')return onRequestGet({request,env});
      if(request.method==='POST')return onRequestPost({request,env});
      return new Response(null,{status:405,headers:{Allow:'GET, POST'}});
    }
    if(new URL(request.url).pathname==='/api/jobs'){
      if(request.method==='GET')return getJobs({request,env});
      return new Response(null,{status:405,headers:{Allow:'GET'}});
    }
    const response=await env.ASSETS.fetch(request);
    const path=new URL(request.url).pathname.replace(/\/$/,'')||'/';
    // Direct workspace routes need the app shell; other missing URLs retain their 404.
    if(response.status===404&&path!=='/'&&Object.hasOwn(workspacePages,path)&&(request.method==='GET'||request.method==='HEAD')){
      return env.ASSETS.fetch(new Request(new URL('/',request.url),request));
    }
    return response;
  }
};
