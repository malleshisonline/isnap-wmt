function ShopDrawing() {
  return (
    <svg viewBox="0 0 440 124" className="h-full w-full" aria-hidden="true">
      {/* Leaves behind the shop */}
      <path d="M62 26C70 4 92 0 108 2C104 20 88 30 62 26z" fill="#a5d86e" opacity=".7" />
      <path d="M96 40C84 22 66 24 56 30C64 44 80 48 96 40z" fill="#8ccb5e" opacity=".5" />

      {/* Cart */}
      <g fill="none" stroke="#2c8a34" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 30h11l16 60h42" />
        <path d="M20 48l58 8-8 24-42 1" />
        <path d="M36 51l6 29M50 53l3 27M64 55l-1 25M24 64l50 4" strokeWidth="2.5" />
        <path d="M31 90l-3 9h48" />
      </g>
      <circle cx="35" cy="110" r="6" fill="#2c8a34" />
      <circle cx="69" cy="110" r="6" fill="#2c8a34" />

      {/* Shop */}
      <rect x="112" y="48" width="134" height="76" fill="#f7fcf4" />
      <rect x="126" y="76" width="42" height="34" rx="3" fill="#cfeac4" />
      <rect x="180" y="76" width="50" height="48" rx="3" fill="#2f9a35" />
      <path d="M180 124l50-48v48z" fill="#1f7d2a" />
      <path d="M116 10h126l14 34H102z" fill="#1e6f2b" />
      {[0, 1, 2, 3, 4, 5, 6].map((i) => (
        <path
          key={i}
          d={`M${116 + i * 18} 10h18L${102 + (i + 1) * 22} 44v6a11 10 0 0 1-22 0v-6z`}
          fill={i % 2 ? "#f7fcf4" : "#2f9a35"}
        />
      ))}

      {/* Growth chart */}
      {[[326, 34], [352, 50], [378, 66], [404, 84]].map(([x, height]) => (
        <rect key={x} x={x} y={124 - height} width="20" height={height} rx="2" fill="#2f9a35" />
      ))}
      <path d="M318 74l36-28 18 8 40-40" fill="none" stroke="#1e6f2b" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M400 8l22-4-5 22z" fill="#1e6f2b" />
    </svg>
  );
}

// By the clock of the seller's own device
const greetingAt = (hour) => {
  if (hour >= 5 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 17) return "Good afternoon";
  return "Good evening";
};

// "Ravi Kumar" -> "Ravi", but "K. Ravi" stays whole because it starts with an initial
const shortName = (name) => {
  const [first] = name.trim().split(/\s+/);
  return first.replace(/\./g, "").length > 2 ? first : name.trim();
};

export default function SellerBanner({ name }) {
  return (
    <section className="relative overflow-hidden rounded-2xl border border-line bg-linear-to-r from-[#dcf1d6] via-[#eef8e6] to-[#dcf3bd] dark:from-[#1d3a20] dark:via-[#1a2b1d] dark:to-[#26401f]">
      <svg viewBox="0 0 1000 124" preserveAspectRatio="none" className="absolute inset-0 h-full w-full text-white dark:text-green-200" aria-hidden="true">
        <path d="M400 124L520 0h150L540 124z" fill="currentColor" opacity=".14" />
        <path d="M600 124L720 0h60L660 124z" fill="currentColor" opacity=".22" />
        <path d="M400 124c30-46 60-46 90 0z" fill="#8ccb5e" opacity=".18" />
      </svg>
      <div className="relative px-5 py-2.5 sm:px-7 @3xl:max-w-[62%]">
        <h1 className="break-words text-2xl font-bold leading-tight text-[#0f2a1a] sm:text-[1.75rem] dark:text-ink">
          {greetingAt(new Date().getHours())}, Partner {shortName(name)} <span aria-hidden="true">👋</span>
        </h1>
        <p className="mt-1 text-sm text-[#1f3b2a] sm:text-base dark:text-ink">
          Turn your business goals into growth with iSnap <span aria-hidden="true">🚀</span>
        </p>
      </div>
      <div className="absolute bottom-0 right-8 top-1.5 hidden w-72 @3xl:block"><ShopDrawing /></div>
    </section>
  );
}
