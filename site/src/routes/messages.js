const express = require('express');
const {
  listConversations,
  getThread,
  sendMessage,
  unreadCount
} = require('../services/messages');

const router = express.Router();

function requireSession(req, res, next) {
  if (!req.session?.userId) return res.status(401).json({ error: 'Not authenticated' });
  next();
}

router.get('/conversations', requireSession, async (req, res) => {
  try {
    const conversations = await listConversations(req.session.userId);
    res.json({ conversations });
  } catch {
    res.status(500).json({ error: 'Ошибка загрузки' });
  }
});

router.get('/unread-count', requireSession, async (req, res) => {
  try {
    const count = await unreadCount(req.session.userId);
    res.json({ count });
  } catch {
    res.status(500).json({ error: 'Ошибка' });
  }
});

router.get('/with/:userId', requireSession, async (req, res) => {
  const partnerId = Number(req.params.userId);
  if (Number.isNaN(partnerId)) return res.status(400).json({ error: 'Bad id' });
  try {
    const messages = await getThread(req.session.userId, partnerId);
    res.json({ messages });
  } catch (e) {
    res.status(e.status || 500).json({ error: e.message || 'Ошибка' });
  }
});

router.post('/', requireSession, async (req, res) => {
  const { toUserId, body, lessonId } = req.body || {};
  try {
    const message = await sendMessage(req.session.userId, { toUserId, body, lessonId });
    res.json({ message });
  } catch (e) {
    res.status(e.status || 500).json({ error: e.message || 'Ошибка отправки' });
  }
});

module.exports = { messagesRouter: router };
