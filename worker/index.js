export function createWorker(assets) {
  const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
  return {async fetch(request, env) {
    const url=new URL(request.url);
    if(url.pathname==='/api/draw'){
      const user=request.headers.get('oai-authenticated-user-id');
      if(!user) return json({error:'Sign-in required'},401);
      if(request.method!=='POST') return json({error:'Method not allowed'},405);
      if(request.headers.get('Origin')!==url.origin) return json({error:'Invalid request origin'},403);
      try {
        const selected=await env.DB.prepare(
          'INSERT INTO draws (owner,question) ' +
          'SELECT ?, candidate.value FROM json_each(?) AS candidate ' +
          'WHERE NOT EXISTS (SELECT 1 FROM draws WHERE owner=? AND question=candidate.value) ' +
          'AND NOT EXISTS (SELECT 1 FROM entries WHERE owner=? AND question=candidate.value) ' +
          'ORDER BY random() LIMIT 1 RETURNING question'
        ).bind(user,JSON.stringify(prompts),user,user).first();
        return json({question:selected?.question ?? null});
      } catch { return json({error:'Storage unavailable'},503); }
    }
    if(url.pathname==='/api/records'){
      const user=request.headers.get('oai-authenticated-user-id');
      if(!user)return json({error:'Sign-in required'},401);
      try {
        if(request.method==='GET'){
          const records=await env.DB.prepare('SELECT question, answer, created FROM entries WHERE owner = ? ORDER BY created DESC').bind(user).all();
          return json(records.results);
        }
        if(request.method!=='POST')return json({error:'Method not allowed'},405);
        if(request.headers.get('Origin')!==url.origin || !request.headers.get('Content-Type')?.startsWith('application/json'))return json({error:'Invalid request origin or content type'},403);
        if(Number(request.headers.get('Content-Length'))>8192)return json({error:'Request too large'},413);
        const raw=await request.text();
        if(raw.length>8192)return json({error:'Request too large'},413);
        let row;
        try { row=JSON.parse(raw); } catch { return json({error:'Invalid JSON'},400); }
        const {id,question,answer}=row || {};
        if(typeof id!=='string'|| !/^[a-zA-Z0-9.-]{5,80}$/.test(id) || typeof question!=='string'|| !question.trim() || question.length>300 || typeof answer!=='string'|| !answer.trim() || Array.from(answer).length>200)return json({error:'Invalid entry'},400);
        await env.DB.prepare('INSERT INTO entries (owner,id,question,answer,created) VALUES (?,?,?,?,?) ON CONFLICT(owner,id) DO UPDATE SET question=excluded.question,answer=excluded.answer').bind(user,id,question,answer,new Date().toISOString()).run();
        return json({saved:true});
      } catch { return json({error:'Storage unavailable'},503); }
    }
    const asset=Object.hasOwn(assets,url.pathname) && assets[url.pathname];
    return asset?new Response(asset[0]==="image/jpeg"?Uint8Array.from(atob(asset[1]),character=>character.charCodeAt(0)):asset[1],{headers:{'Content-Type':asset[0],'X-Content-Type-Options':'nosniff'}}):new Response('Not found',{status:404});
  }};
}
