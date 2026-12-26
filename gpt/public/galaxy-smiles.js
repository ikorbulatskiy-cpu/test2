"use strict";

/* Galaxy 10.0.13: exact shortcode registry and original picker order. */
(() => {
  const entries = [[":fheart:",66],[":bheart:",26],[":work:",25],[":home:",45],[":drive:",27],[":burger:",28],[":cup:",44],[":cook:",59],[":duck:",40],[":book:",62],[":study:",29],[":music:",30],[":fever:",31],[":wc:",64],[":pencil:",63],[":ball:",65],[":tv:",37],[":drink:",61],[":nerd:",34],[":pc:",35],[":sex:",36],[":smoke:",38],[":pm:",39],[":fball:",111],[":flwr:",112],[":clown:",113],[":100:",114],[":zap:",115],[":exc:",116],[":disap:",117],[":corn:",118],[":tada:",119],[":spr:",120],[":gho:",121],[":xmas:",122],[":blush:",77],[":rage:",78],[":joy:",79],[":haha:",80],[":eww:",81],[":pheart:",82],[":wow:",83],[":sob:",84],[":worried:",85],[":mmm:",86],[":love:",87],[":kiss:",88],[":susp:",89],[":poop:",90],[":grumpy:",91],[":sungl:",92],[":pray:",93],[":sun:",94],[":rocket:",95],[":ruby:",96],[":fire:",97],[":seeno:",98],[":jail:",99],[":power:",100],[":tired:",101],[":boom:",102],[":omg:",103],[":ok:",104],[":plus:",105],[":roll:",106],[":wall:",107],[":yum:",108],[":broken:",67],[":zzz:",32],[":think:",109],[":ouch:",110],["..|..",60],[":fp:",68],[":lol:",69],[":ffuu:",70],[":troll:",71],[":-j",73],[":-J",73],[":-3",74],[":=|",75],[":T",76],[":t",76],[":Т",76],[":т",76],["y.e.",3],["c.u.",3],["u.c.",3],["у.е.",3],["0:)",53],["0:-)",53],["{:)",54],["&lt;:)",54],["&lt;:-)",54],[":plz:",72],[":)",1],[":-)",1],[":]",2],[";)",4],[";-)",4],[":D",5],[":p",6],[":р",6],[":Р",6],[":P",6],["O:}",8],["О:}",8],[":(",9],[":o",10],[":о",10],[":|",11],[":-/",12],[":\\\\",13],["o_O",14],["о_О",14],[":[",15],["X(",16],["Х(",16],[":O",17],[":О",17],["()",18],["(-)",19],["\\\\_/",20],["]:->",21],["]:-&gt;",21],["^_^",22],["&circ;_&circ;",22],[":-.",23],[":-*",24],[":-!",41],["8-)",42],["%)",43],["%D",46],["(*)",48],["(|)",49],["(I)",49],["@}",50],["(d=)",51],["(q=)",52],["8(",55],["8-(",55],["(:@",56],["(.)(.)",58],["@=",57]];
  const panelIds = [1,2,4,5,6,8,9,10,11,12,13,14,15,16,17,18,82,67,21,22,23,24,87,88,43,46,79,80,53,54,55,56,77,68,69,70,71,72,73,74,75,76,32,78,41,42,81,92,83,84,85,86,89,91,106,108,101,98,109,110,51,52,104,100,93,50,95,96,97,19,20,90,107,102,103,94,99,105,111,112,113,114,115,116,117,118,119,120,121,122];
  const byId = new Map();
  const byCode = [...entries].sort((a,b) => b[0].length-a[0].length);
  for (const [code,id] of entries) if (!byId.has(id)) byId.set(id,code);
  const aliases = new Map();
  for (const [code,id] of entries) {
    const plain = code.replaceAll("&lt;","<").replaceAll("&gt;",">").replaceAll("&circ;","^");
    if (!aliases.has(plain)) aliases.set(plain,id);
  }

  function imageFor(id, className = "galaxy-smile-inline") {
    const image = document.createElement("img");
    image.className = className;
    image.src = "/assets/galaxy/smiles/smile_" + String(id - 1).padStart(2,"0") + ".webp";
    image.alt = byId.get(id) || "";
    image.dataset.galaxySmileId = String(id);
    image.loading = "lazy";
    image.addEventListener("error", () => image.replaceWith(document.createTextNode(image.alt || "")), { once:true });
    return image;
  }

  function render(target, text) {
    target.replaceChildren();
    const source = String(text || "");
    const codes = [...aliases.keys()].sort((a,b) => b.length-a.length);
    const matcher = new RegExp(codes.map(code => code.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join("|"),"g");
    let cursor = 0, match;
    while ((match = matcher.exec(source))) {
      if (match.index > cursor) target.append(document.createTextNode(source.slice(cursor,match.index)));
      const id = aliases.get(match[0]);
      target.append(imageFor(id));
      cursor = matcher.lastIndex;
    }
    if (cursor < source.length) target.append(document.createTextNode(source.slice(cursor)));
  }

  function mount(grid,input,onSelect) {
    if (!grid || !input || grid.dataset.galaxySmilesReady === "1") return;
    grid.dataset.galaxySmilesReady = "1";
    const fragment = document.createDocumentFragment();
    for (const id of panelIds) {
      const code = byId.get(id);
      if (!code) continue;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "galaxy-smile-choice";
      button.dataset.smileId = String(id);
      button.dataset.smileCode = code;
      button.title = code;
      button.setAttribute("aria-label","Смайл " + code);
      button.append(imageFor(id,"galaxy-smile-picker-image"));
      button.addEventListener("click",() => {
        const start = input.selectionStart ?? input.value.length;
        const end = input.selectionEnd ?? input.value.length;
        input.setRangeText(code,start,end,"end");
        input.focus();
        if (typeof onSelect === "function") onSelect(code,id);
      });
      fragment.append(button);
    }
    grid.replaceChildren(fragment);
  }

  window.GalaxySmiles = Object.freeze({entries,panelIds,mount,render});
})();
