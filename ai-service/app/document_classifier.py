import re


def classify_document(text_sample: str) -> str:
    lower = text_sample.lower()
    if re.search(r"(question paper|max\.?\s*marks|part\s*[ab]|answer all|university exam)", lower):
        return "PREVIOUS_YEAR_PAPER"
    if re.search(r"(syllabus|course outcomes|unit\s*[-:]?\s*i|credits)", lower):
        return "SYLLABUS"
    if re.search(r"(experiment|aim:|apparatus|procedure|viva)", lower):
        return "LAB_MANUAL"
    return "LECTURE_NOTES"
