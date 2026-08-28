import json
import os
import PyPDF2
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework import status
import google.generativeai as genai

# Gemini is configured inside the view to ensure environment variables are loaded

class UploadResumeJDView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, *args, **kwargs):
        resume_id = request.data.get('resume_id')
        resume_file = request.FILES.get('resume')
        jd_text = request.data.get('jd')

        if not jd_text:
            return Response({"error": "No job description provided"}, status=status.HTTP_400_BAD_REQUEST)

        resume_text = ""
        
        # 1. Get Resume Text
        if resume_id:
            # Case A: Use existing resume from database
            from jobs.models import Resume
            try:
                resume_obj = Resume.objects.get(id=resume_id, user=request.user)
                resume_text = resume_obj.content_text
            except Resume.DoesNotExist:
                return Response({"error": "Selected resume not found"}, status=status.HTTP_404_NOT_FOUND)
        elif resume_file:
            # Case B: Parse uploaded PDF
            try:
                pdf_reader = PyPDF2.PdfReader(resume_file)
                for page in pdf_reader.pages:
                    text = page.extract_text()
                    if text:
                        resume_text += text + "\n"
            except Exception as e:
                return Response({"error": f"Failed to parse PDF: {str(e)}"}, status=status.HTTP_400_BAD_REQUEST)
        else:
            return Response({"error": "No resume provided (upload file or select existing)"}, status=status.HTTP_400_BAD_REQUEST)

        if not resume_text:
            return Response({"error": "Resume content is empty or unreadable"}, status=status.HTTP_400_BAD_REQUEST)

        # 2. Call Gemini
        api_key = (os.getenv("GEMINI_API_KEY") or "").strip().strip('"\'')
        if not api_key:
            return Response({"error": "Gemini API key not configured"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
        
        genai.configure(api_key=api_key)

        prompt = f"""
        You are an expert technical recruiter and AI assistant. 
        I am giving you a candidate's resume and a job description. 
        Please compare them and output a structured JSON response EXACTLY matching this schema:
        {{
            "overall_match_score": <int between 0 and 100>,
            "missing_skills": ["skill1", "skill2"],
            "strong_skills": ["skill1", "skill2"],
            "partial_match": ["skill1", "skill2"],
            "resume_text": "Optionally return the parsed resume text for reference"
        }}
        
        Job Description:
        {jd_text}
        
        Resume:
        {resume_text}
        """

        try:
            model_name = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
            model = genai.GenerativeModel(model_name)
            response = model.generate_content(prompt)
            
            response_text = response.text.strip()
            if response_text.startswith("```json"):
                response_text = response_text[7:]
            if response_text.endswith("```"):
                response_text = response_text[:-3]

            result_json = json.loads(response_text)
            # Ensure we return the resume_text if the frontend needs it for saving later
            if "resume_text" not in result_json:
                result_json["resume_text"] = resume_text
                
            return Response(result_json, status=status.HTTP_200_OK)

        except Exception as e:
            return Response({"error": f"Gemini API Error: {str(e)}"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

class SaveResumeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, *args, **kwargs):
        """
        List all saved resumes for the user.
        """
        from jobs.models import Resume
        from jobs.serializers import ResumeSerializer
        resumes = Resume.objects.filter(user=request.user).order_by('-created_at')
        serializer = ResumeSerializer(resumes, many=True)
        return Response(serializer.data)

    def post(self, request, *args, **kwargs):
        """
        Explicitly save resume data (text, JSON, or raw PDF) to the user's history.
        """
        from jobs.models import Resume, StudentProfile
        print(f"[SaveResume] Received POST request from {request.user}")
        
        resume_name = request.data.get('name')
        resume_text = request.data.get('resume_text')
        resume_json = request.data.get('resume_json')
        resume_file = request.FILES.get('resume')

        print(f"[SaveResume] Data received: name={resume_name}, has_text={bool(resume_text)}, has_json={bool(resume_json)}, has_file={bool(resume_file)}")

        if resume_file:
            # Handle raw PDF upload directly to profile
            try:
                print(f"[SaveResume] Parsing PDF file: {resume_file.name}")
                pdf_reader = PyPDF2.PdfReader(resume_file)
                parsed_text = ""
                for page in pdf_reader.pages:
                    text = page.extract_text()
                    if text:
                        parsed_text += text + "\n"
                resume_text = parsed_text
                if not resume_name:
                    resume_name = resume_file.name
                print(f"[SaveResume] Parsed text length: {len(resume_text)}")
            except Exception as e:
                print(f"[SaveResume] PDF parsing error: {str(e)}")
                return Response({"error": f"Failed to parse PDF: {str(e)}"}, status=status.HTTP_400_BAD_REQUEST)

        if not resume_name:
            resume_name = 'Untitled Resume'
        
        try:
            # Create a new resume entry in the history
            content_json_final = {}
            if resume_json:
                content_json_final = resume_json if isinstance(resume_json, dict) else json.loads(resume_json)

            new_resume = Resume.objects.create(
                user=request.user,
                name=resume_name,
                content_text=resume_text or "",
                content_json=content_json_final,
                file=resume_file
            )
            print(f"[SaveResume] Created Resume object with ID: {new_resume.id}")

            # Also update the primary StudentProfile for compatibility
            profile, _ = StudentProfile.objects.get_or_create(user=request.user)
            if resume_text:
                profile.resume_text = resume_text
            if resume_json:
                profile.resume_json = content_json_final
            profile.save()
            print(f"[SaveResume] Updated StudentProfile for {request.user}")
                
            return Response({
                "message": "Resume saved to profile successfully!",
                "id": new_resume.id
            }, status=status.HTTP_201_CREATED)
        except Exception as e:
            print(f"[SaveResume] Database error: {str(e)}")
            import traceback
            traceback.print_exc()
            return Response({"error": f"Database error: {str(e)}"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

from django.views import View

class ResumeDownloadView(View):
    def get(self, request, resume_id, *args, **kwargs):
        from jobs.models import Resume
        from django.http import HttpResponse, FileResponse
        from accounts.authentication import SupabaseJWTAuthentication
        import requests
        import io
        import json
        import os
        
        # 1. Manually authenticate
        auth = SupabaseJWTAuthentication()
        try:
            auth_res = auth.authenticate(request)
            if not auth_res:
                return HttpResponse("Unauthorized", status=401)
            user, token = auth_res
        except Exception as e:
            return HttpResponse(f"Authentication failed: {str(e)}", status=401)

        try:
            resume = Resume.objects.get(id=resume_id, user=user)
        except Resume.DoesNotExist:
            return HttpResponse("Resume not found", status=404)

        # 2. Serve stored file
        if resume.file:
            return FileResponse(resume.file, content_type='application/pdf')

        # 3. Handle Builder resume
        if resume.content_json:
            from .resume_builder import GenerateResumeView
            builder = GenerateResumeView()
            try:
                TEMPLATE_PATH = os.path.join(os.path.dirname(__file__), 'resume_template.tex')
                with open(TEMPLATE_PATH, 'r', encoding='utf-8') as f:
                    latex_template = f.read()

                api_key = os.getenv("GEMINI_API_KEY")
                import google.generativeai as genai
                genai.configure(api_key=api_key)

                prompt = f"""You are an expert LaTeX resume writer. Fill the template and return ONLY LaTeX code.
                Template: {latex_template}
                Data: {json.dumps(resume.content_json)}
                """
                
                model_name = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
                model = genai.GenerativeModel(model_name)
                gen_response = model.generate_content(prompt)
                latex_code = gen_response.text.strip()
                if latex_code.startswith("```"): latex_code = latex_code.strip("`").replace("latex", "").strip()

                pdf_res = builder._compile_latex(latex_code)
                if pdf_res.status_code == 200:
                    return HttpResponse(pdf_res.content, content_type='application/pdf')
                else:
                    return HttpResponse(f"Compilation error: {pdf_res.text}", status=500)
            except Exception as e:
                return HttpResponse(f"Internal error: {str(e)}", status=500)

        # 4. Fallback: Generate simple PDF from text
        if resume.content_text:
            from .resume_builder import GenerateResumeView
            builder = GenerateResumeView()
            try:
                api_key = os.getenv("GEMINI_API_KEY")
                import google.generativeai as genai
                genai.configure(api_key=api_key)

                # Use a very simple prompt to just wrap text in basic latex
                prompt = f"""Convert this plain text resume into a simple, clean LaTeX document. 
                Use only basic packages (article, geometry, hyperref). 
                Return ONLY the LaTeX code.
                
                Text:
                {resume.content_text[:4000]}
                """
                
                model_name = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
                model = genai.GenerativeModel(model_name)
                gen_response = model.generate_content(prompt)
                latex_code = gen_response.text.strip()
                if latex_code.startswith("```"): latex_code = latex_code.strip("`").replace("latex", "").strip()

                pdf_res = builder._compile_latex(latex_code)
                if pdf_res.status_code == 200:
                    return HttpResponse(pdf_res.content, content_type='application/pdf')
            except Exception as e:
                print(f"[Fallback PDF] Error: {str(e)}")

        return HttpResponse("No PDF content available for this resume version", status=400)
