/* Cala House Massing 03 — house-wide roof and facade planning.
   Rendering only: no history, save, terrain, placement or hit-test mutations.
   Every placed unit remains an individually selectable block.
*/
(function(){
'use strict';
const oldRebuild=rebuild;
let cache=new WeakMap();
rebuild=function(...args){cache=new WeakMap();return oldRebuild.apply(this,args);};
const N=(t,u,v,h=0)=>adjacentBlock(t,u,v,h);
const sides=[[0,-1],[1,0],[0,1],[-1,0]];
const lerp=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
const pos=(q,u,v)=>lerp(lerp(q[0],q[1],u),lerp(q[3],q[2],u),v);
const cut=(q,l,t,r,b)=>[pos(q,l,t),pos(q,r,t),pos(q,r,b),pos(q,l,b)];
function stroke(g,p,c,w){g.beginPath();p.forEach((v,i)=>i?g.lineTo(...v):g.moveTo(...v));g.lineWidth=w;g.strokeStyle=c;g.stroke();}
function face(g,q,c){poly(g,q,c);}
function coord(t){
 const det=-.4432;
 return [Math.round((-.52*t.x-.48*t.z)/det),Math.round((-.23*t.x+.64*t.z)/det)];
}
function hash(t){const [u,v]=coord(t);return Math.abs((u*73856093^v*19349663)|0);}
function top(t){return !N(t,0,0,1);}
function plan(seed){
 const members=[],queue=[seed],seen=new Set([seed]);
 for(let i=0;i<queue.length&&i<1200;i++){
  const t=queue[i];members.push(t);
  for(const [u,v] of sides.concat([[0,0]])){
   for(const h of (u||v?[0]:[-1,1])){
    const b=N(t,u,v,h);
    if(b&&!seen.has(b)){seen.add(b);queue.push(b);}
   }
  }
 }
 const ground=members.filter(t=>(t.level||0)===0);
 const origin=ground[0]||members.reduce((a,b)=>a.h<b.h?a:b);
 const palette=[
  {plaster:'#e8d2b2',side:'#c9aa8b',trim:'#f0dfc6',stone:'#b8a084'},
  {plaster:'#e5c8a4',side:'#c3a180',trim:'#f6e1bf',stone:'#b9a081'},
  {plaster:'#eee0c7',side:'#cbb398',trim:'#fae9d0',stone:'#c3ad8f'},
  {plaster:'#dfc5a5',side:'#b99a7d',trim:'#f0dabb',stone:'#b8a185'}
 ][hash(origin)%4];
 const eligible=ground.flatMap(t=>sides.slice(0,2).filter(([u,v])=>!N(t,u,v)).map(([u,v])=>({t,u,v})));
 // One principal entrance per connected residence, preferably on its long
 // visible street frontage. Do not repeat a door on every unit.
 function frontageScore(e){
  let run=0;
  for(const d of [-1,1]){let at=e.t;for(let i=0;i<16;i++){
   const b=N(at,e.v?d:0,e.u?d:0);
   if(!b||N(b,e.u,e.v))break;run++;at=b;
  }}
  return run;
 }
 eligible.sort((a,b)=>frontageScore(b)-frontageScore(a)||((a.u===0)?-1:1)||hash(a.t)-hash(b.t));
 const entrance=eligible[Math.floor(Math.min(eligible.length-1,Math.max(0,Math.floor(eligible.length/3))))]||null;
 // Roof runs are planned across the entire same-height top footprint.
 const roofs=new Map();const unvisited=new Set(members.filter(top));
 for(const first of [...unvisited]){
  if(!unvisited.has(first))continue;
  const tiles=[first],set=new Set([first]);unvisited.delete(first);
  for(let i=0;i<tiles.length;i++){
   for(const [u,v] of sides){
    const b=N(tiles[i],u,v);
    if(b&&top(b)&&unvisited.has(b)){unvisited.delete(b);set.add(b);tiles.push(b);}
   }
  }
  const coords=tiles.map(coord),spanU=Math.max(...coords.map(c=>c[0]))-Math.min(...coords.map(c=>c[0]));
  const spanV=Math.max(...coords.map(c=>c[1]))-Math.min(...coords.map(c=>c[1]));
  const alongU=spanU>=spanV;
  for(const t of tiles)roofs.set(t,{alongU,set});
 }
 const result={members,entrance,palette,roofs,ground:new Set(ground)};
 for(const t of members)cache.set(t,result);
 return result;
}
function get(t){return cache.get(t)||plan(t);}
function opening(g,q,kind,p){
 if(kind==='blank')return;
 const door=kind==='door',upper=kind==='upper';
 const l=door?.30:upper?.37:.32,r=door?.70:upper?.63:.68;
 const tt=door?.22:upper?.37:.30,bb=door?.96:upper?.62:.71;
 face(g,cut(q,l-.035,tt-.032,r+.035,bb+.028),p.stone);
 face(g,cut(q,l,tt,r,bb),'#5d473b');
 if(door){
  const crown=[];
  for(let i=0;i<=12;i++){const u=l+(r-l)*i/12;const n=(u-(l+r)/2)/((r-l)/2);
   crown.push(pos(q,u,tt-.10*Math.sqrt(Math.max(0,1-n*n))));
  }
  face(g,[...crown,pos(q,r,bb),pos(q,l,bb)],'#644332');
  stroke(g,crown,p.trim,.032);
  stroke(g,[pos(q,.5,tt+.03),pos(q,.5,bb)],'#b88d62',.015);
  stroke(g,[pos(q,l-.065,.96),pos(q,r+.065,.96)],p.trim,.045);
 }else{
  face(g,cut(q,l+.04,tt+.04,r-.04,bb-.04),upper?'#423a34':'#4d413a');
  stroke(g,[pos(q,l-.045,bb+.025),pos(q,r+.045,bb+.025)],p.trim,.036);
  if(!upper)stroke(g,[pos(q,.5,tt+.06),pos(q,.5,bb-.06)],'#a2876e',.015);
 }
}
function wall(g,t,gm,side,model){
 const [a,b,du,dv,shade]=side;
 if(N(t,du,dv))return null;
 const q=[gm.top[a],gm.top[b],gm.bottom[b],gm.bottom[a]];
 const p=model.palette;
 face(g,q,shade?p.side:p.plaster);
 paintedPlane(g,t.level?'upper-bay':'plaster',q,.28);
 face(g,q,'rgba(190,136,91,.045)');
 const entry=model.entrance&&model.entrance.t===t&&model.entrance.u===du&&model.entrance.v===dv;
 const n=hash(t),level=t.level||0;
 let kind=entry?'door':level?'upper':(n%5===0?'blank':'window');
 // Long faces have some blank masonry bays; a residence has one primary door.
 if(level&&n%4===0)kind='blank';
 opening(g,q,kind,p);
 // Continuous floor string-course, subtly distinguished from the roof cornice.
 if(level>0)stroke(g,[pos(q,0,.975),pos(q,1,.975)],'#ac8f73',.025);
 else stroke(g,[pos(q,0,.95),pos(q,1,.95)],'#c4a889',.032);
 if(top(t)){
  stroke(g,[pos(q,0,.065),pos(q,1,.065)],'#8e745e',.055);
  stroke(g,[pos(q,0,.045),pos(q,1,.045)],p.trim,.022);
 }
 // External corners are expressed only at ends of a facade run.
 const before=du===0?N(t,-1,0):N(t,0,-1);
 if(!before||N(before,du,dv))stroke(g,[pos(q,.025,.10),pos(q,.025,.92)],p.stone,.026);
 return {t,type:'side',du,dv,points:q};
}
function roof(g,t,gm,model){
 if(!top(t))return;
 const entry=model.roofs.get(t);
 if(!entry)return;
 const along=entry.alongU,point=gm.point,pal=blockPalette(t),rise=.15;
 const ridge=along?
 [point(0,.5,blockHeight+rise),point(1,.5,blockHeight+rise)]:
 [point(.5,0,blockHeight+rise),point(.5,1,blockHeight+rise)];
 const [a,b,c,d]=gm.top,[r0,r1]=ridge;
 const planeA=along?[a,b,r1,r0]:[a,d,r1,r0];
 const planeB=along?[r0,r1,c,d]:[r0,r1,c,b];
 face(g,planeA,'#c57851');face(g,planeB,'#a95e41');
 paintedPlane(g,'tiles',planeA,.72);paintedPlane(g,'tiles',planeB,.57);
 for(let i=1;i<=5;i++){
  const u=i/6;
  const p=along?
   [point(u,0,blockHeight),point(u,.5,blockHeight+rise),point(u,1,blockHeight)]:
   [point(0,u,blockHeight),point(.5,u,blockHeight+rise),point(1,u,blockHeight)];
  stroke(g,p,'rgba(112,57,39,.17)',.008);
 }
 stroke(g,ridge,pal.ridge,.034);
 for(const [e1,e2,du,dv] of [[a,b,0,-1],[b,c,1,0],[c,d,0,1],[d,a,-1,0]]){
  const neighbor=N(t,du,dv);
  if(!neighbor)stroke(g,[e1,e2],pal.roofDark,.032);
  else if(!entry.set.has(neighbor))stroke(g,[e1,e2],'rgba(74,51,42,.55)',.045);
 }
 // Gables appear only at the actual ends of the whole roof run.
 const ends=along?[[a,r0,d,-1,0],[b,r1,c,1,0]]:
 [[a,r0,b,0,-1],[d,r1,c,0,1]];
 for(const [p0,p1,p2,du,dv] of ends)if(!entry.set.has(N(t,du,dv)))
  stroke(g,[p0,p1,p2],pal.roofDark,.024);
}
renderBlock=function(g,t){
 const gm=blockGeometry(t),model=get(t),pal=blockPalette(t),faces=[];
 if(blockSupport(t).kind==='arcade')drawArcade(g,t,gm.point,pal);
 for(const s of [[0,1,0,-1,false],[1,2,1,0,true]]){
  const f=wall(g,t,gm,s,model);if(f)faces.push(f);
 }
 if(top(t)){roof(g,t,gm,model);faces.push({t,type:'top',points:gm.top});}
 if((t.level||0)===0){
  for(const [a,b,du,dv] of [[0,1,0,-1],[1,2,1,0]]){
   if(N(t,du,dv))continue;
   const q=[gm.bottom[a],gm.bottom[b],gm.point(b===1?1:1,0,-.13),gm.point(0,0,-.13)];
   // Foundational stone is only exterior, at the common ground datum.
   stroke(g,[gm.bottom[a],gm.bottom[b]],model.palette.stone,.037);
  }
 }
 return faces;
};
window.CalaMassing03={version:'03',analyze(t){
 const m=get(t);return {size:m.members.length,entrance:m.entrance?.t.id||null,
 roofAxis:m.roofs.get(t)?.alongU?'u':'v'};
}};
console.info('Cala House Massing 03 loaded');
})();