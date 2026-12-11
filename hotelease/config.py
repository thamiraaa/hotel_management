"""Application configuration, file paths, and default settings."""

from pathlib import Path
import os

# Base directories
BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = Path(os.environ.get("HOTELEASE_DATA_DIR", str(BASE_DIR / "hotelease_data")))
EXPORTS_DIR = Path(os.environ.get("HOTELEASE_EXPORTS_DIR", str(BASE_DIR / "exports")))
BACKUPS_DIR = Path(os.environ.get("HOTELEASE_BACKUPS_DIR", str(BASE_DIR / "backups")))
SCREENSHOTS_DIR = Path(os.environ.get("HOTELEASE_SCREENSHOTS_DIR", str(BASE_DIR / "screenshots")))

# Allow test override via environment variable
DB_PATH = Path(os.environ.get("HOTELEASE_DB_PATH", str(DATA_DIR / "hotelease.db")))

for directory in (DATA_DIR, EXPORTS_DIR, BACKUPS_DIR, SCREENSHOTS_DIR):
    directory.mkdir(parents=True, exist_ok=True)

DEFAULT_SETTINGS = {
    "hotel_name": "The Grand Aurelia by HotelEase",
    "hotel_tagline": "Luxury Hospitality & Smart Operations",
    "hotel_address": "450 Aurelia Boulevard, Waterfront District, NY 10013",
    "hotel_phone": "+1 (212) 555-0198",
    "hotel_email": "concierge@grandaurelia.com",
    "currency_symbol": "$",
    "tax_rate": "12.0",
    "checkin_time": "14:00",
    "checkout_time": "11:00",
    "appearance_mode": "Light",
    "invoice_prefix": "INV",
    "booking_prefix": "BK",
}

ROLES = ("Admin", "Staff", "Customer")
ROOM_STATUSES = ("Available", "Occupied", "Cleaning", "Maintenance")
BOOKING_STATUSES = ("Pending", "Confirmed", "Checked-In", "Checked-Out", "Cancelled")
PAYMENT_METHODS = ("Credit Card", "Debit Card", "Cash", "Bank Transfer", "Online Wallet")
PAYMENT_STATUSES = ("Completed", "Pending", "Refunded")
STAFF_DEPARTMENTS = ("Front Desk", "Housekeeping", "Concierge", "Management", "Maintenance", "Finance")
