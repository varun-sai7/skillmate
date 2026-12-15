# Skillmate

**A students-only teammate finder for Amritapuri.**
Students list their skills, post team openings with specific roles for hackathons and projects, and apply to join each other's teams. Everything happens in one place instead of scattered WhatsApp groups, and access is restricted to verified Amrita students.

> Built for the **ACM Student Chapter, Web SIG recruitment: Task 3 (Full-Stack Web Development)**, in the *Peer Skill-Swap Board* style: a React frontend, a custom REST API, and a PostgreSQL database with full CRUD.

| | |
|---|---|
| **Live app** | `https://YOUR-APP.vercel.app` *(add after deployment)* |
| **API health check** | `https://YOUR-API.onrender.com/api/health` *(add after deployment)* |
| **Repository** | `https://github.com/varun-sai7/skillmate` |

---

## Table of contents

1. [The problem](#1-the-problem)
2. [Features](#2-features)
3. [Tech stack](#3-tech-stack)
4. [System architecture](#4-system-architecture)
5. [Database design](#5-database-design)
6. [Backend design](#6-backend-design)
7. [API reference](#7-api-reference)
8. [Frontend design](#8-frontend-design)
9. [Security](#9-security)
10. [Error handling and validation](#10-error-handling-and-validation)
11. [Setup and running locally](#11-setup-and-running-locally)
12. [Testing the API](#12-testing-the-api)
13. [Deployment](#13-deployment)
14. [Design decisions](#14-design-decisions)
15. [Known limitations and roadmap](#15-known-limitations-and-roadmap)
16. [Task 3 requirements checklist](#16-task-3-requirements-checklist)

---

## 1. The problem

Finding teammates with the right skills for a hackathon or project usually happens through scattered WhatsApp groups and word of mouth. Good people get missed, and posts get buried.

**Skillmate** puts it in one place: a student lists what they can build, another student posts the roles they need, and applying, accepting and tracking all happen inside the app.

## 2. Features

**Access control**
- Registration accepts only `am.<school>.<code>@am.students.amrita.edu` addresses.
- A 6-digit one-time password (valid for 10 minutes) proves the student owns the mailbox.
- Nothing in the app is visible without logging in. The login page is the only public page.

**Profiles and discovery**
- Name, department (detected automatically from the email), year, bio, GitHub and LinkedIn links.
- Skills chosen from a fixed list (HTML, CSS, JavaScript, React, Node.js, Python, Java, C++, SQL, UI/UX, Machine Learning, Flutter).
- Search students by skill, department and year.

**Team posts**
- A student creates a post with a title, an optional event name (e.g. a hackathon), a description, and one or more **positions**. Each position has a role title and a required skill.
- Anyone can browse open posts and filter them by skill.
- The creator can close, reopen, edit or delete their post.

**Applications**
- A student applies to one specific position with a short message.
- The post creator accepts or rejects. **Accepting** fills the position, automatically rejects the other pending applicants for it, and closes the whole post once every position is filled.
- Applicants can withdraw a pending application.
- A badge in the navigation shows how many applications are waiting for a decision.

**Interface**
- Responsive for desktop, tablet and mobile (bottom tab bar on small screens).
- Loading skeletons, empty states, error messages, success toasts, confirmation dialogs.
- Updates without full-page reloads.

## 3. Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite, React Router, Fetch API, plain CSS (no UI framework) |
| Backend | Node.js, Express 5 (REST API) |
| Database | PostgreSQL (`pg` driver, parameterized queries) |
| Authentication | JSON Web Tokens (`jsonwebtoken`), password hashing with `bcryptjs` |
| Email | Brevo transactional email over HTTPS (OTP delivery) |
| Tools | VS Code, Git and GitHub, PowerShell for API testing |
| Hosting (planned) | Vercel (frontend), Render (backend), managed PostgreSQL (Neon, Supabase or Render) |

## 4. System architecture

### 4.1 High-level view

```mermaid
flowchart LR
    U([Student's browser]) --> F["React app<br/>(Vite, port 5173)"]
    F -- "REST over HTTP/JSON<br/>Authorization: Bearer JWT" --> B["Express API<br/>(Node.js, port 5000)"]
    B -- "parameterized SQL (pg pool)" --> D[("PostgreSQL")]
    B -- "HTTPS API" --> M["Brevo<br/>(OTP email)"]
```

There are three tiers, each with a single responsibility:

| Tier | Responsibility |
|---|---|
| **React app** | Rendering, forms, routing, and keeping the JWT. It holds no business rules that the server relies on. |
| **Express API** | Authentication, validation, authorization (ownership checks), business rules, and transactions. |
| **PostgreSQL** | The single source of truth, with relationships and constraints that guarantee consistency. |

### 4.2 Request lifecycle

Every protected request follows the same path:

```mermaid
sequenceDiagram
    participant C as React app
    participant A as Express
    participant M as requireAuth middleware
    participant R as Route handler
    participant DB as PostgreSQL
    C->>A: GET /api/posts (Authorization: Bearer token)
    A->>M: verify JWT
    alt token missing or invalid
        M-->>C: 401 "Please log in" or "Session expired"
    else token valid
        M->>R: req.user = { id, role }
        R->>DB: parameterized query
        DB-->>R: rows
        R-->>C: 200 JSON
    end
```

If any request returns **401**, the frontend clears the stored session and sends the user to the login page.

### 4.3 Registration and login flow

```mermaid
sequenceDiagram
    participant S as Student
    participant C as React app
    participant A as API
    participant DB as PostgreSQL
    participant E as Email (Brevo)
    S->>C: name, Amrita email, password
    C->>A: POST /api/auth/register
    A->>A: validate email pattern, name, password length
    A->>DB: create unverified user (bcrypt hash), store OTP + 10 min expiry
    A->>E: send 6-digit code
    E-->>S: email with code
    S->>C: types the code
    C->>A: POST /api/auth/verify
    A->>DB: code matches and not expired?
    A->>DB: mark user verified, delete OTP
    A-->>C: JWT + user
    C->>C: store token, open the app
```

Later logins use `POST /api/auth/login`. Unverified accounts are refused with **403**.

### 4.4 Apply and accept flow

```mermaid
sequenceDiagram
    participant B as Applicant
    participant A as API
    participant DB as PostgreSQL
    participant O as Post creator
    B->>A: POST /api/applications {position_id, message}
    A->>DB: position open? not your own post? not already applied?
    A-->>B: 201 Application sent
    O->>A: PUT /api/applications/:id {status: accepted}
    A->>DB: BEGIN, lock application and position (FOR UPDATE)
    A->>DB: set position.filled_by, mark accepted
    A->>DB: reject other pending applicants for that position
    A->>DB: if no open positions remain, close the post
    A->>DB: COMMIT
    A-->>O: 200 Application accepted
```

The accept step runs inside one **database transaction with row locks**, so two simultaneous accepts can never fill the same position twice.

### 4.5 Repository structure

```
skillmate/
├── README.md
├── client/                        React frontend
│   ├── index.html
│   ├── vercel.json                SPA rewrite so page refreshes work
│   ├── .env.example
│   └── src/
│       ├── main.jsx               app entry, providers
│       ├── App.jsx                routes and the protected-route wrapper
│       ├── api.js                 fetch wrapper (token, errors, 401 handling)
│       ├── AuthContext.jsx        login state, kept in localStorage
│       ├── index.css              design system (colors, type, components)
│       ├── components/
│       │   ├── Navbar.jsx         top bar, mobile tab bar, pending badge
│       │   └── ui.jsx             toast, modal, confirm dialog, avatar, icons, campus art
│       └── pages/
│           ├── Auth.jsx           login, register, OTP verification
│           ├── Posts.jsx          browse, filter, apply, manage own posts
│           ├── CreatePost.jsx     post form with dynamic positions
│           ├── Applications.jsx   received (accept/reject) and sent (withdraw)
│           ├── Students.jsx       search students by skill, department, year
│           └── Profile.jsx        edit profile and skills
└── server/                        Express backend
    ├── index.js                   app setup, route mounting, /api/health
    ├── db.js                      PostgreSQL connection pool
    ├── schema.sql                 tables, constraints, seed skills
    ├── .env.example
    ├── middleware/
    │   └── auth.js                JWT verification (requireAuth)
    ├── utils/
    │   └── email.js               OTP delivery (Brevo API, console in dev)
    └── routes/
        ├── auth.js                register, verify, login
        ├── skills.js              list skills
        ├── profiles.js            search, view, update profiles
        ├── posts.js               CRUD for team posts and positions
        └── applications.js        apply, list, accept/reject, withdraw
```

## 5. Database design

PostgreSQL with **seven tables**. Relationships use primary keys and foreign keys, and deleting a user or a post cascades to the rows that depend on it, so no orphaned data is left behind.

### 5.1 Entity relationship diagram

```mermaid
erDiagram
    users ||--o{ user_skills : "has"
    skills ||--o{ user_skills : "listed in"
    users ||--o{ team_posts : "creates"
    team_posts ||--|{ team_positions : "contains"
    skills ||--o{ team_positions : "required by"
    users |o--o{ team_positions : "fills"
    team_positions ||--o{ applications : "receives"
    users ||--o{ applications : "submits"

    users {
        int id PK
        varchar email UK
        text password_hash
        varchar name
        varchar department
        int year
        text bio
        varchar github_url
        varchar linkedin_url
        varchar role
        boolean is_verified
        timestamp created_at
    }
    otp_codes {
        int id PK
        varchar email
        varchar code
        timestamp expires_at
    }
    skills {
        int id PK
        varchar name UK
    }
    user_skills {
        int user_id PK, FK
        int skill_id PK, FK
    }
    team_posts {
        int id PK
        int creator_id FK
        varchar title
        text description
        varchar event_name
        varchar status
        timestamp created_at
    }
    team_positions {
        int id PK
        int post_id FK
        varchar role_title
        int skill_id FK
        int filled_by FK
    }
    applications {
        int id PK
        int position_id FK
        int applicant_id FK
        text message
        varchar status
        timestamp created_at
    }
```

### 5.2 Tables

| Table | Purpose | Notable rules |
|---|---|---|
| `users` | Account and profile | `email` is unique. `role` is `student` or `admin`. `is_verified` is false until the OTP is confirmed. |
| `otp_codes` | One-time codes for email verification | Each row has an expiry time. Old codes are deleted when a new one is issued or after use. |
| `skills` | Master list of skills | `name` is unique. Seeded with 12 skills in `schema.sql`. |
| `user_skills` | Student to skill (many-to-many) | Composite primary key `(user_id, skill_id)` prevents duplicates. Cascades on delete. |
| `team_posts` | A team opening | `status` is `open` or `closed` (CHECK constraint). Deleting the creator deletes their posts. |
| `team_positions` | The roles inside a post | `filled_by` is set when an applicant is accepted. It is set to NULL if that user is deleted. |
| `applications` | A student's application to one position | `status` is `pending`, `accepted` or `rejected`. `UNIQUE (position_id, applicant_id)` means a student can apply to a position only once. |

### 5.3 Why positions are their own table

Each role in a post has its own required skill and its own result. Putting positions in a separate table means an application attaches to a **specific role**, not just to the whole post. That lets one post recruit a frontend developer, a designer and an ML engineer independently, and lets the post close automatically only when every role is filled.

## 6. Backend design

### 6.1 Layout

`index.js` registers JSON parsing and CORS, mounts five routers under `/api`, and exposes a public `/api/health` endpoint that checks the database connection. Each router file owns one resource, which keeps the API organized into logical routes.

### 6.2 Middleware

`middleware/auth.js` (`requireAuth`) reads the `Authorization: Bearer <token>` header, verifies the JWT with `JWT_SECRET`, and attaches `req.user = { id, role }`. Every route except `/api/auth/*` and `/api/health` uses it.

### 6.3 Business rules enforced on the server

| Rule | Where | Response |
|---|---|---|
| Only `am.<school>.<code>@am.students.amrita.edu` can register | `auth.js` | 400 |
| Password must be at least 8 characters | `auth.js` | 400 |
| Verified email is required to log in | `auth.js` | 403 |
| A student cannot apply to their own post | `applications.js` | 403 |
| A student cannot apply to a closed post or a filled position | `applications.js` | 400 |
| A student cannot apply twice to the same position | database unique constraint | 409 |
| Only a post's creator can edit it | `posts.js` | 403 |
| Only the creator (or an admin) can delete a post | `posts.js` | 403 |
| Only the post creator can accept or reject applications | `applications.js` | 403 |
| An application can be decided only once | `applications.js` | 400 |
| A position that is already filled cannot be filled again | `applications.js` | 409 |
| Only the applicant can withdraw, and only while pending | `applications.js` | 403 / 400 |

### 6.4 Transactions

Operations that touch several tables run inside a database transaction (`BEGIN` ... `COMMIT`, with `ROLLBACK` on error):

- **Create post**: inserts the post and all of its positions together, so a post can never exist without its roles.
- **Update profile**: updates the profile and replaces the skill list atomically.
- **Accept application**: fills the position, accepts this application, rejects the competing ones, and closes the post if it is full. Rows are locked with `FOR UPDATE` to prevent a race condition.

## 7. API reference

**Base URL:** `/api` (locally `http://localhost:5000/api`)
**Format:** JSON requests and responses.
**Authentication:** every endpoint except `/auth/*` and `/health` requires the header
`Authorization: Bearer <token>`.

### 7.1 Auth

#### `POST /auth/register`
Creates an unverified account and sends a 6-digit OTP to the email.

```json
// request
{ "name": "Varun", "email": "am.sc.u4cse24001@am.students.amrita.edu", "password": "mypassword" }
```
```json
// 201
{ "message": "OTP sent. Check your email." }
```
Errors: `400` invalid email, missing name, or password under 8 characters · `409` account already exists and is verified · `500` server error.
Registering again with an unverified email updates the password and sends a fresh code.

#### `POST /auth/verify`
```json
// request
{ "email": "am.sc.u4cse24001@am.students.amrita.edu", "code": "483920" }
```
```json
// 200
{ "token": "<jwt>", "user": { "id": 1, "role": "student", "name": "Varun", "email": "am.sc.u4cse24001@am.students.amrita.edu" } }
```
Errors: `400` invalid or expired code.

#### `POST /auth/login`
```json
// request
{ "email": "am.sc.u4cse24001@am.students.amrita.edu", "password": "mypassword" }
```
```json
// 200
{ "token": "<jwt>", "user": { "id": 1, "name": "Varun", "email": "...", "role": "student" } }
```
Errors: `401` wrong email or password · `403` email not verified yet.

### 7.2 Skills

| Method | Path | Description |
|---|---|---|
| GET | `/skills` | All skills, sorted by name. Returns `[{ "id": 1, "name": "C++" }, ...]` |

### 7.3 Profiles

| Method | Path | Description |
|---|---|---|
| GET | `/profiles` | Search verified students. Optional query: `skill`, `department`, `year`. |
| GET | `/profiles/me` | The logged-in student's profile. |
| GET | `/profiles/:id` | One student's profile. `404` if not found. |
| PUT | `/profiles/me` | Update your profile and skills. |

A profile looks like:
```json
{
  "id": 1, "name": "Varun", "email": "am.sc.u4cse24001@am.students.amrita.edu",
  "department": "CSE", "year": 3, "bio": "Full-stack tinkerer",
  "github_url": "https://github.com/...", "linkedin_url": null,
  "skills": [ { "id": 4, "name": "React" }, { "id": 5, "name": "Node.js" } ]
}
```

`PUT /profiles/me` body:
```json
{ "name": "Varun", "department": "CSE", "year": 3, "bio": "...", "github_url": "...", "linkedin_url": "...", "skillIds": [4, 5, 9] }
```
Errors: `400` missing name, year not an integer from 1 to 5, or `skillIds` not a list.

Example search: `GET /profiles?skill=Python&department=CSE&year=2`

### 7.3 Team posts

| Method | Path | Description |
|---|---|---|
| GET | `/posts` | List posts, newest first. Optional query: `status` (`open` or `closed`), `skill` (posts with an unfilled position needing that skill). |
| GET | `/posts/:id` | One post with its positions. |
| POST | `/posts` | Create a post with positions. |
| PUT | `/posts/:id` | Edit a post or open/close it. **Creator only.** |
| DELETE | `/posts/:id` | Delete a post. **Creator or admin only.** |

A post looks like:
```json
{
  "id": 7, "title": "Campus safety app", "description": "Live alerts for students",
  "event_name": "HackAmrita 2026", "status": "open", "created_at": "2026-05-01T10:15:00Z",
  "creator_id": 1, "creator_name": "Varun",
  "positions": [
    { "id": 12, "role_title": "Frontend dev", "skill": "React", "filled_by": null },
    { "id": 13, "role_title": "ML engineer", "skill": "Python", "filled_by": 4 }
  ]
}
```

`POST /posts` body:
```json
{
  "title": "Campus safety app", "description": "Live alerts", "event_name": "HackAmrita 2026",
  "positions": [ { "role_title": "Frontend dev", "skill_id": 4 }, { "role_title": "ML engineer", "skill_id": 6 } ]
}
```
Response `201`: `{ "id": 7, "message": "Post created." }`
Errors: `400` missing title, empty positions list, or a position without a role title.

`PUT /posts/:id` body: `{ "title": "...", "description": "...", "event_name": "...", "status": "closed" }`
Errors: `400` missing title or invalid status · `403` not the creator · `404` post not found.

`DELETE /posts/:id` removes the post, and its positions and applications cascade. Errors: `403` · `404`.

### 7.4 Applications

| Method | Path | Description |
|---|---|---|
| POST | `/applications` | Apply to a position. |
| GET | `/applications/mine` | Applications you sent. |
| GET | `/applications/received` | Applications to your posts, including applicant name and department. |
| PUT | `/applications/:id` | Accept or reject. **Post creator only.** |
| DELETE | `/applications/:id` | Withdraw a pending application. **Applicant only.** |

`POST /applications` body: `{ "position_id": 12, "message": "I built two React apps." }`
Response `201`: `{ "message": "Application sent." }`
Errors: `400` missing `position_id` or the position is no longer open · `403` applying to your own post · `404` position not found · `409` already applied.

`PUT /applications/:id` body: `{ "status": "accepted" }` (or `"rejected"`)
Response `200`: `{ "message": "Application accepted." }`
Errors: `400` invalid status or already decided · `403` not the post creator · `404` · `409` position already filled.

`DELETE /applications/:id`. Errors: `400` not pending · `403` not your application · `404`.

### 7.5 Health

`GET /health` (public) returns `{ "status": "ok", "dbTime": "..." }` when the API can reach the database, or `500` otherwise. It is used to confirm a deployment is alive.

### 7.6 Status codes used

| Code | Meaning in this API |
|---|---|
| `200` | Success (read, update, delete) |
| `201` | Created (register, new post, new application) |
| `400` | Validation failed or the action is not allowed in the current state |
| `401` | Missing, invalid or expired token, or wrong login |
| `403` | Authenticated but not allowed (not the owner, email not verified) |
| `404` | Resource not found |
| `409` | Conflict (duplicate account, already applied, position already filled) |
| `500` | Unexpected server error (details are logged on the server, never sent to the client) |

## 8. Frontend design

### 8.1 Routing

| Route | Page | Access |
|---|---|---|
| `/login` | Login, register and OTP verification | Public (redirects to `/` if already logged in) |
| `/` | Team posts: browse, filter, apply, manage own posts | Logged in |
| `/posts/new` | Create a post with positions | Logged in |
| `/applications` | Received and sent applications | Logged in |
| `/students` | Search students | Logged in |
| `/profile` | Edit your profile and skills | Logged in |

A `Protected` wrapper redirects anyone who is not logged in to `/login`, so the site is invisible until the student signs in with their college email.

### 8.2 State and data flow

- **Auth state** lives in `AuthContext` and is mirrored to `localStorage`, so a refresh keeps the student logged in.
- **`api.js`** is the single place that talks to the backend. It adds the JWT header, turns server errors into readable messages, reports a network failure clearly, and logs the user out when a request returns 401.
- **Pages** fetch their own data with `useEffect`, keep it in component state, and re-fetch after any change, so the interface always reflects the database without a page reload.

### 8.3 User experience

- **Loading:** skeleton cards while data loads.
- **Empty states:** a clear message and a call to action when there is nothing to show.
- **Errors:** inline alerts with a Retry button, and toasts for action failures.
- **Success:** toast notifications after creating, applying, accepting, and so on.
- **Confirmation:** a dialog before destructive or irreversible actions (delete a post, accept or reject an applicant, withdraw an application).
- **Forms:** live email-format feedback, show/hide password, a six-box OTP input that supports pasting, and a resend timer.

### 8.4 Responsive design

- Desktop: top navigation bar and multi-column card grids.
- Tablet and mobile: a bottom tab bar replaces the top links, grids collapse to one column, filter bars become full width.
- Layout uses CSS grid and flexbox with fluid sizing. Reduced-motion preferences are respected.

### 8.5 Visual design

The interface uses a light, warm palette with Amrita crimson as the accent, a serif headline typeface, and campus line-art illustrations, so it feels like part of the university rather than a generic app.

## 9. Security

| Concern | How it is handled |
|---|---|
| Passwords | Hashed with **bcrypt** (10 rounds). Plain passwords are never stored or logged. |
| Authentication | **JWT**, signed with `JWT_SECRET`, expiring after 7 days, checked by middleware on every protected route. |
| SQL injection | **Every query is parameterized** (`$1, $2, ...`). User input is never concatenated into SQL. |
| Authorization | Ownership checks on the server: only the creator can edit a post or decide its applications, and only the applicant can withdraw. |
| Student-only access | Email-domain pattern check plus OTP verification of the mailbox. |
| Input validation | All input is validated on the backend, independent of the frontend. |
| Secrets | Stored in environment variables. `.env` files are git-ignored, and `.env.example` shows the required names without values. |
| Error leakage | Database and server errors are logged on the server. The client only receives a generic message. |
| Login errors | The same "Invalid email or password" message is used whether the email or the password is wrong. |
| Race conditions | Accepting an application uses row locks inside a transaction. |

## 10. Error handling and validation

**Backend.** Every route is wrapped in `try/catch`. Expected problems return a specific status code and a short `{ "error": "..." }` message. Unexpected problems return `500` with a generic message while the real error is logged. Multi-step writes roll back on failure.

**Frontend.** Network failures show "Cannot reach the server." Server errors are shown in the page or as a toast. Forms validate before sending, and buttons show a progress state and are disabled while a request is in flight, which prevents double submissions.

## 11. Setup and running locally

**Prerequisites:** Node.js 18 or newer, PostgreSQL 14 or newer, Git.

### 11.1 Get the code

```bash
git clone https://github.com/varun-sai7/skillmate.git
cd skillmate
```

### 11.2 Create the database

```bash
createdb skillmate
psql -d skillmate -f server/schema.sql
```
On Windows, you can also create the database in pgAdmin, open the Query Tool, and run the contents of `server/schema.sql`.

### 11.3 Start the backend

```bash
cd server
cp .env.example .env        # on Windows PowerShell: copy .env.example .env
# edit .env and fill in your values (see below)
npm install
npm run dev                 # nodemon, http://localhost:5000
```
Check it: open `http://localhost:5000/api/health`. You should see `{"status":"ok", ...}`.

### 11.4 Start the frontend

```bash
cd client
cp .env.example .env
npm install
npm run dev                 # http://localhost:5173
```

### 11.5 Environment variables

**`server/.env`**

| Variable | Required | Description |
|---|---|---|
| `PORT` | no | API port. Defaults to `5000`. |
| `DATABASE_URL` | yes | PostgreSQL connection string, e.g. `postgresql://user:password@localhost:5432/skillmate` |
| `JWT_SECRET` | yes | A long random string used to sign tokens. |
| `BREVO_API_KEY` | production | Brevo API key for sending OTP emails. **Leave empty in development.** |
| `EMAIL_FROM` | production | The verified sender address in Brevo. |

**`client/.env`**

| Variable | Description |
|---|---|
| `VITE_API_URL` | Backend base URL including `/api`, e.g. `http://localhost:5000/api` |

### 11.6 OTP in development

When `BREVO_API_KEY` is empty, the verification code is **printed in the backend terminal** instead of being emailed, so you can register and test without any email setup:

```
=== DEV MODE: OTP for am.sc.u4cse24001@am.students.amrita.edu: 483920 ===
```

## 12. Testing the API

These PowerShell commands exercise the main flow. Replace values as needed.

```powershell
# Health check (no token needed)
Invoke-RestMethod http://localhost:5000/api/health

# Register (the OTP appears in the backend terminal in dev mode)
Invoke-RestMethod -Method Post -Uri http://localhost:5000/api/auth/register `
  -ContentType "application/json" `
  -Body '{"name":"Test User","email":"am.sc.u4cse24001@am.students.amrita.edu","password":"password123"}'

# Verify the OTP and capture the token
$r = Invoke-RestMethod -Method Post -Uri http://localhost:5000/api/auth/verify `
  -ContentType "application/json" `
  -Body '{"email":"am.sc.u4cse24001@am.students.amrita.edu","code":"123456"}'
$h = @{ Authorization = "Bearer $($r.token)" }

# GET: list skills and open posts
Invoke-RestMethod http://localhost:5000/api/skills -Headers $h
Invoke-RestMethod "http://localhost:5000/api/posts?status=open" -Headers $h

# POST: create a post with two positions
Invoke-RestMethod -Method Post -Uri http://localhost:5000/api/posts -Headers $h `
  -ContentType "application/json" `
  -Body '{"title":"Hackathon team","event_name":"Hack2026","positions":[{"role_title":"Frontend dev","skill_id":4},{"role_title":"ML dev","skill_id":6}]}'

# PUT: close the post
Invoke-RestMethod -Method Put -Uri http://localhost:5000/api/posts/1 -Headers $h `
  -ContentType "application/json" -Body '{"title":"Hackathon team","status":"closed"}'

# DELETE: remove the post
Invoke-RestMethod -Method Delete -Uri http://localhost:5000/api/posts/1 -Headers $h
```

Error cases worth checking: a request with no token returns `401`, an invalid email returns `400`, editing someone else's post returns `403`, and a missing id returns `404`.

## 13. Deployment

Three pieces are deployed separately: the database, the backend, and the frontend.

### 13.1 Database (Neon, Supabase or Render PostgreSQL)

1. Create a free PostgreSQL database and copy its connection string. If the provider requires SSL, make sure the string ends with `?sslmode=require`.
2. Run `server/schema.sql` against it. Most providers have a SQL editor where you can paste the file's contents, or you can run `psql "<connection string>" -f server/schema.sql`.

### 13.2 Backend (Render)

1. On Render choose **New, Web Service**, and connect the GitHub repository.
2. Settings:
   - **Root Directory:** `server`
   - **Build Command:** `npm install`
   - **Start Command:** `node index.js`
3. Add environment variables: `DATABASE_URL`, `JWT_SECRET`, `BREVO_API_KEY`, `EMAIL_FROM`.
4. Deploy, then open `https://YOUR-API.onrender.com/api/health`. It should return `{"status":"ok"}`.

> **Note:** email is sent over HTTPS (Brevo's API) on purpose. Render's free plan blocks the SMTP ports, so a normal SMTP setup would fail in production. Render's free services also sleep after a period of inactivity, so the first request can take around a minute.

### 13.3 Frontend (Vercel)

1. On Vercel choose **Add New, Project**, and import the repository.
2. Settings:
   - **Root Directory:** `client`
   - **Framework Preset:** Vite
3. Add the environment variable `VITE_API_URL` set to `https://YOUR-API.onrender.com/api`.
4. Deploy. The included `client/vercel.json` rewrites every path to `index.html`, so refreshing a page such as `/students` works.

### 13.4 Connect and secure

1. Restrict CORS on the backend to the deployed frontend URL, in `server/index.js`:
   ```js
   app.use(cors({ origin: 'https://YOUR-APP.vercel.app' }));
   ```
2. Open the Vercel URL and run through the full flow: register, verify, create a profile, post, apply, accept.

## 14. Design decisions

- **PostgreSQL over a document store.** The data is naturally relational (students, posts, roles, applications). Foreign keys, unique constraints and cascading deletes keep it consistent without extra application code.
- **JWT instead of server sessions.** The API stays stateless, which suits a frontend and backend hosted separately on different platforms.
- **A dedicated `team_positions` table.** Applications attach to a specific role, so one post can recruit several different skills and close only when every role is filled.
- **Transactions for multi-step writes.** Creating a post, updating a profile and accepting an application each change several rows, and either all of those changes happen or none do.
- **Server-side enforcement of every rule.** The frontend hides buttons that a user should not use, but the API independently checks ownership and state, so the rules hold even against direct API calls.
- **OTP over HTTPS email API.** Verifying the mailbox keeps the platform genuinely student-only, and using an HTTP email API avoids the SMTP restriction on free hosting.
- **Plain CSS instead of a UI library.** A small custom design system keeps the bundle small and gave full control over the look.

## 15. Known limitations and roadmap

**Current limitations**
- Deployment links are pending (placeholders above).
- OTP verification has no attempt limit yet, so a rate limiter on the auth routes should be added to prevent guessing a code.
- CORS is open during development and should be restricted to the frontend origin in production.
- Applicants are not notified by email when a decision is made, and they see the result in the app.
- There is no automated test suite yet. Testing was done manually through the interface and PowerShell requests.

**Roadmap**
- [x] Authentication with OTP email verification
- [x] Profiles and student search
- [x] Team posts with multiple roles
- [x] Applications with accept, reject and withdraw
- [x] Responsive interface
- [ ] Deploy to Vercel, Render and a cloud PostgreSQL database
- [ ] Rate limiting on authentication routes
- [ ] Email or in-app notifications for application decisions
- [ ] Automated API tests

## 16. Task 3 requirements checklist

| Requirement from the task | Status | Where |
|---|---|---|
| PostgreSQL or MySQL relational database | Done | `server/schema.sql` |
| At least two related tables with primary and foreign keys | Done (7 tables) | Section 5 |
| INSERT, SELECT, UPDATE, DELETE | Done | `server/routes/*` |
| Backend with Node.js and Express | Done | `server/` |
| GET with filtering, searching and single-record view | Done | `/posts`, `/posts/:id`, `/profiles`, `/profiles/:id` |
| POST with validation | Done | register, posts, applications |
| PUT to update records | Done | posts, profiles, applications |
| DELETE with validation and confirmation | Done | API checks ownership, the UI asks for confirmation |
| Logical routes and clean structure | Done | Section 4.5 and 6 |
| Responsive, user-friendly frontend using Fetch API | Done | Section 8 |
| Forms for creating and editing records | Done | Create Post, Profile |
| Loading indicators, error messages, success notifications | Done | Section 8.3 |
| Interface updates without a full-page reload | Done | Section 8.2 |
| HTTP codes 200, 201, 400, 401, 403, 404, 500 | Done (plus 409) | Section 7.6 |
| Backend validation | Done | Section 10 |
| Parameterized queries | Done | Section 9 |
| Credentials in environment variables | Done | `.env`, `.env.example` |
| Authentication and authorization | Done | JWT, bcrypt, ownership checks |
| Graceful error handling on both ends | Done | Section 10 |
| Deployment to a public URL | In progress | Section 13 |
| GitHub repository | Done | this repository |
| README with architecture, setup, API and deployment | Done | this document |

---

**Author:** Varun · ACM Student Chapter Web SIG recruitment
