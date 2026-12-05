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
let contextLost = false, previousFrame = null, wasMoving = false, lastWildlife = -1;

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
    list.append(button);
  }
  $("world-name").placeholder = slots.worlds.length ? "Weitere Welt" : "z. B. Farnwald";
}
function resetCamera() {
  orbit = 0;
  pitch = 0;
  zoom = 1;
  angle = 3.14;
  previousFrame = null;
  wasMoving = false;
  sceneDirty = cameraDirty = true;
  lastEntities = -1;
}
function selectWorld(slot) {
  world = slot;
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
  game.hidden = true;
  $("menu").hidden = false;
  $("notice").hidden = true;
  pressed.clear();
  touch.clear();
  resetCamera();
  renderMenu();
}
function explorer() {
  return world && World.exploring(world);
}
function getScene() {
  if (!world) return "park";
  if (world.area !== "park") return world.area;
  return explorer() ? "trail" : world.buildings.stegoFence ? "expanded" : "park";
}
function position() {
  return world.area === "park" ? world.ranger : world.caveRanger;
}
function updateHud() {
  if (!world) return;
  $("area").textContent = presets[getScene()].title;
  $("cash").textContent = world.cash + " €";
  $("guest-count").textContent = world.visitors.length + " Besucher";
  $("dino-count").textContent = World.countDinos(world) + " Dinos";
  $("movement").hidden = !explorer();
  $("build-open").hidden = Boolean(explorer());
  $("build-open").textContent = world.buildings.gate ? "Park verwalten" : "Park bauen";
  const target = World.objective(world);
  $("objective").hidden = !target;
  if (target) {
    $("objective-title").textContent = target.description;
    $("interact").textContent = target.label;
  }
}
function updateObjective(frame) {
  const target = world && World.objective(world);
  if (!target) {
    $("marker").hidden = $("interact").hidden = true;
    return;
  }
  const pos = position(), distance = World.between(pos, target);
  near = World.canInteract(pos, target);
  $("interact").hidden = !near;
  $("distance").textContent = near ? "In Reichweite" : Math.ceil(distance) + " m";
  const f = orientation();
  const heading = Math.atan2((target.x-pos.x)*f.right[0]+(target.z-pos.z)*f.right[1],
    (target.x-pos.x)*f.front[0]+(target.z-pos.z)*f.front[1]);
  $("direction").style.transform = "rotate(" + heading + "rad)";
  const scene = getScene();
  const p = [target.x, groundHeight(scene,target.x,target.z,scene==="cave") + .28, target.z, 1];
  const m = frame.proj;
  const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
  const x = (m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w;
  const y = (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w;
  const marker = $("marker");
  marker.hidden = w <= 0 || Math.abs(x) > .94 || Math.abs(y) > .90;
  marker.style.left = (50 + 50 * x) + "%";
  marker.style.top = (50 - 50 * y) + "%";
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
  if (!world || panel.open) return;
  const old = world.area;
  const message = World.interact(world);
  if (!message) return;
  if (old !== world.area) resetCamera();
  notice(message);
  persist();
  updateHud();
  cameraDirty = true;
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
function renderPanel() {
  if (!world || !panelMode) return;
  const target = $("panel-content");
  target.replaceChildren();
  if (panelMode === "book") {
    $("panel-title").textContent = "Feldbuch";
    panelText(target, "Triceratops · " + world.notes + " von " + World.observations.length + " Beobachtungen");
    World.observations.forEach((note, i) => panelText(target, i < world.notes ? note.title + " · " + note.note : "○ " + note.title));
    if (world.buildings.gate) {
      panelText(target, "Stegosaurus · " + world.stego.notes + " von " + World.stegoNotes.length + " Beobachtungen");
      World.stegoNotes.forEach((note, i) => panelText(target, i < world.stego.notes ? note.title + " · " + note.note : "○ " + note.title));
    }
    return;
  }
  $("panel-title").textContent = world.buildings.gate ? "Park verwalten" : "Park bauen";
  panelText(target, "Kasse " + world.cash + " € · Eintritt " + world.income + " €");
  if (world.buildings.gate && world.stego.notes < World.stegoNotes.length) {
    panelRow(target, "Expedition zum Farnwald", "Eine neue Spur führt ins Tal der Stegosaurier", true, () => {
      if (!World.expedition(world)) return;
      panel.close();
      resetCamera();
      changed("Folge den Hinweisen im Farnwald und beobachte die Stegosaurier.");
    });
  }
  for (const [key, building] of Object.entries(World.buildings)) {
    if (!World.unlocked(world, key)) continue;
    const built = world.buildings[key];
    panelRow(target, building.icon + " " + building.title, built ? "Fertig" : building.text + " · " + building.cost + " €",
      !built && world.cash >= building.cost, () => {
        if (!World.build(world,key)) return;
        sceneDirty = true;
        changed(building.title + " · fertig");
      });
  }
  renderHerd(target, world, "Triceratops", false);
  if (world.stego.notes === World.stegoNotes.length) renderHerd(target, world.stego, "Stegosaurus", true);
}
function renderHerd(target, herd, species, stegosaurus) {
  if (!herd.admitted) {
    const ready = World.ready(world, stegosaurus);
    panelRow(target, species + " aufnehmen", ready ? "Zwei ausgewachsene Tiere ziehen ein" :
      "Benötigt Gehege, Wasser, Futter und Rückzugsort", ready, () => {
        if (!World.admit(world, stegosaurus)) return;
        lastEntities = -1;
        panel.close();
        changed(species + "-Paar eingezogen.");
      });
    return;
  }
  const cost = stegosaurus ? 12 : 10;
  panelRow(target, species + " füttern", "Vorrat " + herd.feed + " % · " + cost + " €",
    world.cash >= cost && herd.feed < 90, () => {
      if (World.feed(world, stegosaurus)) changed("Die Futterplätze sind wieder voll.");
    });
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
  if (!explorer() || panel.open) return false;
  const directions = new Set([...pressed, ...touch.values()]);
  const x = Number(directions.has("right")) - Number(directions.has("left"));
  const z = Number(directions.has("up")) - Number(directions.has("down"));
  if (!x && !z) return false;
  const { front, right } = orientation(), speed = 5.0 * seconds / Math.hypot(x,z);
  const dx = (front[0]*z+right[0]*x)*speed, dz = (front[1]*z+right[1]*x)*speed;
  const p = position(), expedition = world.area !== "park";
  p.x = clamp(p.x + dx, expedition ? -9 : 1, expedition ? 10 : 16);
  p.z = clamp(p.z + dz, expedition ? -2.35 : -.8, expedition ? 13 : 14);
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
      if (world.clock % 3 === 0 || events.length) persist();
    }
  }
  if (sceneKey !== scene || sceneDirty) {
    renderer.setTerrain(geometry(scene, world));
    sceneKey = scene;
    sceneDirty = false;
    cameraDirty = true;
    lastEntities = -1;
    lastWildlife = -1;
    if (scene !== "cave" && scene !== "grove") renderer.setWildlife(new Float32Array());
  }
  if ((scene === "cave" || scene === "grove") && (lastWildlife < 0 || gameTime - lastWildlife > .32)) {
    renderer.setWildlife(expeditionWildlife(scene, gameTime));
    lastWildlife = gameTime;
    cameraDirty = true;
  }
  const animate = world && (moving || (!explorer() && world.admitted) || lastEntities < 0);
  if (lastEntities < 0 || stopped || (animate && gameTime - lastEntities > .085)) {
    renderer.setEntities(movingGeometry(scene,world,gameTime,angle,moving));
    lastEntities = gameTime;
    cameraDirty = true;
  }
  if (!cameraDirty) {
    if (moving && previousFrame) updateObjective(previousFrame);
    return;
  }
  let follow = null;
  if (explorer()) {
    const p = position(), away = world.area !== "park";
    follow = {
      x: (p.x-(away?5.1:8.6))*(scene==="grove"?.69:1),
      z: (p.z-(away?10.05:11.6))*(scene==="grove"?.70:1)
    };
  }
  const frame = getFrame(scene,Math.max(canvas.clientWidth,1),Math.max(canvas.clientHeight,1),orbit,pitch,zoom,follow);
  renderer.draw(frame, gameTime);
  previousFrame = frame;
  updateObjective(frame);
  cameraDirty = false;
}
function setZoom(next) {
  const cave = getScene() === "cave";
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
  $("interact").addEventListener("click",interact);
  $("book-open").addEventListener("click",() => openPanel("book"));
  $("build-open").addEventListener("click",() => openPanel("build"));
  $("panel-close").addEventListener("click",() => panel.close());
  panel.addEventListener("close",() => { panelMode = ""; });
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
  canvas.addEventListener("pointerdown",event => {
    canvas.setPointerCapture(event.pointerId);
    drag={id:event.pointerId,x:event.clientX,y:event.clientY};
  });
  canvas.addEventListener("pointermove",event => {
    if (drag?.id !== event.pointerId) return;
    const cave = getScene() === "cave";
    const turnLimit = cave ? .62 : 1.62;
    orbit = clamp(orbit-(event.clientX-drag.x)*.006,-turnLimit,turnLimit);
    pitch = clamp(pitch+(event.clientY-drag.y)*.005,cave?-.17:-.55,cave?.22:.65);
    drag.x=event.clientX;
    drag.y=event.clientY;
    cameraDirty=true;
  });
  for (const type of ["pointerup","pointercancel","lostpointercapture"]) canvas.addEventListener(type,() => drag=null);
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
