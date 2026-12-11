import { useEffect } from "react";
import { getApiOrigin } from "./api.js";

export function useHotelSocket(onUpdate) {
  useEffect(() => {
    let apiOrigin;
    try {
      apiOrigin = new URL(getApiOrigin());
    } catch (error) {
      if (import.meta.env.DEV) console.error("HotelEase live updates are unavailable", error);
      return undefined;
    }
    apiOrigin.protocol = apiOrigin.protocol === "https:" ? "wss:" : "ws:";
    const socket = new WebSocket(new URL("/ws", apiOrigin));
    socket.addEventListener("message", (event) => {
      try {
        const message = JSON.parse(event.data);
        if (message.event === "booking:created" || message.event === "booking:updated") onUpdate();
      } catch {
        if (import.meta.env.DEV) console.error("HotelEase received an invalid live update.");
      }
    });
    return () => socket.close();
  }, [onUpdate]);
}
