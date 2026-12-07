"use strict";

const assert=require("node:assert/strict");
const g=require("../app/assets/world.js");
const tract={x:-11,z:-4,width:18,depth:12};
const tricSites={fence:tract,water:{x:-9,z:-5},food:{x:-17,z:-2},refuge:{x:-15,z:-7}};
const stegoSites={stegoFence:{x:20,z:-9,width:16,depth:12},stegoWater:{x:23,z:-11},stegoFood:{x:15,z:-6},stegoRefuge:{x:16,z:-12}};
const gate={x:-20,z:11};
const roads=[[gate,{x:-12,z:8}],[{x:-12,z:8},{x:23,z:8}],[{x:-11,z:8},{x:-11,z:4}]];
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
  assert.equal(g.build(w,item,tricSites[item]),true);
  assert.equal(g.build(w,item),false);
}
assert.equal(w.cash,135);
assert.equal(g.admit(w),true);
assert.equal(g.admit(w),false);
assert.equal(g.build(w,"gate",gate),true);
assert.equal(g.parkRoads(w).length,0);
assert.deepEqual(g.entry(w),gate);
g.advance(w,8);
assert.equal(w.visitors.length,0);
for(const [a,b] of roads)assert.equal(g.buildRoad(w,a,b),true);
assert.ok(g.guestRoute(w,"tric").length>1);
assert.equal(g.roadError(w,{x:10,z:.5},{x:17,z:.5}),"Der Weg muss an Gehegen, Gebäuden und der Höhle vorbeiführen.");
const afterBuild=w.cash;
g.advance(w,20);
assert.equal(w.young,true);
assert.ok(w.visitors.length>0&&w.income>0);
assert.equal(w.cash,afterBuild+w.income-w.expenses.park);
assert.equal(g.feed(w),true);
assert.equal(w.feed,100);
assert.equal(g.feed(w),false);
g.advance(w,80);
assert.equal(g.build(w,"deck",{x:6.5,z:10}),true);
g.advance(w,60);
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
g.advance(migrated,140);
assert.equal(g.build(migrated,"stegoFence",{x:13,z:.7,width:16,depth:12}),false);
for(const key of g.stegoEssentials)assert.equal(g.build(migrated,key,stegoSites[key]),true);
assert.equal(g.buildRoad(migrated,{x:20,z:8},{x:20,z:-1}),true);
assert.equal(g.admit(migrated,true),true);
assert.equal(g.admit(migrated,true),false);
g.advance(migrated,22);
assert.equal(g.countDinos(migrated),6);
assert.ok(migrated.visitors.length>=10 && migrated.visitors.length<=20);
assert.ok(migrated.visitors.some(visitor=>visitor.stego));
assert.equal(g.feed(migrated,true),true);
assert.equal(migrated.stego.feed,100);
assert.notEqual(migrated.feed,migrated.stego.feed);
g.save(storage,{worlds:[migrated],last:migrated.id});
assert.equal(g.load(storage).worlds[0].stego.young,true);
console.log("Stegosaurus progression, capacity and old saves passed.");

g.advance(migrated,20);
assert.equal(g.build(migrated,"snack",{x:-9,z:11}),true);
assert.equal(g.build(migrated,"souvenir",{x:2,z:11}),true);
assert.equal(g.canWalkVisitor(migrated,g.entry(migrated)),true);
assert.equal(g.canWalkVisitor(migrated,{x:2,z:0}),false);
const visit={position:{...g.entry(migrated)},wallet:20};
assert.equal(g.guestPurchase(migrated,visit,"snack",0),false);
Object.assign(visit.position,{x:-9,z:8});
assert.equal(g.guestPurchase(migrated,visit,"snack",0),"Apfelsaft");
assert.equal(visit.wallet,18);
Object.assign(visit.position,{x:2,z:8});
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

assert.equal(g.build(migrated,"bench",{x:-4,z:10.5}),true);
assert.equal(g.build(migrated,"bench",{x:-4,z:10.5}),false);
assert.equal(g.build(migrated,"tree",{x:-26,z:-7}),true);
const beforeMove=migrated.cash;
assert.equal(g.build(migrated,"fence",{x:-11,z:-5,width:20,depth:12}),true);
assert.equal(g.placement(migrated,"water").z,-6);
assert.equal(migrated.cash,beforeMove);
assert.equal(g.claimGoal(migrated,"families"),true);
assert.equal(g.claimGoal(migrated,"families"),false);
g.save(storage,{worlds:[migrated],last:migrated.id});
const finished=g.load(storage).worlds[0];
assert.equal(g.placement(finished,"fence").width,20);
assert.equal(finished.decorations.length,2);
assert.equal(finished.rewards.families,true);
console.log("Free placement, cave access, park goals and saved layouts passed.");

const intersection=g.newWorld("cross","Wege");
intersection.discovered=3; intersection.notes=3; intersection.admitted=true; intersection.cash=1000;
assert.equal(g.build(intersection,"fence",{x:-13,z:11,width:12,depth:10}),true);
assert.equal(g.build(intersection,"gate",{x:-26,z:-17}),true);
assert.equal(g.buildRoad(intersection,{x:-26,z:-17},{x:3,z:-17}),true);
assert.equal(g.buildRoad(intersection,{x:-13,z:-21},{x:-13,z:3.5}),true);
assert.ok(g.guestRoute(intersection,"tric").some(([x,z])=>x===-13&&z===-17));
assert.equal(g.canWalkVisitor(intersection,{x:-13,z:3}),true);
assert.equal(g.removeRoad(intersection,0),true);
assert.equal(g.guestRoute(intersection,"tric").length,0);
assert.equal(g.canWalkVisitor(intersection,{x:-13,z:3}),false);
console.log("Free southern plots, intersections and disconnected paths passed.");

const deep=finished;
deep.cash=2200;
assert.equal(g.build(deep,"fence",{x:-11,z:-4,width:20,depth:12}),true);
const reach=()=>{
  Object.assign(deep.area==="approach"?deep.ranger:deep.caveRanger,g.objective(deep));
  assert.ok(g.interact(deep));
};
assert.equal(g.expedition(deep,2),false);
assert.equal(g.build(deep,"lamp"),true);
assert.equal(g.expedition(deep,2),true);
reach(); reach();
assert.equal(deep.area,"grove");
reach(); reach();
assert.equal(deep.area,"basalt");
for(let i=0;i<3;i++)reach();
reach(); reach(); reach();
assert.equal(deep.area,"park");
assert.equal(deep.ankylo.notes,3);
assert.equal(g.build(deep,"survey"),true);
assert.equal(g.expedition(deep,3),true);
reach();reach();reach();reach();
reach();
assert.equal(deep.area,"mist");
for(let i=0;i<3;i++)reach();
reach();reach();reach();reach();
assert.equal(deep.area,"park");
assert.equal(deep.para.notes,3);
const added={
 ankylo:{ankyloFence:{x:-19,z:-16.5,width:16,depth:10},ankyloWater:{x:-15,z:-17},ankyloFood:{x:-23,z:-14},ankyloRefuge:{x:-23,z:-18}},
 para:{paraFence:{x:2,z:-16.5,width:16,depth:10},paraWater:{x:6,z:-17},paraFood:{x:-2,z:-14},paraRefuge:{x:-2,z:-18}}
};
for(const [species,sites] of Object.entries(added)){
 for(const [key,site] of Object.entries(sites))assert.equal(g.build(deep,key,site),true,key+" "+g.placementError(deep,key,site));
 assert.equal(g.admit(deep,species),true);
}
assert.equal(g.countDinos(deep),10);
deep.cash=400;
deep.clock=29;
deep.para.feed=47;
assert.ok(g.hireKeeper(deep));
assert.ok(g.assignKeeper(deep,"para",1));
g.advance(deep,1);
assert.equal(deep.expenses.wages,g.keeperWage);
assert.equal(deep.staff[0].trip.species,"para");
g.advance(deep,deep.staff[0].trip.seconds);
assert.equal(deep.para.feed,100);
assert.ok(deep.expenses.food>=g.speciesInfo.para.feed);
deep.clock=58;
deep.cash=0;
deep.buildings.gate=false;
g.advance(deep,1);
assert.equal(g.keeperFor(deep,"para"),undefined);
assert.equal(deep.staff.length,0);
assert.ok(deep.cash>=0);
g.save(storage,{worlds:[deep],last:deep.id});
assert.equal(g.load(storage).worlds[0].para.admitted,true);
console.log("Both deeper discoveries, new families and the keeper economy passed.");

const river=g.newWorld("river","Flusspark");
river.discovered=3;
river.notes=3;
river.cash=1800;
assert.equal(g.expedition(river,4),false);
river.stego.notes=3;
river.stego.trail=g.fernTrail.length;
assert.ok(g.expedition(river,4));
const reachRiver=()=>{
  const target=g.objective(river);
  Object.assign(river.area==="approach"?river.ranger:river.caveRanger,{x:target.x,z:target.z});
  if(target.step!=="cross")assert.ok(g.interact(river));
};
reachRiver(); reachRiver();
assert.equal(river.area,"grove");
assert.ok(g.objective(river).hint);
reachRiver(); reachRiver();
assert.equal(river.area,"river");
assert.equal(g.objective(river).step,"bankClue");
reachRiver();
assert.equal(g.objective(river).step,"cross");
assert.equal(g.canWalkRiver({x:-3,z:3}),false);
assert.equal(g.canWalkRiver({x:g.riverFord.x,z:3}),true);
reachRiver();
for(let i=0;i<3;i++)reachRiver();
assert.equal(river.iguano.notes,3);
assert.equal(g.objective(river).step,"cross");
reachRiver(); reachRiver(); reachRiver(); reachRiver();
assert.equal(river.area,"park");
assert.equal(g.expedition(river,2),false);
assert.equal(g.admit(river,"iguano"),false);
const riverSites={
  iguanoFence:{x:1,z:-15.5,width:16,depth:12},iguanoWater:{x:4,z:-17.5},
  iguanoFood:{x:-3,z:-12},iguanoRefuge:{x:-4,z:-18.5}
};
for(const [key,site] of Object.entries(riverSites))assert.equal(g.build(river,key,site),true,key);
assert.ok(g.admit(river,"iguano"));
assert.equal(g.countDinos(river),2);
river.admitted=true;
assert.ok(g.build(river,"gate",{x:5,z:8}));
assert.equal(g.build(river,"riverView",{x:-17,z:5}),false);
assert.ok(g.build(river,"riverView",{x:2,z:-7}));
assert.equal(g.startTour(river),false);
assert.ok(g.buildRoad(river,{x:5,z:8},{x:5,z:-7}));
assert.ok(g.startTour(river));
assert.equal(g.startTour(river),false);
g.advance(river,7);
assert.equal(river.tours.income,0);
g.save(storage,{worlds:[river],last:river.id});
const resumed=g.load(storage).worlds[0];
assert.ok(g.navigation(resumed).tour.length);
assert.equal(resumed.tours.started,0);
g.advance(resumed,g.tourDuration-7);
assert.equal(resumed.tours.income,g.tourRevenue);
assert.equal(resumed.tours.completed,1);
assert.ok(g.startTour(resumed));
assert.ok(g.removeRoad(resumed,0));
g.advance(resumed,g.tourDuration);
assert.equal(resumed.tours.started,null);
assert.equal(resumed.tours.completed,1);
assert.equal(resumed.tours.income,g.tourRevenue);
assert.equal(g.startTour(resumed),false);
scene.river=resumed;
assert.ok(vm.runInContext('geometry("river",river).length',scene)>0);
assert.ok(vm.runInContext('expeditionWildlife("river",0).length',scene)>0);
assert.notDeepEqual(vm.runInContext('habitatActivity(river,"iguano",4,0).position',scene),
  vm.runInContext('habitatActivity(river,"iguano",18,0).position',scene));
console.log("River clues, ford, habitat activity, tour completion, saved tours and route removal passed.");


const staffing=g.newWorld("staffing","Futterrunde");
Object.assign(staffing,{discovered:3,notes:3,cash:800,admitted:true,feed:20});
staffing.stego.admitted=true;
staffing.stego.feed=30;
staffing.ankylo.admitted=true;
staffing.ankylo.feed=90;
staffing.buildings={gate:true,fence:true,stegoFence:true,food:true,stegoFood:true};
staffing.layout.gate={x:-25,z:13};
assert.ok(g.hireKeeper(staffing));
assert.ok(g.assignKeeper(staffing,"tric",1));
assert.ok(g.assignKeeper(staffing,"stego",1));
assert.equal(g.assignKeeper(staffing,"ankylo",1),false);
assert.equal(g.startTour(staffing),false);
assert.equal(g.buyStock(staffing),false);
g.advance(staffing,1);
const defaultTrip=staffing.staff[0].trip;
assert.equal(defaultTrip.species,"tric");
assert.ok(g.assignKeeper(staffing,"tric",null));
assert.equal(staffing.staff[0].trip,null);
assert.ok(g.assignKeeper(staffing,"tric",1));
assert.ok(g.build(staffing,"feedStore",{x:-10,z:7}));
assert.ok(g.buyStock(staffing));
assert.equal(staffing.expenses.food,g.bulkPrice);
g.advance(staffing,1);
const shortTrip=staffing.staff[0].trip;
assert.ok(shortTrip.seconds<defaultTrip.seconds);
assert.equal(shortTrip.from.x,-10);
g.save(storage,{worlds:[staffing],last:staffing.id});
const continued=g.load(storage).worlds[0];
assert.deepEqual(continued.staff,staffing.staff);
assert.equal(continued.stock,3);
g.advance(continued,shortTrip.seconds);
assert.equal(continued.stock,2);
assert.equal(continued.feed,100);
assert.equal(continued.expenses.food,g.bulkPrice);
g.advance(continued,shortTrip.seconds+22);
assert.ok(continued.stego.feed>60);
assert.equal(continued.stock,1);
assert.ok(g.releaseKeeper(continued,1));
assert.equal(g.keeperFor(continued,"stego"),undefined);
assert.ok(g.buyStock(continued));
assert.ok(g.buyStock(continued));
assert.equal(g.buyStock(continued),false);
const oldStaff={...staffing,keepers:{tric:true,stego:true}};
delete oldStaff.staff;
delete oldStaff.stock;
g.save(storage,{worlds:[oldStaff],last:oldStaff.id});
const migratedStaff=g.load(storage).worlds[0];
assert.deepEqual(migratedStaff.staff.map(worker=>worker.pens),[["tric"],["stego"]]);
assert.equal(migratedStaff.stock,0);
console.log("Shared staffing, travel time, stock accounting, shifted assignments and old keepers passed.");

const removable={worlds:[w,w2],last:w2.id};
assert.equal(g.removeWorld(removable,"inexistent"),null);
const fewer=g.removeWorld(removable,w2.id);
assert.deepEqual(fewer,{worlds:[w],last:w.id});
assert.equal(removable.worlds.length,2);
assert.deepEqual(g.removeWorld(fewer,w.id),{worlds:[],last:null});

const rallyPark=g.newWorld("feedback","Rallye-Park");
Object.assign(rallyPark,{cash:1000,notes:3,discovered:3,admitted:true});
rallyPark.stego.admitted=true;
rallyPark.stego.notes=3;
rallyPark.iguano.admitted=true;
rallyPark.iguano.notes=3;
assert.ok(g.build(rallyPark,"gate",{x:-24,z:8}));
assert.ok(g.build(rallyPark,"fence",{x:-16,z:-5,width:12,depth:10}));
assert.ok(g.build(rallyPark,"stegoFence",{x:3,z:-9,width:14,depth:10}));
assert.ok(g.build(rallyPark,"iguanoFence",{x:21,z:-9,width:12,depth:10}));
const spotFor=id=>{
  const route=g.guestRoute(rallyPark,id);
  const [x,z]=route[(route.length-1)/2];
  return {x,z};
};
assert.equal(g.stampDino(rallyPark,{x:-16,z:2.5}),null);
for(const [a,b] of [
  [{x:-24,z:8},{x:25,z:8}],[{x:-16,z:8},{x:-16,z:2.5}],
  [{x:3,z:8},{x:3,z:-1.5}],[{x:22,z:8},{x:22,z:-1.5}]
])assert.ok(g.buildRoad(rallyPark,a,b));
assert.deepEqual(g.stampDino(rallyPark,spotFor("tric")),{name:"Triceratops",prize:false});
assert.equal(g.stampDino(rallyPark,spotFor("tric")),null);
assert.equal(g.stampDino(rallyPark,spotFor("stego")).prize,false);
assert.equal(g.stampDino(rallyPark,spotFor("iguano")).prize,true);
assert.equal(rallyPark.souvenirs[g.rallyPrize],1);
g.advance(rallyPark,45);
assert.equal(rallyPark.visitorTips,0);
assert.ok(rallyPark.feedback.some(reply=>!reply.met&&reply.need==="bench"));
assert.ok(rallyPark.feedback.some(reply=>!reply.met&&reply.need==="snack"));
assert.ok(g.build(rallyPark,"bench",{x:-17,z:10.5}));
assert.ok(g.build(rallyPark,"snack",{x:-21,z:11}));
g.advance(rallyPark,48);
assert.ok(rallyPark.visitorTips>0);
assert.equal(rallyPark.feedback.length,12);
assert.ok(rallyPark.feedback.every(reply=>reply.met));
g.save(storage,{worlds:[rallyPark],last:rallyPark.id});
const rallyReload=g.load(storage).worlds[0];
assert.deepEqual(rallyReload.stamps,rallyPark.stamps);
assert.equal(rallyReload.souvenirs[g.rallyPrize],1);
assert.equal(rallyReload.visitorTips,rallyPark.visitorTips);
console.log("Isolated world deletion, path-based visitor wishes and the persistent visitor rally passed.");

const album=g.newWorld("album","Fotopark");
album.area="cave";
album.notes=1;
album.caveRanger={...g.observations[0]};
const examplePhoto="data:image/jpeg;base64,abc=";
assert.equal(g.wildPhotoSpecies(album),"tric");
assert.ok(g.savePhoto(album,"tric","wild",examplePhoto));
assert.equal(g.savePhoto(album,"stego","wild",examplePhoto),false);
assert.equal(g.savePhoto(album,"tric","wild","https://example.test/photo"),false);
album.area="park";
album.admitted=true;
assert.ok(g.savePhoto(album,"tric","park",examplePhoto));
assert.ok(g.claimPhotoJob(album,"tric"));
assert.equal(g.claimPhotoJob(album,"tric"),false);
assert.equal(album.photoIncome,g.photoPayment);
assert.equal(g.shopItems(album,"souvenir").at(-1).name,"Triceratops-Fotokarte");
g.save(storage,{worlds:[album],last:album.id});
assert.deepEqual(g.load(storage).worlds[0].photos.tric,{wild:examplePhoto,park:examplePhoto});

assert.ok(g.build(continued,"garden",{x:-15,z:12}));
continued.stock=0;
g.advance(continued,g.growthTime-1);
assert.equal(continued.stock,0);
g.advance(continued,1);
assert.equal(continued.stock,1);
assert.equal(continued.garden.harvest,1);
continued.stock=g.stockLimit;
g.advance(continued,g.growthTime+1);
assert.equal(continued.garden.harvest,1);
continued.stock--;
g.advance(continued,1);
assert.equal(continued.stock,g.stockLimit);
assert.equal(continued.garden.harvest,2);

rallyPark.cash=2000;
assert.ok(g.build(rallyPark,"rangerStation",{x:9,z:11}));
assert.ok(g.toggleGuideStop(rallyPark,"stego"));
assert.ok(g.toggleGuideStop(rallyPark,"tric"));
assert.ok(g.startGuided(rallyPark));
assert.equal(g.toggleGuideStop(rallyPark,"iguano"),false);
g.advance(rallyPark,g.guidedDuration);
assert.equal(rallyPark.guided.income,36);
assert.deepEqual(g.guidedRoute(rallyPark)[0],[9,11]);
assert.ok(g.build(rallyPark,"railHome",{x:-9,z:11}));
assert.ok(g.build(rallyPark,"railStop",{x:22,z:11}));
const ride={position:{x:-9,z:8},wallet:20};
assert.ok(g.boardTrain(rallyPark,ride,4));
assert.equal(ride.wallet,17);
assert.equal(rallyPark.rail.income,3);
assert.equal(g.boardTrain(rallyPark,ride,5),false);
assert.deepEqual(g.routePosition(ride.train.route,1),{x:22,z:11,heading:0});
assert.ok(g.expedition(deep,5));
for(let i=0;i<6;i++)reach();
assert.equal(deep.area,"canopy");
for(let i=0;i<3;i++)reach();
assert.equal(deep.brachio.notes,3);
for(let i=0;i<5;i++)reach();
assert.equal(deep.area,"park");
console.log("Planned ranger stops, train ride and Brachiosaurus route passed.");


const precision=g.newWorld("precision","Wege");
precision.notes=3; precision.admitted=true;
assert.ok(g.build(precision,"gate",{x:-23,z:14}));
assert.deepEqual(g.snapRoadPoint(precision,{x:-22.2,z:13.6},2),{x:-23,z:14});
assert.ok(g.buildRoad(precision,{x:-23,z:14},{x:-11,z:8}));
assert.deepEqual(g.snapRoadPoint(precision,{x:-10.7,z:7.8},1.6),{x:-11,z:8});
const joining=g.snapRoadPoint(precision,{x:-17,z:10},1.6);
assert.ok(g.nearestRoad(joining,g.parkRoads(precision)).distance<1e-8);
assert.ok(g.build(precision,"fence",{x:-11,z:-4,width:18,depth:12}));
assert.equal(g.roadProblem(precision,{x:-11,z:8},{x:-11,z:0}).obstacle.name,"Triceratops-Gehege");
assert.equal(g.roadProblem(precision,{x:-11,z:8},{x:-11,z:4}),null);
console.log("Planner snapping and obstacle diagnostics passed.");

const sidePark=g.newWorld("side-stall","Imbiss im Seitenweg");
Object.assign(sidePark,{cash:1000,notes:3,discovered:3,admitted:true});
assert.ok(g.build(sidePark,"gate",{x:-24,z:8}));
assert.ok(g.build(sidePark,"fence",{x:-16,z:-5,width:12,depth:10}));
for(const [a,b] of [
  [{x:-24,z:8},{x:-16,z:8}],
  [{x:-16,z:8},{x:-16,z:2.5}],
  [{x:-16,z:8},{x:-4,z:8}],
  [{x:-4,z:8},{x:-4,z:14}]
])assert.ok(g.buildRoad(sidePark,a,b));
assert.ok(g.build(sidePark,"snack",{x:-1,z:13}));
const snackApproach={x:-4,z:13};
assert.equal(g.guestShop(sidePark,snackApproach),"snack");
assert.ok(g.nearestRoad(snackApproach,g.guestRoute(sidePark,"tric").slice(1).map((b,i)=>[g.guestRoute(sidePark,"tric")[i],b])).distance>3.35);
const thirsty={id:3,species:"tric",entered:0};
sidePark.visitors=[thirsty];
sidePark.nextVisit=100;
let stopped=false;
for(let age=0;age<28;age+=.1){
  const pose=g.visitorPose(sidePark,thirsty,age);
  assert.ok(g.canWalkVisitor(sidePark,pose),JSON.stringify(pose));
  if(pose.stopped){
    stopped=true;
    assert.equal(g.guestShop(sidePark,pose),"snack");
  }
}
assert.ok(stopped);
g.advance(sidePark,27);
assert.ok(thirsty.boughtSnack);
assert.equal(sidePark.shopIncome,4);
assert.equal(sidePark.visitorTips,2);
assert.equal(thirsty.reaction.need,"snack");
assert.equal(thirsty.reaction.met,true);
g.advance(sidePark,3);
assert.equal(sidePark.visitors.length,0);
assert.ok(g.removeRoad(sidePark,2));
assert.equal(g.guestShop(sidePark,snackApproach),undefined);
const disconnected={id:9,species:"tric",entered:sidePark.clock};
sidePark.visitors=[disconnected];
g.advance(sidePark,25);
assert.equal(disconnected.reaction.met,false);
assert.equal(disconnected.boughtSnack,undefined);
assert.equal(sidePark.shopIncome,4);
console.log("NPCs detour to an accessible snack stand, pay once on arrival and skip a disconnected branch.");
