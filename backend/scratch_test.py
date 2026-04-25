import urllib.request
import json

# Try to hit the scheduled API with a mock token to see if it's a 500
# Actually, since it requires auth, we need a valid token.
# Let's just look at the code of ScheduledInterviewSerializer.
