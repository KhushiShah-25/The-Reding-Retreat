# Frontend

Next.js app for The Reading Retreat.

For a new checkout, copy `.env.example` to `.env.local`, then replace the Clerk key placeholders and set `ADMIN_EMAIL` to the account that should have admin access. The local service URLs default to ports 5000, 5001, and 5002.

```powershell
npm ci
npm run dev
```

The three backend services and their dependencies must be running before using the frontend. From the repository root, `npm run stack:up` starts the complete Docker Compose stack. Open <http://localhost:3000> when it is ready.
