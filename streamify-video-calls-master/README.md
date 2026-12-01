# Streamify

A language-exchange app with real-time chat and video calling. The frontend is Vite + React; the API is Express + MongoDB Atlas; messaging and video are powered by Stream.

## Required configuration

Backend (`backend/.env`): `MONGODB_URI`, `STREAM_API_KEY`, `STREAM_API_SECRET`, `BLOB_READ_WRITE_TOKEN`, `JWT_SECRET_KEY` (at least 32 characters), `CLIENT_URL`, `NODE_ENV`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` (at least 12 characters), and optionally `ADMIN_NAME` and `PORT`. The admin account is provisioned from these server-only values; if that email already has an account, the configured password must match before admin access is granted. Never expose admin credentials to the frontend.

Frontend (`frontend/.env`): `VITE_STREAM_API_KEY` and `VITE_API_URL` (the API origin, without `/api`). Never put `STREAM_API_SECRET` or `JWT_SECRET_KEY` in a `VITE_` variable or frontend code.

## Local development

Install dependencies with `npm ci --prefix backend` and `npm ci --prefix frontend`. Run `npm run dev --prefix backend` and `npm run dev --prefix frontend` in separate terminals. The API health endpoint is `/api/health`.

## Production deployment

- Frontend: deploy `frontend/` as a Vite project on [Vercel](https://vercel.com/). Build command: `npm run build`; output: `dist`.
- API: deploy `backend/` as a persistent Node web service on [Render](https://render.com/) or [Railway](https://railway.com/); start command: `npm start`. Leave `SERVE_FRONTEND` unset when the API is deployed separately. Set `CLIENT_URL` to the exact deployed frontend origin and configure the API origin as `VITE_API_URL` in the frontend build environment.
- Database: use the connected [MongoDB Atlas](https://www.mongodb.com/atlas/database) integration. A separately hosted API needs its own `MONGODB_URI` set in its host's secret manager.
- Real-time chat/video and chat file sharing: create a Stream application at [getstream.io](https://getstream.io/). Set `STREAM_API_KEY` and `STREAM_API_SECRET` on the API; set the public key as `VITE_STREAM_API_KEY` on the frontend. Stream Chat's message composer provides message attachments, voice recordings, and typing indicators; verify file limits and allowed file types in Stream's dashboard before launch.
- Profile photos: connect [Vercel Blob](https://vercel.com/docs/storage/vercel-blob) and set `BLOB_READ_WRITE_TOKEN` in the API host's secret manager (the connected Vercel integration does not automatically configure a separately hosted Render/Railway API). Uploads are limited to JPEG, PNG, and WebP files up to 5 MB.
- Generate a unique 32+ character `JWT_SECRET_KEY` and store it only in the API host's secret manager.

The backend uses secure cross-origin cookies in production, exact-origin CORS and origin checks, auth rate limits, no-store API responses, and database-backed readiness checks. The included rate-limit store is per-process; use a shared store before running multiple API instances. Configure a same-site custom domain for the frontend and API to avoid browsers blocking third-party cookies. Review existing MongoDB data before creating the unique friend-request index.
