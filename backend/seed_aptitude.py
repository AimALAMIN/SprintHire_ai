import os
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings')
django.setup()

from jobs.models import AptitudeQuestion

def seed_aptitude():
    questions = [
        {
            "question_text": "A clock shows 3:00. What is the angle between the hour and minute hand?",
            "option_a": "45 degrees",
            "option_b": "90 degrees",
            "option_c": "60 degrees",
            "option_d": "120 degrees",
            "correct_option": "B",
            "category": "quantitative",
            "explanation": "At 3:00, the hour hand is at 90 degrees and the minute hand is at 0 degrees."
        },
        {
            "question_text": "If 5 workers can build a wall in 10 days, how many days will it take 10 workers?",
            "option_a": "20 days",
            "option_b": "5 days",
            "option_c": "2 days",
            "option_d": "15 days",
            "correct_option": "B",
            "category": "quantitative",
            "explanation": "Workers and time are inversely proportional. 5 * 10 = 10 * x => x = 5."
        },
        {
            "question_text": "Which of the following is a prime number?",
            "option_a": "9",
            "option_b": "15",
            "option_c": "23",
            "option_d": "21",
            "correct_option": "C",
            "category": "logical",
            "explanation": "23 has no divisors other than 1 and itself."
        },
        {
            "question_text": "Find the next number in the series: 2, 6, 12, 20, 30, ?",
            "option_a": "40",
            "option_b": "42",
            "option_c": "36",
            "option_d": "44",
            "correct_option": "B",
            "category": "logical",
            "explanation": "The differences are 4, 6, 8, 10... so next is 12. 30 + 12 = 42."
        },
        {
            "question_text": "What is the time complexity of searching in a balanced binary search tree?",
            "option_a": "O(n)",
            "option_b": "O(1)",
            "option_c": "O(log n)",
            "option_d": "O(n log n)",
            "correct_option": "C",
            "category": "technical",
            "explanation": "A balanced BST allows for logarithmic time search."
        }
    ]

    for q in questions:
        AptitudeQuestion.objects.get_or_create(
            question_text=q["question_text"],
            defaults=q
        )
    print("Seeded 5 aptitude questions.")

if __name__ == "__main__":
    seed_aptitude()
