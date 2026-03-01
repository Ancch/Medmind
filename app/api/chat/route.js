// app/api/chat/route.js — Layer 1: Conversational Intake
const { NextResponse } = require('next/server');
const { getDB } = require('@/lib/db');
const { requireAuth } = require('@/lib/auth');
const { runIntake } = require('@/lib/pipeline');

// In-memory conversation cache (per process)
// In production, replace with Redis
const convos = {};

async function POST(request) {
  try {
    const user = requireAuth(request);
    const { sessionId, message } = await request.json();
    if (!sessionId) return NextResponse.json({ error: 'sessionId required' }, { status: 400 });

    const db = getDB();

    // Create session if new
    if (!db.prepare('SELECT id FROM sessions WHERE id=?').get(sessionId))
      db.prepare('INSERT INTO sessions(id,user_id) VALUES(?,?)').run(sessionId, user.id);

    // Load or init conversation history
    if (!convos[sessionId]) {
      const rows = db.prepare('SELECT role,content FROM messages WHERE session_id=? ORDER BY id').all(sessionId);
      convos[sessionId] = rows.map(r => ({ role: r.role, content: r.content }));
    }

    // Run intake
    const { reply, intakeComplete } = await runIntake(convos[sessionId], message);

    // Persist
    if (message) {
      db.prepare('INSERT INTO messages(session_id,role,content) VALUES(?,?,?)').run(sessionId, 'user', message);
      convos[sessionId].push({ role: 'user', content: message });
    }
    db.prepare('INSERT INTO messages(session_id,role,content) VALUES(?,?,?)').run(sessionId, 'assistant', reply);
    convos[sessionId].push({ role: 'assistant', content: reply });

    if (intakeComplete)
      db.prepare("UPDATE sessions SET status='complete' WHERE id=?").run(sessionId);

    return NextResponse.json({ reply, intakeComplete });
  } catch (e) {
    console.error('Chat error:', e);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

module.exports = { POST };
