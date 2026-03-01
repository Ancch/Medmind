// app/api/sessions/route.js
const { NextResponse } = require('next/server');
const { getDB } = require('@/lib/db');
const { requireAuth } = require('@/lib/auth');

async function GET(request) {
  try {
    const user = requireAuth(request);
    const db = getDB();
    const rows = db.prepare(`
      SELECT s.id, s.status, s.created_at, r.report_json
      FROM sessions s LEFT JOIN reports r ON r.session_id=s.id
      WHERE s.user_id=? ORDER BY s.created_at DESC
    `).all(user.id);

    const sessions = rows.map(s => {
      const r = s.report_json ? JSON.parse(s.report_json) : null;
      return {
        id: s.id,
        status: s.status,
        created_at: s.created_at,
        chiefComplaint: r?.chiefComplaint || null,
        urgencyLevel:   r?.riskAssessment?.urgencyLevel || null,
        riskScore:      r?.riskAssessment?.score || null,
        patientName:    r?.patient?.name || null,
      };
    });

    return NextResponse.json(sessions);
  } catch (e) {
    console.error('Sessions error:', e);
    // If requireAuth threw an auth error, return 401 instead of 500
    const status = e && e.status && Number.isInteger(e.status) ? e.status : 500;
    return NextResponse.json({ error: e.message }, { status });
  }
}

module.exports = { GET };
