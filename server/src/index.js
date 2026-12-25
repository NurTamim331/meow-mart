require('dotenv/config');
const http = require('node:http');
const express = require('express');
const cors = require('cors');
const { Server } = require('socket.io');

const { PORT, CLIENT_ORIGIN } = require('./config');
const { db, initDb } = require('./db');
const authRouter = require('./routes/auth');
const { publicProductsRouter, adminProductsRouter } = require('./routes/products');

initDb();

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: CLIENT_ORIGIN,
    credentials: true,
  },
});

app.use(cors({ origin: CLIENT_ORIGIN, credentials: true }));
app.use(express.json());

app.get('/api/health', (_req, res) => {
  const productCount = db.prepare('SELECT COUNT(*) AS count FROM products WHERE is_active = 1').get().count;
  res.json({
    status: 'ok',
    db: 'ok',
    activeProducts: productCount,
    service: 'Desk & Tech Gear Store API',
    slice: 'Slice 2 (Data & Auth / Core Model)',
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', authRouter);
app.use('/api/products', publicProductsRouter);
app.use('/api/admin/products', adminProductsRouter);

io.on('connection', (socket) => {
  socket.emit('server:ready', { status: 'connected' });
});

server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
