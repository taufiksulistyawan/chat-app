const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const multer = require('multer');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');

try {
  // Inisialisasi database SQLite
const db = new sqlite3.Database('./db.sqlite');

db.serialize(() => {
  // ===============================
  // AUTO DELETE PESAN > 24 JAM
  // ===============================
  function deleteOldMessages() {
    console.log('Menghapus pesan lebih dari 24 jam...');

    db.run(
      `
      DELETE FROM messages
      WHERE timestamp <= datetime('now', '-1 day')
      `,
      function (err) {
        if (err) {
          console.error('Gagal hapus pesan lama:', err);
        } else {
          console.log(`${this.changes} pesan lama dihapus`);
        }
      }
    );
  }

  // Jalankan saat server start
  deleteOldMessages();

  // Jalankan otomatis tiap 1 jam
  setInterval(deleteOldMessages, 60 * 60 * 1000);

  db.run(`
    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT,
      message TEXT,
      image TEXT,
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `, (err) => {
    if (err) {
      console.error('DB create error:', err);
    } else {
      console.log('Database siap');
    }
  });
});

  // Inisialisasi Express dan Socket.io
  const app = express();
  const server = http.createServer(app);
  const io = socketIo(server);

  // Middleware untuk static files
  console.log('Setting up middleware...');
  app.use(express.static(path.join(__dirname, 'public')));
  app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

  // Konfigurasi multer
  const storage = multer.diskStorage({
    destination: (req, file, cb) => {
      cb(null, 'uploads/');
    },
    filename: (req, file, cb) => {
      cb(null, Date.now() + path.extname(file.originalname));
    }
  });
  const upload = multer({
    storage: storage,
    limits: { fileSize: 2 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
      const allowedTypes = /jpeg|jpg|png/;
      const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
      const mimetype = allowedTypes.test(file.mimetype);
      if (mimetype && extname) {
        return cb(null, true);
      } else {
        cb(new Error('Hanya file gambar (jpg, jpeg, png) yang diperbolehkan!'));
      }
    }
  });

  // Route upload
  app.post('/upload', upload.single('image'), (req, res) => {
    if (req.file) {
      res.json({ filename: req.file.filename });
    } else {
      res.status(400).json({ error: 'Upload gagal' });
    }
  });

  // Route messages
  app.get('/messages', (req, res) => {
    db.all('SELECT * FROM messages ORDER BY timestamp ASC', (err, rows) => {
      if (err) {
        res.status(500).json({ error: err.message });
      } else {
        res.json(rows);
      }
    });
  });

  // Socket.io
  io.on('connection', (socket) => {
    console.log('User connected');
    socket.broadcast.emit('user joined', 'User baru bergabung');
    
    socket.on('chat message', (data) => {
      const sanitizedMessage = data.message.replace(/<[^>]*>/g, '');
      db.run('INSERT INTO messages (username, message, image) VALUES (?, ?, ?)', 
        [data.username, sanitizedMessage, data.image || null], (err) => {
        if (err) {
          console.error('DB insert error:', err);
        } else {
          io.emit('chat message', {
            username: data.username,
            message: sanitizedMessage,
            image: data.image,
            timestamp: new Date().toLocaleString()
          });
        }
      });
    });
    
    socket.on('disconnect', () => {
      console.log('User disconnected');
    });
  });

  // Jalankan server
  server.listen(3001, () => {
    console.log('Server running on http://localhost:3001');
  });
} catch (error) {
  console.error('Server error:', error);
  process.exit(1);
}
