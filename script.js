const $ = id => document.getElementById(id);
const rp = n => 'Rp ' + Math.round(n).toLocaleString('id-ID');
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const ym = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
const hm = s => s.slice(0, 5);
const T = '\uFE0E'; // paksa ikon tampil sebagai simbol, bukan emoji
let jadwal = null, waktu = [];

function plus(s, m) {
  const [h, mi] = hm(s).split(':').map(Number), t = h * 60 + mi + m;
  return String(Math.floor(t / 60) % 24).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0');
}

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
  waktu = [ // tmb = waktu tambahan (tidak ikut ditandai "berikutnya")
    {k:'Imsak', n:'Imsak', i:'☾', t:hm(jadwal.Imsak), tmb:1},
    {k:'Fajr', n:'Subuh', i:'✧', t:hm(jadwal.Fajr)},
    {k:'Dhuha', n:'Dhuha', i:'☼', t:plus(jadwal.Sunrise, CONFIG.DHUHA_MENIT || 24), tmb:1},
    {k:'Dhuhr', n:'Dzuhur', i:'☀', t:hm(jadwal.Dhuhr)},
    {k:'Asr', n:'Ashar', i:'◐', t:hm(jadwal.Asr)},
    {k:'Maghrib', n:'Maghrib', i:'◑', t:hm(jadwal.Maghrib)},
    {k:'Isha', n:'Isya', i:'☽', t:hm(jadwal.Isha)}
  ];
  $('sholat').innerHTML = waktu.map(w =>
    `<li class="prayer-item" data-k="${w.k}"><span class="prayer-icon">${w.i + T}</span><div><span class="prayer-name">${w.n}</span><strong>${w.t}</strong></div></li>`).join('');
  markNext(new Date());
}

function markNext(d) {
  if (!waktu.length) return;
  const now = d.getHours() * 60 + d.getMinutes();
  const nx = waktu.find(w => !w.tmb && +w.t.split(':')[0] * 60 + +w.t.split(':')[1] > now) || waktu.find(w => w.k === 'Fajr');
  document.querySelectorAll('.prayer-item').forEach(li => li.classList.toggle('active', li.dataset.k === nx.k));
}

async function loadData() {
  try {
    const r = await (await fetch(CONFIG.API)).json();
    setPengumuman(r.pengumuman);
    render(r.data);
    $('upd').textContent = 'Diperbarui ' + new Date().toLocaleTimeString('id-ID', {hour:'2-digit',minute:'2-digit'}).replace('.', ':');
  } catch (e) { $('upd').textContent = 'Data belum bisa dimuat, mencoba lagi nanti'; }
}

let pengList = [], pengIdx = 0, pengTimer = null;
function tampilPeng(i, animasi) {
  const p = $('peng-teks'), tulis = () => {
    p.textContent = pengList[i]; p.classList.remove('out');
    $('peng-no').textContent = pengList.length > 1 ? (i + 1) + '/' + pengList.length : '';
  };
  if (animasi) { p.classList.add('out'); setTimeout(tulis, 350); } else tulis();
}
function setPengumuman(list) {
  list = Array.isArray(list) ? list : [];
  if (JSON.stringify(list) === JSON.stringify(pengList)) return;
  pengList = list; pengIdx = 0; clearInterval(pengTimer);
  $('peng').hidden = !list.length;
  if (!list.length) return;
  tampilPeng(0, false);
  if (list.length > 1) pengTimer = setInterval(() => { pengIdx = (pengIdx + 1) % pengList.length; tampilPeng(pengIdx, true); }, 10000);
}

let lastData = null;
const fit = el => { while (el.scrollHeight > el.clientHeight + 1 && el.children.length > 1) el.lastElementChild.remove(); };

function render(data) {
  lastData = data;
  const sum = (a, j) => a.filter(x => x.jenis === j).reduce((s, x) => s + x.jumlah, 0);
  const bln = data.filter(x => x.tanggal.startsWith(ym(new Date())));
  const masuk = sum(bln, 'Masuk'), keluar = sum(bln, 'Keluar'), selisih = masuk - keluar;
  $('saldo').textContent = rp(sum(data, 'Masuk') - sum(data, 'Keluar'));
  $('panah').textContent = selisih >= 0 ? '↗' : '↘';
  $('ket-saldo').textContent = selisih >= 0 ? 'Bulan ini kas bertambah ' + rp(selisih) : 'Bulan ini kas berkurang ' + rp(-selisih);
  $('masuk').textContent = rp(masuk);
  $('keluar').textContent = rp(keluar);

  const top = bln.filter(x => x.jenis === 'Keluar').sort((a, b) => b.jumlah - a.jumlah).slice(0, 5);
  $('top').innerHTML = top.length
    ? top.map(x => `<li><div><span>${esc(x.ket)}</span><b>${rp(x.jumlah)}</b></div><div class="bar"><i style="width:${Math.max(4, x.jumlah / top[0].jumlah * 100)}%"></i></div></li>`).join('')
    : '<li class="kosong">Belum ada pengeluaran bulan ini</li>';

  const baris = data.map((x, i) => ({...x, i}))
    .sort((a, b) => b.tanggal.localeCompare(a.tanggal) || b.i - a.i).slice(0, 15);
  $('trx').innerHTML = baris.length ? baris.map(x => {
    const tgl = new Date(x.tanggal + 'T00:00:00').toLocaleDateString('id-ID', {day:'numeric',month:'short'});
    const msk = x.jenis === 'Masuk';
    return `<div class="transaction-row"><span class="transaction-date">${tgl}</span><span class="transaction-name">${esc(x.ket)}</span><strong class="${msk ? '' : 'k'}">${msk ? '+' : '-'}${rp(x.jumlah)}</strong></div>`;
  }).join('') : '<p class="kosong">Belum ada transaksi</p>';

  fit($('trx')); fit($('top')); // tampilkan sebanyak yang muat di layar
}
window.addEventListener('resize', () => lastData && render(lastData));

$('nama').textContent = CONFIG.NAMA;
$('nama2').textContent = CONFIG.NAMA;
document.title = 'Kas ' + CONFIG.NAMA;
tick(); setInterval(tick, 1000);
loadSholat(); setInterval(loadSholat, 3600e3);
loadData(); setInterval(loadData, CONFIG.REFRESH_MENIT * 60e3);
setInterval(() => location.reload(), 6 * 3600e3);
