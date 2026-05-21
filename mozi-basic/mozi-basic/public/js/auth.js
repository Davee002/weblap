// Általános POST segédfüggvény JSON adattal
async function postJson(url, payload) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  return { ok: res.ok, data: await res.json() };
}

// Üzenet megjelenítése a form alatt (hiba vagy siker)
function showMsg(id, text, isError) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = text;
  el.className = `auth-message ${isError ? 'error' : 'success'}`;
  el.style.display = 'block';
}

// Váltás a regisztrációs és belépési form között
function switchAuthMode(mode) {
  const isReg = mode === 'register';
  document.getElementById('registerForm').classList.toggle('hidden', !isReg);
  document.getElementById('loginForm').classList.toggle('hidden', isReg);
  document.getElementById('showRegister').classList.toggle('active', isReg);
  document.getElementById('showLogin').classList.toggle('active', !isReg);
}

// Regisztrációs form kezelése – elküldi az adatokat a szervernek
async function handleRegister(e) {
  e.preventDefault();
  const username = document.getElementById('registerUsername').value.trim();
  const password = document.getElementById('registerPassword').value;
  const result = await postJson('/api/auth/register', { username, password });
  showMsg('registerMessage', result.ok ? result.data.message : result.data.error, !result.ok);
  if (result.ok) setTimeout(() => switchAuthMode('login'), 1200);
}

// Bejelentkezési form kezelése – token mentése sikeres belépés után
async function handleLogin(e) {
  e.preventDefault();
  const username = document.getElementById('loginUsername').value.trim();
  const password = document.getElementById('loginPassword').value;
  const result = await postJson('/api/auth/login', { username, password });
  if (result.ok) {
    setToken(result.data.token);
    window.location.href = result.data.role === 'moderator' ? '/admin' : '/';
    return;
  }
  showMsg('loginMessage', result.data.error, true);
}

// Eseményfigyelők csatolása a form elemekhez
document.getElementById('showRegister').addEventListener('click', () => switchAuthMode('register'));
document.getElementById('showLogin').addEventListener('click',     () => switchAuthMode('login'));
document.getElementById('registerForm').addEventListener('submit', handleRegister);
document.getElementById('loginForm').addEventListener('submit',    handleLogin);
switchAuthMode('register');
