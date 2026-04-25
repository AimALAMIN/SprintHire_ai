import json
import os
import google.generativeai as genai
from rest_framework import views, status
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated

api_key = os.getenv("GEMINI_API_KEY")
if api_key:
    genai.configure(api_key=api_key)

class CourseRecommendationEngine:
    def __init__(self, user_level=50):
        self.user_level = user_level # 0-100 mastery scale

    def calculate_score(self, course):
        """
        Weighted scoring logic:
        - Difficulty Match: 30 pts
        - Recency: 20 pts
        - Platform Quality: 20 pts
        - Brand Recognition: 30 pts
        """
        score = 0
        
        # 1. Difficulty Match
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

        # 2. Recency (Simulated from 2024 boundary)
        if int(course.get('year', 2023)) >= 2024:
            score += 20
        elif int(course.get('year', 2023)) == 2023:
            score += 10
            
        # 3. Platform Weights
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
        
        # Sort by score
        ranked = sorted(scored, key=lambda x: x['match_score'], reverse=True)
        
        # Diversify platforms (max 2 per platform in top 6)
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
        user_mastery = request.data.get('user_mastery', 50) # Fallback
        
        if not skills:
            return Response({"error": "No skills provided"}, status=status.HTTP_400_BAD_REQUEST)

        engine = CourseRecommendationEngine(user_level=user_mastery)

        if not api_key:
            # Fallback mock data with weights
            courses = []
            for skill in skills:
                courses.append({"title": f"Intro to {skill}", "platform": "YouTube", "level": "beginner", "year": 2024, "url": "#"})
                courses.append({"title": f"{skill} Specialist", "platform": "Coursera", "level": "intermediate", "year": 2024, "url": "#"})
            return Response({"courses": engine.rank_and_diversify(courses)})

        prompt = f"""
        Act as a Smart Course Recommendation Engine.
        Find high-quality courses for these skills: {', '.join(skills)}.
        
        User Level: {user_mastery}/100 (0-30: beginner, 31-70: intermediate, 71-100: advanced).
        
        Output EXACTLY valid JSON with "courses" array.
        Each course MUST include:
        - "title": Realistic name
        - "platform": "Udemy", "Coursera", or "YouTube"
        - "url": Valid search URL
        - "level": "beginner", "intermediate", or "advanced"
        - "year": 2023, 2024, or 2025
        - "description": 1 sentence value prop
        
        Return at least 3 courses per skill.
        """
        
        try:
            model = genai.GenerativeModel('gemini-2.5-flash')
            response = model.generate_content(prompt)
            import re
            text = response.text.strip()
            match = re.search(r'\{.*\}', text, re.DOTALL)
            data = json.loads(match.group(0)) if match else {"courses": []}
            
            # Apply weighted ranking engine
            final_recommendations = engine.rank_and_diversify(data.get("courses", []))
            
            return Response({"courses": final_recommendations})
        except Exception as e:
            return Response({"error": str(e)}, status=500)
