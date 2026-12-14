export function Button({
  variant = "dark",
  className = "",
  children,
  ...props
}) {
  const variants = {
    dark: "bg-[#173446] text-white hover:bg-[#244b61]",
    gold: "bg-[#c9a86e] text-[#172d39] hover:bg-[#d8b77c]",
    outline: "bg-white text-[#173446] border border-[#d5dad9] hover:border-[#bd9452]",
    ghost: "bg-transparent text-[#173446] hover:bg-[#f3f1e9]",
    destructive: "bg-[#a22d36] text-white hover:bg-[#89242c]",
  };
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-[3px] px-4 py-2.5 text-xs font-semibold transition cursor-pointer disabled:opacity-60 disabled:cursor-wait ${variants[variant] || variants.dark} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
