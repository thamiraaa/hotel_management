"""Premium CustomTkinter desktop application for HotelEase."""

from __future__ import annotations

import tkinter as tk
from datetime import date, timedelta
from tkinter import messagebox, ttk
from typing import Any, Callable

import customtkinter as ctk
from PIL import Image, ImageDraw
from matplotlib.backends.backend_tkagg import FigureCanvasTkAgg
from matplotlib.figure import Figure

from hotelease.config import DEFAULT_SETTINGS, PAYMENT_METHODS, ROOM_STATUSES, STAFF_DEPARTMENTS
from hotelease.database.connection import DatabaseManager, get_db
from hotelease.database.repositories import (
    ActivityLogRepository,
    BookingRepository,
    CustomerRepository,
    InvoiceRepository,
    NotificationRepository,
    PaymentRepository,
    ReviewRepository,
    RoomCategoryRepository,
    RoomRepository,
    SettingsRepository,
    StaffRepository,
)
from hotelease.database.seed import seed_database
from hotelease.database.schema import initialize_schema
from hotelease.services.auth_service import AuthService, UserSession
from hotelease.services.booking_service import BookingService
from hotelease.services.catalog_service import CatalogService
from hotelease.services.payment_service import PaymentService
from hotelease.services.report_service import ReportService
from hotelease.utils.logger import record_activity
from hotelease.utils.validators import ValidationError, require_non_empty, validate_rating

NAV_ITEMS = {
    "Admin": [
        ("Overview", "⌂"), ("Bookings", "▣"), ("Availability", "◷"),
        ("Rooms", "▤"), ("Room Categories", "◇"), ("Customers", "♙"),
        ("Staff", "♧"), ("Payments", "$"), ("Invoices", "▤"),
        ("Reviews", "☆"), ("Notifications", "◉"), ("Reports", "▥"),
        ("Settings", "⚙"), ("Activity Log", "≡"),
    ],
    "Staff": [
        ("Overview", "⌂"), ("Bookings", "▣"), ("Availability", "◷"),
        ("Rooms", "▤"), ("Customers", "♙"), ("Payments", "$"),
        ("Invoices", "▤"), ("Reviews", "☆"), ("Notifications", "◉"),
        ("Reports", "▥"),
    ],
    "Customer": [
        ("Overview", "⌂"), ("Find a Room", "◷"), ("My Bookings", "▣"),
        ("Booking History", "◴"), ("Payments", "$"), ("Invoices", "▤"),
        ("My Reviews", "☆"), ("Notifications", "◉"), ("My Account", "♙"),
    ],
}

COLORS = {
    "navy": "#102238", "navy2": "#18324D", "gold": "#C6A66B",
    "gold_light": "#E8D9B7", "paper": "#F4F5F7", "white": "#FFFFFF",
    "ink": "#243447", "muted": "#788595", "line": "#E2E6EA",
    "green": "#26765B", "red": "#B84C4C",
}


class FormDialog(ctk.CTkToplevel):
    """Small reusable form dialog with explicit values/options and validation."""

    def __init__(
        self,
        parent: ctk.CTk,
        title: str,
        fields: list[tuple[str, str, Any, list[str] | None]],
        on_submit: Callable[[dict[str, str]], None],
    ) -> None:
        super().__init__(parent)
        self.title(title)
        self.geometry("560x680")
        self.minsize(480, 420)
        self.configure(fg_color=COLORS["paper"])
        self.transient(parent)
        self.grab_set()
        self.values: dict[str, Any] = {}
        self.on_submit = on_submit
        self.fields = fields

        ctk.CTkLabel(self, text=title, font=ctk.CTkFont(size=23, weight="bold"),
                     text_color=COLORS["navy"]).pack(anchor="w", padx=28, pady=(24, 6))
        ctk.CTkLabel(self, text="Complete the details below, then save your changes.",
                     text_color=COLORS["muted"]).pack(anchor="w", padx=28, pady=(0, 14))

        body = ctk.CTkScrollableFrame(self, fg_color="transparent")
        body.pack(fill="both", expand=True, padx=20)
        self.widgets: dict[str, Any] = {}
        for label, key, initial, options in fields:
            ctk.CTkLabel(body, text=label, text_color=COLORS["ink"],
                         font=ctk.CTkFont(size=12, weight="bold")).pack(anchor="w", padx=6, pady=(8, 3))
            if options:
                widget = ctk.CTkComboBox(body, values=options, height=38, state="readonly")
                widget.pack(fill="x", padx=5, pady=(0, 4))
                widget.set(str(initial) if initial not in (None, "") else options[0])
            else:
                secret = "password" in key or key in ("current", "new", "confirm")
                widget = ctk.CTkEntry(body, height=38, show="•" if secret else "")
                widget.pack(fill="x", padx=5, pady=(0, 4))
                if initial is not None:
                    widget.insert(0, str(initial))
            self.widgets[key] = widget

        footer = ctk.CTkFrame(self, fg_color="transparent")
        footer.pack(fill="x", padx=26, pady=20)
        ctk.CTkButton(footer, text="Cancel", fg_color=COLORS["white"], hover_color=COLORS["line"],
                      text_color=COLORS["ink"], command=self.destroy, height=40).pack(side="right", padx=(8, 0))
        ctk.CTkButton(footer, text="Save changes", fg_color=COLORS["navy"],
                      hover_color=COLORS["navy2"], command=self.submit, height=40).pack(side="right")

    def submit(self) -> None:
        values = {key: widget.get().strip() for key, widget in self.widgets.items()}
        try:
            self.on_submit(values)
        except (ValidationError, ValueError, LookupError) as exc:
            messagebox.showerror("Unable to save", str(exc), parent=self)
            return
        except Exception as exc:
            messagebox.showerror("Unable to save", f"The operation failed: {exc}", parent=self)
            return
        self.destroy()


class HotelEaseApp(ctk.CTk):
    """Role-aware HotelEase application window."""

    def __init__(self, db: DatabaseManager | None = None) -> None:
        super().__init__()
        ctk.set_appearance_mode("light")
        ctk.set_default_color_theme("blue")
        self.db = db or get_db()
        initialize_schema(self.db)
        seed_database(self.db)
        self.auth = AuthService(self.db)
        self.booking_service = BookingService(self.db)
        self.catalog = CatalogService(self.db)
        self.payment_service = PaymentService(self.db)
        self.reports = ReportService(self.db)
        self.actor: UserSession | None = None
        self.current_page = "Overview"
        self.selected_id: int | None = None
        self.search_var = tk.StringVar()
        self.title("HotelEase | Smart Hotel Management")
        screen_width = self.winfo_screenwidth()
        screen_height = self.winfo_screenheight()
        window_width = max(1120, min(1440, screen_width - 80))
        window_height = max(740, min(820, screen_height - 100))
        self.geometry(f"{window_width}x{window_height}+0+0")
        self.minsize(min(1120, window_width), min(740, window_height))
        self.configure(fg_color=COLORS["paper"])
        self.protocol("WM_DELETE_WINDOW", self.destroy)
        self.show_login()

    @staticmethod
    def create_brand_image() -> Image.Image:
        image = Image.new("RGBA", (96, 96), COLORS["navy"])
        draw = ImageDraw.Draw(image)
        draw.rounded_rectangle((5, 5, 91, 91), radius=20, outline=COLORS["gold"], width=3)
        draw.arc((27, 16, 69, 58), start=180, end=360, fill=COLORS["gold"], width=4)
        draw.rectangle((30, 37, 66, 75), outline=COLORS["gold"], width=3)
        for x in (37, 47, 57):
            draw.line((x, 43, x, 50), fill=COLORS["gold_light"], width=3)
        draw.line((23, 76, 73, 76), fill=COLORS["gold"], width=3)
        return image

    def clear(self) -> None:
        for child in self.winfo_children():
            child.destroy()

    def show_login(self) -> None:
        self.actor = None
        self.clear()
        shell = ctk.CTkFrame(self, fg_color=COLORS["paper"])
        shell.pack(fill="both", expand=True)
        panel = ctk.CTkFrame(shell, fg_color=COLORS["navy"], corner_radius=0, width=520)
        panel.pack(side="left", fill="both", expand=True)
        panel.pack_propagate(False)
        brand = ctk.CTkImage(light_image=self.create_brand_image(), size=(46, 46))
        ctk.CTkLabel(panel, text="H O T E L E A S E", image=brand, compound="left",
                     text_color=COLORS["gold"], font=ctk.CTkFont(size=14, weight="bold"),
                     padx=12).pack(anchor="w", padx=64, pady=(100, 26))
        ctk.CTkLabel(panel, text="Hospitality,\nbeautifully managed.", justify="left",
                     text_color=COLORS["white"], font=ctk.CTkFont(size=39, weight="bold")).pack(anchor="w", padx=64)
        ctk.CTkLabel(panel, text="A connected command center for every guest journey.",
                     text_color="#C5D0DB", font=ctk.CTkFont(size=15)).pack(anchor="w", padx=64, pady=(18, 30))
        ctk.CTkFrame(panel, height=1, fg_color="#3A4B5D").pack(fill="x", padx=64, pady=14)
        ctk.CTkLabel(panel, text="ROOMS  ·  GUESTS  ·  EXPERIENCES", text_color=COLORS["gold_light"],
                     font=ctk.CTkFont(size=11, weight="bold")).pack(anchor="w", padx=64, pady=12)

        form = ctk.CTkFrame(shell, fg_color=COLORS["white"], corner_radius=0, width=610)
        form.pack(side="right", fill="both", expand=True)
        form.pack_propagate(False)
        card = ctk.CTkFrame(form, fg_color="transparent", width=400)
        card.place(relx=0.5, rely=0.48, anchor="center")
        ctk.CTkLabel(card, text="Welcome back", text_color=COLORS["navy"],
                     font=ctk.CTkFont(size=29, weight="bold")).pack(anchor="w")
        ctk.CTkLabel(card, text="Sign in to your HotelEase workspace",
                     text_color=COLORS["muted"]).pack(anchor="w", pady=(5, 28))
        ctk.CTkLabel(card, text="USERNAME OR EMAIL", text_color=COLORS["muted"],
                     font=ctk.CTkFont(size=10, weight="bold")).pack(anchor="w", pady=(0, 7))
        identity = ctk.CTkEntry(card, width=390, height=46, placeholder_text="Enter your username or email")
        identity.pack()
        ctk.CTkLabel(card, text="PASSWORD", text_color=COLORS["muted"],
                     font=ctk.CTkFont(size=10, weight="bold")).pack(anchor="w", pady=(17, 7))
        password = ctk.CTkEntry(card, width=390, height=46, show="•", placeholder_text="Enter your password")
        password.pack()

        def do_login(event: Any = None) -> None:
            try:
                self.actor = self.auth.login(identity.get(), password.get())
            except ValidationError as exc:
                messagebox.showerror("Sign in failed", str(exc), parent=self)
                return
            self.show_shell()

        password.bind("<Return>", do_login)
        ctk.CTkButton(card, text="Sign in", width=390, height=46, fg_color=COLORS["navy"],
                      hover_color=COLORS["navy2"], command=do_login).pack(pady=(22, 12))
        links = ctk.CTkFrame(card, fg_color="transparent")
        links.pack(fill="x")
        ctk.CTkButton(links, text="Create a guest account", fg_color="transparent",
                      text_color=COLORS["navy"], hover_color=COLORS["paper"],
                      command=self.show_register).pack(side="left")
        ctk.CTkLabel(card, text="Demo: admin / Admin@123  ·  staff / Staff@123  ·  guest / Guest@123",
                     text_color=COLORS["muted"], font=ctk.CTkFont(size=10)).pack(anchor="w", pady=(25, 0))

    def show_register(self) -> None:
        fields = [
            ("Full name", "full_name", "", None), ("Username", "username", "", None),
            ("Email", "email", "", None), ("Phone", "phone", "", None),
            ("Password", "password", "", None), ("Confirm password", "confirm", "", None),
            ("Address", "address", "", None), ("Nationality", "nationality", "", None),
        ]

        def register(values: dict[str, str]) -> None:
            self.actor = self.auth.register_customer(
                values["full_name"], values["username"], values["email"], values["phone"],
                values["password"], values["confirm"], values["address"], values["nationality"],
            )
            messagebox.showinfo("Welcome", "Your guest account is ready.", parent=self)
            self.show_shell()

        FormDialog(self, "Create your guest account", fields, register)

    def show_shell(self) -> None:
        if self.actor is None:
            self.show_login()
            return
        self.current_page = "Overview"
        self.clear()
        root = ctk.CTkFrame(self, fg_color=COLORS["paper"])
        root.pack(fill="both", expand=True)
        sidebar = ctk.CTkFrame(root, width=250, fg_color=COLORS["navy"], corner_radius=0)
        sidebar.pack(side="left", fill="y")
        sidebar.pack_propagate(False)
        self.brand_icon = ctk.CTkImage(light_image=self.create_brand_image(), size=(38, 38))
        ctk.CTkLabel(sidebar, text="HOTEL EASE", image=self.brand_icon, compound="left",
                     text_color=COLORS["gold"], font=ctk.CTkFont(size=17, weight="bold"),
                     padx=8).pack(anchor="w", padx=18, pady=(20, 2))
        ctk.CTkLabel(sidebar, text="SMART HOTEL MANAGEMENT", text_color="#AAB8C6",
                     font=ctk.CTkFont(size=9, weight="bold")).pack(anchor="w", padx=25, pady=(0, 20))
        ctk.CTkFrame(sidebar, height=1, fg_color="#31465A").pack(fill="x", padx=18, pady=(0, 14))
        nav = ctk.CTkScrollableFrame(sidebar, fg_color="transparent", scrollbar_button_color="#31465A")
        nav.pack(fill="both", expand=True, padx=8)
        for label, icon in NAV_ITEMS[self.actor.role]:
            ctk.CTkButton(
                nav, text=f"{icon}   {label}", anchor="w", height=40, corner_radius=8,
                fg_color=COLORS["navy2"] if label == self.current_page else "transparent",
                hover_color=COLORS["navy2"], text_color=COLORS["gold_light"] if label == self.current_page else "#D0D9E1",
                font=ctk.CTkFont(size=13), command=lambda page=label: self.show_page(page),
            ).pack(fill="x", padx=5, pady=2)
        bottom = ctk.CTkFrame(sidebar, fg_color="transparent")
        bottom.pack(fill="x", padx=14, pady=16)
        ctk.CTkLabel(bottom, text=self.actor.full_name, text_color=COLORS["white"],
                     font=ctk.CTkFont(size=12, weight="bold")).pack(anchor="w", padx=6)
        ctk.CTkLabel(bottom, text=self.actor.role.upper(), text_color=COLORS["gold"],
                     font=ctk.CTkFont(size=9, weight="bold")).pack(anchor="w", padx=6, pady=(2, 8))
        ctk.CTkButton(bottom, text="Sign out", fg_color="#233A51", hover_color="#354D65",
                      command=self.show_login, height=34).pack(fill="x")

        self.content = ctk.CTkFrame(root, fg_color=COLORS["paper"], corner_radius=0)
        self.content.pack(side="right", fill="both", expand=True)
        self.show_page(self.current_page)

    def show_page(self, page: str) -> None:
        if self.actor is not None:
            allowed = {label for label, _icon in NAV_ITEMS[self.actor.role]}
            if page not in allowed:
                messagebox.showerror("Access restricted", "Your role does not have access to this workspace.", parent=self)
                return
        self.current_page = page
        if not hasattr(self, "content") or not self.content.winfo_exists():
            return
        for child in self.content.winfo_children():
            child.destroy()
        self.selected_id = None
        if page == "Overview":
            self.render_dashboard()
        elif page in ("Availability", "Find a Room"):
            self.render_availability()
        elif page == "Settings":
            self.render_settings()
        elif page == "Reports":
            self.render_reports()
        elif page in ("My Account",):
            self.render_account()
        else:
            self.render_table(page)
        self.update_nav_state()

    def update_nav_state(self) -> None:
        for child in self.winfo_children():
            for item in child.winfo_children():
                if isinstance(item, ctk.CTkFrame) and item.winfo_width() <= 260:
                    for nav in item.winfo_children():
                        if isinstance(nav, ctk.CTkScrollableFrame):
                            for button in nav.winfo_children():
                                if isinstance(button, ctk.CTkButton):
                                    active = button.cget("text").endswith(self.current_page)
                                    button.configure(fg_color=COLORS["navy2"] if active else "transparent",
                                                     text_color=COLORS["gold_light"] if active else "#D0D9E1")

    def page_header(self, title: str, subtitle: str) -> ctk.CTkFrame:
        header = ctk.CTkFrame(self.content, fg_color="transparent")
        header.pack(fill="x", padx=32, pady=(26, 15))
        ctk.CTkLabel(header, text=title, text_color=COLORS["navy"],
                     font=ctk.CTkFont(size=27, weight="bold")).pack(anchor="w")
        ctk.CTkLabel(header, text=subtitle, text_color=COLORS["muted"],
                     font=ctk.CTkFont(size=12)).pack(anchor="w", pady=(3, 0))
        return header

    def render_dashboard(self) -> None:
        actor = self.actor
        assert actor is not None
        name = actor.full_name.split()[0]
        self.page_header(f"Good evening, {name}", f"{date.today().strftime('%A, %B %d, %Y')}  ·  Your hotel at a glance")
        if actor.role == "Customer":
            customer_id = actor.customer_id or -1
            bookings = BookingRepository(self.db).list_all(customer_id=customer_id)
            active = sum(row["status"] in ("Confirmed", "Pending", "Checked-In") for row in bookings)
            self.metric_row([
                ("MY STAYS", str(len(bookings)), "All-time reservations"),
                ("UPCOMING", str(active), "Confirmed or in progress"),
                ("NIGHTS BOOKED", str(sum(max(0, (date.fromisoformat(r["check_out_date"]) - date.fromisoformat(r["check_in_date"])).days) for r in bookings)), "Across your visits"),
                ("GUEST TIER", "Guest", actor.email),
            ])
            self.table_panel("Your recent stays", ["Reference", "Room", "Arrival", "Departure", "Status", "Total"],
                             [[r["booking_ref"], r["room_number"], r["check_in_date"], r["check_out_date"], r["status"], f"${r['total_amount']:,.2f}"] for r in bookings[:6]])
            return

        stats = self.db.execute_one("""
            SELECT
              (SELECT COUNT(*) FROM rooms) AS rooms,
              (SELECT COUNT(*) FROM rooms WHERE status = 'Occupied') AS occupied,
              (SELECT COUNT(*) FROM bookings WHERE status IN ('Confirmed','Pending','Checked-In')) AS active,
              (SELECT COUNT(*) FROM customers) AS guests,
              (SELECT COALESCE(SUM(amount),0) FROM payments WHERE status='Completed'
                 AND substr(payment_date,1,7)=substr(date('now'),1,7)) AS revenue,
              (SELECT COUNT(*) FROM bookings WHERE status='Checked-In') AS in_house
        """) or {}
        self.metric_row([
            ("MONTHLY REVENUE", f"${stats.get('revenue', 0):,.0f}", "Settled payments this month"),
            ("OCCUPANCY", f"{round(stats.get('occupied', 0) * 100 / max(stats.get('rooms', 1), 1))}%", f"{stats.get('occupied', 0)} of {stats.get('rooms', 0)} rooms occupied"),
            ("ACTIVE BOOKINGS", str(stats.get("active", 0)), f"{stats.get('in_house', 0)} guests in house"),
            ("REGISTERED GUESTS", str(stats.get("guests", 0)), "Guest relationships"),
        ])
        lower = ctk.CTkFrame(self.content, fg_color="transparent")
        lower.pack(fill="both", expand=True, padx=32, pady=(0, 25))
        chart_card = ctk.CTkFrame(lower, fg_color=COLORS["white"], corner_radius=12)
        chart_card.pack(side="left", fill="both", expand=True, padx=(0, 10))
        ctk.CTkLabel(chart_card, text="Revenue performance", text_color=COLORS["navy"],
                     font=ctk.CTkFont(size=15, weight="bold")).pack(anchor="w", padx=18, pady=(16, 0))
        fig = Figure(figsize=(6, 3), dpi=100, facecolor=COLORS["white"])
        ax = fig.add_subplot(111)
        month_rows = self.db.execute_query("""
            SELECT substr(payment_date,1,7) AS month, SUM(amount) AS revenue
            FROM payments WHERE status='Completed'
            GROUP BY month ORDER BY month DESC LIMIT 6
        """)
        month_rows.reverse()
        labels = [r["month"][5:] for r in month_rows] or ["—"]
        amounts = [r["revenue"] for r in month_rows] or [0]
        ax.bar(labels, amounts, color=COLORS["gold"], width=0.58)
        ax.set_ylabel("Revenue ($)", color=COLORS["muted"])
        ax.spines[["top", "right", "left"]].set_visible(False)
        ax.spines["bottom"].set_color(COLORS["line"])
        ax.tick_params(colors=COLORS["muted"], length=0)
        ax.grid(axis="y", color=COLORS["line"], linewidth=0.6)
        ax.set_axisbelow(True)
        fig.tight_layout()
        canvas = FigureCanvasTkAgg(fig, master=chart_card)
        canvas.draw()
        canvas.get_tk_widget().pack(fill="both", expand=True, padx=12, pady=(2, 12))

        recent = BookingRepository(self.db).list_all()
        recent_card = ctk.CTkFrame(lower, fg_color=COLORS["white"], corner_radius=12, width=370)
        recent_card.pack(side="right", fill="both", padx=(10, 0))
        recent_card.pack_propagate(False)
        ctk.CTkLabel(recent_card, text="Latest reservations", text_color=COLORS["navy"],
                     font=ctk.CTkFont(size=15, weight="bold")).pack(anchor="w", padx=18, pady=(16, 10))
        for row in recent[:6]:
            item = ctk.CTkFrame(recent_card, fg_color=COLORS["paper"], corner_radius=8)
            item.pack(fill="x", padx=14, pady=5)
            ctk.CTkLabel(item, text=f"{row['customer_name']}  ·  {row['booking_ref']}",
                         text_color=COLORS["ink"], font=ctk.CTkFont(size=11, weight="bold")).pack(anchor="w", padx=10, pady=(8, 2))
            ctk.CTkLabel(item, text=f"Room {row['room_number']}   /   {row['status']}",
                         text_color=COLORS["muted"], font=ctk.CTkFont(size=10)).pack(anchor="w", padx=10, pady=(0, 8))

    def metric_row(self, metrics: list[tuple[str, str, str]]) -> None:
        row = ctk.CTkFrame(self.content, fg_color="transparent")
        row.pack(fill="x", padx=32, pady=(0, 18))
        for index, (label, value, note) in enumerate(metrics):
            card = ctk.CTkFrame(row, fg_color=COLORS["white"], corner_radius=12)
            card.pack(side="left", fill="x", expand=True, padx=(0, 12 if index < len(metrics) - 1 else 0))
            ctk.CTkLabel(card, text=label, text_color=COLORS["muted"],
                         font=ctk.CTkFont(size=10, weight="bold")).pack(anchor="w", padx=17, pady=(15, 3))
            ctk.CTkLabel(card, text=value, text_color=COLORS["navy"],
                         font=ctk.CTkFont(size=27, weight="bold")).pack(anchor="w", padx=17)
            ctk.CTkLabel(card, text=note, text_color=COLORS["muted"],
                         font=ctk.CTkFont(size=10)).pack(anchor="w", padx=17, pady=(2, 15))

    def table_panel(self, title: str, columns: list[str], rows: list[list[Any]]) -> None:
        panel = ctk.CTkFrame(self.content, fg_color=COLORS["white"], corner_radius=12)
        panel.pack(fill="both", expand=True, padx=32, pady=(0, 28))
        ctk.CTkLabel(panel, text=title, text_color=COLORS["navy"],
                     font=ctk.CTkFont(size=15, weight="bold")).pack(anchor="w", padx=18, pady=16)
        tree = ttk.Treeview(panel, columns=columns, show="headings", height=10)
        self.style_tree()
        for column in columns:
            tree.heading(column, text=column.upper())
            tree.column(column, width=130, minwidth=80, anchor="w")
        for values in rows:
            tree.insert("", "end", values=values)
        tree.pack(fill="both", expand=True, padx=12, pady=(0, 12))

    def style_tree(self) -> None:
        style = ttk.Style(self)
        style.theme_use("clam")
        style.configure("Treeview", background=COLORS["white"], fieldbackground=COLORS["white"],
                        foreground=COLORS["ink"], rowheight=36, borderwidth=0, font=("Segoe UI", 10))
        style.configure("Treeview.Heading", background=COLORS["paper"], foreground=COLORS["muted"],
                        relief="flat", font=("Segoe UI", 9, "bold"), padding=(8, 10))
        style.map("Treeview", background=[("selected", "#EAE1D0")],
                  foreground=[("selected", COLORS["navy"])])

    def render_table(self, page: str) -> None:
        actor = self.actor
        assert actor is not None
        subtitle = {
            "Bookings": "Reservations, guest journeys, and stay operations.",
            "My Bookings": "Manage your upcoming stays and payment balance.",
            "Booking History": "Your completed and cancelled stays.",
            "Rooms": "Manage room inventory, rates, and housekeeping status.",
            "Customers": "Guest profiles, preferences, and loyalty details.",
            "Staff": "Team directory and staff access.",
            "Room Categories": "Room types, pricing, occupancy, and amenities.",
            "Payments": "Payment transactions and refunds.",
            "Invoices": "Guest folios and outstanding balances.",
            "Reviews": "Guest feedback and management responses.",
            "My Reviews": "Your published guest feedback.",
            "Notifications": "Important updates from your hotel.",
            "Activity Log": "Auditable changes and operational events.",
        }.get(page, "")
        self.page_header(page, subtitle)
        toolbar = ctk.CTkFrame(self.content, fg_color="transparent")
        toolbar.pack(fill="x", padx=32, pady=(0, 12))
        self.search_var = tk.StringVar()
        search = ctk.CTkEntry(toolbar, width=280, height=38, textvariable=self.search_var,
                              placeholder_text="Search this list")
        search.pack(side="left")
        search.bind("<Return>", lambda _event: self.populate_table(page))
        ctk.CTkButton(toolbar, text="Search", width=84, height=38, fg_color=COLORS["navy"],
                      command=lambda: self.populate_table(page)).pack(side="left", padx=8)

        actions = ctk.CTkFrame(toolbar, fg_color="transparent")
        actions.pack(side="right")
        self.table = ttk.Treeview(self.content, show="headings", selectmode="browse")
        self.style_tree()
        scroll = ttk.Scrollbar(self.content, orient="vertical", command=self.table.yview)
        self.table.configure(yscrollcommand=scroll.set)
        self.table.pack(side="left", fill="both", expand=True, padx=(32, 0), pady=(0, 24))
        scroll.pack(side="right", fill="y", padx=(0, 32), pady=(0, 24))
        self.table.bind("<<TreeviewSelect>>", lambda _event: self.capture_selection())
        self.table.bind("<Double-1>", lambda _event: self.edit_selected(page))

        if page in ("Customers", "Rooms", "Room Categories", "Staff") and actor.role in ("Admin", "Staff"):
            ctk.CTkButton(actions, text="＋  Add new", fg_color=COLORS["navy"], hover_color=COLORS["navy2"],
                          command=lambda: self.add_record(page), height=38).pack(side="left", padx=4)
            ctk.CTkButton(actions, text="Edit selected", fg_color="#E9EEF4", text_color=COLORS["navy"],
                          command=lambda: self.edit_selected(page), height=38).pack(side="left", padx=4)
            if actor.role == "Admin":
                ctk.CTkButton(actions, text="Delete", fg_color="#F5E8E8", text_color=COLORS["red"],
                              command=lambda: self.delete_record(page), height=38).pack(side="left", padx=4)
        if page in ("Bookings", "My Bookings") and actor.role in ("Admin", "Staff"):
            ctk.CTkButton(actions, text="＋  New reservation", fg_color=COLORS["navy"],
                          command=self.create_reservation_dialog, height=38).pack(side="left", padx=4)
        if page in ("Bookings", "My Bookings") and actor.role == "Customer":
            ctk.CTkButton(actions, text="＋  Find a room", fg_color=COLORS["navy"],
                          command=lambda: self.show_page("Find a Room"), height=38).pack(side="left", padx=4)
        if page == "Payments" and actor.role in ("Admin", "Staff", "Customer"):
            ctk.CTkButton(actions, text="Record payment", fg_color=COLORS["navy"],
                          command=self.payment_dialog, height=38).pack(side="left", padx=4)
        if page in ("Bookings", "My Bookings"):
            if actor.role in ("Admin", "Staff"):
                ctk.CTkButton(actions, text="Edit stay", fg_color="#E9EEF4", text_color=COLORS["navy"],
                              command=self.edit_booking, height=38).pack(side="left", padx=4)
            if actor.role in ("Admin", "Staff"):
                ctk.CTkButton(actions, text="Check in", fg_color=COLORS["green"],
                              command=lambda: self.booking_action("checkin"), height=38).pack(side="left", padx=4)
                ctk.CTkButton(actions, text="Check out", fg_color=COLORS["gold"],
                              text_color=COLORS["navy"], command=lambda: self.booking_action("checkout"), height=38).pack(side="left", padx=4)
                ctk.CTkButton(actions, text="Confirm", fg_color="#E9EEF4", text_color=COLORS["navy"],
                              command=lambda: self.booking_action("confirm"), height=38).pack(side="left", padx=4)
            ctk.CTkButton(actions, text="Cancel booking", fg_color="#F5E8E8", text_color=COLORS["red"],
                          command=lambda: self.booking_action("cancel"), height=38).pack(side="left", padx=4)
        if page == "Invoices":
            ctk.CTkButton(actions, text="Export invoice PDF", fg_color=COLORS["navy"],
                          command=self.export_invoice, height=38).pack(side="left", padx=4)
        if page == "Reviews" and actor.role in ("Admin", "Staff"):
            ctk.CTkButton(actions, text="Respond", fg_color=COLORS["navy"],
                          command=self.respond_review, height=38).pack(side="left", padx=4)
        if page == "My Reviews":
            ctk.CTkButton(actions, text="Write a review", fg_color=COLORS["navy"],
                          command=self.create_review, height=38).pack(side="left", padx=4)
        if page == "Notifications":
            ctk.CTkButton(actions, text="Mark all read", fg_color=COLORS["navy"],
                          command=self.mark_notifications_read, height=38).pack(side="left", padx=4)
            ctk.CTkButton(actions, text="Mark selected read", fg_color="#E9EEF4", text_color=COLORS["navy"],
                          command=self.mark_notification_read, height=38).pack(side="left", padx=4)
        if page == "Staff" and actor.role == "Admin":
            ctk.CTkButton(actions, text="Provision login", fg_color="#E9EEF4", text_color=COLORS["navy"],
                          command=self.provision_staff_login, height=38).pack(side="left", padx=4)
        if page == "Payments" and actor.role == "Admin":
            ctk.CTkButton(actions, text="Refund", fg_color="#F5E8E8", text_color=COLORS["red"],
                          command=self.refund_selected, height=38).pack(side="left", padx=4)
        if page == "Activity Log" and actor.role == "Admin":
            ctk.CTkButton(actions, text="Create database backup", fg_color=COLORS["navy"],
                          command=self.create_backup, height=38).pack(side="left", padx=4)
        self.populate_table(page)

    def populate_table(self, page: str) -> None:
        actor = self.actor
        assert actor is not None
        query = self.search_var.get().strip()
        if page in ("Bookings", "My Bookings", "Booking History"):
            rows = BookingRepository(self.db).list_all(
                search=query,
                customer_id=actor.customer_id if actor.role == "Customer" else None,
                history_only=page == "Booking History",
            )
            columns = ["Reference", "Guest", "Room", "Category", "Arrival", "Departure", "Status", "Total", "Balance"]
            values = [[r["booking_ref"], r["customer_name"], r["room_number"], r["category_name"], r["check_in_date"],
                       r["check_out_date"], r["status"], f"${r['total_amount']:,.2f}", f"${r['balance_due']:,.2f}"] for r in rows]
        elif page == "Rooms":
            rows = RoomRepository(self.db).list_all(search=query)
            columns = ["Room", "Category", "Floor", "Status", "Rate", "Max guests", "Bed"]
            values = [[r["room_number"], r["category_name"], r["floor"], r["status"], f"${r['effective_rate']:,.2f}",
                       r["max_occupancy"], r["bed_type"]] for r in rows]
        elif page == "Customers":
            rows = CustomerRepository(self.db).list_all(search=query)
            columns = ["Guest", "Email", "Phone", "Tier", "Bookings", "Lifetime spend"]
            values = [[r["full_name"], r["email"], r["phone"], r["vip_tier"], r["total_bookings"], f"${r['total_spent']:,.2f}"] for r in rows]
        elif page == "Staff":
            rows = StaffRepository(self.db).list_all(search=query)
            columns = ["Employee code", "Name", "Department", "Position", "Email", "Shift", "Status"]
            values = [[r["employee_code"], r["full_name"], r["department"], r["position"], r["email"], r["shift"],
                       "Active" if r["is_active"] else "Inactive"] for r in rows]
        elif page == "Room Categories":
            rows = RoomCategoryRepository(self.db).list_all()
            columns = ["Category", "Description", "Rate / night", "Max occupancy", "Beds", "Area sq ft", "Rooms"]
            values = [[r["name"], r["description"], f"${r['base_rate']:,.2f}", r["max_occupancy"], r["bed_type"],
                       r["area_sqft"], r["room_count"]] for r in rows]
        elif page == "Payments":
            rows = PaymentRepository(self.db).list_all(query, actor.customer_id if actor.role == "Customer" else None)
            columns = ["Payment ref", "Booking", "Guest", "Room", "Amount", "Method", "Status", "Date"]
            values = [[r["payment_ref"], r["booking_ref"], r["customer_name"], r["room_number"], f"${r['amount']:,.2f}",
                       r["payment_method"], r["status"], r["payment_date"]] for r in rows]
        elif page == "Invoices":
            rows = InvoiceRepository(self.db).list_all(query, actor.customer_id if actor.role == "Customer" else None)
            columns = ["Invoice", "Booking", "Guest", "Room", "Total", "Paid", "Balance", "Status", "Due"]
            values = [[r["invoice_number"], r["booking_ref"], r["customer_name"], r["room_number"],
                       f"${r['total_amount']:,.2f}", f"${r['amount_paid']:,.2f}", f"${r['balance_due']:,.2f}",
                       r["status"], r["due_date"]] for r in rows]
        elif page in ("Reviews", "My Reviews"):
            rows = ReviewRepository(self.db).list_all(customer_id=actor.customer_id if actor.role == "Customer" else None)
            columns = ["Guest", "Rating", "Title", "Comment", "Room", "Booking", "Response", "Date"]
            values = [[r["customer_name"], "★" * r["rating"], r["title"], r["comment"], r["room_number"] or "—",
                       r["booking_ref"] or "—", r["staff_response"] or "—", r["created_at"]] for r in rows]
        elif page == "Notifications":
            rows = NotificationRepository(self.db).list_for_user(actor.user_id, actor.role)
            columns = ["Title", "Message", "Type", "Read", "Created"]
            values = [[r["title"], r["message"], r["category"], "Yes" if r["is_read"] else "No", r["created_at"]] for r in rows]
        elif page == "Activity Log":
            rows = ActivityLogRepository(self.db).list_recent()
            columns = ["User", "Role", "Action", "Module", "Details", "Date"]
            values = [[r["username"], r["role"], r["action"], r["module"], r["details"], r["created_at"]] for r in rows]
        else:
            columns, values, rows = ["Message"], [["No records for this view."]], []
        self.table.delete(*self.table.get_children())
        self.table["columns"] = ["_id"] + columns
        self.table.heading("_id", text="")
        self.table.column("_id", width=0, minwidth=0, stretch=False)
        for col in columns:
            self.table.heading(col, text=col.upper())
            self.table.column(col, width=max(110, min(220, int(980 / max(1, len(columns))))), minwidth=90, anchor="w")
        for index, row in enumerate(values):
            entity_id = rows[index]["id"] if index < len(rows) else ""
            self.table.insert("", "end", values=[entity_id] + row, tags=("even" if index % 2 == 0 else "odd",))
        self.table.tag_configure("even", background=COLORS["white"])
        self.table.tag_configure("odd", background="#FAFBFC")

    def capture_selection(self) -> None:
        selection = self.table.selection()
        if not selection:
            self.selected_id = None
            return
        item = self.table.item(selection[0], "values")
        try:
            self.selected_id = int(item[0])
        except (IndexError, ValueError):
            self.selected_id = None

    def selected(self, entity: str = "record") -> int | None:
        self.capture_selection()
        if self.selected_id is None:
            messagebox.showinfo("Select a record", f"Select a {entity} from the table first.", parent=self)
        return self.selected_id

    def _open_form(self, title: str, fields: list[tuple[str, str, Any, list[str] | None]],
                   action: Callable[[dict[str, str]], None]) -> None:
        FormDialog(self, title, fields, lambda values: (action(values), self.refresh()))

    def refresh(self) -> None:
        self.show_page(self.current_page)

    def add_record(self, page: str) -> None:
        if page == "Customers":
            fields = [
                ("Full name", "full_name", "", None), ("Email", "email", "", None),
                ("Phone", "phone", "", None), ("Address", "address", "", None),
                ("ID / passport", "id_number", "", None), ("Nationality", "nationality", "", None),
                ("Guest tier", "vip_tier", "Standard", ["Standard", "Silver", "Gold", "Platinum"]),
                ("Preferences / notes", "notes", "", None),
            ]
            self._open_form("Add guest profile", fields, lambda v: self.catalog.save_customer(self.actor, v))
        elif page == "Staff":
            fields = [
                ("Employee code", "employee_code", "", None), ("Full name", "full_name", "", None),
                ("Email", "email", "", None), ("Phone", "phone", "", None),
                ("Department", "department", STAFF_DEPARTMENTS[0], list(STAFF_DEPARTMENTS)),
                ("Position", "position", "", None), ("Shift", "shift", "Morning", ["Morning", "Afternoon", "Night"]),
                ("Annual salary", "salary", "0", None), ("Hire date (YYYY-MM-DD)", "hire_date", date.today().isoformat(), None),
                ("Employment status", "is_active", "Active", ["Active", "Inactive"]),
            ]
            self._open_form("Add team member", fields, lambda v: self.catalog.save_staff(self.actor, v))
        elif page == "Room Categories":
            fields = [
                ("Category name", "name", "", None), ("Description", "description", "", None),
                ("Nightly base rate", "base_rate", "", None), ("Maximum occupancy", "max_occupancy", "2", None),
                ("Bed configuration", "bed_type", "1 Queen Bed", None), ("Area (sq ft)", "area_sqft", "320", None),
                ("Amenities", "amenities", "", None),
            ]
            self._open_form("Add room category", fields, lambda v: self.catalog.save_category(self.actor, v))
        elif page == "Rooms":
            categories = RoomCategoryRepository(self.db).list_all()
            category_choices = [f"{r['id']} — {r['name']}" for r in categories]
            fields = [
                ("Room number", "room_number", "", None),
                ("Category ID — name", "category_id", category_choices[0] if category_choices else "", category_choices),
                ("Floor", "floor", "1", None), ("Status", "status", "Available", list(ROOM_STATUSES)),
                ("Custom nightly rate (optional)", "rate_override", "", None), ("Notes", "notes", "", None),
            ]
            self._open_form("Add room", fields, lambda v: self.catalog.save_room(
                self.actor, {**v, "category_id": v["category_id"].split(" — ", 1)[0]}))

    def edit_selected(self, page: str) -> None:
        entity_id = self.selected("record")
        if entity_id is None:
            return
        if page == "Customers":
            row = CustomerRepository(self.db).get_by_id(entity_id)
            if not row:
                return
            fields = [
                ("Full name", "full_name", row["full_name"], None), ("Email", "email", row["email"], None),
                ("Phone", "phone", row["phone"], None), ("Address", "address", row["address"], None),
                ("ID / passport", "id_number", row["id_number"], None), ("Nationality", "nationality", row["nationality"], None),
                ("Guest tier", "vip_tier", row["vip_tier"], ["Standard", "Silver", "Gold", "Platinum"]),
                ("Preferences / notes", "notes", row["notes"], None),
            ]
            self._open_form("Edit guest profile", fields, lambda v: self.catalog.save_customer(self.actor, v, entity_id))
        elif page == "Staff":
            row = StaffRepository(self.db).get_by_id(entity_id)
            fields = [
                ("Employee code", "employee_code", row["employee_code"], None), ("Full name", "full_name", row["full_name"], None),
                ("Email", "email", row["email"], None), ("Phone", "phone", row["phone"], None),
                ("Department", "department", row["department"], list(STAFF_DEPARTMENTS)),
                ("Position", "position", row["position"], None), ("Shift", "shift", row["shift"], ["Morning", "Afternoon", "Night"]),
                ("Annual salary", "salary", row["salary"], None), ("Hire date (YYYY-MM-DD)", "hire_date", row["hire_date"], None),
                ("Employment status", "is_active", "Active" if row["is_active"] else "Inactive", ["Active", "Inactive"]),
            ]
            self._open_form("Edit team member", fields, lambda v: self.catalog.save_staff(self.actor, v, entity_id))
        elif page == "Rooms":
            row = RoomRepository(self.db).get_by_id(entity_id)
            categories = RoomCategoryRepository(self.db).list_all()
            choices = [f"{r['id']} — {r['name']}" for r in categories]
            selection = next((f"{r['id']} — {r['name']}" for r in categories if r["id"] == row["category_id"]), "")
            fields = [
                ("Room number", "room_number", row["room_number"], None), ("Category ID — name", "category_id", selection, choices),
                ("Floor", "floor", row["floor"], None), ("Status", "status", row["status"], list(ROOM_STATUSES)),
                ("Custom nightly rate (optional)", "rate_override", row["rate_override"] or "", None), ("Notes", "notes", row["notes"], None),
            ]
            self._open_form("Edit room", fields, lambda v: self.catalog.save_room(
                self.actor, {**v, "category_id": v["category_id"].split(" — ", 1)[0]}, entity_id))
        elif page == "Room Categories":
            row = RoomCategoryRepository(self.db).get_by_id(entity_id)
            fields = [
                ("Category name", "name", row["name"], None), ("Description", "description", row["description"], None),
                ("Nightly base rate", "base_rate", row["base_rate"], None), ("Maximum occupancy", "max_occupancy", row["max_occupancy"], None),
                ("Bed configuration", "bed_type", row["bed_type"], None), ("Area (sq ft)", "area_sqft", row["area_sqft"], None),
                ("Amenities", "amenities", row["amenities"], None),
            ]
            self._open_form("Edit room category", fields, lambda v: self.catalog.save_category(self.actor, v, entity_id))

    def delete_record(self, page: str) -> None:
        actor = self.actor
        assert actor is not None
        record_id = self.selected("record")
        if record_id is None:
            return
        if not messagebox.askyesno("Delete record", f"Delete this {page.lower()} record? This may be blocked if it is in use.", parent=self):
            return
        try:
            if page == "Customers":
                self.catalog.delete_customer(actor, record_id)
            elif page == "Staff":
                self.catalog.delete_staff(actor, record_id)
            elif page == "Rooms":
                self.catalog.delete_room(actor, record_id)
            elif page == "Room Categories":
                self.catalog.delete_category(actor, record_id)
            self.refresh()
        except (ValidationError, ValueError) as exc:
            messagebox.showerror("Delete failed", str(exc), parent=self)

    def edit_booking(self) -> None:
        actor = self.actor
        assert actor is not None
        booking_id = self.selected("booking")
        if booking_id is None:
            return
        if actor.role == "Customer":
            messagebox.showerror("Access restricted", "Customers cannot edit a reservation after it is created.", parent=self)
            return
        row = BookingRepository(self.db).get_by_id(booking_id)
        if not row:
            messagebox.showerror("Booking", "The selected booking no longer exists.", parent=self)
            return
        fields = [
            ("Check-in (YYYY-MM-DD)", "check_in_date", row["check_in_date"], None),
            ("Check-out (YYYY-MM-DD)", "check_out_date", row["check_out_date"], None),
            ("Number of guests", "guests_count", row["guests_count"], None),
            ("Special requests", "special_requests", row["special_requests"], None),
        ]
        self._open_form("Edit reservation details", fields, lambda v: self.booking_service.update_booking_dates_or_notes(
            actor, booking_id, v["check_in_date"], v["check_out_date"],
            int(v["guests_count"]), v["special_requests"]))

    def create_reservation_dialog(self) -> None:
        actor = self.actor
        assert actor is not None
        customers = CustomerRepository(self.db).list_all()
        rooms = RoomRepository(self.db).list_all(status_filter="Available")
        if not customers or not rooms:
            messagebox.showinfo("Reservations", "Add a guest and ensure at least one room is available first.", parent=self)
            return
        guest_options = [f"{r['id']} — {r['full_name']} ({r['email']})" for r in customers]
        room_options = [f"{r['id']} — Room {r['room_number']} · {r['category_name']} · ${r['effective_rate']:.2f}" for r in rooms]
        fields = [
            ("Guest", "customer_id", guest_options[0], guest_options),
            ("Room", "room_id", room_options[0], room_options),
            ("Check-in (YYYY-MM-DD)", "check_in_date", date.today().isoformat(), None),
            ("Check-out (YYYY-MM-DD)", "check_out_date", (date.today() + timedelta(days=1)).isoformat(), None),
            ("Number of guests", "guests_count", "1", None),
            ("Status", "status", "Confirmed", ["Confirmed", "Pending"]),
            ("Special requests", "special_requests", "", None),
        ]

        def create(values: dict[str, str]) -> None:
            self.booking_service.create_reservation(
                actor, int(values["customer_id"].split(" — ", 1)[0]),
                int(values["room_id"].split(" — ", 1)[0]), values["check_in_date"],
                values["check_out_date"], int(values["guests_count"]), special_requests=values["special_requests"],
                initial_status=values["status"],
            )
        self._open_form("Create reservation", fields, create)

    def booking_action(self, action: str) -> None:
        actor = self.actor
        assert actor is not None
        booking_id = self.selected("booking")
        if booking_id is None:
            return
        try:
            if action == "checkin":
                self.booking_service.check_in(actor, booking_id)
            elif action == "checkout":
                self.booking_service.check_out(actor, booking_id)
            elif action == "confirm":
                self.booking_service.confirm_booking(actor, booking_id)
            elif action == "cancel":
                if not messagebox.askyesno("Cancel reservation", "Cancel the selected reservation?", parent=self):
                    return
                self.booking_service.cancel_booking(actor, booking_id)
            self.refresh()
        except (ValidationError, ValueError) as exc:
            messagebox.showerror("Reservation action failed", str(exc), parent=self)

    def payment_dialog(self) -> None:
        actor = self.actor
        assert actor is not None
        rows = BookingRepository(self.db).list_all(
            customer_id=actor.customer_id if actor.role == "Customer" else None,
        )
        outstanding = [row for row in rows if row["balance_due"] > 0 and row["status"] != "Cancelled"]
        if not outstanding:
            messagebox.showinfo("Payments", "There are no outstanding balances available to pay.", parent=self)
            return
        choices = [f"{r['id']} — {r['booking_ref']} · {r['customer_name']} · ${r['balance_due']:.2f} due" for r in outstanding]
        fields = [
            ("Booking", "booking", choices[0], choices), ("Amount", "amount", "", None),
            ("Payment method", "method", PAYMENT_METHODS[0], list(PAYMENT_METHODS)), ("Note", "note", "", None),
        ]

        def pay(values: dict[str, str]) -> None:
            result = self.payment_service.record_payment(
                actor, int(values["booking"].split(" — ", 1)[0]), values["amount"], values["method"], values["note"])
            messagebox.showinfo("Payment recorded", f"Payment {result['payment_ref']} was recorded.", parent=self)
        self._open_form("Record a payment", fields, pay)

    def export_invoice(self) -> None:
        invoice_id = self.selected("invoice")
        if invoice_id is None:
            return
        try:
            path = self.reports.create_invoice_pdf(invoice_id)
            messagebox.showinfo("Invoice exported", f"Saved PDF to:\n{path}", parent=self)
        except (ValueError, OSError) as exc:
            messagebox.showerror("Export failed", str(exc), parent=self)

    def refund_selected(self) -> None:
        actor = self.actor
        assert actor is not None
        payment_id = self.selected("payment")
        if payment_id is None:
            return
        if not messagebox.askyesno("Refund payment", "Refund this payment and recalculate the invoice?", parent=self):
            return
        try:
            self.payment_service.refund_payment(actor, payment_id, "Refund initiated by administrator")
            self.refresh()
        except (ValidationError, ValueError) as exc:
            messagebox.showerror("Refund failed", str(exc), parent=self)

    def respond_review(self) -> None:
        review_id = self.selected("review")
        if review_id is None:
            return
        row = self.db.execute_one("SELECT staff_response FROM reviews WHERE id = ?;", (review_id,))
        self._open_form("Respond to guest review", [("Management response", "response", row["staff_response"] or "", None)],
                        lambda v: ReviewRepository(self.db).add_response(
                            review_id, require_non_empty(v["response"], "Response", 2, 1000)))

    def create_review(self) -> None:
        actor = self.actor
        assert actor is not None and actor.customer_id is not None
        bookings = [r for r in BookingRepository(self.db).list_all(customer_id=actor.customer_id)
                    if r["status"] == "Checked-Out"]
        if not bookings:
            messagebox.showinfo("Guest reviews", "Reviews become available after a completed stay.", parent=self)
            return
        options = [f"{r['id']} — {r['booking_ref']} · Room {r['room_number']}" for r in bookings]
        fields = [
            ("Completed stay", "booking", options[0], options), ("Rating (1–5)", "rating", "5", ["1", "2", "3", "4", "5"]),
            ("Review title", "title", "", None), ("Your comments", "comment", "", None),
        ]

        def submit(values: dict[str, str]) -> None:
            booking_id = int(values["booking"].split(" — ", 1)[0])
            booking = BookingRepository(self.db).get_by_id(booking_id)
            ReviewRepository(self.db).create(
                actor.customer_id, validate_rating(values["rating"]),
                require_non_empty(values["title"], "Review title", 3, 100),
                require_non_empty(values["comment"], "Review", 5, 2000),
                booking_id, booking["room_id"])
            record_activity(self.db, "Guest Review Created", "Reviews", booking["booking_ref"],
                            actor.user_id, actor.username, actor.role)
        self._open_form("Share your hotel experience", fields, submit)

    def mark_notification_read(self) -> None:
        notification_id = self.selected("notification")
        if notification_id is None:
            return
        NotificationRepository(self.db).mark_read(notification_id)
        self.refresh()

    def mark_notifications_read(self) -> None:
        actor = self.actor
        assert actor is not None
        NotificationRepository(self.db).mark_all_read(actor.user_id, actor.role)
        self.refresh()

    def create_backup(self) -> None:
        try:
            path = self.db.create_backup()
            messagebox.showinfo("Backup created", f"Database backup saved to:\n{path}", parent=self)
        except OSError as exc:
            messagebox.showerror("Backup failed", str(exc), parent=self)

    def provision_staff_login(self) -> None:
        staff_id = self.selected("staff member")
        if staff_id is None:
            return
        row = StaffRepository(self.db).get_by_id(staff_id)
        if row["user_id"]:
            messagebox.showinfo("Staff access", "This team member already has a login account.", parent=self)
            return
        fields = [
            ("Username", "username", "", None), ("Temporary password", "password", "", None),
        ]

        def provision(values: dict[str, str]) -> None:
            self.catalog.provision_staff_login(self.actor, staff_id, values["username"], values["password"])
            self.refresh()
        self._open_form("Create staff login", fields, provision)

    def render_availability(self) -> None:
        actor = self.actor
        assert actor is not None
        self.page_header("Find your perfect stay", "Explore available rooms and reserve a memorable visit.")
        filters = ctk.CTkFrame(self.content, fg_color=COLORS["white"], corner_radius=12)
        filters.pack(fill="x", padx=32, pady=(0, 14))
        self.avail_from = ctk.CTkEntry(filters, placeholder_text="Check-in  YYYY-MM-DD", width=180, height=40)
        self.avail_from.pack(side="left", padx=(16, 8), pady=15)
        self.avail_from.insert(0, date.today().isoformat())
        self.avail_to = ctk.CTkEntry(filters, placeholder_text="Check-out  YYYY-MM-DD", width=180, height=40)
        self.avail_to.pack(side="left", padx=8, pady=15)
        self.avail_to.insert(0, (date.today() + timedelta(days=1)).isoformat())
        self.avail_guests = ctk.CTkEntry(filters, placeholder_text="Guests", width=100, height=40)
        self.avail_guests.pack(side="left", padx=8, pady=15)
        self.avail_guests.insert(0, "1")
        ctk.CTkButton(filters, text="Search availability", fg_color=COLORS["navy"],
                      command=self.search_availability, height=40).pack(side="left", padx=8, pady=15)
        if actor.role != "Customer":
            ctk.CTkButton(filters, text="Create reservation", fg_color=COLORS["gold"],
                          text_color=COLORS["navy"], command=self.create_reservation_dialog,
                          height=40).pack(side="right", padx=16, pady=15)
        self.availability_results = ctk.CTkScrollableFrame(self.content, fg_color="transparent")
        self.availability_results.pack(fill="both", expand=True, padx=32, pady=(0, 24))
        self.search_availability()

    def search_availability(self) -> None:
        from hotelease.utils.validators import validate_date_range, validate_positive_int
        try:
            ci, co = validate_date_range(self.avail_from.get(), self.avail_to.get())
            guests = validate_positive_int(self.avail_guests.get(), "Guests", 1, 12)
            rows = RoomRepository(self.db).find_available_rooms(ci.isoformat(), co.isoformat(), min_occupancy=guests)
        except ValidationError as exc:
            messagebox.showerror("Check your search", str(exc), parent=self)
            return
        for child in self.availability_results.winfo_children():
            child.destroy()
        if not rows:
            ctk.CTkLabel(self.availability_results, text="No matching rooms for these dates. Try another date range.",
                         text_color=COLORS["muted"]).pack(pady=25)
        for room in rows:
            card = ctk.CTkFrame(self.availability_results, fg_color=COLORS["white"], corner_radius=12)
            card.pack(fill="x", pady=6)
            left = ctk.CTkFrame(card, fg_color="transparent")
            left.pack(side="left", fill="x", expand=True, padx=18, pady=14)
            ctk.CTkLabel(left, text=f"{room['category_name']}  ·  Room {room['room_number']}",
                         text_color=COLORS["navy"], font=ctk.CTkFont(size=16, weight="bold")).pack(anchor="w")
            ctk.CTkLabel(left, text=f"Floor {room['floor']}  ·  {room['max_occupancy']} guests  ·  {room['bed_type']}\n{room['amenities']}",
                         text_color=COLORS["muted"], justify="left", font=ctk.CTkFont(size=11)).pack(anchor="w", pady=(4, 0))
            ctk.CTkLabel(card, text=f"${room['effective_rate']:,.0f}  / night",
                         text_color=COLORS["navy"], font=ctk.CTkFont(size=18, weight="bold")).pack(side="right", padx=22)
            if self.actor and self.actor.role == "Customer":
                ctk.CTkButton(card, text="Reserve", fg_color=COLORS["navy"],
                              command=lambda selected=room: self.reserve_available(selected)).pack(side="right", padx=8)

    def reserve_available(self, room: dict) -> None:
        actor = self.actor
        assert actor is not None and actor.customer_id is not None
        try:
            booking = self.booking_service.create_reservation(
                actor, actor.customer_id, room["id"], self.avail_from.get(), self.avail_to.get(),
                int(self.avail_guests.get()), special_requests="",
            )
            messagebox.showinfo("Reservation confirmed", f"Your booking reference is {booking['booking_ref']}.", parent=self)
            self.show_page("My Bookings")
        except (ValidationError, ValueError) as exc:
            messagebox.showerror("Unable to reserve room", str(exc), parent=self)

    def render_reports(self) -> None:
        actor = self.actor
        assert actor is not None
        self.page_header("Reports & exports", "Create printable, shareable snapshots of hotel activity.")
        panel = ctk.CTkFrame(self.content, fg_color=COLORS["white"], corner_radius=12)
        panel.pack(fill="x", padx=32, pady=5)
        ctk.CTkLabel(panel, text="Booking report", text_color=COLORS["navy"],
                     font=ctk.CTkFont(size=18, weight="bold")).pack(anchor="w", padx=22, pady=(20, 4))
        ctk.CTkLabel(panel, text="All booking records with guest, stay, room, and payment details.",
                     text_color=COLORS["muted"]).pack(anchor="w", padx=22)
        buttons = ctk.CTkFrame(panel, fg_color="transparent")
        buttons.pack(anchor="w", padx=18, pady=18)
        ctk.CTkButton(buttons, text="Export PDF", fg_color=COLORS["navy"],
                      command=lambda: self.export_report("pdf")).pack(side="left", padx=4)
        ctk.CTkButton(buttons, text="Export CSV", fg_color=COLORS["gold"],
                      text_color=COLORS["navy"], command=lambda: self.export_report("csv")).pack(side="left", padx=4)
        snapshot = self.db.execute_one("""
            SELECT COUNT(*) AS bookings, COALESCE(SUM(total_amount),0) AS value,
            COALESCE(AVG(total_amount),0) AS average FROM bookings WHERE status != 'Cancelled'
        """) or {}
        self.metric_row([
            ("RESERVATIONS", str(snapshot.get("bookings", 0)), "Excluding cancelled stays"),
            ("BOOKED VALUE", f"${snapshot.get('value', 0):,.2f}", "Gross reservation value"),
            ("AVERAGE STAY VALUE", f"${snapshot.get('average', 0):,.2f}", "Per reservation"),
        ])

    def export_report(self, format_name: str) -> None:
        try:
            path = self.reports.export_bookings_pdf(self.actor) if format_name == "pdf" else self.reports.export_bookings_csv(self.actor)
            messagebox.showinfo("Report ready", f"Export saved to:\n{path}", parent=self)
        except (OSError, ValueError) as exc:
            messagebox.showerror("Export failed", str(exc), parent=self)

    def render_settings(self) -> None:
        actor = self.actor
        assert actor is not None
        self.page_header("Application settings", "Hotel identity, guest-facing details, and operating preferences.")
        settings = {**DEFAULT_SETTINGS, **SettingsRepository(self.db).get_all()}
        keys = [
            ("Hotel name", "hotel_name"), ("Tagline", "hotel_tagline"), ("Address", "hotel_address"),
            ("Phone", "hotel_phone"), ("Email", "hotel_email"), ("Currency symbol", "currency_symbol"),
            ("Tax rate (%)", "tax_rate"), ("Check-in time", "checkin_time"), ("Check-out time", "checkout_time"),
            ("Invoice prefix", "invoice_prefix"), ("Booking prefix", "booking_prefix"),
        ]
        panel = ctk.CTkFrame(self.content, fg_color=COLORS["white"], corner_radius=12)
        panel.pack(fill="x", padx=32)
        fields = []
        for label, key in keys:
            fields.append((label, key, settings[key], None))

        def save(values: dict[str, str]) -> None:
            try:
                tax_rate = float(values["tax_rate"])
            except ValueError as exc:
                raise ValidationError("Tax rate must be a valid number.") from exc
            if not 0 <= tax_rate <= 100:
                raise ValidationError("Tax rate must be between 0 and 100.")
            if actor.role != "Admin":
                raise ValidationError("Only administrators can change hotel settings.")
            SettingsRepository(self.db).set_many(values)
            record_activity(self.db, "Settings Updated", "Settings", "Hotel profile and business preferences",
                            actor.user_id, actor.username, actor.role)
            messagebox.showinfo("Settings saved", "Hotel settings have been updated.", parent=self)
        ctk.CTkLabel(panel, text="Hotel profile", text_color=COLORS["navy"],
                     font=ctk.CTkFont(size=18, weight="bold")).pack(anchor="w", padx=22, pady=(20, 3))
        ctk.CTkLabel(panel, text="Changes are stored in the application database.",
                     text_color=COLORS["muted"]).pack(anchor="w", padx=22)
        if actor.role == "Admin":
            ctk.CTkButton(panel, text="Edit hotel settings", fg_color=COLORS["navy"],
                          command=lambda: self._open_form("Edit hotel settings", fields, save)).pack(anchor="w", padx=22, pady=20)
        else:
            ctk.CTkLabel(panel, text="Read-only: administrator access required to edit settings.",
                         text_color=COLORS["muted"]).pack(anchor="w", padx=22, pady=20)

    def render_account(self) -> None:
        actor = self.actor
        assert actor is not None
        self.page_header("My account", "Manage your HotelEase sign-in credentials.")
        card = ctk.CTkFrame(self.content, fg_color=COLORS["white"], corner_radius=12)
        card.pack(fill="x", padx=32, pady=5)
        ctk.CTkLabel(card, text=actor.full_name, text_color=COLORS["navy"],
                     font=ctk.CTkFont(size=20, weight="bold")).pack(anchor="w", padx=22, pady=(20, 3))
        ctk.CTkLabel(card, text=f"{actor.email}  ·  {actor.role}", text_color=COLORS["muted"]).pack(anchor="w", padx=22)

        def change(values: dict[str, str]) -> None:
            self.auth.change_password(actor, values["current"], values["new"], values["confirm"])
            messagebox.showinfo("Password changed", "Your password was updated.", parent=self)
        fields = [("Current password", "current", "", None), ("New password", "new", "", None), ("Confirm new password", "confirm", "", None)]
        ctk.CTkButton(card, text="Change password", fg_color=COLORS["navy"],
                      command=lambda: self._open_form("Change password", fields, change)).pack(anchor="w", padx=22, pady=20)
