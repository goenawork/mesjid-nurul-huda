const $ = id => document.getElementById(id);
const rp = n => 'Rp ' + Math.round(n).toLocaleString('id-ID');
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const SHOLAT = [['Fajr','Subuh'],['Dhuhr','Dzuhur'],['Asr','Ashar'],['Maghrib','Maghrib'],['Isha','Isya']];
const ym = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
let jadwal = null, chart = null;

function tick() {
  const d = new Date();
  $('jam').textContent = d.toLocaleTimeString('id-ID', {hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}).replace(/\./g, ':');
  $('tgl').textContent = d.toLocaleDateString('id-ID', {weekday:'long',day:'numeric',month:'long',year:'numeric'});
  markNext(d);
}

async function loadSholat() {
  const key = 'sholat-' + new Date().toLocaleDateString('en-CA');
  try {
    jadwal = JSON.parse(localStorage.getItem(key));
    if (!jadwal) {
      const u = `https://api.aladhan.com/v1/timingsByCity?city=${encodeURIComponent(CONFIG.KOTA)}&country=${encodeURIComponent(CONFIG.NEGARA)}&method=20`;
      jadwal = (await (await fetch(u)).json()).data.timings;
      localStorage.setItem(key, JSON.stringify(jadwal));
    }
  } catch (e) { console.error(e); }
  if (!jadwal) return;
  $('sholat').innerHTML = SHOLAT.map(([k, n]) => `<li data-k="${k}"><span>${n}</span><b>${jadwal[k].slice(0,5)}</b></li>`).join('');
  markNext(new Date());
}

function markNext(d) {
  if (!jadwal) return;
  const now = d.getHours() * 60 + d.getMinutes();
  const nx = SHOLAT.find(([k]) => { const [h, m] = jadwal[k].slice(0,5).split(':'); return +h * 60 + +m > now; });
  const key = nx ? nx[0] : 'Fajr';
  document.querySelectorAll('#sholat li').forEach(li => li.classList.toggle('next', li.dataset.k === key));
}

async function loadData() {
  try {
    const r = await (await fetch(CONFIG.API)).json();
    render(r.data);
    $('upd').textContent = 'Data diperbarui ' + new Date().toLocaleTimeString('id-ID', {hour:'2-digit',minute:'2-digit'}).replace('.', ':');
  } catch (e) { $('upd').textContent = 'Data belum bisa dimuat, mencoba lagi nanti'; }
}

function render(data) {
  const now = new Date(), sum = (a, j) => a.filter(x => x.jenis === j).reduce((s, x) => s + x.jumlah, 0);
  const bln = data.filter(x => x.tanggal.startsWith(ym(now)));
  $('saldo').textContent = rp(sum(data, 'Masuk') - sum(data, 'Keluar'));
  $('masuk').textContent = rp(sum(bln, 'Masuk'));
  $('keluar').textContent = rp(sum(bln, 'Keluar'));

  const labels = [], mi = [], ke = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1), m = data.filter(x => x.tanggal.startsWith(ym(d)));
    labels.push(d.toLocaleDateString('id-ID', {month:'short'})); mi.push(sum(m, 'Masuk')); ke.push(sum(m, 'Keluar'));
  }
  const ds = [{label:'Pemasukan',data:mi,backgroundColor:'#7fd1a0'},{label:'Pengeluaran',data:ke,backgroundColor:'#ee9a76'}];
  if (chart) { chart.data.labels = labels; chart.data.datasets = ds; chart.update(); }
  else chart = new Chart($('chart'), {type:'bar', data:{labels, datasets:ds}, options:{
    maintainAspectRatio:false, animation:false,
    plugins:{legend:{labels:{color:'#f3ecd9',font:{size:14}}}},
    scales:{x:{ticks:{color:'#9fb8b1',font:{size:14}},grid:{display:false}},
            y:{ticks:{color:'#9fb8b1',callback:v=>(v/1e6)+' jt'},grid:{color:'#24504a'}}}}});

  $('trx').innerHTML = data.map((x, i) => ({...x, i}))
    .sort((a, b) => b.tanggal.localeCompare(a.tanggal) || b.i - a.i).slice(0, 8)
    .map(x => `<tr><td>${new Date(x.tanggal + 'T00:00:00').toLocaleDateString('id-ID',{day:'numeric',month:'short'})}</td>
      <td class="ket">${esc(x.ket)}</td><td class="${x.jenis === 'Masuk' ? 'm' : 'k'}">${x.jenis === 'Masuk' ? '+' : '-'}${rp(x.jumlah)}</td></tr>`).join('');
}

$('nama').textContent = CONFIG.NAMA;
document.title = 'Kas ' + CONFIG.NAMA;
tick(); setInterval(tick, 1000);
loadSholat(); setInterval(loadSholat, 3600e3);
loadData(); setInterval(loadData, CONFIG.REFRESH_MENIT * 60e3);
setInterval(() => location.reload(), 6 * 3600e3);
