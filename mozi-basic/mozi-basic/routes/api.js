const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { readDB, writeDB } = require('../db/database');

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'egy_eros_titok';

function loadDb() {
  const db = readDB();
  db.users = Array.isArray(db.users) ? db.users : [];
  db.movies = Array.isArray(db.movies) ? db.movies : [];
  db.rooms = Array.isArray(db.rooms) ? db.rooms : [];
  db.showtimes = Array.isArray(db.showtimes) ? db.showtimes : [];
  db.seats = Array.isArray(db.seats) ? db.seats : [];
  db.reservations = Array.isArray(db.reservations) ? db.reservations : [];
  db.poll_options = Array.isArray(db.poll_options) ? db.poll_options : [];
  return db;
}

function saveDb(db) {
  writeDB(db);
}

function getNextId(items) {
  if (!Array.isArray(items) || items.length === 0) return 1;
  return Math.max(...items.map((item) => item.id || 0)) + 1;
}

function findUserByUsername(db, username) {
  return db.users.find((u) => u.username === username);
}

function findUserById(db, id) {
  return db.users.find((u) => u.id === id);
}

function findShowtimeById(db, id) {
  return db.showtimes.find((showtime) => showtime.id === Number(id));
}

function findSeatById(db, id) {
  return db.seats.find((seat) => seat.id === Number(id));
}

function findReservationById(db, id) {
  return db.reservations.find((reservation) => reservation.id === Number(id));
}

function findUserIdByIdentifier(db, userId, username) {
  const normalizedUserId = Number(userId);
  if (Number.isInteger(normalizedUserId)) return normalizedUserId;
  if (typeof username === 'string' && username.trim()) {
    const foundUser = db.users.find((u) => u.username === username.trim());
    return foundUser ? foundUser.id : NaN;
  }
  return NaN;
}

function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Nincs token megadva' });

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: 'Érvénytelen token' });
    req.user = user;
    next();
  });
}

function isAdmin(req, res, next) {
  if (req.user && req.user.role === 'moderator') {
    next();
  } else {
    res.status(403).json({ error: 'Nincs moderátori jogosultságod' });
  }
}

function seatBelongsToShowtimeRoom(showtimeId, seatId) {
  const db = loadDb();
  const showtime = db.showtimes.find((s) => s.id === Number(showtimeId));
  const seat = db.seats.find((s) => s.id === Number(seatId));
  return !!showtime && !!seat && showtime.room_id === seat.room_id;
}

// --- AUTH VÉGPONTOK ---
router.post('/auth/register', async (req, res) => {
  const { username, password } = req.body;
  if (!username || username.length < 3 || !password || password.length < 6) {
    return res.status(400).json({ error: 'Hibás adatok (min 3 kar. név, min 6 kar. jelszó)' });
  }

  const db = loadDb();
  if (findUserByUsername(db, username)) {
    return res.status(400).json({ error: 'Foglalt felhasználónév.' });
  }

  try {
    const hashed = await bcrypt.hash(password, 10);
    const newUser = {
      id: getNextId(db.users),
      username,
      password_hash: hashed,
      balance_huf: 0,
      role: 'user'
    };
    db.users.push(newUser);
    saveDb(db);
    res.json({ message: 'Sikeres regisztráció!' });
  } catch (err) {
    res.status(500).json({ error: 'Szerver hiba' });
  }
});

router.post('/auth/login', async (req, res) => {
  const { username, password } = req.body;
  const db = loadDb();
  const user = findUserByUsername(db, username);

  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    return res.status(401).json({ error: 'Hibás név vagy jelszó.' });
  }

  const token = jwt.sign({ id: user.id, username: user.username, role: user.role }, JWT_SECRET, { expiresIn: '1d' });
  res.json({ token, balanceHuf: user.balance_huf, role: user.role });
});

router.get('/auth/me', authenticateToken, (req, res) => {
  const db = loadDb();
  const user = findUserById(db, req.user.id);
  if (!user) return res.status(404).json({ error: 'Felhasználó nem található' });
  res.json({ balanceHuf: user.balance_huf, role: user.role });
});

router.post('/auth/balance/topup', authenticateToken, (req, res) => {
  const { amountHuf, mode } = req.body;
  if (typeof amountHuf !== 'number' || amountHuf < 0) return res.status(400).json({ error: 'Érvénytelen összeg' });
  if (mode === 'set') return res.status(403).json({ error: 'A beállítás (=) csak adminisztrátornak engedélyezett.' });

  const db = loadDb();
  const user = findUserById(db, req.user.id);
  if (!user) return res.status(404).json({ error: 'Felhasználó nem található' });

  user.balance_huf += amountHuf;
  saveDb(db);
  res.json({ message: 'Egyenleg frissítve.', balanceHuf: user.balance_huf });
});

// --- FILM VÉGPONTOK ---
router.get('/movies', (req, res) => {
  const db = loadDb();
  res.json(db.movies.map(m => ({ id: m.id, title: m.title, imageUrl: m.image_url })));
});

router.post('/movies', authenticateToken, isAdmin, (req, res) => {
  const { title, imageUrl } = req.body;
  if (!title || !imageUrl) return res.status(400).json({ error: 'Cím és kép URL kötelező' });
  const db = loadDb();
  const newMovie = { id: getNextId(db.movies), title, image_url: imageUrl };
  db.movies.push(newMovie);
  saveDb(db);
  res.status(201).json({ id: newMovie.id, title: newMovie.title, imageUrl: newMovie.image_url });
});

router.delete('/movies/:id', authenticateToken, isAdmin, (req, res) => {
  const id = Number(req.params.id);
  const db = loadDb();
  const index = db.movies.findIndex(m => m.id === id);
  if (index === -1) return res.status(404).json({ error: 'Film nem található' });

  // A filmhez tartozó showtimes-ok ID-jei
  const showtimeIds = db.showtimes.filter(s => s.movie_id === id).map(s => s.id);

  // Foglalások törlése amelyek ezekre a showtimes-okra vonatkoznak
  db.reservations = db.reservations.filter(r => !showtimeIds.includes(r.showtime_id));

  // Showtimes törlése
  db.showtimes = db.showtimes.filter(s => s.movie_id !== id);

  // Film törlése
  db.movies.splice(index, 1);

  saveDb(db);
  res.json({ message: 'Film törölve' });
});

// --- SCHEDULE & SEATS VÉGPONTOK ---
router.get('/schedule', (req, res) => {
  const db = loadDb();
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const twoWeeksLater = new Date(todayStart);
  twoWeeksLater.setDate(todayStart.getDate() + 14);

  const rows = db.showtimes
    .filter((s) => {
      const d = new Date(s.start_time);
      return d >= todayStart && d < twoWeeksLater;
    })
    .map((s) => {
      const movie = db.movies.find((m) => m.id === s.movie_id);
      const room = db.rooms.find((r) => r.id === s.room_id);
      return {
        id: s.id,
        movieId: s.movie_id,
        movieTitle: movie?.title || 'Ismeretlen film',
        imageUrl: movie?.image_url || '',
        roomName: room?.name || 'Ismeretlen terem',
        startTime: s.start_time,
        seatPriceHuf: s.seat_price_huf
      };
    })
    .sort((a, b) => new Date(a.startTime) - new Date(b.startTime));

  res.json(rows.map((r) => ({
    ...r,
    dayName: new Date(r.startTime).toLocaleDateString('hu-HU', { weekday: 'long' })
  })));
});

router.get('/schedule/grouped', (req, res) => {
  const db = loadDb();
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const twoWeeksLater = new Date(todayStart);
  twoWeeksLater.setDate(todayStart.getDate() + 14);

  const rows = db.showtimes
    .filter((s) => {
      const d = new Date(s.start_time);
      return d >= todayStart && d < twoWeeksLater;
    })
    .map((s) => {
      const movie = db.movies.find((m) => m.id === s.movie_id);
      const room = db.rooms.find((r) => r.id === s.room_id);
      return {
        id: s.id,
        movieId: s.movie_id,
        movieTitle: movie?.title || 'Ismeretlen film',
        roomName: room?.name || 'Ismeretlen terem',
        startTime: s.start_time,
        seatPriceHuf: s.seat_price_huf
      };
    })
    .sort((a, b) => {
      const diff = new Date(a.startTime) - new Date(b.startTime);
      return diff !== 0 ? diff : a.roomName.localeCompare(b.roomName);
    });

  const toLocalDateKey = (startTime) => {
    // A startTime "YYYY-MM-DDTHH:MM:SS" naiv string — az első 10 karakter a helyi dátum
    return startTime.slice(0, 10);
  };

  const grouped = {};
  rows.forEach((r) => {
    const dateKey = toLocalDateKey(r.startTime);
    const dt = new Date(r.startTime);
    const dayName = dt.toLocaleDateString('hu-HU', { weekday: 'long' });
    if (!grouped[dateKey]) grouped[dateKey] = { dayName, date: dateKey, rooms: {} };
    grouped[dateKey].rooms[r.roomName] = grouped[dateKey].rooms[r.roomName] || [];
    grouped[dateKey].rooms[r.roomName].push({ showtimeId: r.id, movieId: r.movieId, movieTitle: r.movieTitle, startTime: r.startTime, seatPriceHuf: r.seatPriceHuf });
  });

  const result = Object.values(grouped).map((day) => ({
    dayName: day.dayName,
    date: day.date,
    rooms: Object.keys(day.rooms).map((room) => ({ roomName: room, movies: day.rooms[room] }))
  }));
  res.json(result);
});

router.get('/schedule/movie/:id', (req, res) => {
  const db = loadDb();
  const movieId = Number(req.params.id);
  const movie = db.movies.find((m) => m.id === movieId);
  if (!movie) return res.status(404).json({ error: 'Film nem található' });

  const rows = db.showtimes
    .filter((s) => s.movie_id === movieId)
    .map((s) => ({
      id: s.id,
      roomName: db.rooms.find((r) => r.id === s.room_id)?.name || 'Ismeretlen terem',
      startTime: s.start_time,
      seatPriceHuf: s.seat_price_huf
    }))
    .sort((a, b) => new Date(a.startTime) - new Date(b.startTime));

  const scheduleMap = {};
  rows.forEach((r) => {
    const day = new Date(r.startTime).toLocaleDateString('hu-HU', { weekday: 'long' });
    scheduleMap[day] = scheduleMap[day] || {};
    scheduleMap[day][r.roomName] = scheduleMap[day][r.roomName] || [];
    scheduleMap[day][r.roomName].push({ showtimeId: r.id, startTime: r.startTime, seatPriceHuf: r.seatPriceHuf });
  });

  const schedule = Object.keys(scheduleMap).map((day) => ({
    dayName: day,
    rooms: Object.keys(scheduleMap[day]).map((room) => ({ roomName: room, times: scheduleMap[day][room] }))
  }));

  res.json({ movie: { title: movie.title, imageUrl: movie.image_url }, schedule });
});

router.get('/showtimes/:id/seats', (req, res) => {
  const showtimeId = Number(req.params.id);
  const db = loadDb();
  const showtime = db.showtimes.find((s) => s.id === showtimeId);
  if (!showtime) return res.status(404).json({ error: 'Nincs ilyen vetítés' });

  const seats = db.seats
    .filter((seat) => seat.room_id === showtime.room_id)
    .map((seat) => ({ id: seat.id, rowNum: seat.row_num, seatNum: seat.seat_num }));

  const reservedSet = new Set(db.reservations.filter((r) => r.showtime_id === showtimeId).map((r) => r.seat_id));
  res.json(seats.map((seat) => ({ ...seat, isReserved: reservedSet.has(seat.id) ? 1 : 0 })));
});

// --- FOGLALÁS ---

router.delete('/admin/showtimes/:id', authenticateToken, isAdmin, (req, res) => {
  const id = Number(req.params.id);
  const db = loadDb();
  const index = db.showtimes.findIndex(s => s.id === id);
  if (index === -1) return res.status(404).json({ error: 'Vetítés nem található' });
  db.reservations = db.reservations.filter(r => r.showtime_id !== id);
  db.showtimes.splice(index, 1);
  saveDb(db);
  res.json({ message: 'Vetítés törölve' });
});

router.post('/reservations/bundle', authenticateToken, (req, res) => {
  const { showtimeId, seatIds, voteOptionId } = req.body;
  if (!showtimeId || !Array.isArray(seatIds) || seatIds.length === 0) {
    return res.status(400).json({ error: 'Érvénytelen adatok' });
  }

  const db = loadDb();
  const showtime = db.showtimes.find((s) => s.id === Number(showtimeId));
  if (!showtime) return res.status(404).json({ error: 'Vetítés nem található' });

  const seats = seatIds.map((id) => Number(id));
  if (seats.some((id) => !Number.isInteger(id))) {
    return res.status(400).json({ error: 'Érvénytelen székazonosítók' });
  }

  const user = findUserById(db, req.user.id);
  if (!user) return res.status(404).json({ error: 'Felhasználó nem található' });

  const totalPrice = showtime.seat_price_huf * seats.length;
  if (user.balance_huf < totalPrice) {
    return res.status(400).json({ error: 'Nincs elég egyenleged', neededHuf: totalPrice, currentBalanceHuf: user.balance_huf });
  }

  const alreadyBooked = db.reservations.filter((r) => r.showtime_id === showtime.id && seats.includes(r.seat_id));
  if (alreadyBooked.length > 0) {
    return res.status(400).json({ error: 'Valamelyik szék időközben le lett foglalva!' });
  }

  for (const seatId of seats) {
    if (!seatBelongsToShowtimeRoom(showtime.id, seatId)) {
      return res.status(400).json({ error: 'Érvénytelen szék vagy nem a vetítés terméhez tartozik' });
    }
  }

  user.balance_huf -= totalPrice;
  seats.forEach((seatId) => {
    db.reservations.push({
      id: getNextId(db.reservations),
      user_id: user.id,
      showtime_id: showtime.id,
      seat_id: seatId
    });
  });

  let voted = false;
  if (voteOptionId) {
    const pollOption = db.poll_options.find((p) => p.id === Number(voteOptionId));
    if (pollOption) {
      pollOption.votes += 1;
      voted = true;
    }
  }

  saveDb(db);
  res.json({ message: 'Sikeres foglalás!', seatCount: seats.length, totalPriceHuf: totalPrice, remainingBalanceHuf: user.balance_huf, voted });
});

router.get('/poll', (req, res) => {
  const db = loadDb();
  res.json([...db.poll_options].sort((a, b) => b.votes - a.votes));
});

router.post('/admin/poll/reset', authenticateToken, isAdmin, (req, res) => {
  const db = loadDb();
  db.poll_options.forEach(p => { p.votes = 0; });
  saveDb(db);
  res.json({ message: 'A szavazás sikeresen nullázva!' });
});

// --- ADMIN / MODERÁTOR VÉGPONTOK ---
router.get('/admin/reservations', authenticateToken, isAdmin, (req, res) => {
  const db = loadDb();
  const rows = db.reservations
    .map((reservation) => {
      const user = findUserById(db, reservation.user_id);
      const showtime = db.showtimes.find((s) => s.id === reservation.showtime_id);
      const movie = showtime ? db.movies.find((m) => m.id === showtime.movie_id) : null;
      const room = showtime ? db.rooms.find((r) => r.id === showtime.room_id) : null;
      const seat = db.seats.find((s) => s.id === reservation.seat_id);

      return {
        id: reservation.id,
        userId: reservation.user_id,
        showtimeId: reservation.showtime_id,
        seatId: reservation.seat_id,
        username: user?.username || 'Ismeretlen',
        movieTitle: movie?.title || 'Ismeretlen film',
        roomName: room?.name || 'Ismeretlen terem',
        startTime: showtime?.start_time || null,
        rowNum: seat?.row_num,
        seatNum: seat?.seat_num
      };
    })
    .sort((a, b) => new Date(b.startTime || 0) - new Date(a.startTime || 0));
  res.json(rows);
});

router.get('/admin/users', authenticateToken, isAdmin, (req, res) => {
  const db = loadDb();
  const rows = db.users
    .map((u) => ({ id: u.id, username: u.username, role: u.role, balanceHuf: u.balance_huf }))
    .sort((a, b) => {
      if (a.role === 'moderator' && b.role !== 'moderator') return -1;
      if (a.role !== 'moderator' && b.role === 'moderator') return 1;
      return a.username.localeCompare(b.username);
    });
  res.json(rows);
});

router.delete('/admin/users/:id', authenticateToken, isAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (id === req.user.id) return res.status(400).json({ error: 'Saját magadat nem törölheted!' });
  const db = loadDb();
  const index = db.users.findIndex(u => u.id === id);
  if (index === -1) return res.status(404).json({ error: 'Felhasználó nem található' });
  if (db.users[index].role === 'moderator') return res.status(400).json({ error: 'Moderátort nem törölhetsz!' });
  db.reservations = db.reservations.filter(r => r.user_id !== id);
  db.users.splice(index, 1);
  saveDb(db);
  res.json({ message: 'Felhasználó törölve' });
});


router.patch('/admin/users/:id/balance', authenticateToken, isAdmin, async (req, res) => {
  const userId = Number(req.params.id);
  const { amountHuf, mode } = req.body;

  if (!Number.isInteger(userId)) {
    return res.status(400).json({ error: 'Érvénytelen felhasználó azonosító' });
  }
  if (typeof amountHuf !== 'number' || amountHuf < 0) {
    return res.status(400).json({ error: 'Érvénytelen összeg' });
  }

  const db = loadDb();
  const user = findUserById(db, userId);
  if (!user) {
    return res.status(404).json({ error: 'Felhasználó nem található' });
  }

  if (mode === 'add') {
    user.balance_huf += amountHuf;
  } else {
    user.balance_huf = amountHuf;
  }

  saveDb(db);
  res.json({ message: 'Felhasználó egyenlege frissítve', balanceHuf: user.balance_huf });
});

router.post('/admin/showtimes', authenticateToken, isAdmin, (req, res) => {
  const { movieId, dayName, startTime, roomName, seatPriceHuf } = req.body;
  if (!movieId || !startTime || !roomName || !seatPriceHuf) {
    return res.status(400).json({ error: 'Hiányos adatok' });
  }

  const db = loadDb();
  const movie = db.movies.find(m => m.id === Number(movieId));
  if (!movie) return res.status(404).json({ error: 'Film nem található' });

  let room = db.rooms.find(r => r.name === roomName);
  if (!room) {
    room = { id: getNextId(db.rooms), name: roomName };
    db.rooms.push(room);
    for (let row = 1; row <= 4; row++) {
      for (let seatNum = 1; seatNum <= 8; seatNum++) {
        db.seats.push({ id: getNextId(db.seats), room_id: room.id, row_num: row, seat_num: seatNum });
      }
    }
  }

  // Ha csak HH:MM jött (legacy), dátumot generálunk dayName alapján
  let fullStartTime = startTime;
  if (/^\d{2}:\d{2}$/.test(startTime) && dayName) {
    const dayMap = { hétfő: 0, kedd: 1, szerda: 2, csütörtök: 3, péntek: 4, szombat: 5, vasárnap: 6 };
    const today = new Date();
    const todayDay = today.getDay();
    const targetDay = dayMap[dayName.toLowerCase().trim()];
    if (targetDay !== undefined) {
      let diff = (targetDay + 1 - todayDay + 7) % 7;
      if (diff === 0) diff = 7;
      const targetDate = new Date(today);
      targetDate.setDate(today.getDate() + diff);
      const yyyy = targetDate.getFullYear();
      const mm = String(targetDate.getMonth() + 1).padStart(2, '0');
      const dd = String(targetDate.getDate()).padStart(2, '0');
      fullStartTime = `${yyyy}-${mm}-${dd}T${startTime}:00`;
    }
  }

  // Dátum validálás: csak ma–ma+13 napig engedélyezett
  const dt = new Date(fullStartTime);
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const maxDate = new Date(todayStart);
  maxDate.setDate(todayStart.getDate() + 14);
  if (isNaN(dt.getTime()) || dt < todayStart || dt >= maxDate) {
    return res.status(400).json({ error: 'A dátum csak a mai naptól számított 2 héten belül lehet.' });
  }

  // Ütközésvizsgálat: ugyanaz a terem + ugyanaz az időpont már foglalt?
  const conflict = db.showtimes.find(s =>
    s.room_id === room.id && s.start_time === fullStartTime
  );
  if (conflict) {
    const conflictMovie = db.movies.find(m => m.id === conflict.movie_id);
    return res.status(409).json({
      error: `Ütközés: ${room.name} teremben ${fullStartTime.slice(0,16).replace('T',' ')}-kor már fut: „${conflictMovie?.title || 'ismeretlen film'}"`
    });
  }

  const newShowtime = {
    id: getNextId(db.showtimes),
    movie_id: Number(movieId),
    room_id: room.id,
    start_time: fullStartTime,
    seat_price_huf: Number(seatPriceHuf)
  };
  db.showtimes.push(newShowtime);
  saveDb(db);
  res.status(201).json(newShowtime);
});

router.post('/admin/reservations', authenticateToken, isAdmin, (req, res) => {
  const { userId, username, showtimeId, seatId } = req.body;
  const normalizedShowtimeId = Number(showtimeId);
  const normalizedSeatId = Number(seatId);

  if (!Number.isInteger(normalizedShowtimeId) || !Number.isInteger(normalizedSeatId)) {
    return res.status(400).json({ error: 'Érvénytelen showtimeId vagy seatId' });
  }

  const db = loadDb();
  const targetUserId = findUserIdByIdentifier(db, userId, username);
  if (!Number.isInteger(targetUserId)) {
    return res.status(400).json({ error: 'Adj meg érvényes userId-t vagy username-et' });
  }

  const foundUser = findUserById(db, targetUserId);
  if (!foundUser) {
    return res.status(404).json({ error: 'Felhasználó nem található' });
  }

  const showtime = findShowtimeById(db, normalizedShowtimeId);
  if (!showtime) {
    return res.status(404).json({ error: 'Vetítés nem található' });
  }

  if (!seatBelongsToShowtimeRoom(normalizedShowtimeId, normalizedSeatId)) {
    return res.status(400).json({ error: 'A szék nem tartozik a vetítés terméhez' });
  }

  const already = db.reservations.find((r) => r.showtime_id === normalizedShowtimeId && r.seat_id === normalizedSeatId);
  if (already) {
    return res.status(409).json({ error: 'Ez a szék már foglalt erre a vetítésre' });
  }

  const newReservation = {
    id: getNextId(db.reservations),
    user_id: targetUserId,
    showtime_id: normalizedShowtimeId,
    seat_id: normalizedSeatId
  };
  db.reservations.push(newReservation);
  saveDb(db);
  res.json({ message: 'Foglalás létrehozva', reservationId: newReservation.id });
});

router.patch('/admin/reservations/:id', authenticateToken, isAdmin, (req, res) => {
  const reservationId = Number(req.params.id);
  if (!Number.isInteger(reservationId)) {
    return res.status(400).json({ error: 'Érvénytelen foglalás azonosító' });
  }

  const db = loadDb();
  const existing = findReservationById(db, reservationId);
  if (!existing) {
    return res.status(404).json({ error: 'Foglalás nem található' });
  }

  const body = req.body || {};
  const nextShowtimeId = body.showtimeId !== undefined ? Number(body.showtimeId) : existing.showtime_id;
  const nextSeatId = body.seatId !== undefined ? Number(body.seatId) : existing.seat_id;

  let nextUserId = existing.user_id;
  if (body.userId !== undefined) {
    nextUserId = Number(body.userId);
  } else if (typeof body.username === 'string' && body.username.trim()) {
    nextUserId = findUserIdByIdentifier(db, NaN, body.username);
  }

  if (!Number.isInteger(nextUserId) || !Number.isInteger(nextShowtimeId) || !Number.isInteger(nextSeatId)) {
    return res.status(400).json({ error: 'Érvénytelen userId, showtimeId vagy seatId' });
  }

  const userExists = findUserById(db, nextUserId);
  if (!userExists) {
    return res.status(404).json({ error: 'Felhasználó nem található' });
  }

  const showtimeExists = findShowtimeById(db, nextShowtimeId);
  if (!showtimeExists) {
    return res.status(404).json({ error: 'Vetítés nem található' });
  }

  if (!seatBelongsToShowtimeRoom(nextShowtimeId, nextSeatId)) {
    return res.status(400).json({ error: 'A szék nem tartozik a vetítés terméhez' });
  }

  const occupied = db.reservations.find((r) => r.showtime_id === nextShowtimeId && r.seat_id === nextSeatId && r.id !== reservationId);
  if (occupied) {
    return res.status(409).json({ error: 'Ez a szék már foglalt erre a vetítésre' });
  }

  existing.user_id = nextUserId;
  existing.showtime_id = nextShowtimeId;
  existing.seat_id = nextSeatId;
  saveDb(db);

  res.json({ message: 'Foglalás frissítve' });
});

router.delete('/admin/reservations/:id', authenticateToken, isAdmin, (req, res) => {
  const reservationId = Number(req.params.id);
  if (!Number.isInteger(reservationId)) {
    return res.status(400).json({ error: 'Érvénytelen foglalás azonosító' });
  }

  const db = loadDb();
  const index = db.reservations.findIndex((r) => r.id === reservationId);
  if (index === -1) {
    return res.status(404).json({ error: 'Foglalás nem található' });
  }

  db.reservations.splice(index, 1);
  saveDb(db);

  res.json({ message: 'Foglalás törölve' });
});

module.exports = router;