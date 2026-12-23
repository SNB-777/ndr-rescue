import {service, Problem} from './service.mjs';
import {Conflict} from './store.mjs';
import {TmsError} from './tms.mjs';
import {desk} from './desk.mjs';

function respond(json,status=200) {
  return Response.json(json,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
}
export function handler(env,options) {
  return async request => {
    try {
      const path=new URL(request.url).pathname;
      if(Number(request.headers.get('content-length'))>8192) return respond({error:'too_large'},413);
      if(path==='/api/desk') return await desk(request,env,options);
      if (path==='/health') return respond({ok:true});
      const start=path==='/api/eval/conversations';
      const match=path.match(/^\/api\/eval\/conversations\/([a-f0-9-]{36})\/messages$/);
      if (env.ENABLE_EVAL!=='true' || (!start && !match)) return respond({error:'not_found'},404);
      if (request.method!=='POST') return respond({error:'post_required'},405);
      const body=await request.json().catch(()=>null);
      if (!body || typeof body!=='object' || Array.isArray(body)) return respond({error:'invalid_json'},400);
      const app=service(env,options);
      return respond(start ? await app.start(body) : await app.message(match[1],body));
    } catch(e) {
      if (e instanceof Problem) return respond({error:e.message},e.status);
      if (e instanceof Conflict) return respond({error:'case_changed'},409);
      if (e instanceof TmsError) return respond({error:'tms_unavailable',upstreamStatus:e.status},[401,403,404,429].includes(e.status)?e.status:502);
      return respond({error:'service_unavailable'},503);
    }
  };
}
export default {
  fetch(request,env) { return handler(env)(request); },
  async scheduled(_,env) {
    const app=service(env,{scope:'ops'});
    await app.sweep();
    await app.poll();
  }
};
