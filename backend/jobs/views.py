import json
import os
import PyPDF2
import google.generativeai as genai
from django.core.files.storage import default_storage
from django.core.files.base import ContentFile

from rest_framework import generics, status, views
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from .models import CompanyProfile, Job, Application
from .serializers import CompanyProfileSerializer, JobSerializer, ApplicationSerializer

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
    serializer_class = JobSerializer
    queryset = Job.objects.filter(is_active=True).order_by('-created_at')

class ExtractSkillsView(views.APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, *args, **kwargs):
        try:
            profile = request.user.student_profile
            resume_text = profile.resume_text
            if not resume_text:
                raise Exception
        except Exception:
            return Response({"error": "No resume found. Please upload it in the Resume Portal first."}, status=status.HTTP_400_BAD_REQUEST)

        if profile.resume_skills:
            return Response({"skills": profile.resume_skills})

        if not api_key:
            return Response({"error": "API Key not set"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        prompt = f"""
        Extract a comprehensive list of technical and soft skills from the following resume.
        Output ONLY a JSON array of strings. Do not include markdown formatting or backticks.
        Example: ["React", "Python", "Communication"]
        
        Resume: {resume_text}
        """
        try:
            model = genai.GenerativeModel('gemini-2.5-flash')
            response = model.generate_content(prompt)
            
            import re
            text = response.text.strip()
            # Extract JSON array robustly
            match = re.search(r'\[.*\]', text, re.DOTALL)
            if match:
                text = match.group(0)
            else:
                text = "[]"
            
            skills = json.loads(text)
            profile.resume_skills = skills
            profile.save()
            return Response({"skills": skills})
        except Exception as e:
            return Response({"error": str(e)}, status=500)

class MatchJobsView(views.APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, *args, **kwargs):
        user_skills = request.data.get('skills', [])
        if not user_skills:
            return Response({"error": "No skills provided"}, status=status.HTTP_400_BAD_REQUEST)

        jobs = Job.objects.filter(is_active=True)
        matched_jobs = []

        user_skills_set = set(str(s).lower() for s in user_skills)

        for job in jobs:
            req_skills = job.required_skills
            if not req_skills:
                continue

            req_skills_set = set(str(s).lower() for s in req_skills)
            intersection = user_skills_set.intersection(req_skills_set)
            
            if len(req_skills_set) > 0:
                match_percentage = int((len(intersection) / len(req_skills_set)) * 100)
            else:
                match_percentage = 0
            
            if match_percentage > 0:
                serializer = JobSerializer(job)
                data = serializer.data
                data['match_percentage'] = match_percentage
                matched_jobs.append(data)

        matched_jobs.sort(key=lambda x: x['match_percentage'], reverse=True)
        
        # New filtering logic: if there are jobs with >= 50% match, only show those.
        # Otherwise, show the top matches (up to 30) to ensure the user sees something.
        high_quality_matches = [j for j in matched_jobs if j['match_percentage'] >= 50]
        
        if high_quality_matches:
            return Response(high_quality_matches)
        
        return Response(matched_jobs[:30])

class GenerateNextQuestionView(views.APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, *args, **kwargs):
        job_id = request.data.get('job_id')
        transcript = request.data.get('transcript', '')

        if not job_id:
            return Response({"error": "job_id is required"}, status=400)

        try:
            job = Job.objects.get(id=job_id)
        except Job.DoesNotExist:
            return Response({"error": "Job not found"}, status=404)

        if not api_key:
            return Response({"error": "API Key not set"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        prompt = f"""
        You are an expert human-like interviewer for the role of '{job.title}'.
        Company: {job.company.name}
        Job Description: {job.description}
        Required Skills: {', '.join(job.required_skills)}
        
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
        3. Dynamic Pacing: Do NOT strictly limit the number of questions. Dive deeper into interesting technical answers. Move on from a topic if the candidate's knowledge is exhausted.
        4. When the framework is complete and all topics are exhausted, output EXACTLY "END_INTERVIEW".
        5. Output ONLY the question text. Do not include markdown, JSON, or chat history labels like [AI Recruiter]:.
        """
        try:
            model = genai.GenerativeModel('gemini-2.5-flash')
            response = model.generate_content(prompt)
            next_step = response.text.strip()
            
            # Basic cleanup in case GenAI returns labels
            if next_step.startswith("[AI Recruiter]:"):
                next_step = next_step.replace("[AI Recruiter]:", "").strip()
            
            return Response({"next_question": next_step})
        except Exception as e:
            return Response({"error": str(e)}, status=500)

class AIInterviewEvaluationView(views.APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, *args, **kwargs):
        transcript = request.data.get('transcript', '')
        job_id = request.data.get('job_id')

        if not transcript or not job_id:
            return Response({"error": "Transcript and job_id are required"}, status=400)

        try:
            job = Job.objects.get(id=job_id)
        except Job.DoesNotExist:
            return Response({"error": "Job not found"}, status=404)

        if not api_key:
            return Response({"error": "API Key not set"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        prompt = f"""
        You are an expert AI recruiter. Evaluate the following interview transcript for the role of '{job.title}'.
        Job Description: {job.description}
        Required Skills: {', '.join(job.required_skills)}
        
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
            model = genai.GenerativeModel('gemini-2.5-flash')
            response = model.generate_content(prompt)
            
            import re
            text = response.text.strip()
            # Extract JSON object robustly
            match = re.search(r'\{.*\}', text, re.DOTALL)
            if match:
                text = match.group(0)
            else:
                text = "{}"
            
            evaluation = json.loads(text)
            return Response(evaluation)
        except Exception as e:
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
            model = genai.GenerativeModel('gemini-2.5-flash')
            response = model.generate_content(prompt)
            import re
            text = response.text.strip()
            match = re.search(r'\{.*\}', text, re.DOTALL)
            if match: text = match.group(0)
            else: text = "{}"
            return Response(json.loads(text))
        except Exception as e:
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

        if not job_id or not violation_type:
            return Response({"error": "job_id and violation_type are required"}, status=400)

        try:
            # Find the active application for this job
            application = Application.objects.get(job_id=job_id, user=request.user)
            
            from .models import ProctoringViolation
            ProctoringViolation.objects.create(
                application=application,
                violation_type=violation_type,
                details=details
            )
            return Response({"message": "Violation logged successfully"}, status=201)
        except Application.DoesNotExist:
            return Response({"error": "No active application found for this job"}, status=404)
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
