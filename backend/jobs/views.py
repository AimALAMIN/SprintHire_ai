import json
import os
import PyPDF2
import google.generativeai as genai
import requests
import re
from django.core.files.storage import default_storage
from django.core.files.base import ContentFile

from rest_framework import generics, status, views
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, AllowAny
from .models import CompanyProfile, Job, Application, ScheduledInterview
from .serializers import CompanyProfileSerializer, JobSerializer, ApplicationSerializer, ScheduledInterviewSerializer

api_key = os.getenv("GEMINI_API_KEY")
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
    queryset = Job.objects.filter(is_active=True).order_by('-created_at')

def clean_json_response(text):
    """Robustly extract JSON from AI response, handling markdown blocks and stray text."""
    if not text: return "{}"
    text = text.strip()
    # Match from the first { or [ to the last } or ]
    match = re.search(r'(\{.*\}|\[.*\])', text, re.DOTALL)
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
            model = genai.GenerativeModel('gemini-3.1-flash-lite-preview')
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

        # 3. Source: Adzuna India (Local Jobs)
        try:
            adzuna_app_id = "d4860d4b" # Demo IDs, should ideally be in env
            adzuna_app_key = "499522199b057887d15682855799a71a"
            for query in search_queries[:3]:
                if len(matched_jobs) >= 40: break
                url = f"https://api.adzuna.com/v1/api/jobs/in/search/1"
                params = {
                    "app_id": adzuna_app_id,
                    "app_key": adzuna_app_key,
                    "results_per_page": 10,
                    "what": query,
                    "content-type": "application/json"
                }
                res = requests.get(url, params=params, timeout=5)
                if res.status_code == 200:
                    for aj in res.json().get('results', []):
                        title = aj.get('title')
                        comp_name = aj.get('company', {}).get('display_name', 'External')
                        if (title, comp_name) in seen_job_keys: continue
                        
                        m_title = sum(1 for us in user_skills_lower if us in title.lower())
                        score = (m_title * 50) + 40 # Base boost for being in India
                        
                        from django.contrib.auth.models import User
                        hr_user, _ = User.objects.get_or_create(username='remote_hr')
                        company, _ = CompanyProfile.objects.get_or_create(name=comp_name, defaults={'user': hr_user})
                        job_obj, _ = Job.objects.get_or_create(company=company, title=title, defaults={
                            'description': clean_html(aj.get('description', ''))[:2000],
                            'location': aj.get('location', {}).get('display_name', 'India'),
                            'required_skills': []
                        })
                        d = JobSerializer(job_obj).data
                        d['match_percentage'] = min(98, score)
                        matched_jobs.append(d)
                        seen_job_keys.add((title, comp_name))
        except Exception as e:
            print(f"[Adzuna] Error: {e}")

        # 4. Local matches fallback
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
        serializer.save(user=self.request.user)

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
            model = genai.GenerativeModel('gemini-3.1-flash-lite-preview')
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
            model = genai.GenerativeModel('gemini-3.1-flash-lite-preview')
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
            model = genai.GenerativeModel('gemini-3.1-flash-lite-preview')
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
                
        # Try to generate an AI challenge if the job has no specific one
        # ALWAYS force AI generation to fulfill the user's request
        try:
            from .models import Job
            job = Job.objects.get(id=job_id)
            prompt = f"""
            Generate a high-quality coding challenge for a {job.title} role.
            Required Skills: {", ".join(job.required_skills or [])}
            
            Output ONLY a valid JSON object exactly matching this schema, with no markdown code blocks:
            {{
                "title": "Problem Title",
                "difficulty": "Easy",
                "description": "Clear problem statement in markdown.",
                "examples": [
                    {{
                        "input": "nums = [1,2], target = 3",
                        "output": "[0,1]",
                        "explanation": "optional"
                    }}
                ],
                "constraints": ["Constraint 1"],
                "hidden_test_cases": [
                   {{"input": [1, 2], "expectedOutput": 3}}
                ],
                "starters": {{
                    "python": "class Solution:\\n    def solve(self, arg1):\\n        pass",
                    "javascript": "class Solution {{\\n    solve(arg1) {{\\n\\n    }}\\n}}",
                    "cpp": "#include <iostream>\\n#include <vector>\\n#include <string>\\nusing namespace std;\\n\\nclass Solution {{\\npublic:\\n    int solve(int arg1) {{\\n\\n    }}\\n}};",
                    "java": "import java.util.*;\\n\\nclass Solution {{\\n    public int solve(int arg1) {{\\n\\n    }}\\n}}"
                }},
                "harnesses": {{
                    "python": "# User code will be prepended here\\n\\nsol = Solution()\\n# Write asserts for the hidden test cases here.\\n# Example: assert sol.solve(1) == 2\\nprint('ALL_PASS')",
                    "javascript": "// User code will be prepended here\\n\\nconst sol = new Solution();\\n// Write asserts/ifs for the hidden test cases here. If all pass, console.log('ALL_PASS');",
                    "cpp": "// User code will be prepended here\\n\\nint main() {{\\n    Solution sol;\\n    // Write asserts or if statements for the hidden test cases here.\\n    // If all pass, cout << \\"ALL_PASS\\" << endl;\\n    return 0;\\n}}",
                    "java": "// User code will be prepended here\\n\\npublic class Main {{\\n    public static void main(String[] args) {{\\n        Solution sol = new Solution();\\n        // Write asserts/ifs for the hidden test cases here.\\n        // If all pass, System.out.println(\\"ALL_PASS\\");\\n    }}\\n}}"
                }}
            }}
            Make sure the starter code ONLY contains the class/function definition (no main method). 
            Make sure the harness expects the user's class definition to be prepended to it. The harness MUST execute the hidden test cases using the Solution class and print 'ALL_PASS' if they succeed.
            """
            model = genai.GenerativeModel('gemini-1.5-flash')
            response = model.generate_content(prompt)
            if response.text:
                clean_json = clean_json_response(response.text)
                challenge_data = json.loads(clean_json)
                challenge_data['id'] = 9999 # Dynamic ID
                
                # Backwards compatibility for frontend
                challenge_data['starterCode'] = challenge_data.get('starters', {}).get('python', 'def solve():\\n    pass')
                return Response(challenge_data, status=200)
        except Exception as e:
            print(f"[CodingAI] Fallback to DB: {e}")

        # picking from DB as fallback
        challenge = challenges.order_by('?').first()
        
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
        job_id = request.query_params.get('job_id')
        job = None
        if job_id:
            from .models import Job
            try:
                job = Job.objects.get(id=job_id)
            except Job.DoesNotExist:
                pass
                
        try:
            import google.generativeai as genai
            import json
            
            job_context = f"for a {job.title} role with skills {', '.join(job.required_skills or [])}" if job else "for a general software engineering role"
            
            prompt = f"""
            Generate 5 multiple-choice aptitude questions {job_context}. 
            Mix logical reasoning, quantitative aptitude, and technical core concepts.
            Return ONLY a JSON array of objects.
            Each object must exactly match this schema:
            {{
                "question_text": "...",
                "option_a": "...",
                "option_b": "...",
                "option_c": "...",
                "option_d": "...",
                "correct_option": "A",
                "category": "technical",
                "explanation": "..."
            }}
            """
            model = genai.GenerativeModel('gemini-1.5-flash')
            response = model.generate_content(prompt)
            if response.text:
                clean_json = clean_json_response(response.text)
                questions_data = json.loads(clean_json)
                
                from .models import AptitudeQuestion
                saved_questions = []
                for qd in questions_data[:5]:
                    q = AptitudeQuestion.objects.create(
                        question_text=qd['question_text'],
                        option_a=qd['option_a'],
                        option_b=qd['option_b'],
                        option_c=qd['option_c'],
                        option_d=qd['option_d'],
                        correct_option=qd['correct_option'],
                        category=qd['category'],
                        explanation=qd.get('explanation', '')
                    )
                    saved_questions.append(q)
                
                data = [{
                    "id": q.id,
                    "question": q.question_text,
                    "options": [q.option_a, q.option_b, q.option_c, q.option_d],
                    "category": q.category
                } for q in saved_questions]
                
                return Response({"questions": data})
        except Exception as e:
            print(f"[AptitudeAI] Fallback to DB: {e}")

        # Fallback
        from .models import AptitudeQuestion
        import random
        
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

class ExecuteCodeView(views.APIView):
    permission_classes = [AllowAny]

    def post(self, request, *args, **kwargs):
        import subprocess
        import tempfile
        import os
        import urllib.request
        import json

        language = request.data.get('language', '').lower()
        files = request.data.get('files', [])
        
        if not files or not language:
            return Response({"error": "Missing language or files"}, status=400)
            
        code = files[0].get('content', '')
        
        # Check for JDoodle API keys
        jdoodle_client_id = os.environ.get('JDOODLE_CLIENT_ID')
        jdoodle_client_secret = os.environ.get('JDOODLE_CLIENT_SECRET')
        
        if jdoodle_client_id and jdoodle_client_secret:
            try:
                lang_map = {
                    'python': ('python3', '4'),
                    'python3': ('python3', '4'),
                    'javascript': ('nodejs', '4'),
                    'js': ('nodejs', '4'),
                    'node': ('nodejs', '4'),
                    'c++': ('cpp', '5'),
                    'cpp': ('cpp', '5'),
                    'java': ('java', '4')
                }
                
                if language not in lang_map:
                    return Response({"run": {"code": 1, "stdout": "", "stderr": f"Language {language} is not supported by JDoodle integration.", "signal": None}}, status=200)
                
                jd_lang, jd_version = lang_map[language]
                
                payload = {
                    "clientId": jdoodle_client_id,
                    "clientSecret": jdoodle_client_secret,
                    "script": code,
                    "language": jd_lang,
                    "versionIndex": jd_version
                }
                
                req = urllib.request.Request(
                    'https://api.jdoodle.com/v1/execute',
                    data=json.dumps(payload).encode('utf-8'),
                    headers={'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'}
                )
                
                response = urllib.request.urlopen(req)
                result_data = json.loads(response.read().decode('utf-8'))
                
                return Response({
                    "run": {
                        "code": 0 if not result_data.get('error') else 1,
                        "stdout": result_data.get('output', ''),
                        "stderr": result_data.get('error', ''),
                        "signal": None
                    }
                })
            except Exception as e:
                return Response({"run": {"code": 1, "stdout": "", "stderr": f"JDoodle API Error: {str(e)}", "signal": None}}, status=200)

        # Fallback to local execution
        tmp_dir = tempfile.mkdtemp()
        
        try:
            if language in ['python', 'python3']:
                import sys
                file_path = os.path.join(tmp_dir, "main.py")
                with open(file_path, 'w') as f:
                    f.write(code)
                result = subprocess.run([sys.executable, file_path], capture_output=True, text=True, timeout=5)
                
            elif language in ['javascript', 'js', 'node']:
                file_path = os.path.join(tmp_dir, "main.js")
                with open(file_path, 'w') as f:
                    f.write(code)
                result = subprocess.run(["node", file_path], capture_output=True, text=True, timeout=5)
                
            elif language in ['c++', 'cpp']:
                file_path = os.path.join(tmp_dir, "main.cpp")
                exe_path = os.path.join(tmp_dir, "main.exe") if os.name == 'nt' else os.path.join(tmp_dir, "main")
                with open(file_path, 'w') as f:
                    f.write(code)
                # Compile
                compile_res = subprocess.run(["g++", file_path, "-o", exe_path], capture_output=True, text=True, timeout=10)
                if compile_res.returncode != 0:
                    return Response({"run": {"code": compile_res.returncode, "stdout": "", "stderr": compile_res.stderr, "signal": None}})
                # Run
                result = subprocess.run([exe_path], capture_output=True, text=True, timeout=5)
                
            elif language == 'java':
                file_path = os.path.join(tmp_dir, "Main.java")
                with open(file_path, 'w') as f:
                    f.write(code)
                # Compile
                compile_res = subprocess.run(["javac", file_path], capture_output=True, text=True, timeout=10)
                if compile_res.returncode != 0:
                    return Response({"run": {"code": compile_res.returncode, "stdout": "", "stderr": compile_res.stderr, "signal": None}})
                # Run
                result = subprocess.run(["java", "-cp", tmp_dir, "Main"], capture_output=True, text=True, timeout=5)
                
            else:
                return Response({"run": {"code": 1, "stdout": "", "stderr": f"Language {language} is not supported.", "signal": None}}, status=200)

            return Response({
                "run": {
                    "code": result.returncode,
                    "stdout": result.stdout,
                    "stderr": result.stderr,
                    "signal": None
                }
            })
            
        except subprocess.TimeoutExpired:
            return Response({"run": {"code": 1, "stdout": "", "stderr": "Execution timed out.", "signal": "SIGKILL"}})
        except Exception as e:
            return Response({"run": {"code": 1, "stdout": "", "stderr": str(e), "signal": None}})
        finally:
            import shutil
            if os.path.exists(tmp_dir):
                shutil.rmtree(tmp_dir, ignore_errors=True)
