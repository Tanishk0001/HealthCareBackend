import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import http from 'http';
import jwt from 'jsonwebtoken';
import mongoose from "mongoose";
import { WebSocketServer } from 'ws';

//Import Routes
import chatSystemRoutes from "./components/chatSystem/chatSystem.js";
import videoChatRoutes from "./components/videoChat/videoChat.js";
import authRoutes from "./middleware/auth.js";
import appointmentRoutes from "./routes/appointment.js";
import chatRoutes from "./routes/chat.js";

dotenv.config();

const app = express();
app.use(express.json());
app.use(cors());

//MONGODB CONNECTION
mongoose.connect(process.env.MONGO_URL, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
.then(() => console.log("MongoDB connected"))
.catch(err => console.error("MongoDB connection error:", err));

// Mount auth and appointment routes
app.use("/api/auth", authRoutes);
app.use("/appointments", appointmentRoutes);
app.use('/api/chat', chatRoutes);
// Mount videoChat routes
app.use("/", videoChatRoutes);
app.use("/", chatSystemRoutes);

// Start server

const PORT = process.env.PORT || 8080;

// Create HTTP server and attach WebSocket server for real-time chat
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

// Map of userId -> ws
const clients = new Map();
const JWT_SECRET = process.env.JWT_SECRET || 'fallbacksecret';

wss.on('connection', (ws, req) => {
  // Expect token in query string ?token=...
  const url = new URL(req.url, `http://${req.headers.host}`);
  const token = url.searchParams.get('token');

  if (!token) {
    ws.send(JSON.stringify({ type: 'error', message: 'Authentication required' }));
    ws.close();
    return;
  }

  let payload;
  try {
    payload = jwt.verify(token, JWT_SECRET);
  } catch (e) {
    ws.send(JSON.stringify({ type: 'error', message: 'Invalid token' }));
    ws.close();
    return;
  }

  const userId = payload.id;
  clients.set(userId.toString(), ws);
  ws.userId = userId;

  ws.on('message', (raw) => {
    try {
      const data = JSON.parse(raw.toString());
      if (data.type === 'chat_message') {
        const { senderId, receiverId, content } = data;
        // Forward to receiver if online
        const target = clients.get(String(receiverId));
        if (target && target.readyState === target.OPEN) {
          target.send(JSON.stringify({ type: 'new_message', message: { id: Date.now().toString(), senderId, receiverId, content, createdAt: new Date() } }));
        }
      }
    } catch (e) {
      console.error('WebSocket message handling error', e);
    }
  });

  ws.on('close', () => {
    clients.delete(userId.toString());
  });
});

server.listen(PORT, () => console.log(`🚀 Agora backend running on port ${PORT}`));
