# SprintHire 🚀

**SprintHire** is a next-generation, AI-driven recruitment and career preparation platform. It provides candidates with real-time feedback on their resumes by mapping their skills against target job descriptions, an autonomous voice-driven technical interview engine, coding assessments, and personalized learning roadmaps.

---

## 🌟 Key Features
- **Modern Decoupled Architecture:** Next.js (React) Frontend + Python (Django REST Framework) Backend API.
- **Custom JWT Authentication:** Fast, standalone HS256 JWT-based authentication system managed directly by the Django backend and stored in PostgreSQL (no third-party auth service dependencies).
- **PostgreSQL Database:** Powered by Supabase PostgreSQL for relational data storage and connection pooling.
- **Resume Portal & AI Gap Analysis:** Drag-and-drop PDF resume analysis powered by **Google Gemini** with real-time scoring and ATS recommendations.
- **AI-Powered Technical Interviews:** Voice and text interviews with automated feedback and transcription.
- **Candidate & Recruiter Portals:** Dedicated role-based dashboards for Students/Candidates and Companies/Recruiters.

---

## 🛠️ Technology Stack

**Frontend**
- **Framework:** Next.js (React)
- **Styling:** Tailwind CSS 
- **Icons:** Lucide React
- **Auth Management:** Custom JWT Client (`lib/auth.ts`)

**Backend**
- **Framework:** Django & Django REST Framework (DRF)
- **Authentication:** Custom HS256 JWT Authentication (`CustomJWTAuthentication`)
- **PDF Parser:** `PyPDF2` / `PyMuPDF`
- **AI Engine:** Google Generative AI (`google-genai` / Gemini)
- **Database ORM:** Django ORM with `psycopg2-binary` & `dj-database-url`

**Infrastructure**
- **Database:** Supabase PostgreSQL (`DATABASE_URL`)
- **Hosting:** Render (Django Web Service + Next.js Web Service)

---

## ⚙️ Prerequisites

1. **Python** (v3.10 or higher)
2. **Node.js** (v18 or higher) and `npm`
3. A **Supabase PostgreSQL** database connection string (`DATABASE_URL`).
4. A **Google Gemini API Key** (from Google AI Studio).

---

## 🚀 Installation & Setup Guide

### 1. Backend Setup (Django)

1. Open your terminal and navigate to the backend directory:
   ```bash
   cd backend
   ```
2. Activate your virtual environment:
   ```bash
   source .venv/bin/activate
   ```
3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Configure `.env` in `backend/`:
   ```env
   DEBUG=True
   SECRET_KEY=your-django-secret-key-here
   
   # Supabase PostgreSQL Database URL
   DATABASE_URL=postgresql://postgres:[PASSWORD]@db.[PROJECT_REF].supabase.co:5432/postgres
   DB_SSL_REQUIRE=True
   
   # Custom JWT Settings
   JWT_SECRET_KEY=your-jwt-secret-key-or-same-as-secret-key
   JWT_EXPIRATION_DAYS=30
   
   # Google Gemini API
   GEMINI_API_KEY=your-gemini-api-key
   GEMINI_MODEL=gemini-3.5-flash-lite
   
   # Allowed Hosts & Frontend URL for CORS
   ALLOWED_HOSTS=localhost,127.0.0.1,.onrender.com
   FRONTEND_URL=http://localhost:3000
   ```
5. Apply database migrations:
   ```bash
   python manage.py migrate
   ```
6. Seed the default admin user:
   ```bash
   python manage.py seed_admin
   ```
7. Start the Django development server:
   ```bash
   python manage.py runserver
   ```
   *The backend will run at `http://127.0.0.1:8000`.*

---

### 2. Frontend Setup (Next.js)

1. Open a new terminal and navigate to the frontend directory:
   ```bash
   cd frontend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Configure `.env.local` in `frontend/`:
   ```env
   NEXT_PUBLIC_API_URL=http://127.0.0.1:8000
   ```
4. Start the Next.js development server:
   ```bash
   npm run dev
   ```
   *The frontend will run at `http://localhost:3000`.*

---

## 🔒 Authentication API Reference

- `POST /api/auth/login/`: Authenticates username/email and password, returns `{ access_token, user }`.
- `POST /api/auth/signup/`: Registers a new user, creates role profiles, and returns `{ access_token, user }`.
- `GET /api/auth/me/`: Returns current authenticated user and profile metadata.
- `GET / PUT / POST /api/auth/profile/`: Reads or updates user personal info and avatar.
- `POST /api/auth/request-otp/` & `POST /api/auth/verify-otp/`: Direct email OTP login support.
