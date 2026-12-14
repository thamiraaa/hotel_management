import { useEffect } from "react";
import { io } from "socket.io-client";
import { getApiOrigin } from "./api.js";

export function useHotelSocket(onUpdate, onNotification) {
  useEffect(() => {
    let apiOrigin;
    try {
      apiOrigin = getApiOrigin();
    } catch (error) {
      if (import.meta.env.DEV) console.error("HotelEase live updates are unavailable", error);
      return undefined;
    }

    const socket = io(apiOrigin, {
      withCredentials: true,
      transports: ["websocket", "polling"],
    });

    socket.on("booking:created", (payload) => {
      onUpdate?.(payload);
    });
    socket.on("booking:updated", (payload) => {
      onUpdate?.(payload);
    });
    socket.on("notification:new", (payload) => {
      onNotification?.(payload);
    });

    return () => {
      socket.disconnect();
    };
  }, [onUpdate, onNotification]);
}
