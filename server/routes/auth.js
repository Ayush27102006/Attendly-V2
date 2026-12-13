const express = require('express');
const crypto = require('node:crypto');
const scrypt = require('node:util').promisify(crypto.scrypt);
const db = require('../db');
const {fail, route} = require('../common');
const router = express.Router();
const digest = token => crypto.createHash('sha256').update(token).digest('hex');
const cookieOptions = {httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production', path: '/'};
function sessionKey(req) {
  const value = (req.headers.cookie || '').match(/(?:^|;\s*)attendly=([0-9a-f]{64})(?:;|$)/);
  return value ? digest(value[1]) : '';
}
function profile(row) {
  return {name: row.name, rollNumber: row.roll, semester: 'Semester ' + row.semester, branch: 'CSE'};
}
function credentials(body) {
  const {rollNumber, password} = body;
  if (!/^\d{5,20}$/.test(rollNumber) || typeof rollNumber !== 'string' ||
      typeof password !== 'string' || password.length < 8 || password.length > 128)
    fail(400, 'Use a 5–20 digit roll number and an Attendly password of 8–128 characters.');
  return {rollNumber, password};
}
router.post('/register', route(async (req, res) => {
  const {rollNumber, password} = credentials(req.body);
  const {name, semester} = req.body;
  if (typeof name !== 'string' || !/^[\p{L}][\p{L} .'-]{0,63}$/u.test(name) ||
      !Number.isInteger(semester) || semester < 1 || semester > 12) fail(400, 'Check your name and semester (1–12).');
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = (await scrypt(password, salt, 64)).toString('hex');
  await db.execute('INSERT INTO students (roll,name,semester,password_hash) VALUES (?,?,?,?)',
    [rollNumber, name, semester, salt + ':' + hash]);
  res.status(201).json({success: true});
}));
router.post('/login', route(async (req, res) => {
  const {rollNumber, password} = credentials(req.body);
  const [[user]] = await db.execute('SELECT * FROM students WHERE roll=?', [rollNumber]);
  const [salt, hash] = (user?.password_hash || '0:' + '0'.repeat(128)).split(':');
  const actual = await scrypt(password, salt, 64);
  if (!crypto.timingSafeEqual(actual, Buffer.from(hash, 'hex')) || !user) fail(401, 'Incorrect roll number or Attendly password.');
  const token = crypto.randomBytes(32).toString('hex');
  await db.execute('DELETE FROM sessions WHERE expires <= UTC_TIMESTAMP() OR token_hash=?', [sessionKey(req)]);
  await db.execute('INSERT INTO sessions VALUES (?,?,UTC_TIMESTAMP() + INTERVAL 8 HOUR)', [digest(token), user.roll]);
  res.cookie('attendly', token, {...cookieOptions, maxAge: 8*3600000}).json({success: true, student: profile(user)});
}));
router.post('/logout', route(async (req, res) => {
  await db.execute('DELETE FROM sessions WHERE token_hash=?', [sessionKey(req)]);
  res.clearCookie('attendly', cookieOptions).json({success:true});
}));
const requireStudent = route(async (req, res, next) => {
  const [[row]] = await db.execute('SELECT s.roll,s.name,s.semester FROM students s JOIN sessions a ON a.roll=s.roll WHERE token_hash=? AND expires>UTC_TIMESTAMP()', [sessionKey(req)]);
  if (!row) fail(401, 'Please sign in to Attendly.');
  if (row.roll !== req.params.roll) fail(403, 'This account has its own attendance records.');
  req.student = profile(row);
  next();
});
module.exports = {router, requireStudent};
