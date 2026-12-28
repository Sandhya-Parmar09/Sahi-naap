// --- Reader for seven-segment digits, as used on BP monitor screens ---
const SEG_DIGITS = { "1110111":"0","0010010":"1","1011101":"2","1011011":"3","0111010":"4","1101011":"5","1101111":"6",
  "0101111":"6","1010010":"7","1110010":"7","1111111":"8","1111011":"9","1111010":"9" };   // top, upper-left, upper-right, middle, lower-left, lower-right, bottom
function segMask(gray, W, H, dark){                       // local threshold copes with shadows
  const I = new Float64Array((W+1)*(H+1)), m = new Uint8Array(W*H), R = Math.round(W/7);
  for(let y=0;y<H;y++){ let row=0; for(let x=0;x<W;x++){ row+=gray[y*W+x]; I[(y+1)*(W+1)+x+1]=I[y*(W+1)+x+1]+row; } }
  for(let y=0;y<H;y++) for(let x=0;x<W;x++){
    const x0=Math.max(0,x-R),x1=Math.min(W,x+R+1),y0=Math.max(0,y-R),y1=Math.min(H,y+R+1);
    const mean=(I[y1*(W+1)+x1]-I[y0*(W+1)+x1]-I[y1*(W+1)+x0]+I[y0*(W+1)+x0])/((x1-x0)*(y1-y0));
    const c=Math.max(7,mean*0.13), g=gray[y*W+x];
    m[y*W+x] = dark ? (g<mean-c?1:0) : (g>mean+c?1:0);
  }
  return m;
}
function segShear(m, W, H, k){                            // straightens slanted digits
  if(!k) return m;
  const o=new Uint8Array(W*H);
  for(let y=0;y<H;y++){ const d=Math.round((H/2-y)*k); for(let x=0;x<W;x++){ const q=x+d; if(q>=0&&q<W) o[y*W+x]=m[y*W+q]; } }
  return o;
}
function segBoxes(m, W, H, r){                            // joins nearby segments into digit boxes
  const tmp=new Uint8Array(W*H), g=new Uint8Array(W*H);
  for(let y=0;y<H;y++){ let last=-1e9; for(let x=0;x<W;x++){ if(m[y*W+x]) last=x; if(x-last<=r) tmp[y*W+x]=1; } last=1e9; for(let x=W-1;x>=0;x--){ if(m[y*W+x]) last=x; if(last-x<=r) tmp[y*W+x]=1; } }
  for(let x=0;x<W;x++){ let last=-1e9; for(let y=0;y<H;y++){ if(tmp[y*W+x]) last=y; if(y-last<=r) g[y*W+x]=1; } last=1e9; for(let y=H-1;y>=0;y--){ if(tmp[y*W+x]) last=y; if(last-y<=r) g[y*W+x]=1; } }
  const st=new Int32Array(W*H), out=[];
  for(let i=0;i<W*H;i++) if(g[i]===1){
    let n=0,x0=W,x1=-1,y0=H,y1=-1,on=0; st[n++]=i; g[i]=2;
    while(n){ const p=st[--n],x=p%W,y=(p-x)/W;
      if(m[p]){ on++; if(x<x0)x0=x; if(x>x1)x1=x; if(y<y0)y0=y; if(y>y1)y1=y; }
      if(x>0&&g[p-1]===1){g[p-1]=2;st[n++]=p-1} if(x<W-1&&g[p+1]===1){g[p+1]=2;st[n++]=p+1}
      if(y>0&&g[p-W]===1){g[p-W]=2;st[n++]=p-W} if(y<H-1&&g[p+W]===1){g[p+W]=2;st[n++]=p+W} }
    const w=x1-x0+1,h=y1-y0+1;
    if(h>H*0.08 && h<H*0.6 && w<h*0.95 && w>h*0.06 && on>w*h*0.12 && x0>0 && y0>0 && x1<W-1 && y1<H-1) out.push({x:x0,y:y0,w,h});
  }
  return out;
}
function segDigit(m, W, b){
  const {x,y,w,h}=b;
  const fill=(fx0,fx1,fy0,fy1)=>{ let n=0,c=0; for(let yy=Math.floor(y+h*fy0);yy<y+h*fy1;yy++) for(let xx=Math.floor(x+w*fx0);xx<x+w*fx1;xx++){ c++; n+=m[yy*W+xx]; } return c?n/c:0; };
  if(w<h*0.34) return fill(0,1,0,1)>0.5 ? "1" : null;
  const hz=(f0,f1)=>{ let best=0; const hh=0.07; for(let f=f0;f<=f1-hh+1e-6;f+=0.02) best=Math.max(best,fill(0.35,0.65,f,f+hh)); return best; };
  const vt=(f0,f1,y0,y1)=>{ let best=0; const ww=0.12; for(let f=f0;f<=f1-ww+1e-6;f+=0.03) best=Math.max(best,fill(f,f+ww,y0,y1)); return best; };
  const v=[hz(0,.2), vt(0,.34,.2,.38), vt(.66,1,.2,.38), hz(.38,.62), vt(0,.34,.62,.8), vt(.66,1,.62,.8), hz(.8,1)];
  if(v.some(q=>q>0.4&&q<0.6)) return null;                // unclear segment: do not guess
  return SEG_DIGITS[v.map(q=>q>=0.6?"1":"0").join("")] || null;
}
export function plausibleBP(n){ const [s,d,p]=n; return s>=60&&s<=260&&d>=30&&d<=160&&s>d+9&&(p===undefined||(p>=30&&p<=220)); }
function segLostDigit(m, W, b){                           // unread mark just left of the number, e.g. the 1 in 186
  let n=0; const x0=Math.max(0,Math.floor(b.x-b.h*0.65)), x1=Math.floor(b.x-b.h*0.04);
  for(let y=b.y;y<b.y+b.h;y++) for(let x=x0;x<x1;x++) n+=m[y*W+x];
  return n>b.h*b.h*0.03;
}
function segRows(m, W, H, r){
  const rows=[];
  for(const b of segBoxes(m,W,H,r).sort((a,b)=>a.x-b.x)){
    const row=rows.find(q=>{ const l=q[q.length-1]; return Math.abs((l.y+l.h/2)-(b.y+b.h/2))<l.h*0.25 && Math.abs(l.h-b.h)<l.h*0.22 && b.x-(l.x+l.w)<l.h*0.6; });
    if(row) row.push(b); else rows.push([b]);
  }
  return rows.filter(q=>q.length===2||q.length===3)
    .map(q=>({ y:q[0].y, h:Math.max(...q.map(b=>b.h)), t:segLostDigit(m,W,q[0]) ? [null] : q.map(b=>segDigit(m,W,b)) }));
}
export function readSegments(gray, W, H){                        // several attempts vote; returns [sys, dia, pulse?] or null
  const votes={};
  for(const dark of [true,false]){ const base=segMask(gray,W,H,dark);
    for(const k of [0,0.07,0.14]){ const m=segShear(base,W,H,k);
      for(const r of [2,4,6]){
        const rows=segRows(m,W,H,r); if(rows.length<2) continue;
        const top=Math.max(...rows.map(q=>q.h));
        const main=rows.filter(q=>q.h>top*0.45).sort((a,b)=>a.y-b.y).slice(0,4);
        if(main.length<2||main.length>3||main.some(q=>q.t.includes(null))) continue;
        if(main.some((q,i)=>i&&q.y-(main[i-1].y+main[i-1].h)>top*0.8)) continue;     // a gap means a line was missed
        if(Math.abs(main[0].h-main[1].h)>top*0.3) continue;                        // sys and dia are the same size
        const n=main.map(q=>+q.t.join(""));
        if(plausibleBP(n)){ const key=n.join("/"); votes[key]=(votes[key]||0)+(n.length===3?1.5:1); }
      } } }
  const rank=Object.entries(votes).sort((a,b)=>b[1]-a[1]);
  if(!rank.length || (rank[1] && rank[0][1]<rank[1][1]*1.5)) return null;
  return rank[0][0].split("/").map(Number);
}
