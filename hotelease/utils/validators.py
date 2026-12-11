"""Input validation helpers for HotelEase."""

from __future__ import annotations

import re
import math
from datetime import date, datetime
from typing import Optional

EMAIL_REGEX = re.compile(r"^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$")
PHONE_REGEX = re.compile(r"^\+?[0-9\s\-\(\)]{7,20}$")
USERNAME_REGEX = re.compile(r"^[A-Za-z0-9_.-]{3,32}$")
ROOM_NUM_REGEX = re.compile(r"^[A-Za-z0-9\-]{1,12}$")


class ValidationError(ValueError):
    """Raised when user input fails domain validation."""


def require_non_empty(value: str, field_name: str, min_len: int = 1, max_len: int = 200) -> str:
    cleaned = (value or "").strip()
    if len(cleaned) < min_len:
        raise ValidationError(f"{field_name} is required (minimum {min_len} character(s)).")
    if len(cleaned) > max_len:
        raise ValidationError(f"{field_name} must be at most {max_len} characters.")
    return cleaned


def validate_email(email: str) -> str:
    cleaned = (email or "").strip().lower()
    if not EMAIL_REGEX.match(cleaned):
        raise ValidationError("Please enter a valid email address (e.g., guest@example.com).")
    return cleaned


def validate_phone(phone: str, required: bool = True) -> str:
    cleaned = (phone or "").strip()
    if not cleaned:
        if required:
            raise ValidationError("Phone number is required.")
        return ""
    if not PHONE_REGEX.match(cleaned):
        raise ValidationError("Phone number must be 7-20 digits and may include +, -, spaces, or ().")
    return cleaned


def validate_username(username: str) -> str:
    cleaned = (username or "").strip()
    if not USERNAME_REGEX.match(cleaned):
        raise ValidationError("Username must be 3-32 characters (letters, numbers, ., _, -).")
    return cleaned


def validate_password(password: str) -> str:
    if not password or len(password) < 6:
        raise ValidationError("Password must be at least 6 characters long.")
    if len(password.encode("utf-8")) > 72:
        raise ValidationError("Password must be no more than 72 UTF-8 bytes.")
    return password


def validate_room_number(room_number: str) -> str:
    cleaned = (room_number or "").strip().upper()
    if not ROOM_NUM_REGEX.match(cleaned):
        raise ValidationError("Room number must be 1-12 alphanumeric characters (e.g., 101, 204A).")
    return cleaned


def parse_iso_date(date_str: str, field_name: str = "Date") -> date:
    cleaned = (date_str or "").strip()
    try:
        return datetime.strptime(cleaned, "%Y-%m-%d").date()
    except ValueError as exc:
        raise ValidationError(f"{field_name} must be in YYYY-MM-DD format.") from exc


def validate_date_range(check_in_str: str, check_out_str: str) -> tuple[date, date]:
    check_in = parse_iso_date(check_in_str, "Check-in date")
    check_out = parse_iso_date(check_out_str, "Check-out date")
    if check_out <= check_in:
        raise ValidationError("Check-out date must be after check-in date.")
    if (check_out - check_in).days > 180:
        raise ValidationError("Single reservation cannot exceed 180 nights.")
    return check_in, check_out


def validate_positive_float(value: str | float | int, field_name: str, allow_zero: bool = False) -> float:
    try:
        num = float(value)
    except (TypeError, ValueError) as exc:
        raise ValidationError(f"{field_name} must be a valid number.") from exc
    if not math.isfinite(num):
        raise ValidationError(f"{field_name} must be a finite number.")
    if allow_zero and num < 0:
        raise ValidationError(f"{field_name} cannot be negative.")
    if not allow_zero and num <= 0:
        raise ValidationError(f"{field_name} must be greater than zero.")
    return round(num, 2)


def validate_positive_int(value: str | int, field_name: str, min_val: int = 1, max_val: int = 1000) -> int:
    try:
        num = int(value)
    except (TypeError, ValueError) as exc:
        raise ValidationError(f"{field_name} must be a whole number.") from exc
    if num < min_val or num > max_val:
        raise ValidationError(f"{field_name} must be between {min_val} and {max_val}.")
    return num


def validate_rating(rating: int | str) -> int:
    return validate_positive_int(rating, "Rating", min_val=1, max_val=5)


def sanitize_search(query: Optional[str]) -> str:
    return (query or "").strip()[:100]
