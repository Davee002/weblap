const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs'); // Ezt már használod a kódodban

const jsonPath = path.join(__dirname, 'mozi.json');

// Üres adatbázis struktúra (a korábbi SQL táblák alapján)
const defaultData = {
  users: [],
  movies: [],
  rooms: [],
  showtimes: [],
  room_seats: [],
  seats: [],
  reservations: [],
  reservation_items: [],
  reservation_votes: [],
  poll_options: []
};

// 1. Fájl beolvasása
function readDB() {
  if (!fs.existsSync(jsonPath)) {
    fs.writeFileSync(jsonPath, JSON.stringify(defaultData, null, 2));
    return defaultData;
  }
  const data = fs.readFileSync(jsonPath, 'utf8');
  return JSON.parse(data);
}

// 2. Fájl mentése
function writeDB(data) {
  fs.writeFileSync(jsonPath, JSON.stringify(data, null, 2));
}

// 3. Kezdeti adatok (Seed) feltöltése
async function initDb() {
  const db = readDB();

  if (!db.users.find(u => u.username === 'root')) {
    const rootPasswordHash = await bcrypt.hash('root', 10);
    db.users.push({ id: 1, username: 'root', password_hash: rootPasswordHash, balance_huf: 50000, role: 'moderator' });
  }
  if (!db.users.find(u => u.username === 'alma')) {
    db.users.push({ id: 2, username: 'alma', password_hash: '$2b$10$oq53wN/l6n42N9MPmN7jYO97PpCleQiK2Gs.XdSOyWNlMDQei0aX2', balance_huf: 0, role: 'user' });
  }
  if (!db.users.find(u => u.username === 'tesztelek')) {
    db.users.push({ id: 3, username: 'tesztelek', password_hash: '$2b$10$RXeiiFKN18bRfinYamHk.OcYT6RG.wZ8a7/ZQIfTx9CrBmEeWEIXC', balance_huf: 0, role: 'user' });
  }

  if (db.movies.length === 0) {
    db.movies.push(
      { id: 1, title: 'Dune: Part Two',  image_url: 'https://image.tmdb.org/t/p/original/xOMo8BRK7PfcJv9JCnx7s5hj0PX.jpg' },
      { id: 2, title: 'Interstellar',    image_url: 'https://image.tmdb.org/t/p/original/rAiYTfKGqDCRIIqo664sY9XZIvQ.jpg' },
      { id: 4, title: 'Oppenheimer',     image_url: 'https://image.tmdb.org/t/p/original/fm6KqXpk3M2HVveHwCrBSSBaO0V.jpg' },
      { id: 5, title: 'K-Pop',           image_url: 'https://image.tmdb.org/t/p/original/w3Bi0wygeFQctn6AqFTwhGNXRwL.jpg' },
      { id: 6, title: 'Elk*rtuk',        image_url: 'https://image.tmdb.org/t/p/original/wa6CeVeBBEtmCo8ScVik25SxCU3.jpg' }
    );
  }

  if (db.rooms.length === 0) {
    db.rooms.push(
      { id: 1, name: 'Room 1' },
      { id: 2, name: 'Room 2' },
      { id: 3, name: 'Room 3' },
      { id: 4, name: 'Room 4' }
    );
  }

  if (db.showtimes.length === 0) {
    const d = (offsetDays, time) => {
      const dt = new Date();
      dt.setDate(dt.getDate() + offsetDays);
      return dt.toISOString().slice(0, 10) + 'T' + time + ':00';
    };
    db.showtimes.push(
      { id:  1, movie_id: 1, room_id: 1, start_time: d(1,  '18:30'), seat_price_huf: 2200 },
      { id:  2, movie_id: 1, room_id: 2, start_time: d(3,  '20:00'), seat_price_huf: 2200 },
      { id:  3, movie_id: 1, room_id: 3, start_time: d(5,  '17:00'), seat_price_huf: 2200 },
      { id:  4, movie_id: 1, room_id: 4, start_time: d(8,  '19:30'), seat_price_huf: 2200 },
      { id:  5, movie_id: 2, room_id: 2, start_time: d(2,  '20:30'), seat_price_huf: 2100 },
      { id:  6, movie_id: 2, room_id: 4, start_time: d(4,  '18:00'), seat_price_huf: 2100 },
      { id:  7, movie_id: 2, room_id: 1, start_time: d(6,  '21:00'), seat_price_huf: 2100 },
      { id:  8, movie_id: 2, room_id: 3, start_time: d(9,  '17:30'), seat_price_huf: 2100 },
      { id:  9, movie_id: 2, room_id: 2, start_time: d(11, '20:00'), seat_price_huf: 2100 },
      { id: 10, movie_id: 4, room_id: 4, start_time: d(1,  '19:00'), seat_price_huf: 2400 },
      { id: 11, movie_id: 4, room_id: 1, start_time: d(3,  '16:30'), seat_price_huf: 2400 },
      { id: 12, movie_id: 4, room_id: 2, start_time: d(6,  '19:00'), seat_price_huf: 2400 },
      { id: 13, movie_id: 4, room_id: 3, start_time: d(8,  '21:00'), seat_price_huf: 2400 },
      { id: 14, movie_id: 4, room_id: 4, start_time: d(10, '18:00'), seat_price_huf: 2400 },
      { id: 15, movie_id: 5, room_id: 1, start_time: d(4,  '10:30'), seat_price_huf: 1500 },
      { id: 16, movie_id: 6, room_id: 1, start_time: d(7,  '19:20'), seat_price_huf: 99   }
    );
  }

  if (db.seats.length === 0) {
    for (let roomId = 1; roomId <= 4; roomId++) {
      for (let row = 1; row <= 4; row++) {
        for (let seatNum = 1; seatNum <= 8; seatNum++) {
          db.seats.push({
            id: db.seats.length + 1,
            room_id: roomId,
            row_num: row,
            seat_num: seatNum
          });
        }
      }
    }
  }

  if (db.poll_options.length === 0) {
    db.poll_options.push(
      { id: 1, label: 'Blade Runner 2049', votes: 0 },
      { id: 2, label: 'The Matrix', votes: 0 },
      { id: 3, label: 'Inception', votes: 0 }
    );
  }

  writeDB(db);
  console.log("JSON adatbázis sikeresen inicializálva!");
}

module.exports = {
  readDB,
  writeDB,
  initDb
};