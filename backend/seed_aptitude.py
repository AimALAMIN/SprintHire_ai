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
        },
        {
            "question_text": "A train 120 meters long is running with a speed of 60 km/hr. In what time will it pass a boy who is running at 6 km/hr in the direction opposite to that in which the train is going?",
            "option_a": "6.54 sec",
            "option_b": "44.32 sec",
            "option_c": "55 sec",
            "option_d": "30.2 sec",
            "correct_option": "A",
            "category": "quantitative",
            "explanation": "Relative speed = (60 + 6) km/hr = 66 km/hr = 66 * 5/18 m/sec. Time = 120 / (66 * 5/18) = 6.54 sec."
        },
        {
            "question_text": "Devesh can cover a certain distance in 1 hour 24 minutes by covering two-third of the distance at 4 km/ph and the rest at 5 km/ph. Find the total distance.",
            "option_a": "2 km",
            "option_b": "4 km",
            "option_c": "6 km",
            "option_d": "8 km",
            "correct_option": "C",
            "category": "quantitative",
            "explanation": "Let total distance be D. (2/3 * D) / 4 + (1/3 * D) / 5 = 84/60. Solving gives D = 6 km."
        },
        {
            "question_text": "In a certain code, 'COMPUTER' is written as 'RFUVQNPC'. How is 'MEDICINE' written in that code?",
            "option_a": "MFEDJJOE",
            "option_b": "EOJDEJFM",
            "option_c": "MFEJDJOE",
            "option_d": "EOJDJEFM",
            "correct_option": "D",
            "category": "logical",
            "explanation": "The word is reversed and then each letter is shifted by +1."
        },
        {
            "question_text": "If A is the brother of B; B is the sister of C; and C is the father of D, how D is related to A?",
            "option_a": "Brother",
            "option_b": "Sister",
            "option_c": "Nephew",
            "option_d": "Cannot be determined",
            "correct_option": "D",
            "category": "logical",
            "explanation": "Gender of D is unknown, so it cannot be determined."
        },
        {
            "question_text": "Which data structure uses LIFO?",
            "option_a": "Queue",
            "option_b": "Stack",
            "option_c": "Tree",
            "option_d": "Graph",
            "correct_option": "B",
            "category": "technical",
            "explanation": "Stack uses Last-In-First-Out mechanism."
        },
        {
            "question_text": "What is the primary function of an operating system?",
            "option_a": "Word processing",
            "option_b": "Resource management",
            "option_c": "Web browsing",
            "option_d": "Database management",
            "correct_option": "B",
            "category": "technical",
            "explanation": "The main role of an OS is to manage hardware and software resources."
        },
        {
            "question_text": "What will be the day of the week 15th August, 1947?",
            "option_a": "Thursday",
            "option_b": "Friday",
            "option_c": "Saturday",
            "option_d": "Sunday",
            "correct_option": "B",
            "category": "logical",
            "explanation": "Using Zeller's congruence or counting odd days gives Friday."
        },
        {
            "question_text": "A man buys an article for Rs. 27.50 and sells it for Rs. 28.60. Find his gain percent.",
            "option_a": "4%",
            "option_b": "5%",
            "option_c": "6%",
            "option_d": "7%",
            "correct_option": "A",
            "category": "quantitative",
            "explanation": "Gain = 28.60 - 27.50 = 1.10. Gain % = (1.10 / 27.50) * 100 = 4%."
        },
        {
            "question_text": "The price of 10 chairs is equal to that of 4 tables. The price of 15 chairs and 2 tables together is Rs. 4000. The total price of 12 chairs and 3 tables is:",
            "option_a": "Rs. 3500",
            "option_b": "Rs. 3750",
            "option_c": "Rs. 3840",
            "option_d": "Rs. 3900",
            "correct_option": "D",
            "category": "quantitative",
            "explanation": "Let chair price be c, table be t. 10c = 4t. 15c + 2t = 4000. Solving gives c=200, t=500. Total = 12*200 + 3*500 = 3900."
        },
        {
            "question_text": "What does SQL stand for?",
            "option_a": "Structured Question Language",
            "option_b": "Strong Question Language",
            "option_c": "Structured Query Language",
            "option_d": "Standard Query Language",
            "correct_option": "C",
            "category": "technical",
            "explanation": "SQL stands for Structured Query Language."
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
