import os
import django
import sys

# Add the project directory to sys.path
sys.path.append('d:\\all files\\Documents\MY PROJECTS\\SprintHire_ai\\backend')
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings')
django.setup()

from django.urls import get_resolver

def print_urls(resolver, prefix=''):
    for pattern in resolver.url_patterns:
        if hasattr(pattern, 'url_patterns'):
            print_urls(pattern, prefix + str(pattern.pattern))
        else:
            print(f"{prefix}{pattern.pattern} -> {pattern.name}")

print_urls(get_resolver())
