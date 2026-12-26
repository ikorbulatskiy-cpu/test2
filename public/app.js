const API_BASE = "https://galaxy-web-production-c1446ff2.up.railway.app";\nconst $ = (selector) => document.querySelector(selector);
const auth = $("#auth"), world = $("#world"), registerForm = $("#register-form"), loginForm = $("#login-form");
const messageBox = $("#auth-message");
let character = null, sessionToken = null, socket = null, position = { x: 50, y: 58 }, players = new Map();

function showMessage(text, error = true) { messageBox.textContent = text; messageBox.style.color = error ? "#ffb7a8" : "#9de2a0"; }
function setAuthMode(login) {
  registerForm.hidden = login; loginForm.hidden = !login;
  $("#auth-title").textContent = login ? "Войти в игру" : "Создать персонажа";
  $("#switch-auth").textContent = login ? "Нет персонажа? Создать" : "Уже есть персонаж? Войти";
  showMessage("");
}
$("#switch-auth").addEventListener("click", () => setAuthMode(!loginForm.hidden));

async function request(path, data) {
  const response = await fetch(API_BASE + path, { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(data) });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || "Ошибка сервера");
  return result;
}
registerForm.addEventListener("submit", async (event) => {
  event.preventDefault(); showMessage("Создаём персонажа…", false);
  try {
    const result = await request("/api/characters", { nickname:$("#nickname").value.trim(), gender:$("#gender").value, look:Number($("#look").value) });
    localStorage.setItem("galaxy-recovery-code", result.recoveryCode);
    character = result.character;
    showRecovery(result.recoveryCode);
    enterWorld();
  } catch (error) { showMessage(error.message); }
});
loginForm.addEventListener("submit", async (event) => {
  event.preventDefault(); showMessage("Проверяем код…", false);
  try {
    const result = await request("/api/login", { recoveryCode:$("#recovery").value.trim() });
    character = result.character; sessionToken = result.sessionToken; enterWorld();
  } catch (error) { showMessage(error.message); }
});
function showRecovery(code) {
  const note = document.createElement("div"); note.className = "recovery-note";
  note.textContent = "Код восстановления: " + code + " · Сохраните его, он нужен для повторного входа.";
  note.style.cssText = "padding:12px;margin:12px 0;background:#263d30;border:1px solid #379c41;border-radius:8px;text-align:center;overflow-wrap:anywhere;font-size:13px";
  registerForm.after(note);
}
function enterWorld() {
  auth.hidden = true; world.hidden = false;
  renderPlayers();
  if (typeof window.io !== "function") { $("#connection").textContent = "Сервер чата недоступен"; return; }
  socket = window.io(API_BASE, { auth: { token: sessionToken } });
  socket.on("connect", () => { $("#connection").textContent = "В сети"; socket.emit("player:join"); });\n  socket.on("connect_error", error => { $("#connection").textContent = error.message || "Ошибка входа"; });
  socket.on("disconnect", () => $("#connection").textContent = "Нет соединения");
  socket.on("room:state", (state) => { players = new Map(state.players.map(p => [p.id,p])); $("#online-count").textContent = players.size + " онлайн"; renderPlayers(); });
  socket.on("player:joined", p => { players.set(p.id,p); renderPlayers(); $("#online-count").textContent = players.size + " онлайн"; });
  socket.on("player:moved", p => { players.set(p.id,p); renderPlayers(); });
  socket.on("player:left", id => { players.delete(id); renderPlayers(); $("#online-count").textContent = players.size + " онлайн"; });
  socket.on("chat:message", addMessage);
  $("#world-scene").addEventListener("click", (event) => { if(event.target.closest(".mobile-pad")) return; const rect=event.currentTarget.getBoundingClientRect(); moveTo(Math.round((event.clientX-rect.left)/rect.width*100),Math.round((event.clientY-rect.top)/rect.height*100)); });
  document.querySelectorAll("[data-move]").forEach(button => button.addEventListener("click", () => { const d=button.dataset.move; moveTo(position.x+(d==="left"?-5:d==="right"?5:0),position.y+(d==="up"?-5:d==="down"?5:0)); }));
  $("#chat-form").addEventListener("submit", event => { event.preventDefault(); const input=$("#chat-input"), text=input.value.trim(); if(text && socket?.connected){socket.emit("chat:send",text);input.value="";} });
  $("#leave").addEventListener("click", () => { socket?.disconnect(); world.hidden=true; auth.hidden=false; setAuthMode(true); });
  updateClock(); setInterval(updateClock,30000);
}
function moveTo(x,y){position={x:Math.max(5,Math.min(95,x)),y:Math.max(18,Math.min(88,y))};const p={id:character.id,nickname:character.nickname,gender:character.gender,...position};players.set(character.id,p);renderPlayers();socket?.emit("player:move",position);}
function renderPlayers(){const root=$("#players");root.replaceChildren();for(const p of players.values()){const el=document.createElement("div");el.className="player "+(p.gender==="female"?"female":"");el.style.left=p.x+"%";el.style.top=p.y+"%";const avatar=document.createElement("span");avatar.className="avatar";const name=document.createElement("span");name.className="player-name";name.textContent=p.nickname;el.append(avatar,name);root.append(el);}}
function addMessage(data){const row=document.createElement("p");row.className="chat-message";const time=document.createElement("time");time.textContent=new Date(data.at).toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"});const name=document.createElement("strong");name.textContent=data.nickname;const body=document.createElement("span");body.textContent=data.text;row.append(time,name,body);const box=$("#messages");box.append(row);box.scrollTop=box.scrollHeight;}
function updateClock(){$("#clock").textContent=new Date().toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"});}
