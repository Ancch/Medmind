// app/api/auth/login/route.js
const { NextResponse } = require('next/server');
const bcrypt = require('bcryptjs');
const { getDB } = require('@/lib/db');
const { signToken } = require('@/lib/auth');

async function POST(request) {
  try {
    const { email, password } = await request.json();
    if (!email || !password)
      return NextResponse.json({ error: 'Email and password required' }, { status: 400 });

    const db = getDB();
    const user = db.prepare('SELECT * FROM users WHERE email=?').get(email);
    if (!user || !await bcrypt.compare(password, user.password))
      return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });

    const token = signToken({ id: user.id, name: user.name, email: user.email });
    return NextResponse.json({ token, user: { id: user.id, name: user.name, email: user.email } });
  } catch (e) {
    console.error('Login error:', e);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

module.exports = { POST };
