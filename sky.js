/* まいにちのAIの背景「星の谷」：黒い画面に、光の粒だけで描く夜の谷。
   1. 山の地形は、景色ごとに1度だけ計算して画像にしておく（BAKE）
   2. 1粒ごとの明るさと色を、小さな画像に描く（SCENE）
   3. その画像を読んで、1粒ずつ点として置く（DOTS）。送ったときは、この点が動いて別の形になり、答えが来ると消える
   使いかた：const sky = HibiSky(canvas); sky.send({ x, y, w, h, text, font }); sky.answer(); sky.home(); sky.stop() */
(function () {
const NOISE = `precision highp float;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float f(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
float ss(float a,float b,float x){return smoothstep(a,b,x);}
float bx(vec2 p,vec2 c,vec2 b){vec2 d=abs(p-c)-b;return max(d.x,d.y);}
float sg(vec2 p,vec2 a,vec2 b,float r0,float r1){vec2 q=p-a,e=b-a;float t=clamp(dot(q,e)/dot(e,e),0.,1.);return length(q-e*t)-mix(r0,r1,t);}
float el(vec2 p,vec2 c,vec2 r){vec2 q=(p-c)/r;return (length(q)-1.)*min(r.x,r.y);}
`;
const TERRAIN = `
float rg(vec2 p){float s=0.,a=.55,w=1.;for(int i=0;i<5;i++){float v=1.-abs(2.*n(p)-1.);v*=v*w;w=clamp(v*1.6,0.,1.);s+=a*v;p=mat2(1.6,1.2,-1.2,1.6)*p+5.7;a*=.5;}return s;}
float pk(vec2 p,vec2 c,float h,float s){return h*exp(-length((p-c)*vec2(1.,.8))*s);}
float H(vec2 p){
 if(TK<.5){p.x-=1.45;return (pk(p,vec2(-.35,7.2),3.9,.66)+pk(p,vec2(2.7,8.6),2.7,.62)+pk(p,vec2(-3.9,8.8),2.9,.62))*(.40+.82*rg(p*.8+4.1))-.16;}
 if(TK<1.5)return (pk(p,vec2(-.35,7.2),3.9,.66)+pk(p,vec2(2.7,8.6),2.7,.62)+pk(p,vec2(-3.5,8.4),2.2,.6))*(.40+.82*rg(p*.8+4.1))-.16;
 if(TK<3.5)return (pk(p,vec2(-1.1,7.6),3.5,.56)+pk(p,vec2(2.6,9.4),2.7,.55))*(.42+.80*rg(p*.7+9.2))-.02;
 if(TK<5.5)return (pk(p,vec2(-.35,7.2),4.3,.74)+pk(p,vec2(-3.4,8.8),3.,.7)+pk(p,vec2(3.,9.),2.9,.7))*(.42+.70*rg(p*.8+4.1))-.35;
 if(TK<7.5){vec2 d=p-vec2(0.,7.4);float r=length(d),a=atan(d.y,d.x);float e=2.75*exp(-pow(r*.60,.92));e=min(e,2.12+.05*n(p*9.));return e+.075*(n(vec2(a*9.,r*.7))+.5*n(vec2(a*21.,r*1.4))-.7)*ss(.2,1.2,r)*ss(5.,2.,r)-.06;}
 if(TK<8.5){float v=abs(p.x+.25*sin(p.y*.6))-.55;return ss(0.,3.6,v)*(1.6+.12*p.y)*(.35+.95*rg(p*.62+6.6))*ss(1.5,3.5,p.y);}
 float v=abs(p.x-.42*sin(p.y*1.05+.6)*ss(9.,3.,p.y));return (pk(p,vec2(-.35,9.2),4.7,.56)+pk(p,vec2(-4.2,10.),3.,.55)+pk(p,vec2(3.4,10.),3.4,.55))*(.40+.80*rg(vec2(p.x,p.y-2.)*.8+4.1))+ss(.35,2.6,v)*.75*(.3+rg(p*.8+2.))*ss(9.5,5.,p.y);}
float gd;vec3 gp;
// 立体の山。横からの光と影
float mt(vec2 p,vec3 L){vec3 o=vec3(0,TK>8.5?1.05:.35,0),d=normalize(vec3(p.x*.55,p.y*.55,1.));float t=1.6;bool hit=false;for(int i=0;i<84;i++){vec3 q=o+d*t;float e=q.y-H(q.xz);if(e<.003*t){hit=true;break;}t+=max(e*.42,.012);if(t>13.)break;}gd=t;if(!hit)return -1.;
 gp=o+d*t;vec2 e=vec2(.0075*t*.8,0);float c=H(gp.xz);vec3 N=normalize(vec3(H(gp.xz-e.xy)-H(gp.xz+e.xy),2.*e.x,H(gp.xz-e.yx)-H(gp.xz+e.yx)));
 float s=1.;float u=.06;for(int i=0;i<12;i++){vec3 q=gp+L*u;s=min(s,1.+9.*(q.y-H(q.xz))/u);u*=1.45;}s=clamp(s,0.,1.);
 float df=max(dot(N,L),0.);float sn=ss(.30,.62,N.y+.12*(gp.y-.8)+.25*(n(gp.xz*6.)-.5));
 return (df*s*1.45+.045+.05*max(N.y,0.))*mix(.30,1.,sn);}
`;
const PARTS = `vec3 tint;
float sea(vec2 p,float y,float x0,float w){float d=y-p.y;float a=exp(-pow((p.x-x0)/(w+d*.42),2.));float r=n(vec2(p.x*(7.-d*2.),d*95./(1.+d*1.500)-T*(.7+K)))*.65+n(vec2(p.x*17.,d*140./(1.+d*2.)+T))*.35;return a*ss(.40,.72,r)*exp(-d*1.150);}

float pine(vec2 p,vec2 b,float h0){vec2 q=(p-b)/h0;if(q.y<0.||q.y>1.)return 1.;float v=q.y;if(v<.10)return abs(q.x)-.018;float st=fract(v*8.5);float w=(1.-v)*.235*(.50+.62*(1.-st))+.004;return abs(q.x)-w*(.72+.56*n(vec2(v*46.,q.x>0.?3.:9.)+b*31.));}
float row(vec2 p,float g0,float cell,float hh,float sd){float m=1.;for(int k=-1;k<=1;k++){float id=floor(p.x/cell)+float(k);float r=h(vec2(id,sd));float x=(id+.2+.6*r)*cell;m=min(m,pine(p,vec2(x,g0-.02),hh*(.55+.75*h(vec2(id,sd+4.)))));}return m;}
vec2 tc;float tv,tr0;
// 一本の木。tr0=幹 tv=葉のすきま
float tree(vec2 p,vec2 b,float s,float dns){vec2 q=(p-b)/s;tr0=min(sg(q,vec2(-.015,-.04),vec2(0,.28),.033,.019),min(sg(q,vec2(0,.19),vec2(-.20,.44),.015,.005),min(sg(q,vec2(0,.22),vec2(.21,.46),.016,.005),min(sg(q,vec2(0,.25),vec2(.015,.60),.016,.004),min(sg(q,vec2(-.10,.31),vec2(-.24,.35),.008,.003),sg(q,vec2(.11,.34),vec2(.27,.37),.008,.003))))));
 q.x+=.012*sin(T*.9+q.y*5.);float c=el(q,vec2(.005,.615),vec2(.30,.20));c=min(c,el(q,vec2(-.215,.475),vec2(.20,.145)));c=min(c,el(q,vec2(.235,.485),vec2(.20,.15)));c=min(c,el(q,vec2(.025,.455),vec2(.24,.13)));vec2 fq=q+vec2(2.37,1.13);c+=(f(fq*11.)-.5)*.15+K*.09*(f(q*5.+T)-.2);tc=q;float c1=f(fq*17.+2.);float li=clamp(dot(normalize(q-vec2(.0,.44)),normalize(vec2(-.65,.75)))*.5+.5,0.,1.);tv=(.30+.80*li*li)*ss(.22,.60,c1)*ss(0.,-.04,c)*(.75+.5*f(q*26.))+.06;return c;}
float leaf(vec2 p,vec2 o,float a){vec2 w=p-o;if(w.x<0.)return 0.;float d=exp(-pow((w.y-.05*sin(w.x*7.+T))/(.10+.24*w.x),2.))*exp(-w.x*(1.500-K*1.1));vec2 g=vec2(p.x-T*.17,p.y+T*.03)*46.;vec2 gi=floor(g);return d*step(.84-K*.12,h(gi))*step(length(fract(g)-.5-(vec2(h(gi+3.),h(gi+8.))-.5)*.5),.34)*a;}
float grass(vec2 p,float g,float w){float d=g-p.y;return (.60*exp(-d*7.)*(.35+.95*n(p*vec2(70.,26.)))+.16*exp(-d*2.))*exp(-p.x*p.x*w);}
float sky(vec2 p){return 0.;}
// 天の川。元の星の谷と同じ描きかたで、向きと太さを変えられる
float way(vec2 q,float ax,float wd){float w=exp(-pow(ax/wd,2.));float du=f(q*3.200+3.);float l=w*(.20+.75*pow(du,1.6))*1.05;l-=exp(-pow((ax+.05*sin(q.y*6.)+.10*(f(q*4.)-.5))/(wd*.2),2.))*.42*ss(.30,.62,f(q*4.+8.));l=max(l,0.);
 for(int i=0;i<2;i++){float I=float(i);vec2 g2=q*(22.+16.*I);vec2 id=floor(g2);float k=h(id+I*7.);if(k>.90-w*.16&&length(fract(g2)-.5)<.15+.09*step(.985,k))l=max(l,(.45+.6*h(id+3.))*(.75+.25*sin(T*2.+k*300.)));}return l;}
float met(vec2 p,vec2 s0,float t,float ln){if(t<0.||t>1.)return 0.;vec2 dv=normalize(vec2(-.85,-.46));vec2 e=s0+dv*t*1.100;float d=sg(p,e,e-dv*ln*ss(0.,.25,t),.009,.001);return d<0.?1.1*ss(1.,.7,t):0.;}
// 正面に入り口のあるテント。中の灯が、手前の地面にのびる
void tent(vec2 p,vec2 b,float s,inout float l){vec2 c=(p-b)/s;float ax=abs(c.x),th=.170-ax*.98;
 if(c.y>0.&&c.y<th){l=.40+.26*exp(-length(c-vec2(0,.03))*8.);tint=vec3(1.,.66,.30);if(c.y>th-.014)l=1.05;float o=.088*(1.-c.y/.136);if(c.y<.136){float d=ax-o;if(d<0.){l=1.30-.30*ss(.02,.12,c.y);tint=vec3(1.,.90,.66);}else if(d<.013)l=.05;else if(d<.030){l=1.;tint=vec3(1.,.76,.42);}}}
 else if(c.y>=th&&c.y<.196&&abs(c.y-.170-ax*.98)<.006&&ax<.026){l=.85;tint=vec3(1.,.73,.38);}
 if(c.y<=0.){float e=exp(-length(c*vec2(1.,2.6))*6.500)*.72,m=exp(-pow(c.x/(.060-c.y*.62),2.))*exp(c.y*6.)*1.050;e=max(e,m);if(e>.10&&e>l){l=e*(.55+.65*n(p*vec2(50.,26.)));tint=vec3(1.,.78,.46);}}}
float snow(vec2 p,float g){float d=g-p.y;return (.62*exp(-d*3.)*(.62+.5*f(p*vec2(5.,18.)))+.04)*exp(-pow(p.x,4.));}
`;
const SCENES = [
  { id: "valley", tk: 8, sun: "normalize(vec3(-.55,.62,.10))", home: [0, -0.08, 1, 1], talk: [0, -0.72, 0.9, 0.9], src: `{vec2 o=vec2(.10,-.5);float a=T*.006+K*.02*sin(T*.3);mat2 r=mat2(cos(a),-sin(a),sin(a),cos(a));vec2 q=r*(p-o);float ax=q.x*.86-q.y*.42+.30;float w=exp(-pow(ax/.27,2.));float du=f(q*3.200+3.);l=w*(.20+.75*pow(du,1.6))*1.05;l-=exp(-pow((ax+.05*sin(q.y*6.)+.10*(f(q*4.)-.5))/.055,2.))*.42*ss(.30,.62,f(q*4.+8.));l=max(l,0.)+.015;for(int i=0;i<2;i++){float I=float(i);vec2 g2=q*(22.+16.*I);vec2 id=floor(g2);float k=h(id+I*7.);if(k>.90-w*.16&&length(fract(g2)-.5)<.15+.09*step(.985,k))l=max(l,(.45+.6*h(id+3.))*(.75+.25*sin(T*2.+k*300.)));}
 float ft=fract(T*.16);if(ft<.16){vec2 s0=vec2(.55,.80),dv=vec2(-.85,-.42);vec2 e=s0+dv*ft*5.;float s1=sg(p,e,e-dv*.30,.008,.001);if(s1<0.)l=1.1;}l*=ss(-.5,.0,p.y);
 vec2 u=p-vec2(0,-.40);float m=mt(u);if(m>=0.)l=m*.62+.02+.05*exp(-abs(u.y)*9.);float g=-.52+.03*sin(p.x*3.)+.10*ss(.4,1.,abs(p.x));if(row(p,g+.02,.09,.22,31.)<0.&&abs(p.x)>.34)l=.02;if(p.y<g)l=.24*exp(-(g-p.y)*5.)*(.4+n(p*vec2(60.,26.)));
 tent(p,vec2(.03,g-.035),1.25,l);}` },
  { id: "lake", tk: 8, sun: "normalize(vec3(-.55,.62,.10))", home: [0, 0.02, 1, 1], talk: [0, -0.6, 0.9, 0.9], src: `{float hz=-.22;bool up=p.y>hz;vec2 q=p;if(!up){float d=hz-p.y;q=vec2(p.x+(n(vec2(p.x*5.,d*70./(1.+d)-T*.6))-.5)*(.02+d*.10)*(1.+K*4.),2.*hz-p.y+(n(vec2(p.x*3.,d*45.-T*.5))-.5)*d*.16*(1.+K*2.));}
 vec2 v=q-vec2(.02,-.45);l=way(v,v.x*.90-v.y*.36+.26,.25)*ss(hz-.05,.25,q.y);float m=mt(q-vec2(0,hz+.02));if(m>=0.)l=m*.66+.02;float sh=hz+.012+.05*ss(.30,.95,abs(q.x))+.006*n(vec2(q.x*30.,1.));if(row(q,sh-.01,.07,.17,31.)<0.&&abs(q.x)>.36)l=.02;if(q.y<sh)l=.05;tent(q,vec2(.20,sh-.002),1.,l);
 if(!up){float d=hz-p.y;l*=.86*exp(-d*.8)*(.62+.6*n(vec2(p.x*6.,d*110./(1.+d*2.)-T)));float e=exp(-pow((p.x-.20)/(.075+d*.20),2.))*exp(-d*3.)*ss(.42,.62,n(vec2(p.x*9.,d*90./(1.+d)-T)));if(e>l){l=e;tint=vec3(1.,.76,.44);}}l+=.22*exp(-abs(p.y-hz)*120.)*ss(1.,.2,abs(p.x));}` },
  { id: "trails", tk: 1, sun: "normalize(vec3(-.55,.62,.10))", home: [0, -0.06, 1, 1], talk: [0, -0.7, 0.9, 0.85], src: `{vec2 c=p-vec2(.24,.44);float r=length(c),a=atan(c.y,c.x);for(int k=0;k<2;k++){float I=float(k);float N=27.;float id=floor(r*N+I*.5);float fr=fract(r*N+I*.5)-.5;float n0=h(vec2(id,I*7.+2.));float u=fract((a-T*.05-n0*6.28)/6.2832*(2.+floor(n0*3.)));float ln=.30+.30*h(vec2(id,I+5.))+K*.38;float on=ss(.0,.02,u)*ss(ln,ln-.04,u);float br=(.42+.80*h(vec2(id,I+9.)))*(.45+.55*u/ln);l=max(l,on*br*step(abs(fr),.24)*ss(1.35,.35,r));}l=max(l,1.*step(r,.014));l+=.07*exp(-r*1.300);
 float m=mt(p-vec2(0,-.42));if(m>=0.)l=m*.72+.02;if(row(p,g+.02,.09,.24,31.)<0.&&abs(p.x)>.26)l=.02;if(p.y<g)l=.24*exp(-(g-p.y)*5.)*(.4+n(p*vec2(60.,26.)));tent(p,vec2(.03,g-.035),1.25,l);}` },
  { id: "meteors", tk: 3, sun: "normalize(vec3(-.78,.46,-.36))", home: [0, -0.06, 1, 1], talk: [0, -0.7, 0.9, 0.9], src: `{vec2 v=p-vec2(.10,-.5);l=way(v,v.x*.86-v.y*.42+.30,.40)*.42;for(int i=0;i<9;i++){float I=float(i);float R0=I<1.?1.:K;float t=fract(T*(.10+.025*h(vec2(I,3.)))+I*.271);if(R0<.35+.08*I&&I>0.)continue;l=max(l,met(p,vec2(-.25+1.45*h(vec2(I,floor(T*.10+I*.271))),.70+.35*h(vec2(I,8.))),t*(I<1.?2.8:1.500),.34+.22*h(vec2(I,5.))));}l=l*ss(-.5,.0,p.y);
 float m=mt(p-vec2(0,-.42));if(m>=0.)l=(m*.80+.02)*ss(-.50,-.25,p.y);if(row(p,-.44+.05*p.x,.075,.20,11.)<0.)l=.03;float g3=-.50+.03*sin(p.x*3.);if(p.y<g3)l=.34*exp(-(g3-p.y)*4.)*(.4+n(p*vec2(60.,26.)));tent(p,vec2(.16,g3-.03),1.15,l);}` },
  { id: "aurora", tk: 8, sun: "normalize(vec3(-.55,.62,.10))", home: [0, -0.06, 1, 1], talk: [0, -0.7, 0.9, 0.85], src: `{vec2 v=p-vec2(.10,-.5);l=way(v,2.,.3)*.8;float a=0.;for(int i=0;i<3;i++){float I=float(i);float x=p.x*1.1+I*.5;float w=f(vec2(x*1.300+T*(.05+K*.12)+I*4.,I*3.+T*.04));float b=-.10+.24*I+.62*(w-.45)+.16*sin(p.x*2.6+I*2.+T*.12);float u=p.y-b;float ray=.40+.60*n(vec2((p.x+.25*w)*22.,I*5.+T*.3))*(.6+.6*n(vec2(p.x*60.,T*.5+I)));if(u>-.03)a+=ss(-.03,.03,u)*exp(-u*(2.700-K*.8))*ray*(.95-.22*I)*ss(1.05,.3,abs(p.x));}if(a>l){l=a*(.82+K*.25);tint=mix(vec3(.58,1.,.80),vec3(.74,.80,1.),ss(.05,.75,p.y));}
 float m=mt(p-vec2(0,-.42));if(m>=0.){l=m*.68+.02;tint=vec3(.90,1.,.95);}if(row(p,g+.02,.09,.24,31.)<0.&&abs(p.x)>.34)l=.02;if(p.y<g){l=.26*exp(-(g-p.y)*5.)*(.4+n(p*vec2(60.,26.)));tint=vec3(1);}tent(p,vec2(.03,g-.035),1.25,l);}` },
  { id: "tree", tk: 8, sun: "normalize(vec3(-.55,.62,.10))", home: [0, -0.06, 1, 1], talk: [0, -0.7, 0.9, 0.9], src: `{vec2 v=p-vec2(.10,-.5);l=way(v,v.x*.86-v.y*.42+.16,.27)*ss(-.45,.05,p.y);float m=mt(p-vec2(0,-.44));if(m>=0.)l=m*.60+.02;float g6=-.50+.17*exp(-pow((p.x+.36)/.42,2.))+.02*sin(p.x*5.);if(row(p,-.46,.08,.17,31.)<0.&&p.x>.42)l=.02;
 vec2 b=vec2(-.36,g6-.01);float gb=-.50+.17+.02*sin(-1.8);b.y=gb-.01;float c=tree(p,b,.98,1.);if(tr0<0.&&p.y>g6-.02)l=.45*ss(-.03,.03,p.x-b.x)+.16;if(c<0.){l=tv*.92;}else if(c<.035)l*=.15;l=max(l,leaf(p,b+vec2(.14,.46),.8)*step(0.,c));if(p.y<g6){float d=g6-p.y;l=(.40*exp(-d*7.)*(.35+.95*n(p*vec2(70.,26.)))+.09*exp(-d*2.))*exp(-p.x*p.x*.7);}
 tent(p,vec2(.26,-.50+.17*exp(-pow(.62/.42,2.))-.018),1.10,l);}` },
  { id: "snow", tk: 1, sun: "normalize(vec3(-.78,.46,-.36))", home: [0, -0.02, 1, 1], talk: [0, -0.66, 0.9, 0.85], src: `{vec2 v=p-vec2(-.05,.1);l=way(v,v.x*.985-v.y*.17+.03*sin(v.y*3.),.24);float m=mt(p-vec2(0,-.30));if(m>=0.)l=m*.98+.02;float g7=-.40+.05*sin(p.x*2.200+.8);if(row(p,g7+.0,.060,.15,11.)<0.&&abs(p.x+.05)>.12)l=.025;if(p.y<g7){l=snow(p,g7);float d=g7-p.y;float px=.10+.16*sin(d*7.)*ss(0.,.35,d);float st=fract(d*20.);float sd=step(.5,fract(d*10.))*2.-1.;if(length(vec2((p.x-px-sd*.014*(1.+d*2.)),(st-.5)*.05))<.011*(1.+d*1.5)&&d>.03)l*=.12;}tent(p,vec2(.10,-.40+.05*sin(1.02)-.02),1.05,l);
 for(int i=0;i<2;i++){float I=float(i);vec2 a=p*(13.+7.*I)+vec2(sin(T*.4+p.y*3.)*.7,T*(.9+.4*I));vec2 id=floor(a),fr=fract(a)-.5;if(h(id+I*9.)>.985-K*.12&&length(fr-(vec2(h(id+2.),h(id+5.))-.5)*.6)<.12){l=.85;tint=vec3(1);}}}` },
];
const HEAD = `float S(vec2 p){tint=vec3(1);float l=0.;float g=-.52+.03*sin(p.x*3.)+.10*ss(.4,1.,abs(p.x));`;
const U = 'uniform vec2 R,Q;uniform float T,K,G,N;uniform vec4 P;';
const VERT = 'attribute vec2 a;void main(){gl_Position=vec4(a,0,1);}';
const bakeSrc = s => NOISE + `#define TK ${s.tk}.\n` + TERRAIN + `uniform vec2 Q;void main(){vec2 u=vec2(-1.35,-.40)+gl_FragCoord.xy/Q*vec2(2.7,1.5);float m=mt(u,${s.sun});gl_FragColor=vec4(clamp(m/1.6,0.,1.),0,0,m<0.?0.:1.);}`;
const sceneSrc = s => NOISE + U + 'uniform sampler2D D;float mt(vec2 u){vec2 t=(u-vec2(-1.35,-.40))/vec2(2.7,1.5);if(t.x<0.||t.x>1.||t.y<0.||t.y>1.)return -1.;vec4 c=texture2D(D,t);return c.a<.5?-1.:c.r*1.6;}\n' + PARTS + HEAD + s.src + `return l;}
void main(){vec2 id=floor(gl_FragCoord.xy);vec2 u=((id+.5)*G*2.-R)/N;float b=h(id+71.3);vec2 p=(u-P.xy)/P.z;float V=length(p*vec2(.80,.64));
 vec2 q=p+K*.045*(.3+.7*b)*(vec2(f(p*2.300+T*.35),f(p*2.300-T*.3+7.))-.47);float l=V>1.25?0.:S(q);l*=ss(1.10,.50,V+(h(id)-.5)*.2)*P.w;l*=ss(.030,.085,l);gl_FragColor=vec4(tint,clamp(l/1.3,0.,1.));}`;
/* 送ったときの形（X）：1 はじける 4 銀河 9 花火 10 ブラックホール 11 群れ 12 光の海 13 二重らせん 14 三つの玉 15 花 16 流星。
   A=形になる 0→1、Z=消える 0→1、O=1 なら入力欄から粒がわき出る（絵が出ていないとき） */
const DOTV = NOISE + `attribute vec2 a;uniform vec2 R,Q;uniform float T,G,N,X,A,Z,O;uniform sampler2D S0;varying vec3 vc;varying float vr,vs;
vec2 turn(vec2 v,float t){float c=cos(t),s=sin(t);return vec2(c*v.x-s*v.y,s*v.x+c*v.y);}
void main(){vec2 id=a;float a1=h(id),b=h(id+71.3),h1=h(id+7.7),h2=h(id+23.1),h3=h(id+41.9);vec2 uv=(id+.5)/Q;vec4 c0=texture2D(S0,uv);float l=c0.a*1.3;vec3 c=c0.rgb;
 vec2 S=R/N,q=((id+.5)*G*2.-R)/N,o=vec2(S.x-.22,-S.y+.24),cc=vec2(0,.12);float am=0.,sz=1.;
 l*=.92+.12*sin(T*(1.+a1*2.)+b*40.);
 float keep=step(.016,l)*step(a1,.10+l*2.300),r=.62*sqrt(clamp(l,0.,1.))*mix(.80,1.,b);r=max(r,.24);vec2 j=(vec2(b,h(id+13.7))-.5)*mix(.62,.05,ss(.15,.75,l));float v=keep*mix(.42,1.,clamp(l*1.400,0.,1.));
 if(keep<.5&&b>.9975){v=.15+.35*a1;r=.26;c=vec3(1);keep=1.;}
 if(keep<.5){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;vc=vec3(0);vr=0.;vs=1.;return;}
 q+=j*G*2./N;vec2 z=q;
 if(A>0.){
  if(O>.5){q=vec2((h1*2.-1.)*S.x*.80,-S.y+.16+.05*h2);o=vec2(0,-S.y+.1);v=.35+.9*h3;}
  float u=clamp(A*1.4-h3*.4,0.,1.);am=ss(0.,1.,u);vec2 g=q;float gv=v;
  if(X<1.5){float dd=length(q-o),dl=clamp(dd/(2.*S.y),0.,1.);u=clamp(A*1.45-dl*.45,0.,1.);am=1.-pow(1.-u,3.);vec2 dr=normalize(q-o+(vec2(h1,h2)-.5)*.6);vec2 e=q+dr*(.45+1.500*h1)+.22*vec2(sin(T*.8+h2*6.+q.y*3.),cos(T*.7+h1*6.+q.x*3.));g=mix(S*1.04*vec2(sin(e.x*1.25/S.x),sin(e.y*1.25/S.y)),S*1.04*(2.*vec2(h(id+3.),h(id+5.))-1.)+.05*vec2(sin(T+h2*9.),cos(T*.8+h1*9.)),.62);sz=1.+.7*am*h3*h3;}
  else if(X<4.5){float rr=.05+.92*pow(h1,.62);float an=step(.5,h2)*3.1416-log(rr+.12)*2.6+(h3-.5)*(h(id+61.)+.35)*(2.3-.9*rr)+T*.24+.05*sin(T+h3*9.);g=turn(vec2(cos(an),sin(an)*.46)*rr,.32)+cc+(vec2(h(id+3.),h(id+5.))-.5)*.13;gv=(.45+.75*exp(-rr*3.))*(.6+.6*h3);if(rr<.30)c=mix(c,vec3(1.,.86,.66),am*.7);}
  else if(X<9.5){float k=floor(h1*5.),cy=T*.34+k*.2,n0=floor(cy),t=fract(cy)*2.6;vec2 ct=vec2((h(vec2(k*7.+1.,n0))-.5)*1.05,-.05+.72*h(vec2(n0,k*5.+2.)));float ry=floor(h3*84.),cz=2.*h(vec2(ry,k+n0*3.))-1.,an=6.2832*h(vec2(ry+.5,k+n0*7.)),sy=sqrt(1.-cz*cz),br=(.80+.30*h(vec2(k,n0+9.)))*(.82+.25*h(vec2(ry,5.))),lg=h2*h2;vec2 d=vec2(cos(an)*sy,cz);float tt=t-.34;if(tt<0.){g=vec2(ct.x*(.6+.4*t/.34),mix(-S.y,ct.y,1.-pow(1.-t/.34,2.)))-vec2(0,.22*h2*h2);gv=.9*step(h3,.10)*(1.-h2);}else{float tl=max(0.,tt-lg*.42);g=ct+d*br*.54*(1.-exp(-2.8*tl))-vec2(0,.085*tl*tl)+(vec2(h(id+3.),h(id+5.))-.5)*.008;gv=1.6*exp(-tt*1.15)*(1.-.85*lg)*(.55+.65*h(id+floor(T*9.)));sz=1.45-.7*lg-.2*tt;}float w=h(vec2(k,n0+3.));vec3 tn=w<.4?vec3(1.,.80,.50):w<.7?vec3(1.,.97,.92):vec3(.70,.84,1.);c=mix(c,tn,am);}
  else if(X<10.5){float ph=step(.76,h3);float rr=.34+.62*pow(h1,1.9),an=6.2832*h2+T*.62/pow(rr,1.3);vec2 ds=vec2(cos(an)*rr,sin(an)*rr*.24);g=turn(ds,-.22);gv=(1.25-1.05*pow(h1,.8))*(.75-.55*cos(an+.3))*1.25;if(sin(an)>0.&&length(ds)<.285)gv=0.;if(ph>.5){float a2=6.2832*h2+T*.5;float hr=.285+.05*pow(h1,3.);g=vec2(cos(a2),sin(a2))*hr;gv=(1.15-.55*cos(a2+.4))*(1.-.6*h1);}g+=cc;c=mix(c,mix(vec3(1.,.95,.86),vec3(1.,.62,.28),ss(0.,.7,h1)),am);}
  else if(X<11.5){float s=h1*2.6;vec2 b0=vec2(.50*sin(T*.75+s)+.16*sin(T*1.7+s*1.9),.42*sin(T*1.02+s*1.25+1.)+.10*sin(T*1.9-s*2.3));float wd=.075+.23*pow(.5+.5*sin(T*1.1+s*2.4),2.);vec2 e=vec2(h2+h(id+3.)+h(id+9.)-1.5,h(id+5.)+h(id+15.)+h(id+27.)-1.5);g=b0+cc+e*wd*vec2(1.5,1.)+.02*vec2(sin(T*5.+h3*40.),cos(T*6.+h2*40.));gv=.10+.55*h3*h3+.012/wd;}
  else if(X<12.5){float gx=floor(h1*96.)/96.*2.-1.,gz=(floor(h2*52.)+fract(T*0.))/52.;float d=.62+4.2*gz*gz,X0=gx*2.6;float Y=.20*sin(X0*1.7+T*1.25)+.13*sin(d*3.1-T*1.7+X0*.8)+.07*sin(X0*4.1-T*2.1+d*2.);g=vec2(X0/d,(-.60+Y)/d+.18);gv=(.16+1.5*ss(-.05,.34,Y))*ss(5.,1.1,d);sz=mix(1.,clamp(1.5/d,.55,1.8),am);c=mix(c,mix(vec3(.62,.78,1.),vec3(1.),ss(-.1,.25,Y)),am);}
  else if(X<13.5){float y=h1*2.-1.,rg=step(.70,h3);if(rg>.5)y=(floor(h1*26.)+.5)/13.-1.;float an=y*4.6+T*1.15+step(.5,h2)*3.1416,x=cos(an),dp=sin(an);if(rg>.5){float k=2.*h(id+3.)-1.;x*=k;dp*=k;}g=vec2(x*.27*(1.+.16*dp)+.022*(h(id+5.)-.5),y*.86+.020*(h(id+9.)-.5));g=turn(g,-.30)+cc;gv=(rg>.5?.42:.95)*(.45+.55*dp*.9+.2);sz=mix(1.,1.+.35*dp,am);if(rg<.5)c=mix(c,h2>.5?vec3(1.,.84,.58):vec3(.86,.92,1.),am);}
  else if(X<14.5){float k=floor(h1*3.)-1.,w=max(0.,sin(T*2.7-k*.85));float cy=2.*h2-1.,sy=sqrt(1.-cy*cy),an=6.2832*h3+T*(.9+.2*k);vec3 s=vec3(cos(an)*sy,cy,sin(an)*sy);float rd=.135*(1.+.10*w);g=vec2(k*.40,.12+.13*w)+s.xy*rd;gv=(.05+.62*pow(.5+.5*dot(s,vec3(-.42,.62,.66)),2.2))*(.55+.75*w);if(h(id+3.)>.94){g+=s.xy*.09;gv*=.6;}}
  else if(X<15.5){float ly=floor(h3*3.),a0=6.2832*h2,np=5.+ly,rd=pow(h1,.42),pt=pow(abs(cos(a0*np*.5)),.55);float op=.86+.14*sin(T*1.3-ly*.8),R0=(.92-.27*ly)*op;g=turn(vec2(cos(a0),sin(a0))*rd*(.10+.90*pt)*R0*.80,T*(ly<.5?.14:ly<1.5?-.17:.22)+ly*.5);g=vec2(g.x,g.y*.94)+cc;gv=(.16+.95*pow(rd,5.))*(.75+.25*ly);c=mix(c,mix(vec3(1.,.80,.52),vec3(1.,.95,.95),ss(.12,.6,length(g-cc))),am);}
  else{float m0=floor(h1*90.),sp=.24+.34*h(vec2(m0,4.)),cy=T*sp+h(vec2(m0,7.)),n0=floor(cy),t=fract(cy);vec2 dr=vec2(-.50,-.866);vec2 hd=vec2((h(vec2(m0,n0+1.))*2.-1.)*1.5+.55,S.y+.35)+dr*t*(2.*S.y+1.1);float ln=.16+.42*h(vec2(m0,11.));g=hd-dr*h2*h2*ln+vec2(.866,-.5)*(h3-.5)*.012*(1.-h2);gv=1.45*pow(1.-h2,1.6)*(.45+.55*h(vec2(m0,13.)));sz=mix(1.,1.45-.8*h2,am);}
  z=mix(q,g,am);if(X>1.5){vec2 k=X<10.5&&X>9.5?vec2(5.):vec2(2.6);z=cc+turn(z-cc,am*(1.-am)*(X>8.5&&X<9.5||X>15.5?.6:k.x)*(O>.5?.12:1.));}
  v=mix(v,gv,am);if(O>.5)v*=ss(0.,.12,u);v*=1.+.5*am*(1.-am);
  if(Z>0.){float e=clamp(Z*1.35-h1*.35,0.,1.);
   if(X>9.5&&X<10.5){z=cc+turn(z-cc,e*e*4.)*(1.-ss(0.,.85,e));}
   else if(X>11.5&&X<12.5)z.y-=e*e*.7;
   else if(X>10.5&&X<11.5)z+=e*e*vec2(1.7,.55+h2*.5);
   else if(X>13.5&&X<14.5)z.y+=e*e*(.3+.8*h3);
   else if(X>15.5)z+=e*.0;
   else z+=normalize(z-cc+.0001)*e*e*(.25+.8*h3)+vec2(0,.12*e);
   v*=1.-ss(.25,1.,e);}
 }
 gl_Position=vec4(z*N/R,0.,1.);vr=r*G*sz;vs=2.*vr+3.;gl_PointSize=vs;vc=c*v*vec3(.965,.975,1.);}`;
const DOTF = 'precision highp float;varying vec3 vc;varying float vr,vs;void main(){float d=length((gl_PointCoord-.5)*vs);gl_FragColor=vec4(vc*smoothstep(vr+.9,vr-.9,d),1.);}';
/* 打った文字の粒：入力欄から空へのぼる */
const TXV = NOISE + `attribute vec2 a;uniform vec2 R;uniform float T,G,N,X,E,F;varying vec3 vc;varying float vr,vs;void main(){float h1=h(a+3.),h2=h(a+17.),h3=h(a+29.);vec2 S=R/N,q=(a*2.-R)/N;float u=clamp((E-.30*(q.x/S.x*.5+.5)-.25*h1)/1.25,0.,1.);float e=u*u*(3.-2.*u);
 vec2 g=vec2(0,.12)+vec2(cos(h2*6.28),sin(h2*6.28))*.5*sqrt(h1);
 vec2 z=mix(q,g,e)+vec2(sin(e*5.+h2*6.),cos(e*4.+h1*6.)*.5)*.26*e*(1.-e)*(.4+h3);float v=1.-ss(.55,1.,u);v*=F;
 gl_Position=vec4(z*N/R,0.,1.);vr=G*mix(.26,.40,e)*(.7+.6*h3);vs=2.*vr+3.;gl_PointSize=vs;vc=vec3(1.,.985,.96)*v;}`;

const store = { get: () => { try { return JSON.parse(localStorage.getItem('mainichi.sky') || '[]'); } catch (e) { return []; } }, set: v => { try { localStorage.setItem('mainichi.sky', JSON.stringify(v)); } catch (e) {} } };
/* 7つの景色から1つ。ひとまわりするまで、同じ景色は出さない */
function pick() {
  let seen = store.get(); if (!Array.isArray(seen)) seen = [];
  let left = SCENES.filter(s => !seen.includes(s.id));
  if (!left.length) { left = SCENES.filter(s => s.id !== seen[seen.length - 1]); seen = []; }
  const s = left[Math.floor(Math.random() * left.length)]; store.set([...seen, s.id]); return s;
}
window.HibiSky = function (cv, opt = {}) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let gl = null, dead = false, S = SCENES.find(s => s.id === opt.scene) || pick(), kind = opt.motion || 1;
  let P = {}, tex, W = 0, H = 0, G = 3, N = 1, w = 0, h = 0, cells = 0, T = 10 + Math.random() * 40, K = 0, pose = 'home', tr = null, txt = null, dim = still || !opt.fade ? 1 : 0, dimTo = 1, on = true, raf = 0, last = 0, drew = 0;
  const mk = (vs, fs) => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error('sky', gl.getShaderInfoLog(o)); gl.attachShader(p, o); }
    gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) console.error('sky', gl.getProgramInfoLog(p));
    const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const x = gl.getActiveUniform(p, i); u[x.name] = [gl.getUniformLocation(p, x.name), x.type]; }
    return { p, u };
  };
  const use = (g, v) => { gl.useProgram(g.p); for (const k in v) { const x = g.u[k]; if (!x) continue; const a = v[k]; x[1] === gl.FLOAT_VEC2 ? gl.uniform2f(x[0], a[0], a[1]) : x[1] === gl.FLOAT_VEC4 ? gl.uniform4f(x[0], a[0], a[1], a[2], a[3]) : x[1] === gl.SAMPLER_2D ? gl.uniform1i(x[0], a) : gl.uniform1f(x[0], a); } };
  const target = (x, y) => { const t = gl.createTexture(), b = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, x, y, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); gl.bindFramebuffer(gl.FRAMEBUFFER, b); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, b, x, y }; };
  const free = o => { if (o) { gl.deleteTexture(o.t); gl.deleteFramebuffer(o.b); } };
  const buf = d => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); return b; };
  const from = b => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); };
  function setup() {
    gl = cv.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' });
    if (!gl || gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS) < 2) { gl = null; return false; }
    tex = {}; P = { dot: mk(DOTV, DOTF), txt: mk(TXV, DOTF) }; tex.tri = buf(new Float32Array([-1, -1, 3, -1, -1, 3])); W = 0;
    load(); return true;
  }
  function load() {
    if (P.scene) gl.deleteProgram(P.scene.p);
    const bake = mk(VERT, bakeSrc(S)); free(tex.land); tex.land = target(540, 300);
    from(tex.tri); gl.disable(gl.BLEND); gl.viewport(0, 0, 540, 300); use(bake, { Q: [540, 300] }); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.deleteProgram(bake.p);
    P.scene = mk(VERT, sceneSrc(S));
  }
  function size() {
    const d = Math.min(2, devicePixelRatio || 1), x = Math.round(cv.clientWidth * d), y = Math.round(cv.clientHeight * d); if (!x || !y) return false;
    if (x === W && y === H) return true;
    cv.width = W = x; cv.height = H = y; N = Math.min(W, H * .62); G = Math.max(2.4, N / 225); w = Math.ceil(W / G); h = Math.ceil(H / G);
    free(tex.a); tex.a = target(w, h); if (tex.grid) gl.deleteBuffer(tex.grid);
    const g = new Float32Array(w * h * 2); for (let i = 0, k = 0; k < h; k++) for (let m = 0; m < w; m++) { g[i++] = m; g[i++] = k; } tex.grid = buf(g); cells = w * h; return true;
  }
  const place = q => { if (!S[q]) q = 'home'; const [x, y, s, b] = S[q]; return [x, y * H / N * (q === 'talk' ? .62 : .5), s, b * dim]; };
  function scene(t, q) { from(tex.tri); gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, t.b); gl.viewport(0, 0, w, h); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex.land.t); use(P.scene, { R: [W, H], Q: [w, h], T, K, G, N, P: place(q), D: 0 }); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  function draw() {
    if (!gl || !size()) return;
    let A = 0, Z = 0, X = 0;
    if (tr) {
      const E = (performance.now() - tr.at) / 1000; X = tr.kind;
      if (tr.go == null && tr.ready && E > tr.out + tr.hold) tr.go = E;
      A = Math.min(1, E / tr.out); if (tr.go != null) { Z = Math.min(1, (E - tr.go) / tr.in); if (Z >= 1) { tr = null; pose = 'none'; } }
    }
    if (pose !== 'none' || tr) scene(tex.a, 'home');
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    if (pose !== 'none' || tr) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex.a.t); from(tex.grid); use(P.dot, { R: [W, H], Q: [w, h], T, G, N, X, A, Z, O: tr && tr.none ? 1 : 0, S0: 0 }); gl.drawArrays(gl.POINTS, 0, cells); }
    if (txt) { const e = (performance.now() - txt.at) / 1000, f = Math.max(0, 1 - e / 2.2); if (f <= 0) { gl.deleteBuffer(txt.b); txt = null; } else { from(txt.b); use(P.txt, { R: [W, H], T, G, N, X: 1, E: e, F: f }); gl.drawArrays(gl.POINTS, 0, txt.n); } }
  }
  function loop(n) {
    raf = requestAnimationFrame(loop);
    const busy = tr || Math.abs(dimTo - dim) > .01, gap = tr && tr.go == null && (n - tr.at) / 1000 > tr.out + .1 ? 30 : busy ? 0 : 62; if (n - drew < gap - 4) return;
    const e = Math.min(.25, (n - last) / 1000); last = drew = n; const k = tr && tr.go == null ? 1 : 0; K += (k - K) * Math.min(1, e * 2.4); T += e * (1 + K * 1.4); dim += (dimTo - dim) * Math.min(1, e * 4); draw(); if (pose === 'none' && !tr && !txt) run(false); // 絵が出ていないあいだは、何も動かさない（電池）
  }
  const run = v => { v = v && !dead && !!gl; if (still) { if (v) { dim = dimTo; draw(); } return; } if (v && !raf) { last = performance.now(); raf = requestAnimationFrame(loop); } else if (!v && raf) { cancelAnimationFrame(raf); raf = 0; } };
  const vis = () => run(on && document.visibilityState === 'visible');
  function grains(o) {
    if (!o || !o.text) return null; const r = cv.getBoundingClientRect(), d = W / r.width, c = document.createElement('canvas'), X = Math.ceil(o.w * d), Y = Math.ceil(o.h * d); if (X < 2 || Y < 2) return null; c.width = X; c.height = Y;
    const x = c.getContext('2d', { willReadFrequently: true }); x.font = (o.font || '16px sans-serif').replace(/([\d.]+)px/, (_, v) => v * d + 'px'); x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.fillText(o.text, 0, Y / 2); const I = x.getImageData(0, 0, X, Y).data, st = Math.max(1, Math.round(d * .9)), a = [];
    for (let j = 0; j < Y; j += st) for (let i = 0; i < X; i += st) if (I[(j * X + i) * 4 + 3] > 110) a.push((o.x - r.left) * d + i, H - ((o.y - r.top) * d + j)); return a.length ? new Float32Array(a) : null;
  }
  const sky = {
    get id() { return S.id; }, get ok() { return !!gl; }, scenes: SCENES.map(s => s.id),
    /* 送った：粒がほどけて、別の形になる（答えがくるまで、そのまま）。絵が出ていないときは、入力欄から粒がわき出る */
    send(o) { if (!gl || still) { pose = 'none'; draw(); return; } size(); const g = grains(o); if (g) txt = { b: buf(g), n: g.length / 2, at: performance.now() }; tr = { kind, at: performance.now(), none: pose === 'none' || !!tr, out: { 1: .95, 4: 1.3, 9: .9, 10: 1.5 }[kind] || 1.25, hold: .35, in: { 9: 1.1, 10: 1.1 }[kind] || .95, ready: false, go: null }; pose = 'none'; dim = dimTo = 1; vis(); },
    /* 答えが始まった：粒は消えて、黒い画面になる */
    answer() { if (tr) tr.ready = true; },
    /* 絵をもう一度、黒から出す */
    home() { if (pose === 'home' && !tr) return; pose = 'home'; tr = null; dim = still ? 1 : 0; dimTo = 1; vis(); },
    /* 新しい会話：別の景色で始める */
    fresh() { S = pick(); pose = ''; if (gl) load(); sky.home(); },
    /* 前の会話を開いた：絵は出さない */
    talk() { pose = 'none'; tr = txt = null; draw(); },
    scene(id) { S = SCENES.find(s => s.id === id) || pick(); if (gl) { load(); if (still) vis(); } },
    motion(k) { kind = k; }, show(v) { on = !!v; vis(); },
    stop() { dead = true; run(false); document.removeEventListener('visibilitychange', vis); if (gl) { const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } gl = null; },
  };
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); run(false); gl = null; }); cv.addEventListener('webglcontextrestored', () => { if (!dead && setup()) vis(); });
  document.addEventListener('visibilitychange', vis); addEventListener('resize', () => { if (still) vis(); });
  try { setup(); } catch (e) { console.warn('sky', e); gl = null; } vis(); return sky;
};
})();
