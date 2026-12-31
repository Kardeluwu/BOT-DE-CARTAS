import{prepare,recognize}from'./scan.mjs';import{camStrip,compare,decide,strip}from'./gemelas.mjs';
let db,prev=null,gem=new Map();
onmessage=async({data:m})=>{try{
  if(m.t==='init'){const g=async u=>{const r=await fetch(u,{cache:'no-cache'});if(!r.ok)throw Error(u);return r.arrayBuffer()},[h,k]=await Promise.all([g('data/huellas.bin'),g('modelo.bin')]);if(h.byteLength!==m.names.length*160)throw Error('datos');db=prepare(new Int8Array(h),new Float32Array(k),m.names);postMessage({t:'listo'})}
  else if(m.t==='foto'){const t=performance.now(),r=recognize(db,new Uint8ClampedArray(m.px),m.w,m.h,m.guide,{prev});prev=r.sure?r.quad:null;postMessage({t:'foto',top:r.top,quad:r.quad,edge:r.edge,sure:r.sure,ms:performance.now()-t})}
  else if(m.t==='gemelas'){if(m.refs){const raw=m.refs.map(b=>strip(new Uint8ClampedArray(b)));gem.clear();gem.set(m.key,{raw,C:compare(raw)})}const G=gem.get(m.key);if(!G)return postMessage({t:'gemelas',key:m.key,s:null});postMessage({t:'gemelas',key:m.key,s:decide(camStrip(new Uint8ClampedArray(m.px),m.w,m.h,m.quad),G.raw,G.C).s})}
}catch(e){postMessage({t:'error',de:m.t,e:String(e)})}};
