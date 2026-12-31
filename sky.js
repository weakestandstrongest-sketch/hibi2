/* まいにちのAIの背景「星の谷」：黒い画面に、光の粒だけで描く夜の谷。
   1. 山の地形は、景色ごとに1度だけ計算して画像にしておく（BAKE）
   2. 1粒ごとの明るさと色を、小さな画像に描く（SCENE）
   3. その画像を読んで、1粒ずつ点として置く（DOTS）。送ると、この点がはじけて形を変え、色の光になり、最後にもう一度はじけて消える
   使いかた：const sky = HibiSky(canvas); sky.send({ x, y, w, h, text, font }); sky.answer(); sky.end(); sky.home(); sky.stop() */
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
uniform sampler2D RS;
// 青い一輪のバラ。形と光は先に立体で計算しておいた小さな絵（RS）を読む。足もとと、まわりの粒を青く照らす
void rose(vec2 p,vec2 b,inout float l){vec2 q=p-b;const float W=.160,H=W*25./17.;float up=clamp(q.y/H,0.,1.);
 vec2 c=q-vec2(0,H*.71);float gl=exp(-dot(c,c)*95.);tint=mix(tint,vec3(.42,.60,1.),gl*.9);l+=gl*.10;
 if(q.y<.08){float e=exp(-length(q*vec2(1.,q.y>0.?5.:2.6))*15.)*.80*(.45+.75*n(p*vec2(50.,26.)));if(e>l){l=e;tint=vec3(.42,.60,1.);}}
 for(int i=0;i<3;i++){float I=float(i),u=fract(T*.035+h(vec2(I,3.)));vec2 o=vec2((h(vec2(I,7.))-.5)*.22+.02*sin(T*.5+I*2.),u*H*1.9);if(length(q-o)<.0060){l=max(l,.95*sin(3.1416*u));tint=vec3(.55,.72,1.);}}
 vec2 t=vec2((q.x-(.004*sin(T*.8)+K*.03*sin(T*2.))*up*up)/W+.5,q.y/H);
 if(t.x>0.&&t.x<1.&&t.y>0.&&t.y<1.){float a=texture2D(RS,t).r;
  if(a>.03){float v=(a-.047)/.953;if(t.y>.54){v=clamp((v-.12)*1.25,0.,1.);l=.50+.62*v;tint=v<.5?mix(vec3(.03,.07,.42),vec3(.13,.30,1.),ss(.05,.5,v)):mix(vec3(.13,.30,1.),vec3(.80,.90,1.),ss(.5,.95,v));}else{l=.52+.40*v;tint=mix(vec3(.16,.30,.52),vec3(.55,.74,.95),ss(.2,.85,v));}}
  else{float m=0.;for(int i=0;i<4;i++){vec2 o=i==0?vec2(.065,0):i==1?vec2(-.065,0):i==2?vec2(0,.04):vec2(0,-.04);m=max(m,texture2D(RS,t+o).r);}if(m>.03)l*=.1;}}}
float snow(vec2 p,float g){float d=g-p.y;return (.62*exp(-d*3.)*(.62+.5*f(p*vec2(5.,18.)))+.04)*exp(-pow(p.x,4.));}
`;
const ROSE = 'AAAAAAAAAAB4AAAAAAAAAAAAAAAAAAAAAHgAAAAAAAAAAAAAAAAAAAAAeAAAAAAAAAAAAAAAAAAAAAB4AAAAAAAAAAAAAAAAAAAAAHgAAAAAAAAAAAAAAAAAAAAAeHiTk3gAAAAAAAAAAAAAAAB4AF2Tk10AAAAAAAAAeJOTeHgAAF1dAAAAAAAAAF2Tk10AeAAAAAAAAAAAAAAAAF1dAAB4AAAAAAAAAAAAAAAAAAAAAHgAAAAAAAAAAAAAAAAAAAAAeAAAAAAAAAAAAAAAAAAAAAB4AAAAAAAAAAAAAAAAAABdeHhdAAAAAAAAAAAAAAB4yeTk5Ml4AAAAAAAAAAAAyeR4XV1druTJAAAAAAAAAMmTXV1dXV14k8nJAAAAAAAAk65dXXjJyV1dXa6TAAAAAADJXV3JXV3JXV14yQAAAAAAAMlCeMknQnjJXV3JAAAAAAAArl1dyV1dQl3JXa4AAAAAAAAAyV1CeMnJyV1dyQAAAAAAAAAArq5CXV14yZMAAAAAAAAAAAAAAJPJyZMAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA='; // バラ：17×25粒の明るさ（下の行から。0＝なし）
const SCENES = [
  { id: "valley", tk: 8, sun: "normalize(vec3(-.55,.62,.10))", home: [0, -0.08, 1, 1], talk: [0, -0.72, 0.9, 0.9], src: `{vec2 o=vec2(.10,-.5);float a=T*.006+K*.02*sin(T*.3);mat2 r=mat2(cos(a),-sin(a),sin(a),cos(a));vec2 q=r*(p-o);float ax=q.x*.86-q.y*.42+.30;float w=exp(-pow(ax/.27,2.));float du=f(q*3.200+3.);l=w*(.20+.75*pow(du,1.6))*1.05;l-=exp(-pow((ax+.05*sin(q.y*6.)+.10*(f(q*4.)-.5))/.055,2.))*.42*ss(.30,.62,f(q*4.+8.));l=max(l,0.)+.015;for(int i=0;i<2;i++){float I=float(i);vec2 g2=q*(22.+16.*I);vec2 id=floor(g2);float k=h(id+I*7.);if(k>.90-w*.16&&length(fract(g2)-.5)<.15+.09*step(.985,k))l=max(l,(.45+.6*h(id+3.))*(.75+.25*sin(T*2.+k*300.)));}
 float ft=fract(T*.16);if(ft<.16){vec2 s0=vec2(.55,.80),dv=vec2(-.85,-.42);vec2 e=s0+dv*ft*5.;float s1=sg(p,e,e-dv*.30,.008,.001);if(s1<0.)l=1.1;}l*=ss(-.5,.0,p.y);
 vec2 u=p-vec2(0,-.40);float m=mt(u);if(m>=0.)l=m*.62+.02+.05*exp(-abs(u.y)*9.);float g=-.52+.03*sin(p.x*3.)+.10*ss(.4,1.,abs(p.x));if(row(p,g+.02,.09,.22,31.)<0.&&abs(p.x)>.34)l=.02;if(p.y<g)l=.24*exp(-(g-p.y)*5.)*(.4+n(p*vec2(60.,26.)));
 rose(p,vec2(.0,-.575),l);}` },
  { id: "lake", tk: 8, sun: "normalize(vec3(-.55,.62,.10))", home: [0, 0.02, 1, 1], talk: [0, -0.6, 0.9, 0.9], src: `{float hz=-.22;bool up=p.y>hz;vec2 q=p;if(!up){float d=hz-p.y;q=vec2(p.x+(n(vec2(p.x*5.,d*70./(1.+d)-T*.6))-.5)*(.02+d*.10)*(1.+K*4.),2.*hz-p.y+(n(vec2(p.x*3.,d*45.-T*.5))-.5)*d*.16*(1.+K*2.));}
 vec2 v=q-vec2(.02,-.45);l=way(v,v.x*.90-v.y*.36+.26,.25)*ss(hz-.05,.25,q.y);float m=mt(q-vec2(0,hz+.02));if(m>=0.)l=m*.66+.02;float sh=hz+.012+.05*ss(.30,.95,abs(q.x))+.006*n(vec2(q.x*30.,1.));if(row(q,sh-.01,.07,.17,31.)<0.&&abs(q.x)>.36)l=.02;if(q.y<sh)l=.05;
 if(!up){float d=hz-p.y;l*=.86*exp(-d*.8)*(.62+.6*n(vec2(p.x*6.,d*110./(1.+d*2.)-T)));}l+=.22*exp(-abs(p.y-hz)*120.)*ss(1.,.2,abs(p.x));}` },
  { id: "trails", tk: 1, sun: "normalize(vec3(-.55,.62,.10))", home: [0, -0.06, 1, 1], talk: [0, -0.7, 0.9, 0.85], src: `{vec2 c=p-vec2(.24,.44);float r=length(c),a=atan(c.y,c.x);for(int k=0;k<2;k++){float I=float(k);float N=27.;float id=floor(r*N+I*.5);float fr=fract(r*N+I*.5)-.5;float n0=h(vec2(id,I*7.+2.));float u=fract((a-T*.05-n0*6.28)/6.2832*(2.+floor(n0*3.)));float ln=.30+.30*h(vec2(id,I+5.))+K*.38;float on=ss(.0,.02,u)*ss(ln,ln-.04,u);float br=(.42+.80*h(vec2(id,I+9.)))*(.45+.55*u/ln);l=max(l,on*br*step(abs(fr),.24)*ss(1.35,.35,r));}l=max(l,1.*step(r,.014));l+=.07*exp(-r*1.300);
 float m=mt(p-vec2(0,-.42));if(m>=0.)l=m*.72+.02;if(row(p,g+.02,.09,.24,31.)<0.&&abs(p.x)>.26)l=.02;if(p.y<g)l=.24*exp(-(g-p.y)*5.)*(.4+n(p*vec2(60.,26.)));}` },
  { id: "meteors", tk: 3, sun: "normalize(vec3(-.78,.46,-.36))", home: [0, -0.06, 1, 1], talk: [0, -0.7, 0.9, 0.9], src: `{vec2 v=p-vec2(.10,-.5);l=way(v,v.x*.86-v.y*.42+.30,.40)*.42;for(int i=0;i<9;i++){float I=float(i);float R0=I<1.?1.:K;float t=fract(T*(.10+.025*h(vec2(I,3.)))+I*.271);if(R0<.35+.08*I&&I>0.)continue;l=max(l,met(p,vec2(-.25+1.45*h(vec2(I,floor(T*.10+I*.271))),.70+.35*h(vec2(I,8.))),t*(I<1.?2.8:1.500),.34+.22*h(vec2(I,5.))));}l=l*ss(-.5,.0,p.y);
 float m=mt(p-vec2(0,-.42));if(m>=0.)l=(m*.80+.02)*ss(-.50,-.25,p.y);if(row(p,-.44+.05*p.x,.075,.20,11.)<0.)l=.03;float g3=-.50+.03*sin(p.x*3.);if(p.y<g3)l=.34*exp(-(g3-p.y)*4.)*(.4+n(p*vec2(60.,26.)));}` },
  { id: "aurora", tk: 8, sun: "normalize(vec3(-.55,.62,.10))", home: [0, -0.06, 1, 1], talk: [0, -0.7, 0.9, 0.85], src: `{vec2 v=p-vec2(.10,-.5);l=way(v,2.,.3)*.8;float a=0.;for(int i=0;i<3;i++){float I=float(i);float x=p.x*1.1+I*.5;float w=f(vec2(x*1.300+T*(.05+K*.12)+I*4.,I*3.+T*.04));float b=-.10+.24*I+.62*(w-.45)+.16*sin(p.x*2.6+I*2.+T*.12);float u=p.y-b;float ray=.40+.60*n(vec2((p.x+.25*w)*22.,I*5.+T*.3))*(.6+.6*n(vec2(p.x*60.,T*.5+I)));if(u>-.03)a+=ss(-.03,.03,u)*exp(-u*(2.700-K*.8))*ray*(.95-.22*I)*ss(1.05,.3,abs(p.x));}if(a>l){l=a*(.82+K*.25);tint=mix(vec3(.58,1.,.80),vec3(.74,.80,1.),ss(.05,.75,p.y));}
 float m=mt(p-vec2(0,-.42));if(m>=0.){l=m*.68+.02;tint=vec3(.90,1.,.95);}if(row(p,g+.02,.09,.24,31.)<0.&&abs(p.x)>.34)l=.02;if(p.y<g){l=.26*exp(-(g-p.y)*5.)*(.4+n(p*vec2(60.,26.)));tint=vec3(1);}}` },
  { id: "tree", tk: 8, sun: "normalize(vec3(-.55,.62,.10))", home: [0, -0.06, 1, 1], talk: [0, -0.7, 0.9, 0.9], src: `{vec2 v=p-vec2(.10,-.5);l=way(v,v.x*.86-v.y*.42+.16,.27)*ss(-.45,.05,p.y);float m=mt(p-vec2(0,-.44));if(m>=0.)l=m*.60+.02;float g6=-.50+.17*exp(-pow((p.x+.36)/.42,2.))+.02*sin(p.x*5.);if(row(p,-.46,.08,.17,31.)<0.&&p.x>.42)l=.02;
 vec2 b=vec2(-.36,g6-.01);float gb=-.50+.17+.02*sin(-1.8);b.y=gb-.01;float c=tree(p,b,.98,1.);if(tr0<0.&&p.y>g6-.02)l=.45*ss(-.03,.03,p.x-b.x)+.16;if(c<0.){l=tv*.92;}else if(c<.035)l*=.15;l=max(l,leaf(p,b+vec2(.14,.46),.8)*step(0.,c));if(p.y<g6){float d=g6-p.y;l=(.40*exp(-d*7.)*(.35+.95*n(p*vec2(70.,26.)))+.09*exp(-d*2.))*exp(-p.x*p.x*.7);}
 }` },
  { id: "snow", tk: 1, sun: "normalize(vec3(-.78,.46,-.36))", home: [0, -0.02, 1, 1], talk: [0, -0.66, 0.9, 0.85], src: `{vec2 v=p-vec2(-.05,.1);l=way(v,v.x*.985-v.y*.17+.03*sin(v.y*3.),.24);float m=mt(p-vec2(0,-.30));if(m>=0.)l=m*.98+.02;float g7=-.40+.05*sin(p.x*2.200+.8);if(row(p,g7+.0,.060,.15,11.)<0.&&abs(p.x+.05)>.12)l=.025;if(p.y<g7){l=snow(p,g7);float d=g7-p.y;}
 for(int i=0;i<2;i++){float I=float(i);vec2 a=p*(13.+7.*I)+vec2(sin(T*.4+p.y*3.)*.7,T*(.9+.4*I));vec2 id=floor(a),fr=fract(a)-.5;if(h(id+I*9.)>.985-K*.12&&length(fr-(vec2(h(id+2.),h(id+5.))-.5)*.6)<.12){l=.85;tint=vec3(1);}}}` },
];
const HEAD = `float S(vec2 p){tint=vec3(1);float l=0.;float g=-.52+.03*sin(p.x*3.)+.10*ss(.4,1.,abs(p.x));`;
const U = 'uniform vec2 R,Q;uniform float T,K,G,N;uniform vec4 P;';
const VERT = 'attribute vec2 a;void main(){gl_Position=vec4(a,0,1);}';
const bakeSrc = s => NOISE + `#define TK ${s.tk}.\n` + TERRAIN + `uniform vec2 Q;void main(){vec2 u=vec2(-1.35,-.40)+gl_FragCoord.xy/Q*vec2(2.7,1.5);float m=mt(u,${s.sun});gl_FragColor=vec4(clamp(m/1.6,0.,1.),0,0,m<0.?0.:1.);}`;
const sceneSrc = s => NOISE + U + 'uniform sampler2D D;float mt(vec2 u){vec2 t=(u-vec2(-1.35,-.40))/vec2(2.7,1.5);if(t.x<0.||t.x>1.||t.y<0.||t.y>1.)return -1.;vec4 c=texture2D(D,t);return c.a<.5?-1.:c.r*1.6;}\n' + PARTS + HEAD + s.src + `return l;}
void main(){vec2 id=floor(gl_FragCoord.xy);vec2 u=((id+.5)*G*2.-R)/N;float b=h(id+71.3);vec2 p=(u-P.xy)/P.z;float V=length(p*vec2(.80,.64));
 vec2 q=p+K*.045*(.3+.7*b)*(vec2(f(p*2.300+T*.35),f(p*2.300-T*.3+7.))-.47);float l=V>1.25?0.:S(q);l*=ss(1.10,.50,V+(h(id)-.5)*.2)*P.w;l*=ss(.030,.085,l);gl_FragColor=vec4(tint,clamp(l/1.3,0.,1.));}`;
/* 送ったあと：A はじける → M 銀河をまとったブラックホールと光の海になる（上には色の光 C）→ Z もう一度はじけて消える。
   それぞれ 0→1。O=1 なら、粒は入力欄からわき出る（絵が出ていないとき） */
const PAL = 'vec3 pal(float t){vec3 c=.5+.5*cos(6.2832*(t+vec3(.02,.36,.68)));c=mix(c,c*c,.55);return c*vec3(1.05,.86,1.18)+vec3(.02,.01,.05);}';
const DOTV = NOISE + PAL + `attribute vec2 a;uniform vec2 R,Q;uniform float T,G,N,A,M,Z,O;uniform sampler2D S0;varying vec3 vc;varying float vr,vs;
vec2 turn(vec2 v,float t){float c=cos(t),s=sin(t);return vec2(c*v.x-s*v.y,s*v.x+c*v.y);}
void main(){vec2 id=a;float a1=h(id),b=h(id+71.3),h1=h(id+7.7),h2=h(id+23.1),h3=h(id+41.9),h4=h(id+3.),h5=h(id+5.);vec4 c0=texture2D(S0,(id+.5)/Q);float l=c0.a*1.3;vec3 c=c0.rgb;
 vec2 S=R/N,q=((id+.5)*G*2.-R)/N,o=vec2(S.x-.22,-S.y+.24);float sz=1.;
 l*=.92+.12*sin(T*(1.+a1*2.)+b*40.);
 float keep=step(.016,l)*step(a1,.10+l*2.300),r=.62*sqrt(clamp(l,0.,1.))*mix(.80,1.,b);r=max(r,.24);vec2 j=(vec2(b,h(id+13.7))-.5)*mix(.62,.05,ss(.15,.75,l));float v=keep*mix(.42,1.,clamp(l*1.400,0.,1.));
 if(keep<.5&&b>.9975){v=.15+.35*a1;r=.26;c=vec3(1);keep=1.;}
 if(keep<.5){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;vc=vec3(0);vr=0.;vs=1.;return;}
 q+=j*G*2./N;vec2 z=q;
 if(A>0.){
  if(O>.5){q=vec2((h1*2.-1.)*S.x*.80,-S.y+.16+.05*h2);o=vec2(0,-S.y+.1);v=.35+.9*h3;}
  // はじける
  float dl=clamp(length(q-o)/(2.*S.y),0.,1.),u=clamp(A*1.45-dl*.45,0.,1.),am=1.-pow(1.-u,3.);vec2 dr=normalize(q-o+(vec2(h1,h2)-.5)*.6),e=q+dr*(.45+1.500*h1)+.22*vec2(sin(T*.8+h2*6.+q.y*3.),cos(T*.7+h1*6.+q.x*3.));
  vec2 g=mix(S*1.04*vec2(sin(e.x*1.25/S.x),sin(e.y*1.25/S.y)),S*1.04*(2.*vec2(h4,h5)-1.),.62);z=mix(q,g,am);sz=1.+.7*am*h3*h3;v=mix(v,.28+.8*h3,am);if(O>.5)v*=ss(0.,.12,u);v*=1.+.7*am*(1.-am)*4.*.5;
  // 銀河をまとったブラックホールと、その下の光の海
  if(M>0.){float w=h(id+77.),gv=0.,gs=1.;vec3 gc=vec3(1);vec2 cc=vec2(0,.24);
   if(w<.36){float gx=floor(h1*92.)/92.*2.-1.,gz=floor(h2*46.)/46.,d=.62+4.2*gz*gz,X=gx*2.6,Y=.20*sin(X*1.7+T*1.25)+.13*sin(d*3.1-T*1.7+X*.8)+.07*sin(X*4.1-T*2.1+d*2.);g=vec2(X/d,(-.56+Y)/d-.52);gv=(.22+1.5*ss(-.05,.34,Y))*ss(5.,1.1,d);gs=clamp(1.5/d,.6,1.8);
    gc=mix(vec3(.50,.70,1.),vec3(1.),ss(-.1,.25,Y));float hot=exp(-pow(g.x/(.10+.20*(-.52-g.y)),2.));gc=mix(gc,vec3(1.,.72,.40),hot);gv*=1.+.9*hot;}
   else{float ph=step(.80,h3),rr=.31+.80*pow(h1,1.30),an;if(ph>.5){an=6.2832*h2+T*.5;g=vec2(cos(an),sin(an))*(.265+.045*pow(h1,3.));gv=(1.15-.55*cos(an+.4))*(1.-.6*h1);gc=mix(vec3(1.,.95,.86),vec3(1.,.66,.32),h1);}
    else{an=step(.5,h2)*3.1416-log(rr+.10)*2.5+(h3-.4)*(h4+.32)*(3.3-1.6*rr)+T*.34+.10*T/rr*.3;vec2 ds=vec2(cos(an)*rr,sin(an)*rr*.34);g=turn(ds,.30)+(vec2(h4,h5)+vec2(h2,a1)-1.)*.13*rr;gv=(1.20-.85*ss(.32,1.,rr))*(.8-.35*cos(an));if(sin(an)>0.&&length(ds)<.265)gv=0.;gc=mix(vec3(1.,.70,.36),vec3(.80,.88,1.),ss(.36,.72,rr));}
    g+=cc;}
   u=clamp(M*1.4-h5*.4,0.,1.);am=ss(0.,1.,u);z=mix(z,g,am);z=cc+turn(z-cc,am*(1.-am)*1.9);v=mix(v,gv,am);sz=mix(sz,gs,am);c=mix(c,gc,am);}
  // もう一度はじける。上の光の色が、すこしうつる
  if(Z>0.){float e2=clamp(Z*1.30-h1*.30,0.,1.),k=1.-pow(1.-e2,3.);vec2 d2=normalize(z-vec2(0,.05)+(vec2(h4,h5)-.5)*.7);z+=d2*k*(.35+1.500*h2+1.1*h3*h3)-vec2(0,.22*e2*e2);v=(v*(1.-ss(0.,.3,e2))+(.35+1.1*h3)*ss(0.,.12,e2))*(1.-ss(.32,1.,e2));sz=mix(sz,1.+.9*h3*h3,ss(0.,.3,e2));c=mix(c,pal(T*.055+z.x*.16+.16*h2)*1.4+.2,.65*ss(0.,.3,e2)*step(h5,.6));}
 }
 gl_Position=vec4(z*N/R,0.,1.);vr=r*G*sz;vs=2.*vr+3.;gl_PointSize=vs;vc=c*v*vec3(.965,.975,1.);}`;
/* 考えているあいだ、画面の上にひろがる色の光。ゆっくり色が移りかわり、光の中に細かい粒がまたたく */
const GLOW = NOISE + PAL + `uniform vec2 R;uniform float T,G,N,C;void main(){vec2 p=(gl_FragCoord.xy*2.-R)/N,S=R/N;float d=S.y-p.y,w=n(vec2(p.x*1.1+T*.10,T*.23))+.5*n(vec2(p.x*2.6-T*.16,T*.31+4.));
 float ed=(.62+.80*w)*(.55+.45*C)+.05*sin(T*1.3),a=exp(-pow(d/ed,1.5)*1.7);float t=T*.055+p.x*.075+.24*f(vec2(p.x*.55+T*.05,d*.7-T*.09));vec3 c=pal(t);c=mix(c,pal(t+.13),ss(.1,1.4,d+w*.5)*.7);
 vec2 k=floor(gl_FragCoord.xy/G),q=(fract(gl_FragCoord.xy/G)-.5);float tw=h(k+3.),sp=step(.86,tw)*ss(.42,.12,length(q))*(.4+.6*sin(T*(1.+tw*9.)+tw*400.));
 float s=C;vec3 o=(c*a*.66+c*a*max(sp,0.)*.9)*s;o+=(h(gl_FragCoord.xy+fract(T)*61.)-.5)/200.*step(.004,a*s);gl_FragColor=vec4(o,1.);}`;

const DOTF = 'precision highp float;varying vec3 vc;varying float vr,vs;void main(){float d=length((gl_PointCoord-.5)*vs);gl_FragColor=vec4(vc*smoothstep(vr+.9,vr-.9,d),1.);}';
/* 打った文字の粒：入力欄から空へのぼる */
const TXV = NOISE + `attribute vec2 a;uniform vec2 R;uniform float T,G,N,X,E,F;varying vec3 vc;varying float vr,vs;void main(){float h1=h(a+3.),h2=h(a+17.),h3=h(a+29.);vec2 S=R/N,q=(a*2.-R)/N;float u=clamp((E-.30*(q.x/S.x*.5+.5)-.25*h1)/1.25,0.,1.);float e=u*u*(3.-2.*u);
 vec2 g=vec2(0,.12)+vec2(cos(h2*6.28),sin(h2*6.28))*.5*sqrt(h1);
 vec2 z=mix(q,g,e)+vec2(sin(e*5.+h2*6.),cos(e*4.+h1*6.)*.5)*.26*e*(1.-e)*(.4+h3);float v=(1.-ss(.55,1.,u))*F;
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
  let gl = null, dead = false, S = SCENES.find(s => s.id === opt.scene) || pick();
  let P = {}, tex, W = 0, H = 0, G = 3, N = 1, w = 0, h = 0, cells = 0, T = 10 + Math.random() * 40, K = 0, pose = 'home', tr = null, txt = null, dim = still || !opt.fade ? 1 : 0, dimTo = 1, on = true, calm = false, raf = 0, last = 0, drew = 0;
  const mk = (vs, fs) => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error('sky', gl.getShaderInfoLog(o)); gl.attachShader(p, o); }
    gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) console.error('sky', gl.getProgramInfoLog(p));
    const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const x = gl.getActiveUniform(p, i); u[x.name] = [gl.getUniformLocation(p, x.name), x.type]; }
    return { p, u };
  };
  const use = (g, v) => { gl.useProgram(g.p); for (const k in v) { const x = g.u[k]; if (!x) continue; const a = v[k]; x[1] === gl.FLOAT_VEC2 ? gl.uniform2f(x[0], a[0], a[1]) : x[1] === gl.FLOAT_VEC4 ? gl.uniform4f(x[0], a[0], a[1], a[2], a[3]) : x[1] === gl.SAMPLER_2D ? gl.uniform1i(x[0], a) : gl.uniform1f(x[0], a); } };
  const rose = () => { const t = gl.createTexture(), d = Uint8Array.from(atob(ROSE), c => c.charCodeAt(0)); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 17, 25, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, d); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t; };
  const target = (x, y) => { const t = gl.createTexture(), b = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, x, y, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); gl.bindFramebuffer(gl.FRAMEBUFFER, b); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, b, x, y }; };
  const free = o => { if (o) { gl.deleteTexture(o.t); gl.deleteFramebuffer(o.b); } };
  const buf = d => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); return b; };
  const from = b => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); };
  function setup() {
    gl = cv.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' });
    if (!gl || gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS) < 2) { gl = null; return false; }
    tex = {}; tex.rose = rose(); P = { dot: mk(DOTV, DOTF), txt: mk(TXV, DOTF), glow: mk(VERT, GLOW) }; tex.tri = buf(new Float32Array([-1, -1, 3, -1, -1, 3])); W = 0;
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
  function scene(t, q) { from(tex.tri); gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, t.b); gl.viewport(0, 0, w, h); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex.rose); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex.land.t); use(P.scene, { RS: 1, R: [W, H], Q: [w, h], T, K, G, N, P: place(q), D: 0 }); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  function draw() {
    if (!gl || !size()) return;
    let A = 0, M = 0, C = 0, Z = 0; const lerp = (e, a, d) => Math.max(0, Math.min(1, (e - a) / d)), sm = x => x * x * (3 - 2 * x);
    if (tr) {
      const E = (performance.now() - tr.at) / 1000;
      if (tr.z == null && tr.ready && E > 2.3) tr.z = E; // 答えが早く来ても、形が見えるまでは待つ
      A = lerp(E, 0, .85); M = lerp(E, .62, 1.05); C = sm(lerp(E, .5, 1.5)); if (tr.z != null) Z = lerp(E, tr.z, 1.3);
      if (tr.over && Z >= 1 && tr.off == null) tr.off = E; // 色の光は、答えを書き終わるまで残る
      if (tr.off != null) { const u = lerp(E, tr.off, 1.1); C *= 1 - sm(u); if (u >= 1) { tr = null; pose = 'none'; A = 0; if (opt.off) opt.off(); } }
    }
    const dots = pose !== 'none' || tr && Z < 1; calm = !!tr && (!dots || M >= 1 && Z <= 0); if (dots) scene(tex.a, 'home');
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    if (tr && C > 0) { from(tex.tri); use(P.glow, { R: [W, H], T, G, N, C }); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    if (dots) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex.a.t); from(tex.grid); use(P.dot, { R: [W, H], Q: [w, h], T, G, N, A, M, Z, O: tr && tr.none ? 1 : 0, S0: 0 }); gl.drawArrays(gl.POINTS, 0, cells); }
    if (txt) { const e = (performance.now() - txt.at) / 1000, f = Math.max(0, 1 - e / 2.2); if (f <= 0) { gl.deleteBuffer(txt.b); txt = null; } else { from(txt.b); use(P.txt, { R: [W, H], T, G, N, X: 1, E: e, F: f }); gl.drawArrays(gl.POINTS, 0, txt.n); } }
  }
  function loop(n) {
    raf = requestAnimationFrame(loop);
    const busy = tr || Math.abs(dimTo - dim) > .01, gap = calm ? 30 : busy ? 0 : 62; if (n - drew < gap - 4) return;
    const e = Math.min(.25, (n - last) / 1000); last = drew = n; T += e; dim += (dimTo - dim) * Math.min(1, e * 4); draw(); if (pose === 'none' && !tr && !txt) run(false); // 絵が出ていないあいだは、何も動かさない（電池）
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
    send(o) { if (!gl || still) { pose = 'none'; draw(); return; } size(); const g = grains(o); if (g) txt = { b: buf(g), n: g.length / 2, at: performance.now() }; tr = { at: performance.now(), none: pose === 'none' || !!tr, ready: false, over: false, z: null, off: null }; pose = 'none'; dim = dimTo = 1; vis(); },
    /* 答えが始まった：形がもう一度はじけて消える。上の色の光は残る */
    answer() { if (tr) tr.ready = true; },
    /* 答えが終わった：色の光も消えて、黒い画面になる */
    end() { if (tr) tr.ready = tr.over = true; },
    /* 絵をもう一度、黒から出す */
    home() { if (pose === 'home' && !tr) return; pose = 'home'; tr = null; dim = still ? 1 : 0; dimTo = 1; vis(); },
    /* 新しい会話：別の景色で始める */
    fresh() { S = pick(); pose = ''; if (gl) load(); sky.home(); },
    /* 前の会話を開いた：絵は出さない */
    talk() { pose = 'none'; tr = txt = null; draw(); },
    scene(id) { S = SCENES.find(s => s.id === id) || pick(); if (gl) { load(); if (still) vis(); } },
    show(v) { on = !!v; vis(); },
    stop() { dead = true; run(false); document.removeEventListener('visibilitychange', vis); if (gl) { const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } gl = null; },
  };
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); run(false); gl = null; }); cv.addEventListener('webglcontextrestored', () => { if (!dead && setup()) vis(); });
  document.addEventListener('visibilitychange', vis); addEventListener('resize', () => { if (still) vis(); });
  try { setup(); } catch (e) { console.warn('sky', e); gl = null; } vis(); return sky;
};
})();
