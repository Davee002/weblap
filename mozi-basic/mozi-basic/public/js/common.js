// Token mentése, olvasása és törlése localStorage-ban
function setToken(t) { localStorage.setItem('token', t); }
function getToken()  { return localStorage.getItem('token'); }
function clearToken(){ localStorage.removeItem('token'); }

// JWT payload dekódolása a szerepkör kinyeréséhez
function getRoleFromToken() {
  const token = getToken();
  if (!token) return null;
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));
    return payload.role || null;
  } catch {
    return null;
  }
}

// Ha bejelentkezett, az /auth oldalról visszairányítjuk a főoldalra
function redirectAuthPageIfLoggedIn() {
  if (window.location.pathname === '/auth' && getToken()) window.location.replace('/');
}

// Navigációban elrejti a "Belépés" linket, ha be van jelentkezve
function syncAuthNavVisibility() {
  const nav = document.querySelector('.nav-links');
  if (!nav) return;
  const isLoggedIn = !!getToken();
  nav.querySelectorAll('a[href="/auth"]').forEach(a => { a.style.display = isLoggedIn ? 'none' : ''; });
}

// Admin linket ad a navigációba moderátoroknak
function mountAdminLink() {
  const nav = document.querySelector('.nav-links');
  if (!nav || !getToken() || nav.querySelector('[data-admin-link]')) return;
  const role = getRoleFromToken();
  if (role !== 'admin' && role !== 'moderator') return;
  const a = document.createElement('a');
  a.href = '/admin';
  a.textContent = 'Adminisztráció';
  a.setAttribute('data-admin-link', '1');
  const logout = nav.querySelector('[data-logout-link]');
  logout ? nav.insertBefore(a, logout) : nav.appendChild(a);
}

// Kijelentkezés linket ad a navigációba
function mountLogoutLink() {
  const nav = document.querySelector('.nav-links');
  if (!nav || !getToken() || nav.querySelector('[data-logout-link]')) return;
  const a = document.createElement('a');
  a.href = '#';
  a.textContent = 'Kijelentkezés';
  a.className = 'logout-link';
  a.setAttribute('data-logout-link', '1');
  a.addEventListener('click', e => {
    e.preventDefault();
    clearToken();
    window.location.href = '/auth';
  });
  nav.appendChild(a);
}

redirectAuthPageIfLoggedIn();

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => { syncAuthNavVisibility(); mountLogoutLink(); mountAdminLink(); });
} else {
  syncAuthNavVisibility(); mountLogoutLink(); mountAdminLink();
}

// Easter egg: Konami kód aktivál egy véletlenszerű titkos vetítést
(function () {
  const KONAMI = ['ArrowUp','ArrowUp','ArrowDown','ArrowDown','ArrowLeft','ArrowRight','ArrowLeft','ArrowRight','b','a'];
  const FILMS = [
    { cim: 'Sharknado', leiras: 'Cápák. Tornádóban. Ez egy igazi film. Nyert díjakat.' },
    { cim: 'Birdemic', leiras: 'CGI madarak terrorizálnak egy várost. A rendező büszke rá.' },
    { cim: 'Cats (2019)', leiras: 'Senki sem értette. Senki sem felejtette el. Főleg a lábak.' },
    { cim: 'The Room', leiras: '"Oh hi Mark." — Tommy Wiseau, minden jelenetben.' },
    { cim: 'Troll 2', leiras: 'Nincs benne troll. Nincs köze az első részhez. Tökéletes.' },
  ];
  let progress = 0;
  document.addEventListener('keydown', e => {
    progress = e.key === KONAMI[progress] ? progress + 1 : (e.key === KONAMI[0] ? 1 : 0);
    if (progress === KONAMI.length) { progress = 0; showKonamiOverlay(); }
  });
  function showKonamiOverlay() {
    if (document.getElementById('konamiOverlay')) return;
    const film = FILMS[Math.floor(Math.random() * FILMS.length)];
    const overlay = document.createElement('div');
    overlay.id = 'konamiOverlay';
    overlay.innerHTML = `<div id="konamiBox"><div id="konamiLabel">🎬 TITKOS VETÍTÉS 🎬</div><div id="konamiTitle">${film.cim}</div><div id="konamiDesc">${film.leiras}</div><button id="konamiClose">Inkább nem</button></div>`;
    document.body.appendChild(overlay);
    document.getElementById('konamiClose').addEventListener('click', () => overlay.remove());
    overlay.addEventListener('click', e => { if (e.target === overlay) overlay.remove(); });
  }
})();
