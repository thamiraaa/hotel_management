"""Validated CRUD operations for hotel guests, staff, rooms, and room categories."""

from __future__ import annotations

from datetime import date
from typing import Optional

from hotelease.config import ROOM_STATUSES, STAFF_DEPARTMENTS
from hotelease.database.connection import DatabaseManager
from hotelease.database.repositories import (
    CustomerRepository,
    RoomCategoryRepository,
    RoomRepository,
    StaffRepository,
)
from hotelease.services.auth_service import AuthService, UserSession
from hotelease.utils.logger import record_activity
from hotelease.utils.validators import (
    ValidationError,
    require_non_empty,
    validate_email,
    validate_phone,
    validate_positive_float,
    validate_positive_int,
    validate_room_number,
)


class CatalogService:
    """Apply input validation and role checks around catalog repositories."""

    def __init__(self, db: DatabaseManager) -> None:
        self.db = db
        self.customers = CustomerRepository(db)
        self.staff = StaffRepository(db)
        self.categories = RoomCategoryRepository(db)
        self.rooms = RoomRepository(db)

    @staticmethod
    def _admin(actor: UserSession) -> None:
        AuthService.require_roles(actor, ("Admin",))

    @staticmethod
    def _staff(actor: UserSession) -> None:
        AuthService.require_roles(actor, ("Admin", "Staff"))

    def save_customer(self, actor: UserSession, values: dict, customer_id: Optional[int] = None) -> int:
        self._staff(actor)
        name = require_non_empty(values.get("full_name", ""), "Full name", 2, 100)
        email = validate_email(values.get("email", ""))
        phone = validate_phone(values.get("phone", ""))
        tier = values.get("vip_tier", "Standard")
        if tier not in ("Standard", "Silver", "Gold", "Platinum"):
            raise ValidationError("Select a valid guest tier.")
        data = (
            name, email, phone, (values.get("address") or "").strip(),
            (values.get("id_number") or "").strip(),
            (values.get("nationality") or "").strip(), tier,
            (values.get("notes") or "").strip(),
        )
        if customer_id is None:
            row_id = self.customers.create(*data[:3], address=data[3], id_number=data[4],
                                           nationality=data[5], vip_tier=data[6], notes=data[7])
            action = "Guest Created"
        else:
            self.customers.update(customer_id, *data)
            row_id, action = customer_id, "Guest Updated"
        record_activity(self.db, action, "Customers", f"{name} ({email})", actor.user_id, actor.username, actor.role)
        return row_id

    def delete_customer(self, actor: UserSession, customer_id: int) -> None:
        self._admin(actor)
        customer = self.customers.get_by_id(customer_id)
        if not customer:
            raise ValidationError("Guest profile was not found.")
        with self.db.transaction(immediate=True) as conn:
            booking_count = conn.execute(
                "SELECT COUNT(*) AS count FROM bookings WHERE customer_id = ?;", (customer_id,)
            ).fetchone()["count"]
            if booking_count:
                raise ValidationError("Cannot delete a guest who has existing bookings.")
            if customer["user_id"]:
                conn.execute("UPDATE users SET is_active = 0 WHERE id = ?;", (customer["user_id"],))
            conn.execute("DELETE FROM customers WHERE id = ?;", (customer_id,))
        record_activity(self.db, "Guest Deleted", "Customers", f"Customer ID {customer_id}", actor.user_id, actor.username, actor.role)

    def save_staff(self, actor: UserSession, values: dict, staff_id: Optional[int] = None) -> int:
        self._admin(actor)
        code = require_non_empty(values.get("employee_code", ""), "Employee code", 2, 24).upper()
        name = require_non_empty(values.get("full_name", ""), "Full name", 2, 100)
        email = validate_email(values.get("email", ""))
        phone = validate_phone(values.get("phone", ""))
        department = values.get("department", "")
        shift = values.get("shift", "")
        if department not in STAFF_DEPARTMENTS or shift not in ("Morning", "Afternoon", "Night"):
            raise ValidationError("Select a valid department and shift.")
        position = require_non_empty(values.get("position", ""), "Position", 2, 80)
        salary = validate_positive_float(values.get("salary", ""), "Salary", allow_zero=True)
        hire_date = values.get("hire_date", "")
        try:
            date.fromisoformat(hire_date)
        except ValueError as exc:
            raise ValidationError("Hire date must use YYYY-MM-DD format.") from exc
        active = 1 if values.get("is_active", "Active") == "Active" else 0
        args = (code, name, email, phone, department, position, shift, salary, hire_date, active)
        if staff_id is None:
            row_id = self.staff.create(*args)
            action = "Staff Created"
        else:
            self.staff.update(staff_id, *args)
            row_id, action = staff_id, "Staff Updated"
        record_activity(self.db, action, "Staff", f"{code} — {name}", actor.user_id, actor.username, actor.role)
        return row_id

    def delete_staff(self, actor: UserSession, staff_id: int) -> None:
        self._admin(actor)
        staff = self.staff.get_by_id(staff_id)
        if not staff:
            raise ValidationError("Staff record was not found.")
        with self.db.transaction(immediate=True) as conn:
            if staff["user_id"]:
                conn.execute("UPDATE users SET is_active = 0 WHERE id = ?;", (staff["user_id"],))
            conn.execute("DELETE FROM staff WHERE id = ?;", (staff_id,))
        record_activity(self.db, "Staff Deleted", "Staff", f"Staff ID {staff_id}", actor.user_id, actor.username, actor.role)

    def provision_staff_login(
        self, actor: UserSession, staff_id: int, username: str, password: str
    ) -> int:
        self._admin(actor)
        staff = self.staff.get_by_id(staff_id)
        if not staff:
            raise ValidationError("Staff record was not found.")
        if staff["user_id"]:
            raise ValidationError("This team member already has a login account.")
        from hotelease.utils.validators import validate_username

        clean_username = validate_username(username)
        password_hash = AuthService.hash_password(password)
        with self.db.transaction(immediate=True) as conn:
            duplicate = conn.execute(
                "SELECT 1 FROM users WHERE username = ? COLLATE NOCASE OR email = ? COLLATE NOCASE;",
                (clean_username, staff["email"]),
            ).fetchone()
            if duplicate:
                raise ValidationError("That username or email already belongs to a user account.")
            cursor = conn.execute(
                """
                INSERT INTO users (username, email, password_hash, role, full_name, phone)
                VALUES (?, ?, ?, 'Staff', ?, ?);
                """,
                (clean_username, staff["email"].lower(), password_hash, staff["full_name"], staff["phone"]),
            )
            user_id = cursor.lastrowid
            conn.execute("UPDATE staff SET user_id = ? WHERE id = ?;", (user_id, staff_id))
        record_activity(self.db, "Staff Login Created", "Staff", staff["employee_code"],
                        actor.user_id, actor.username, actor.role)
        return user_id

    def save_category(self, actor: UserSession, values: dict, category_id: Optional[int] = None) -> int:
        self._admin(actor)
        name = require_non_empty(values.get("name", ""), "Category name", 2, 60)
        description = (values.get("description") or "").strip()
        rate = validate_positive_float(values.get("base_rate", ""), "Nightly rate")
        occupancy = validate_positive_int(values.get("max_occupancy", ""), "Maximum occupancy", 1, 12)
        bed_type = require_non_empty(values.get("bed_type", ""), "Bed type", 2, 60)
        area = validate_positive_int(values.get("area_sqft", ""), "Area", 1, 10000)
        amenities = (values.get("amenities") or "").strip()
        args = (name, description, rate, occupancy, bed_type, area, amenities)
        if category_id is None:
            row_id = self.categories.create(*args)
            action = "Room Category Created"
        else:
            self.categories.update(category_id, *args)
            row_id, action = category_id, "Room Category Updated"
        record_activity(self.db, action, "Rooms", name, actor.user_id, actor.username, actor.role)
        return row_id

    def delete_category(self, actor: UserSession, category_id: int) -> None:
        self._admin(actor)
        self.categories.delete(category_id)
        record_activity(self.db, "Room Category Deleted", "Rooms", f"Category ID {category_id}", actor.user_id, actor.username, actor.role)

    def save_room(self, actor: UserSession, values: dict, room_id: Optional[int] = None) -> int:
        self._staff(actor)
        room_number = validate_room_number(values.get("room_number", ""))
        category_id = validate_positive_int(values.get("category_id", ""), "Room category")
        floor = validate_positive_int(values.get("floor", ""), "Floor", 0, 100)
        status = values.get("status", "Available")
        if status not in ROOM_STATUSES:
            raise ValidationError("Select a valid room status.")
        raw_override = (values.get("rate_override") or "").strip()
        rate_override = validate_positive_float(raw_override, "Rate override") if raw_override else None
        notes = (values.get("notes") or "").strip()
        args = (room_number, category_id, floor, status, rate_override, notes)
        if room_id is None:
            row_id = self.rooms.create(*args)
            action = "Room Created"
        else:
            self.rooms.update(room_id, *args)
            row_id, action = room_id, "Room Updated"
        record_activity(self.db, action, "Rooms", f"Room {room_number} ({status})", actor.user_id, actor.username, actor.role)
        return row_id

    def delete_room(self, actor: UserSession, room_id: int) -> None:
        self._admin(actor)
        self.rooms.delete(room_id)
        record_activity(self.db, "Room Deleted", "Rooms", f"Room ID {room_id}", actor.user_id, actor.username, actor.role)
