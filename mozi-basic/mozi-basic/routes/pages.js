const express = require('express');
const path = require('path');

const router = express.Router();

router.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../public', 'index.html'));
});

router.get('/auth', (req, res) => {
  res.sendFile(path.join(__dirname, '../public', 'auth.html'));
});

router.get('/balance', (req, res) => {
  res.sendFile(path.join(__dirname, '../public', 'balance.html'));
});

router.get('/movie', (req, res) => {
  res.sendFile(path.join(__dirname, '../public', 'movie.html'));
});

router.get('/seats', (req, res) => {
  res.sendFile(path.join(__dirname, '../public', 'seats.html'));
});

router.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, '../public', 'admin.html'));
});

module.exports = router;