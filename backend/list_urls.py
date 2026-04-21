import os
import django
from django.urls import get_resolver, URLResolver

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings')
django.setup()

def list_urls(lis, acc=None):
    if acc is None:
        acc = []
    if not lis:
        return
    l = lis[0]
    if isinstance(l, URLResolver):
        list_urls(l.url_patterns, acc + [str(l.pattern)])
    else:
        print(''.join(acc) + str(l.pattern))
    list_urls(lis[1:], acc)

resolver = get_resolver()
list_urls(resolver.url_patterns)
