// Distingue reimpresiones con el mismo dibujo: compara la franja de abajo (número y símbolo) solo donde las ediciones difieren.
export const SW=716,SH=140,Y0=.86;
function sharpen(g){ // deja solo el detalle fino
  const w=SW,h=SH,R=7,I=new Float64Array((w+1)*(h+1)),o=new Float32Array(w*h);for(let y=0;y<h;y++){let s=0;for(let x=0;x<w;x++){s+=g[y*w+x];I[(y+1)*(w+1)+x+1]=I[y*(w+1)+x+1]+s}}
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const a=Math.max(0,x-R),b=Math.min(w,x+R+1),c=Math.max(0,y-R),d=Math.min(h,y+R+1);o[y*w+x]=g[y*w+x]-(I[d*(w+1)+b]-I[c*(w+1)+b]-I[d*(w+1)+a]+I[c*(w+1)+a])/((b-a)*(d-c))}return o}
export function strip(px){const g=new Float32Array(SW*SH);for(let i=0;i<g.length;i++)g[i]=.3*px[i*4]+.59*px[i*4+1]+.11*px[i*4+2];return sharpen(g)}
// franja de la foto de la cámara, enderezada con las 4 esquinas
export function camStrip(px,W,H,q){
  const[[x0,y0],[x1,y1],[x2,y2],[x3,y3]]=q,a1=x1-x2,a2=x3-x2,sx=x0-x1+x2-x3,b1=y1-y2,b2=y3-y2,sy=y0-y1+y2-y3,de=a1*b2-a2*b1,G=(sx*b2-a2*sy)/de,K=(a1*sy-sx*b1)/de,a=x1-x0+G*x1,b=x3-x0+K*x3,d=y1-y0+G*y1,e=y3-y0+K*y3,g=new Float32Array(SW*SH);
  for(let j=0;j<SH;j++){const v=Y0+(j+.5)/SH*(1-Y0);for(let i=0;i<SW;i++){const u=(i+.5)/SW,z=1/(G*u+K*v+1);let X=(a*u+b*v+x0)*z-.5,Y=(d*u+e*v+y0)*z-.5;X=Math.max(0,Math.min(W-2,X));Y=Math.max(0,Math.min(H-2,Y));const p=X|0,r=Y|0,f=X-p,t=Y-r,k=(r*W+p)*4,l=c=>(px[k+c]*(1-f)+px[k+4+c]*f)*(1-t)+(px[k+W*4+c]*(1-f)+px[k+W*4+4+c]*f)*t;g[j*SW+i]=.3*l(0)+.59*l(1)+.11*l(2)}}
  return sharpen(g)}
function ncc(A,ax,ay,B,bx,by,w,h,st=1){if(bx<0||by<0||bx+w>SW||by+h>SH)return-1;let n=0,a=0,b=0,aa=0,bb=0,ab=0;for(let y=0;y<h;y+=st)for(let x=0,p=(ay+y)*SW+ax,q=(by+y)*SW+bx;x<w;x+=st){const u=A[p+x],v=B[q+x];n++;a+=u;b+=v;aa+=u*u;bb+=v*v;ab+=u*v}aa-=a*a/n;bb-=b*b/n;return aa<n||bb<n?0:(ab-a*b/n)/Math.sqrt(aa*bb)}
const CX=6,CWD=100,PX=16,PY=16,AY=30;
function align(A,B){const s=[];for(let c=0;c<CX;c++){const x=16+c*((SW-32-CWD)/(CX-1))|0;let m=-2,o=[0,0];for(let dy=-PY;dy<=PY;dy+=2)for(let dx=-PX;dx<=PX;dx+=2){const v=ncc(A,x,AY,B,x+dx,AY+dy,CWD,SH-2*AY+8,2);if(v>m){m=v;o=[dx,dy]}}s.push([...o,m])}
  const b=s.reduce((p,q)=>q[2]>p[2]?q:p);return s.map(q=>q[2]<.35?b:q)} // columnas dudosas usan el corrimiento de la mejor
const BW=48,BH=24,AT=[];for(let y=14;y+BH<SH-6;y+=12)for(let x=16;x+BW<SW-16;x+=24)AT.push([x,y]);
const soft=(g,k)=>{for(let t=0;t<k;t++){const a=new Float32Array(g.length);for(let i=1;i<g.length-1;i++)a[i]=(g[i-1]+2*g[i]+g[i+1])/4;g=a.slice();for(let i=SW;i<g.length-SW;i++)g[i]=(a[i-SW]+2*a[i]+a[i+SW])/4}return g};
// pasa cada edición a la posición de la primera
function onto(A,B){const s=align(A,B),o=new Float32Array(A.length),st=(SW-32-CWD)/(CX-1);for(let x=0;x<SW;x++){const f=Math.max(0,Math.min(CX-1.001,(x-16-CWD/2)/st)),i=f|0,t=f-i,dx=Math.round(s[i][0]*(1-t)+s[i+1][0]*t),dy=Math.round(s[i][1]*(1-t)+s[i+1][1]*t);for(let y=0;y<SH;y++){const X=x+dx,Y=y+dy;if(X>=0&&Y>=0&&X<SW&&Y<SH)o[y*SW+x]=B[Y*SW+X]}}return o}
const sub=(A,B,x,y,i,j)=>{let s=0;for(let v=0;v<BH;v+=2)for(let u=0;u<BW;u+=2){const d=A[(y+v)*SW+x+u]-(B[(y+v+j)*SW+x+u+i]||0);s+=d*d}return s*4/(BW*BH)};
export function compare(raw){const refs=raw.map((r,i)=>soft(i?onto(raw[0],r):r,1)),W=AT.map(([x,y])=>{let w=0;for(let a=0;a<refs.length;a++)for(let b=a+1;b<refs.length;b++){let m=1e9;for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++)m=Math.min(m,sub(refs[a],refs[b],x,y,i,j));w=Math.max(w,m)}return w});
  const mx=Math.max(...W);return{refs,W:W.map(w=>w>90&&w>mx*.12?Math.sqrt(w):0)}}
export function decide(cam,raw,C=compare(raw)){
  const{refs,W}=C,N=refs.length;if(!W.some(w=>w))return{i:0,margin:0,best:0,s:refs.map(()=>0)};
  const c=soft(cam,1),sh=align(refs[0],c),t=new Float64Array(N);let u=1e-9;
  AT.forEach(([x,y],k)=>{if(!W[k])return;const[dx,dy]=sh[Math.max(0,Math.min(CX-1,Math.round((x+BW/2-16-CWD/2)/((SW-32-CWD)/(CX-1)))))];
    let b=-2,at=[0,0];const g=(r,i,j)=>ncc(r,x,y,c,x+dx+i,y+dy+j,BW,BH);
    for(let j=-5;j<=5;j++)for(let i=-5;i<=5;i++)for(const r of refs){const v=g(r,i,j);if(v>b){b=v;at=[i,j]}}
    if(b<.3)return;const w=W[k]*b*b;u+=w;refs.forEach((r,q)=>{let m=-1;for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++)m=Math.max(m,g(r,at[0]+i,at[1]+j));t[q]+=w*m})});
  const o=[...t].map((v,i)=>[v/u,i]).sort((a,b)=>b[0]-a[0]);return{i:o[0][1],margin:o[0][0]-(o[1]?.[0]??0),best:o[0][0],s:[...t].map(v=>v/u)}}
