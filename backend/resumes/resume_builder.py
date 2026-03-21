import json
import os
import io
import tarfile
import requests
import urllib.parse
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework import status
from django.http import HttpResponse
import google.generativeai as genai

# Configure Gemini
api_key = os.getenv("GEMINI_API_KEY")
if api_key:
    genai.configure(api_key=api_key)

# Load LaTeX template
TEMPLATE_PATH = os.path.join(os.path.dirname(__file__), 'resume_template.tex')

LATEX_ONLINE_URL = "https://latexonline.cc/data"


class GenerateResumeView(APIView):
    permission_classes = [IsAuthenticated]

    def _compile_latex(self, latex_code):
        """Compile LaTeX code to PDF using LaTeX.Online POST endpoint with tarball."""
        # Create an in-memory tarball containing the .tex file
        tar_buffer = io.BytesIO()
        with tarfile.open(fileobj=tar_buffer, mode='w:gz') as tar:
            tex_bytes = latex_code.encode('utf-8')
            tex_info = tarfile.TarInfo(name='resume.tex')
            tex_info.size = len(tex_bytes)
            tar.addfile(tex_info, io.BytesIO(tex_bytes))
        tar_buffer.seek(0)

        # POST the tarball to LaTeX.Online
        response = requests.post(
            LATEX_ONLINE_URL,
            params={
                'target': 'resume.tex',
                'command': 'pdflatex',
                'force': 'true'
            },
            files={
                'file': ('upload.tar.gz', tar_buffer, 'application/gzip')
            },
            timeout=90
        )
        return response

    def post(self, request, *args, **kwargs):
        form_data = request.data

        if not form_data:
            return Response({"error": "No form data provided"}, status=status.HTTP_400_BAD_REQUEST)

        # Load the LaTeX template
        try:
            from jobs.models import StudentProfile
            profile, _ = StudentProfile.objects.get_or_create(user=request.user)
            profile.resume_text = json.dumps(form_data, indent=2)
            profile.resume_skills = []  # Clear cached skills so it extracts new ones
            profile.save()
        except Exception as e:
            print("Error saving generated resume text to StudentProfile:", e)

        try:
            with open(TEMPLATE_PATH, 'r', encoding='utf-8') as f:
                latex_template = f.read()
        except FileNotFoundError:
            return Response({"error": "LaTeX template not found"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        if not api_key:
            return Response({"error": "Gemini API key not configured"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        # Build the prompt for Gemini
        prompt = f"""You are an expert LaTeX resume writer. I am giving you a LaTeX resume template with placeholders and a JSON object containing the user's data.

Your task is to fill in the LaTeX template with the user's data and return ONLY the complete, compilable LaTeX code. Do not output any markdown formatting, backticks, explanation, or any text outside the LaTeX code. The very first line of your output must be a LaTeX comment or \\documentclass.

IMPORTANT RULES:
1. Replace all {{{{PLACEHOLDER}}}} markers with the actual data formatted in LaTeX.
2. For EDUCATION_ENTRIES: Use \\resumeSubheading for each entry with format: {{Institution}}{{Dates}}{{Degree | Score}}{{Location}}
3. For SKILLS_ENTRIES: Group skills by category using \\textbf{{Category}}{{: skill1, skill2, ...}} with \\\\ between categories.
4. For PROJECT_ENTRIES: Use \\resumeProjectHeading for each project header, then \\resumeItemListStart/\\resumeItemListEnd with \\resumeItem for each bullet point.
5. For EXPERIENCE_ENTRIES: Use \\resumeSubheading for the header, then \\resumeItemListStart/\\resumeItemListEnd with \\resumeItem for each bullet.
6. For CERTIFICATIONS_SECTION: If certifications exist, include \\section{{Certifications}} with entries. If no certifications data provided, omit this section entirely (leave empty string).
7. For PORTFOLIO_LINE: If portfolio URL exists, add ~ $|$ ~ \\href{{url}}{{display}}. If not, leave empty.
8. For PHONE_LINE: If phone number exists, add the phone number followed by ~ $|$ ~ . If not, leave empty.
9. Escape all special LaTeX characters in the user data (%, &, #, $, _, etc.) — but do NOT escape LaTeX commands.
10. The output MUST compile with pdflatex without any errors.
11. If any fields are empty or missing, simply omit them gracefully.
12. Do NOT use fontawesome5 or any \\fa* commands. Use \\Letter from marvosym for email and plain text for other labels.

LaTeX Template:
{latex_template}

User Data (JSON):
{json.dumps(form_data, indent=2)}
"""

        try:
            model = genai.GenerativeModel('gemini-2.5-flash')
            response = model.generate_content(prompt)

            # Clean up response — strip any markdown fencing
            latex_code = response.text.strip()
            if latex_code.startswith("```latex"):
                latex_code = latex_code[len("```latex"):]
            elif latex_code.startswith("```tex"):
                latex_code = latex_code[len("```tex"):]
            elif latex_code.startswith("```"):
                latex_code = latex_code[3:]
            if latex_code.endswith("```"):
                latex_code = latex_code[:-3]
            latex_code = latex_code.strip()

            # Compile with LaTeX.Online via POST (tarball upload)
            pdf_response = self._compile_latex(latex_code)

            if pdf_response.status_code == 200 and pdf_response.headers.get('content-type', '').startswith('application/pdf'):
                # Success — return PDF
                http_response = HttpResponse(
                    pdf_response.content,
                    content_type='application/pdf'
                )
                http_response['Content-Disposition'] = 'attachment; filename="resume.pdf"'
                return http_response
            else:
                # Compilation failed — return the LaTeX code so user can compile on Overleaf
                return Response({
                    "error": "LaTeX compilation service returned an error. The LaTeX code has been generated successfully — you can compile it on Overleaf.",
                    "latex_code": latex_code,
                    "compile_status": pdf_response.status_code,
                    "compile_error": pdf_response.text[:500] if pdf_response.text else "No details"
                }, status=status.HTTP_200_OK)

        except Exception as e:
            return Response(
                {"error": f"Resume generation failed: {str(e)}"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
