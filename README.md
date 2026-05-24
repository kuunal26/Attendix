# Attendix v2 (Rebuild)

A from-scratch full-stack attendance system with student verification gates and faculty dashboard.

## Stack
- Backend: Node.js + Express
- Frontend: React + TypeScript (Vite)

## Implemented modules
- Faculty login
- Students CRUD (add/list)
- Classroom coords API with explicit `not_configured` state
- Attendance verify endpoint with:
  - IP gate
  - GPS gate
  - QR TOTP gate (10-second window)
- Attendance records list
- Live-checkins API
- Basic analytics API

## Run
```bash
npm run install:all
npm run dev:backend
# in second shell
cd frontend && npm run dev
```

## Default faculty login
- Email: `faculty@kbpcoes.edu.in`
- Password: `pass@123`

## Important
- This is a rapid v2 bootstrap to replace the failed previous foundation.
- Face matching is currently stubbed with a placeholder boolean and should be replaced with real model service integration.
