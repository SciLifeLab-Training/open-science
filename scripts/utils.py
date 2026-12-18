from datetime import datetime


def format_date(date):

    if isinstance(date, str):
        date = datetime.fromisoformat(date)

    return date.strftime("%d %b %Y")


def format_day_month(value, year=True):
    """
    Return a date as "5 February 2027", or "5 February" with
    year=False: the day without a leading zero.

    Written out by hand, because "%-d" (the day without a leading
    zero) works on macOS and Linux, but not on Windows.
    """

    text = f"{value.day} {value.strftime('%B')}"

    if year:
        text += f" {value.year}"

    return text
