// Arma la base del escáner: catálogo y precios de TCGplayer (Pokemon Japan) vía tcgcsv.com, más la huella de cada foto.
import fs from 'node:fs';import sharp from 'sharp';import{feature,DIM}from'../docs/escaner/match.mjs';import{project,KD}from'../docs/escaner/scan.mjs';
const D=new URL('../docs/escaner/data/',import.meta.url),UA={'User-Agent':'ElCirculoEscaner/1.0 (+https://github.com/Kardeluwu/BOT-DE-CARTAS)'};
const START=Date.now(),BUDGET=75*6e4,sleep=t=>new Promise(r=>setTimeout(r,t));
const read=(f,x)=>{try{return JSON.parse(fs.readFileSync(new URL(f,D)))}catch{return x}};
const save=(f,x)=>{fs.writeFileSync(new URL(f+'.tmp',D),x);fs.renameSync(new URL(f+'.tmp',D),new URL(f,D))};
async function get(u,json=true){for(let t=0;;t++)try{const r=await fetch(u,{headers:UA,signal:AbortSignal.timeout(3e4)});if(r.status===404&&!json)return null;if(!r.ok)throw Error(r.status+' '+u);return json?await r.json():Buffer.from(await r.arrayBuffer())}catch(e){if(t>=2)throw e;await sleep(3e3*(t+1))}}
fs.mkdirSync(D,{recursive:true});
const B='https://tcgcsv.com/tcgplayer/85/',groups=(await get(B+'groups')).results;
const all=new Map(),price={};let bad=0;
for(const g of groups){try{
  const p=(await get(B+g.groupId+'/products')).results;await sleep(150);const q=(await get(B+g.groupId+'/prices')).results;await sleep(150);
  for(const c of p){const x=Object.fromEntries((c.extendedData||[]).map(e=>[e.name,e.value]));
    if(!(x.Number||x.HP||x.Stage||x['Card Type'])||c.imageCount===0)continue;
    all.set(c.productId,[c.productId,c.name,x.Number||'',g.name,x.Rarity&&x.Rarity!=='None'?x.Rarity:''])}
  for(const v of q)if(all.has(v.productId)&&(v.marketPrice||v.lowPrice))(price[v.productId]??=[]).push([v.subTypeName,v.marketPrice,v.lowPrice]);
}catch(e){bad++;console.error('set',g.name,e.message)}}
console.log(all.size,'cartas,',bad,'sets con error');
if(!all.size||bad>groups.length/10)throw Error('Descarga incompleta: se mantienen los datos anteriores');
// el orden solo crece, para que cada fila siga pegada a su huella
let cards=read('cards.json',[]),raw=fs.existsSync(new URL('feats.bin',D))?fs.readFileSync(new URL('feats.bin',D)):Buffer.alloc(0);
if(raw.length!==cards.length*DIM){cards=[];raw=Buffer.alloc(0)}
const have=new Set(cards.map(c=>c[0]));cards=cards.map(c=>all.get(c[0])||c);
const todo=[...all.values()].filter(c=>!have.has(c[0])),done=[];let next=0,miss=0;
await Promise.all(Array.from({length:6},async()=>{while(next<todo.length&&Date.now()-START<BUDGET){const c=todo[next++];
  try{const b=await get(`https://tcgplayer-cdn.tcgplayer.com/product/${c[0]}_200w.jpg`,false);if(!b){miss++;continue}
    const{data,info}=await sharp(b).removeAlpha().toColourspace('srgb').raw().toBuffer({resolveWithObject:true});
    done.push([c,Buffer.from(feature(data,info.width,info.height,info.channels).buffer)])}catch(e){if(miss++<10)console.error(c[0],e.message)}
  if(done.length%1000===999)console.log(done.length,'fotos');await sleep(60)}}));
cards.push(...done.map(d=>d[0]));raw=Buffer.concat([raw,...done.map(d=>d[1])]);
if(!cards.length)throw Error('No se pudo leer ninguna foto');
save('feats.bin',raw);
const model=new Float32Array(new Uint8Array(fs.readFileSync(new URL('../modelo.bin',D))).buffer),F=new Int8Array(raw.buffer,raw.byteOffset,raw.length),hu=new Int8Array(cards.length*KD);
for(let i=0;i<cards.length;i++)project(model,F,i*DIM,hu,i*KD,true);save('huellas.bin',hu);
save('cards.json','[\n'+cards.map(c=>JSON.stringify(c)).join(',\n')+'\n]');
save('prices.json',JSON.stringify({fecha:new Date().toISOString(),p:price}).replaceAll(']],"',']],\n"'));
console.log(cards.length,'cartas listas,',done.length,'nuevas,',miss,'sin foto,',todo.length-next,'pendientes');
