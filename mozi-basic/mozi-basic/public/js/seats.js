// Globális változók a jelenlegi vetítéshez és a kiválasztott székekhez
let allShowtimes = [];
let selectedSeatIds = new Set();
let lockedShowtimeId = null;

const showtimeSelect  = document.getElementById('showtimeSelect');
const showtimePicker  = document.getElementById('showtimePicker');
const seatGrid        = document.getElementById('seatGrid');
const reserveMessage  = document.getElementById('reserveMessage');
const hoverInfo       = document.getElementById('hoverInfo');
const selectedSummary = document.getElementById('selectedSummary');
const showtimeSummary = document.getElementById('showtimeSummary');
const voteOptionsEl   = document.getElementById('voteOptions');
const balanceInfo     = document.getElementById('balanceInfo');

// Dátum + idő formázása magyar lokalizációval
function formatDateTime(v) {
  const dt = new Date(v.replace(' ','T'));
  return isNaN(dt) ? v : dt.toLocaleString('hu-HU', { month:'short', day:'numeric', hour:'2-digit', minute:'2-digit' });
}

// Csak az óra:perc megjelenítése
function formatHour(v) {
  const dt = new Date(v.replace(' ','T'));
  return isNaN(dt) ? v.slice(11,16) : dt.toLocaleTimeString('hu-HU', { hour:'2-digit', minute:'2-digit' });
}

// Vetítések nap + terem szerint csoportosítva a legördülőhöz
function groupByDayAndRoom(items) {
  const map = new Map();
  items.forEach(item => {
    const key = `${item.dayName}__${item.roomName}`;
    if (!map.has(key)) map.set(key, { dayName: item.dayName, roomName: item.roomName, items: [] });
    map.get(key).items.push(item);
  });
  return Array.from(map.values());
}

// Visszaadja az éppen kiválasztott vetítést
function getCurrentShowtime() {
  return allShowtimes.find(s => s.id === Number(showtimeSelect.value));
}

// Frissíti a kiválasztott ülések számát és az összeget
function updatePriceSummary() {
  const s = getCurrentShowtime();
  const total = s ? selectedSeatIds.size * s.seatPriceHuf : 0;
  selectedSummary.textContent = `Kiválasztott ülések: ${selectedSeatIds.size} | Összeg: ${total} Ft`;
}

// Ülőhely gomb létrehozása – klikk: kiválasztás, hover: info szöveg
function renderSeatButton(seat) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = seat.isReserved === 1 ? 'seat reserved' : 'seat free';
  btn.innerHTML = `<span class="seat-number">${seat.rowNum}-${seat.seatNum}</span>`;
  btn.disabled = seat.isReserved === 1;

  btn.addEventListener('click', () => {
    if (seat.isReserved === 1) return;
    selectedSeatIds.has(seat.id) ? (selectedSeatIds.delete(seat.id), btn.classList.remove('selected'))
                                 : (selectedSeatIds.add(seat.id),    btn.classList.add('selected'));
    updatePriceSummary();
  });

  // onmouseover esemény: szék állapotának megjelenítése
  btn.addEventListener('mouseover', () => {
    hoverInfo.textContent = `Sor ${seat.rowNum}, ülés ${seat.seatNum} – ${seat.isReserved === 1 ? 'foglalt' : 'szabad'}`;
  });

  return btn;
}

// Kiválasztott vetítés székeinek betöltése a rácsba
async function loadSeatsForShowtime() {
  const s = getCurrentShowtime();
  if (!s) return;
  selectedSeatIds = new Set();
  updatePriceSummary();
  showtimeSummary.innerHTML = `<strong>${s.roomName}</strong> | ${s.movieTitle} | ${formatDateTime(s.startTime)} | ${s.seatPriceHuf} Ft / ülőhely`;
  const seats = await (await fetch(`/api/showtimes/${s.id}/seats`)).json();
  seatGrid.innerHTML = '';
  seats.forEach(seat => seatGrid.appendChild(renderSeatButton(seat)));
}

// Összes vetítés betöltése és a legördülő feltöltése nap/terem csoportokkal
async function loadShowtimes() {
  allShowtimes = await (await fetch('/api/schedule')).json();
  lockedShowtimeId = Number(new URLSearchParams(window.location.search).get('showtimeId')) || null;
  showtimeSelect.innerHTML = '';
  groupByDayAndRoom(allShowtimes).forEach(group => {
    const og = document.createElement('optgroup');
    og.label = `${group.dayName} | ${group.roomName}`;
    group.items.forEach(item => {
      const opt = document.createElement('option');
      opt.value = item.id;
      opt.textContent = `${formatHour(item.startTime)} - ${item.movieTitle} (${item.seatPriceHuf} Ft)`;
      if (lockedShowtimeId && item.id === lockedShowtimeId) opt.selected = true;
      og.appendChild(opt);
    });
    showtimeSelect.appendChild(og);
  });
  showtimePicker.classList.toggle('hidden', !!lockedShowtimeId);
  await loadSeatsForShowtime();
}

// Aktuális egyenleg lekérése és megjelenítése
async function loadBalance() {
  const token = getToken();
  if (!token) { balanceInfo.textContent = 'Egyenleg megjelenítéséhez jelentkezz be.'; return; }
  const res = await fetch('/api/auth/me', { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) { balanceInfo.textContent = 'Egyenleg nem kérhető le.'; return; }
  const user = await res.json();
  balanceInfo.textContent = `Jelenlegi egyenleg: ${user.balanceHuf} Ft`;
}

// Szavazás lehetőségeinek betöltése – foglaláshoz opcionálisan csatolható
async function loadVoteOptions() {
  const options = await (await fetch('/api/poll')).json();
  voteOptionsEl.innerHTML = '';
  const noneLine = document.createElement('label');
  noneLine.className = 'radio-line';
  noneLine.innerHTML = `<input type="radio" name="voteOption" value="" checked /> None - most nem szavazok`;
  voteOptionsEl.appendChild(noneLine);
  options.forEach(o => {
    const line = document.createElement('label');
    line.className = 'radio-line';
    line.innerHTML = `<input type="radio" name="voteOption" value="${o.id}" /> ${o.label} (${o.votes} szavazat)`;
    voteOptionsEl.appendChild(line);
  });
}

// Foglalás elküldése a szerverre – egyenleg levonás + szavazat rögzítés
async function handleReserveSubmit(e) {
  e.preventDefault();
  const token = getToken();
  if (!token) { reserveMessage.textContent = 'Foglaláshoz előbb be kell jelentkezni.'; reserveMessage.className = 'message error'; return; }
  const s = getCurrentShowtime();
  if (!s) { reserveMessage.textContent = 'Válassz időpontot.'; reserveMessage.className = 'message error'; return; }
  if (!selectedSeatIds.size) { reserveMessage.textContent = 'Válassz legalább 1 ülést.'; reserveMessage.className = 'message error'; return; }

  const voteOptionId = Number((document.querySelector('input[name="voteOption"]:checked') || {}).value) || null;
  const res = await fetch('/api/reservations/bundle', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ showtimeId: s.id, seatIds: Array.from(selectedSeatIds), voteOptionId })
  });

  const data = await res.json();
  if (!res.ok) {
    const hint = data.currentBalanceHuf ? ` Szükséges: ${data.neededHuf} Ft, elérhető: ${data.currentBalanceHuf} Ft.` : '';
    reserveMessage.textContent = `${data.error}${hint}`;
    reserveMessage.className = 'message error';
    return;
  }

  reserveMessage.textContent = `${data.message} Ülések: ${data.seatCount}, összesen: ${data.totalPriceHuf} Ft${data.voted ? ' + szavazat rögzítve' : ''}`;
  reserveMessage.className = 'message success';
  selectedSeatIds = new Set();
  updatePriceSummary();
  balanceInfo.textContent = `Jelenlegi egyenleg: ${data.remainingBalanceHuf} Ft`;
  await loadSeatsForShowtime();
  await loadVoteOptions();
}

// Eseményfigyelők csatolása a vetítés-választóhoz és a foglalás formhoz
showtimeSelect.addEventListener('change', loadSeatsForShowtime);
document.getElementById('reserveForm').addEventListener('submit', handleReserveSubmit);

loadShowtimes();
loadVoteOptions();
loadBalance();
