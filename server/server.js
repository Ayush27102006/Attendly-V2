const express = require('express');
const path = require('node:path');
const db = require('./db');
const {router, requireStudent} = require('./routes/auth');
const {fail, route, summary} = require('./common');
const timetable = Object.values(require('./data/timetable'))[0];
const app = express();
app.use(express.json({limit:'16kb'}));
app.use('/api', (req, res, next) => {
  res.set('Cache-Control','no-store');
  if (req.method === 'POST' && !req.is('application/json')) return res.sendStatus(415);
  next();
});
app.use('/api/auth', router);
app.use('/api/:section/:roll', requireStudent);
app.get('/api/student/:roll', (req,res) => res.json({student:req.student}));
app.get('/api/timetable/:roll', (req,res) => res.json({timetable}));
app.get('/api/attendance/:roll', route(async (req,res) => {
  const [rows] = await db.execute(`SELECT s.id,s.code,s.name,s.attended,s.held,s.revision,s.checked_on,
    (SELECT MAX(m.class_date) FROM class_marks m WHERE m.subject_id=s.id) AS last_marked
    FROM subjects s WHERE s.roll=? ORDER BY s.code`, [req.student.rollNumber]);
  res.json(summary(rows));
}));
function counts(body) {
  const {held, attended, date} = body;
  if (![held, attended].every(n => Number.isInteger(n) && n >= 0 && n <= 1000000) || attended > held)
    fail(400, 'Attended must be between zero and classes held.');
  if (!validDate(date)) fail(400, 'Choose a valid date.');
}
function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return value >= '1000-01-01' && Number.isFinite(+date) && date.toISOString().slice(0,10) === value;
}
app.post('/api/attendance/:roll/subjects', route(async (req,res) => {
  counts(req.body);
  const {code,name,attended,held,date} = req.body;
  if (typeof code !== 'string' || !/^[A-Za-z0-9-]{1,20}$/.test(code) ||
      typeof name !== 'string' || !/^[\p{L}\p{N}][\p{L}\p{N} ().&'-]{0,79}$/u.test(name))
    fail(400, 'Check the subject name and code.');
  await db.execute('INSERT INTO subjects (roll,code,name,attended,held,checked_on) VALUES (?,?,?,?,?,?)',
    [req.student.rollNumber,code,name,attended,held,date]);
  res.status(201).json({success:true});
}));
app.post('/api/attendance/:roll/subjects/:id', route(async (req,res) => {
  const {action, revision, date, held, attended} = req.body;
  if (!['correct','present','absent'].includes(action) || !Number.isInteger(revision) || !validDate(date))
    fail(400,'Invalid update.');
  if (action === 'correct') counts(req.body);
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const args = [req.params.id,req.student.rollNumber,revision];
    let result;
    if (action === 'correct') {
      [result] = await conn.execute('UPDATE subjects SET held=?,attended=?,checked_on=?,revision=revision+1 WHERE id=? AND roll=? AND revision=?', [held,attended,date,...args]);
    } else {
      const present = Number(action === 'present');
      [result] = await conn.execute('UPDATE subjects SET held=held+1, attended=attended+?,revision=revision+1 WHERE id=? AND roll=? AND revision=?', [present,...args]);
      if (result.affectedRows) await conn.execute('INSERT INTO class_marks (subject_id,class_date,present) VALUES (?,?,?)',[req.params.id,date,present]);
    }
    if (!result.affectedRows) fail(409,'This record changed. Reload the page before updating it.');
    await conn.commit();
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally { conn.release(); }
  res.json({success:true});
}));
app.get('/api/calendar/:roll',route(async (req,res) => {
  const month = req.query.month;
  if (!validDate(month + '-01')) fail(400,'Choose a valid month.');
  const [marks] = await db.execute(`SELECT class_date, present, name FROM class_marks m JOIN subjects s ON s.id=m.subject_id
    WHERE roll=? AND class_date>=? AND class_date<DATE_ADD(?, INTERVAL 1 MONTH) ORDER BY class_date,m.id`,
    [req.student.rollNumber,month+'-01',month+'-01']);
  res.json({marks});
}));
app.use('/api', (req,res) => res.status(404).json({message:'Unknown API route.'}));
app.use(express.static(path.join(__dirname,'../client')));
app.use((err,req,res,next) => {
  if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({message:'That roll number or subject code is already registered.'});
  if (!err.status) console.error(err.code || err.name);
  res.status(err.status || 500).json({message:err.status ? err.message : 'Database request failed. Check the server terminal and database setup.'});
});
async function start() {
  await db.query('SELECT roll FROM students LIMIT 0');
  const port = process.env.PORT || 5000;
  app.listen(port, () => console.log('Attendly running at http://localhost:' + port));
}
start().catch(error => { console.error('MySQL startup error:', error.code, 'Check .env and run database/schema.sql.'); process.exit(1); });
