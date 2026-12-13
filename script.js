const $ = id => document.getElementById(id);
const rp = n => 'Rp ' + Math.round(n).toLocaleString('id-ID');
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const ym = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
const hm = s => s.slice(0, 5);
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
    {k:'Imsak', n:'Imsak', t:hm(jadwal.Imsak), tmb:1},
    {k:'Fajr', n:'Subuh', t:hm(jadwal.Fajr)},
    {k:'Dhuha', n:'Dhuha', t:plus(jadwal.Sunrise, CONFIG.DHUHA_MENIT || 20), tmb:1},
    {k:'Dhuhr', n:'Dzuhur', t:hm(jadwal.Dhuhr)},
    {k:'Asr', n:'Ashar', t:hm(jadwal.Asr)},
    {k:'Maghrib', n:'Maghrib', t:hm(jadwal.Maghrib)},
    {k:'Isha', n:'Isya', t:hm(jadwal.Isha)}
  ];
  $('sholat').innerHTML = waktu.map(w => `<li data-k="${w.k}" class="${w.tmb ? 'tmb' : ''}"><span>${w.n}</span><b>${w.t}</b></li>`).join('');
  markNext(new Date());
}

function markNext(d) {
  if (!waktu.length) return;
  const now = d.getHours() * 60 + d.getMinutes();
  const nx = waktu.find(w => !w.tmb && +w.t.split(':')[0] * 60 + +w.t.split(':')[1] > now) || waktu.find(w => w.k === 'Fajr');
  document.querySelectorAll('#sholat li').forEach(li => li.classList.toggle('next', li.dataset.k === nx.k));
}

async function loadData() {
  try {
    const r = await (await fetch(CONFIG.API)).json();
    render(r.data);
    $('upd').textContent = 'Data diperbarui ' + new Date().toLocaleTimeString('id-ID', {hour:'2-digit',minute:'2-digit'}).replace('.', ':');
  } catch (e) { $('upd').textContent = 'Data belum bisa dimuat, mencoba lagi nanti'; }
}

function render(data) {
  const sum = (a, j) => a.filter(x => x.jenis === j).reduce((s, x) => s + x.jumlah, 0);
  const bln = data.filter(x => x.tanggal.startsWith(ym(new Date())));
  const masuk = sum(bln, 'Masuk'), keluar = sum(bln, 'Keluar'), selisih = masuk - keluar;
  $('saldo').textContent = rp(sum(data, 'Masuk') - sum(data, 'Keluar'));
  $('ket-saldo').textContent = selisih >= 0 ? 'Bulan ini kas bertambah ' + rp(selisih) : 'Bulan ini kas berkurang ' + rp(-selisih);
  $('masuk').textContent = rp(masuk);
  $('keluar').textContent = rp(keluar);

  const top = bln.filter(x => x.jenis === 'Keluar').sort((a, b) => b.jumlah - a.jumlah).slice(0, 4);
  $('top').innerHTML = top.length
    ? top.map(x => `<li><div><span>${esc(x.ket)}</span><b>${rp(x.jumlah)}</b></div><div class="bar"><i style="width:${Math.max(4, x.jumlah / top[0].jumlah * 100)}%"></i></div></li>`).join('')
    : '<li class="kosong">Belum ada pengeluaran bulan ini</li>';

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
