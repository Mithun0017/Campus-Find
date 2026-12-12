<div align="center">

# 🔎 Campus Find

**A smart campus lost & found portal with automated ownership verification.**

Hand an item back to the *right* person, not just the first person who asks.

![Node](https://img.shields.io/badge/Node.js-%E2%89%A5%2022.5-339933?logo=node.js&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white)
![Express](https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-node%3Asqlite-003B57?logo=sqlite&logoColor=white)

</div>

---

## 📖 Overview

Campus Find lets students, staff and administrators report lost belongings, hand in found items, and decide **who genuinely owns something** before it changes hands.

When someone finds a wallet, they attach up to five secret verification questions (e.g. *"What colour tape is stuck near the plug?"*). Anyone who claims the item answers them, the portal **scores the answers automatically**, and the finder reviews a clear verification score before approving the handover.

It is a complete, runnable full-stack project: a REST API (Node + Express + SQLite), a single-page React app (Vite), a smart matching engine, in-app notifications, personal dashboards and an admin panel. No database server and no native compilation required.

## ✨ Features

### Reporting
- Post **lost** or **found** items with title, description, category, colour, location, date, contact details and a photo.
- **Photo upload** (PNG / JPEG / WEBP / GIF, up to 5 MB) with live preview and no external storage needed.
- Found items can carry up to **5 secret ownership-verification questions**.

### Discovery
- Full-text search across title, description, location and colour.
- Filters for type, category, location, status and date range, with six sort orders and pagination.
- **Smart match engine** suggests likely counterparts for every listing, with an explainable score.

### Ownership verification
- Every claimant answer is **scored** automatically.
- Fuzzy matching ignores case, punctuation, accents, filler words and small typos.
- The reporter sees a score bar, the claimant's identity and every submitted answer before deciding.
- Approving a claim auto-rejects competing claims and notifies everyone involved.
- Answers are **never exposed** to anonymous visitors or other claimants.

### Accounts & roles
- JWT authentication with bcrypt-hashed passwords.
- Three roles: `student`, `staff`, `admin` (self-registration for student/staff).
- Profile editing and password change.

### Dashboard & notifications
- Personal dashboard with activity stats, my listings, claims received, my claims and profile.
- In-app notification centre with unread badge, live polling and mark-as-read.

### Admin panel
- Aggregate stats, category/type/status breakdowns, recent claim activity and top reporters.
- Member management: change roles, activate/deactivate, delete.
- Listing moderation: change status or remove violating posts.
- Broadcast announcements to every active member.

## 📸 Screenshots

| | |
|:---:|:---:|
| ![Screenshot 1](screenshots/1.png) | ![Screenshot 2](screenshots/2.png) |
| ![Screenshot 3](screenshots/3.png) | ![Screenshot 4](screenshots/4.png) |
| ![Screenshot 5](screenshots/5.png) | ![Screenshot 6](screenshots/6.png) |
| ![Screenshot 7](screenshots/7.png) | ![Screenshot 8](screenshots/8.png) |
| ![Screenshot 9](screenshots/9.png) | ![Screenshot 10](screenshots/10.png) |
| ![Screenshot 11](screenshots/11.png) | ![Screenshot 12](screenshots/12.png) |
| ![Screenshot 13](screenshots/13.png) | ![Screenshot 14](screenshots/14.png) |
| ![Screenshot 15](screenshots/15.png) | ![Screenshot 16](screenshots/16.png) |
| ![Screenshot 17](screenshots/17.png) | ![Screenshot 18](screenshots/18.png) |
| ![Screenshot 19](screenshots/19.png) | ![Screenshot 20](screenshots/20.png) |
| ![Screenshot 21](screenshots/21.png) | ![Screenshot 22](screenshots/22.png) |
| ![Screenshot 23](screenshots/23.png) | ![Screenshot 24](screenshots/24.png) |
| ![Screenshot 25](screenshots/25.png) | ![Screenshot 26](screenshots/26.png) |
| ![Screenshot 27](screenshots/27.png) | ![Screenshot 28](screenshots/28.png) |
| ![Screenshot 29](screenshots/29.png) | ![Screenshot 30](screenshots/30.png) |

## 🧰 Tech Stack

| Layer    | Choice                                                                      |
| -------- | --------------------------------------------------------------------------- |
| Frontend | React 18, React Router 6, Vite 5, hand-written CSS design system            |
| Backend  | Node.js, Express 4, ES modules                                              |
| Database | SQLite via Node's built-in `node:sqlite` (no native build, no DB server)    |
| Auth     | JSON Web Tokens (`jsonwebtoken`) + `bcryptjs`                               |
| Uploads  | Dependency-free raw-body image upload, served statically                    |
| Tests    | Node integration smoke test (53 API checks)                                 |

> **Why `node:sqlite`?** It ships with Node 22.5+, so there is no `better-sqlite3` compile step and no MongoDB/Postgres to install. Clone, install, run.

## 🚀 Quick Start

**Requirements:** Node.js **22.5 or newer** (24+ recommended). Check with `node --version`.

```bash
# 1. Clone
git clone https://github.com/Mithun0017/Campus-Find.git
cd Campus-Find

# 2. Install server + client dependencies
npm run setup

# 3. Run both servers with hot reload
npm run dev
```

- Web app: **http://localhost:5173** (Vite proxies `/api` and `/uploads` to the API)
- API: **http://localhost:4000**

### Production build (single port)

```bash
npm run build   # builds the React app into client/dist
npm start       # Express serves the API and the built SPA on :4000
```

Open **http://localhost:4000**.

### Scripts

| Command | What it does |
| --- | --- |
| `npm run setup` | Install server and client dependencies |
| `npm run dev` | API + Vite dev server together |
| `npm run dev:server` / `npm run dev:client` | Run just one side |
| `npm run build` | Build the React app for production |
| `npm start` | Serve API + built SPA from Express |
| `npm test` | Run the integration smoke test (server must be running) |

## 🔐 How Ownership Verification Works

1. **The finder posts a found item** and optionally adds up to 5 secret questions. Answers are stored as a SHA-256 hash **and** a normalised key readable only by the finder and admins.
2. **A claimant clicks "Claim ownership".** They see the questions, never the answers, and submit their responses plus an optional message.
3. **The verifier scores each answer.** Both sides are normalised first:

   ```
   lowercase → strip accents → replace punctuation with spaces
            → remove filler words (the, a, is, my, …) → collapse whitespace
   ```

   An answer matches when it is an exact normalised match, **or** the two share ≥ 80 % of their significant words (Jaccard similarity), **or** one contains the other with ≥ 60 % length overlap.

   ```
   score  = round(matched / total × 100)
   passed = total > 0 && matched === total      // a 100 % score
   ```

4. **The reporter reviews** a colour-coded score bar, the claimant's name, department and email, and every submitted answer with its match result.
5. **Approve or reject.**
   - **Approve**: item becomes `claimed`, competing pending claims are auto-rejected with notifications, and the claimant is notified.
   - **Reject**: the claimant receives the reason and the item stays `open` for others.

**Guard rails enforced by the API**

- You cannot claim an item you reported.
- You cannot hold two active claims on the same item.
- Claims are only accepted while the item is `open`.
- Only the item's reporter (or an admin) can approve or reject.
- Only the claimant can withdraw their own pending claim.
- Verification answers are never returned to anonymous users or unrelated claimants.

## 🧠 How Smart Matching Works

Each listing is compared against open listings of the **opposite type** (lost ↔ found). Candidates earn points, and anything scoring ≥ 25 is suggested:

| Signal | Points |
| --- | --- |
| Same category | +35 |
| Same location | +22 |
| Similar colour | +12 |
| Keyword overlap of title + description (Jaccard × 41) | up to +41 |
| Event dates within 3 days | +10 |

The UI shows the score **and the reasons** ("Same category · Matching keywords"), so matches are explainable rather than a black box.

## 🗂️ Project Structure

```
campus-find/
├── package.json                 # root scripts (setup, dev, build, test)
├── scripts/
│   └── dev.mjs                  # runs API + Vite together with prefixed logs
├── server/
│   ├── .env.example
│   ├── assets/                  # static application assets
│   ├── data/                    # SQLite database (git-ignored)
│   ├── uploads/                 # uploaded item photos (git-ignored)
│   ├── scripts/smoke.mjs        # 53-check API test suite
│   └── src/
│       ├── index.js             # express app, route mounting, SPA fallback
│       ├── db.js                # connection, schema/migrations, query helpers
│       ├── middleware/auth.js   # JWT sign/verify, requireAuth, requireRole
│       ├── lib/                 # http, util, match, notify, serialize
│       └── routes/              # auth, items, claims, notifications, uploads, admin
└── client/
    ├── vite.config.js           # dev proxy → API, production build
    └── src/
        ├── main.jsx · App.jsx · api.js · AuthContext.jsx · constants.js · styles.css
        ├── components/          # Layout, ItemCard, ClaimCard, PosterImage, ui
        └── pages/               # Home, Browse, ItemDetail, Report, Dashboard,
                                 # Admin, Notifications, Login, Register, NotFound
```

## 📡 API Reference

Base URL: `/api`. Authenticated routes expect `Authorization: Bearer <token>`. Errors are always `{ "error": "message" }` with a meaningful HTTP status (400/401/403/404/409/500).

<details>
<summary><b>Auth</b></summary>

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/auth/register` | – | Create an account (`name`, `email`, `password`, `role`, `department`, `phone`) |
| `POST` | `/auth/login` | – | Sign in, returns `{ token, user }` |
| `GET` | `/auth/me` | ✔ | Current session user |
| `PATCH` | `/auth/me` | ✔ | Update profile / change password |

</details>

<details>
<summary><b>Items</b></summary>

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/items/metadata` | – | Categories, locations, statuses and global stats |
| `GET` | `/items` | – | Search & filter. Query: `q, type, category, location, status, from, to, ownerId, sort, page, limit` |
| `GET` | `/items/mine` | ✔ | The signed-in user's listings + counts |
| `GET` | `/items/:id` | – | Item detail (answers revealed to owner/admin only) |
| `GET` | `/items/:id/matches` | – | Smart-match suggestions with scores and reasons |
| `POST` | `/items` | ✔ | Create a listing (optional `verificationQuestions[]`) |
| `PATCH` | `/items/:id` | ✔ owner/admin | Update a listing |
| `DELETE` | `/items/:id` | ✔ owner/admin | Delete (blocked while claims are pending) |

</details>

<details>
<summary><b>Claims</b></summary>

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/claims/items/:itemId` | ✔ | Submit a claim with `{ message, answers: [{ questionId, answer }] }` |
| `GET` | `/claims/mine` | ✔ | Claims I submitted |
| `GET` | `/claims/received` | ✔ | Claims on my items |
| `GET` | `/claims/:id` | ✔ participant/admin | Single claim |
| `POST` | `/claims/:id/approve` | ✔ owner/admin | Approve (auto-rejects competitors) |
| `POST` | `/claims/:id/reject` | ✔ owner/admin | Reject with an optional note |
| `POST` | `/claims/:id/cancel` | ✔ claimant | Withdraw a pending claim |

</details>

<details>
<summary><b>Notifications, uploads, admin</b></summary>

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/notifications` | ✔ | List notifications + unread count |
| `GET` | `/notifications/count` | ✔ | Unread count only |
| `POST` | `/notifications/:id/read` | ✔ | Mark one as read |
| `POST` | `/notifications/read-all` | ✔ | Mark all as read |
| `DELETE` | `/notifications/:id` | ✔ | Dismiss |
| `POST` | `/uploads/image` | ✔ | Raw image body → `{ url }` |
| `GET` | `/admin/stats` | ✔ admin | Aggregate dashboard data |
| `GET` | `/admin/users` | ✔ admin | Member list with activity counts |
| `PATCH` | `/admin/users/:id` | ✔ admin | Change role / activation |
| `DELETE` | `/admin/users/:id` | ✔ admin | Delete a member |
| `GET` | `/admin/items` | ✔ admin | All listings |
| `PATCH` | `/admin/items/:id` | ✔ admin | Moderate status |
| `DELETE` | `/admin/items/:id` | ✔ admin | Remove a listing |
| `POST` | `/admin/announce` | ✔ admin | Broadcast an announcement |
| `GET` | `/health` | – | Liveness probe |

</details>

## 🗄️ Data Model

```
users ──< items ──< verification_questions
  │        │
  │        └──< claims >── users (claimant)
  │                 │
  │                 └── decided_by → users
  └──< notifications
```

| Table | Purpose |
| --- | --- |
| `users` | Accounts with role (`student`/`staff`/`admin`), department, phone, active flag |
| `items` | Listings: type (`lost`/`found`), status (`open`/`claimed`/`resolved`/`closed`), location, date, image, contact |
| `verification_questions` | Finder's secret questions: `answer_hash` (SHA-256) + `answer_text` (owner/admin only) |
| `claims` | Submissions with `verification_score`, `questions_correct/total`, `verification_passed`, status and decision metadata |
| `notifications` | Per-user in-app messages with `kind`, `link` and read state |

Indexes exist on `items(status|type|category|user_id)`, `claims(item_id|claimant_id)` and `notifications(user_id, is_read)`.

## ⚙️ Configuration

Copy `server/.env.example` to `server/.env` to override defaults (read from the process environment, no dotenv dependency).

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `4000` | API port |
| `JWT_SECRET` | local fallback; **required in production** | Secret used to sign JWTs |
| `JWT_EXPIRES` | `7d` | Token lifetime |
| `DB_FILE` | `server/data/campusfind.db` | SQLite file location |
| `CORS_ORIGINS` | unrestricted locally | Comma-separated allowed browser origins |
| `INITIAL_ADMIN_EMAIL` | unset | Bootstrap administrator email |
| `INITIAL_ADMIN_PASSWORD` | unset | Bootstrap administrator password |
| `INITIAL_ADMIN_NAME` | `Administrator` | Bootstrap administrator display name |
| `VITE_API_URL` | same origin | Client-only: point the SPA at a different API host |
| `VITE_PROXY_TARGET` | `http://localhost:4000` | Client-only: Vite dev proxy target |

## 🛠️ Troubleshooting

| Problem | Fix |
| --- | --- |
| `Cannot find module 'node:sqlite'` | Node is too old. Install Node ≥ 22.5 (`nvm install 24`). |
| `EADDRINUSE` | Port 4000/5173 is taken. Free it (`lsof -ti:4000 \| xargs kill`) or set `PORT`. |
| Blank page on `:4000` | No build yet. Run `npm run build`, or use the Vite dev server on `:5173`. |
| Uploaded images disappeared | They live in `server/uploads/` (git-ignored). Deleting it clears images; listings fall back to a category icon. |

## 🚢 Deployment Notes

- Set a strong `JWT_SECRET` and serve over HTTPS.
- Persist `server/data/campusfind.db` and `server/uploads/` on a durable volume. For multi-instance deployments, use external object storage for images.
- Configure `CORS_ORIGINS` for approved browser origins.
- Bootstrap the first administrator with `INITIAL_ADMIN_EMAIL` and `INITIAL_ADMIN_PASSWORD`.
- Permissions, scoping, input validation and ownership checks are all enforced server-side.

## 👨‍💻 Author

**Mithun**

[![GitHub](https://img.shields.io/badge/GitHub-Mithun0017-181717?logo=github)](https://github.com/Mithun0017)
[![LinkedIn](https://img.shields.io/badge/LinkedIn-Mithun0017-0A66C2?logo=linkedin)](https://www.linkedin.com/in/Mithun0017)

---

<div align="center">⭐ If this project helped you, consider giving it a star.</div>
