import json
from django.test import TestCase
from django.contrib.auth.models import User
from django.urls import reverse
from rest_framework.test import APIClient
from unittest.mock import patch, MagicMock
from jobs.models import CompanyProfile, Job

class MajorFeaturesTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(username='teststudent', password='password')
        self.client.force_authenticate(user=self.user)
        
        # Create a company and a job for testing
        self.company_user = User.objects.create_user(username='testcompany', password='password')
        self.company = CompanyProfile.objects.create(user=self.company_user, name='Test Corp')
        self.job = Job.objects.create(
            company=self.company,
            title='Software Engineer',
            description='Working with React and Python',
            required_skills=['React', 'Python', 'PostgreSQL']
        )

    @patch('google.generativeai.GenerativeModel.generate_content')
    def test_skill_graph_view(self, mock_generate):
        """Test the Skill Graph / Ontology section."""
        # Mock AI response
        mock_response = MagicMock()
        mock_response.text = json.dumps({
            "nodes": [
                {"id": "Software Engineering", "group": 1, "val": 10},
                {"id": "React", "group": 1, "val": 10},
                {"id": "Python", "group": 1, "val": 10}
            ],
            "links": [
                {"source": "Software Engineering", "target": "React", "label": "REQUIRES"}
            ]
        })
        mock_generate.return_value = mock_response

        url = reverse('skill-graph')
        response = self.client.post(url, {'root_skill': 'Software Engineering'}, format='json')

        self.assertEqual(response.status_code, 200)
        data = response.json()
        
        # Verify graph structure
        self.assertIn('nodes', data)
        self.assertIn('links', data)
        
        # Verify Market Intelligence weight overlay
        # Since 'React' and 'Python' are in our created job, their 'val' should be > 10
        react_node = next(n for n in data['nodes'] if n['id'] == 'React')
        python_node = next(n for n in data['nodes'] if n['id'] == 'Python')
        
        self.assertGreater(react_node['val'], 10)
        self.assertGreater(python_node['val'], 10)
        self.assertEqual(react_node['demand_indicator'], 1)

    @patch('google.generativeai.GenerativeModel.generate_content')
    def test_combined_evaluation_view(self, mock_generate):
        """Test the AI Technical Assessment / Combined Evaluation section."""
        # Mock AI response
        mock_response = MagicMock()
        mock_response.text = json.dumps({
            "communication_score": 8,
            "coding_logic_score": 9,
            "confidence_score": 7,
            "overall_interview_score": 85,
            "hire_recommendation": "Strong Yes"
        })
        mock_generate.return_value = mock_response

        url = reverse('evaluate-combined')
        payload = {
            'job_id': self.job.id,
            'transcript': 'I have experience with Python and React.',
            'candidate_code': 'def hello(): print("world")',
            'coding_score': 90
        }
        response = self.client.post(url, payload, format='json')

        self.assertEqual(response.status_code, 200)
        data = response.json()
        
        # Verify combined score schema
        self.assertEqual(data['overall_interview_score'], 85)
        self.assertEqual(data['hire_recommendation'], "Strong Yes")
        self.assertIn('communication_score', data)
        self.assertIn('coding_logic_score', data)

    def test_company_applicants_view(self):
        """Test that Company Portal receives coding score updates and candidate code."""
        # Authenticate as the company user
        self.client.force_authenticate(user=self.company_user)
        
        # Create a test application
        from jobs.models import Application
        Application.objects.create(
            job=self.job,
            user=self.user,
            interview_score=75,
            coding_score=88,
            candidate_code='print("passed")',
            transcript='Test transcript'
        )
        
        url = reverse('company-job-applicants', kwargs={'pk': self.job.id})
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, 200)
        data = response.json()
        
        # Verify the applicant data contains the new technical fields
        applicant = data[0]
        self.assertEqual(applicant['student_name'], self.user.username)
        self.assertEqual(applicant['coding_score'], 88)
        self.assertEqual(applicant['candidate_code'], 'print("passed")')
        self.assertEqual(applicant['interview_score'], 75)
