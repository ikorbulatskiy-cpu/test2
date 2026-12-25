"use strict";

const $ = selector => document.querySelector(selector);
const authView = $("#auth"), gameView = $("#game"), authError = $("#authError");
const createForm = $("#createForm"), recoverForm = $("#recoverForm");
const dialog = $("#recoveryDialog");
let character = null, token = null, socket = null, players = new Map();
let target = null, keys = new Set(), lastFrame = 0, lastMoveSentAt = 0;
const canvas = $("#world"), ctx = canvas.getContext("2d");
const WORLD = { width: 1800, height: 1100 };
const gameWorld = new GPTWorldEngine.WorldState();
const galaxyCommands = new GPTWorldEngine.GalaxyCommandAdapter(gameWorld);
const spriteAssets = new GPTWorldEngine.SpriteAssetRegistry();
const planetRenderer = new GPTWorldEngine.PlanetRenderer(ctx, (context, object, layers, phase, visual) => {
  if (gameWorld.characters.has(String(object.id))) {
    const characterLayers = visual?.baseLayers?.length ? visual.baseLayers : object.appearance?.renderLayers;
    if (Array.isArray(characterLayers) && characterLayers.length) spriteAssets.drawLayers(context, characterLayers, object, phase);
    else if (phase === 0) drawPlayer(object, String(object.id) === String(character?.id));
    return;
  }
  spriteAssets.drawLayers(context, layers, object, phase);
});
function addWorldCharacter(data) {
  const player = new GPTWorldEngine.WorldObject({ id: data.id, x: data.x, y: data.y, layers: [] });
  player.nickname = data.nickname;
  player.appearance = data.appearance || {};
  player.targetX = data.x;
  player.targetY = data.y;
  gameWorld.characters.set(String(data.id), player);
  players.set(String(data.id), player);
  return player;
}
const COLORS = ["#f1c7a5","#d99b73","#a96845","#75452f"];

function setTab(tab) {
  document.querySelectorAll(".tab").forEach(button => button.classList.toggle("active", button.dataset.tab === tab));
  createForm.classList.toggle("hidden", tab !== "create");
  recoverForm.classList.toggle("hidden", tab !== "recover");
  authError.textContent = "";
}
document.querySelectorAll(".tab").forEach(button => button.addEventListener("click", () => setTab(button.dataset.tab)));
$("#headAsset").addEventListener("change", event => { $("#headAssetPreview").src = `/assets/galaxy/hb/${event.target.value}.webp`; });
$("#clothingAsset").addEventListener("change", event => { $("#clothingAssetPreview").src = `/assets/galaxy/hb/${event.target.value}.webp`; });
async function showGame() {
  authView.classList.add("hidden"); gameView.classList.remove("hidden");
  resizeCanvas();
  await loadWorldSnapshot();
  connectWorld(); loadChat(); requestAnimationFrame(frame);
}
function showAuth() {
  if (socket) socket.disconnect();
  socket = null; players.clear(); character = null; token = null;
  gameView.classList.add("hidden"); authView.classList.remove("hidden");
  localStorage.removeItem("gpt-session");
}
function saveSession(data) {
  character = data.character; token = data.token;
  localStorage.setItem("gpt-session", JSON.stringify({character,token}));
}
async function api(url, body) {
  const response = await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Ошибка запроса");
  return data;
}
createForm.addEventListener("submit", async event => {
  event.preventDefault(); authError.textContent = "Создаём персонажа...";
  const gender = document.querySelector('input[name="gender"]:checked').value;
  try {
    const data = await api("/api/characters", {
      nickname:$("#nickname").value, gender,
      appearance:{skin:COLORS[0],hair:$("#hair").value,hairColor:"#392b35",outfit:$("#outfit").value,headAsset:$("#headAsset").value,clothingAsset:$("#clothingAsset").value}
    });
    saveSession(data);
    $("#newRecoveryCode").textContent = data.recoveryCode;
    dialog.showModal();
  } catch(error) { authError.textContent = error.message; }
});
recoverForm.addEventListener("submit", async event => {
  event.preventDefault(); authError.textContent = "Проверяем код...";
  try {
    const data = await api("/api/characters/recover",{recoveryCode:$("#recoveryCode").value});
    saveSession(data); showGame();
  } catch(error) { authError.textContent = error.message; }
});
$("#copyCode").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText($("#newRecoveryCode").textContent); $("#copyCode").textContent = "Скопировано"; }
  catch { $("#copyCode").textContent = "Выделите и скопируйте код"; }
});
$("#enterWorld").addEventListener("click", () => { dialog.close(); showGame(); });
$("#logout").addEventListener("click", showAuth);

function connectWorld() {
  socket = io({auth:{token}});
  socket.on("connect_error", error => { $("#onlineCount").textContent = "нет связи"; console.warn(error.message); });
  socket.on("world:init", data => {
    players.clear();
    gameWorld.characters.clear();
    data.players.forEach(addWorldCharacter);
    if (!players.has(String(character.id))) addWorldCharacter(character);
    if (data.world) { WORLD.width = data.world.width; WORLD.height = data.world.height; }
  });
  socket.on("player:joined", addWorldCharacter);
  socket.on("player:left", p => {
    players.delete(String(p.id));
    gameWorld.characters.delete(String(p.id));
  });
  socket.on("player:moved", p => { const player=players.get(String(p.id)); if(player){player.targetX=p.x;player.targetY=p.y;} });
  socket.on("world:definition", definition => {
    if (!definition || definition.id === undefined || definition.id === null || !definition.payload) return;
    gameWorld.setDefinition(definition.definition_kind, String(definition.id), definition.payload);
  });
  socket.on("world:command", packet => {
    if (packet && typeof packet.command === "string" && Array.isArray(packet.fields)) {
      galaxyCommands.apply(packet.command, packet.fields);
    }
  });
  socket.on("world:online", count => $("#onlineCount").textContent = count);
  socket.on("chat:message", appendMessage);
}
async function loadWorldSnapshot() {
  try {
    const response = await fetch("/api/world/starter");
    if (!response.ok) throw new Error("world_load_failed");
    const snapshot = await response.json();
    gameWorld.loadSnapshot(snapshot);

  } catch (error) {
    console.warn("world_snapshot_unavailable", error.message);
  }
}
async function loadChat() {
  try {
    const response=await fetch("/api/chat/starter"); const data=await response.json();
    $("#chatMessages").replaceChildren(); data.messages.forEach(appendMessage);
  } catch {}
}
function appendMessage(message) {
  const row=document.createElement("div"); row.className="chat-line";
  const name=document.createElement("strong"); name.textContent=message.nickname;
  const text=document.createElement("span"); text.textContent=message.message;
  row.append(name,text); $("#chatMessages").append(row);
  $("#chatMessages").scrollTop=$("#chatMessages").scrollHeight;
}
$("#chatForm").addEventListener("submit",event=>{
  event.preventDefault(); const input=$("#chatInput"); const message=input.value.trim();
  if(message && socket?.connected) socket.emit("chat:send",{message});
  input.value=""; input.blur();
});
function resizeCanvas() {
  const rect=canvas.getBoundingClientRect(), dpr=Math.min(window.devicePixelRatio||1,2);
  canvas.width=Math.round(rect.width*dpr); canvas.height=Math.round(rect.height*dpr);
  ctx.setTransform(dpr,0,0,dpr,0,0);
}
window.addEventListener("resize",resizeCanvas);
canvas.addEventListener("pointerdown",event=>{
  const point=screenToWorld(event.clientX,event.clientY);
  target={x:point.x,y:point.y};
});
function viewportSize() {
  const rect = canvas.getBoundingClientRect();
  const viewWidth = Math.min(WORLD.width, Math.max(560, rect.width * 1.6));
  const viewHeight = Math.min(WORLD.height, viewWidth * rect.height / Math.max(1, rect.width));
  return { rect, viewWidth, viewHeight };
}
function screenToWorld(clientX,clientY) {
  const {rect,viewWidth,viewHeight}=viewportSize(), camera=cameraPosition(viewWidth,viewHeight);
  return {x:(clientX-rect.left)*viewWidth/rect.width+camera.x,y:(clientY-rect.top)*viewHeight/rect.height+camera.y};
}
window.addEventListener("keydown",event=>{ if(["INPUT","TEXTAREA"].includes(document.activeElement.tagName))return; if(["w","a","s","d","ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].includes(event.key)){keys.add(event.key.toLowerCase());event.preventDefault();}});
window.addEventListener("keyup",event=>keys.delete(event.key.toLowerCase()));
function cameraPosition(viewW,viewH) {
  const me=players.get(String(character?.id));
  const centerX=me?.x ?? WORLD.width/2, centerY=me?.y ?? WORLD.height/2;
  return {
    x:Math.max(0,Math.min(WORLD.width-viewW,centerX-viewW/2)),
    y:Math.max(0,Math.min(WORLD.height-viewH,centerY-viewH/2))
  };
}
function drawGround() {
  ctx.fillStyle="#a6c8b7";ctx.fillRect(0,0,WORLD.width,WORLD.height);
  ctx.fillStyle="#b9d1b7";
  for(let y=0;y<WORLD.height;y+=120)for(let x=0;x<WORLD.width;x+=120){ctx.fillRect(x+8,y+8,104,104);}
  ctx.fillStyle="#d8c99e";ctx.fillRect(0,490,WORLD.width,120);ctx.fillRect(840,0,120,WORLD.height);
  ctx.fillStyle="#c6b789";ctx.fillRect(0,540,WORLD.width,20);ctx.fillRect(890,0,20,WORLD.height);
  for(const [x,y] of [[250,230],[1480,260],[330,850],[1430,820],[1150,170],[610,930]]) {
    ctx.fillStyle="#5c987b";ctx.beginPath();ctx.arc(x,y,34,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#39785f";ctx.beginPath();ctx.arc(x-7,y-8,25,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#755c42";ctx.fillRect(x-5,y+22,10,25);
  }
}
function drawPlayer(p,isMe) {
  ctx.save();ctx.translate(p.x,p.y);
  ctx.fillStyle="#30435a55";ctx.beginPath();ctx.ellipse(0,22,17,7,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle=p.appearance?.outfit||"#547bd8";ctx.beginPath();ctx.roundRect(-12,0,24,27,7);ctx.fill();
  ctx.fillStyle=p.appearance?.skin||"#f1c7a5";ctx.beginPath();ctx.arc(0,-10,11,0,Math.PI*2);ctx.fill();
  ctx.fillStyle=p.appearance?.hairColor||"#392b35";
  if(p.appearance?.hair==="long"){ctx.beginPath();ctx.roundRect(-12,-22,24,36,9);ctx.fill();ctx.fillStyle=p.appearance?.skin||"#f1c7a5";ctx.beginPath();ctx.arc(0,-10,9,0,Math.PI*2);ctx.fill();}
  else if(p.appearance?.hair==="bob"){ctx.beginPath();ctx.arc(0,-12,12,Math.PI,Math.PI*2);ctx.lineTo(12,-2);ctx.lineTo(-12,-2);ctx.fill();}
  else {ctx.beginPath();ctx.arc(0,-15,11,Math.PI,Math.PI*2);ctx.fill();}
  ctx.fillStyle="#263248";ctx.font="12px system-ui";ctx.textAlign="center";ctx.fillText(p.nickname,0,43);
  if(isMe){ctx.strokeStyle="#fff";ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,4,19,0,Math.PI*2);ctx.stroke();}
  ctx.restore();
}
function frame(time) {
  if(!gameView.classList.contains("hidden")) requestAnimationFrame(frame);
  const dt=Math.min(0.05,(time-lastFrame)/1000||0);lastFrame=time;
  const me=players.get(String(character?.id));
  if(me) {
    let dx=0,dy=0;if(keys.has("w")||keys.has("arrowup"))dy--;if(keys.has("s")||keys.has("arrowdown"))dy++;if(keys.has("a")||keys.has("arrowleft"))dx--;if(keys.has("d")||keys.has("arrowright"))dx++;
    if(dx||dy){const len=Math.hypot(dx,dy);me.x+=dx/len*190*dt;me.y+=dy/len*190*dt;target=null;}
    else if(target){const vx=target.x-me.x,vy=target.y-me.y,dist=Math.hypot(vx,vy),step=190*dt;if(dist<step){me.x=target.x;me.y=target.y;target=null;}else{me.x+=vx/dist*step;me.y+=vy/dist*step;}}
    me.x=Math.max(24,Math.min(WORLD.width-24,me.x));me.y=Math.max(80,Math.min(WORLD.height-24,me.y));
    if((dx||dy||target) && time-lastMoveSentAt>=80 && socket?.connected){
      socket.emit("player:move",{x:Math.round(me.x),y:Math.round(me.y)});
      lastMoveSentAt=time;
    }
  }
  for(const p of players.values()){if(String(p.id)!==String(character?.id)){p.x+=(p.targetX-p.x)*Math.min(1,dt*10);p.y+=(p.targetY-p.y)*Math.min(1,dt*10);}}
  const {rect,viewWidth,viewHeight}=viewportSize();const dpr=Math.min(window.devicePixelRatio||1,2);
  const scale=rect.width/viewWidth;
  const camera=cameraPosition(viewWidth,viewHeight);ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.clearRect(0,0,rect.width,rect.height);ctx.save();ctx.scale(scale,scale);ctx.translate(-camera.x,-camera.y);
  planetRenderer.render(gameWorld);ctx.restore();
}
(async function restoreSession(){
  try{
    const saved=JSON.parse(localStorage.getItem("gpt-session")||"null");
    if(saved?.token&&saved?.character){character=saved.character;token=saved.token;showGame();}
  }catch{localStorage.removeItem("gpt-session");}
})();
