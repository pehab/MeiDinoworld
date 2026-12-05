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
  const buildings = {
    fence: { title: "Gehege abgrenzen", cost: 90, icon: "▥", text: "Ein großer, geschützter Lebensraum" },
    water: { title: "Wasserstelle anlegen", cost: 65, icon: "◆", text: "Ein flaches Becken zum Trinken" },
    food: { title: "Futterplätze bauen", cost: 50, icon: "✿", text: "Blätter an zwei getrennten Plätzen" },
    refuge: { title: "Rückzugsort einrichten", cost: 70, icon: "▲", text: "Gehölz und ein geschützter Nestplatz" },
    gate: { title: "Park öffnen", cost: 65, icon: "⌂", text: "Besuchersteg, Eingang und Aussichtspavillon" },
    deck: { title: "Zweiten Aussichtspunkt bauen", cost: 115, icon: "▤", text: "Platz für mehr Besucher" }
  };
  const essentials = ["fence", "water", "food", "refuge"];
  const start = () => ({ x: 8.6, z: 11.6 });
  const caveStart = () => ({ x: 5.1, z: 10.05 });
  const denExit = { x: 6.0, z: 12.3 };
  const between = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const canInteract = (position, target) => between(position, target) <= 1.95;

  function newWorld(id, name) {
    return {
      id, name, discovered: 0, notes: 0, area: "park", ranger: start(), caveRanger: caveStart(),
      cash: 410, buildings: {}, admitted: false, young: false, feed: 0, care: 0,
      visitors: [], admittedVisitors: 0, income: 0, clock: 0, nextVisit: 1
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
    return game;
  }
  function save(storage, slot) {
    storage.setItem(storageKey, JSON.stringify(slot));
  }
  function objective(world) {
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
    const ranger = world.area === "cave" ? world.caveRanger : world.ranger;
    if (!target || !canInteract(ranger, target)) return "";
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
    if (key === "gate") return world.admitted;
    return key === "deck" && Boolean(world.buildings.gate);
  }
  function build(world, key) {
    if (!Object.hasOwn(buildings, key) || !unlocked(world, key) ||
        world.buildings[key] || world.cash < buildings[key].cost) return false;
    world.cash -= buildings[key].cost;
    world.buildings[key] = true;
    if (key === "gate") world.nextVisit = world.clock + 1;
    return true;
  }
  function ready(world) {
    return world.area === "park" && world.notes === observations.length && essentials.every(key => world.buildings[key]);
  }
  function admit(world) {
    if (world.admitted || !ready(world)) return false;
    world.admitted = true;
    world.feed = 100;
    return true;
  }
  function feed(world) {
    if (world.area !== "park" || !world.admitted || world.feed >= 90 || world.cash < 10) return false;
    world.cash -= 10;
    world.feed = 100;
    return true;
  }
  function advance(world, seconds = 1) {
    const events = [];
    for (let second = 0; second < seconds; second++) {
      world.clock++;
      if (world.admitted) {
        if (world.clock % 2 === 0) world.feed = Math.max(0, world.feed - 2);
        if (!world.young && world.feed >= 45) {
          world.care++;
          if (world.care >= 16) {
            world.young = true;
            events.push("Ein Triceratops ist geschlüpft!");
          }
        }
        if (world.feed === 32) events.push("Der Futtervorrat wird knapp.");
      }
      world.visitors = world.visitors.filter(v => world.clock - v.entered < 25);
      if (world.buildings.gate && world.clock >= world.nextVisit) {
        world.nextVisit = world.clock + (world.buildings.deck ? 2 : 3);
        if (world.visitors.length < (world.buildings.deck ? 13 : 9)) {
          world.visitors.push({ id: ++world.admittedVisitors, entered: world.clock });
          world.income += 12;
          world.cash += 12;
          if (world.admittedVisitors === 1) events.push("Die ersten Besucher sind da! +12 € Eintritt");
        }
      }
    }
    return [...new Set(events)];
  }
  const api = { sites, observations, buildings, essentials, newWorld, load, save, objective,
    interact, canInteract, between, unlocked, build, ready, admit, feed, advance };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.DinoWorld = api;
})(globalThis);
