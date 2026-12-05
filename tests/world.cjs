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
  assert.equal(g.build(w,item,item==="fence"?{x:-11,z:-4,width:18,depth:12}:undefined),true);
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
assert.equal(g.build(w,"deck",{x:6.5,z:10}),true);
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

const oldWorld=JSON.parse(JSON.stringify(w));
delete oldWorld.stego;
g.save(storage,{worlds:[oldWorld],last:oldWorld.id});
const migrated=g.load(storage).worlds[0];
assert.equal(migrated.cash,oldWorld.cash);
assert.equal(migrated.young,true);
assert.equal(migrated.stego.admitted,false);
assert.equal(g.expedition(migrated),true);
assert.equal(g.exploring(migrated),true);
assert.equal(g.expedition(migrated),false);
assert.equal(g.build(migrated,"stegoFence"),false);
assert.equal(migrated.area,"approach");
assert.deepEqual({x:g.objective(migrated).x,z:g.objective(migrated).z},g.sites[2]);
assert.equal(g.interact(migrated),"");
Object.assign(migrated.ranger,g.sites[2]);
assert.ok(g.interact(migrated));
assert.equal(migrated.area,"cave");
assert.equal(migrated.stego.searching,true);
for(const point of g.fernTrail){
  assert.equal(g.objective(migrated).x,point.x);
  Object.assign(migrated.caveRanger,point);
  assert.ok(g.interact(migrated));
}
assert.equal(migrated.area,"grove");
for(const point of g.stegoNotes){
  Object.assign(migrated.caveRanger,point);
  assert.ok(g.interact(migrated));
}
Object.assign(migrated.caveRanger,g.objective(migrated));
assert.ok(g.interact(migrated));
assert.equal(migrated.area,"cave");
assert.equal(migrated.stego.searching,false);
Object.assign(migrated.caveRanger,g.objective(migrated));
assert.ok(g.interact(migrated));
assert.equal(migrated.area,"park");
assert.equal(g.admit(migrated,true),false);
g.advance(migrated,60);
assert.equal(g.build(migrated,"stegoFence",{x:14,z:-9,width:16,depth:12}),false);
for(const key of g.stegoEssentials)assert.equal(g.build(migrated,key,key==="stegoFence"?{x:20,z:-9,width:16,depth:12}:undefined),true);
assert.equal(g.admit(migrated,true),true);
assert.equal(g.admit(migrated,true),false);
g.advance(migrated,22);
assert.equal(g.countDinos(migrated),6);
assert.ok(migrated.visitors.length>13 && migrated.visitors.length<=20);
assert.ok(migrated.visitors.some(visitor=>visitor.stego));
assert.equal(g.feed(migrated,true),true);
assert.equal(migrated.stego.feed,100);
assert.notEqual(migrated.feed,migrated.stego.feed);
g.save(storage,{worlds:[migrated],last:migrated.id});
assert.equal(g.load(storage).worlds[0].stego.young,true);
console.log("Stegosaurus progression, capacity and old saves passed.");

g.advance(migrated,20);
assert.equal(g.build(migrated,"snack",{x:-12,z:10}),true);
assert.equal(g.build(migrated,"souvenir",{x:2,z:10}),true);
assert.equal(g.canWalkVisitor(migrated,g.visitorEntry),true);
assert.equal(g.canWalkVisitor(migrated,{x:2,z:0}),false);
const visit={position:{...g.visitorEntry},wallet:20};
assert.equal(g.guestPurchase(migrated,visit,"snack",0),false);
Object.assign(visit.position,g.shops.snack);
assert.equal(g.guestPurchase(migrated,visit,"snack",0),"Apfelsaft");
assert.equal(visit.wallet,18);
Object.assign(visit.position,g.shops.souvenir);
assert.equal(g.guestPurchase(migrated,visit,"souvenir",0),"Dino-Postkarte");
assert.equal(migrated.souvenirs["Dino-Postkarte"],1);
g.advance(migrated,30);
assert.ok(migrated.shopIncome>0);
console.log("Visitor paths, purchases and shop income passed.");

const oldScout = {...migrated, area:"scout", stego:{...migrated.stego, trail:2, notes:0}};
g.save(storage,{worlds:[oldScout],last:oldScout.id});
const movedScout=g.load(storage).worlds[0];
assert.equal(movedScout.area,"approach");
assert.equal(movedScout.cash,oldScout.cash);
assert.equal(movedScout.stego.trail,0);
assert.deepEqual({x:g.objective(movedScout).x,z:g.objective(movedScout).z},g.sites[2]);
console.log("Previous forest-edge saves now lead to the original cave entrance.");

assert.equal(g.build(migrated,"bench",{x:-4,z:9.5}),true);
assert.equal(g.build(migrated,"bench",{x:-4,z:9.5}),false);
assert.equal(g.build(migrated,"tree",{x:-25,z:-11}),true);
const beforeMove=migrated.cash;
assert.equal(g.build(migrated,"fence",{x:-11,z:-5,width:20,depth:12}),true);
assert.equal(migrated.cash,beforeMove);
assert.equal(g.claimGoal(migrated,"families"),true);
assert.equal(g.claimGoal(migrated,"families"),false);
g.save(storage,{worlds:[migrated],last:migrated.id});
const finished=g.load(storage).worlds[0];
assert.equal(g.placement(finished,"fence").width,20);
assert.equal(finished.decorations.length,2);
assert.equal(finished.rewards.families,true);
console.log("Free placement, cave access, park goals and saved layouts passed.");
