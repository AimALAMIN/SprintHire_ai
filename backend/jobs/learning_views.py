import json
import os
import google.generativeai as genai
from rest_framework import views, status, generics
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from .models import LearningRoadmap, SkillProgress, StudentProfile

api_key = os.getenv("GEMINI_API_KEY")
if api_key:
    genai.configure(api_key=api_key)

class LearningRoadmapView(views.APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, *args, **kwargs):
        roadmaps = LearningRoadmap.objects.filter(user=request.user).order_by('-created_at')
        if not roadmaps.exists():
            return Response({"roadmaps": []})
        
        data = []
        for rm in roadmaps:
            data.append({
                "id": rm.id,
                "title": rm.title,
                "target_role": rm.target_role,
                "skills_covered": rm.skills_covered,
                "nodes": rm.nodes,
                "created_at": rm.created_at
            })
        return Response({"roadmaps": data})

    def post(self, request, *args, **kwargs):
        role = request.data.get('target_role', 'Software Engineer')
        skills = request.data.get('skills', [])
        
        if not skills:
            return Response({"error": "No skills provided to generate roadmap"}, status=400)

        # Context-Aware logic: Fetch existing user skills
        user_skills = []
        try:
            profile = request.user.student_profile
            user_skills = profile.resume_skills or []
        except:
            pass


        if not api_key:
            # Mock data
            mock_nodes = []
            for i, skill in enumerate(skills):
                mock_nodes.append({
                    "id": f"node-{i}",
                    "title": f"Master {skill}",
                    "description": f"Learn the fundamentals and advanced concepts of {skill}.",
                    "skills": [skill],
                    "status": "pending",
                    "courses": [
                        {"title": f"{skill} for Beginners", "platform": "YouTube", "url": f"https://www.youtube.com/results?search_query={skill}"}
                    ]
                })
            roadmap = LearningRoadmap.objects.create(
                user=request.user,
                title=f"{role} Mastery Path",
                target_role=role,
                skills_covered=skills,
                nodes=mock_nodes
            )
            val = {
                "id": roadmap.id,
                "title": roadmap.title,
                "target_role": roadmap.target_role,
                "skills_covered": roadmap.skills_covered,
                "nodes": roadmap.nodes
            }
            return Response(val)

        prompt = f"""
        You are an expert technical career coach. The user wants to learn the following skills to become a {role}: {', '.join(skills)}.
        
        CRITICAL CONTEXT:
        The user ALREADY possesses these skills: {', '.join(user_skills) if user_skills else 'None yet'}.
        
        INSTRUCTIONS:
        1. Generate a structured learning roadmap.
        2. SKIP or MARK AS COMPLETED any modules that the user already knows.
        3. Break the roadmap into logical milestones from beginner to advanced.
        
        Output format: EXACTLY valid JSON, with a "nodes" array.
        Each node in "nodes" represents a milestone.
        Schema for node:
        {{
            "id": "unique string",
            "title": "Module Title",
            "description": "Short description",
            "skills": ["List", "of", "skills"],
            "status": "pending" OR "completed" (if user knows the skills),
            "courses": [
                {{"title": "Course Name", "platform": "Platform", "url": "URL"}}
            ]
        }}
        """

        try:
            model = genai.GenerativeModel('gemini-2.5-flash')
            response = model.generate_content(prompt)
            import re
            text = response.text.strip()
            match = re.search(r'\{.*\}', text, re.DOTALL)
            if match:
                text = match.group(0)
            else:
                text = '{"nodes": []}'
                
            data = json.loads(text)
            
            roadmap = LearningRoadmap.objects.create(
                user=request.user,
                title=f"{role} Learning Path",
                target_role=role,
                skills_covered=skills,
                nodes=data.get("nodes", [])
            )
            
            return Response({
                "id": roadmap.id,
                "title": roadmap.title,
                "target_role": roadmap.target_role,
                "skills_covered": roadmap.skills_covered,
                "nodes": roadmap.nodes
            })
            
        except Exception as e:
            return Response({"error": str(e)}, status=500)

class SkillProgressView(views.APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, *args, **kwargs):
        progress = SkillProgress.objects.filter(user=request.user)
        data = [{
            "skill_name": p.skill_name,
            "mastery_level": p.mastery_level,
            "learning_hours": p.learning_hours,
            "last_practiced": p.last_practiced
        } for p in progress]
        return Response(data)

    def post(self, request, *args, **kwargs):
        skill_name = request.data.get('skill_name')
        hours = request.data.get('hours_added', 0)
        mastery_increase = request.data.get('mastery_increase', 0)
        
        if not skill_name:
            return Response({"error": "Skill name required"}, status=400)
            
        sp, created = SkillProgress.objects.get_or_create(
            user=request.user, 
            skill_name=skill_name,
            defaults={"mastery_level": 0, "learning_hours": 0}
        )
        
        sp.learning_hours += int(hours)
        sp.mastery_level += int(mastery_increase)
        if sp.mastery_level > 100:
            sp.mastery_level = 100
        sp.save()
        
        return Response({
            "skill_name": sp.skill_name,
            "mastery_level": sp.mastery_level,
            "learning_hours": sp.learning_hours,
            "last_practiced": sp.last_practiced
        })
