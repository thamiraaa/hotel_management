export function TabsList({ className = "", children }) {
  return (
    <div role="tablist" className={`flex flex-wrap items-center gap-2 border-b border-[#e4e5e0] pb-2 mb-5 ${className}`}>
      {children}
    </div>
  );
}

export function TabsTrigger({ active, onClick, children }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`px-3.5 py-2 text-xs font-semibold rounded-[3px] transition cursor-pointer ${
        active
          ? "bg-[#173446] text-white"
          : "bg-transparent text-[#52636d] hover:bg-[#f3f1e9] hover:text-[#173446]"
      }`}
    >
      {children}
    </button>
  );
}
