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
  const deepAreas = [
    {depth:2, area:"basalt", name:"Basaltkammer", species:"ankylo", from:"grove", kit:"lamp",
      trail:[
        {x:4,z:6.7,label:"Scharrspur untersuchen",description:"Suche am Rand des Farnwalds nach Scharrspuren"},
        {x:-6,z:2.5,label:"Basaltgang betreten",description:"Suche hinter den dunklen Steinen nach dem Gang"}
      ],
      notes:[
        {x:2.6,z:3.7,title:"Panzer",note:"Zwischen den Basaltsäulen ist ein gepanzerter Ankylosaurus zu sehen."},
        {x:-.4,z:1.9,title:"Futter",note:"Die Ankylosaurier suchen niedrige Blätter zwischen den Steinen."},
        {x:-4.7,z:.4,title:"Unterschlupf",note:"Unter einer Felsnische ruht ein Jungtier."}
      ]},
    {depth:3,area:"mist",name:"Nebelsenke",species:"para",from:"basalt",kit:"survey",
      trail:[
        {x:-2.1,z:4.7,label:"Spur am Wasser prüfen",description:"Suche nach breiten Spuren am feuchten Boden"},
        {x:6.5,z:1.5,label:"Nebelsenke betreten",description:"Folge dem Luftzug zum hellen Felsdurchlass"}
      ],
      notes:[
        {x:3,z:3,title:"Ruf",note:"Der Kamm des Parasaurolophus ist schon im Nebel zu erkennen."},
        {x:.15,z:1.45,title:"Ufer",note:"Die Tiere suchen am feuchten Ufer nach Pflanzen."},
        {x:-4.8,z:.2,title:"Familie",note:"Das Jungtier bleibt dicht bei den ausgewachsenen Tieren."}
      ]},
    {depth:4, area:"river", name:"Flusstal", species:"iguano", from:"grove",
      trail:[
        {x:-4.8,z:6.4,label:"Fußspuren prüfen",description:"Suche nach drei Zehenabdrücken am Boden",icon:"👣",hint:"Links vom Eingang, bei den hellen Steinen."},
        {x:-6.6,z:0.6,label:"Flussgang erkunden",description:"Folge den Spuren zum Flussgeräusch",icon:"💧",hint:"Geh am linken Rand des Farnwalds weiter nach hinten."}
      ],
      notes:[
        {x:3.0,z:0,title:"Trinken",icon:"💧",note:"Ein Iguanodon! Es senkt am flachen Ufer den Kopf zum Trinken."},
        {x:-.7,z:.05,title:"Futter",icon:"🌿",note:"Zwischen den Uferpflanzen suchen sie nach frischen Blättern."},
        {x:-5.5,z:-.05,title:"Ruhe",icon:"🌳",note:"Nach dem Fressen ruht die Familie im Schatten der Bäume."}
      ]},
    {depth:5,area:"canopy",name:"Baumkronental",species:"brachio",from:"mist",
      trail:[
        {x:4.7,z:5.7,label:"Blätterspur prüfen",description:"Suche nach Blättern unter den hohen Ästen",icon:"🍃",hint:"Rechts am Rand der Nebelsenke."},
        {x:-7.1,z:.7,label:"Hochpfad betreten",description:"Folge der Spur zu den hellen Felsen",icon:"🪨",hint:"Der Hochpfad beginnt links zwischen zwei Felsen."}
      ],
      notes:[
        {x:4.8,z:6.5,title:"Aussicht",icon:"🔭",note:"Vom Hochpfad siehst du einen Brachiosaurus über den Bäumen. Folge seiner Familie."},
        {x:-.7,z:2.6,title:"Wanderspur",icon:"👣",note:"Die Herde zieht vom Aussichtshang zum anderen Ende des Tals."},
        {x:-6.8,z:.3,title:"Baumkronen",icon:"🌳",note:"Am Ende ihrer Runde erreicht die Familie frische Blätter hoch oben."}
      ]}
  ];
  const riverFord={x:5.1,halfWidth:1.65,far:1.5,near:4.7};
  const riverBankClue={x:-3.3,z:6.7,icon:"👣",label:"Spuren im Ufersand prüfen",
    description:"Finde die Abdrücke auf eurer Flussseite",hint:"Suche links im hellen Sand auf dieser Seite."};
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
    garden:{title:"Futtergärtnerei bauen",cost:150,icon:"🌱",text:"Zieht Pflanzen für das Futterlager"},
    feedStore:{title:"Futterlager bauen",cost:85,icon:"▣",text:"Futter im Vorrat kaufen und Pflegerwege verkürzen"},
    gate: { title: "Parkeingang bauen", cost: 65, icon: "⌂", text: "Wähle, wo die Besucher ankommen" },
    stegoFence: { title: "Stegosaurus-Gehege bauen", cost: 100, icon: "▥", text: "Eigenes Gehege für die Stegosaurus-Familie" },
    stegoWater: { title: "Stegosaurus-Tränke bauen", cost: 55, icon: "◆", text: "Flache Tränke neben den Felsen" },
    stegoFood: { title: "Farnbeet anlegen", cost: 55, icon: "✿", text: "Niedrige Futterpflanzen" },
    stegoRefuge: { title: "Schattenhain anlegen", cost: 75, icon: "▲", text: "Rückzugsort mit geschütztem Nest" },
    lamp:{title:"Expeditionslampen kaufen",cost:210,icon:"◆",text:"Ausrüstung für den Basaltgang"},
    survey:{title:"Erkundungsausrüstung kaufen",cost:320,icon:"◆",text:"Ausrüstung für die Nebelsenke"},
    ankyloFence:{title:"Ankylosaurus-Gehege bauen",cost:155,icon:"▥",text:"Platz für die gepanzerte Familie"},
    ankyloWater:{title:"Ankylosaurus-Tränke bauen",cost:65,icon:"◆",text:"Flache Tränke im Felsengehege"},
    ankyloFood:{title:"Ankylosaurus-Futterplatz bauen",cost:90,icon:"✿",text:"Niedrige Futterpflanzen"},
    ankyloRefuge:{title:"Felsnische bauen",cost:95,icon:"▲",text:"Ruhiger Unterschlupf"},
    paraFence:{title:"Parasaurolophus-Gehege bauen",cost:180,icon:"▥",text:"Platz für die Herde mit dem großen Kamm"},
    paraWater:{title:"Parasaurolophus-Tränke bauen",cost:85,icon:"◆",text:"Wasserstelle für das Ufergehege"},
    paraFood:{title:"Uferpflanzen anbauen",cost:100,icon:"✿",text:"Futter für Parasaurolophus"},
    paraRefuge:{title:"Uferhain anlegen",cost:105,icon:"▲",text:"Geschützter Platz für Jungtiere"},
    iguanoFence:{title:"Iguanodon-Gehege bauen",cost:115,icon:"▥",text:"Ein eigener Lebensraum für die Iguanodon-Familie"},
    iguanoWater:{title:"Flaches Uferbecken bauen",cost:55,icon:"💧",text:"Breites Becken mit flachem Ufer zum Trinken"},
    iguanoFood:{title:"Blätterbeet anlegen",cost:40,icon:"🌿",text:"Frische Blätter zum Fressen"},
    iguanoRefuge:{title:"Schattigen Uferhain pflanzen",cost:50,icon:"🌳",text:"Ruhiger Platz zum Ausruhen"},
    brachioFence:{title:"Brachiosaurus-Gehege bauen",cost:155,icon:"▥",text:"Platz für die Langhals-Familie"},
    brachioWater:{title:"Brachiosaurus-Tränke bauen",cost:65,icon:"💧",text:"Eine breite Tränke"},
    brachioFood:{title:"Futterbäume pflanzen",cost:60,icon:"🌿",text:"Frische Blätter in verschiedenen Höhen"},
    brachioRefuge:{title:"Ruhigen Hain anlegen",cost:60,icon:"🌳",text:"Schattiger Ruheplatz für die Herde"},
    rangerStation:{title:"Rangerstation bauen",cost:180,icon:"⌂",text:"Startpunkt für selbst geplante Rundgänge"},
    railHome:{title:"Parkbahnhof bauen",cost:220,icon:"▤",text:"Einstieg für die Parkbahn"},
    railStop:{title:"Bahn-Haltestelle bauen",cost:105,icon:"▤",text:"Ziel am anderen Ende des Parks"},
    riverView:{title:"Ufer-Aussichtssteg bauen",cost:85,icon:"▤",text:"Treffpunkt für Führungen am Iguanodon-Gehege"},
    snack: { title: "Imbiss bauen", cost: 65, icon: "⌂", text: "Apfelsaft und Farnwaffeln am Eingang" },
    souvenir: { title: "Souvenirstand bauen", cost: 85, icon: "⌂", text: "Postkarten und Mini-Dinos am Besuchersteg" },
    deck: { title: "Zweiten Aussichtspunkt bauen", cost: 115, icon: "▤", text: "Platz für mehr Besucher" }
  };
  const planBounds = { left:-30, right:30, top:-22, bottom:18 };
  const habitatKeys = ["fence", "stegoFence","ankyloFence","paraFence","iguanoFence","brachioFence"];
  const fixedSites = {
    gate:{...visitorEntry},
    feedStore:{x:-25,z:15},
    garden:{x:-18,z:15},
    fence:{x:0,z:-2.25,width:24,depth:15.5},
    stegoFence:{x:20.5,z:-1.25,width:13,depth:13.5},
    ankyloFence:{x:-18,z:-12,width:16,depth:12},
    paraFence:{x:18,z:-12,width:16,depth:12},
    iguanoFence:{x:0,z:10,width:16,depth:12},
    brachioFence:{x:20,z:10,width:18,depth:12},
    rangerStation:{x:-25,z:14},
    railHome:{x:-24,z:2},
    railStop:{x:24,z:15},
    riverView:{x:6,z:17},
    snack:{x:-12,z:6.45},
    souvenir:{x:2,z:9.12},
    deck:{x:6.9,z:7.63}
  };
  const fixtures={
    water:{pen:"fence",x:3.1,z:-2.9,width:8,depth:7},
    food:{pen:"fence",x:-5.8,z:1.2,width:2.5,depth:1.5},
    refuge:{pen:"fence",x:-7,z:-6,width:4,depth:3},
    stegoWater:{pen:"stegoFence",x:22.3,z:-3.3,width:3.3,depth:1.9},
    stegoFood:{pen:"stegoFence",x:17.3,z:2,width:2.9,depth:1.9},
    stegoRefuge:{pen:"stegoFence",x:18.3,z:-5.8,width:4,depth:3},
    ankyloWater:{pen:"ankyloFence",x:-15,z:-14,width:3.3,depth:1.9},
    ankyloFood:{pen:"ankyloFence",x:-21,z:-9,width:2.9,depth:1.9},
    ankyloRefuge:{pen:"ankyloFence",x:-21,z:-14,width:4,depth:3},
    paraWater:{pen:"paraFence",x:21,z:-14,width:3.3,depth:1.9},
    paraFood:{pen:"paraFence",x:15,z:-9,width:2.9,depth:1.9},
    paraRefuge:{pen:"paraFence",x:15,z:-14,width:4,depth:3},
    iguanoWater:{pen:"iguanoFence",width:5.1,depth:3.1},
    iguanoFood:{pen:"iguanoFence",width:2.9,depth:1.9},
    iguanoRefuge:{pen:"iguanoFence",width:4,depth:3},
    brachioWater:{pen:"brachioFence",width:3.3,depth:1.9},
    brachioFood:{pen:"brachioFence",width:3.7,depth:2.5},
    brachioRefuge:{pen:"brachioFence",width:4,depth:3}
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
        const pens=habitatKeys.slice(0,2).map(key=>placement(w,key));
        return pens.every(Boolean)&&pens.reduce((sum,p)=>sum+p.width*p.depth,0)>=500;
      } },
    { id:"garden", text:"Drei Bäume und drei Bänke im Park platzieren", reward:160,
      done:w=>Object.keys(decor).every(kind=>w.decorations.filter(item=>item.kind===kind).length>=3) },
    { id:"expeditions", text:"Alle vier Dinoarten im Park aufnehmen", reward:300,
      done:w=>["tric","stego","ankylo","para"].every(id=>herd(w,id).admitted) },
    { id:"river-tour", text:"Drei Führungen am Iguanodon-Gehege abschließen", reward:90, done:w=>w.tours.completed>=3 },
    { id:"keepers", text:"Drei Gehege von Pflegern versorgen lassen", reward:180,
      done:w=>w.staff.reduce((count,worker)=>count+worker.pens.length,0)>=3 },
    { id:"big-park", text:"250 Gäste im Park begrüßen", reward:250, done:w=>w.admittedVisitors>=250 }
  ];
  const essentials = ["fence", "water", "food", "refuge"];
  const stegoEssentials = ["stegoFence", "stegoWater", "stegoFood", "stegoRefuge"];
  const speciesInfo = {
    tric:{name:"Triceratops",pen:"fence",needs:essentials,notes:observations,feed:22,care:16},
    stego:{name:"Stegosaurus",pen:"stegoFence",needs:stegoEssentials,notes:stegoNotes,feed:28,care:20},
    ankylo:{name:"Ankylosaurus",pen:"ankyloFence",needs:["ankyloFence","ankyloWater","ankyloFood","ankyloRefuge"],notes:deepAreas[0].notes,feed:36,care:42},
    para:{name:"Parasaurolophus",pen:"paraFence",needs:["paraFence","paraWater","paraFood","paraRefuge"],notes:deepAreas[1].notes,feed:42,care:56},
    iguano:{name:"Iguanodon",pen:"iguanoFence",needs:["iguanoFence","iguanoWater","iguanoFood","iguanoRefuge"],notes:deepAreas[2].notes,feed:31,care:44},
    brachio:{name:"Brachiosaurus",pen:"brachioFence",needs:["brachioFence","brachioWater","brachioFood","brachioRefuge"],notes:deepAreas[3].notes,feed:46,care:57}
  };
  const keeperWage=30;
  const keeperCapacity=2;
  const bulkSize=3;
  const bulkPrice=54;
  const stockLimit=9;
  const growthTime=34;
  const baseTicketPrice=8;
  const tourDuration=22;
  const tourRevenue=24;
  const guidedDuration=26;
  const railFare=3;
  const railTime=12;
  const newGuided=()=>({pins:[],started:null,completed:0,income:0});
  const newRail=()=>({rides:0,income:0});
  const rallyTarget=3;
  const photoPayment=28;
  const rallyPrize="Dino-Rallye-Abzeichen";
  const visitorWishes={
    bench:{icon:"🪑",label:"Sitzplatz"},
    snack:{icon:"🥤",label:"Getränk"}
  };
  const upkeepPeriod=30;
  const speciesId=id=>id===true?"stego":id===false?"tric":id;
  const herd=(world,id)=>id==="tric"?world:world[id];
  const region=area=>deepAreas.find(item=>item.area===area);
  const passage=definition=>definition.trail[definition.trail.length-1];
  const start = () => ({ x: 8.6, z: 11.6 });
  const caveStart = () => ({ x: 5.1, z: 10.05 });
  const denExit = { x: 6.0, z: 12.3 };
  const between = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const canInteract = (position, target) => between(position, target) <= (target.reach??1.95);
  const animalArea = area => area==="cave"||area==="grove"||Boolean(region(area));
  const canWalkRiver = point => point.z<=riverFord.far||point.z>=riverFord.near||
    Math.abs(point.x-riverFord.x)<=riverFord.halfWidth;

  function newStego() {
    return { trail: 0, searching: false, notes: 0, admitted: false, young: false, feed: 0, care: 0 };
  }
  const newTours = () => ({ started:null, completed:0, income:0 });
  function newWorld(id, name) {
    return {
      id, name, discovered: 0, notes: 0, area: "park", ranger: start(), caveRanger: caveStart(),
      stego: newStego(), ankylo:newStego(),para:newStego(),iguano:newStego(),brachio:newStego(),tours:newTours(),guided:newGuided(),rail:newRail(),explorationTarget:1,staff:[],stock:0,garden:{next:0,harvest:0},expenses:{food:0,wages:0,park:0}, cash: 410, buildings: {}, layout: {}, roads: [], decorations: [], rewards: {}, admitted: false, young: false, feed: 0, care: 0,
      visitors: [], admittedVisitors: 0, income: 0, shopIncome: 0, visitorTips:0, feedback:[], stamps:[], photos:{}, photoJobs:{}, photoIncome:0, souvenirs: {}, clock: 0, nextVisit: 1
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
      world.visitorTips ??= 0;
      world.feedback ??= [];
      world.stamps ??= [];
      world.photos ??= {};
      world.photoJobs ??= {};
      world.photoIncome ??= 0;
      world.souvenirs ??= {};
      world.layout ??= {};
      world.decorations ??= [];
      world.rewards ??= {};
      world.ankylo ??= newStego();
      world.para ??= newStego();
      world.iguano ??= newStego();
      world.brachio ??= newStego();
      world.guided ??= newGuided();
      world.rail ??= newRail();
      world.tours ??= newTours();
      world.explorationTarget ??= 1;
      world.staff ??= Object.keys(speciesInfo).filter(id=>world.keepers?.[id]&&herd(world,id).admitted)
        .map((id,index)=>({id:index+1,pens:[id],nextPay:world.clock+upkeepPeriod,trip:null}));
      delete world.keepers;
      world.stock ??= 0;
      world.garden ??= {next:world.clock+growthTime,harvest:0};
      world.expenses ??= {food:0,wages:0,park:0};
      if (!Array.isArray(world.roads)) {
        const roads=world.buildings.gate ? segments(visitorRoute) : [];
        if(roads.length)for(const key of ["fence","stegoFence"]){
          const site=placement(world,key);
          if(!site)continue;
          const edge={x:site.x,z:site.z+site.depth/2+1.35},junction=nearestRoad(edge,roads);
          roads.push([[edge.x,edge.z],[junction.x,junction.z]]);
        }
        world.roads=roads;
      }
    }
    return game;
  }
  function removeWorld(slots,id) {
    const worlds=slots.worlds.filter(world=>world.id!==id);
    if(worlds.length===slots.worlds.length)return null;
    return {worlds,last:slots.last===id?worlds.at(-1)?.id??null:slots.last};
  }
  function save(storage, slot) {
    storage.setItem(storageKey, JSON.stringify(slot));
  }
  function exploring(world) {
    return world.area !== "park" || world.notes < observations.length;
  }
  function expedition(world,depth=1) {
    if (world.area !== "park" || world.notes !== observations.length) return false;
    const destination=deepAreas.find(item=>item.depth===depth);
    if(depth!==1&&!destination)return false;
    if(depth===5&&(!world.buildings.lamp||!world.buildings.survey||world.para.notes!==speciesInfo.para.notes.length))return false;
    if((depth===3&&!world.buildings.lamp)||(destination?.kit&&!world.buildings[destination.kit]))return false;
    if(depth===4&&world.stego.notes!==stegoNotes.length)return false;
    world.explorationTarget=depth;
    world.ranger = start();
    world.area = "approach";
    return true;
  }
  function countDinos(world) {
    return Object.keys(speciesInfo).reduce((sum,id)=>{
      const animals=herd(world,id);
      return sum+(animals.admitted?2+Number(animals.young):0);
    },0);
  }
  function valleyTarget(world) {
    const current=region(world.area);
    const notes=current?current.notes:stegoNotes;
    const animals=current?herd(world,current.species):world.stego;
    const note=notes[animals.notes];
    if(world.area==="river"){
      if(!animals.bankClue) return {...riverBankClue,step:"bankClue",search:true};
      if(note&&world.caveRanger.z>=riverFord.far)
        return {x:riverFord.x,z:riverFord.far-.35,reach:.7,label:"Über die Furt",description:"Geh bei den flachen Steinen ans andere Ufer",
          icon:"🪨",hint:"Die hellen Steine rechts führen durchs flache Wasser.",step:"cross"};
      if(!note&&world.caveRanger.z<riverFord.near)
        return {x:riverFord.x,z:riverFord.near+.4,reach:.7,label:"Zurück über die Furt",description:"Geh über die hellen Steine zurück",
          icon:"🪨",hint:"Der Rückweg führt rechts über die hellen Steine.",step:"cross"};
    }
    if(note)return {...note,label:"Beobachten",description:note.title+" beobachten",step:"observe"};
    const requested=world.explorationTarget;
    const definition=deepAreas.find(item=>item.from===world.area&&
      (item.depth===requested||((requested===3||requested===5)&&item.depth===2)||(requested===5&&item.depth===3)));
    if(definition&&(!definition.kit||world.buildings[definition.kit])){
      const other=herd(world,definition.species);
      return {...definition.trail[Math.min(other.trail,definition.trail.length-1)],search:other.trail<definition.trail.length,
        step:"trail",next:definition};
    }
    const previous=current?(current.from==="grove"?"Farnwald":region(current.from).name):"Triceratops-Höhle";
    return {...denExit,label:"Zurück",description:"Zum Durchgang zurück · "+previous,step:"return"};
  }
  function objective(world) {
    if (world.area === "approach") {
      return { ...caveEntrance, label: "Triceratops-Höhle betreten", description: "Zum bekannten Höhleneingang zurückkehren" };
    }
    if (world.area === "grove" || region(world.area)) return valleyTarget(world);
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
    if (!target || target.step==="cross" || !canInteract(ranger, target)) return "";
    if (world.area === "approach") {
      world.area = "cave";
      world.caveRanger = caveStart();
      world.stego.searching = true;
      return world.stego.trail < fernTrail.length ?
        "Du bist wieder bei den Triceratops. Suche am Höhlenpfad nach frischen Spuren." :
        "Du bist wieder bei den Triceratops. Der bekannte Durchgang führt ins Stegosaurus-Tal.";
    }
    if (world.area === "grove" || region(world.area)) {
      const current=region(world.area);
      const animals=current?herd(world,current.species):world.stego;
      if(target.step==="bankClue"){
        animals.bankClue=true;
        return "Die Spur endet am Wasser. Rechts liegen flache Steine. Dort kommst du hinüber.";
      }
      if(target.step==="observe"){
        animals.notes++;
        if(world.area==="canopy")animals.followStart=world.clock;
        return target.note;
      }
      if(target.step==="trail"){
        const definition=target.next,other=herd(world,definition.species);
        other.trail=Math.min(other.trail+1,definition.trail.length);
        if(other.trail===definition.trail.length){
          world.area=definition.area;
          world.caveRanger=caveStart();
          return "Du hast den Weg gefunden. Willkommen im Gebiet "+definition.name+".";
        }
        return "Du hast den ersten Hinweis. Suche den nächsten Durchgang.";
      }
      world.explorationTarget=0;
      const back=current?passage(current):grovePassage;
      world.area=current?current.from:"cave";
      world.caveRanger={x:back.x+1.4,z:back.z+1.1};
      return "Die Beobachtungen sind im Feldbuch. Folge den Gängen zurück zum Park.";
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
      return "Zurück im Park. Im Feldbuch stehen deine Beobachtungen.";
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
    if(key==="lamp")return world.stego.notes===stegoNotes.length;
    if(key==="survey")return world.ankylo.notes===speciesInfo.ankylo.notes.length;
    if(key==="riverView")return world.iguano.admitted&&Boolean(world.buildings.gate);
    for(const id of ["ankylo","para","iguano","brachio"]){
      if(speciesInfo[id].needs.includes(key))return herd(world,id).notes===speciesInfo[id].notes.length;
    }
    if (key === "gate") return world.admitted;
    if(key==="railStop")return Boolean(world.buildings.railHome);
    if(key==="railHome"||key==="rangerStation")return Boolean(world.buildings.gate);
    if(key==="garden")return Boolean(world.buildings.feedStore);
    return (key === "deck" || key==="feedStore" || Object.hasOwn(shops, key)) && Boolean(world.buildings.gate);
  }
  function placement(world, key) {
    if(!world?.buildings?.[key])return undefined;
    const fixture=fixtures[key],saved=world.layout?.[key];
    if(!fixture)return saved??fixedSites[key];
    const site=placement(world,fixture.pen);
    if(!site)return undefined;
    return saved ? {x:site.x+saved.u*site.width,z:site.z+saved.v*site.depth} :
      positionInPen(world,fixture.pen,fixture.x,fixture.z);
  }
  function isPlaceable(key) {
    return Object.hasOwn(fixedSites,key)||Object.hasOwn(fixtures,key)||Object.hasOwn(decor,key);
  }
  function mapFootprint(world,key,site) {
    const fixture=fixtures[key],pen=fixture&&placement(world,fixture.pen);
    const scale=key==="water"&&pen ? {x:pen.width/24,z:pen.depth/15.5} : {x:1,z:1};
    return {...site,width:site.width??(fixture?fixture.width*scale.x:2.6),
      depth:site.depth??(fixture?fixture.depth*scale.z:1.8)};
  }
  function positionInPen(world, key, x, z) {
    const original = fixedSites[key];
    const site = placement(world,key) ?? original;
    return {
      x:site.x+(x-original.x)*site.width/original.width,
      z:site.z+(z-original.z)*site.depth/original.depth
    };
  }
  function segments(nodes) {
    return nodes.slice(1).map((p,i)=>[[...nodes[i]],[...p]]);
  }
  function parkRoads(world) {
    return world?.roads ?? segments(visitorRoute);
  }
  function entry(world) {
    return placement(world,"gate") ?? visitorEntry;
  }
  function project(point,[a,b]) {
    const dx=b[0]-a[0], dz=b[1]-a[1];
    const t=Math.max(0,Math.min(1,((point.x-a[0])*dx+(point.z-a[1])*dz)/(dx*dx+dz*dz||1)));
    const x=a[0]+t*dx,z=a[1]+t*dz;
    return {x,z,t,distance:Math.hypot(point.x-x,point.z-z)};
  }
  function nearestRoad(point, roads) {
    let best;
    roads.forEach((road,index)=>{
      const p=project(point,road);
      if(!best||p.distance<best.distance)best={...p,index};
    });
    return best;
  }
  function snapRoadPoint(world,point,radius,other) {
    const roads=parkRoads(world);
    const valid=mark=>!other||between(other,mark)>=1;
    const here=nearestRoad(point,roads);
    if(here&&here.distance<=Math.min(.45,radius)&&valid(here))return {x:here.x,z:here.z};
    const ends=roads.flatMap(([a,b])=>[a,b]).map(([x,z])=>({x,z}));
    const gate=placement(world,"gate");
    if(gate)ends.push(gate);
    let anchor=null,limit=radius;
    for(const mark of ends){
      const distance=between(point,mark);
      if(distance<=limit&&valid(mark)){limit=distance;anchor=mark;}
    }
    const candidate=anchor??(here&&here.distance<=radius&&valid(here)?here:null);
    return candidate?{x:candidate.x,z:candidate.z}:point;
  }
  function roadDistance(world,point) {
    return nearestRoad(point,parkRoads(world))?.distance ?? Infinity;
  }
  function arcToSite(roads,site) {
    if(!site)return null;
    if(!site.width)return nearestRoad(site,roads);
    const left=site.x-site.width/2,right=site.x+site.width/2,near=site.z+site.depth/2,far=site.z-site.depth/2;
    const sides=segments([[left,near],[right,near],[right,far],[left,far],[left,near]]);
    let best;
    roads.forEach((road,index)=>{
      for(const side of sides){
        const hits=side.map(([x,z])=>project({x,z},road));
        for(const [x,z] of road)hits.push({x,z,distance:project({x,z},side).distance});
        for(const hit of hits)if(!best||hit.distance<best.distance)best={...hit,index};
      }
    });
    return best;
  }
  const routeCache=new WeakMap();
  function navigation(world) {
    const roads=parkRoads(world);
    const cached=routeCache.get(world);
    if(cached?.roads===roads&&cached.layout===world.layout)return cached;
    const cuts=roads.map(()=>[0,1]);
    const split=(a,b)=>{
      const [p,q]=roads[a],[r,s]=roads[b];
      const v=[q[0]-p[0],q[1]-p[1]],w=[s[0]-r[0],s[1]-r[1]],o=[r[0]-p[0],r[1]-p[1]];
      const cross=(x,y)=>x[0]*y[1]-x[1]*y[0];
      const det=cross(v,w);
      if(Math.abs(det)>1e-8){
        const t=cross(o,w)/det,u=cross(o,v)/det;
        if(t>=0&&t<=1&&u>=0&&u<=1){cuts[a].push(t);cuts[b].push(u);}
      }else if(Math.abs(cross(o,v))<1e-8){
        for(const [road,points] of [[a,roads[b]],[b,roads[a]]]){
          for(const [x,z] of points){
            const hit=project({x,z},roads[road]);
            if(hit.distance<1e-6)cuts[road].push(hit.t);
          }
        }
      }
    };
    for(let i=0;i<roads.length;i++)for(let j=i+1;j<roads.length;j++)split(i,j);
    const gate=nearestRoad(entry(world),roads);
    if(gate?.distance<=2.25)cuts[gate.index].push(gate.t);
    const nodes=new Map();
    const key=(x,z)=>Math.round(x*1e5)+","+Math.round(z*1e5);
    function node(x,z){
      const id=key(x,z);
      if(!nodes.has(id))nodes.set(id,{point:[x,z],edges:new Set()});
      return nodes.get(id);
    }
    const roadNodes=roads.map(([a,b],i)=>{
      const points=cuts[i].sort((x,y)=>x-y).map(t=>node(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t));
      for(let j=1;j<points.length;j++){
        if(points[j]===points[j-1])continue;
        points[j-1].edges.add(points[j]);points[j].edges.add(points[j-1]);
      }
      return points;
    });
    const first=gate?.distance<=2.25 ? nodes.get(key(gate.x,gate.z)) : null;
    const parents=new Map(first?[[first,null]]:[]), queue=first?[first]:[];
    for(let i=0;i<queue.length;i++)for(const target of queue[i].edges){
      if(!parents.has(target)){parents.set(target,queue[i]);queue.push(target);}
    }
    const active=roads.filter((_,i)=>roadNodes[i].some(n=>parents.has(n)));
    function roundTrip(hit,lastStop) {
      const road=active[hit.index],index=roads.indexOf(road);
      const n=roadNodes[index].reduce((a,b)=>Math.hypot(b.point[0]-hit.x,b.point[1]-hit.z)<Math.hypot(a.point[0]-hit.x,a.point[1]-hit.z)?b:a);
      const outbound=[[hit.x,hit.z]];
      if(lastStop)outbound.push([lastStop.x,lastStop.z]);
      for(let p=n;p;p=parents.get(p))outbound.unshift(p.point);
      const e=entry(world);
      outbound.unshift([e.x,e.z]);
      const unique=outbound.filter((p,i)=>!i||Math.hypot(p[0]-outbound[i-1][0],p[1]-outbound[i-1][1])>.001);
      return unique.length>=2?[...unique,...unique.slice(0,-1).reverse()]:[];
    }
    const routes={};
    for(const [species,definition] of Object.entries(speciesInfo)){
      const hit=arcToSite(active,placement(world,definition.pen));
      if(!hit||hit.distance>3.1)continue;
      const route=roundTrip(hit);
      if(route.length)routes[species]=route;
    }
    const platform=placement(world,"riverView");
    const platformRoad=platform&&nearestRoad(platform,active);
    const tour=platformRoad?.distance<=3.35?roundTrip(platformRoad,platform):[];
    const attractions={};
    for(const key of ["rangerStation","railHome","railStop"]){
      const stop=placement(world,key),access=stop&&nearestRoad(stop,active);
      if(access&&access.distance<=3.35)attractions[key]=roundTrip(access,stop);
    }
    const shopAccess={};
    for(const shop of Object.keys(shops)){
      const site=placement(world,shop);
      const access=site&&nearestRoad(site,active);
      if(access&&access.distance<=3.35)shopAccess[shop]={site,access,route:roundTrip(access)};
    }
    const value={roads,layout:world.layout,active,routes,gate,tour,attractions,shopAccess};
    routeCache.set(world,value);
    return value;
  }
  function guestRoute(world,species) {
    return navigation(world).routes[species===true?"stego":species===false?"tric":species] ?? [];
  }
  function roadPrice(world,a,b) { return world.admittedVisitors ? Math.ceil(between(a,b)) : 0; }
  function roadProblem(world,a,b) {
    if(!a||!b)return {message:"Wähle Start und Ziel auf dem Parkplan."};
    if(![a.x,a.z,b.x,b.z].every(Number.isFinite)||between(a,b)<1)return {message:"Der Weg muss mindestens einen Meter lang sein."};
    if([a,b].some(p=>p.x<planBounds.left+1||p.x>planBounds.right-1||p.z<planBounds.top+1||p.z>planBounds.bottom-1))
      return {message:"Der Weg muss auf der Parkfläche bleiben."};
    const blocked=[{...caveEntrance,width:5.2,depth:5.2,name:"Höhle"},
      ...Object.keys(fixedSites).filter(key=>key!=="gate").map(key=>{
        const site=placement(world,key);
        const animal=Object.values(speciesInfo).find(rule=>rule.pen===key);
        return site&&{...site,name:animal?animal.name+"-Gehege":buildings[key].title.replace(/ bauen$/,"")};
      }).filter(Boolean),...world.decorations.map(site=>({...site,name:site.kind==="tree"?"Baum":"Bank"}))];
    const length=between(a,b),steps=Math.ceil(length/.4);
    for(let i=0;i<=steps;i++){
      const x=a.x+(b.x-a.x)*i/steps,z=a.z+(b.z-a.z)*i/steps;
      const obstacle=blocked.find(p=>Math.abs(p.x-x)<(p.width??2.3)/2+.82&&Math.abs(p.z-z)<(p.depth??1.6)/2+.82);
      if(obstacle)return {message:"Der Weg muss an Gehegen, Gebäuden und der Höhle vorbeiführen.",obstacle};
    }
    const close=(p,q)=>Math.hypot(p[0]-q.x,p[1]-q.z)<.01;
    if(parkRoads(world).some(([p,q])=>(close(p,a)&&close(q,b))||(close(q,a)&&close(p,b))))return {message:"Diesen Weg gibt es bereits."};
    if(world.cash<roadPrice(world,a,b))return {message:"Dafür fehlt Geld."};
    return null;
  }
  function roadError(world,a,b) {
    return roadProblem(world,a,b)?.message??"";
  }
  function buildRoad(world,a,b) {
    if(world.area!=="park"||world.notes!==observations.length||roadError(world,a,b))return false;
    world.cash-=roadPrice(world,a,b);
    world.roads=[...parkRoads(world),[[a.x,a.z],[b.x,b.z]]];
    return true;
  }
  function removeRoad(world,index) {
    if(world.area!=="park"||!Number.isInteger(index)||!parkRoads(world)[index])return false;
    world.roads=parkRoads(world).filter((_,i)=>i!==index);
    return true;
  }
  function boxDistance(point,box){
    if(!box)return Infinity;
    return Math.hypot(Math.max(0,Math.abs(point.x-box.x)-box.width/2),Math.max(0,Math.abs(point.z-box.z)-box.depth/2));
  }
  function placementError(world,key,site) {
    if (!site || !Number.isFinite(site.x) || !Number.isFinite(site.z)) return "Wähle zuerst einen Platz auf dem Parkplan.";
    const fixture=fixtures[key];
    if(fixture){
      const pen=placement(world,fixture.pen);
      if(!pen)return "Baue zuerst das dazugehörige Gehege.";
      const shape=mapFootprint(world,key,site);
      if(Math.abs(site.x-pen.x)+shape.width/2>pen.width/2 ||
         Math.abs(site.z-pen.z)+shape.depth/2>pen.depth/2)return "Wähle einen Platz innerhalb des Geheges.";
      for(const [other,details] of Object.entries(fixtures)){
        if(other===key||details.pen!==fixture.pen)continue;
        const built=placement(world,other);
        if(!built)continue;
        const area=mapFootprint(world,other,built);
        if(Math.abs(area.x-site.x)<(area.width+shape.width)/2+.2&&Math.abs(area.z-site.z)<(area.depth+shape.depth)/2+.2)
          return "Dort ist im Gehege bereits etwas gebaut.";
      }
      return "";
    }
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
    if(habitat&&world.buildings[key]){
      for(const [name,details] of Object.entries(fixtures)){
        const old=placement(world,name);
        if(details.pen!==key||!old)continue;
        const previous=placement(world,key),size=mapFootprint(world,name,old);
        const width=name==="water"?details.width*site.width/24:size.width;
        const depth=name==="water"?details.depth*site.depth/15.5:size.depth;
        if(Math.abs(old.x-previous.x)*site.width/previous.width+width/2>site.width/2 ||
           Math.abs(old.z-previous.z)*site.depth/previous.depth+depth/2>site.depth/2)
          return "Beim Verkleinern muss Platz für die Ausstattung im Gehege bleiben.";
      }
    }
    if(key==="riverView"&&boxDistance(site,placement(world,"iguanoFence"))>4.5)
      return "Setze den Aussichtssteg dicht ans Iguanodon-Gehege.";
    if(key!=="gate"){
      for(const [a,b] of parkRoads(world)){
        const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])*2));
        for(let i=0;i<=n;i++){
          const x=a[0]+(b[0]-a[0])*i/n,z=a[1]+(b[1]-a[1])*i/n;
          if(Math.abs(site.x-x)<halfWidth+.82&&Math.abs(site.z-z)<halfDepth+.82)
            return "Halte den gebauten Weg frei.";
        }
      }
    }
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
      (!fixtures[key]||Boolean(placement(world,fixtures[key].pen))) &&
      (world.buildings[key] ? isPlaceable(key) : world.cash>=buildings[key].cost);
  }
  function build(world, key, site) {
    if (!canBuild(world,key)) return false;
    const choice = isPlaceable(key);
    if (choice && placementError(world,key,site)) return false;
    if (Object.hasOwn(decor,key)) {
      world.cash -= decor[key].cost;
      world.decorations.push({kind:key,x:site.x,z:site.z});
      return true;
    }
    if (!world.buildings[key]) world.cash -= buildings[key].cost;
    if(choice){
      const parent=fixtures[key]&&placement(world,fixtures[key].pen);
      const saved=parent?{u:(site.x-parent.x)/parent.width,v:(site.z-parent.z)/parent.depth}:{...site};
      world.layout={...world.layout,[key]:saved};
    }
    if(key==="garden"&&!world.buildings.garden)world.garden.next=world.clock+growthTime;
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
  function ready(world, id = "tric") {
    id=speciesId(id);
    const rule=speciesInfo[id];
    return world.area==="park" && herd(world,id).notes===rule.notes.length && rule.needs.every(key=>world.buildings[key]);
  }
  function admit(world, id = "tric") {
    id=speciesId(id);
    const animals=herd(world,id);
    if(animals.admitted||!ready(world,id))return false;
    animals.admitted=true;
    animals.feed=100;
    return true;
  }
  function feed(world, id = "tric", automatic=false) {
    id=speciesId(id);
    const animals=herd(world,id);
    if((!automatic&&world.area!=="park")||!animals?.admitted||animals.feed>=90)return false;
    if(world.stock>0)world.stock--;
    else {
      const cost=speciesInfo[id].feed;
      if(world.cash<cost)return false;
      world.cash-=cost;
      world.expenses.food+=cost;
    }
    animals.feed=100;
    return true;
  }
  function canBuyStock(world) {
    return world.area==="park"&&world.buildings.feedStore&&world.cash>=bulkPrice&&world.stock+bulkSize<=stockLimit;
  }
  function buyStock(world) {
    if(!canBuyStock(world))return false;
    world.cash-=bulkPrice;
    world.expenses.food+=bulkPrice;
    world.stock+=bulkSize;
    return true;
  }
  function hireKeeper(world) {
    if(world.area!=="park"||world.cash<keeperWage||world.staff.length>=Object.keys(speciesInfo).length)return false;
    const id=Math.max(0,...world.staff.map(worker=>worker.id))+1;
    world.cash-=keeperWage;
    world.expenses.wages+=keeperWage;
    world.staff.push({id,pens:[],nextPay:world.clock+upkeepPeriod,trip:null});
    return true;
  }
  function releaseKeeper(world, id) {
    const index=world.staff.findIndex(worker=>worker.id===id);
    if(world.area!=="park"||index<0)return false;
    world.staff.splice(index,1);
    return true;
  }
  function keeperFor(world,species) {
    return world.staff.find(worker=>worker.pens.includes(species));
  }
  function assignKeeper(world,species,id) {
    if(world.area!=="park"||!Object.hasOwn(speciesInfo,species)||!herd(world,species).admitted)return false;
    const old=keeperFor(world,species);
    const next=world.staff.find(worker=>worker.id===id);
    if(id!==null&&(!next||next===old||next.pens.length>=keeperCapacity))return false;
    if(old){
      old.pens=old.pens.filter(pen=>pen!==species);
      if(old.trip?.species===species&&!old.trip.delivered)old.trip=null;
    }
    if(next)next.pens.push(species);
    return Boolean(old||next);
  }
  function keeperTrip(world,worker,species) {
    const from=placement(world,"feedStore")??entry(world);
    const rule=speciesInfo[species];
    const to=placement(world,rule.needs[2])??placement(world,rule.pen);
    if(!to)return null;
    const origin={x:from.x+(worker.id%3-1)*.52,z:from.z+1.35};
    return {species,start:world.clock,seconds:Math.max(3,Math.ceil(between(origin,to)/3)),
      from:origin,to:{x:to.x,z:to.z},delivered:false};
  }
  function advanceStaff(world,events) {
    world.staff=world.staff.filter(worker=>{
      if(world.clock<worker.nextPay)return true;
      if(world.cash<keeperWage){
        events.push("Pfleger "+worker.id+" hat aufgehört. Sein Gehalt fehlt.");
        return false;
      }
      world.cash-=keeperWage;
      world.expenses.wages+=keeperWage;
      worker.nextPay=world.clock+upkeepPeriod;
      return true;
    });
    for(const worker of world.staff){
      const trip=worker.trip;
      if(trip){
        const age=world.clock-trip.start;
        if(!trip.delivered&&age>=trip.seconds){
          trip.delivered=true;
          if(worker.pens.includes(trip.species)&&herd(world,trip.species).feed<90&&!feed(world,trip.species,true))
            events.push("Pfleger "+worker.id+" braucht Geld für neues Futter.");
        }
        if(age>=2*trip.seconds)worker.trip=null;
        else continue;
      }
      const available=worker.pens.filter(id=>herd(world,id).feed<=65&&
        (world.stock>0||world.cash>=speciesInfo[id].feed));
      available.sort((a,b)=>herd(world,a).feed-herd(world,b).feed);
      if(available.length)worker.trip=keeperTrip(world,worker,available[0]);
    }
  }
  function payCosts(world,events) {
    const maintenance=world.admittedVisitors&&world.buildings.gate?6+Math.floor(world.roads.length/4)+
      Number(Boolean(world.buildings.snack))*3+Number(Boolean(world.buildings.souvenir))*3:0;
    const paid=Math.min(world.cash,maintenance);
    world.cash-=paid;
    world.expenses.park+=paid;
    if(paid<maintenance)events.push("Die Parkkasse reicht gerade nicht für den Unterhalt.");
  }
  function canWalkVisitor(world, point) {
    const e=entry(world),net=navigation(world);
    if (between(e,point)<=1.58) return true;
    if(net.gate?.distance<=2.25 && project(point,[[e.x,e.z],[net.gate.x,net.gate.z]]).distance<=1.05)return true;
    return (nearestRoad(point,net.active)?.distance ?? Infinity)<=1.52;
  }
  function rallySpot(world,point,range=1.95,includeStamped=false){
    if(!world.buildings.gate)return null;
    let closest=null;
    for(const [species,route] of Object.entries(navigation(world).routes)){
      if((!includeStamped&&world.stamps.includes(species))||!herd(world,species).admitted)continue;
      const [x,z]=route[(route.length-1)/2];
      const distance=between(point,{x,z});
      if(distance<=range&&(!closest||distance<closest.distance))closest={species,x,z,distance};
    }
    return closest;
  }
  function stampDino(world,position){
    if(!canWalkVisitor(world,position))return null;
    const spot=rallySpot(world,position);
    if(!spot)return null;
    world.stamps.push(spot.species);
    const prize=world.stamps.length===rallyTarget;
    if(prize)world.souvenirs[rallyPrize]=1;
    return {name:speciesInfo[spot.species].name,prize};
  }
  const itineraryCache=new WeakMap();
  const visitorNeed=visitor=>Math.floor(visitor.id/3)%2===0?"bench":"snack";
  function visitorItinerary(world,visitor){
    const net=navigation(world);
    let cached=itineraryCache.get(world);
    if(cached?.net!==net||cached.decorations!==world.decorations.length){
      cached={net,decorations:world.decorations.length,plans:new Map()};
      itineraryCache.set(world,cached);
    }
    const species=visitor.species??(visitor.stego?"stego":"tric"),need=visitorNeed(visitor);
    const key=species+":"+need;
    if(cached.plans.has(key))return cached.plans.get(key);
    const direct=net.routes[species];
    if(!direct)return null;
    let route=direct,stop=null;
    const reachableSnack=net.shopAccess.snack;
    if(need==="snack"&&reachableSnack){
      const {access,site,route:toShop}=reachableSnack;
      let hit=nearestRoad(access,segments(direct));
      if(hit.distance>1e-5&&toShop.length){
        const outward=direct.slice(0,(direct.length+1)/2);
        const betweenStops=visitLeg(direct,toShop);
        const fromShop=toShop.slice((toShop.length+1)/2);
        route=[...outward,...betweenStops.slice(1),...fromShop];
        const node=outward.length+betweenStops.length-2;
        hit={...access,index:node,t:0};
      }
      stop={kind:need,x:access.x,z:access.z,index:hit.index,t:hit.t,
        heading:Math.atan2(site.x-access.x,site.z-access.z)};
    }
    if(need==="bench"){
      const pieces=segments(route);
      const bench=world.decorations.find(prop=>prop.kind==="bench"&&nearestRoad(prop,pieces).distance<=2.9);
      if(bench)stop={kind:need,...nearestRoad(bench,pieces),x:bench.x,z:bench.z,heading:Math.PI};
    }
    const at=hit=>25*(hit.index+hit.t)/(route.length-1);
    if(stop)stop.at=at(stop);
    const shopping={};
    for(const [id,{access}] of Object.entries(net.shopAccess)){
      const hit=nearestRoad(access,segments(route));
      if(hit.distance<=1e-5)shopping[id]=at(hit);
    }
    const plan={route,stop,shopping};
    cached.plans.set(key,plan);
    return plan;
  }
  function visitorTravelAge(plan,age){
    return age-(plan.stop?Math.min(3,Math.max(0,age-plan.stop.at)):0);
  }
  function visitorPose(world,visitor,time){
    const plan=visitorItinerary(world,visitor);
    if(!plan)return null;
    const {route,stop}=plan;
    const age=Math.max(0,time-visitor.entered),progress=visitorTravelAge(plan,age)/25*(route.length-1);
    if(stop&&age>=stop.at&&age<stop.at+3)
      return {x:stop.x,z:stop.z,heading:stop.heading,age,seated:stop.kind==="bench",stopped:true};
    const index=Math.min(route.length-2,Math.floor(progress)),t=Math.min(1,progress-index);
    const a=route[index],b=route[index+1],lane=(visitor.id%3-1)*.52;
    const heading=Math.atan2(b[0]-a[0],b[1]-a[1]);
    return {x:a[0]+(b[0]-a[0])*t+Math.cos(heading)*lane,
      z:a[1]+(b[1]-a[1])*t-Math.sin(heading)*lane,heading,age};
  }
  function guestShop(world, position) {
    let nearest, limit=3.35;
    for(const [key,{site,access}] of Object.entries(navigation(world).shopAccess)){
      const distance=between(position,site);
      if(distance<=limit&&canInteract(position,access)){
        nearest=key;
        limit=distance;
      }
    }
    return nearest;
  }
  function wildPhotoSpecies(world) {
    const id=world.area==="cave"?"tric":world.area==="grove"?"stego":region(world.area)?.species;
    if(!id)return null;
    const animal=herd(world,id), rule=speciesInfo[id];
    return animal.notes>0&&rule.notes.slice(0,animal.notes).some(note=>between(note,world.caveRanger)<=4.5)?id:null;
  }
  function savePhoto(world,id,source,image) {
    if(!Object.hasOwn(speciesInfo,id)||!["wild","park"].includes(source)||
       typeof image!=="string"||image.length>40000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(image))return false;
    const allowed=source==="wild"?wildPhotoSpecies(world)===id:herd(world,id).admitted;
    if(!allowed)return false;
    world.photos[id]={...world.photos[id],[source]:image};
    return true;
  }
  function claimPhotoJob(world,id){
    if(world.area!=="park"||!Object.hasOwn(speciesInfo,id)||world.photoJobs[id]||!world.photos[id]?.park)return false;
    world.photoJobs[id]=true;
    world.cash+=photoPayment;
    world.photoIncome+=photoPayment;
    return true;
  }
  function galleryNear(world,point){
    const deck=placement(world,"deck");
    const access=deck&&nearestRoad(deck,navigation(world).active);
    return Boolean(access&&access.distance<=3.35&&canInteract(point,access)&&Object.keys(world.photos).length);
  }
  function shopItems(world,key){
    const fixed=shops[key]?.items??[];
    if(key!=="souvenir")return fixed;
    const cards=[];
    for(const [id,rule] of Object.entries(speciesInfo)){
      const photo=world.photos[id]?.park??world.photos[id]?.wild;
      if(photo)cards.push({name:rule.name+"-Fotokarte",price:5,photo});
    }
    return [...fixed,...cards];
  }
  function guestPurchase(world, visit, key, index) {
    const item = shopItems(world,key)[index];
    if (!item || guestShop(world,visit.position)!==key || visit.wallet < item.price) return false;
    visit.wallet -= item.price;
    if (key === "souvenir") world.souvenirs[item.name] = (world.souvenirs[item.name] || 0) + 1;
    if(item.photo){
      world.shopIncome+=item.price;
      world.cash+=item.price;
    }
    return item.name;
  }
  function visitLeg(from,to) {
    const a=from.slice(0,(from.length+1)/2),b=to.slice(0,(to.length+1)/2);
    let common=0;
    while(common<Math.min(a.length,b.length)&&a[common][0]===b[common][0]&&a[common][1]===b[common][1])common++;
    return [...a.slice(common).reverse(),a[common-1],...b.slice(common)];
  }
  function toggleGuideStop(world,id) {
    if(world.area!=="park"||world.guided.started!==null||!Object.hasOwn(speciesInfo,id)||!herd(world,id).admitted)return false;
    const pins=world.guided.pins;
    if(pins.includes(id))world.guided.pins=pins.filter(pin=>pin!==id);
    else if(pins.length<3)pins.push(id);
    else return false;
    return true;
  }
  function guidedRoute(world) {
    const net=navigation(world),start=net.attractions.rangerStation;
    if(!world.buildings.gate||!start||world.guided.pins.length<2)return [];
    const through=world.guided.pins.map(id=>net.routes[id]);
    if(through.some(route=>!route))return [];
    const stops=[start,...through,start],result=[];
    for(let i=1;i<stops.length;i++)result.push(...visitLeg(stops[i-1],stops[i]).slice(i===1?0:1));
    return result;
  }
  function startGuided(world) {
    if(world.area!=="park"||world.tours.started!==null||world.guided.started!==null||!guidedRoute(world).length)return false;
    world.guided.started=world.clock;
    return true;
  }
  function railRoute(world) {
    const {railHome,railStop}=navigation(world).attractions;
    return railHome&&railStop&&world.buildings.gate?visitLeg(railHome,railStop):[];
  }
  function railNear(world,point) {
    const route=railRoute(world);
    if(route.length<2)return null;
    const [x,z]=route[0],[endX,endZ]=route.at(-1);
    if(between(point,{x,z})<=3.6)return route;
    if(between(point,{x:endX,z:endZ})<=3.6)return route.slice().reverse();
    return null;
  }
  function boardTrain(world,visit,time) {
    const route=!visit.train&&railNear(world,visit.position);
    if(!route||visit.wallet<railFare)return false;
    visit.wallet-=railFare;
    visit.train={route,start:time};
    world.rail.rides++;
    world.rail.income+=railFare;
    world.cash+=railFare;
    return true;
  }
  function routePosition(route,progress){
    const lengths=route.slice(1).map((b,i)=>Math.hypot(b[0]-route[i][0],b[1]-route[i][1]));
    let distance=Math.min(1,Math.max(0,progress))*lengths.reduce((sum,length)=>sum+length,0),i=0;
    while(i<lengths.length-1&&distance>lengths[i])distance-=lengths[i++];
    const a=route[i],b=route[i+1],step=distance/(lengths[i]||1);
    return {x:a[0]+(b[0]-a[0])*step,z:a[1]+(b[1]-a[1])*step,heading:Math.atan2(b[0]-a[0],b[1]-a[1])};
  }
  function tourStatus(world) {
    if(!world.iguano.admitted)return "Nimm zuerst Iguanodons im Park auf.";
    const platform=placement(world,"riverView");
    if(!platform)return "Baue den Ufer-Aussichtssteg.";
    if(boxDistance(platform,placement(world,"iguanoFence"))>4.5)return "Setze den Aussichtssteg näher ans Gehege.";
    if(!world.buildings.gate||!navigation(world).tour.length)return "Verbinde den Aussichtssteg mit dem Parkeingang.";
    if(world.iguano.feed<(world.tours.started===null?48:25))return "Fülle erst das Blätterbeet auf.";
    return "";
  }
  function startTour(world) {
    if(world.area!=="park"||world.guided.started!==null||world.tours.started!==null||tourStatus(world))return false;
    world.tours.started=world.clock;
    return true;
  }
  function advance(world, seconds = 1) {
    const events=[];
    const net=navigation(world);
    const open=Object.keys(speciesInfo).filter(id=>herd(world,id).admitted&&net.routes[id]);
    for(let second=0;second<seconds;second++){
      world.clock++;
      for(const [id,rule] of Object.entries(speciesInfo)){
        const animals=herd(world,id);
        if(!animals.admitted)continue;
        if(world.clock%2===0){
          animals.feed=Math.max(0,animals.feed-2);
          if(animals.feed===32)events.push(rule.name+" · Der Futtervorrat wird knapp.");
        }
        if(!animals.young&&animals.feed>=45&&++animals.care>=rule.care){
          animals.young=true;
          events.push("Ein "+rule.name+" ist geschlüpft!");
        }
      }
      if(world.clock%upkeepPeriod===0)payCosts(world,events);
      if(world.buildings.garden&&world.clock>=world.garden.next&&world.stock<stockLimit){
        world.stock++;
        world.garden.harvest++;
        world.garden.next=world.clock+growthTime;
        if(world.garden.harvest===1)events.push("Die Gärtnerei hat die erste Portion fürs Futterlager geerntet.");
      }
      if(world.staff.length)advanceStaff(world,events);
      if(world.guided.started!==null){
        if(!guidedRoute(world).length){
          world.guided.started=null;
          events.push("Der Rundgang braucht freie Wege zu allen Haltepunkten.");
        }else if(world.clock-world.guided.started>=guidedDuration){
          world.guided.started=null;
          world.guided.completed++;
          const revenue=18*world.guided.pins.length;
          world.guided.income+=revenue;
          world.cash+=revenue;
          events.push("Rundgang abgeschlossen. +"+revenue+" €");
        }
      }
      if(world.tours.started!==null){
        const blocked=tourStatus(world);
        if(blocked){
          world.tours.started=null;
          events.push("Führung abgebrochen. "+blocked);
        }else if(world.clock-world.tours.started>=tourDuration){
          world.tours.started=null;
          world.tours.completed++;
          world.tours.income+=tourRevenue;
          world.cash+=tourRevenue;
          events.push("Führung abgeschlossen. +"+tourRevenue+" €");
        }
      }
      for(const visitor of world.visitors){
        const plan=visitorItinerary(world,visitor);
        if(!plan)continue;
        const age=world.clock-visitor.entered,travelAge=visitorTravelAge(plan,age);
        const previous=visitorTravelAge(plan,age-1);
        const reached=time=>time===0?age===1:time!==undefined&&previous<time&&travelAge>=time;
        const need=visitorNeed(visitor),stop=plan.stop;
        const met=Boolean(stop);
        const feedbackDue=met?Math.ceil(stop.at||1):15;
        if(age===feedbackDue&&visitor.reaction?.at===undefined){
          visitor.reaction={need,met,at:world.clock};
          world.feedback.push(visitor.reaction);
          if(world.feedback.length>12)world.feedback.shift();
          if(met){
            world.visitorTips+=2;
            world.cash+=2;
          }
        }
        let sale=0;
        const snackTime=stop?.kind==="snack"?stop.at:plan.shopping.snack;
        if(reached(snackTime)&&(need==="snack"||visitor.id%2===0)&&!visitor.boughtSnack){visitor.boughtSnack=true;sale+=4;}
        if(reached(plan.shopping.souvenir)&&visitor.id%3===0&&!visitor.boughtSouvenir){visitor.boughtSouvenir=true;sale+=8;}
        world.shopIncome+=sale;
        world.cash+=sale;
      }
      world.visitors=world.visitors.filter(v=>world.clock-v.entered<(visitorItinerary(world,v)?.stop?28:25));
      if(world.buildings.gate&&open.length&&world.clock>=world.nextVisit){
        world.nextVisit=world.clock+Math.max(1,4-open.length);
        if(world.visitors.length<8+3*open.length+(world.buildings.deck?3:0)){
          const id=++world.admittedVisitors,species=open[(id-1)%open.length];
          world.visitors.push({id,entered:world.clock,species,stego:species==="stego"});
          const ticketPrice=baseTicketPrice+Math.max(0,open.length-2);
          world.income+=ticketPrice;
          world.cash+=ticketPrice;
          if(id===1)events.push("Die ersten Besucher sind da! +"+ticketPrice+" € Eintritt");
        }
      }
    }
    return [...new Set(events)];
  }
  const api = { sites, deepAreas, speciesInfo, animalArea, riverFord, canWalkRiver, tourDuration, tourRevenue, guidedDuration, guidedRoute, startGuided, toggleGuideStop, railFare, railTime, railRoute, railNear, boardTrain, routePosition, tourStatus, startTour, herd, keeperWage, keeperCapacity, upkeepPeriod, bulkSize, bulkPrice, stockLimit, growthTime, canBuyStock, buyStock, hireKeeper, releaseKeeper, keeperFor, assignKeeper, navigation, observations, stegoNotes, fernTrail, visitorRoute, guestRoute, visitorEntry, visitorPose, visitorWishes, rallySpot, stampDino, wildPhotoSpecies, savePhoto, galleryNear, shopItems, claimPhotoJob, photoPayment, rallyTarget, rallyPrize, entry, parkRoads, nearestRoad, roadDistance, roadPrice, roadError, roadProblem, snapRoadPoint, buildRoad, removeRoad, shops, canWalkVisitor, guestShop, guestPurchase, buildings, essentials, stegoEssentials, planBounds, habitatKeys, fixedSites, decor, parkGoals, placement, positionInPen, fixtures, isPlaceable, mapFootprint, placementError, canBuild, claimGoal, exploring, expedition, countDinos, newWorld, load, save, removeWorld, objective,
    interact, canInteract, between, unlocked, build, ready, admit, feed, advance };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.DinoWorld = api;
})(globalThis);
