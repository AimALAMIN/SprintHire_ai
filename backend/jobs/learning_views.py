import json
import os
import google.generativeai as genai
from rest_framework import views, status, generics
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from .models import LearningRoadmap, SkillProgress, StudentProfile

api_key = (os.getenv("GEMINI_API_KEY") or "").strip().strip('"\'')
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
            print(f"[LearningRoadmap] Generating for role: {role}, skills: {skills}")
            model_name = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
            model = genai.GenerativeModel(model_name)
            response = model.generate_content(prompt)
            
            if not response.text:
                raise Exception("Empty response from AI")
                
            import re
            text = response.text.strip()
            # Robust JSON extraction
            match = re.search(r'\{.*\}', text, re.DOTALL)
            if match:
                text = match.group(0)
            elif "```json" in text:
                text = text.split("```json")[1].split("```")[0].strip()
            
            raw_data = json.loads(text) if text else {}
            
            # Extract nodes even if nested
            nodes = raw_data.get("nodes", [])
            if not nodes and "roadmap" in raw_data:
                nodes = raw_data["roadmap"].get("nodes", [])
            elif not nodes and "milestones" in raw_data:
                nodes = raw_data.get("milestones", [])

            if not nodes:
                # If JSON fails, create a basic structured roadmap manually as fallback
                print(f"[LearningRoadmap] JSON Parse failed, using fallback. Text: {text[:200]}")
                nodes = []
                for i, s in enumerate(skills):
                    nodes.append({
                        "id": f"fallback-{i}",
                        "title": f"Mastering {s}",
                        "description": f"Comprehensive guide to learning {s} for {role} roles.",
                        "skills": [s],
                        "status": "pending",
                        "courses": [
                            {"title": f"{s} Tutorial for Beginners", "platform": "YouTube", "url": f"https://www.youtube.com/results?search_query={s}+tutorial"}
                        ]
                    })
            
            roadmap = LearningRoadmap.objects.create(
                user=request.user,
                title=f"{role} Learning Path",
                target_role=role,
                skills_covered=skills,
                nodes=nodes
            )
            
            return Response({
                "id": roadmap.id,
                "title": roadmap.title,
                "target_role": roadmap.target_role,
                "skills_covered": roadmap.skills_covered,
                "nodes": roadmap.nodes
            })
            
        except Exception as e:
            print(f"[LearningRoadmap] Error: {e}")
            return Response({"error": str(e)}, status=500)

class AddCourseToRoadmapView(views.APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, *args, **kwargs):
        course = request.data.get('course') # {title, platform, url, description, skills}
        
        if not course:
            return Response({"error": "Course data required"}, status=400)
            
        # Find the latest roadmap or create a 'General' one
        roadmap = LearningRoadmap.objects.filter(user=request.user).order_by('-created_at').first()
        if not roadmap:
            roadmap = LearningRoadmap.objects.create(
                user=request.user,
                title="My Custom Learning Path",
                target_role="General Development",
                skills_covered=[],
                nodes=[]
            )
            
        nodes = roadmap.nodes
        if not isinstance(nodes, list):
            nodes = []
            
        new_node = {
            "id": f"custom-{len(nodes) + 1}",
            "title": course.get('title', 'New Course'),
            "description": course.get('description', 'Manually added course'),
            "skills": course.get('skills', []),
            "status": "pending",
            "courses": [course]
        }
        nodes.append(new_node)
        roadmap.nodes = nodes
        roadmap.save()
        
        return Response({"message": "Course added to roadmap", "roadmap_id": roadmap.id})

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

class UpdateRoadmapNodeStatusView(views.APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, *args, **kwargs):
        roadmap_id = request.data.get('roadmap_id')
        node_id = request.data.get('node_id')
        status_val = request.data.get('status') # 'pending', 'in_progress', 'completed'
        
        try:
            roadmap = LearningRoadmap.objects.get(id=roadmap_id, user=request.user)
            nodes = roadmap.nodes
            updated = False
            
            for node in nodes:
                if node.get('id') == node_id:
                    node['status'] = status_val
                    updated = True
                    
                    # If completed, also boost skill progress
                    if status_val == 'completed':
                        for skill_name in node.get('skills', []):
                            sp, _ = SkillProgress.objects.get_or_create(
                                user=request.user,
                                skill_name=skill_name,
                                defaults={"mastery_level": 0, "learning_hours": 0}
                            )
                            sp.mastery_level = min(100, sp.mastery_level + 10) # +10% per completed module
                            sp.learning_hours += 2 # Assume 2 hours per module
                            sp.save()
            
            if updated:
                roadmap.nodes = nodes
                roadmap.save()
                return Response({"message": "Status updated", "nodes": nodes})
            return Response({"error": "Node not found"}, status=404)
        except Exception as e:
            return Response({"error": str(e)}, status=500)

class DeleteLearningRoadmapView(views.APIView):
    permission_classes = [IsAuthenticated]

    def delete(self, request, pk, *args, **kwargs):
        try:
            roadmap = LearningRoadmap.objects.get(pk=pk, user=request.user)
            roadmap.delete()
            return Response({"message": "Roadmap deleted successfully"}, status=status.HTTP_204_NO_CONTENT)
        except LearningRoadmap.DoesNotExist:
            return Response({"error": "Roadmap not found"}, status=status.HTTP_404_NOT_FOUND)
