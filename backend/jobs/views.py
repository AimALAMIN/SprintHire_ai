import json
import os
import PyPDF2
import google.generativeai as genai

from rest_framework import generics, status, views
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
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
            model = genai.GenerativeModel('gemini-3.1-flash-lite-preview')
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
        high_quality_matches = [j for j in matched_jobs if j.get('match_percentage') >= 50]
        
        if high_quality_matches:
            return Response(high_quality_matches)
        
        if matched_jobs:
            return Response(matched_jobs[:30])

        # Fallback: if no matches at all, show the latest 10 jobs to ensure the UI isn't empty
        fallback_jobs = Job.objects.filter(is_active=True).order_by('-created_at')[:10]
        serializer = JobSerializer(fallback_jobs, many=True)
        return Response(serializer.data)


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
        2. Formal Intro: If the transcript is empty or only has the intro, introduce yourself: "Hello [Candidate's Name], I'm Alex, your AI recruitment partner for this session at {company_name}. I'll be guiding you through this interview today. To begin, could you please tell me a bit about yourself and your professional journey?"
        3. Acknowledge their previous point if it's natural (e.g., "That's interesting, how did you handle...").
        4. Focus depth: For technical roles (like Engineer or Developer), include at least one specific coding or algorithmic problem and ask for step-by-step logic.
        5. Progression: Spend 2-3 questions on background, 4-6 questions on technical depth, and 2-3 questions on behavioral fit.
        6. Final Wrap-up: For the VERY LAST question (around question 10-12), ask: "Before we conclude, do you have any questions for me about the role or the company?" and then provide a brief, professional wrap-up in the next turn if they ask something, or end it.
        7. If you have completed the candidate questions phase or reached the limit, output exactly "END_INTERVIEW".
        8. Output ONLY the question text (or "END_INTERVIEW"). No other formatting, markdown, or chat history labels.
        """
        try:
            model = genai.GenerativeModel('gemini-3.1-flash-lite-preview')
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

class ApplyJobView(generics.CreateAPIView):
    serializer_class = ApplicationSerializer
    permission_classes = [IsAuthenticated]

    def perform_create(self, serializer):
        # The user provides job_id, resume_skills, interview_score, interview_feedback in the request payload
        # Ensure they don't apply twice
        job_id = self.request.data.get('job')
        if Application.objects.filter(job_id=job_id, user=self.request.user).exists():
            from rest_framework.exceptions import ValidationError
            raise ValidationError("You have already applied for this job.")

        serializer.save(user=self.request.user)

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
