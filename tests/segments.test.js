import test from "node:test";
import assert from "node:assert/strict";
import { readSegments, plausibleBP } from "../js/segments.js";

// Draws a monitor screen with segment-style digits.
const SEG={0:'abcdef',1:'bc',2:'abged',3:'abgcd',4:'fgbc',5:'afgcd',6:'afgedc',7:'abc',8:'abcdefg',9:'abcdfg'};
const W=420,H=380;
function make(nums,{dark=true,slant=0,noise=0,grad=0}={}){const g=new Float32Array(W*H);for(let i=0;i<W*H;i++)g[i]=(dark?180:20);
 const ys=[14,145,276],hs=[115,115,80];nums.forEach((v,r)=>{const t=String(v),h=hs[r],w=h*.52,k=h*.11,st=h*.66;let x=395-st*t.length;for(const ch of t){const q=k*.25;const R=(x0,x1,y0,y1)=>{for(let y=Math.round(ys[r]+y0);y<ys[r]+y1;y++)for(let xx=Math.round(x+x0);xx<x+x1;xx++){const X=Math.round(xx+(h/2-(y-ys[r]))*slant);g[y*W+X]=dark?30:240}};
 const m=h/2;for(const a of SEG[ch]){if(a=='a')R(k+q,w-k-q,0,k);if(a=='g')R(k+q,w-k-q,m-k/2,m+k/2);if(a=='d')R(k+q,w-k-q,h-k,h);if(a=='f')R(0,k,k*.6,m-q);if(a=='b')R(w-k,w,k*.6,m-q);if(a=='e')R(0,k,m+q,h-k*.6);if(a=='c')R(w-k,w,m+q,h-k*.6)}x+=st}});
 for(let y=0;y<H;y++)for(let x=0;x<W;x++)g[y*W+x]=g[y*W+x]*(1-grad*x/W)+(Math.random()-.5)*noise;return g}

const between = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const triple = () => { const s = between(95, 189); return [s, between(45, Math.min(125, s - 15)), between(45, 130)]; };
function trial(count, draw) {
  const out = { right: 0, wrong: [], none: 0 };
  for (let i = 0; i < count; i++) {
    const n = triple(), r = readSegments(draw(n), W, H);
    if (!r) out.none++; else if (r.every((v, k) => v === n[k])) out.right++; else out.wrong.push(`${n} read as ${r}`);
  }
  return out;
}
const cover = (g, y0, y1) => { for (let y = y0; y < y1; y++) for (let x = 0; x < W; x++) g[y * W + x] = 180; return g; };

test("clear screens are read, dark or light digits", () => {
  for (const look of [{}, { dark: false, noise: 15 }]) { const r = trial(20, n => make(n, look)); assert.deepEqual(r.wrong, []); assert.ok(r.right >= 17, `right ${r.right}`); }
});
test("poor pictures may fail but never give a wrong number", () => {
  assert.deepEqual(trial(15, n => make(n, { noise: 45, grad: .5 })).wrong, []);
  assert.deepEqual(trial(15, n => make(n, { slant: .1, noise: 15 })).wrong, []);
});
test("a hidden lower number is never replaced by the pulse", () => assert.equal(trial(15, n => cover(make(n), 140, 262)).none, 15));
test("an empty screen gives nothing", () => assert.equal(readSegments(make([], { noise: 40 }), W, H), null));
test("impossible numbers are refused", () => { assert.ok(plausibleBP([128, 84, 76])); assert.ok(!plausibleBP([84, 128, 76])); assert.ok(!plausibleBP([128, 124])); });
