// app/api/report/route.js — Layers 2–6: Full Pipeline
const { NextResponse } = require('next/server');
const { getDB } = require('@/lib/db');
const { requireAuth } = require('@/lib/auth');
const { runFullPipeline } = require('@/lib/pipeline');

async function POST(request) {
  try {
    const user = requireAuth(request);
    const { sessionId } = await request.json();
    if (!sessionId) return NextResponse.json({ error: 'sessionId required' }, { status: 400 });

    const db = getDB();

    // Return cached report if exists
    const cached = db.prepare('SELECT report_json FROM reports WHERE session_id=?').get(sessionId);
    if (cached) return NextResponse.json({ success: true, report: JSON.parse(cached.report_json) });

    // Build transcript
    const rows = db.prepare('SELECT role,content FROM messages WHERE session_id=? ORDER BY id').all(sessionId);
    if (!rows.length) return NextResponse.json({ error: 'No messages found for this session' }, { status: 400 });
    const transcript = rows.map(r => `${r.role === 'user' ? 'Patient' : 'Medi'}: ${r.content}`).join('\n');

    // Run full 6-layer pipeline
    const report = await runFullPipeline(transcript);

    // Persist report
    db.prepare('INSERT INTO reports(session_id,user_id,report_json) VALUES(?,?,?)').run(sessionId, user.id, JSON.stringify(report));
    db.prepare("UPDATE sessions SET status='reported' WHERE id=?").run(sessionId);

    return NextResponse.json({ success: true, report });
  } catch (e) {
    console.error('Report error:', e);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

module.exports = { POST };
