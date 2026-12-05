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
  function place(key,point){
    const map=document.querySelector(".park-plan");
    check(map,"Park plan did not open for "+key);
    const rect=map.getBoundingClientRect(),b=World.planBounds;
    map.dispatchEvent(new MouseEvent("click",{bubbles:true,
      clientX:rect.left+(point.x-b.left)/(b.right-b.left)*rect.width,
      clientY:rect.top+(point.z-b.top)/(b.bottom-b.top)*rect.height}));
    const confirm=[...document.querySelectorAll("#panel-content button")].find(button=>button.textContent.startsWith("Hier"));
    check(confirm&&!confirm.disabled,"Invalid test placement: "+key+" "+document.querySelector("#panel-content [aria-live]").textContent);
    confirm.click();
    const saved=Object.hasOwn(World.decor,key) ? world.decorations.find(item=>item.kind===key&&item.x===point.x&&item.z===point.z) : World.placement(world,key);
    check(saved?.x===point.x&&saved?.z===point.z,"Position not saved for "+key);
  }
  await until(() => typeof renderer !== "undefined" && Boolean(renderer), "Renderer unavailable", 25000);
  check(renderer.gl.getError() === renderer.gl.NO_ERROR, "Initial WebGL error");
  create("Farnwald");
  for(let i=0;i<3;i++)await travelToObjective();
  check(world.area==="cave","Cave was not entered");
  await until(()=>sceneKey==="cave"&&!id("marker").hidden,"First cave observation hidden at the entrance");
  for(let i=0;i<3;i++)await travelToObjective();
  check(world.notes===3,"Incomplete field book");
  await travelToObjective();
  check(world.area==="park","Could not leave cave");
  tap("build-open");
  choose("Gehege abgrenzen");
  document.querySelector('[aria-label="Breite erhöhen"]').click();
  place("fence",{x:-11,z:-4});
  check(World.placement(world,"fence").width===18,"Picked habitat size not saved");
  choose("Wasserstelle anlegen");
  choose("Futterplätze bauen");
  choose("Rückzugsort einrichten");
  choose("Triceratops aufnehmen");
  await until(() => !panel.open, "Admission did not close the build menu");
  tap("build-open");
  choose("Park öffnen");
  tap("panel-close");
  await until(()=>world.visitors.length>0&&world.income>=12,"No paying visitors");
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
  World.advance(world,40);
  gameTime=world.clock;
  tap("build-open");
  choose("Stegosaurus-Gehege bauen");
  place("stegoFence",{x:20,z:-9});
  for(const name of ["Stegosaurus-Tränke bauen","Farnbeet anlegen","Schattenhain anlegen"])choose(name);
  choose("Stegosaurus aufnehmen");
  await until(()=>!panel.open,"Second admission did not close the build menu");
  await until(()=>world.visitors.length>=14 && world.visitors.some(visitor=>visitor.stego),
    "Expansion did not attract more visitors",28000);
  await until(()=>world.stego.young,"No Stegosaurus hatchling",33000);
  check(id("dino-count").textContent==="6 Dinos","Expanded dinosaur counter incorrect");
  check(renderer.gl.getError()===renderer.gl.NO_ERROR,"WebGL error in the expanded park");
  World.advance(world,12);
  gameTime=world.clock;
  tap("build-open");
  choose("Imbiss bauen");
  place("snack",{x:-12,z:10});
  choose("Souvenirstand bauen");
  place("souvenir",{x:2,z:10});
  choose("Bank aufstellen");
  place("bench",{x:-4,z:9.5});
  tap("panel-close");
  tap("menu-open");
  const guestButton=[...document.querySelectorAll(".world-row button")].find(button=>button.getAttribute("aria-label")==="Farnwald besuchen");
  check(guestButton,"Visitor entrance not in the world menu");
  guestButton.click();
  check(visit && visit.position.x===World.visitorEntry.x && visit.position.z===World.visitorEntry.z,
    "Visitor must enter at the park gate");
  check(!id("build-open").hidden && id("build-open").textContent==="Park gestalten","Children need a way to enter build mode from their visit");
  await travelToObjective({...World.shops.snack,description:"Imbiss"});
  choose("Apfelsaft");
  check(visit.wallet===18,"Snack purchase did not use visitor money");
  tap("panel-close");
  // Move along the boardwalk bend instead of cutting through the grass.
  for(const [x,z] of [[-12,8],[-6,7.3],[2,7.55]])await walkTo({x,z},.35);
  await until(()=>!id("interact").hidden,"Souvenir shop unreachable");
  tap("interact");
  choose("Dino-Postkarte");
  check(visit.wallet===15 && world.souvenirs["Dino-Postkarte"]===1,"Souvenir purchase not recorded");
  tap("panel-close");
  tap("menu-open");
  const expanded=World.load(saveStorage).worlds.find(slot=>slot.id===originalId);
  check(expanded?.young && expanded.stego.young,"Both families must be saved");
  [...document.querySelectorAll(".world-entry")].find(node=>node.textContent.includes("Farnwald")).click();
  return { dinosaurs:World.countDinos(world), paidVisitors:world.admittedVisitors,
    visitorsInPark:world.visitors.length, income:world.income, savedWorlds:2 };
}

module.exports={playthrough};
