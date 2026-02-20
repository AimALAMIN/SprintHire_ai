# SprintHire 🚀

**SprintHire** is a next-generation, AI-driven recruitment and career preparation platform. It provides candidates with real-time feedback on their resumes by mapping their skills against target job descriptions and will soon feature an autonomous voice-driven technical interview engine.

Our goal is to standardize the hiring process, strip out bias, and let candidates know exactly where their skills align with industry standards before they ever step into a real interview.

---

## 🌟 Key Features
- **Modern Architecture:** A decoupled codebase with a Next.js (React) Frontend and a robust Python (Django) Backend API.
- **Secure Authentication:** End-to-end user authentication and session management powered by **Supabase**.
- **Resume Portal & AI Gap Analysis:** Drag-and-drop a PDF resume, paste a Job Description, and let the **Google Gemini Pro** model analyze your strengths, partial matches, and critical gaps in real time.
- **Unified Sidebar UI:** A clean, professional SaaS aesthetic built with Tailwind CSS, featuring persistent sidebar navigation, profile management, and fully mobile-responsive layouts.
- **Future Integration:** Foundations laid for an interactive, voice-first technical interview engine. 

---

## 🛠️ Technology Stack

**Frontend**
- **Framework:** Next.js 15 (React)
- **Styling:** Tailwind CSS 
- **Icons:** Lucide React
- **Auth Client:** `@supabase/supabase-js`

**Backend**
- **Framework:** Django & Django REST Framework (DRF)
- **PDF Parser:** `PyPDF2`
- **AI Engine:** Google Generative AI (`google-generativeai`)
- **Authentication Validation:** `PyJWT` (verifying Supabase Tokens)

**Infrastructure**
- **Database / Auth:** Supabase (PostgreSQL)

---

## ⚙️ Prerequisites

Before you begin, ensure you have the following installed on your local machine:
1. **Python** (v3.10 or higher)
2. **Node.js** (v18 or higher) and `npm`
3. A **Supabase** account and a newly created project.
4. A **Google Gemini API Key** (from Google AI Studio).

---

## 🚀 Installation & Setup Guide

The project is split into two main directories: `/frontend` and `/backend`. You must set up and run both simultaneously.

### 1. Backend Setup (Django)

1. Open your terminal and navigate to the backend directory:
   ```bash
   cd SprintHire_ai/backend
   ```
2. Create and activate a Python virtual environment using `uv`:
   ```bash
   uv venv
   
   # For Windows:
   .\.venv\Scripts\activate
   # For macOS/Linux:
   source .venv/bin/activate
   ```
3. Install the required Python dependencies using `uv pip`:
   ```bash
   uv pip install -r requirements.txt
   ```
4. Create a `.env` file in the root of the `backend` directory (alongside `manage.py`) and add your API keys:
   ```env
   DEBUG=True
   SECRET_KEY=your-django-secret-key-here
   
   # Supabase Keys (Find these in Project Settings -> API)
   SUPABASE_URL=your-supabase-project-url
   SUPABASE_KEY=your-supabase-anon-key
   
   # Supabase JWT Secret (Find in Project Settings -> API -> JWT Settings)
   SUPABASE_JWT_SECRET=your-supabase-jwt-secret
   
   # Google Gemini API
   GEMINI_API_KEY=your-gemini-api-key
   ```
5. Apply database migrations:
   ```bash
   python manage.py migrate
   ```
6. Start the Django development server:
   ```bash
   python manage.py runserver
   ```
   *The backend will now be running at `http://localhost:8000`.*

---

### 2. Frontend Setup (Next.js)

1. Open a **new, separate terminal** and navigate to the frontend directory:
   ```bash
   cd SprintHire_ai/frontend
   ```
2. Install the Node.js dependencies:
   ```bash
   npm install
   ```
3. Create a `.env.local` file in the root of the `frontend` directory and provide your Supabase public keys:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=your-supabase-project-url
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
   ```
4. Start the Next.js development server:
   ```bash
   npm run dev
   ```
   *The frontend will now be running at `http://localhost:3000`.*

---

## 🏃‍♂️ How to Run the App Locally

Whenever you want to run SprintHire locally, you need to start **both** servers:

**Terminal 1 (Backend):**
```powershell
cd SprintHire_ai/backend
.\.venv\Scripts\activate
python manage.py runserver
```

**Terminal 2 (Frontend):**
```powershell
cd SprintHire_ai/frontend
npm run dev
```

Once both are running, open your web browser and navigate to **[http://localhost:3000](http://localhost:3000)**. 

Sign up for a new account using the login page to access the Resume Portal and Sidebar!
