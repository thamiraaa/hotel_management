import { useEffect } from "react";
import { X } from "lucide-react";

export function Dialog({ open, onClose, title, children }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="gallery-overlay"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose?.();
      }}
    >
      <section className="gallery-dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title">
        <div className="panel-heading">
          <h2 id="dialog-title">{title}</h2>
          <button type="button" className="text-button inline-flex items-center gap-1" onClick={onClose} aria-label="Close dialog">
            <X size={14} /> Close
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}
