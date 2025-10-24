import express from 'express';
import { authMiddleware } from '../middleware/auth.js';
import { Message, User } from '../models/schema.js';

const router = express.Router();

// List conversations for the authenticated user
router.get('/conversations', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;

    // Aggregate latest message per conversation partner
    const conversations = await Message.aggregate([
      { $match: { $or: [{ senderId: userId }, { receiverId: userId }] } },
      { $project: { senderId: 1, receiverId: 1, content: 1, createdAt: 1 } },
      { $sort: { createdAt: -1 } },
      {
        $group: {
          _id: {
            $cond: [
              { $eq: ['$senderId', { $toObjectId: userId }] }, '$receiverId', '$senderId'
            ]
          },
          lastMessage: { $first: '$content' },
          lastMessageTime: { $first: '$createdAt' }
        }
      }
    ]);

    // Enrich with user info
    const results = await Promise.all(conversations.map(async (c) => {
      const otherId = c._id.toString();
      const other = await User.findById(otherId).select('name email');
      return {
        userId: otherId,
        userName: other ? other.name : 'Unknown',
        lastMessage: c.lastMessage,
        lastMessageTime: c.lastMessageTime,
      };
    }));

    res.json(results);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get messages between authenticated user and another user
router.get('/messages', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const otherId = req.query.userId;
    if (!otherId) return res.status(400).json({ message: 'userId query param required' });

    const messages = await Message.find({
      $or: [
        { senderId: userId, receiverId: otherId },
        { senderId: otherId, receiverId: userId }
      ]
    }).sort({ createdAt: 1 });

    res.json(messages.map(m => ({ id: m._id, senderId: m.senderId, receiverId: m.receiverId, content: m.content, createdAt: m.createdAt })));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Post a new message (persist and return saved message)
router.post('/messages', authMiddleware, async (req, res) => {
  try {
    const senderId = req.user.id;
    const { receiverId, content } = req.body;
    if (!receiverId || !content) return res.status(400).json({ message: 'receiverId and content required' });

    const msg = new Message({ senderId, receiverId, content });
    await msg.save();

    res.status(201).json({ id: msg._id, senderId: msg.senderId, receiverId: msg.receiverId, content: msg.content, createdAt: msg.createdAt });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
