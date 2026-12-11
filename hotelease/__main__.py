"""Support launching HotelEase with ``python -m hotelease``."""

from hotelease.ui.app import HotelEaseApp


def main() -> None:
    HotelEaseApp().mainloop()


if __name__ == "__main__":
    main()
