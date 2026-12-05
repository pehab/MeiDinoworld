#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec4 pigment;
uniform mat4 viewProjection;
uniform mat4 lightProjection;
out vec3 vWorld;
out vec3 vNormal;
out vec4 vPigment;
out vec4 vShadow;
void main(){
 vWorld=position;vNormal=normal;vPigment=pigment;
 vShadow=lightProjection*vec4(position,1.0);
 gl_Position=viewProjection*vec4(position,1.0);
}
