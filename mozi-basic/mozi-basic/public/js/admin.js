// Globális adattárolók az admin panel számára
let adminUsers = [], adminReservations = [], showtimes = [], adminMovies = [];
let balanceMode = 'add';

// Auth header segédfüggvény – minden admin API híváshoz kell
function authHeaders() {
  return { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` };
}

// Üzenet megjelenítése az admin panelen (sikeres vagy hibás), 4 mp után eltűnik
function setMessage(text, isError = false) {
  const msg = document.getElementById('adminMessage');
  if (!msg) return;
  msg.textContent = text;
  msg.className = isError ? 'error' : 'success';
  msg.style.display = 'block';
  setTimeout(() => { msg.style.display = 'none'; msg.textContent = ''; }, 4000);
}

// Dátum formázása rövid, olvasható alakra
function formatDT(val) {
  const dt = new Date(val);
  return isNaN(dt) ? val : dt.toLocaleString('hu-HU', { month:'short', day:'numeric', weekday:'short', hour:'2-digit', minute:'2-digit' });
}

// Statisztika számok frissítése a négy kártyán
function updateStats() {
  document.getElementById('statUsers').textContent        = adminUsers.length;
  document.getElementById('statMovies').textContent       = adminMovies.length;
  document.getElementById('statShowtimes').textContent    = showtimes.length;
  document.getElementById('statReservations').textContent = adminReservations.length;
}

// Felhasználó szűrők nullázása
function resetFilter(type) {
  if (type === 'user')  { document.getElementById('filterUserName').value = ''; document.getElementById('filterUserRole').value = ''; renderUsers(); }
  if (type === 'movie') { document.getElementById('filterMovieTitle').value = ''; renderMovies(); }
  if (type === 'showtime') {
    ['filterShowtimeMovie','filterShowtimeRoom','filterShowtimeDay','filterShowtimeMinPrice','filterShowtimeMaxPrice'].forEach(id => { document.getElementById(id).value = ''; });
    renderShowtimes();
  }
  if (type === 'resv') { ['filterResvUser','filterResvMovie','filterResvRoom'].forEach(id => { document.getElementById(id).value = ''; }); renderReservations(); }
}

// Felhasználók táblázatos megjelenítése névszűréssel és törlés gombbal
function renderUsers() {
  const list = document.getElementById('adminUserList');
  if (!list) return;
  const name = document.getElementById('filterUserName')?.value.toLowerCase() || '';
  const role = document.getElementById('filterUserRole')?.value || '';
  const filtered = adminUsers.filter(u => (!name || u.username.toLowerCase().includes(name)) && (!role || u.role === role));
  list.innerHTML = filtered.length === 0 ? '<tr><td colspan="5" style="padding:16px;text-align:center">Nincs találat</td></tr>' : '';
  filtered.forEach(u => {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${u.id}</td><td><strong>${u.username}</strong></td><td><span class="tag ${u.role==='moderator'?'room':''}">${u.role}</span></td><td>${u.balanceHuf} Ft</td><td>${u.role!=='moderator' ? `<button data-del-user="${u.id}" class="delete-btn">Törlés</button>` : '—'}</td>`;
    list.appendChild(tr);
  });
  list.querySelectorAll('[data-del-user]').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (!confirm('Biztosan törlöd? A foglalásai is törlődnek!')) return;
      const res = await fetch(`/api/admin/users/${btn.dataset.delUser}`, { method:'DELETE', headers: authHeaders() });
      res.ok ? (setMessage('Felhasználó törölve!'), await loadAllData()) : setMessage((await res.json()).error, true);
    });
  });
}

// Felhasználó legördülők feltöltése (egyenleg, foglalás létrehozás/szerkesztés)
function fillUserSelects() {
  ['balanceUserSelect','createUserSelect','editUserSelect'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.innerHTML = '';
    adminUsers.forEach(u => { el.innerHTML += `<option value="${u.id}">${u.username} (${u.role}) – ${u.balanceHuf} Ft</option>`; });
  });
}

document.getElementById('filterUserName')?.addEventListener('input', renderUsers);
document.getElementById('filterUserRole')?.addEventListener('change', renderUsers);

// Filmek táblázatos megjelenítése plakáttal, cím szűréssel és törlés gombbal
function renderMovies() {
  const list = document.getElementById('adminMovieList');
  const movieSelect = document.getElementById('showtimeMovieSelect');
  if (!list) return;
  const title = document.getElementById('filterMovieTitle')?.value.toLowerCase() || '';
  const filtered = adminMovies.filter(m => !title || m.title.toLowerCase().includes(title));
  list.innerHTML = '';
  if (movieSelect) movieSelect.innerHTML = '';
  filtered.forEach(m => {
    list.innerHTML += `<tr><td>${m.id}</td><td><img src="${m.imageUrl}" style="width:40px;height:60px;object-fit:cover;border-radius:4px;" /></td><td><strong>${m.title}</strong></td><td><button data-del-movie="${m.id}" class="delete-btn">Törlés</button></td></tr>`;
    if (movieSelect) movieSelect.innerHTML += `<option value="${m.id}">${m.title}</option>`;
  });
  list.querySelectorAll('[data-del-movie]').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (!confirm('Biztosan törlöd? A vetítések és foglalások is törlődnek!')) return;
      const res = await fetch(`/api/movies/${btn.dataset.delMovie}`, { method:'DELETE', headers: authHeaders() });
      res.ok ? (setMessage('Film törölve!'), await loadAllData()) : null;
    });
  });
}

document.getElementById('filterMovieTitle')?.addEventListener('input', renderMovies);

// Vetítés szűrő legördülőket feltölti termekkel és napokkal
function fillShowtimeFilters() {
  const rooms = [...new Set(showtimes.map(s => s.roomName))].sort();
  const days  = [...new Set(showtimes.map(s => new Date(s.startTime).toLocaleDateString('hu-HU', { weekday:'long' })))];
  ['filterShowtimeRoom','filterResvRoom'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    const prev = el.value;
    el.innerHTML = `<option value="">Minden terem</option>`;
    rooms.forEach(r => { el.innerHTML += `<option value="${r}">${r}</option>`; });
    el.value = prev;
  });
  const dayEl = document.getElementById('filterShowtimeDay');
  if (dayEl) { dayEl.innerHTML = `<option value="">Minden nap</option>`; days.forEach(d => { dayEl.innerHTML += `<option value="${d}">${d}</option>`; }); }
}

// Vetítések táblázatos megjelenítése szűréssel és törlés gombbal
function renderShowtimes() {
  const list = document.getElementById('adminShowtimeList');
  if (!list) return;
  const movie = document.getElementById('filterShowtimeMovie')?.value.toLowerCase() || '';
  const room  = document.getElementById('filterShowtimeRoom')?.value  || '';
  const day   = document.getElementById('filterShowtimeDay')?.value   || '';
  const minP  = Number(document.getElementById('filterShowtimeMinPrice')?.value) || 0;
  const maxP  = Number(document.getElementById('filterShowtimeMaxPrice')?.value) || Infinity;
  const filtered = showtimes.filter(s => {
    const sDay = new Date(s.startTime).toLocaleDateString('hu-HU', { weekday:'long' });
    return (!movie || s.movieTitle.toLowerCase().includes(movie)) && (!room || s.roomName === room) && (!day || sDay === day) && s.seatPriceHuf >= minP && s.seatPriceHuf <= maxP;
  });
  list.innerHTML = filtered.length === 0 ? '<tr><td colspan="6" style="padding:16px;text-align:center">Nincs találat</td></tr>' : '';
  filtered.forEach(s => {
    list.innerHTML += `<tr><td>${s.id}</td><td><strong>${s.movieTitle}</strong></td><td>${s.roomName}</td><td>${formatDT(s.startTime)}</td><td>${s.seatPriceHuf} Ft</td><td><button data-del-show="${s.id}" class="delete-btn">Törlés</button></td></tr>`;
  });
  list.querySelectorAll('[data-del-show]').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (!confirm('Biztosan törlöd? A foglalások is törlődnek!')) return;
      const res = await fetch(`/api/admin/showtimes/${btn.dataset.delShow}`, { method:'DELETE', headers: authHeaders() });
      res.ok ? (setMessage('Vetítés törölve!'), await loadAllData()) : null;
    });
  });
}

// Vetítés legördülőket feltölti (foglalás létrehozás/szerkesztés formokhoz)
function fillShowtimeSelects() {
  ['createShowtimeSelect','editShowtimeSelect'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    const prev = el.value;
    el.innerHTML = '';
    showtimes.forEach(s => { el.innerHTML += `<option value="${s.id}">${s.id} | ${s.movieTitle} | ${s.roomName} | ${formatDT(s.startTime)}</option>`; });
    if (prev) el.value = prev;
  });
}

['filterShowtimeMovie','filterShowtimeMinPrice','filterShowtimeMaxPrice'].forEach(id => document.getElementById(id)?.addEventListener('input', renderShowtimes));
['filterShowtimeRoom','filterShowtimeDay'].forEach(id => document.getElementById(id)?.addEventListener('change', renderShowtimes));

// Foglalások táblázatos megjelenítése szűréssel és törlés gombbal
function renderReservations() {
  const list = document.getElementById('reservationList');
  if (!list) return;
  const user  = document.getElementById('filterResvUser')?.value.toLowerCase()  || '';
  const movie = document.getElementById('filterResvMovie')?.value.toLowerCase() || '';
  const room  = document.getElementById('filterResvRoom')?.value || '';
  const filtered = adminReservations.filter(r => (!user || (r.username||'').toLowerCase().includes(user)) && (!movie || (r.movieTitle||'').toLowerCase().includes(movie)) && (!room || r.roomName === room));
  list.innerHTML = filtered.length === 0 ? '<tr><td colspan="6" style="padding:16px;text-align:center">Nincs találat</td></tr>' : '';
  filtered.forEach(r => {
    const showtimeStr = (r.roomName && r.startTime) ? `${r.roomName} | ${formatDT(r.startTime)}` : 'Ismeretlen';
    const seatStr     = (r.rowNum != null) ? `${r.rowNum}. sor / ${r.seatNum}. szék` : 'Ismeretlen';
    list.innerHTML += `<tr><td>${r.id}</td><td><strong>${r.username||'?'}</strong></td><td>${r.movieTitle||'?'}</td><td>${showtimeStr}</td><td>${seatStr}</td><td><button data-del-resv="${r.id}" class="delete-btn">Törlés</button></td></tr>`;
  });
  list.querySelectorAll('[data-del-resv]').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (!confirm('Biztosan törlöd ezt a foglalást?')) return;
      const res = await fetch(`/api/admin/reservations/${btn.dataset.delResv}`, { method:'DELETE', headers: authHeaders() });
      res.ok ? (setMessage('Foglalás törölve!'), await loadAllData()) : null;
    });
  });
}

// Foglalás legördülőt feltölti szerkesztési formhoz
function fillReservationSelect() {
  const sel = document.getElementById('editReservationSelect');
  if (!sel) return;
  sel.innerHTML = '';
  adminReservations.forEach(r => { sel.innerHTML += `<option value="${r.id}">ID: ${r.id} | ${r.username||'?'} | ${r.movieTitle||'?'}</option>`; });
}

['filterResvUser','filterResvMovie'].forEach(id => document.getElementById(id)?.addEventListener('input', renderReservations));
document.getElementById('filterResvRoom')?.addEventListener('change', renderReservations);

// Szabad székek betöltése egy vetítéshez – foglalás formokhoz
async function loadAvailableSeats(showtimeId, targetId) {
  const target = document.getElementById(targetId);
  if (!target || !showtimeId) return;
  const res = await fetch(`/api/showtimes/${showtimeId}/seats`);
  if (!res.ok) { target.innerHTML = ''; return; }
  const seats = await res.json();
  target.innerHTML = '';
  seats.filter(s => !s.isReserved).forEach(s => { target.innerHTML += `<option value="${s.id}">${s.rowNum}. sor / ${s.seatNum}. szék</option>`; });
}

document.getElementById('createShowtimeSelect')?.addEventListener('change', e => loadAvailableSeats(Number(e.target.value), 'createSeatSelect'));
document.getElementById('editShowtimeSelect')?.addEventListener('change',   e => loadAvailableSeats(Number(e.target.value), 'editSeatSelect'));

// Egyenleg módosítási form – növelés vagy beállítás a kiválasztott felhasználónál
document.getElementById('adminBalanceForm')?.addEventListener('submit', async e => {
  e.preventDefault();
  const res = await fetch(`/api/admin/users/${document.getElementById('balanceUserSelect').value}/balance`, {
    method:'PATCH', headers: authHeaders(),
    body: JSON.stringify({ amountHuf: Number(document.getElementById('balanceAmountInput').value), mode: balanceMode })
  });
  res.ok ? (setMessage('Egyenleg frissítve!'), await loadAllData()) : null;
});

document.getElementById('balanceModeAdd')?.addEventListener('click', () => { balanceMode='add'; document.getElementById('balanceModeAdd').classList.add('active'); document.getElementById('balanceModeSet').classList.remove('active'); });
document.getElementById('balanceModeSet')?.addEventListener('click', () => { balanceMode='set'; document.getElementById('balanceModeSet').classList.add('active'); document.getElementById('balanceModeAdd').classList.remove('active'); });

// Új film rögzítése – cím és plakát URL POST-olása a szervernek
document.getElementById('adminAddMovieForm')?.addEventListener('submit', async e => {
  e.preventDefault();
  const res = await fetch('/api/movies', {
    method:'POST', headers: authHeaders(),
    body: JSON.stringify({ title: document.getElementById('movieTitleInput').value.trim(), imageUrl: document.getElementById('movieImageUrlInput').value.trim() })
  });
  res.ok ? (setMessage('Film hozzáadva!'), e.target.reset(), await loadAllData()) : setMessage((await res.json()).error||'Hiba!', true);
});

// Terem legördülőt feltölti a meglévő termekkel
function fillShowtimeRoomSelect() {
  const el = document.getElementById('showtimeRoomInput');
  if (!el) return;
  const rooms = [...new Set(showtimes.map(s => s.roomName))].sort();
  const prev = el.value;
  el.innerHTML = '<option value="">Válassz termet</option>';
  rooms.forEach(r => { el.innerHTML += `<option value="${r}">${r}</option>`; });
  if (prev) el.value = prev;
}

// A dátumválasztó min/max értékeit a mai napra és 2 hétre állítja
function setDatePickerRange() {
  const input = document.getElementById('showtimeDayInput');
  if (!input) return;
  const toStr = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  const today = new Date();
  const max   = new Date(today);
  max.setDate(today.getDate() + 13);
  input.min = toStr(today);
  input.max = toStr(max);
  if (!input.value) input.value = toStr(today);
}

// Új vetítés meghirdetése – film, dátum, idő, terem, ár POST-olása
document.getElementById('adminAddShowtimeForm')?.addEventListener('submit', async e => {
  e.preventDefault();
  const startTime = `${document.getElementById('showtimeDayInput').value}T${document.getElementById('showtimeTimeInput').value}:00`;
  const res = await fetch('/api/admin/showtimes', {
    method:'POST', headers: authHeaders(),
    body: JSON.stringify({ movieId: document.getElementById('showtimeMovieSelect').value, startTime, roomName: document.getElementById('showtimeRoomInput').value, seatPriceHuf: document.getElementById('showtimePriceInput').value })
  });
  const data = await res.json();
  res.ok ? (setMessage('Vetítés kiírva!'), e.target.reset(), setDatePickerRange(), await loadAllData()) : setMessage(data.error||'Hiba!', true);
});

// Új foglalás létrehozása adminisztrátori felületről
document.getElementById('adminCreateReservationForm')?.addEventListener('submit', async e => {
  e.preventDefault();
  const res = await fetch('/api/admin/reservations', {
    method:'POST', headers: authHeaders(),
    body: JSON.stringify({ userId: document.getElementById('createUserSelect').value, showtimeId: document.getElementById('createShowtimeSelect').value, seatId: document.getElementById('createSeatSelect').value })
  });
  res.ok ? (setMessage('Foglalás létrehozva!'), await loadAllData()) : null;
});

// Foglalás módosítása – felhasználó, vetítés, szék frissítése
document.getElementById('adminEditReservationForm')?.addEventListener('submit', async e => {
  e.preventDefault();
  const res = await fetch(`/api/admin/reservations/${document.getElementById('editReservationSelect').value}`, {
    method:'PATCH', headers: authHeaders(),
    body: JSON.stringify({ userId: document.getElementById('editUserSelect').value, showtimeId: document.getElementById('editShowtimeSelect').value, seatId: document.getElementById('editSeatSelect').value })
  });
  res.ok ? (setMessage('Foglalás frissítve!'), await loadAllData()) : null;
});

// Szavazás aktuális állásának megjelenítése az admin panelen
async function renderPollAdmin() {
  const list = document.getElementById('pollAdminList');
  if (!list) return;
  const options = await (await fetch('/api/poll')).json();
  list.innerHTML = '';
  options.forEach(o => { list.innerHTML += `<div class="poll-admin-row"><span>${o.label}</span><strong>${o.votes} szavazat</strong></div>`; });
}

document.getElementById('resetPollBtn')?.addEventListener('click', async () => {
  if (!confirm('Biztosan nullázni szeretnéd az összes szavazatot?')) return;
  const res = await fetch('/api/admin/poll/reset', { method:'POST', headers: authHeaders() });
  const data = await res.json();
  res.ok ? setMessage(data.message) : setMessage(data.error, true);
  if (res.ok) renderPollAdmin();
});

// Összes admin adat betöltése az API-ból és a táblázatok frissítése
async function loadAllData() {
  if (!getToken()) return setMessage('Admin jog szükséges.', true);
  const [usersRes, showRes, moviesRes, resvRes] = await Promise.all([
    fetch('/api/admin/users', { headers: authHeaders() }),
    fetch('/api/schedule'),
    fetch('/api/movies'),
    fetch('/api/admin/reservations', { headers: authHeaders() })
  ]);
  if (usersRes.ok)  adminUsers         = await usersRes.json();
  if (showRes.ok)   showtimes          = await showRes.json();
  if (moviesRes.ok) adminMovies        = (await moviesRes.json()).map(m => ({ ...m, imageUrl: m.imageUrl || m.image_url }));
  if (resvRes.ok)   adminReservations  = await resvRes.json();

  updateStats(); fillUserSelects(); fillShowtimeSelects(); fillShowtimeFilters();
  fillShowtimeRoomSelect(); fillReservationSelect();
  renderUsers(); renderMovies(); renderShowtimes(); renderReservations();
  setDatePickerRange();

  const cSt = document.getElementById('createShowtimeSelect');
  if (cSt?.value) loadAvailableSeats(Number(cSt.value), 'createSeatSelect');
  const eSt = document.getElementById('editShowtimeSelect');
  if (eSt?.value) loadAvailableSeats(Number(eSt.value), 'editSeatSelect');

  renderPollAdmin();
}

loadAllData();
