"""Authentication, registration, and role-based access control service."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Optional

import bcrypt

from hotelease.config import ROLES
from hotelease.database.connection import DatabaseManager
from hotelease.database.repositories import CustomerRepository, NotificationRepository, UserRepository
from hotelease.utils.logger import record_activity
from hotelease.utils.validators import (
    ValidationError,
    require_non_empty,
    validate_email,
    validate_password,
    validate_phone,
    validate_username,
)


@dataclass
class UserSession:
    user_id: int
    username: str
    email: str
    role: str
    full_name: str
    phone: str
    customer_id: Optional[int] = None


class PermissionError(Exception):
    """Raised when a user attempts an action outside their role permissions."""


class AuthService:
    """Handles password hashing, authentication, registration, and RBAC checks."""

    def __init__(self, db: DatabaseManager) -> None:
        self.db = db
        self.users = UserRepository(db)
        self.customers = CustomerRepository(db)
        self.notifications = NotificationRepository(db)

    @staticmethod
    def hash_password(plain_password: str) -> str:
        validate_password(plain_password)
        return bcrypt.hashpw(plain_password.encode("utf-8"), bcrypt.gensalt(rounds=10)).decode("utf-8")

    @staticmethod
    def verify_password(plain_password: str, password_hash: str) -> bool:
        if not plain_password or not password_hash:
            return False
        try:
            return bcrypt.checkpw(plain_password.encode("utf-8"), password_hash.encode("utf-8"))
        except ValueError:
            return False

    def login(self, identifier: str, password: str) -> UserSession:
        ident = require_non_empty(identifier, "Username or Email", 2, 120)
        if not password:
            raise ValidationError("Password is required.")

        user = self.users.get_by_username_or_email(ident)
        if not user or not self.verify_password(password, user["password_hash"]):
            record_activity(
                self.db,
                action="Failed Login",
                module="Auth",
                details=f"Failed login attempt for '{ident}'.",
            )
            raise ValidationError("Invalid username/email or password.")

        if not user["is_active"]:
            raise ValidationError("This account has been deactivated. Please contact an administrator.")

        self.users.update_last_login(user["id"])
        customer = self.customers.get_by_user_id(user["id"])
        if not customer and user["role"] == "Customer":
            customer = self.customers.get_by_email(user["email"])

        session = UserSession(
            user_id=user["id"],
            username=user["username"],
            email=user["email"],
            role=user["role"],
            full_name=user["full_name"],
            phone=user.get("phone", ""),
            customer_id=customer["id"] if customer else None,
        )
        record_activity(
            self.db,
            action="User Login",
            module="Auth",
            details=f"{session.username} ({session.role}) signed in.",
            user_id=session.user_id,
            username=session.username,
            role=session.role,
        )
        return session

    def register_customer(
        self,
        full_name: str,
        username: str,
        email: str,
        phone: str,
        password: str,
        confirm_password: str,
        address: str = "",
        nationality: str = "",
    ) -> UserSession:
        cleaned_name = require_non_empty(full_name, "Full Name", 2, 100)
        cleaned_user = validate_username(username)
        cleaned_email = validate_email(email)
        cleaned_phone = validate_phone(phone, required=True)
        validate_password(password)
        if password != confirm_password:
            raise ValidationError("Passwords do not match.")

        if self.users.get_by_username_or_email(cleaned_user):
            raise ValidationError("That username is already taken.")
        if self.users.get_by_username_or_email(cleaned_email):
            raise ValidationError("An account with that email already exists.")

        pw_hash = self.hash_password(password)

        with self.db.transaction(immediate=True) as conn:
            user_id = self.users.create(
                username=cleaned_user,
                email=cleaned_email,
                password_hash=pw_hash,
                role="Customer",
                full_name=cleaned_name,
                phone=cleaned_phone,
                conn=conn,
            )
            existing_cust = self.customers.get_by_email(cleaned_email)
            if existing_cust:
                conn.execute(
                    "UPDATE customers SET user_id = ?, full_name = ?, phone = ? WHERE id = ?;",
                    (user_id, cleaned_name, cleaned_phone, existing_cust["id"]),
                )
                customer_id = existing_cust["id"]
            else:
                customer_id = self.customers.create(
                    full_name=cleaned_name,
                    email=cleaned_email,
                    phone=cleaned_phone,
                    address=(address or "").strip(),
                    nationality=(nationality or "").strip(),
                    vip_tier="Standard",
                    user_id=user_id,
                    conn=conn,
                )

        self.notifications.create(
            title="Welcome to HotelEase",
            message=f"Welcome {cleaned_name}! Your guest portal is ready for reservations.",
            category="success",
            user_id=user_id,
            target_role="Customer",
        )
        record_activity(
            self.db,
            action="User Registered",
            module="Auth",
            details=f"Registered new customer account '{cleaned_user}'.",
            user_id=user_id,
            username=cleaned_user,
            role="Customer",
        )
        return UserSession(
            user_id=user_id,
            username=cleaned_user,
            email=cleaned_email,
            role="Customer",
            full_name=cleaned_name,
            phone=cleaned_phone,
            customer_id=customer_id,
        )

    def create_staff_user(
        self,
        actor: UserSession,
        full_name: str,
        username: str,
        email: str,
        phone: str,
        password: str,
        role: str = "Staff",
    ) -> int:
        self.require_roles(actor, ("Admin",))
        if role not in ROLES:
            raise ValidationError(f"Invalid role '{role}'.")
        cleaned_name = require_non_empty(full_name, "Full Name", 2, 100)
        cleaned_user = validate_username(username)
        cleaned_email = validate_email(email)
        cleaned_phone = validate_phone(phone, required=True)
        pw_hash = self.hash_password(password)

        if self.users.get_by_username_or_email(cleaned_user) or self.users.get_by_username_or_email(cleaned_email):
            raise ValidationError("Username or email is already in use.")

        uid = self.users.create(cleaned_user, cleaned_email, pw_hash, role, cleaned_name, cleaned_phone)
        record_activity(
            self.db,
            action="User Created",
            module="Auth",
            details=f"Created {role} user '{cleaned_user}'.",
            user_id=actor.user_id,
            username=actor.username,
            role=actor.role,
        )
        return uid

    def change_password(self, session: UserSession, current_password: str, new_password: str, confirm_password: str) -> None:
        user = self.users.get_by_id(session.user_id)
        if not user or not self.verify_password(current_password, user["password_hash"]):
            raise ValidationError("Current password is incorrect.")
        validate_password(new_password)
        if new_password != confirm_password:
            raise ValidationError("New passwords do not match.")
        self.users.update_password(session.user_id, self.hash_password(new_password))
        record_activity(
            self.db,
            action="Password Changed",
            module="Auth",
            details=f"Password updated by {session.username}.",
            user_id=session.user_id,
            username=session.username,
            role=session.role,
        )

    @staticmethod
    def require_roles(session: Optional[UserSession], allowed_roles: tuple[str, ...]) -> None:
        if session is None:
            raise PermissionError("Authentication is required.")
        if session.role not in allowed_roles:
            raise PermissionError(
                f"Access denied for role '{session.role}'. Required: {', '.join(allowed_roles)}."
            )
