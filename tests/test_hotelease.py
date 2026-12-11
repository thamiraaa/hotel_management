from datetime import date, timedelta

import pytest

from hotelease.database.connection import DatabaseManager
from hotelease.database.repositories import BookingRepository, CustomerRepository, RoomRepository
from hotelease.services.auth_service import AuthService
from hotelease.services.booking_service import BookingConflictError, BookingService
from hotelease.services.catalog_service import CatalogService
from hotelease.services.payment_service import PaymentService
from hotelease.services.report_service import ReportService
from hotelease.utils.validators import ValidationError


def test_schema_seed_and_demo_login(db):
    session = AuthService(db).login("admin", "Admin@123")
    assert session.role == "Admin"
    assert db.check_integrity() == (True, "ok")
    assert db.execute_one("SELECT COUNT(*) AS n FROM rooms")["n"] >= 10


def test_overlapping_reservation_is_rejected(db):
    actor = AuthService(db).login("admin", "Admin@123")
    existing = db.execute_one(
        "SELECT r.id AS room_id, b.check_in_date, b.check_out_date "
        "FROM bookings b JOIN rooms r ON r.id = b.room_id "
        "WHERE b.status = 'Confirmed' LIMIT 1"
    )
    assert existing is not None
    with pytest.raises(BookingConflictError):
        BookingService(db).create_reservation(
            actor,
            CustomerRepository(db).list_all()[0]["id"],
            existing["room_id"],
            existing["check_in_date"],
            existing["check_out_date"],
        )


def test_payment_updates_invoice_balance_atomically(db):
    actor = AuthService(db).login("admin", "Admin@123")
    booking = db.execute_one(
        "SELECT b.id, i.balance_due, i.amount_paid FROM bookings b JOIN invoices i ON i.booking_id=b.id "
        "WHERE i.balance_due > 30 AND b.status != 'Cancelled' LIMIT 1"
    )
    payment = PaymentService(db).record_payment(actor, booking["id"], 25, "Cash", "Counter payment")
    invoice = db.execute_one("SELECT * FROM invoices WHERE booking_id = ?", (booking["id"],))
    assert payment["status"] == "Completed"
    assert invoice["amount_paid"] == booking["amount_paid"] + 25
    assert invoice["balance_due"] == booking["balance_due"] - 25
    assert invoice["status"] == "Partial"


def test_checkin_checkout_updates_room_state(db):
    actor = AuthService(db).login("admin", "Admin@123")
    today = date.today()
    room = db.execute_one(
        "SELECT r.id FROM rooms r WHERE r.status = 'Available' AND r.room_number = '203'"
    )
    customer_id = CustomerRepository(db).list_all()[0]["id"]
    booking = BookingService(db).create_reservation(
        actor, customer_id, room["id"], today.isoformat(), (today + timedelta(days=1)).isoformat()
    )
    service = BookingService(db)
    service.check_in(actor, booking["id"])
    assert RoomRepository(db).get_by_id(room["id"])["status"] == "Occupied"
    service.check_out(actor, booking["id"])
    assert RoomRepository(db).get_by_id(room["id"])["status"] == "Cleaning"
    assert BookingRepository(db).get_by_id(booking["id"])["status"] == "Checked-Out"


def test_invoice_pdf_is_written(db, tmp_path, monkeypatch):
    from hotelease.services import report_service

    monkeypatch.setattr(report_service, "EXPORTS_DIR", tmp_path)
    invoice = db.execute_one("SELECT id FROM invoices LIMIT 1")
    path = ReportService(db).create_invoice_pdf(invoice["id"])
    assert path.is_file()
    assert path.stat().st_size > 500


def test_guest_registration_creates_login_and_profile(db):
    auth = AuthService(db)
    session = auth.register_customer(
        "Taylor Guest", "taylor.guest", "taylor@example.test", "+1 555 010 2222",
        "StrongPass9", "StrongPass9",
    )
    assert session.role == "Customer"
    assert session.customer_id is not None
    assert auth.login("taylor.guest", "StrongPass9").customer_id == session.customer_id


def test_catalog_records_and_staff_login(db):
    admin = AuthService(db).login("admin", "Admin@123")
    catalog = CatalogService(db)
    category_id = catalog.save_category(admin, {
        "name": "Test Suite", "description": "Test room category", "base_rate": "210",
        "max_occupancy": "2", "bed_type": "King bed", "area_sqft": "400", "amenities": "Wi-Fi",
    })
    room_id = catalog.save_room(admin, {
        "room_number": "T-01", "category_id": str(category_id), "floor": "2",
        "status": "Available", "rate_override": "", "notes": "",
    })
    assert RoomRepository(db).get_by_id(room_id)["category_name"] == "Test Suite"
    staff_id = catalog.save_staff(admin, {
        "employee_code": "EMP-TEST", "full_name": "Test Staff", "email": "test.staff@example.test",
        "phone": "+1 555 010 3333", "department": "Front Desk", "position": "Receptionist",
        "shift": "Morning", "salary": "40000", "hire_date": date.today().isoformat(),
        "is_active": "Active",
    })
    catalog.provision_staff_login(admin, staff_id, "test.staff", "StaffPass9")
    assert AuthService(db).login("test.staff", "StaffPass9").role == "Staff"
    with pytest.raises(ValidationError, match="assigned"):
        catalog.delete_category(admin, category_id)


def test_refund_recalculates_invoice_and_exports(db, tmp_path, monkeypatch):
    from hotelease.services import report_service

    monkeypatch.setattr(report_service, "EXPORTS_DIR", tmp_path)
    admin = AuthService(db).login("admin", "Admin@123")
    payment = db.execute_one("SELECT id, booking_id, amount FROM payments WHERE status='Completed' LIMIT 1")
    before = db.execute_one("SELECT amount_paid, balance_due FROM invoices WHERE booking_id = ?", (payment["booking_id"],))
    PaymentService(db).refund_payment(admin, payment["id"], "Test refund")
    after = db.execute_one("SELECT amount_paid, balance_due FROM invoices WHERE booking_id = ?", (payment["booking_id"],))
    assert round(before["amount_paid"] - after["amount_paid"], 2) == payment["amount"]
    assert round(after["balance_due"] - before["balance_due"], 2) == payment["amount"]
    csv_path = ReportService(db).export_bookings_csv(admin)
    assert csv_path.is_file()
    assert csv_path.stat().st_size > 100


def test_database_backup_is_integrity_checked(db, tmp_path):
    backup = db.create_backup(tmp_path)
    assert backup.is_file()
    assert DatabaseManager(backup).check_integrity() == (True, "ok")
