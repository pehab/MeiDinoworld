"use strict";

const {execFileSync}=require("node:child_process");
const {playthrough}=require("./playthrough.cjs");
const pkg="de.meiapps.meidinoworld";
const adb=(...args)=>execFileSync("adb",args,{encoding:"utf8"}).trim();
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));

async function target() {
  adb("shell","am","start","-W","-n",pkg+"/.MainActivity");
  for (let attempt=0;attempt<35;attempt++) {
    await wait(400);
    try {
      const pid=adb("shell","pidof",pkg).split(" ")[0];
      adb("forward","tcp:9222","localabstract:webview_devtools_remote_"+pid);
      const response=await fetch("http://127.0.0.1:9222/json/list");
      const list=await response.json();
      const page=list.find(item=>item.url.startsWith("https://play.meidinoworld.app/"));
      if(page)return page.webSocketDebuggerUrl;
    } catch { }
  }
  throw new Error("Android WebView DevTools target unavailable");
}

async function withPage(callback) {
  const address=await target();
  const socket=new WebSocket(address);
  try {
    await new Promise((resolve,reject) => {
      socket.addEventListener("open",resolve,{once:true});
      socket.addEventListener("error",reject,{once:true});
    });
    let sequence=0;
    async function evaluate(expression) {
      const command=++sequence;
      return new Promise((resolve,reject)=>{
        const timeout=setTimeout(()=>reject(new Error("WebView test command timed out")),540000);
        function receive(event){
          const message=JSON.parse(event.data);
          if(message.id!==command)return;
          clearTimeout(timeout);
          socket.removeEventListener("message",receive);
          if(message.error||message.result?.exceptionDetails) {
            reject(new Error(JSON.stringify(message.error||message.result.exceptionDetails)));
          } else resolve(message.result.result.value);
        }
        socket.addEventListener("message",receive);
        socket.send(JSON.stringify({id:command,method:"Runtime.evaluate",params:{expression,awaitPromise:true,returnByValue:true}}));
      });
    }
    return await callback(evaluate);
  } finally { socket.close(); }
}

async function main() {
  const result=await withPage(evaluate=>evaluate("(" + playthrough.toString() + ")()"));
  console.log("Android playthrough passed:",result);
  adb("shell","am","force-stop",pkg);
  const reopened=await withPage(evaluate=>evaluate(`(async () => {
    const until = performance.now() + 12000;
    while ((typeof renderer === "undefined" || !renderer) && performance.now() < until)
      await new Promise(resolve => setTimeout(resolve,50));
    const saves=World.load(saveStorage).worlds;
    const park=saves.find(save=>save.name==="Farnwald");
    return saves.length===2 && park?.young===true && park.stego.young===true && park.souvenirs["Dino-Postkarte"]===1 && World.placement(park,"fence").width===18 && park.decorations.length===1 && park.roads.length===5 && park.ankylo.notes===3 && park.para.notes===3 &&
      park.iguano.admitted && park.tours.completed===1 && park.tours.income===24 &&
      park.buildings.feedStore && park.garden.harvest>0 && park.brachio.notes===3 && park.guided.completed===1 && park.rail.rides===1 && park.staff[0]?.pens.length===2 && park.stamps.length===3 &&
      park.photos.tric.wild.startsWith("data:image/jpeg")&&park.photos.tric.park.startsWith("data:image/jpeg")&&
      park.photoIncome===World.photoPayment&&park.souvenirs["Triceratops-Fotokarte"]===1&&park.souvenirs[World.rallyPrize]===1 && saves.every(save=>save.name!=="Löschprobe");
  })()`));
  if(!reopened)throw new Error("Android saves were lost after restarting the app");
}

main().catch(error=>{console.error(error);process.exitCode=1;});
