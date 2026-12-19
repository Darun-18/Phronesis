
import re


PATTERNS = {
    "PREVIOUS_YEAR_PAPER": (
        r"question paper|max\.?\s*marks|part\s*[ab]|"
        r"answer all|university exam|duration\s*:"
    ),
    "SYLLABUS": (
        r"syllabus|course outcomes|unit\s*[-:]?\s*i|"
        r"credits|course objectives"
    ),
    "LAB_MANUAL": (
        r"experiment|aim:|apparatus|procedure|viva|"
        r"observation table"
    ),
}


def classify_document(text_sample: str) -> str:
    lower = text_sample.lower()

    for document_type, pattern in PATTERNS.items():
        if re.search(pattern, lower):
            return document_type

    return "LECTURE_NOTES"
