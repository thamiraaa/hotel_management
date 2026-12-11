"""Parameterized CRUD repositories for all HotelEase database entities."""

from __future__ import annotations

import sqlite3
from typing import Any, Optional

from hotelease.database.connection import DatabaseManager
from hotelease.utils.validators import ValidationError, sanitize_search


class UserRepository:
    def __init__(self, db: DatabaseManager) -> None:
        self.db = db

    def get_by_id(self, user_id: int) -> Optional[dict]:
        return self.db.execute_one("SELECT * FROM users WHERE id = ?;", (user_id,))

    def get_by_username_or_email(self, identifier: str) -> Optional[dict]:
        ident = (identifier or "").strip()
        return self.db.execute_one(
            "SELECT * FROM users WHERE username = ? OR email = ?;",
            (ident, ident.lower()),
        )

    def create(
        self,
        username: str,
        email: str,
        password_hash: str,
        role: str,
        full_name: str,
        phone: str = "",
        conn: Optional[sqlite3.Connection] = None,
    ) -> int:
        sql = """
            INSERT INTO users (username, email, password_hash, role, full_name, phone)
            VALUES (?, ?, ?, ?, ?, ?);
        """
        params = (username, email.lower(), password_hash, role, full_name, phone)
        if conn is not None:
            return conn.execute(sql, params).lastrowid
        return self.db.execute_write(sql, params)

    def update_last_login(self, user_id: int) -> None:
        self.db.execute_write(
            "UPDATE users SET last_login = datetime('now') WHERE id = ?;",
            (user_id,),
        )

    def update_password(self, user_id: int, password_hash: str) -> None:
        self.db.execute_write(
            "UPDATE users SET password_hash = ? WHERE id = ?;",
            (password_hash, user_id),
        )

    def list_all(self, role: Optional[str] = None) -> list[dict]:
        if role:
            return self.db.execute_query(
                "SELECT id, username, email, role, full_name, phone, is_active, created_at, last_login "
                "FROM users WHERE role = ? ORDER BY id DESC;",
                (role,),
            )
        return self.db.execute_query(
            "SELECT id, username, email, role, full_name, phone, is_active, created_at, last_login "
            "FROM users ORDER BY id DESC;"
        )


class CustomerRepository:
    def __init__(self, db: DatabaseManager) -> None:
        self.db = db

    def list_all(self, search: str = "") -> list[dict]:
        q = sanitize_search(search)
        if q:
            like = f"%{q}%"
            return self.db.execute_query(
                """
                SELECT c.*,
                       COUNT(b.id) AS total_bookings,
                       COALESCE(SUM(CASE WHEN b.status != 'Cancelled' THEN b.total_amount ELSE 0 END), 0) AS total_spent
                FROM customers c
                LEFT JOIN bookings b ON b.customer_id = c.id
                WHERE c.full_name LIKE ? OR c.email LIKE ? OR c.phone LIKE ? OR c.vip_tier LIKE ?
                GROUP BY c.id
                ORDER BY c.id DESC;
                """,
                (like, like, like, like),
            )
        return self.db.execute_query(
            """
            SELECT c.*,
                   COUNT(b.id) AS total_bookings,
                   COALESCE(SUM(CASE WHEN b.status != 'Cancelled' THEN b.total_amount ELSE 0 END), 0) AS total_spent
            FROM customers c
            LEFT JOIN bookings b ON b.customer_id = c.id
            GROUP BY c.id
            ORDER BY c.id DESC;
            """
        )

    def get_by_id(self, customer_id: int) -> Optional[dict]:
        return self.db.execute_one("SELECT * FROM customers WHERE id = ?;", (customer_id,))

    def get_by_user_id(self, user_id: int) -> Optional[dict]:
        return self.db.execute_one("SELECT * FROM customers WHERE user_id = ?;", (user_id,))

    def get_by_email(self, email: str) -> Optional[dict]:
        return self.db.execute_one("SELECT * FROM customers WHERE email = ?;", (email.lower(),))

    def create(
        self,
        full_name: str,
        email: str,
        phone: str,
        address: str = "",
        id_number: str = "",
        nationality: str = "",
        vip_tier: str = "Standard",
        notes: str = "",
        user_id: Optional[int] = None,
        conn: Optional[sqlite3.Connection] = None,
    ) -> int:
        sql = """
            INSERT INTO customers (user_id, full_name, email, phone, address, id_number, nationality, vip_tier, notes)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);
        """
        params = (user_id, full_name, email.lower(), phone, address, id_number, nationality, vip_tier, notes)
        if conn is not None:
            return conn.execute(sql, params).lastrowid
        return self.db.execute_write(sql, params)

    def update(
        self,
        customer_id: int,
        full_name: str,
        email: str,
        phone: str,
        address: str = "",
        id_number: str = "",
        nationality: str = "",
        vip_tier: str = "Standard",
        notes: str = "",
    ) -> None:
        self.db.execute_write(
            """
            UPDATE customers
            SET full_name = ?, email = ?, phone = ?, address = ?, id_number = ?,
                nationality = ?, vip_tier = ?, notes = ?
            WHERE id = ?;
            """,
            (full_name, email.lower(), phone, address, id_number, nationality, vip_tier, notes, customer_id),
        )

    def delete(self, customer_id: int) -> None:
        existing = self.db.execute_one(
            "SELECT COUNT(*) AS cnt FROM bookings WHERE customer_id = ?;", (customer_id,)
        )
        if existing and existing["cnt"] > 0:
            raise ValidationError("Cannot delete a guest who has existing bookings.")
        self.db.execute_write("DELETE FROM customers WHERE id = ?;", (customer_id,))


class StaffRepository:
    def __init__(self, db: DatabaseManager) -> None:
        self.db = db

    def list_all(self, search: str = "") -> list[dict]:
        q = sanitize_search(search)
        if q:
            like = f"%{q}%"
            return self.db.execute_query(
                """
                SELECT * FROM staff
                WHERE full_name LIKE ? OR email LIKE ? OR employee_code LIKE ?
                      OR department LIKE ? OR position LIKE ?
                ORDER BY id DESC;
                """,
                (like, like, like, like, like),
            )
        return self.db.execute_query("SELECT * FROM staff ORDER BY id DESC;")

    def get_by_id(self, staff_id: int) -> Optional[dict]:
        return self.db.execute_one("SELECT * FROM staff WHERE id = ?;", (staff_id,))

    def create(
        self,
        employee_code: str,
        full_name: str,
        email: str,
        phone: str,
        department: str,
        position: str,
        shift: str,
        salary: float,
        hire_date: str,
        is_active: int = 1,
        user_id: Optional[int] = None,
    ) -> int:
        return self.db.execute_write(
            """
            INSERT INTO staff (user_id, employee_code, full_name, email, phone, department, position, shift, salary, hire_date, is_active)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
            """,
            (user_id, employee_code, full_name, email.lower(), phone, department, position, shift, salary, hire_date, is_active),
        )

    def update(
        self,
        staff_id: int,
        employee_code: str,
        full_name: str,
        email: str,
        phone: str,
        department: str,
        position: str,
        shift: str,
        salary: float,
        hire_date: str,
        is_active: int = 1,
    ) -> None:
        self.db.execute_write(
            """
            UPDATE staff
            SET employee_code = ?, full_name = ?, email = ?, phone = ?, department = ?,
                position = ?, shift = ?, salary = ?, hire_date = ?, is_active = ?
            WHERE id = ?;
            """,
            (employee_code, full_name, email.lower(), phone, department, position, shift, salary, hire_date, is_active, staff_id),
        )

    def delete(self, staff_id: int) -> None:
        self.db.execute_write("DELETE FROM staff WHERE id = ?;", (staff_id,))


class RoomCategoryRepository:
    def __init__(self, db: DatabaseManager) -> None:
        self.db = db

    def list_all(self) -> list[dict]:
        return self.db.execute_query(
            """
            SELECT rc.*, COUNT(r.id) AS room_count
            FROM room_categories rc
            LEFT JOIN rooms r ON r.category_id = rc.id
            GROUP BY rc.id
            ORDER BY rc.base_rate ASC;
            """
        )

    def get_by_id(self, category_id: int) -> Optional[dict]:
        return self.db.execute_one("SELECT * FROM room_categories WHERE id = ?;", (category_id,))

    def create(
        self,
        name: str,
        description: str,
        base_rate: float,
        max_occupancy: int,
        bed_type: str,
        area_sqft: int,
        amenities: str,
    ) -> int:
        return self.db.execute_write(
            """
            INSERT INTO room_categories (name, description, base_rate, max_occupancy, bed_type, area_sqft, amenities)
            VALUES (?, ?, ?, ?, ?, ?, ?);
            """,
            (name, description, base_rate, max_occupancy, bed_type, area_sqft, amenities),
        )

    def update(
        self,
        category_id: int,
        name: str,
        description: str,
        base_rate: float,
        max_occupancy: int,
        bed_type: str,
        area_sqft: int,
        amenities: str,
    ) -> None:
        self.db.execute_write(
            """
            UPDATE room_categories
            SET name = ?, description = ?, base_rate = ?, max_occupancy = ?,
                bed_type = ?, area_sqft = ?, amenities = ?
            WHERE id = ?;
            """,
            (name, description, base_rate, max_occupancy, bed_type, area_sqft, amenities, category_id),
        )

    def delete(self, category_id: int) -> None:
        used = self.db.execute_one(
            "SELECT COUNT(*) AS cnt FROM rooms WHERE category_id = ?;", (category_id,)
        )
        if used and used["cnt"] > 0:
            raise ValidationError("Cannot delete a category that has rooms assigned to it.")
        self.db.execute_write("DELETE FROM room_categories WHERE id = ?;", (category_id,))


class RoomRepository:
    def __init__(self, db: DatabaseManager) -> None:
        self.db = db

    def list_all(self, search: str = "", status_filter: str = "All", category_id: Optional[int] = None) -> list[dict]:
        clauses = ["1=1"]
        params: list[Any] = []
        q = sanitize_search(search)
        if q:
            like = f"%{q}%"
            clauses.append("(r.room_number LIKE ? OR rc.name LIKE ? OR r.notes LIKE ?)")
            params.extend([like, like, like])
        if status_filter and status_filter != "All":
            clauses.append("r.status = ?")
            params.append(status_filter)
        if category_id:
            clauses.append("r.category_id = ?")
            params.append(category_id)
        sql = f"""
            SELECT r.*,
                   rc.name AS category_name,
                   rc.base_rate,
                   rc.max_occupancy,
                   rc.bed_type,
                   rc.area_sqft,
                   rc.amenities,
                   COALESCE(r.rate_override, rc.base_rate) AS effective_rate
            FROM rooms r
            JOIN room_categories rc ON rc.id = r.category_id
            WHERE {' AND '.join(clauses)}
            ORDER BY r.floor ASC, r.room_number ASC;
        """
        return self.db.execute_query(sql, tuple(params))

    def get_by_id(self, room_id: int) -> Optional[dict]:
        return self.db.execute_one(
            """
            SELECT r.*,
                   rc.name AS category_name,
                   rc.base_rate,
                   rc.max_occupancy,
                   rc.bed_type,
                   rc.amenities,
                   COALESCE(r.rate_override, rc.base_rate) AS effective_rate
            FROM rooms r
            JOIN room_categories rc ON rc.id = r.category_id
            WHERE r.id = ?;
            """,
            (room_id,),
        )

    def create(
        self,
        room_number: str,
        category_id: int,
        floor: int,
        status: str = "Available",
        rate_override: Optional[float] = None,
        notes: str = "",
    ) -> int:
        return self.db.execute_write(
            """
            INSERT INTO rooms (room_number, category_id, floor, status, rate_override, notes)
            VALUES (?, ?, ?, ?, ?, ?);
            """,
            (room_number, category_id, floor, status, rate_override, notes),
        )

    def update(
        self,
        room_id: int,
        room_number: str,
        category_id: int,
        floor: int,
        status: str,
        rate_override: Optional[float] = None,
        notes: str = "",
    ) -> None:
        self.db.execute_write(
            """
            UPDATE rooms
            SET room_number = ?, category_id = ?, floor = ?, status = ?, rate_override = ?, notes = ?
            WHERE id = ?;
            """,
            (room_number, category_id, floor, status, rate_override, notes, room_id),
        )

    def update_status(self, room_id: int, status: str, conn: Optional[sqlite3.Connection] = None) -> None:
        sql = "UPDATE rooms SET status = ? WHERE id = ?;"
        if conn is not None:
            conn.execute(sql, (status, room_id))
        else:
            self.db.execute_write(sql, (status, room_id))

    def delete(self, room_id: int) -> None:
        used = self.db.execute_one("SELECT COUNT(*) AS cnt FROM bookings WHERE room_id = ?;", (room_id,))
        if used and used["cnt"] > 0:
            raise ValidationError("Cannot delete a room with existing booking records.")
        self.db.execute_write("DELETE FROM rooms WHERE id = ?;", (room_id,))

    def find_available_rooms(
        self,
        check_in_date: str,
        check_out_date: str,
        category_id: Optional[int] = None,
        min_occupancy: int = 1,
    ) -> list[dict]:
        """Return rooms not in Maintenance and without overlapping active bookings."""
        clauses = [
            "r.status != 'Maintenance'",
            "rc.max_occupancy >= ?",
            """
            NOT EXISTS (
                SELECT 1 FROM bookings b
                WHERE b.room_id = r.id
                  AND b.status IN ('Pending', 'Confirmed', 'Checked-In')
                  AND b.check_in_date < ?
                  AND b.check_out_date > ?
            )
            """,
        ]
        params: list[Any] = [min_occupancy, check_out_date, check_in_date]
        if category_id:
            clauses.append("r.category_id = ?")
            params.append(category_id)
        sql = f"""
            SELECT r.*,
                   rc.name AS category_name,
                   rc.base_rate,
                   rc.max_occupancy,
                   rc.bed_type,
                   rc.amenities,
                   COALESCE(r.rate_override, rc.base_rate) AS effective_rate
            FROM rooms r
            JOIN room_categories rc ON rc.id = r.category_id
            WHERE {' AND '.join(clauses)}
            ORDER BY effective_rate ASC, r.room_number ASC;
        """
        return self.db.execute_query(sql, tuple(params))


class BookingRepository:
    def __init__(self, db: DatabaseManager) -> None:
        self.db = db

    def list_all(
        self,
        search: str = "",
        status_filter: str = "All",
        customer_id: Optional[int] = None,
        history_only: bool = False,
    ) -> list[dict]:
        clauses = ["1=1"]
        params: list[Any] = []
        q = sanitize_search(search)
        if q:
            like = f"%{q}%"
            clauses.append("(b.booking_ref LIKE ? OR c.full_name LIKE ? OR r.room_number LIKE ?)")
            params.extend([like, like, like])
        if status_filter and status_filter != "All":
            clauses.append("b.status = ?")
            params.append(status_filter)
        if customer_id is not None:
            clauses.append("b.customer_id = ?")
            params.append(customer_id)
        if history_only:
            clauses.append("b.status IN ('Checked-Out', 'Cancelled')")
        sql = f"""
            SELECT b.*,
                   c.full_name AS customer_name,
                   c.email AS customer_email,
                   c.phone AS customer_phone,
                   r.room_number,
                   r.floor,
                   rc.name AS category_name,
                   COALESCE(i.amount_paid, 0) AS amount_paid,
                   COALESCE(i.balance_due, b.total_amount) AS balance_due,
                   COALESCE(i.status, 'Unpaid') AS payment_status
            FROM bookings b
            JOIN customers c ON c.id = b.customer_id
            JOIN rooms r ON r.id = b.room_id
            JOIN room_categories rc ON rc.id = r.category_id
            LEFT JOIN invoices i ON i.booking_id = b.id
            WHERE {' AND '.join(clauses)}
            ORDER BY b.created_at DESC, b.id DESC;
        """
        return self.db.execute_query(sql, tuple(params))

    def get_by_id(self, booking_id: int) -> Optional[dict]:
        return self.db.execute_one(
            """
            SELECT b.*,
                   c.full_name AS customer_name,
                   c.email AS customer_email,
                   c.phone AS customer_phone,
                   c.address AS customer_address,
                   r.room_number,
                   r.floor,
                   rc.name AS category_name,
                   COALESCE(i.amount_paid, 0) AS amount_paid,
                   COALESCE(i.balance_due, b.total_amount) AS balance_due,
                   COALESCE(i.status, 'Unpaid') AS payment_status,
                   i.invoice_number
            FROM bookings b
            JOIN customers c ON c.id = b.customer_id
            JOIN rooms r ON r.id = b.room_id
            JOIN room_categories rc ON rc.id = r.category_id
            LEFT JOIN invoices i ON i.booking_id = b.id
            WHERE b.id = ?;
            """,
            (booking_id,),
        )

    def has_overlap(
        self,
        room_id: int,
        check_in_date: str,
        check_out_date: str,
        exclude_booking_id: Optional[int] = None,
        conn: Optional[sqlite3.Connection] = None,
    ) -> bool:
        sql = """
            SELECT COUNT(*) AS cnt
            FROM bookings
            WHERE room_id = ?
              AND status IN ('Pending', 'Confirmed', 'Checked-In')
              AND check_in_date < ?
              AND check_out_date > ?
        """
        params: list[Any] = [room_id, check_out_date, check_in_date]
        if exclude_booking_id is not None:
            sql += " AND id != ?"
            params.append(exclude_booking_id)
        if conn is not None:
            row = conn.execute(sql, tuple(params)).fetchone()
            return bool(row and row["cnt"] > 0)
        row_dict = self.db.execute_one(sql, tuple(params))
        return bool(row_dict and row_dict["cnt"] > 0)


class PaymentRepository:
    def __init__(self, db: DatabaseManager) -> None:
        self.db = db

    def list_all(self, search: str = "", customer_id: Optional[int] = None) -> list[dict]:
        clauses = ["1=1"]
        params: list[Any] = []
        q = sanitize_search(search)
        if q:
            like = f"%{q}%"
            clauses.append("(p.payment_ref LIKE ? OR b.booking_ref LIKE ? OR c.full_name LIKE ?)")
            params.extend([like, like, like])
        if customer_id is not None:
            clauses.append("b.customer_id = ?")
            params.append(customer_id)
        sql = f"""
            SELECT p.*,
                   b.booking_ref,
                   b.total_amount AS booking_total,
                   c.full_name AS customer_name,
                   r.room_number
            FROM payments p
            JOIN bookings b ON b.id = p.booking_id
            JOIN customers c ON c.id = b.customer_id
            JOIN rooms r ON r.id = b.room_id
            WHERE {' AND '.join(clauses)}
            ORDER BY p.payment_date DESC, p.id DESC;
        """
        return self.db.execute_query(sql, tuple(params))

    def get_by_booking(self, booking_id: int) -> list[dict]:
        return self.db.execute_query(
            "SELECT * FROM payments WHERE booking_id = ? ORDER BY payment_date DESC;",
            (booking_id,),
        )


class InvoiceRepository:
    def __init__(self, db: DatabaseManager) -> None:
        self.db = db

    def list_all(self, search: str = "", customer_id: Optional[int] = None) -> list[dict]:
        clauses = ["1=1"]
        params: list[Any] = []
        q = sanitize_search(search)
        if q:
            like = f"%{q}%"
            clauses.append("(i.invoice_number LIKE ? OR b.booking_ref LIKE ? OR c.full_name LIKE ?)")
            params.extend([like, like, like])
        if customer_id is not None:
            clauses.append("i.customer_id = ?")
            params.append(customer_id)
        sql = f"""
            SELECT i.*,
                   b.booking_ref,
                   b.check_in_date,
                   b.check_out_date,
                   b.nightly_rate,
                   c.full_name AS customer_name,
                   c.email AS customer_email,
                   c.phone AS customer_phone,
                   c.address AS customer_address,
                   r.room_number,
                   rc.name AS category_name
            FROM invoices i
            JOIN bookings b ON b.id = i.booking_id
            JOIN customers c ON c.id = i.customer_id
            JOIN rooms r ON r.id = b.room_id
            JOIN room_categories rc ON rc.id = r.category_id
            WHERE {' AND '.join(clauses)}
            ORDER BY i.issued_at DESC, i.id DESC;
        """
        return self.db.execute_query(sql, tuple(params))

    def get_by_id(self, invoice_id: int) -> Optional[dict]:
        return self.db.execute_one(
            """
            SELECT i.*,
                   b.booking_ref,
                   b.check_in_date,
                   b.check_out_date,
                   b.nightly_rate,
                   b.guests_count,
                   c.full_name AS customer_name,
                   c.email AS customer_email,
                   c.phone AS customer_phone,
                   c.address AS customer_address,
                   r.room_number,
                   rc.name AS category_name
            FROM invoices i
            JOIN bookings b ON b.id = i.booking_id
            JOIN customers c ON c.id = i.customer_id
            JOIN rooms r ON r.id = b.room_id
            JOIN room_categories rc ON rc.id = r.category_id
            WHERE i.id = ?;
            """,
            (invoice_id,),
        )


class ReviewRepository:
    def __init__(self, db: DatabaseManager) -> None:
        self.db = db

    def list_all(self, min_rating: int = 1, customer_id: Optional[int] = None) -> list[dict]:
        clauses = ["rv.rating >= ?"]
        params: list[Any] = [min_rating]
        if customer_id is not None:
            clauses.append("rv.customer_id = ?")
            params.append(customer_id)
        sql = f"""
            SELECT rv.*,
                   c.full_name AS customer_name,
                   r.room_number,
                   rc.name AS category_name,
                   b.booking_ref
            FROM reviews rv
            JOIN customers c ON c.id = rv.customer_id
            LEFT JOIN rooms r ON r.id = rv.room_id
            LEFT JOIN room_categories rc ON rc.id = r.category_id
            LEFT JOIN bookings b ON b.id = rv.booking_id
            WHERE {' AND '.join(clauses)}
            ORDER BY rv.created_at DESC, rv.id DESC;
        """
        return self.db.execute_query(sql, tuple(params))

    def create(
        self,
        customer_id: int,
        rating: int,
        title: str,
        comment: str,
        booking_id: Optional[int] = None,
        room_id: Optional[int] = None,
    ) -> int:
        return self.db.execute_write(
            """
            INSERT INTO reviews (booking_id, customer_id, room_id, rating, title, comment)
            VALUES (?, ?, ?, ?, ?, ?);
            """,
            (booking_id, customer_id, room_id, rating, title, comment),
        )

    def add_response(self, review_id: int, response: str) -> None:
        self.db.execute_write(
            "UPDATE reviews SET staff_response = ? WHERE id = ?;",
            (response, review_id),
        )


class NotificationRepository:
    def __init__(self, db: DatabaseManager) -> None:
        self.db = db

    def list_for_user(self, user_id: int, role: str, unread_only: bool = False) -> list[dict]:
        clause = "AND is_read = 0" if unread_only else ""
        return self.db.execute_query(
            f"""
            SELECT * FROM notifications
            WHERE (user_id = ? OR target_role IN (?, 'All'))
              {clause}
            ORDER BY is_read ASC, created_at DESC, id DESC
            LIMIT 100;
            """,
            (user_id, role),
        )

    def unread_count(self, user_id: int, role: str) -> int:
        row = self.db.execute_one(
            """
            SELECT COUNT(*) AS cnt FROM notifications
            WHERE is_read = 0 AND (user_id = ? OR target_role IN (?, 'All'));
            """,
            (user_id, role),
        )
        return int(row["cnt"]) if row else 0

    def create(
        self,
        title: str,
        message: str,
        category: str = "info",
        user_id: Optional[int] = None,
        target_role: Optional[str] = "All",
    ) -> int:
        return self.db.execute_write(
            """
            INSERT INTO notifications (user_id, target_role, title, message, category)
            VALUES (?, ?, ?, ?, ?);
            """,
            (user_id, target_role, title, message, category),
        )

    def mark_read(self, notification_id: int) -> None:
        self.db.execute_write("UPDATE notifications SET is_read = 1 WHERE id = ?;", (notification_id,))

    def mark_all_read(self, user_id: int, role: str) -> None:
        self.db.execute_write(
            "UPDATE notifications SET is_read = 1 WHERE user_id = ? OR target_role IN (?, 'All');",
            (user_id, role),
        )


class ActivityLogRepository:
    def __init__(self, db: DatabaseManager) -> None:
        self.db = db

    def list_recent(self, limit: int = 100, module: str = "All") -> list[dict]:
        if module and module != "All":
            return self.db.execute_query(
                "SELECT * FROM activity_logs WHERE module = ? ORDER BY id DESC LIMIT ?;",
                (module, limit),
            )
        return self.db.execute_query(
            "SELECT * FROM activity_logs ORDER BY id DESC LIMIT ?;",
            (limit,),
        )


class SettingsRepository:
    def __init__(self, db: DatabaseManager) -> None:
        self.db = db

    def get_all(self) -> dict[str, str]:
        rows = self.db.execute_query("SELECT key, value FROM app_settings;")
        return {row["key"]: row["value"] for row in rows}

    def get(self, key: str, default: str = "") -> str:
        row = self.db.execute_one("SELECT value FROM app_settings WHERE key = ?;", (key,))
        return row["value"] if row else default

    def set_many(self, values: dict[str, str]) -> None:
        with self.db.transaction(immediate=True) as conn:
            for k, v in values.items():
                conn.execute(
                    """
                    INSERT INTO app_settings (key, value, updated_at)
                    VALUES (?, ?, datetime('now'))
                    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now');
                    """,
                    (k, str(v)),
                )
