import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';

const API = 'http://localhost:4000';

function App() {
  const [token, setToken] = useState('');
  const [students, setStudents] = useState<any[]>([]);
  const [attendance, setAttendance] = useState<any[]>([]);
  const [form, setForm] = useState({ prn: '', name: '', section: 'FY' });

  async function login() {
    const r = await fetch(`${API}/api/faculty/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'faculty@kbpcoes.edu.in', password: 'pass@123' }) });
    const j = await r.json();
    setToken(j.token);
  }

  async function load() {
    if (!token) return;
    const h = { Authorization: `Bearer ${token}` };
    const [s, a] = await Promise.all([
      fetch(`${API}/api/students`, { headers: h }).then(r => r.json()),
      fetch(`${API}/api/attendance`, { headers: h }).then(r => r.json())
    ]);
    setStudents(s.students || []);
    setAttendance(a.attendance || []);
  }

  useEffect(() => { load(); }, [token]);

  return <div style={{ fontFamily: 'sans-serif', padding: 24 }}>
    <h1>Attendix v2</h1>
    {!token ? <button onClick={login}>Login Faculty</button> : <p>Logged in</p>}
    <h2>Add Student</h2>
    <input placeholder='PRN' value={form.prn} onChange={e => setForm({ ...form, prn: e.target.value })} />
    <input placeholder='Name' value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
    <button onClick={async () => {
      await fetch(`${API}/api/students`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(form) });
      setForm({ prn: '', name: '', section: 'FY' });
      load();
    }}>Add</button>
    <h2>Students ({students.length})</h2>
    <ul>{students.map(s => <li key={s.prn}>{s.prn} - {s.name}</li>)}</ul>
    <h2>Recent Attendance ({attendance.length})</h2>
    <ul>{attendance.slice(0, 10).map(a => <li key={a.id}>{a.timestamp} | {a.prn} | {a.method} | {a.flagged ? 'FLAGGED' : 'OK'}</li>)}</ul>
    <footer>Made with love by Kunal</footer>
  </div>;
}

createRoot(document.getElementById('root')!).render(<App />);
