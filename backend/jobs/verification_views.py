import json
import os
import google.generativeai as genai
from rest_framework import views, status
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from .models import SkillProgress

api_key = (os.getenv("GEMINI_API_KEY") or "").strip().strip('"\'')
if api_key:
    genai.configure(api_key=api_key)


class SkillQuizView(views.APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, *args, **kwargs):
        skill = request.data.get('skill')
        if not skill:
            return Response({"error": "Skill name is required"}, status=400)

        if not api_key:
            # Mock Quiz
            mock_quiz = [
                {
                    "question": f"What is a primary concept in {skill}?",
                    "options": ["Option A", "Option B", "Option C", "Option D"],
                    "correct_index": 0
                }
            ]
            return Response({"questions": mock_quiz})

        prompt = f"""
        You are a technical interviewer. Generate a 5-question multiple choice quiz for the skill: {skill}.
        The questions should be challenging (intermediate level).
        
        Output EXACTLY valid JSON:
        {{
            "questions": [
                {{
                    "question": "string",
                    "options": ["A", "B", "C", "D"],
                    "correct_index": 0-3
                }}
            ]
        }}
        """

        try:
            model_name = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
            model = genai.GenerativeModel(model_name)
            response = model.generate_content(prompt)
            import re
            text = response.text.strip()
            # Robust JSON extraction
            match = re.search(r'\{.*\}', text, re.DOTALL)
            if match:
                text = match.group(0)
            elif "```json" in text:
                text = text.split("```json")[1].split("```")[0].strip()
            
            data = json.loads(text)
            return Response(data)
        except Exception as e:
            return Response({"error": str(e)}, status=500)

class VerifyMasteryView(views.APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, *args, **kwargs):
        skill_name = request.data.get('skill_name')
        score = request.data.get('score', 0) # Percentage 0-100
        
        if not skill_name:
            return Response({"error": "Skill name required"}, status=400)

        if score >= 80:
            sp, created = SkillProgress.objects.get_or_create(
                user=request.user, 
                skill_name=skill_name,
                defaults={"mastery_level": 0, "learning_hours": 0}
            )
            
            # Increase mastery based on pass
            increase = 20
            sp.mastery_level += increase
            if sp.mastery_level > 100:
                sp.mastery_level = 100
            sp.save()
            
            return Response({
                "status": "passed",
                "message": f"Verification successful! Mastery for {skill_name} increased by {increase}%.",
                "new_mastery": sp.mastery_level
            })
        else:
            return Response({
                "status": "failed",
                "message": f"Score {score}% is below the 80% threshold for verification."
            })
