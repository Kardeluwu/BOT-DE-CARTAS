// Huella visual de una carta. La usan igual el celular y el script que arma la base.
const GW=10,GH=14,CW=5,CH=7,INSET=.03;
export const DIM=GW*GH+2*CW*CH;
export function feature(px,w,h,ch=4){
  const s=new Float64Array(GW*GH*4),x0=w*INSET,y0=h*INSET,iw=w-2*x0,ih=h-2*y0;
  for(let y=0;y<h;y++){const gy=Math.floor((y+.5-y0)/ih*GH);if(gy<0||gy>=GH)continue;
    for(let x=0;x<w;x++){const gx=Math.floor((x+.5-x0)/iw*GW);if(gx<0||gx>=GW)continue;
      const i=(y*w+x)*ch,k=(gy*GW+gx)*4;s[k]+=px[i];s[k+1]+=px[i+1];s[k+2]+=px[i+2];s[k+3]++}}
  const L=new Float64Array(GW*GH),B=new Float64Array(CW*CH),R=new Float64Array(CW*CH);
  for(let g=0;g<GW*GH;g++){const n=s[g*4+3]||1,r=s[g*4]/n,G=s[g*4+1]/n,b=s[g*4+2]/n,l=.299*r+.587*G+.114*b;
    L[g]=l;const c=(Math.floor(g/GW)>>1)*CW+((g%GW)>>1);B[c]+=(b-l)/4;R[c]+=(r-l)/4}
  // quita brillo general y sombra pareja en una dirección
  let m=0,sx=0,sy=0,xx=0,yy=0;for(const v of L)m+=v;m/=L.length;
  for(let g=0;g<L.length;g++){const X=g%GW-(GW-1)/2,Y=Math.floor(g/GW)-(GH-1)/2;sx+=X*(L[g]-m);sy+=Y*(L[g]-m);xx+=X*X;yy+=Y*Y}
  let q=0;for(let g=0;g<L.length;g++){L[g]-=m+(g%GW-(GW-1)/2)*sx/xx+(Math.floor(g/GW)-(GH-1)/2)*sy/yy;q+=L[g]**2}
  const sd=Math.sqrt(q/L.length)+4,out=new Int8Array(DIM),put=(i,v)=>{out[i]=Math.max(-127,Math.min(127,Math.round(v/sd*32)))};
  L.forEach((v,i)=>put(i,v));
  [B,R].forEach((A,k)=>{const a=A.reduce((x,y)=>x+y,0)/A.length;A.forEach((v,i)=>put(GW*GH+k*CW*CH+i,v-a))});
  return out;
}
export function prepare(raw){
  const n=raw.length/DIM,mean=new Float32Array(DIM),dev=new Float32Array(DIM),mat=new Float32Array(raw.length);
  for(let i=0;i<raw.length;i++)mean[i%DIM]+=raw[i]/n;
  for(let i=0;i<raw.length;i++)dev[i%DIM]+=(raw[i]-mean[i%DIM])**2/n;
  for(let d=0;d<DIM;d++)dev[d]=1/(Math.sqrt(dev[d])+6);
  const norm=(src,o,dst,p)=>{let q=0;for(let d=0;d<DIM;d++){const v=(src[o+d]-mean[d])*dev[d];dst[p+d]=v;q+=v*v}q=1/(Math.sqrt(q)||1);for(let d=0;d<DIM;d++)dst[p+d]*=q};
  for(let i=0;i<n;i++)norm(raw,i*DIM,mat,i*DIM);
  return{n,mat,vec(f){const v=new Float32Array(DIM);norm(f,0,v,0);return v}};
}
// crop(dx,dy,escala,giro) devuelve {data,width,height} del recorte
export function search(db,crop){
  const best=new Float32Array(db.n).fill(-1);let top=-1,at=[0,0,1,0];
  const tryAt=(j,ids)=>{const c=crop(...j),v=db.vec(feature(c.data,c.width,c.height)),N=ids?ids.length:db.n;
    for(let k=0;k<N;k++){const i=ids?ids[k]:k;let s=0;for(let d=0,p=i*DIM;d<DIM;d++)s+=db.mat[p+d]*v[d];if(s>best[i]){best[i]=s;if(s>top){top=s;at=j}}}};
  for(const e of[.93,1,1.07])for(const x of[-.04,0,.04])for(const y of[-.04,0,.04])tryAt([x,y,e,0]);
  const rank=k=>{const o=Array.from(best.keys());o.sort((a,b)=>best[b]-best[a]);return o.slice(0,k)};
  const ids=rank(150);
  for(const g of[-4,-2,2,4])tryAt([at[0],at[1],at[2],g],ids);
  for(const st of[.02,.01])for(const[a,b,c,d]of[[1,0,0,0],[-1,0,0,0],[0,1,0,0],[0,-1,0,0],[0,0,1,0],[0,0,-1,0],[0,0,0,1],[0,0,0,-1]])tryAt([at[0]+a*st,at[1]+b*st,at[2]+c*st,at[3]+d*st*60],ids);
  return ids.sort((a,b)=>best[b]-best[a]).slice(0,12).map(i=>({i,score:best[i]}));
}
