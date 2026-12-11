"""Reservation, availability, check-in, check-out, and booking lifecycle service."""

from __future__ import annotations

from datetime import datetime
from typing import Optional

from hotelease.database.connection import DatabaseManager
from hotelease.database.repositories import (
    BookingRepository,
    CustomerRepository,
    NotificationRepository,
    RoomRepository,
    SettingsRepository,
)
from hotelease.services.auth_service import AuthService, UserSession
from hotelease.utils.logger import record_activity
from hotelease.utils.validators import (
    ValidationError,
    validate_date_range,
    validate_positive_float,
    validate_positive_int,
)


class BookingConflictError(ValidationError):
    """Raised when a room already has an overlapping reservation."""


class BookingService:
    """Manages reservations, duplicate/overlap prevention, check-in/out, and invoices."""

    def __init__(self, db: DatabaseManager) -> None:
        self.db = db
        self.bookings = BookingRepository(db)
        self.rooms = RoomRepository(db)
        self.customers = CustomerRepository(db)
        self.settings = SettingsRepository(db)
        self.notifications = NotificationRepository(db)

    def calculate_quote(
        self,
        room_id: int,
        check_in_date: str,
        check_out_date: str,
        discount_amount: float = 0.0,
    ) -> dict:
        ci, co = validate_date_range(check_in_date, check_out_date)
        room = self.rooms.get_by_id(room_id)
        if not room:
            raise ValidationError("Selected room was not found.")
        nights = (co - ci).days
        nightly_rate = float(room["effective_rate"])
        subtotal = round(nightly_rate * nights, 2)
        tax_rate = float(self.settings.get("tax_rate", "12.0"))
        tax_amount = round(subtotal * (tax_rate / 100.0), 2)
        discount = validate_positive_float(discount_amount, "Discount", allow_zero=True)
        if discount > subtotal + tax_amount:
            raise ValidationError("Discount cannot exceed subtotal plus tax.")
        total = round(subtotal + tax_amount - discount, 2)
        return {
            "nights": nights,
            "nightly_rate": nightly_rate,
            "subtotal": subtotal,
            "tax_rate": tax_rate,
            "tax_amount": tax_amount,
            "discount_amount": discount,
            "total_amount": total,
        }

    def create_reservation(
        self,
        actor: UserSession,
        customer_id: int,
        room_id: int,
        check_in_date: str,
        check_out_date: str,
        guests_count: int = 1,
        discount_amount: float = 0.0,
        special_requests: str = "",
        initial_status: str = "Confirmed",
    ) -> dict:
        if actor.role == "Customer":
            if actor.customer_id != customer_id:
                raise ValidationError("Customers may only book reservations for their own account.")
            discount_amount = 0.0
            initial_status = "Confirmed"
        else:
            AuthService.require_roles(actor, ("Admin", "Staff"))

        if initial_status not in ("Pending", "Confirmed"):
            raise ValidationError("New bookings must start as Pending or Confirmed.")

        ci, co = validate_date_range(check_in_date, check_out_date)
        guests = validate_positive_int(guests_count, "Guests count", 1, 12)
        customer = self.customers.get_by_id(customer_id)
        if not customer:
            raise ValidationError("Selected guest was not found.")

        room = self.rooms.get_by_id(room_id)
        if not room:
            raise ValidationError("Selected room was not found.")
        if room["status"] == "Maintenance":
            raise ValidationError(f"Room {room['room_number']} is currently under maintenance.")
        if guests > int(room["max_occupancy"]):
            raise ValidationError(
                f"Room {room['room_number']} supports at most {room['max_occupancy']} guest(s)."
            )

        quote = self.calculate_quote(room_id, ci.isoformat(), co.isoformat(), discount_amount)
        prefix = self.settings.get("booking_prefix", "BK")
        inv_prefix = self.settings.get("invoice_prefix", "INV")

        with self.db.transaction(immediate=True) as conn:
            # Atomic duplicate/overlap prevention under IMMEDIATE write lock
            if self.bookings.has_overlap(room_id, ci.isoformat(), co.isoformat(), conn=conn):
                raise BookingConflictError(
                    f"Room {room['room_number']} is already booked between {ci.isoformat()} and {co.isoformat()}."
                )

            seq_row = conn.execute("SELECT COALESCE(MAX(id), 0) + 1 AS next_id FROM bookings;").fetchone()
            next_id = int(seq_row["next_id"])
            booking_ref = f"{prefix}-{datetime.now().year}-{next_id:04d}"

            cur = conn.execute(
                """
                INSERT INTO bookings (
                    booking_ref, customer_id, room_id, check_in_date, check_out_date,
                    guests_count, status, nightly_rate, subtotal, tax_amount,
                    discount_amount, total_amount, special_requests, created_by
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
                """,
                (
                    booking_ref,
                    customer_id,
                    room_id,
                    ci.isoformat(),
                    co.isoformat(),
                    guests,
                    initial_status,
                    quote["nightly_rate"],
                    quote["subtotal"],
                    quote["tax_amount"],
                    quote["discount_amount"],
                    quote["total_amount"],
                    (special_requests or "").strip(),
                    actor.user_id,
                ),
            )
            booking_id = cur.lastrowid

            inv_seq = conn.execute("SELECT COALESCE(MAX(id), 0) + 1 AS next_id FROM invoices;").fetchone()
            invoice_number = f"{inv_prefix}-{datetime.now().year}-{int(inv_seq['next_id']):04d}"
            conn.execute(
                """
                INSERT INTO invoices (
                    invoice_number, booking_id, customer_id, subtotal, tax_rate,
                    tax_amount, discount_amount, total_amount, amount_paid,
                    balance_due, status, due_date, notes
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 'Unpaid', ?, ?);
                """,
                (
                    invoice_number,
                    booking_id,
                    customer_id,
                    quote["subtotal"],
                    quote["tax_rate"],
                    quote["tax_amount"],
                    quote["discount_amount"],
                    quote["total_amount"],
                    quote["total_amount"],
                    ci.isoformat(),
                    f"Invoice for reservation {booking_ref}",
                ),
            )

        self.notifications.create(
            title="New Reservation Confirmed",
            message=f"{booking_ref} booked for {customer['full_name']} in Room {room['room_number']} ({ci.isoformat()} to {co.isoformat()}).",
            category="success",
            target_role="Staff",
        )
        if customer.get("user_id"):
            self.notifications.create(
                title="Reservation Confirmed",
                message=f"Your booking {booking_ref} for Room {room['room_number']} is {initial_status}.",
                category="success",
                user_id=customer["user_id"],
                target_role="Customer",
            )
        record_activity(
            self.db,
            action="Reservation Created",
            module="Bookings",
            details=f"Created {booking_ref} for Room {room['room_number']} (${quote['total_amount']:.2f}).",
            user_id=actor.user_id,
            username=actor.username,
            role=actor.role,
        )
        return self.bookings.get_by_id(booking_id)  # type: ignore[return-value]

    def update_booking_dates_or_notes(
        self,
        actor: UserSession,
        booking_id: int,
        check_in_date: str,
        check_out_date: str,
        guests_count: int,
        special_requests: str,
    ) -> dict:
        AuthService.require_roles(actor, ("Admin", "Staff"))
        booking = self.bookings.get_by_id(booking_id)
        if not booking:
            raise ValidationError("Booking not found.")
        if booking["status"] in ("Checked-Out", "Cancelled"):
            raise ValidationError("Cannot modify a completed or cancelled booking.")

        ci, co = validate_date_range(check_in_date, check_out_date)
        guests = validate_positive_int(guests_count, "Guests count", 1, 12)
        quote = self.calculate_quote(
            booking["room_id"], ci.isoformat(), co.isoformat(), booking["discount_amount"]
        )

        with self.db.transaction(immediate=True) as conn:
            if self.bookings.has_overlap(
                booking["room_id"], ci.isoformat(), co.isoformat(), exclude_booking_id=booking_id, conn=conn
            ):
                raise BookingConflictError("Updated dates conflict with another booking on this room.")

            conn.execute(
                """
                UPDATE bookings
                SET check_in_date = ?, check_out_date = ?, guests_count = ?,
                    nightly_rate = ?, subtotal = ?, tax_amount = ?, total_amount = ?, special_requests = ?,
                    updated_at = datetime('now')
                WHERE id = ?;
                """,
                (
                    ci.isoformat(),
                    co.isoformat(),
                    guests,
                    quote["nightly_rate"],
                    quote["subtotal"],
                    quote["tax_amount"],
                    quote["total_amount"],
                    (special_requests or "").strip(),
                    booking_id,
                ),
            )
            inv = conn.execute("SELECT id, amount_paid FROM invoices WHERE booking_id = ?;", (booking_id,)).fetchone()
            if inv:
                paid = float(inv["amount_paid"])
                bal = round(max(0.0, quote["total_amount"] - paid), 2)
                inv_status = "Paid" if bal == 0 else ("Partial" if paid > 0 else "Unpaid")
                conn.execute(
                    """
                    UPDATE invoices
                    SET subtotal = ?, tax_rate = ?, tax_amount = ?, total_amount = ?,
                        balance_due = ?, status = ?
                    WHERE id = ?;
                    """,
                    (
                        quote["subtotal"],
                        quote["tax_rate"],
                        quote["tax_amount"],
                        quote["total_amount"],
                        bal,
                        inv_status,
                        inv["id"],
                    ),
                )

        record_activity(
            self.db,
            action="Booking Updated",
            module="Bookings",
            details=f"Updated {booking['booking_ref']} dates to {ci.isoformat()} - {co.isoformat()}.",
            user_id=actor.user_id,
            username=actor.username,
            role=actor.role,
        )
        return self.bookings.get_by_id(booking_id)  # type: ignore[return-value]

    def confirm_booking(self, actor: UserSession, booking_id: int) -> dict:
        AuthService.require_roles(actor, ("Admin", "Staff"))
        booking = self.bookings.get_by_id(booking_id)
        if not booking:
            raise ValidationError("Booking not found.")
        if booking["status"] != "Pending":
            raise ValidationError("Only Pending bookings can be confirmed.")
        self.db.execute_write(
            "UPDATE bookings SET status = 'Confirmed', updated_at = datetime('now') WHERE id = ?;",
            (booking_id,),
        )
        record_activity(
            self.db,
            action="Booking Confirmed",
            module="Bookings",
            details=f"Confirmed {booking['booking_ref']}.",
            user_id=actor.user_id,
            username=actor.username,
            role=actor.role,
        )
        return self.bookings.get_by_id(booking_id)  # type: ignore[return-value]

    def check_in(self, actor: UserSession, booking_id: int) -> dict:
        AuthService.require_roles(actor, ("Admin", "Staff"))
        booking = self.bookings.get_by_id(booking_id)
        if not booking:
            raise ValidationError("Booking not found.")
        if booking["status"] not in ("Confirmed", "Pending"):
            raise ValidationError(f"Cannot check in a booking with status '{booking['status']}'.")

        room = self.rooms.get_by_id(booking["room_id"])
        if room and room["status"] in ("Occupied", "Maintenance"):
            raise ValidationError(f"Room {room['room_number']} is currently '{room['status']}' and cannot be checked in.")

        with self.db.transaction(immediate=True) as conn:
            conn.execute(
                """
                UPDATE bookings
                SET status = 'Checked-In', actual_check_in = datetime('now'), updated_at = datetime('now')
                WHERE id = ?;
                """,
                (booking_id,),
            )
            self.rooms.update_status(booking["room_id"], "Occupied", conn=conn)

        self.notifications.create(
            title="Guest Checked In",
            message=f"{booking['customer_name']} checked into Room {booking['room_number']} ({booking['booking_ref']}).",
            category="info",
            target_role="Admin",
        )
        record_activity(
            self.db,
            action="Guest Check-In",
            module="Check-In",
            details=f"Checked in {booking['booking_ref']} (Room {booking['room_number']}).",
            user_id=actor.user_id,
            username=actor.username,
            role=actor.role,
        )
        return self.bookings.get_by_id(booking_id)  # type: ignore[return-value]

    def check_out(self, actor: UserSession, booking_id: int, mark_room_cleaning: bool = True) -> dict:
        AuthService.require_roles(actor, ("Admin", "Staff"))
        booking = self.bookings.get_by_id(booking_id)
        if not booking:
            raise ValidationError("Booking not found.")
        if booking["status"] != "Checked-In":
            raise ValidationError("Only Checked-In bookings can be checked out.")

        next_room_status = "Cleaning" if mark_room_cleaning else "Available"
        with self.db.transaction(immediate=True) as conn:
            conn.execute(
                """
                UPDATE bookings
                SET status = 'Checked-Out', actual_check_out = datetime('now'), updated_at = datetime('now')
                WHERE id = ?;
                """,
                (booking_id,),
            )
            self.rooms.update_status(booking["room_id"], next_room_status, conn=conn)

        self.notifications.create(
            title="Guest Checked Out",
            message=f"Room {booking['room_number']} checked out ({booking['booking_ref']}). Status set to {next_room_status}.",
            category="info",
            target_role="Staff",
        )
        record_activity(
            self.db,
            action="Guest Check-Out",
            module="Check-Out",
            details=f"Checked out {booking['booking_ref']}. Room {booking['room_number']} -> {next_room_status}.",
            user_id=actor.user_id,
            username=actor.username,
            role=actor.role,
        )
        return self.bookings.get_by_id(booking_id)  # type: ignore[return-value]

    def cancel_booking(self, actor: UserSession, booking_id: int, reason: str = "") -> dict:
        booking = self.bookings.get_by_id(booking_id)
        if not booking:
            raise ValidationError("Booking not found.")
        if actor.role == "Customer" and booking["customer_id"] != actor.customer_id:
            raise ValidationError("You can only cancel your own reservations.")
        if actor.role != "Customer":
            AuthService.require_roles(actor, ("Admin", "Staff"))
        if booking["status"] in ("Checked-In", "Checked-Out", "Cancelled"):
            raise ValidationError(f"Cannot cancel a booking that is already '{booking['status']}'.")

        with self.db.transaction(immediate=True) as conn:
            notes = booking.get("special_requests", "")
            if reason:
                notes = f"{notes} | Cancel reason: {reason}".strip(" |")
            conn.execute(
                """
                UPDATE bookings
                SET status = 'Cancelled', special_requests = ?, updated_at = datetime('now')
                WHERE id = ?;
                """,
                (notes, booking_id),
            )
            conn.execute(
                "UPDATE invoices SET status = 'Refunded', balance_due = 0 WHERE booking_id = ? AND amount_paid = 0;",
                (booking_id,),
            )

        record_activity(
            self.db,
            action="Booking Cancelled",
            module="Bookings",
            details=f"Cancelled {booking['booking_ref']}. {reason}".strip(),
            user_id=actor.user_id,
            username=actor.username,
            role=actor.role,
        )
        return self.bookings.get_by_id(booking_id)  # type: ignore[return-value]
