"use strict";

const $ = selector => document.querySelector(selector);
const authView = $("#auth"), gameView = $("#game"), authError = $("#authError");
const createForm = $("#createForm"), recoverForm = $("#recoverForm");
const dialog = $("#recoveryDialog");
let character = null, token = null, socket = null, players = new Map();
const renderedChatIds = new Set();
let target = null, keys = new Set(), lastFrame = 0, lastMoveSentAt = 0;
const canvas = $("#world"), ctx = canvas.getContext("2d");
const WORLD = { width: 1800, height: 1100 };
const gameWorld = new GPTWorldEngine.WorldState();
const galaxyCommands = new GPTWorldEngine.GalaxyCommandAdapter(gameWorld);
const spriteAssets = new GPTWorldEngine.SpriteAssetRegistry();
const planetRenderer = new GPTWorldEngine.PlanetRenderer(ctx, (context, object, layers, phase, visual) => {
  const galaxyVisual = object.galaxyVisual || visual?.galaxyVisual || null;
  if (galaxyVisual) spriteAssets.drawGalaxyVisual(context, object, galaxyVisual, phase);
});
function addWorldCharacter(data) {
  const player = new GPTWorldEngine.WorldObject({ id: data.id, x: data.x, y: data.y, layers: [] });
  player.nickname = data.nickname;
  let galaxyVisual = data.galaxyVisual && typeof data.galaxyVisual.kind === "string"
    ? data.galaxyVisual
    : null;
  const original = data.appearance && typeof data.appearance === "object" ? data.appearance : data;
  if (!galaxyVisual && typeof original.yw1 === "string") {
    try {
      galaxyVisual = GPTWorldEngine.buildGalaxyCharacterVisual(
        original.yw1,
        Number.isInteger(original.i) ? original.i : undefined,
        typeof original.l === "string" ? original.l : "",
        1,
        original
      );
    } catch (error) {
      console.warn("Original Galaxy character data was not renderable:", error.message);
    }
  }
  player.galaxyVisual = galaxyVisual;
  player.targetX = data.x;
  player.targetY = data.y;
  gameWorld.characters.set(String(data.id), player);
  players.set(String(data.id), player);
  return player;
}

function setTab(tab) {
  const home = tab === "home";
  $("#loginEmpty").classList.toggle("hidden", !home);
  $("#authFormPanel").classList.toggle("hidden", home);
  document.querySelectorAll(".tab").forEach(button => button.classList.toggle("active", button.dataset.tab === tab));
  createForm.classList.toggle("hidden", tab !== "create");
  recoverForm.classList.toggle("hidden", tab !== "recover");
  authError.textContent = "";
}
document.querySelectorAll(".tab").forEach(button => button.addEventListener("click", () => setTab(button.dataset.tab)));
$("#authBack").addEventListener("click", () => setTab("home"));
async function showGame() {
  authView.classList.add("hidden"); gameView.classList.remove("hidden");
  resizeCanvas();
  await loadWorldSnapshot();
  connectWorld(); loadChat(); requestAnimationFrame(frame);
}
function showAuth() {
  if (socket) socket.disconnect();
  socket = null; players.clear(); renderedChatIds.clear(); $("#chatMessages").replaceChildren(); character = null; token = null;
  gameView.classList.add("hidden"); authView.classList.remove("hidden");
  setTab("home");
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
      appearance:{}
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

$("#reconnecting_exit").addEventListener("click", showAuth);
$("#ab_back_button").addEventListener("click", showAuth);
const menuDialog = $("#planetMenuDialog");
const profileDialog = $("#profileDialog");
const avatarRenderCache = new Map();
const AVATAR_FALLBACK_URL = "/assets/galaxy-res/drawable-xhdpi-v4/default_userpic.png";

async function drawCharacterAvatar(canvas, appearance) {
  if (!canvas) return;
  const context = canvas.getContext("2d");
  const size = canvas.width;
  context.clearRect(0, 0, size, size);
  const fallback = () => {
    const image = new Image();
    image.onload = () => {
      context.clearRect(0, 0, size, size);
      const scale = Math.min(size / image.naturalWidth, size / image.naturalHeight);
      const width = image.naturalWidth * scale, height = image.naturalHeight * scale;
      context.drawImage(image, (size - width) / 2, (size - height) / 2, width, height);
    };
    image.src = AVATAR_FALLBACK_URL;
  };
  if (!appearance || typeof appearance.yw1 !== "string" || !appearance.yw1) { fallback(); return; }
  let visual;
  try {
    visual = GPTWorldEngine.buildGalaxyCharacterVisual(appearance.yw1, Number.isInteger(appearance.i) ? appearance.i : undefined, typeof appearance.l === "string" ? appearance.l : "", 1, appearance);
  } catch (error) {
    console.warn("Galaxy avatar data is incomplete:", error.message);
    fallback();
    return;
  }
  const key = JSON.stringify(appearance);
  const cached = avatarRenderCache.get(key);
  if (cached) { context.drawImage(cached, 0, 0, size, size); return; }
  const items = [];
  for (const group of visual.groups || []) {
    if (group.visible === false || (group.kind !== "e6" && group.kind !== "j41")) continue;
    for (const item of [...(group.auxiliaryImages || []), ...(group.images || [])]) {
      if (item?.assetPath) items.push({item, group});
    }
  }
  const paths = [...new Set(items.map(({item}) => item.assetPath))];
  await Promise.all(paths.map(path => spriteAssets.loadPath(path)));
  const bounds = [];
  for (const {item, group} of items) {
    const entry = spriteAssets.cache.get(item.assetPath);
    if (!entry?.loaded || entry.failed) continue;
    const rect = GPTWorldEngine.calculateI41DestinationRect(item.width || entry.image.naturalWidth, item.height || entry.image.naturalHeight, item.x, item.y, item.flags, visual.scale);
    if (!rect) continue;
    const x = rect.x + Number(group.offsetX || 0) * visual.scale;
    const y = rect.y + Number(group.offsetY || 0) * visual.scale;
    bounds.push({left:x, top:y, right:x+rect.width, bottom:y+rect.height});
  }
  if (!bounds.length) { fallback(); return; }
  const left = Math.min(...bounds.map(rect => rect.left));
  const top = Math.min(...bounds.map(rect => rect.top));
  const right = Math.max(...bounds.map(rect => rect.right));
  const bottom = Math.max(...bounds.map(rect => rect.bottom));
  const width = Math.max(1, right-left), height = Math.max(1, bottom-top);
  const fit = Math.min(size * 0.84 / width, size * 0.9 / height);
  const drawCanvas = document.createElement("canvas");
  drawCanvas.width = size; drawCanvas.height = size;
  const drawContext = drawCanvas.getContext("2d");
  drawContext.translate((size - width * fit) / (2 * fit) - left, (size - height * fit) / (2 * fit) - top);
  drawContext.scale(fit, fit);
  spriteAssets.drawGalaxyVisual(drawContext, {x:0, y:0}, visual, 0);
  avatarRenderCache.set(key, drawCanvas);
  context.clearRect(0, 0, size, size);
  context.drawImage(drawCanvas, 0, 0, size, size);
}
function fillProfile(target = character) {
  if (!target) return;
  const isSelf = String(target.id ?? "") === String(character?.id ?? "");
  $("#menuCharacterName").textContent = character?.nickname || "";
  if (isSelf) drawCharacterAvatar($("#menuCharacterAvatar"), character.appearance);
  drawCharacterAvatar($("#profileCharacterAvatar"), target.appearance);
  $("#profileCharacterName").textContent = target.nickname || "";
  const gender = target.gender === "female" ? "Девушка" : target.gender === "male" ? "Парень" : "";
  $("#profileCharacterGender").textContent = gender;
  $("#profileCharacterId").textContent = String(target.id ?? "");
  $("#profileCharacterDescription").textContent = "";
  $("#profileLogout").hidden = !isSelf;
}
function openCharacterProfile(target) {
  if (!target || !target.id || String(target.id) === String(character?.id)) return;
  fillProfile(target);
  if (!profileDialog.open) profileDialog.showModal();
}
$("#chatMessages").addEventListener("click", event => {
  const row = event.target.closest(".chat-line");
  if (!row || !event.target.closest(".chat-line-name, .chat-avatar")) return;
  let appearance = null;
  try { appearance = row.dataset.appearance ? JSON.parse(row.dataset.appearance) : null; } catch {}
  openCharacterProfile({
    id: row.dataset.characterId,
    nickname: row.dataset.nickname,
    gender: row.dataset.gender,
    appearance
  });
});
$("#ab_planet_menu").addEventListener("click", () => {
  fillProfile();
  if (!menuDialog.open) menuDialog.showModal();
});
$("#closePlanetMenu").addEventListener("click", () => menuDialog.close());
$("#openMyProfile").addEventListener("click", () => {
  menuDialog.close();
  fillProfile();
  profileDialog.showModal();
});
$("#closeProfile").addEventListener("click", () => profileDialog.close());
$("#menuLogout").addEventListener("click", () => { menuDialog.close(); showAuth(); });
$("#profileLogout").addEventListener("click", () => { profileDialog.close(); showAuth(); });





function connectWorld() {
  socket = io({auth:{token}});
  socket.on("connect", () => $("#reconnecting_panel").classList.add("hidden"));
  socket.on("disconnect", () => {
    $("#reconnecting_text").textContent = "Подключение...";
    $("#reconnecting_panel").classList.remove("hidden");
  });
  socket.on("connect_error", error => {
    $("#reconnecting_text").textContent = "Нет связи. Переподключение...";
    $("#reconnecting_panel").classList.remove("hidden");
    if (/авторизац|authentication|unauthorized/i.test(error.message || "")) {
      showAuth();
      authError.textContent = "Сессия истекла. Войдите по коду восстановления.";
    }
    console.warn(error.message);
  });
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
  socket.on("world:online", count => $("#ab_user_number").textContent = count);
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
    data.messages.forEach(appendMessage);
  } catch {}
}
const smilePanel = $("#panel_smile");
const smileGrid = $("#emoticons_grid");
const chatInput = $("#chatInput");
if (window.GalaxySmiles) GalaxySmiles.mount(smileGrid, chatInput);
$("#smile_button").addEventListener("click", () => {
  const opening = smilePanel.classList.contains("hidden");
  smilePanel.classList.toggle("hidden", !opening);
  smilePanel.setAttribute("aria-hidden", String(!opening));
  $("#smile_button").setAttribute("aria-expanded", String(opening));
});
document.addEventListener("pointerdown", event => {
  if (smilePanel.classList.contains("hidden")) return;
  if (smilePanel.contains(event.target) || $("#smile_button").contains(event.target)) return;
  smilePanel.classList.add("hidden");
  smilePanel.setAttribute("aria-hidden", "true");
  $("#smile_button").setAttribute("aria-expanded", "false");
});

function appendMessage(message) {
  const messageId = message.id === undefined || message.id === null ? null : String(message.id);
  if (messageId && renderedChatIds.has(messageId)) return;
  if (messageId) renderedChatIds.add(messageId);
  const row=document.createElement("article");
  if (messageId) row.dataset.messageId = messageId;
  const mine = String(message.character_id ?? "") === String(character?.id ?? "");
  row.className = "chat-line" + (mine ? " is-mine" : "");
  row.dataset.layout = mine ? "chat_mymessageview" : "chat_messageview";
  row.dataset.sourceLayout = mine ? "chat_mymessageview" : "chat_messageview";
  row.dataset.characterId = String(message.character_id ?? "");
  row.dataset.nickname = message.nickname || "";
  row.dataset.gender = message.gender || "";
  if (message.appearance && typeof message.appearance === "object") row.dataset.appearance = JSON.stringify(message.appearance);
  const head = document.createElement("div");
  head.className = "chat-line-head";
  head.dataset.layout = mine ? "chat_mymessageview_header" : "chat_messageview_header";
  const name = document.createElement("button");
  name.className = "chat-line-name";
  name.type = "button";
  name.textContent = message.nickname || "";
  const time = document.createElement("time");
  time.className = "chat-line-time";
  const stamp = message.createdAt || message.created_at;
  if (stamp) {
    const date = new Date(stamp);
    if (!Number.isNaN(date.getTime())) {
      time.dateTime = date.toISOString();
      time.textContent = date.toLocaleTimeString("ru-RU", {hour:"2-digit",minute:"2-digit"});
    }
  }
  head.append(name);
  if (time.textContent) head.append(time);
  const avatar = document.createElement("canvas");
  avatar.className = "chat-avatar";
  avatar.width = 80; avatar.height = 80;
  avatar.dataset.sourceViewId = "2131296761";
  avatar.setAttribute("aria-hidden", "true");
  drawCharacterAvatar(avatar, message.appearance);
  const bubble = document.createElement("div");
  bubble.className = "chat-line-bubble";
  bubble.dataset.drawable = mine ? "chat_mine_bubble" : "chat_other_bubble";
  if (window.GalaxySmiles) GalaxySmiles.render(bubble, message.message || "");
  else bubble.textContent = message.message || "";
  const content = document.createElement("div");
  content.className = "chat-content";
  content.append(head,bubble);
  row.append(avatar,content);
  const list = $("#chatMessages");
  if (messageId) {
    const next = [...list.children].find(node => node.dataset.messageId && BigInt(node.dataset.messageId) > BigInt(messageId));
    list.insertBefore(row, next || null);
  } else list.append(row);
  list.scrollTop = list.scrollHeight;
}
$("#bottom_line").addEventListener("submit",event=>{
  event.preventDefault(); const input=$("#chatInput"); const message=input.value.trim();
  if(message && socket?.connected) socket.emit("chat:send",{message});
  input.value=""; input.blur();
  $("#panel_smile").classList.add("hidden");
  $("#panel_smile").setAttribute("aria-hidden", "true");
  $("#smile_button").setAttribute("aria-expanded", "false");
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
