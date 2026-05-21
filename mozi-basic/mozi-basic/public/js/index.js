// Időpont formázása óra:perc alakra
function formatHour(v) {
  const dt = new Date((v.replace ? v.replace(' ','T') : v));
  return isNaN(dt) ? v.slice(11,16) : dt.toLocaleTimeString('hu-HU', { hour:'2-digit', minute:'2-digit' });
}

// Szöveg első betűjének nagybetűsítése
function capitalize(s) { return s ? s[0].toUpperCase() + s.slice(1) : s; }

// ===== CAROUSEL =====
let carouselIndex = 0, carouselItems = [], carouselTimer = null;

// Főoldali képkaruzel létrehozása a vetítések plakátjaiból
function buildCarousel(rows) {
  const track = document.getElementById('carouselTrack');
  const dots  = document.getElementById('carouselDots');
  if (!track) return;
  const seen = new Set();
  carouselItems = rows.filter(r => r.imageUrl && !seen.has(r.movieId) && seen.add(r.movieId));
  if (!carouselItems.length) { document.getElementById('heroCarousel').style.display = 'none'; return; }
  track.innerHTML = dots.innerHTML = '';
  carouselItems.forEach((item, i) => {
    const slide = document.createElement('div');
    slide.className = 'carousel-slide';
    slide.innerHTML = `<img src="${item.imageUrl}" alt="${item.movieTitle}" loading="${i===0?'eager':'lazy'}" /><div class="carousel-slide-info"><h2>${item.movieTitle}</h2><p>${item.roomName} &bull; ${formatHour(item.startTime)} &bull; ${item.seatPriceHuf} Ft / ülőhely</p><a href="/seats?showtimeId=${item.id}" class="reserve-link" style="font-size:1rem;padding:10px 24px;">Jegyfoglalás</a></div>`;
    track.appendChild(slide);
    const dot = document.createElement('button');
    dot.className = 'carousel-dot' + (i===0 ? ' active' : '');
    dot.addEventListener('click', () => goToSlide(i));
    dots.appendChild(dot);
  });
  goToSlide(0);
  startCarouselTimer();
}

// Adott diára ugrik és frissíti a dot indikátorokat
function goToSlide(index) {
  carouselIndex = (index + carouselItems.length) % carouselItems.length;
  document.getElementById('carouselTrack').style.transform = `translateX(-${carouselIndex * 100}%)`;
  document.querySelectorAll('.carousel-dot').forEach((d, i) => d.classList.toggle('active', i === carouselIndex));
}

// Automatikus csúsztatás 5 másodpercenként
function startCarouselTimer() {
  clearInterval(carouselTimer);
  carouselTimer = setInterval(() => goToSlide(carouselIndex + 1), 5000);
}

document.getElementById('carouselPrev')?.addEventListener('click', () => { goToSlide(carouselIndex - 1); startCarouselTimer(); });
document.getElementById('carouselNext')?.addEventListener('click', () => { goToSlide(carouselIndex + 1); startCarouselTimer(); });

// ===== NAPOK SZERINTI MŰSORTERV =====

// Napokra bontott menetrend megjelenítése kattintható napfülekkel
function buildDaySchedule(grouped) {
  const bar = document.getElementById('daySelectorBar');
  const tabs = document.getElementById('dayTabs');
  const content = document.getElementById('scheduleByDay');
  if (!tabs || !content) return;
  const sorted = [...grouped].sort((a, b) => (a.date||'').localeCompare(b.date||''));
  if (!sorted.length) { content.innerHTML = '<div class="card"><p>Nincs megjeleníthető menetrend.</p></div>'; return; }

  bar.style.display = '';
  tabs.innerHTML = content.innerHTML = '';

  sorted.forEach((day, i) => {
    // Napfül gomb létrehozása
    const tab = document.createElement('button');
    tab.className = 'day-tab' + (i===0 ? ' active' : '');
    const dateLabel = day.date ? new Date(day.date).toLocaleDateString('hu-HU', { month:'short', day:'numeric' }) : '';
    tab.innerHTML = `<span class="day-name">${capitalize(day.dayName)}</span>${dateLabel ? `<span class="day-date">${dateLabel}</span>` : ''}`;
    tab.addEventListener('click', () => {
      document.querySelectorAll('.day-tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.schedule-day-content').forEach(c => c.classList.remove('active'));
      tab.classList.add('active');
      document.getElementById(`day-${i}`).classList.add('active');
    });
    tabs.appendChild(tab);

    // Nap tartalom konténer filmkártyákkal
    const dayDiv = document.createElement('div');
    dayDiv.className = 'schedule-day-content' + (i===0 ? ' active' : '');
    dayDiv.id = `day-${i}`;
    day.rooms.forEach(room => {
      room.movies.forEach(movie => {
        const imgUrl = (carouselItems.find(c => c.movieId === movie.movieId) || {}).imageUrl || '';
        const card = document.createElement('div');
        card.className = 'movie-card';
        card.innerHTML = `<div class="movie-card-poster">${imgUrl ? `<img src="${imgUrl}" alt="${movie.movieTitle}" loading="lazy" />` : ''}</div><div class="movie-card-body"><h3 class="movie-card-title"><a href="/movie?movieId=${movie.movieId}">${movie.movieTitle}</a></h3><div class="movie-card-meta"><span class="tag room">${room.roomName}</span><span class="tag price">${movie.seatPriceHuf} Ft</span></div><div class="movie-card-times"><a href="/seats?showtimeId=${movie.showtimeId}" class="time-btn">${formatHour(movie.startTime)}</a></div></div>`;
        dayDiv.appendChild(card);
      });
    });
    content.appendChild(dayDiv);
  });
}

// ===== SZAVAZÁS =====

// Szavazás aktuális állásának betöltése az API-ból
async function loadPollOverview() {
  const list = document.getElementById('pollList');
  const options = await (await fetch('/api/poll', { cache: 'no-store' })).json();
  list.innerHTML = '';
  options.forEach(o => {
    const li = document.createElement('li');
    li.style.cssText = 'padding:8px 0;border-bottom:1px solid #f3f4f6;display:flex;justify-content:space-between;';
    li.innerHTML = `<span>${o.label}</span><strong style="color:var(--cyan)">${o.votes} szavazat</strong>`;
    list.appendChild(li);
  });
  const none = document.createElement('li');
  none.style.cssText = 'padding:8px 0;color:var(--text2);font-style:italic;';
  none.textContent = 'None – nem szavazok a foglalásnál';
  list.appendChild(none);
}

// ===== PLAKÁT RÁCS =====

// Minden egyedi film plakátját megjeleníti a főoldal alján
function buildPosterGrid(rows) {
  const grid = document.getElementById('posterGrid');
  if (!grid) return;
  const seen = new Set();
  grid.innerHTML = '';
  rows.forEach(item => {
    if (seen.has(item.movieTitle)) return;
    seen.add(item.movieTitle);
    const poster = document.createElement('article');
    poster.className = 'poster-card';
    poster.innerHTML = `<a href="/movie?movieId=${item.movieId}"><img src="${item.imageUrl}" alt="${item.movieTitle} poster" loading="lazy" /><p>${item.movieTitle}</p></a>`;
    grid.appendChild(poster);
  });
}

// Összes adat betöltése: csoportosított és lapos vetítések listája
async function loadAll() {
  const [groupedRes, flatRes] = await Promise.all([fetch('/api/schedule/grouped'), fetch('/api/schedule')]);
  const grouped = await groupedRes.json();
  const rows = await flatRes.json();
  buildCarousel(rows);
  buildDaySchedule(grouped);
  buildPosterGrid(rows);
  loadPollOverview();
}

loadAll();
