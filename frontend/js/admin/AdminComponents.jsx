/**
 * Reusable Admin Dashboard Components
 * - PageHeader
 * - StatCard
 * - StatusBadge
 * - Card
 */

export function AdminPageHeader({ title, subtitle, action }) {
  return (
    <div className="admin-page-header">
      <div className="admin-page-title-block">
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {action && <div>{action}</div>}
    </div>
  );
}

export function AdminStatCard({ icon: Icon, label, value, change, trend = "up", spark = [] }) {
  return (
    <div
      style={{
        background: "var(--admin-bg-card)",
        border: "1px solid var(--admin-border)",
        borderRadius: 12,
        padding: 24,
        display: "flex",
        alignItems: "flex-start",
        gap: 16,
        boxShadow: "var(--admin-shadow-sm)",
      }}
    >
      {/* Icon Circle */}
      <div
        style={{
          width: 56,
          height: 56,
          borderRadius: 12,
          background: "var(--admin-gold-light)",
          display: "grid",
          placeItems: "center",
          color: "var(--admin-gold)",
          flexShrink: 0,
        }}
      >
        <Icon size={24} />
      </div>

      {/* Content */}
      <div style={{ flex: 1 }}>
        <div
          style={{
            fontSize: 11,
            fontWeight: 700,
            letterSpacing: "0.8px",
            color: "var(--admin-text-muted)",
            textTransform: "uppercase",
            marginBottom: 4,
          }}
        >
          {label}
        </div>
        <div
          style={{
            fontFamily: '"Playfair Display", serif',
            fontSize: 32,
            fontWeight: 500,
            color: "var(--admin-text-strong)",
            margin: 0,
          }}
        >
          {value}
        </div>
        {change && (
          <div
            style={{
              fontSize: 11,
              marginTop: 8,
              color: trend === "up" ? "var(--admin-status-success)" : "var(--admin-status-error)",
            }}
          >
            {trend === "up" ? "↑" : "↓"} {change} from last month
          </div>
        )}
        {spark.length > 0 && (
          <svg className="admin-stat-spark" viewBox="0 0 120 30" aria-hidden="true">
            <polyline
              points={spark.map((value, index) => `${(index / (spark.length - 1)) * 120},${30 - (value / Math.max(...spark)) * 24}`).join(" ")}
              fill="none"
              stroke={trend === "down" ? "var(--admin-status-error)" : "var(--admin-gold)"}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
      </div>
    </div>
  );
}

export function AdminStatusBadge({ status, count }) {
  const statusConfig = {
    confirmed: { bg: "var(--admin-status-success-bg)", color: "var(--admin-status-success)" },
    pending: { bg: "var(--admin-status-pending-bg)", color: "var(--admin-status-pending)" },
    cancelled: { bg: "var(--admin-status-error-bg)", color: "var(--admin-status-error)" },
    "checked-in": { bg: "var(--admin-status-info-bg)", color: "var(--admin-status-info)" },
    cleaning: { bg: "var(--admin-status-warning-bg)", color: "var(--admin-status-warning)" },
    maintenance: { bg: "var(--admin-status-neutral-bg)", color: "var(--admin-status-neutral)" },
    paid: { bg: "var(--admin-status-success-bg)", color: "var(--admin-status-success)" },
    unpaid: { bg: "var(--admin-status-pending-bg)", color: "var(--admin-status-pending)" },
    failed: { bg: "var(--admin-status-error-bg)", color: "var(--admin-status-error)" },
    active: { bg: "var(--admin-status-success-bg)", color: "var(--admin-status-success)" },
    inactive: { bg: "var(--admin-status-neutral-bg)", color: "var(--admin-status-neutral)" },
  };

  const config = statusConfig[status?.toLowerCase()] || statusConfig.pending;

  return (
    <span
      style={{
        display: "inline-block",
        padding: "4px 10px",
        borderRadius: 6,
        fontSize: 11,
        fontWeight: 600,
        background: config.bg,
        color: config.color,
        textTransform: "capitalize",
        whiteSpace: "nowrap",
      }}
    >
      {count ? `${status} (${count})` : status}
    </span>
  );
}

export function AdminCard({ title, children, action, noPadding }) {
  return (
    <div
      style={{
        background: "var(--admin-bg-card)",
        border: "1px solid var(--admin-border)",
        borderRadius: 12,
        boxShadow: "var(--admin-shadow-sm)",
        overflow: "hidden",
      }}
    >
      {title && (
        <div
          style={{
            padding: "20px 24px",
            borderBottom: "1px solid var(--admin-border)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <h2 style={{ fontSize: 16, fontWeight: 600, color: "var(--admin-text-strong)", margin: 0 }}>
            {title}
          </h2>
          {action && <div>{action}</div>}
        </div>
      )}
      <div style={{ padding: noPadding ? 0 : 24 }}>
        {children}
      </div>
    </div>
  );
}

export function AdminGrid({ children, columns = 2, className = "" }) {
  return (
    <div
      className={className}
      style={{
        display: "grid",
        gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
        gap: 24,
      }}
    >
      {children}
    </div>
  );
}

export function AdminEmptyState({ icon: Icon, title, description }) {
  return (
    <div
      style={{
        textAlign: "center",
        padding: 60,
        color: "var(--admin-text-muted)",
      }}
    >
      {Icon && <Icon size={48} style={{ opacity: 0.4, marginBottom: 16 }} />}
      <h3 style={{ fontSize: 14, fontWeight: 600, color: "var(--admin-text-strong)", margin: "0 0 8px" }}>
        {title}
      </h3>
      {description && <p style={{ fontSize: 12, margin: 0 }}>{description}</p>}
    </div>
  );
}

export function AdminLoading() {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))",
        gap: 24,
      }}
    >
      {Array.from({ length: 4 }).map((_, i) => (
        <div
          key={i}
          style={{
            height: 180,
            borderRadius: 12,
            background: "var(--admin-bg-card)",
            border: "1px solid var(--admin-border)",
            animation: "shimmer 2s infinite",
          }}
          className="admin-skeleton"
        />
      ))}
    </div>
  );
}
