// Aktuális egyenleg lekérése és megjelenítése a szerveren lévő adatból
async function loadCurrentBalance() {
  const output = document.getElementById('balanceCurrent');
  const token = getToken();
  if (!token) { output.textContent = 'Egyenleg megtekintéséhez jelentkezz be.'; return; }

  const res = await fetch('/api/auth/me', { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) { output.textContent = 'Nem sikerült lekérni az egyenleget.'; return; }

  const data = await res.json();
  output.innerHTML = `${Number(data.balanceHuf).toLocaleString('hu-HU')}<span>Ft</span>`;
}

// Egyenleg feltöltési form kezelése – összeg POST-olása a szerverre
async function handleBalanceSubmit(e) {
  e.preventDefault();
  const msg = document.getElementById('balanceMessage');
  const token = getToken();
  if (!token) { msg.textContent = 'Előbb be kell jelentkezned.'; msg.className = 'message error'; return; }

  const amount = Number(document.getElementById('amountInput').value);
  const res = await fetch('/api/auth/balance/topup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ amountHuf: amount, mode: 'add' })
  });

  const data = await res.json();
  if (!res.ok) { msg.textContent = data.error; msg.className = 'message error'; return; }

  msg.textContent = `${data.message} Új egyenleg: ${Number(data.balanceHuf).toLocaleString('hu-HU')} Ft`;
  msg.className = 'message success';
  loadCurrentBalance();
}

document.getElementById('topupForm').addEventListener('submit', handleBalanceSubmit);
loadCurrentBalance();
