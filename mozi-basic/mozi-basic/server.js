const express = require('express');
const path = require('path');

const pagesRouter = require('./routes/pages');
const apiRouter = require('./routes/api');
const { initDb } = require('./db/database');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use('/assets', express.static(path.join(__dirname, 'public')));

app.use('/', pagesRouter);
app.use('/api', apiRouter);

async function startServer() {
  try {
    await initDb();
    app.listen(PORT, () => {
      console.log(`CineDavid app running at http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('Startup failed:', error.message);
    process.exit(1);
  }
}

startServer();
