# HMAI Backend

Hono + TypeScript + Drizzle + Supabase backend for the HMAI medicine app.

---

## Stack

| Layer | Technology |
|---|---|
| Framework | Hono (TypeScript) |
| Runtime | Node.js |
| Database | PostgreSQL via Supabase |
| ORM | Drizzle |
| Auth | Supabase Auth |
| Real-time | Supabase Realtime (frontend subscribes directly) |

---

## Project Structure

```
backend/
├── src/
│   ├── index.ts               # App entry point
│   ├── db/
│   │   ├── index.ts           # Drizzle client
│   │   └── schema.ts          # All table definitions
│   ├── lib/
│   │   ├── supabase.ts        # Supabase admin client
│   │   └── scheduleUtils.ts   # Date/time helpers
│   ├── middleware/
│   │   └── auth.ts            # JWT validation middleware
│   └── routes/
│       ├── auth.ts            # POST /api/auth/complete-profile, GET /api/auth/me
│       ├── users.ts           # Profiles, doctor–patient linking
│       ├── prescriptions.ts   # Prescription CRUD
│       ├── schedules.ts       # Daily medication schedule & dose tracking
│       └── health.ts          # Health records (vitals logging)
├── drizzle.config.ts
├── package.json
├── tsconfig.json
└── .env.example
```

---

## Setup

### 1. Create a Supabase project

Go to https://supabase.com → New Project.

Once created, go to **Settings → API** and copy:
- `Project URL` → `SUPABASE_URL`
- `anon public` key → `SUPABASE_ANON_KEY`
- `service_role` key → `SUPABASE_SERVICE_ROLE_KEY`

Go to **Settings → Database → Connection string → URI** and copy it → `DATABASE_URL`

### 2. Configure environment

```bash
cp .env.example .env
# Fill in all values
```

### 3. Install & migrate

```bash
npm install

# Push schema to Supabase (first time)
npm run db:push

# Or generate migrations and apply:
npm run db:generate
npm run db:migrate
```

### 4. Run

```bash
# Development (hot reload)
npm run dev

# Production
npm run build && npm start
```

---

## API Reference

All routes except health check require `Authorization: Bearer <supabase_jwt_token>`.

### Auth
| Method | Path | Who | Description |
|---|---|---|---|
| POST | `/api/auth/complete-profile` | Any | First-time profile setup after Supabase signup |
| GET | `/api/auth/me` | Any | Own user + profile |

### Users
| Method | Path | Who | Description |
|---|---|---|---|
| GET | `/api/users/me` | Any | Own profile |
| PUT | `/api/users/me` | Any | Update basic info |
| PUT | `/api/users/me/profile` | Any | Update role-specific profile |
| GET | `/api/users/doctor/patients` | Doctor | List of linked patients |
| POST | `/api/users/doctor/link-patient` | Doctor | Link a patient |
| GET | `/api/users/:id` | Any | View another user's public profile |

### Prescriptions
| Method | Path | Who | Description |
|---|---|---|---|
| GET | `/api/prescriptions` | Any | List own prescriptions |
| GET | `/api/prescriptions/:id` | Any | Prescription detail + schedules |
| POST | `/api/prescriptions` | Doctor | Create prescription (auto-generates 7-day schedule) |
| PUT | `/api/prescriptions/:id` | Doctor | Edit prescription |
| DELETE | `/api/prescriptions/:id` | Doctor | Cancel prescription (soft delete) |

### Medication Schedules
| Method | Path | Who | Description |
|---|---|---|---|
| GET | `/api/schedules/today` | Any | Today's doses + summary |
| GET | `/api/schedules?from=&to=` | Any | Doses for a date range |
| POST | `/api/schedules/:id/take` | Patient | Mark dose as taken |
| POST | `/api/schedules/:id/skip` | Patient | Skip a dose |
| POST | `/api/schedules/extend/:prescriptionId` | Doctor | Generate next 7 days of slots |

### Health Records
| Method | Path | Who | Description |
|---|---|---|---|
| POST | `/api/health` | Any | Log a health measurement |
| GET | `/api/health?type=&from=&to=` | Any | Health history (filtered) |
| GET | `/api/health/summary` | Any | Latest reading per metric type |
| DELETE | `/api/health/:id` | Any | Delete own record |

---

## Frontend Integration

### After Supabase signup
```ts
// 1. Sign up via Supabase Auth (frontend)
const { data, error } = await supabase.auth.signUp({ email, password });

// 2. Call your backend to save role + profile
await fetch('http://localhost:3000/api/auth/complete-profile', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${data.session.access_token}`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    role: 'patient',          // or 'doctor'
    firstName: 'Riya',
    lastName: 'Sharma',
    email: 'riya@example.com',
    // ...other fields
  }),
});
```

### Authenticated requests
```ts
const { data: { session } } = await supabase.auth.getSession();

const res = await fetch('http://localhost:3000/api/schedules/today', {
  headers: { 'Authorization': `Bearer ${session.access_token}` },
});
```

### Real-time dose updates (Supabase Realtime — frontend only)
```ts
// Subscribe directly in the frontend — no backend code needed
const channel = supabase
  .channel('schedule-updates')
  .on(
    'postgres_changes',
    {
      event: 'UPDATE',
      schema: 'public',
      table: 'medication_schedules',
      filter: `patient_id=eq.${userId}`,
    },
    (payload) => {
      console.log('Schedule updated:', payload.new);
    }
  )
  .subscribe();
```

---

## Database Schema Summary

- **users** — base user (shared by doctors & patients), linked to Supabase Auth
- **doctor_profiles** — specialty, license, hospital, availability
- **patient_profiles** — blood type, allergies, chronic conditions, emergency contact
- **doctor_patients** — many-to-many linking table
- **prescriptions** — medicine, dosage, frequency, schedule times, status
- **medication_schedules** — one row per dose slot (auto-generated), tracks taken/missed/pending
- **health_records** — flexible JSON vitals log (BP, sugar, weight, etc.)
