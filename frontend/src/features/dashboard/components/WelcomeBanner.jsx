import { ROLE_LABELS } from "../../../config/roleLabels";

// To use a photo instead of the drawing, put it in public/images and set its path here,
// e.g. "/images/sales-banner.jpg" (about 1600 x 300 px, subject on the right).
const BANNER_PHOTO = null;

function TargetDrawing() {
  return (
    <svg viewBox="0 0 320 130" className="h-full w-full" aria-hidden="true">
      <rect y="112" width="320" height="18" fill="#3fa535" opacity=".12" />
      {[[20, 72], [64, 72], [108, 72], [42, 28], [86, 28]].map(([x, y]) => (
        <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
          <rect width="40" height="40" rx="5" fill="#e9c99b" />
          <rect width="40" height="7" rx="3.5" fill="#f4dfc0" />
          <circle cx="20" cy="17" r="5.5" fill="#3b3f46" />
          <path d="M9 33c0-7 5-10 11-10s11 3 11 10z" fill="#3b3f46" />
        </g>
      ))}
      <path d="M205 100l-12 14M259 100l12 14" stroke="#8a6b45" strokeWidth="6" strokeLinecap="round" />
      {[[50, "#d92d3a"], [39, "#fff"], [28, "#d92d3a"], [17, "#fff"], [7, "#d92d3a"]].map(([r, fill]) => (
        <circle key={r} cx="232" cy="62" r={r} fill={fill} />
      ))}
      <path d="M232 62l52-37" stroke="#2b2f36" strokeWidth="4" strokeLinecap="round" />
      <path d="M278 29l4-17 13-8-1 13 13 3-13 9z" fill="#2b2f36" />
    </svg>
  );
}

export default function WelcomeBanner({ user, subtitle, decorated = false }) {
  // Admin and sellers have no department or designation, so they see their role instead.
  const details = [user.department?.name, user.designation ?? ROLE_LABELS[user.role] ?? user.role].filter(Boolean);

  return (
    <section
      className="relative overflow-hidden rounded-2xl border border-line bg-linear-to-r from-[#d9f2d5] to-[#f1faef] bg-cover bg-right px-6 py-6 dark:from-[#1d3a20] dark:to-[#172019]"
      style={decorated && BANNER_PHOTO ? { backgroundImage: `url("${BANNER_PHOTO}")` } : undefined}
    >
      <div className={decorated ? "relative md:max-w-[62%]" : ""}>
        <h1 className="text-2xl font-bold text-ink md:text-3xl">Hello, {user.name}!</h1>
        {subtitle && <p className="mt-1.5 text-sm text-ink md:text-base">{subtitle}</p>}
        <p className="mt-2 text-sm font-semibold text-[#1f6f16] dark:text-green-300">{details.join(" · ")}</p>
      </div>
      {decorated && !BANNER_PHOTO && (
        <div className="absolute inset-y-0 right-4 hidden w-80 md:block"><TargetDrawing /></div>
      )}
    </section>
  );
}
