'use strict';
const crypto=require('crypto');
const {get}=require('@vercel/blob');
const {once}=require('events');
const SIZE=54938901,CHUNK=2500000,COUNT=Math.ceil(SIZE/CHUNK);
const PREFIX='private-rider-v157-20261101/';
const SHA='814a576da63671185c5c01d8657b979642f39008ff27af18ee897b93ed1fcfab';
const NAME='RiderJjakkung-V1.58.157-TEST.apk';
module.exports=async function handler(req,res){
  res.setHeader('X-Content-Type-Options','nosniff');
  if(req.method!=='GET' && req.method!=='HEAD') {res.setHeader('Allow','GET, HEAD');return res.status(405).end();}
  // The owner approved disclosure of this exact verified APK only.
  // Do not accept a file name, path, version, or credentials from a caller.
  try {
    const m=await get(PREFIX+'verified-manifest.json',{access:'private'});
    if(!m||m.statusCode!==200||!m.stream) return res.status(503).end('APK verification unavailable');
    const manifest=JSON.parse(await new Response(m.stream).text());
    if(manifest.size!==SIZE||manifest.sha256!==SHA||manifest.count!==COUNT) return res.status(503).end('APK verification unavailable');
    if(req.method==='HEAD'){
      res.setHeader('Content-Type','application/vnd.android.package-archive');
      res.setHeader('Content-Disposition','attachment; filename="'+NAME+'"');
      res.setHeader('Content-Length',String(SIZE));return res.status(200).end();
    }
    const hash=crypto.createHash('sha256'), chunks=[];
    let total=0;
    for(let i=0;i<COUNT;i++){
      const part=await get(PREFIX+'part-'+String(i).padStart(2,'0')+'.bin',{access:'private'});
      if(!part||part.statusCode!==200||!part.stream) throw Error('PART_NOT_FOUND');
      const bytes=Buffer.from(await new Response(part.stream).arrayBuffer());
      if(bytes.length!==(i===COUNT-1?SIZE-CHUNK*i:CHUNK)) throw Error('PART_SIZE_MISMATCH');
      total+=bytes.length;hash.update(bytes);chunks.push(bytes);
    }
    if(total!==SIZE||hash.digest('hex')!==SHA) throw Error('APK_INTEGRITY_MISMATCH');
    res.setHeader('Content-Type','application/vnd.android.package-archive');
    res.setHeader('Content-Disposition','attachment; filename="'+NAME+'"');
    res.setHeader('Content-Length',String(SIZE));
    res.setHeader('Cache-Control','public,max-age=3600');
    for(const bytes of chunks){if(!res.write(bytes))await once(res,'drain');}
    res.end();
  }catch(e){if(res.headersSent)res.destroy(e);else res.status(503).end('APK verification unavailable');}
};
