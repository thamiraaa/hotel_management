export function Card({ className = "", children, ...props }) {
  return (
    <div className={`bg-white border border-[#e4e5e0] rounded-[4px] ${className}`} {...props}>
      {children}
    </div>
  );
}

export function CardHeader({ className = "", children }) {
  return <div className={`p-5 pb-3 ${className}`}>{children}</div>;
}

export function CardTitle({ className = "", children }) {
  return <h3 className={`text-lg font-medium text-[#173446] m-0 ${className}`}>{children}</h3>;
}

export function CardContent({ className = "", children }) {
  return <div className={`p-5 pt-2 ${className}`}>{children}</div>;
}
