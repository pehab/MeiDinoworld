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
const visitStick={id:null,x:0,z:0};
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
  orbit = visit ? visitorEntranceYaw(world,visit.position) : 0;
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
  if(visit)notice("Zieh zum Umschauen. Mit dem Stick oder den Pfeiltasten läufst du.");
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
  clearControls();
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
  $("movement").hidden = !explorer();
  $("visit-stick").hidden = !visit||Boolean(visit.train);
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
  const guest=world&&!explorer()&&world.visitors.find(item=>world.clock-item.reaction?.at<5);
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
function parkPlanViewport(width,height,center,zoom) {
  const b=World.planBounds;
  const scale=Math.min(width/(b.right-b.left),height/(b.bottom-b.top))*zoom;
  const left=center.x-width/(2*scale),top=center.z-height/(2*scale);
  return {scale,x:value=>(value-left)*scale,z:value=>(value-top)*scale,
    point:(x,z)=>({x:left+x/scale,z:top+z/scale})};
}

function beginPlacement(key) {
  const old=World.placement(world,key);
  const parent=World.placement(world,World.fixtures[key]?.pen);
  const bounds=World.planBounds;
  const center=parent??{x:(bounds.left+bounds.right)/2,z:(bounds.top+bounds.bottom)/2};
  planChoice={key,returnTo:panelMode,site:old?{...old}:null,shape:old?.width?{width:old.width,depth:old.depth}:
    World.habitatKeys.includes(key)?{width:16,depth:12}:{},center:{x:center.x,z:center.z},zoom:parent?2.45:1,active:"start"};
  panelMode="layout";
  renderPanel();
}

function renderParkPlan(container) {
  const choice=planChoice,{key}=choice,bounds=World.planBounds;
  const item=World.buildings[key]??World.decor[key];
  const editing=key==="road",removing=key==="removeRoad";
  $("panel-title").textContent=editing?"Wege bauen":removing?"Weg entfernen":item.title;

  const area=document.createElement("div"),toolbar=document.createElement("div");
  const tools=document.createElement("div"),options=document.createElement("div");
  area.className="plan-area";
  toolbar.className="plan-toolbar";
  tools.className="plan-tools";
  options.className="plan-options";
  tools.append(options);
  container.append(area,tools);
  const map=document.createElement("canvas");
  map.className="park-plan";
  map.tabIndex=0;
  map.setAttribute("aria-label","Parkplan. Tippe auf die Karte oder setze die Markierung mit den Pfeiltasten.");
  area.append(toolbar,map);
  const ctx=map.getContext("2d");
  const button=(target,label,action,name=label)=>{
    const control=document.createElement("button");
    control.type="button";
    control.textContent=label;
    if(name!==label){control.setAttribute("aria-label",name);control.title=name;}
    control.addEventListener("click",action);
    target.append(control);
    return control;
  };
  const fullCenter={x:(bounds.left+bounds.right)/2,z:(bounds.top+bounds.bottom)/2};
  function zoomTo(zoom,where) {
    choice.zoom=clamp(zoom,1,5);
    choice.center=choice.zoom===1?{...fullCenter}:{
      x:clamp(where.x,bounds.left,bounds.right),z:clamp(where.z,bounds.top,bounds.bottom)
    };
    refresh();
  }
  const focus=()=>editing?choice[choice.active]:choice.site;
  const zoomIn=button(toolbar,"＋",()=>zoomTo(choice.zoom*1.5,focus()??choice.center),"Parkplan vergrößern");
  const zoomOut=button(toolbar,"−",()=>zoomTo(choice.zoom/1.5,focus()??choice.center),"Parkplan verkleinern");
  button(toolbar,"Übersicht",()=>zoomTo(1,fullCenter));
  const scaleText=document.createElement("span");
  toolbar.append(scaleText);

  const help=document.createElement("p");
  help.className="panel-info";
  help.textContent=editing?"Tippe auf Start und Ziel. In der Nähe rastet der Weg ein.":
    removing?"Tippe auf den Wegabschnitt, den du entfernen möchtest.":"Tippe auf die Fläche für die Vorschau.";
  options.append(help);
  const modes=document.createElement("div");
  modes.className="plan-buttons";
  if(editing)options.append(modes);
  const startButton=editing?button(modes,"Start",()=>{choice.active="start";refresh();}):null;
  const endButton=editing?button(modes,"Ziel",()=>{choice.active="end";refresh();}):null;
  if(editing&&World.placement(world,"gate"))button(modes,"Eingang",()=>{
    choice.start=World.entry(world);
    choice.end=null;
    choice.active="end";
    refresh();
  },"Ab Eingang");
  const reset=editing?button(modes,"Neu",()=>{
    choice.start=choice.end=null;
    choice.active="start";
    refresh();
  },"Neue Strecke"):null;
  const status=document.createElement("p");
  status.className="plan-status";
  status.setAttribute("aria-live","polite");
  options.append(status);

  const move=document.createElement("div");
  move.className="plan-buttons plan-move";
  if(!removing)options.append(move);
  const pads=[];
  const directions=[["↑",0,-1,"Nach oben"],["←",-1,0,"Nach links"],["↓",0,1,"Nach unten"],["→",1,0,"Nach rechts"]];
  if(!removing)for(const [symbol,dx,dz,title] of directions)
    pads.push(button(move,symbol,()=>nudge(dx,dz),title+" um einen halben Meter"));
  const dimensions=document.createElement("div");
  dimensions.className="plan-dimensions";
  if(World.habitatKeys.includes(key))options.append(dimensions);
  if(World.habitatKeys.includes(key))for(const [axis,title,min,max] of [["width","Breite",12,24],["depth","Tiefe",10,20]]){
    const row=document.createElement("div"),size=document.createElement("strong");
    const show=()=>size.textContent=title+" "+choice.shape[axis]+" m";
    const adjust=delta=>{
      choice.shape[axis]=clamp(choice.shape[axis]+delta,min,max);
      if(choice.site)choice.site[axis]=choice.shape[axis];
      show();
      refresh();
    };
    button(row,"−",()=>adjust(-2),title+" verringern");
    row.append(size);
    button(row,"+",()=>adjust(2),title+" erhöhen");
    show();
    dimensions.append(row);
  }

  const actions=document.createElement("div");
  actions.className="plan-buttons plan-commit";
  tools.append(actions);
  const confirm=button(actions,"",commit);
  confirm.className="primary";
  const undo=editing?button(actions,"Letzten Weg rückgängig",()=>{
    const last=choice.lastRoad;
    if(!last||!World.removeRoad(world,last.index))return;
    world.cash+=last.cost;
    choice.start=last.start;
    choice.end=last.end;
    choice.active="end";
    choice.lastRoad=null;
    sceneDirty=true;
    persist();
    updateHud();
    refresh();
  }):null;
  button(actions,editing?"Fertig":"Zurück",()=>{
    panelMode=choice.returnTo;
    renderPanel();
  });

  function viewport() {
    return parkPlanViewport(map.clientWidth||1,map.clientHeight||1,choice.center,choice.zoom);
  }
  function draw(problem,error) {
    const width=map.clientWidth,height=map.clientHeight;
    if(!width||!height)return;
    const pixelRatio=Math.min(2,window.devicePixelRatio||1);
    const w=Math.round(width*pixelRatio),h=Math.round(height*pixelRatio);
    if(map.width!==w||map.height!==h){map.width=w;map.height=h;}
    ctx.setTransform(w/width,0,0,h/height,0,0);
    const {x,z,scale}=viewport();
    const rect=(site,fill,line)=>{
      const w=site.width??2.6,d=site.depth??1.8;
      const left=x(site.x-w/2),top=z(site.z-d/2);
      ctx.fillStyle=fill;ctx.fillRect(left,top,w*scale,d*scale);
      ctx.strokeStyle=line;ctx.lineWidth=1.5;ctx.strokeRect(left,top,w*scale,d*scale);
    };
    const stroke=(points,color,width)=>{
      ctx.beginPath();
      points.forEach(([a,b],i)=>i?ctx.lineTo(x(a),z(b)):ctx.moveTo(x(a),z(b)));
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap="round";ctx.lineJoin="round";ctx.stroke();
    };
    const text=(title,a,b,ink="#fff7d9")=>{
      const px=x(a),py=z(b);
      ctx.font="700 12px system-ui";ctx.textAlign="center";ctx.textBaseline="middle";
      ctx.lineWidth=3;ctx.strokeStyle="#263b2e";ctx.strokeText(title,px,py);
      ctx.fillStyle=ink;ctx.fillText(title,px,py);
    };
    const pin=(point,tag,selected)=>{
      if(!point)return;
      const px=x(point.x),py=z(point.z);
      ctx.beginPath();ctx.arc(px,py,selected?9:7,0,2*Math.PI);
      ctx.fillStyle=selected?"#ffe09a":"#f8f2d9";ctx.fill();
      ctx.strokeStyle="#24352a";ctx.lineWidth=2;ctx.stroke();
      ctx.font="700 11px system-ui";ctx.fillStyle="#202e27";
      ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(tag,px,py);
    };
    ctx.fillStyle="#202f28";ctx.fillRect(0,0,width,height);
    ctx.fillStyle="#45674d";
    ctx.fillRect(x(bounds.left),z(bounds.top),(bounds.right-bounds.left)*scale,(bounds.bottom-bounds.top)*scale);
    const grid=choice.zoom>=2?1:2;
    for(let a=bounds.left;a<=bounds.right;a+=grid)stroke([[a,bounds.top],[a,bounds.bottom]],"#ffffff1d",1);
    for(let b=bounds.top;b<=bounds.bottom;b+=grid)stroke([[bounds.left,b],[bounds.right,b]],"#ffffff1d",1);
    for(const [index,road] of World.parkRoads(world).entries()){
      stroke(road,removing&&index===choice.roadIndex?"#ffaaa2":"#c29972",2.2*scale);
      if(editing)for(const [a,b] of road){
        ctx.beginPath();ctx.arc(x(a),z(b),Math.max(2,Math.min(4,scale*.37)),0,2*Math.PI);
        ctx.fillStyle="#f1d0a6";ctx.fill();
      }
    }
    for(const [id,rule] of Object.entries(World.speciesInfo)){
      const site=World.placement(world,rule.pen);
      if(!site||rule.pen===key)continue;
      rect(site,id==="tric"?"#638f76":"#87734c","#d7ddac");
      text(rule.name,site.x,site.z);
    }
    for(const kind of Object.keys(World.fixtures)){
      const site=World.placement(world,kind);
      if(site&&kind!==key&&World.fixtures[kind].pen!==key)rect(World.mapFootprint(world,kind,site),"#6b8d95","#d0ddd4");
    }
    for(const [kind,name] of [["gate","Eingang"],["snack","Imbiss"],["souvenir","Souvenirs"],["deck","Aussicht"],
      ["riverView","Ufersteg"],["feedStore","Lager"],["garden","Gärtnerei"],["rangerStation","Ranger"],["railHome","Bahnhof"],["railStop","Haltestelle"]]){
      const site=World.placement(world,kind);
      if(site&&kind!==key){
        rect(site,"#b98553","#f4db9d");
        text(name,site.x,site.z+1.85);
      }
    }
    for(const site of world.decorations)rect({...site,width:1.55,depth:1.2},"#789b59","#d1dca6");
    const cave=World.sites[2];
    rect({...cave,width:5.2,depth:5.2},"#57635b","#abb9ab");
    text("Höhle",cave.x,cave.z-3.1);
    if(editing){
      if(choice.start&&choice.end)stroke([[choice.start.x,choice.start.z],[choice.end.x,choice.end.z]],
        problem?"#ffaaa2":"#ffe39a",2.2*scale);
      if(problem?.obstacle)rect(problem.obstacle,"#c64e4c66","#ffb5a7");
      pin(choice.start,"A",choice.active==="start");
      pin(choice.end,"B",choice.active==="end");
    }else if(removing&&choice.removeCursor){
      pin(choice.removeCursor,"×",true);
    }else if(choice.site){
      rect(World.mapFootprint(world,key,choice.site),error?"#c64e4c88":"#ffe39a77",error?"#ffb5a7":"#ffe39a");
      const previous=World.habitatKeys.includes(key)&&World.placement(world,key);
      if(previous){
        const sx=choice.site.width/previous.width,sz=choice.site.depth/previous.depth;
        for(const [kind,fixture] of Object.entries(World.fixtures)){
          if(fixture.pen!==key)continue;
          const site=World.placement(world,kind);
          if(!site)continue;
          const footprint=World.mapFootprint(world,kind,site);
          rect({x:choice.site.x+(site.x-previous.x)*sx,z:choice.site.z+(site.z-previous.z)*sz,
            width:footprint.width*(kind==="water"?sx:1),depth:footprint.depth*(kind==="water"?sz:1)},"#6b8d95","#d0ddd4");
        }
      }
      pin(choice.site,"+",true);
    }
  }

  function refresh(){
    const problem=editing?World.roadProblem(world,choice.start,choice.end):null;
    const error=editing?problem?.message:removing?
      choice.roadIndex==null?"Wähle einen Wegabschnitt.":"":World.placementError(world,key,choice.site);
    const message=editing&&choice.lastRoad&&!choice.end&&choice.active==="end"?"Weg gebaut. Tippe auf das nächste Ziel.":
      problem?.obstacle?"Im Weg: "+problem.obstacle.name:error||
      (removing?"Der markierte Abschnitt wird entfernt.":editing?"Weg passt.":"Bauplatz ist frei.");
    if(status.textContent!==message)status.textContent=message;
    status.classList.toggle("invalid",Boolean(error&&(choice.site||choice.end)));
    confirm.textContent=editing?choice.start&&choice.end?"Weg bauen · "+World.roadPrice(world,choice.start,choice.end)+" €":"Weg bauen":
      removing?"Abschnitt entfernen":World.placement(world,key)?"Hierhin verschieben":"Hier bauen · "+item.cost+" €";
    confirm.disabled=Boolean(error)||(!editing&&!removing&&!World.canBuild(world,key));
    scaleText.textContent=Math.round(choice.zoom*100)+" %";
    zoomIn.disabled=choice.zoom>=5;
    zoomOut.disabled=choice.zoom<=1;
    for(const pad of pads)pad.disabled=!focus();
    if(editing){
      startButton.setAttribute("aria-pressed",String(choice.active==="start"));
      endButton.setAttribute("aria-pressed",String(choice.active==="end"));
      reset.disabled=!choice.start&&!choice.end;
      undo.hidden=!choice.lastRoad;
    }
    draw(problem,error);
  }

  function applyPoint(point,{snap=false,advance=false}={}){
    const mark={x:Math.round(clamp(point.x,bounds.left,bounds.right)*2)/2,
      z:Math.round(clamp(point.z,bounds.top,bounds.bottom)*2)/2};
    if(editing){
      const active=choice.active,other=choice[active==="start"?"end":"start"];
      const snapped=snap?World.snapRoadPoint(world,mark,Math.min(2.4,14/viewport().scale),other):mark;
      const rawValid=other&&!World.roadError(world,mark,other);
      choice[active]=rawValid&&World.roadError(world,snapped,other)?mark:snapped;
      if(advance&&active==="start")choice.active="end";
    }else if(removing){
      choice.removeCursor=mark;
      const hit=World.nearestRoad(point,World.parkRoads(world));
      choice.roadIndex=hit&&hit.distance<=Math.min(2,14/viewport().scale)?hit.index:null;
    }else choice.site={...mark,...choice.shape};
    refresh();
  }
  function nudge(dx,dz){
    const mark=(removing?choice.removeCursor:focus())??choice.center;
    applyPoint({x:mark.x+dx*.5,z:mark.z+dz*.5});
  }
  function localPoint(event){
    const rect=map.getBoundingClientRect();
    return viewport().point(event.clientX-rect.left,event.clientY-rect.top);
  }
  let drag=null,skipClick=false;
  map.addEventListener("pointerdown",event=>{
    if(event.button!==0||drag)return;
    skipClick=false;
    const mark=focus(),picked=localPoint(event);
    drag={id:event.pointerId,x:event.clientX,y:event.clientY,center:{...choice.center},
      moving:false,marker:!removing&&mark&&World.between(mark,picked)*viewport().scale<=16};
    map.setPointerCapture(event.pointerId);
  });
  map.addEventListener("pointermove",event=>{
    if(drag?.id!==event.pointerId)return;
    const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
    if(!drag.moving&&Math.hypot(dx,dy)<6)return;
    drag.moving=true;
    skipClick=true;
    if(drag.marker)applyPoint(localPoint(event),{snap:editing});
    else if(choice.zoom>1){
      const {scale}=viewport();
      choice.center={x:clamp(drag.center.x-dx/scale,bounds.left,bounds.right),
        z:clamp(drag.center.z-dy/scale,bounds.top,bounds.bottom)};
      refresh();
    }
  });
  for(const name of ["pointerup","pointercancel","lostpointercapture"])map.addEventListener(name,event=>{
    if(drag?.id===event.pointerId)drag=null;
  });
  map.addEventListener("click",event=>{
    if(skipClick){skipClick=false;return;}
    applyPoint(localPoint(event),{snap:editing,advance:true});
  });
  map.addEventListener("keydown",event=>{
    const names={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]};
    if(editing&&event.key==="Enter"&&choice.start&&choice.active==="start"){
      event.preventDefault();
      choice.active="end";
      refresh();
    }else if(names[event.key]){
      event.preventDefault();
      nudge(...names[event.key]);
    }
  });
  map.addEventListener("wheel",event=>{
    event.preventDefault();
    zoomTo(choice.zoom*(event.deltaY<0?1.19:1/1.19),localPoint(event));
  },{passive:false});

  function commit(){
    if(editing){
      if(!choice.start||!choice.end)return;
      const {start,end}=choice,cost=World.roadPrice(world,start,end),index=World.parkRoads(world).length;
      if(!World.buildRoad(world,start,end))return;
      choice.lastRoad={start,end,cost,index};
      choice.start=end;
      choice.end=null;
      choice.active="end";
      sceneDirty=true;
      persist();
      updateHud();
      refresh();
      return;
    }
    const done=removing?World.removeRoad(world,choice.roadIndex):World.build(world,key,choice.site);
    if(!done)return;
    panelMode=choice.returnTo;
    sceneDirty=true;
    changed(removing?"Wegabschnitt entfernt.":"Bauplatz übernommen.");
  }
  const observer=new ResizeObserver(()=>{
    if(!map.isConnected||choice!==planChoice||!panel.open){observer.disconnect();return;}
    refresh();
  });
  observer.observe(map);
  refresh();
}

function renderPanel() {
  if (!world || !panelMode) return;
  const target = $("panel-content");
  const management=!visit&&["build","staff","goals"].includes(panelMode);
  $("park-tabs").hidden=!management;
  panel.classList.toggle("park-dialog",management);
  panel.classList.toggle("plan-dialog",panelMode==="layout");
  target.classList.toggle("park-plan-layout",panelMode==="layout");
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
  clearControls();
}
function orientation() {
  if(visit)return viewDirections(orbit);
  const view = presets[getScene()];
  const base = Math.atan2(view.eye[0] - view.target[0], view.eye[2] - view.target[2]);
  return viewDirections(base+orbit);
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
  const x = Number(directions.has("right")) - Number(directions.has("left")) + (visit?visitStick.x:0);
  const z = Number(directions.has("up")) - Number(directions.has("down")) + (visit?visitStick.z:0);
  if (!x && !z) return false;
  const { front, right } = orientation(), speed = (visit ? 4.3 : 5.0) * seconds / Math.max(1,Math.hypot(x,z));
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
  if (explorer()) {
    const p = position();
    const origin = exploringAnimalArea ? {x:5.1,z:10.05} : {x:8.6,z:11.6};
    follow = { x: p.x-origin.x, z: p.z-origin.z };
  }
  const width=Math.max(canvas.clientWidth,1),height=Math.max(canvas.clientHeight,1);
  const frame=visit?getVisitorFrame(world,visit,width,height,orbit,pitch,zoom):
    getFrame(scene,width,height,orbit,pitch,zoom,follow);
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
function resetVisitStick() {
  visitStick.id=null;
  visitStick.x=visitStick.z=0;
  $("visit-stick-knob").style.transform="";
}
function clearControls() {
  resetVisitStick();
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
    clearControls();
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
  const stick=$("visit-stick");
  const steer=event=>{
    const rect=stick.getBoundingClientRect();
    const dx=event.clientX-(rect.left+rect.width/2);
    const dy=event.clientY-(rect.top+rect.height/2);
    const radius=rect.width*.31,distance=Math.hypot(dx,dy);
    const amount=clamp((distance/radius-.15)/.85,0,1);
    visitStick.x=dx/(distance||1)*amount;
    visitStick.z=-dy/(distance||1)*amount;
    $("visit-stick-knob").style.transform="translate("+visitStick.x*radius+"px,"+(-visitStick.z*radius)+"px)";
  };
  stick.addEventListener("pointerdown",event=>{
    if(!visit||visit.train||visitStick.id!==null||event.button!==0)return;
    event.preventDefault();
    visitStick.id=event.pointerId;
    stick.setPointerCapture(event.pointerId);
    steer(event);
  });
  stick.addEventListener("pointermove",event=>{
    if(visitStick.id===event.pointerId)steer(event);
  });
  for(const type of ["pointerup","pointercancel","lostpointercapture"])stick.addEventListener(type,event=>{
    if(visitStick.id===event.pointerId)resetVisitStick();
  });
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
    const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
    if(visit){
      orbit=(orbit-dx*.008)%(2*Math.PI);
      pitch=clamp(pitch-dy*.006,-1.03,1.03);
    }else{
      const cave=World.animalArea(getScene()),limit=cave?.62:1.62;
      orbit=clamp(orbit-dx*.006,-limit,limit);
      pitch=clamp(pitch+dy*.005,cave?-.17:-.55,cave?.22:.65);
    }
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
