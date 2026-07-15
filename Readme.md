Architecture Overview
Backend code was moved from Frontend/adminfrontend/ into a proper MVC structure under Backend/:

Backend/
├── server.js              # Main entry — API + public site + admin panel
├── config/                # database, cloudinary, roles
├── controllers/           # auth, admin, video, gallery, event, audit
├── routes/                # REST route definitions
├── middleware/            # JWT auth + RBAC authorization
├── services/              # audit logs, login history
├── utils/                 # email, password, tokens, validators
└── scripts/seedSuperAdmin.js
Removed from adminfrontend: server.js, create-user.js, videoRoutes.js, videoModel.js


How to Run

cd Backend
npm install
npm run seed:super-admin   # Creates the one Super Admin (already seeded)
npm start



URL	Purpose
http://localhost:3000/
Public church website
http://localhost:3000/adminpage
Admin login
http://localhost:3000/adminpage/dashboard
Admin panel
http://localhost:3000/sermons.html
Sermons (live from API)
http://localhost:3000/gallery.html
Gallery (live from API)
Seeded Super Admin:

Email: admin@church.local
Password: Admin@12345


Security & Auth
JWT in HttpOnly cookies + bcrypt password hashing
No public signup — invitation-only onboarding
Email validation, password rules (8+ chars, upper, lower, number, special)
Super Admin protection (cannot delete/suspend/modify/demote)
Self-deletion blocked
All write APIs protected with JWT + permission checks
RBAC
Roles: super_admin, admin, editor, moderator (extensible in config/roles.js)
Module permissions: view/create/edit/delete per module
Middleware: authenticate, authorize, requirePermission, canManageAdmins
Admin Management
Invite by email (no password at invite time)
24-hour invite expiry + resend invitation
Account activation page (/adminpage/activate?token=...)
Forgot/reset password flow
Admin list with search, filters, pagination, actions
Audit logs + login history
Content Integration
Admin “YouTube Videos” → stored in MongoDB → shown on public sermons.html
Admin “Gallery” uploads → Cloudinary + MongoDB → shown on public gallery.html
API Endpoints
All under /api/:

POST /login, /logout, /forgot-password, /reset-password, /activate-account
POST /invite-admin, /resend-invite
GET /admins, /admin/:id, PUT /admin/:id, DELETE /admin/:id, PATCH /admin/status
GET /audit-logs, /login-history
GET /videos, /gallery (public read)
POST/PUT/DELETE for videos, gallery, events (auth + permissions required)
Email Setup (Required for Invitations)
Add Gmail SMTP credentials to Backend/.env:

SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
Without SMTP, emails are logged to the console in dev mode so you can still test invite links from the terminal output.
