import json
import os
import google.generativeai as genai
from rest_framework import views, status
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated

api_key = (os.getenv("GEMINI_API_KEY") or "").strip().strip('"\'')
if api_key:
    genai.configure(api_key=api_key)


class CourseRecommendationEngine:
    def __init__(self, user_level=50):
        self.user_level = user_level # 0-100 mastery scale

    def calculate_score(self, course):
        score = 0
        c_level = course.get('level', 'intermediate').lower()
        if self.user_level < 30: # Beginner
            if c_level == 'beginner': score += 30
            elif c_level == 'intermediate': score += 10
        elif self.user_level < 70: # Intermediate
            if c_level == 'intermediate': score += 30
            elif c_level == 'all': score += 20
        else: # Advanced
            if c_level == 'advanced': score += 30
            elif c_level == 'intermediate': score += 15

        if int(course.get('year', 2023)) >= 2024:
            score += 20
        elif int(course.get('year', 2023)) == 2023:
            score += 10
            
        platform = course.get('platform', '').lower()
        if platform == 'coursera': score += 20
        elif platform == 'udemy': score += 15
        elif platform == 'youtube': score += 10

        return score

    def rank_and_diversify(self, raw_courses):
        scored = []
        for c in raw_courses:
            c['match_score'] = self.calculate_score(c)
            scored.append(c)
        
        ranked = sorted(scored, key=lambda x: x['match_score'], reverse=True)
        diversified = []
        p_counts = {}
        for c in ranked:
            p = c['platform']
            p_counts[p] = p_counts.get(p, 0) + 1
            if p_counts[p] <= 2:
                diversified.append(c)
            if len(diversified) >= 6: break
            
        return diversified

class CourseRecommendationView(views.APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, *args, **kwargs):
        skills = request.data.get('skills', [])
        user_mastery = request.data.get('user_mastery', 50)
        
        if not skills:
            strong_skills = request.data.get('strong_skills', [])
            if not strong_skills:
                try:
                    profile = request.user.student_profile
                    strong_skills = profile.resume_skills or []
                except: pass
            
            if strong_skills:
                skills = [f"Advanced {s}" for s in strong_skills[:3]]
            else:
                return Response({"courses": []})

        engine = CourseRecommendationEngine(user_level=user_mastery)

        if not api_key:
            courses = []
            for skill in skills:
                courses.append({"title": f"Intro to {skill}", "platform": "YouTube", "level": "beginner", "year": 2024, "url": "#", "skill": skill, "description": f"Learn {skill} basics."})
                courses.append({"title": f"{skill} Specialist", "platform": "Coursera", "level": "intermediate", "year": 2024, "url": "#", "skill": skill, "description": f"Deep dive into {skill}."})
            return Response({"courses": engine.rank_and_diversify(courses)})
        
        prompt = f"""
        Act as a Smart Course Recommendation Engine.
        Find high-quality courses for these skills: {', '.join(skills)}.
        User Level: {user_mastery}/100.
        
        Output EXACTLY valid JSON with "courses" array.
        Each course MUST include:
        - "title": Realistic name
        - "platform": "Udemy", "Coursera", or "YouTube"
        - "url": Valid search URL
        - "level": "beginner", "intermediate", or "advanced"
        - "year": 2023, 2024, or 2025
        - "skill": The name of the skill this course covers (exactly from the list above)
        - "description": 1 sentence value prop
        """
        
        try:
            model_name = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
            model = genai.GenerativeModel(model_name)
            response = model.generate_content(prompt)
            import re
            text = response.text.strip()
            match = re.search(r'\{.*\}', text, re.DOTALL)
            if match: text = match.group(0)
            elif "```json" in text: text = text.split("```json")[1].split("```")[0].strip()
            
            data = json.loads(text) if text else {"courses": []}
            
            for i, c in enumerate(data.get("courses", [])):
                if 'skill' not in c:
                    c['skill'] = skills[i % len(skills)] if skills else "General"
            
            return Response({"courses": engine.rank_and_diversify(data.get("courses", []))})
        except Exception as e:
            return Response({"error": str(e)}, status=500)
