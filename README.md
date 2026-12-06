# MyBread

A financial-literacy platform for classrooms. Students learn money basics through short lessons and quizzes, earn XP, and practice investing with a simulated stock portfolio. Teachers create classes, assign work, and track student progress.

## Features

### Public pages
- **Landing page**: explains what MyBread is, how it works, the five modules, and how to set up a teacher account, with links to log in or sign up.
- **Sign-up and login**: email and password or Google sign-in, plus email verification and password reset pages.

### For Students
- **Home**: shows the next lesson to work on, a toast-slice level meter that fills as you earn XP, daily quests, a portfolio summary, and anything your teacher assigned.
- **Lessons and quizzes**: five modules, each with short mini-lessons, a quick knowledge check, and a 5-question quiz. Get 4 right to pass and unlock the next module.
- **Simulated trading**: buy and sell real stocks with virtual money, with live quotes, symbol search, price history charts, and a watchlist.
- **Portfolio tracking**: portfolio value over time, gain/loss, and how your money is split across stocks and cash.
- **Progress and rewards**: XP, levels, daily quests, achievements, and a class leaderboard.
- **Classes and assignments**: join a class with a code or QR code and complete teacher-assigned work for bonus XP and cash.
- **Links**: articles and videos your teacher shares.
- **Account**: your profile, level and XP, the classes you have joined, and a button to join another class.

### For Teachers

Every new account starts as a student. To get a teacher account, sign up and log in, then open **Account** and choose **Switch to Teacher Account** before doing anything else. The switch is permanent and is only offered during your first login. Opening a lesson or quiz, making a trade, claiming a daily quest, joining a class, or logging in a second time locks the account as a student.

- **Overview**: your classes with their join codes, plus shortcuts to common tasks.
- **Classes**: create classes, share a join code or QR code, and see who has enrolled.
- **Students**: search and filter the roster, spot students with a quiz average under 70%, and open any student for their lessons, quiz scores, and portfolio.
- **Assignments**: assign a module, a single mini-lesson, or a quiz to a whole class or one student, with a due date and XP and cash rewards.
- **Stocks**: class totals, most-owned stocks, top portfolios, and recent trades.
- **Links**: share trusted resources with your classes.

## Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | React 19, Vite, qrcode.react (class join codes) |
| Backend | Node.js, Express 5 |
| Database | MongoDB (Mongoose) |
| Auth | JWT, bcryptjs, Google Sign-In (google-auth-library), express-rate-limit |
| Email | [Resend](https://resend.com/) (email verification and password resets) |
| Market data | [Twelve Data](https://twelvedata.com/) API |
| Hosting | Cloudflare Workers (frontend), Render (API) |

## Project Structure

```
MyBread/
├── backend/
│   ├── server.js          # Express app entry point
│   ├── database.js        # MongoDB connection
│   ├── middleware/        # Auth, and locking an account as a student
│   ├── models/            # Mongoose models (User, Class, Assignment, ...)
│   ├── routes/            # auth, classes, assignments, learning, trading, reports
│   ├── trading/           # Portfolio, buy/sell logic, market data, analytics
│   ├── learning/          # Lesson catalog and grading
│   └── services/          # Assignment rewards, daily quests, levels, emails, remembered sessions
└── frontend/
    ├── src/
    │   ├── student/       # Student app (home, lessons, quizzes, stocks, leaderboard)
    │   ├── teacher/       # Teacher app (overview, classes, students, assignments)
    │   └── shared/        # Landing page, login, email verification, password reset, app shell, icons, design tokens (shared.css)
    ├── worker.mjs         # Cloudflare Worker that proxies /api/* to the backend
    └── wrangler.jsonc     # Cloudflare config
```

## API Overview

| Route | Purpose |
|-------|---------|
| `/api/auth` | Register, log in, Google sign-in, session refresh and logout, email verification, password reset |
| `/api/classes` | Create and join classes, list students, class leaderboard |
| `/api/assignments` | Create, list, and close assignments; sync assignment rewards |
| `/api/learning` | Lesson progress, mini-lesson completion, quiz attempts |
| `/api/quests` | Daily quests |
| `/api/achievements` | Achievement progress |
| `/api/links` | Teacher-shared links |
| `/api/student` | Portfolio, buy and sell trades, stock quotes, price history, symbol search, lesson rewards |
| `/api/teacher/reports/class/:classId` | Teacher class reports |
| `GET /api/health` | Health check |

## Deployment

- **Backend**: deployed as a Node service on Render. It reads these environment variables:
  - `MONGODB_URI`, `JWT_SECRET`, and `TWELVE_DATA_API_KEY`
  - `GOOGLE_CLIENT_ID` for Google sign-in
  - `RESEND_API_KEY`, `MAIL_FROM`, and `APP_ORIGIN` for verification and password reset emails
  - `FRONTEND_ORIGINS` for the allowed frontend URLs
- **Frontend**: built with Vite and deployed to Cloudflare Workers. Set `VITE_GOOGLE_CLIENT_ID` at build time to show the Google sign-in button. A Worker (`worker.mjs`) forwards `/api/*` requests to the hosted backend. `wrangler.jsonc` deploys production and `wrangler.staging.jsonc` deploys a staging copy.

## Notes

- Trading uses **virtual money only**. No real money or brokerage is involved.
- The free Twelve Data tier is rate limited. The backend backs off automatically when the limit is hit.
