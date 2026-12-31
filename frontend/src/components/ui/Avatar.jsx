import { CircleUserRound } from "lucide-react";
import { useState } from "react";

// A round profile photo or, with `logo`, a whole brand logo in a box that grows with wide logos.
// Without an image, or when it can't be loaded, it shows the first letter of the name.
export default function Avatar({ src, name, size = 40, logo = false }) {
  const [failedSrc, setFailedSrc] = useState(null);
  if (!src || src === failedSrc) {
    const letter = name?.trim().charAt(0).toUpperCase();
    if (!letter) return <CircleUserRound size={size} aria-hidden="true" />;
    return (
      <span
        role="img"
        aria-label={name}
        style={{ width: size, height: size, fontSize: size * 0.45 }}
        className="grid shrink-0 place-items-center rounded-full bg-[#0d3521] font-bold text-[#fff] dark:ring-1 dark:ring-[#3fa535]"
      >
        {letter}
      </span>
    );
  }
  return (
    <img
      src={src}
      alt={name}
      onError={() => setFailedSrc(src)}
      style={{ height: size, minWidth: size, ...(logo ? { maxWidth: size * 2.5 } : { width: size }) }}
      // bg-[#fff] and not bg-white, which turns dark in dark mode: most logos are made for white.
      className={`shrink-0 border border-line ${logo ? "rounded-md bg-[#fff] object-contain p-1" : "rounded-full object-cover"}`}
    />
  );
}
