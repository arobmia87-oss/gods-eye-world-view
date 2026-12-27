const canvas = document.getElementById("globe");
const ctx = canvas.getContext("2d");

const land = [
  [[-168,70],[-150,72],[-125,69],[-110,60],[-95,52],[-82,50],[-65,58],[-55,48],[-67,44],[-82,25],[-97,20],[-106,30],[-117,32],[-124,48],[-140,58],[-168,70]],
  [[-81,12],[-73,5],[-80,-8],[-70,-20],[-60,-34],[-68,-55],[-72,-40],[-80,-20],[-82,-5],[-81,12]],
  [[-10,36],[-17,22],[-10,4],[4,-5],[12,-20],[30,-34],[40,-20],[34,-2],[25,12],[10,32],[0,36],[-10,36]],
  [[-12,36],[5,44],[22,56],[40,58],[58,68],[85,74],[115,68],[140,58],[170,62],[178,52],[154,46],[145,36],[128,30],[118,20],[98,18],[78,24],[55,32],[40,38],[25,42],[10,38],[-12,36]],
  [[112,-12],[130,-10],[145,-18],[153,-28],[146,-39],[132,-32],[116,-25],[112,-12]],
  [[-53,62],[-42,70],[-20,76],[-20,82],[-45,83],[-67,76],[-53,62]]
];

const nodes = [
  [40,51,"cyan"],[-74,40,"cyan"],[-99,19,"cyan"],[-46,-23,"green"],
  [139,35,"green"],[77,28,"amber"],[18,50,"amber"],[151,-27,"green"],
  [103,-1,"cyan"],[31,-26,"red"],[-170,64,"cyan"],[-58,-34,"amber"]
];

let width = 0, height = 0, dpr = 1;
let rotation = { lon: -20, lat: -8 };
let targetRotation = { ...rotation };
let zoom = 1, targetZoom = 1;
let dragging = false, last = {x:0,y:0};
let paused = false;
const layers = { routes: true, stations: true, climate: false };

function resize() {
  const rect = canvas.getBoundingClientRect();
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  width = rect.width;
  height = rect.height;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  ctx.setTransform(dpr,0,0,dpr,0,0);
}

function project(lon, lat, radius) {
  const lonRad = (lon - rotation.lon) * Math.PI / 180;
  const latRad = lat * Math.PI / 180;
  const latRot = rotation.lat * Math.PI / 180;
  const x = Math.cos(latRad) * Math.sin(lonRad);
  const y = Math.cos(latRot) * Math.sin(latRad) - Math.sin(latRot) * Math.cos(latRad) * Math.cos(lonRad);
  const z = Math.sin(latRot) * Math.sin(latRad) + Math.cos(latRot) * Math.cos(latRad) * Math.cos(lonRad);
  return { x: width * 0.52 + x * radius, y: height * 0.52 - y * radius, z };
}

function drawGraticule(radius) {
  ctx.strokeStyle = "rgba(128, 174, 174, 0.09)";
  ctx.lineWidth = 0.6;
  for (let lat = -60; lat <= 60; lat += 20) {
    ctx.beginPath();
    let started = false;
    for (let lon = -180; lon <= 180; lon += 3) {
      const p = project(lon, lat, radius);
      if (p.z > 0) {
        if (!started) { ctx.moveTo(p.x,p.y); started=true; } else ctx.lineTo(p.x,p.y);
      } else if (started) { started=false; }
    }
    ctx.stroke();
  }
  for (let lon = -180; lon < 180; lon += 30) {
    ctx.beginPath();
    let started = false;
    for (let lat = -85; lat <= 85; lat += 3) {
      const p = project(lon, lat, radius);
      if (p.z > 0) {
        if (!started) { ctx.moveTo(p.x,p.y); started=true; } else ctx.lineTo(p.x,p.y);
      } else if (started) { started=false; }
    }
    ctx.stroke();
  }
}

function drawLand(radius) {
  ctx.fillStyle = "rgba(111, 150, 149, 0.11)";
  ctx.strokeStyle = "rgba(139, 187, 186, 0.38)";
  ctx.lineWidth = 0.7;
  land.forEach(poly => {
    ctx.beginPath();
    let visible = false, started = false;
    poly.forEach(([lon,lat]) => {
      const p = project(lon,lat,radius);
      if (p.z > 0) {
        if (!started) { ctx.moveTo(p.x,p.y); started=true; }
        else ctx.lineTo(p.x,p.y);
        visible = true;
      } else {
        started = false;
      }
    });
    if (visible) { ctx.closePath(); ctx.fill(); ctx.stroke(); }
  });
}

function drawNodes(radius, time) {
  nodes.forEach(([lon,lat,color], i) => {
    const p = project(lon,lat,radius);
    if (p.z <= 0) return;
    const palette = {cyan:"#83ced0",green:"#91c7a2",amber:"#d2aa70",red:"#be7d72"};
    const pulse = paused ? 1 : 1 + Math.sin(time * 0.002 + i) * 0.35;
    ctx.beginPath();
    ctx.arc(p.x,p.y,3*pulse,0,Math.PI*2);
    ctx.fillStyle = palette[color];
    ctx.shadowBlur = 12;
    ctx.shadowColor = palette[color];
    ctx.fill();
    ctx.shadowBlur = 0;
  });
}

function drawClimate(radius) {
  const regions = [[-18,8],[24,4],[119,18],[-108,36],[145,-8]];
  regions.forEach(([lon,lat], i) => {
    const p = project(lon,lat,radius);
    if (p.z <= 0) return;
    const glow = ctx.createRadialGradient(p.x,p.y,2,p.x,p.y,radius*0.16);
    glow.addColorStop(0, i % 2 ? "rgba(210,170,112,.19)" : "rgba(131,206,208,.16)");
    glow.addColorStop(1, "rgba(131,206,208,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(p.x,p.y,radius*0.16,0,Math.PI*2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(p.x,p.y,2,0,Math.PI*2);
    ctx.fillStyle = "#d2aa70";
    ctx.fill();
  });
}

function drawArcs(radius, time) {
  const routes = [[[-74,40],[40,51]],[[40,51],[139,35]],[[-99,19],[-74,40]],[[18,50],[77,28]],[[103,-1],[151,-27]]];
  routes.forEach((route,ri) => {
    const a = project(route[0][0],route[0][1],radius);
    const b = project(route[1][0],route[1][1],radius);
    if (a.z <= 0 || b.z <= 0) return;
    const mx=(a.x+b.x)/2, my=(a.y+b.y)/2 - radius*0.13;
    ctx.beginPath();
    ctx.moveTo(a.x,a.y);
    ctx.quadraticCurveTo(mx,my,b.x,b.y);
    ctx.strokeStyle = ri % 2 ? "rgba(210,170,112,.45)" : "rgba(131,206,208,.42)";
    ctx.lineWidth = 0.8;
    ctx.setLineDash([3,5]);
    ctx.lineDashOffset = paused ? 0 : -time*0.018;
    ctx.stroke();
    ctx.setLineDash([]);
  });
}

function draw(time=0) {
  ctx.clearRect(0,0,width,height);
  rotation.lon += (targetRotation.lon - rotation.lon) * 0.07;
  rotation.lat += (targetRotation.lat - rotation.lat) * 0.07;
  zoom += (targetZoom - zoom) * 0.08;

  const base = Math.min(width * 0.31, height * 0.43);
  const radius = base * zoom;
  const cx = width * 0.52, cy = height * 0.52;

  ctx.beginPath();
  ctx.arc(cx,cy,radius+1,0,Math.PI*2);
  ctx.fillStyle = "rgba(12,22,24,.86)";
  ctx.fill();
  ctx.strokeStyle = "rgba(139,190,189,.22)";
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx,cy,radius,0,Math.PI*2);
  ctx.clip();
  drawGraticule(radius);
  drawLand(radius);
  if (layers.climate) drawClimate(radius);
  if (layers.routes) drawArcs(radius,time);
  if (layers.stations) drawNodes(radius,time);
  ctx.restore();

  ctx.beginPath();
  ctx.arc(cx,cy,radius+14,0,Math.PI*2);
  ctx.strokeStyle = "rgba(131,206,208,.06)";
  ctx.setLineDash([2,8]);
  ctx.stroke();
  ctx.setLineDash([]);

  requestAnimationFrame(draw);
}

canvas.addEventListener("pointerdown", e => {
  dragging=true;
  canvas.setPointerCapture(e.pointerId);
  last={x:e.clientX,y:e.clientY};
});
canvas.addEventListener("pointermove", e => {
  if(!dragging) return;
  const dx=e.clientX-last.x, dy=e.clientY-last.y;
  targetRotation.lon -= dx*0.18;
  targetRotation.lat = Math.max(-70,Math.min(70,targetRotation.lat+dy*0.12));
  last={x:e.clientX,y:e.clientY};
});
canvas.addEventListener("pointerup",()=>dragging=false);
canvas.addEventListener("pointercancel",()=>dragging=false);

document.getElementById("zoomIn").onclick=()=>{targetZoom=Math.min(1.35,targetZoom+0.1);updateZoom();};
document.getElementById("zoomOut").onclick=()=>{targetZoom=Math.max(.75,targetZoom-0.1);updateZoom();};
document.getElementById("resetView").onclick=()=>{targetRotation={lon:-20,lat:-8};targetZoom=1;updateZoom();};
function updateZoom(){document.getElementById("zoomLevel").textContent=Math.round(targetZoom*100)+"%";}
document.getElementById("pauseButton").onclick=e=>{paused=!paused;e.target.textContent=paused?"▶":"Ⅱ";};

function setLayers(nextLayers) {
  Object.assign(layers,nextLayers);
  document.querySelectorAll(".layer-toggle").forEach(button=>{
    const active=layers[button.dataset.layer];
    button.setAttribute("aria-pressed",String(active));
    button.querySelector("b").textContent=active?"ON":"OFF";
  });
}
document.querySelectorAll(".layer-toggle").forEach(button=>{
  button.onclick=()=>setLayers({[button.dataset.layer]:!layers[button.dataset.layer]});
});

document.querySelectorAll(".nav-link").forEach(button=>{
  button.onclick=()=>{
    document.querySelector(".nav-link.active")?.classList.remove("active");
    button.classList.add("active");
    const presets={
      world:{routes:true,stations:true,climate:false},
      network:{routes:true,stations:true,climate:false},
      alerts:{routes:false,stations:true,climate:true}
    };
    setLayers(presets[button.dataset.view]);
  };
});

function updateClock(){
  const now=new Date();
  document.getElementById("utc").textContent=now.toLocaleTimeString("en-GB",{hour12:false,timeZone:"UTC"})+" UTC";
  document.getElementById("date").textContent=now.toLocaleDateString("en-GB",{day:"2-digit",month:"short",year:"numeric",timeZone:"UTC"}).replace(/,/g,"").toUpperCase();
}

window.addEventListener("resize",resize);
resize();
updateClock();
setInterval(updateClock,1000);
requestAnimationFrame(draw);
