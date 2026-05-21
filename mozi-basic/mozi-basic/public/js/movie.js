// Időpont formázása óra:perc alakra
function formatHour(value) {
  const dt = new Date(value.replace(' ', 'T'));
  return isNaN(dt) ? value.slice(11, 16) : dt.toLocaleTimeString('hu-HU', { hour: '2-digit', minute: '2-digit' });
}

// Film részletes oldal betöltése – filmcím, plakát, vetítési idők
async function loadMoviePage() {
  const movieId = Number(new URLSearchParams(window.location.search).get('movieId'));
  const titleEl = document.getElementById('movieTitle');
  const posterEl = document.getElementById('moviePoster');
  const scheduleEl = document.getElementById('movieSchedule');

  if (!movieId) { titleEl.textContent = 'Nincs kiválasztott film.'; return; }

  const res = await fetch(`/api/schedule/movie/${movieId}`);
  if (!res.ok) { titleEl.textContent = 'A film műsora nem érhető el.'; return; }

  const { movie, schedule } = await res.json();
  titleEl.textContent = movie.title;
  posterEl.src = movie.imageUrl;
  posterEl.alt = movie.title + ' plakát';

  // Napokra és termekre bontva jeleníti meg a vetítési időpontokat
  scheduleEl.innerHTML = '';
  schedule.forEach(day => {
    const dayBlock = document.createElement('section');
    dayBlock.className = 'day-block';
    dayBlock.innerHTML = `<h3>${day.dayName}</h3>`;
    day.rooms.forEach(room => {
      const roomBlock = document.createElement('div');
      roomBlock.className = 'room-block';
      roomBlock.innerHTML = `<h4>${room.roomName}</h4>`;
      const list = document.createElement('ul');
      list.className = 'hour-list';
      room.times.forEach(slot => {
        const li = document.createElement('li');
        li.className = 'hour-item';
        li.innerHTML = `<div class="hour-main"><strong>${formatHour(slot.startTime)}</strong> - ${slot.seatPriceHuf} Ft</div><a class="reserve-link" href="/seats?showtimeId=${slot.showtimeId}">Ülésfoglalás</a>`;
        list.appendChild(li);
      });
      roomBlock.appendChild(list);
      dayBlock.appendChild(roomBlock);
    });
    scheduleEl.appendChild(dayBlock);
  });
}

loadMoviePage();
