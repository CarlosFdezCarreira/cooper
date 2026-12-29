import { appConfig } from "../../core/config";

export function Brand({ size = "1.375rem" }: { size?: string }) {
  if (appConfig.logoUrl) {
    return (
      <span class="brand" data-cooper-brand="logo" style={{ fontSize: size }}>
        <img class="brand-logo-img" src={appConfig.logoUrl} alt={appConfig.brandName} />
      </span>
    );
  }

  const name = appConfig.brandName;
  const endsWithPlus = name.endsWith("+");
  const base = endsWithPlus ? name.slice(0, -1) : name;

  return (
    <span class="brand" data-cooper-brand="wordmark" style={{ fontSize: size }}>
      <span>{base}</span>
      {endsWithPlus && (
        <svg class="brand-plus-svg" viewBox="0 0 24 24" aria-hidden="true">
          <rect x="9.6" y="3" width="4.8" height="18" rx="0.8" fill="currentColor" />
          <rect x="3" y="9.6" width="18" height="4.8" rx="0.8" fill="currentColor" />
        </svg>
      )}
    </span>
  );
}
