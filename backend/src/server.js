import express from 'express';
import cors from 'cors';
import crypto from 'crypto';

const app = express();
app.use(cors());
app.use(express.json({ limit: '5mb' }));

const PORT = process.env.PORT || 4000;
const FACULTY_SECRET = process.env.FACULTY_SECRET || 'change-me-secret';

const db = {
  faculty: {
    email: 'faculty@kbpcoes.edu.in',
    password: 'pass@123',
    name: 'Faculty',
    allowedIp: '192.168.0.1',
    classroom: null,
    gpsToleranceMeters: 80
  },
  students: [],
  attendance: []
};

const sessions = new Map();

function ok(data = {}) { return { ok: true, ...data }; }
function fail(message, code = 'BAD_REQUEST') { return { ok: false, error: { code, message } }; }

function requireAuth(req, res, next) {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (!token || !sessions.has(token)) {
    return res.status(401).json(fail('Unauthorized', 'UNAUTHORIZED'));
  }
  req.faculty = sessions.get(token);
  next();
}

function distanceMeters(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function expectedTotp(ts = Date.now()) {
  const window = Math.floor(ts / 10000);
  const hash = crypto.createHmac('sha1', FACULTY_SECRET).update(String(window)).digest('hex');
  return hash.slice(0, 6).toUpperCase();
}

app.get('/health', (_, res) => res.json(ok({ status: 'up' })));

app.post('/api/faculty/login', (req, res) => {
  const { email, password } = req.body;
  if (email !== db.faculty.email || password !== db.faculty.password) {
    return res.status(401).json(fail('Invalid credentials', 'INVALID_CREDENTIALS'));
  }
  const token = crypto.randomUUID();
  sessions.set(token, { email });
  res.json(ok({ token, faculty: { email, name: db.faculty.name } }));
});

app.get('/api/classroom-coords', (_, res) => {
  if (!db.faculty.classroom) {
    return res.json(ok({ status: 'not_configured' }));
  }
  return res.json(ok({ status: 'configured', classroom: db.faculty.classroom, tolerance: db.faculty.gpsToleranceMeters }));
});

app.put('/api/faculty/settings', requireAuth, (req, res) => {
  const { name, allowedIp, classroom, gpsToleranceMeters } = req.body;
  if (name) db.faculty.name = name;
  if (allowedIp) db.faculty.allowedIp = allowedIp;
  if (classroom) db.faculty.classroom = classroom;
  if (gpsToleranceMeters) db.faculty.gpsToleranceMeters = gpsToleranceMeters;
  res.json(ok({ faculty: db.faculty }));
});

app.get('/api/students', requireAuth, (_, res) => res.json(ok({ students: db.students })));
app.post('/api/students', requireAuth, (req, res) => {
  const { prn, name, section = 'FY' } = req.body;
  if (!prn || !name) return res.status(400).json(fail('prn and name required'));
  if (db.students.find(s => s.prn === prn)) return res.status(409).json(fail('PRN already exists', 'DUPLICATE_PRN'));
  db.students.push({ prn, name, section, referencePhoto: null });
  res.json(ok());
});

app.post('/api/register-face', requireAuth, (req, res) => {
  const { prn, referencePhoto } = req.body;
  const student = db.students.find(s => s.prn === prn);
  if (!student) return res.status(404).json(fail('Student not found', 'NOT_FOUND'));
  student.referencePhoto = referencePhoto || null;
  res.json(ok());
});

app.post('/api/verify', (req, res) => {
  const { method, prn, gps, ip, totp } = req.body;
  const student = db.students.find(s => s.prn === prn);
  if (!student) return res.status(404).json(fail('Invalid PRN', 'INVALID_PRN'));

  if (ip !== db.faculty.allowedIp) return res.status(403).json(fail('Not on authorized network', 'IP_MISMATCH'));

  if (!db.faculty.classroom) return res.status(503).json(fail('Classroom location not configured', 'CLASSROOM_NOT_CONFIGURED'));

  const dist = distanceMeters(gps.lat, gps.lng, db.faculty.classroom.lat, db.faculty.classroom.lng);
  const gpsOk = dist <= db.faculty.gpsToleranceMeters;

  if (method === 'qr') {
    const now = expectedTotp(Date.now());
    const prev = expectedTotp(Date.now() - 10000);
    if (![now, prev].includes((totp || '').toUpperCase())) {
      return res.status(403).json(fail('Invalid or expired QR token', 'TOTP_INVALID'));
    }
  }

  const record = {
    id: crypto.randomUUID(),
    prn,
    name: student.name,
    method,
    timestamp: new Date().toISOString(),
    gps,
    gpsOk,
    faceMatch: Math.random() > 0.15,
    flagged: !gpsOk
  };
  record.flagged = record.flagged || !record.faceMatch;
  db.attendance.unshift(record);
  res.json(ok({ record }));
});

app.get('/api/attendance', requireAuth, (_, res) => res.json(ok({ attendance: db.attendance })));
app.get('/api/live-checkins', requireAuth, (_, res) => res.json(ok({ entries: db.attendance.slice(0, 20) })));
app.get('/api/analytics', requireAuth, (_, res) => {
  const totals = new Map();
  db.attendance.forEach(a => totals.set(a.prn, (totals.get(a.prn) || 0) + 1));
  const perStudent = db.students.map(s => ({ prn: s.prn, name: s.name, count: totals.get(s.prn) || 0 }));
  res.json(ok({ totalRecords: db.attendance.length, flagged: db.attendance.filter(a => a.flagged).length, perStudent }));
});

app.listen(PORT, () => console.log(`Attendix backend running on ${PORT}`));
