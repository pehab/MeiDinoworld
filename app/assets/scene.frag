#version 300 es
precision highp float;
in vec3 vWorld;
in vec3 vNormal;
in vec4 vPigment;
in vec4 vShadow;
uniform vec3 cameraPosition;
uniform vec3 sunDirection;
uniform vec3 mist;
uniform float cavern;
uniform sampler2D shadows;
out vec4 pixel;
float hash(vec3 p){
 p=fract(p*0.3183099+vec3(.11,.23,.37));p*=17.0;
 return fract(p.x*p.y*p.z*(p.x+p.y+p.z));
}
float noise(vec3 p){
 vec3 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f);
 return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
}
void main(){
 vec3 n=normalize(vNormal);vec3 p=vWorld;
 float broad=noise(p*.48), fine=noise(p*15.0), grain=noise(p*62.0);
 vec3 base=vPigment.rgb;
 float kind=vPigment.a;
 float rough=.82+.29*broad+.14*(fine-.5)+.07*(grain-.5);
 if(kind>.5 && kind<1.5){
   float patches=noise(p*vec3(1.0,1.9,1.6));
   float scales=abs(sin((p.x+p.y*.47+noise(p*10.0)*.10)*57.0)*sin((p.z+p.y*.76)*64.0));
   rough=.63+.42*patches+.16*smoothstep(.03,.6,scales)+.09*(grain-.5);
 }
 if(kind>1.5 && kind<2.5){
   float bands=sin(p.y*8.0+noise(p*1.6)*5.0);
   rough=.72+.32*noise(p*2.7)+bands*.065+fine*.10;
 }
 vec3 proj=vShadow.xyz/vShadow.w*.5+.5;
 float shade=0.0;
 float direct=max(0.0,dot(n,sunDirection));
 if(all(greaterThan(proj,vec3(0))) && all(lessThan(proj,vec3(1)))){
  float bias=.0009+.0020*(1.0-direct);
  for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){
    shade+=step(texture(shadows,proj.xy+vec2(float(x),float(y))/1536.0).r+bias,proj.z);
  }
  shade/=9.0;
 }
 float hemi=.64+.29*n.y;
 vec3 color=base*rough*(hemi*vec3(.67,.78,.85)+direct*(1.0-shade)*vec3(.87,.75,.56));
 if(kind>2.5){
   vec3 eye=normalize(cameraPosition-p);
   vec3 rip=normalize(n+vec3(sin(p.x*11.+p.z*8.)*.14,0.,cos(p.z*15.-p.x*7.)*.16));
   float glint=pow(max(0.0,dot(reflect(-sunDirection,rip),eye)),24.0);
   float rim=pow(1.0-max(0.0,dot(eye,rip)),3.0);
   color=base*(.72+fine*.29)+rim*vec3(.22,.31,.29)+glint*.45;
 }
 float dist=length(cameraPosition-p);
 float fog=smoothstep(8.0,mix(70.,47.,cavern),dist)*mix(.64,.83,cavern);
 color=mix(color,mist,fog);
 pixel=vec4(clamp(color,0.,1.),1.);
}
