import json
import os
import PyPDF2
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework import status
import google.generativeai as genai

# Configure Gemini
api_key = os.getenv("GEMINI_API_KEY")
if api_key:
    genai.configure(api_key=api_key)

class UploadResumeJDView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, *args, **kwargs):
        resume_file = request.FILES.get('resume')
        jd_text = request.data.get('jd')

        if not resume_file:
            return Response({"error": "No resume file provided"}, status=status.HTTP_400_BAD_REQUEST)
        if not jd_text:
            return Response({"error": "No job description provided"}, status=status.HTTP_400_BAD_REQUEST)

        # 1. Parse PDF
        resume_text = ""
        try:
            pdf_reader = PyPDF2.PdfReader(resume_file)
            for page in pdf_reader.pages:
                text = page.extract_text()
                if text:
                    resume_text += text + "\n"
        except Exception as e:
            return Response({"error": f"Failed to parse PDF: {str(e)}"}, status=status.HTTP_400_BAD_REQUEST)

        # Save the parsed resume text to the student profile so other endpoints (e.g., job matching) can access it
        try:
            from jobs.models import StudentProfile
            profile, _ = StudentProfile.objects.get_or_create(user=request.user)
            profile.resume_text = resume_text
            profile.resume_skills = []  # Clear cached skills so it extracts new ones
            profile.save()
        except Exception as e:
            print("Error saving resume text to StudentProfile:", e)

        # 2. Call Gemini
        if not api_key:
            return Response({"error": "Gemini API key not configured"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        prompt = f"""
        You are an expert technical recruiter and AI assistant. 
        I am giving you a candidate's resume and a job description. 
        Please compare them and output a structured JSON response EXACTLY matching this schema:
        {{
            "overall_match_score": <int between 0 and 100>,
            "missing_skills": ["skill1", "skill2"],
            "strong_skills": ["skill1", "skill2"],
            "partial_match": ["skill"1, "skill2"]
        }}
        
        Do not output any markdown formatting, backticks, or other text outside of the JSON object.
        
        Job Description:
        {jd_text}
        
        Resume:
        {resume_text}
        """

        try:
            model = genai.GenerativeModel('gemini-2.5-flash')
            response = model.generate_content(prompt)
            
            # Clean up response text if it contains formatting
            response_text = response.text.strip()
            if response_text.startswith("```json"):
                response_text = response_text[7:]
            if response_text.endswith("```"):
                response_text = response_text[:-3]

            result_json = json.loads(response_text)
            
            return Response(result_json, status=status.HTTP_200_OK)

        except Exception as e:
            return Response({"error": f"Gemini API Error: {str(e)}"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
