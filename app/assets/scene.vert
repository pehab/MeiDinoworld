#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec4 pigment;
uniform mat4 viewProjection;
uniform mat4 lightProjection;
uniform float elapsed;
uniform bool animatedWildlife;
out vec3 vWorld;
out vec3 vNormal;
out vec4 vPigment;
out vec4 vShadow;
void main(){
 vec3 p=position;
 if(animatedWildlife){
   float height=smoothstep(.35,1.8,p.y);
   float phase=elapsed*1.78+p.x*.18+p.z*.21;
   p.y+=sin(phase)*height*.034;
   p.z+=cos(phase)*height*.041;
 }
 vWorld=p;vNormal=normal;vPigment=pigment;
 vShadow=lightProjection*vec4(p,1.0);
 gl_Position=viewProjection*vec4(p,1.0);
}
