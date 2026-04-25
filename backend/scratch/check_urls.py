import os
import sys
import django
from django.urls import resolve, reverse

sys.path.append(os.getcwd())
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings')
django.setup()

try:
    url = '/api/jobs/scheduled/'
    match = resolve(url)
    print(f"URL {url} resolved to: {match.func}")
    
    url_name = 'scheduled-interviews'
    reversed_url = reverse(url_name)
    print(f"URL name '{url_name}' reversed to: {reversed_url}")
except Exception as e:
    print(f"Error: {e}")
