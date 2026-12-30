/* 曲輪の中を通る川の筋を、城の外の際に沿わせて曲げ直す（土地の元 ba/s_<城>.json の「川」の点だけを直す）。縄張りを添えた元（awaseru.py の出来上がり）に掛ける。
   node tools/chizu2/nawa/kawa_yoke.cjs <元の ba> <出す先> [城,…]     城を書かなければ kawa.json の城。直す川の無い城は書き出さない（もう一度掛けても変わらない）
   kawa.json の「曲げる」は城の外へ曲げる城。「始める」は、城の堀から出てすぐまた堀へ戻る弧のある小川を、書いた所（城の中）から始めて、弧を除く城
   今の川筋を曲げたもので、当時の川筋を調べたものではない。平城で水堀のある城は、堀が川を受ける（src/battle/jitsu/nawagata.js 川を堀へ）ので、ここでは直さない */
const path=require('path'),fs=require('fs'),os=require('os'),esbuild=require('esbuild');
const 木=path.resolve(__dirname,'../../..'),置=path.resolve(process.argv[2]),先=path.resolve(process.argv[3]),帳=JSON.parse(fs.readFileSync(path.join(__dirname,'kawa.json'),'utf8')), 城ら=process.argv[4]?process.argv[4].split(','):[...帳.曲げる,...Object.keys(帳.始める)];
/* 小川を [x,y] から始める。いちばん近い辺の上の所を頭にして、それより上の点を除く（水の位は、辺の上で割り振る） */
const 始める=(r,[x,y])=>{ let 良=null; for(let i=0;i+1<r.点.length;i++){ const a=r.点[i],b=r.点[i+1],dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1))),d=Math.hypot(a[0]+dx*t-x,a[1]+dy*t-y); if(!良||d<良.d) 良={d,i,t}; }
  const a=r.点[良.i],b=r.点[良.i+1]; if(良.i===0&&良.t<0.02) return null; return {...r,点:[[0,1,2].map((q)=>+(a[q]+(b[q]-a[q])*良.t).toFixed(q===2?1:0)),...r.点.slice(良.i+1)]}; };
const 束=path.join(os.tmpdir(),`ky_${process.pid}.cjs`);
const 門前=95;      // 門の先の広場（寄せ手が門を攻める所）も、川を通さない
esbuild.buildSync({stdin:{contents:`export * from "./src/battle/castleMap.js"; export { FIELD, setFieldKind, setFieldSeed } from "./src/battle/field.js";
export { 城の野を組む } from "./src/battle/jitsu/shiroba.js"; export { initState } from "./src/core/state.js"; export { 縄張りを引く } from "./src/data/nawabari.js"; export { 軸から, 隔 } from "./src/battle/kuruwa.js";`,resolveDir:木},bundle:true,platform:'node',format:'cjs',outfile:束,logLevel:'error',loader:{'.jsx':'jsx'}});
const A=require(束); fs.rmSync(束); fs.mkdirSync(先,{recursive:true});
for(const id of 城ら){ const 始=帳.始める[id]; if(始){ const 元=JSON.parse(fs.readFileSync(path.join(置,`s_${id}.json`),'utf8')); let 直=0; 元.川=元.川.map((r)=>{ const q=始[r.名]&&始める(r,始[r.名]); if(!q) return r; 直++; return q; }); console.log(id,直?`小川を城の中から始めた ${Object.keys(始)}`:'直す川なし'); if(直) fs.writeFileSync(path.join(先,`s_${id}.json`),JSON.stringify(元)); }
  if(!帳.曲げる.includes(id)) continue;
  const s=A.initState('oda'),castle=s.castles.find((x)=>x.id===id); A.setFieldSeed('nagoya',id); A.setFieldKind('街道');
  const 元=JSON.parse(fs.readFileSync(path.join(置,`s_${id}.json`),'utf8')),m=A.layoutCastleField(A.buildCastleMap(castle,A.縄張りを引く(id,元)),{広く:true,城id:id,実:(m,r,開)=>A.城の野を組む(m,元,r,開)}), 実=m.実の地.場.実, 野=実.野, 外=m.layers[0].形;
  if(!外){ console.log(id,castle.name,'縄の無い（四角のままの）城なので、川は曲げない'); A.setBattleMap(null); continue; }
  const 堀=Math.max(0,...((m.堀輪||[]).filter((R)=>R&&R.幅).map((R)=>R.幅))), cx=m.cx+野.x0, cy=m.cy+野.y0;
  /* 城の外の際からの隔たり。外の輪の塀と、門の前の枡形（出っ張り）を含める */
  const 門=m.layers[0].gates.map((g)=>({g,名:g.key,大:g.大手,u:A.gateOpenU(g)}));
  const 隔て=(X,Y)=>{ const x=X-cx,y=Y-cy; let d=A.隔(外,x,y); for(const {g} of 門){ const a=A.軸から(g.軸,g.off,g.軸.half),b=A.軸から(g.軸,g.off,g.軸.half+g.masu+m.t*2+門前),dx=b.x-a.x,dy=b.y-a.y,L=Math.hypot(dx,dy)||1,ux=dx/L,uy=dy/L,q=(x-a.x)*ux+(y-a.y)*uy,p=Math.abs((x-a.x)*uy-(y-a.y)*ux)-Math.max(g.w*1.5,70); d=Math.min(d,Math.hypot(Math.max(0,p),Math.max(0,-q,q-L))+Math.min(0,Math.max(p,-q,q-L))); } return d; };
  let 直=0; const 報=[];
  元.川=元.川.map((r)=>{ const R=Math.max(堀,18)+r.幅/2+26, P=[]; r.点.forEach((a,i)=>{const b=r.点[i+1];P.push(a);if(b){const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/18);for(let k=1;k<n;k++)P.push(a.map((v,q)=>v+(b[q]-v)*k/n));}});
    const d=P.map((p)=>隔て(p[0],p[1])); if(!d.some((v)=>v<Math.max(6,堀*0.6))) return r;
    /* 際より内に入る走りを、際に沿う道に取り替える */
    const 出=[]; let i=0; while(i<P.length){ if(d[i]>=R){出.push(P[i]);i++;continue;} let j=i;while(j<P.length&&d[j]<R)j++; const 頭=i>0?P[i-1]:null,尾=j<P.length?P[j]:null; const 最=Math.min(...d.slice(i,j)); if(最>=Math.max(6,堀*0.6)){for(let k=i;k<j;k++)出.push(P[k]);i=j;continue;}
      if(!頭||!尾){ 報.push(`${r.名} は城の中で尽きる（${頭?'下':'上'}を断つ）`); i=j; continue; }
      const 勾=(x,y)=>{const e=3,gx=隔て(x+e,y)-隔て(x-e,y),gy=隔て(x,y+e)-隔て(x,y-e),L=Math.hypot(gx,gy)||1;return[gx/L,gy/L];};
      const 回=(向)=>{ let x=頭[0],y=頭[1],Q=[],L=0; for(let k=0;k<900;k++){ const[gx,gy]=勾(x,y); let nx=x-gy*向*16+gx*(R-隔て(x,y))*0.5,ny=y+gx*向*16+gy*(R-隔て(x,y))*0.5; L+=Math.hypot(nx-x,ny-y); x=nx;y=ny; Q.push([x,y]); if(k>2&&Math.hypot(x-尾[0],y-尾[1])<22) return{Q,L}; } return null; };
      const A1=回(1),A2=回(-1),候=[A1,A2].filter(Boolean).map((q)=>{ let 罰=1; for(const {g,u,大} of 門){const o=A.軸から(g.軸,u,g.軸.half+g.masu+m.t*2+30); if(q.Q.some(([x,y])=>Math.hypot(x-cx-o.x,y-cy-o.y)<70)) 罰+=大?0.9:0.35;} return{...q,費:q.L*罰,罰};}).sort((a,b)=>a.費-b.費);
      if(!候.length){ 報.push(`${r.名} の回り道が見つからない`); for(let k=i;k<j;k++)出.push(P[k]); i=j; continue; }
      const 良=候[0]; 報.push(`${r.名}（幅${r.幅}）城の際に沿わせる ${Math.round(良.L)}歩（もう一方 ${候[1]?Math.round(候[1].L):'-'}）、門の前を通る重み ${良.罰.toFixed(2)}`); 良.Q.forEach(([x,y],k)=>出.push([x,y,頭[2]+(尾[2]-頭[2])*(k+1)/(良.Q.length+1)])); i=j; 直++; }
    /* 点を間引く（元と同じくらいの粗さ）と、角を少し丸める */
    let Q=出; for(let q=0;q<3;q++)Q=Q.map((p,k)=>k&&k<Q.length-1?p.map((v,n)=>(Q[k-1][n]+2*v+Q[k+1][n])/4):p); const T=[Q[0]]; for(let k=1;k<Q.length-1;k++){const a=T[T.length-1],近=隔て(Q[k][0],Q[k][1])<R+260;if(Math.hypot(Q[k][0]-a[0],Q[k][1]-a[1])>=(近?46:170))T.push(Q[k]);} T.push(Q[Q.length-1]);
    return {...r,点:T.map((p)=>[Math.round(p[0]),Math.round(p[1]),+p[2].toFixed(1)])}; });
  console.log(id,castle.name,'堀',堀,報.join('／')||'直す川なし'); if(報.length) fs.writeFileSync(path.join(先,`s_${id}.json`),JSON.stringify(元)); A.setBattleMap(null); }
