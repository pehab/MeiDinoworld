(function (root) {
  "use strict";
  const storageKey = "meidinoworld.worlds.v1";
  const sites = [
    { x: 8.6, z: 8.8 },
    { x: 10.1, z: 4.5 },
    { x: 13.0, z: 0.7 }
  ];
  const observations = [
    { x: 3.2, z: -2.0, title: "Wasser", note: "Die Triceratops trinken im flachen Uferwasser." },
    { x: -0.5, z: 1.0, title: "Futter", note: "Die Familie sucht auf der Lichtung gemeinsam nach Blättern." },
    { x: -5.3, z: 0.1, title: "Ruhe", note: "Die Tiere ziehen sich zum Ruhen vom offenen Talrand zurück." }
  ];
  const stegoNotes = [
    { x: 2.4, z: 2.3, title: "Farne", note: "Die Stegosaurier fressen an niedrigen Farnen." },
    { x: -0.5, z: -.4, title: "Wasser", note: "Die Tiere nutzen eine flache Tränke abseits ihres Futterplatzes." },
    { x: -4.4, z: 1.7, title: "Schatten", note: "Die Familie ruht zwischen dicht bewachsenen Felsen." }
  ];
  const fernTrail = [
    { x: 4.0, z: 6.0, label: "Farn untersuchen", description: "Suche nach abgefressenen Farnen in der Triceratops-Höhle" },
    { x: -3.9, z: 3.1, label: "Spur untersuchen", description: "Suche nach fremden Fußspuren am Ufer" },
    { x: -7.7, z: -.45, label: "Durchgang erkunden", description: "Finde den Felsdurchgang ins Stegosaurus-Tal" }
  ];
  const caveEntrance = sites[2];
  const grovePassage = fernTrail[fernTrail.length-1];
  const visitorRoute = [[-20,11.2],[-12,8],[-6,7.3],[2,7.55],[8.5,7.75],[15,10],[23,12.5]];
  const visitorEntry = { x: -20, z: 11.2 };
  const shops = {
    snack: { x: -12, z: 8.3, name: "Imbiss", items: [
      { name: "Apfelsaft", price: 2 }, { name: "Farnwaffel", price: 4 }
    ] },
    souvenir: { x: 2, z: 7.7, name: "Souvenirstand", items: [
      { name: "Dino-Postkarte", price: 3 }, { name: "Mini-Triceratops", price: 8 }
    ] }
  };
  const buildings = {
    fence: { title: "Gehege abgrenzen", cost: 90, icon: "▥", text: "Ein großer, geschützter Lebensraum" },
    water: { title: "Wasserstelle anlegen", cost: 65, icon: "◆", text: "Ein flaches Becken zum Trinken" },
    food: { title: "Futterplätze bauen", cost: 50, icon: "✿", text: "Blätter an zwei getrennten Plätzen" },
    refuge: { title: "Rückzugsort einrichten", cost: 70, icon: "▲", text: "Gehölz und ein geschützter Nestplatz" },
    gate: { title: "Park öffnen", cost: 65, icon: "⌂", text: "Besuchersteg, Eingang und Aussichtspavillon" },
    stegoFence: { title: "Stegosaurus-Gehege bauen", cost: 100, icon: "▥", text: "Eigenes Gehege mit Besucherweg und Aussichtspunkt" },
    stegoWater: { title: "Stegosaurus-Tränke bauen", cost: 55, icon: "◆", text: "Flache Tränke neben den Felsen" },
    stegoFood: { title: "Farnbeet anlegen", cost: 55, icon: "✿", text: "Niedrige Futterpflanzen" },
    stegoRefuge: { title: "Schattenhain anlegen", cost: 75, icon: "▲", text: "Rückzugsort mit geschütztem Nest" },
    snack: { title: "Imbiss bauen", cost: 65, icon: "⌂", text: "Apfelsaft und Farnwaffeln am Eingang" },
    souvenir: { title: "Souvenirstand bauen", cost: 85, icon: "⌂", text: "Postkarten und Mini-Dinos am Besuchersteg" },
    deck: { title: "Zweiten Aussichtspunkt bauen", cost: 115, icon: "▤", text: "Platz für mehr Besucher" }
  };
  const planBounds = { left:-30, right:30, top:-22, bottom:18 };
  const habitatKeys = ["fence", "stegoFence"];
  const fixedSites = {
    fence:{x:0,z:-2.25,width:24,depth:15.5},
    stegoFence:{x:20.5,z:-1.25,width:13,depth:13.5},
    snack:{x:-12,z:6.45},
    souvenir:{x:2,z:9.12},
    deck:{x:6.9,z:7.63}
  };
  const decor = {
    bench:{title:"Bank aufstellen",cost:18,icon:"▰",text:"Ein Sitzplatz am Besucherweg"},
    tree:{title:"Baum pflanzen",cost:15,icon:"▲",text:"Ein eigener Baum für den Park"}
  };
  const parkGoals = [
    { id:"visitors", text:"25 Gäste im Park begrüßen", reward:60, done:w=>w.admittedVisitors>=25 },
    { id:"shops", text:"80 € an den Ständen verdienen", reward:90, done:w=>w.shopIncome>=80 },
    { id:"families", text:"Bei beiden Dinoarten Nachwuchs bekommen", reward:120, done:w=>w.young&&w.stego.young },
    { id:"forest", text:"Vier Bänke oder Bäume platzieren", reward:75, done:w=>w.decorations.length>=4 },
    { id:"tour", text:"100 Gäste im Park begrüßen", reward:150, done:w=>w.admittedVisitors>=100 },
    { id:"market", text:"300 € an den Ständen verdienen", reward:180, done:w=>w.shopIncome>=300 },
    { id:"view", text:"Beide Stände und einen zusätzlichen Aussichtspunkt bauen", reward:120,
      done:w=>w.buildings.snack&&w.buildings.souvenir&&w.buildings.deck },
    { id:"space", text:"Beiden Dinoarten zusammen mindestens 500 m² geben", reward:180,
      done:w=>{
        const pens=habitatKeys.map(key=>placement(w,key));
        return pens.every(Boolean)&&pens.reduce((sum,p)=>sum+p.width*p.depth,0)>=500;
      } },
    { id:"garden", text:"Drei Bäume und drei Bänke im Park platzieren", reward:160,
      done:w=>Object.keys(decor).every(kind=>w.decorations.filter(item=>item.kind===kind).length>=3) },
    { id:"big-park", text:"250 Gäste im Park begrüßen", reward:250, done:w=>w.admittedVisitors>=250 }
  ];
  const essentials = ["fence", "water", "food", "refuge"];
  const stegoEssentials = ["stegoFence", "stegoWater", "stegoFood", "stegoRefuge"];
  const start = () => ({ x: 8.6, z: 11.6 });
  const caveStart = () => ({ x: 5.1, z: 10.05 });
  const denExit = { x: 6.0, z: 12.3 };
  const between = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const canInteract = (position, target) => between(position, target) <= 1.95;

  function newStego() {
    return { trail: 0, searching: false, notes: 0, admitted: false, young: false, feed: 0, care: 0 };
  }
  function newWorld(id, name) {
    return {
      id, name, discovered: 0, notes: 0, area: "park", ranger: start(), caveRanger: caveStart(),
      stego: newStego(), cash: 410, buildings: {}, layout: {}, decorations: [], rewards: {}, admitted: false, young: false, feed: 0, care: 0,
      visitors: [], admittedVisitors: 0, income: 0, shopIncome: 0, souvenirs: {}, clock: 0, nextVisit: 1
    };
  }
  function load(storage) {
    const raw = storage.getItem(storageKey);
    if (raw === null) return { worlds: [], last: null };
    const game = JSON.parse(raw);
    if (!Array.isArray(game.worlds) || game.worlds.some(w => typeof w.id !== "string" ||
        typeof w.name !== "string" || !w.ranger || !w.caveRanger || !Array.isArray(w.visitors))) {
      throw new Error("Spielstände können nicht gelesen werden.");
    }
    for (const world of game.worlds) {
      world.stego ??= newStego();
      world.stego.trail ??= (world.area === "grove" || world.stego.notes > 0) ? fernTrail.length : 0;
      world.stego.searching ??= false;
      if (world.area === "scout") {
        world.area = "approach";
        world.ranger = start();
        world.stego.trail = 0;
      }
      world.shopIncome ??= 0;
      world.souvenirs ??= {};
      world.layout ??= {};
      world.decorations ??= [];
      world.rewards ??= {};
    }
    return game;
  }
  function save(storage, slot) {
    storage.setItem(storageKey, JSON.stringify(slot));
  }
  function exploring(world) {
    return world.area !== "park" || world.notes < observations.length;
  }
  function expedition(world) {
    if (world.area !== "park" || world.notes !== observations.length) return false;
    world.ranger = start();
    world.area = "approach";
    return true;
  }
  function countDinos(world) {
    return (world.admitted ? 2 + Number(world.young) : 0) +
      (world.stego.admitted ? 2 + Number(world.stego.young) : 0);
  }
  function objective(world) {
    if (world.area === "approach") {
      return { ...caveEntrance, label: "Triceratops-Höhle betreten", description: "Zum bekannten Höhleneingang zurückkehren" };
    }
    if (world.area === "grove") {
      const o = stegoNotes[world.stego.notes];
      return o ? { ...o, label: "Beobachten", description: o.title + " beobachten" } :
        { ...denExit, label: "Zur Triceratops-Höhle", description: "Durch den Felsdurchgang zurück zur Triceratops-Höhle" };
    }
    if (world.area === "cave" && world.notes < observations.length) {
      const o = observations[world.notes];
      return { ...o, label: "Beobachten", description: o.title + " beobachten" };
    }
    if (world.area === "cave" && world.stego.searching) {
      return { ...fernTrail[Math.min(world.stego.trail, fernTrail.length-1)], search: world.stego.trail < fernTrail.length };
    }
    if (world.area === "cave") {
      return { ...denExit, label: "Zum Park", description: "Zum Höhlenausgang zurückkehren" };
    }
    if (world.discovered < sites.length) {
      const titles = ["Fußspur untersuchen", "Spur am Waldrand untersuchen", "Höhlental betreten"];
      return { ...sites[world.discovered], label: titles[world.discovered], description: titles[world.discovered] };
    }
    return null;
  }
  function interact(world) {
    const target = objective(world);
    const ranger = world.area === "park" || world.area === "approach" ? world.ranger : world.caveRanger;
    if (!target || !canInteract(ranger, target)) return "";
    if (world.area === "approach") {
      world.area = "cave";
      world.caveRanger = caveStart();
      world.stego.searching = true;
      return world.stego.trail < fernTrail.length ?
        "Du bist wieder bei den Triceratops. Suche am Höhlenpfad nach frischen Spuren." :
        "Du bist wieder bei den Triceratops. Der bekannte Durchgang führt ins Stegosaurus-Tal.";
    }
    if (world.area === "grove") {
      const o = stegoNotes[world.stego.notes];
      if (o) {
        world.stego.notes++;
        return o.note;
      }
      world.area = "cave";
      world.caveRanger = { x: grovePassage.x+1.4, z: grovePassage.z+1.1 };
      return "Das Feldbuch ist vollständig. Folge der Triceratops-Höhle zurück zum Park.";
    }
    if (world.area === "cave") {
      if (world.notes < observations.length) return observations[world.notes++].note;
      if (world.stego.searching) {
        world.stego.trail = Math.min(world.stego.trail+1, fernTrail.length);
        if (world.stego.trail === fernTrail.length) {
          world.stego.searching = false;
          world.caveRanger = caveStart();
          world.area = "grove";
          return "Der Felsdurchgang führt in ein verborgenes Tal. Hier leben die Stegosaurier.";
        }
        return world.stego.trail === 1 ? "Die Bissspuren sind frisch. Suche weiter am Ufer." :
          "Die Fußspuren führen nach links zu einem Spalt im Fels.";
      }
      world.area = "park";
      world.ranger = start();
      return world.stego.notes === stegoNotes.length ? "Zurück im Park. Das Stegosaurus-Gehege ist freigeschaltet." :
        "Das Feldbuch ist vollständig. Jetzt kann das Gehege gebaut werden.";
    }
    world.discovered++;
    if (world.discovered === sites.length) {
      world.area = "cave";
      return "Im Höhlental lebt eine Triceratops-Familie. Halte Abstand und beobachte sie.";
    }
    return world.discovered === 1 ? "Die Spur führt am Waldrand entlang." : "Hinter den Felsen ist ein Spalt.";
  }
  function unlocked(world, key) {
    if (world.area !== "park" || world.notes !== observations.length) return false;
    if (essentials.includes(key)) return true;
    if (stegoEssentials.includes(key)) return world.stego.notes === stegoNotes.length;
    if (key === "gate") return world.admitted;
    return (key === "deck" || Object.hasOwn(shops, key)) && Boolean(world.buildings.gate);
  }
  function placement(world, key) {
    return world?.layout?.[key] ?? (world?.buildings?.[key] ? fixedSites[key] : undefined);
  }
  function positionInPen(world, key, x, z) {
    const original = fixedSites[key];
    const site = placement(world,key) ?? original;
    return {
      x:site.x+(x-original.x)*site.width/original.width,
      z:site.z+(z-original.z)*site.depth/original.depth
    };
  }
  function nearestPath(point, route=visitorRoute) {
    let best;
    for (let i=1;i<route.length;i++) {
      const [x,z]=route[i-1],[endX,endZ]=route[i];
      const dx=endX-x,dz=endZ-z;
      const t=Math.max(0,Math.min(1,((point.x-x)*dx+(point.z-z)*dz)/(dx*dx+dz*dz||1)));
      const candidate={x:x+t*dx,z:z+t*dz,index:i,progress:i-1+t};
      const distance=between(point,candidate);
      if (!best || distance < best.distance) best={...candidate,distance};
    }
    return best;
  }
  function connectorFor(site) {
    const edge={x:site.x,z:site.z+site.depth/2+1.35};
    const x=Math.max(visitorRoute[0][0],Math.min(visitorRoute[visitorRoute.length-1][0],edge.x));
    const index=Math.max(1,visitorRoute.findIndex(node=>node[0]>=x));
    const [ax,az]=visitorRoute[index-1], [bx,bz]=visitorRoute[index];
    const junction={x,z:az+(bz-az)*(x-ax)/(bx-ax),index};
    return {junction,edge};
  }
  function habitatConnector(world, key) {
    const site=placement(world,key);
    return site ? connectorFor(site) : null;
  }
  function connectorCrosses(link,rect) {
    const {edge,junction}=link, n=Math.max(1,Math.ceil(between(edge,junction)*2));
    for(let i=0;i<=n;i++){
      const t=i/n,x=edge.x+(junction.x-edge.x)*t,z=edge.z+(junction.z-edge.z)*t;
      if(Math.abs(x-rect.x)<rect.width/2+.92 && Math.abs(z-rect.z)<rect.depth/2+.92)return true;
    }
    return false;
  }
  function guestRoute(world, stego) {
    const connector=habitatConnector(world,stego?"stegoFence":"fence");
    if (!connector) return visitorRoute;
    const {junction,edge}=connector;
    const join=[junction.x,junction.z];
    return [...visitorRoute.slice(0,junction.index),join,[edge.x,edge.z],join,...visitorRoute.slice(junction.index)];
  }
  function placementError(world,key,site) {
    if (!site || !Number.isFinite(site.x) || !Number.isFinite(site.z)) return "Wähle zuerst einen Platz auf dem Parkplan.";
    const habitat=habitatKeys.includes(key);
    if (habitat && (!Number.isFinite(site.width) || !Number.isFinite(site.depth) ||
        site.width<12 || site.width>24 || site.depth<10 || site.depth>20)) return "Wähle eine passende Gehegegröße.";
    const halfWidth=habitat?site.width/2:key==="tree"?.8:1.55;
    const halfDepth=habitat?site.depth/2:key==="tree"?.8:1.15;
    if (site.x-halfWidth<planBounds.left || site.x+halfWidth>planBounds.right ||
        site.z-halfDepth<planBounds.top || site.z+halfDepth>planBounds.bottom) return "Der Platz liegt außerhalb der Baufläche.";
    const overlap=(other,w,d,pad=0)=>Math.abs(other.x-site.x)<halfWidth+w+pad &&
      Math.abs(other.z-site.z)<halfDepth+d+pad;
    if (overlap(caveEntrance,2.6,2.6,.6)) return "Der Höhleneingang muss frei bleiben.";
    if (habitat && site.z+halfDepth>5.5) return "Baue Gehege oberhalb des Besucherwegs.";
    if (habitat) {
      const link=connectorFor(site);
      if (connectorCrosses(link,{...caveEntrance,width:4,depth:4}))
        return "Der Weg vom Gehege zum Besuchersteg muss den Höhleneingang freilassen.";
      for(const otherKey of habitatKeys){
        if(otherKey===key)continue;
        const other=placement(world,otherKey);
        if(other && (connectorCrosses(link,other)||connectorCrosses(connectorFor(other),site)))
          return "Die Aussichtspunkte brauchen einen freien Weg zum Besuchersteg.";
      }
    }
    if (["snack","souvenir","bench","deck"].includes(key)) {
      const distance=nearestPath(site).distance;
      if (distance<1.6 || distance>3.1) return "Der Platz muss neben einem Besucherweg liegen.";
    }
    if (key==="tree" && nearestPath(site).distance<1.7) return "Halte den Besucherweg frei.";
    for (const kind of Object.keys(fixedSites)) {
      if (kind===key) continue;
      const existing=placement(world,kind);
      if (existing && overlap(existing,(existing.width??3.1)/2,(existing.depth??2.3)/2,
          habitat&&habitatKeys.includes(kind)?1.5:.2)) return "Dort ist bereits etwas gebaut.";
    }
    for (const item of world.decorations) {
      if (overlap(item,item.kind==="tree"?.8:1.0,.8,.2)) return "Dort steht bereits etwas.";
    }
    return "";
  }
  function canBuild(world,key) {
    if (Object.hasOwn(decor,key)) return world.area==="park" && world.buildings.gate && world.cash>=decor[key].cost;
    return Object.hasOwn(buildings,key) && unlocked(world,key) &&
      (world.buildings[key] ? Object.hasOwn(fixedSites,key) : world.cash>=buildings[key].cost);
  }
  function build(world, key, site) {
    if (!canBuild(world,key)) return false;
    const choice = Object.hasOwn(fixedSites,key) || Object.hasOwn(decor,key);
    if (choice && placementError(world,key,site)) return false;
    if (Object.hasOwn(decor,key)) {
      world.cash -= decor[key].cost;
      world.decorations.push({kind:key,x:site.x,z:site.z});
      return true;
    }
    if (!world.buildings[key]) world.cash -= buildings[key].cost;
    if (choice) world.layout[key] = {...site};
    world.buildings[key] = true;
    if (key === "gate") world.nextVisit = world.clock + 1;
    return true;
  }
  function claimGoal(world,id) {
    const goal=parkGoals.find(item=>item.id===id);
    if (!goal || world.rewards[id] || !goal.done(world)) return false;
    world.rewards[id]=true;
    world.cash+=goal.reward;
    return true;
  }
  function ready(world, stegosaurus = false) {
    const complete = stegosaurus ? world.stego.notes === stegoNotes.length : world.notes === observations.length;
    return world.area === "park" && complete &&
      (stegosaurus ? stegoEssentials : essentials).every(key => world.buildings[key]);
  }
  function admit(world, stegosaurus = false) {
    const herd = stegosaurus ? world.stego : world;
    if (herd.admitted || !ready(world, stegosaurus)) return false;
    herd.admitted = true;
    herd.feed = 100;
    return true;
  }
  function feed(world, stegosaurus = false) {
    const herd = stegosaurus ? world.stego : world;
    const cost = stegosaurus ? 12 : 10;
    if (world.area !== "park" || !herd.admitted || herd.feed >= 90 || world.cash < cost) return false;
    world.cash -= cost;
    herd.feed = 100;
    return true;
  }
  function canWalkVisitor(world, point) {
    if (nearestPath(point).distance <= 1.52) return true;
    return habitatKeys.some(key=>{
      const link=habitatConnector(world,key);
      if (!link) return false;
      const {junction,edge}=link;
      const dx=edge.x-junction.x,dz=edge.z-junction.z;
      const t=Math.max(0,Math.min(1,((point.x-junction.x)*dx+(point.z-junction.z)*dz)/(dx*dx+dz*dz||1)));
      return Math.hypot(point.x-junction.x-t*dx,point.z-junction.z-t*dz)<=1.11;
    });
  }
  function guestShop(world, position) {
    let nearest, limit=3.35;
    for (const key of Object.keys(shops)) {
      const stand=placement(world,key);
      if (!stand) continue;
      const distance=between(position,stand);
      if (distance<=limit && canInteract(position,nearestPath(stand))) {
        nearest=key;
        limit=distance;
      }
    }
    return nearest;
  }
  function guestPurchase(world, visit, key, index) {
    const item = shops[key]?.items[index];
    if (!item || guestShop(world,visit.position)!==key || visit.wallet < item.price) return false;
    visit.wallet -= item.price;
    if (key === "souvenir") world.souvenirs[item.name] = (world.souvenirs[item.name] || 0) + 1;
    return item.name;
  }
  function advance(world, seconds = 1) {
    const events = [];
    const purchaseTimes = (world.buildings.snack || world.buildings.souvenir) ? [false,true].map(stego=>{
      const route=guestRoute(world,stego);
      return ["snack","souvenir"].map(key=>{
        const site=placement(world,key);
        return site ? Math.max(1,Math.min(24,Math.round(25*nearestPath(site,route).progress/(route.length-1)))) : -1;
      });
    }) : null;
    for (let second = 0; second < seconds; second++) {
      world.clock++;
      for (const [herd, species, careTime] of [[world, "Triceratops", 16], [world.stego, "Stegosaurus", 20]]) {
        if (!herd.admitted) continue;
        if (world.clock % 2 === 0) {
          herd.feed = Math.max(0, herd.feed - 2);
          if (herd.feed === 32) events.push(species + " · Der Futtervorrat wird knapp.");
        }
        if (!herd.young && herd.feed >= 45 && ++herd.care >= careTime) {
          herd.young = true;
          events.push("Ein " + species + " ist geschlüpft!");
        }
      }
      if (purchaseTimes) {
        for (const visitor of world.visitors) {
          const age = world.clock - visitor.entered;
          const [snack,souvenir] = purchaseTimes[Number(Boolean(visitor.stego))];
          let sale = 0;
          if (age === snack && visitor.id % 2 === 0 && !visitor.boughtSnack) {
            visitor.boughtSnack = true;
            sale += 4;
          }
          if (age === souvenir && visitor.id % 3 === 0 && !visitor.boughtSouvenir) {
            visitor.boughtSouvenir = true;
            sale += 8;
          }
          world.shopIncome += sale;
          world.cash += sale;
        }
      }
      world.visitors = world.visitors.filter(v => world.clock - v.entered < 25);
      if (world.buildings.gate && world.clock >= world.nextVisit) {
        const capacity = (world.buildings.deck ? 13 : 9) + (world.stego.admitted ? 7 : 0);
        const interval = world.stego.admitted ? 1 : world.buildings.deck ? 2 : 3;
        world.nextVisit = world.clock + interval;
        if (world.visitors.length < capacity) {
          world.visitors.push({ id: ++world.admittedVisitors, entered: world.clock, stego: world.stego.admitted && world.admittedVisitors % 2 === 0 });
          world.income += 12;
          world.cash += 12;
          if (world.admittedVisitors === 1) events.push("Die ersten Besucher sind da! +12 € Eintritt");
        }
      }
    }
    return [...new Set(events)];
  }
  const api = { sites, observations, stegoNotes, fernTrail, visitorRoute, guestRoute, visitorEntry, shops, canWalkVisitor, guestShop, guestPurchase, buildings, essentials, stegoEssentials, planBounds, habitatKeys, fixedSites, decor, parkGoals, placement, positionInPen, habitatConnector, placementError, canBuild, claimGoal, exploring, expedition, countDinos, newWorld, load, save, objective,
    interact, canInteract, between, unlocked, build, ready, admit, feed, advance };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.DinoWorld = api;
})(globalThis);
