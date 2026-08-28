import json
import os
import PyPDF2
import google.generativeai as genai
import requests
import re
from django.core.files.storage import default_storage
from django.core.files.base import ContentFile
from django.core.mail import send_mail
from django.utils.html import strip_tags
from django.conf import settings

from rest_framework import generics, status, views
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, AllowAny
from .models import CompanyProfile, Job, Application, ScheduledInterview
from .serializers import CompanyProfileSerializer, JobSerializer, ApplicationSerializer, ScheduledInterviewSerializer

api_key = (os.getenv("GEMINI_API_KEY") or "").strip().strip('"\'')
if api_key:
    genai.configure(api_key=api_key)


# ---------------- COMPANY ENDPOINTS ----------------

def get_company_name(user):
    if user.email:
        try:
            domain = user.email.split('@')[1]
            if domain in ['gmail.com', 'yahoo.com', 'hotmail.com']:
                return f"{user.email.split('@')[0].title()} LLC"
            return domain.split('.')[0].title()
        except Exception:
            pass
    return f"Company-{user.username[:6]}"

class CompanyProfileView(generics.RetrieveUpdateAPIView):
    serializer_class = CompanyProfileSerializer
    permission_classes = [IsAuthenticated]

    def get_object(self):
        profile, created = CompanyProfile.objects.get_or_create(
            user=self.request.user,
            defaults={'name': get_company_name(self.request.user)}
        )
        return profile

class CompanyJobListView(generics.ListCreateAPIView):
    serializer_class = JobSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        try:
            return Job.objects.filter(company=self.request.user.company_profile)
        except CompanyProfile.DoesNotExist:
            return Job.objects.none()

    def perform_create(self, serializer):
        profile, _ = CompanyProfile.objects.get_or_create(
            user=self.request.user,
            defaults={'name': get_company_name(self.request.user)}
        )
        serializer.save(company=profile)

class CompanyJobDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = JobSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        try:
            return Job.objects.filter(company=self.request.user.company_profile)
        except CompanyProfile.DoesNotExist:
            return Job.objects.none()

class CompanyJobApplicantsView(generics.ListAPIView):
    serializer_class = ApplicationSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        job_id = self.kwargs['pk']
        try:
            job = Job.objects.get(id=job_id, company=self.request.user.company_profile)
        except (Job.DoesNotExist, CompanyProfile.DoesNotExist):
            return Application.objects.none()
        
        queryset = Application.objects.filter(job=job).order_by('-interview_score')
        min_score = self.request.query_params.get('min_score')
        if min_score is not None:
            try:
                queryset = queryset.filter(interview_score__gte=int(min_score))
            except ValueError:
                pass
        return queryset

# ---------------- STUDENT/AI ENDPOINTS ----------------


class PublicJobListView(generics.ListAPIView):
    permission_classes = [AllowAny]
    serializer_class = JobSerializer
    
    def get_queryset(self):
        # Only show jobs that have been posted through the professional Recruiter Portal (must have a contact email)
        return Job.objects.filter(
            is_active=True
        ).exclude(
            contact_email=''
        ).exclude(
            contact_email__isnull=True
        ).order_by('-created_at')

def clean_json_response(text):
    """Robustly extract JSON from AI response, handling markdown blocks and stray text."""
    if not text: return "{}"
    text = text.strip()
    # Remove markdown code blocks if present
    if text.startswith("```"):
        # Match from the first { to the last }
        match = re.search(r'\{.*\}', text, re.DOTALL)
        if match: return match.group(0)
    # If no markdown, still try to find the first { and last }
    match = re.search(r'\{.*\}', text, re.DOTALL)
    if match: return match.group(0)
    return text

class ExtractSkillsView(views.APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, *args, **kwargs):
        try:
            profile = request.user.student_profile
            resume_text = profile.resume_text
            print(f"[ExtractSkills] Profile resume_text length: {len(resume_text) if resume_text else 0}")
            if not resume_text:
                return Response({"error": "No resume text found in your profile. Please upload a resume first."}, status=400)

            prompt = f"""
            Analyze this resume and output a structured JSON response with:
            1. "skills": A clean list of technical skills (languages, frameworks, tools).
            2. "suggested_roles": A list of 3 professional job titles this person is qualified for (e.g. "Backend Developer", "React Engineer").
            3. "experience_level": One of "Junior", "Mid", "Senior".

            Resume: {resume_text[:4000]}
            """
            model_name = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
            model = genai.GenerativeModel(model_name)
            response = model.generate_content(prompt)
            
            if not response.text:
                return Response({"error": "AI response was blocked or empty"}, status=500)

            clean_json = clean_json_response(response.text)
            result = json.loads(clean_json)
            profile.resume_skills = result.get('skills', [])
            profile.save()
            return Response(result)
        except Exception as e:
            print(f"[ExtractSkills] Error: {e}")
            return Response({"error": str(e)}, status=500)

def clean_html(raw_html):
    if not raw_html: return ""
    cleanr = re.compile('<.*?>|&([a-z0-9]+|#[0-9]{1,6}|#x[0-9a-f]{1,6});')
    cleantext = re.sub(cleanr, ' ', raw_html)
    return ' '.join(cleantext.split())

class MatchJobsView(views.APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, *args, **kwargs):
        user_skills = request.data.get('skills', [])
        suggested_roles = request.data.get('suggested_roles', [])
        
        if not user_skills:
            try:
                profile = request.user.student_profile
                user_skills = profile.resume_skills or []
            except: pass

        if not user_skills and not suggested_roles:
            return Response({"error": "No profile data found. Please analyze your resume first."}, status=400)

        user_skills_lower = [str(s).lower().strip() for s in user_skills]
        matched_jobs = []
        seen_job_keys = set()

        # Build comprehensive search queries focusing on India
        search_queries = []
        if suggested_roles:
            for role in suggested_roles[:3]:
                # Prioritize India-specific searches
                search_queries.append(f"{role} India")
        headers = {'User-Agent': 'Mozilla/5.0 SprintHire/1.0'}
        
        # 1. Source: Remotive (Global + India)
        for query in search_queries[:6]:
            if len(matched_jobs) >= 25: break
            try:
                res = requests.get("https://remotive.com/api/remote-jobs", params={"search": query, "limit": 10}, headers=headers, timeout=5)
                if res.status_code == 200:
                    for rj in res.json().get('jobs', []):
                        title = rj.get('title')
                        comp_name = rj.get('company_name', 'External')
                        if (title, comp_name) in seen_job_keys: continue
                        
                        r_tags = [str(t).lower() for t in (rj.get('tags', []) or [])]
                        m_tags = sum(1 for us in user_skills_lower if any(us in rt for rt in r_tags))
                        m_title = sum(1 for us in user_skills_lower if us in title.lower())
                        
                        score = (m_title * 45) + (m_tags * 15)
                        if "india" in title.lower() or "india" in rj.get('candidate_required_location', '').lower():
                            score += 30 # Boost Indian jobs
                        
                        percentage = min(98, max(40 if (m_title or m_tags) else 0, score))
                        if percentage >= 35:
                            from django.contrib.auth.models import User
                            hr_user, _ = User.objects.get_or_create(username='remote_hr')
                            company, _ = CompanyProfile.objects.get_or_create(name=comp_name, defaults={'user': hr_user})
                            job_obj, _ = Job.objects.get_or_create(company=company, title=title, defaults={
                                'description': clean_html(rj.get('description', ''))[:2000],
                                'location': rj.get('candidate_required_location', 'Remote'),
                                'required_skills': rj.get('tags', [])
                            })
                            d = JobSerializer(job_obj).data
                            d['match_percentage'] = percentage
                            matched_jobs.append(d)
                            seen_job_keys.add((title, comp_name))
            except: pass

        # 2. Source: Arbeitnow (Tech Focus)
        try:
            res = requests.get("https://www.arbeitnow.com/api/job-board-api", timeout=5)
            if res.status_code == 200:
                for aj in res.json().get('data', [])[:20]:
                    title = aj.get('title')
                    comp_name = aj.get('company_name')
                    if (title, comp_name) in seen_job_keys: continue
                    
                    m_title = sum(1 for us in user_skills_lower if us in title.lower())
                    if m_title > 0:
                        from django.contrib.auth.models import User
                        hr_user, _ = User.objects.get_or_create(username='remote_hr')
                        company, _ = CompanyProfile.objects.get_or_create(name=comp_name, defaults={'user': hr_user})
                        job_obj, _ = Job.objects.get_or_create(company=company, title=title, defaults={
                            'description': clean_html(aj.get('description', ''))[:2000],
                            'location': aj.get('location', 'Remote'),
                            'required_skills': aj.get('tags', [])
                        })
                        d = JobSerializer(job_obj).data
                        d['match_percentage'] = min(95, m_title * 50)
                        matched_jobs.append(d)
                        seen_job_keys.add((title, comp_name))
        except: pass

        # 3. Local matches fallback
        local_jobs = Job.objects.filter(is_active=True).order_by('-created_at')[:30]
        for lj in local_jobs:
            if (lj.title, lj.company.name) in seen_job_keys: continue
            m_title = sum(1 for us in user_skills_lower if us in lj.title.lower())
            if m_title > 0:
                d = JobSerializer(lj).data
                d['match_percentage'] = min(90, m_title * 40)
                matched_jobs.append(d)

        matched_jobs.sort(key=lambda x: (x.get('match_percentage', 0), x.get('created_at', '')), reverse=True)
        return Response(matched_jobs[:40])

class ScheduledInterviewListCreateView(generics.ListCreateAPIView):
    serializer_class = ScheduledInterviewSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return ScheduledInterview.objects.filter(user=self.request.user).order_by('scheduled_time')

    def perform_create(self, serializer):
        interview = serializer.save(user=self.request.user)
        
        # Send confirmation email
        user_email = self.request.user.email
        if user_email:
            # Send confirmation email using Resend with fallback to Django send_mail
            subject = "Mock Interview Scheduled - SprintHire"
            user_name = self.request.user.student_profile.user.username # Fallback if full_name not in profile
            try:
                full_name = self.request.user.student_profile.user.first_name or user_name
            except:
                full_name = user_name

            html_content = f"""
            <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #e2e8f0; rounded: 12px;">
                <h2 style="color: #4f46e5;">Interview Scheduled!</h2>
                <p>Hi {full_name},</p>
                <p>Your mock interview has been scheduled successfully.</p>
                <div style="background: #f8fafc; padding: 15px; border-radius: 8px; margin: 20px 0;">
                    <p style="margin: 5px 0;"><strong>Time:</strong> {interview.scheduled_time.strftime('%Y-%m-%d %H:%M:%S')} UTC</p>
                    <p style="margin: 5px 0;"><strong>Role:</strong> {interview.job.title if interview.job else 'Practice Session'}</p>
                </div>
                <p>Good luck with your preparation!</p>
                <p>Best regards,<br><strong>SprintHire Team</strong></p>
            </div>
            """
            
            try:
                import resend
                if settings.RESEND_API_KEY:
                    resend.api_key = settings.RESEND_API_KEY
                    resend.Emails.send({
                        "from": "SprintHire <onboarding@resend.dev>",
                        "to": [user_email],
                        "subject": subject,
                        "html": html_content
                    })
                else:
                    raise Exception("Resend API key not configured")
            except Exception as e:
                print(f"Resend interview confirmation failed: {str(e)}, falling back to SMTP")
                try:
                    send_mail(
                        subject,
                        strip_tags(html_content), # Plain text fallback
                        settings.DEFAULT_FROM_EMAIL,
                        [user_email],
                        fail_silently=True,
                        html_message=html_content
                    )
                except:
                    pass

class ScheduledInterviewDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = ScheduledInterviewSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return ScheduledInterview.objects.filter(user=self.request.user)

class GenerateNextQuestionView(views.APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, *args, **kwargs):
        job_id = request.data.get('job_id')
        scheduled_id = request.data.get('scheduled_id')
        transcript = request.data.get('transcript', '')

        title = ""
        company_name = ""
        description = ""
        required_skills = []

        if scheduled_id:
            try:
                schedule = ScheduledInterview.objects.get(id=scheduled_id)
                if schedule.job:
                    title = schedule.job.title
                    company_name = schedule.job.company.name
                    description = schedule.job.description
                    required_skills = schedule.job.required_skills
                else:
                    title = "Practice Interview"
                    company_name = "SprintHire AI"
                    description = schedule.custom_jd
                    required_skills = []
            except ScheduledInterview.DoesNotExist:
                return Response({"error": "Schedule not found"}, status=404)
        elif job_id:
            try:
                job = Job.objects.get(id=job_id)
                title = job.title
                company_name = job.company.name
                description = job.description
                required_skills = job.required_skills
            except Job.DoesNotExist:
                return Response({"error": "Job not found"}, status=404)
        else:
            return Response({"error": "job_id or scheduled_id is required"}, status=400)

        if not api_key:
            return Response({"error": "API Key not set"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        prompt = f"""
        You are an expert human-like interviewer for the role of '{title}'.
        Company: {company_name}
        Job Description: {description}
        Required Skills: {', '.join(required_skills)}
        
        Current Interview Transcript (between [AI Recruiter] and [Candidate]):
        {transcript}
        
        Based on the candidate's last answer and the overall context, generate the NEXT interview question.
        
        Rules:
        1. Be professional, conversational and human-like.
        2. Framework: You must organically walk the candidate through this structure:
           Phase A: Introduction & Background (Resume overview)
           Phase B: Technical Depth (Probing the required skills listed above)
           Phase C: Problem Solving / Scenario (Give them a hypothetical situation)
           Phase D: Closing (Any questions for us?)
        3. Formal Intro: If the transcript is empty or only has the intro, introduce yourself: "Hello [Candidate's Name], I'm Alex, your AI recruitment partner for this session at {company_name}. I'll be guiding you through this interview today. To begin, could you please tell me a bit about yourself and your professional journey?"
        4. Dynamic Pacing: Do NOT strictly limit the number of questions. Dive deeper into interesting technical answers. Move on from a topic if the candidate's knowledge is exhausted.
        5. Progression: Spend 2-3 questions on background, 4-6 questions on technical depth, and 2-3 questions on behavioral fit.
        6. Final Wrap-up: For the VERY LAST question (around question 10-12), ask: "Before we conclude, do you have any questions for me about the role or the company?" and then provide a brief, professional wrap-up in the next turn if they ask something, or end it.
        7. When the framework is complete and all topics are exhausted, output EXACTLY "END_INTERVIEW".
        8. Output ONLY the question text (or "END_INTERVIEW"). No other formatting, markdown, or chat history labels.
        """
        try:
            model_name = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
            model = genai.GenerativeModel(model_name)
            response = model.generate_content(prompt)
            
            if not response.text:
                next_step = "I see. Can you tell me more about your experience with technical problem solving?"
            else:
                next_step = response.text.strip()
                # Clean up potential AI labels
                if next_step.startswith("[AI Recruiter]:"):
                    next_step = next_step.replace("[AI Recruiter]:", "").strip()
            
            return Response({"next_question": next_step})
        except Exception as e:
            print(f"[Interview] Error: {e}")
            return Response({"next_question": "That's interesting. Can you elaborate on that?"})

class AIInterviewEvaluationView(views.APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, *args, **kwargs):
        transcript = request.data.get('transcript', '')
        job_id = request.data.get('job_id')
        scheduled_id = request.data.get('scheduled_id')

        if not transcript or (not job_id and not scheduled_id):
            return Response({"error": "Transcript and job_id or scheduled_id are required"}, status=400)

        title = ""
        description = ""
        required_skills = []

        if scheduled_id:
            try:
                schedule = ScheduledInterview.objects.get(id=scheduled_id)
                if schedule.job:
                    title = schedule.job.title
                    description = schedule.job.description
                    required_skills = schedule.job.required_skills
                else:
                    title = "Practice Interview"
                    description = schedule.custom_jd
                    required_skills = []
                
                # Mark as completed
                schedule.status = 'completed'
                schedule.save()
            except ScheduledInterview.DoesNotExist:
                return Response({"error": "Schedule not found"}, status=404)
        else:
            try:
                job = Job.objects.get(id=job_id)
                title = job.title
                description = job.description
                required_skills = job.required_skills
            except Job.DoesNotExist:
                return Response({"error": "Job not found"}, status=404)

        if not api_key:
            return Response({"error": "API Key not set"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        prompt = f"""
        You are an expert AI recruiter. Evaluate the following interview transcript for the role of '{title}'.
        Job Description: {description}
        Required Skills: {', '.join(required_skills)}
        
        Transcript: 
        {transcript}

        Please output a JSON object EXACTLY matching this schema with no markdown:
        {{
            "interview_score": <int 0-100>,
            "feedback": "A short summary of performance",
            "recommendation": "Should apply" (or "Should not apply")
        }}
        """
        try:
            model_name = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
            model = genai.GenerativeModel(model_name)
            response = model.generate_content(prompt)
            
            if not response.text:
                return Response({"error": "AI evaluation blocked"}, status=500)

            text = clean_json_response(response.text)
            evaluation = json.loads(text)
            return Response(evaluation)
        except Exception as e:
            print(f"[Eval] Error: {e}")
            return Response({"error": str(e)}, status=500)

class AICombinedEvaluationView(views.APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, *args, **kwargs):
        transcript = request.data.get('transcript', '')
        job_id = request.data.get('job_id')
        coding_score = request.data.get('coding_score')
        candidate_code = request.data.get('candidate_code', '')

        if not transcript or not job_id:
            return Response({"error": "Transcript and job_id are required"}, status=400)

        try:
            job = Job.objects.get(id=job_id)
        except Job.DoesNotExist:
            return Response({"error": "Job not found"}, status=404)

        prompt = f"""
        You are an expert AI recruiter. Evaluate the following candidate for '{job.title}'.
        Job Description: {job.description}
        
        The candidate completed a voice interview and a live coding assessment.
        
        Voice Transcript:
        {transcript}
        
        Coding Assessment Code Snippet:
        {candidate_code}
        
        Automated Coding Output Score: {coding_score}%

        Please output a JSON object EXACTLY matching this schema with no markdown:
        {{
            "communication_score": <int 0-10>,
            "coding_logic_score": <int 0-10>,
            "confidence_score": <int 0-10>,
            "overall_interview_score": <int 0-100>,
            "hire_recommendation": "Strong Yes"
        }}
        """
        try:
            model_name = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
            model = genai.GenerativeModel(model_name)
            response = model.generate_content(prompt)
            
            if not response.text:
                return Response({"error": "Combined evaluation blocked"}, status=500)

            text = clean_json_response(response.text)
            evaluation = json.loads(text)
            
            # Find and update application if exists
            app = Application.objects.filter(job=job, user=request.user).first()
            if app:
                app.interview_score = evaluation.get('overall_interview_score', 0)
                app.interview_feedback = json.dumps(evaluation)
                app.status = 'reviewed'
                app.save()

            return Response(evaluation)
        except Exception as e:
            print(f"[CombinedEval] Error: {e}")
            return Response({"error": str(e)}, status=500)

class ApplyJobView(generics.CreateAPIView):
    serializer_class = ApplicationSerializer
    permission_classes = [IsAuthenticated]

    def perform_create(self, serializer):
        job_id = self.request.data.get('job')
        coding_score = self.request.data.get('coding_score', 0)
        transcript = self.request.data.get('transcript', '')
        candidate_code = self.request.data.get('candidate_code', '')
        
        if Application.objects.filter(job_id=job_id, user=self.request.user).exists():
            from rest_framework.exceptions import ValidationError
            raise ValidationError("You have already applied for this job.")

        serializer.save(user=self.request.user, coding_score=coding_score, transcript=transcript, candidate_code=candidate_code)

class LogProctoringViolationView(views.APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, *args, **kwargs):
        job_id = request.data.get('job_id')
        violation_type = request.data.get('violation_type')
        details = request.data.get('details', '')

        scheduled_id = request.data.get('scheduled_id')

        if not job_id and not scheduled_id:
            return Response({"error": "job_id or scheduled_id is required"}, status=400)

        try:
            from .models import ProctoringViolation, Application, ScheduledInterview
            
            violation_data = {
                'violation_type': violation_type,
                'details': details
            }

            if scheduled_id:
                try:
                    schedule = ScheduledInterview.objects.get(id=scheduled_id, user=request.user)
                    violation_data['scheduled_interview'] = schedule
                    # Also try to find application if job is linked
                    if schedule.job:
                        app = Application.objects.filter(job=schedule.job, user=request.user).first()
                        if app: violation_data['application'] = app
                except ScheduledInterview.DoesNotExist:
                    return Response({"error": "Schedule not found"}, status=404)
            elif job_id:
                try:
                    application = Application.objects.get(job_id=job_id, user=request.user)
                    violation_data['application'] = application
                except Application.DoesNotExist:
                    # If no application, maybe it's a practice interview that didn't use scheduled_id?
                    # We'll just return 404 for now as job_id implies a formal application.
                    return Response({"error": "No active application found for this job"}, status=404)
            
            ProctoringViolation.objects.create(**violation_data)
            return Response({"message": "Violation logged successfully"}, status=201)
        except Exception as e:
            return Response({"error": str(e)}, status=500)

class RoomScanView(views.APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, *args, **kwargs):
        video = request.FILES.get('room_scan_video')
        job_id = request.data.get('job_id')
        rotation_str = request.data.get('rotation', '0')
        
        try:
            rotation = float(rotation_str)
        except ValueError:
            rotation = 0.0

        if not video:
            return Response({"error": "Video file is required"}, status=400)

        job = None
        if job_id:
            try:
                job = Job.objects.get(id=job_id)
            except Job.DoesNotExist:
                pass
                
        # Try finding the application, although it might not exist yet if they haven't submitted
        application = Application.objects.filter(job_id=job_id, user=request.user).first() if job_id else None

        from .models import RoomScan
        scan = RoomScan.objects.create(
            user=request.user,
            job=job,
            application=application,
            video=video,
            rotation_angle=rotation,
            is_verified=rotation >= 120 # Arbitrary threshold, verified if they moved 120+ degrees
        )

        return Response({
            "message": "Room scan uploaded successfully",
            "is_verified": scan.is_verified,
            "scan_id": scan.id
        }, status=status.HTTP_201_CREATED)

class CodingChallengeView(views.APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, *args, **kwargs):
        job_id = request.query_params.get('job_id')
        
        if not job_id:
            return Response({"error": "job_id is required"}, status=400)
            
        from .models import CodingChallenge
        challenges = CodingChallenge.objects.filter(job_id=job_id)
        
        if not challenges.exists():
            # Fallback to random if job has no mapped challenges
            challenges = CodingChallenge.objects.filter(job__isnull=True)
            if not challenges.exists():
                return Response({"error": "No coding challenges found"}, status=404)
                
        # Pick the first one for simplicity, or random.choice(challenges)
        challenge = challenges.first()
        
        return Response({
            "id": challenge.id,
            "title": challenge.title,
            "difficulty": challenge.difficulty,
            "description": challenge.description,
            "examples": challenge.examples,
            "constraints": challenge.constraints,
            "hidden_test_cases": challenge.hidden_test_cases,
            "starterCode": challenge.starter_code
        }, status=200)

class AptitudeAssessmentView(views.APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, *args, **kwargs):
        from .models import AptitudeQuestion
        import random
        
        # Fetch 5 random questions
        questions = list(AptitudeQuestion.objects.all())
        if not questions:
            return Response({"error": "No aptitude questions found"}, status=404)
        
        sample_size = min(len(questions), 5)
        selected = random.sample(questions, sample_size)
        
        data = [{
            "id": q.id,
            "question": q.question_text,
            "options": [q.option_a, q.option_b, q.option_c, q.option_d],
            "category": q.category
        } for q in selected]
        
        return Response({"questions": data})

    def post(self, request, *args, **kwargs):
        # Evaluation logic if needed, or just return result
        answers = request.data.get('answers', {})
        from .models import AptitudeQuestion
        
        score = 0
        total = len(answers)
        
        for q_id, user_opt in answers.items():
            try:
                q = AptitudeQuestion.objects.get(id=q_id)
                # Map A/B/C/D to 0/1/2/3
                correct_idx = ord(q.correct_option) - 65
                if int(user_opt) == correct_idx:
                    score += 1
            except:
                pass
        
        percentage = (score / total * 100) if total > 0 else 0
        return Response({
            "score": score,
            "total": total,
            "percentage": percentage,
            "status": "passed" if percentage >= 60 else "failed"
        })
