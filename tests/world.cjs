"use strict";

const assert=require("node:assert/strict");
const g=require("../app/assets/world.js");
const w=g.newWorld("a","Farnwald");
assert.equal(g.interact(w),"");
assert.equal(g.build(w,"gate"),false);
assert.equal(g.admit(w),false);
for(const point of g.sites){
  Object.assign(w.ranger,point);
  assert.ok(g.interact(w));
}
assert.equal(w.area,"cave");
for(const point of g.observations){
  Object.assign(w.caveRanger,point);
  assert.ok(g.interact(w));
}
assert.equal(w.notes,3);
Object.assign(w.caveRanger,g.objective(w));
assert.ok(g.interact(w));
assert.equal(w.area,"park");
assert.equal(g.build(w,"__proto__"),false);
for(const item of g.essentials){
  assert.equal(g.build(w,item),true);
  assert.equal(g.build(w,item),false);
}
assert.equal(w.cash,135);
assert.equal(g.admit(w),true);
assert.equal(g.admit(w),false);
assert.equal(g.build(w,"gate"),true);
assert.equal(w.cash,70);
g.advance(w,20);
assert.equal(w.young,true);
assert.ok(w.visitors.length>0&&w.income>0);
assert.equal(w.cash,70+w.income);
assert.equal(g.feed(w),true);
assert.equal(w.feed,100);
assert.equal(g.feed(w),false);
assert.equal(g.build(w,"deck"),true);
g.advance(w,110);
assert.ok(w.visitors.length<=13);
const mock=new Map();
const storage={getItem:key=>mock.get(key)??null,setItem:(key,value)=>mock.set(key,value)};
assert.deepEqual(g.load(storage),{worlds:[],last:null});
const w2=g.newWorld("b","Wiesen");
g.save(storage,{worlds:[w,w2],last:w.id});
const loaded=g.load(storage);
assert.equal(loaded.last,"a");
assert.equal(loaded.worlds[0].young,true);
assert.equal(loaded.worlds[1].young,false);
assert.equal(loaded.worlds[1].cash,410);
console.log("Park economy, admission, breeding and save rules passed.");

const vm=require("node:vm");
const scene=vm.createContext({DinoWorld:g,world:g.newWorld("geo","Spurentest")});
vm.runInContext(require("node:fs").readFileSync(require("node:path").join(__dirname,"../app/assets/scene.js"), "utf8"),scene);
const trail=vm.runInContext('geometry("trail",world)',scene);
const park=vm.runInContext('geometry("park",world)',scene);
assert.deepEqual(trail,park,"The trail camera must show the same park terrain and content");
assert.notEqual(vm.runInContext('geometry("cave",world).length',scene),trail.length);
console.log("Scene routing passed.");
