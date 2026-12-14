export function Badge({ variant = "default", className = "", children }) {
  const variants = {
    default: "bg-[#f3f1e9] text-[#806c47]",
    success: "bg-[#edf4ef] text-[#36744f]",
    warning: "bg-[#fdf5e6] text-[#9b6b19]",
    danger: "bg-[#faeeee] text-[#a34848]",
    info: "bg-[#edf1fa] text-[#4b6699]",
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[10px] font-semibold whitespace-nowrap ${variants[variant] || variants.default} ${className}`}>
      {children}
    </span>
  );
}
