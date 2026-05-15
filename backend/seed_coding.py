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

problems = [p1]

p2 = {
    "title": "2. Palindrome Number",
    "description": "Given an integer x, return true if x is a palindrome, and false otherwise.",
    "difficulty": "easy",
    "examples": [
        {
            "input": "x = 121",
            "output": "true",
            "explanation": "121 reads as 121 from left to right and from right to left."
        },
        {
            "input": "x = -121",
            "output": "false",
            "explanation": "From left to right, it reads -121. From right to left, it becomes 121-. Therefore it is not a palindrome."
        }
    ],
    "constraints": [
        "-2^31 <= x <= 2^31 - 1"
    ],
    "hidden_test_cases": [
        {"input": [121], "expectedOutput": True},
        {"input": [-121], "expectedOutput": False},
        {"input": [10], "expectedOutput": False},
        {"input": [12321], "expectedOutput": True},
    ],
    "starter_code": "def isPalindrome(x):\n    # Write your code here\n    pass"
}
problems.append(p2)

p3 = {
    "title": "3. Valid Parentheses",
    "description": "Given a string s containing just the characters '(', ')', '{', '}', '[' and ']', determine if the input string is valid.\n\nAn input string is valid if:\n1. Open brackets must be closed by the same type of brackets.\n2. Open brackets must be closed in the correct order.\n3. Every close bracket has a corresponding open bracket of the same type.",
    "difficulty": "easy",
    "examples": [
        {
            "input": "s = '()'",
            "output": "true"
        },
        {
            "input": "s = '()[]{}'",
            "output": "true"
        },
        {
            "input": "s = '(]'",
            "output": "false"
        }
    ],
    "constraints": [
        "1 <= s.length <= 10^4",
        "s consists of parentheses only '()[]{}'."
    ],
    "hidden_test_cases": [
        {"input": ["()"], "expectedOutput": True},
        {"input": ["()[]{}"], "expectedOutput": True},
        {"input": ["(]"], "expectedOutput": False},
        {"input": ["([)]"], "expectedOutput": False},
        {"input": ["{[]}"], "expectedOutput": True},
    ],
    "starter_code": "def isValid(s):\n    # Write your code here\n    pass"
}
problems.append(p3)

for p in problems:
    obj = CodingChallenge.objects.create(**p)
    print(f"Created coding challenge: {obj.title}")
