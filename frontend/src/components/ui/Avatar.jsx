import { CircleUserRound } from "lucide-react";
import { useState } from "react";

// A round profile photo or, with `logo`, a whole brand logo in a box that grows with wide logos.
// Shows a plain user icon when there is no image or it can't be loaded.
export default function Avatar({ src, name, size = 40, logo = false }) {
  const [failedSrc, setFailedSrc] = useState(null);
  if (!src || src === failedSrc) return <CircleUserRound size={size} role="img" aria-label={name} />;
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
