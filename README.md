# SubStop

A subscription tracker MVP: Next.js + TypeScript frontend, Supabase Auth/Postgres storage, and an optional Python FastAPI AI helper.

## What works

- Email/password sign-up and sign-in through Supabase Auth.
- User-owned subscription records protected by Postgres Row Level Security.
- Add, edit, delete and search subscriptions.
- Upcoming renewal list (next 7 days).
- Monthly-equivalent spend estimate, grouped by currency so currencies are never incorrectly added together.
- Optional AI-assisted extraction from pasted text. The result is a draft and must be reviewed before saving.

## 1. Requirements

- Node.js 20.9+ and npm
- Python 3.10+
- A Supabase project
- Optional: a Groq API key (for the Groq-hosted OpenAI GPT-OSS 120B model)

## 2. Create Supabase database

1. Create a project at https://database.new
2. Open **SQL Editor** in the Supabase dashboard.
3. Paste and run `supabase/schema.sql`.
4. In **Project Settings → API**, copy the Project URL and publishable key (or legacy anon key).
5. In **Authentication → URL Configuration**, set Site URL to `http://localhost:3000` for local development. Configure your deployed URL before launch.

## 3. Configure the web app

Copy `.env.example` to `.env.local` and fill in:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_PUBLISHABLE_OR_ANON_KEY
NEXT_PUBLIC_AI_API_URL=http://localhost:8000
```

The browser key is designed to be public. Never put a Supabase service-role key in a `NEXT_PUBLIC_` variable or frontend code.

Install and run:

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## 4. Configure optional Python AI service

The core tracker does not require AI. To enable Smart Add:

```bash
cd ai-service
python -m venv .venv
# Windows PowerShell:
.venv\Scripts\Activate.ps1
# macOS/Linux:
# source .venv/bin/activate
pip install -r requirements.txt
```

Copy `ai-service/.env.example` to `ai-service/.env` and set `GROQ_API_KEY` using a key from the Groq Console.

`GROQ_MODEL` defaults to `openai/gpt-oss-120b`. The Python service calls Groq at `https://api.groq.com/openai/v1` using the OpenAI-compatible client. The model ID is listed in Groq's model catalog. A Groq API key is separate from any chat product subscription; check your Groq Console for API usage and billing.

Start the service:

```bash
uvicorn main:app --reload --port 8000
```

Check http://localhost:8000/health. AI parsing sends the pasted text to Groq using GPT-OSS 120B. Users should not paste passwords, card numbers, or sensitive account data.

## 5. Project structure

```text
substop/
├── ai-service/
│   ├── .env.example
│   ├── main.py
│   └── requirements.txt
├── src/
│   ├── app/
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   └── page.tsx
│   └── lib/
│       ├── supabase.ts
│       └── types.ts
├── supabase/
│   └── schema.sql
├── .env.example
├── .gitignore
├── next.config.ts
├── package.json
└── tsconfig.json
```

## 6. Before you launch publicly

This is a functional MVP, not yet a fully production-hardened financial product.

- Add email verification, password reset, and polished auth error states.
- Add automated reminder delivery. The current dashboard highlights renewals but does not send push/email notifications. A production reminder system needs a scheduled job (e.g. Supabase Cron/Edge Function) and a verified email provider.
- Add recurring renewal-date advancement after a charge date, plus timezone-aware reminders.
- Add tests, rate limiting and request logging for the Python endpoint. Restrict CORS to your real frontend domain in production.
- Add privacy policy, terms, account deletion/export, and a clear data retention policy.
- Consider import/export CSV and a cancellation link directory. Do not promise automatic cancellation; most services require cancellation on their own websites.
- Keep AI extraction optional, reviewable, and never let the model write directly to the database.
- Verify model access, costs, and rate limits in the Groq Console before enabling Smart Add for users.

## 7. Deploy

- Frontend: deploy the Next.js project to Vercel or another Node host and set the same `NEXT_PUBLIC_*` variables.
- Database/Auth: Supabase project remains the data backend. Add your production domain to Supabase Auth URL configuration.
- Python: deploy `ai-service` to a Python host (Render, Railway, Fly.io, etc.). Set `GROQ_API_KEY`, `GROQ_MODEL`, and update `NEXT_PUBLIC_AI_API_URL` to the deployed API URL. Add production CORS origin in `main.py`.
- Never commit `.env.local` or `ai-service/.env`.
