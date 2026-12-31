import { useState } from "react";

// The logo comes from master data. Only the name is shown when there is none or it can't be loaded.
export default function MarketplaceName({ name, logoUrl }) {
  const [failedUrl, setFailedUrl] = useState(null);
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      {logoUrl && logoUrl !== failedUrl && (
        // bg-[#fff] and not bg-white, which turns dark in dark mode: most logos are made for white
        <img src={logoUrl} alt="" onError={() => setFailedUrl(logoUrl)} className="h-5 w-6 shrink-0 rounded bg-[#fff] object-contain" />
      )}
      <span className="min-w-0 break-words">{name}</span>
    </span>
  );
}
