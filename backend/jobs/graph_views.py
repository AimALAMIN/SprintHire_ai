import json
import os
import google.generativeai as genai
from rest_framework import views, status
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from .models import Job
from collections import Counter

api_key = (os.getenv("GEMINI_API_KEY") or "").strip().strip('"\'')
if api_key:
    genai.configure(api_key=api_key)


class SkillGraphView(views.APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, *args, **kwargs):
        skill = request.data.get('root_skill', 'Software Engineering')
        
        if not api_key:
            # Mock graph data if no API key
            return Response({
                "nodes": [
                    {"id": skill, "label": skill, "val": 20},
                    {"id": "Web Development", "label": "Web Development", "val": 15},
                    {"id": "Backend", "label": "Backend", "val": 12},
                    {"id": "Frontend", "label": "Frontend", "val": 12},
                ],
                "links": [
                    {"source": skill, "target": "Web Development", "label": "FOCUSES_ON"},
                    {"source": "Web Development", "target": "Backend", "label": "CONTAINS"},
                    {"source": "Web Development", "target": "Frontend", "label": "CONTAINS"},
                ]
            })

        prompt = f"""
        You are a knowledge graph architect. Generate a Neo4j-style skill ecosystem graph centered around '{skill}'.
        Focus on technical relationships, prerequisites, and common tech stacks.
        
        Output format: EXACTLY valid JSON with "nodes" and "links" arrays.
        - Node schema: {{"id": "SkillName", "group": 1, "val": 10}} (val is importance/radius)
        - Link schema: {{"source": "SkillA", "target": "SkillB", "label": "RELATIONSHIP_TYPE"}}
        
        Generate at least 15 nodes and 20 links.
        Include relationship types like: "REQUIRES", "USED_WITH", "SPECIALIZES_IN", "PART_OF".
        Return ONLY valid JSON.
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
            
            raw_data = json.loads(text) if text else {}
            
            # Extract nodes/links even if nested
            nodes = raw_data.get("nodes", [])
            if not nodes and "graph" in raw_data:
                nodes = raw_data["graph"].get("nodes", [])
            
            links = raw_data.get("links", [])
            if not links and "graph" in raw_data:
                links = raw_data["graph"].get("links", [])

            # Final data structure
            data = {"nodes": nodes, "links": links}
            
            # Ensure nodes have IDs and Labels
            for node in data["nodes"]:
                if "id" not in node:
                    node["id"] = node.get("name", node.get("label", "Unknown"))
                if "label" not in node:
                    node["label"] = node["id"]
                if "group" not in node:
                    node["group"] = 1

            # Market Intelligence Overlay: Calculate Demand from real Jobs
            all_jobs = Job.objects.filter(is_active=True)
            skill_counts = Counter()
            for j in all_jobs:
                if isinstance(j.required_skills, list):
                    skill_counts.update(j.required_skills)
            
            # Update node weights based on actual demand
            max_count = max(skill_counts.values()) if skill_counts else 1
            for node in data.get("nodes", []):
                name = node.get("id")
                # Weight = AI base radius + Market demand bonus
                demand_score = (skill_counts[name] / max_count) * 20 if name in skill_counts else 0
                node["val"] = node.get("val", 10) + demand_score
                node["demand_indicator"] = skill_counts[name]
                
            return Response(data)
            
        except Exception as e:
            return Response({"error": str(e)}, status=500)

