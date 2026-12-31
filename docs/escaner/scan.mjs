// Encuentra la carta en la imagen (en cualquier posición), la endereza y la busca en el catálogo.
import{feature,DIM}from'./match.mjs';
// Cada carta se guarda como KD números; los primeros K bastan para descartar casi todo el catálogo.
export const KD=160;const K=64,SC=300;export const CW=60,CH=84;
export function project(model,f,o,out,p,q){ // quita lo que suele ser ruido de cámara (modelo.bin) y normaliza
  const t=new Float32Array(KD);let s=0;for(let k=0;k<KD;k++){let v=0;for(let d=0,r=DIM+k*DIM;d<DIM;d++)v+=model[r+d]*(f[o+d]-model[d]);t[k]=v;s+=v*v}
  s=1/(Math.sqrt(s)||1);for(let k=0;k<KD;k++)out[p+k]=q?Math.max(-127,Math.min(127,Math.round(t[k]*s*SC))):t[k]*s}
export const base=n=>n.replace(/[(]/g,'-').split(' -')[0].trim();
export function prepare(hu,model,names){
  const n=hu.length/KD,low=new Int8Array(n*K),ids=new Map(),name=Int32Array.from(names,x=>{const b=base(x);if(!ids.has(b))ids.set(b,ids.size);return ids.get(b)});
  for(let i=0;i<n;i++)for(let k=0;k<K;k++)low[i*K+k]=hu[i*KD+k];
  return{n,mat:hu,low,name,sc:new Float32Array(n),vec(f){const v=new Float32Array(KD);project(model,f,0,v,0);return v}};
}
// ---- bordes y rectas ----
function edges(px,W,H,f){ // px RGBA, reduce f veces
  const w=Math.floor(W/f),h=Math.floor(H/f),c=[0,1,2].map(()=>new Float32Array(w*h)),q=1/(f*f);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){let r=0,g=0,b=0;for(let j=0;j<f;j++)for(let i=0;i<f;i++){const p=((y*f+j)*W+x*f+i)*4;r+=px[p];g+=px[p+1];b+=px[p+2]}const k=y*w+x;c[0][k]=(r+g+b)*q/1.7;c[1][k]=(r-g)*q;c[2][k]=((r+g)/2-b)*q}
  const m=new Float32Array(w*h),gx=new Float32Array(w*h),gy=new Float32Array(w*h);
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const k=y*w+x;let bm=-1;for(const a of c){
    const A=a[k-w-1],B=a[k-w],C=a[k-w+1],D=a[k-1],E=a[k+1],F=a[k+w-1],G=a[k+w],I=a[k+w+1],X=C+2*E+I-A-2*D-F,Y=F+2*G+I-A-2*B-C,M=X*X+Y*Y;if(M>bm){bm=M;gx[k]=X;gy[k]=Y}}m[k]=Math.sqrt(bm)}
  const pts=[],thin=new Uint8Array(w*h);
  for(let y=2;y<h-2;y++)for(let x=2;x<w-2;x++){const k=y*w+x,v=m[k];if(v<14)continue;const ax=Math.abs(gx[k]),ay=Math.abs(gy[k]);
    let d=ax>2.4*ay?1:ay>2.4*ax?w:gx[k]*gy[k]>0?w+1:w-1;if(v>=m[k-d]&&v>m[k+d])pts.push(k)}
  // umbral adaptable: a lo más 9% de los píxeles
  const cap=Math.floor(w*h*.09);if(pts.length>cap){pts.sort((a,b)=>m[b]-m[a]);pts.length=cap}
  for(const k of pts)thin[k]=1;return{w,h,m,gx,gy,pts,thin};
}
const NT=90,DT=Math.PI/NT,COS=Float32Array.from({length:NT},(_,t)=>Math.cos(t*DT)),SIN=Float32Array.from({length:NT},(_,t)=>Math.sin(t*DT));
function lines(e,max=26){
  const{w,h,m,gx,gy,pts}=e,R=Math.ceil(Math.hypot(w,h)),NR=R+2,acc=new Float32Array(NT*NR);
  for(const k of pts){const x=k%w,y=(k/w)|0,a=Math.atan2(gy[k],gx[k]),t0=Math.round((a<0?a+Math.PI:a)/DT),v=Math.min(1,m[k]/70)+.35;
    for(let j=-3;j<=3;j++){let t=t0+j;t=(t+NT*2)%NT;const r=x*COS[t]+y*SIN[t];acc[t*NR+((r+R)/2|0)]+=v}}
  const out=[],min=Math.min(w,h)*.13;
  // votos con vecino de rho para no partir una recta en dos
  const g=(t,r)=>acc[t*NR+r]+.5*((acc[t*NR+r-1]||0)+(acc[t*NR+r+1]||0));
  const cand=[];for(let t=0;t<NT;t++)for(let r=1;r<NR-1;r++){if(acc[t*NR+r]<min*.4)continue;const v=g(t,r);if(v>min)cand.push([v,t,r])}
  cand.sort((a,b)=>b[0]-a[0]);
  for(const[v,t,r]of cand){if(out.length>=max)break;const rho=r*2+1-R;let dup=false;
    for(const o of out){let dt=Math.abs(o.t-t),rr=rho;if(dt>NT/2){dt=NT-dt;rr=-rho}if(dt<=4&&Math.abs(o.r0-rr)<5){dup=true;break}}
    if(!dup)out.push({t,r0:rho,v})}
  // ajuste fino por mínimos cuadrados
  for(const l of out){let c=COS[l.t],s=SIN[l.t],r=l.r0;for(let it=0;it<2;it++){const tol=it?1.6:3;let n=0,sx=0,sy=0,xx=0,yy=0,xy=0;
      for(const k of pts){const x=k%w,y=(k/w)|0;if(Math.abs(x*c+y*s-r)>tol)continue;const M=m[k]||1;if(Math.abs(gx[k]*c+gy[k]*s)<.9*M)continue;n++;sx+=x;sy+=y;xx+=x*x;yy+=y*y;xy+=x*y}
      if(n<8)break;sx/=n;sy/=n;xx=xx/n-sx*sx;yy=yy/n-sy*sy;xy=xy/n-sx*sy;const th=.5*Math.atan2(2*xy,xx-yy)+Math.PI/2;let C=Math.cos(th),S=Math.sin(th);if(C*c+S*s<0){C=-C;S=-S}if(C*c+S*s<.99)break;c=C;s=S;r=sx*c+sy*s}
    l.c=c;l.s=s;l.r=r}
  return out;
}
const cross=(a,b)=>{const d=a.c*b.s-a.s*b.c;return[(a.r*b.s-a.s*b.r)/d,(a.c*b.r-a.r*b.c)/d]};
function quads(e,L,max){
  const{w,h,thin,gx,gy,m}=e,par=[],diag=Math.hypot(w,h),memo=new Map();
  for(let i=0;i<L.length;i++)for(let j=i+1;j<L.length;j++){const a=L[i],b=L[j],d=a.c*b.c+a.s*b.s;if(Math.abs(d)<.955)continue;const mx=w/2*a.c+h/2*a.s-a.r,my=(w/2*b.c+h/2*b.s-b.r)*Math.sign(d),sep=Math.abs(mx-my);if(sep>.2*Math.min(w,h))par.push([i,j,sep])}
  const on=(x,y,l)=>{x=Math.round(x);y=Math.round(y);for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const X=x+i,Y=y+j;if(X<1||Y<1||X>=w-1||Y>=h-1)continue;const k=Y*w+X;if(thin[k]&&Math.abs(gx[k]*l.c+gy[k]*l.s)>.85*m[k])return 1}return 0};
  const out=[];
  for(let p=0;p<par.length;p++)for(let q=p+1;q<par.length;q++){const[a,b,s1]=par[p],[c,d,s2]=par[q],A=L[a],B=L[b],C=L[c],D=L[d];
    if(Math.abs(A.c*C.c+A.s*C.s)>.3)continue;const ra=Math.min(s1,s2)/Math.max(s1,s2);if(ra<.55||ra>.88)continue;
    const Q=[cross(A,C),cross(B,C),cross(B,D),cross(A,D)];let ok=true;for(const[x,y]of Q)if(x<-w*.1||y<-h*.1||x>w*1.1||y>h*1.1)ok=false;if(!ok)continue;
    const len=(u,v)=>Math.hypot(u[0]-v[0],u[1]-v[1]),l1=(len(Q[0],Q[1])+len(Q[2],Q[3]))/2,l2=(len(Q[1],Q[2])+len(Q[3],Q[0]))/2,as=Math.min(l1,l2)/Math.max(l1,l2);if(as<.58||as>.85||l1*l2<w*h*.05)continue;
    let tot=0,mn=1;const sd=[C,B,D,A];for(let i=0;i<4;i++){const u=Q[i],v=Q[(i+1)%4];let s=0;for(let k=1;k<=20;k++){const f=k/21;s+=on(u[0]+(v[0]-u[0])*f,u[1]+(v[1]-u[1])*f,sd[i])}s/=20;tot+=s;if(s<mn)mn=s}
    if(mn<.2||tot<1.8)continue;
    out.push({Q,s:tot/4+.3*mn-1.2*Math.abs(as-.716)+.25*Math.sqrt(l1*l2/(w*h))})}
  out.sort((a,b)=>b.s-a.s);const keep=[];
  for(const o of out){if(keep.length>=max)break;const z=Math.hypot(o.Q[0][0]-o.Q[2][0],o.Q[0][1]-o.Q[2][1]);
    if(!keep.some(k=>o.Q.every(p=>k.Q.some(q=>Math.hypot(p[0]-q[0],p[1]-q[1])<z*.022))))keep.push(o)}
  return keep.map(k=>k.Q);
}
// ordena las esquinas: arriba-izq, arriba-der, abajo-der, abajo-izq con el lado corto arriba
export function order(Q){
  const cx=Q.reduce((a,p)=>a+p[0],0)/4,cy=Q.reduce((a,p)=>a+p[1],0)/4,q=[...Q].sort((a,b)=>Math.atan2(a[1]-cy,a[0]-cx)-Math.atan2(b[1]-cy,b[0]-cx)),d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  if(d(q[0],q[1])+d(q[2],q[3])>d(q[1],q[2])+d(q[3],q[0]))q.push(q.shift());
  if(q[0][1]+q[1][1]>q[2][1]+q[3][1])q.push(q.shift(),q.shift());return q;
}
// recorte enderezado; g=[izq,arr,der,aba] mueve los lados, en fracción de la carta
// esquinas después de mover los lados
function moved(q,g){const[[x0,y0],[x1,y1],[x2,y2],[x3,y3]]=q,a1=x1-x2,a2=x3-x2,sx=x0-x1+x2-x3,b1=y1-y2,b2=y3-y2,sy=y0-y1+y2-y3,de=a1*b2-a2*b1,G=(sx*b2-a2*sy)/de,K=(a1*sy-sx*b1)/de,f=(u,v)=>{const z=1/(G*u+K*v+1);return[((x1-x0+G*x1)*u+(x3-x0+K*x3)*v+x0)*z,((y1-y0+G*y1)*u+(y3-y0+K*y3)*v+y0)*z]};return[f(g[0],g[1]),f(1+g[2],g[1]),f(1+g[2],1+g[3]),f(g[0],1+g[3])]}
const buf=new Uint8ClampedArray(CW*CH*4);
export function warp(px,W,H,q,g=[0,0,0,0]){
  const[[x0,y0],[x1,y1],[x2,y2],[x3,y3]]=q,dx1=x1-x2,dx2=x3-x2,sx=x0-x1+x2-x3,dy1=y1-y2,dy2=y3-y2,sy=y0-y1+y2-y3,de=dx1*dy2-dx2*dy1,G=(sx*dy2-dx2*sy)/de,Hh=(dx1*sy-sx*dy1)/de,a=x1-x0+G*x1,b=x3-x0+Hh*x3,d=y1-y0+G*y1,e=y3-y0+Hh*y3;
  for(let y=0,o=0;y<CH;y++){const v=g[1]+(y+.5)/CH*(1+g[3]-g[1]);for(let x=0;x<CW;x++,o+=4){const u=g[0]+(x+.5)/CW*(1+g[2]-g[0]),z=1/(G*u+Hh*v+1);let X=(a*u+b*v+x0)*z|0,Y=(d*u+e*v+y0)*z|0;X=X<0?0:X>=W?W-1:X;Y=Y<0?0:Y>=H?H-1:Y;const p=(Y*W+X)*4;buf[o]=px[p];buf[o+1]=px[p+1];buf[o+2]=px[p+2]}}
  return buf;
}
function top(db,v,k){
  const{low,sc,n}=db;let mx=-1e9;for(let i=0,p=0;i<n;i++){let s=0;for(let d=0;d<K;d+=4,p+=4)s+=low[p]*v[d]+low[p+1]*v[d+1]+low[p+2]*v[d+2]+low[p+3]*v[d+3];sc[i]=s;if(s>mx)mx=s}
  let ids=[],lim=mx-.2*SC;const H=new Int32Array(64),st=.2*SC/63;for(let i=0;i<n;i++)if(sc[i]>lim)H[(mx-sc[i])/st|0]++;let c=0,h=0;while(h<63&&(c+=H[h])<k)h++;lim=mx-(h+1)*st;for(let i=0;i<n;i++)if(sc[i]>lim)ids.push(i);return ids}
const dot=(db,i,v)=>{let s=0;const m=db.mat;for(let d=0,p=i*KD;d<KD;d+=4)s+=m[p+d]*v[d]+m[p+d+1]*v[d+1]+m[p+d+2]*v[d+2]+m[p+d+3]*v[d+3];return s/SC};
export const T={};const tic=()=>performance.now();
export function recognize(db,px,W,H,guide,opt={}){
  const f=Math.max(1,Math.round(Math.min(W,H)/(opt.small||160))),t0=tic(),e=edges(px,W,H,f),t1=tic(),L=lines(e),t2=tic(),Qs=quads(e,L,opt.max||(opt.near?24:12)),t3=tic(),found=Qs.map(Q=>order(Q.map(p=>[(p[0]+.5)*f,(p[1]+.5)*f])));
  // con near, solo sirve lo que calza más o menos con el cuadro fijo del centro
  if(opt.near&&guide){const[x,y,w,h]=guide,cx=x+w/2,cy=y+h/2,fit=q=>{const ax=q.reduce((a,p)=>a+p[0],0)/4,ay=q.reduce((a,p)=>a+p[1],0)/4,H2=(Math.hypot(q[0][0]-q[3][0],q[0][1]-q[3][1])+Math.hypot(q[1][0]-q[2][0],q[1][1]-q[2][1]))/2,up=Math.abs(q[3][0]-q[0][0])<Math.abs(q[3][1]-q[0][1]);return up&&Math.hypot(ax-cx,ay-cy)<h*.15&&H2>h*.74&&H2<h*1.2};
    const k=found.filter(fit);found.length=0;found.push(...k)}
  const all=[...found];
  if(guide){const[x,y,w,h]=guide;for(const s of opt.near?[1,.93,1.07]:[.94,1.04]){const a=w*s/2,b=h*s/2,cx=x+w/2,cy=y+h/2;all.push([[cx-a,cy-b],[cx+a,cy-b],[cx+a,cy+b],[cx-a,cy+b]])}}
  const score=new Map();let best=-1,bq=null,bg=[0,0,0,0];
  const run=(q,g,ids)=>{const v=db.vec(feature(warp(px,W,H,q,g),CW,CH));let hit=false;for(const i of ids||top(db,v,90)){const s=dot(db,i,v);if(s>(score.get(i)??-1))score.set(i,s);if(s>best){best=s;bq=q;bg=g;hit=true}}return hit};
  // ventaja sobre la mejor carta de otro nombre
  const edge=()=>{let a=-1,b=-1,n=-1;for(const[i,v]of score)if(v>a){a=v;n=db.name[i]}for(const[i,v]of score)if(v>b&&db.name[i]!==n)b=v;return a-b};
  const sure=()=>best>(opt.s??.5)&&edge()>(opt.m??.12);let tried=0;
  if(opt.prev&&!opt.only)all.unshift(opt.prev);
  let go=true;for(const q of all){tried++;run(q,[0,0,0,0]);if(sure()){go=false;break}}
  // carta al revés: solo si derecha no se reconoció
  if(go&&opt.flip!==false)for(const q of found){tried++;run([q[2],q[3],q[0],q[1]],[0,0,0,0]);if(sure())break}
  const t4=tic();const rank=k=>[...score].sort((a,b)=>b[1]-a[1]).slice(0,k);
  if(best>.4){const ids=rank(40).map(x=>x[0]);for(const st of [.03,.015])for(let k=0;k<4;k++)for(const sg of[-1,1]){const g=[...bg];g[k]+=sg*st;if(run(bq,g,ids))break}}
  const t5=tic();[t1-t0,t2-t1,t3-t2,t4-t3,t5-t4].forEach((v,i)=>{T[i]=(T[i]||0)+v});T.n=(T.n||0)+1;
  return{top:rank(50).map(([i,s])=>({i,score:s})),real:found.includes(bq),edge:edge(),sure:sure(),tried,quad:best>.35?moved(bq,bg):null,n:found.length,all};
}
