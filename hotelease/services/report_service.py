"""PDF and CSV exports for HotelEase operational reporting."""

from __future__ import annotations

import csv
from datetime import datetime
from pathlib import Path
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from hotelease.config import DEFAULT_SETTINGS, EXPORTS_DIR
from hotelease.database.connection import DatabaseManager
from hotelease.database.repositories import BookingRepository, InvoiceRepository, PaymentRepository, SettingsRepository
from hotelease.services.auth_service import AuthService, UserSession


class ReportService:
    """Generate local, printable reports and invoices from persisted data."""

    def __init__(self, db: DatabaseManager) -> None:
        self.db = db
        self.bookings = BookingRepository(db)
        self.invoices = InvoiceRepository(db)
        self.payments = PaymentRepository(db)
        self.settings = SettingsRepository(db)

    def _output(self, stem: str, suffix: str) -> Path:
        EXPORTS_DIR.mkdir(parents=True, exist_ok=True)
        stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        return EXPORTS_DIR / f"{stem}_{stamp}.{suffix}"

    def create_invoice_pdf(self, invoice_id: int) -> Path:
        invoice = self.invoices.get_by_id(invoice_id)
        if not invoice:
            raise ValueError("Invoice was not found.")
        settings = {**DEFAULT_SETTINGS, **self.settings.get_all()}
        path = self._output(f"invoice_{invoice['invoice_number']}", "pdf")
        styles = getSampleStyleSheet()
        story = [
            Paragraph(escape(settings["hotel_name"]), styles["Title"]),
            Paragraph(escape(settings["hotel_tagline"]), styles["Normal"]),
            Spacer(1, 18),
            Paragraph(f"<b>INVOICE</b> &nbsp;&nbsp; {escape(invoice['invoice_number'])}", styles["Heading2"]),
            Paragraph(
                f"Guest: {escape(invoice['customer_name'])}<br/>"
                f"Email: {escape(invoice['customer_email'])}<br/>"
                f"Room: {escape(str(invoice['room_number']))} · {escape(invoice['category_name'])}<br/>"
                f"Stay: {escape(invoice['check_in_date'])} to {escape(invoice['check_out_date'])}<br/>"
                f"Issued: {escape(invoice['issued_at'])}",
                styles["BodyText"],
            ),
            Spacer(1, 18),
        ]
        data = [
            ["Description", "Amount"],
            [f"Accommodation ({invoice['check_in_date']} — {invoice['check_out_date']})", f"{settings['currency_symbol']}{invoice['subtotal']:,.2f}"],
            [f"Tax ({invoice['tax_rate']:.1f}%)", f"{settings['currency_symbol']}{invoice['tax_amount']:,.2f}"],
            ["Discount", f"-{settings['currency_symbol']}{invoice['discount_amount']:,.2f}"],
            ["Total", f"{settings['currency_symbol']}{invoice['total_amount']:,.2f}"],
            ["Paid", f"{settings['currency_symbol']}{invoice['amount_paid']:,.2f}"],
            ["Balance due", f"{settings['currency_symbol']}{invoice['balance_due']:,.2f}"],
        ]
        table = Table(data, colWidths=[350, 130], hAlign="LEFT")
        table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#12243A")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F4F5F7")]),
            ("GRID", (0, 0), (-1, -1), 0.35, colors.HexColor("#D7DCE2")),
            ("ALIGN", (1, 1), (1, -1), "RIGHT"),
            ("TOPPADDING", (0, 0), (-1, -1), 9),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 9),
        ]))
        story.extend([table, Spacer(1, 22), Paragraph(escape(settings["hotel_address"]), styles["Normal"]),
                      Paragraph(f"{escape(settings['hotel_phone'])} · {escape(settings['hotel_email'])}", styles["Normal"])])
        SimpleDocTemplate(str(path), pagesize=A4, title=f"Invoice {invoice['invoice_number']}").build(story)
        return path

    def export_bookings_pdf(self, actor: UserSession, customer_id: int | None = None) -> Path:
        if actor.role == "Customer":
            customer_id = actor.customer_id
        else:
            AuthService.require_roles(actor, ("Admin", "Staff"))
        rows = self.bookings.list_all(customer_id=customer_id)
        path = self._output("hotel_bookings", "pdf")
        data = [["Reference", "Guest", "Room", "Check-in", "Check-out", "Status", "Total"]]
        data.extend([
            [r["booking_ref"], r["customer_name"], str(r["room_number"]), r["check_in_date"], r["check_out_date"],
             r["status"], f"${r['total_amount']:,.2f}"] for r in rows
        ])
        table = Table(data, repeatRows=1)
        table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#12243A")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTSIZE", (0, 0), (-1, -1), 8),
            ("GRID", (0, 0), (-1, -1), 0.3, colors.HexColor("#D7DCE2")),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F4F5F7")]),
        ]))
        doc = SimpleDocTemplate(str(path), pagesize=landscape(A4), title="HotelEase booking report")
        doc.build([Paragraph("HotelEase · Booking Report", getSampleStyleSheet()["Title"]), Spacer(1, 12), table])
        return path

    def export_bookings_csv(self, actor: UserSession, customer_id: int | None = None) -> Path:
        if actor.role == "Customer":
            customer_id = actor.customer_id
        else:
            AuthService.require_roles(actor, ("Admin", "Staff"))
        rows = self.bookings.list_all(customer_id=customer_id)
        path = self._output("hotel_bookings", "csv")
        columns = ("booking_ref", "customer_name", "room_number", "check_in_date", "check_out_date", "guests_count",
                   "status", "nightly_rate", "total_amount", "amount_paid", "balance_due", "created_at")
        with path.open("w", newline="", encoding="utf-8-sig") as file:
            writer = csv.DictWriter(file, fieldnames=columns, extrasaction="ignore")
            writer.writeheader()
            writer.writerows(rows)
        return path
