"use strict";

const $ = id => document.getElementById(id);
const canvas = $("scene");
const game = $("game");
const panel = $("panel");
const World = DinoWorld;
const saveStorage = globalThis.DinoSaves ? {
  getItem(key) {
    const saved = DinoSaves.readWorlds();
    if (typeof saved === "string") return saved;
    return localStorage.getItem(key);
  },
  setItem(_key, value) {
    if (!DinoSaves.writeWorlds(value)) throw new Error("Android storage unavailable");
  }
} : localStorage;
const pressed = new Set();
const touch = new Map();
const keyMap = { ArrowUp:"up", w:"up", ArrowDown:"down", s:"down", ArrowLeft:"left", a:"left", ArrowRight:"right", d:"right" };
let slots, world, renderer, gameTime = 0, accumulator = 0, last = 0, lastEntities = -1;
let orbit = 0, pitch = 0, zoom = 1, angle = 3.14, drag, toastTimer;
let sceneDirty = true, sceneKey = "", cameraDirty = true, panelMode = "", near = false, recovering = false;
let contextLost = false, previousFrame = null, wasMoving = false, lastWildlife = null;
let pendingDeletion = null, pendingPhoto = null, soundContext = null;
let shownHint = null, parkTab = "animals", animalChoice = "tric";
const parkTabs = [
  ["build","▥","Bauen"],["animals","🦕","Tiere"],["visitors","👥","Besucher"],["explore","⌖","Erkunden"],["cash","€","Kasse"]
];
let visit = null, pendingAutosave = false, lastSaveClock = 0, lastDraw = 0, planChoice = null;

function loadSlots() {
  try {
    slots = World.load(saveStorage);
    return true;
  } catch (error) {
    $("menu-error").textContent = error.message || "Die Spielstände sind derzeit nicht lesbar.";
    $("new-world").querySelector("button").disabled = true;
    return false;
  }
}
function persist() {
  try {
    World.save(saveStorage, slots);
    return true;
  } catch {
    const message = "Der Spielstand konnte nicht gespeichert werden. Prüfe den freien Speicher.";
    if (world) notice(message); else $("menu-error").textContent = message;
    return false;
  }
}
function renderMenu() {
  const list = $("world-list");
  list.replaceChildren();
  for (const slot of [...slots.worlds].sort((a, b) => Number(b.id === slots.last) - Number(a.id === slots.last))) {
    const button = document.createElement("button");
    button.className = "world-entry";
    const name = document.createElement("span");
    name.textContent = slot.name;
    const summary = document.createElement("small");
    summary.textContent = slot.admitted ? (World.countDinos(slot) + " Dinos") : slot.notes === World.observations.length ? "Parkbau" : "Erkundung";
    button.append(name, summary);
    button.addEventListener("click", () => selectWorld(slot));
    const row = document.createElement("div");
    row.className = "world-row";
    row.append(button);
    if (slot.buildings.gate) {
      const guest = document.createElement("button");
      guest.type = "button";
      guest.textContent = "Besuchen";
      guest.setAttribute("aria-label", slot.name + " besuchen");
      guest.addEventListener("click", () => selectWorld(slot, true));
      row.append(guest);
    }
    const remove=document.createElement("button");
    remove.type="button";
    remove.className="world-remove icon-button";
    remove.textContent="🗑";
    remove.setAttribute("aria-label",slot.name+" löschen");
    remove.addEventListener("click",()=>{
      pendingDeletion=slot.id;
      $("delete-error").textContent="";
      $("delete-question").textContent="„"+slot.name+"“ und ihr Spielfortschritt werden endgültig gelöscht.";
      $("delete-world").showModal();
    });
    row.append(remove);
    list.append(row);
  }
  $("world-name").placeholder = slots.worlds.length ? "Weitere Welt" : "z. B. Farnwald";
}
function confirmWorldDeletion(){
  const revised=World.removeWorld(slots,pendingDeletion);
  if(!revised)return;
  const previous=slots;
  slots=revised;
  if(!persist()){
    slots=previous;
    $("delete-error").textContent=$("menu-error").textContent;
    return;
  }
  pendingDeletion=null;
  $("menu-error").textContent="";
  $("delete-error").textContent="";
  $("delete-world").close();
  renderMenu();
  ($("world-list").querySelector(".world-entry")??$("world-name")).focus();
}
function resetCamera() {
  pendingPhoto=null;
  shownHint = null;
  orbit = 0;
  pitch = 0;
  zoom = 1;
  $("binoculars").setAttribute("aria-pressed","false");
  angle = 3.14;
  previousFrame = null;
  wasMoving = false;
  sceneDirty = cameraDirty = true;
  lastEntities = -1;
}
function selectWorld(slot, asVisitor = false) {
  parkTab=slot.admitted?"build":"animals";
  animalChoice="tric";
  world = slot;
  visit = asVisitor ? { position: { ...World.entry(slot) }, wallet: 20 } : null;
  pendingAutosave = false;
  lastSaveClock = world.clock;
  slots.last = world.id;
  persist();
  gameTime = world.clock;
  accumulator = 0;
  $("menu").hidden = true;
  game.hidden = false;
  $("world-title").textContent = world.name;
  resetCamera();
  updateHud();
}
function showMenu() {
  if (!persist()) return;
  if (panel.open) panel.close();
  world = null;
  visit = null;
  pendingAutosave = false;
  game.hidden = true;
  $("menu").hidden = false;
  $("notice").hidden = true;
  pressed.clear();
  touch.clear();
  resetCamera();
  renderMenu();
}
function explorer() {
  return world && !visit && World.exploring(world);
}
function getScene() {
  if (!world) return "park";
  if (visit) return "visitor";
  if (world.area === "approach") return "trail";
  if (world.area !== "park") return world.area;
  return explorer() ? "trail" : world.buildings.stegoFence ? "expanded" : "park";
}
function position() {
  if (visit) return visit.position;
  return world.area === "park" || world.area === "approach" ? world.ranger : world.caveRanger;
}
function updateHud() {
  if (!world) return;
  $("area").textContent = presets[getScene()].title;
  $("cash").textContent = visit ? visit.wallet + " € Spielgeld" : world.cash + " €";
  $("cash").setAttribute("aria-label", visit ? "Besucherguthaben" : "Parkkasse");
  $("guest-count").textContent = world.visitors.length + " Besucher";
  $("dino-count").textContent = World.countDinos(world) + " Dinos";
  const remaining=world.guided.started!==null?Math.max(1,World.guidedDuration-(world.clock-world.guided.started)):
    world.tours.started===null?0:Math.max(1,World.tourDuration-(world.clock-world.tours.started));
  $("tour-progress").hidden=!remaining||Boolean(visit)||world.area!=="park";
  $("tour-progress").textContent=remaining?"Führung · "+remaining+" s":"";
  $("movement").hidden = !visit && !explorer();
  $("build-open").hidden = visit ? world.area !== "park"||Boolean(visit.train) : Boolean(explorer());
  $("book-open").hidden = Boolean(visit);
  $("guest-bag").hidden = !visit;
  $("binoculars").hidden=Boolean(visit)||!World.animalArea(world.area);
  $("listen-open").hidden=Boolean(visit)||world.area!=="mist"||world.para.notes>0;
  if(!visit)$("train-open").hidden=true;
  if(!visit){
    $("rally-stamp").hidden=true;
    $("photo-open").hidden=!World.wildPhotoSpecies(world);
  }
  $("menu-open").textContent = visit ? "Besuch beenden" : "Welten";
  $("build-open").textContent = visit ? "Park gestalten" : world.buildings.gate ? "Park verwalten" : "Park bauen";
  const target = visit ? null : World.objective(world);
  $("objective").hidden = !target;
  if (target) {
    $("objective-title").textContent = target.description;
    $("interact").textContent = target.label;
    $("clue-icon").textContent = target.icon??"";
    $("clue-icon").hidden = !target.icon;
    $("show-hint").hidden = !target.hint;
  }
}
function placeOverlay(item,frame,x,y,z){
  const m=frame.proj;
  const w=m[3]*x+m[7]*y+m[11]*z+m[15];
  if(w<=0){item.hidden=true;return;}
  const sx=(m[0]*x+m[4]*y+m[8]*z+m[12])/w;
  const sy=(m[1]*x+m[5]*y+m[9]*z+m[13])/w;
  item.hidden=Math.abs(sx)>.94||Math.abs(sy)>.90;
  if(!item.hidden){
    item.style.left=(50+50*sx)+"%";
    item.style.top=(50-50*sy)+"%";
  }
}
function updateVisitorBubble(frame){
  const bubble=$("visitor-bubble");
  const guest=world&&!explorer()&&world.visitors.find(item=>item.reaction&&world.clock-item.entered<20);
  const position=guest&&World.visitorPose(world,guest,gameTime);
  if(!position){bubble.hidden=true;return;}
  const {need,met}=guest.reaction,wish=World.visitorWishes[need];
  const label=wish.icon+(met?" ✓":" ?");
  if(bubble.textContent!==label)bubble.textContent=label;
  placeOverlay(bubble,frame,position.x,2.4,position.z);
}
function updateObjective(frame) {
  updateVisitorBubble(frame);
  const marker=$("marker");
  if (visit) {
    $("train-open").hidden=Boolean(visit.train)||!World.railNear(world,visit.position);
    $("train-open").disabled=visit.wallet<World.railFare;
    if(visit.train){
      $("interact").hidden=$("photo-open").hidden=$("rally-stamp").hidden=marker.hidden=true;
      return;
    }
    const shop = World.guestShop(world, visit.position);
    const gallery=!shop&&World.galleryNear(world,visit.position);
    $("interact").hidden = !shop&&!gallery;
    if (shop||gallery) $("interact").textContent = shop?World.shops[shop].name:"Fotoausstellung";
    const spot=World.rallySpot(world,visit.position,6);
    $("photo-open").hidden=!World.rallySpot(world,visit.position,1.95,true);
    $("rally-stamp").hidden=!(spot&&spot.distance<=1.95);
    marker.textContent="🦕";
    if(spot)placeOverlay(marker,frame,spot.x,.56,spot.z);
    else marker.hidden=true;
    return;
  }
  if(world)$("photo-open").hidden=!World.wildPhotoSpecies(world);
  const target = world && World.objective(world);
  if (!target) {
    $("marker").hidden = $("interact").hidden = true;
    return;
  }
  const pos = position(), distance = World.between(pos, target);
  near = target.step!=="cross"&&World.canInteract(pos, target);
  $("interact").hidden = !near;
  const help = Boolean(target.hint && shownHint===target.hint);
  const searching = target.search && distance > 5 && !help;
  $("distance").textContent = help ? target.hint : near ? "In Reichweite" : searching ? "Suchbereich" : Math.ceil(distance) + " m";
  $("direction").style.visibility = searching && target.hint ? "hidden" : "visible";
  const f = orientation();
  const heading = Math.atan2((target.x-pos.x)*f.right[0]+(target.z-pos.z)*f.right[1],
    (target.x-pos.x)*f.front[0]+(target.z-pos.z)*f.front[1]);
  $("direction").style.transform = "rotate(" + heading + "rad)";
  const scene=getScene();
  marker.textContent="◆";
  if(searching)marker.hidden=true;
  else placeOverlay(marker,frame,target.x,groundHeight(scene,target.x,target.z,scene==="cave")+.28,target.z);
}

function notice(text) {
  if (!text) return;
  const item = $("notice");
  item.textContent = text;
  item.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => item.hidden = true, 4300);
}
function interact() {
  if (!world || panel.open || visit?.train) return;
  if (visit) {
    const key = World.guestShop(world, visit.position);
    if (key) openPanel(key);
    else if(World.galleryNear(world,visit.position))openPanel("gallery");
    return;
  }
  const old = world.area;
  const message = World.interact(world);
  if (!message) return;
  shownHint=null;
  if (old !== world.area) resetCamera();
  notice(message);
  persist();
  updateHud();
  cameraDirty = true;
}
function requestPhoto(id,source){
  if(!world||!id)return;
  pendingPhoto={id,source};
  if(panel.open)panel.close();
  cameraDirty=true;
}
function capturePhoto(scene,frame){
  const shot=pendingPhoto;
  pendingPhoto=null;
  const site=shot.source==="park"?World.placement(world,World.speciesInfo[shot.id].pen):null;
  if(shot.source==="park"&&!site)return;
  const river=scene==="river";
  const canopy=scene==="canopy"?canopyHerdPosition(world,gameTime):null;
  const target=site?V(site.x,shot.id==="brachio"?1.5:.7,site.z):
    canopy?V(canopy.x,1.6,canopy.z):V(-1.5,.75,river?-2:-1.6);
  const reach=site?Math.max(7,site.width*.53):8.6;
  const eye=add(target,V(reach*.71,reach*.48,reach));
  const image=document.createElement("canvas");
  image.width=256;
  image.height=170;
  const context=image.getContext("2d");
  try{
    const aspect=canvas.width/canvas.height;
    const photoFrame={...frame,eye,proj:matMul(lens(aspect,aspect<1?63:47),look(eye,target))};
    renderer.draw(photoFrame,gameTime);
    const cropW=Math.min(canvas.width,canvas.height*image.width/image.height);
    const cropH=Math.min(canvas.height,canvas.width*image.height/image.width);
    context.drawImage(canvas,(canvas.width-cropW)/2,(canvas.height-cropH)/2,cropW,cropH,0,0,image.width,image.height);
    const saved=World.savePhoto(world,shot.id,shot.source,image.toDataURL("image/jpeg",.76));
    if(saved)changed("Foto von "+World.speciesInfo[shot.id].name+" gespeichert.");
    else notice("Das Foto konnte nicht gespeichert werden.");
  }catch{
    notice("Das Foto konnte nicht gespeichert werden.");
  }
}
function photoImage(target,source,description){
  const image=document.createElement("img");
  image.className="album-photo";
  image.src=source;
  image.alt=description;
  target.append(image);
}
async function playDinoCall(id){
  const Audio=globalThis.AudioContext??globalThis.webkitAudioContext;
  if(!Audio)return;
  try {
    soundContext??=new Audio();
    await soundContext.resume();
    const voices={tric:[75,56],stego:[114,82],ankylo:[62,44],para:[235,104],iguano:[168,91],brachio:[121,58]};
    const [high,low]=voices[id],start=soundContext.currentTime;
    const tone=soundContext.createOscillator(),gain=soundContext.createGain();
    tone.type="triangle";
    tone.frequency.setValueAtTime(low,start);
    tone.frequency.exponentialRampToValueAtTime(high,start+.22);
    tone.frequency.exponentialRampToValueAtTime(low,start+.85);
    gain.gain.setValueAtTime(.001,start);
    gain.gain.exponentialRampToValueAtTime(.22,start+.14);
    gain.gain.exponentialRampToValueAtTime(.001,start+.88);
    tone.connect(gain);gain.connect(soundContext.destination);
    tone.start(start);tone.stop(start+.91);
  }catch{
    notice("Der Ruf konnte nicht abgespielt werden.");
  }
}
function panelRow(container, title, caption, enabled, callback) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "panel-item";
  button.disabled = !enabled;
  const head = document.createElement("strong");
  head.textContent = title;
  const detail = document.createElement("small");
  detail.textContent = caption;
  button.append(head, detail);
  button.addEventListener("click", callback);
  container.append(button);
}
function panelText(container, text) {
  const paragraph = document.createElement("p");
  paragraph.className = "panel-info";
  paragraph.textContent = text;
  container.append(paragraph);
}
function beginPlacement(key) {
  const shape = World.habitatKeys.includes(key) ? {width:16,depth:12} : {};
  const old=World.placement(world,key);
  planChoice={key,returnTo:panelMode,site:old?{...old}:null,shape:old?.width?{width:old.width,depth:old.depth}:shape};
  panelMode="layout";
  renderPanel();
  $("panel-content").scrollTop=0;
}

function renderParkPlan(container) {
  const {key}=planChoice, bounds=World.planBounds;
  const item=World.buildings[key]??World.decor[key];
  const editingRoad=key==="road", removingRoad=key==="removeRoad";
  $("panel-title").textContent=editingRoad?"Weg bauen":removingRoad?"Weg entfernen":item.title;
  panelText(container,editingRoad?"Tippe auf Start und Ende. Kreuzungen verbinden Wege miteinander." :
    removingRoad?"Tippe auf den Wegabschnitt, den du entfernen möchtest." :
    World.habitatKeys.includes(key) ? "Wähle Standort, Breite und Tiefe auf der Parkfläche." :
    World.fixtures[key] ? "Wähle einen freien Platz innerhalb des Geheges." : key==="riverView" ?
      "Setze den Steg neben das Iguanodon-Gehege und verbinde ihn mit dem Parkeingang." :
      "Wähle einen freien Standort. Besucher erreichen Stände über verbundene Wege.");
  const map=document.createElement("canvas");
  map.className="park-plan";
  map.width=600;
  map.height=400;
  map.tabIndex=0;
  map.setAttribute("aria-label","Parkplan, Standort mit Tippen oder Pfeiltasten wählen");
  container.append(map);
  const ctx=map.getContext("2d");
  const x=value=>(value-bounds.left)/(bounds.right-bounds.left)*map.width;
  const z=value=>(value-bounds.top)/(bounds.bottom-bounds.top)*map.height;
  const drawRect=(site,fill,line)=>{
    const w=site.width??2.6,d=site.depth??1.8;
    const px=x(site.x-w/2),pz=z(site.z-d/2),pw=x(site.x+w/2)-px,pd=z(site.z+d/2)-pz;
    ctx.fillStyle=fill;ctx.fillRect(px,pz,pw,pd);
    ctx.strokeStyle=line;ctx.lineWidth=2;ctx.strokeRect(px,pz,pw,pd);
  };
  const path=(nodes,color,width)=>{
    ctx.beginPath();
    for(const [i,p] of nodes.entries())i?ctx.lineTo(x(p[0]),z(p[1])):ctx.moveTo(x(p[0]),z(p[1]));
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineJoin="round";ctx.lineCap="round";ctx.stroke();
  };
  const label=(title,p,color="#fff4d1")=>{
    ctx.font="bold 14px system-ui";
    ctx.textAlign="center";
    ctx.fillStyle=color;
    ctx.fillText(title,x(p.x),z(p.z));
  };
  const redraw=()=>{
    ctx.fillStyle="#446746";ctx.fillRect(0,0,map.width,map.height);
    ctx.strokeStyle="#65826b";ctx.lineWidth=1;ctx.beginPath();
    for(let i=bounds.left;i<=bounds.right;i+=2){ctx.moveTo(x(i),0);ctx.lineTo(x(i),map.height);}
    for(let i=bounds.top;i<=bounds.bottom;i+=2){ctx.moveTo(0,z(i));ctx.lineTo(map.width,z(i));}
    ctx.stroke();
    for(const [index,road] of World.parkRoads(world).entries()){
      path(road,removingRoad&&index===planChoice.roadIndex?"#ffab9d":"#b39065",17);
    }
    for(const kind of World.habitatKeys){
      const site=World.placement(world,kind);
      if(!site||kind===key)continue;
      drawRect(site,kind==="fence"?"#638f76":"#87734c","#d7ddac");
      label(Object.values(World.speciesInfo).find(rule=>rule.pen===kind).name,site);
    }
    for(const kind of Object.keys(World.fixtures)){
      const site=World.placement(world,kind);
      if(site && kind!==key)drawRect(World.mapFootprint(world,kind,site),"#6b8d95","#d0ddd4");
    }
    for(const [kind,title] of [["gate","Eingang"],["snack","Imbiss"],["souvenir","Souvenirs"],["deck","Aussicht"],["riverView","Ufersteg"],["feedStore","Futterlager"],["garden","Gärtnerei"],["rangerStation","Ranger"],["railHome","Bahnhof"],["railStop","Haltestelle"]]){
      const site=World.placement(world,kind);
      if (site && kind!==key) {
        drawRect(site,"#b98553","#f4db9d");
        label(title,{x:site.x,z:site.z+2.35});
      }
    }
    for(const item of world.decorations)drawRect({...item,width:1.55,depth:1.2},"#789b59","#d1dca6");
    const cave=World.sites[2];
    drawRect({...cave,width:4,depth:4},"#57635b","#abb9ab");
    label("Höhle",{x:cave.x,z:cave.z-2.7});
    if(editingRoad&&planChoice.start){
      const {start,end}=planChoice;
      if(end)path([[start.x,start.z],[end.x,end.z]],World.roadError(world,start,end)?"#ffaaa2":"#ffe39a",17);
      else drawRect({...start,width:.8,depth:.8},"#e7c772aa","#ffe39a");
    }
    if(!editingRoad&&!removingRoad&&planChoice.site){
      const invalid=World.placementError(world,key,planChoice.site);
      drawRect(World.mapFootprint(world,key,planChoice.site),invalid?"#9e4946bb":"#e7c772aa",invalid?"#ffb0a7":"#ffe39a");
    }
  };
  const dimensions=document.createElement("div");
  dimensions.className="plan-dimensions";
  container.append(dimensions);
  const status=document.createElement("p");
  status.className="panel-info";
  status.setAttribute("aria-live","polite");
  container.append(status);
  const confirm=document.createElement("button");
  confirm.type="button";
  confirm.className="primary";
  confirm.textContent=removingRoad?"Abschnitt entfernen":editingRoad?"Weg bauen":
    World.placement(world,key)?"Hierhin verschieben":"Hier bauen · "+item.cost+" €";
  const back=document.createElement("button");
  back.type="button";
  back.textContent="Zurück";
  const actions=document.createElement("div");
  actions.className="plan-dimensions";
  actions.append(confirm,back);
  container.append(actions);
  const refresh=()=>{
    const error=editingRoad?World.roadError(world,planChoice.start,planChoice.end):
      removingRoad?(planChoice.roadIndex==null?"Wähle einen Wegabschnitt.":""):World.placementError(world,key,planChoice.site);
    status.textContent=error || (removingRoad?"Der Abschnitt wird entfernt.":"Dieser Bauplatz ist frei.");
    if(editingRoad&&!error)confirm.textContent="Weg bauen · "+World.roadPrice(world,planChoice.start,planChoice.end)+" €";
    confirm.disabled=Boolean(error)||(!editingRoad&&!removingRoad&&!World.canBuild(world,key));
    redraw();
  };
  const point=(px,pz)=>{
    const mark={x:Math.round(px*2)/2,z:Math.round(pz*2)/2};
    planChoice.cursor=mark;
    if(editingRoad){
      if(!planChoice.start||planChoice.end){planChoice.start=mark;planChoice.end=null;}
      else planChoice.end=mark;
    }else if(removingRoad){
      const hit=World.nearestRoad(mark,World.parkRoads(world));
      planChoice.roadIndex=hit&&hit.distance<=2?hit.index:null;
    }else planChoice.site={...mark,...planChoice.shape};
    refresh();
  };
  map.addEventListener("click",event=>{
    const rect=map.getBoundingClientRect();
    point(bounds.left+(event.clientX-rect.left)/rect.width*(bounds.right-bounds.left),
      bounds.top+(event.clientY-rect.top)/rect.height*(bounds.bottom-bounds.top));
  });
  map.addEventListener("keydown",event=>{
    const direction={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[event.key];
    if(!direction)return;
    event.preventDefault();
    const current=planChoice.cursor??planChoice.site??{x:-7,z:-7};
    if(editingRoad&&planChoice.start){
      planChoice.cursor={x:current.x+direction[0],z:current.z+direction[1]};
      planChoice.end=planChoice.cursor;
      refresh();
    }else point(current.x+direction[0],current.z+direction[1]);
  });
  if(World.habitatKeys.includes(key)){
    for(const [axis,title,min,max] of [["width","Breite",12,24],["depth","Tiefe",10,20]]){
      const group=document.createElement("div");
      const size=document.createElement("strong");
      const showSize=()=>size.textContent=title+" "+planChoice.shape[axis]+" m";
      for(const delta of [-2,2]){
        const button=document.createElement("button");
        button.type="button";
        button.textContent=delta<0?"−":"+";
        button.setAttribute("aria-label",title+(delta<0?" verringern":" erhöhen"));
        button.addEventListener("click",()=>{
          planChoice.shape[axis]=clamp(Math.round(planChoice.shape[axis]+delta),min,max);
          if(planChoice.site)planChoice.site[axis]=planChoice.shape[axis];
          showSize();
          refresh();
        });
        if(delta>0)group.append(size);
        group.append(button);
      }
      showSize();
      dimensions.append(group);
    }
  }
  back.addEventListener("click",()=>{panelMode=planChoice.returnTo;renderPanel();});
  confirm.addEventListener("click",()=>{
    const done=editingRoad?World.buildRoad(world,planChoice.start,planChoice.end):
      removingRoad?World.removeRoad(world,planChoice.roadIndex):World.build(world,key,planChoice.site);
    if(!done)return;
    panelMode=planChoice.returnTo;
    sceneDirty=true;
    changed(removingRoad?"Wegabschnitt entfernt.":editingRoad?"Weg gebaut.":"Bauplatz übernommen.");
  });
  refresh();
}

function renderPanel() {
  if (!world || !panelMode) return;
  const target = $("panel-content");
  const management=!visit&&["build","staff","goals"].includes(panelMode);
  $("park-tabs").hidden=!management;
  panel.classList.toggle("park-dialog",management);
  if(management){
    target.setAttribute("role","tabpanel");
    target.setAttribute("aria-labelledby","park-tab-"+parkTab);
  }else{
    target.removeAttribute("role");
    target.removeAttribute("aria-labelledby");
  }
  for(const [key] of parkTabs){
    const button=$("park-tab-"+key);
    button.setAttribute("aria-selected",key===parkTab?"true":"false");
    button.tabIndex=key===parkTab?0:-1;
  }
  target.replaceChildren();
  if (visit) {
    if(panelMode==="gallery"){
      $("panel-title").textContent="Fotoausstellung";
      for(const [id,photos] of Object.entries(world.photos)){
        const name=World.speciesInfo[id].name;
        panelText(target,name);
        for(const [kind,image] of Object.entries(photos))photoImage(target,image,name+(kind==="wild"?" in der geheimen Welt":" im Park"));
      }
      return;
    }
    const shop = World.shops[panelMode];
    $("panel-title").textContent = shop?.name ?? "Besucherpass";
    if (!shop) {
      const count=Math.min(world.stamps.length,World.rallyTarget);
      panelText(target,"Dino-Rallye · "+count+"/"+World.rallyTarget+" Stempel fürs Abzeichen");
      panelText(target,"Besuche die Gehege und tippe am Zaun auf „Stempeln“.");
      for(const [id,rule] of Object.entries(World.speciesInfo)){
        if(!World.herd(world,id).admitted)continue;
        const stamped=world.stamps.includes(id);
        const reachable=World.guestRoute(world,id).length>0;
        panelText(target,(stamped?"✓ ":reachable?"○ ":"– ")+rule.name+(stamped||reachable?"":" · Weg fehlt"));
      }
      const items=Object.entries(world.souvenirs);
      if(items.length)panelText(target,"Mitbringsel");
      for(const [name,count] of items){
        panelText(target,count+" × "+name);
        const card=World.shopItems(world,"souvenir").find(item=>item.name===name&&item.photo);
        if(card)photoImage(target,card.photo,name);
      }
      return;
    }
    panelText(target, visit.wallet + " € Spielgeld");
    World.shopItems(world,panelMode).forEach((item, index) => {
      if(item.photo)photoImage(target,item.photo,item.name);
      panelRow(target, item.name, item.price + " € Spielgeld", visit.wallet >= item.price, () => {
        const name = World.guestPurchase(world, visit, panelMode, index);
        if (name) changed(name + " gekauft.");
      });
    });
    return;
  }
  if (panelMode === "layout") {
    renderParkPlan(target);
    return;
  }
  if (panelMode === "goals") {
    $("panel-title").textContent = "Parkziele";
    for (const goal of World.parkGoals) {
      const completed=Boolean(world.rewards[goal.id]);
      panelRow(target,goal.text,completed ? "Abgeschlossen" : "Belohnung "+goal.reward+" €",
        !completed && goal.done(world),()=>{
          if(World.claimGoal(world,goal.id))changed("Parkziel geschafft. +"+goal.reward+" €");
        });
    }
    const back=document.createElement("button");
    back.type="button";
    back.textContent="Zurück";
    back.addEventListener("click",()=>showParkTab("cash"));
    target.append(back);
    return;
  }
  if (panelMode === "staff") {
    renderStaff(target);
    return;
  }
  if (panelMode === "book") {
    $("panel-title").textContent = "Feldbuch";
    for(const [id,rule] of Object.entries(World.speciesInfo)){
      const animals=World.herd(world,id);
      if(id!=="tric"&&!animals.notes&&(!animals.trail||id==="iguano"))continue;
      panelText(target,rule.name+" · "+animals.notes+" von "+rule.notes.length+" Beobachtungen");
      rule.notes.forEach((note,i)=>panelText(target,(note.icon?note.icon+" ":"")+(i<animals.notes?note.title+" · "+note.note:"○ "+note.title)));
      if(animals.notes>0)panelRow(target,"🔊 "+rule.name+"-Ruf","Spielklang anhören",true,()=>playDinoCall(id));
      for(const [kind,image] of Object.entries(world.photos[id]??{}))
        photoImage(target,image,rule.name+(kind==="wild"?" in der geheimen Welt":" im Park"));
    }
    return;
  }
  $("panel-title").textContent="Parkverwaltung";
  if(parkTab==="build")renderBuild(target);
  if(parkTab==="animals")renderAnimals(target);
  if(parkTab==="visitors")renderVisitors(target);
  if(parkTab==="explore")renderExpeditions(target);
  if(parkTab==="cash")renderCash(target);
}
function showParkTab(key) {
  parkTab=key;
  panelMode="build";
  $("panel-content").scrollTop=0;
  renderPanel();
}
function renderBuilding(target,key) {
  const building=World.buildings[key]??World.decor[key];
  if (!World.unlocked(world,key) && !(world.buildings.gate && Object.hasOwn(World.decor,key))) return;
  const built=world.buildings[key],placeable=World.isPlaceable(key);
  const detail=built ? placeable ? "Standort oder Größe ändern" : "Fertig" : building.text+" · "+building.cost+" €";
  panelRow(target,building.icon+" "+building.title,detail,World.canBuild(world,key),()=>{
    if(placeable){beginPlacement(key);return;}
    if(!World.build(world,key))return;
    sceneDirty=true;
    changed(building.title+" · fertig");
  });
}
function renderBuild(target) {
  if(!world.admitted)panelText(target,"Unter „Tiere“ findest du dein erstes Gehege.");
  if(world.buildings.gate&&!Object.keys(World.navigation(world).routes).length)
    panelText(target,"Verbinde den Eingang mit einem Weg bis ans Gehege. So kommen die ersten Besucher.");
  renderBuilding(target,"gate");
  panelRow(target,"Weg bauen","Zeichne einen Wegabschnitt. Bis zum ersten Gast ist der Wegebau kostenlos.",true,()=>beginPlacement("road"));
  if(World.parkRoads(world).length)panelRow(target,"Weg entfernen","Wähle einen vorhandenen Abschnitt",true,()=>beginPlacement("removeRoad"));
  for(const key of Object.keys(World.decor))renderBuilding(target,key);
}
function renderVisitors(target) {
  if(!world.buildings.gate){
    panelText(target,"Baue zuerst den Parkeingang und verbinde ihn mit einem bewohnten Gehege.");
    return;
  }
  if(world.feedback.length){
    const misses=world.feedback.filter(item=>!item.met);
    panelText(target,"Das sagen die letzten Besucher");
    for(const [need,wish] of Object.entries(World.visitorWishes)){
      const audience=world.feedback.filter(item=>item.need===need);
      if(!audience.length)continue;
      const missing=misses.filter(item=>item.need===need).length;
      panelText(target,wish.icon+" "+wish.label+" · "+(missing?missing+" von "+audience.length+" wünschen sich "+(need==="bench"?"eine Bank":"einen Imbiss"):"Wunsch erfüllt"));
    }
  }else panelText(target,"Wenn Besucher unterwegs sind, siehst du hier ihre Wünsche.");
  if(world.iguano.admitted){
    const reason=World.tourStatus(world);
    const running=world.tours.started!==null;
    panelRow(target,running?"Führung läuft":"Iguanodon-Führung starten",
      running?"Die Gruppe ist unterwegs.":reason||World.tourRevenue+" € je Führung · "+world.tours.completed+" abgeschlossen",
      !running&&!reason,()=>{
        if(!World.startTour(world))return;
        panel.close();
        lastEntities=-1;
        changed("Die Führung beginnt am Parkeingang.");
      });
  }
  for(const key of ["snack","souvenir","deck","riverView","rangerStation","railHome","railStop"])renderBuilding(target,key);
  if(world.buildings.rangerStation){
    const pins=world.guided.pins,running=world.guided.started!==null;
    panelText(target,"Ranger-Rundgang · Wähle zwei oder drei Gehege der Reihe nach.");
    for(const [id,rule] of Object.entries(World.speciesInfo)){
      if(!World.herd(world,id).admitted)continue;
      const order=pins.indexOf(id);
      panelRow(target,(order<0?"○ ":order+1+" · ")+rule.name,
        World.guestRoute(world,id).length?"Am Besuchernetz":"Weg zum Gehege fehlt",
        !running&&(order>=0||pins.length<3),()=>{
          if(World.toggleGuideStop(world,id))changed("Route gespeichert.");
        });
    }
    panelRow(target,running?"Rundgang läuft":"Ranger-Rundgang starten",
      World.guidedRoute(world).length?(18*pins.length)+" € pro Rundgang":"Station und mindestens zwei Gehege mit Wegen verbinden",
      !running&&world.tours.started===null&&World.guidedRoute(world).length>0,()=>{
        if(!World.startGuided(world))return;
        panel.close();
        lastEntities=-1;
        changed("Der Rundgang startet an der Rangerstation.");
      });
  }
  if(world.buildings.railHome){
    panelText(target,World.railRoute(world).length?"🚂 Parkbahn fährt zwischen Bahnhof und Haltestelle.":"🚂 Bahnhof und Haltestelle ans Wegenetz anschließen.");
  }
}
function renderExpeditions(target) {
  const expeditions=[
    [1,"Zurück zur Triceratops-Höhle","Bekannter Eingang und Farnwald",true],
    [2,"Expedition in die Basaltkammer","Suche hinter dem Farnwald nach Ankylosauriern",world.buildings.lamp],
    [3,"Expedition in die Nebelsenke","Folge dem Gang hinter der Basaltkammer",world.buildings.survey],
    [4,"Spuren am Fluss suchen","Suche hinter dem Farnwald nach Fußspuren am Wasser",world.stego.notes===World.stegoNotes.length],
    [5,"Hochpfad erkunden","Folge der Herde hinter der Nebelsenke",world.para.notes===World.speciesInfo.para.notes.length]
  ];
  for(const [depth,title,hint,enabled] of expeditions)if(enabled)panelRow(target,title,hint,true,()=>{
    if(!World.expedition(world,depth))return;
    panel.close();
    resetCamera();
    changed("Gehe zum bekannten Höhleneingang.");
  });
  for(const key of ["lamp","survey"])renderBuilding(target,key);
}
function renderCash(target) {
  const e=world.expenses;
  const ledger=document.createElement("dl");
  ledger.className="park-ledger";
  for(const [label,amount] of [["Kasse",world.cash],["Eintritt",world.income],["Verkaufsstände",world.shopIncome],
    ["Führungen",world.tours.income+world.guided.income],["Parkbahn",world.rail.income],["Trinkgeld",world.visitorTips],["Fotoaufträge",world.photoIncome],["Ausgaben für Futter",e.food],["Gehälter",e.wages],["Unterhalt",e.park]]){
    const name=document.createElement("dt"),value=document.createElement("dd");
    name.textContent=label;
    value.textContent=amount+" €";
    ledger.append(name,value);
  }
  target.append(ledger);
  if(world.buildings.gate)panelRow(target,"Parkziele","Belohnungen für euren Parkausbau",true,()=>{
    panelMode="goals";
    target.scrollTop=0;
    renderPanel();
  });
}
function renderAnimals(target) {
  const species=Object.entries(World.speciesInfo).filter(([id,rule])=>World.herd(world,id).notes===rule.notes.length);
  if(!species.length)return;
  if(!species.some(([id])=>id===animalChoice))animalChoice=species[0][0];
  const choices=document.createElement("div");
  choices.className="species-picker";
  choices.setAttribute("role","group");
  choices.setAttribute("aria-label","Dinoart wählen");
  for(const [id,rule] of species){
    const button=document.createElement("button"),herd=World.herd(world,id);
    button.type="button";
    button.textContent=(herd.admitted&&herd.feed<=32?"🌿 ":"")+rule.name;
    button.setAttribute("aria-pressed",id===animalChoice?"true":"false");
    button.addEventListener("click",()=>{
      animalChoice=id;
      renderPanel();
      [...target.querySelectorAll(".species-picker button")].find(p=>p.getAttribute("aria-pressed")==="true")?.focus({preventScroll:true});
    });
    choices.append(button);
  }
  target.append(choices);
  const id=animalChoice,rule=World.speciesInfo[id],animals=World.herd(world,id);
  if(animals.admitted){
    panelText(target,"💧 Wasser ✓ · 🌿 Futter "+(animals.feed<=32?"knapp":"✓")+" · 🌳 Rückzug ✓");
    const supply=world.stock>0?"1 Portion aus dem Lager":rule.feed+" €";
    panelRow(target,rule.name+" füttern","🌿 Futter "+animals.feed+" % · "+supply,
      (world.stock>0||world.cash>=rule.feed)&&animals.feed<90,()=>{
        if(World.feed(world,id))changed("Die Futterplätze sind wieder voll.");
      });
    panelRow(target,"📷 Parkfoto von "+rule.name,"Ein Bild fürs Feldbuch und den Souvenirstand",true,()=>requestPhoto(id,"park"));
    const paid=world.photoJobs[id];
    panelRow(target,"Parkplakat · "+rule.name,paid?"Auftrag abgeschlossen":"Ein Parkfoto abgeben · "+World.photoPayment+" €",
      !paid&&Boolean(world.photos[id]?.park),()=>{
        if(World.claimPhotoJob(world,id))changed("Fotoauftrag abgeschlossen. +"+World.photoPayment+" €");
      });
    if(world.staff.length)renderKeeperAssignment(target,id);
  }else{
    const ready=World.ready(world,id);
    panelText(target,[["💧 Wasser",rule.needs[1]],["🌿 Futter",rule.needs[2]],["🌳 Rückzug",rule.needs[3]]]
      .map(([label,key])=>label+(world.buildings[key]?" ✓":" ○")).join("  ·  "));
    panelRow(target,rule.name+" aufnehmen",ready?"Zwei ausgewachsene Tiere ziehen ein":"Benötigt Gehege, Wasser, Futter und Rückzugsort",ready,()=>{
      if(!World.admit(world,id))return;
      if(!world.buildings.gate)parkTab="build";
      lastWildlife=null;
      panel.close();
      changed(rule.name+"-Paar eingezogen.");
    });
  }
  for(const key of rule.needs)renderBuilding(target,key);
  if(animals.admitted||World.countDinos(world)>0)panelRow(target,"Pfleger und Futterlager","Team, Gehälter und Vorrat",true,()=>{
    panelMode="staff";
    target.scrollTop=0;
    renderPanel();
  });
}
function renderKeeperAssignment(target,id) {
  const current=World.keeperFor(world,id);
  const field=document.createElement("label");
  field.className="keeper-assignment";
  field.textContent="🧑‍🌾 Zuständig";
  const pick=document.createElement("select");
  pick.add(new Option("Selbst füttern",""));
  for(const worker of world.staff){
    const assigned=worker===current;
    const remaining=worker.pens.length<World.keeperCapacity;
    if(assigned||remaining)pick.add(new Option("Pfleger "+worker.id+" · "+worker.pens.length+"/"+World.keeperCapacity,String(worker.id)));
  }
  pick.value=current?String(current.id):"";
  pick.addEventListener("change",()=>{
    if(World.assignKeeper(world,id,pick.value?Number(pick.value):null)){
      changed("Zuständigkeit gespeichert.");
      target.querySelector(".keeper-assignment select")?.focus({preventScroll:true});
    }
  });
  field.append(pick);
  target.append(field);
}
function renderStaff(target) {
  $("panel-title").textContent="Pfleger und Futterlager";
  panelText(target,"Jeder Pfleger betreut bis zu "+World.keeperCapacity+" Gehege. Das Gehalt beträgt "+World.keeperWage+
    " € je "+World.upkeepPeriod+" Spielsekunden.");
  panelRow(target,"Pfleger einstellen","Für die erste Schicht werden "+World.keeperWage+" € fällig.",
    world.cash>=World.keeperWage&&world.staff.length<Object.keys(World.speciesInfo).length,()=>{
      if(World.hireKeeper(world))changed("Pfleger eingestellt. Wähle unter „Tiere“ seine Gehege.");
    });
  for(const worker of world.staff){
    const pens=worker.pens.map(id=>World.speciesInfo[id].name).join(", ");
    const activity=worker.trip?(worker.trip.delivered?"Auf dem Rückweg":"Unterwegs mit Futter"):"Bereit";
    panelText(target,"Pfleger "+worker.id+" · "+(pens||"Noch ohne Gehege")+" · "+activity);
    panelRow(target,"Pfleger "+worker.id+" abbestellen","Seine Gehege können neu zugeteilt werden.",true,()=>{
      if(World.releaseKeeper(world,worker.id))changed("Pfleger abbestellt.");
    });
  }
  renderBuilding(target,"feedStore");
  renderBuilding(target,"garden");
  if(world.buildings.garden){
    const state=world.stock>=World.stockLimit?"Lager voll":"Nächste Ernte in "+Math.max(1,world.garden.next-world.clock)+" s";
    panelText(target,"🌱 "+state+" · "+world.garden.harvest+" Portionen geerntet");
  }
  if(world.buildings.feedStore)panelRow(target,"Futter auf Vorrat kaufen",
    World.bulkSize+" Portionen für "+World.bulkPrice+" € · Lager "+world.stock+"/"+World.stockLimit,
    World.canBuyStock(world),()=>{
      if(World.buyStock(world))changed("Futter eingelagert.");
    });
  const back=document.createElement("button");
  back.type="button";
  back.textContent="Zu den Tieren";
  back.addEventListener("click",()=>showParkTab("animals"));
  target.append(back);
}
function changed(message) {
  updateHud();
  notice(message);
  persist();
  if (panel.open) renderPanel();
}
function openPanel(mode) {
  if (!world || panel.open) return;
  panelMode = mode;
  renderPanel();
  panel.showModal();
  pressed.clear();
  touch.clear();
}
function orientation() {
  const view = presets[getScene()];
  const base = Math.atan2(view.eye[0] - view.target[0], view.eye[2] - view.target[2]);
  return { front: [-Math.sin(base + orbit), -Math.cos(base + orbit)], right: [Math.cos(base + orbit), -Math.sin(base + orbit)] };
}
function move(seconds) {
  if ((!visit && !explorer()) || panel.open) return false;
  if(visit?.train){
    const {route,start}=visit.train;
    const fraction=(gameTime-start)/World.railTime;
    const at=World.routePosition(route,fraction);
    visit.position={x:at.x,z:at.z};
    if(fraction>=1){
      const road=World.nearestRoad(at,World.navigation(world).active);
      if(road)visit.position={x:road.x,z:road.z};
      visit.train=null;
      updateHud();
      notice("Endstation erreicht.");
    }
    return true;
  }
  const directions = new Set([...pressed, ...touch.values()]);
  const x = Number(directions.has("right")) - Number(directions.has("left"));
  const z = Number(directions.has("up")) - Number(directions.has("down"));
  if (!x && !z) return false;
  const { front, right } = orientation(), speed = (visit ? 4.7 : 5.0) * seconds / Math.hypot(x,z);
  const dx = (front[0]*z+right[0]*x)*speed, dz = (front[1]*z+right[1]*x)*speed;
  const p = position();
  if (visit) {
    if (World.canWalkVisitor(world, { x: p.x + dx, z: p.z + dz })) {
      p.x += dx;
      p.z += dz;
    } else {
      if (World.canWalkVisitor(world, { x: p.x + dx, z: p.z })) p.x += dx;
      if (World.canWalkVisitor(world, { x: p.x, z: p.z + dz })) p.z += dz;
    }
  } else {
    const expedition = World.animalArea(world.area);
    const next={x:clamp(p.x+dx,expedition?-9:World.planBounds.left,expedition?10:World.planBounds.right),
      z:clamp(p.z+dz,expedition?-2.35:World.planBounds.top,expedition?13:World.planBounds.bottom)};
    if(world.area!=="river"||World.canWalkRiver(next))Object.assign(p,next);
    else{
      if(World.canWalkRiver({x:next.x,z:p.z}))p.x=next.x;
      if(World.canWalkRiver({x:p.x,z:next.z}))p.z=next.z;
    }
  }
  angle = Math.atan2(dx,dz);
  return true;
}

function tick(timestamp) {
  requestAnimationFrame(tick);
  const dt = last ? Math.min((timestamp-last)/1000,.18) : 0;
  last = timestamp;
  if (contextLost || document.hidden) return;
  const scene = getScene(), moving = move(dt);
  const stopped = wasMoving && !moving;
  wasMoving = moving;
  if (world && !panel.open) {
    accumulator += dt;
    gameTime += dt;
    if (accumulator >= 1) {
      accumulator -= 1;
      const events = World.advance(world);
      if (events.length) notice(events.join(" "));
      updateHud();
      pendingAutosave ||= world.clock - lastSaveClock >= 8 || events.length > 0;
    }
  }
  if (world && pendingAutosave && !moving && !drag) {
    persist();
    lastSaveClock = world.clock;
    pendingAutosave = false;
  }
  if (sceneKey !== scene || sceneDirty) {
    renderer.setTerrain(geometry(scene, world));
    sceneKey = scene;
    sceneDirty = false;
    cameraDirty = true;
    lastEntities = -1;
    lastWildlife = null;
  }
  const exploringAnimalArea = World.animalArea(scene);
  const parkAnimals = world && !exploringAnimalArea && World.countDinos(world)>0;
  const animalStage = herd => !herd.admitted ? 0 : herd.young ? 3 :
    herd.care >= (herd === world ? 8 : 10) ? 2 : 1;
  const wildlifeKey = parkAnimals ? [scene,...Object.keys(World.speciesInfo).map(id=>animalStage(World.herd(world,id)))].join(":") : scene;
  if (lastWildlife !== wildlifeKey) {
    renderer.setWildlife(exploringAnimalArea ? expeditionWildlife(scene, 0) :
      parkAnimals ? parkWildlife(scene,world,0) : new Float32Array());
    lastWildlife = wildlifeKey;
    cameraDirty = true;
  }
  const animate = world && (moving || scene==="canopy" || (!exploringAnimalArea && (world.visitors.length || parkAnimals || world.tours.started!==null || world.guided.started!==null || world.staff.length)) || lastEntities < 0);
  if (lastEntities < 0 || stopped || (animate && gameTime - lastEntities > (World.countDinos(world)>6?.19:.12))) {
    renderer.setEntities(movingGeometry(scene,world,gameTime,angle,moving,visit));
    lastEntities = gameTime;
    cameraDirty = true;
  }
  const wildlifeAnimation = !panel.open && (exploringAnimalArea || parkAnimals) && timestamp - lastDraw >= 88;
  cameraDirty ||= moving || wildlifeAnimation;
  if (!cameraDirty || (renderer.mobile && previousFrame && timestamp - lastDraw < 30)) {
    if (moving && previousFrame) updateObjective(previousFrame);
    return;
  }
  let follow = null;
  if (visit || explorer()) {
    const p = position();
    const origin = visit ? World.visitorEntry : exploringAnimalArea ? {x:5.1,z:10.05} : {x:8.6,z:11.6};
    follow = { x: p.x-origin.x, z: p.z-origin.z };
  }
  const frame = getFrame(scene,Math.max(canvas.clientWidth,1),Math.max(canvas.clientHeight,1),orbit,pitch,zoom,follow);
  if(pendingPhoto)capturePhoto(scene,frame);
  renderer.draw(frame, gameTime);
  lastDraw = timestamp;
  previousFrame = frame;
  updateObjective(frame);
  cameraDirty = false;
}
function setZoom(next) {
  const cave = World.animalArea(getScene());
  zoom = clamp(next,cave?.74:.53,cave?1.27:1.75);
  cameraDirty = true;
}
function clearControls() {
  touch.clear();
  pressed.clear();
  drag = null;
}
function saveOnLeave() {
  clearControls();
  if (world) persist();
}
function setupControls() {
  for(const [index,[key,icon,label]] of parkTabs.entries()){
    const button=document.createElement("button"),symbol=document.createElement("span");
    button.type="button";
    button.id="park-tab-"+key;
    button.setAttribute("role","tab");
    button.setAttribute("aria-controls","panel-content");
    symbol.setAttribute("aria-hidden","true");
    symbol.textContent=icon;
    button.append(symbol,label);
    button.addEventListener("click",()=>showParkTab(key));
    button.addEventListener("keydown",event=>{
      const offsets={ArrowLeft:-1,ArrowRight:1};
      const next=event.key==="Home"?0:event.key==="End"?parkTabs.length-1:
        Object.hasOwn(offsets,event.key)?(index+offsets[event.key]+parkTabs.length)%parkTabs.length:null;
      if(next===null)return;
      event.preventDefault();
      event.stopPropagation();
      showParkTab(parkTabs[next][0]);
      $("park-tab-"+parkTabs[next][0]).focus();
    });
    $("park-tabs").append(button);
  }
  $("new-world").addEventListener("submit",event => {
    event.preventDefault();
    const input = $("world-name"), name = input.value.trim();
    if (!name || !slots || !renderer) return;
    const slot = World.newWorld(crypto.randomUUID(),name);
    slots.worlds.push(slot);
    input.value = "";
    selectWorld(slot);
  });
  $("menu-open").addEventListener("click",showMenu);
  $("delete-confirm").addEventListener("click",confirmWorldDeletion);
  $("delete-cancel").addEventListener("click",()=>{
    pendingDeletion=null;
    $("delete-world").close();
  });
  $("delete-world").addEventListener("cancel",()=>{pendingDeletion=null;});
  $("listen-open").addEventListener("click",()=>playDinoCall("para"));
  $("train-open").addEventListener("click",()=>{
    if(!visit||panel.open||!World.boardTrain(world,visit,gameTime))return;
    lastEntities=-1;
    changed("Einsteigen! Die Parkbahn fährt los.");
  });
  $("binoculars").addEventListener("click",()=>{
    if(!world||!World.animalArea(world.area)||visit)return;
    const closeup=zoom>.85;
    setZoom(closeup?.74:1);
    $("binoculars").setAttribute("aria-pressed",String(closeup));
  });
  $("photo-open").addEventListener("click",()=>{
    if(!world||panel.open||visit?.train)return;
    const id=visit?World.rallySpot(world,visit.position,1.95,true)?.species:World.wildPhotoSpecies(world);
    requestPhoto(id,visit?"park":"wild");
  });
  $("rally-stamp").addEventListener("click",()=>{
    if(!visit||panel.open)return;
    const result=World.stampDino(world,visit.position);
    if(!result)return;
    $("rally-stamp").hidden=true;
    changed(result.prize?"Dino-Rallye geschafft! Dein Abzeichen ist im Besucherpass.":result.name+" gestempelt.");
    cameraDirty=true;
  });
  $("interact").addEventListener("click",interact);
  $("show-hint").addEventListener("click",()=>{
    shownHint=world&&World.objective(world)?.hint;
    if(previousFrame)updateObjective(previousFrame);
  });
  $("guest-bag").addEventListener("click",() => openPanel("souvenirs"));
  $("book-open").addEventListener("click",() => openPanel("book"));
  $("build-open").addEventListener("click",() => {
    if(visit){
      if(visit.train)return;
      visit=null;
      resetCamera();
      updateHud();
    }
    openPanel("build");
  });
  $("panel-close").addEventListener("click",() => panel.close());
  panel.addEventListener("close",() => { panelMode = ""; planChoice = null; });
  $("zoom-in").addEventListener("click",() => setZoom(zoom*.82));
  $("zoom-out").addEventListener("click",() => setZoom(zoom*1.22));
  if (location.hostname === "play.meidinoworld.app") {
    $("updates").hidden = false;
    $("updates").addEventListener("click",() => location.assign("/update"));
  }
  for(const button of document.querySelectorAll("[data-move]")){
    button.addEventListener("pointerdown",event => {
      event.preventDefault();
      touch.set(event.pointerId,button.dataset.move);
      button.setPointerCapture(event.pointerId);
    });
    for(const type of ["pointerup","pointercancel","lostpointercapture"]) {
      button.addEventListener(type,event => touch.delete(event.pointerId));
    }
  }
  game.addEventListener("selectstart",event => event.preventDefault());
  game.addEventListener("contextmenu",event => event.preventDefault());
  canvas.addEventListener("contextmenu",event => event.preventDefault());
  canvas.addEventListener("dragstart",event => event.preventDefault());
  canvas.addEventListener("pointerdown",event => {
    if (event.button !== 0 || drag) return;
    event.preventDefault();
    canvas.setPointerCapture(event.pointerId);
    drag={id:event.pointerId,x:event.clientX,y:event.clientY};
  });
  canvas.addEventListener("pointermove",event => {
    if (drag?.id !== event.pointerId) return;
    const cave = World.animalArea(getScene());
    const turnLimit = cave ? .62 : 1.62;
    orbit = clamp(orbit-(event.clientX-drag.x)*.006,-turnLimit,turnLimit);
    pitch = clamp(pitch+(event.clientY-drag.y)*.005,cave?-.17:-.55,cave?.22:.65);
    drag.x=event.clientX;
    drag.y=event.clientY;
    cameraDirty=true;
  });
  for (const type of ["pointerup","pointercancel","lostpointercapture"]) canvas.addEventListener(type,event => { if (drag?.id === event.pointerId) drag=null; });
  canvas.addEventListener("wheel",event => {
    event.preventDefault();
    setZoom(zoom*Math.exp(event.deltaY*.001));
  },{passive:false});
  window.addEventListener("keydown",event => {
    if (!world || panel.open || event.altKey || event.ctrlKey) return;
    const direction = keyMap[event.key];
    if (direction) {
      event.preventDefault();
      pressed.add(direction);
    } else if (event.key === "e" && !event.repeat) interact();
  });
  window.addEventListener("keyup",event => pressed.delete(keyMap[event.key]));
  window.addEventListener("resize",() => cameraDirty=true);
  window.addEventListener("blur",clearControls);
  window.addEventListener("pagehide",saveOnLeave);
  document.addEventListener("visibilitychange",() => { if(document.hidden)saveOnLeave(); });
  canvas.addEventListener("webglcontextlost",event => {
    event.preventDefault();
    contextLost=true;
  });
  canvas.addEventListener("webglcontextrestored",async () => {
    if (recovering) return;
    recovering=true;
    try {
      renderer=await DinoRenderer.create(canvas);
      resetCamera();
      contextLost=false;
    } catch (error) {
      $("graphics-error").hidden=false;
      console.error(error);
    } finally { recovering=false; }
  });
  window.addEventListener("android-back",() => {
    if(panel.open)panel.close();
    else if(world)showMenu();
  });
}

if (loadSlots()) {
  renderMenu();
  setupControls();
  DinoRenderer.create(canvas).then(graphics => {
    renderer=graphics;
    requestAnimationFrame(tick);
  }).catch(error => {
    $("graphics-error").hidden=false;
    console.error(error);
  });
}
