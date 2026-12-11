"""Realistic seed data generator for HotelEase demonstration & first launch."""

from __future__ import annotations

from datetime import date, timedelta

import bcrypt

from hotelease.database.connection import DatabaseManager
from hotelease.database.schema import initialize_schema


def _hash_pw(plain: str) -> str:
    return bcrypt.hashpw(plain.encode("utf-8"), bcrypt.gensalt(rounds=10)).decode("utf-8")


def seed_database(db: DatabaseManager, force: bool = False) -> bool:
    """Initialize schema and populate realistic luxury hotel data if database is empty."""
    initialize_schema(db)

    existing = db.execute_one("SELECT COUNT(*) AS cnt FROM users;")
    if existing and existing["cnt"] > 0 and not force:
        return False

    today = date.today()

    with db.transaction(immediate=True) as conn:
        # 1. Users (Admin, Staff, Customers)
        admin_pw = _hash_pw("Admin@123")
        staff_pw = _hash_pw("Staff@123")
        guest_pw = _hash_pw("Guest@123")

        users_data = [
            ("admin", "admin@grandaurelia.com", admin_pw, "Admin", "Alexander Vance", "+1 (212) 555-0101"),
            ("staff", "claire.bennett@grandaurelia.com", staff_pw, "Staff", "Claire Bennett", "+1 (212) 555-0102"),
            ("marcus.reed", "marcus.reed@grandaurelia.com", staff_pw, "Staff", "Marcus Reed", "+1 (212) 555-0103"),
            ("guest", "sophia.laurent@example.com", guest_pw, "Customer", "Sophia Laurent", "+1 (415) 555-0144"),
            ("liam.chen", "liam.chen@example.com", guest_pw, "Customer", "Liam Chen", "+1 (646) 555-0188"),
        ]
        user_ids: dict[str, int] = {}
        for uname, email, pw_hash, role, fname, phone in users_data:
            cur = conn.execute(
                """
                INSERT INTO users (username, email, password_hash, role, full_name, phone)
                VALUES (?, ?, ?, ?, ?, ?);
                """,
                (uname, email, pw_hash, role, fname, phone),
            )
            user_ids[uname] = cur.lastrowid

        # 2. Staff records
        staff_rows = [
            (user_ids["staff"], "EMP-1001", "Claire Bennett", "claire.bennett@grandaurelia.com", "+1 (212) 555-0102", "Front Desk", "Front Office Manager", "Morning", 68000.0, (today - timedelta(days=620)).isoformat(), 1),
            (user_ids["marcus.reed"], "EMP-1002", "Marcus Reed", "marcus.reed@grandaurelia.com", "+1 (212) 555-0103", "Concierge", "Head Concierge", "Afternoon", 59000.0, (today - timedelta(days=490)).isoformat(), 1),
            (None, "EMP-1003", "Elena Rostova", "elena.rostova@grandaurelia.com", "+1 (212) 555-0104", "Housekeeping", "Executive Housekeeper", "Morning", 54000.0, (today - timedelta(days=410)).isoformat(), 1),
            (None, "EMP-1004", "David Okafor", "david.okafor@grandaurelia.com", "+1 (212) 555-0105", "Maintenance", "Chief Facilities Engineer", "Morning", 64000.0, (today - timedelta(days=350)).isoformat(), 1),
            (None, "EMP-1005", "Hannah Kim", "hannah.kim@grandaurelia.com", "+1 (212) 555-0106", "Finance", "Night Auditor", "Night", 61000.0, (today - timedelta(days=280)).isoformat(), 1),
        ]
        for row in staff_rows:
            conn.execute(
                """
                INSERT INTO staff (user_id, employee_code, full_name, email, phone, department, position, shift, salary, hire_date, is_active)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
                """,
                row,
            )

        # 3. Customers
        customers_rows = [
            (user_ids["guest"], "Sophia Laurent", "sophia.laurent@example.com", "+1 (415) 555-0144", "780 Pacific Ave, San Francisco, CA", "P9841203", "United States", "Gold", "Prefers high-floor corner suite, hypoallergenic pillows."),
            (user_ids["liam.chen"], "Liam Chen", "liam.chen@example.com", "+1 (646) 555-0188", "210 Mercer St, New York, NY", "P7745120", "Canada", "Platinum", "Frequent corporate traveler, late check-out requested."),
            (None, "Amara Patel", "amara.patel@example.com", "+44 20 7946 0921", "18 Kensington Park Rd, London", "UK882104", "United Kingdom", "Silver", "Vegetarian breakfast preference."),
            (None, "Henrik Lindqvist", "henrik.lindqvist@example.com", "+46 8 501 234 55", "Strandvagen 14, Stockholm", "SE442190", "Sweden", "Gold", "Airport limousine pickup requested."),
            (None, "Camille Moreau", "camille.moreau@example.com", "+33 1 42 68 55 10", "12 Rue de Rivoli, Paris", "FR330192", "France", "Standard", "Honeymoon anniversary stay."),
            (None, "Mateo Alvarez", "mateo.alvarez@example.com", "+34 91 555 23 19", "Calle Serrano 42, Madrid", "ES119382", "Spain", "Standard", "Requires quiet room away from elevator."),
            (None, "Olivia Sterling", "olivia.sterling@example.com", "+1 (312) 555-0177", "900 N Michigan Ave, Chicago, IL", "US552019", "United States", "Platinum", "VIP loyalty member, champagne welcome."),
            (None, "Kenji Takahashi", "kenji.takahashi@example.com", "+81 3 5550 1920", "4-2-8 Shibakoen, Minato-ku, Tokyo", "JP662819", "Japan", "Silver", "Early check-in preferred."),
        ]
        customer_ids: list[int] = []
        for row in customers_rows:
            cur = conn.execute(
                """
                INSERT INTO customers (user_id, full_name, email, phone, address, id_number, nationality, vip_tier, notes)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);
                """,
                row,
            )
            customer_ids.append(cur.lastrowid)

        # 4. Room Categories
        categories = [
            ("Classic Queen", "Refined courtyard-view sanctuary with Italian linens and marble bath.", 185.00, 2, "1 Queen Bed", 320, "Wi-Fi 6, Espresso Machine, Rain Shower, Smart TV"),
            ("Deluxe King", "Spacious city-view room featuring a bespoke work lounge and soaking tub.", 260.00, 2, "1 King Bed", 420, "Wi-Fi 6, Nespresso Bar, Soaking Tub, City View, Workspace"),
            ("Junior Harbor Suite", "Sunlit corner suite with separate living parlor and harbor panorama.", 390.00, 3, "1 King Bed + Sofa", 610, "Harbor View, Living Area, Club Lounge Access, Mini-Bar"),
            ("Executive Aurelia Suite", "Signature luxury suite with dining salon, walk-in dressing room, and butler service.", 560.00, 4, "1 King + 1 Queen", 880, "Butler Service, Dining Area, Private Balcony, Spa Bath"),
            ("Presidential Penthouse", "Top-floor private residence with wrap-around terrace, grand piano, and private bar.", 1150.00, 6, "2 King Beds", 1650, "Private Terrace, Chauffeur Transfer, 24h Butler, Chef Kitchen"),
        ]
        cat_ids: list[int] = []
        for row in categories:
            cur = conn.execute(
                """
                INSERT INTO room_categories (name, description, base_rate, max_occupancy, bed_type, area_sqft, amenities)
                VALUES (?, ?, ?, ?, ?, ?, ?);
                """,
                row,
            )
            cat_ids.append(cur.lastrowid)

        # 5. Rooms (14 rooms across 5 floors)
        rooms_data = [
            ("101", cat_ids[0], 1, "Available", None, "Courtyard wing, quiet corner"),
            ("102", cat_ids[0], 1, "Occupied", None, "Near garden atrium"),
            ("103", cat_ids[0], 1, "Cleaning", None, "Turndown service pending"),
            ("201", cat_ids[1], 2, "Available", None, "East skyline view"),
            ("202", cat_ids[1], 2, "Occupied", None, "Corner king suite"),
            ("203", cat_ids[1], 2, "Available", None, "High-speed workspace equipped"),
            ("204", cat_ids[1], 2, "Maintenance", None, "Smart thermostat calibration"),
            ("301", cat_ids[2], 3, "Occupied", None, "Harbor panorama"),
            ("302", cat_ids[2], 3, "Available", None, "Newly refurbished upholstery"),
            ("303", cat_ids[2], 3, "Available", None, "Adjoining door available"),
            ("401", cat_ids[3], 4, "Occupied", None, "VIP executive wing"),
            ("402", cat_ids[3], 4, "Available", None, "Private balcony west"),
            ("501", cat_ids[4], 5, "Available", 1200.00, "Aurelia Penthouse East"),
            ("502", cat_ids[4], 5, "Occupied", None, "Royal Penthouse West"),
        ]
        room_ids: dict[str, int] = {}
        room_rates: dict[str, float] = {}
        cat_base = {cat_ids[i]: categories[i][2] for i in range(len(categories))}
        for rnum, cid, floor, status, override, notes in rooms_data:
            cur = conn.execute(
                """
                INSERT INTO rooms (room_number, category_id, floor, status, rate_override, notes)
                VALUES (?, ?, ?, ?, ?, ?);
                """,
                (rnum, cid, floor, status, override, notes),
            )
            room_ids[rnum] = cur.lastrowid
            room_rates[rnum] = override if override else cat_base[cid]

        # 6. Bookings + Invoices + Payments
        # Structure: (booking_ref, cust_idx, room_num, ci_offset, co_offset, guests, status, paid_ratio, method, req)
        booking_specs = [
            # Historical Checked-Out stays across past 5 months for rich analytics
            ("BK-2026-0001", 0, "301", -145, -141, 2, "Checked-Out", 1.0, "Credit Card", "Late arrival at 9 PM"),
            ("BK-2026-0002", 1, "401", -130, -126, 2, "Checked-Out", 1.0, "Bank Transfer", "Boardroom access"),
            ("BK-2026-0003", 2, "201", -112, -108, 1, "Checked-Out", 1.0, "Credit Card", "Vegetarian welcome platter"),
            ("BK-2026-0004", 3, "501", -95, -92, 4, "Checked-Out", 1.0, "Bank Transfer", "Limousine transfer"),
            ("BK-2026-0005", 4, "202", -80, -76, 2, "Checked-Out", 1.0, "Credit Card", "Anniversary roses"),
            ("BK-2026-0006", 5, "101", -68, -64, 1, "Checked-Out", 1.0, "Debit Card", "Quiet room"),
            ("BK-2026-0007", 6, "502", -52, -48, 3, "Checked-Out", 1.0, "Credit Card", "VIP champagne setup"),
            ("BK-2026-0008", 7, "302", -38, -34, 2, "Checked-Out", 1.0, "Online Wallet", "Early check-in"),
            ("BK-2026-0009", 0, "203", -22, -18, 2, "Checked-Out", 1.0, "Credit Card", "Extra espresso pods"),
            ("BK-2026-0010", 1, "402", -12, -8, 2, "Checked-Out", 1.0, "Credit Card", "Late checkout 2 PM"),
            ("BK-2026-0011", 3, "103", -4, -1, 1, "Checked-Out", 1.0, "Cash", "Express checkout"),
            # Active Checked-In stays (matching Occupied rooms: 102, 202, 301, 401, 502)
            ("BK-2026-0012", 2, "102", -1, 2, 1, "Checked-In", 0.5, "Credit Card", "Extra towels"),
            ("BK-2026-0013", 4, "202", -2, 1, 2, "Checked-In", 1.0, "Credit Card", "Breakfast at 8 AM"),
            ("BK-2026-0014", 0, "301", -1, 3, 2, "Checked-In", 0.5, "Credit Card", "Harbor view confirmed"),
            ("BK-2026-0015", 6, "401", 0, 4, 2, "Checked-In", 1.0, "Bank Transfer", "Private butler briefed"),
            ("BK-2026-0016", 1, "502", -1, 2, 3, "Checked-In", 0.5, "Credit Card", "Airport drop-off"),
            # Upcoming Confirmed & Pending stays
            ("BK-2026-0017", 0, "402", 5, 9, 2, "Confirmed", 0.3, "Credit Card", "High-floor quiet suite"),
            ("BK-2026-0018", 5, "201", 3, 6, 1, "Confirmed", 0.0, "Credit Card", "Feather-free bedding"),
            ("BK-2026-0019", 7, "303", 7, 11, 2, "Pending", 0.0, "Online Wallet", "Awaiting flight confirmation"),
            ("BK-2026-0020", 3, "101", 10, 13, 1, "Cancelled", 0.0, "Credit Card", "Trip rescheduled"),
        ]

        tax_rate = 12.0
        booking_ids: dict[str, int] = {}
        pay_counter = 1
        inv_counter = 1

        for ref, cidx, rnum, ci_off, co_off, guests, bstatus, paid_ratio, method, req in booking_specs:
            ci = today + timedelta(days=ci_off)
            co = today + timedelta(days=co_off)
            nights = (co - ci).days
            rate = room_rates[rnum]
            subtotal = round(rate * nights, 2)
            tax = round(subtotal * (tax_rate / 100.0), 2)
            discount = round(subtotal * 0.05, 2) if cidx in (1, 6) else 0.0
            total = round(subtotal + tax - discount, 2)
            actual_ci = f"{ci.isoformat()} 14:15:00" if bstatus in ("Checked-In", "Checked-Out") else None
            actual_co = f"{co.isoformat()} 10:45:00" if bstatus == "Checked-Out" else None
            created_at = f"{(ci - timedelta(days=5)).isoformat()} 11:20:00"

            cur = conn.execute(
                """
                INSERT INTO bookings (
                    booking_ref, customer_id, room_id, check_in_date, check_out_date,
                    guests_count, status, nightly_rate, subtotal, tax_amount,
                    discount_amount, total_amount, special_requests, created_by,
                    actual_check_in, actual_check_out, created_at, updated_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
                """,
                (
                    ref,
                    customer_ids[cidx],
                    room_ids[rnum],
                    ci.isoformat(),
                    co.isoformat(),
                    guests,
                    bstatus,
                    rate,
                    subtotal,
                    tax,
                    discount,
                    total,
                    req,
                    user_ids["admin"],
                    actual_ci,
                    actual_co,
                    created_at,
                    created_at,
                ),
            )
            bid = cur.lastrowid
            booking_ids[ref] = bid

            if bstatus == "Cancelled":
                continue

            paid_amt = round(total * paid_ratio, 2)
            bal = round(max(0.0, total - paid_amt), 2)
            inv_status = "Paid" if bal == 0 else ("Partial" if paid_amt > 0 else "Unpaid")
            inv_num = f"INV-2026-{inv_counter:04d}"
            inv_counter += 1

            conn.execute(
                """
                INSERT INTO invoices (
                    invoice_number, booking_id, customer_id, subtotal, tax_rate,
                    tax_amount, discount_amount, total_amount, amount_paid,
                    balance_due, status, issued_at, due_date, notes
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
                """,
                (
                    inv_num,
                    bid,
                    customer_ids[cidx],
                    subtotal,
                    tax_rate,
                    tax,
                    discount,
                    total,
                    paid_amt,
                    bal,
                    inv_status,
                    created_at,
                    ci.isoformat(),
                    "Thank you for choosing The Grand Aurelia.",
                ),
            )

            if paid_amt > 0:
                pay_ref = f"PAY-2026-{pay_counter:04d}"
                pay_counter += 1
                pay_date = f"{ci.isoformat()} 15:00:00"
                conn.execute(
                    """
                    INSERT INTO payments (payment_ref, booking_id, amount, payment_method, status, transaction_note, processed_by, payment_date)
                    VALUES (?, ?, ?, ?, 'Completed', ?, ?, ?);
                    """,
                    (
                        pay_ref,
                        bid,
                        paid_amt,
                        method,
                        f"Settled for {ref}",
                        user_ids["staff"],
                        pay_date,
                    ),
                )

        # 7. Reviews
        reviews_data = [
            (booking_ids["BK-2026-0001"], customer_ids[0], room_ids["301"], 5, "Breathtaking Harbor Views", "Impeccable service from check-in to departure. The Junior Harbor Suite felt serene and spotless.", "Thank you Sophia! We look forward to welcoming you back to Suite 301."),
            (booking_ids["BK-2026-0002"], customer_ids[1], room_ids["401"], 5, "Executive Comfort & Seamless Wi-Fi", "Ideal for executive travel. Butler service and quiet workspace made my week effortless.", "Warmest thanks, Liam. Our concierge team appreciates your kind words."),
            (booking_ids["BK-2026-0004"], customer_ids[3], room_ids["501"], 5, "Unmatched Penthouse Experience", "The wrap-around terrace and private transfer exceeded every expectation.", "Honored to host you in the Presidential Penthouse, Henrik."),
            (booking_ids["BK-2026-0005"], customer_ids[4], room_ids["202"], 4, "Romantic Anniversary Weekend", "Lovely rose arrangement and soaking tub. Breakfast room service took 25 mins on Sunday.", "Thank you Camille — we have shared your breakfast timing feedback with our culinary lead."),
            (booking_ids["BK-2026-0009"], customer_ids[0], room_ids["203"], 5, "Consistent Five-Star Standards", "Always my first choice when visiting the city.", ""),
        ]
        for row in reviews_data:
            conn.execute(
                """
                INSERT INTO reviews (booking_id, customer_id, room_id, rating, title, comment, staff_response)
                VALUES (?, ?, ?, ?, ?, ?, ?);
                """,
                row,
            )

        # 8. Notifications
        notifs = [
            (None, "Admin", "Daily Revenue Milestone", "Monthly revenue has exceeded $18,500 across 16 settled stays.", "success"),
            (None, "Staff", "Room 103 Housekeeping Alert", "Room 103 checked out yesterday and is marked for final inspection.", "warning"),
            (None, "Staff", "VIP Guest In-House", "Olivia Sterling (Platinum) checked into Executive Suite 401.", "info"),
            (user_ids["guest"], "Customer", "Upcoming Stay Confirmed", "Your reservation BK-2026-0017 in Suite 402 is confirmed.", "success"),
        ]
        for uid, role, title, msg, cat in notifs:
            conn.execute(
                """
                INSERT INTO notifications (user_id, target_role, title, message, category)
                VALUES (?, ?, ?, ?, ?);
                """,
                (uid, role, title, msg, cat),
            )

        # 9. Activity Logs
        logs = [
            (user_ids["admin"], "admin", "Admin", "System Initialized", "Settings", "Seeded initial hotel catalog and guest records."),
            (user_ids["staff"], "staff", "Staff", "Guest Check-In", "Bookings", "Checked in Sophia Laurent to Room 301 (BK-2026-0014)."),
            (user_ids["staff"], "staff", "Staff", "Payment Recorded", "Payments", "Recorded Bank Transfer settlement for BK-2026-0015."),
            (user_ids["admin"], "admin", "Admin", "Room Status Updated", "Rooms", "Marked Room 204 as Maintenance for thermostat calibration."),
        ]
        for uid, uname, role, act, mod, det in logs:
            conn.execute(
                """
                INSERT INTO activity_logs (user_id, username, role, action, module, details)
                VALUES (?, ?, ?, ?, ?, ?);
                """,
                (uid, uname, role, act, mod, det),
            )

    return True
