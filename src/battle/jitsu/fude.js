/* 筆（GLSL）。光・霞・地の色・木・水・家・空・札 */
export const 光 = `uniform vec3 u_sun,u_cam;uniform mat4 u_s0,u_s1;uniform sampler2DShadow u_d0,u_d1;uniform float u_haze;uniform vec2 u_sb;
const vec3 SUNC=vec3(4.05,3.35,2.30),SKYC=vec3(.25,.37,.60),GNDC=vec3(.115,.105,.055);
float 影一(sampler2DShadow d,vec3 q){
#ifdef YAWA
vec2 r=1.25/vec2(textureSize(d,0));float s=0.;for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)s+=textureLod(d,vec3(q.xy+vec2(float(i),float(j))*r,q.z),0.);return s/9.;
#else
return textureLod(d,q,0.);
#endif
}
/* 日が当たるか。近い図の内なら近い図、外なら盤ぜんぶの図 */
float 影(vec3 p,float b){vec4 a=u_s0*vec4(p+u_sun*b,1.);vec3 q=a.xyz*.5+.5;if(all(greaterThan(q.xy,vec2(.004)))&&all(lessThan(q.xy,vec2(.996))))return 影一(u_d0,vec3(q.xy,q.z-u_sb.x));a=u_s1*vec4(p+u_sun*b*2.5,1.);q=a.xyz*.5+.5;if(any(lessThan(q.xy,vec2(.003)))||any(greaterThan(q.xy,vec2(.997))))return 1.;return 影一(u_d1,vec3(q.xy,q.z-u_sb.y));}
vec3 天(vec3 n,float ao){return mix(GNDC,SKYC,.5+.5*n.y)*ao;}
vec3 空色(vec3 d){float h=max(d.y,0.);float s=pow(max(dot(normalize(d.xz+1e-5),normalize(u_sun.xz)),0.),3.);vec3 c=mix(vec3(.40,.62,.86),vec3(.10,.27,.62),smoothstep(0.,.30,h));return mix(c,vec3(1.0,.96,.86),s*.35*exp(-h*5.));}
/* 霞。xyz … 霞の色、w … 掛かる割合 */
vec4 霞の度(vec3 p){vec3 w=p-u_cam;float d=length(w);float k=1.-exp(-pow(d/u_haze,1.25));vec3 v=w/max(d,.001);vec3 h=mix(vec3(.115,.225,.390),vec3(.42,.52,.58),clamp(pow(max(dot(normalize(v.xz+1e-5),normalize(u_sun.xz)),0.),3.)*.45+smoothstep(2500.,6500.,d)*.75,0.,1.));return vec4(h,k*.95);}
vec3 霞(vec3 c,vec3 p){vec4 h=霞の度(p);return mix(c,h.xyz,h.w);}
/* u_me … 陰を持ち上げる強さ（背中越しの眺めだけ。森の中では強める。〇なら何も変わらない）。深い陰ほど強く効き、日なたはほとんど動かない。
   三までなら、濃淡の順が入れ替わらない */
uniform float u_me;
vec3 調(vec3 x){float 暗=dot(x,vec3(.3,.59,.11));x*=1.+u_me*(1.9*exp(-暗/.03)+.5/(1.+暗*暗/.0144));x*=.66;x=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14);x=pow(clamp(x,0.,1.),vec3(1./2.2));float g=dot(x,vec3(.3,.59,.11));x=mix(vec3(g),x,1.10);return clamp(mix(x,x*x*(3.-2.*x),.22),0.,1.);}
`;
/* 高さの絵から、盤の所の高さを引く */
export const 高さ = `uniform sampler2D u_h;uniform float u_st;uniform vec2 u_f;
float 高(vec2 p){vec2 a=clamp(p/u_st,vec2(0.),vec2(textureSize(u_h,0))-1.001);ivec2 i=ivec2(a);vec2 f=a-vec2(i);return mix(mix(texelFetch(u_h,i,0).r,texelFetch(u_h,i+ivec2(1,0),0).r,f.x),mix(texelFetch(u_h,i+ivec2(0,1),0).r,texelFetch(u_h,i+ivec2(1,1),0).r,f.x),f.y);}
vec4 面(vec2 p){return textureLod(u_nrm,(clamp(p,vec2(0.),u_f)/u_st+.5)/vec2(textureSize(u_nrm,0)),0.);}
`;
/* 地の素の色。度 … 土・踏まれた草・森・林、岸 … 河原・水の底・沼・村の土 */
export const 地の素 = `uniform sampler2D u_noise,u_m1,u_m2,u_nrm;uniform float u_road;
vec4 度(vec2 p){vec4 m=textureLod(u_m1,p/u_f,0.);vec2 of=max(vec2(0.),max(-p,p-u_f));float ol=length(of);m.gb=mix(m.gb,vec2(1.,0.),smoothstep(120.,900.,ol));vec4 a=textureLod(u_noise,p/46.,1.),b=textureLod(u_noise,p/233.+.37,0.);float d=67.-m.r*96.;float e=d+(a.r-.5)*15.+(b.g-.5)*13.;float 土=1.-smoothstep(-15.,9.,e);float 踏=1.-smoothstep(2.,58.,d+(b.r-.5)*46.+(a.g-.5)*16.);float q=1.-smoothstep(-10.,200.,ol);土*=q;踏*=q;return vec4(土,踏,m.g,m.b);}
vec4 岸(vec2 p){vec4 m=textureLod(u_m2,p/u_f,0.),a=textureLod(u_noise,p/57.+.19,1.),b=textureLod(u_noise,p/171.+.61,0.);float d=67.-m.r*96.;float 原=(1.-smoothstep(5.,20.,d+(a.r-.5)*22.+(b.g-.5)*16.));float 村=smoothstep(.22,.62,m.b+(a.b-.5)*.55+(b.r-.5)*.25);return vec4(原,1.-smoothstep(-5.,2.,d),smoothstep(.15,.8,m.g+(a.g-.5)*.4),村*step(.02,m.b));}
/* 模様の升目が見えないよう、向きと大きさの違う二枚を、広い斑で入れ替えて使う */
float 替(vec2 p){return smoothstep(.40,.60,textureLod(u_noise,p/1730.+.11,2.).r*.6+textureLod(u_noise,p/690.+.53,2.).g*.4);}
vec4 揺(vec2 p,float w,float o,float l,float k){return mix(textureLod(u_noise,p/w+o,l),textureLod(u_noise,mat2(.62,.78,-.78,.62)*p/(w*1.27)+o*2.3,l),k);}
vec3 草色(vec2 p,vec3 n,vec4 k,float 凹){float kr=替(p);vec4 広=textureLod(u_noise,p/2600.+.27,0.),b=揺(p,233.,.37,0.,kr),c=textureLod(u_noise,p/911.+.13,0.),a=揺(p,61.,.71,1.,kr);float 斜=smoothstep(.0035,.040,1.-n.y);
vec3 明=mix(vec3(.225,.265,.055),vec3(.350,.335,.095),clamp(b.r*1.5-.45,0.,1.)*.75+k.y*.35),濃=mix(vec3(.062,.098,.028),vec3(.115,.150,.042),clamp(a.g*1.3-.15,0.,1.));
vec3 g=mix(明,濃,clamp(斜*.92+(c.g-.5)*1.1+(b.a-.5)*.5+(.5-凹)*.7,0.,1.));vec4 e=揺(p,83.,.21,0.,kr);g*=mix(1.,.60,smoothstep(.50,.66,e.r)*.75*(.45+1.1*広.r));g=mix(g,vec3(.30,.255,.105),smoothstep(.60,.80,e.g+(凹-.5)*.5+(広.g-.5)*.35)*.45*(1.-斜));g*=mix(vec3(.80,.90,.84),vec3(1.12,1.05,.98),smoothstep(.25,.75,広.b*.6+広.a*.4));
#ifdef TOOKU
g=mix(g,vec3(.050,.078,.027)*(.55+.95*a.b)*mix(.8,1.25,b.g),clamp(k.z*1.02+k.w*.38,0.,.95));
#else
g=mix(g,vec3(.042,.044,.020),clamp(k.z*.80+k.w*.30,0.,.88));
#endif
return g;}
/* 色 と 土の度（きめを選ぶのに使う） */
vec4 地の色(vec2 p,vec3 n,float 凹,vec3 g1,vec3 s1,sampler2D 草,sampler2D 土画,vec3 mg,vec3 ms){vec4 k=度(p),w=岸(p);mat2 r1=mat2(.80,.60,-.60,.80),r2=mat2(.28,.96,-.96,.28);
float kr=替(p);vec3 g2=mix(texture(草,r1*p/57.).rgb,texture(草,r2*p/74.).rgb,kr)/mg,g3=mix(texture(草,r2*p/190.).rgb,texture(草,r1*p/241.).rgb,kr)/mg;vec3 g=草色(p,n,k,凹)*g1*mix(vec3(1.),g2,.70)*mix(vec3(1.),g3,.30+.55*textureLod(u_noise,p/1900.,0.).g);g=mix(g,g*vec3(.50,.62,.58)+vec3(.004,.010,.008),w.z);
vec4 nz=texture(u_noise,p/29.);vec3 so=vec3(.475,.372,.240)*s1*mix(vec3(1.),texture(土画,r1*p/47.).rgb/ms,.5)*(.80+.42*texture(u_noise,p/120.).r);
float 緑=smoothstep(.52,.80,nz.b+(1.-k.x)*.45)*.8;float dd=67.-texture(u_m1,p/u_f).r*96.;float c0=abs(dd+u_road*.5);float 轍=exp(-pow((c0-u_road*.20)/2.6,2.))*(.5+.5*nz.a)+exp(-pow((c0-u_road*.05)/2.0,2.))*.5*nz.b;so*=1.-.26*clamp(轍*k.x,0.,1.);so*=mix(1.,.74,smoothstep(.55,.75,texture(u_noise,p/71.).g));
float t=clamp(k.x*(1.-緑*.55*smoothstep(1.,.3,k.x)),0.,1.);t=smoothstep(.12,.78,t+(g1.g-1.)*-.16);
vec3 石=mix(vec3(.44,.42,.36),vec3(.30,.29,.25),nz.b)*s1*(.78+.5*texture(u_noise,p/17.).a);vec3 庭=so*vec3(.86,.88,.90);
vec3 c=mix(g,庭,w.w*.82);c=mix(c,石,w.x*(1.-k.x)*.88);c=mix(c,so,t);c=mix(c,vec3(.13,.125,.085),w.y);return vec4(c,max(t,max(w.w*.82,w.x*.9)));}
float 陰(vec4 k,float 凹){return mix(1.,.42,clamp(k.z*1.05+k.w*.35,0.,1.))*mix(.78,1.12,凹);}
`;
/* 地を先に焼く（盤ぜんぶ・近く）。u_r … 焼く四角（左上 xy、幅、丈） */
export const 焼頂 = `layout(location=0) in vec2 a;uniform vec4 u_r;out vec2 p;void main(){p=u_r.xy+(a*.5+.5)*u_r.zw;gl_Position=vec4(a,0.,1.);}`;
export const 焼面 = 光 + 高さ.replace("vec4 面", "uniform sampler2D u_nrm;vec4 面") + 地の素.replace("u_m2,u_nrm;", "u_m2;") + `in vec2 p;out vec4 o;uniform sampler2D u_grass,u_soil;uniform vec3 u_mg,u_ms;
void main(){vec4 f=面(p);vec3 n=normalize(f.xyz*2.-1.);vec4 c=地の色(p,n,f.w,vec3(1.),vec3(1.),u_grass,u_soil,u_mg,u_ms),nz=texture(u_noise,p/29.);n=normalize(n+vec3(nz.r-.5,0.,nz.g-.5)*.16);vec3 v=vec3(p.x,高(p),p.y);vec4 k=度(p);float s=影(v,.35),ao=陰(k,f.w);
#ifdef TOOKU
s=mix(s,.80,clamp(k.z*1.05,0.,1.));ao=mix(ao,.80,k.z);
#endif
vec3 L=SUNC*max(dot(n,u_sun),0.)*s+天(n,ao);o=vec4(c.rgb*L*.55,c.a);}`;
/* 地（盤の内）。網の頂は高さの絵から起こし、遠くへ行くほど粗い網へ滑らかに移す */
export const 地頂 = 高さ.replace(/vec4 面[^\n]*\n/, "") + `layout(location=0) in vec2 g;layout(location=1) in vec4 q;uniform mat4 u_vp;uniform vec3 u_eye;out vec3 v;
void main(){vec2 p=q.xy+g*q.z,c=min(p,u_f);float D=distance(vec3(c.x,高(c),c.y),u_eye);float m=smoothstep(.66,.94,D/q.w);p-=fract(g*.5)*2.*q.z*m;p=min(p,u_f);v=vec3(p.x,高(p),p.y);gl_Position=u_vp*vec4(v,1.);}`;
export const 地面 = 光 + `in vec3 v;out vec4 o;uniform sampler2D u_b0,u_b1,u_grass,u_soil;uniform vec4 u_r0,u_r1;uniform vec3 u_mg,u_ms;
void main(){vec2 p=v.xz,a=(p-u_r0.xy)/u_r0.zw,b=(p-u_r1.xy)/u_r1.zw;vec4 c=texture(u_b1,b);vec2 e=min(a,1.-a);float k=smoothstep(0.,.05,min(e.x,e.y));vec4 c0=texture(u_b0,a);c=mix(c,c0,k);
vec3 g=mix(mix(vec3(1.),texture(u_grass,p/19.).rgb/u_mg,.80),mix(vec3(1.),texture(u_soil,p/13.).rgb/u_ms,.75),c.a);o=vec4(調(霞(c.rgb/.55*g,v)),1.);}`;
/* 盤の外の地（見映えだけ） */
export const 外頂 = `layout(location=0) in vec3 a;layout(location=1) in vec3 b;uniform mat4 u_vp;out vec3 v,n;void main(){v=a;n=b;gl_Position=u_vp*vec4(a,1.);}`;
export const 外面 = 光 + 高さ.replace(/vec4 面[^\n]*\n/, "") + 地の素 + `in vec3 v,n;out vec4 o;uniform sampler2D u_grass,u_soil;uniform vec3 u_mg,u_ms;
void main(){vec2 p=v.xz;vec3 m=normalize(n);vec4 c=地の色(p,m,.5,mix(vec3(1.),texture(u_grass,p/19.).rgb/u_mg,.8),vec3(1.),u_grass,u_soil,u_mg,u_ms);vec4 k=度(p);vec3 L=SUNC*max(dot(m,u_sun),0.)*影(v,.6)+天(m,陰(k,.5));o=vec4(調(霞(c.rgb*L,v)),1.);}`;
export const 影だけ = `void main(){}`;

/* 木。一本一枚の札で、眺める高さに合わせて姿を替える。遠くは番の大きい木から縮めて間引く */
export const 木頂 = `layout(location=0) in vec2 c;layout(location=1) in vec4 b;layout(location=2) in vec4 m;uniform mat4 u_vp;uniform vec3 u_cam,u_sun,u_ma,u_take[8];uniform float u_hw[8];out vec2 t;out vec3 v,R,F,Dv;flat out vec3 u;flat out vec4 比,枠;flat out float 移,前薄;out float hh,立;
#ifndef HIKAGE
uniform vec4 u_mi;
#endif
float 頂丈(vec3 a,float p){return max(a.x*cos(p)+a.y*sin(p)+a.z,.05);}
void main(){float h=b.w;int kk=int(m.x+.5),k=kk&7;float 駒=float(kk>>3);vec3 up=vec3(0.,1.,0.);float D=distance(b.xyz,u_cam);float f=clamp(pow(u_ma.x/max(D,1.),1.35),u_ma.y,1.),s=f>=1.?1.:clamp((f-m.w)/(.16*f),0.,1.),広=f>=1.?1.:mix(1.,min(1.75,inversesqrt(f)),.8);
#ifdef HIKAGE
vec3 d=u_sun;
#else
vec3 d=normalize(u_cam-(b.xyz+up*h*.45));
#endif
float p=asin(clamp(d.y,-1.,1.));
#ifdef HIKAGE
float col=6.,pt=p;
#else
/* 焼いた三つの眺め（十五度・四十度・六十六度）のあいだは、二枚を混ぜて移る。境で切り替えると、手前の木が一コマで跳ねて見える */
float 段=step(46.*.0174533,p),移る=mix(smoothstep(22.*.0174533,34.*.0174533,p),smoothstep(46.*.0174533,58.*.0174533,p),段);float col=駒+段*3.,列=mix(駒+3.,7.,段),pt=mix(15.,40.,段)*.0174533,次=mix(40.,66.,段)*.0174533;if(移る>=1.){col=列;pt=次;移る=0.;}
#endif
R=normalize(cross(up,d));vec3 U=cross(d,R);float w=u_hw[k]*広;h*=s;float 縦=c.y*.66+.5*cos(pt);
#ifndef HIKAGE
/* 見下ろすほど木の丈は縮む。焼いた角の丈と、いま見る角の丈の比で、根元を動かさずに縦を合わせる */
移=移る;{float q=clamp(p,.05,1.25),T=頂丈(u_take[k],q);比=vec4(T/頂丈(u_take[k],pt),sin(q)/sin(pt),T/頂丈(u_take[k],次),sin(q)/sin(次));枠=vec4(.5*cos(pt),.5*cos(次),col,列);vec2 A=vec2(枠.x-.66,枠.x+.66)*比.yx,B=vec2(枠.y-.66,枠.y+.66)*比.wz;if(移>0.)A=vec2(min(A.x,B.x),max(A.y,B.y));縦=c.y>0.?A.y:A.x;}立=縦;
#endif
#ifndef HIKAGE
/* 背中越しの眺めで、写しと自分のあいだに立ち、画の横で自分に重なる木は、一本まるごと薄くする。u_mi … 自分の横の所と半幅（画の左右を−一〜一として）、〇、自分までの隔たり（歩。〇なら薄くしない） */
前薄=1.;if(u_mi.w>0.&&D<u_mi.w){vec4 q=u_vp*vec4(b.xyz+up*h*.4,1.);float 半=abs((u_vp*vec4(R*(w*h*.5),0.)).x)/max(q.w,.01),x=q.w>.01?abs(q.x/q.w-u_mi.x)-半:0.;前薄=mix(.2,1.,smoothstep(u_mi.y*.4,u_mi.y,x));}
#endif
vec3 P=b.xyz-up*h*.012+R*(c.x*w*h)+U*(縦*h);
v=P;Dv=d;hh=h;F=normalize(vec3(d.x,0.,d.z));u=vec3(m.y,m.z,float(k));
#ifdef HIKAGE
t=(vec2(col,float(k))+vec2(.5+c.x*m.y*.494,.5+c.y*.494))/8.;
#else
t=vec2(.5+c.x*m.y*.494,0.);
#endif
gl_Position=s<=0.?vec4(0.,0.,-2.,1.):u_vp*vec4(P,1.);}`;
export const 木面 = 光 + `vec3 解(vec2 e){e=e*2.-1.;vec3 n=vec3(e.xy,1.-abs(e.x)-abs(e.y));float t=max(-n.z,0.);n.x+=n.x>=0.?-t:t;n.y+=n.y>=0.?-t:t;return normalize(n);}
in vec2 t;in vec3 v,R,F,Dv;flat in vec3 u;flat in vec4 比,枠;flat in float 移;in float hh,立;out vec4 o;flat in float 前薄;uniform sampler2D u_ta,u_tn;uniform vec3 u_tint[8];uniform vec2 u_kin;
#ifdef MS
float 縁(float a){return clamp((a-.44)/max(fwidth(a),.02)+.5,0.,1.);}
#else
float 縁(float a){return step(.44,a);}
#endif
void main(){float ya=((立>0.?立/比.x:立/比.y)-枠.x)/.66,yb=((立>0.?立/比.z:立/比.w)-枠.y)/.66;vec2 ta=(vec2(枠.z,u.z)+vec2(t.x,.5+clamp(ya,-1.,1.)*.494))/8.;vec4 a=texture(u_ta,ta,-.6),e=texture(u_tn,ta,-.6);vec2 dx=dFdx(ta)*2048.,dy=dFdy(ta)*2048.;float 太=1.+max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy))))*.16,al=縁(a.a*太)*step(abs(ya),1.);vec3 c=a.rgb/max(a.a,.5);
if(移>0.){vec2 tb=(vec2(枠.w,u.z)+vec2(t.x,.5+clamp(yb,-1.,1.)*.494))/8.;vec4 b=texture(u_ta,tb,-.6),f=texture(u_tn,tb,-.6);float bl=縁(b.a*太)*step(abs(yb),1.),m=mix(al,bl,移),k=clamp(移*bl/max(m,.01),0.,1.);c=mix(c,b.rgb/max(b.a,.5),k);e=mix(e,f,k);al=m;}
float 近=smoothstep(u_kin.x,u_kin.y,distance(v,u_cam))*前薄,荒=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));/* 目の前の木は薄く消す */al*=近;
#ifdef MS
if(al>.02&&al<.98&&(移>0.||近<1.))al=clamp(al+(荒-.5)*.25,0.,1.);if(al<.06)discard;
#else
if(al<=.02+荒*.96)discard;al=1.;
#endif
vec3 q=解(e.xy);vec3 n=normalize(R*q.x*u.x+vec3(0.,1.,0.)*q.y+F*q.z);vec3 p=v+Dv*((e.w-.5)*1.4*hh);
float ao=e.z;float s=影(p,.55+hh*.012);float nl=max(dot(n,u_sun)*.90+.10,0.);c*=u_tint[int(u.z+.5)]*mix(vec3(.72,.84,.84),vec3(1.30,1.18,.92),u.y);
float bk=pow(max(dot(-Dv,u_sun)*.5+.5,0.),3.);vec3 L=SUNC*(nl*(.35+.65*ao)+bk*.22*ao)*s+天(n,ao*ao*.85+.02);o=vec4(調(霞(c*L*.92,p)),al);}`;
export const 木影面 = `in vec2 t;in vec3 v,R,F,Dv;flat in vec3 u;in float hh;uniform sampler2D u_ta,u_tn;uniform float u_dz;void main(){if(texture(u_ta,t).a<.45)discard;gl_FragDepth=clamp(gl_FragCoord.z-(texture(u_tn,t).w-.5)*1.4*hh*u_dz,0.,1.);}`;
/* 木の姿を焼く */
export const 姿頂 = `layout(location=0) in vec3 a;layout(location=1) in vec3 n;layout(location=2) in vec4 q;uniform vec4 u_y;uniform vec2 u_w;out vec2 t;out vec3 N;out vec2 s;out float dz;
void main(){vec3 p=vec3(a.x*u_y.x+a.z*u_y.y,a.y-.5,-a.x*u_y.y+a.z*u_y.x);N=vec3(n.x*u_y.x+n.z*u_y.y,n.y,-n.x*u_y.y+n.z*u_y.x);float Y=p.y*u_y.w-p.z*u_y.z,Z=p.y*u_y.z+p.z*u_y.w;t=q.xy;s=q.zw;dz=Z;gl_Position=vec4(p.x/u_w.x,Y/u_w.y,-Z*.7,1.);}`;
export const 姿面 = `in vec2 t;in vec3 N;in vec2 s;in float dz;layout(location=0) out vec4 o;layout(location=1) out vec4 e;uniform sampler2D u_l;void main(){vec4 c=texture(u_l,t);if(c.a<.5)discard;vec3 n=normalize(N);n/=abs(n.x)+abs(n.y)+abs(n.z);vec2 q=n.z>=0.?n.xy:(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.);o=vec4(c.rgb/c.a*(1.+s.y*.46),1.);e=vec4(q*.5+.5,s.x,clamp(dz/1.4+.5,0.,1.));}`;

/* 草の株。眺める所のまわりだけに、同じ一枚の敷物を繰り返して生やす（置き場所と色は頂の中で決める） */
export const 草頂 = 光 + 高さ.replace("vec4 面", "uniform sampler2D u_nrm;vec4 面") + 地の素.replace("u_m2,u_nrm;", "u_m2;") + `layout(location=0) in vec2 c;layout(location=1) in vec4 b;uniform mat4 u_vp;uniform vec2 u_ctr;uniform float u_T;out vec2 t;out vec3 C,v;out float hh;
void main(){vec2 p=b.xy*u_T;p+=u_T*floor((u_ctr-p)/u_T+.5);float r=length(p-u_ctr)/(u_T*.5);vec4 k=度(p),w=岸(p),e=面(p);float a1=textureLod(u_noise,p/83.,0.).g,a2=textureLod(u_noise,p/27.,0.).a,群=smoothstep(.40,.68,a1*.6+a2*.4);float rn=b.z,ok=step(rn,(.16+群*.84)*(1.-smoothstep(.72,1.,r)))*step(k.x+b.w*.5,.62)*step(w.x+w.y+w.w*.8+w.z*.3,.55)*step(k.z,.55+rn)*step(0.,p.x)*step(0.,p.y)*step(p.x,u_f.x)*step(p.y,u_f.y);
vec3 q=vec3(p.x,高(p),p.y);vec3 d=normalize(u_cam-q);vec3 R=normalize(cross(vec3(0.,1.,0.),d)),U=normalize(vec3(0.,1.,0.)-d*.12);float z=fract(b.w*7.31),s=(.62+z*.62+群*.55)*(1.+r*.5)*ok;vec3 P=q+R*c.x*s*.80+U*((c.y*.5+.5)*s*1.05-.08);v=P;hh=c.y*.5+.5;float m=fract(b.w*97.)<.035?3.:floor(fract(b.w*13.7)*2.999),鏡=fract(b.w*31.)<.5?-1.:1.;t=vec2((m+.5+c.x*鏡*.49)/4.,.5-c.y*.49);
vec3 n=normalize(e.xyz*2.-1.);vec3 g=草色(p,n,k,e.w)*mix(.70,1.04,z);float s0=影(q+vec3(0.,.6,0.),.3);C=g*(SUNC*max(dot(n,u_sun)*.8+.2,0.)*s0+天(vec3(0.,1.,0.),陰(k,e.w)));gl_Position=ok<.5?vec4(0.,0.,-2.,1.):u_vp*vec4(P,1.);}`;
export const 草面 = 光 + `in vec2 t;in vec3 C,v;in float hh;out vec4 o;uniform sampler2D u_tuft;void main(){vec4 a=texture(u_tuft,t);float al=a.a;
#ifdef MS
al=clamp((al-.42)/max(fwidth(al),.02)+.5,0.,1.);if(al<.06)discard;
#else
if(al<.42)discard;al=1.;
#endif
vec3 c=a.rgb/max(a.a,.2);vec3 e=C*mix(vec3(1.),c/vec3(.26,.30,.085),.50)*mix(.80,1.02,hh);o=vec4(調(霞(e,v)),al);}`;

/* 家と橋 */
export const 建頂 = `layout(location=0) in vec3 a;layout(location=1) in vec3 b;layout(location=2) in vec4 c;uniform mat4 u_vp;out vec3 v,n;out vec4 k;void main(){v=a;n=b;k=c;gl_Position=u_vp*vec4(a,1.);}`;
/* u_ana … 写しと自分のあいだに残る壁へ開ける穴。画の上の所2（画素）・半径（画素。〇なら開けない）・これより手前だけに開ける奥行き。縁は点を散らしてぼかす */
const 穴の書 = `uniform vec4 u_ana;
void 穴抜き(){if(u_ana.z<=0.||1./gl_FragCoord.w>u_ana.w)return;float r=distance(gl_FragCoord.xy,u_ana.xy)/u_ana.z;if(r<1.&&(r<.72||fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.9898,78.233)))*43758.5453)>(r-.72)/.28))discard;}
`;
export const 建面 = 光 + 穴の書 + `in vec3 v,n;in vec4 k;out vec4 o;uniform sampler2D u_noise;void main(){vec3 m=normalize(n);vec2 q=vec2(v.x*abs(m.z)+v.z*abs(m.x)+(abs(m.y)>.9?v.x:0.),v.y+(abs(m.y)>.9?v.z:0.));vec4 a=texture(u_noise,q/11.),b=texture(u_noise,q/vec2(3.1,23.)),e=texture(u_noise,q/47.);vec3 c=k.rgb;float D=distance(v,u_cam),近=1.-smoothstep(120.,520.,D);
if(k.a<.5)c*=.80+.42*a.b+.10*e.r;else if(k.a<1.5){c*=.62+.55*b.b+.30*(a.a-.5);c=mix(c,vec3(.17,.19,.08),smoothstep(.58,.80,e.g)*.5);}else if(k.a<2.5){float s=.5+.5*sin(q.x*3.6);c*=mix(1.,.62+.62*s,近)*(.82+.36*a.r);}else if(k.a<3.5){float s=abs(fract(q.x*.55)-.5);c*=mix(1.,smoothstep(.0,.07,s)*.35+.70,近)*(.70+.6*b.b);}else c*=.90+.2*e.b;
float nl=max(dot(m,u_sun),0.);vec3 L=SUNC*nl*影(v,.7)+天(m,.88);穴抜き();o=vec4(調(霞(c*L,v)),1.);}`;

/* 水 */
export const 水頂 = `layout(location=0) in vec3 a;layout(location=1) in vec4 b;uniform mat4 u_vp;out vec3 v;out vec4 q;void main(){v=a;q=b;gl_Position=u_vp*vec4(a,1.);}`;
export const 水面 = 光 + `in vec3 v;in vec4 q;out vec4 o;uniform sampler2D u_noise;uniform float u_t;void main(){vec2 a=vec2(q.x,q.y*q.w*.5);vec4 n1=texture(u_noise,(a-vec2(u_t*7.,0.))/vec2(61.,33.)),n2=texture(u_noise,(a*mat2(.92,.38,-.38,.92)-vec2(u_t*10.,0.))/vec2(23.,14.)),n3=texture(u_noise,(a-vec2(u_t*4.,0.))/vec2(170.,60.));float D=distance(v,u_cam),Z=q.z<0.?min(-q.z,.1):q.z;
vec3 n=normalize(vec3((n1.r+n2.g-1.)*.16,1.,(n1.b+n2.b-1.)*.16)*vec3(1.,1.+D/900.,1.));vec3 e=normalize(u_cam-v);float f=.03+.97*pow(1.-max(dot(n,e),0.),5.);vec3 r=reflect(-e,n);r.y=abs(r.y);float s=影(v,.8);vec3 底=mix(vec3(.030,.062,.050),vec3(.20,.18,.115),Z*.85+.10*n3.r);vec3 c=底*(SUNC*.55*s+SKYC)+空色(r)*f*mix(.75,1.,s);c+=SUNC*pow(max(dot(r,u_sun),0.),260.)*3.*s;float 瀬=Z*smoothstep(.55,.80,n2.b*.6+n1.a*.5);c=mix(c,vec3(.75,.80,.82)*(.45+.65*s),瀬*.55);
float al=(1.-smoothstep(.93,1.03,abs(q.y)+(n1.g-.5)*.10))*mix(.93,.70,q.z);o=vec4(調(霞(c,v))*al,al);}`;

export const 空頂 = `layout(location=0) in vec2 a;out vec2 v;void main(){v=a;gl_Position=vec4(a,.99999,1.);}`;
export const 空面 = 光 + `in vec2 v;out vec4 o;uniform vec3 u_F,u_R,u_U;uniform vec2 u_tn;uniform sampler2D u_noise;uniform float u_t,u_ku;void main(){vec3 d=normalize(u_F+u_R*v.x*u_tn.x+u_U*v.y*u_tn.y);float h=max(d.y,0.);vec3 c=空色(d);vec2 q=d.xz/(max(d.y,0.)+.10)+vec2(u_t*.0009,u_t*.0004);float n=textureLod(u_noise,q*.055,0.).r*.6+textureLod(u_noise,q*.13+.3,0.).g*.4;c=mix(c,vec3(1.05),smoothstep(.50,.80,n)*.7*smoothstep(.0,.10,h));c=mix(c,vec3(.60,.64,.69)*(.62+.72*n),u_ku*smoothstep(-.02,.15,h));o=vec4(調(c*1.25),1.);}`;

/* 兵・長柄・矢・煙。二点 A・B を結ぶ札（A 根、B 先）。
   細い札（種三。長柄・竿・矢）は、幅十四点の絵を画面の二、三画素へ縮めて貼るので、一点だけ読むと、画素ごとに柄の芯・縁・外のどれに当たるかが替わり、
   斜めの長柄が点線のように途切れ、動くたびに切れ目が流れてちらついて見えた。画素の幅の中を、柄の幅の向きに三点読んで均す */
export const 札頂 = 光 + `layout(location=0) in vec2 c;layout(location=1) in vec4 a;layout(location=2) in vec4 b;layout(location=3) in vec4 w;layout(location=4) in vec4 z;layout(location=5) in vec2 k;uniform mat4 u_vp;uniform float u_px;out vec3 t;out vec4 g;flat out vec4 h;flat out float 種;out float 日当;
void main(){float y=c.y*.5+.5;vec3 P=mix(a.xyz,b.xyz,y),d=u_cam-P;float D=length(d);d/=max(D,.01);vec3 S=cross(normalize(b.xyz-a.xyz),d);S/=max(length(S),.05);float hw=a.w,m=b.w*D/u_px,al=1.;種=k.y;if(k.y>2.5&&hw<m){al=hw/m;hw=m;}P+=S*c.x*hw;t=vec3(mix(w.x,w.z,c.x*.5+.5),mix(w.w,w.y,y),k.x);g=vec4(z.rgb,z.a*al);h=霞の度(mix(a.xyz,b.xyz,.5));日当=k.y>.5&&k.y<2.5?1.:影(a.xyz+vec3(0.,3.2,0.),1.);
vec4 e=u_vp*vec4(P,1.),f=u_vp*vec4(P+d*min(2.4,D*.05),1.);gl_Position=vec4(e.xy,f.z/f.w*e.w,e.w);}`;
export const 札面 = 光 + `in vec3 t;in vec4 g;flat in vec4 h;flat in float 種;in float 日当;out vec4 o;uniform sampler2DArray u_t;void main(){vec4 a=texture(u_t,t);vec3 q=vec3(fwidth(t.x)/3.,0.,0.);if(種>2.5)a=(a+texture(u_t,t+q)+texture(u_t,t-q))/3.;
if(種>.5&&種<1.5){float al=a.a*g.a;if(al<.004)discard;vec3 c=g.rgb*g.rgb*(SUNC*.17+SKYC*.55);o=vec4(調(mix(c*1.5,h.xyz,h.w))*al,al);return;}
if(種>1.5&&種<2.5){float al=a.a*g.a;o=vec4(a.rgb*g.a*(1.-h.w*.7),al*.35);return;}
a*=g.a;if(a.a<.02)discard;vec3 c=a.rgb/pow(a.a,種>2.5?1.:1.7)*mix(vec3(.40,.50,.66),vec3(1.42,1.32,1.16),日当);c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,.74);/* 旗の側の色（g。白なら何もしない）へ寄せる */c=mix(c,dot(c,vec3(.3,.59,.11))*g.rgb*g.rgb*1.3,min(.85,(1.-min(g.r,min(g.g,g.b)))*1.6));o=vec4(調(mix(c,h.xyz,h.w))*a.a,a.a);}`;
/* 兵の足もとの影 */
export const 影札頂 = 光 + `layout(location=0) in vec2 c;layout(location=1) in vec4 a;layout(location=2) in vec4 b;layout(location=3) in vec4 w;layout(location=4) in vec2 k;uniform mat4 u_vp;out vec3 t;out float s;void main(){vec2 q=c*.5+.5;vec3 P=vec3(mix(a.x,a.z,q.x),mix(mix(b.x,b.y,q.x),mix(b.z,b.w,q.x),q.y)+.12,mix(a.y,a.w,q.y));t=vec3(mix(w.xy,w.zw,q),k.x);vec3 M=vec3((a.x+a.z)*.5,(b.x+b.w)*.5+.5,(a.y+a.w)*.5);s=k.y/255.*影(M,.8)*(1.-霞の度(M).w);vec3 d=normalize(u_cam-P);vec4 e=u_vp*vec4(P,1.),f=u_vp*vec4(P+d*1.2,1.);gl_Position=vec4(e.xy,f.z/f.w*e.w,e.w);}`;
export const 影札面 = `in vec3 t;in float s;out vec4 o;uniform sampler2DArray u_t;void main(){float a=texture(u_t,t).a*.60*s;if(a<.01)discard;o=vec4(vec3(.02,.03,.035)*a,a);}`;
