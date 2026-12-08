const V=(x,y,z)=>[x,y,z];
const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0);
const cross=(a,b)=>V(a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]);
const norm=a=>mul(a,1/(Math.hypot(...a)||1));
const mix=(a,b,t)=>add(mul(a,1-t),mul(b,t));
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
const smooth=(a,b,t)=>{const s=clamp((t-a)/(b-a),0,1);return s*s*(3-2*s)};
const rgb=h=>[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255);
const tau=Math.PI*2;
function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
function matMul(a,b){
 return Array.from({length:16},(_,i)=>{
  const row=i%4,col=i-row;
  return a[row]*b[col]+a[row+4]*b[col+1]+a[row+8]*b[col+2]+a[row+12]*b[col+3];
 });
}
function look(eye,target){
 const z=norm(sub(eye,target)),x=norm(cross(V(0,1,0),z)),y=cross(z,x);
 return [x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1];
}
function lens(aspect,fov){
 const f=1/Math.tan(fov*Math.PI/360),a=.12,b=140;
 return [f/aspect,0,0,0,0,f,0,0,0,0,(b+a)/(a-b),-1,0,0,2*b*a/(a-b),0];
}
function ortho(w,h,near,far){
 return [1/w,0,0,0,0,1/h,0,0,0,0,-2/(far-near),0,0,0,-(far+near)/(far-near),1];
}
class Mesh {
 constructor(){this.data=[];this.transform=null}
 vert(p,n,c,k){this.data.push(...(this.transform?this.transform(p,1):p),...(this.transform?norm(this.transform(n,0)):n),...c,k)}
 tri(a,b,c,paint,k=0,n=null){
  const normal=norm(cross(sub(b,a),sub(c,a)));
  this.vert(a,n?n[0]:normal,paint,k);
  this.vert(b,n?n[1]:normal,paint,k);
  this.vert(c,n?n[2]:normal,paint,k);
 }
 quad(a,b,c,d,paint,k=0){this.tri(a,b,c,paint,k);this.tri(a,c,d,paint,k)}
 box(p,s,c,k=0,yaw=0){
  const verts=[];
  for(const z of [-1,1])for(const y of [-1,1])for(const x of [-1,1]){
    const a=x*s[0]/2,b=z*s[2]/2;
    verts.push(add(p,V(a*Math.cos(yaw)-b*Math.sin(yaw),y*s[1]/2,a*Math.sin(yaw)+b*Math.cos(yaw))));
  }
  for(const f of [[0,2,3,1],[4,5,7,6],[0,4,6,2],[1,3,7,5],[2,6,7,3],[0,1,5,4]])this.quad(...f.map(i=>verts[i]),c,k);
 }
 ell(p,s,c,k=0,steps=12,bands=8,irregular=0){
  const at=(i,j)=>{
    const a=i/steps*tau,b=j/bands*Math.PI, rad=1+irregular*Math.sin(i*12.98+j*7.23);
    const n=V(Math.cos(a)*Math.sin(b),Math.cos(b),Math.sin(a)*Math.sin(b));
    return [add(p,n.map((v,k)=>v*s[k]*rad)),norm(n.map((v,k)=>v/s[k]))];
  };
  for(let j=0;j<bands;j++)for(let i=0;i<steps;i++){
   const [a,an]=at(i,j),[b,bn]=at(i+1,j),[d,dn]=at(i,j+1),[e,en]=at(i+1,j+1);
   const ns=irregular>.12?null:[an,bn,dn], ms=irregular>.12?null:[bn,en,dn];
   this.tri(a,b,d,c,k,ns);this.tri(b,e,d,c,k,ms);
  }
 }
 tube(points,c,k=0,steps=10){
  const rings=points.map(([p,r,s],index)=>{
   const tangent=norm(sub(points[Math.min(index+1,points.length-1)][0],points[Math.max(0,index-1)][0]));
   const bx=norm(cross(Math.abs(tangent[1])>.87?V(0,0,1):V(0,1,0),tangent));
   const by=cross(tangent,bx);
   return Array.from({length:steps},(_,i)=>{
    const a=i/steps*tau;
    return [add(p,add(mul(bx,Math.cos(a)*r),mul(by,Math.sin(a)*(s??r)))),norm(add(mul(bx,Math.cos(a)/(r+.001)),mul(by,Math.sin(a)/((s??r)+.001))))];
   });
  });
  for(let j=1;j<rings.length;j++)for(let i=0;i<steps;i++){
   const next=(i+1)%steps;
   const [a,an]=rings[j-1][i],[b,bn]=rings[j-1][next],[d,dn]=rings[j][i],[e,en]=rings[j][next];
   this.tri(a,b,d,c,k,[an,bn,dn]); this.tri(b,e,d,c,k,[bn,en,dn]);
  }
 }
}
const stone=rgb('777564'),wood=rgb('846244'),bark=rgb('514737'),cream=rgb('ded0a8');
function dinosaur(m,location,yaw,scale,tint,graze=0){
 const cs=Math.cos(yaw),sn=Math.sin(yaw);
 m.transform=(p,w)=>add(mul(V(p[0]*cs+p[2]*sn,p[1],-p[0]*sn+p[2]*cs),scale),mul(location,w));
 const skin=rgb(tint),dark=mul(skin,.79),snout=mul(skin,.77);
 m.tube([[V(-2.61,1.14,.29),.014],[V(-2.18,1.34,.16),.15],[V(-1.60,1.64,.04),.34],
 [V(-.98,1.85,0),.74,.90],[V(-.40,1.96,0),.89,1.00],[V(.26,1.94,0),.86,.94],
 [V(.82,1.88,0),.72,.80],[V(1.13,1.89,0),.56,.60],[V(1.55,1.82-graze*.33,0),.43,.44]],skin,1,22);
 for(const side of [-1,1]){
  for(const x of [-.8,.78]){
   const hind=x<0,z=side*(hind?.61:.55), foot=x+(hind?-.15:.11)+side*.08;
   m.tube([[V(x,1.77,z),hind?.52:.39],[V(x+(hind?.19:-.04),1.22,z+.10*side),hind?.43:.32],
   [V(foot-.05,.66,z+.14*side),.25],[V(foot,.23,z+.13*side),.22,.24],[V(foot+.045,.10,z+.13*side),.19,.24]],skin,1,12);
   m.ell(V(foot+.09,.15,z+.13*side),V(.31,.17,.24),dark,1);
   for(let i=-1;i<=1;i++)m.ell(V(foot+.30,.095,z+.13*side+i*.12),V(.10,.075,.062),snout,1,7,4);
  }
 }
 const head=(x,y,z)=>V(x,y-graze*(.40+(x-1.30)*.57),z);
 m.ell(head(1.30,2.18,0),V(.52,.61,.82),dark,1,22,12);
 const center=head(1.43,2.18,0);
 const outline=[];
 for(let i=0;i<24;i++){
  const a=i/24*tau,rad=1+.039*Math.cos(a*11);
  const y=Math.sin(a);
  outline.push(head(1.29-.39*y-.13*Math.abs(Math.cos(a)),2.29+.79*y*rad,1.03*Math.cos(a)*rad*(.88+.12*y)));
 }
 for(let i=0;i<outline.length;i++){
  const next=(i+1)%outline.length;
  const outer=outline[i], following=outline[next];
  const inner=mix(center,outer,.68), innerNext=mix(center,following,.68);
  const mask=mix(skin,rgb('9b7955'),.40+.25*Math.sin(i*.68));
  m.tri(center,inner,innerNext,skin,1,[V(1,.17,0),V(.93,.18,0),V(.93,.18,0)]);
  m.quad(inner,outer,following,innerNext,mask,1);
  m.tri(add(center,V(-.16,0,0)),following,outer,dark,1);
  if(i%2===0)m.ell(outer,V(.12,.078,.073),mask,1,8,5);
 }
 m.tube([[head(1.42,2.07,0),.49,.52],[head(1.74,2.07,0),.46,.49],
 [head(2.04,1.91,0),.38,.35],[head(2.29,1.76,0),.28,.25],[head(2.49,1.67,0),.15,.13],[head(2.58,1.60,0),.016]],skin,1,18);
 m.ell(head(2.42,1.57,0),V(.24,.17,.22),snout,1,14,9);
 for(const side of [-1,1]){
  m.ell(head(1.786,2.12,side*.415),V(.145,.104,.053),dark,1,12,8);
  m.ell(head(1.798,2.125,side*.453),V(.057,.053,.025),rgb('c5a35b'),0,12,8);
  m.ell(head(1.807,2.128,side*.472),V(.027,.038,.010),rgb('251f1a'),0,10,6);
  m.ell(head(1.821,2.146,side*.479),V(.009,.009,.006),cream,0,7,4);
  m.ell(head(2.295,1.816,side*.245),V(.047,.031,.011),dark,0,8,5);
  m.tube([[head(1.70,2.38,side*.44),.23],[head(1.91,2.60,side*.48),.17],
  [head(2.23,2.76,side*.53),.11],[head(2.53,2.87,side*.61),.051],[head(2.75,2.94,side*.69),.003]],cream,2,12);
 }
 m.tube([[head(2.21,1.94,0),.15],[head(2.33,2.10,0),.12],[head(2.49,2.24,0),.062],[head(2.60,2.31,0),.002]],cream,2,10);
 m.transform=null;
}
function stegosaurus(m, location, yaw, scale, phase) {
 const cs=Math.cos(yaw), sn=Math.sin(yaw);
 m.transform=(p,w)=>add(mul(V(p[0]*cs+p[2]*sn,p[1],-p[0]*sn+p[2]*cs),scale),mul(location,w));
 const skin=rgb('777d5d'), flank=rgb('656b53'), plate=rgb('a16d49'), edge=rgb('c18c5a');
 m.tube([[V(-1.3,1.52,0),.40,.49],[V(-.88,1.69,0),.80,.88],
  [V(-.25,1.65,0),.88,.97],[V(.46,1.39,0),.65,.70],
  [V(.95,1.12,0),.43,.46],[V(1.40,.83,0),.25,.25]],skin,1,18);
 for(const side of [-1,1])for(const x of [-.89,.83]){
  const hind=x<0,z=side*(hind?.61:.43), knee=x+(hind?.17:-.07), foot=x+(hind?-.14:.13);
  m.tube([[V(x,hind?1.52:1.04,z),hind?.39:.27],[V(knee,.60,z+.05*side),hind?.27:.16],
   [V(foot,.17,z+.05*side),.14]],flank,1,10);
  m.ell(V(foot+.07,.11,z+.05*side),V(.23,.12,.17),skin,1,9,6);
 }
 const bend=Math.sin(phase*.82)*.24;
 m.tube([[V(-.97,1.53,0),.55],[V(-1.54,1.41,.03),.34],
  [V(-2.01,1.27,bend*.35),.23],[V(-2.55,1.39,bend*.64),.13],
  [V(-3.00,1.59,bend),.07],[V(-3.43,1.69,bend*1.25),.018]],skin,1,13);
 for(const side of [-1,1])for(const [x,y,z] of [[-2.67,1.46,bend*.75],[-2.98,1.59,bend]]){
  m.tube([[V(x,y,z+side*.07),.085],[V(x-.20,y+.25,z+side*.29),.052],
   [V(x-.41,y+.37,z+side*.50),.006]],edge,2,8);
 }
 const head=V(1.59,.77+Math.sin(phase*.71)*.06,0);
 m.ell(head,V(.37,.23,.22),skin,1,13,8);
 m.ell(add(head,V(.26,-.04,0)),V(.21,.125,.15),flank,1,11,7);
 for(const side of [-1,1]){
  m.ell(add(head,V(.08,.063,side*.195)),V(.052,.047,.032),rgb('c8ab67'),0,8,6);
  m.ell(add(head,V(.093,.063,side*.221)),V(.021,.028,.009),rgb('302519'),0,7,5);
 }
 const row=[[-2.43,1.52,.23],[-1.95,1.65,.42],[-1.45,1.93,.62],[-.96,2.38,.83],[-.48,2.51,.91],
  [0,2.47,.76],[.46,2.17,.54],[.86,1.67,.33],[1.13,1.29,.21]];
 for(const side of [-1,1])for(let i=0;i<row.length;i++){
  const [base,y,size]=row[i],x=base+(side>0?.23:0),z=side*.095;
  const center=V(x-.10,y+size*.28,z);
  const outline=[V(x-size*.32,y,z),V(x-size*.06,y,z),V(x+size*.39,y+size*.28,z),
    V(x-size*.09,y+size*.99,z+side*.09),V(x-size*.52,y+size*.52,z+side*.03)];
  for(const face of [-1,1]){
   const convex=add(center,V(0,0,face*size*.10));
   for(let j=0;j<outline.length;j++){
    const a=outline[j],b=outline[(j+1)%outline.length];
    m.tri(convex,face>0?a:b,face>0?b:a,j%2===0?plate:edge,1);
   }
  }
 }
 m.transform=null;
}
function ankylosaurus(m,location,yaw,scale){
 const cs=Math.cos(yaw),sn=Math.sin(yaw);
 m.transform=(p,w)=>add(mul(V(p[0]*cs+p[2]*sn,p[1],-p[0]*sn+p[2]*cs),scale),mul(location,w));
 const skin=rgb('6c7051'), shell=rgb('9a8b61'), knob=rgb('b5a377');
 m.ell(V(0,1.04,0),V(1.70,.69,.78),skin,1,18,11);
 for(const x of [-.99,1.0])for(const side of [-1,1]){
  const z=side*.51;
  m.tube([[V(x,.93,z),.24],[V(x+.07,.17,z),.16]],skin,1,11);
  m.ell(V(x+.10,.12,z),V(.23,.13,.19),skin,1,10,6);
 }
 m.ell(V(1.54,.81,0),V(.53,.36,.44),skin,1,14,9);
 m.ell(V(1.89,.71,0),V(.25,.20,.30),shell,1,11,7);
 for(const z of [-.34,.34]){
  m.ell(V(1.69,.95,z),V(.064,.062,.032),rgb('302519'),0,8,5);
  m.tube([[V(1.30,1.0,z),.14],[V(1.01,1.14,z*1.72),.025]],knob,1,8);
 }
 m.tube([[V(-1.33,.96,0),.33],[V(-1.98,.60,.02),.23],[V(-2.51,.50,.23),.128],[V(-2.93,.62,.49),.08]],skin,1,11);
 m.ell(V(-3.06,.65,.53),V(.34,.22,.33),shell,1,13,8);
 for(let i=0;i<5;i++){
  const x=-1.05+i*.46;
  for(let j=-1;j<=1;j++){
   const z=j*.43,y=1.47+(j===0?.12:0)-Math.abs(x)*.10;
   m.ell(V(x,y,z),V(.25,.22,.27),j===0?knob:shell,1,9,6);
  }
  for(const z of [-.73,.73])m.tube([[V(x,1.12,z),.14],[V(x-.06,1.23,z*1.31),.018]],knob,1,8);
 }
 m.transform=null;
}

function parasaurolophus(m,location,yaw,scale){
 const cs=Math.cos(yaw),sn=Math.sin(yaw);
 m.transform=(p,w)=>add(mul(V(p[0]*cs+p[2]*sn,p[1],-p[0]*sn+p[2]*cs),scale),mul(location,w));
 const skin=rgb('708d72'), back=rgb('527460'), crest=rgb('bd825b');
 m.tube([[V(-1.5,1.65,0),.32],[V(-.7,1.80,0),.76,.88],
  [V(.12,1.74,0),.61,.71],[V(.84,1.82,0),.44,.50],[V(1.18,2.14,0),.29,.34],
  [V(1.49,2.52,0),.23,.25]],skin,1,17);
 m.tube([[V(-1.03,1.72,0),.46],[V(-1.71,1.57,.09),.32],[V(-2.29,1.35,.20),.19],
  [V(-2.83,1.24,.39),.11],[V(-3.49,1.33,.51),.019]],back,1,14);
 for(const side of [-1,1]){
  const z=side*.51;
  m.tube([[V(-.75,1.70,z),.37],[V(-.42,.97,z),.25],[V(-.68,.56,z),.17],[V(-.61,.18,z),.125]],back,1,12);
  m.ell(V(-.50,.14,z),V(.25,.15,.17),skin,1,10,7);
  m.tube([[V(.68,1.69,z*.85),.21],[V(.55,1.01,z*.81),.14],[V(.77,.21,z*.81),.094]],skin,1,10);
  m.ell(V(.82,.14,z*.81),V(.20,.12,.13),skin,1,9,6);
 }
 m.ell(V(1.63,2.58,0),V(.38,.28,.29),skin,1,15,10);
 m.ell(V(1.89,2.47,0),V(.27,.16,.23),back,1,12,8);
 m.tube([[V(1.48,2.73,0),.24],[V(1.31,2.99,0),.19],[V(.98,3.22,0),.137],
  [V(.57,3.33,0),.076],[V(.37,3.35,0),.018]],crest,1,13);
 for(const z of [-.26,.26])m.ell(V(1.71,2.64,z),V(.056,.05,.028),rgb('231f1a'),0,8,5);
 m.transform=null;
}
const iguanoModels=new Map();
function drawIguanodon(mesh, position, yaw, scale, pose) {
 let model=iguanoModels.get(pose);
 if(!model){
  const m=new Mesh(), skin=rgb('9e8358'), back=rgb('765638'), light=rgb('d1b988');
  const lift=pose==="rest"?-.48:0;
  const stride=pose===1?.26:pose===-1?-.26:0;
  const lowered=pose==="drink";
  const chin=lowered?.42:1.75+lift, muzzle=lowered?2.45:1.95;
  m.tube([[V(-1.5,1.43+lift,0),.30],[V(-.72,1.55+lift,0),.68,.78],
    [V(.1,1.52+lift,0),.60,.66],[V(.78,1.50+lift,0),.39,.45],[V(1.39,chin+.12,0),.26]],skin,1,13);
  m.tube([[V(-.92,1.51+lift,0),.41],[V(-1.82,1.39+lift,0),.28],
    [V(-2.51,1.15+lift,.12),.15],[V(-3.24,.93+lift,.31),.019]],back,1,11);
  m.ell(V(muzzle-.23,chin+.14,0),V(.44,.29,.26),skin,1,11,7);
  m.ell(V(muzzle+.04,chin+.03,0),V(.25,.13,.24),light,1,10,7);
  for(const side of [-1,1]){
   const z=side*.49;
   m.ell(V(muzzle-.29,chin+.20,side*.235),V(.049,.053,.025),rgb('302718'),0,7,5);
   const hind=-.64+side*stride, fore=.78-side*stride;
   m.tube([[V(-.70,1.56+lift,z),.34],[V(hind+.14,.71+lift*.32,z),.23],
    [V(hind,.20,z),.14]],back,1,10);
   m.ell(V(hind+.13,.13,z),V(.27,.14,.17),skin,1,9,5);
   m.tube([[V(.68,1.43+lift,z*.78),.22],[V(fore-.12,.62+lift*.33,z*.80),.14],
    [V(fore,.19,z*.80),.10]],skin,1,10);
   m.ell(V(fore+.10,.115,z*.78),V(.20,.12,.13),skin,1,9,5);
   m.tube([[V(fore+.13,.21,z*.76),.07],[V(fore+.30,.34,z*.66),.012]],light,1,7);
  }
  model=new Float32Array(m.data);
  iguanoModels.set(pose,model);
 }
 addActor(mesh,model,position,yaw,scale);
}
function brachiosaurus(m,location,yaw,scale){
 const cs=Math.cos(yaw),sn=Math.sin(yaw);
 m.transform=(p,w)=>add(mul(V(p[0]*cs+p[2]*sn,p[1],-p[0]*sn+p[2]*cs),scale),mul(location,w));
 const skin=rgb('9a916b'),back=rgb('6f795a');
 m.tube([[V(-1.77,2.2,0),.55],[V(-.76,2.38,0),1.0,1.16],[V(.37,2.59,0),.96,1.09],
   [V(1.38,2.90,0),.65,.71]],skin,1,16);
 m.tube([[V(-1.33,2.27,0),.56],[V(-2.39,1.75,0),.34],[V(-3.39,1.07,.15),.13],[V(-4.16,.83,.33),.022]],back,1,12);
 m.tube([[V(.99,2.93,0),.59],[V(1.41,3.8,0),.42],[V(1.62,4.63,0),.33],[V(1.86,5.48,0),.24]],skin,1,13);
 m.ell(V(2.07,5.56,0),V(.42,.26,.24),back,1,12,8);
 m.ell(V(2.33,5.51,0),V(.28,.14,.20),skin,1,11,7);
 for(const side of [-1,1]){
  const z=side*.69;
  for(const x of [-1.17,1.16]){
   m.tube([[V(x,x<0?2.16:2.55,z),.46],[V(x-.16,1.19,z),.27],[V(x-.04,.18,z),.24]],skin,1,10);
   m.ell(V(x+.10,.14,z),V(.34,.15,.25),back,1,9,6);
  }
  m.ell(V(2.11,5.64,side*.206),V(.042,.049,.023),rgb('2a281f'),0,7,5);
 }
 m.transform=null;
}
function tree(m,x,z,y,h,seed){
 const r=rng(seed), trunk=rgb(r()>.65?'625a4d':'504331');
 const foliage=rgb(['4b6338','536f3c','678045','3d603c','71844a'][Math.floor(r()*5)]);
 const p=V(x,y,z),q=add(p,V((r()-.5)*.51,h*.64,(r()-.5)*.51));
 m.tube([[p,h*.047],[mix(p,q,.32),h*.036],[q,h*.021],[add(q,V(.12,h*.31,0)),.014]],trunk,2,7);
 if(r()>.61){
  for(let j=0;j<5;j++){
   const a=j*2.4,center=add(p,V(0,h*(.42+j*.105),0)),radius=h*(.28-j*.033);
   const tip=add(center,V(.12,h*.30,0));
   for(let i=0;i<11;i++){
    const u=i/11*tau,v=(i+1)/11*tau;
    m.tri(add(center,V(Math.cos(u)*radius,.16*Math.sin(u*2+a),Math.sin(u)*radius)),tip,add(center,V(Math.cos(v)*radius,.16*Math.sin(v*2+a),Math.sin(v)*radius)),mul(foliage,.82+r()*.29));
   }
  }
  return;
 }
 for(let j=0;j<6;j++){
  const a=j*2.40, l=h*(.13+r()*.12), reach=V(Math.cos(a)*l,h*(.14+r()*.21),Math.sin(a)*l),end=add(q,reach);
  m.tube([[mix(p,q,.81),h*.016],[end,h*.005]],trunk,2,6);
  m.ell(end,V(h*(.16+r()*.09),h*(.13+r()*.055),h*(.16+r()*.09)),mul(foliage,.83+r()*.26),0,9,6,.17);
 }
}
function plant(m,x,y,z,h,seed,fern=false){
 const r=rng(seed),count=fern?8:4;
 for(let i=0;i<count;i++){
  const a=r()*tau, dir=V(Math.cos(a),0,Math.sin(a)), other=V(-dir[2],0,dir[0]);
  const paint=rgb(r()>.55?'829551':'566d40');
  if(fern){
   const spine=t=>add(V(x,y+.025,z),add(mul(dir,h*t*.95),V(0,h*(1.4*t-.86*t*t),0)));
   for(let k=1;k<=8;k++){
    const t=k/9,center=spine(t),next=spine(t+.12);
    for(const side of [-1,1]){
     const tip=add(next,add(mul(other,side*h*.31*Math.sin(t*Math.PI)),V(0,.045*h,0)));
     m.tri(center,tip,mix(center,next,.8),paint,0,[V(0,1,0),V(0,1,0),V(0,1,0)]);
    }
   }
  }else{
   const root=V(x,y,z),top=add(root,add(mul(dir,h*.48),V(0,h*(.45+r()*.53),0)));
   m.tri(add(root,mul(other,.024)),add(root,mul(other,-.024)),top,paint,0,[V(0,1,0),V(0,1,0),V(0,1,0)]);
  }
 }
}
function path(m,points,width,color,raised=false,details=false){
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],side=norm(cross(sub(b,a),V(0,1,0)));
  const steps=Math.ceil(Math.hypot(...sub(b,a))/.20);
  for(let j=0;j<steps;j++){
   const p=mix(a,b,j/steps),q=mix(a,b,(j+.99)/steps), off=mul(side,width/2);
   if(raised){
    const center=mix(p,q,.5);
    m.box(center,V(width,.09,Math.hypot(...sub(q,p))+.008),mul(color,.88+.14*Math.sin(i*8+j*4.8)**2),2,Math.atan2(-side[2],-side[0]));
    if(details&&j%5===0)for(const edge of [-.42,.42]){
     const nail=add(center,add(mul(side,width*edge),V(0,.047,0)));
     m.quad(add(nail,V(-.014,0,-.014)),add(nail,V(-.014,0,.014)),add(nail,V(.014,0,.014)),add(nail,V(.014,0,-.014)),rgb('554a3a'));
    }
   }
   else m.quad(add(p,off),add(q,off),sub(q,off),sub(p,off),color);
  }
 }
}
function barrier(m,a,b){
 const c=rgb('55594c'), n=Math.ceil(Math.hypot(...sub(a,b))/1.85);
 for(let i=0;i<=n;i++){
  const p=mix(a,b,i/n);
  m.box(add(p,V(0,.69,0)),V(.11,1.38,.11),c,2);
 }
 for(const h of [.20,.45,.69,.94,1.19])m.tube([[add(a,V(0,h,0)),.022],[add(b,V(0,h,0)),.022]],c,0,4);
 const bars=Math.ceil(Math.hypot(...sub(a,b))/.20);
 for(let i=0;i<=bars;i++)m.box(add(mix(a,b,i/bars),V(0,.70,0)),V(.024,1.10,.024),c);
}
function pavilion(m,x,z){
 const p=(a,b,c)=>V(x+a,b,z+c);
 for(const a of [-2,2])for(const c of [-1.27,1.27]){
  m.box(p(a,1.20,c),V(.18,2.45,.18),wood,2);
 }
 m.box(p(0,.235,0),V(4.35,.20,2.88),wood,2);
 for(const side of [-1,1]){
  const a=p(-2.35,2.42,side*1.64),b=p(2.35,2.42,side*1.64),c=p(2.35,3.21,0),d=p(-2.35,3.21,0);
  m.quad(a,b,c,d,rgb('524f3e'),2);m.quad(d,c,b,a,rgb('524f3e'),2);
  for(let t=-2.3;t<2.35;t+=.21)m.tube([[p(t,2.45,side*1.64),.034],[p(t,3.24,0),.034]],rgb('5e5b4b'),2,5);
 }
 m.tube([[p(-2.4,3.24,0),.075],[p(2.4,3.24,0),.075]],wood,2,8);
}
function person(m,p,angle,shirt,scale=1,ranger=false,stride=0){
 m.transform=(v,w)=>{
  const c=Math.cos(angle),s=Math.sin(angle);
  return add(mul(V(v[0]*c+v[2]*s,v[1],-v[0]*s+v[2]*c),scale),mul(p,w));
 };
 const pants=rgb(ranger?'444943':'414d58'), skin=rgb('bb916c'), cloth=rgb(shirt);
 for(const s of [-1,1]){
  const swing=s*.21*Math.sin(stride);
  m.tube([[V(s*.10,.94,0),.095],[V(s*.108,.49,s*.045+swing*.44),.069],[V(s*.105,.12,s*.13+swing),.052]],pants,0,9);
  m.ell(V(s*.105,.065,s*.13+.064+swing),V(.077,.059,.127),rgb('343832'),0,8,5);
  m.tube([[V(s*.17,1.43,0),.082],[V(s*.25,1.20,.04),.063],[V(s*.24,.99,.14),.054]],cloth,0,9);
  m.ell(V(s*.24,.96,.143),V(.055,.078,.051),skin,0,8,5);
 }
 m.tube([[V(0,.88,0),.15,.10],[V(0,1.16,0),.17,.102],[V(0,1.39,0),.21,.109],[V(0,1.49,0),.11,.082]],cloth,2,12);
 m.ell(V(0,1.63,.023),V(.095,.137,.099),skin,0,10,7);
 m.ell(V(0,1.70,.015),V(.102,.078,.102),rgb(ranger?'575543':'4d392f'),0,10,7);
 if(ranger)m.box(V(0,1.23,-.145),V(.26,.39,.17),rgb('4e5143'),2);
 m.transform=null;
}
function kiosk(m,x,z,souvenirs,details=false){
 const color=rgb(souvenirs?'536e9a':'bb804d');
 m.box(V(x,.67,z),V(2.35,.90,1.34),wood,2);
 m.box(V(x,1.15,z),V(2.54,.12,1.48),rgb('ded0a1'));
 for(const dx of [-1.04,1.04])for(const dz of [-.54,.54])
  m.box(V(x+dx,1.65,z+dz),V(.11,1.15,.11),wood,2);
 for(let i=0;i<8;i++)m.box(V(x-1.10+i*.315,2.25,z),V(.315,.12,1.65),i%2===0?color:cream,0,.0);
 for(let i=0;i<4;i++)m.box(V(x-.69+i*.46,1.30,z+.32),V(.23,.18,.20),i%2?color:cream);
 if(details){
  for(const dz of [-.69,.69]){
   m.box(V(x,.91,z+dz),V(2.36,.10,.045),rgb('b28c5a'),2);
   m.box(V(x,.49,z+dz),V(2.36,.10,.045),rgb('b28c5a'),2);
   m.box(V(x,2.44,z+dz),V(1.05,.26,.055),rgb('403b31'),2);
   for(let i=0;i<3;i++)m.box(V(x+(i-1)*.22,2.44,z+dz*1.06),V(.12,.12,.028),i===1?cream:color);
  }
  for(const dx of [-.86,.86])m.box(V(x+dx,1.30,z-.32),V(.16,.18,.17),rgb(souvenirs?'a0a776':'a85e42'));
 }
}
const presets={
 visitor:{eye:V(-25.8,6.1,15.2),target:V(-17.9,.65,10.45),fov:52,mist:rgb('b4c6a9'),sun:norm(V(-.53,.81,.45)),cavern:0,title:'Parkbesuch'},
 canopy:{eye:V(9,9.3,17),target:V(3.2,.7,6.6),fov:54,mist:rgb('b5c8ae'),sun:norm(V(-.52,.83,.37)),cavern:.12,title:'Baumkronental'},
 river:{eye:V(8.2,8.35,16.8),target:V(3.2,.3,6.6),fov:55,mist:rgb('b0c9b0'),sun:norm(V(-.48,.85,.39)),cavern:.08,title:'Flusstal'},
 basalt:{eye:V(8,8.05,16.3),target:V(3.2,.9,6.9),fov:55,mist:rgb('949195'),sun:norm(V(-.50,.81,.41)),cavern:.6,title:'Basaltkammer'},
 mist:{eye:V(8,8.05,16.3),target:V(3.2,.9,6.9),fov:55,mist:rgb('a1b5b1'),sun:norm(V(-.50,.81,.41)),cavern:.40,title:'Nebelsenke'},
 grove:{eye:V(8.0,8.05,16.3),target:V(3.2,.9,6.9),fov:55,mist:rgb('a1af88'),sun:norm(V(-.50,.81,.41)),cavern:.25,title:'Farnwald'},
 expanded:{eye:V(20,21,35),target:V(0,.38,-3.7),fov:48,mist:rgb('b4c6a9'),sun:norm(V(-.53,.81,.45)),cavern:0,title:'Waldpark'},
 trail:{eye:V(13,7.7,18.5),target:V(9,1,6.6),fov:51,mist:rgb('b4c6a9'),sun:norm(V(-.53,.81,.45)),cavern:0,title:'Waldpfad'},
 park:{eye:V(20,19,32),target:V(0,.4,-2.7),fov:47,mist:rgb('b4c6a9'),sun:norm(V(-.53,.81,.45)),cavern:0,title:'Waldpark'},
 cave:{eye:V(8.0,8.05,16.3),target:V(3.2,.9,6.9),fov:55,mist:rgb('81988a'),sun:norm(V(-.51,.80,.33)),cavern:1,title:'Verborgenes Tal'},
 young:{eye:V(5.4,2.34,6.6),target:V(.55,1.30,-.25),fov:49,mist:rgb('a0ae83'),sun:norm(V(-.42,.84,.42)),cavern:0,title:'Ruhiger Nestplatz'}
};
function lakeShape(scene,world){
 if(scene==="cave")return {x:-3,z:-6.6,rx:6.7,rz:4.3};
 const size=DinoWorld.placement(world,"fence") ?? DinoWorld.fixedSites.fence;
 const center=DinoWorld.placement(world,"water")??DinoWorld.positionInPen(world,"fence",3.1,-2.9);
 return {...center,rx:3.7*size.width/24,rz:2.95*size.depth/15.5};
}
function groundHeight(scene,x,z,water=true,lake=null){
 const cave=scene==='cave',young=scene==='young';
 const raw=.19*Math.sin(x*.48+z*.13)*Math.cos(z*.54)+.095*Math.sin(x*1.1-z*.79);
 if(young)return raw*.40;
 if(scene==="canopy")return raw+1.04*smooth(0,4,x)*smooth(2.7,6.4,z);
 if(scene==="river"){
  const {far,near}=DinoWorld.riverFord, center=(far+near)/2;
  return raw-.68*(1-smooth(1.0,2.0,Math.abs(z-center)));
 }
 const pond=lake ?? lakeShape(scene,null);
 const bank=Math.hypot((x-pond.x)/pond.rx,(z-pond.z)/pond.rz);
 const depression=water?(1-smooth(.68,1.21,bank))*(cave?.80:.62):0;
 return raw-depression+(cave?.17*smooth(0,14,Math.abs(x+2)):0);
}
function geometry(scene,world=null){
 const grove=scene==='grove',cave=scene==='cave',young=scene==='young',river=scene==='river',canopy=scene==='canopy';
 const deep=scene==='basalt'||scene==='mist', park=!DinoWorld.animalArea(scene)&&!young;
 const m=new Mesh(),r=rng(cave?71:grove?803:scene==="basalt"?266:scene==="mist"?489:river?531:147);
 const b=world?.buildings;
 const water=cave||(park&&(!b||Boolean(b.water)));
 const lake=lakeShape(scene,park?world:null);
 const bank=(x,z)=>Math.hypot((x-lake.x)/lake.rx,(z-lake.z)/lake.rz);
 const height=(x,z)=>groundHeight(scene,x,z,water,lake);
 const roads=park?DinoWorld.parkRoads(world):[];
 const clearRoad=(x,z)=>roads.length>0&&DinoWorld.nearestRoad({x,z},roads).distance<1.38;
 const buildings=park?["gate","snack","souvenir","deck","riverView","feedStore","garden","rangerStation","railHome","railStop"].map(key=>DinoWorld.placement(world,key)).filter(Boolean):[];
 const freeOfBuildings=(x,z)=>buildings.some(p=>Math.abs(p.x-x)<2.05&&Math.abs(p.z-z)<1.65);
 const habitats=park?DinoWorld.habitatKeys.map(key=>DinoWorld.placement(world,key)).filter(Boolean):[];
 const soil=(x,z)=>{
  const damp=water && !young && bank(x,z)<1.17+.08*Math.sin(z*1.58+x), nearNest=young&&Math.hypot(x-1.6,z+.8)<1.13;
  const patch=.40+.23*Math.sin(x*.67+z*.48)+.17*Math.cos(z*.93-x*.38);
  if(river&&z>-.15&&z<7.75)return mix(rgb('938061'),rgb('c5af82'),patch);
  if(damp||nearNest)return mix(rgb('554936'),rgb('817356'),patch);
  return mix(rgb(cave?'43593c':grove?'485e3c':'586b42'),rgb(cave?'6e7956':grove?'7e8d55':'899251'),patch);
 };
 const d=(cave||grove||deep||river)?.93:.76;
 const bounds=cave?[-27,27,-32,23]:[-32,32,-36,26];
 for(let z=bounds[2];z<bounds[3];z+=d)for(let x=bounds[0];x<bounds[1];x+=d){
  const pt=(a,b)=>V(a,height(a,b),b);
  m.quad(pt(x,z),pt(x,z+d),pt(x+d,z+d),pt(x+d,z),soil(x,z),4);
 }
 if(water&&!young){
  const surface=V(lake.x,cave?-.25:-.28,lake.z),w=lake.rx*1.28,d=lake.rz*1.28;
  m.quad(add(surface,V(-w,0,-d)),add(surface,V(-w,0,d)),add(surface,V(w,0,d)),add(surface,V(w,0,-d)),rgb(cave?'476e68':'527874'),3);
 }
 const point=(x,z)=>V(x,height(x,z),z);
 const trackMarks=(x,z)=>{
  for(let i=0;i<5;i++){
   const a=x+(i%2)*.34,d=z+i*.42-.84;
   m.ell(V(a,height(a,d)+.039,d),V(.15,.024,.20),rgb('674d39'),0,8,5);
   for(let toe=-1;toe<=1;toe++)m.ell(V(a+toe*.112,height(a,d)+.04,d-.15),V(.049,.024,.13),rgb('674d39'),0,7,5);
  }
 };
 const shrubs=young?106:143;
 for(let i=0;i<shrubs;i++){
  const x=(r()-.5)*(young?23:47),z=r()*(young?18:46)-(young?11:29);
  if(river&&z>-.05&&z<10)continue;
  if((!young&&bank(x,z)<1.22)||(park&&(clearRoad(x,z)||freeOfBuildings(x,z)))||(young&&x>-2&&x<3&&z>-2&&z<1.6))continue;
  m.ell(add(point(x,z),V(0,.15,0)),V(.31+r()*.7,.19+r()*.36,.32+r()*.35),rgb(r()>.44?'526740':'6a7849'),0,8,5,.18);
 }
 for(let i=0;i<2050;i++){
  const x=(r()-.50)*(young?24:50),z=r()*(young?17:45)-(young?11:28);
  if(river&&z>-.05&&z<10)continue;
  if((!young&&bank(x,z)<.99)||(park&&(clearRoad(x,z)||freeOfBuildings(x,z)))||(young&&x>.1&&x<2.8&&z>-1.9&&z<1.0))continue;
  plant(m,x,height(x,z),z,.115+r()*.26,i*509,i%19===0);
 }
 for(let i=0;i<85;i++){
  const x=(r()-.5)*53,z=r()*39-33;
  const clear=park?(clearRoad(x,z)||freeOfBuildings(x,z)||habitats.some(site=>Math.abs(x-site.x)<site.width/2+.6&&Math.abs(z-site.z)<site.depth/2+.6)): (grove||deep||river)?(x>-12&&x<14&&z>-10): young?(z>-.95&&Math.abs(x)<8):(Math.abs(x+1)<11&&z>-16);
  if(clear||(!young&&bank(x,z)<1.20))continue;
  tree(m,x,z,height(x,z),2.1+r()*(cave?3.5:4.5),i*29+23);
 }
 if(water||young)for(let i=0;i<65;i++){
  const a=r()*tau, distance=.97+r()*.31;
  const x=young?1.6+Math.cos(a)*1.25*distance:lake.x+Math.cos(a)*lake.rx*distance;
  const z=young?-.8+Math.sin(a)*1.08*distance:lake.z+Math.sin(a)*lake.rz*distance;
  if(i%3===0)m.ell(add(point(x,z),V(0,.05,0)),V(.13+r()*.36,.09+r()*.25,.16+r()*.34),mul(stone,.71+r()*.27),2,8,5,.19);
  else if(i%4===0)plant(m,x,height(x,z),z,.33+r()*.34,i*31,true);
 }
 if(park){
  const visiblePens=world?habitats:[DinoWorld.fixedSites.fence];
  for(const site of visiblePens){
   const left=site.x-site.width/2,right=site.x+site.width/2,back=site.z-site.depth/2,front=site.z+site.depth/2;
   const corners=[V(left,0,front),V(right,0,front),V(right,0,back),V(left,0,back)];
   for(let i=0;i<4;i++)barrier(m,corners[i],corners[(i+1)%4]);
  }
  for(const [a,b] of roads)path(m,[V(a[0],.30,a[1]),V(b[0],.30,b[1])],2.2,wood,true,scene==="visitor");
  const rail=world?DinoWorld.railRoute(world):[];
  for(let i=1;i<rail.length;i++){
   const [ax,az]=rail[i-1],[bx,bz]=rail[i],heading=Math.atan2(bx-ax,bz-az);
   for(const side of [-.25,.25]){
    const x=Math.cos(heading)*side,z=-Math.sin(heading)*side;
    path(m,[V(ax+x,.37,az+z),V(bx+x,.37,bz+z)],.065,rgb('686e62'));
   }
  }
  const gate=world?DinoWorld.placement(world,"gate"):DinoWorld.visitorEntry;
  if(gate){
   for(const z of [-1.22,1.22])m.box(V(gate.x,1.38,gate.z+z),V(.20,2.75,.20),wood,2);
   m.box(V(gate.x,2.68,gate.z),V(.21,.32,2.64),rgb('ae8758'),2);
  }
  for(const key of ["snack","souvenir"]){
   const stand=DinoWorld.placement(world,key);
   if(stand)kiosk(m,stand.x,stand.z,key==="souvenir",scene==="visitor");
  }
  const deck=DinoWorld.placement(world,"deck");
  if(deck)pavilion(m,deck.x,deck.z);
  const store=DinoWorld.placement(world,"feedStore");
  if(store){
   const {x,z}=store;
   m.box(V(x,.72,z),V(2.65,1.42,1.90),rgb('806544'),2);
   m.box(V(x,1.61,z),V(2.84,.23,2.1),rgb('577c60'),2);
   m.box(V(x,.62,z+.97),V(.90,1.18,.08),rgb('574b32'),2);
   m.box(V(x,1.37,z+1.01),V(.85,.33,.06),rgb('b8cb8c'),2);
   for(const a of [-.90,.92])m.box(V(x+a,.23,z+.89),V(.48,.44,.47),rgb('b09158'),2);
  }
  const garden=DinoWorld.placement(world,"garden");
  if(garden){
   const {x,z}=garden;
   m.box(V(x,.08,z),V(2.94,.18,2.1),rgb('705637'),2);
   for(const dx of [-.88,0,.88])for(const dz of [-.63,0,.63])
    plant(m,x+dx,.18,z+dz,.47,8319+Math.round((dx+dz)*149),true);
   for(const side of [-1,1])m.box(V(x+side*1.46,.18,z),V(.09,.36,2.1),wood,2);
  }
  for(const [key,color] of [["rangerStation","79955e"],["railHome","537c84"],["railStop","537c84"]]){
   const site=DinoWorld.placement(world,key);
   if(!site)continue;
   for(const dx of [-1.27,1.27])for(const dz of [-.87,.87])
    m.box(V(site.x+dx,.83,site.z+dz),V(.13,1.66,.13),wood,2);
   m.box(V(site.x,1.70,site.z),V(3.07,.20,2.12),rgb(color),2);
   m.box(V(site.x,.24,site.z),V(2.90,.32,1.98),wood,2);
  }
  const platform=DinoWorld.placement(world,"riverView");
  if(platform){
   const {x,z}=platform;
   m.box(V(x,.38,z),V(3.0,.38,2.14),wood,2);
   for(let i=0;i<11;i++)m.box(V(x-1.37+i*.274,.59,z),V(.252,.09,2.12),rgb(i%2?'a67c50':'b88959'),2);
   for(const a of [-1.34,1.34])m.box(V(x+a,.86,z),V(.15,1.09,.15),wood,2);
   m.box(V(x,1.33,z),V(2.84,.17,.17),wood,2);
   m.box(V(x,1.62,z),V(1.26,.46,.12),rgb('466d71'),2);
  }
  for(const [id,prefix] of [["tric",""],["stego","stego"],["ankylo","ankylo"],["para","para"],["iguano","iguano"],["brachio","brachio"]]){
   const key=kind=>prefix?prefix+kind[0].toUpperCase()+kind.slice(1):kind;
   const drink=DinoWorld.placement(world,key("water"));
   if(drink&&id==="iguano"){
    const {x,z}=drink,y=height(x,z);
    m.ell(V(x,y+.045,z),V(2.56,.19,1.56),rgb('b9a17a'),2,15,7);
    m.ell(V(x,y+.18,z),V(2.14,.085,1.23),rgb('507f82'),3,17,7);
    for(let i=0;i<6;i++)plant(m,x-2.09+i*.54,y,z-1.05,.43,5551+i*51,true);
   }else if(drink&&id!=="tric"){
    const {x,z}=drink,y=height(x,z);
    m.box(V(x,y+.10,z),V(3.0,.30,1.67),stone,2);
    m.box(V(x,y+.26,z),V(2.72,.026,1.40),rgb('597a73'),3);
   }
   const food=DinoWorld.placement(world,key("food"));
   if(food){
    const {x,z}=food,y=height(x,z);
    if(id==="tric"){
     m.box(V(x,y+.13,z),V(1.35,.24,.68),wood,2);
     for(let i=0;i<5;i++)m.ell(V(x-.47+i*.22,y+.31,z),V(.20,.15,.25),rgb(i%2?'637c3f':'72834c'),0,8,6,.16);
    }else if(id==="brachio"){
     tree(m,x-.78,z,y,4.8,9258);
     tree(m,x+.8,z+.25,y,4.1,8271);
    }else for(let i=0;i<10;i++){
     const a=x-1+(i%5)*.39,d=z-.18+Math.floor(i/5)*.45;
     plant(m,a,height(a,d),d,.55,52+i*12,true);
    }
   }
   const shelter=DinoWorld.placement(world,key("refuge"));
   if(shelter)for(let i=0;i<4;i++){
    const x=shelter.x-1.22+i*.81,z=shelter.z+(i%2)*.61;
    if(id==="ankylo")m.ell(add(point(x,z),V(0,.70,0)),V(.65,.94,.70),stone,2,9,7,.16);
    else tree(m,x,z,height(x,z),3.7+i*.16,128+i*71);
   }
  }
  for(const [i,item] of (world?.decorations??[]).entries()){
   const {kind,x,z}=item,y=height(x,z);
   if(kind==="tree")tree(m,x,z,y,3.9,83+i*69);
   else {
    m.box(V(x,y+.48,z),V(1.5,.14,.53),wood,2);
    m.box(V(x,y+.77,z+.26),V(1.5,.39,.11),wood,2);
    for(const dx of [-.57,.57])m.box(V(x+dx,y+.22,z),V(.13,.44,.47),stone,2);
   }
  }
  if(world){
   for(let i=0;i<19;i++){
    const a=i/19*tau;
    if(Math.sin(a)>.32)continue;
    const [x,z]=[13.0+Math.cos(a)*1.73,.40+Math.sin(a)*1.13];
    m.ell(V(x,height(x,z)+.48+.38*Math.abs(Math.cos(a)),z),V(.63+r()*.45,.68+r()*1.08,.61+r()*.49),mul(stone,.66+r()*.32),2,8,6,.22);
   }
   if(world.discovered<3)for(const trail of [[8.6,8.8],[10.1,4.5],[11.4,2.4]]){
    const [x,z]=trail;
    for(let i=0;i<3;i++)m.ell(V(x-.17+i*.17,height(x-.17+i*.17,z+.06*Math.abs(i-1))+.025,z+.06*Math.abs(i-1)),V(.085,.021,.12),rgb('564836'),0,7,5);
    m.ell(V(x,height(x,z)+.026,z+.18),V(.25,.023,.24),rgb('594b38'),0,9,5);
   }
  }
  if(!world){
   dinosaur(m,point(-2.2,1.8),.16,1.13,'887b61',.06);
   dinosaur(m,point(6.9,-1.7),-2.84,.93,'7e7861',.58);
   dinosaur(m,point(1.43,2.40),-.04,.55,'a28a62',.13);
  }
 }else if(canopy){
  const pathEnd=[V(6.6,height(6.6,8.7)+.33,8.7),V(4.8,height(4.8,6.5)+.37,6.5),V(2.9,height(2.9,5.1)+.33,5.1)];
  path(m,pathEnd,1.6,wood,true);
  for(const [x,z] of [[-8,-2.5],[-5.7,-3.8],[-1.2,-4.5],[1.9,-4.9],[5,-3.9],[8,-1.7],[10,5.5]])
   tree(m,x,z,height(x,z),4.3+r()*1.7,829+Math.floor(x*25));
  trackMarks(-.7,2.6);
  trackMarks(-6.8,.3);
 }else if(river){
  const {x:fordX,near,far}=DinoWorld.riverFord;
  m.quad(V(-32,-.17,far-.40),V(-32,-.17,near+.30),V(32,-.17,near+.30),V(32,-.17,far-.40),rgb('43868c'),3);
  for(let i=0;i<19;i++){
   const x=-15+r()*31,z=far+.35+r()*2.5;
   m.box(V(x,-.151,z),V(.35+r()*1.7,.009,.052),rgb('77b0ab'),3);
  }
  for(let i=0;i<8;i++){
   const z=far-.05+i*.50,x=fordX+(i%2===0?.37:-.37);
   m.ell(V(x,-.12,z),V(.95,.23,.49),rgb(i%2?'bbb29d':'c8bfa9'),2,10,6,.10);
  }
  for(let i=0;i<28;i++){
   const x=-16+r()*32,z=i%2?far-.71:near+.34;
   if(Math.abs(x-fordX)<2.1)continue;
   plant(m,x,height(x,z),z,.40+r()*.64,627+i*23,true);
  }
  for(const [x,z,h] of [[-8,-2.5,5],[-5.8,-2.3,4],[-3.4,-5.5,5.5],[1,-5.6,6.5],[6,-4,4],[12,7,5]]){
   tree(m,x,z,height(x,z),h,794+Math.floor(h*12));
  }
  trackMarks(-3.3,6.7);
 }else if(deep){
  const basalt=scene==="basalt";
  const rock=rgb(basalt?'5c5760':'788982');
  for(let i=0;i<48;i++){
   const side=i%2?1:-1,x=side*(11+r()*12),z=5-r()*32,h=1.2+r()*(basalt?7:4);
   m.ell(add(point(x,z),V(0,h*.40,0)),V(1.1+r()*2,h,1.1+r()*2),rock,2,10,7,.18);
  }
  for(let i=0;i<45;i++){
   const x=(r()-.5)*18,z=-8+r()*15;
   if(Math.abs(x)<4&&z>1)continue;
   plant(m,x,height(x,z),z,.34+r()*.70,i*31+83,true);
  }
  if(!basalt){
   if(world?.explorationTarget===5){
    trackMarks(4.7,5.7);
    for(const x of [-8,-6])m.ell(add(point(x,0),V(0,.64,0)),V(.65,1.36,.62),rgb('a9ad91'),2,10,7,.16);
   }
   m.quad(V(-9,.055,-7),V(-9,.055,-2.8),V(8,.055,-2.8),V(8,.055,-7),rgb('668984'),3);
   for(let i=0;i<22;i++)plant(m,i*.72-8,height(i*.72-8,-2.6),-2.6,.65,830+i*22,true);
  }
 }else if(grove){
  if(world?.explorationTarget===4){
   trackMarks(-4.8,6.4);
   for(const [x,z,h] of [[-8.6,-.6,1.2],[-7.4,-1.7,1.35],[-5.25,-.6,1.56]]){
    m.ell(add(point(x,z),V(0,.52,0)),V(.65,h,.56),rgb('9e9c85'),2,10,6,.19);
   }
  }
  for(let i=0;i<38;i++){
   const x=(r()-.5)*43,z=-5-r()*17;
   if(z<-12||Math.abs(x)>13)
    m.ell(add(point(x,z),V(0,r()*1.8,0)),V(.6+r()*3,.7+r()*3,.6+r()*2),rgb('69735e'),2,10,7,.18);
  }
  for(let i=0;i<56;i++){
   const x=(r()-.5)*23,z=(r()-.58)*19;
   if(Math.abs(x)>3||z<-.5)plant(m,x,height(x,z),z,.48+r()*.64,i*127+11,true);
  }
 }else if(cave){
  const rock=rgb('676c62'), dark=rgb('454a43');
  for(let i=0;i<55;i++){
   const x=(i%2?1:-1)*(12+r()*13)-2,z=r()*45-32,h=3+r()*8;
   m.ell(V(x,h*.30,z),V(1.4+r()*4,h*.66,1.6+r()*3),mul(rock,.69+r()*.40),2,9,7,.21);
  }
  for(let i=0;i<32;i++){
   const x=r()*48-24,z=-21-r()*9,h=4+r()*7;
   m.ell(V(x,h*.55,z),V(2+r()*4,h,2+r()*4),mul(rock,.70+r()*.33),2,9,7,.19);
  }
  // Keep the walkable corridor and the space behind the ranger clear of overhangs.
  for(let i=0;i<13;i++){
   const x=(i%2===0?-1:1)*(11.5+r()*8),z=-13+r()*18;
   m.ell(V(x,10+r()*2,z),V(2+r()*2,2.7+r()*2,1.8+r()*4),mul(dark,.73+r()*.4),2,9,7,.21);
  }
  for(let i=0;i<20;i++){
   const x=r()*34-17,z=r()*23-13;
   if(x<-10.8||x>11.8||z<-6.5)m.ell(add(point(x,z),V(0,.36,0)),V(.29+r()*1.7,.35+r()*.95,.31+r()*1.1),mul(rock,.65+r()*.34),2,10,7,.21);
  }
  if(world?.stego.searching || world?.stego.trail >= DinoWorld.fernTrail.length){
   const [fern,track,entrance]=DinoWorld.fernTrail;
   for(let i=0;i<6;i++)plant(m,fern.x+i*.15,height(fern.x,fern.z),fern.z+(i%2)*.19,.55+i*.04,311+i*131,true);
   for(let i=0;i<5;i++){
    const x=track.x+(i%2)*.31,z=track.z+i*.28-.56;
    m.ell(V(x,height(x,z)+.034,z),V(.17,.028,.24),rgb('57452c'),0,8,5);
   }
   for(const [x,z,r] of [[entrance.x-1.2,entrance.z-.8,1.2],[entrance.x+1.1,entrance.z-.7,1.1],
                         [entrance.x+.1,entrance.z-1.35,1.05]])
    m.ell(add(point(x,z),V(0,.71,0)),V(r,1.45,r*.69),stone,2,10,7,.14);
  }
  for(let i=0;i<13;i++)plant(m,3+(r()-.5)*18,.14,4+r()*7,.53+r()*.77,747+i*91,true);
  if(!world)person(m,point(5.1,10.05),3.39,'a48548',1,true);
  if(!world){
   dinosaur(m,point(-.43,-.65),-.43,1.12,'8d8061',.03);
   dinosaur(m,point(-5.4,-3.3),-2.45,.89,'7f795f',.68);
   dinosaur(m,point(-2.78,-1.6),-.55,.56,'a58b65',.18);
  }
 }else{
  for(const [x,z,h] of [[-5,-2,5.2],[-4,-3.8,5.1],[-1,-5.5,4.1],[2.5,-4.7,5.9],[5,-4,4.1],[7,-2.3,5.4],[-6,3,4.3]])tree(m,x,z,height(x,z),h,378+Math.floor(h*12));
  for(let i=0;i<24;i++){
   const a=r()*tau,x=Math.cos(a)*(3.0+r()*3),z=Math.sin(a)*(2.55+r()*2)-.7;
   plant(m,x,height(x,z),z,.38+r()*.53,i*211,true);
  }
  for(let i=0;i<18;i++){
   const a=i/18*tau;
   const p=V(1.66+.57*Math.cos(a),.045,-.95+.43*Math.sin(a));
   m.ell(p,V(.22,.075,.08),rgb('736653'),2,9,5,.18);
  }
  for(let i=0;i<3;i++)m.ell(V(1.50+i*.223,.117,-.97+.19*(i%2)),V(.13,.16,.11),rgb('f0d7a1'),0,11,8);
  dinosaur(m,point(-1.65,-1.3),.15,1.09,'82765e',.40);
  dinosaur(m,point(1.15,1.17),.10,.53,'a98d65',.02);
 }
 const deeper=DinoWorld.deepAreas.find(region=>region.from===scene&&world?.buildings?.[region.kit]);
 if(deeper){
  for(const [i,mark] of deeper.trail.entries()){
   const p=point(mark.x,mark.z);
   if(i===0)for(let k=0;k<4;k++)m.ell(add(p,V(k*.23,.03,k*.23)),V(.10,.024,.20),rgb('525044'),0,7,5);
   else for(const offset of [-1.05,1.08])m.ell(add(p,V(offset,.64,-.42)),V(.69,1.34,.65),stone,2,9,7,.16);
  }
 }
 return new Float32Array(m.data);
}
function viewDirections(yaw){
 return {front:[-Math.sin(yaw),-Math.cos(yaw)],right:[Math.cos(yaw),-Math.sin(yaw)]};
}
function visitorEntranceYaw(world,position){
 const {routes,active}=DinoWorld.navigation(world);
 const route=Object.values(routes)[0];
 const road=DinoWorld.nearestRoad(position,active);
 const ahead=route?.find(([x,z])=>Math.hypot(x-position.x,z-position.z)>.45)
   ?? (road?active[road.index].reduce((a,b)=>Math.hypot(a[0]-position.x,a[1]-position.z)>
     Math.hypot(b[0]-position.x,b[1]-position.z)?a:b):null);
 return ahead?Math.atan2(position.x-ahead[0],position.z-ahead[1]):0;
}
function getVisitorFrame(world,visit,width,height,yaw,pitch,zoom){
 const s=presets.visitor,{x,z}=visit.position,{front}=viewDirections(yaw);
 const terrain=groundHeight("visitor",x,z,world.buildings.water,lakeShape("visitor",world));
 const eye=V(x,visit.train?1.54:Math.max(.32,terrain)+1.62,z);
 const direction=V(front[0]*Math.cos(pitch),Math.sin(pitch),front[1]*Math.cos(pitch));
 const aspect=width/height;
 const verticalFov=2*Math.atan(Math.tan(Math.PI/5.5)/Math.min(1,aspect))*180/Math.PI;
 const fov=clamp(verticalFov*zoom,50,100);
 return {eye,proj:matMul(lens(aspect,fov),look(eye,add(eye,direction))),light:visitorLight,
   sun:s.sun,mist:s.mist,cavern:0};
}
const visitorLight=matMul(ortho(29,27,1,86),look(add(V(5,.2,0),mul(presets.visitor.sun,40)),V(5,.2,0)));
function getFrame(scene,width,height,orbit=0,pitch=0,zoom=1,follow=null){
 const s=presets[scene],d=sub(s.eye,s.target);
 const target=follow ? add(s.target,V(follow.x,0,follow.z)) : s.target;
 const az=Math.atan2(d[0],d[2])+orbit,el=clamp(Math.atan2(d[1],Math.hypot(d[0],d[2]))+pitch,s.cavern>0?.41:.10,s.cavern>0?.81:.96);
 const distance=Math.hypot(...d)*zoom*Math.max(1,Math.sqrt(.98/(width/height)));
 const eye=add(target,mul(V(Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)),distance));
 const sunAt=scene==='cave'?V(-2,0,-4):scene==='expanded'||scene==='visitor'?V(5,.2,0):V(0,.2,-1);
 const light=matMul(ortho(scene==='young'?17:scene==='expanded'?34:29,scene==='young'?17:27,1,86),look(add(sunAt,mul(s.sun,40)),sunAt));
 return {eye,proj:matMul(lens(width/height,s.fov),look(eye,target)),light,sun:s.sun,mist:s.mist,cavern:s.cavern};
}

const guestPaint=['8c7855','7c9a9d','b07a60','afa486','997454','8f997b','b77f70','a88d60','7c8a9d','9e7756'];
const crowdModels = new Map();
function crowdPerson(mesh,position,heading,color,scale,phase,seated=false){
 const pose=seated?"seat":Math.round(Math.sin(phase));
 const key=color+":"+pose;
 let model=crowdModels.get(key);
 if(!model){
  const local=new Mesh(), skin=rgb('bb916c'), cloth=rgb(color);
  const dip=seated?.45:0;
  local.ell(V(0,1.62-dip,0),V(.11,.14,.12),skin,0,6,4);
  local.box(V(0,1.21-dip,0),V(.36,.44,.22),cloth);
  for(const side of [-1,1]){
   if(seated){
    local.box(V(side*.1,.59,.13),V(.15,.14,.38),rgb('414d58'));
    local.box(V(side*.1,.30,.31),V(.14,.46,.14),rgb('414d58'));
   }else local.box(V(side*.104,.48,side*pose*.085),V(.15,.80,.17),rgb('414d58'));
   local.box(V(side*.224,1.16-dip,seated?.08:-side*pose*.06),V(.104,.42,.12),cloth);
  }
  model=new Float32Array(local.data);
  crowdModels.set(key,model);
 }
 addActor(mesh,model,position,heading,scale);
}
function addActor(mesh,model,position,heading,scale){
 const c=Math.cos(heading),s=Math.sin(heading);
 for(let i=0;i<model.length;i+=10){
  const x=model[i],z=model[i+2],nx=model[i+3],nz=model[i+5];
  mesh.data.push((x*c+z*s)*scale+position[0], model[i+1]*scale+position[1],
   (-x*s+z*c)*scale+position[2], nx*c+nz*s,model[i+4],-nx*s+nz*c,
   model[i+6],model[i+7],model[i+8],model[i+9]);
 }
}

function parkWildlife(scene,world,time){
 const m=new Mesh(),pond=lakeShape(scene,world);
 for(const [id,rule] of Object.entries(DinoWorld.speciesInfo)){
  const animals=DinoWorld.herd(world,id),nest=DinoWorld.placement(world,rule.needs[3]);
  if(!animals.admitted||animals.young||animals.care<8||!nest)continue;
  for(let i=0;i<3;i++){
   const x=nest.x+(i-1)*.23,z=nest.z+.85;
   m.ell(V(x,groundHeight(scene,x,z,world.buildings.water,pond)+.15,z),V(.13,.16,.11),rgb('f0d7a1'),0,9,6);
  }
 }
 return new Float32Array(m.data);
}

function habitatActivity(world,id,time,index) {
 const rule=DinoWorld.speciesInfo[id],pen=DinoWorld.placement(world,rule.pen);
 const stops=rule.needs.slice(1).map(key=>DinoWorld.placement(world,key));
 if(!pen||stops.some(item=>!item))return null;
 const cycle=24,beat=8,base=(time+index*3.6)%cycle,active=Math.floor(base/beat),along=base%beat;
 const hungry=DinoWorld.herd(world,id).feed<25;
 const favorites=hungry?[0,2,2]:[0,1,2],focus=stops[favorites[active]];
 const targets=stops.map((site,kind)=>{
  const side=site.z<pen.z?1:-1;
  const {depth}=DinoWorld.mapFootprint(world,rule.needs[kind+1],site);
  return {x:clamp(site.x+(index-1)*1.6,pen.x-pen.width/2+1.6,pen.x+pen.width/2-1.6),
    z:clamp(site.z+side*(depth/2+.5),pen.z-pen.depth/2+1.35,pen.z+pen.depth/2-1.35)};
 });
 const from=targets[favorites[(active+2)%3]],goal=targets[favorites[active]],walking=along<4&&DinoWorld.between(from,goal)>.1;
 const phase=smooth(0,4,along);
 const position={x:from.x+(goal.x-from.x)*phase,z:from.z+(goal.z-from.z)*phase};
 const gaze=walking?{x:goal.x-from.x,z:goal.z-from.z}:{x:focus.x-goal.x,z:focus.z-goal.z};
 return {position,yaw:Math.atan2(-gaze.z,gaze.x),
   pose:walking?Math.round(Math.sin(time*8)):favorites[active]===2?"rest":"drink"};
}

const parkModels=new Map();
function drawParkAnimal(mesh,id,position,yaw,scale,pose){
 if(id==="iguano"){drawIguanodon(mesh,position,yaw,scale,pose);return;}
 const key=id+":"+pose;
 let model=parkModels.get(key);
 if(!model){
  const local=new Mesh(),origin=V(0,0,0),lowered=pose==="drink";
  if(id==="tric")dinosaur(local,origin,0,1,"8c7d61",lowered?.76:.15);
  if(id==="stego")stegosaurus(local,origin,0,1,pose===1?1.4:pose===-1?4.7:0);
  if(id==="ankylo")ankylosaurus(local,origin,0,1);
  if(id==="para")parasaurolophus(local,origin,0,1);
  if(id==="brachio")brachiosaurus(local,origin,0,1);
  model=new Float32Array(local.data);
  if(pose==="rest"||lowered)for(let i=0;i<model.length;i+=10){
    const x=model[i],y=model[i+1];
    model[i+1]=pose==="rest"?y*.70:Math.max(.06,y-Math.max(0,x-.4)*.26);
  }
  parkModels.set(key,model);
 }
 addActor(mesh,model,position,yaw,scale);
}

function tourGroup(m,route,age,duration=DinoWorld.tourDuration){
 const lengths=route.slice(1).map((b,i)=>Math.hypot(b[0]-route[i][0],b[1]-route[i][1]));
 const total=lengths.reduce((sum,n)=>sum+n,0);
 for(let i=0;i<5;i++){
  const t=age-i*.42;
  if(t<0||t>duration-1.75)continue;
  const progress=t<8?t/16:t<12?.5:.5+(t-12)/(2*(duration-13.75));
  let distance=total*progress, segment=0;
  while(segment<lengths.length-1&&distance>lengths[segment])distance-=lengths[segment++];
  const a=route[segment],b=route[segment+1],fraction=clamp(distance/(lengths[segment]||1),0,1);
  const x=a[0]+(b[0]-a[0])*fraction,z=a[1]+(b[1]-a[1])*fraction;
  const heading=Math.atan2(b[0]-a[0],b[1]-a[1]);
  const lane=(i-2)*.29, stopped=t>=8&&t<12;
  crowdPerson(m,V(x+Math.cos(heading)*lane,.33,z-Math.sin(heading)*lane),
    heading,i===0?'3e8385':guestPaint[i],i===3?.72:1,stopped?0:t*8);
 }
}

function workerGeometry(m,scene,world,time){
 const pond=lakeShape(scene,world);
 for(const worker of world.staff){
  const trip=worker.trip;
  if(!trip)continue;
  const age=Math.max(0,time-trip.start),out=age<trip.seconds;
  const progress=clamp(out?age/trip.seconds:2-age/trip.seconds,0,1);
  const x=trip.from.x+(trip.to.x-trip.from.x)*progress;
  const z=trip.from.z+(trip.to.z-trip.from.z)*progress;
  const elevation=(x,z)=>Math.max(0,groundHeight(scene,x,z,world.buildings.water,pond));
  const y=elevation(x,z);
  const direction=Math.atan2(trip.to.x-trip.from.x,trip.to.z-trip.from.z)+(out?0:Math.PI);
  const bearing=[Math.sin(direction),Math.cos(direction)];
  crowdPerson(m,V(x,y,z),direction,'507448',1,time*9);
  const cartX=x+bearing[0]*.63,cartZ=z+bearing[1]*.63,cartY=elevation(cartX,cartZ);
  m.box(V(cartX,cartY+.32,cartZ),V(.52,.27,.68),wood,2,direction);
  if(out)m.box(V(cartX,cartY+.53,cartZ),V(.41,.21,.53),rgb('819653'),1,direction);
  for(const side of [-1,1]){
   const wheel=V(cartX+bearing[1]*.29*side,cartY+.15,cartZ-bearing[0]*.29*side);
   m.ell(wheel,V(.12,.14,.12),rgb('35372b'),2,7,5);
  }
 }
}
function canopyHerdPosition(world,time){
 const stops=[[3.2,-.4],[-1.4,-1.25],[-5.6,-1.8]];
 const next=Math.min(2,world.brachio.notes);
 const from=stops[Math.max(0,next-1)],to=stops[next];
 const phase=clamp((time-(world.brachio.followStart??0))/5,0,1);
 return {x:from[0]+(to[0]-from[0])*phase,z:from[1]+(to[1]-from[1])*phase};
}
function railCar(m,at){
 const {x,z,heading}=at;
 m.box(V(x,.53,z),V(1.05,.44,1.95),rgb('ad7949'),2,heading);
 m.box(V(x,.87,z),V(.92,.20,1.82),rgb('7a913d'),2,heading);
 m.box(V(x,2.25,z),V(1.10,.14,1.90),rgb('507a81'),2,heading);
 for(const side of [-1,1])for(const end of [-1,1]){
  const a=x+Math.cos(heading)*.44*side+Math.sin(heading)*.71*end;
  const b=z-Math.sin(heading)*.44*side+Math.cos(heading)*.71*end;
  m.box(V(a,1.55,b),V(.09,1.41,.09),wood,2);
  m.ell(V(a,.36,b),V(.17,.22,.21),rgb('35372b'),2,7,5);
 }
}
function movingGeometry(scene,world,time,rangerAngle,moving,visit=null){
 const m=new Mesh();
 if(!world)return new Float32Array();
 const cave=scene==='cave',away=DinoWorld.animalArea(scene);
 const water=cave||(!away&&world.buildings.water);
 if(!visit&&DinoWorld.exploring(world)){
  const ranger=away?world.caveRanger:world.ranger;
  const bob=moving?Math.abs(Math.sin(time*8))*.048:0;
  const ground=groundHeight(scene,ranger.x,ranger.z,water,lakeShape(scene,cave?null:world));
  const height=scene==="river"&&DinoWorld.canWalkRiver(ranger)?Math.max(.04,ground):ground;
  person(m,V(ranger.x,height+bob,ranger.z),rangerAngle,'a48548',1,true,moving?time*8:0);
 }
 if(scene==="canopy"){
  const p=canopyHerdPosition(world,time);
  for(let i=0;i<3;i++){
   const x=p.x+(i-1)*1.6,z=p.z-i*.94;
   drawParkAnimal(m,"brachio",V(x,groundHeight(scene,x,z),z),Math.PI,i===2?.46:.81,0);
  }
 }
 if(away)return new Float32Array(m.data);
 if(visit?.train)railCar(m,DinoWorld.routePosition(visit.train.route,(time-visit.train.start)/DinoWorld.railTime));
 const routes=DinoWorld.navigation(world);
 if(world.staff.length)workerGeometry(m,scene,world,time);
 const pond=lakeShape(scene,world);
 for(const [id,rule] of Object.entries(DinoWorld.speciesInfo)){
  const animals=DinoWorld.herd(world,id);
  if(!animals.admitted)continue;
  for(let i=0;i<(animals.young?3:2);i++){
   const activity=habitatActivity(world,id,time,i);
   if(!activity)continue;
   const {x,z}=activity.position;
   const ground=groundHeight(scene,x,z,water,pond);
   const bob=Number.isInteger(activity.pose)?Math.abs(Math.sin(time*8+i))*.055:0;
   drawParkAnimal(m,id,V(x,ground+bob,z),activity.yaw,i===2?.43:i===1?.71:.8,activity.pose);
  }
 }
 if(world.tours.started!==null&&routes.tour.length)tourGroup(m,routes.tour,Math.max(0,time-world.tours.started));
 if(world.guided.started!==null){
  const route=DinoWorld.guidedRoute(world);
  if(route.length)tourGroup(m,route,Math.max(0,time-world.guided.started),DinoWorld.guidedDuration);
 }
 for(const visitor of world.visitors){
  const pose=DinoWorld.visitorPose(world,visitor,time);
  if(!pose)continue;
  const ground=pose.seated?Math.max(0,groundHeight(scene,pose.x,pose.z,water,pond)):.32;
  crowdPerson(m,V(pose.x,ground,pose.z),pose.heading,guestPaint[visitor.id%guestPaint.length],
    !pose.seated&&visitor.id%4===2?.72:1,pose.stopped?0:pose.age*8,pose.seated);
 }
 return new Float32Array(m.data);
}

function expeditionWildlife(scene, time) {
 const m=new Mesh();
 const cave=scene==="cave";
 const point=(x,z)=>V(x,groundHeight(scene,x,z,cave),z);
 if(scene==="canopy")return new Float32Array();
 if(scene==="river"){
  drawIguanodon(m,point(2.8,-1.65),-1.38,.83,"drink");
  drawIguanodon(m,point(-2.0,-2.12),.11,.75,"drink");
  drawIguanodon(m,point(-6.0,-1.55),-.34,.80,"rest");
  return new Float32Array(m.data);
 }
 if(scene==="basalt"||scene==="mist"){
  const model=scene==="basalt"?ankylosaurus:parasaurolophus;
  model(m,point(-.3,-1.7),.20,1.03);
  model(m,point(-4.3,-2.5),-2.25,.93);
  model(m,point(-2.2,-.55),.20,.50);
  return new Float32Array(m.data);
 }
 if(!cave){
  stegosaurus(m,point(-.3,-1.7),.20,1.06,time);
  stegosaurus(m,point(-4.3,-2.5),-2.25,.91,time+.9);
  stegosaurus(m,point(-2.2,-.55),.20,.50,time+1.6);
  return new Float32Array(m.data);
 }
 const grazing=.19+.12*Math.sin(time*.85);
 dinosaur(m,point(-.43,-.65),-.43,1.12,'8d8061',grazing);
 dinosaur(m,point(-5.4,-3.3),-2.45,.89,'7f795f',.57-grazing*.35);
 dinosaur(m,point(-2.78,-1.6),-.55,.56,'a58b65',grazing);
 return new Float32Array(m.data);
}
