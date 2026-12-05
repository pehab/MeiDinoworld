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
uniform float elapsed;
uniform bool fastMode;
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
 float broad=noise(p*.48), fine=fastMode ? hash(floor(p*15.0)) : noise(p*15.0), grain=hash(floor(p*62.0));
 vec3 base=vPigment.rgb;
 float kind=vPigment.a;
 float rough=.82+.29*broad+.14*(fine-.5)+.07*(grain-.5);
 if(kind>.5 && kind<1.5){
   float patches=noise(p*vec3(1.05,1.9,1.6));
   float width=max(length(fwidth(p))*43.0,.03);
   vec2 skinUV=vec2(p.x+p.y*.47,p.z+p.y*.71)*43.0;
   float scales=abs(sin(skinUV.x+.66*fine)*sin(skinUV.y+.56*grain));
   float scalesContrast=1.0-smoothstep(.35,1.75,width);
   float darkPatch=smoothstep(.27,.58,patches)*.21;
   float mottling=smoothstep(.53,.79,fastMode ? fine : noise(p*6.5));
   base=mix(base*vec3(.76,.80,.71),base*vec3(1.15,1.09,.92),.30+.54*patches);
   rough=.82+darkPatch+mottling*.06+scalesContrast*(.12*smoothstep(.03,.63,scales)-.05);
 }
 if(kind>1.5 && kind<2.5){
   float bands=sin(p.y*8.0+(fastMode ? broad : noise(p*1.6))*5.0);
   rough=.72+.32*(fastMode ? broad : noise(p*2.7))+bands*.065+fine*.10;
 }
 if(kind>3.5){
   float meadow=fastMode ? broad : noise(p*.72), blades=hash(floor(vec3(p.x*45.0,0.0,p.z*55.0)));
   float tintStrength=smoothstep(.49,.74,meadow)*.25;
   base=mix(base,base*vec3(1.10,1.12,.74),tintStrength);
   rough=.77+.34*broad+.13*fine+.12*blades;
 }
 vec3 proj=vShadow.xyz/vShadow.w*.5+.5;
 float shade=0.0;
 float direct=max(0.0,dot(n,sunDirection));
 if(all(greaterThan(proj,vec3(0))) && all(lessThan(proj,vec3(1)))){
  float bias=.0009+.0020*(1.0-direct);
  for(int x=0;x<2;x++)for(int y=0;y<2;y++){
    vec2 offset=(vec2(float(x),float(y))-.5)/1024.0;
    shade+=step(texture(shadows,proj.xy+offset).r+bias,proj.z);
  }
  shade*=.25;
 }
 float hemi=.64+.29*n.y;
 vec3 color=base*rough*(hemi*vec3(.62,.72,.83)+direct*(1.0-shade)*vec3(.99,.88,.68));
 vec3 eye=normalize(cameraPosition-p);
 if(kind>.5 && kind<1.5){
   float sheen=pow(max(0.0,dot(n,normalize(sunDirection+eye))),20.0);
   color+=vec3(.16,.14,.10)*sheen*(1.0-shade)*.46;
 }
 if(kind>2.5 && kind<3.5){
   float waveA=p.x*3.1+p.z*2.7+elapsed*1.76;
   float waveB=p.x*6.2-p.z*3.9-elapsed*2.24;
   vec3 rip=normalize(vec3(cos(waveA)*.142+sin(waveB)*.078,1.0,
                            cos(waveB)*.125+sin(waveA)*.091));
   float glint=pow(max(0.0,dot(reflect(-sunDirection,rip),eye)),43.0);
   float facing=max(0.0,dot(eye,rip));
   float reflection=.065+.82*pow(1.0-facing,4.0);
   vec3 reflected=mix(mist,vec3(.48,.62,.68),.34);
   vec3 deep=base*(.68+.21*broad+.055*cos(waveA-waveB));
   color=mix(deep,reflected,reflection)+glint*vec3(.64,.53,.30)*(1.0-shade);
 }
 float dist=length(cameraPosition-p);
 float fog=smoothstep(8.0,mix(70.,47.,cavern),dist)*mix(.64,.83,cavern);
 color=mix(color,mist,fog);
 pixel=vec4(clamp(color,0.,1.),1.);
}
