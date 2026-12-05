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
    { x: 16.4, z: 12.0, label: "Farn untersuchen", description: "Suche nach abgefressenen Farnen am Parkweg" },
    { x: 22.8, z: 13.7, label: "Spur untersuchen", description: "Suche nach Fußabdrücken hinter dem Wegbogen" },
    { x: 28.5, z: 8.6, label: "Farnwald betreten", description: "Finde den Eingang zwischen den Felsen" }
  ];
  const visitorRoute = [[-20,11.2],[-12,8],[-6,7.3],[2,7.55],[8.5,7.75],[15,10],[23,12.5]];
  const stegoRoute = [...visitorRoute.slice(0,5),[14,7.45],[21,7.55],[23,12.5]];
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
  const essentials = ["fence", "water", "food", "refuge"];
  const stegoEssentials = ["stegoFence", "stegoWater", "stegoFood", "stegoRefuge"];
  const start = () => ({ x: 8.6, z: 11.6 });
  const caveStart = () => ({ x: 5.1, z: 10.05 });
  const denExit = { x: 6.0, z: 12.3 };
  const between = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const canInteract = (position, target) => between(position, target) <= 1.95;

  function newStego() {
    return { trail: 0, notes: 0, admitted: false, young: false, feed: 0, care: 0 };
  }
  function newWorld(id, name) {
    return {
      id, name, discovered: 0, notes: 0, area: "park", ranger: start(), caveRanger: caveStart(),
      stego: newStego(), cash: 410, buildings: {}, admitted: false, young: false, feed: 0, care: 0,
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
      world.shopIncome ??= 0;
      world.souvenirs ??= {};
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
    if (world.area !== "park" || !world.buildings.gate || world.stego.notes >= stegoNotes.length) return false;
    world.ranger = { x: 13.6, z: 11.4 };
    world.stego.trail = 0;
    world.area = "scout";
    return true;
  }
  function countDinos(world) {
    return (world.admitted ? 2 + Number(world.young) : 0) +
      (world.stego.admitted ? 2 + Number(world.stego.young) : 0);
  }
  function objective(world) {
    if (world.area === "scout") return { ...fernTrail[world.stego.trail], search: true };
    if (world.area === "grove") {
      const o = stegoNotes[world.stego.notes];
      return o ? { ...o, label: "Beobachten", description: o.title + " beobachten" } :
        { ...denExit, label: "Zum Park", description: "Zum Park zurückkehren" };
    }
    if (world.area === "cave" && world.notes < observations.length) {
      const o = observations[world.notes];
      return { ...o, label: "Beobachten", description: o.title + " beobachten" };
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
    const ranger = world.area === "park" || world.area === "scout" ? world.ranger : world.caveRanger;
    if (!target || !canInteract(ranger, target)) return "";
    if (world.area === "scout") {
      world.stego.trail++;
      if (world.stego.trail === fernTrail.length) {
        world.caveRanger = caveStart();
        world.area = "grove";
        return "Du hast den Farnwald gefunden. Beobachte die Stegosaurier.";
      }
      return world.stego.trail === 1 ? "Die Bissspuren sind frisch. Folge dem Wegbogen." :
        "Die Fußabdrücke zeigen zu den Felsen. Suche dort nach einem Durchgang.";
    }
    if (world.area === "grove") {
      const o = stegoNotes[world.stego.notes];
      if (o) {
        world.stego.notes++;
        return o.note;
      }
      world.area = "park";
      return "Feldbuch vollständig. Das Stegosaurus-Gehege ist jetzt freigeschaltet.";
    }
    if (world.area === "cave") {
      if (world.notes < observations.length) return observations[world.notes++].note;
      world.area = "park";
      world.ranger = start();
      return "Das Feldbuch ist vollständig. Jetzt kann das Gehege gebaut werden.";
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
  function build(world, key) {
    if (!Object.hasOwn(buildings, key) || !unlocked(world, key) ||
        world.buildings[key] || world.cash < buildings[key].cost) return false;
    world.cash -= buildings[key].cost;
    world.buildings[key] = true;
    if (key === "gate") world.nextVisit = world.clock + 1;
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
    const route = world.buildings.stegoFence ? [visitorRoute, stegoRoute] : [visitorRoute];
    return route.some(nodes => nodes.slice(1).some(([x,z], i) => {
      const [ax,az] = nodes[i], dx = x-ax, dz = z-az;
      const t = Math.max(0,Math.min(1,((point.x-ax)*dx+(point.z-az)*dz)/(dx*dx+dz*dz)));
      return Math.hypot(point.x-ax-t*dx,point.z-az-t*dz) <= 1.52;
    }));
  }
  function guestShop(world, position) {
    return Object.keys(shops).find(key => world.buildings[key] && canInteract(position,shops[key]));
  }
  function guestPurchase(world, visit, key, index) {
    const item = shops[key]?.items[index];
    if (!item || !world.buildings[key] || !canInteract(visit.position, shops[key]) || visit.wallet < item.price) return false;
    visit.wallet -= item.price;
    if (key === "souvenir") world.souvenirs[item.name] = (world.souvenirs[item.name] || 0) + 1;
    return item.name;
  }
  function advance(world, seconds = 1) {
    const events = [];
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
      if (world.buildings.snack || world.buildings.souvenir) {
        for (const visitor of world.visitors) {
          const age = world.clock - visitor.entered;
          const sale = age === 4 && world.buildings.snack && visitor.id % 2 === 0 ? 4 :
            age === 11 && world.buildings.souvenir && visitor.id % 3 === 0 ? 8 : 0;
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
  const api = { sites, observations, stegoNotes, fernTrail, visitorRoute, stegoRoute, visitorEntry, shops, canWalkVisitor, guestShop, guestPurchase, buildings, essentials, stegoEssentials, exploring, expedition, countDinos, newWorld, load, save, objective,
    interact, canInteract, between, unlocked, build, ready, admit, feed, advance };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.DinoWorld = api;
})(globalThis);
