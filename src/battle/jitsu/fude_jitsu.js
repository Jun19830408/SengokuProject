/* 実際の土地の盤（chikei_jitsu.js）の筆。fude.js の筆に差し替えを当てて作る。いまの盤の筆には触れない。
   違うのは、霞の距離（十キロ先の山まで見せる）、木と野の色、遠い森を梢の敷き詰めで見せること、盤の外を実際の標高の面の向きで描くこと。直す所が見つからなければ、ここで止まる */
import * as 元 from "./fude.js";

const 替ら = [
  /* 空と霞の境を遠くへ（盤の外の山が、近くで霞に溶けないように） */
  [`smoothstep(2500.,6500.,d)*.75`, `smoothstep(max(7000.,.30*u_haze),max(20000.,.46*u_haze),d)*.60`],
  /* 林の色と光（遠い森は、木を立てずに梢の敷き詰めで見せる） */
  [`float 陰(vec4 k,float 凹){`, `/* 梢の敷き詰め。樹冠一つずつの丸み（xy）・高さ（z）・木ごとの違い（w） */
vec4 梢(vec2 p,float w){vec2 q=p/w,c=floor(q);float t=-1.;vec3 r=vec3(0.,0.,.5);for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=c+vec2(float(i),float(j));vec3 h=fract(sin(vec3(dot(g,vec2(127.1,311.7)),dot(g,vec2(269.5,183.3)),dot(g,vec2(419.2,371.9))))*43758.5453);vec2 d=q-(g+.5+(h.xy-.5)*.7);float R=.55+h.z*.35,k=(1.-dot(d,d)/(R*R))*(.75+.45*h.x);if(k>t){t=k;r=vec3(d/R,h.z);}}return vec4(r.xy,max(t,0.),r.z);}
/* 林の色と光。n … 地の面の向き、凹 … 尾根と谷 */
vec3 林の色(vec2 p,vec3 n,float s,float 凹,float 丸){
#ifdef SOTO
vec4 u=梢(mat2(.80,.60,-.60,.80)*p,21.),U=textureLod(u_noise,p/260.+.53,0.)*.55+textureLod(u_noise,mat2(.71,-.71,.71,.71)*p/163.+.21,0.)*.45;U=vec4((U.rg-.5)*3.2,U.b,U.a);
#else
vec4 u=梢(p,9.5),U=梢(p+37.,31.);
#endif
vec4 b=textureLod(u_noise,p/233.+.37,0.),e=textureLod(u_noise,p/911.+.13,0.);
#ifdef SOTO
u.xy=mat2(.80,-.60,.60,.80)*u.xy;丸*=.66;
#endif
vec3 m=normalize(n+(vec3(u.x,.15,u.y)*.55+vec3(U.x,0.,U.y)*.62)*丸);vec3 c=mix(vec3(.029,.050,.020),vec3(.068,.094,.034),clamp(
#ifdef SOTO
u.w*.20+U.w*.16+.12
#else
u.w*.62
#endif
+(b.r-.5)*.5+(e.g-.5)*.45+.12,0.,1.));float 杉=smoothstep(.49,.60,textureLod(u_noise,p/430.+.31,0.).g*.6+textureLod(u_noise,p/170.+.7,0.).r*.4);c=mix(c,vec3(.020,.035,.019)*(.75+.5*u.w)*1.35,杉*.65);c=mix(c,c*vec3(1.18,1.02,.80),smoothstep(.52,.72,e.r));float a=mix(1.,.44+.34*u.z+.34*U.z,丸)*mix(.62,1.18,凹);return c*(SUNC*max(dot(m,u_sun)*.94+.06,0.)*s*mix(.72,1.08,凹)+天(m,a));}
float 陰(vec4 k,float 凹){`],
  /* 木の陰を明るめに */
  [`天(n,ao*ao*.85+.02);o=vec4(調(霞(c*L*.92,p)),al);`, `天(n,ao*mix(.45,1.,ao)*1.15+.07);o=vec4(調(霞(c*L*.92,p)),al);`],
  /* 霞は九キロから先で濃くし、地の端を空に溶かす。目が高く引いたとき（u_haze を延ばす）は、霞の始まりも盤の向こうの縁まで遠ざける（引いた盤が霞に埋もれないように） */
  [`float k=1.-exp(-pow(d/u_haze,1.25));`, `float k=1.-exp(-pow(d/u_haze,1.25));k=mix(k,1.05,smoothstep(max(9000.,.345*u_haze),max(24000.,.50*u_haze),d));`],
  [`return vec4(h,k*.95);`, `h=mix(h,vec3(.50,.70,.90),smoothstep(max(6000.,.28*u_haze),max(23000.,.49*u_haze),d));return vec4(h,min(1.,k*.95));`],
  [`mix(vec3(1.),g3,.30+.55*textureLod(u_noise,p/1900.,0.).g)`, `mix(vec3(1.),g3,.10+.30*textureLod(u_noise,p/1900.,0.).g)`],
  /* 日の光を白めに */
  [`SUNC=vec3(4.05,3.35,2.30)`, `SUNC=vec3(3.70,3.28,2.58)`],
  [`x=mix(vec3(g),x,1.10)`, `x=mix(vec3(g),x,1.02)`],
  /* 木は、立っている地の面の向きで明るさを替える（日向の斜面と日陰の斜面を分ける） */
  [`u_take[8];uniform float u_hw[8];`, `u_take[8];uniform float u_hw[8];
#ifndef HIKAGE
uniform sampler2D u_nrm;uniform float u_st;uniform vec2 u_f;flat out vec2 坂;
#endif
`],
  [`移=移る;{float q=clamp(p,.05,1.25)`, `{vec4 z=textureLod(u_nrm,(clamp(b.xz,vec2(0.),u_f)/u_st+.5)/vec2(textureSize(u_nrm,0)),1.);vec3 g=normalize(z.xyz*2.-1.);坂=vec2(clamp(dot(g,u_sun)/max(u_sun.y,.2),0.,1.7),z.w);}
移=移る;{float q=clamp(p,.05,1.25)`],
  [`flat in float 移;in float hh,立;out vec4 o;`, `flat in float 移;flat in vec2 坂;in float hh,立;out vec4 o;`],
  [`float ao=e.z;float s=影(p,.55+hh*.012);`, `float ao=e.z*mix(.62,1.08,坂.y);float s=影(p,.55+hh*.012)*mix(1.,坂.x,.80)*mix(.72,1.10,坂.y);`],
  /* 木の色。今の衛星の画に寄せて、青みを抑え、木ごとの違いを広げる */
  [`mix(vec3(.72,.84,.84),vec3(1.30,1.18,.92),u.y)`, `mix(vec3(.74,.82,.86),vec3(1.12,1.08,.94),u.y)`],
  [`pow(u_ma.x/max(D,1.),1.35)`, `pow(u_ma.x/max(D,1.),2.0)`],
  /* 遠くでは、間引いて残した木を、幅も丈も大きめに描く（引いた眺めでも、林と一本立ちの木が「木」と分かるように。u_ma.z … 幅の頭打ち） */
  [`広=f>=1.?1.:mix(1.,min(1.75,inversesqrt(f)),.8);`, `広=f>=1.?1.:mix(1.,min(u_ma.z,inversesqrt(f)),.8),高=1.+(広-1.)*.55*smoothstep(1500.,5000.,D);`],
  [`float w=u_hw[k]*広;h*=s;`, `float w=u_hw[k]*広/高;h*=s*高;`],
  /* 道。幅が狭いので、縁の揺らぎを小さくする（大きいままだと、道が点線のように途切れて見える） */
  [`float e=d+(a.r-.5)*15.+(b.g-.5)*13.;float 土=1.-smoothstep(-15.,9.,e);`, `float e=d+(a.r-.5)*6.+(b.g-.5)*5.;float 土=1.-smoothstep(-8.,6.,e);`],
  /* 盤の縁で道と村の土を消す */
  [`return vec4(原,1.-smoothstep(-5.,2.,d),`, `float 内=1.-smoothstep(0.,30.,length(max(vec2(0.),max(-p,p-u_f))));原*=内;return vec4(原,(1.-smoothstep(-2.4,1.6,d))*内,`],
  /* 川底は水の色にする（遠くでは地の網が粗くなり、細い川の水面が地の下に隠れて途切れるため） */
  [`c=mix(c,vec3(.13,.125,.085),w.y)`, `c=mix(c,vec3(.074,.104,.112),w.y)`],
  [`vec3(1.12,1.08,.94),u.y);`, `vec3(1.12,1.08,.94),u.y);{float 灰=dot(c,vec3(.26,.62,.12));float 斑=fract(u.y*7.13+u.z*.37);c=mix(vec3(灰)*vec3(.90,1.,.82),c,.44)*mix(vec3(.80,.90,.92),vec3(1.34,1.20,.84),斑*斑)*(.86+.34*fract(u.y*13.7));}`],
  /* 野と草の色を落ち着かせる */
  [`明=mix(vec3(.225,.265,.055),vec3(.350,.335,.095),clamp(b.r*1.5-.45,0.,1.)*.75+k.y*.35),濃=mix(vec3(.062,.098,.028),vec3(.115,.150,.042),clamp(a.g*1.3-.15,0.,1.));`, `明=mix(vec3(.150,.185,.060),vec3(.265,.235,.110),clamp(b.r*1.5-.45,0.,1.)*.75+k.y*.35),濃=mix(vec3(.052,.080,.030),vec3(.095,.122,.044),clamp(a.g*1.3-.15,0.,1.));`],
  [`clamp(k.z*1.02+k.w*.38,0.,.95)`, `clamp(k.z*1.02+k.w*.55,0.,.95)`],
  [`clamp(k.z*.80+k.w*.30,0.,.88)`, `clamp(k.z*.80+k.w*.50,0.,.88)`],
  /* 河原。広い川だけ小石の原を広げる */
  [`原=(1.-smoothstep(5.,20.,d+(a.r-.5)*22.+(b.g-.5)*16.));`, `原=max((1.-smoothstep(1.,7.,d+(a.r-.5)*9.+(b.g-.5)*7.))*.40,smoothstep(.25,.60,m.g+(a.r-.5)*.5+(b.g-.5)*.6));`],
  [`smoothstep(.15,.8,m.g+(a.g-.5)*.4),村`, `0.,村`],
  /* 水に映る空 */
  [`+空色(r)*f*mix(.75,1.,s)`, `+空色(r)*f*mix(.55,.75,s)`],
  [`瀬*.55);`, `瀬*.30);`],
  /* 遠い森の地に、梢の色を焼き込む */
  [`vec3 L=SUNC*max(dot(n,u_sun),0.)*s+天(n,ao);o=vec4(c.rgb*L*.55,c.a);}`, `vec3 L=SUNC*max(dot(n,u_sun),0.)*s+天(n,ao);c.rgb*=L;
#ifdef TOOKU
float 森=smoothstep(.25,.75,k.z);if(森>0.)c=mix(c,vec4(林の色(p,n,1.,f.w,1.),0.),森);
#endif
#ifdef UMI
{float 海=smoothstep(.10,.32,textureLod(u_wt,(p-u_wr.xy)/u_wr.zw,0.).b)*(1.-smoothstep(-1.5,.5,67.-textureLod(u_m2,p/u_f,0.).r*96.));c=mix(c,vec4(.123,.175,.132,0.),海);}
#endif
o=vec4(c.rgb*.55,c.a);}`],
  /* 遠くから見る地（盤ぜんぶの一枚と、盤の外）では、草の細かい斑を弱める（数十歩ごとの同じ模様が、編み目のように並んで見えるため） */
  [`uniform sampler2D u_noise,u_m1,u_m2`, `
#ifdef TOOKU
#define FU .22
#else
#define FU 1.
#endif
uniform sampler2D u_noise,u_m1,u_m2`],
  [`g*=mix(1.,.60,smoothstep(.50,.66,e.r)*.75*(.45+1.1*広.r));`, `g*=mix(1.,.60,smoothstep(.50,.66,e.r)*.75*(.45+1.1*広.r)*FU);`],
  [`*.45*(1.-斜));`, `*.45*(1.-斜)*FU);`],
  [`mix(vec3(1.),g2,.70)`, `mix(vec3(1.),g2,.70*FU)`],
];
/* 一枚だけに当てるもの */
const 一枚 = {
  焼面: [[`in vec2 p;out vec4 o;`, `in vec2 p;out vec4 o;
#ifdef UMI
uniform sampler2D u_wt;uniform vec4 u_wr;
#endif
`]],
  /* 引いた眺めでは、家を大きめに描く（一画素に縮むと、集落が点にしか見えないため）。寄 … 家の芯からの隔たり（二百五十六分の一歩。家でないものは〇）、u_px … 焦点までの画素 */
  建頂: [[`void main(){v=a;n=b;k=c;gl_Position=u_vp*vec4(a,1.);}`, `
#ifdef TOOMI
layout(location=3) in vec3 寄;uniform vec3 u_cam;uniform float u_px;
#endif
void main(){v=a;n=b;k=c;vec3 A=a;
#ifdef TOOMI
A+=寄*(.00488*clamp((distance(a,u_cam)/u_px-2.)/7.,0.,1.));v=A;
#endif
gl_Position=u_vp*vec4(A,1.);}`]],
  /* 遠い地は、森の所だけ梢の高さまで持ち上げる（近くは木を一本ずつ立てるので、持ち上げない）。u_ki … 木を間引き始める隔たり */
  地頂: [[`layout(location=0) in vec2 g;`, `
#ifdef KOZUE
uniform sampler2D u_m1;uniform float u_ki;
#endif
layout(location=0) in vec2 g;`], [`p=min(p,u_f);v=vec3(p.x,高(p),p.y);gl_Position=u_vp*vec4(v,1.);}`, `p=min(p,u_f);v=vec3(p.x,高(p),p.y);
#ifdef KOZUE
v.y+=13.*smoothstep(.35,.85,textureLod(u_m1,p/u_f,0.).g)*smoothstep(.62*u_ki,1.3*u_ki,D);
#endif
gl_Position=u_vp*vec4(v,1.);}`]],
  /* 近くを細かく焼いた一枚は、遠ざかるほど薄くする（遠くでは、梢の敷き詰めを焼き込んだ盤ぜんぶの一枚に替わる） */
  地面: [[`uniform sampler2D u_b0,`, `uniform float u_ki;
#ifdef TOOMI
uniform sampler2D u_m1,u_m2;uniform vec2 u_f;uniform float u_px;
#ifdef UMI
uniform sampler2D u_wt;uniform vec4 u_wr;
#endif
#endif
uniform sampler2D u_b0,`],
    /* 引いた眺めでは、川と道に、画素およそ二つぶんの幅を持たせる（細い線は、縮めると地の色に溶けて見えなくなるため）。道の図・川の図は縁からの隔たりなので、そのぶん外へ広げて塗る */
    [`c=mix(c,c0,k);`, `c=mix(c,c0,k);
#ifdef TOOMI
{float 歩=distance(v,u_cam)/u_px,及=smoothstep(1.4,3.4,歩);if(及>0.){vec2 z=67.-vec2(textureLod(u_m1,p/u_f,0.).r,textureLod(u_m2,p/u_f,0.).r)*96.;
float 川=(1.-smoothstep(-.6,.6,(z.y-clamp(歩*.9-3.,0.,15.))/歩))*及,道=(1.-smoothstep(-.6,.6,(z.x-clamp(歩*.70-2.,0.,12.))/歩))*及;
#ifdef UMI
川*=1.-smoothstep(.02,.22,textureLod(u_wt,(p-u_wr.xy)/u_wr.zw,0.).b);
#endif
c=mix(c,vec4(mix(vec3(.170,.245,.275),vec3(.600,.610,.520),smoothstep(.25,.95,textureLod(u_m2,p/u_f,0.).b))*.55,0.),川*.92);c=mix(c,vec4(vec3(.86,.70,.45)*.55,1.),道*.82);}}
#endif`], [`float k=smoothstep(0.,.05,min(e.x,e.y));`, `float k=smoothstep(0.,.05,min(e.x,e.y))*(1.-smoothstep(.75*u_ki,1.3*u_ki,distance(v,u_cam)));`]],
  /* 海と湖の水面（幅の値が大きい板）。透かさずに塗り、縁を印で切る。盤の内は岸からの隔たり（乙の赤）、外は水の印（外の田の絵の青。chikei_jitsu.js） */
  水面: [[`float al=(1.-smoothstep(.93,1.03,`, `c=mix(c,vec3(.56,.58,.50)*(.35+.65*s),smoothstep(.42,.90,q.z+(n2.g-.5)*.5*(1.-abs(q.z*2.-1.)))*(.42+.26*smoothstep(.35,.75,n2.b*.5+n3.g*.5)));      /* 瀬（浅さ〇.四五から）は、砂利の底が透けて明るい */
float al=(1.-smoothstep(.93,1.03,`], [`uniform sampler2D u_noise;uniform float u_t;void main(){`, `uniform sampler2D u_noise,u_m2;uniform float u_t;uniform vec2 u_f;
#ifdef UMI
uniform sampler2D u_wt;uniform vec4 u_wr;
#endif
void main(){`],
    [`o=vec4(調(霞(c,v))*al,al);}`, `if(q.w>1e5){vec2 域=min(v.xz,u_f-v.xz);al=1.;if(min(域.x,域.y)>0.)al=1.-smoothstep(-.9,.9,67.-textureLod(u_m2,v.xz/u_f,0.).r*96.);
#ifdef UMI
else al=smoothstep(.46,.54,textureLod(u_wt,(v.xz-u_wr.xy)/u_wr.zw,0.).b);
#endif
}
o=vec4(調(霞(c,v))*al,al);}`]],
  /* 盤の外。実際の標高から起こした面の向きと森の絵（外画）で塗る */
  外面: [[`uniform sampler2D u_h;`, `uniform sampler2D u_wo;uniform vec4 u_wr;
uniform sampler2D u_h;`], [`m.gb=mix(m.gb,vec2(1.,0.),smoothstep(120.,900.,ol));`, `{vec4 揺=textureLod(u_noise,p/173.+.3,0.)-.5;vec2 曲=揺.rg*70.+揺.ba*48.;m.gb=mix(m.gb,vec2(texture(u_wo,(p+曲*smoothstep(0.,160.,ol)-u_wr.xy)/u_wr.zw).b,0.),smoothstep(0.,60.,ol));}`],
    [`void main(){vec2 p=v.xz;vec3 m=normalize(n);vec4 c=地の色(p,m,.5,`, `void main(){vec2 p=v.xz;vec4 外=texture(u_wo,(p-u_wr.xy)/u_wr.zw);vec3 m=vec3(外.x*2.-1.,0.,外.y*2.-1.);m.y=sqrt(max(.05,1.-dot(m.xz,m.xz)));vec4 c=地の色(p,m,外.a,`],
    [`vec4 k=度(p);vec3 L=SUNC*max(dot(m,u_sun),0.)*影(v,.6)+天(m,陰(k,.5));o=vec4(調(霞(c.rgb*L,v)),1.);}`, `vec4 k=度(p);vec3 L=SUNC*max(dot(m,u_sun),0.)*影(v,.6)+天(m,陰(k,外.a));float D=distance(v,u_cam),林=smoothstep(.25,.75,k.z);vec3 g=c.rgb*L;if(林>0.)g=mix(g,林の色(p,m,1.,外.a,1.-smoothstep(
#ifdef SOTO
5000.,14000.
#else
1800.,5200.
#endif
,D)),林);o=vec4(調(霞(g,v)),1.);}`]],
};

export const 実の筆 = (() => { const 出 = { ...元 }, 直す = (名ら, a, b) => { let n = 0; for (const k of 名ら) if (出[k].includes(a)) { 出[k] = 出[k].split(a).join(b); n++; } if (!n) throw new Error("筆の直す所が無い: " + a.slice(0, 60)); };
  const 名ら = Object.keys(出).filter((k) => typeof 出[k] === "string"); for (const [a, b] of 替ら) 直す(名ら, a, b); for (const k of Object.keys(一枚)) for (const [a, b] of 一枚[k]) 直す([k], a, b); return 出; })();
