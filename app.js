const $ = id => document.getElementById(id);
const axes = ['X','Y','Z'];
const directions = {'+X':[1,0,0],'-X':[-1,0,0],'+Y':[0,1,0],'-Y':[0,-1,0],'+Z':[0,0,1],'-Z':[0,0,-1]};
for (const end of ['A','B']) {
  $('ends').insertAdjacentHTML('beforeend',
    '<fieldset><legend>Đầu '+end+'</legend><div class="xyz">'+
    axes.map(axis => '<label>'+axis+'<input type="number" step="any" id="'+end+axis+'"></label>').join('')+
    '</div><label>Hướng tiếp tuyến theo chiều A → B<select id="'+end+'dir">'+
    Object.keys(directions).map(dir => '<option>'+dir+'</option>').join('')+
    '<option value="custom">Nhập vector</option></select></label>'+
    '<div id="'+end+'custom" hidden><div class="xyz">'+
    axes.map((axis,i) => '<label>V'+axis+'<input type="number" step="any" id="'+end+'v'+axis+'" value="'+(i===0?1:0)+'"></label>').join('')+
    '</div></div></fieldset>');
  $(end+'dir').addEventListener('change', () => {$(end+'custom').hidden = $(end+'dir').value !== 'custom';});
}
let activeView = '3D';
let last = null;
let quick = null;
let units = $('units').value;
const factor = () => units === 'in' ? 25.4 : 1;
const fmt = (n,precision=2) => Number(n.toFixed(precision)).toString();
const dim = n => fmt(n/factor(),units==='in'?3:2);
const point = p => p.map(value => dim(value)).join(' / ');
const readPoint = end => axes.map(axis => $(end+axis).valueAsNumber*factor());
const readDir = end => directions[$(end+'dir').value] || axes.map(axis => $(end+'v'+axis).valueAsNumber);
function parseWaypoints(value) {
  return value.trim() ? value.trim().split(/\n/).map(line =>
    line.trim().split(/\s+/).map(token => Number(token.replace(',','.')))) : [];
}

function draw() {
  const canvas = $('diagram');
  const ctx = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  ctx.fillStyle = '#122427';
  ctx.fillRect(0,0,w,h);
  ctx.strokeStyle = '#233e3e';
  ctx.lineWidth = 1;
  for (let i=20;i<w;i+=25) {
    ctx.beginPath(); ctx.moveTo(i,0); ctx.lineTo(i,h); ctx.stroke();
  }
  for (let i=20;i<h;i+=25) {
    ctx.beginPath(); ctx.moveTo(0,i); ctx.lineTo(w,i); ctx.stroke();
  }
  ctx.font = '20px system-ui';
  ctx.fillStyle = '#adc9bf';
  const diagram = last ?? (quick && quick.remaining >= -1e-8 ?
    {path:quick.points,od:Number($('od').value)} : null);
  if (!diagram) {ctx.fillText('Nhập số đo để xem đường đi',36,60); return;}
  const project = ([x,y,z]) => {
    if(activeView==='XY') return [x,-y];
    if(activeView==='XZ') return [x,-z];
    if(activeView==='YZ') return [y,-z];
    return [(x-y)*0.866,(x+y)*0.5-z];
  };
  const path = diagram.path.map(project);
  const xs = path.map(p=>p[0]), ys = path.map(p=>p[1]);
  const l = Math.min(...xs), r = Math.max(...xs), t = Math.min(...ys), b = Math.max(...ys);
  const scale = Math.min((w-130)/Math.max(r-l,1),(h-124)/Math.max(b-t,1));
  const screen = ([x,y]) => [w/2+(x-(r+l)/2)*scale,h/2+(y-(t+b)/2)*scale];
  const screenPath = path.map(screen);
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(...screenPath[0]);
  screenPath.slice(1).forEach(p => ctx.lineTo(...p));
  ctx.lineWidth = Math.max(4, Math.min(20,diagram.od*scale));
  ctx.strokeStyle = '#7be6b7';
  ctx.stroke();
  [[screenPath[0],'A'],[screenPath.at(-1),'B']].forEach(([[x,y],label]) => {
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x,y,5,0,2*Math.PI); ctx.fill();
    ctx.fillText(label,x+10,y-11);
  });
  ctx.fillStyle = '#adc9bf'; ctx.fillText(activeView,24,34);
}

function render() {
  $('results').hidden = !last;
  $('quick').hidden = !quick;
  draw();
  if (quick) {
    const len = value => dim(value)+' '+units;
    const stats = [
      ['Góc mỗi bend',fmt(quick.bend)+'°'],
      ['Slope đoạn chéo',fmt(quick.slope)+'°'],
      ['Offset thực',len(quick.offset)],
      ['Travel đỉnh–đỉnh',quick.bend ? len(quick.travel) : '—'],
      ['Run của offset',quick.bend ? len(quick.run) : '—'],
      ['Góc mặt phẳng uốn',quick.plane === null ? '—' : fmt(quick.plane)+'°']
    ];
    $('offsetStats').replaceChildren(...stats.map(([name,value]) => {
      const box = document.createElement('div');
      const number = document.createElement('strong');
      number.textContent = value;
      box.append(name,number);
      return box;
    }));
    $('offsetNote').textContent = quick.bend ?
      'Travel đo giữa hai đỉnh góc lý thuyết. Góc mặt phẳng uốn đo từ +Y về +Z quanh +X. '+
      (quick.remaining < -1e-8 ? 'Góc này cần thêm '+len(-quick.remaining)+' theo X. ' :
        'X còn lại ngoài phần offset: '+len(Math.max(0,quick.remaining))+'. ')+
      'Muốn tính chiều dài đường tâm và mốc tiếp tuyến, nhập CLR của khuôn.' :
      'Hai đầu thẳng hàng. Chiều dài đoạn thẳng: '+len(quick.run)+'.';
  }
  if (!last) return;
  $('mode').textContent = last.mode+' · OD '+dim(last.od)+' '+units+' · CLR '+dim(last.radius)+' '+units;
  $('length').textContent = dim(last.length)+' '+units;
  $('count').textContent = last.bends;
  $('rows').replaceChildren();
  let i = 0, j = 0;
  last.segments.forEach(s => {
    const row = $('rows').insertRow();
    const values = s.kind === 'bend' ?
      ['Bend '+ ++j,dim(s.length),dim(s.at),fmt(s.angle)+'°',fmt(s.roll)+'°','—'] :
      ['Thẳng '+ ++i,dim(s.length),dim(s.at),'—','—',fmt(s.slope)+'° / '+(s.grade===null?'đứng':fmt(s.grade)+'%')];
    for (const value of values) row.insertCell().textContent = value;
  });
  $('notes').textContent =
    'Chiều dài và mốc tính theo '+units+' dọc đường tâm từ A. Mốc bend là tiếp tuyến vào. '+
    'Roll bend đầu lấy +Z làm mốc uốn (dùng +Y nếu trục ống thẳng đứng). Các bend sau lấy mặt phẳng bend trước làm mốc. '+
    'Góc dương theo quy tắc bàn tay phải quanh tiếp tuyến chiều A → B. '+
    'Phiếu ghi thông số hình học. Cần đối chiếu dấu căn khuôn, đoạn kẹp và springback trên máy thực tế.';
}

function calculate(scroll = true) {
  $('message').textContent = '';
  last = null;
  quick = null;
  try {
    const radius = $('clr').valueAsNumber * factor();
    const minimum = $('minimum').value === '' ? 0 : $('minimum').valueAsNumber*factor();
    const selected = $('offset').value === 'auto' ? null : Number($('offset').value);
    const od = Number($('od').value);
    if ($('advanced').checked) {
      last = {...Geometry.calculate({a:readPoint('A'),b:readPoint('B'),start:readDir('A'),end:readDir('B'),
        radius,minimum,offsetAngle:selected ?? 45,
        waypoints:parseWaypoints($('waypoints').value).map(p => p.map(v => v*factor()))}),radius,od};
    } else {
      const delta = ['dx','dy','dz'].map(id => {
        const input = $(id);
        if (input.validity.badInput) throw Error('Nhập khoảng cách bằng số.');
        return (input.value === '' && id !== 'dx' ? 0 : input.valueAsNumber)*factor();
      });
      quick = Geometry.measureOffset(delta,selected);
      if (quick.remaining < -1e-8) {
        $('message').textContent = 'Góc đã chọn không đủ chỗ theo X. Thử góc lớn hơn.';
      } else if ($('clr').value !== '') {
        const direction = [1,0,0];
        last = {...Geometry.calculate({a:[0,0,0],b:delta,start:direction,end:direction,
          radius,minimum,offsetAngle:quick.bend || 45}),radius,od};
      }
    }
  } catch (error) {
    $('message').textContent = error.message;
  }
  render();
  if (scroll && window.innerWidth <= 720) $('previewTitle').scrollIntoView({block:'start'});
}

$('job').addEventListener('submit', event => {event.preventDefault(); calculate();});
$('job').addEventListener('input', event => {
  if (event.target.id === 'units' || (!last && !quick)) return;
  last = null;
  quick = null;
  $('message').textContent = 'Dữ liệu đã đổi. Bấm Tính đường ống để cập nhật.';
  render();
});
$('advanced').addEventListener('change', () => {
  const active = $('advanced').checked;
  $('advancedFields').hidden = !active;
  ['dx','dy','dz'].forEach(id => { $(id).disabled = active; });
});
$('units').addEventListener('change', () => {
  const old = factor();
  units = $('units').value;
  const ratio = old/factor();
  for (const id of ['dx','dy','dz','AX','AY','AZ','BX','BY','BZ','clr','minimum']) {
    if (Number.isFinite($(id).valueAsNumber)) $(id).value = fmt($(id).valueAsNumber*ratio,9);
  }
  const waypoints = parseWaypoints($('waypoints').value);
  if (waypoints.every(p=>p.length===3 && p.every(Number.isFinite))) {
    $('waypoints').value = waypoints.map(p=>p.map(v=>fmt(v*ratio,9)).join(' ')).join('\n');
  }
  render();
});
$('sample').addEventListener('click', () => {
  for (const [id,value] of Object.entries({dx:Math.hypot(800,500),dy:800,dz:500})) {
    $(id).value = fmt(value/factor(),9);
  }
  $('advanced').checked = false;
  $('advanced').dispatchEvent(new Event('change'));
  $('od').value = '12.7';
  $('offset').value = '45';
  $('clr').value = '';
  $('minimum').value = '';
  $('waypointBox').open = false;
  calculate();
});
for (const button of document.querySelectorAll('[data-view]')) {
  button.addEventListener('click', () => {
    activeView = button.dataset.view;
    document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
    draw();
  });
}
$('print').addEventListener('click', () => window.print());
function downloadCsv(rows) {
  const blob = new Blob(['\uFEFF'+rows.map(row=>row.join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'tubing-3d.csv'; a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
$('quickCsv').addEventListener('click', () => {
  if (!quick) return;
  downloadCsv([['unit','bend_deg','slope_deg','bend_plane_deg','true_offset','offset_run','travel_vertex_to_vertex','remaining_run'],
    [units,quick.bend,quick.slope,quick.plane??'',dim(quick.offset),quick.bend?dim(quick.run):'',
      quick.bend?dim(quick.travel):'',quick.bend?dim(quick.remaining):'']]);
});
$('csv').addEventListener('click', () => {
  if (!last) return;
  const rows = [['segment','unit','od','clr','length','from_A','bend_deg','roll_deg','slope_deg','slope_pct',
    'start_X / Y / Z','end_X / Y / Z']];
  for (const s of last.segments) {
    rows.push([s.kind,units,dim(last.od),dim(last.radius),dim(s.length),dim(s.at),s.angle??'',s.roll??'',
      s.slope??'',s.grade??'',point(s.from),point(s.to)]);
  }
  downloadCsv(rows);
});
draw();
