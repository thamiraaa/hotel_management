"""Payment processing and invoice synchronization service."""

from __future__ import annotations

from datetime import datetime

from hotelease.config import PAYMENT_METHODS
from hotelease.database.connection import DatabaseManager
from hotelease.database.repositories import BookingRepository, InvoiceRepository, NotificationRepository, PaymentRepository
from hotelease.services.auth_service import AuthService, UserSession
from hotelease.utils.logger import record_activity
from hotelease.utils.validators import ValidationError, validate_positive_float


class PaymentService:
    """Handles payments, refunds, and atomic invoice status recalculation."""

    def __init__(self, db: DatabaseManager) -> None:
        self.db = db
        self.payments = PaymentRepository(db)
        self.invoices = InvoiceRepository(db)
        self.bookings = BookingRepository(db)
        self.notifications = NotificationRepository(db)

    def record_payment(
        self,
        actor: UserSession,
        booking_id: int,
        amount: float,
        payment_method: str,
        note: str = "",
    ) -> dict:
        booking = self.bookings.get_by_id(booking_id)
        if not booking:
            raise ValidationError("Booking not found.")
        if actor.role == "Customer" and booking["customer_id"] != actor.customer_id:
            raise ValidationError("You can only pay for your own bookings.")
        if actor.role != "Customer":
            AuthService.require_roles(actor, ("Admin", "Staff"))
        if booking["status"] == "Cancelled":
            raise ValidationError("Cannot accept payment for a cancelled booking.")
        if payment_method not in PAYMENT_METHODS:
            raise ValidationError(f"Unsupported payment method '{payment_method}'.")

        amt = validate_positive_float(amount, "Payment amount", allow_zero=False)

        with self.db.transaction(immediate=True) as conn:
            inv = conn.execute("SELECT * FROM invoices WHERE booking_id = ?;", (booking_id,)).fetchone()
            if not inv:
                raise ValidationError("Invoice record missing for this booking.")

            current_due = float(inv["balance_due"])
            if current_due <= 0:
                raise ValidationError("This invoice is already paid in full.")
            if amt > current_due + 0.01:
                raise ValidationError(f"Payment exceeds remaining balance due (${current_due:.2f}).")

            seq_row = conn.execute("SELECT COALESCE(MAX(id), 0) + 1 AS next_id FROM payments;").fetchone()
            pay_ref = f"PAY-{datetime.now().year}-{int(seq_row['next_id']):04d}"

            cur = conn.execute(
                """
                INSERT INTO payments (payment_ref, booking_id, amount, payment_method, status, transaction_note, processed_by)
                VALUES (?, ?, ?, ?, 'Completed', ?, ?);
                """,
                (pay_ref, booking_id, amt, payment_method, (note or "").strip(), actor.user_id),
            )
            payment_id = cur.lastrowid

            new_paid = round(float(inv["amount_paid"]) + amt, 2)
            new_balance = round(max(0.0, float(inv["total_amount"]) - new_paid), 2)
            new_status = "Paid" if new_balance == 0 else "Partial"
            conn.execute(
                """
                UPDATE invoices
                SET amount_paid = ?, balance_due = ?, status = ?
                WHERE id = ?;
                """,
                (new_paid, new_balance, new_status, inv["id"]),
            )

        self.notifications.create(
            title="Payment Received",
            message=f"{pay_ref} (${amt:.2f} via {payment_method}) recorded for {booking['booking_ref']}.",
            category="success",
            target_role="Admin",
        )
        record_activity(
            self.db,
            action="Payment Recorded",
            module="Payments",
            details=f"{pay_ref}: ${amt:.2f} ({payment_method}) for {booking['booking_ref']}.",
            user_id=actor.user_id,
            username=actor.username,
            role=actor.role,
        )
        return self.db.execute_one("SELECT * FROM payments WHERE id = ?;", (payment_id,))  # type: ignore[return-value]

    def refund_payment(self, actor: UserSession, payment_id: int, reason: str = "") -> None:
        AuthService.require_roles(actor, ("Admin",))
        with self.db.transaction(immediate=True) as conn:
            pay = conn.execute("SELECT * FROM payments WHERE id = ?;", (payment_id,)).fetchone()
            if not pay:
                raise ValidationError("Payment record not found.")
            if pay["status"] == "Refunded":
                raise ValidationError("Payment has already been refunded.")

            note = f"{pay['transaction_note']} | Refunded: {reason}".strip(" |")
            conn.execute(
                "UPDATE payments SET status = 'Refunded', transaction_note = ? WHERE id = ?;",
                (note, payment_id),
            )

            inv = conn.execute("SELECT * FROM invoices WHERE booking_id = ?;", (pay["booking_id"],)).fetchone()
            if inv:
                total_paid_row = conn.execute(
                    "SELECT COALESCE(SUM(amount), 0) AS paid FROM payments WHERE booking_id = ? AND status = 'Completed';",
                    (pay["booking_id"],),
                ).fetchone()
                paid = round(float(total_paid_row["paid"]), 2)
                bal = round(max(0.0, float(inv["total_amount"]) - paid), 2)
                status = "Refunded" if paid == 0 else ("Paid" if bal == 0 else "Partial")
                conn.execute(
                    "UPDATE invoices SET amount_paid = ?, balance_due = ?, status = ? WHERE id = ?;",
                    (paid, bal, status, inv["id"]),
                )

        record_activity(
            self.db,
            action="Payment Refunded",
            module="Payments",
            details=f"Refunded payment ID {payment_id}. {reason}".strip(),
            user_id=actor.user_id,
            username=actor.username,
            role=actor.role,
        )
