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
      {endsWithPlus && <span class="brand-accent">+</span>}
    </span>
  );
}
