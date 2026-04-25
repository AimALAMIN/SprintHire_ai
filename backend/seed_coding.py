import os
import django

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "core.settings")
django.setup()

from jobs.models import CodingChallenge, Job

# Default problem (Two Sum)
p1 = {
    "title": "1. Two Sum",
    "description": "Given an array of integers nums and an integer target, return indices of the two numbers such that they add up to target.\n\nYou may assume that each input would have exactly one solution, and you may not use the same element twice.\n\nYou can return the answer in any order.",
    "difficulty": "easy",
    "examples": [
        {
            "input": "nums = [2,7,11,15], target = 9",
            "output": "[0,1]",
            "explanation": "Because nums[0] + nums[1] == 9, we return [0, 1]."
        },
        {
            "input": "nums = [3,2,4], target = 6",
            "output": "[1,2]"
        }
    ],
    "constraints": [
        "2 <= nums.length <= 10^4",
        "-10^9 <= nums[i] <= 10^9",
        "-10^9 <= target <= 10^9",
        "Only one valid answer exists."
    ],
    "hidden_test_cases": [
        {"input": [[2, 7, 11, 15], 9], "expectedOutput": [0, 1]},
        {"input": [[3, 2, 4], 6], "expectedOutput": [1, 2]},
        {"input": [[3, 3], 6], "expectedOutput": [0, 1]},
    ],
    "starter_code": "def twoSum(nums, target):\n    # Write your code here\n    pass"
}

# Delete existing
CodingChallenge.objects.all().delete()

obj = CodingChallenge.objects.create(**p1)
print(f"Created coding challenge: {obj.title}")
