# TaskFlow — Smart Project Management Platform

**SAKRIX GROUP Full Stack Development Internship Project**

TaskFlow is a modern, full-stack collaborative project management web application inspired by Trello and Asana. It enables teams to register, log in securely, organize projects, manage tasks on a drag-and-drop Kanban board, collaborate through task comments, receive real-time Socket.IO notifications, and monitor productivity through interactive Chart.js analytics.

---

## Project Objectives

- Provide an intuitive, responsive SaaS workspace for managing projects and team workflows.
- Implement secure user authentication and project-level authorization using JWT and bcrypt.
- Enable visual task tracking across **TO DO**, **IN PROGRESS**, and **COMPLETED** Kanban columns.
- Deliver real-time notifications for task assignments, completions, comments, and upcoming deadlines.
- Visualize project progress, priority distributions, and team performance with live analytics charts.

---

## Technologies Used

### Frontend
- **HTML5** — Semantic multi-page application structure
- **CSS3** — Custom SaaS design system (dark navy sidebar, light-blue/white canvas, purple-blue accents, responsive layouts)
- **Vanilla JavaScript (ES6+)** — REST API integration, HTML5 drag-and-drop Kanban board, client-side validation
- **Chart.js** — Interactive bar and doughnut analytics charts
- **Socket.IO Client** — Real-time notifications and live board/comment synchronization

### Backend
- **Node.js & Express.js** — RESTful API server and static frontend hosting
- **MongoDB & Mongoose** — NoSQL database and schema modeling
- **JWT (`jsonwebtoken`)** — Stateless token-based authentication
- **bcrypt (`bcryptjs`)** — Secure password hashing
- **express-validator** — Request payload validation
- **Socket.IO** — Real-time WebSocket communication

---

## Key Features

1. **Landing Page (`index.html`)** — Branded hero section, product overview, features showcase, benefits band, and Login/Register navigation.
2. **User Authentication (`login.html`, `register.html`)** — Registration, login, email & password validation, bcrypt hashing, JWT session storage, and protected routes.
3. **Main & Analytics Dashboard (`dashboard.html`)** — Welcome banner, 6 KPI summary cards (Total Projects, Total Tasks, Completed, Pending, In Progress, Overdue), Chart.js visualizations (Project Progress, Priority Distribution, Team Performance), recent activities, and upcoming deadlines.
4. **Project Management (`projects.html`, `project-details.html`)** — Create, edit, delete, search, and filter projects; manage start dates, deadlines, priorities, and project team members.
5. **Kanban Task Board (`tasks.html`)** — Three-column board (`TO DO`, `IN PROGRESS`, `COMPLETED`) with HTML5 drag-and-drop, quick status dropdowns, task assignment, priority badges (`Low`, `Medium`, `High`, `Urgent`), start/due dates, search, multi-filters, and due-date sorting.
6. **Comments & Communication** — Timestamped task discussions inside the Task Details modal with live Socket.IO updates.
7. **Team Management (`team.html`)** — View team directory, add new members, inspect workload stats, and see tasks assigned to each member.
8. **Real-Time Notifications (`notifications.html`)** — Instant alerts for task assignments, completions, comments, project updates, and 48-hour/overdue deadline reminders, with unread badge counters and mark-as-read controls.

---

## Project Folder Structure

```text
Smart Project Management Platform/
├── frontend/
│   ├── index.html
│   ├── login.html
│   ├── register.html
│   ├── dashboard.html
│   ├── projects.html
│   ├── project-details.html
│   ├── tasks.html
│   ├── team.html
│   ├── notifications.html
│   ├── css/
│   │   ├── styles.css
│   │   └── landing.css
│   ├── js/
│   │   ├── api.js
│   │   ├── app.js
│   │   ├── auth.js
│   │   ├── dashboard.js
│   │   ├── landing.js
│   │   ├── notifications.js
│   │   ├── project-details.js
│   │   ├── projects.js
│   │   ├── socket.js
│   │   ├── tasks.js
│   │   └── team.js
│   └── assets/
│       └── logo.svg
├── backend/
│   ├── config/
│   │   ├── db.js
│   │   └── seed.js
│   ├── models/
│   │   ├── User.js
│   │   ├── Project.js
│   │   ├── Task.js
│   │   ├── Comment.js
│   │   └── Notification.js
│   ├── controllers/
│   │   ├── analyticsController.js
│   │   ├── authController.js
│   │   ├── commentController.js
│   │   ├── notificationController.js
│   │   ├── projectController.js
│   │   ├── taskController.js
│   │   └── teamController.js
│   ├── routes/
│   │   ├── analyticsRoutes.js
│   │   ├── authRoutes.js
│   │   ├── commentRoutes.js
│   │   ├── notificationRoutes.js
│   │   ├── projectRoutes.js
│   │   ├── taskRoutes.js
│   │   └── teamRoutes.js
│   ├── middleware/
│   │   ├── authMiddleware.js
│   │   ├── errorMiddleware.js
│   │   └── validateMiddleware.js
│   ├── socket/
│   │   └── socketHandler.js
│   ├── server.js
│   ├── package.json
│   └── .env.example
├── README.md
└── .gitignore
```

---

## Prerequisites

- **Node.js** (v18+ recommended) and **npm**
- **MongoDB Community Server** (local) or a **MongoDB Atlas** cloud connection string

---

## Installation & Setup

### 1. Install Backend Dependencies

Open a terminal in the project root folder and run:

```bash
cd backend
npm install
```

### 2. MongoDB Setup

**Option A — Local MongoDB (Windows):**
1. Ensure MongoDB Server is installed and running on default port `27017`.
2. If the MongoDB Windows service is not started yet, start it via Services (`MongoDB Server`) or run:
   ```bash
   "C:\Program Files\MongoDB\Server\8.3\bin\mongod.exe" --dbpath C:\data\db
   ```
   *(Create `C:\data\db` first if it doesn't exist.)*

**Option B — MongoDB Atlas (Cloud):**
1. Create a free cluster on [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Copy your connection URI and paste it into `backend/.env` as `MONGO_URI`.

### 3. Environment Configuration

Copy `.env.example` to `.env` inside the `backend/` folder:

```bash
cd backend
cp .env.example .env
```

Edit `backend/.env` if needed:

```env
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb://127.0.0.1:27017/taskflow
JWT_SECRET=taskflow_sakrix_super_secret_jwt_key_2026
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5000
```

### 4. Seed Sample Data (Optional — Auto-Seeds on First Launch)

The server automatically populates 4 sample projects (**Website Development**, **Mobile Application**, **Student Management System**, **E-commerce Website**), sample users, tasks, comments, and notifications if the database is empty.

To manually reset and re-seed sample data at any time:

```bash
cd backend
node config/seed.js --force
```

**Demo Login Credentials:**
- **Email:** `alex@taskflow.io`
- **Password:** `Password123!`

---

## Running the Application

### Backend & Full-Stack Server (Recommended)

Express serves both the REST APIs (`/api/...`) and the `frontend/` static pages on the same port:

```bash
cd backend
npm start
```

Or with auto-reload during development:

```bash
cd backend
npm run dev
```

Once running, open your browser and visit:
- **Landing Page:** `http://localhost:5000`
- **Login Page:** `http://localhost:5000/login.html`
- **Dashboard:** `http://localhost:5000/dashboard.html`

### Frontend Separately (Optional)

If you prefer running the frontend with VS Code **Live Server** (e.g., port `5500`), keep the backend running on port `5000`. `frontend/js/api.js` automatically detects the port and routes API + Socket.IO calls to `http://localhost:5000`.

---

## API Documentation

All private routes require the header:
`Authorization: Bearer <your_jwt_token>`

### Authentication
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register a new user and receive JWT |
| `POST` | `/api/auth/login` | Public | Authenticate user and receive JWT |
| `GET` | `/api/auth/me` | Private | Get currently logged-in user profile |

### Projects
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/projects` | Private | List projects owned by or shared with user (`?search=&priority=`) |
| `POST` | `/api/projects` | Private | Create a new project |
| `GET` | `/api/projects/:id` | Private (Member/Owner) | Get project details, members, and tasks |
| `PUT` | `/api/projects/:id` | Private (Owner/PM/Admin) | Update project details or team members |
| `DELETE` | `/api/projects/:id` | Private (Owner/Admin) | Delete project and cascade delete tasks/comments |

### Tasks
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/tasks` | Private | Fetch tasks with filters (`?projectId=&search=&status=&priority=&assignedTo=&sort=`) |
| `POST` | `/api/tasks` | Private (Project Member) | Create a task and notify assignee |
| `GET` | `/api/tasks/:id` | Private (Project Member) | Get single task details |
| `PUT` | `/api/tasks/:id` | Private (Project Member) | Update task fields, assignee, or Kanban status |
| `DELETE` | `/api/tasks/:id` | Private (Project Member) | Delete task and associated comments |

### Comments
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/comments/:taskId` | Private (Project Member) | List comments on a task |
| `POST` | `/api/comments` | Private (Project Member) | Add a comment and emit real-time update |

### Notifications
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/notifications` | Private | Get user notifications + unread count |
| `PUT` | `/api/notifications/:id/read` | Private | Mark a notification as read |
| `PUT` | `/api/notifications/read-all` | Private | Mark all notifications as read |

### Team & Analytics
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/team` | Private | List team members with project & task workload stats |
| `POST` | `/api/team` | Private | Add a new team member to the workspace |
| `GET` | `/api/analytics` | Private | Fetch dashboard KPIs, Chart.js datasets, activities, and deadlines |

---

## Screenshots & Application Walkthrough

When demonstrating the application, capture screenshots of these views:
1. **Landing Page** — Modern SaaS hero with interactive Kanban preview (`index.html`)
2. **Authentication** — Clean Login & Registration cards (`login.html`, `register.html`)
3. **Dashboard & Analytics** — 6 KPI cards + 3 interactive Chart.js charts + Deadlines (`dashboard.html`)
4. **Projects Directory & Details** — Progress bars, member avatars, and project breakdown (`projects.html`, `project-details.html`)
5. **Kanban Board & Task Discussion** — Drag-and-drop columns and live comment modal (`tasks.html`)
6. **Team & Notifications** — Member workload cards and real-time Socket.IO notification feed (`team.html`, `notifications.html`)
