import { useState } from "react";

export function CompanyIdentity({
  name,
  logoUrl,
  large = false,
  className = "",
}: {
  name: string;
  logoUrl?: string | null;
  large?: boolean;
  className?: string;
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  return (
    <span className={className}>
      {logoUrl && failedUrl !== logoUrl ? (
        <img
          src={logoUrl}
          alt={name}
          onError={() => setFailedUrl(logoUrl)}
          className={
            large
              ? "mx-auto max-h-48 max-w-full rounded-xl bg-white object-contain p-4 md:max-h-56"
              : "h-11 max-w-48 rounded-md bg-white object-contain p-1"
          }
        />
      ) : (
        name
      )}
    </span>
  );
}
