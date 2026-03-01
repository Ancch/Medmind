// app/api/auth/signup/route.js
const { NextResponse } = require('next/server');
const bcrypt = require('bcryptjs');
const { getDB } = require('@/lib/db');
const { signToken } = require('@/lib/auth');

async function POST(request) {
  try {
    const { name, email, password } = await request.json();
    if (!name || !email || !password)
      return NextResponse.json({ error: 'All fields required' }, { status: 400 });
    if (password.length < 6)
      return NextResponse.json({ error: 'Password must be 6+ characters' }, { status: 400 });

    const db = getDB();
    if (db.prepare('SELECT id FROM users WHERE email=?').get(email))
      return NextResponse.json({ error: 'Email already registered' }, { status: 400 });

    const hash = await bcrypt.hash(password, 10);
    const result = db.prepare('INSERT INTO users(name,email,password) VALUES(?,?,?)').run(name, email, hash);
    const user = { id: result.lastInsertRowid, name, email };
    const token = signToken(user);

    return NextResponse.json({ token, user });
  } catch (e) {
    console.error('Signup error:', e);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

module.exports = { POST };
