const get = id => document.getElementById(id);
const axes = ['X', 'Y', 'Z'];
const vectors = {
  '+X': [1,0,0], '-X': [-1,0,0], '+Y': [0,1,0], '-Y': [0,-1,0], '+Z': [0,0,1], '-Z': [0,0,-1],
  '+X +Y': [1,1,0], '+X −Y': [1,-1,0], '+X +Z': [1,0,1], '+X −Z': [1,0,-1],
  '+Y +Z': [0,1,1], '+Y −Z': [0,1,-1]
};
const format = new Intl.NumberFormat('vi-VN', {maximumFractionDigits: 2});
const mm = n => format.format(n) + ' mm';
const angleText = n => format.format(n) + '°';
const validCount = n => Number.isInteger(n) && n >= 0 && n <= 24;
const route = get('route');
const canvas = get('canvas');
const ctx = canvas.getContext('2d');
const home = {yaw: .74, pitch: .41};
let camera = {...home};
let view = '3D';
let zoom = 1;
let model = null;
let drag = null;

function routeInputs() {
  return [...route.querySelectorAll('.route-row')].map(row => ({
    direction: row.querySelector('select').value,
    components: [...row.querySelectorAll('.vector input')].map(input => input.value),
    length: row.querySelector('.length').value,
    angle: row.nextElementSibling?.querySelector('input').value
  }));
}

function buildRows(count, data = []) {
  route.replaceChildren();
  for (let i = 0; i <= count; i++) {
    const entry = data[i] ?? {};
    const row = document.createElement('div');
    row.className = 'route-row';
    row.innerHTML = '<b>Đoạn ' + (i + 1) + '</b><select aria-label="Hướng đoạn ' + (i + 1) + '">' +
      Object.keys(vectors).map(name => '<option>' + name + '</option>').join('') +
      '<option value="custom">Hướng XYZ tự nhập</option></select><input class="length" type="number" inputmode="decimal" step="any" aria-label="Dài đoạn ' +
      (i + 1) + ' (mm)" placeholder="Dài tự tính"><div class="vector grid" hidden>' +
      axes.map(axis => '<label>V' + axis + '<input type="number" inputmode="decimal" step="any"></label>').join('') + '</div>';
    const select = row.querySelector('select');
    select.value = entry.direction ?? ['+X', '+Y', '+Z'][i % 3];
    row.querySelector('.length').value = entry.length ?? '';
    row.querySelectorAll('.vector input').forEach((input, j) => { input.value = entry.components?.[j] ?? (j === 0 ? 1 : 0); });
    const showCustom = () => { row.querySelector('.vector').hidden = select.value !== 'custom'; };
    select.addEventListener('change', showCustom);
    showCustom();
    route.append(row);
    if (i === count) continue;
    const bend = document.createElement('div');
    bend.className = 'bend-row';
    bend.innerHTML = '<span>↳ Đổi hướng</span><label>Góc ' + (i + 1) + ' <input type="number" inputmode="decimal" step="any" aria-label="Góc ' +
      (i + 1) + ' (độ)"> °</label>';
    bend.querySelector('input').value = entry.angle ?? 90;
    route.append(bend);
  }
}

function value(id) { return get(id).valueAsNumber; }
function vector(entry) {
  if (entry.direction !== 'custom') return vectors[entry.direction];
  return entry.components.map(n => n.trim() === '' ? NaN : Number(n));
}

function setView(next) {
  view = next;
  zoom = 1;
  if (next === '3D') camera = {...home};
  document.querySelectorAll('[data-view]').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.view === next));
  });
  draw();
}

function project([x,y,z]) {
  if (view === 'XY') return [x,-y];
  if (view === 'XZ') return [x,-z];
  if (view === 'YZ') return [y,-z];
  const cy = Math.cos(camera.yaw), sy = Math.sin(camera.yaw);
  const cp = Math.cos(camera.pitch), sp = Math.sin(camera.pitch);
  return [x*cy - y*sy, (x*sy + y*cy)*sp - z*cp];
}

function draw() {
  const width = canvas.clientWidth, height = canvas.clientHeight;
  if (!width || !height) return;
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 3);
  canvas.width = Math.round(width * pixelRatio);
  canvas.height = Math.round(height * pixelRatio);
  ctx.scale(pixelRatio,pixelRatio);
  ctx.fillStyle = '#102722';
  ctx.fillRect(0,0,width,height);
  ctx.fillStyle = '#29433a';
  for (let x = 13; x < width; x += 20) {
    for (let y = 13; y < height; y += 20) ctx.fillRect(x,y,1.3,1.3);
  }
  ctx.font = '600 12px system-ui';
  ctx.fillStyle = '#a4c8b6';
  ctx.fillText(view === '3D' ? 'HÌNH PHỐI CẢNH 3D' : 'HÌNH CHIẾU ' + view, 14, 23);
  if (!model) return;

  const labelsUseVertices = get('label-mode').value === 'vertex';
  const projected = model.path.map(project);
  const extent = labelsUseVertices ? projected.concat(model.points.map(project)) : projected;
  const allX = extent.map(p => p[0]), allY = extent.map(p => p[1]);
  const left = Math.min(...allX), right = Math.max(...allX);
  const top = Math.min(...allY), bottom = Math.max(...allY);
  const scale = zoom * Math.min((width-120)/Math.max(1,right-left), (height-105)/Math.max(1,bottom-top));
  const screen = ([x,y]) => [width/2+(x-(right+left)/2)*scale,height/2+(y-(top+bottom)/2)*scale];
  const line = (points, color, weight) => {
    if (points.length < 2) return;
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.strokeStyle = color;
    ctx.lineWidth = weight;
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    points.slice(1).forEach(p => ctx.lineTo(...p));
    ctx.stroke();
  };
  if (labelsUseVertices) {
    ctx.setLineDash([4,5]);
    line(model.points.map(point => screen(project(point))),'#a5ab80',1.5);
    ctx.setLineDash([]);
  }
  const tubeWidth = Math.max(6, Math.min(18, model.od*scale));
  const routed = projected.map(screen);
  line(routed,'#041912',tubeWidth+5);
  line(routed,'#79d8ab',tubeWidth);
  line(routed,'#a9edc9',Math.max(1,tubeWidth*.25));

  const axisOrigin = [30,height-27];
  [[1,0,0],[0,1,0],[0,0,1]].forEach((v,i) => {
    const [x,y] = project(v);
    if (Math.hypot(x,y) < .015) return;
    const end = [axisOrigin[0]+x*20,axisOrigin[1]+y*20];
    const color = ['#f6ab88','#aee7b1','#87d7fb'][i];
    line([axisOrigin,end],color,1.6);
    ctx.font = '600 10px system-ui';
    ctx.fillStyle = color;
    ctx.fillText('+'+axes[i],end[0]+3,end[1]+3);
  });

  const occupied = [{x:0,y:0,w:170,h:31},{x:0,y:height-49,w:74,h:48}];
  function label(p, text, color, preferred = -22) {
    const [px,py] = p;
    if (px < -12 || px > width+12 || py < -12 || py > height+12) return;
    ctx.font = '650 11px system-ui';
    const w = ctx.measureText(text).width+14, h = 21;
    const x = Math.max(3, Math.min(width-w-3, px-w/2));
    const offsets = [preferred,22,-44,43,-65,64,-87,86];
    const candidates = offsets.map(offset => Math.max(28, Math.min(height-h-3, py+offset-h/2)));
    const free = y => !occupied.some(r => x < r.x+r.w+3 && x+w+3 > r.x && y < r.y+r.h+2 && y+h+2 > r.y);
    const y = candidates.find(free) ?? candidates[0];
    occupied.push({x,y,w,h});
    line([[px,py],[x+w/2,y+(y<py?h:0)]],'#638778',.8);
    ctx.fillStyle = '#18362e';
    ctx.beginPath();
    ctx.roundRect(x,y,w,h,5);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.fillText(text,x+7,y+14);
  }
  [[routed[0],'A'],[routed.at(-1),'B']].forEach(([point,name]) => {
    ctx.beginPath();
    ctx.arc(...point,4.5,0,Math.PI*2);
    ctx.fillStyle = '#f5fff8';
    ctx.fill();
    label(point,name,'#f5fff8',-27);
  });
  model.straights.forEach((segment,i) => {
    const from = labelsUseVertices ? model.points[i] : segment.from;
    const to = labelsUseVertices ? model.points[i+1] : segment.to;
    const midpoint = from.map((n,j) => (n+to[j])/2);
    label(screen(project(midpoint)), 'Đ'+(i+1)+' · '+mm(labelsUseVertices ? model.legs[i] : segment.length),'#d6ffe9',i%2 ? 23 : -23);
  });
  model.bendsList.forEach((bend,i) => {
    const radial = bend.from.map((n,j) => n-bend.center[j]);
    const half = bend.theta / 2;
    const mid = bend.center.map((n,j) => n+radial[j]*Math.cos(half)+bend.incoming[j]*model.radius*Math.sin(half));
    label(screen(project(mid)), 'G'+(i+1)+' · '+angleText(bend.angle),'#f5e0a8',i%2 ? -25 : 25);
  });
}

function showTable(id, rows) {
  get(id).replaceChildren(...rows.map(values => {
    const row = document.createElement('tr');
    values.forEach(value => { row.insertCell().textContent = value; });
    return row;
  }));
}

let mode = 'quick';
let pendingCalculation;
for (const id of ['quick-start','quick-end']) {
  get(id).replaceChildren(...Object.keys(vectors).slice(0,6).map(name => new Option(name,name)));
}

function lock(id) {
  const input = get(id);
  return input.value === '' && !input.validity.badInput ? null : input.valueAsNumber;
}

function quickOptions(settings) {
  const choice = get('quick-angle').value;
  return {...settings, start:vectors[get('quick-start').value],end:vectors[get('quick-end').value],
    first:lock('quick-first'),last:lock('quick-last'),
    angles:choice === 'auto' ? null : choice === 'custom' ?
      [value('quick-angle-first'),value('quick-angle-last')] : [Number(choice),Number(choice)]};
}

function quickFixes(options) {
  const panel = get('quick-fixes');
  const addFix = (label, patch, apply) => {
    let result;
    try { result = Geometry.calculateTwoBends({...options,...patch}); }
    catch { return; }
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label(result);
    button.addEventListener('click', () => { apply(); calculate(true); });
    panel.append(button);
  };
  if (options.last != null) addFix(
    r => 'Tự tính đầu B · ' + mm(r.legs[2]),
    {last:null}, () => { get('quick-last').value = ''; }
  );
  if (options.first != null) addFix(
    r => 'Tự tính đầu A · ' + mm(r.legs[0]),
    {first:null}, () => { get('quick-first').value = ''; }
  );
  if (options.angles != null) addFix(
    r => 'Dùng góc ' + r.segments.filter(s => s.kind === 'bend').map(s => angleText(s.angle)).join(' / '),
    {angles:null}, () => { get('quick-angle').value = 'auto'; }
  );
  panel.hidden = !panel.childElementCount;
}

function directionText(direction) {
  const preset = Object.entries(vectors).find(([,v]) =>
    direction.every((n,i) => Math.abs(n-v[i]/Math.hypot(...v)) < 1e-6));
  if (preset) return preset[0];
  return direction.map((n,i) => Math.abs(n) < 1e-6 ? '' :
    (n > 0 ? '+' : '−')+format.format(Math.abs(n))+axes[i]).filter(Boolean).join(' ');
}

function calculate(scroll = false) {
  clearTimeout(pendingCalculation);
  const message = get('status');
  const fixes = get('quick-fixes');
  message.textContent = '';
  fixes.hidden = true;
  fixes.replaceChildren();
  get('solution').textContent = '';
  get('quick-custom').hidden = get('quick-angle').value !== 'custom';
  let quick;
  try {
    const od = Number(get('od').value), wall = value('wall'), radius = value('radius');
    if (!(od > 0) || !(wall > 0 && 2*wall < od)) {
      throw Error('Nhập OD và độ dày hợp lệ. Hai lần độ dày phải nhỏ hơn OD.');
    }
    if (!(radius > od/2)) throw Error('CLR phải lớn hơn nửa đường kính ngoài. Kiểm tra bán kính ghi trên khuôn.');
    const settings = {delta:['dx','dy','dz'].map(value), radius, minimum:lock('minimum') ?? 0};
    if (!settings.delta.every(Number.isFinite)) throw Error('Nhập ΔX, ΔY và ΔZ. Dùng 0 khi một trục không thay đổi.');
    let result;
    if (mode === 'quick') {
      quick = quickOptions(settings);
      result = Geometry.calculateTwoBends(quick);
    } else {
      const count = value('bend-count');
      if (!validCount(count)) throw Error('Nhập số góc nguyên từ 0 đến 24.');
      const entries = routeInputs();
      if (entries.length !== count+1) throw Error('Số đoạn cần bằng số góc cộng 1.');
      result = Geometry.calculateDirected({...settings, vectors:entries.map(vector),
        angles:entries.slice(0,-1).map(entry => Number(entry.angle)),
        fixed:entries.map(entry => entry.length.trim() === '' ? null : Number(entry.length))});
    }
    model = {...result, od, radius, straights:result.segments.filter(s => s.kind === 'straight'),
      bendsList:result.segments.filter(s => s.kind === 'bend')};
    const sharp = result.legs.reduce((a,b) => a+b,0);
    if (mode === 'quick') {
      get('solution').textContent = 'Cắt ' + mm(result.length) + ' · Đoạn giữa ' +
        directionText(result.directions[1]) + ' · Góc ' + model.bendsList.map(b => angleText(b.angle)).join(' / ');
    }
    get('cut').textContent = mm(result.length);
    get('sharp').textContent = mm(sharp);
    get('gain').textContent = mm(Math.max(0,sharp-result.length));
    showTable('marks', model.bendsList.map((bend,i) => [
      'Góc '+(i+1), angleText(bend.angle), mm(bend.at + bend.setback), mm(bend.at), mm(bend.length), angleText(bend.roll)
    ]));
    showTable('sizes', model.straights.map((segment,i) => [
      'Đoạn '+(i+1), directionText(result.directions[i]), mm(result.legs[i]), mm(segment.length)
    ]));
    get('results').hidden = false;
  } catch (error) {
    model = null;
    message.textContent = error.message;
    get('results').hidden = true;
    if (quick) quickFixes(quick);
  }
  draw();
  if (model && scroll && window.innerWidth <= 885) get('view-title').focus();
}

function scheduleCalculation() {
  clearTimeout(pendingCalculation);
  pendingCalculation = setTimeout(calculate,220);
}

function setMode(next) {
  mode = next;
  const quick = next === 'quick';
  get('quick-route').hidden = !quick;
  get('manual-route').hidden = quick;
  get('quick-mode').setAttribute('aria-pressed',String(quick));
  get('manual-mode').setAttribute('aria-pressed',String(!quick));
  get('auto-angles').hidden = quick;
}

function loadSample(useQuick) {
  const delta = useQuick ? [200,0,400] : [200,300,400];
  ['dx','dy','dz'].forEach((id,i) => { get(id).value = delta[i]; });
  get('od').value = 12.7;
  get('wall').value = 1.24;
  get('radius').value = 38.1;
  get('minimum').value = 0;
  if (useQuick) {
    get('quick-start').value = '+X';
    get('quick-end').value = '+Z';
    get('quick-first').value = 50;
    get('quick-last').value = '';
    get('quick-angle').value = '45';
  } else {
    const directions = ['+X','+Y','+Z','+Y','+X'];
    get('bend-count').value = directions.length-1;
    buildRows(directions.length-1, directions.map(direction => ({direction,angle:90})));
  }
  setMode(useQuick ? 'quick' : 'manual');
  setView('3D');
  calculate();
}

get('job').addEventListener('submit', event => { event.preventDefault(); calculate(true); });
get('job').addEventListener('input', event => {
  if (event.target.id === 'bend-count' && validCount(value('bend-count'))) buildRows(value('bend-count'),routeInputs());
  scheduleCalculation();
});
get('job').addEventListener('change', scheduleCalculation);
get('quick-mode').addEventListener('click', () => { setMode('quick'); calculate(); });
get('manual-mode').addEventListener('click', () => { setMode('manual'); calculate(); });
get('sample90').addEventListener('click', () => loadSample(false));
get('sample45').addEventListener('click', () => loadSample(true));
get('print').addEventListener('click', () => window.print());
get('label-mode').addEventListener('change',draw);
get('auto-angles').addEventListener('click', () => {
  const entries = routeInputs();
  const inputs = route.querySelectorAll('.bend-row input');
  entries.slice(0,-1).forEach((entry,i) => {
    const a = vector(entry), b = vector(entries[i+1]);
    const dot = a.reduce((sum,n,j) => sum+n*b[j],0), length = Math.hypot(...a)*Math.hypot(...b);
    if (length > 0) inputs[i].value = Number((Math.acos(Math.max(-1,Math.min(1,dot/length)))*180/Math.PI).toFixed(4));
  });
  calculate();
});
document.querySelectorAll('[data-view]').forEach(button => button.addEventListener('click', () => setView(button.dataset.view)));
function moveZoom(factor) { zoom = Math.max(.6, Math.min(2.8, zoom*factor)); draw(); }
get('zoom-in').addEventListener('click', () => moveZoom(1.2));
get('zoom-out').addEventListener('click', () => moveZoom(1/1.2));
function orbit(dx,dy) {
  if (view !== '3D') setView('3D');
  camera.yaw += dx;
  camera.pitch = Math.max(-1.5,Math.min(1.5,camera.pitch+dy));
  draw();
}
canvas.addEventListener('pointerdown', event => {
  drag = {id:event.pointerId,x:event.clientX,y:event.clientY};
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove', event => {
  if (drag?.id !== event.pointerId) return;
  orbit((event.clientX-drag.x)*.01,(event.clientY-drag.y)*.01);
  drag.x = event.clientX;
  drag.y = event.clientY;
});
for (const name of ['pointerup','pointercancel','lostpointercapture']) {
  canvas.addEventListener(name, event => { if (drag?.id === event.pointerId) drag = null; });
}
canvas.addEventListener('keydown', event => {
  const moves = {ArrowLeft:[-.13,0],ArrowRight:[.13,0],ArrowUp:[0,-.13],ArrowDown:[0,.13]};
  if (!moves[event.key]) return;
  event.preventDefault();
  orbit(...moves[event.key]);
});
new ResizeObserver(draw).observe(canvas);
const defaultDirections = ['+X','+Y','+Z','+Y','+X'];
get('bend-count').value = 4;
buildRows(4,defaultDirections.map(direction => ({direction,angle:90})));
loadSample(true);
