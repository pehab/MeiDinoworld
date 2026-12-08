"use strict";

// Runs inside the browser or Android WebView against the shipped controls.
async function playthrough() {
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const check = (condition, message) => { if (!condition) throw new Error(message); };
  const id = name => document.getElementById(name);
  async function until(predicate, message, timeout = 12000) {
    const end = performance.now() + timeout;
    while (!predicate() && performance.now() < end) await wait(55);
    check(predicate(), message);
  }
  const tap = name => {
    const control = id(name);
    check(control && !control.hidden && !control.disabled, "Control unavailable: " + name);
    control.click();
  };
  function create(name) {
    check(!id("menu").hidden, "World menu unavailable");
    id("world-name").value = name;
    id("new-world").requestSubmit();
    check(world?.name === name, "World creation failed");
  }
  async function walkTo(target, distance = 1.67) {
    const deadline = performance.now() + 31000;
    let active = [];
    function release() {
      for (const key of active) window.dispatchEvent(new KeyboardEvent("keyup", { key }));
      active = [];
    }
    try {
      while (World.between(position(),target)>distance && performance.now()<deadline) {
        const { front,right } = orientation(), p=position();
        const dx=target.x-p.x,dz=target.z-p.z, length=Math.hypot(dx,dz);
        const along = (dx*front[0]+dz*front[1])/length;
        const across = (dx*right[0]+dz*right[1])/length;
        const next=[];
        if(Math.abs(along)>.39)next.push(along>0?"ArrowUp":"ArrowDown");
        if(Math.abs(across)>.39)next.push(across>0?"ArrowRight":"ArrowLeft");
        release();
        active=next;
        for(const key of active)window.dispatchEvent(new KeyboardEvent("keydown",{key}));
        await wait(85);
      }
    } finally { release(); }
    check(World.between(position(),target)<=distance,"Could not walk to "+JSON.stringify(target));
  }
  async function travelToObjective(target = World.objective(world)) {
    await walkTo(target);
    await until(()=>!id("interact").hidden, "Could not reach "+target.description+" at "+JSON.stringify(position())+" (clock "+world.clock+")");
    tap("interact");
  }
  const choose = prefix => {
    const button=[...document.querySelectorAll(".panel-item")].find(node=>node.querySelector("strong").textContent.includes(prefix));
    check(button&&!button.disabled, "Action unavailable: "+prefix);
    button.click();
  };
  const tab = key => {
    tap("park-tab-"+key);
    check(id("park-tab-"+key).getAttribute("aria-selected")==="true","Missing selected park tab "+key);
  };
  const species = name => {
    const button=[...document.querySelectorAll(".species-picker button")].find(node=>node.textContent.includes(name));
    check(button,"Dinosaur group missing: "+name);
    button.click();
  };
  function tapPlan(point){
    const map=document.querySelector(".park-plan");
    check(map,"Park plan did not open");
    const rect=map.getBoundingClientRect();
    const view=parkPlanViewport(map.clientWidth,map.clientHeight,planChoice.center,planChoice.zoom);
    map.dispatchEvent(new MouseEvent("click",{bubbles:true,clientX:rect.left+view.x(point.x),clientY:rect.top+view.z(point.z)}));
  }
  const confirmPlan = prefix => [...document.querySelectorAll("#panel-content button.primary")].find(button=>button.textContent.startsWith(prefix));
  function road(a,b){
    choose("Weg bauen");
    tapPlan(a);
    tapPlan(b);
    const confirm=confirmPlan("Weg bauen");
    check(confirm&&!confirm.disabled,"Invalid test road: "+document.querySelector("#panel-content [aria-live]").textContent);
    confirm.click();
    check(planChoice.start && World.between(planChoice.start,b)<.01,"Road preview did not continue from the saved end");
    [...document.querySelectorAll(".plan-commit button")].find(button=>button.textContent==="Fertig").click();
  }
  function place(key,point){
    tapPlan(point);
    const confirm=confirmPlan("Hier");
    check(confirm&&!confirm.disabled,"Invalid test placement: "+key+" "+document.querySelector("#panel-content [aria-live]").textContent);
    confirm.click();
    const saved=Object.hasOwn(World.decor,key) ? world.decorations.find(item=>item.kind===key&&item.x===point.x&&item.z===point.z) : World.placement(world,key);
    check(saved && World.between(saved,point)<.001,"Position not saved for "+key);
  }
  await until(() => typeof renderer !== "undefined" && Boolean(renderer), "Renderer unavailable", 25000);
  check(renderer.gl.getError() === renderer.gl.NO_ERROR, "Initial WebGL error");
  create("Farnwald");
  for(let i=0;i<3;i++)await travelToObjective();
  check(world.area==="cave","Cave was not entered");
  await until(()=>sceneKey==="cave"&&!id("marker").hidden,"First cave observation hidden at the entrance");
  await travelToObjective();
  tap("binoculars");
  check(id("binoculars").getAttribute("aria-pressed")==="true","Binoculars did not zoom");
  tap("binoculars");
  await until(()=>!id("photo-open").hidden,"Field camera did not unlock");
  tap("photo-open");
  await until(()=>world.photos.tric?.wild,"Expedition photo was not saved");
  for(let i=1;i<3;i++)await travelToObjective();
  check(world.notes===3,"Incomplete field book");
  await travelToObjective();
  check(world.area==="park","Could not leave cave");
  tap("build-open");
  check(id("park-tab-animals").getAttribute("aria-selected")==="true","New parks should open at the first habitat");
  choose("Gehege abgrenzen");
  document.querySelector('[aria-label="Breite erhöhen"]').click();
  document.querySelector(".park-plan").dispatchEvent(new KeyboardEvent("keydown",{key:"ArrowRight",bubbles:true}));
  check(planChoice.site,"Keyboard could not place the first marker");
  tapPlan({x:-11.5,z:-4});
  document.querySelector('[aria-label="Nach rechts um einen halben Meter"]').click();
  check(planChoice.site.x===-11,"Fence fine movement did not apply");
  confirmPlan("Hier").click();
  check(World.placement(world,"fence").width===18,"Picked habitat size not saved");
  choose("Wasserstelle anlegen");
  place("water",{x:-9,z:-5});
  choose("Futterplätze bauen");
  place("food",{x:-17,z:-2});
  choose("Rückzugsort einrichten");
  place("refuge",{x:-15,z:-7});
  choose("Triceratops aufnehmen");
  await until(() => !panel.open, "Admission did not close the build menu");
  tap("build-open");
  choose("Parkeingang bauen");
  const gate={x:-20,z:11};
  place("gate",gate);
  road(gate,{x:-12,z:8});
  road({x:-12,z:8},{x:23,z:8});
  road({x:-11,z:8},{x:-11,z:4});
  tap("panel-close");
  await until(()=>world.visitors.length>0&&world.income>=8,"No paying visitors");
  await until(()=>world.young,"No hatchling",28000);
  check(id("dino-count").textContent==="3 Dinos","Dinosaur counter incorrect");
  check(renderer.gl.getError() === renderer.gl.NO_ERROR, "WebGL error during play");
  const originalId=world.id, priorCash=world.cash;
  tap("menu-open");
  create("Kalktal");
  check(world.id!==originalId&&world.cash===410&&!world.admitted&&!world.notes,"Second world shares game progress");
  tap("menu-open");
  const first=[...document.querySelectorAll(".world-entry")].find(node=>node.textContent.includes("Farnwald"));
  check(first,"First world missing");
  first.click();
  check(world.id===originalId&&world.young&&world.cash===priorCash,"First world progress not restored");
  const stored=World.load(saveStorage);
  check(stored.worlds.length===2&&stored.worlds.find(w=>w.id===originalId)?.young,"Worlds were not saved");
  tap("build-open");
  tab("explore");
  choose("Zurück zur Triceratops-Höhle");
  check(world.area==="approach" && World.between(World.objective(world),World.sites[2])===0,
    "The second expedition must use the original entrance");
  await travelToObjective();
  check(world.area==="cave" && sceneKey!=="grove","The entrance must lead to the Triceratops cave");
  for(let i=0;i<World.fernTrail.length;i++)await travelToObjective();
  check(world.area==="grove","Farnwald was not entered");
  await until(()=>sceneKey==="grove"&&!id("marker").hidden,"First Stegosaurus observation hidden at the entrance");
  for(let i=0;i<World.stegoNotes.length;i++)await travelToObjective();
  await travelToObjective();
  check(world.area==="cave","The return route must pass through the Triceratops cave");
  await travelToObjective();
  check(world.area==="park" && world.stego.notes===3,"Stegosaurus observations were not retained");

  // Advance the game's normal ticket sales so the device test can focus on the new controls.
  World.advance(world,150);
  gameTime=world.clock;
  tap("build-open");
  tab("animals");
  species("Stegosaurus");
  choose("Stegosaurus-Gehege bauen");
  place("stegoFence",{x:20,z:-9});
  choose("Stegosaurus-Tränke bauen");
  place("stegoWater",{x:23,z:-11});
  choose("Farnbeet anlegen");
  place("stegoFood",{x:15,z:-6});
  choose("Schattenhain anlegen");
  place("stegoRefuge",{x:16,z:-12});
  tab("build");
  road({x:20,z:8},{x:20,z:-1});
  tab("animals");
  choose("Stegosaurus aufnehmen");
  await until(()=>!panel.open,"Second admission did not close the build menu");
  await until(()=>world.visitors.length>=11 && world.visitors.some(visitor=>visitor.stego),
    "Expansion did not attract more visitors",28000);
  await until(()=>world.stego.young,"No Stegosaurus hatchling",33000);
  check(id("dino-count").textContent==="6 Dinos","Expanded dinosaur counter incorrect");
  check(renderer.gl.getError()===renderer.gl.NO_ERROR,"WebGL error in the expanded park");
  World.advance(world,65);
  gameTime=world.clock;
  tap("build-open");
  tab("visitors");
  choose("Imbiss bauen");
  place("snack",{x:-9,z:11});
  choose("Souvenirstand bauen");
  place("souvenir",{x:2,z:11});
  tab("animals");
  species("Triceratops");
  choose("Parkfoto von Triceratops");
  await until(()=>world.photos.tric?.park,"Park photo was not saved");
  const photo=new Image();
  photo.src=world.photos.tric.park;
  await photo.decode();
  check(photo.naturalWidth===256,"Park photo did not decode");
  tap("build-open");
  tab("animals");
  choose("Parkplakat · Triceratops");
  check(world.photoIncome===World.photoPayment,"Photo commission did not pay");
  tab("build");
  choose("Bank aufstellen");
  place("bench",{x:-4,z:10.5});
  tap("panel-close");
  tap("menu-open");
  const guestButton=[...document.querySelectorAll(".world-row button")].find(button=>button.getAttribute("aria-label")==="Farnwald besuchen");
  check(guestButton,"Visitor entrance not in the world menu");
  guestButton.click();
  check(visit && World.between(visit.position,World.entry(world))===0,
    "Visitor must enter at the park gate");
  check(!id("build-open").hidden && id("build-open").textContent==="Park gestalten","Children need a way to enter build mode from their visit");
  await until(()=>sceneKey==="visitor"&&previousFrame,"Visitor camera did not open");
  const eye=previousFrame.eye.slice();
  check(Math.abs(eye[0]-visit.position.x)<.01&&Math.abs(eye[2]-visit.position.z)<.01&&eye[1]>1.5&&eye[1]<2.5,
    "The view is not at the visitor's eye level");
  check(!id("visit-stick").hidden&&id("movement").hidden,"Visitor should use the walk stick");
  const heading=orientation().front;
  drag={id:123,x:0,y:0};
  try {
    const lookRight=x=>id("scene").dispatchEvent(new PointerEvent("pointermove",{pointerId:123,clientX:x,clientY:0}));
    lookRight(Math.PI/.008);
    const opposite=orientation().front;
    check(heading[0]*opposite[0]+heading[1]*opposite[1]<-.99,"Visitor camera cannot turn behind the player");
    lookRight(2*Math.PI/.008);
    const fullTurn=orientation().front;
    check(heading[0]*fullTurn[0]+heading[1]*fullTurn[1]>.99,"Visitor camera cannot complete a full turn");
  } finally {drag=null;}

  for(const [x,z] of [[-12,8],[-9,8.75]])await walkTo({x,z},.45);
  await until(()=>!id("interact").hidden,"Imbiss unreachable");
  tap("interact");
  choose("Apfelsaft");
  check(visit.wallet===18,"Snack purchase did not use visitor money");
  tap("panel-close");
  // Move along the boardwalk bend instead of cutting through the grass.
  for(const [x,z] of [[-6,8],[2,8.7]])await walkTo({x,z},.35);
  await until(()=>!id("interact").hidden,"Souvenir shop unreachable");
  tap("interact");
  choose("Dino-Postkarte");
  check(visit.wallet===15 && world.souvenirs["Dino-Postkarte"]===1,"Souvenir purchase not recorded");
  choose("Triceratops-Fotokarte");
  check(visit.wallet===10&&world.souvenirs["Triceratops-Fotokarte"]===1,"Photo postcard was not sold");
  tap("panel-close");
  tap("menu-open");
  const expanded=World.load(saveStorage).worlds.find(slot=>slot.id===originalId);
  check(expanded?.young && expanded.stego.young,"Both families must be saved");
  [...document.querySelectorAll(".world-entry")].find(node=>node.textContent.includes("Farnwald")).click();
  tap("build-open");
  tab("animals");
  choose("Pfleger und Futterlager");
  choose("Pfleger einstellen");
  choose("Futterlager bauen");
  place("feedStore",{x:-23,z:7});
  check(id("panel-title").textContent==="Pfleger und Futterlager","Futterlager placement did not return to staffing");
  choose("Futter auf Vorrat kaufen");
  choose("Futtergärtnerei bauen");
  place("garden",{x:-24,z:13});
  function assignFirst(){
    const pick=document.querySelector(".keeper-assignment select");
    check(pick,"Missing job assignment");
    pick.value="1";
    pick.dispatchEvent(new Event("change",{bubbles:true}));
  }
  tab("animals");
  species("Triceratops");
  assignFirst();
  species("Stegosaurus");
  assignFirst();
  check(world.staff.length===1&&world.staff[0].pens.length===2,"Keeper did not get both assigned pens");
  tap("panel-close");
  World.advance(world,46);
  gameTime=world.clock;
  check(world.stock<=World.bulkSize&&world.staff.length===1,"Keeper did not deliver stock");
  check(world.garden.harvest===1,"Garden did not add its first portion");
  tap("build-open");
  tab("cash");
  check(document.querySelector(".park-ledger").textContent.includes("Gehälter"),"Cash breakdown is not visible");
  tap("panel-close");
  // Reuse the known entrance and shortcuts in the test, then walk both new routes.
  function reachKnownPassage(){
    Object.assign(position(),World.objective(world));
    interact();
  }
  async function expedition(kit,title,knownPassages,area,clues,returns){
    World.advance(world,190);
    gameTime=world.clock;
    tap("build-open");
    tab("explore");
    choose(kit);
    choose(title);
    for(let i=0;i<knownPassages;i++)reachKnownPassage();
    for(let i=0;i<clues;i++)await travelToObjective();
    check(world.area===area,"Failed to find "+area);
    await until(()=>sceneKey===area&&!id("marker").hidden,"Hidden first observation in "+area);
    for(let i=0;i<3;i++)await travelToObjective();
    for(let i=0;i<returns;i++)await travelToObjective();
    check(world.area==="park","Failed to return to the park from "+area);
  }
  await expedition("Expeditionslampen kaufen","Expedition in die Basaltkammer",2,"basalt",2,3);
  await expedition("Erkundungsausrüstung kaufen","Expedition in die Nebelsenke",3,"mist",2,4);
  check(world.ankylo.notes===3&&world.para.notes===3,"Deep discoveries missing from the field book");
  tap("build-open");
  tab("explore");
  choose("Hochpfad erkunden");
  for(let i=0;i<4;i++)reachKnownPassage();
  check(world.area==="mist","High trail did not reuse the previous expedition");
  await travelToObjective();
  await travelToObjective();
  check(world.area==="canopy","Could not find the canopy");
  await until(()=>sceneKey==="canopy","Canopy scene did not render");
  for(let i=0;i<3;i++)await travelToObjective();
  check(world.brachio.notes===3,"Brachiosaurus observations missing");
  for(let i=0;i<5;i++)reachKnownPassage();
  check(world.area==="park","Could not finish the canopy expedition");

  check(renderer.gl.getError()===renderer.gl.NO_ERROR,"WebGL error on the new routes");
  tap("build-open");
  tab("explore");
  choose("Spuren am Fluss suchen");
  reachKnownPassage(); reachKnownPassage();
  check(world.area==="grove","The river expedition skipped the shared entrance");
  tap("show-hint");
  await until(()=>id("distance").textContent.includes("hellen Steinen"),"Picture clue did not open");
  await travelToObjective();
  await travelToObjective();
  check(world.area==="river","The ranger did not find the river passage");
  await until(()=>sceneKey==="river","River did not render");
  await travelToObjective(); // Read the prints on the near bank.
  await walkTo({x:World.riverFord.x,z:6},.35);
  await walkTo(World.objective(world),.3);
  check(position().z<World.riverFord.far,"The ranger could not cross through the ford");
  for(let i=0;i<3;i++)await travelToObjective();
  check(world.iguano.notes===3,"The Iguanodon observations were not retained");
  await walkTo({x:World.riverFord.x,z:.7},.35);
  await walkTo(World.objective(world),.3);
  for(let i=0;i<3;i++)await travelToObjective();
  check(world.area==="park","Could not return from the river");
  tap("build-open");
  tab("animals");
  species("Iguanodon");
  choose("Iguanodon-Gehege bauen");
  document.querySelector('[aria-label="Tiefe verringern"]').click();
  document.querySelector('[aria-label="Tiefe verringern"]').click();
  place("iguanoFence",{x:0,z:-16.5});
  choose("Flaches Uferbecken bauen");
  place("iguanoWater",{x:4,z:-17.5});
  choose("Blätterbeet anlegen");
  place("iguanoFood",{x:-4.5,z:-14});
  choose("Schattigen Uferhain pflanzen");
  place("iguanoRefuge",{x:-4.5,z:-18.5});
  choose("Iguanodon aufnehmen");
  await until(()=>!panel.open,"Iguanodon admission did not close the build menu");
  tap("build-open");
  tab("visitors");
  const unavailable=[...document.querySelectorAll(".panel-item")].find(node=>node.textContent.includes("Iguanodon-Führung starten"));
  check(unavailable?.disabled,"A tour could start without a viewing deck");
  choose("Ufer-Aussichtssteg bauen");
  place("riverView",{x:3,z:-8.5});
  tab("build");
  road({x:6,z:8},{x:6,z:-8.5});
  tab("visitors");
  choose("Iguanodon-Führung starten");
  check(world.tours.started!==null,"The tour did not start");
  await until(()=>!id("tour-progress").hidden,"Tour progress missing");
  await until(()=>world.tours.completed===1,"Tour did not complete",39000);
  check(world.tours.income===World.tourRevenue,"Tour income not recorded");
  check(renderer.gl.getError()===renderer.gl.NO_ERROR,"WebGL error during Iguanodon tour");
  tap("build-open");
  tab("visitors");
  choose("Rangerstation bauen");
  place("rangerStation",{x:0,z:5});
  choose("○ Triceratops");
  choose("○ Stegosaurus");
  choose("Parkbahnhof bauen");
  place("railHome",{x:12,z:11});
  choose("Bahn-Haltestelle bauen");
  place("railStop",{x:24,z:11});
  choose("Ranger-Rundgang starten");
  check(world.guided.started!==null,"Custom ranger tour did not start");
  World.advance(world,World.guidedDuration);
  gameTime=world.clock;
  check(world.guided.completed===1&&world.guided.income===36,"Ranger tour did not pay");
  tap("build-open");
  tab("visitors");
  check(id("panel-content").textContent.includes("Das sagen die letzten Besucher"),"No visitor feedback in management");
  tap("panel-close");
  tap("menu-open");
  [...document.querySelectorAll(".world-row button")].find(node=>node.getAttribute("aria-label")==="Farnwald besuchen").click();
  async function stampAlongRoute(speciesName,returnToGate) {
    const route=World.guestRoute(world,speciesName);
    const stop=(route.length-1)/2;
    check(stop>0,"Missing rally route to "+speciesName);
    const limit=returnToGate?route.length:stop+1;
    for(let i=1;i<limit;i++){
      const [x,z]=route[i];
      await walkTo({x,z},.63);
      if(i===stop){
        await until(()=>!id("rally-stamp").hidden,"No stamp control at "+speciesName);
        tap("rally-stamp");
        check(world.stamps.includes(speciesName),"Missing stamp for "+speciesName);
      }
    }
  }
  await stampAlongRoute("tric",true);
  await stampAlongRoute("stego",true);
  await stampAlongRoute("iguano",false);
  tap("guest-bag");
  check(id("panel-content").textContent.includes(World.rallyPrize),"Rally badge missing from pass");
  tap("panel-close");
  Object.assign(visit.position,{x:12,z:8});
  cameraDirty=true;
  await until(()=>!id("train-open").hidden,"Railway entrance missing by the road");
  tap("train-open");
  check(visit.train&&world.rail.income===World.railFare,"Train ticket did not start a ride");
  check(id("visit-stick").hidden,"Walking control should be hidden while riding");
  await until(()=>!visit.train,"Train journey did not end",23000);
  check(visit.position.x>21&&World.canWalkVisitor(world,visit.position),"Train did not reach the connected stop");
  check(!id("visit-stick").hidden,"Walking control did not return after leaving the train");
  tap("menu-open");
  create("Löschprobe");
  const temporary=world.id;
  tap("menu-open");
  const remove=[...document.querySelectorAll(".world-remove")].find(node=>node.getAttribute("aria-label")==="Löschprobe löschen");
  check(remove,"World delete action missing");
  remove.click();
  check(id("delete-world").open&&id("delete-question").textContent.includes("Löschprobe"),"Delete confirmation is not specific");
  tap("delete-cancel");
  check(World.load(saveStorage).worlds.some(slot=>slot.id===temporary),"Cancel deleted a world");
  remove.click();
  tap("delete-confirm");
  const saves=World.load(saveStorage).worlds;
  check(saves.length===2&&!saves.some(slot=>slot.id===temporary)&&saves.some(slot=>slot.id===originalId),
    "World deletion removed the wrong save or did not persist");
  [...document.querySelectorAll(".world-entry")].find(node=>node.textContent.includes("Farnwald")).click();
  return { tourIncome:world.tours.income,dinosaurs:World.countDinos(world), paidVisitors:world.admittedVisitors,
    visitorsInPark:world.visitors.length, income:world.income, savedWorlds:2 };
}

module.exports={playthrough};
